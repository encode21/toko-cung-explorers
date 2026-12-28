"""Original low-poly Bromo guardians. blender -b --factory-startup -P art/arena/guardians.py"""
import bpy
from pathlib import Path
from math import sin, cos, pi
from mathutils import Vector

OUT = Path(__file__).resolve().parents[2] / "public/assets/arena"
OUT.mkdir(exist_ok=True, parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
palette = {}

def mat(hexcode):
    if hexcode not in palette:
        m = bpy.data.materials.new(hexcode)
        m.use_nodes = True
        bs = m.node_tree.nodes.get("Principled BSDF")
        rgba = [pow(int(hexcode[i:i+2],16)/255,2.2) for i in (0,2,4)] + [1]
        bs.inputs["Base Color"].default_value = rgba
        if hexcode in [ember, sun]:
            bs.inputs["Emission Color"].default_value = rgba
            bs.inputs["Emission Strength"].default_value = 2.3
        if hexcode == gold:
            bs.inputs["Metallic"].default_value = .35
        bs.inputs["Roughness"].default_value = .65
        palette[hexcode] = m
    return palette[hexcode]

def part(color, at, dims, sub=1, ends=None, angle=0):
    if ends:
        start, end, base, tip = ends
        vec = Vector(end)-Vector(start)
        bpy.ops.mesh.primitive_cone_add(vertices=8,radius1=base,radius2=tip,depth=vec.length,location=Vector(start)+vec*.5)
        obj = bpy.context.object
        obj.rotation_euler = vec.to_track_quat('Z','Y').to_euler()
    else:
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub,location=at)
        obj = bpy.context.object
        obj.scale = dims
        obj.rotation_euler[1] = angle
    obj.data.materials.append(mat(color))
    pieces.append(obj)

def spike(color, a, b, r, tip=0):
    part(color,None,None,ends=(a,b,r,tip))

def pivot(name, origin):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in pieces:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = pieces[0]
    bpy.ops.object.join()
    obj = bpy.context.object
    obj.name = name
    bpy.context.scene.cursor.location = origin
    bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    bpy.ops.object.transform_apply(location=False,rotation=True,scale=True)
    # Bake the palette so each animated joint needs at most two draws.
    mesh = obj.data
    colors = mesh.color_attributes.new(name='Color', type='BYTE_COLOR', domain='CORNER')
    for face in mesh.polygons:
        material = mesh.materials[face.material_index]
        rgb = material.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value
        for i in face.loop_indices:
            colors.data[i].color = rgb
    mesh.materials.clear()
    mesh.materials.append(mat('ffffff'))
    pieces.clear()

