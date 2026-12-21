"""Fit entrances to mapped facades. Run with uv run --with shapely scripts/routes.py."""

from pathlib import Path
from paving import bake
import json, math
from shapely.geometry import Polygon, LineString, Point
from shapely.ops import nearest_points, unary_union
from shapely import prepare

root = Path(__file__).resolve().parents[1] / "src"
data = json.loads((root / "map.json").read_text())
site = Polygon(data["boundary"])
solids = {}
for i, b in enumerate(data["buildings"]):
    if b["roof"] or b["name"] == "OAT":
        continue
    poly = Polygon(b["pts"], b["holes"])
    solids[i] = poly
obstacles = unary_union(
    [
        *solids.values(),
        *[Polygon(a["pts"]) for a in data["areas"] if a["kind"] == "water"],
    ]
)
prepare(obstacles)
paths = [LineString(p["pts"]) for p in data["paths"]]
links = [
    [(-94.8, -12.7), (-101, -17.1), (-106, -22.3), (-109.62, -28.72)],
    [(-216.3, 15.2), (-155, 15.2)],
    [(-200, 172), (-143, 172)],
    [(-291, 8.6), (-291, 22)],
]
# Door normal points away from the building. Raised passage doors are set separately.
presets = {
    "Resource Centre": [[-115.35, -39.2, 90], [-104.16, -39.2, -90]],
    "Lab Building": [[-150, 169.8, 0], [-193, 174.2, 180]],
    "CEP Block": [[-170, 17.4, 180], [-211, 13, 0]],

}
doors = {
    i: presets[b["name"]]
    for i, b in enumerate(data["buildings"])
    if b["name"] in presets
}
# Prefer surveyed-by-contributors point locations over midpoint heuristics.
# Centreline tags inside open passages must stay open. A single shared
# corner between LT 2 and LT 3 cannot be an unambiguous portal to both.
passage_nodes = {13013299953,13013299954,13013299955,13013299986,13013300087,13013300173}
shared_nodes = {13013299886}
# Use a path's shared wall vertex when there is no entrance tag.
# These are inferred doors, never surveyed locations. Where multiple walks
# meet the same block retain the previous approach side or hostel spine.
preferred_ends = {
    13013299655,  # G Wing, western walk from the hostel hub
    13013299713,  # H Wing, south
    13167887279,  # School of Law, public walk on the southwest side
    13167887281,  # dining hall, upper end of the cafeteria aisle
    13013299607,  # central HoR building, walk from the food court
    13167961708,  # clinic, paved link from the south
}
used_ends = set()
for i, p in solids.items():
    b = data['buildings'][i]
    ring = b['pts'][:-1]
    tagged = b.get('entrances', [])
    candidates = tagged or [(j,n) for j,n,_ in b.get('approaches', []) if n in preferred_ends]
    for j, node_id in candidates:
        if node_id in passage_nodes or node_id in shared_nodes:
            continue
        a, b0 = ring[j]
        x, z = ring[j-1]
        u, v = ring[(j+1) % len(ring)]
        # A corner tag may have two different wall normals.
        axes = [(x,z,u,v), (x,z,a,b0), (a,b0,u,v)]
        for x,z,u,v in axes:
            length = math.hypot(u-x, v-z)
            dx, dz = (z-v)/length, (u-x)/length
            if p.contains(Point(a+dx*.2,b0+dz*.2)):
                dx,dz = -dx,-dz
            def offset(d):
                return (a+dx*d,b0+dz*d)
            start = offset(2 if b['name'] in ('Lab Building','CEP Block') else 3.5)
            if obstacles.intersects(LineString([offset(.1),start])):
                continue
            connected = False
            for path in sorted(paths,key=Point(start).distance):
                end = nearest_points(Point(start),path)[1].coords[0]
                if math.dist(start,end)>35:
                    break
                if obstacles.intersects(LineString([offset(.1),start,end])):
                    continue
                doors.setdefault(i,[]).append([a,b0,math.degrees(math.atan2(dx,dz))])
                if node_id in preferred_ends:
                    used_ends.add(node_id)
                # The selected footway is already paved right up to the wall.
                if node_id not in preferred_ends and math.dist(start,end)>1.2:
                    links.append([(a,b0),start,end])
                    paths.append(LineString(links[-1]))
                connected = True
                break
            if connected:
                break
    if i in doors:
        continue
    candidates = []
    coords = list(p.exterior.coords)
    for (x, z), (u, v) in zip(coords, coords[1:]):
        length = math.hypot(u - x, v - z)
        if length < 3.1:
            continue
        a, b = (x + u) / 2, (z + v) / 2
        dx, dz = (z - v) / length, (u - x) / length
        if p.contains(Point(a + 0.15 * dx, b + 0.15 * dz)):
            dx, dz = -dx, -dz

        def at(d):
            return (a + dx * d, b + dz * d)

        clear = 0
        for j in range(1, 17):
            q = Point(at(j))
            if obstacles.intersects(q) or not site.contains(q):
                break
            clear = j
        if clear < 3:
            continue
        start = at(2.4)
        for path in sorted(paths, key=Point(start).distance)[:6]:
            end = nearest_points(Point(start), path)[1].coords[0]
            link = LineString([at(0.75), start, end])
            if obstacles.intersects(link) or not site.covers(link):
                continue
            score = link.length - 0.47 * min(length, 14) - 0.36 * clear
            candidates.append(
                (score, [a, b, math.degrees(math.atan2(dx, dz))], [(a, b), start, end])
            )
    if not candidates:
        raise ValueError(f"No accessible door for footprint {i}")
    _, door, link = min(candidates)
    doors[i] = [door]
    if math.dist(link[1], link[2]) > 1.2:
        links.append(link)
        paths.append(LineString(link))


if preferred_ends != used_ends:
    raise ValueError(f"Check changed footway endpoints: {preferred_ends - used_ends}")


def rounded(x):
    if isinstance(x, (list, tuple)):
        return [rounded(a) for a in x]
    if isinstance(x, dict):
        return {k: rounded(v) for k, v in sorted(x.items())}
    return round(x, 3)


(root / "routes.json").write_text(
    json.dumps(rounded(dict(doors=doors, links=links))) + "\n"
)
print(len(doors), len(links))

bake()
