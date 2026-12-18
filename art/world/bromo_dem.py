"""Prepare real terrain + graded roads. python bromo_dem.py <directory of 4 COGs>"""
import json
import sys
from pathlib import Path

import numpy as np
import rasterio
from pyproj import Transformer
from rasterio.warp import reproject, Resampling
from scipy.interpolate import CubicSpline
from scipy.ndimage import gaussian_filter, gaussian_filter1d, map_coordinates
from scipy.spatial import cKDTree

root = Path(sys.argv[1])
utm = Transformer.from_crs(4326, 32749, always_xy=True)
cx, cy = utm.transform(112.95319, -7.94296)


def sample(x, z, step, w, h):
    transform = rasterio.Affine(step, 0, cx+x+5400-step/2, 0, -step, cy-z-5400+step/2)
    out = np.zeros((h, w), dtype='float32')
    for tif in sorted(root.glob('S*.tif')):
        with rasterio.open(tif) as src:
            reproject(rasterio.band(src, 1), out, dst_transform=transform, dst_crs='EPSG:32749',
                      resampling=Resampling.cubic, init_dest_nodata=False)
    assert out.min() > 0
    return out


ways = json.loads((Path(__file__).parent/'bromo_osm.json').read_text())['ways']


def way(i, start=None, end=None):
    """Real road in game metres, optionally cut at the points nearest start and end."""
    e, n = utm.transform(*np.array(ways[str(i)]).T)
    q = np.c_[e-cx-5400, cy-n-5400]
    a, b = (default if p is None else int(np.hypot(*(q-p).T).argmin())
            for p, default in ((start, 0), (end, len(q)-1)))
    return q[a:b+1] if a <= b else q[b:a+1][::-1]


def trace(*parts):
    """Join ways, then round their corners without overshooting the hairpins."""
    q = np.vstack(parts)
    q = q[np.r_[True, np.linalg.norm(np.diff(q, axis=0), axis=1) > 1]]
    d = np.r_[0, np.linalg.norm(np.diff(q, axis=0), axis=1).cumsum()]
    s = np.linspace(0, d[-1], round(d[-1]/2))
    q = np.c_[np.interp(s, d, q[:, 0]), np.interp(s, d, q[:, 1])]
    # WorldBromo keeps rental jeeps north of z = -1740 until x = -8000.
    q[:, 1] = np.where(q[:, 1] > -2000, np.minimum(q[:, 1], -1758+np.maximum(0, q[:, 0]+7970)*.6), q[:, 1])
    ends = q[[0, -1]]
    q = gaussian_filter1d(q, 5, axis=0, mode='nearest')
    q[[0, -1]] = ends
    return q


# Distances in metres from the game's origin. Use the same samples for road paint and grading.
roads = {
    "malang": [[-8500, 3500], [-8500, 2300], [-8520, 1960], [-8690, 1650],
               [-8560, 1320], [-8240, 1030], [-8420, 700], [-8830, 380], [-8610, 20],
               [-8150, -240], [-8470, -550], [-8870, -810], [-8680, -1020], [-8360, -1230],
               [-8500, -1570], [-8500, -1800]],
}
post, parking, summit = [[-8500, -1800]], [[-4930, -6410]], [[-5610, -9650]]
traced = {
    "sand": trace(post, way(47487797), way(569002759), way(1590195607, None, (-3917, -6286)), way(1590195607, (-3899, -6561), (-4148, -6940)),
                  way(1539453837, (-4216, -6915), (-4860, -6500)), parking),
    "summit": trace(parking, way(1539453837, (-5002, -6471)), way(559382586, (-5208, -6526)),
                    way(1540029411, (-5146, -7114)), way(169446893, (-7621, -7042), (-7214, -8315)),
                    way(36054464, None, (-5596, -9712)), summit),
    "cemoro": trace([[-4150, -6943]], way(1539453836), way(568678563), way(709202096, None, (-3730, -7985))),
    "walk": trace(parking, way(315275425, (-4967, -6320), (-5192, -6061)), way(24813771),
                  [[-5395, -5705], [-5320, -5690], [-5220, -5650]]),
}
z, x = np.mgrid[-9900:3601:10, -9900:-899:10]
h = sample(-9900, -9900, 10, 901, 1351) - 1500
# The Pakis approach compresses the villages and vertical climb. Keep the caldera at real scale.
south = np.clip((z+1800)/250, 0, 1)
h += south*(850-np.clip((z+1800)/4100, 0, 1)*480
            + ((h-gaussian_filter(h, 32))*.76+32*np.sin(x/230+z/387)+29*np.sin(z/199-x/364))*np.clip((2300-z)/700, 0, 1)-h)
d = np.r_[0, np.linalg.norm(np.diff(roads["malang"], axis=0), axis=1).cumsum()]
malang = CubicSpline(d, roads["malang"], bc_type='natural')(np.linspace(0, d[-1], round(d[-1]/2)))
malang[:, 0] = -8500 + (malang[:, 0]+8500)*np.clip((2300-malang[:, 1])/200, 0, 1)
# Level ground for parking, the Poten courtyard and the Dingklik junction.
pads = [(-8500, -1800, 68, 850), (-5610, -9650, 38, 1260), (-4930, -6410, 60, 635)]
poten = (-5281, -6465)
for (px, pz), radius in [(poten, 56), (way(36054464)[0], 18)]:
    near = np.hypot(x-px, z-pz) < radius
    pads.append((px, pz, radius, float(np.median(h[near]))))
