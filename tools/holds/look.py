"""Look renders of the built houses in Blender. usage: python3 look.py <npz folder> <assets> <out.png> id lod az el dist tx ty tz [w h lens]"""
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))+'/../people/hd')
import bpy,math,numpy as np;from see import *
from mathutils import Vector
N,A,out,id,q=sys.argv[1:6];az,el,dist,tx,ty,tz=map(float,sys.argv[6:12]);w,h,lens=(list(map(int,sys.argv[12:15]))+[900,600,35][len(sys.argv[12:15]):]);D=np.load(f'{N}/{id}.npz');reset();MAT={}
def mat(L):
    if L in MAT: return MAT[L]
    m=bpy.data.materials.new(str(L));m.use_nodes=True;t=m.node_tree;p=t.nodes['Principled BSDF'];l=t.links.new;p.inputs['Roughness'].default_value=.85;c=t.nodes.new('ShaderNodeVertexColor');c.layer_name='t';mx=t.nodes.new('ShaderNodeVectorMath');mx.operation='MULTIPLY'
    f=f'{A}/kit/{L}' if L<10 else f'{A}/holds/{L-16}' if L<29 else None
    if L==32: p.inputs['Base Color'].default_value=(.05,.07,.08,1);p.inputs['Roughness'].default_value=.05;p.inputs['Alpha'].default_value=.35
    elif L==40: p.inputs['Base Color'].default_value=(.6,.05,.04,1)
    elif f:
        i=t.nodes.new('ShaderNodeTexImage');i.image=bpy.data.images.load(f+'_a.webp');l(i.outputs[0],mx.inputs[0]);l(c.outputs[0],mx.inputs[1]);l(mx.outputs[0],p.inputs['Base Color']);n=t.nodes.new('ShaderNodeTexImage');n.image=bpy.data.images.load(f+'_n.webp');n.image.colorspace_settings.name='Non-Color';s=t.nodes.new('ShaderNodeSeparateColor');l(n.outputs[0],s.inputs[0]);b=t.nodes.new('ShaderNodeBump');b.inputs['Strength'].default_value=.35;b.inputs['Distance'].default_value=.02;l(s.outputs[2],b.inputs['Height']);l(b.outputs[0],p.inputs['Normal'])
    else: l(c.outputs[0],p.inputs['Base Color'])
    MAT[L]=m;return m
for k in('solid','glass','cloth','wheel'):
    if f'{q}.{k}.p' not in D: continue
    v,n,uv,t,f=(D[f'{q}.{k}.{a}'] for a in('p','n','uv','t','f'));me=bpy.data.meshes.new(k);bv=B(v);me.vertices.add(len(v));me.vertices.foreach_set('co',bv.ravel());me.loops.add(f.size);me.loops.foreach_set('vertex_index',f.ravel().astype(np.int32));me.polygons.add(len(f));me.polygons.foreach_set('loop_start',np.arange(0,f.size,3,dtype=np.int32));me.polygons.foreach_set('loop_total',np.full(len(f),3,np.int32));L=uv[f[:,0],2].round().astype(int);U=sorted(set(L));[me.materials.append(mat(int(x))) for x in U];me.polygons.foreach_set('material_index',np.searchsorted(U,L).astype(np.int32));me.update();u=me.uv_layers.new(name='uv');u.data.foreach_set('uv',uv[f.ravel(),:2].ravel().astype(np.float32));c=me.color_attributes.new('t','FLOAT_COLOR','POINT');c.data.foreach_set('color',np.c_[t[:,:3],np.ones(len(t))].ravel().astype(np.float32));me.normals_split_custom_set_from_vertices(B(n).tolist());o=bpy.data.objects.new(k,me);bpy.context.scene.collection.objects.link(o)
    if k=='wheel': o.location=B(np.array([4.75,-.15,-.2]))
g=obj('g',[(-90,-.02,90),(90,-.02,90),(90,-.02,-90),(-90,-.02,-90)],[(0,1,2,3)],mat=simple('g',(.10,.13,.045),.95))
s=bpy.context.scene;T=Vector(B(np.array((tx,ty,tz))));a,e=math.radians(az),math.radians(el);p=T+Vector((math.sin(a)*math.cos(e),-math.cos(a)*math.cos(e),math.sin(e)))*dist;c=bpy.data.cameras.new('c');c.lens=lens;c.clip_start=.05;co=bpy.data.objects.new('c',c);s.collection.objects.link(co);co.location=p;co.rotation_euler=(T-p).to_track_quat('-Z','Y').to_euler();s.camera=co
l=bpy.data.lights.new('l','SUN');l.energy=4.2;l.angle=.01;l.color=(1,.93,.82);lo=bpy.data.objects.new('l',l);lo.rotation_euler=(math.radians(48),0,math.radians(38));s.collection.objects.link(lo);W=bpy.data.worlds.new('w');s.world=W;W.use_nodes=True;n=W.node_tree.nodes.get('Background') or W.node_tree.nodes.new('ShaderNodeBackground');n.inputs[0].default_value=(.45,.6,.85,1);n.inputs[1].default_value=.9
s.render.engine='CYCLES';s.cycles.samples=20;s.cycles.use_denoising=True;s.cycles.denoiser='OPENIMAGEDENOISE';s.cycles.max_bounces=4;s.render.resolution_x,s.render.resolution_y=w,h;s.view_settings.view_transform='AgX';s.view_settings.exposure=.2;s.render.filepath=out;quiet(bpy.ops.render.render,write_still=True)
