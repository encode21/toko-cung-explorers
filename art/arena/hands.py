"""First person hands, forearm and grenades for Cawang.

Every node keeps its origin at the wrist, so the game can hang the forearm there.
The materials are recoloured per outfit. +Y points forward (-Z in the renderer).
Pass `-- preview.png` to render the poses on gun-0 instead of exporting.
"""
import sys
from math import cos, pi, radians, sin
from pathlib import Path

import bpy
from mathutils import Matrix, Quaternion, Vector

OUT = Path(__file__).resolve().parents[2] / 'public/assets/arena'
bpy.ops.wm.read_factory_settings(use_empty=True)
mats = {}


def material(name, color, rough=.8, metal=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    p.inputs['Base Color'].default_value = [(int(color[i:i + 2], 16) / 255) ** 2.2 for i in (0, 2, 4)] + [1]
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    mats[name] = m


material('Glove', '313c51')
material('Cloth', '202434', .92)
material('Trim', 'ffb434', .6)
material('Pad', '14171d', .55)
material('Olive', '55633a', .6, .15)
material('Steel', '8c949c', .35, .7)
material('Canister', '9aa3a8', .5, .3)
material('Band', '3f8f5a', .6)


def use(name, bevel=0):
    o = bpy.context.object
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        mod = o.modifiers.new('Bevel', 'BEVEL')
        mod.width, mod.segments = bevel, 2
        bpy.ops.object.modifier_apply(modifier=mod.name)
    o.data.materials.clear()
    o.data.materials.append(mats[name])
    bpy.ops.object.shade_smooth_by_angle(angle=radians(40))
    return o


def box(at, dims, name, bevel=.003, turn=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=at)
    o = bpy.context.object
    o.scale = dims
    if turn:
        o.rotation_mode = 'QUATERNION'
        o.rotation_quaternion = turn
    return use(name, bevel)


def cone(a, b, r, tip, name, sides=20):
    a, b = Vector(a), Vector(b)
    bpy.ops.mesh.primitive_cone_add(vertices=sides, radius1=r, radius2=tip, depth=(b - a).length, location=(a + b) / 2)
    bpy.context.object.rotation_euler = (b - a).to_track_quat('Z', 'Y').to_euler()
    return use(name)


def ball(at, r, name, scale=(1, 1, 1), seg=16):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, radius=r, location=at)
    bpy.context.object.scale = scale
    return use(name)


def join(parts, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    o = bpy.context.object
    o.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return o


def limb(points, radii):
    """Rounded segments through the points."""
    parts = [ball(p, r, 'Glove') for p, r in zip(points, radii)]
    for i in range(len(points) - 1):
        parts.append(cone(points[i], points[i + 1], radii[i], radii[i + 1], 'Glove', 14))
    return parts


# Right hand, palm down, fingers along +Y, thumb on -X. Index to little finger.
ROOT = [(-.040, .116), (-.0135, .123), (.0135, .117), (.039, .104)]
BONE = [(.056, .036, .026), (.062, .040, .027), (.057, .037, .026), (.044, .029, .023)]
WIDE = [.0142, .0146, .0140, .0126]


def hand(name, curls, thumb, spread=0, mirror=False):
    """curls: degrees at the three joints of each finger. thumb: two directions."""
    soft, hard = [], []
    soft += limb([(0, -.012, 0), (0, .03, 0)], [.036, .034])
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, .068, 0))
    bpy.context.object.scale = (.107, .112, .037)
    soft.append(use('Glove', .015))
    soft.append(ball((-.030, .045, -.010), .027, 'Glove', (1, 1.35, .9)))
    soft.append(ball((.032, .042, -.009), .022, 'Glove', (1, 1.6, .8)))
    for f, ((x, y), bones, r) in enumerate(zip(ROOT, BONE, WIDE)):
        at, bend, fan = Vector((x, y, 0)), 0, radians(spread * (f - 1.5))
        points = [at.copy()]
        for joint, length in zip(curls[f], bones):
            bend += radians(joint)
            way = Vector((sin(fan) * cos(bend), cos(fan) * cos(bend), -sin(bend)))
            back = Vector((sin(fan) * sin(bend), cos(fan) * sin(bend), cos(bend)))
            mid = at + way * length * .5 + back * r * .93
            if len(points) < 3:
                q = Matrix((way.cross(back), way, back)).transposed().to_quaternion()
                hard.append(box(mid, (r * 1.45, length * .62, r * .5), 'Pad', .0035, q))
            at = at + way * length
            points.append(at.copy())
        soft += limb(points, [r * 1.08, r, r * .95, r * .84])
        hard.append(ball((x, y - .004, .014), .0145, 'Pad', (1, 1.05, .8), 14))
    at = Vector((-.041, .040, -.006))
    points = [at.copy()]
    for way, length in zip(thumb, (.050, .034)):
        at = at + Vector(way).normalized() * length
        points.append(at.copy())
    soft += limb(points, [.0205, .0165, .0135])
    glove = join(soft, name)
    for kind, value in [('REMESH', .0033), ('SMOOTH', 6), ('DECIMATE', .14)]:
        mod = glove.modifiers.new(kind, kind)
        if kind == 'REMESH':
            mod.mode, mod.voxel_size = 'VOXEL', value
        elif kind == 'SMOOTH':
            mod.iterations, mod.factor = value, .5
        else:
            mod.ratio = value
        bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.ops.object.shade_smooth()
    # Knuckle guard and the strap that closes the glove.
    hard.append(box((0, .088, .021), (.088, .030, .010), 'Pad', .004))
    hard.append(box((0, .050, .0205), (.050, .030, .005), 'Trim', .002))
    hard.append(cone((0, .002, 0), (0, .020, 0), .0385, .0385, 'Pad', 24))
    o = join([glove] + hard, name)
    if mirror:
        o.data.transform(Matrix.Scale(-1, 4, (1, 0, 0)))
        o.data.flip_normals()
    # Remove any degenerate faces left where curled fingers meet after decimation.
    o.data.validate()
    return o


