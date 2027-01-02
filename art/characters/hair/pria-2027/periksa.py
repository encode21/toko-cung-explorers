"""Reopen the editable scene and each shipping GLB with Blender.
Run from the working directory after building with --scene.
"""

import bpy, bmesh, json, struct, hashlib
from pathlib import Path
from collections import Counter

root = Path.cwd()
bpy.ops.wm.open_mainfile(filepath=str(root / "Rambut Pria.blend"))
result = []
for path in sorted((root / "glb").glob("salon-*.glb")):
    name = path.stem
    source = bpy.data.objects[name]
    assert source.type == "MESH"
    data = path.read_bytes()
    n = struct.unpack_from("<I", data, 12)[0]
    model = json.loads(data[20 : 20 + n])
    assert len(model["nodes"]) == len(model["meshes"]) == len(model["materials"]) == 1
    assert "skins" not in model and "animations" not in model
    primitive = model["meshes"][0]["primitives"][0]
    count = model["accessors"][primitive["indices"]]["count"] // 3
    assert count <= 6000
    assert "TEXCOORD_0" in primitive["attributes"] and "COLOR_0" in primitive["attributes"]
    source.data.calc_loop_triangles()
    assert count == len(source.data.loop_triangles)
    bm = bmesh.new()
    bm.from_mesh(source.data)
    assert not any(not e.is_contiguous for e in bm.edges)
    assert all(f.calc_area() > 1e-14 for f in bm.faces)
    bm.free()
    old = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(path), import_pack_images=True)
    new = set(bpy.data.objects) - old
    assert len(new) == 1
    obj = new.pop()
    assert len(obj.data.polygons) == count and len(obj.data.materials) == 1

    def positions(mesh):
        return {tuple(round(x, 6) for x in vertex.co) for vertex in mesh.vertices}

    assert positions(obj.data) == positions(source.data)
    result.append(
        dict(
            id=name,
            triangles=count,
            groups=len(source.vertex_groups),
            vertices=len(obj.data.vertices),
            bytes=len(data),
            sha256=hashlib.sha256(data).hexdigest(),
        )
    )
    print("OK", name, count)
assert len(result) == 6
(root / "verifikasi.json").write_text(json.dumps(result, indent=2) + "\n")
