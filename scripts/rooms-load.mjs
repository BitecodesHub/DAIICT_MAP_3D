// Deterministic loopback fan-out check against the built room server.
// Each visitor sends 10 poses per second to the other five members.
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { setTimeout as wait } from 'node:timers/promises'
import assert from 'node:assert/strict'
import { WebSocket } from 'ws'

const server = spawn(process.execPath, ['server/start.js'], {
  env: { ...process.env, HOST: '127.0.0.1', PORT: '0' },
  stdio: ['ignore', 'pipe', 'inherit'],
})
const clients = []
const profile = { name: 'Guest', year: 2026, shirt: '#ffffff', skin: '#876543', pants: '#123456' }
const state = { area: '', x: 0, y: 0, z: 0, yaw: 0, speed: 1, ride: '', seated: false }
const timeout = AbortSignal.timeout(45000)
try {
  const [line] = await once(server.stdout, 'data', { signal: timeout })
  const host = '127.0.0.1:' + String(line).trim().split(' ').at(-1)
  async function room() {
    let code = ''
    const ids = new Set()
    for (let i = 0; i < 6; i++) {
      const ws = new WebSocket('ws://' + host + '/live', { origin: 'http://' + host })
      clients.push(ws)
      await once(ws, 'open', { signal: timeout })
      ws.send(JSON.stringify({ type: 'join', profile, state, code }))
      const welcome = JSON.parse((await once(ws, 'message', { signal: timeout }))[0])
      assert.equal(welcome.type, 'joined')
      assert.equal(welcome.peers.length, i)
      code = welcome.code
      ids.add(welcome.id)
      ws.received = 0
      ws.on('message', (bytes) => {
        const msg = JSON.parse(bytes)
        if (msg.type !== 'pose') return
        assert.ok(ids.has(msg.id) && msg.id !== welcome.id)
        ws.received++
      })
    }
  }
  await Promise.all(Array.from({ length: 10 }, room))
  const frames = 60
  for (let x = 0; x < frames; x++) {
    const msg = JSON.stringify({ type: 'pose', state: { ...state, x: x / 10 } })
    for (const ws of clients) ws.send(msg)
    if (x % 10 === 0)
      assert.equal((await fetch('http://' + host + '/healthz', { signal: timeout })).status, 200)
    await wait(100)
  }
  for (let i = 0; i < 100 && clients.some((ws) => ws.received < 5 * frames); i++) await wait(20)
  for (const ws of clients) {
    assert.equal(ws.readyState, WebSocket.OPEN)
    assert.equal(ws.received, 5 * frames)
  }
  console.log(
    clients.length,
    'clients,',
    clients.length * 5 * frames,
    'pose deliveries and health checks passed',
  )
} finally {
  for (const ws of clients) ws.terminate()
  server.kill()
}
