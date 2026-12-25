import { mapControls } from './map-view.js'
import { arrivals } from './routes.js'
import { courtStair, courtDestinations, gardenTables, outlets } from './food.js'
import { gateArrival } from './gate.js'
import { readSaved, save } from './storage.js'
import canopy from './canopy.json'
import {
  boundary,
  buildings,
  paths,
  areas,
  places,
  referencePoints,
  doors,
  passageMouths,
  dist,
  inside,
} from './ground.js'

export function setupMap(teleport, enter, guide, walk, live) {
  const $ = (s) => document.querySelector(s)
  const mini = $('#mini canvas'),
    atlas = $('#atlas canvas')
  const found = new Set(
    readSaved('visited', [])
      .map((n) => (n === 'Student Activity Center 2' ? 'School of Law & Placement Cell' : n))
      .filter((n) => places.some((p) => p.name === n)),
  )
  const map = document.createElement('canvas')
  map.width = 1440
  map.height = 2100
  const ctx = map.getContext('2d')
  ctx.scale(3, 3)
  ctx.translate(390, 330)
  ctx.fillStyle = '#1e3932'
  ctx.fillRect(-390, -330, 480, 700)
  function trace(pts, fill, width) {
    ctx.beginPath()
    for (const [x, z] of pts) ctx.lineTo(x, z)
    if (width) {
      ctx.lineWidth = width
      ctx.strokeStyle = fill
      ctx.stroke()
    } else {
      ctx.fillStyle = fill
      ctx.fill()
    }
  }
  trace(boundary, '#365844')
  for (const a of [...areas].sort((a, b) => Number(a.kind === 'water') - Number(b.kind === 'water')))
    trace(a.pts, a.kind === 'water' ? '#6bc4d4' : a.kind === 'wood' ? '#294b3b' : '#547554')
  for (const [x, z, height, width] of canopy) {
    ctx.fillStyle = height > 10 ? '#193c30a0' : '#547a4391'
    ctx.beginPath()
    ctx.arc(x, z, width * 0.42, 0, Math.PI * 2)
    ctx.fill()
  }
  for (const p of paths) if (p.road) trace(p.pts, '#96a19a', 5)
  for (const b of buildings) {
    trace(b.pts, '#e9d9b9')
    for (const hole of b.holes) trace(hole, '#426345')
  }
  for (const p of paths) if (!p.road) trace(p.pts, '#a6b9bc', 1.6)
  ctx.fillStyle = '#beae95'
  for (const [x, z, yaw] of gardenTables) {
    ctx.save()
    ctx.translate(x, z)
    ctx.rotate(-yaw)
    ctx.fillRect(-1.2, -1.04, 2.4, 2.08)
    ctx.restore()
  }
  for (const { x, z, yaw, width } of outlets) {
    ctx.save()
    ctx.translate(x, z)
    ctx.rotate(-yaw)
    ctx.fillStyle = '#267f85'
    ctx.fillRect(-width / 2, 0, width, 1.7)
    ctx.restore()
  }
  ctx.fillStyle = '#d6be94'
  ctx.fillRect(-345, -120, 22, 12)
  const point = (p) => [(p[0] + 390) * 3, (p[1] + 330) * 3]
  function draw(position, yaw, door) {
    const distance = (place) => {
      if (door?.name === place.name) return 0
      const d = dist(place.point, position)
      if (place.name === 'Cafeteria Building') return Math.min(d, dist(position, [-291, 17]))
      if (place.name === 'Food Court' && courtStair(...position)) return 0
      if (place.name === 'Food Court')
        return Math.min(
          d,
          ...gardenTables.map((h) => dist(position, h)),
          ...outlets.slice(0, -1).map((s) => dist(position, s.arrival)),
        )
      if (place.name === 'Ground' && inside(position, place.pts)) return 0
      return d
    }
    const nearest = places.reduce((a, b) => (distance(a) < distance(b) ? a : b))
    if (!found.has(nearest.name) && distance(nearest) < 36) {
      found.add(nearest.name)
      save('visited', JSON.stringify([...found]))
    }
    const count = found.size + ' / ' + places.length + ' places discovered'
    if ($('#count').textContent !== count) $('#count').textContent = count
    const c = mini.getContext('2d')
    c.fillStyle = '#1e3932'
    c.fillRect(0, 0, 480, 400)
    const [x, z] = point(position)
    c.drawImage(map, 240 - x * 0.62, 200 - z * 0.62, map.width * 0.62, map.height * 0.62)
    const project = ([a, b]) => [240 + (a - position[0]) * 1.86, 200 + (b - position[1]) * 1.86]
    guide.draw(c, project)
    live.markers(c, project)
    c.fillStyle = '#fff4dd'
    c.font = 'bold 21px DM'
    c.textAlign = 'center'
    c.shadowBlur = 4
    c.shadowColor = 'black'
    c.fillText(nearest.name, 240, 168, 435)
    c.save()
    c.translate(240, 200)
    c.rotate(-yaw)
    c.beginPath()
    c.moveTo(0, -19)
    c.lineTo(12, 14)
    c.lineTo(0, 9)
    c.lineTo(-12, 14)
    c.closePath()
    c.fillStyle = '#0086e7'
    c.fill()
    c.lineWidth = 3
    c.strokeStyle = 'white'
    c.stroke()
    c.restore()
    return nearest
  }
  function go(place) {
    if (place.arrival) return teleport(place.arrival, place.yaw)
    if (place.door) return teleport(place.door.arrival, place.door.yaw)
    if (place.name === 'Main Gate · DA-IICT') return teleport(gateArrival)
    const arrival = arrivals[place.name]
    if (arrival) return teleport(...arrival)
    const p = place.point
    if (!place.pts) return teleport(gateArrival)
    teleport(p)
  }
  // Keep the marker in sync when exploring the list with a keyboard or pointer.
  let lastPosition, highlighted
  const controls = mapControls(atlas, () => open(lastPosition))
  function highlight(place) {
    if (place === highlighted || !lastPosition) return
    highlighted = place
    open(lastPosition)
  }
  function linkMarker(row, place) {
    row.onpointerenter = () => highlight(arrival(place))
    row.onpointerleave = () => highlight(null)
    row.onfocusin = () => highlight(arrival(place))
    row.onfocusout = () => highlight(null)
  }
  const notes = $('#mapNotes')
  const options = new Map()
  function arrival(place) {
    const door = options.get(place) || place.door
    return door ? { ...place, door, point: [door.x, door.z] } : place
  }
  function entranceRow(row, place) {
    const info = document.createElement('span')
    info.className = 'approach'
    const source = document.createElement('small')
    function select(door) {
      options.set(place, door)
      source.textContent = door.evidence
      source.title = door.node
        ? 'OpenStreetMap node ' + door.node
        : 'Location inferred from the simulated layout'
    }
    select(place.door)
    if (place.entrances.length > 1) {
      const picker = document.createElement('select')
      picker.setAttribute('aria-label', 'Entrance for ' + place.name)
      // Compass labels describe placement on this model, not official names.
      for (const d of place.entrances) {
        const [cx, cz] = place.point
        const side = [
          'North',
          'Northeast',
          'East',
          'Southeast',
          'South',
          'Southwest',
          'West',
          'Northwest',
        ][(Math.round((Math.atan2(d.x - cx, cz - d.z) * 4) / Math.PI) + 8) % 8]
        picker.add(new Option(side))
      }
      picker.onchange = () => {
        select(place.entrances[picker.selectedIndex])
        highlight(arrival(place))
      }
      info.append(picker)
    }
    info.append(source)
    row.append(info)
  }
  for (const site of referencePoints) {
    const link = document.createElement('a')
    link.textContent =
      site.name === 'Water well' ? 'Water well · ' + (site.point[0] < -170 ? 'west' : 'east') : site.name
    link.href = 'https://www.openstreetmap.org/node/' + site.id
    link.target = '_blank'
    link.rel = 'noopener'
    linkMarker(link, site)
    notes.append(link)
  }
  const info = document.createElement('small')
  info.textContent =
    'Map references only. Open a source to see the location. Access and dimensions are unverified.'
  notes.append(info)
  function filterReferences(query, match) {
    let first = null
    for (const [index, link] of notes.querySelectorAll('a').entries()) {
      link.hidden = !/well|wing/i.test(query) || !match(link.textContent, '', query)
      if (!link.hidden) first ??= referencePoints[index]
    }
    notes.hidden = !first
    highlight(first)
    return !!first
  }
  for (const place of places.flatMap((p) =>
    p.name === 'Food Court' ? [p, ...courtDestinations] : [p],
  )) {
    const btn = document.createElement('button')
    btn.textContent = place.name === 'NesCafe' ? 'Nescafé · Lounge' : place.name
    btn.onclick = () => go(arrival(place))
    const row = document.createElement('div')
    row.dataset.tags = place.tags || ''
    const route = document.createElement('button')
    route.textContent = 'Walk'
    route.setAttribute('aria-label', 'Walk to ' + place.name)
    route.onclick = () => walk(arrival(place))
    linkMarker(row, place)
    row.append(btn, route)
    if (place.door) {
      const inside = document.createElement('button')
      inside.textContent = 'Enter'
      inside.setAttribute('aria-label', 'Enter ' + place.name)
      inside.onclick = () => enter(arrival(place).door)
      row.append(inside)
      entranceRow(row, place)
    }
    $('#places').append(row)
  }
  atlas.onclick = (e) => {
    const p = controls.select(e)
    if (!p) return
    if (controls.camera.zoom >= 2.5) {
      const hit = doors.find((d) => Math.hypot(d.x - p[0], d.z - p[1]) < 2.2)
      if (hit) return go({ door: hit })
    }
    const ref = referencePoints.find((site) => dist(site.point, p) < 4)
    if (ref) {
      $('#search').value = ref.name
      $('#search').dispatchEvent(new Event('input'))
      highlight(ref)
      return
    }
    // Markers can lie in courtyards or outside a concave building footprint.
    // Resolve the closest marker before testing the surrounding ground.
    let marker,
      radius = 6
    for (const place of places) {
      const d = dist(p, place.point)
      if (d < radius) {
        radius = d
        marker = place
      }
    }
    if (marker) return go(arrival(marker))
    if (gardenTables.some((h) => dist(p, h) < 5)) return go(courtDestinations[0])
    const building = places.find((b) => b.pts && inside(p, b.pts))
    if (building) go(arrival(building))
    else if (inside(p, boundary)) teleport(p)
  }
  function open(position) {
    lastPosition = position
    const c = atlas.getContext('2d')
    controls.camera.transform(c, atlas.width, atlas.height)
    c.drawImage(map, 0, 0)
    guide.draw(c, point)
    for (const place of places) {
      const [x, y] = point(place.point)
      c.fillStyle = '#0678bc'
      c.beginPath()
      c.arc(x, y, 9, 0, 2 * Math.PI)
      c.fill()
      if (!/Residence [1-4]|Substation|Room|Annex/.test(place.name)) {
        c.fillStyle = 'white'
        c.font = 'bold 30px DM'
        c.textAlign = 'center'
        c.lineWidth = 6
        c.strokeStyle = '#20322e'
        const label = place.name
          .replace('Student Activity Center ', 'SAC ')
          .replace('School of Law & Placement Cell', 'Law / Placement')
          .replace('Lecture Theatre ', 'LT ')
          .replace('House of Residence Women', 'HoR W')
          .replace('Faculty Block ', 'FB ')
          .replace('Cafeteria Building', 'Cafeteria')
        const baseline =
          place.name === 'Food Court' ? y - 40 : place.name === 'Cafeteria Building' ? y + 29 : y - 15
        c.strokeText(label, x, baseline)
        c.fillText(label, x, baseline)
      }
    }
    for (const site of referencePoints) {
      const [u, v] = point(site.point)
      c.beginPath()
      c.arc(u, v, 10, 0, 2 * Math.PI)
      c.fillStyle = '#fff'
      c.fill()
      c.strokeStyle = '#005786'
      c.lineWidth = 5
      c.stroke()
    }
    if (controls.camera.zoom >= 2.5) {
      // Keep the six mapped through-passages clear and distinct from room doors.
      for (const { point: p } of passageMouths) {
        const [x, y] = point(p)
        c.fillStyle = '#fff'
        c.fillRect(x - 4, y - 4, 8, 8)
      }
      for (const door of doors) {
        const [x, y] = point([door.x, door.z])
        c.beginPath()
        c.arc(x, y, 5, 0, Math.PI * 2)
        c.strokeStyle = '#073960'
        c.lineWidth = 2
        c.fillStyle = door.evidence === 'Mapped entrance' ? '#0079af' : '#fff'
        c.fill()
        c.stroke()
      }
    }
    live.markers(c, point)
    c.beginPath()
    c.arc(...point(position), 18, 0, 2 * Math.PI)
    c.fillStyle = '#00aeff'
    c.fill()
    c.strokeStyle = 'white'
    c.stroke()
    const target = highlighted?.point || highlighted?.arrival
    if (target) {
      c.beginPath()
      c.arc(...point(target), 29 / controls.camera.zoom, 0, Math.PI * 2)
      c.strokeStyle = 'white'
      c.lineWidth = 16 / controls.camera.zoom
      c.stroke()
      c.strokeStyle = '#0074c7'
      c.lineWidth = 9 / controls.camera.zoom
      c.stroke()
    }
  }
  return {
    draw,
    open(pos) {
      lastPosition = pos
      highlighted = null
      controls.reset()
    },
    filterReferences,
  }
}
