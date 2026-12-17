"""Run from the repository with Blender -b --factory-startup -P scripts/club-companion-shapes.py.
After sculpting a key, save and use Blender -b art/club/companion.blend
-P scripts/club-companion-shapes.py -- --export. Keep the Basis and topology unchanged.
"""
import json
import struct
import subprocess
import sys
import tempfile
from pathlib import Path

import bpy
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "public/assets/characters"
SOURCE = ASSETS / "club-performer.glb"
BLEND = ROOT / "art/club/companion.blend"
OUTPUT = ASSETS / "club-companion-shaped.glb"
KEYS = ("slim", "heavy", "muscular")


def codec(js, *args):
    # Blender does not natively decode EXT_meshopt_compression. Use the project's codec.
    subprocess.run(["node", "--input-type=module", "-e", js, *args], cwd=ROOT, check=True)


def smooth(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def shape_regions(points):
    x, y, z = points.T
    # Smooth longitudinal masks extend through the dress to prevent seam splitting.
    shoulder = smooth(.785, .935, y) * (1 - smooth(.96, 1.04, y))
    waist = smooth(.53, .706, y) * (1 - smooth(.706, .86, y))
    hip = (1 - smooth(.53, .706, y)) * smooth(.36, .46, y)
    upper = smooth(.706, .86, y) * (1 - smooth(.785, .935, y))
    # Preserve the clasped fingers and the wrist pivot used by the drink rig.
    reach = smooth(.56, .72, y)
    hand = ((1 - smooth(.049 + .084 * reach, .119 + .084 * reach, np.abs(x)))
            * smooth(.144 - .07 * reach, .209 - .07 * reach, z)
            * (1 - smooth(.332 - .075 * reach, .385 - .075 * reach, z))
            * smooth(.421, .459, y) * (1 - smooth(.773, .864, y)))
    body = (1 - hand) * (1 - smooth(.125, .315, z) * (1 - smooth(.59, .805, y)))
    legs = smooth(.125, .315, z) * (1 - smooth(.59, .805, y)) * (1 - hand)
    thigh = smooth(.36, .50, y)
    return np.array([hip * body, waist * body, upper * body, shoulder * body,
                     thigh * legs, (1 - thigh) * legs * smooth(.17, .29, y)])


def offsets(points, masks, amounts):
    x, y, z = points.T
    hips, waist, chest, shoulders, thigh, calf = np.array(amounts)[:, None] * masks
    body = hips + waist + chest + shoulders
    # Expand each leg around its own centre line instead of spreading the feet.
    leg_x = np.where(x < 0, -.121, .133)
    leg_z = np.where(x < 0, .398, .408) + .03 * smooth(.285, .47, y)
    axis = .045 + .049 * smooth(.51, .76, y)
    dx = x * body + (x - leg_x) * calf + (x - .56 * leg_x) * thigh
    dz = ((z - axis) * (hips * .53 + waist * .81 + chest * .62 + shoulders * .41)
          + (z - leg_z) * calf + (z - .4) * smooth(.31, .42, z) * thigh * .38)
    return np.column_stack((dx, np.zeros_like(dx), dz))


def relax_folds(points, triangles, offsets):
    # Tiny triangles at dress folds can invert under a wide shoulder or hip.
    # Blend their offsets towards translation while keeping UV duplicates together.
    def normals(vertices):
        a, b, c = np.swapaxes(vertices[triangles], 0, 1)
        return np.cross(b - a, c - a)

    base = normals(points)
    delta = np.round(offsets, 5)
    for _ in range(24):
        folded = (base * normals(points + delta)).sum(axis=1) < .12 * (base * base).sum(axis=1)
        if not folded.any():
            return delta
        for face in triangles[folded]:
            mean = delta[face].mean(axis=0)
            if (delta[face] == 0).all(axis=1).any():
                mean.fill(0)
            for i in face:
                delta[(points == points[i]).all(axis=1)] = np.round(.6 * delta[i] + .4 * mean, 5)
    raise ValueError("Inspect the shape key for inverted triangles")


def to_blender(pts):
    return np.column_stack((pts[:, 0], -pts[:, 2], pts[:, 1])).astype('f')


def make_blend(folder, points):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    triangles = np.fromfile(folder / "indices", "<u2").reshape(-1, 3)
    uv = np.fromfile(folder / "TEXCOORD_0", "<f4").reshape(-1, 2)
    uv[:, 1] = 1 - uv[:, 1]
    mesh = bpy.data.meshes.new("Guest")
    mesh.from_pydata(to_blender(points).tolist(), [], triangles.tolist(), shade_flat=False)
    mesh.uv_layers.new(name="UVMap").uv.foreach_set("vector", uv[triangles].ravel())
    mesh.update()
    guest = bpy.data.objects.new("Guest", mesh)
    bpy.context.scene.collection.objects.link(guest)
    bpy.context.view_layer.objects.active = guest
    guest.select_set(True)
    mat = bpy.data.materials.new("Original dress, skin and hair")
    if not mat.node_tree:
        mat.use_nodes = True
    mesh.materials.append(mat)
    nodes = mat.node_tree.nodes
    image = bpy.data.images.load(str(folder / "companion.png"))
    image.pack()
    image.filepath = "//companion.png"
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = image
    tex.location = (-560, 220)
    mat.node_tree.links.new(tex.outputs["Color"], nodes.get("Principled BSDF").inputs["Base Color"])
    # Basis is regular. Each key can be sculpted independently in Blender.
    guest.shape_key_add(name="Basis")
    masks = shape_regions(points)
    for name, values in zip(("Hips", "Waist", "Torso", "Shoulders", "Thighs", "Calves"), masks):
        group = guest.vertex_groups.new(name=name)
        for i in np.flatnonzero(values > 0):
            group.add([int(i)], float(values[i]), 'REPLACE')
    for name, amounts in zip(KEYS, (
        (-.118, -.158, -.086, -.072, -.13, -.14),
        (.194, .313, .192, .132, .222, .21),
        (.063, .044, .133, .211, .145, .178),
    )):
        key = guest.shape_key_add(name=name, from_mix=False)
        delta = relax_folds(points, triangles, offsets(points, masks, amounts))
        key.data.foreach_set("co", to_blender(points + delta).ravel())
    for area in bpy.context.screen.areas:
        if area.type == "VIEW_3D":
            space = area.spaces.active
            space.shading.color_type = 'TEXTURE'
            space.overlay.show_floor = False
            space.region_3d.view_location = (0, -.1, .65)
            space.region_3d.view_distance = 2.25
            space.region_3d.view_rotation = (.815, .557, 0, 0)
        elif area.type == "PROPERTIES":
            area.spaces.active.context = "DATA"
    BLEND.parent.mkdir(exist_ok=True, parents=True)
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND), compress=True)


