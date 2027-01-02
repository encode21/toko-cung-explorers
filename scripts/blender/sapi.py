"""Sapi jalur touring: blender -b --python scripts/blender/sapi.py -- <folder foto, opsional>

Menulis art/world/Sapi.blend dan public/assets/touring/sapi.glb: satu rangka, tiga warna bulu,
gerakan Walk (maju STRIDE meter per putaran), Idle dan Graze. Depan sapi = -Y (di game +Z).
"""
import math
import sys
from pathlib import Path

import bmesh
import bpy
from mathutils import Matrix, Vector, noise

ROOT = Path(__file__).resolve().parents[2]
SHOTS = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else None
STRIDE, FPS, WALK, STANCE = 0.96, 30, 34, 0.64

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = FPS


def at(f, x, z):
    """Forward, left, up."""
    return Vector((x, -f, z))


def catmull(keys, n):
    out = []
    for i in range(len(keys) - 1):
        a, b, c, d = (keys[max(0, min(len(keys) - 1, i + k))] for k in (-1, 0, 1, 2))
        for s in range(n):
            t = s / n
            out.append([
                0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - u) * t * t + (3 * q - p - 3 * r + u) * t**3)
                for p, q, r, u in zip(a, b, c, d)
            ])
    return out + [list(keys[-1])]


def loft(bm, keys, power=2.0, n=6, ring=24, x0=0.0):
    """keys: forward, up, half width, half height[, x]. Rings stand square to the path."""
    rows = catmull([k if len(k) == 5 else (*k, x0) for k in keys], n)
    rings = []
    for i, (f, z, w, h, x) in enumerate(rows):
        a, b = rows[max(0, i - 1)], rows[min(len(rows) - 1, i + 1)]
        d = Vector((b[0] - a[0], b[1] - a[1])).normalized()
        row = []
        for k in range(ring):
            t = 2 * math.pi * k / ring
            c, s = math.cos(t), math.sin(t)
            u = math.copysign(abs(c) ** (2 / power), c) * max(w, 0.004)
            v = math.copysign(abs(s) ** (2 / power), s) * max(h, 0.004)
            row.append(bm.verts.new(at(f - d.y * v, x + u, z + d.x * v)))
        rings.append(row)
    for a, b in zip(rings, rings[1:]):
        for k in range(ring):
            bm.faces.new((a[k], a[(k + 1) % ring], b[(k + 1) % ring], b[k]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)


def mesh_object(name, bm):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    return o


def select(*objects):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]


def modify(o, kind, **values):
    m = o.modifiers.new(kind, kind)
    for k, v in values.items():
        setattr(m, k, v)
    select(o)
    bpy.ops.object.modifier_apply(modifier=m.name)


# ---- Joints, shared by the flesh and the bones -------------------------------------------------
FRONT = [(0.40, 1.06), (0.45, 0.46), (0.425, 0.13), (0.475, 0.0)]  # shoulder, knee, fetlock, toe
HIND = [(-0.60, 1.04), (-0.47, 0.76), (-0.735, 0.50), (-0.665, 0.13), (-0.615, 0.0)]
HEAD = (0.97, 1.47)

pieces = []


def add(build):
    bm = bmesh.new()
    build(bm)
    pieces.append(mesh_object("part", bm))


