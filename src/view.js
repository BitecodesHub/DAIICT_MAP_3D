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

// Graphics stays at the selected preset until the visitor changes it.
export function qualityControl(onChange) {
  return {
    select(mode) {
      onChange(mode === 'low' ? 1 : 2)
    },
  }
}

// Low retains the previous high-detail drawing budget. High uses a larger
// buffer where the display and GPU can benefit from it.
export function renderRatio(width, height, deviceRatio, level) {
  const pixels = level === 2 ? 9_000_000 : 3_200_000
  const limit = level === 2 ? 2.5 : 1.65
  return Math.min(deviceRatio || 1, limit, Math.sqrt(pixels / Math.max(1, width * height)))
}
