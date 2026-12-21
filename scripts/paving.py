"""Bake disjoint ground finishes. Run with uv run --with shapely scripts/paving.py."""

import json
import subprocess
from pathlib import Path

from shapely import LineString, Polygon, box, set_precision, union_all
from shapely.affinity import rotate
from shapely.ops import polygonize

ROOT = Path(__file__).resolve().parents[1]
GRID = 0.001  # one shared millimetre grid for all junctions and seams


def rectangle(x, z, width, depth, yaw=0):
    pad = box(x - width / 2, z - depth / 2, x + width / 2, z + depth / 2)
    return rotate(pad, -yaw, use_radians=True)


def bake():
    # Use the same walkable routes, modified cafeteria aisle and door normals as the game.
    layout = subprocess.check_output(
        [
            "node",
            "--input-type=module",
            "-e",
            "import {paths,doors,buildings,center,passageWidth,passages,verticalPassages} from './src/ground.js';"
            "const centres=Object.fromEntries(buildings.map(b=>[b.name,center(b.pts)]));"
            "console.log(JSON.stringify({paths,doors,centres,passageWidth,passages,verticalPassages}))",
        ],
        cwd=ROOT,
    )
    data = json.loads(layout)
    asphalt = []
    paving, kerbs, walks = [], [], []
    for path in data["paths"]:
        line = LineString(path["pts"])
        if not path.get("road"):
            walks.append(line.buffer(1.175, quad_segs=4))
            continue
        boulevard = any(x > 0 and abs(z) < 1 for x, z in path["pts"])
        radius = 5.9 if boulevard else 3.2
        for a, b in zip(path["pts"], path["pts"][1:]):
            x, z = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
            segment = LineString([a, b])
            # Keep the material transition at the gate straight. Round joins
            # within a route use the very same finish as the segment.
            if boulevard and x < 0:
                strip = Polygon(
                    [
                        (0, -3.94),
                        (0, 5.11),
                        (-10.57, 5.11),
                        (-17.35, 7.94),
                        (-17.56, -6.68),
                        (-10.57, -4.05),
                    ]
                )
            elif boulevard:
                strip = segment.buffer(radius, cap_style="flat")
            else:
                strip = segment.buffer(radius, quad_segs=6)
            if -61 <= x < 0 and abs(z) < 5:
                paving.append(strip)
            else:
                asphalt.append(strip)
            if not boulevard and (x < -18 or abs(z) > 6):
                kerbs.append(segment.buffer(radius + 0.34, quad_segs=6))

    pads = [rectangle(d["x"], d["z"], 4.96, 9.5, d["yaw"]) for d in data["doors"]]
    passages = [
        rectangle(
            data["centres"][name][0],
            z,
            80 if name == "Lab Building" else 75,
            data["passageWidth"],
        )
        for name, z in data["passages"].items()
    ]
    passages.extend(
        [
            rectangle(data["verticalPassages"]["Resource Centre"], -39, 11.1, 11),
            rectangle(
                data["verticalPassages"]["Admin"], -53.6, data["passageWidth"], 6
            ),
        ]
    )
    service_aprons = [
        LineString([(-281.81, -7.41), (-261.61, 9.07)]).buffer(3.12, cap_style="flat"),
        LineString([(-296.24, -3.99), (-285.88, -3.63)]).buffer(2.6, cap_style="flat"),
        LineString([(-260.75, 9.8), (-258.15, 6.6)]).buffer(1.28),
    ]
    # All visible faces are cut from a single partition, highest priority first.
    layers = {
        "boulevard": paving,
        "apron": [rectangle(13.95, 0, 27.9, 28)],
        "asphalt": asphalt,
        "terrace": [rectangle(-291.74, 16.61, 13.94, 10.16)],
        # The gravel stops at the paved cross paths and tiled serving apron.
        "gravel": [
            Polygon([
                (-306, -19), (-279, -21), (-256, -14), (-239, -11),
                (-239, -4.7), (-249, -3.3), (-254, 7.8), (-264.61, 18.7),
                (-267.5, 16.3), (-261.61, 9.07), (-280, -7.6), (-286, -4.2),
                (-296, -4.4), (-305, -8),
            ]).difference(union_all(walks + service_aprons))
        ],
        "entrances": pads + service_aprons,
        "passages": passages,
        "walkways": walks,
        "kerbs": kerbs,
    }
    # Split every crossing once. Rounding one clipped layer at a time can
    # leave millimetre slivers across a previously cut, longer edge.
    outlines = {
        name: set_precision(union_all(parts), GRID) for name, parts in layers.items()
    }
    network = union_all(
        [outline.boundary for outline in outlines.values()], grid_size=GRID
    )
    parcels = {name: [] for name in layers}
    for cell in polygonize(network):
        sample = cell.representative_point()
        for name, outline in outlines.items():
            if outline.contains(sample):
                parcels[name].append(cell)
                break
    result = {}
    for name, parts in parcels.items():
        visible = union_all(parts)
        polygons = [visible] if visible.geom_type == "Polygon" else visible.geoms
        result[name] = [
            [
                [[round(x, 3), round(z, 3)] for x, z in ring.coords[:-1]]
                for ring in [p.exterior, *p.interiors]
            ]
            for p in polygons
            if p.geom_type == "Polygon" and p.area > 0
        ]
    # Validate the actual rounded coordinates consumed by Three.js.
    tiles = [
        Polygon(border, holes) for group in result.values() for border, *holes in group
    ]
    if (
        any(not tile.is_valid for tile in tiles)
        or sum(t.area for t in tiles) - union_all(tiles).area > 1e-7
    ):
        raise ValueError("Invalid or overlapping pavement detected")
    (ROOT / "src/paving.json").write_text(
        json.dumps(result, separators=(",", ":")) + "\n"
    )


if __name__ == "__main__":
    bake()