# Trunk and neck: straight back, hip bones, deep belly, brisket.
add(lambda bm: loft(bm, [
    (-0.875, 1.14, 0.06, 0.08), (-0.84, 1.12, 0.17, 0.19), (-0.72, 1.09, 0.255, 0.265),
    (-0.52, 1.075, 0.285, 0.29), (-0.25, 1.02, 0.325, 0.335), (0.05, 1.00, 0.34, 0.36),
    (0.30, 1.03, 0.31, 0.365), (0.50, 1.06, 0.26, 0.35), (0.65, 1.13, 0.195, 0.295),
    (0.78, 1.23, 0.15, 0.23), (0.90, 1.35, 0.125, 0.175), (0.99, 1.44, 0.11, 0.13),
], 2.35))
# Head: broad forehead, long straight nose, square muzzle.
add(lambda bm: loft(bm, [
    (0.925, 1.545, 0.07, 0.06), (0.965, 1.515, 0.125, 0.115), (1.05, 1.45, 0.143, 0.155),
    (1.14, 1.39, 0.127, 0.15), (1.24, 1.32, 0.102, 0.122), (1.33, 1.265, 0.105, 0.113),
    (1.405, 1.22, 0.112, 0.104), (1.45, 1.192, 0.085, 0.076),
], 2.6))
for s in (-1, 1):
    add(lambda bm: loft(bm, [
        (0.37, 1.20, 0.07, 0.10, 0.17 * s), (0.39, 1.02, 0.105, 0.165, 0.2 * s),
        (0.40, 0.84, 0.088, 0.125, 0.185 * s), (0.43, 0.64, 0.062, 0.076, 0.175 * s),
        (0.45, 0.49, 0.056, 0.06, 0.17 * s), (0.45, 0.42, 0.05, 0.054, 0.17 * s),
        (0.435, 0.28, 0.036, 0.042, 0.17 * s), (0.428, 0.15, 0.043, 0.05, 0.17 * s),
        (0.445, 0.085, 0.044, 0.05, 0.17 * s),
    ], 2.1, ring=18))
    add(lambda bm: loft(bm, [
        (-0.62, 1.22, 0.07, 0.14, 0.15 * s), (-0.60, 1.03, 0.12, 0.225, 0.19 * s),
        (-0.56, 0.84, 0.102, 0.19, 0.195 * s), (-0.63, 0.66, 0.07, 0.11, 0.18 * s),
        (-0.715, 0.52, 0.05, 0.075, 0.17 * s), (-0.72, 0.43, 0.042, 0.056, 0.17 * s),
        (-0.69, 0.29, 0.037, 0.045, 0.17 * s), (-0.668, 0.15, 0.044, 0.051, 0.17 * s),
        (-0.65, 0.085, 0.045, 0.05, 0.17 * s),
    ], 2.1, ring=18))
# Dewlap under the throat.
add(lambda bm: loft(bm, [
    (0.97, 1.27, 0.02, 0.03), (0.86, 1.08, 0.026, 0.07), (0.72, 0.90, 0.034, 0.085),
    (0.56, 0.76, 0.06, 0.06), (0.44, 0.72, 0.03, 0.03)], 2, ring=14))

select(*pieces)
bpy.ops.object.join()
flesh = bpy.context.object
flesh.data.remesh_voxel_size = 0.0135
bpy.ops.object.voxel_remesh()
modify(flesh, "SMOOTH", factor=0.5, iterations=9)
modify(flesh, "DECIMATE", ratio=5200 / (2 * len(flesh.data.polygons)))

# ---- Crisp parts: each is (object, colour, bone) -----------------------------------------------
crisp = []


def part(build, color, bone):
    bm = bmesh.new()
    build(bm)
    crisp.append((mesh_object("crisp", bm), color, bone))


def ball(bm, p, scale, turn=(0, 0, 0), u=12, v=8):
    from mathutils import Euler

    m = Matrix.Translation(p) @ Euler(turn).to_matrix().to_4x4() @ Matrix.Diagonal((*scale, 1))
    bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=1, matrix=m)


for s, side in ((1, "L"), (-1, "R")):
    for f, leg in ((0.452, "F"), (-0.643, "H")):
        for toe in (-1, 1):  # A hoof is split in two.
            part(lambda bm: loft(bm, [
                (f - 0.01, 0.09, 0.019, 0.043, 0.17 * s + 0.021 * toe),
                (f + 0.004, 0.05, 0.023, 0.052, 0.17 * s + 0.023 * toe),
                (f + 0.016, 0.002, 0.026, 0.062, 0.17 * s + 0.0255 * toe),
            ], 2.4, n=2, ring=10), "hoof", f"{leg}hoof{side}")
    part(lambda bm: ball(bm, at(1.085, 0.122 * s, 1.482), (0.026, 0.037, 0.037)), "eye", "Head")
    part(lambda bm: ball(bm, at(1.103, 0.145 * s, 1.497), (0.005, 0.01, 0.01), u=6, v=4), "shine", "Head")
    part(lambda bm: ball(bm, at(1.452, 0.056 * s, 1.25), (0.018, 0.016, 0.021), u=8, v=5), "nostril", "Head")
    # Ears hang out sideways, just behind and below the horns.
    part(lambda bm: ball(bm, at(0.975, 0.225 * s, 1.495), (0.115, 0.026, 0.055), (0.25, 0.28 * s, 0.15 * s)), "coat", "Head")
    part(lambda bm: ball(bm, at(0.992, 0.235 * s, 1.49), (0.085, 0.017, 0.036), (0.25, 0.28 * s, 0.15 * s), 10, 6), "pink", "Head")
    part(lambda bm: loft(bm, [
        (0.965, 1.57, 0.031, 0.031, 0.078 * s), (0.965, 1.60, 0.028, 0.028, 0.125 * s),
        (0.975, 1.655, 0.021, 0.021, 0.168 * s), (1.0, 1.72, 0.004, 0.004, 0.172 * s),
    ], 2, n=4, ring=10), "horn", "Head")
