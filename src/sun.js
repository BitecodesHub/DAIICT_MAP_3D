// NOAA fractional-year solar position approximation.
// https://gml.noaa.gov/grad/solcalc/solareqns.PDF
// The campus clock is shifted to IST before reading its UTC fields.
const radians = Math.PI / 180
const latitude = 23.1885716 * radians
const longitude = 72.6296684
export function campusSun(date, hour, goldenHour = false) {
  const year = date.getUTCFullYear()
  const start = Date.UTC(year, 0, 1)
  const days = (Date.UTC(year + 1, 0, 1) - start) / 86400000
  const day = Math.floor((date.getTime() - start) / 86400000)
  const gamma = ((2 * Math.PI) / days) * (day + (hour - 12) / 24)
  const { cos, sin } = Math
  const correction =
    229.18 *
    (0.000075 +
      0.001868 * cos(gamma) -
      0.032077 * sin(gamma) -
      0.014615 * cos(2 * gamma) -
      0.040849 * sin(2 * gamma))
  const tilt =
    0.006918 -
    0.399912 * cos(gamma) +
    0.070257 * sin(gamma) -
    0.006758 * cos(2 * gamma) +
    0.000907 * sin(2 * gamma) -
    0.002697 * cos(3 * gamma) +
    0.00148 * sin(3 * gamma)
  const a = sin(latitude) * sin(tilt),
    b = cos(latitude) * cos(tilt)
  // Keep the sunset preset above the horizon even in December.
  const angle = goldenHour
    ? Math.acos((sin(6 * radians) - a) / b)
    : radians * ((hour * 60 + correction + 4 * longitude - 330) / 4 - 180)
  return {
    east: -cos(tilt) * sin(angle),
    up: a + b * cos(angle),
    south: sin(latitude) * cos(tilt) * cos(angle) - cos(latitude) * sin(tilt),
  }
}
