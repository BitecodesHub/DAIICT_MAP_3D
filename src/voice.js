// Voice is opt-in on both ends. Disconnect tracks outside earshot instead
// of relying only on volume at the receiver.
export function proximityVoice(send, status) {
  let stream,
    request = 0,
    pendingMic = false
  const calls = new Map()
  const retryAfter = new Map()
  function failed(id, message) {
    drop(id)
    retryAfter.set(id, performance.now() + 5000)
    status(true, message)
  }
  function drop(id) {
    retryAfter.delete(id)
    const call = calls.get(id)
    if (!call) return
    calls.delete(id)
    call.pc.ontrack = call.pc.onicecandidate = call.pc.onconnectionstatechange = null
    call.pc.close()
    call.audio.srcObject = null
    call.audio.remove()
  }
  function stop() {
    request++
    pendingMic = false
    retryAfter.clear()
    stream?.getTracks().forEach((t) => {
      t.onended = null
      t.stop()
    })
    stream = null
    for (const id of calls.keys()) drop(id)
    send({ type: 'voice', enabled: false })
    status(false)
  }
  async function enable() {
    if (stream || pendingMic) return stop()
    pendingMic = true
    status(false, 'Waiting for microphone permission…')
    const token = ++request
    try {
      if (!window.RTCPeerConnection || !navigator.mediaDevices?.getUserMedia) throw Error()
      const audio = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
        video: false,
      })
      if (token !== request || document.hidden) {
        audio.getTracks().forEach((t) => t.stop())
        return
      }
      stream = audio
      stream.getAudioTracks()[0].onended = stop
      send({ type: 'voice', enabled: true })
      status(true)
    } catch {
      if (token === request)
        status(false, 'Microphone unavailable. Check permissions and use HTTPS or localhost.')
    } finally {
      if (token === request) pendingMic = false
    }
  }
  function link(id) {
    const existing = calls.get(id)
    if (existing) return existing
    const iceServers = JSON.parse(import.meta.env.VITE_ICE_SERVERS || '[]')
    const pc = new RTCPeerConnection({ iceServers })
    const audio = document.createElement('audio')
    audio.autoplay = true
    audio.hidden = true
    audio.volume = 0
    document.body.append(audio)
    const call = { pc, audio, pending: [], created: performance.now() }
    calls.set(id, call)
    pc.ontrack = (e) => {
      audio.srcObject = e.streams[0]
      audio.play().catch(() => {
        if (calls.get(id) === call) status(true, 'Tap the voice button again to reconnect audio.')
      })
    }
    pc.onicecandidate = (e) => {
      if (e.candidate) send({ type: 'signal', to: id, data: { candidate: e.candidate } })
    }
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' && calls.get(id) === call) {
        failed(id, 'Voice could not connect on this network.')
      }
    }
    for (const track of stream.getAudioTracks()) pc.addTrack(track, stream)
    return call
  }
  async function describe(id, pc) {
    await pc.setLocalDescription()
    if (calls.get(id)?.pc === pc)
      send({ type: 'signal', to: id, data: { description: pc.localDescription } })
  }
  async function signal(id, data) {
    if (!stream) return
    try {
      const { pc, pending } = link(id)
      if (data?.candidate) {
        if (pc.remoteDescription) await pc.addIceCandidate(data.candidate)
        else if (pending.length < 48) pending.push(data.candidate)
      } else if (['offer', 'answer'].includes(data?.description?.type)) {
        await pc.setRemoteDescription(data.description)
        if (data.description.type === 'offer') await describe(id, pc)
        for (const c of pending.splice(0)) await pc.addIceCandidate(c)
      }
    } catch {
      if (calls.has(id)) status(true, 'Voice connection interrupted. Try reconnecting.')
    }
  }
  function update(id, d, initiator) {
    if (!stream || d >= 16) return drop(id)
    if (performance.now() < retryAfter.get(id)) return
    if (!calls.has(id) && initiator) {
      try {
        const pc = link(id).pc
        describe(id, pc).catch(() => {
          if (calls.get(id)?.pc === pc) failed(id, 'Voice connection interrupted. Retrying…')
        })
      } catch {
        failed(id, 'Check voice server configuration.')
      }
    }
    const call = calls.get(id)
    if (call && call.pc.connectionState === 'new' && performance.now() - call.created > 12000)
      return failed(id, 'Voice connection timed out. Retrying…')
    if (call) call.audio.volume = Math.min(1, Math.max(0, (16 - d) / 12)) ** 2
  }
  return { enable, drop, signal, update, stop }
}