def export(folder, points):
    keys = bpy.data.objects["Guest"].data.shape_keys.key_blocks
    coords = np.empty_like(points)
    keys["Basis"].data.foreach_get("co", coords.ravel())
    if not np.array_equal(coords, to_blender(points)):
        raise ValueError("Basis vertex order or coordinates changed")
    for name in KEYS:
        keys[name].data.foreach_get("co", coords.ravel())
        delta = np.column_stack((coords[:, 0], coords[:, 2], -coords[:, 1])) - points
        # 10 µm rounding keeps tiny seam differences out of the compressed buffers.
        delta = np.round(delta, 5)
        delta[delta == 0] = 0
        if not np.isfinite(delta).all():
            raise ValueError(name)
        delta.tofile(folder / name)
    codec("""
      import {MeshoptEncoder} from 'meshoptimizer';
      import fs from 'node:fs';
      await MeshoptEncoder.ready;
      for (const file of process.argv.slice(1)) {
        const data=fs.readFileSync(file);
        fs.writeFileSync(file+'.bin', MeshoptEncoder.encodeGltfBuffer(data,data.length/12,12,'ATTRIBUTES'));
      }
    """, *(folder / name for name in KEYS))

    # Only append the relative position keys. Re-exporting via glTF would weld or
    # split the seated scan's original UV seams and lose its packed hair mask.
    source = SOURCE.read_bytes()
    size = struct.unpack_from("<I", source, 12)[0]
    doc = json.loads(source[20:20+size])
    data = bytearray(source[28+size:])
    mesh = doc["meshes"][0]
    mesh["extras"] = {"targetNames": list(KEYS)}
    mesh["weights"] = [0] * len(KEYS)
    targets = mesh["primitives"][0]["targets"] = []
    fallback = doc["buffers"][1]
    for name in KEYS:
        arr = np.fromfile(folder / name, "<f4").reshape(-1, 3)
        encoded = (folder / (name + ".bin")).read_bytes()
        targets.append({"POSITION": len(doc["accessors"])})
        doc["accessors"].append(dict(name=name, type="VEC3", count=len(arr),
            componentType=5126, bufferView=len(doc["bufferViews"]),
            min=arr.min(axis=0).tolist(), max=arr.max(axis=0).tolist()))
        ext = dict(buffer=0, byteOffset=len(data), byteLength=len(encoded), byteStride=12,
                   count=len(arr), mode="ATTRIBUTES")
        doc["bufferViews"].append(dict(buffer=1, byteOffset=fallback["byteLength"],
            byteLength=arr.nbytes, target=34962, byteStride=12, extensions={"EXT_meshopt_compression": ext}))
        fallback["byteLength"] += arr.nbytes
        data.extend(encoded)
        data.extend(bytes(-len(data) % 4))
    doc["buffers"][0]["byteLength"] = len(data)
    meta = json.dumps(doc, separators=(",", ":")).encode()
    meta += b" " * (-len(meta) % 4)
    OUTPUT.write_bytes(struct.pack("<4sIII4s", b"glTF", 2, 28 + len(meta) + len(data), len(meta), b"JSON")
                       + meta + struct.pack("<I4s", len(data), b"BIN\0") + data)


with tempfile.TemporaryDirectory() as tmp:
    folder = Path(tmp)
    codec("""
      import {MeshoptDecoder} from 'meshoptimizer';
      import fs from 'node:fs';
      const [path,folder]=process.argv.slice(1);
      const b=fs.readFileSync(path), n=b.readUInt32LE(12);
      const d=JSON.parse(b.toString('utf8',20,20+n)), bin=b.subarray(28+n);
      const p=d.meshes[0].primitives[0], image=d.bufferViews[d.images[0].bufferView];
      fs.writeFileSync(folder+'/companion.png',bin.subarray(image.byteOffset,image.byteOffset+image.byteLength));
      await MeshoptDecoder.ready;
      for(const [key,index] of Object.entries({indices:p.indices,POSITION:p.attributes.POSITION,TEXCOORD_0:p.attributes.TEXCOORD_0})){
        const view=d.bufferViews[d.accessors[index].bufferView], e=view.extensions.EXT_meshopt_compression;
        const bytes=new Uint8Array(view.byteLength);
        MeshoptDecoder.decodeGltfBuffer(bytes,e.count,e.byteStride,bin.subarray(e.byteOffset,e.byteOffset+e.byteLength),e.mode,e.filter);
        fs.writeFileSync(folder+'/'+key,bytes);
      }
    """, SOURCE, folder)
    points = np.fromfile(folder / "POSITION", "<f4").reshape(-1, 3)
    if "--export" not in sys.argv:
        make_blend(folder, points)
    export(folder, points)
