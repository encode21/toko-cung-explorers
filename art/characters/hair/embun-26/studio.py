"""Run in Blender with --python studio.py -- MODEL.glb PROJECT.blend [--cage PAHAT.blend] [--render]."""

import argparse
import json
import math
from pathlib import Path
import struct
import sys

import bpy
import numpy as np
from mathutils import Vector

parser = argparse.ArgumentParser(description="Siapkan proyek Blender mandiri untuk rambut Embun.")
parser.add_argument("model", type=Path)
parser.add_argument("project", type=Path)
parser.add_argument("--render", action="store_true")
parser.add_argument("--cage", type=Path, help="Berkas .blend dengan empat Shape Keys Embun")
args = parser.parse_args(sys.argv[sys.argv.index("--") + 1:])
source = args.model.resolve(strict=True)
output = args.project.resolve()
if source.suffix.lower() != ".glb" or output.suffix.lower() != ".blend":
    parser.error("Gunakan berkas .glb untuk masukan dan .blend untuk keluaran.")

# Match the saved actions against the GLB manifest, independently of the importer.
with source.open("rb") as f:
    f.seek(12)
    length, kind = struct.unpack("<I4s", f.read(8))
    assert kind == b"JSON"
    gltf = json.loads(f.read(length))
actions = {a["name"] for a in gltf["animations"]}
hair_name, = [m["name"] for m in gltf["meshes"]
              if m["name"].startswith("Embun") and m["name"].endswith("_Hair")]

assert hair_name == "Embun26_Hair" and len(actions) == 52
joint_names = {n['name'] for n in gltf["nodes"] if n.get('name', '').startswith('Embun25_')
               and n.get('name') != hair_name}
assert len(joint_names) == 9
default_camera = "Belahan"
panel_names = tuple(f"Helai {k:02d}" for k in range(1, 22))
key_names = ("Embun 2.4", "01  Belahan atas", "02  Alur helai",
             "03  Lengkung samping", "04  Ujung tengkuk")


def coordinates(points):
    xyz = np.empty(len(points) * 3, dtype=np.float32)
    points.foreach_get("co", xyz)
    return xyz


def topology(mesh):
    return tuple(tuple(face.vertices) for face in mesh.polygons)


def evaluated_world(obj):
    evaluated = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
    xyz = coordinates(evaluated.data.vertices).reshape(-1, 3)
    matrix = np.asarray(evaluated.matrix_world)
    return xyz @ matrix[:3, :3].T + matrix[:3, 3]


def read_cage(path):
    # Only copy plain arrays: no linked objects, extra rig or dependencies.
    bpy.ops.wm.open_mainfile(filepath=str(path), load_ui=False, use_scripts=False)
    obj, = [o for o in bpy.context.scene.objects if o.type == 'MESH']
    mesh = obj.data
    panels = json.loads(obj["panels_json"])
    assert len(panels) == len(panel_names)
    assert all(ids and all(type(i) == int and 0 <= i < len(mesh.vertices) for i in ids)
               for ids in panels), "Indeks helai di luar mesh pahatan"
    assert len({frozenset(ids) for ids in panels}) == len(panel_names)

    keys = mesh.shape_keys
    assert keys.use_relative and len(keys.key_blocks) == 5
    assert tuple(keys.key_blocks.keys()) == key_names
    assert all(k.relative_key == keys.reference_key and not k.mute and not k.vertex_group
               for k in keys.key_blocks)
    return topology(mesh), [(k.name, k.value, coordinates(k.data)) for k in keys.key_blocks], panels


def transfer_cage(mesh, src_faces, src_controls, src_panels):
    # A single indexed GLB primitive retains triangle order. Derive the index
    # permutation from corresponding face corners in case import renumbers them.
    faces = topology(mesh)
    size = len(mesh.vertices)
    assert size == src_controls[0][2].size // 3
    assert len(faces) == len(src_faces)
    mapping = [-1] * size
    for face, src in zip(faces, src_faces):
        assert len(face) == len(src) == 3
        for i, source_id in zip(face, src):
            assert mapping[source_id] in (-1, i), "Urutan sisi GLB dan pahatan berbeda"
            mapping[source_id] = i
    assert sorted(mapping) == list(range(size)), "Pemetaan titik GLB harus satu ke satu"
    back = np.argsort(mapping)
    controls = [(name, value, co.reshape(-1, 3)[back].ravel())
                for name, value, co in src_controls]
    panels = {name: {mapping[i] for i in ids}
              for name, ids in zip(panel_names, src_panels)}
    return faces, controls, panels


