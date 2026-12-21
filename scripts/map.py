"""Convert a local OSM map.json export into metre coordinates relative to the main gate.
BBox 72.6258,23.18545,72.6304,23.19135. Run from the project directory.
"""
import json
import sys
from pathlib import Path

items = json.loads(Path(sys.argv[1]).read_text())['elements']
nodes = {n['id']: [round((n['lon'] - 72.6296684)*102320, 2),
                   round((23.1885716 - n['lat'])*111320, 2)]
         for n in items if n['type'] == 'node'}
entrances = {n['id'] for n in items if n['type']=='node' and n.get('tags',{}).get('entrance') == 'yes'}
ways = {w['id']: w for w in items if w['type'] == 'way'}

# Keep footway endpoints only when the identical source node is also
# part of the facade. Proximity alone is ambiguous at shared corners.
footway_ends = {
    n: w['id'] for w in ways.values() if w.get('tags',{}).get('highway') == 'footway'
    for n in (w['nodes'][0], w['nodes'][-1]) if n not in entrances
}

def points(w):
    return [nodes[i] for i in w['nodes']]

boundary = points(ways[398144592])
def inside(x, z):
    return sum(1 for (a,b),(c,d) in zip(boundary,boundary[1:])
               if (b>z) != (d>z) and x < a+(z-b)*(c-a)/(d-b)) % 2

for rel in items:
    if rel['type'] == 'relation' and rel.get('tags',{}).get('building'):
        for member in rel['members']:
            if member['role'] == 'outer':
                outer = ways[member['ref']]
                outer['tags'] = rel['tags']
                outer['holes'] = [points(ways[m['ref']]) for m in rel['members'] if m['role']=='inner']

data = {'source':'© OpenStreetMap contributors, ODbL https://www.openstreetmap.org/copyright',
        'boundary':boundary,'paths':[], 'buildings':[], 'areas':[]}
# Nodes establish positions only. Do not infer a building outline or entrance.
data['referencePoints'] = [
    dict(id=n['id'],point=nodes[n['id']],name='Water well' if n['tags'].get('man_made')=='water_well' else 'K Wing')
    for n in items if n['type']=='node' and inside(*nodes[n['id']]) and
    (n.get('tags',{}).get('man_made')=='water_well' or n.get('tags',{}).get('name')=='K Wing')
]
for wid,way in ways.items():
    t = way.get('tags',{})
    pts = points(way)
    name = t.get('name','')
    if t.get('highway') in ('service','footway','residential','tertiary'):
        if any(inside(*p) for p in pts) or any(abs(x)<1 and abs(z)<1 for x,z in pts):
            data['paths'].append(dict(road=t['highway']!='footway', pts=pts))
        continue
    if not all(-370<x<60 and -295<z<333 for x,z in pts) or wid==398144592:
        continue
    x,z = [sum(a)/len(a) for a in zip(*pts)]
    if not inside(x,z):
        continue
    if t.get('building') and t['building']!='corridor' and wid!=1374932457:
        levels = int(t.get('building:levels', 3 if 'Wing' in name else 2))
        if t['building']=='roof' or t['building']=='public' or (not name and 'building:levels' not in t):
            levels=1
        building = dict(name=name,levels=levels,pts=pts,holes=way.get('holes',[]),roof=t['building']=='roof')
        if t.get('roof:shape') == 'gabled' and t.get('amenity') == 'motorcycle_parking':
            building['parkingGable'] = wid
        tagged = [[j,n] for j,n in enumerate(way['nodes'][:-1]) if n in entrances]
        if tagged:
            building['entrances'] = tagged
        approaches = [[j,n,footway_ends[n]] for j,n in enumerate(way['nodes'][:-1]) if n in footway_ends]
        if approaches:
            building['approaches'] = approaches
        data['buildings'].append(building)
    elif t.get('natural') or t.get('leisure') or t.get('amenity')=='parking':
        data['areas'].append(dict(name=name,kind=t.get('natural',t.get('leisure','parking')),pts=pts))
Path('src/map.json').write_text(json.dumps(data,separators=(',',':'))+'\n')
for key in ['buildings','areas','paths']:
    print(key,len(data[key]))
print([(b['name'],b['levels']) for b in data['buildings']])
