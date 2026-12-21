// Sweep both corners of the near plane as well as its centre.
export function cameraReach(x, z, yaw, pitch, desired, obstructed) {
  const u = Math.sin(yaw),
    v = Math.cos(yaw),
    slope = Math.cos(pitch)
  for (let s = 0.28; s < desired + 0.16; s += 0.16) {
    const a = x + u * s * slope,
      b = z + v * s * slope
    if (
      obstructed(a, b) ||
      obstructed(a + 0.21 * v, b - 0.21 * u) ||
      obstructed(a - 0.21 * v, b + 0.21 * u)
    )
      return Math.min(desired, Math.max(0.18, s - 0.29))
  }
  return desired
}

// Use sustained frame times so loading a building doesn't downshift quality.
export function qualityControl(onChange, initial = 2) {
  let level = 2,
    auto = true,
    sum = 0,
    frames = 0,
    fast = 0
  function change(next) {
    level = next
    sum = frames = fast = 0
    onChange(level)
  }
  return {
    select(mode) {
      auto = mode === 'auto'
      change(auto ? initial : mode === 'low' ? 0 : mode === 'medium' ? 1 : 2)
    },
    sample(ms) {
      if (!auto || ms <= 0 || ms > 450) return
      sum += ms
      frames++
      if (sum < 2400 || frames < 10) return
      const mean = sum / frames
      sum = frames = 0
      fast = mean < 21 ? fast + 1 : 0
      if (mean > 33 && level > 0) change(level - 1)
      else if (fast >= 4 && level < 2) change(level + 1)
    },
  }
}