def add_panels(obj):
    # Blender selection sets only. Adjacent locks can share vertices.
    rig = obj.find_armature()
    for name, ids in panels.items():
        assert name not in obj.vertex_groups and name not in rig.data.bones
        group = obj.vertex_groups.new(name=name)
        group.add(sorted(ids), 1.0, 'REPLACE')
    obj.vertex_groups.active_index = obj.vertex_groups[panel_names[0]].index


def verify_panels(obj):
    names = {group.index: group.name for group in obj.vertex_groups
             if group.name.startswith("Helai ")}
    assert tuple(names.values()) == panel_names
    assert not set(names.values()).intersection(obj.find_armature().data.bones.keys())
    actual = {name: set() for name in panel_names}
    for vertex in obj.data.vertices:
        for membership in vertex.groups:
            if membership.group in names:
                assert membership.weight == 1.0
                actual[names[membership.group]].add(vertex.index)
    assert actual == panels
    assert obj.vertex_groups.active.name == panel_names[0]
    print("Verified", len(actual), "selection groups,", len(set.union(*actual.values())),
          "distinct vertices, counts", [len(v) for v in actual.values()])


def verify_shape(obj):
    keys = obj.data.shape_keys.key_blocks
    assert len(keys) == len(controls)
    assert topology(obj.data) == faces
    assert np.array_equal(coordinates(obj.data.vertices), controls[0][2])
    for key, (name, value, xyz) in zip(keys, controls):
        assert key.name == name and key.value == value
        assert np.array_equal(coordinates(key.data), xyz)
    # glTF skin binding introduces float32 rounding, about 0.2 µm on Aether.
    error = np.linalg.norm(evaluated_world(obj) - original, axis=1).max()
    assert error < 1e-6, f"Bentuk berbeda dari GLB sebesar {error:.3g} m"
    print(f"Verified {len(keys)-1} shape keys, maximum world-space error {error:.3g} m")


if args.cage:
    cage = args.cage.resolve(strict=True)
    if cage.suffix.lower() != ".blend" or cage == output:
        parser.error("Pilih berkas pahatan .blend yang berbeda dari keluaran.")
    cage_data = read_cage(cage)

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
bpy.context.preferences.filepaths.file_preview_type = "NONE"
scene = bpy.context.scene
scene.render.fps = 30
bpy.ops.import_scene.gltf(filepath=str(source), import_pack_images=True,
                          disable_bone_shape=True, merge_vertices=False)
rig, = [o for o in scene.objects if o.type == 'ARMATURE']
hair = scene.objects[hair_name]
rig.show_in_front = True
rig.data.display_type = 'STICK'
assert rig.animation_data.action.name == "Idle"
scene.frame_start = 0
scene.frame_end = round(rig.animation_data.action.frame_range[1]) - 1
scene.frame_set(6)
if args.cage:
    assert hair.data.shape_keys is None
    faces, controls, panels = transfer_cage(hair.data, *cage_data)
    original = evaluated_world(hair)
    # Replace the baked rest coordinates in-place. Preserve the GLB topology,
    # skinning, UVs, and animation. The four keys recover the sculpt before posing.
    hair.data.vertices.foreach_set("co", controls[0][2])
    hair.data.update()
    for name, value, xyz in controls:
        key = hair.shape_key_add(name=name, from_mix=False)
        key.data.foreach_set("co", xyz)
        key.value = value
    add_panels(hair)
    # The second relative key controls the form of each lock.
    hair.active_shape_key_index = 2
    bpy.context.view_layer.update()
    verify_shape(hair)
for ob in scene.objects:
    if ob.type in {'ARMATURE', 'EMPTY'}:
        ob.hide_set(True)
    if ob.type == 'MESH':
        for mat in ob.data.materials:
            nodes = mat.node_tree.nodes
            nodes.active = next(node for node in nodes if node.type == 'TEX_IMAGE')
bpy.ops.object.select_all(action='DESELECT')
hair.select_set(True)
bpy.context.view_layer.objects.active = hair

