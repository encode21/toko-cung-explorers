"""Blender 5.3. Run with -- SOURCE.glb DEST.glb [--reference]."""
from hashlib import sha256
from pathlib import Path
import json
import struct
import sys
import tempfile

import bmesh
import bpy
import numpy as np

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from modular import smooth, write_glb


def fit(points, reference):
    # Match the source eye line and ear span to the male bind head, in metres.
    x, y, z = (points * [1.36, 1.29, 1.265] + [0, 0.032, 0.001]).T.copy()
    if not reference:
        neck = 1 - smooth(-0.085, 0.113, y)
        y += 0.044 * neck
        z -= 0.078 * neck
        x *= 1 - 0.115 * neck
    return np.column_stack((x, y, z))


def part(obj, pivot, reference):
    mesh = obj.data
    fringe = len(mesh.vertices) == 1918
    # The armour, boots and hair share a material. Trace connectivity through
    # texture seams, taking only the crown island and the separate bangs.
    bm = bmesh.new()
    bm.from_mesh(mesh)
    for v in bm.verts:
        x, y, z = (obj.matrix_world @ v.co - pivot) * 100
        v.co = (x, z, -y)
    bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=0.000001)
    crown = max(bm.verts, key=lambda v: v.co.y)
    keep, queue = {crown}, [crown]
    while queue:
        v = queue.pop()
        for e in v.link_edges:
            other = e.other_vert(v)
            if other not in keep:
                keep.add(other)
                queue.append(other)
    drop = [v for v in bm.verts if v not in keep]
    if drop:
        bmesh.ops.delete(bm, geom=drop, context='VERTS')
    pts = np.array([tuple(v.co) for v in bm.verts])
    assert pts[:, 1].min() > -0.09 and np.abs(pts[:, 0]).max() < 0.135
    for v, p in zip(bm.verts, fit(pts, reference)):
        v.co = p
    work = bpy.data.meshes.new('Poni' if fringe else 'Belakang')
    bm.to_mesh(work)
    bm.free()
    strand = bpy.data.objects.new(work.name, work)
    bpy.context.collection.objects.link(strand)
    # Collapse only within each section. Keep a higher density on the fringe.
    if not reference:
        mod = strand.modifiers.new('Salon', 'DECIMATE')
        mod.ratio = min(1.0, (2000 if fringe else 3900) / len(work.polygons))
        mod.use_collapse_triangulate = True
    deps = bpy.context.evaluated_depsgraph_get()
    evaluated = strand.evaluated_get(deps)
    return evaluated.to_mesh()


def build(source, dest, reference):
    raw = source.read_bytes()
    if sha256(raw).hexdigest() != 'eac66e50983c675f9ba0cb7693ab40f8434645c121d554ac9b3e64a44d62ac2f':
        raise ValueError('Review islands before using another export.')
    credits = json.loads(raw[20:20+struct.unpack_from('<I', raw, 12)[0]])['asset']['extras']
    credits['changes'] = 'Hair only. Fitted to another head, resized atlas, vertex shade and motion mask.'
    if not reference:
        credits['changes'] += ' Reduced triangle count and adjusted clearance near ears and collar.'
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(source), merge_vertices=False)
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
    arm.data.pose_position = 'REST'
    bpy.context.view_layer.update()
    pivot = arm.matrix_world @ arm.data.bones['Bip001 Head_071'].head_local
    pieces = [o for o in bpy.data.objects if o.type == 'MESH' and o.data.materials
              and o.data.materials[0].name.endswith('_Mat_Hair')]
    assert sorted(len(o.data.vertices) for o in pieces) == [1918, 10033]
    mat = pieces[0].data.materials[0]
    tex = next(n.image for n in mat.node_tree.nodes if n.type == 'TEX_IMAGE')
    verts, normals, uv, faces = [], [], [], []
    for piece in pieces:
        mesh = part(piece, pivot, reference)
        lookup = {}
        for triangle in mesh.loop_triangles:
            face = []
            for li in triangle.loops:
                v = mesh.vertices[mesh.loops[li].vertex_index]
                u, t = mesh.uv_layers.active.data[li].uv
                key = v.index, u, t
                if key not in lookup:
                    lookup[key] = len(verts)
                    verts.append(tuple(v.co))
                    normals.append(tuple(v.normal))
                    uv.append((u, 1 - t))
                face.append(lookup[key])
            faces.append(face)
        print(mesh.name, len(mesh.vertices), len(mesh.loop_triangles), len(lookup))
    with tempfile.TemporaryDirectory() as work:
        tex.scale(512, 512)
        scene = bpy.context.scene
        scene.view_settings.view_transform = 'Standard'
        scene.render.image_settings.file_format = 'JPEG'
        scene.render.image_settings.quality = 96
        path = Path(work) / 'atlas.jpg'
        tex.save_render(str(path), scene=scene)
        image = path.read_bytes()
    if not reference:
        assert len(faces) <= 6000
    # Align duplicate positions to one micrometre before calculating the
    # motion mask, including shared roots between bangs and rear sections.
    positions = np.round(np.array(verts), 6)
    write_glb(dest, credits, image, positions, np.array(normals), np.array(uv),
              np.array(faces), 'Surya', 'Blender / Surya')


args = sys.argv[sys.argv.index('--')+1:]
build(Path(args[0]).resolve(), Path(args[1]).resolve(), '--reference' in args)
