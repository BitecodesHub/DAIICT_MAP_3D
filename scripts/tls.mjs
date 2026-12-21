// Exercise the packaged reverse proxy on loopback without touching the
// system trust store, ACME, the default HTTP ports or a running Caddy admin API.
import { spawn, execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { get } from 'node:https'
import { mkdtemp, writeFile, readFile, rm, copyFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { setTimeout as pause } from 'node:timers/promises'
import { WebSocket } from 'ws'

const cwd = await mkdtemp(join(tmpdir(), 'campus-tls-'))
const host = '127.0.0.1'
let app, proxy
const peers = []
const signal = AbortSignal.timeout(30000)
try {
  const reservation = createServer().listen(0, host)
  await once(reservation, 'listening')
  const address = host + ':' + reservation.address().port
  app = spawn(process.execPath, ['server/start.js'], {
    env: { ...process.env, HOST: host, PORT: '0' },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  const [line] = await once(app.stdout, 'data', { signal })
  const port = String(line).trim().split(' ').at(-1)
  await writeFile(
    join(cwd, 'cert.conf'),
    '[req]\ndistinguished_name=subject\nprompt=no\nx509_extensions=alt\n[subject]\nCN=localhost\n[alt]\nsubjectAltName=IP:127.0.0.1\n',
  )
  execFileSync(
    'openssl',
    [
      'req',
      '-x509',
      '-newkey',
      'rsa:2048',
      '-nodes',
      '-days',
      '1',
      '-config',
      'cert.conf',
      '-keyout',
      'key.pem',
      '-out',
      'cert.pem',
    ],
    { cwd, stdio: 'pipe' },
  )
  const ca = await readFile(join(cwd, 'cert.pem'))
  await copyFile('deploy/proxy.caddy', join(cwd, 'proxy.caddy'))
  await writeFile(
    join(cwd, 'Caddyfile'),
    `{
 admin off
 auto_https off
 persist_config off
}
https://${address} {
 bind 127.0.0.1
 tls cert.pem key.pem
 import proxy.caddy
}
`,
  )
  const env = { ...process.env, PORT: port, XDG_DATA_HOME: cwd, XDG_CONFIG_HOME: cwd, HOME: cwd }
  execFileSync('caddy', ['adapt', '--config', 'deploy/Caddyfile'], {
    env: { ...env, CAMPUS_HOST: 'campus.example' },
    stdio: 'pipe',
  })
  reservation.close()
  proxy = spawn('caddy', ['run', '--config', 'Caddyfile'], {
    cwd,
    env,
    stdio: ['ignore', 'ignore', 'pipe'],
  })
  let log = ''
  proxy.stderr.on('data', (b) => (log += b))
  const origin = 'https://' + address
  const probe = (path) =>
    new Promise((resolve, reject) => {
      get(origin + path, { ca, signal }, (res) => {
        res.resume()
        res.on('end', () => resolve(res.statusCode))
      }).on('error', reject)
    })
  for (let i = 0; i < 60; i++) {
    if (proxy.exitCode !== null) throw Error(log)
    if ((await probe('/healthz').catch(() => 0)) === 200) break
    await pause(100)
  }
  assert.equal(await probe('/healthz'), 200)
  assert.equal(await probe('/'), 200)
  assert.equal(await probe('/people/motion.bin'), 200)
  const state = { area: '', x: 0, y: 0, z: 0, yaw: 0, speed: 0, ride: '', seated: false }
  const profile = { name: 'Visitor', year: 2026, shirt: '#ffffff', skin: '#876543', pants: '#123456' }
  let code = ''
  for (let i = 0; i < 2; i++) {
    const ws = new WebSocket('wss://' + address + '/live', { origin, ca })
    peers.push(ws)
    await once(ws, 'open', { signal })
    ws.send(JSON.stringify({ type: 'join', profile, state, code }))
    const welcome = JSON.parse((await once(ws, 'message', { signal }))[0])
    assert.equal(welcome.type, 'joined')
    assert.equal(welcome.peers.length, i)
    code = welcome.code
  }
  const moved = once(peers[1], 'message', { signal })
  peers[0].send(JSON.stringify({ type: 'pose', state: { ...state, x: 1.25 } }))
  assert.equal(JSON.parse((await moved)[0]).state.x, 1.25)
  console.log('Caddy HTTPS, health, assets, WSS room and movement passed')
} finally {
  for (const p of peers) p.terminate()
  for (const child of [proxy, app])
    if (child?.pid && child.exitCode === null) {
      const stopped = once(child, 'exit')
      child.kill()
      await stopped
    }
  await rm(cwd, { recursive: true, force: true })
}
