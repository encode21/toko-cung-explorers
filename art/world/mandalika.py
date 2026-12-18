"""python3 art/world/mandalika.py lombok.osm lombok.tif (sources in the asset credits)."""
import json
import sys
from pathlib import Path
from xml.etree import ElementTree

import numpy as np
from PIL import Image
import shapely as sh
from scipy.ndimage import map_coordinates, gaussian_filter
from scipy.spatial import cKDTree

# Project the small area into metres with the finish straight on X and south towards +Z.
osm = ElementTree.parse(sys.argv[1])
nodes = {n.get("id"): (float(n.get("lon")), float(n.get("lat"))) for n in osm.iter("node")}
ways = {}
for w in osm.iter("way"):
    tags = {t.get("k"): t.get("v") for t in w.findall("tag")}
    if tags.get("natural") == "coastline" or w.get("id") == "942267289":
        ways[w.get("id")] = np.array([nodes[n.get("ref")] for n in w.findall("nd")])

scale = [109996, -110606]
track = ways.pop("942267289")[:-1]
origin = (track[44] + track[46])/2
forward = (track[46] - track[44])*scale
a,b = forward / np.linalg.norm(forward)
rotation = np.array([[a,-b],[b,a]])
track = (np.roll(track,-44,axis=0) - origin)*scale @ rotation

coasts = sh.line_merge(sh.MultiLineString([(pts-origin)*scale @ rotation for pts in ways.values()]))
main = max(coasts.geoms, key=lambda g:g.length)
land = sh.Polygon([*main.coords,(4500,-4500),(-4500,-4500)]).buffer(0)
islets = [sh.Polygon(c) for c in coasts.geoms if c.is_ring]
land = sh.union_all([land,*islets])
access = [[-648,146],[-627,112],[-555,91],[-494,74],[-461,51]]
# Uniform 8 m lattice. The runtime thins the distant landscape outside the playable area.
x,z = np.meshgrid(np.arange(-3200,3201,8),np.arange(-2560,3201,8))
xz = np.stack([x,z],axis=-1)
lon,lat = (xz @ rotation.T / scale + origin).transpose(2,0,1)
dem = np.asarray(Image.open(sys.argv[2]))
h = map_coordinates(dem,[(-8-lat)*3600,(lon-116)*3600],order=1)
def distance(lines):
    pts = sh.get_coordinates(sh.segmentize(lines,2))
    return cKDTree(pts).query(xz, workers=-1)[0]
def smooth(v):
    u = np.clip(v,0,1)
    return u*u*(3-2*u)
d = distance(land.boundary)
d[sh.contains_xy(land,x,z)] *= -1
# Retain the headlands and coves. Grade the old DEM under the modern track and pit lane.
r = distance([sh.LineString([*track,track[0]]),sh.LineString(access)])
r = np.minimum(r, np.hypot(np.maximum(abs(x)-276,0),np.maximum(abs(z+10)-70,0)))
r = np.minimum(r, np.hypot(x+648,z-135)-6)
level = np.maximum(0,gaussian_filter(h,1.1)-3)
height = level*smooth((r-30)/58)*smooth((-d-3)/28)
height += np.minimum(0, -1.2 - d*0.21)
# Signed decimetres to sea, elevation in centimetres. All triangles and the surf use this grid.
grid = np.stack([np.maximum(-300,height)*100,d*10],axis=-1)
np.rint(grid).clip(-32767,32767).astype('<i2').tofile("public/assets/mandalika/terrain.bin")
coast = sh.intersection(land,sh.box(-1700,-800,1550,1920))
layout = dict(track=track.round(2).tolist(),access=access,
              coast=[np.asarray(p.exterior.coords).round().astype(int).tolist()
                     for p in sh.get_parts(coast) if p.area>600])
Path("src/game/mandalika/layout.json").write_text(json.dumps(layout,separators=(',',':'))+'\n')
