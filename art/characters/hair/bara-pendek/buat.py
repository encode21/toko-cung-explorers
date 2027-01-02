"""Adapt the supplied GLB in Blender. Run with -- SOURCE.glb DEST.glb [--reference]."""
from hashlib import sha256
from pathlib import Path
import json
import struct
import sys
import tempfile

import bpy
import numpy as np


sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from modular import smooth, write_glb


def fitted(points, reference):
    """Male bind head in metres. Shorten locks behind the ears, leaving the fringe free."""
    x, y, z = (points * [0.102, 0.094, 0.100] + [0, 0.035, 0.015]).T.copy()
    if not reference:
        back = (1 - smooth(-0.066, 0.043, z)) * (1 - smooth(0.01, 0.15, y))
        y += back * 0.018
        z += back * 0.008
        # Taper the long sideburn to earlobe height and soften the side flicks.
        temple = smooth(-0.01, 0.033, z) * smooth(0.05, 0.09, -x)
        y += 0.035 * temple * (1 - smooth(0.01, 0.116, y))
        x -= np.sign(x) * 0.016 * smooth(0.124, 0.18, np.abs(x))
    return np.column_stack((x, y, z))


def build(source, dest, reference):
    raw = source.read_bytes()
    if sha256(raw).hexdigest() != '8b8dfcf9e5dea445c7034442aae2f6dc51fe927e3475a549e018eac9cfeb8e2c':
        raise ValueError('Expected original GLB. Review mesh islands before using another export.')
    credits = json.loads(raw[20:20+struct.unpack_from('<I', raw, 12)[0]])['asset']['extras']
    credits['changes'] = 'Hair only, fitted to a different head, resized atlas and motion mask.'
    if not reference:
        credits['changes'] += ' Removed top tufts, tie and tail. Shortened nape.'
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(source), merge_vertices=False)
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    arm.data.pose_position = 'REST'
    bpy.context.view_layer.update()
    head = arm.matrix_world @ arm.data.bones['Head_06'].head_local
    obj = next(o for o in bpy.data.objects if o.type == 'MESH' and len(o.data.vertices) == 2248)
    mesh = obj.data
    assert mesh.materials[0].name == 'material_1'
    # This source has the rest pose on its back. Blender world X,Y,Z map to head X,Y,Z.
    points = np.array([list(obj.matrix_world @ v.co - head) for v in mesh.vertices])
    # 0..119 are eye surfaces sharing the atlas. The next 1,687 vertices form
    # the complete crown and sides. Two tufts, the tie and tail are separate islands.
    stop = len(points) if reference else 1807
    keep = np.arange(120, stop)
    faces = np.array([list(p.vertices) for p in mesh.loop_triangles])
    mask = (faces >= 120) & (faces < stop)
    assert np.array_equal(mask.any(1), mask.all(1)), 'Would sever a strand'
    faces = faces[mask.all(1)] - 120
    assert len(np.unique(faces)) == len(keep)
    atlas = np.zeros((len(points), 2))
    for loop in mesh.loops:
        u, v = mesh.uv_layers.active.data[loop.index].uv
        atlas[loop.vertex_index] = (u, 1-v)
    normal_matrix = obj.matrix_world.to_3x3().inverted().transposed()
    normals = np.array([list(normal_matrix @ v.normal) for v in mesh.vertices])[keep]
    normals /= [0.102, 0.094, 0.100]
    normals /= np.linalg.norm(normals, axis=1)[:, None]
    positions = fitted(points[keep], reference)
    tex = next(n.image for n in mesh.materials[0].node_tree.nodes if n.type == 'TEX_IMAGE')
    with tempfile.TemporaryDirectory() as work:
        tex.scale(512, 512)
        tex.file_format = 'PNG'
        tex.filepath_raw = str(Path(work) / 'atlas.png')
        tex.save()
        image = Path(tex.filepath_raw).read_bytes()
    write_glb(dest, credits, image, positions, normals, atlas[keep], faces, "Bara", "Blender / Bara Pendek")


args = sys.argv[sys.argv.index('--')+1:]
build(Path(args[0]).resolve(), Path(args[1]).resolve(), '--reference' in args)
