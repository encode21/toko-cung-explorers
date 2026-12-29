"""Bake the adult Pegasus tack for Pieces.geometry. Run from the game root:
blender --background --factory-startup --python-exit-code 1 --python art/world/pegasus_armor.py
"""
import json
from math import cos, sin, pi
from pathlib import Path

import bpy
from mathutils import Vector

OUT = Path(__file__).resolve().parents[2] / "src/game/pets/pegasus-plates.json"
GOLD, SATIN, EDGE, BRONZE = "#e5a451", "#ffda85", "#ae5d22", "#965127"
HIDE, WELT = "#995331", "#633629"
bpy.ops.wm.read_factory_settings(use_empty=True)
parts = {}
materials = {}


def material(code):
    if code not in materials:
        mat = bpy.data.materials.new(code)
        mat.diffuse_color = [pow(int(code[i:i+2], 16) / 255, 2.2) for i in (1, 3, 5)] + [1]
        materials[code] = mat
    return materials[code]


def panel(joint, name, paint, rows, outward, depth, edge=EDGE):
    """The cage is specified in the joint's local X, up, forward frame."""
    width = len(rows[0])
    verts = [Vector((x, -z, y)) for row in rows for x, y, z in row]
    faces = []
    for j in range(len(rows) - 1):
        for i in range(width - 1):
            k = j * width + i
            faces.append((k, k + 1, k + 1 + width, k + width))
    a, b, _, d = faces[len(faces) // 2]
    if (verts[b] - verts[a]).cross(verts[d] - verts[a]).dot(Vector((outward[0], -outward[2], outward[1]))) < 0:
        faces = [face[::-1] for face in faces]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    mesh.materials.append(material(paint))
    mesh.materials.append(material(edge))
    shell = obj.modifiers.new("Rolled edge", 'SOLIDIFY')
    shell.thickness = depth
    shell.offset = -1
    shell.material_offset_rim = 1
    shell.material_offset = 1
    parts.setdefault(joint, []).append(obj)
    return mesh


def bridle():
    # Head local Z follows the bridge of the nose. The browband runs just
    # behind the eyes and the noseband stops above the soft, flared muzzle.
    for name, sections in [
        ("Browband", [(-.057, .141, .156), (-.052, .146, .160),
                      (-.029, .147, .161), (-.024, .142, .157)]),
        ("Noseband", [(.24, .084, .092), (.244, .089, .096),
                      (.267, .088, .095), (.271, .082, .091)])
    ]:
        rows = []
        for z, w, h in sections:
            rows.append([(w*sin(k*pi/12), h*cos(k*pi/12) + (.017 if z > 0 else 0), z)
                         for k in range(-12, 13)])
        panel("head", name, SATIN, rows, (0, 1, 0), .011)
    for s in (-1, 1):
        rows = []
        for x, y, z in [(.068,.075,-.13),(.118,.056,-.091),(.142,.037,-.047),
                         (.144,.013,.013),(.14,-.006,.063),(.123,-.017,.107),
                         (.097,-.015,.17),(.087,-.008,.215),(.084,.005,.26)]:
            rows.append([(s*(x + .005*(1-abs(t))), y + .015*t, z) for t in (-1, 0, 1)])
        panel("head", "Cheek strap", GOLD, rows, (s, 0, 0), .012)


def breastplate():
    # One continuous raised belt with a shallow V across the brisket.
    points = [(0,.061,.591),(.091,.085,.571),(.158,.114,.527),
              (.201,.145,.462),(.223,.17,.386),(.217,.198,.303),
              (.191,.232,.221),(.155,.261,.167),(.109,.277,.128)]
    rows = []
    for x,y,z in [(-x,y,z) for x,y,z in points[:0:-1]] + points:
        rows.append([(x, y+.044*t, z+.007*(1-abs(t))-.009*t) for t in (-1,-.78,0,.78,1)])
    plate = panel("body", "Peytral", SATIN, rows, (0,0,1), .021)
    plate.materials.append(material(GOLD))
    for face in plate.polygons:
        if face.index % 4 in (0,3):
            face.material_index = 2
    # The girth hugs the belly and tucks into both skirts.
    rows = []
    for z in (.002,.011,.075,.084):
        rows.append([(.232*sin(k*pi/12), -.023-.255*cos(k*pi/12), z) for k in range(-8,9)])
    panel("body","Girth",HIDE,rows,(0,-1,0),.014,WELT)


def saddle():
    # Raise the cantle behind the rider, leaving the pelvis at y = 0.352.
    for name, paint, depth, bottom, sections in [
        ("Skirt", SATIN, .032, BRONZE, [
            (-.367, .169, .333, .191), (-.312, .212, .310, .092),
            (-.232, .235, .270, .00), (-.124, .231, .248, -.012),
            (.002, .232, .250, .019), (.094, .225, .288, .071),
            (.167, .195, .321, .152)]),
        ("Tree", GOLD, .039, EDGE, [
            (-.361, .169, .426, .306), (-.319, .212, .391, .196),
            (-.230, .219, .330, .156), (-.083, .219, .310, .135),
            (.037, .209, .328, .164), (.117, .181, .385, .224), (.152, .146, .396, .313)]),
        ("Seat", "#a4542a", .041, EDGE, [
            (-.332, .152, .427, .333), (-.28, .178, .396, .270),
            (-.205, .189, .364, .253), (-.072, .19, .352, .236),
            (.038, .178, .367, .248), (.119, .144, .403, .326)])
    ]:
        rows = [[(w*sin(k*pi/10), rim + (h-rim)*cos(k*pi/10), z)
                 for k in range(-5, 6)] for z, w, h, rim in sections]
        panel("body", name, paint, rows, (0, 1, 0), depth, bottom)


def bake():
    # Separate face and rim vertices so the thin lip doesn't flatten the panel normals.
    depsgraph = bpy.context.evaluated_depsgraph_get()
    data = {}
    for joint, objects in parts.items():
        groups = {}
        for obj in objects:
            evaluated = obj.evaluated_get(depsgraph)
            mesh = evaluated.to_mesh()
            mesh.calc_loop_triangles()
            lookup = {}
            for tri in mesh.loop_triangles:
                paint = mesh.materials[tri.material_index].name
                group = groups.setdefault(paint, {"color": paint, "vertices": [], "indices": []})
                for idx in tri.vertices:
                    key = (paint, idx)
                    if key not in lookup:
                        x, y, z = mesh.vertices[idx].co
                        lookup[key] = len(group["vertices"]) // 3
                        group["vertices"].extend(round(v*10000) for v in (x, z, -y))
                    group["indices"].append(lookup[key])
            evaluated.to_mesh_clear()
        data[joint] = list(groups.values())
    OUT.write_text(json.dumps(data, separators=(',', ':')) + '\n')
    print("Pegasus plates:", OUT.stat().st_size, "bytes")


bridle()
breastplate()
saddle()
bake()
