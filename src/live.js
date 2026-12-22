import * as T from 'three'
import { sameSeat } from './seats.js'
import { nearWicket } from './gate.js'
import { visitor } from './visitor.js'
import { proximityVoice } from './voice.js'

function label(name) {
  const canvas = document.createElement('canvas')
  canvas.width = 384
  canvas.height = 76
  const ctx = canvas.getContext('2d')
  ctx.font = 'bold 34px DM, sans-serif'
  const width = Math.min(380, ctx.measureText(name).width + 48)
  ctx.fillStyle = '#083860ed'
  ctx.beginPath()
  ctx.roundRect(192 - width / 2, 4, width, 68, 32)
  ctx.fill()
  ctx.textAlign = 'center'
  ctx.fillStyle = 'white'
  ctx.fillText(name, 192, 49, 332)
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  const tag = new T.Sprite(new T.SpriteMaterial({ map, depthWrite: false }))
  tag.scale.set(1.82, 0.36, 1)
  return tag
}

export function multiplayer(profile, pose, separate, stand) {
  const $ = (s) => document.querySelector(s)
  const peers = new Map()
  let socket,
    self,
    room = '',
    last = 0,
    timeout
  const send = (message) => {
    if (socket?.readyState === WebSocket.OPEN && socket.bufferedAmount < 65536)
      socket.send(JSON.stringify(message))
  }
  const voice = proximityVoice(send, (enabled, notice = '') => {
    $('#mic').setAttribute('aria-pressed', enabled)
    $('#mic span').textContent = enabled ? 'Turn voice off' : 'Enable nearby voice'
    $('#friends').classList.toggle('speaking', enabled)
    $('#voiceNotice').textContent = notice
  })
  $('#mic').onclick = voice.enable
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) voice.stop()
  })
  function refresh() {
    $('#memberCount').textContent = peers.size + 1
    $('#memberCount').hidden = !room
    $('#friends').setAttribute('aria-pressed', !!room)
    $('#online').hidden = !room
    $('#offline').hidden = !!room
    $('#create').disabled = $('#join').disabled = !!socket && !room
    $('#invite').textContent = room
  }
  function remove(id) {
    const peer = peers.get(id)
    if (!peer) return
    voice.drop(id)
    peer.avatar?.dispose()
    peer.row.remove()
    peers.delete(id)
    refresh()
  }
  function leave(reason = '') {
    clearTimeout(timeout)
    voice.stop()
    const old = socket
    socket = null
    old?.close()
    for (const id of peers.keys()) remove(id)
    room = ''
    self = null
    $('#liveStatus').textContent = reason
    $('#code').value = ''
    refresh()
  }
  function add(peer) {
    const row = document.createElement('li')
    const who = document.createElement('b'),
      where = document.createElement('span')
    who.textContent = peer.profile.name
    row.append(who, where)
    $('#members').append(row)
    peers.set(peer.id, { ...peer, row, where })
    refresh()
  }
  function distance(s, other) {
    return s.area === other.area ? Math.hypot(s.x - other.x, s.y - other.y, s.z - other.z) : Infinity
  }
  function receive(m) {
    if (m.type === 'joined') {
      clearTimeout(timeout)
      self = m.id
      room = m.code
      $('#liveStatus').textContent = ''
      for (const peer of m.peers) add(peer)
      if (m.busy && pose().seated && taken(pose(), pose().area)) stand()
      separate(m.peers.map((p) => p.state))
      refresh()
    } else if (m.type === 'seatBusy') {
      const current = pose()
      if (current.seated && sameSeat(m.state, current)) stand()
    } else if (m.type === 'peer') add(m.peer)
    else if (m.type === 'left') remove(m.id)
    else {
      const p = peers.get(m.id)
      if (!p) return
      if (m.type === 'pose') {
        p.state = m.state
        if (p.voice && distance(pose(), m.state) >= 16) voice.drop(m.id)
      }
      if (m.type === 'voice') {
        p.voice = m.enabled
        if (!p.voice) voice.drop(m.id)
      }
      if (m.type === 'signal' && p.voice && distance(pose(), p.state) < 16) voice.signal(m.id, m.data)
    }
  }
  function connect(code, attempt = 0, rejoining = false) {
    if (socket) return
    if (code && !/^[A-F0-9]{10}$/.test(code)) {
      $('#liveStatus').textContent = 'Enter a 10-character room code.'
      return
    }
    const url = new URL('/live', location.href)
    url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
    let ws
    try {
      ws = socket = new WebSocket(url)
    } catch {
      $('#liveStatus').textContent = 'Your browser could not open the live connection.'
      return
    }
    clearTimeout(timeout)
    $('#liveStatus').textContent = rejoining ? 'Rejoining your room…' : 'Connecting…'
    refresh()
    timeout = setTimeout(() => leave('No response from the room server.'), 9000)
    ws.onopen = () => {
      if (ws === socket)
        send({
          type: 'join',
          code,
          profile: {
            name: profile.name || 'Fresher',
            shirt: profile.shirt,
            skin: profile.skin,
            pants: profile.pants,
            year: profile.year,
          },
          state: pose(),
        })
    }
    ws.onmessage = (e) => {
      if (ws === socket) receive(JSON.parse(e.data))
    }
    ws.onclose = (e) => {
      if (ws !== socket) return
      // A manual leave clears socket first. For transport interruptions,
      // reclaim a place in the same room only. Never turn the mic back on.
      const previous = room || (rejoining ? code : '')
      const retry = room ? 1 : attempt + 1
      // During scale-out a fresh invitation can initially reach a different
      // process. Only retry the submitted code, never create a replacement room.
      const lookup = !previous && code && e.code === 4004 && retry <= 2
      if (lookup || (previous && retry <= 3 && ![1008, 4006].includes(e.code))) {
        const target = previous || code
        leave(lookup ? 'Checking the room code…' : 'Connection interrupted. Rejoining…')
        $('#code').value = target
        timeout = setTimeout(() => {
          if ($('#code').value.trim().toUpperCase() === target) connect(target, retry, !!previous)
          else $('#liveStatus').textContent = ''
        }, 500 * 2 ** (retry - 1))
        return
      }
      leave(
        e.code === 4006
          ? 'This room is full.'
          : e.code === 4004
            ? previous
              ? 'Room expired. Create a new room to reconnect.'
              : 'Room not found. Check the code.'
            : 'Disconnected. You can keep exploring solo or rejoin.',
      )
      if (previous || code) $('#code').value = previous || code
    }
  }
  $('#create').onclick = () => connect('')
  $('#joinRoom').onsubmit = (e) => {
    e.preventDefault()
    connect($('#code').value.toUpperCase().trim())
  }
  $('#leave').onclick = () => leave()
  $('#copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(room)
      $('#liveStatus').textContent = 'Code copied.'
    } catch {
      $('#liveStatus').textContent = 'Select the room code to copy it manually.'
    }
  }
  window.addEventListener('pagehide', () => leave())
  function detach() {
    for (const p of peers.values()) p.avatar?.root.removeFromParent()
  }
  function update(now, dt, scene) {
    if (!room) return
    const state = pose()
    const broadcast = now - last >= 90
    if (broadcast) {
      send({ type: 'pose', state })
      last = now
    }
    for (const p of peers.values()) {
      const s = p.state,
        d = distance(state, s)
      voice.update(p.id, p.voice ? d : Infinity, self < p.id)
      if (broadcast)
        p.where.textContent =
          (d === Infinity ? s.area || 'Outside' : Math.round(d) + ' m away') +
          (p.voice ? ' · Voice' : '')
      if (d > 85 || d < 0.52) {
        if (p.avatar) p.avatar.root.visible = false
        continue
      }
      if (!p.avatar) {
        p.avatar = visitor(p.profile)
        p.tag = label(p.profile.name)
        p.avatar.root.add(p.tag)
      }
      const { root, animate } = p.avatar
      const snap =
        !root.visible ||
        root.parent !== scene ||
        Math.hypot(root.position.x - s.x, root.position.z - s.z) > 4 ||
        p.sitting !== s.seated
      if (root.parent !== scene) scene.add(root)
      root.visible = true
      p.sitting = s.seated
      const t = snap ? 1 : 1 - Math.exp(-dt * 14)
      root.position.x += (s.x - root.position.x) * t
      root.position.y += (s.y - root.position.y) * t
      root.position.z += (s.z - root.position.z) * t
      const delta = s.yaw - root.rotation.y
      root.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * t
      p.tag.position.y = s.seated ? 1.63 : 2.14
      p.tag.visible = d < 30
      // Infer signed movement from successive positions. A reversing rider
      // and a visitor backing away must not play a forward stride.
      if (snap) p.backwards = false
      else if (p.previous && p.previous !== s) {
        const dx = s.x - p.previous.x,
          dz = s.z - p.previous.z
        if (Math.hypot(dx, dz) > 0.01) p.backwards = dx * Math.sin(s.yaw) + dz * Math.cos(s.yaw) > 0
      }
      p.previous = s
      animate(dt, s.speed, s.ride, Math.sin(delta), s.seated, p.backwards)
    }
  }
  function atGate() {
    let foot = false,
      road = false
    for (const { state: s } of peers.values()) {
      if (s.area) continue
      if (!s.ride && nearWicket(s.x, s.z)) foot = true
      if (s.ride && Math.abs(s.x) < 14 && Math.abs(s.z) < 3.85) road = true
    }
    return { foot, road }
  }
  function taken(seat, area) {
    if (!seat) return false
    for (const { state: s } of peers.values()) {
      if (s.seated && sameSeat({ ...seat, area }, s)) return true
    }
    return false
  }
  function markers(c, project) {
    c.save()
    for (const { state, profile } of peers.values()) {
      if (state.area) continue
      const [x, z] = project([state.x, state.z])
      c.fillStyle = '#006a54'
      c.beginPath()
      c.arc(x, z, 16, 0, 2 * Math.PI)
      c.fill()
      c.strokeStyle = 'white'
      c.lineWidth = 2
      c.stroke()
      c.fillStyle = 'white'
      c.font = 'bold 21px DM'
      c.textAlign = 'center'
      c.fillText(profile.name[0].toUpperCase(), x, z + 7)
    }
    c.restore()
  }
  return { leave, update, detach, atGate, taken, markers }
}
