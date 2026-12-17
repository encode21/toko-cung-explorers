"""Bake Blender Bezier actions and sculpt a relaxed hand in Explorer's Y-up space."""

import json
import runpy
import sys
from math import radians
from pathlib import Path

import bpy
from mathutils import Euler

# One stride, in degrees. Each column is contact, compression, passing,
# push-off, then the other foot's stance. Foot angles are world-space.
WALK = {
    "Leg": [-32, -24, -8, 9, 21, 12, -10, -29],
    "Knee": [7, 17, 10, 6, 13, 45, 61, 33],
    "Foot": [-13, 0, 0, 2, 28, 52, 30, 2],
    "Arm": [21, 20, 9, -6, -18, -21, -10, 9],
    "Elbow": [-20, -16, -13, -20, -30, -35, -31, -24],
    "Wrist": [-4, -7, -6, 1, 5, 8, 5, 2],
}
RUN = {
    "Leg": [-40, -26, -1, 21, 30, 9, -28, -56],
    "Knee": [29, 46, 31, 17, 55, 100, 114, 76],
    "Foot": [-5, 0, 4, 35, 67, 90, 57, 17],
    "Arm": [51, 52, 27, -13, -41, -44, -21, 18],
    "Elbow": [-63, -55, -55, -63, -76, -81, -82, -77],
    "Wrist": [1, -6, -9, -3, 3, 5, 5, 6],
}


def motion(name, frames):
    action = bpy.data.actions.new(name)
    strip = action.layers.new("Motion").strips.new(type="KEYFRAME")
    result = {}
    stride = name in ("Walk", "Run")
    run = name == "Run"

    def keys(bone, x, y, z, loop=True):
        bag = strip.channelbags.new(action.slots.new("OBJECT", bone))
        curves = []
        for axis, values in enumerate([x, y, z]):
            curve = bag.fcurves.new(data_path="rotation_euler", index=axis)
            curve.auto_smoothing = "CONT_ACCEL"
            if isinstance(values, (int, float)):
                values = [values, values]
            count = len(values) if loop else len(values) - 1
            # Padding on both sides gives a continuous velocity across the loop.
            for i in range(-count if loop else 0, (2 if loop else 1) * count + 1):
                key = curve.keyframe_points.insert(
                    frames * i / count, radians(values[i % len(values)]), options={"FAST"}
                )
                key.handle_left_type = key.handle_right_type = "AUTO_CLAMPED"
            curve.update()
            curves.append(curve)
        result[bone] = [
            [c.evaluate(frame) for c in curves] for frame in range(frames + 1)
        ]

    if stride:
        twist = 10 if run else 6
        keys("Body", [11, 14, 12, 9] if run else [3, 4, 3, 2],
             [twist, 0, -twist, 0], [0, -2, -3, -2, 0, 2, 3, 2])
        keys("Head", [-9, -10, -12, -10] if run else [-2, -2, -3, -4],
             [-twist * 0.75, -1, twist * 0.75, 1], [0, 2, 0, -2])
    elif name == "Wave":
        keys("Body", [2, 5, 0, -2, 1, -1, 2, 4, 2], [-4, -7, -14, -10, -12, -9, -6, -3, -4],
             [1, -2, 3, 6, 4, 6, 3, 0, 1], False)
        keys("Head", [-2, 1, -5, -2, 1, -3, -1, 0, -2], [5, 9, 12, 11, 12, 10, 7, 4, 5],
             [-3, 2, -2, 3, 2, 4, 0, -2, -3], False)
    else:
        keys("Body", [2, 0, 2, 1], [-4, -2, 4, 1], [1, 2, -1, -2])
        keys("Head", [-2, -4, -2, -1, -2, -3, -1, 0], [5, 4, 2, -6, -8, -5, 3, 6],
             [-3, -4, 2, 3])

    for side, sign in (("Left", -1), ("Right", 1)):
        if stride:
            def phase(joint, sign=sign):
                values = (RUN if run else WALK)[joint]
                return values if sign < 0 else values[4:] + values[:4]

            keys(side + "Leg", phase("Leg"), sign * 3, [sign * n for n in (2, 1, 2, 3, 4, 5, 4, 3)])
            keys(side + "Knee", phase("Knee"), 0, 0)
            keys(side + "Foot", phase("Foot"), sign * (2 if run else 4), 0)
            keys(side + "Arm", phase("Arm"), sign * (8 if run else 4),
                 [sign * n for n in ([14, 11, 12, 15] if run else [10, 8, 9, 11])])
            keys(side + "Elbow", phase("Elbow"), sign * 5, -sign * 3)
            keys(side + "Wrist", phase("Wrist"), sign * -12, sign * 4)
        else:
            keys(side + "Leg", -5 if sign > 0 else -2, sign * 8, sign * (4 if sign>0 else 2))
            keys(side + "Knee", 7 if sign > 0 else 3, 0, 0)
            keys(side + "Foot", 0, sign * 7, 0)
            if name == "Wave" and sign > 0:
                keys("RightArm", [6, 20, -12, -16, -12, -16, -14, -5, 6],
                     [0, 4, 9, 12, 8, 11, 8, 0, 0], [9, 17, 105, 119, 109, 118, 104, 34, 9], False)
                keys("RightElbow", [-11, -39, -40, -15, -25, -15, -30, -44, -11], 0,
                     [0, 10, 21, 23, 16, 23, 19, 12, 0], False)
                keys("RightWrist", [0, 8, 3, -6, 0, -5, 3, 4, 0],
                     [-18, 8, 48, 60, 52, 61, 55, 15, -18],
                     [0, -9, -18, 16, -16, 15, -16, 8, 0], False)
            else:
                keys(side + "Arm", [8, 5, 7, 10] if sign>0 else [4, 8, 6, 3], sign * 4,
                     [sign * n for n in [11, 10, 8, 10]])
                keys(side + "Elbow", [-16, -19, -15, -12], sign * 4, -sign*2)
                keys(side + "Wrist", [3, -2, -4, 3], sign * -14, sign * -5)

    def rotation(bone, frame):
        return Euler(result[bone][frame]).to_quaternion()

    # Stabilize feet against torso lean; preserve the root for physics and network sync.
    output = {bone: [] for bone in result}
    for i in range(frames + 1):
        for bone in result:
            q = rotation(bone, i)
            if bone.endswith("Leg"):
                q = rotation("Body", i).inverted() @ q
            elif bone.endswith("Foot"):
                side = bone[:-4]
                q = (rotation(side + "Leg", i) @ rotation(side + "Knee", i)).inverted() @ q
            output[bone].extend([q.x, q.y, q.z, q.w])
    return output


