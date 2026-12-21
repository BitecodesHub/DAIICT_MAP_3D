const simplify = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
const aliases = {
  'resource centre': 'rc library resource center',
  'lotus pond': 'lp',
  'school of law placement cell': 'sac 2 sol placements student activity center 2',
  'house of residence women': 'j wing k wing hor w',
  'campus directory': 'map board',
  ground: 'football cricket',
  oat: 'open air theatre',
  'food court': 'outdoor canteen cafeteria stalls',
  'cafeteria building': 'mess indoor dining',
}
export function matchesPlace(label, tags, query) {
  const name = simplify(label)
  const q = simplify(query)
  if (!q) return true
  const short = name
    .replace('lecture theatre', 'lt')
    .replace('faculty block', 'fb')
    .replace('student activity center', 'sac')
  const terms = [name, short, aliases[name] || '', simplify(tags)]
  // Shorthands are words. For example RC must not match "sugarcane".
  const compact = q.replaceAll(' ', '')
  const abbr = /^(rc|lp|lt|fb|sac|oat|sol|cep)(\d*)$/.exec(compact)
  if (abbr) {
    const re = new RegExp('\\b' + abbr[1] + (abbr[2] ? ' *' + abbr[2] : '') + '\\b')
    return terms.some((s) => re.test(s))
  }
  return terms.some((s) => s.includes(q) || s.replaceAll(' ', '').includes(compact))
}