# Keep the GLB's own unlit shaders and sRGB palette. No baked lighting on the mesh.
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 12
scene.cycles.use_denoising = False
scene.cycles.max_bounces = 1
scene.render.resolution_x, scene.render.resolution_y = 1120, 800
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGB'
scene.view_settings.view_transform = 'Standard'
scene.render.filepath = '//'
world = scene.world = bpy.data.worlds.new("Studio")
nodes, links = world.node_tree.nodes, world.node_tree.links
bg = next(n for n in nodes if n.type == 'BACKGROUND')
coords = nodes.new('ShaderNodeTexCoord')
separate = nodes.new('ShaderNodeSeparateXYZ')
gradient = nodes.new('ShaderNodeValToRGB')
gradient.color_ramp.elements[0].color = (.53, .61, .75, 1)
gradient.color_ramp.elements[1].color = (.19, .29, .46, 1)
links.new(coords.outputs['Window'], separate.inputs[0])
links.new(separate.outputs['Y'], gradient.inputs[0])
links.new(gradient.outputs[0], bg.inputs['Color'])
for i, node in enumerate((coords, separate, gradient, bg)):
    node.location = (bg.location.x - (3 - i) * 305, bg.location.y)

# Blender faces -Y and uses Z for height. The top view keeps the fringe below.
focus = Vector((0, -.021, 1.645))
cameras = bpy.data.collections.new("Sudut rambut")
scene.collection.children.link(cameras)
# Frame the rear study with a small margin around the entire haircut.
# Use the evaluated idle pose so the close-up includes all free tips.
posed = evaluated_world(hair)
lo, hi = posed.min(axis=0), posed.max(axis=0)
aspect = scene.render.resolution_x / scene.render.resolution_y
rear_center = Vector((.5*(lo[0]+hi[0]), focus.y, .5*(lo[2]+hi[2])))
rear_width = max((hi[0]-lo[0])*1.10, (hi[2]-lo[2])*aspect*1.17)
views = [
    ('Belahan', 0, 66),
    ('Profil kanan', -90, 0),
    ('Tengkuk', 180, 0),
    ('Lipatan', 180, 0),
    ('Serong belakang', 145, 0),
    ('Profil', 90, 0),
    ('Serong', 55, 0),
    ('Telinga', 90, 0),
    ('Poni', 0, 0),
    ('Sisi', -90, 0),
    ('Puncak', 0, 81),
    ('Dahi', 0, -30),
]
for name, yaw_deg, pitch_deg in views:
    yaw, pitch = math.radians(yaw_deg), math.radians(pitch_deg)
    direction = Vector((math.sin(yaw)*math.cos(pitch),
                        -math.cos(yaw)*math.cos(pitch), math.sin(pitch)))
    cam = bpy.data.objects.new(name, bpy.data.cameras.new(name))
    cameras.objects.link(cam)
    cam.data.type = 'ORTHO'
    cam.data.ortho_scale = .40 * scene.render.resolution_x / scene.render.resolution_y
    target = focus.copy()
    if name in (default_camera, 'Profil kanan'):
        # Fit the posed locks in the actual screen plane, leaving the fringe
        # low in the frame and the crown fully visible in the overhead view.
        right = Vector((math.cos(yaw), math.sin(yaw), 0))
        up = direction.cross(right).normalized()
        screen = (posed - np.asarray(focus)) @ np.stack([right, up]).T
        center = (screen.max(axis=0) + screen.min(axis=0)) * .5
        width, height = np.ptp(screen, axis=0)
        target += right * float(center[0]) + up * float(center[1] - height * .028)
        cam.data.ortho_scale = max(width * 1.10, height * aspect * 1.17)
        if name == default_camera:
            initial_target = target.copy()
    elif name == 'Tengkuk':
        target = rear_center.copy()
        cam.data.ortho_scale = rear_width
    elif name == 'Lipatan':
        target = rear_center.copy()
        target.z = lo[2] + .376*(hi[2]-lo[2])
        cam.data.ortho_scale = .84*aspect*(hi[2]-lo[2])
    elif name == 'Dahi':
        target = Vector((.004, -.156, 1.678))
        cam.data.ortho_scale = .232
    elif name == 'Telinga':
        # In profile, the +Y direction leads from the face toward the nape.
        target = Vector((.116, -.011, 1.594))
        cam.data.ortho_scale = .280
    cam.location = target + direction * 2
    cam.rotation_euler = (-direction).to_track_quat('-Z', 'Y').to_euler()
    cam.hide_set(True)