part(lambda bm: ball(bm, at(-0.40, 0, 0.715), (0.115, 0.15, 0.095)), "pink", "Pelvis")
for s in (-1, 1):
    for f in (-0.45, -0.34):
        part(lambda bm: ball(bm, at(f, 0.055 * s, 0.625), (0.017, 0.017, 0.032), u=8, v=5), "pink", "Pelvis")
TAIL = [(-0.84, 1.24), (-0.925, 1.0), (-0.935, 0.72), (-0.92, 0.46)]
part(lambda bm: loft(bm, [
    (-0.80, 1.27, 0.032, 0.03), (-0.88, 1.2, 0.027, 0.027), (-0.925, 1.02, 0.02, 0.02),
    (-0.94, 0.82, 0.016, 0.016), (-0.935, 0.66, 0.015, 0.015)], 2, n=4, ring=8), "coat", "tail")
part(lambda bm: loft(bm, [
    (-0.935, 0.70, 0.014, 0.014), (-0.935, 0.62, 0.033, 0.033), (-0.93, 0.53, 0.037, 0.037),
    (-0.92, 0.43, 0.004, 0.004)], 2, n=3, ring=10), "tuft", "tail")

# ---- Bones -------------------------------------------------------------------------------------
arm = bpy.data.objects.new("SapiRig", bpy.data.armatures.new("SapiRig"))
scene.collection.objects.link(arm)
select(arm)
bpy.ops.object.mode_set(mode="EDIT")


def bone(name, a, b, parent=None, joined=False):
    e = arm.data.edit_bones.new(name)
    e.head, e.tail = a, b
    e.parent = arm.data.edit_bones.get(parent) if parent else None
    e.use_connect = joined
    return e


bone("Root", at(0, 0, 0), at(0.2, 0, 0)).use_deform = False
bone("Pelvis", at(-0.2, 0, 1.08), at(-0.8, 0, 1.12), "Root")
bone("Chest", at(-0.2, 0, 1.08), at(0.58, 0, 1.12), "Root")
bone("Neck", at(0.58, 0, 1.12), at(*[HEAD[0], 0, HEAD[1]]), "Chest", True)
bone("Head", at(HEAD[0], 0, HEAD[1]), at(1.45, 0, 1.2), "Neck", True)
for i in range(3):
    (a, b), (c, d) = TAIL[i], TAIL[i + 1]
    bone(f"Tail{i}", at(a, 0, b), at(c, 0, d), f"Tail{i - 1}" if i else "Pelvis", i > 0)
for s, side in ((1, "L"), (-1, "R")):
    for leg, chain, names, parent in (
        ("F", FRONT, ("upper", "cannon", "hoof"), "Chest"),
        ("H", HIND, ("thigh", "gaskin", "cannon", "hoof"), "Pelvis"),
    ):
        for i, n in enumerate(names):
            (a, b), (c, d) = chain[i], chain[i + 1]
            bone(leg + n + side, at(a, 0.17 * s, b), at(c, 0.17 * s, d),
                 leg + names[i - 1] + side if i else parent, i > 0)
        e = bone(f"{leg}target{side}", at(chain[-2][0], 0.17 * s, chain[-2][1]),
                 at(chain[-1][0], 0.17 * s, chain[-1][1]), "Root")
        e.use_deform = False
bpy.ops.object.mode_set(mode="OBJECT")
select(flesh, arm)
bpy.context.view_layer.objects.active = arm
bpy.ops.object.parent_set(type="ARMATURE_AUTO")
loose = [v.index for v in flesh.data.vertices if not v.groups]
assert not loose, f"{len(loose)} vertices without a bone"


