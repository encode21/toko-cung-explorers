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


# Distances in metres from the game's origin. Use the same samples for road paint and grading.
roads = {
    "malang": [[-8500, 3500], [-8500, 2300], [-8520, 1960], [-8690, 1650],
               [-8560, 1320], [-8240, 1030], [-8420, 700], [-8830, 380], [-8610, 20],
               [-8150, -240], [-8470, -550], [-8870, -810], [-8680, -1020], [-8360, -1230],
               [-8500, -1570], [-8500, -1800]],
    "sand": [[-8500, -1800], [-8500, -1910], [-8240, -2040], [-7980, -1910],
             [-7540, -2210], [-7040, -2100], [-6530, -1920], [-5730, -1770],
             [-4760, -1680], [-3640, -2110], [-2770, -2660], [-2280, -3650],
             [-2460, -4650], [-2950, -5290], [-4000, -6040], [-4930, -6410]],
    "summit": [[-4930, -6410], [-5210, -6900], [-5680, -7290], [-6600, -7630],
               [-6910, -7980], [-6710, -8200], [-6960, -8370], [-6630, -8540],
               [-6800, -8720], [-6460, -8890], [-6180, -8840], [-6360, -9090],
               [-6000, -9160], [-6080, -9340], [-5760, -9410], [-5610, -9650]],
    "walk": [[-4930, -6410], [-5100, -6120], [-5280, -5930], [-5420, -5720]],
}
z, x = np.mgrid[-9900:3601:10, -9900:-899:10]
h = sample(-9900, -9900, 10, 901, 1351) - 1500
# The Pakis approach compresses the villages and vertical climb. Keep the caldera at real scale.
south = np.clip((z+1800)/250, 0, 1)
h += south*(850-np.clip((z+1800)/4100, 0, 1)*480
            + ((h-gaussian_filter(h, 32))*.76+32*np.sin(x/230+z/387)+29*np.sin(z/199-x/364))*np.clip((2300-z)/700, 0, 1)-h)
for name, knots in roads.items():
    d = np.r_[0, np.linalg.norm(np.diff(knots, axis=0), axis=1).cumsum()]
    path = CubicSpline(d, knots, bc_type='natural')(np.linspace(0, d[-1], round(d[-1]/2)))
    if name == 'malang':
        path[:, 0] = -8500 + (path[:, 0]+8500)*np.clip((2300-path[:, 1])/200, 0, 1)
    u, v = path.T
    heights = map_coordinates(h, [(v+9900)/10, (u+9900)/10], order=1)
    if name == 'malang':
        heights = 850 - np.clip((v+1800)/4100, 0, 1)*480
    else:
        heights = gaussian_filter1d(heights, 24)
    if name != 'walk':
        for seq in (range(len(u)), range(len(u)-1, -1, -1)):
            prev = seq[0]
            for i in seq:
                heights[i] = min(heights[i], heights[prev] + .18*np.linalg.norm(path[i]-path[prev]))
                prev = i
    # Join each level parking pad with a continuous, bounded grade on the approach.
    for px, pz, radius, pad in [(-8500,-1800,68,850),(-5610,-9650,38,1260),
                                (-4930,-6410,60,635),(-5100,-6120,46,664)]:
        run = np.maximum(0, np.hypot(u-px, v-pz)-radius)
        heights = np.clip(heights, pad-.22*run, pad+.22*run)
    distance, ix = cKDTree(path).query(np.c_[x.ravel(), z.ravel()], distance_upper_bound=90)
    take = np.isfinite(distance)
    delta = heights[ix[take]] - h.ravel()[take]
    h.ravel()[take] += delta*np.clip((80-distance[take])/60, 0, 1)
    roads[name] = (path[:-1:4].round(1)).tolist()+[knots[-1]]
    print(name, round(np.linalg.norm(np.diff(path, axis=0), axis=1).sum()), 'm')
for px, pz, radius, height in [(-8500, -1800, 68, 850), (-5610,-9650,38,1260),
                                (-4930,-6410,60,635), (-5100,-6120,46,664)]:
    run = np.maximum(0, np.hypot(x-px,z-pz)-radius)
    h += (np.clip(h,height-.23*run,height+.23*run)-h)*np.clip((260-run)/100,0,1)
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