scene.camera = cameras.objects[default_camera]

# Use the second workspace as a non-destructive toggle. Restrict wire display
# to hair, keep the real posed mesh, and leave the render materials alone.
hair.show_wire = True
hair.show_all_edges = True
wire_workspace = bpy.data.workspaces['Modeling']
wire_workspace.name = "Alur rambut"
wire_workspace.object_mode = 'OBJECT'
for screen in bpy.data.screens:
    wire = screen in tuple(wire_workspace.screens)
    camera_view = wire or screen.name == 'Layout'
    for area in screen.areas:
        if args.cage and camera_view and area.type == 'PROPERTIES':
            area.spaces.active.context = 'DATA'
        if area.type != 'VIEW_3D':
            continue
        view = area.spaces.active
        overlay = view.overlay
        overlay.show_overlays = wire
        if wire:
            overlay.show_wireframes = False
            overlay.wireframe_threshold = 1.0
            overlay.wireframe_opacity = .86
            overlay.show_ortho_grid = overlay.show_floor = False
            overlay.show_axis_x = overlay.show_axis_y = overlay.show_axis_z = False
            overlay.show_outline_selected = overlay.show_extras = False
            overlay.show_bones = overlay.show_text = overlay.show_cursor = False
            overlay.show_relationship_lines = overlay.show_object_origins = False
        view.shading.type = 'SOLID'
        view.shading.light = 'STUDIO' if wire else 'FLAT'
        view.shading.color_type = 'SINGLE' if wire else 'TEXTURE'
        view.shading.single_color = (.64, .72, .86)
        # A low-strength relief pass for reading the creases in the workbench.
        # Toggling overlays reveals the actual form; Cycles still uses the GLB.
        view.shading.show_cavity = wire
        if wire:
            view.shading.cavity_type = 'SCREEN'
            view.shading.curvature_ridge_factor = .76
            view.shading.curvature_valley_factor = 1.05
        view.shading.background_type = 'VIEWPORT'
        view.shading.background_color = (.13, .18, .27)
        region = view.region_3d
        region.view_distance = .47
        region.view_location = initial_target
        region.view_rotation = scene.camera.rotation_euler.to_quaternion()
        region.view_perspective = 'ORTHO'
        if camera_view:
            view.use_local_camera = False
            view.camera = scene.camera
            region.view_perspective = 'CAMERA'
            region.view_camera_zoom = 10

guide = bpy.data.texts.new('Panduan.txt')
guide.write(f"""Rambut {hair_name} pada Aether

Proyek dibuka dari kamera Belahan saat Idle pada detik 0,2.
Tekan Spasi untuk memutar atau menjeda animasi.

Memeriksa alur
Pilih tab Alur rambut di sebelah Layout. Garis segitiga rambut terlihat
di atas model polos tanpa masuk ke Edit Mode. Tekan Shift + Alt + Z
untuk menyembunyikan atau menampilkan garis di tab itu. Kembali ke Layout
untuk memeriksa tekstur. F12 tetap merender warna asli tanpa garis.
Tekan Numpad 0 untuk beralih antara kamera dan tampilan bebas.

Di Scene Properties > Camera, pilih sudut yang ingin diperiksa.
• Belahan menghadap ke poni dari ketinggian 66° untuk mengikuti alur tiap helai.
• Profil kanan memperlihatkan sisi dengan wajah menghadap ke kanan layar.
• Tengkuk memperlihatkan seluruh potongan dari belakang.
• Lipatan memperbesar lekukan di bagian belakang sampai ujung dekat kerah.
• Serong belakang menampilkan kedalaman sapuan rambut dari sudut 145°.
• Profil memperlihatkan lengkung poni, bukaan telinga dan garis tengkuk.
• Telinga mendekatkan kamera ke pertemuan ujung samping dan bagian belakang.
• Serong menampilkan volume poni dari sudut 55°.
• Dahi menyorot lipatan dalam dari bawah pada sudut 30°.
• Poni, Sisi dan Puncak melengkapi sudut lainnya.

Untuk mengatur pose, tampilkan armature {rig.name} lewat ikon mata di Outliner.
Sebanyak {len(actions)} klip tersedia di Dope Sheet > Action Editor.
Semua tekstur tersimpan di dalam proyek.
""")
if args.cage:
    guide.write("""
Rambut sudah terpilih. Geser nilai di Object Data Properties > Shape Keys.
Kontrol pertama mengatur belahan atas, kedua alur helai, ketiga lengkung
samping dan keempat ujung tengkuk. Nilai 1 pada keempat kontrol menampilkan
Embun 2.6. Nilai 0 pada semuanya menampilkan bentuk dasar pada topologi baru
dengan tekstur 2.6 dan rig 2.5.

Memilih satu helai
Di tab Alur rambut, tekan Tab untuk masuk ke Edit Mode. Tekan 1 di baris
angka untuk memilih titik, lalu Alt + A untuk melepaskan seleksi sebelumnya.
Di Object Data Properties > Vertex Groups, pilih Helai 01 hingga Helai 21
dan tekan Select. Tepi bersama juga ikut dipilih. Turunkan atau naikkan
nilai Shape Keys dalam Object Mode untuk melihat pengaruh setiap kontrol.
Grup Helai dipakai untuk seleksi. Pertahankan bobot sendi pada grup rig.
""")
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(output), compress=True)

