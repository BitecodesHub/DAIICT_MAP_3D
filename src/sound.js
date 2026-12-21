// The garden, shoe impacts and motor all share one short noise buffer.
// Create the context only in response to a gesture and respect the local mute setting.
export function campusSound() {
  const ctx = new AudioContext()
  const bus = ctx.createGain()
  bus.gain.value = 0.45
  bus.connect(ctx.destination)
  const samples = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
  const data = samples.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  function noise(freq, level) {
    const src = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      gain = ctx.createGain()
    src.buffer = samples
    src.loop = true
    filter.type = 'bandpass'
    filter.frequency.value = freq
    filter.Q.value = 0.77
    gain.gain.value = level
    src.connect(filter).connect(gain).connect(bus)
    src.start()
    return gain.gain
  }
  const breeze = noise(540, 0.023),
    wheels = noise(1900, 0),
    water = noise(3400, 0)
  const engine = ctx.createOscillator(),
    rpm = ctx.createGain()
  engine.type = 'triangle'
  rpm.gain.value = 0
  engine.connect(rpm).connect(bus)
  engine.start()
  function chirp(t, hz, pan) {
    const osc = ctx.createOscillator(),
      amp = ctx.createGain(),
      place = ctx.createStereoPanner()
    place.pan.value = pan
    osc.frequency.setValueAtTime(hz, t)
    osc.frequency.exponentialRampToValueAtTime(hz * 1.39, t + 0.068)
    osc.frequency.exponentialRampToValueAtTime(hz * 0.85, t + 0.157)
    amp.gain.setValueAtTime(0, t)
    amp.gain.linearRampToValueAtTime(0.016, t + 0.025)
    amp.gain.exponentialRampToValueAtTime(0.0001, t + 0.17)
    osc.connect(amp).connect(place).connect(bus)
    osc.start(t)
    osc.stop(t + 0.18)
  }
  const echo = ctx.createDelay(0.3),
    reflection = ctx.createGain()
  echo.delayTime.value = 0.095
  reflection.gain.value = 0.22
  echo.connect(reflection).connect(bus)
  const vents = noise(145, 0)
  function step(t, inside) {
    const s = ctx.createBufferSource(),
      amp = ctx.createGain(),
      f = ctx.createBiquadFilter()
    s.buffer = samples
    const tone = {
      Stairs: 1290,
      Landing: 1080,
      Corridor: 985,
      lecture: 370,
      sport: 470,
      dorm: 630,
      library: 515,
    }
    f.frequency.value = (tone[inside] || (inside ? 740 : 280)) + Math.random() * 100
    amp.gain.setValueAtTime(0.001, t)
    amp.gain.linearRampToValueAtTime(inside === 'library' ? 0.32 : 0.57, t + 0.012)
    amp.gain.exponentialRampToValueAtTime(0.001, t + 0.18)
    s.connect(f).connect(amp).connect(bus)
    if (inside) amp.connect(echo)
    s.start(t, Math.random(), 0.2)
  }
  let next = 1,
    foot = 0
  function update(dt, speed, ride, position, dark, inside = false) {
    const t = ctx.currentTime
    vents.setTargetAtTime(
      inside === 'lab' || inside === 'electronics' ? 0.043 : inside ? 0.012 : 0,
      t,
      0.25,
    )
    const pond = Math.max(0, 1 - Math.hypot(position[0] + 79, position[1]) / 32)
    breeze.setTargetAtTime(inside ? 0.007 : 0.016 + 0.006 * Math.sin(t * 0.71) + speed * 0.003, t, 0.4)
    water.setTargetAtTime(inside ? 0 : pond * 0.02, t, 0.24)
    wheels.setTargetAtTime(ride ? speed * 0.0018 : 0, t, 0.16)
    engine.frequency.setTargetAtTime(49 + speed * 6 + Math.sin(t * 16), t, 0.08)
    rpm.gain.setTargetAtTime(ride === 'scooter' ? 0.038 + speed * 0.002 : 0, t, 0.11)
    if (!inside && t > next && dark < 0.72) {
      const hz = Math.random() * 1300 + 1930,
        pan = Math.random() * 1.8 - 0.9
      chirp(t, hz, pan)
      chirp(t + 0.22, hz * 1.07, pan)
      next = t + 4 + Math.random() * 10
    }
    if (!ride && speed > 0.1) {
      foot += (dt * speed) / (inside === 'Stairs' ? 0.48 : 0.75 + Math.max(0, speed - 1.65) * 0.25)
      if (foot >= 1) {
        step(t, inside)
        foot %= 1
      }
    }
  }
  return {
    update,
    close: () => ctx.close(),
    pause: () => ctx.suspend(),
    resume: () => ctx.resume(),
  }
}
