"""Blender -b --factory-startup -P art/world/busway_link.py -- <decoded busway*.glb> <out.glb>
Opens the JPO railing where the LRT interchange stairs land (LRT_LINK in src/game/world/lrt.ts).
Decode first with `gltf-transform copy` + `dequantize`; compress the result with optimize-glb.
"""

import sys

import bmesh
import bpy

source, out = sys.argv[-2:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=source)
# Game x/y/z is Blender x/z/-y.
lo, hi = (3.15, -14.95, 5.75), (5.25, -14.2, 8.4)
for o in [o for o in bpy.context.scene.objects if o.type == "MESH"]:
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bm.transform(o.matrix_world)
    inside = lambda f, e=0.0: all(lo[k] - e <= c <= hi[k] + e for k, c in enumerate(f.calc_center_median()))
    near = lambda f: all(min(v.co[k] for v in f.verts) < hi[k] and max(v.co[k] for v in f.verts) > lo[k] for k in range(3))
    for axis in range(3):
        for value in (lo[axis], hi[axis]):
            geom = [f for f in bm.faces if near(f)]
            geom += list({e for f in geom for e in f.edges} | {v for f in geom for v in f.verts})
            no = [0, 0, 0]
            no[axis] = 1
            co = [0, 0, 0]
            co[axis] = value
            bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-5, plane_co=co, plane_no=no)
    cut = [f for f in bm.faces if inside(f)]
    print(o.name, "cut", len(cut))
    bmesh.ops.delete(bm, geom=cut, context="FACES")
    bm.transform(o.matrix_world.inverted())
    bm.to_mesh(o.data)
    bm.free()
bpy.ops.export_scene.gltf(filepath=out, export_image_format="AUTO")
