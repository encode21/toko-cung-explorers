"""Original fish meshes, articulated fins and transparent inventory portraits. See fish.mjs."""
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector

work = Path(sys.argv[-1])
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
scene.cycles.samples = 10
scene.cycles.use_denoising = True
scene.render.resolution_x, scene.render.resolution_y = 880, 464
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.view_settings.view_transform = 'AgX'
scene.world = bpy.data.worlds.new("Sky")
scene.world.color = (.58, .64, .72)
bpy.ops.object.camera_add(location=(.32, -3.6, .34))
camera = scene.camera = bpy.context.object
camera.data.type = 'ORTHO'
camera.rotation_euler = (-camera.location).to_track_quat('-Z', 'Y').to_euler()
for xyz, watts, color in [((.8,-2,2), 115, (1,.91,.8)), ((-1,1,2), 170, (.74,.88,1)), ((0,-1,-1), 20, (1,.88,.72))]:
    bpy.ops.object.light_add(type='AREA', location=xyz)
    lamp = bpy.context.object
    lamp.data.energy, lamp.data.size, lamp.data.color = watts, 2, color
    lamp.rotation_euler = (-lamp.location).to_track_quat('-Z', 'Y').to_euler()


def rgb(hexcode):
    return Vector([(int(hexcode[i:i+2], 16) / 255) ** 2.2 for i in (1,3,5)])


def mesh(name, vertices, faces, material, colors=None):
    data = bpy.data.meshes.new(name)
    data.from_pydata(vertices, [], faces)
    data.materials.append(material)
    if colors:
        layer = data.color_attributes.new(name="Tint", type='FLOAT_COLOR', domain='POINT')
        for entry, value in zip(layer.data, colors):
            entry.color = (*value, 1)
    for poly in data.polygons:
        poly.use_smooth = True
    obj = bpy.data.objects.new(name, data)
    scene.collection.objects.link(obj)
    return obj


def material(name, roughness, metal):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Metallic"].default_value = metal
    return mat, shader


fin_mat, shader = material("Fin rays", .44, .16)
col = fin_mat.node_tree.nodes.new('ShaderNodeVertexColor')
col.layer_name = "Tint"
fin_mat.node_tree.links.new(col.outputs["Color"], shader.inputs["Base Color"])


def make_fish(name, look):
    mat, bsdf = material(name + " scales", look['rough'], look['metal'])
    tex = mat.node_tree.nodes.new('ShaderNodeTexImage')
    tex.image = bpy.data.images.load(str(work / (name + '.png')))
    tex.image.pack()
    mat.node_tree.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    points, faces = [], []
    n = 24
    # Cross-sections narrow at the caudal peduncle and close at the lips.
    for i, (top, bottom) in enumerate(look["body"]):
        mid, radius = (top + bottom) / 2, (top - bottom) / 2
        width = radius * (.71 if look['aspect'] < .15 else .53)
        for j in range(n):
            a = math.tau * j / n
            points.append((i / 40 - .5, -width * math.cos(a), mid + radius * math.sin(a)))
            k, q = i*n+j, i*n+(j+1)%n
            if i < 40:
                faces.append((k,k+n,q+n,q))
    faces.append(tuple(reversed(range(n))))
    body = mesh(name, points, faces, mat)
    uv = body.data.uv_layers.new(name='Flanks')
    for loop in body.data.loops:
        x, _, z = points[loop.vertex_index]
        uv.data[loop.index].uv = (x + .5, .5 + 2*z)
    objects = [body]
    for kind in ['tail', 'dorsal', 'anal', 'pectoral', 'pectoral']:
        points, faces, colors = [], [], []
        base = rgb(look['tail' if kind == 'tail' else 'fin'])
        end = rgb(look.get('glow', '#fff1bd'))
        side = 1 if len(objects) == 4 else -1
        for i, (root, tip) in enumerate(look['fins'][kind]):
            for j in range(4):
                t = j / 3
                x, y = [(a*(1-t) + b*t)/200 for a,b in zip(root,tip)]
                depth = .008 * math.sin(i/5) * t + .003 * (i%2) * t
                if kind == 'pectoral':
                    depth += side * (look['aspect'] * (.5 if look['aspect'] < .15 else .34) + .1*t)
                points.append((x if kind == 'tail' else x-.5, depth, -y-.014*math.sin(math.pi*t)))
                colors.append(base.lerp(end, (.4 if i%2 else .06)*t) * (.56+t*.53))
                if i and j:
                    k = len(points)-1
                    faces.append((k-5,k-4,k,k-1))
        fin = mesh(kind, points, faces, fin_mat, colors)
        if kind == 'tail':
            fin.location.x = -.5
        objects.append(fin)
    if name in ['arwana','naga','koi']:
        for side in [-1,1]:
            pts, fs = [], []
            for i in range(8):
                t = i / 7
                for j in range(5):
                    a = math.tau * j / 5
                    r = .0045 * (1 - .9*t)
                    pts.append((.473 + .114*t, side*(.014+.045*t)+r*math.cos(a),
                                (.034+.037*t*t if name=='arwana' else -.004-.074*t*t) + r*math.sin(a)))
                    if i:
                        k, q = i*5+j, i*5+(j+1)%5
                        fs.append((k-5,k,q,q-5))
            objects.append(mesh("Barbel", pts, fs, fin_mat, [rgb(look["fin"])]*len(pts)))
    # One rigid mesh for all non-moving fins, with a separate tail pivot.
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects[2:]:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[2]
    bpy.ops.object.join()
    return objects[:3]


for index, path in enumerate(sorted(work.glob('*.json'))):
    name, data = path.stem, json.loads(path.read_text())
    fish = make_fish(name, data)
    bpy.ops.object.select_all(action='DESELECT')
    for o in fish:
        o.select_set(True)
    fish[1].name = 'Caudal_' + name
    bpy.ops.export_scene.gltf(filepath=str(work / (name + '.glb')), use_selection=True,
                              export_vertex_color='ACTIVE')
    camera.data.ortho_scale = max(1.45, 1.19 + data['tailLen'])
    for obj in fish:
        obj.location.x += data['tailLen'] * .43
    scene.render.filepath = str(work / (name + '-icon.png'))
    bpy.ops.render.render(write_still=True)
    collection = bpy.data.collections.new(name.title())
    scene.collection.children.link(collection)
    for obj in fish:
        collection.objects.link(obj)
        scene.collection.objects.unlink(obj)
        obj.location.x += (index % 2 - .5) * 1.62
        obj.location.z += (1 - index // 2) * .74
        obj.hide_render = True
for obj in scene.objects:
    obj.hide_render = False
bpy.ops.object.select_all(action='DESELECT')
camera.data.ortho_scale = 3.32
scene.render.resolution_x, scene.render.resolution_y = 1600, 1100
scene.render.filepath = '//Ikan-Cung.png'
bpy.ops.wm.save_as_mainfile(filepath=str(work / 'Ikan-Cung.blend'))
