"""Manual fitting tool for horizontal T-pose seams in Blender, Z up."""

bl_info = {
    "name": "Toko Cung • Luruskan Lengan",
    "author": "Toko Cung World",
    "version": (1, 0, 0),
    "blender": (5, 0, 0),
    "location": "Edit Mode > Edge > Luruskan Jahitan Lengan",
    "description": "Ratakan garis bahu atau lengan antara dua ujung tetap pada T-Pose",
    "category": "Mesh",
}

import bpy
import bmesh
from mathutils import Vector


def seam_path(bm):
    links = {}
    for edge in bm.edges:
        if edge.select and not edge.hide:
            a, b = edge.verts
            links.setdefault(a, []).append(b)
            links.setdefault(b, []).append(a)
    tips = [v for v in links if len(links[v]) == 1]
    if len(tips) != 2 or len(links) < 3 or any(len(ns) > 2 for ns in links.values()):
        raise ValueError("Pilih satu jalur terbuka, minimal dua edge tanpa cabang.")
    path = [tips[0]]
    while path[-1] != tips[1]:
        path.append(next(v for v in links[path[-1]] if len(path) == 1 or v != path[-2]))
    if len(path) != len(links) or any(v.select and v not in links for v in bm.verts):
        raise ValueError("Hapus seleksi lain di luar satu jalur jahitan.")
    return path


def straighten(bm, axes, strength, rings):
    path = seam_path(bm)
    try:
        up = axes.inverted() @ Vector((0, 0, 1))
    except ValueError:
        raise ValueError("Periksa skala objek. Setiap sumbu harus memiliki skala selain nol.")
    start = path[0].co.copy()
    points = [axes @ (v.co - start) for v in path]
    end = points[-1]
    if abs(end.x) < 1e-7 or any(
        (b.x - a.x) * end.x <= 0 for a, b in zip(points, points[1:])
    ):
        raise ValueError("Pilih jahitan yang memanjang searah sumbu X dunia dalam T-Pose.")

    # Keep the endpoint slope. Offset only world Z, including on rotated meshes.
    offsets = {v: end.z * (p.x / end.x) - p.z for v, p in zip(path, points)}
    offsets[path[0]] = offsets[path[-1]] = 0.0
    frontier = offsets
    moves = offsets.copy()
    for step in range(1, rings + 1):
        # Spread the correction exclusively through visible connected edges.
        near = {}
        for v, amount in frontier.items():
            for edge in v.link_edges:
                other = edge.other_vert(v)
                if edge.hide or other.hide or other in moves:
                    continue
                x = (axes @ (other.co - start)).x / end.x
                if 0 < x < 1:
                    near.setdefault(other, []).append(amount)
        frontier = {v: sum(ds) / len(ds) for v, ds in near.items()}
        t = step / (rings + 1)
        weight = 1 - t * t * (3 - 2 * t)
        moves.update((v, d * weight) for v, d in frontier.items())
    for v, amount in moves.items():
        if amount:
            v.co += up * (strength * amount)
    bm.normal_update()


class MESH_OT_tcw_straighten_sleeve(bpy.types.Operator):
    """Luruskan tinggi jahitan T-Pose tanpa memindahkan ujung, mengubah lebar atau kedalaman"""

    bl_idname = "mesh.tcw_straighten_sleeve"
    bl_label = "Luruskan Jahitan Lengan"
    bl_options = {'REGISTER', 'UNDO'}

    strength: bpy.props.FloatProperty(name="Kekuatan", subtype='FACTOR', min=0, max=1, default=1)
    rings: bpy.props.IntProperty(
        name="Baris sekitar", min=0, max=8, default=2,
        description="Jumlah baris terhubung untuk membaurkan pergeseran. Nol hanya memindahkan seleksi",
    )

    @classmethod
    def poll(cls, context):
        return context.mode == 'EDIT_MESH' and len(context.objects_in_mode) == 1

    def execute(self, context):
        obj = context.edit_object
        bm = bmesh.from_edit_mesh(obj.data)
        try:
            straighten(bm, obj.matrix_world.to_3x3(), self.strength, self.rings)
        except ValueError as error:
            self.report({'WARNING'}, str(error))
            return {'CANCELLED'}
        bmesh.update_edit_mesh(obj.data, loop_triangles=True, destructive=False)
        return {'FINISHED'}


def menu(self, context):
    self.layout.operator(MESH_OT_tcw_straighten_sleeve.bl_idname)


def register():
    bpy.utils.register_class(MESH_OT_tcw_straighten_sleeve)
    bpy.types.VIEW3D_MT_edit_mesh_edges.append(menu)


def unregister():
    bpy.types.VIEW3D_MT_edit_mesh_edges.remove(menu)
    bpy.utils.unregister_class(MESH_OT_tcw_straighten_sleeve)


if __name__ == "__main__":
    register()