for name, path in {"malang": malang, **traced}.items():
    u, v = path.T
    heights = map_coordinates(h, [(v+9900)/10, (u+9900)/10], order=1)
    if name == 'malang':
        heights = 850 - np.clip((v+1800)/4100, 0, 1)*480
    else:
        heights = gaussian_filter1d(heights, 5 if name == 'walk' else 20, mode='nearest')
    if name != 'walk':
        # Cut and fill equally, so steep hairpins do not become a trench.
        step = np.linalg.norm(np.diff(path, axis=0), axis=1)
        cut, fill = heights.copy(), heights.copy()
        for i in range(1, len(u)):
            cut[i] = min(cut[i], cut[i-1]+.17*step[i-1])
            fill[i] = max(fill[i], fill[i-1]-.17*step[i-1])
        for i in range(len(u)-2, -1, -1):
            cut[i] = min(cut[i], cut[i+1]+.17*step[i])
            fill[i] = max(fill[i], fill[i+1]-.17*step[i])
        heights = (cut+fill)/2
    # Join each level parking pad with a continuous, bounded grade on the approach.
    for px, pz, radius, pad in pads:
        run = np.maximum(0, np.hypot(u-px, v-pz)-radius)
        # Only roads that reach the pad. Penanjakan is across the valley and
        # must not lift the village road at Cemoro Lawang above its own DEM.
        if run.min() <= 100:
            heights = np.clip(heights, pad-.22*run, pad+.22*run)
    if name == 'cemoro':
        # Ease the first hairpin and make room to turn around at the village end.
        for center, radius in [((-3914, -7029), 10), (path[-1], 30)]:
            d = np.hypot(u-center[0], v-center[1])
            delta = .18*np.maximum(0, d-radius)
            y = np.median(heights[d <= radius])
            heights = np.clip(heights, y-delta, y+delta)
    flat, reach = (20, 80) if name == 'malang' else (4, 14) if name == 'walk' else (13, 46)
    near = path[::3]
    distance, ix = cKDTree(near).query(np.c_[x.ravel(), z.ravel()], k=24, distance_upper_bound=reach+10)
    take = np.isfinite(distance[:, 0])
    distance, ix = distance[take], ix[take]
    # Blend neighbouring hairpin legs instead of switching between them.
    weight = np.where(np.isfinite(distance), 1/(distance+1)**4, 0)
    level = (np.r_[heights[::3], 0][ix]*weight).sum(1)/weight.sum(1)
    blend = np.clip((reach-distance[:, 0])/(reach-flat), 0, 1)
    if name == 'cemoro':
        # A triangle vertex can lie another 14 m beyond the wheels. Grade out
        # to 24 m on asphalt, tapering back to normal at the sand junction.
        asphalt = np.clip((-6980-z.ravel()[take])/50, 0, 1)
        blend += asphalt*(np.clip((56-distance[:, 0])/(56-24), 0, 1)-blend)
    h.ravel()[take] += (level-h.ravel()[take])*blend
    roads[name] = path[:-1:4].round(1).tolist()+[path[-1].round(1).tolist()]
    print(name, round(np.linalg.norm(np.diff(path, axis=0), axis=1).sum()), 'm')
for px, pz, radius, height in pads:
    run = np.maximum(0, np.hypot(x-px, z-pz)-radius)
    edge = 100 if radius >= 38 else 30
    h += (np.clip(h, height-.23*run, height+.23*run)-h)*np.clip((edge*1.6-run)/edge, 0, 1)
    print('pad', round(px), round(pz), round(height, 2))
h.astype('<f4').tofile(root/'graded.bin')
(root/'roads.json').write_text(json.dumps(roads, separators=(',', ':')))
horizon = sample(-16900,-16900,100,231,321)
horizon.tofile(root/'horizon.bin')

# Shade the same surface for the HUD. Match BromoMap's 900 x 730 projected coordinates.
v, u = np.mgrid[:730,:900]
px, pz = (u-500)/.064-5400, (v-48)/.048-9900
base = map_coordinates(horizon, [(pz+16900)/100, (px+16900)/100])-1500
edge = np.minimum.reduce((px+9900, -900-px, pz+9900, 3600-pz))
surface = map_coordinates(h, [(pz+9900)/10, (px+9900)/10], mode='nearest')
blend = np.clip(1+edge/900,0,1)*np.clip(1.25-np.abs(px+8500)/1900,0,1)
# Keep ungraded relief around the approach, even where road grading has flattened the edge.
blend = np.maximum(blend, np.clip((edge+700)/1400,0,1)*np.clip((-pz+800)/2300,0,1))
topo = base + (surface-base)*blend
dz, dx = np.gradient(gaussian_filter(topo, 1.5), 1/.048, 1/.064)
light = np.clip((dx+dz)*.45, -.24, .23)
shade = 1+light-.11*np.clip(-edge/400,0,1)
def ramp(value):
    return np.clip(value,0,1)[...,None]


colors = [148,175,105] + ramp((topo-780)/280)*[-43,-32,-10]
plain = ramp((755-topo)/110)*ramp((3450-np.hypot((px+5020)*1.13, pz+5300))/680)
colors += plain*([218,187,148]-colors)
crater = ramp((1380-np.hypot(px+5400,pz+5300))/470)*ramp((topo-610)/120)
colors += crater*([150,124,102]-colors)
with rasterio.open(root/'relief.webp', 'w', driver='WEBP', quality=88,
                   width=900, height=730, count=3, dtype='uint8') as dst:
    dst.write(np.moveaxis((colors*shade[...,None]).clip(0,255).astype('uint8'), 2, 0))
print(h.min(), h.max())