gold,bronze,ivory,ember,sun,red,ink = 'f6b641','aa552a','fff0cb','ff3510','ffac32','bc272b','211522'
for kind,name in enumerate(['genderuwo','buto-ijo','raksasa-kaldera']):
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete()
    pieces=[]
    skin = ['773c35','589740','3e3545'][kind]
    light = ['a85842','86bb43','61536a'][kind]
    dark = ['321f2b','23503a','291e32'][kind]
    fur = ['4d2830','242132','922934'][kind]
    part(skin,(0,.05,1.39),(.77,.54,.8),2)
    part(light,(0,-.14,1.26),(.57,.48,.57),2)
    part(skin,(0,0,1.78),(.96,.56,.51),2)
    for s in (-1,1):
        part(light,(s*.36,-.39,1.74),(.45,.23,.26),2)
        part(fur,(s*.57,0,1.98),(.56,.54,.36),2)
        for j in range(5):
            x=s*(.4+j*.15)
            spike(fur if j%2 else dark,(x,-.21,2.12),(x+s*.14,-.47,1.63-.05*(j%2)),.17)
        if kind:
            for j in range(5):
                part(gold if j%2 else bronze,(s*(.12+j*.115),-.63+j*.04,1.58+j*.09),(.092,)*3)
        if kind==2:
            part(bronze,(s*.87,-.03,2.04),(.5,.53,.28),2)
            for j in range(3):
                spike(gold,(s*(.68+j*.22),-.04,2.16),(s*(.82+j*.31),0,2.65-j*.1),.15)
            spike(ember,(s*.19,-.61,1.79),(s*.51,-.58,1.65),.045,.015)
    if kind:
        part(gold,(0,-.65,1.55),(.2,.09,.19))
        part(ember,(0,-.725,1.55),(.105,.05,.105))
    # Layered woven waist wrap with gold tumpal edging.
    for j in range(16):
        a=j*pi/8
        x,y=sin(a),-cos(a)
        spike(red if kind else dark,(x*.49,y*.41,1.08),(x*.67,y*.48,.57+.07*(j%2)),.157,.178)
        if kind:
            spike(gold,(x*.67,y*.48,.63),(x*.715,y*.54,.8),.115)
    for z,c in [(.97,bronze),(1.06,gold)]:
        part(c,(0,0,z),(.79,.68,.13),2)
    part(red if kind else ivory,(0,-.66,1.01),(.2,.084,.16))
    pivot("Torso",(0,0,1))
    # Mane, lowered face, flared nose, crescent tusks and asymmetric crown.
    part(fur,(0,-.08,2.31),(.73,.59,.68),2)
    for j in range(17):
        t=(j-8)*.32
        x,y=.55*sin(t),-.09-.5*cos(t)
        spike(dark if j%2 else fur,(x,y,2.63),(x*1.33,y*1.25,1.88-.18*(j%3)),.205)
    part(skin,(0,-.45,2.3),(.58,.46,.54),2)
    part(light,(0,-.61,2.08),(.51,.36,.34),2)
    part(ink,(0,-.883,2.055),(.402,.125,.163),2)
    for j in range(-3,4):
        spike(ivory,(j*.064,-.992,2.124),(j*.064,-1.004,2.061+.024*(j%2)),.041)
        spike(ivory,(j*.064,-.987,1.987),(j*.064,-1.002,2.031),.035)
    for s in (-1,1):
        spike(light,(s*.41,-.31,2.32),(s*.88,-.12,2.61),.19)
        part(dark,(s*.238,-.831,2.422),(.235,.093,.166),2,angle=-s*.24)
        part(ember if kind!=1 else sun,(s*.24,-.906,2.4),(.132,.045,.087),2,angle=-s*.25)
        part(ink,(s*.234,-.948,2.408),(.029,.022,.068))
        spike(ink if kind!=2 else gold,(s*.06,-.935,2.48),(s*.545,-.735,2.68),.099,.045)
        part(light,(s*.088,-.953,2.263),(.127,.117,.08),2)
        part(dark,(s*.09,-1.055,2.239),(.055,.031,.033))
        spike(ivory,(s*.29,-.933,1.972),(s*.386,-1.01,2.123),.075,.056)
        spike(ivory,(s*.386,-1.01,2.123),(s*.405,-.997,2.29),.056)
        if kind:
            part(gold,(s*.59,-.505,2.183),(.115,.075,.155),2)
            spike(bronze,(s*.476,-.55,2.66),(s*.65,-.26,3.06),.15,.098)
            spike(ivory,(s*.65,-.26,3.06),(s*.56,-.21,3.35),.098)
        else:
            for j in range(4):
                spike(fur,(s*(.1+.087*j),-.69,1.96),(s*(.1+.115*j),-.76,1.56+.075*j),.122)
    if kind:
        part(red,(0,-.32,2.712),(.69,.63,.156),2)
        for j in range(-3,4):
            x=j*.147
            spike(gold,(x,-.808+x*x*.7,2.67),(x*1.12,-.61,2.89+(.38-.07*abs(j))*(kind-1)),.1)
        part(ember,(0,-.92,2.748),(.094,.044,.105))
    pivot("Mask",(0,-.13,1.98))
    for s,side in [(-1,'L'),(1,'R')]:
        part(skin,(s*.41,.01,.51),(.295,.301,.484),2)
        part(dark,(s*.41,0,.217),(.29,.287,.139),2)
        part(light,(s*.41,-.114,.138),(.316,.426,.154),2)
        for j in range(-1,2):
            spike(ivory,(s*.41+j*.141,-.376,.124),(s*.41+j*.148,-.624,.052),.076)
        pivot('Leg'+side,(s*.41,0,.85))
        spike(skin,(s*.801,0,1.89),(s*1.155,-.19,1.282),.339,.29)
        part(light,(s*1.041,-.155,1.602),(.355,.326,.415),2)
        part(skin,(s*1.159,-.311,1.119),(.337,.402,.459),2)
        if kind:
            for z,c in [(.96,gold),(1.05,bronze),(1.14,gold)]:
                spike(c,(s*1.16,-.381,z),(s*1.16,-.35,z+.087),.38,.38)
        else:
            for j in range(5):
                spike(fur,(s*1.327,-.49+j*.153,1.421),(s*1.58,-.58+j*.148,.795+j*.051),.151)
        part(light,(s*1.153,-.51,.844),(.33,.347,.248),2)
        for j in range(-1,3):
            x=s*(1.088+j*.126)
            part(skin,(x,-.728,.771),(.087,.147,.181),2)
            spike(ivory,(x,-.807,.728),(x,-.862,.56),.059)
        if kind==2 and s==1:
            spike(bronze,(1.14,-.45,.4),(1.77,-.935,1.982),.08,.08)
            part(dark,(1.77,-.935,1.982),(.448,.452,.482),2)
            for j in range(9):
                a=j*pi/4.5
                spike(gold,(1.77+.32*cos(a),-.935+.32*sin(a),1.983),(1.77+.68*cos(a),-.935+.68*sin(a),1.983),.143)
            part(ember,(1.77,-.935,2.38),(.186,)*3)
        pivot('Arm'+side,(s*.81,0,1.862))
    bpy.ops.export_scene.gltf(filepath=str(OUT/(name+'.glb')),export_format='GLB',export_yup=True,export_vertex_color="ACTIVE",export_animations=False,export_cameras=False,export_lights=False)
