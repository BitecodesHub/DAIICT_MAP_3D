// Looking into campus along -X, the pedestrian wicket is on the left (+Z).
export const footZ = 4.47
export const roadHalfWidth = 3.6
export const gateArrival = [23, footZ]
export const gateHeading = (ride, x = gateArrival[0]) =>
  Math.PI / 2 - (ride ? Math.atan2(footZ - 1.7, x) : 0)
const onFoot = (z) => Math.abs(z - footZ) <= 0.32
const onRoad = (z) => Math.abs(z) <= roadHalfWidth - 0.36
export const nearWicket = (x, z) => Math.abs(x) < 4.85 && Math.abs(z - footZ) < 1.05
const alongsideGate = (x, ride) => (ride ? x >= -1.73 && x <= 1.23 : x >= -1.13 && x <= 0.65)
export const inThreshold = (x, z) => alongsideGate(x, true) && Math.abs(z) <= 14
// Plan for the open pedestrian lane, ignoring the animation state.
export const walkingLane = (x, z) => !alongsideGate(x, '') || Math.abs(z) > 14 || onFoot(z)

// The apron extends beyond the mapped boundary. Keep the cabin, sign wall,
// jambs and fence solid even while both openings are in use.
export function gateBlocked(x, z) {
  if (Math.abs(x) < 0.56 && Math.abs(z) >= 14 && Math.abs(z) < 22.3) return true
  if (x < -4.45 || x >= 36 || Math.abs(z) >= 14) return
  if (x > 0.62) return false
  if (z > 4.8 && z < 11.5) return true
  if (x < -1.12) return false
  if (x < -0.65) return z < -3.54 && z > -10.7
  return !onFoot(z) && !onRoad(z)
}

const vehicles = new Set(['cycle', 'scooter', 'bike'])
export function gateController(animate) {
  let foot = 0,
    road = 0
  const advance = (v, open, dt) => (open ? Math.min(1, v + dt / 0.68) : Math.max(0, v - dt / 0.95))
  const smooth = (t) => t * t * (3 - 2 * t)
  return {
    update(x, z, dt, ride, passer, guestRide = false) {
      const vehicle = vehicles.has(ride)
      const nextFoot = advance(foot, passer || (!ride && nearWicket(x, z)), dt)
      const nextRoad = advance(
        road,
        guestRide || (vehicle && Math.abs(x) < 14 && Math.abs(z) < 3.85),
        dt,
      )
      if (nextFoot === foot && nextRoad === road) return false
      foot = nextFoot
      road = nextRoad
      animate(smooth(foot), smooth(road))
      return true
    },
    allows(x, z, ride) {
      if (!alongsideGate(x, ride) || Math.abs(z) > 14) return true
      // A passing NPC or a still-closing panel must never grant access
      // to the wrong lane. Keep the entire wheelbase clear of the grille.
      return ride ? vehicles.has(ride) && onRoad(z) && road === 1 : onFoot(z) && foot === 1
    },
  }
}