def sculpt_hand():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    def oval(center, scale, tilt=0):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, location=center)
        part = bpy.context.object
        part.scale = scale
        part.rotation_euler.z = radians(tilt)

    oval((0, -0.034, 0), (0.049, 0.075, 0.067))
    oval((-0.033, -0.05, 0.055), (0.029, 0.058, 0.029), -23)
    for i, length in enumerate([0.045, 0.055, 0.062, 0.057]):
        oval((-0.006, -0.079 - length * 0.32, (i - 1.5) * 0.034),
             (0.023, length, 0.018), -10)
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.join()
    obj = bpy.context.object
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    obj.data.remesh_voxel_size = 0.0045
    bpy.ops.object.voxel_remesh()
    smooth = obj.modifiers.new("Soften knuckles", "SMOOTH")
    smooth.iterations = 5
    decimate = obj.modifiers.new("Gameplay mesh", "DECIMATE")
    decimate.ratio = 0.10
    bpy.ops.object.convert(target="MESH")
    mesh = obj.data
    return {"vertices": [n for v in mesh.vertices for n in v.co],
            "indices": [i for tri in mesh.loop_triangles for i in tri.vertices]}


hand = sculpt_hand()
clips = {name: motion(name, frames) for name, frames in
         [("Idle", 192), ("Walk", 60), ("Run", 36), ("Wave", 120)]}
output = Path(sys.argv[-1])
body = runpy.run_path(str(Path(__file__).with_name("body.py")))["build"](output.parent,hand)
head = runpy.run_path(str(Path(__file__).with_name("head.py")))["build"](output.parent)
output.write_text(json.dumps({"hand": hand, "body": body, "head": head, "clips": clips}))