def place(o, fingers, palm, wrist):
    """Turn the hand so its fingers start along `fingers` and its palm faces `palm`."""
    y = Vector(fingers).normalized()
    z = -Vector(palm).normalized()
    y = (y - z * y.dot(z)).normalized()
    o.data.transform(Matrix((y.cross(z), y, z)).transposed().to_4x4())
    o.location = wrist
    return o


fist = [(82, 88, 48), (84, 90, 50), (84, 90, 50)]
place(hand('RightGrip', [(12, 26, 14)] + fist, [(-.5, .62, -.55), (.1, .75, -.7)]),
      (0, 1, .10), (-1, 0, 0), (.054, -.100, -.083))
# All four fingers wrap the knife. The index tucks just under the guard.
place(hand('RightKnife', [(78, 94, 53), (80, 96, 51), (78, 94, 52), (76, 89, 52)],
           [(-.14, .45, -.88), (.48, .74, -.43)]),
      (0, 1, 0), (-1, 0, 0), (.036, -.112, -.057))
place(hand('LeftGuard', [(14, 31, 14), (20, 37, 17), (28, 46, 21), (35, 51, 24)],
           [(-.76, .40, -.55), (.23, .89, -.38)], spread=6, mirror=True),
      (.26, 1, .13), (.8, 0, -.6), (0, 0, 0))
# Rest wrists in gun space, matching the handguards and magazine in arsenal.py.
# Rifle: reach along the rail with the thumb forward and fingers curled up the far side.
place(hand('LeftRifle', [(5, 54, 35), (14, 62, 30), (29, 52, 22), (41, 47, 15)],
           [(-.42, .19, -.91), (-.85, .53, -.12)], mirror=True),
      (.85, .53, 0), (0, 0, 1), (-.074, .323, -.021))
# The SMG has a short rail. Wrap the front of the magazine well, thumb high on the receiver.
place(hand('LeftSMG', [(66, 32, 36), (73, 32, 43), (68, 38, 51), (51, 48, 40)],
           [(-.82, .52, .34), (-.34, 1, -.08)], mirror=True),
      (0, 1, -.17), (1, 0, 0), (-.052, .053, -.052))
# Sniper: flatter palm under the long fore-end, thumb upright, fingers slightly spread.
place(hand('LeftSniper', [(9, 56, 18), (16, 58, 20), (20, 56, 20), (22, 51, 22)],
           [(-.25, -.04, -.97), (-.35, .22, -.90)], spread=3, mirror=True),
      (.93, .37, 0), (0, 0, 1), (-.084, .386, -.021))
# Original shotgun pump grip.
place(hand('LeftSupport', [(52, 48, 26), (56, 50, 28), (56, 50, 28), (52, 48, 26)],
           [(-.75, .45, -.55), (-.2, .55, -.8)], mirror=True),
      (.86, .5, 0), (0, 0, 1), (-.064, .308, -.026))
# Around the front of the right hand on the pistol.
place(hand('LeftCup', [(58, 62, 36), (60, 64, 38), (62, 66, 38), (62, 66, 38)],
           [(-.42, .85, -.25), (0, 1, -.2)], mirror=True),
      (.18, 1, .12), (1, 0, 0), (-.076, -.098, -.098))
