"""Prepares the Sketchfab fish (credits in public/assets/fish/credits.txt) and renders their portraits.

blender -b --factory-startup -P art/world/fish_sketchfab.py -- SOURCE_DIR OUT_DIR
SOURCE_DIR holds <id>/<id>.glb. Afterwards, for every id:
npx @gltf-transform/cli optimize OUT/<id>.glb public/assets/fish/<id>.glb --compress meshopt --simplify false \
  --texture-compress webp --texture-size 512 --palette false --join false --flatten false
Icons: resize OUT/<id>-icon.png to 440x232 WebP, like fish.mjs.

Output space matches fish.py after glTF export: nose +X, up +Z, centred. The "Swim" shape key sweeps
the tail sideways; the game drives it from -1 to 1.
"""
import math
import sys

import bpy
from mathutils import Matrix, Vector

src, out = sys.argv[-2:]
# turn, pitch: degrees about Z then Y that point the nose to +X. drop: parts left out.
# posed: use the first animation frame, for rigs whose rest pose is folded.
FISH = {
    "gupi": dict(turn=-90, length=1.15, metal=.15, rough=.4, drop=["Circle.001", "Circle.002", "Circle.003"]),
    "maskoki": dict(turn=90, length=1.1, metal=.1, rough=.4, posed=True),
    "cupang": dict(turn=90, length=1.1, metal=.35, rough=.35, drop=["Cube"]),
    "diskus": dict(turn=0, length=1, metal=.1, rough=.4),
    "lele": dict(turn=90, length=1.3, metal=.05, rough=.35, faces=9000),
    "superred": dict(turn=0, pitch=-9, length=1.3, metal=.35, rough=.35, drop=["Material3"]),
    "tuna": dict(turn=90, pitch=90, length=1.3, metal=.3, rough=.3, drop=["Object_111"]),
    "todak": dict(turn=180, length=1.5, metal=.55, rough=.28, paint=True),
    "emas": dict(turn=90, length=1.2, metal=.5, rough=.28),
    "palung": dict(turn=0, length=1.1, metal=.1, rough=.45, faces=9000, lure=True),
}


