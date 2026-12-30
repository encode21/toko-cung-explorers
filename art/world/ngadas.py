"""Build a 10 m land-cover grid from a complete Overpass JSON response.
Run python art/world/ngadas.py ngadas.json with pyproj, shapely 2 and numpy.
[out:json][timeout:40][bbox:-8.000,112.883,-7.965,112.943];
( nwr[landuse]; nwr[natural]; nwr[crop]; nwr[waterway]; way[highway]; node[place]; nwr[terraced]; );
out meta geom;
"""
import json
import sys
from pathlib import Path

import numpy as np
import shapely as geo
from pyproj import Transformer

data = json.loads(Path(sys.argv[1]).read_text())
assert 'remark' not in data
objects = data['elements']
utm = Transformer.from_crs(4326, 32749, always_xy=True)
# The approach to Jemplang is compressed. Anchor the local survey at the village.
village = next(o for o in objects if o['type'] == 'node' and o['id'] == 1308687433)
east, north = utm.transform(village['lon'], village['lat'])


def line(way):
    coords = [(p['lon'], p['lat']) for p in way['geometry']]
    x, y = utm.transform(*np.array(coords).T)
    return geo.LineString(np.c_[x-east-8870, north-y-810])


def area(obj):
    if obj['type'] == 'way':
        ring = line(obj)
        assert ring.is_closed
        return geo.Polygon(ring)

    def rings(role):
        parts = [line(m) for m in obj['members'] if m['role'] == role]
        polygons, cuts, dangles, bad = geo.polygonize_full(parts)
        assert cuts.is_empty and dangles.is_empty and bad.is_empty, obj['id']
        return geo.union_all(list(polygons.geoms))

    return rings('outer') - rings('inner')


layers = {'farmland': 'f', 'wood': 'w', 'scrub': 's', 'residential': 'v', 'cemetery': 'v'}
shapes = {code: [] for code in 'fwstrv'}
sources = []
for obj in objects:
    tags = obj['tags']
    kind = tags.get('landuse', tags.get('natural'))
    if obj['type'] == 'node':
        continue
    if kind in layers:
        code, shape = layers[kind], area(obj)
    elif tags.get('waterway') == 'stream':
        code, shape = 'r', line(obj).buffer(13)
    elif tags.get('highway') in ('track', 'path', 'footway', 'tertiary', 'unclassified'):
        code, shape = 't', line(obj).buffer(6)
    else:
        continue
    assert shape.is_valid, obj['id']
    if shape.intersects(geo.box(-9800, -1600, -7300, 400)):
        shapes[code].append(shape)
        sources.append(f"{obj['type'][0]}{obj['id']}v{obj['version']}")

z, x = np.mgrid[-1600:401:10, -9800:-7299:10]
grid = np.full(x.shape, '.')
for code, parts in shapes.items():
    grid[geo.contains_xy(geo.union_all(parts), x, z)] = code
result = dict(source='© OpenStreetMap contributors, ODbL 1.0, https://www.openstreetmap.org/copyright',
              snapshot=data['osm3s']['timestamp_osm_base'], anchor='n1308687433', objects=sources,
              rows=[''.join(row) for row in grid])
target = Path(__file__).resolve().parents[2]/'src/game/bromo/ngadas.json'
target.write_text(json.dumps(result, ensure_ascii=False, indent=2)+'\n')
