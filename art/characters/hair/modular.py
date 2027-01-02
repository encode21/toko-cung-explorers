"""Compact standalone hair for the male salon rig. Loaded by the Blender generators."""
import json
import struct

import numpy as np


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def write_glb(path, credits, image, positions, normals, atlas, faces, name, generator):
    """One primitive. TEXCOORD_0 is the salon's motion/dye mask, TEXCOORD_1 the art UVs."""
    x, y, z = positions.T
    tip = 0.031 + 0.078 * smooth(0.01, 0.13, z)
    weight = 1 - smooth(tip, tip + 0.158, y)
    flow = np.column_stack((np.full_like(x, 0.55), weight))
    shade = 0.86 + 0.14 * smooth(0.038, 0.194, y)
    colors = np.repeat(shade[:, None], 3, axis=1)
    blob, views, accessors = bytearray(), [], []

    def view(chunk):
        blob.extend(bytes(-len(blob) % 4))
        views.append(dict(buffer=0, byteOffset=len(blob), byteLength=len(chunk)))
        blob.extend(chunk)
        return len(views) - 1

    def attr(rows, kind, bounds=False):
        indices = kind == 'SCALAR'
        values = np.asarray(rows, dtype='<u2' if indices else '<f4')
        assert np.isfinite(values).all()
        a = dict(bufferView=view(values.tobytes()), type=kind, count=len(values),
                 componentType=5123 if indices else 5126)
        views[a['bufferView']]['target'] = 34963 if indices else 34962
        if bounds:
            a.update(min=values.min(0).tolist(), max=values.max(0).tolist())
        accessors.append(a)
        return len(accessors) - 1

    attrs = dict(POSITION=attr(positions, 'VEC3', True), NORMAL=attr(normals, 'VEC3'),
                 TEXCOORD_0=attr(flow, 'VEC2'), TEXCOORD_1=attr(atlas, 'VEC2'),
                 COLOR_0=attr(colors, 'VEC3'))
    primitive = dict(attributes=attrs, indices=attr(faces.flatten(), 'SCALAR'), material=0)
    mat = dict(name=name, extensions={'KHR_materials_unlit': {}}, doubleSided=True,
               pbrMetallicRoughness=dict(baseColorTexture=dict(index=0, texCoord=1),
                                         metallicFactor=0, roughnessFactor=1))
    info = dict(asset=dict(version='2.0', generator=generator, extras=credits),
                extensionsUsed=['KHR_materials_unlit'], scene=0, scenes=[dict(nodes=[0])],
                nodes=[dict(name=name, mesh=0)], meshes=[dict(primitives=[primitive])],
                materials=[mat], textures=[dict(source=0)],
                images=[dict(mimeType='image/jpeg' if image.startswith(b'\xff\xd8') else 'image/png', bufferView=view(image))],
                bufferViews=views, accessors=accessors, buffers=[dict(byteLength=len(blob))])
    header = json.dumps(info, separators=(',', ':')).encode()
    header += b' ' * (-len(header) % 4)
    blob.extend(bytes(-len(blob) % 4))
    path.write_bytes(struct.pack('<4sIII4s', b'glTF', 2, len(blob)+len(header)+28,
                                 len(header), b'JSON') + header +
                     struct.pack('<I4s', len(blob), b'BIN\0') + blob)
    print(path, len(positions), 'vertices', len(faces), 'triangles',
          positions.min(0), positions.max(0))