def srgb(code):
    return Vector([(int(code[i:i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5)])


def smooth(a, b, x):
    t = max(0, min(1, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def finish(mat, spec):
    """Keep colour, normal and emission maps; one roughness and metalness per fish keeps files small."""
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    shader = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    for name in ("Metallic", "Roughness"):
        for link in list(shader.inputs[name].links):
            links.remove(link)
    shader.inputs["Metallic"].default_value = spec["metal"]
    shader.inputs["Roughness"].default_value = spec["rough"]
    # Transmission costs three.js a whole extra pass; clearcoat is invisible at this size.
    for name in ("Transmission Weight", "Coat Weight"):
        for link in list(shader.inputs[name].links):
            links.remove(link)
        shader.inputs[name].default_value = 0
    alpha = shader.inputs["Alpha"]
    alpha.default_value = 1
    if alpha.is_linked:
        # 1 - (alpha < cutoff) is what the glTF exporter writes as alphaMode MASK.
        source = alpha.links[0].from_socket
        less, one = nodes.new("ShaderNodeMath"), nodes.new("ShaderNodeMath")
        less.operation, one.operation = "LESS_THAN", "SUBTRACT"
        less.inputs[1].default_value, one.inputs[0].default_value = .35, 1
        links.new(source, less.inputs[0])
        links.new(less.outputs[0], one.inputs[1])
        links.new(one.outputs[0], alpha)


def paint_swordfish(obj):
    """The source is a blank mesh: deep blue back, violet flank band, silver belly and dark eyes."""
    # The mesh has sockets but no eyeballs: seat one on each cheek before painting.
    eyes = []
    for side in (-1, 1):
        hit, point, _, _ = obj.ray_cast(Vector((.28, side, .005)), Vector((0, -side, 0)))
        assert hit, "swordfish cheek moved"
        eyes.append(point)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=.014, location=point)
        bpy.ops.object.shade_smooth()
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.join()
    data = obj.data
    layer = data.color_attributes.new(name="Tint", type="FLOAT_COLOR", domain="POINT")
    navy, blue, violet, silver = map(srgb, ("#0d1f45", "#2c62a4", "#8f7fd0", "#e9f2f7"))
    for v in data.vertices:
        # Shade by which way the skin faces, so fins and bill follow the body.
        up = v.normal.z
        color = silver.lerp(violet, smooth(-.45, -.1, up)).lerp(blue, smooth(-.05, .25, up))
        color = color.lerp(navy, smooth(.35, .85, up))
        if any((v.co - eye).length < .018 for eye in eyes):
            color = srgb("#0a0d14")
        layer.data[v.index].color = (*color, 1)
    mat = bpy.data.materials.new("Todak")
    mat.use_nodes = True
    shader = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    color = mat.node_tree.nodes.new("ShaderNodeVertexColor")
    color.layer_name = "Tint"
    mat.node_tree.links.new(color.outputs["Color"], shader.inputs["Base Color"])
    data.materials.clear()
    data.materials.append(mat)


def light_lure(obj):
    """The eyes and the tip of the rod glow, also at night."""
    index = next(i for i, m in enumerate(obj.data.materials) if m.name.startswith("Eyez"))
    shader = next(n for n in obj.data.materials[index].node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    for link in list(shader.inputs["Emission Color"].links):
        obj.data.materials[index].node_tree.links.remove(link)
    shader.inputs["Emission Color"].default_value = (*srgb("#4fe9ff"), 1)
    shader.inputs["Emission Strength"].default_value = 1.6
    nose = max(v.co.x for v in obj.data.vertices)
    for face in obj.data.polygons:
        if face.center.x > nose - .06:
            face.material_index = index


def load(name, spec):
    bpy.ops.import_scene.gltf(filepath=f"{src}/{name}/{name}.glb")
    scene = bpy.context.scene
    for obj in scene.objects:
        if obj.type == "ARMATURE" and not spec.get("posed"):
            obj.data.pose_position = "REST"
    bpy.context.view_layer.update()
    graph = bpy.context.evaluated_depsgraph_get()
    parts = []
    skip = ["Icosphere", *spec.get("drop", [])]  # Icosphere: the importer's bone widget.
    for obj in list(scene.objects):
        if obj.type != "MESH" or any(obj.name.startswith(s) for s in skip):
            continue
        shape = obj.evaluated_get(graph)
        data = bpy.data.meshes.new_from_object(shape)
        data.transform(shape.matrix_world)
        if shape.matrix_world.determinant() < 0:
            data.flip_normals()
        parts.append(bpy.data.objects.new(name, data))
    for obj in list(scene.objects):
        bpy.data.objects.remove(obj)
    for obj in parts:
        scene.collection.objects.link(obj)
        obj.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    if len(parts) > 1:
        bpy.ops.object.join()
    fish = bpy.context.view_layer.objects.active
    fish.name = fish.data.name = name
    data = fish.data
    data.transform(Matrix.Rotation(math.radians(spec.get("pitch", 0)), 4, "Y")
                   @ Matrix.Rotation(math.radians(spec["turn"]), 4, "Z"))
    lo = Vector([min(v.co[k] for v in data.vertices) for k in range(3)])
    hi = Vector([max(v.co[k] for v in data.vertices) for k in range(3)])
    data.transform(Matrix.Scale(spec["length"] / (hi.x - lo.x), 4) @ Matrix.Translation(-(lo + hi) / 2))
    if data.has_custom_normals:
        bpy.ops.mesh.customdata_custom_splitnormals_clear()
    # glTF splits vertices along texture seams; weld them or decimating tears the skin open.
    modifiers = [("WELD", dict(merge_threshold=.0002))]
    if spec.get("paint"):
        modifiers.append(("SUBSURF", dict(levels=1)))
    if spec.get("faces"):
        modifiers.append(("DECIMATE", dict(ratio=min(1, spec["faces"] / len(data.polygons)))))
    for kind, values in modifiers:
        mod = fish.modifiers.new(kind, kind)
        for key, value in values.items():
            setattr(mod, key, value)
        bpy.ops.object.modifier_apply(modifier=kind)
    bpy.ops.object.shade_smooth()
    if spec.get("paint"):
        paint_swordfish(fish)
    if spec.get("lure"):
        light_lure(fish)
    for mat in fish.data.materials:
        finish(mat, spec)
    fish.shape_key_add(name="Basis")
    swim = fish.shape_key_add(name="Swim", from_mix=False)
    tail = -spec["length"] / 2
    for point in swim.data:
        t = max(0, (.12 - point.co.x) / (.12 - tail))
        point.co.y += .17 * t * t
    return fish


for name, spec in FISH.items():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    fish = load(name, spec)
    bpy.ops.export_scene.gltf(filepath=f"{out}/{name}.glb", use_selection=True, export_animations=False,
                              export_morph_normal=False, export_vertex_color="ACTIVE" if spec.get("paint") else "NONE")
    # Same studio as fish.py, so old and new portraits sit together in the bag.
    scene.render.engine = "CYCLES"
    scene.cycles.samples, scene.cycles.use_denoising = 24, True
    scene.render.resolution_x, scene.render.resolution_y = 880, 464
    scene.render.film_transparent = True
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Punchy"
    scene.world = bpy.data.worlds.new("Sky")
    scene.world.color = (.58, .64, .72)
    bpy.ops.object.camera_add(location=(.32, -3.6, .34))
    camera = scene.camera = bpy.context.object
    camera.data.type = "ORTHO"
    camera.rotation_euler = (-camera.location).to_track_quat("-Z", "Y").to_euler()
    size = fish.dimensions
    camera.data.ortho_scale = max(size.x, size.z * 880 / 464) * 1.08
    for xyz, watts, color in [((.8, -2, 2), 115, (1, .91, .8)), ((-1, 1, 2), 170, (.74, .88, 1)),
                              ((0, -1, -1), 20, (1, .88, .72))]:
        bpy.ops.object.light_add(type="AREA", location=xyz)
        lamp = bpy.context.object
        lamp.data.energy, lamp.data.size, lamp.data.color = watts, 2, color
        lamp.rotation_euler = (-lamp.location).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = f"{out}/{name}-icon.png"
    bpy.ops.render.render(write_still=True)
    print("FISH", name, len(fish.data.polygons), [round(v, 2) for v in size], [m.name for m in fish.data.materials])
