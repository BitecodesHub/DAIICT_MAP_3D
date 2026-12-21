// A stale profile or a browser that blocks storage shouldn't prevent a visit.
export function readSaved(key, fallback) {
  try {
    const stored = localStorage.getItem(key)
    if (key === 'ambience' && stored === 'off') return false
    const value = JSON.parse(stored)
    if (
      value === null ||
      typeof value !== typeof fallback ||
      Array.isArray(value) !== Array.isArray(fallback)
    )
      return fallback
    return value
  } catch {
    return fallback
  }
}
export function save(key, value) {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* This visit can run without persistence. */
  }
}

// A syntactically valid saved object may have fields from an older version.
// Only pass supported values to Three.js, the profile form and the room server.
export function visitorProfile(saved, year = new Date().getFullYear()) {
  const profile = {
    shirt: '#2f6fa8',
    skin: '#c99b77',
    pants: '#1f2a38',
    year: Math.max(2004, Math.min(2040, year)),
    name: typeof saved.name === 'string' ? saved.name.slice(0, 24) : '',
    wing: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'L&M', 'HoR W'].includes(saved.wing)
      ? saved.wing
      : '',
  }
  if (
    ['number', 'string'].includes(typeof saved.year) &&
    Number.isInteger(+saved.year) &&
    +saved.year >= 2004 &&
    +saved.year <= 2040
  )
    profile.year = +saved.year
  for (const k of ['shirt', 'pants', 'skin']) {
    if (typeof saved[k] === 'string' && /^#[0-9a-f]{6}$/i.test(saved[k]))
      profile[k] = saved[k].toLowerCase()
  }
  return profile
}