def near_tail(z):
    zs = [b for _, b in TAIL]
    i = 0 if z > zs[1] else 1 if z > zs[2] else 2
    return f"Tail{i}"


# ---- Colours -----------------------------------------------------------------------------------
def rgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]


def smooth(a, b, x):
    t = max(0, min(1, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    return [p + (q - p) * t for p, q in zip(a, b)]


COMMON = {"eye": "15100d", "shine": "ffffff", "nostril": "2a1a17", "horn": "d9cba6"}
COATS = {  # Bali, Ongole, and the black and white dairy cow of the Tengger hills.
    "Bali": dict(coat="9a5a33", dark="5d3420", light="eadcc6", muzzle="3b2a26", pink="c98f7c", hoof="2b231e", tuft="2a1c16"),
    "Ongole": dict(coat="ddd6c9", dark="a39a8d", light="f1ece2", muzzle="4a423f", pink="d5a291", hoof="3a332e", tuft="2f2925"),
    "Perah": dict(coat="f0ebe2", dark="2b2725", light="f0ebe2", muzzle="d39c8c", pink="dfa595", hoof="4b4038", tuft="ece5d8"),
}


def spot(p):
    q = Vector((p.x * 1.1 + 4.2, -p.y * 1.5 + 1.1, p.z * 1.35 + 7.7))
    return noise.noise(q * 1.55) + 0.12 * noise.noise(q * 3)


def refine(me):
    """Small triangles along the edge of a patch only, so that its outline stays round."""
    bm = bmesh.new()
    bm.from_mesh(me)
    for _ in range(3):
        cut = []
        for e in bm.edges:
            a, b = (v.co for v in e.verts)
            along = [spot(a.lerp(b, k / 4)) for k in range(5)]
            if e.calc_length() > 0.028 and min(along) < 0.06 and max(along) > 0.02:
                cut.append(e)
        bmesh.ops.subdivide_edges(bm, edges=cut, cuts=1)
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 3])
    bm.to_mesh(me)
    bm.free()


def paint(kind, p):
    f, x, z = -p.y, p.x, p.z
    c = {k: rgb(v) for k, v in COATS[kind].items()}
    grain = noise.noise(p * 9) * 0.07 + noise.noise(p * 27) * 0.035
    muzzle = smooth(1.33, 1.385, f) * smooth(1.42, 1.37, z)
    out = c["coat"]
    if kind == "Bali":
        out = mix(out, c["dark"], 0.55 * smooth(1.25, 1.42, z) * (f < 0.8))  # Dark line on the back
        wobble = 0.03 * noise.noise(p * 11)
        out = mix(out, c["light"], smooth(0.47 + wobble, 0.43 + wobble, z))  # White stockings
        rump = (Vector((f + 0.9, 1.3 * x, z - 0.98))).length
        out = mix(out, c["light"], smooth(0.245, 0.20, rump + wobble))
        out = mix(out, c["light"], 0.75 * smooth(1.27, 1.31, f) * (1 - muzzle))
    elif kind == "Ongole":
        out = mix(out, c["dark"], 0.55 * smooth(0.35, 0.8, f) * smooth(0.9, 1.15, z) * (f < 1.0))
        out = mix(out, c["light"], 0.5 * smooth(0.9, 0.7, z))
        out = mix(out, c["dark"], 0.5 * (Vector((f - 1.085, abs(x) - 0.12, z - 1.478)).length < 0.06))
    else:
        body = smooth(0.02, 0.06, spot(p)) * smooth(0.5, 0.58, z) * (f < 0.82)
        cheek = smooth(0.045, 0.06, abs(x) + 0.012 * noise.noise(p * 14)) * smooth(0.84, 0.88, f) * smooth(1.25, 1.21, f)
        out = mix(out, c["dark"], max(body, cheek))
    out = mix(out, c["muzzle"], muzzle)
    shade = 1 + grain - 0.16 * smooth(0.85, 0.66, z) * (z > 0.6)
    return [max(0, min(1, v * shade)) for v in out]


