import { sameSeat } from '../src/seats.js'
import { randomBytes, randomUUID } from 'node:crypto'
import { WebSocketServer, WebSocket } from 'ws'

function visitor(p) {
  if (!p || typeof p.name !== 'string' || !['string', 'number'].includes(typeof p.year)) return
  const result = {
    name:
      p.name
        .normalize()
        .replace(/[\p{Cc}\p{Cf}]/gu, '')
        .trim()
        .slice(0, 24) || 'Fresher',
    year: String(p.year),
  }
  if (!/^(200[4-9]|20[1-3]\d|2040)$/.test(result.year)) return
  for (const k of ['skin', 'shirt', 'pants']) {
    if (typeof p[k] !== 'string' || !/^#[0-9a-f]{6}$/i.test(p[k])) return
    result[k] = p[k]
  }
  return result
}

function pose(s) {
  if (
    !s ||
    ![s.x, s.y, s.z, s.yaw, s.speed].every(Number.isFinite) ||
    Math.abs(s.x) > 500 ||
    Math.abs(s.z) > 500 ||
    Math.abs(s.y) > 100 ||
    s.speed < 0 ||
    s.speed > 14 ||
    typeof s.area !== 'string' ||
    s.area.length > 80 ||
    !['', 'cycle', 'scooter'].includes(s.ride)
  )
    return
  const { x, y, z, yaw, speed, ride, area } = s
  return { x, y, z, yaw: yaw % (Math.PI * 2), speed, ride, area, seated: s.seated === true }
}

// Each room is ephemeral. Clients cannot choose a peer id, create a specific
// invite code, or route a message beyond the room they joined.
export function attachRooms(server, { endpoint = false } = {}) {
  const rooms = new Map()
  const ws = new WebSocketServer({ noServer: true, maxPayload: 16384, perMessageDeflate: false })
  function upgrade(req, socket, head) {
    if (!endpoint && req.url !== '/live') return
    const origin = req.headers.origin
    if (
      !origin ||
      !['http://' + req.headers.host, 'https://' + req.headers.host].includes(origin) ||
      ws.clients.size >= 256
    ) {
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
      return
    }
    ws.handleUpgrade(req, socket, head, (client) => ws.emit('connection', client))
  }
  server.on('upgrade', upgrade)
  const send = (client, msg) => {
    if (client.readyState === WebSocket.OPEN) {
      if (client.bufferedAmount > 256 * 1024) client.terminate()
      else client.send(JSON.stringify(msg))
    }
  }
  const info = (c) => ({ id: c.id, profile: c.profile, state: c.state, voice: c.voice })
  ws.on('connection', (c) => {
    c.id = randomUUID()
    c.alive = true
    c.voice = false
    let code,
      room,
      tokens = 50,
      last = Date.now()
    const deadline = setTimeout(() => c.close(1008, 'Join timeout'), 10000)
    const announce = (msg) => {
      for (const peer of room.values()) if (peer !== c) send(peer, msg)
    }
    // Resolve near-simultaneous seat choices in arrival order. Both clients
    // may still have the old view of the room when they press Sit down.
    const conflict = (state) => {
      if (!state.seated) return false
      for (const other of room.values()) {
        if (other !== c && other.state.seated && sameSeat(state, other.state)) return true
      }
      return false
    }
    c.on('error', () => c.terminate())
    c.on('pong', () => {
      c.alive = true
    })
    c.on('message', (bytes, binary) => {
      const now = Date.now()
      tokens = Math.min(50, tokens + (now - last) * 0.025) - 1
      last = now
      if (binary || tokens < 0) return c.close(1008, 'Invalid stream')
      let m
      try {
        m = JSON.parse(bytes)
      } catch {
        return c.close(1007, 'Invalid message')
      }
      if (!room) {
        if (
          m?.type !== 'join' ||
          typeof m.code !== 'string' ||
          !(c.profile = visitor(m.profile)) ||
          !(c.state = pose(m.state))
        )
          return c.close(1008, 'Invalid profile')
        code = m.code
        if (!code) {
          do {
            code = randomBytes(5).toString('hex').toUpperCase()
          } while (rooms.has(code))
          rooms.set(code, new Map())
        }
        room = rooms.get(code)
        if (!room) return c.close(4004, 'Room not found')
        if (room.size >= 6) {
          room = null
          return c.close(4006, 'Room full')
        }
        clearTimeout(deadline)
        const busy = conflict(c.state)
        send(c, { type: 'joined', code, id: c.id, peers: Array.from(room.values(), info), busy })
        if (busy) c.state.seated = false
        room.set(c.id, c)
        announce({ type: 'peer', peer: info(c) })
      } else if (m?.type === 'pose') {
        const state = pose(m.state)
        if (!state) return c.close(1008, 'Invalid movement')
        if (conflict(state)) return send(c, { type: 'seatBusy', state })
        c.state = state
        announce({ type: 'pose', id: c.id, state })
      } else if (m?.type === 'voice') {
        c.voice = m.enabled === true
        announce({ type: 'voice', id: c.id, enabled: c.voice })
      } else if (m?.type === 'signal' && c.voice) {
        const peer = room.get(m.to)
        if (!peer?.voice || peer === c) return
        const a = c.state,
          b = peer.state
        if (a.area === b.area && Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 16)
          send(peer, { type: 'signal', id: c.id, data: m.data })
      }
    })
    c.on('close', () => {
      clearTimeout(deadline)
      if (!room) return
      room.delete(c.id)
      announce({ type: 'left', id: c.id })
      if (!room.size) rooms.delete(code)
    })
  })
  const heartbeat = setInterval(() => {
    for (const c of ws.clients) {
      if (!c.alive) c.terminate()
      else {
        c.alive = false
        c.ping()
      }
    }
  }, 20000)
  heartbeat.unref()
  const dispose = () => {
    server.off('close', dispose)
    clearInterval(heartbeat)
    server.off('upgrade', upgrade)
    for (const c of ws.clients) c.terminate()
    ws.close()
  }
  server.once('close', dispose)
  return dispose
}
