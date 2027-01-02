# The native file retains the evaluated game surfaces and the four
# registered guides. The export routine only takes the selected hair.
from mathutils import Matrix

sc.render.resolution_y = 780
sc.render.resolution_x = 1200
sc.render.engine = "CYCLES"
sc.cycles.samples = 8
sc.render.film_transparent = True
sc.world.use_nodes = True
sc.world.node_tree.nodes.get("Background").inputs[0].default_value = (0.9, 0.9, 0.9, 1.0)
sc.world.node_tree.nodes.get("Background").inputs[1].default_value = 1
cameras = bpy.data.collections.new("Kamera ortografis")
sc.collection.children.link(cameras)
views = [
    ("Depan", (0, -1, 0), (-0.25, -0.75)),
    ("Samping", (-1, 0, 0), (-0.75, -0.75)),
    ("Atas", (0, 0, 1), (-0.25, -0.25)),
    ("Belakang", (0, 1, 0), (-0.75, -0.25)),
]
center = V((0, 0, 0.14))
for j, (name, offset, uv) in enumerate(views):
    direction = V(offset)
    camera = bpy.data.cameras.new(name)
    cam = bpy.data.objects.new(name, camera)
    cameras.objects.link(cam)
    cam.location = center + direction
    cam.rotation_euler = (-direction).to_track_quat("-Z", "Y").to_euler() if j != 2 else (0, 0, 0)
    camera.type = "ORTHO"
    camera.ortho_scale = 0.46 * 1200 / 780
    camera.clip_start = 0.01
    if not j:
        sc.camera = cam
    for i, col in models:
        refs = next((ROOT / "Referensi").glob("%02d-*.png" % (i + 1)), None)
        if refs is None:
            continue
        ref = bpy.data.images.load(str(refs), check_existing=True)
        if not ref.packed_file:
            ref.pack()
        label = "Acuan %02d" % (i + 1)
        if j == 0:
            guides = bpy.data.collections.new(label)
            col.children.link(guides)
            guides.hide_render = True
            guides.hide_viewport = True
        guides = bpy.data.collections[label]
        guide = bpy.data.objects.new(label + " " + name, None)
        guides.objects.link(guide)
        guide.empty_display_type = "IMAGE"
        guide.data = ref
        guide.rotation_euler = cam.rotation_euler
        guide.empty_display_size = 0.86 if j == 2 else 0.898
        guide.empty_image_offset = uv
        guide.empty_image_depth = "BACK"
        guide.show_empty_image_only_axis_aligned = True
        guide.empty_image_side = "FRONT"
        guide.location = center - direction * 0.48
        guide.color[3] = 0.68
        guide.use_empty_image_alpha = True
        guide.hide_select = True
for k, (i, c) in enumerate(models):
    c.hide_render = c.hide_viewport = k != 0
    for ob in c.objects:
        ob.select_set(False)
if os.getenv("MALE_BASE"):
    # Read only. Move a parent empty to express the bind frame in local Head metres.
    keep = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.environ["MALE_BASE"], import_pack_images=True)
    body = [x for x in bpy.data.objects if x not in keep]
    arm = next(x for x in body if x.type == "ARMATURE")
    bpy.context.view_layer.update()
    arm.data.pose_position = "REST"
    bone = next(b for b in arm.data.bones if "Head_06" in b.name)
    location = arm.matrix_world @ bone.head_local
    print("Head origin:", location)
    parent = bpy.data.objects.new("Pratinjau pria", None)
    stand = bpy.data.collections.new("Manekin pria • hanya pratinjau")
    sc.collection.children.link(stand)
    stand.objects.link(parent)
    parent.location = -location
    parent.empty_display_size = 0.01
    for x in body:
        if x.parent is None:
            x.parent = parent
        x.select_set(False)
        for old in list(x.users_collection):
            old.objects.unlink(x)
        stand.objects.link(x)
        x.hide_select = True
        if x.type == "ARMATURE":
            x.hide_set(True)
        if x.type == "MESH" and ("Hair" in x.name or "Hair" in x.data.name or x.name == "Icosphere"):
            x.hide_viewport = x.hide_render = True
        if x.type == "MESH":
            print("Preview", x.name, x.data.name, x.hide_render)
sel = models[0][1].objects[0]
sel.select_set(True)
bpy.context.view_layer.objects.active = sel
for window in bpy.context.screen.areas:
    if window.type == "VIEW_3D":
        view = window.spaces.active
        view.region_3d.view_location = center
        view.region_3d.view_distance = 0.59
        view.region_3d.view_perspective = "CAMERA"
        view.overlay.show_overlays = False
        view.shading.type = "SOLID"
        view.shading.color_type = "TEXTURE"
        view.shading.light = "FLAT"
        view.clip_start = 0.001
for fname in ["buat.py", "ekspor.py", "studio.py", "gaya.py"]:
    bpy.data.texts.load(str(HERE / fname), internal=True)
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "Rambut Pria.blend"), compress=True)
if "--preview" in args:
    sc.render.filepath = str(ROOT / "cek" / "blender.png")
    bpy.ops.render.render(write_still=True)