material = bpy.data.materials.new("Sapi")
material.use_nodes = True
shader = next(n for n in material.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
shader.inputs["Roughness"].default_value = 0.82
ink = material.node_tree.nodes.new("ShaderNodeVertexColor")
ink.layer_name = "Color"
material.node_tree.links.new(ink.outputs["Color"], shader.inputs["Base Color"])

cows = []
for kind in COATS:
    parts = []
    body = flesh.copy()
    body.data = flesh.data.copy()
    scene.collection.objects.link(body)
    if kind == "Perah":
        refine(body.data)
    parts.append((body, None, None))
    for o, color, name in crisp:
        c = o.copy()
        c.data = o.data.copy()
        scene.collection.objects.link(c)
        for v in c.data.vertices:
            b = near_tail(v.co.z) if name == "tail" else name
            (c.vertex_groups.get(b) or c.vertex_groups.new(name=b)).add([v.index], 1, "REPLACE")
        parts.append((c, color, name))
    table = {**COMMON, **COATS[kind]}
    for o, color, _ in parts:
        layer = o.data.color_attributes.new("Color", "BYTE_COLOR", "POINT")
        for v in o.data.vertices:
            if color == "coat" and kind == "Perah" and v.co.z > 1.3:
                rgba = rgb(table["dark"])
            elif color in (None, "coat"):
                rgba = paint(kind, v.co)
            else:
                rgba = rgb(table[color])
            layer.data[v.index].color = (*rgba, 1)
        o.data.materials.clear()
        o.data.materials.append(material)
        o.data.shade_smooth()
    select(*[o for o, _, _ in parts])
    bpy.ops.object.join()
    cow = bpy.context.object
    cow.name = cow.data.name = kind
    cow.parent = arm
    cows.append(cow)
for o in [flesh, *[o for o, _, _ in crisp]]:
    bpy.data.objects.remove(o)

# ---- Movement ----------------------------------------------------------------------------------
pose = arm.pose.bones
for b in pose:
    b.rotation_mode = "XYZ"
for side in "LR":
    for leg, last, length in (("F", "Fcannon", 2), ("H", "Hcannon", 3)):
        ik = pose[last + side].constraints.new("IK")
        ik.target, ik.subtarget, ik.chain_count = arm, f"{leg}target{side}", length
        turn = pose[f"{leg}hoof{side}"].constraints.new("COPY_ROTATION")
        turn.target, turn.subtarget = arm, f"{leg}target{side}"
    # The stifle hardly moves: most of the bend is in the hock.
    pose["Hthigh" + side].ik_stiffness_x = 0.35


def world_move(name, v):
    """Location in the bone's own axes for a move in rig space."""
    return pose[name].bone.matrix_local.to_3x3().inverted() @ Vector(v)


def pitch(name, angle, axis=(1, 0, 0)):
    """Turn around an axis of the rig. Positive X pitches the nose down for a cow facing -Y."""
    local = pose[name].bone.matrix_local.to_3x3().inverted() @ Vector(axis)
    pose[name].rotation_euler = Matrix.Rotation(angle, 3, local).to_euler()


def action(name, frames, step):
    a = bpy.data.actions.new(name)
    a.use_fake_user = True
    arm.animation_data_create().action = a
    for frame in range(frames + 1):
        for b in pose:
            b.location = (0, 0, 0)
            b.rotation_euler = (0, 0, 0)
        step(2 * math.pi * frame / frames, frame / frames)
        for b in pose:
            b.keyframe_insert("location", frame=frame)
            b.keyframe_insert("rotation_euler", frame=frame)
    a.frame_range = (0, frames)
    return a


def walk(t, k):
    # Left hind, left front, right hind, right front.
    for leg, side, beat in (("H", "L", 0), ("F", "L", 0.25), ("H", "R", 0.5), ("F", "R", 0.75)):
        u = (k - beat) % 1
        reach = STRIDE * STANCE / 2
        if u < STANCE:
            f, up = reach - STRIDE * u, 0.0
            # The heel comes up before the toe leaves the ground.
            roll = 0.5 * smooth(STANCE * 0.72, STANCE, u)
            up = 0.055 * smooth(STANCE * 0.72, STANCE, u)
        else:
            w = (u - STANCE) / (1 - STANCE)
            e = w * w * (3 - 2 * w)
            f = -reach + 2 * reach * e
            up = 0.055 * (1 - w) ** 2 + (0.15 if leg == "F" else 0.11) * math.sin(math.pi * w) ** 1.3
            roll = 0.5 * (1 - smooth(0, 0.35, w)) + 0.95 * math.sin(math.pi * w) * (1 - 0.3 * w) - 0.12 * smooth(0.75, 1, w)
        name = f"{leg}target{side}"
        pose[name].location = world_move(name, (0, -f, up))
        pitch(name, roll)
    pose["Root"].location = (0, 0, 0)
    for name, phase in (("Pelvis", 0), ("Chest", 0.25)):
        a = t - 2 * math.pi * phase
        pose[name].location = world_move(name, (0.012 * math.sin(a), 0, (-0.02 if name == "Pelvis" else 0.006) + 0.01 * math.cos(2 * a)))
        pitch(name, 0.035 * math.sin(a), (0, 1, 0))
    nod = math.cos(2 * t - 0.9)
    pitch("Neck", 0.14 + 0.055 * nod)
    pitch("Head", 0.03 - 0.03 * nod)
    for i in range(3):
        pitch(f"Tail{i}", (0.05 + 0.04 * i) * math.sin(t - 0.8 * i), (0, 1, 0))


def swish(t, size=1.0):
    # One lazy slap per round, then the tail hangs still.
    for i in range(3):
        a = t - 0.45 * i
        pitch(f"Tail{i}", size * (0.16 + 0.17 * i) * math.sin(2 * a) * (0.5 - 0.5 * math.cos(a)), (0, 1, 0))


def idle(t, k):
    breath = math.sin(2 * t)
    pose["Chest"].location = world_move("Chest", (0, 0, 0.004 * breath))
    pitch("Neck", 0.05 + 0.03 * math.sin(t))
    turn = 0.3 * math.sin(t) * (0.5 - 0.5 * math.cos(t))
    pitch("Head", turn, (0, 0, 1))
    swish(t)


def graze(t, k):
    pitch("Neck", 1.72 + 0.03 * math.sin(3 * t))
    pitch("Head", -0.62 + 0.07 * math.sin(3 * t + 0.6))
    swish(t, 1.15)


actions = [action("Walk", WALK, walk), action("Idle", 150, idle), action("Graze", 150, graze)]

# ---- Save, photograph, export ------------------------------------------------------------------
if SHOTS:
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.display.shading.light = "STUDIO"
    scene.display.shading.color_type = "VERTEX"
    scene.render.resolution_x, scene.render.resolution_y = 760, 560
    cam = bpy.data.objects.new("Cam", bpy.data.cameras.new("Cam"))
    scene.collection.objects.link(cam)
    scene.camera = cam
    cam.data.lens = 50

    def shoot(name, kind, act, frame, eye, aim=(0, -0.2, 0.85)):
        arm.animation_data.action = act
        if hasattr(arm.animation_data, "action_slot") and act.slots:
            arm.animation_data.action_slot = act.slots[0]
        scene.frame_set(frame)
        for c in cows:
            c.hide_render = c.name != kind
        cam.location = eye
        cam.rotation_euler = (Vector(aim) - Vector(eye)).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = str(Path(SHOTS) / name)
        bpy.ops.render.render(write_still=True)

    side, quarter, front = (4.2, -0.2, 1.1), (2.9, -3.1, 1.7), (0.3, -4.4, 1.3)
    for c in cows:
        shoot(f"{c.name}-samping", c.name, actions[1], 0, side)
        shoot(f"{c.name}-serong", c.name, actions[1], 40, quarter)
    shoot("Bali-depan", "Bali", actions[1], 0, front)
    shoot("Bali-makan", "Bali", actions[2], 30, side)
    for i in range(6):
        shoot(f"jalan-{i}", "Bali", actions[0], round(i * WALK / 6), side)
    bpy.data.objects.remove(cam)
scene.render.engine = "BLENDER_EEVEE" if bpy.app.version >= (5, 0) else "BLENDER_EEVEE_NEXT"
for c in cows:
    c.hide_render = False
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT / "art/world/Sapi.blend"), compress=True)
out = ROOT / "public/assets/touring/sapi.glb"
out.parent.mkdir(parents=True, exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=str(out), export_format="GLB", export_yup=True, export_def_bones=True,
    export_animation_mode="ACTIONS", export_force_sampling=True, export_optimize_animation_size=True,
    export_texcoords=False, export_vertex_color="ACTIVE", export_morph=False,
)
print("SAPI", [(c.name, len(c.data.polygons), len(c.data.vertices)) for c in cows], out.stat().st_size)