# Around a magazine, or the ring of a grenade, whose middle is the origin.
place(hand('LeftMag', [(66, 74, 40), (70, 76, 42), (70, 76, 42), (68, 74, 40)],
           [(-.5, .7, -.5), (0, .7, -.75)], mirror=True),
      (.10, 1, 0), (1, 0, 0), (-.054, -.090, -.012))
place(hand('RightNade', [(42, 58, 40), (46, 62, 42), (48, 62, 42), (48, 60, 40)],
           [(-.72, .62, -.42), (-.1, .8, -.7)]),
      (0, 1, 0), (-1, 0, 0), (.064, -.082, -.004))
place(hand('RightOpen', [(8, 12, 8), (6, 10, 8), (10, 12, 8), (14, 16, 10)],
           [(-.85, .5, -.2), (-.6, .8, -.2)], spread=7),
      (0, 1, 0), (-1, 0, 0), (.064, -.082, -.004))

# Forearm: the wrist is the origin and the sleeve runs back along -Y, far past the view.
arm = [cone((0, .010, 0), (0, -.10, 0), .033, .040, 'Glove', 24)]
rings = [(-.074, .044), (-.10, .049), (-.15, .049), (-.21, .055), (-.29, .058), (-.4, .066), (-.9, .092)]
for (a, r), (b, s) in zip(rings, rings[1:]):
    arm.append(cone((0, a, 0), (0, b, 0), r, s, 'Cloth', 28))
arm.append(cone((0, -.072, 0), (0, -.098, 0), .0515, .0525, 'Pad', 28))
arm.append(cone((0, -.098, 0), (0, -.104, 0), .0525, .0525, 'Trim', 28))
place(join(arm, 'Forearm'), (0, 1, 0), (0, 0, -1), (0, 0, 0))

# Fragmentation grenade. The spoon and the ring sit under the thumb.
frag = [ball((0, 0, 0), .0415, 'Olive', (1, 1, 1.16), 24)]
for i in range(-2, 3):
    r = .0418 * cos(i * .42)
    bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=.0024, major_segments=24, minor_segments=6,
                                     location=(0, 0, .0415 * 1.16 * sin(i * .42)))
    frag.append(use('Pad'))
for i in range(8):
    a = i * pi / 4
    for z in (-.018, 0, .018):
        frag.append(box((cos(a) * .0405, sin(a) * .0405, z), (.004, .004, .015), 'Pad', .001,
                        Quaternion((0, 0, 1), a)))


def fuse(z):
    return [cone((0, 0, z), (0, 0, z + .020), .016, .013, 'Steel'),
            cone((0, 0, z + .020), (0, 0, z + .030), .010, .010, 'Pad', 12),
            box((-.012, 0, z + .031), (.034, .013, .004), 'Steel', .0015),
            box((-.033, 0, z + .004), (.004, .013, .058), 'Steel', .0015,
                Quaternion((0, 1, 0), .22))]


join(frag + fuse(.043), 'Frag')
can = [cone((0, 0, -.060), (0, 0, .052), .034, .034, 'Canister', 28),
       cone((0, 0, .052), (0, 0, .060), .034, .022, 'Canister', 28),
       cone((0, 0, -.014), (0, 0, .014), .0348, .0348, 'Band', 28)]
for z in (-.058, -.036, .034, .050):
    can.append(cone((0, 0, z - .002), (0, 0, z + .002), .0356, .0356, 'Pad', 28))
join(can + fuse(.058), 'Smoke')
# Combat knife, blade up out of the closed fist of RightKnife.
def prism(outline, thick, name, bevel):
    n = len(outline)
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([(s * thick / 2, y, z) for s in (-1, 1) for y, z in outline], [],
                     [tuple(reversed(range(n))), tuple(range(n, 2 * n))]
                     + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)])
    o = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(o)
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    return use(name, bevel)


steel = [(-.032, .010), (.004, .010), (.006, .115), (-.012, .176), (-.022, .150), (-.028, .118)]
blade = prism(steel, .0055, 'Steel', .0018)
join([blade,
      prism([(-.006, .022), (.001, .022), (.002, .105), (-.004, .112)], .0072, 'Pad', .0006),
      box((0, -.014, .004), (.020, .062, .010), 'Pad', .003),
      cone((0, -.016, .000), (0, -.022, -.112), .0145, .0135, 'Pad', 18),
      cone((0, -.017, -.012), (0, -.0175, -.017), .0158, .0158, 'Trim', 18),
      ball((0, -.022, -.116), .0165, 'Steel', (1, 1, .6))], 'Knife')