# Reopen from disk before rendering, so the PNGs also test the packaged project.
bpy.ops.wm.open_mainfile(filepath=str(output), load_ui=True, use_scripts=False)
scene = bpy.context.scene
rig, = [o for o in scene.objects if o.type == 'ARMATURE']
hair = scene.objects[hair_name]
assert hair.find_armature() == rig and hair.data.uv_layers.active
assert bpy.context.view_layer.objects.active == hair and hair.select_get()
assert set(bpy.data.actions.keys()) == actions
assert len(bpy.data.images) == len(gltf['images'])
assert all(img.packed_file and img.packed_file.size for img in bpy.data.images)
assert all(scene.objects[n].type == 'CAMERA' for n, _, _ in views)
assert not bpy.data.libraries
assert scene.camera.name == default_camera
assert joint_names.issubset(rig.data.bones.keys())
assert joint_names.issubset(hair.vertex_groups.keys())
assert scene.frame_current == 6 and rig.animation_data.action.name == 'Idle'
assert len(views) == 12
direction = scene.camera.matrix_world.to_quaternion() @ Vector((0, 0, 1))
assert direction.y < 0 and abs(direction.z - math.sin(math.radians(66))) < 1e-5
camera_coords = (posed - np.asarray(scene.camera.matrix_world.translation)) @ np.asarray(
    scene.camera.matrix_world.to_3x3())
assert abs(camera_coords[:, 0]).max() < .5 * scene.camera.data.ortho_scale
assert abs(camera_coords[:, 1]).max() < .5 * scene.camera.data.ortho_scale / aspect
if args.cage:
    assert hair.active_shape_key_index == 2
assert scene.render.resolution_x > scene.render.resolution_y
assert hair.show_wire and hair.show_all_edges
for name, use_overlay in (("Layout", False), ("Alur rambut", True)):
    workspace = bpy.data.workspaces[name]
    assert workspace.object_mode == 'OBJECT'
    space, = [area.spaces.active for screen in workspace.screens
              for area in screen.areas if area.type == 'VIEW_3D']
    assert space.region_3d.view_perspective == 'CAMERA'
    assert space.overlay.show_overlays == use_overlay
    assert space.shading.show_cavity == use_overlay
    assert space.shading.color_type == ("SINGLE" if use_overlay else "TEXTURE")
    assert not space.use_local_camera and space.camera == scene.camera
print('Verified Belahan at Idle,', len(views), 'landscape cameras, Layout and Alur rambut')
if args.cage:
    verify_shape(hair)
    verify_panels(hair)
print("Verified", output.name, hair_name, len(rig.data.bones), 'bones,',
      len(actions), 'actions,', len(bpy.data.images), 'packed images')
if args.render:
    for name, _, _ in views:
        scene.camera = scene.objects[name]
        scene.render.filepath = str(output.with_name(output.stem + '-' + name + '.png'))
        bpy.ops.render.render(write_still=True)
