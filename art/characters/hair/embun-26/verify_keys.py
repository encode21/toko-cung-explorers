import bpy, os, sys, numpy as np
plain, keys = sys.argv[sys.argv.index("--")+1:]

def pose(o):
    dg=bpy.context.evaluated_depsgraph_get()
    obj=o.evaluated_get(dg)
    points=np.empty(3*len(obj.data.vertices),dtype=np.float32)
    obj.data.vertices.foreach_get("co",points)
    matrix=np.array(obj.matrix_world)
    return points.reshape(-1,3)@matrix[:3,:3].T+matrix[:3,3]

def collect(path):
    bpy.ops.wm.open_mainfile(filepath=os.path.abspath(path),load_ui=True,use_scripts=False)
    h=bpy.context.active_object
    rig=h.find_armature()
    scene=bpy.context.scene
    assert scene.camera.name == "Belahan" and h.name == "Embun26_Hair"
    assert scene.render.resolution_x > scene.render.resolution_y
    assert len(bpy.data.actions) == 52
    assert len([g for g in h.vertex_groups if g.name.startswith("Embun25_")]) == 9
    for name in ('Tengkuk', 'Lipatan', 'Serong belakang', 'Profil kanan'):
        assert scene.objects[name].type == 'CAMERA'
    panel_groups={g.index:g.name for g in h.vertex_groups if g.name.startswith("Helai ")}
    if h.data.shape_keys:
        assert h.active_shape_key_index == 2
        assert list(panel_groups.values()) == [f"Helai {n:02d}" for n in range(1,22)]
        assert not set(panel_groups.values()).intersection(rig.data.bones.keys())
        assert h.vertex_groups.active.name == 'Helai 01'
        ids={idx:set() for idx in panel_groups}
        for v in h.data.vertices:
            for g in v.groups:
                if g.group in panel_groups:
                    assert g.weight == 1
                    ids[g.group].add(v.index)
        assert all(ids.values())
        assert len({frozenset(v) for v in ids.values()}) == len(panel_groups)
        print('Distinct selection groups',len(ids),'vertices',len(set.union(*ids.values())))
    else:
        assert not panel_groups
    assert scene.frame_current==6 and rig.animation_data.action.name=='Idle'
    assert h.show_wire and h.show_all_edges
    assert all(o==h or not o.show_wire for o in scene.objects if o.type=='MESH')
    assert h.find_armature() and h.data.uv_layers.active
    d={}
    topology=[tuple(f.vertices) for f in h.data.polygons]
    weights=[[(g.group,g.weight) for g in v.groups if g.group not in panel_groups] for v in h.data.vertices]
    names=[g.name for g in h.vertex_groups if g.index not in panel_groups]
    uv=[tuple(p.uv) for p in h.data.uv_layers.active.data]
    for a in bpy.data.actions:
        rig.animation_data.action=a
        rig.animation_data.action_slot=a.slots[0]
        scene.frame_set(int(sum(a.frame_range)*.25))
        d[a.name]=pose(h)
    return (topology,weights,names,uv),d

t0,d0=collect(plain)
t1,d1=collect(keys)
assert t0==t1 and d0.keys()==d1.keys()
diff={n:float(np.linalg.norm(d0[n]-d1[n],axis=1).max()) for n in d0}
assert max(diff.values())<1e-6
print('Same topology, weights and UVs.',len(d0),'actions sampled.',max(diff.values()),max(diff,key=diff.get))
h=bpy.context.active_object
rig=h.find_armature()
rig.animation_data.action=bpy.data.actions['Idle']
bpy.context.scene.frame_set(6)
base=pose(h)
assert h.data.shape_keys.use_relative and len(h.data.shape_keys.key_blocks)==5
assert list(h.data.shape_keys.key_blocks.keys()) == [
    'Embun 2.4', '01  Belahan atas', '02  Alur helai', '03  Lengkung samping', '04  Ujung tengkuk'
]
assert all(k.value==1 and k.relative_key == h.data.shape_keys.reference_key for k in h.data.shape_keys.key_blocks[1:])
for k in h.data.shape_keys.key_blocks[1:]:
    k.value=0
    bpy.context.view_layer.update()
    change=np.linalg.norm(base-pose(h),axis=1).max()
    k.value=1
    bpy.context.view_layer.update()
    assert change>1e-5
    print(k.name,'max effect',change)
print('Slider context', [a.spaces.active.context for a in bpy.context.screen.areas if a.type=='PROPERTIES'])