bpy.ops.mesh.primitive_torus_add(major_radius=.0165, minor_radius=.0021, major_segments=20, minor_segments=6,
                                 location=(0, 0, 0), rotation=(pi / 2, 0, 0))
join([use('Steel'), cone((0, 0, .016), (.022, 0, .016), .0018, .0018, 'Steel', 8)], 'Ring')

for o in bpy.context.scene.objects:
    print(o.name, len(o.data.polygons))

args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
if not args:
    # Compression moves the origin of a mesh. The game places hands by theirs, so a parent keeps it.
    for o in list(bpy.context.scene.objects):
        origin = bpy.data.objects.new('origin', None)
        bpy.context.scene.collection.objects.link(origin)
        origin.matrix_world = o.matrix_world.copy()
        name, o.name = o.name, o.name + 'Mesh'
        origin.name = name
        o.parent = origin
        o.matrix_basis.identity()
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=str(OUT / 'hands.glb'), export_format='GLB', export_animations=False, export_texcoords=False)
else:
    get = bpy.data.objects.get
    scene = bpy.context.scene
    try:
        scene.render.engine = 'BLENDER_EEVEE'
    except TypeError:
        scene.render.engine = 'BLENDER_EEVEE_NEXT'
    scene.render.resolution_x, scene.render.resolution_y = 900, 640
    world = bpy.data.worlds.new('Sky')
    scene.world = world
    world.use_nodes = True
    next(n for n in world.node_tree.nodes if n.type == 'BACKGROUND').inputs[0].default_value = (.5, .6, .75, 1)
    bpy.ops.object.light_add(type='SUN', rotation=(.6, -.5, 0))
    bpy.context.object.data.energy = 4
    bpy.ops.object.camera_add()
    cam = scene.camera = bpy.context.object
    cam.data.clip_start = .01
    guns = {}
    for k in (0, 4):
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=str(OUT / f'gun-{k}.glb'))
        guns[k] = [o for o in bpy.data.objects if o not in before]
    fore = get('Forearm')

    def shoot(tag, show, gun, eye, look, lens, moves=()):
        for o in scene.objects:
            if o.type == 'MESH':
                o.hide_render = True
        for o in guns.get(gun, ()):
            o.hide_render = False
        extra = []
        for n in show:
            o = get(n)
            o.hide_render = False
            shift = Vector(dict(moves).get(n, (0, 0, 0)))
            o.location += shift
            extra.append((o, shift))
            if n[:4] in ('Left', 'Righ'):
                f = fore.copy()
                scene.collection.objects.link(f)
                f.hide_render = False
                f.location = o.location
                elbow = Vector((-.45, -.62, -.24)) if n.startswith('Left') else Vector((.22, -.75, -.36))
                f.rotation_mode = 'QUATERNION'
                f.rotation_quaternion = Vector((0, 1, 0)).rotation_difference(o.location - elbow)
                extra.append((f, None))
        cam.location = eye
        cam.rotation_mode = 'QUATERNION'
        cam.rotation_quaternion = (Vector(look) - Vector(eye)).to_track_quat('-Z', 'Y')
        cam.data.lens = lens
        scene.render.filepath = args[0].replace('.png', f'-{tag}.png')
        bpy.ops.render.render(write_still=True)
        for o, shift in extra:
            if shift is None:
                bpy.data.objects.remove(o)
            else:
                o.location -= shift

    eye, look = (-.26, -.535, .25), (-.26, 1, .14)
    shoot('fps', ['RightGrip', 'LeftRifle'], 0, eye, look, 24)
    shoot('left', ['RightGrip', 'LeftRifle'], 0, (-.9, -.15, .25), (0, .15, 0), 45)
    shoot('right', ['RightGrip', 'LeftRifle'], 0, (.9, .3, .1), (0, .15, 0), 45)
    shoot('mag', ['RightGrip', 'LeftMag'], 0, (-.9, -.15, .15), (0, .1, -.05), 45, [('LeftMag', (0, .13, -.12))])
    shoot('pistol', ['RightGrip', 'LeftCup'], 4, (-.5, -.5, .3), (0, .05, -.05), 45)
    shoot('nade', ['RightNade', 'Frag'], 9, (-.4, -.42, .22), (0, 0, 0), 50)
    shoot('smoke', ['RightNade', 'Smoke'], 9, (-.4, .32, .2), (0, 0, 0), 50)
    shoot('open', ['RightOpen'], 9, (-.4, -.4, .2), (0, 0, 0), 45)
