"""Estimate crowns on campus from Meta and WRI global canopy height, version 2.
Run with uv run --with rasterio --with scipy --with shapely scripts/canopy.py
Pass an optional .npy file to reuse the same bounding-box window for local tuning.
"""
import json
import sys
from pathlib import Path

import numpy as np
from scipy.ndimage import gaussian_filter, maximum_filter
from shapely import LineString, Polygon, contains_xy, prepare, union_all

url = 'https://dataforgood-fb-data.s3.amazonaws.com/forests/v2/global/dinov3_global_chm_v2_ml3/chm/1231223310.tif'
bounds = (72.6258, 23.18545, 72.6304, 23.19135)
if len(sys.argv) == 2:
    heights = np.load(sys.argv[1])
else:
    import rasterio
    from rasterio.warp import transform_bounds
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_MULTIRANGE='SERIAL'), rasterio.open(url) as ds:
        window = ds.window(*transform_bounds('EPSG:4326', ds.crs, *bounds))
        heights = ds.read(1, window=window)

campus = json.loads(Path('src/map.json').read_text())
keep_clear = [Polygon(b['pts'], b['holes']).buffer(2) for b in campus['buildings']]
keep_clear += [LineString(p['pts']).buffer(4.1 if p['road'] else 1.55) for p in campus['paths']]
keep_clear += [Polygon(a['pts']).buffer(1.7) for a in campus['areas'] if a['kind'] in ('pitch','water','parking')]
keep_clear += [Polygon([(-6,-16),(4,-16),(4,16),(-6,16)]),LineString([(-65,0),(-4,0)]).buffer(8.5)]
keep_clear += [Polygon([(-300,10),(-282,10),(-282,22),(-300,22)]),
               LineString([(-219,15.2),(-136,15.2)]).buffer(2.6),
               LineString([(-201,172),(-129,172)]).buffer(2.6)]
valid = Polygon(campus['boundary']).difference(union_all(keep_clear))
prepare(valid)

# Within this 650 m window the difference between Mercator and a local tangent
# plane is smaller than a pixel. Use the same east/south axes as the OSM import.
west,south,east,north = bounds
rows,cols = heights.shape
zz,xx = np.indices(heights.shape)
x = (west+(xx+.5)*(east-west)/cols-72.6296684)*102320
z = (23.1885716-north+(zz+.5)*(north-south)/rows)*111320
canopy = gaussian_filter(heights.astype(float), 1.03)
canopy[~contains_xy(valid,x,z)] = 0
# Select local tops first, then fill broad interlocking crowns where a plateau
# can represent multiple trees. No random points are added to bare ground.
tops = maximum_filter(canopy, size=5)
score = canopy + 14*(tops == canopy)
candidates = np.flatnonzero(canopy>3.15)
accepted = []
used = np.zeros_like(heights,dtype=bool)
for idx in candidates[np.argsort(-score.flat[candidates])]:
    i,j = divmod(int(idx),cols)
    if used[i,j]:
        continue
    height = float(max(heights[i,j],canopy[i,j]))
    cx,cz = x[i,j],z[i,j]
    radius = np.clip(2.95+height*.254,4.2,8.1)
    near = np.s_[max(0,i-9):i+10,max(0,j-9):j+10]
    local = heights[near]
    spread = np.sqrt(np.sum(local>height*.58)/np.pi)*1.095
    used[near] |= (x[near]-cx)**2+(z[near]-cz)**2 < radius**2
    width = np.clip(min(.68*height+1,1.55*spread),2.5,12.5)
    accepted.append([round(float(v),1) for v in (cx,cz,height,width)])
Path('src/canopy.json').write_text(json.dumps(accepted,separators=(',',':'))+'\n')
print(len(accepted),'crowns. Height percentiles:',np.percentile(np.array(accepted)[:,2],[5,50,95]))
