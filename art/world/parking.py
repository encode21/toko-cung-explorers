"""Build with Blender 5.3 in a blank scene. One vertex-coloured mesh per instanced prop."""
from math import cos, sin, pi
from pathlib import Path
import bpy
import bmesh

verts, faces, colors = [], [], []
white, blue, metal, black, yellow = "fcfcf4", "1063bf", "97a2a9", "222733", "ffbd28"


def prism(outline, a, b, color, axis=1):
    n, start = len(outline), len(verts)
    for depth in (a, b):
        for u, v in outline:
            verts.append(((depth, u, v), (u, depth, v), (u, v, depth))[axis])
    faces.extend([list(range(start, start + n)), list(range(start + n, start + 2*n))])
    for i in range(n):
        j = (i + 1) % n
        faces.append([start+i, start+j, start+j+n, start+i+n])
    colors.extend([color] * (2*n))


def rounded(w, h, z, r):
    return [(sx * (w/2-r) + r*cos(t), z + sy*(h/2-r) + r*sin(t))
            for i, (sx, sy) in enumerate([(1, 1), (-1, 1), (-1, -1), (1, -1)])
            for t in [(i+j/4)*pi/2 for j in range(5)]]


def finish(name):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.to_mesh(mesh)
    bm.free()
    col = mesh.vertex_colors.new(name="Paint")
    for i, loop in enumerate(mesh.loops):
        col.data[i].color = [v/255 for v in bytes.fromhex(colors[loop.vertex_index])] + [1]
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.select_set(True)
    verts.clear()
    faces.clear()
    colors.clear()


for obj in bpy.context.selected_objects:
    obj.select_set(False)
# Galvanised pole with reflective bands and a rounded double-sided enamel panel.
for lo, hi, radius, color in [(0, .16, .145, metal), (.16, 2.1, .046, metal),
                               (.17, .68, .051, black), (.25, .37, .053, yellow),
                               (.48, .60, .053, yellow)]:
    prism([(radius*cos(i*pi/6), radius*sin(i*pi/6)) for i in range(12)], lo, hi, color, 2)
prism(rounded(1.04, 1.04, 2.49, .12), -.054, .054, metal)
for side in [-1, 1]:
    prism(rounded(1, 1, 2.49, .108), side*.054, side*.063, white)
    prism(rounded(.935, .935, 2.49, .085), side*.063, side*.072, blue)
    glyph = [(-.215, -.33), (-.215, .33), (.072, .33)]
    glyph += [(.072+.212*cos(t), .118+.212*sin(t)) for t in [(4-i)*pi/8 for i in range(9)]]
    glyph += [(-.074, -.094), (-.074, -.33)]
    prism([(x * -side, z + 2.49) for x, z in glyph], side*.072, side*.081, white)
    inner = [(-.074, .208)] + [(.053+.09*cos(t), .118+.09*sin(t))
                                for t in [(4-i)*pi/8 for i in range(9)]] + [(-.074, .028)]
    prism([(x * -side, z+2.49) for x, z in inner], side*.081, side*.085, blue)
finish("ParkingSign")

# Rubber stop, reflective inserts and recessed anchor caps.
prism([(-.095, 0), (.095, 0), (.095, .05), (.048, .132), (-.048, .132), (-.095, .05)],
      -.9, .9, black, 0)
for x in [-.64, 0, .64]:
    prism([(-.093, .056), (.093, .056), (.049, .135), (-.049, .135)], x-.16, x+.16, yellow, 0)
for x in [-.34, .34]:
    prism([(x+.022*cos(i*pi/4), .022*sin(i*pi/4)) for i in range(8)], .132, .137, metal, 2)
finish("WheelStop")

path = Path(__file__).resolve().parents[2] / "public/assets/world/parking.glb"
options = bpy.ops.export_scene.gltf.get_rna_type().properties
def option(key, value):
    return next(i.identifier for i in options[key].enum_items if i.identifier == value)

bpy.ops.export_scene.gltf(filepath=str(path), use_selection=True, export_yup=True,
                          export_materials=option("export_materials", "NONE"),
                          export_vertex_color=option("export_vertex_color", "ACTIVE"))
print(path.name, path.stat().st_size)
