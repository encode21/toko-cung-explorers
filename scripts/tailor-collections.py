"""Finish the two collections of patterns in Blender and export the fit.
Invoked by tailor-collections.mjs. Units and axes of the pattern are the same
as the input to the game's rig adapter, before the character's proportions.
"""
import base64
import json
from math import atan2, cos, exp, pi, sin
from pathlib import Path
import sys

import bpy
import bmesh
from mathutils import Quaternion, Vector

work, fabric = map(Path, sys.argv[sys.argv.index("--") + 1:])
patterns = json.loads((work / "patterns.json").read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
materials = {}
groups = {}
results = {}


def smooth(x, a, b):
    t = min(1, max(0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def crease(x, center, width):
    """Soft roll on one side of a tension line, shadow on the other."""
    t = (x - center) / width
    return t * exp(0.5 - t * t * 0.5)


def sculpt(p, style, female, slot, sleeve, skirt, guide):
    x, y, z = p
    side = -1 if x < 0 else 1
    hoodie = style == "midnight-comet"
    jacket = style == "mampang-65"
    vest = style == "bromo-sunrise"
    if sleeve:
        # Sculpt T-pose folds around the horizontal arm. Length and
        # circumference are independent. Neither cuff nor seam is inflated.
        along = abs(x) - guide["shoulder"]
        upper = guide["upper"]
        t = (along / upper if along < upper else 1 + (along-upper) / guide["lower"]) * 0.5
        u = y - guide["height"]
        a = atan2(z, u)
        if jacket or hoodie:
            fold = (0.0035 * crease(t, 0.48 + 0.048*cos(a), 0.035)
                    - 0.003 * crease(t, 0.72 - 0.044*cos(a - 0.4), 0.032)
                    + 0.002 * sin(4*a + t*7))
        else:
            fold = 0.0018 * sin(3*a + t*8)
        scale = 1 + 0.43 * fold * smooth(t, 0.03, 0.24) / max(0.075, (u*u+z*z)**0.5)
        return x, guide["height"] + u*scale, z*scale
    if slot == "top":
        a = atan2(z, abs(x))
        bottom = (1.084 if female else 1.038) if vest else (
            (1.045 if female else 0.983) if hoodie or jacket else (1.056 if female else 0.924))
        h = y-bottom
        # Tension from the armhole and the elasticated hem. Keep the chest
        # print flat and the front placket straight on the zipped vests.
        flank = smooth(abs(x),0.04,0.226)
        direction = 1 if z > 0 else -1
        fullness = (0.012 if hoodie else 0.008) * smooth(y,1.5,1.28)
        folds = (0.0065*crease(h,0.131 + abs(x)*0.28*direction,0.023)
                 - 0.005*crease(h,0.2-abs(x)*0.29*direction,0.021)
                 + 0.004*sin(8*a+0.9*sin(y*7)) * smooth(y,1.45,1.18))
        fall = (0.55+flank*0.45) * (0.48 if vest else 1)
        radius = 1 + (fullness + folds*fall) / 0.205
        return x, y, z*radius
    if skirt:
        # Round the hard edge of the gathered pleats, never pinch the waist.
        ease = smooth(y,1.098,0.82)
        return x*(1+0.025*ease), y, z*(1+0.05*ease)
    if abs(x) < 0.02:
        return x,y,z
    u = abs(x)-0.126
    a = atan2(z,u)
    # Bias ease towards the outseam so both legs can move independently.
    slack = smooth(y,0.97,0.75)
    room = (0.012 if hoodie else 0.007) * slack
    flex = (0.0055*crease(y,0.59+0.036*cos(a+side*0.1),0.021)
            - 0.0045*crease(y,0.49-0.04*cos(a),0.024)
            + 0.0035*sin(5*a+3*y)*smooth(y,0.75,0.58))
    if female and style=="basic-casual":
        flex *= 0.32
    dx = (room+flex)*smooth(u,-0.045,0.112)
    return x+side*dx, y, z*(1+(room+flex)/0.132)


def material(key, trim):
    if key in materials:
        return materials[key]
    m = bpy.data.materials.new(key)
    materials[key] = m
    if bpy.app.version < (5, 0, 0):
        m.use_nodes = True
    shader = m.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value = 0.83
    if trim:
        rgba = [((int(trim[i:i+2],16)/255)**2.2) for i in (1,3,5)]+[1]
        shader.inputs["Base Color"].default_value = rgba
        m.diffuse_color = rgba
    else:
        image = bpy.data.images.load(str(fabric / (key+".webp")),check_existing=True)
        image.pack()
        tex = m.node_tree.nodes.new("ShaderNodeTexImage")
        tex.location = (-390,260)
        tex.image = image
        m.node_tree.nodes.active = tex
        m.node_tree.links.new(tex.outputs["Color"],shader.inputs["Base Color"])
    return m


def panel(parent, pat, piece, n):
    cols, rows = piece["cols"], piece["rows"]
    raw = piece["points"]
    name = pat["style"]+"-"+pat["model"]
    sleeve = piece.get("sleeve",False)
    skirt = pat["slot"]=="bottom" and not piece.get("side")
    trim = piece["trim"]
    mat = material(trim or name,trim)
    bm = bmesh.new()
    grid = [bm.verts.new((x,-z,y)) for x,y,z in raw]
    for j in range(rows):
        for i in range(cols):
            k = j*(cols+1)+i
            bm.faces.new((grid[k],grid[k+cols+1],grid[k+cols+2],grid[k+1]))
    bm.verts.index_update()
    bm.normal_update()
    delta = bytearray()
    if not trim:
        for v,p in zip(grid,raw):
            x,y,z = sculpt(p,pat["style"],pat["model"]=="oguri",pat["slot"],sleeve,skirt,pat["guide"])
            if sleeve:
                # Feather the sculpt along the local surface normal. Keep
                # relief on the front and back, pin the two seam curves.
                normal = v.normal
                strength = smooth(abs(normal.y), 0.12, 0.78)
                offset = Vector((x,-z,y)) - v.co
                v.co += normal * (strength * offset.dot(normal))
            else:
                v.co = (x,-z,y)
        # Relax alternating loops without erasing the cuff, print, or pleat.
        relax = [v for v in grid if not v.is_boundary]
        bmesh.ops.smooth_vert(bm,verts=relax,factor=0.12 if skirt else 0.28,
                              use_axis_x=True,use_axis_y=True,use_axis_z=True)
        for v,(x,y,z) in zip(grid,raw):
            h = (v.index//(cols+1))/rows
            # Preserve the sewn rows on both sides and the original UV edge
            # where the ribbing and the lining meet the printable fabric.
            # Pin both raised red stripes on the shorter polo sleeve.
            hem = (0.742 if pat["style"] == "toko-cung-starter" else 0.82) if sleeve else 0.886
            weight = smooth(h,0.01,0.22)*smooth(h,hem+0.066,hem)
            # Pin the two sewn edges and keep small folds on the faces.
            if pat["slot"] == "top" and not sleeve:
                weight *= 0 if v.index % (cols + 1) in (0, cols) else smooth(abs(z), 0.012, 0.075)
            shift = (v.co-Vector((x,-z,y))) * weight
            offsets = [round(q*4096) for q in (shift.x,shift.z,-shift.y)]
            if max(map(abs, offsets))>127:
                raise ValueError((name,pat["slot"],v.index,offsets))
            delta.extend(k & 255 for k in offsets)
            v.co = (x+offsets[0]/4096,-z-offsets[2]/4096,y+offsets[1]/4096)
    if piece["uv"]:
        uv = bm.loops.layers.uv.new("Fabric")
        for face in bm.faces:
            for loop in face.loops:
                loop[uv].uv = piece["uv"][loop.vert.index]
    mesh = bpy.data.meshes.new(pat["slot"]+"."+str(n))
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat)
    for poly in mesh.polygons:
        poly.use_smooth = True
    obj = bpy.data.objects.new(mesh.name,mesh)
    parent.objects.link(obj)
    obj.location = parent.instance_offset
    return delta


for pat in patterns:
    name = pat["style"]+"-"+pat["model"]
    if name not in groups:
        group = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(group)
        group.instance_offset = (2.16*(len(groups)%5), 0, -1.84*(len(groups)//5))
        groups[name] = group
    delta = bytearray()
    for i,piece in enumerate(pat["panels"]):
        delta += panel(groups[name],pat,piece,i)
    results[name+"-"+pat["slot"]] = base64.b64encode(delta).decode()
    print(name,pat["slot"],len(delta)//3,"fitted points")
(work/"collection-drape.json").write_text(json.dumps(results,indent=2,sort_keys=True)+"\n")
# Open in a front view with the two rows of textured patterns framed.
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type != "VIEW_3D":
            continue
        space = area.spaces.active
        space.overlay.show_overlays = False
        space.shading.color_type = "TEXTURE"
        space.shading.show_object_outline = False
        view = space.region_3d
        view.view_perspective = "ORTHO"
        view.view_rotation = Quaternion((1,0,0), pi/2)
        view.view_location = (4.32,0,-0.03)
        view.view_distance = 8.0
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(work/"Pola Pakaian.blend"),compress=True)
