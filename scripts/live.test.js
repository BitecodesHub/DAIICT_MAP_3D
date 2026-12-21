import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { WebSocket } from 'ws'
import { attachRooms } from '../server/rooms.js'

const profile = { name: 'Riya', year: 2026, shirt: '#ffffff', skin: '#876543', pants: '#123456' }
const state = { area: '', x: 0, y: 0, z: 0, yaw: 0, speed: 0, ride: '', seated: false }
async function start(t) {
  const server = createServer()
  const cleanup = attachRooms(server)
  t.after(() => {
    cleanup()
    server.close()
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const host = '127.0.0.1:' + server.address().port
  return async (code = '', origin = 'http://' + host) => {
    const c = new WebSocket('ws://' + host + '/live', { origin })
    await once(c, 'open')
    c.push = (msg) => c.send(JSON.stringify(msg))
    c.next = async () => JSON.parse((await once(c, 'message'))[0])
    c.push({ type: 'join', code, profile, state })
    return c
  }
}

test('Only invited members see movement, voice signals and departures', { timeout: 5000 }, async (t) => {
  const join = await start(t)
  const a = await join(),
    room = await a.next()
  const outsider = await join()
  assert.notEqual((await outsider.next()).code, room.code)
  const seen = []
  outsider.on('message', (data) => seen.push(JSON.parse(data)))
  const joined = a.next()
  const b = await join(room.code),
    welcome = await b.next()
  assert.equal(welcome.peers[0].id, room.id)
  assert.equal((await joined).peer.id, welcome.id)
  b.push({ type: 'pose', state: { ...state, x: -28 }, id: room.id })
  const movement = await a.next()
  assert.equal(movement.id, welcome.id)
  assert.equal(movement.state.x, -28)
  a.push({ type: 'voice', enabled: true })
  assert.equal((await b.next()).enabled, true)
  b.push({ type: 'voice', enabled: true })
  assert.equal((await a.next()).enabled, true)
  b.push({ type: 'signal', to: room.id, data: { description: 'out of range' } })
  b.push({ type: 'pose', state })
  assert.equal((await a.next()).type, 'pose')
  b.push({ type: 'signal', to: room.id, data: { description: 'hello' } })
  assert.equal((await a.next()).type, 'signal')
  b.close()
  assert.equal((await a.next()).type, 'left')
  assert.deepEqual(seen, [])
  const closed = once(a, 'close')
  a.close()
  await closed
  const stale = await join(room.code)
  assert.equal((await once(stale, 'close'))[0], 4004)
})
test('Room server rejects unrelated origins and invalid movement', { timeout: 5000 }, async (t) => {
  const join = await start(t)
  await assert.rejects(join('', 'https://invalid.example'), /403/)
  const c = await join()
  await c.next()
  c.push({ type: 'pose', state: { ...state, z: 'north' } })
  assert.equal((await once(c, 'close'))[0], 1008)
})
test(
  'A full room rejects extra visitors and frees a place after disconnection',
  { timeout: 5000 },
  async (t) => {
    const join = await start(t)
    const host = await join(),
      room = await host.next()
    const members = []
    for (let i = 1; i < 6; i++) {
      const guest = await join(room.code)
      const welcome = await guest.next()
      assert.equal(welcome.peers.length, i)
      members.push(guest)
    }
    const extra = await join(room.code)
    assert.equal((await once(extra, 'close'))[0], 4006)
    const left = host.next()
    members.pop().close()
    assert.equal((await left).type, 'left')
    const replacement = await join(room.code)
    assert.equal((await replacement.next()).peers.length, 5)
  },
)
test(
  'Concurrent seat requests reserve one place until its occupant stands',
  { timeout: 5000 },
  async (t) => {
    const join = await start(t)
    const a = await join(),
      welcome = await a.next()
    const joined = a.next()
    const b = await join(welcome.code)
    await b.next()
    await joined
    const sitting = { ...state, seated: true }
    a.push({ type: 'pose', state: sitting })
    assert.equal((await b.next()).state.seated, true)
    b.push({ type: 'pose', state: sitting })
    assert.equal((await b.next()).type, 'seatBusy')
    b.push({ type: 'pose', state: { ...sitting, area: 'Resource Centre' } })
    assert.equal((await a.next()).state.area, 'Resource Centre')
    a.push({ type: 'pose', state })
    assert.equal((await b.next()).state.seated, false)
    b.push({ type: 'pose', state: sitting })
    assert.deepEqual((await a.next()).state, sitting)
  },
)
