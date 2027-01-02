from collections import Counter


def write_glb(name, obj, pngdata):
    # Triangulate the actual Blender mesh. Split only UV seams for WebGL.
    mesh = obj.data
    mesh.calc_loop_triangles()
    uv = mesh.uv_layers.active.data
    mat = {
        "name": name,
        "doubleSided": True,
        "pbrMetallicRoughness": {
            "baseColorTexture": {"index": 0},
            "roughnessFactor": 1,
            "metallicFactor": 0,
        },
        "extensions": {"KHR_materials_unlit": {}},
    }
    views = []
    ac = []
    buf = bytearray()

    def block(blob):
        i = len(views)
        views.append(dict(buffer=0, byteOffset=len(buf), byteLength=len(blob)))
        buf.extend(blob)
        buf.extend(b"\0" * (-len(buf) % 4))
        return i

    def attr(a, typ):
        a = np.asarray(a, dtype="<u2" if typ == "SCALAR" else "<f4")
        assert np.isfinite(a).all()
        info = dict(
            bufferView=block(a.tobytes()),
            componentType=5123 if typ == "SCALAR" else 5126,
            count=len(a),
            type=typ,
        )
        if not ac:
            info.update(min=a.min(0).tolist(), max=a.max(0).tolist())
        ac.append(info)
        return len(ac) - 1

    def gl(v):
        return v.x, v.z, -v.y

    data = {}
    pos = []
    norm = []
    uvs = []
    ix = []
    edges = Counter()
    for tri in mesh.loop_triangles:
        assert tri.area > 1e-14, (name, tri.index, tri.area)
        a, b, c = tri.vertices
        edges.update([(a, b), (b, c), (c, a)])
        for l in tri.loops:
            idx = mesh.loops[l].vertex_index
            u, v = uv[l].uv
            key = idx, u, v
            if key not in data:
                data[key] = len(pos)
                vertex = mesh.vertices[idx]
                pos.append(gl(vertex.co))
                norm.append(gl(vertex.normal))
                uvs.append([u, 1 - v])
            ix.append(data[key])
    bad = [
        (a, b, n, tuple(mesh.vertices[a].co))
        for (a, b), n in edges.items()
        if n != 1 or edges[b, a] != 1
    ]
    assert not bad, (name, bad[:4])
    assert len(ix) // 3 <= 6000 and len(pos) < 65536
    prim = dict(
        attributes=dict(
            POSITION=attr(pos, "VEC3"), NORMAL=attr(norm, "VEC3"), TEXCOORD_0=attr(uvs, "VEC2")
        ),
        indices=attr(ix, "SCALAR"),
        material=0,
    )
    # Bake soft contact darkening once. Runtime needs no extra shader pass.
    from mathutils.bvhtree import BVHTree

    tree = BVHTree.FromPolygons(
        [v.co for v in mesh.vertices], [p.vertices for p in mesh.loop_triangles], all_triangles=True
    )
    colors = []
    for v in mesh.vertices:
        n = v.normal
        a = n.orthogonal().normalized()
        b = n.cross(a)
        cover = 0
        for j in range(18):
            c = (j + 0.5) / 18
            ray = (a * cos(j * 2.4) + b * sin(j * 2.4)) * sqrt(1 - c) + n * sqrt(c)
            pt, no, index, dist = tree.ray_cast(v.co + n * 0.00033, ray, 0.038)
            if dist is not None:
                cover += 1 - 0.65 * dist / 0.038
        value = (
            (0.72 + 0.28 * smooth(-0.38, 0.6, n.z))
            * (1 - 0.42 * min(1, cover / 14))
            * (0.79 + 0.21 * smooth(0.04, 0.22, v.co.z))
        )
        colors.append((value, value, value))
    baked = mesh.color_attributes.new(name="Kontak", type="FLOAT_COLOR", domain="POINT")
    for idx, c in enumerate(colors):
        baked.data[idx].color = (*c, 1.0)
    color = np.asarray([colors[idx] for idx, u, v in data])
    prim["attributes"]["COLOR_0"] = len(ac)
    ac.append(
        dict(
            bufferView=block(
                np.c_[np.round(color * 255), np.full(len(color), 255)].astype(np.uint8).tobytes()
            ),
            componentType=5121,
            count=len(color),
            type="VEC4",
            normalized=True,
        )
    )
    im = block(pngdata)
    meta = dict(
        asset=dict(version="2.0", generator="Blender " + bpy.app.version_string + " / Toko Cung"),
        extensionsUsed=["KHR_materials_unlit"],
        scene=0,
        scenes=[dict(nodes=[0])],
        nodes=[dict(name=name, mesh=0)],
        meshes=[dict(name=name, primitives=[prim])],
        materials=[mat],
        textures=[dict(sampler=0, source=0)],
        samplers=[dict(wrapS=33071, wrapT=33071)],
        images=[dict(bufferView=im, mimeType="image/png")],
        buffers=[dict(byteLength=len(buf))],
        bufferViews=views,
        accessors=ac,
    )
    j = json.dumps(meta, separators=(",", ":")).encode()
    j += b" " * (-len(j) % 4)
    payload = (
        struct.pack("<4sII", b"glTF", 2, len(j) + len(buf) + 28)
        + struct.pack("<I4s", len(j), b"JSON")
        + j
        + struct.pack("<I4s", len(buf), b"BIN\0")
        + buf
    )
    (OUT / (name + ".glb")).write_bytes(payload)
    print("GLB", name, len(pos), len(ix) // 3, len(payload), len(groups), flush=True)


def finish(i):
    name = "salon-" + slugs[i]
    col = bpy.data.collections.new("%02d  " % (i + 1) + slugs[i].replace("-", " ").title())
    sc.collection.children.link(col)
    # The crown and forks share explicit seam ids even across different UV islands.
    vm = {}
    v = []
    newgroups = []
    mapping = {}
    for label, ids in groups:
        selection = set()
        for ix in ids:
            key = weld[ix] if ix in weld else (label, tuple(round(x, 8) for x in verts[ix]))
            if key not in mapping:
                mapping[key] = len(v)
                v.append(verts[ix])
            vm[ix] = mapping[key]
            selection.add(mapping[key])
        newgroups.append((label, sorted(selection)))
    F = []
    UV = []
    for fc in faces:
        points = []
        uv = []
        for ix in fc:
            if vm[ix] not in points:
                points.append(vm[ix])
                uv.append((tex[ix][0], 1 - tex[ix][1]))
        if len(points) >= 3:
            F.append(points)
            UV.extend(uv)
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(v, [], F)
    mesh.update()
    assert not mesh.validate(verbose=True)
    ob = bpy.data.objects.new(name, mesh)
    col.objects.link(ob)
    uv = mesh.uv_layers.new(name="Aliran")
    for j, coord in enumerate(UV):
        uv.data[j].uv = coord
    for f in mesh.polygons:
        f.use_smooth = True
    for label, ids in newgroups:
        ob.vertex_groups.new(name=label).add(list(ids), 1, "REPLACE")
    data = paint(i)
    file = OUT / (name + ".png")
    file.write_bytes(data)
    image = bpy.data.images.load(str(file))
    image.pack()
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    emit = nodes.new("ShaderNodeEmission")
    emit.location = (-265, 0)
    texnode = nodes.new("ShaderNodeTexImage")
    texnode.image = image
    texnode.location = (-620, 10)
    tint = nodes.new("ShaderNodeVertexColor")
    tint.layer_name = "Kontak"
    tint.location = (-740, -325)
    blend = nodes.new("ShaderNodeMixRGB")
    blend.blend_type = "MULTIPLY"
    blend.inputs[0].default_value = 1
    blend.location = (-470, -220)
    mat.node_tree.links.new(texnode.outputs[0], blend.inputs[1])
    mat.node_tree.links.new(tint.outputs[0], blend.inputs[2])
    mat.node_tree.links.new(blend.outputs[0], emit.inputs[0])
    mat.node_tree.links.new(emit.outputs[0], out.inputs[0])
    mesh.materials.append(mat)
    write_glb(name, ob, data)
    return col
