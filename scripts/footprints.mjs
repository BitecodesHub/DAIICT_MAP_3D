// Generate a reviewable inventory without the browser or a second copy of the map.
import { buildings, center, doors } from '../src/ground.js'
import { floorPlan } from '../src/plan.js'

const area = (pts) =>
  Math.abs(pts.slice(1).reduce((sum, [x, z], j) => sum + pts[j][0] * z - pts[j][1] * x, 0)) / 2
const rounded = (n) => Number(n.toFixed(1))
const pair = (point) => point.map(rounded).join(', ')
const row = (values) => console.log('| ' + values.join(' | ') + ' |')
console.log('# Campus footprint and portal inventory\n')
console.log(
  'Run `node scripts/footprints.mjs > docs/footprints.md` to regenerate. Based on [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL, in the [local extraction](../src/map.json). Values are computed from the model. They have no survey accuracy guarantee.\n',
)
console.log(
  'Coordinates are metres east and south of the main gate. Centres use axis-aligned bounds. Spans are the east–west and north–south extents of those bounds. Plan areas exclude courtyard holes. A mapped entrance coincides with an entrance tag in the converted data. A path endpoint is a shared wall and footway node. Both path endpoints and estimates remain inferred. Interior levels are playable levels only.\n',
)
row(['#', 'Place', 'Centre (m)', 'Span (m)', 'Area (m²)', 'Levels', 'Portals (east, south) and source'])
row(['---:', '---', '---', '---', '---:', '---:', '---'])
let mapped = 0,
  pathEnds = 0
buildings.forEach((b, i) => {
  const [x, z] = center(b.pts)
  const w = Math.max(...b.pts.map(([u]) => 2 * (u - x))),
    d = Math.max(...b.pts.map(([, v]) => 2 * (v - z)))
  const locations = (b.doors || []).map((door) => {
    if (door.evidence === 'Mapped entrance') mapped++
    if (door.evidence === 'Path endpoint') pathEnds++
    const source = door.node
      ? '[' + door.evidence + ' ' + door.node + '](https://www.openstreetmap.org/node/' + door.node + ')'
      : door.evidence
    return pair([door.x, door.z]) + ' ' + source
  })
  row([
    i,
    b.name || 'Open shelter',
    pair([x, z]),
    rounded(w) + ' × ' + rounded(d),
    Math.round(area(b.pts) - b.holes.reduce((sum, h) => sum + area(h), 0)),
    b.doors ? floorPlan(b.name).floors.length : '—',
    locations.join('<br>') || '—',
  ])
})
console.log(
  '\n' +
    mapped +
    ' of ' +
    doors.length +
    ' portals coincide with mapped entrance points. Another ' +
    pathEnds +
    ' coincide with path endpoints. See [the reference audit](../CAMPUS-AUDIT.md) for passage and shared-node exceptions.',
)
