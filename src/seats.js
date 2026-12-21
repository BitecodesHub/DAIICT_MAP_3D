// Seat coordinates are local to the building. Allow for sliding along a bench.
export function sameSeat(a, b) {
  return a.area === b.area && Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 0.58
}

// Path benches face the walk. Only offer the two places from the front,
// leaving the visitor's original standing position clear for getting up.
export function benchSeat(benches, [x, z], yaw, taken = () => false) {
  let best = 1.48,
    choice
  for (const b of benches) {
    if (Math.abs(x - b.x) > 2.2 || Math.abs(z - b.z) > 2.2) continue
    const s = Math.sin(b.yaw),
      c = Math.cos(b.yaw)
    if ((x - b.x) * s + (z - b.z) * c < 0.32) continue
    for (const side of [-0.44, 0.44]) {
      const seat = { x: b.x + c * side, z: b.z - s * side, y: 0.025, yaw: b.yaw + Math.PI, bench: true }
      const dx = x - seat.x,
        dz = z - seat.z,
        d = Math.hypot(dx, dz)
      if (d >= best || dx * Math.sin(yaw) + dz * Math.cos(yaw) < d * 0.48 || taken(seat)) continue
      best = d
      choice = seat
    }
  }
  return choice
}
