"""Blender helpers for this folder: arrays to objects, quick look renders. Blender space = (x, -z, y)."""
import bpy,io,contextlib,math,numpy as np
from mathutils import Vector
def quiet(f,*a,**k):
    with contextlib.redirect_stdout(io.StringIO()): return f(*a,**k)
def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)
B=lambda v: np.stack([v[...,0],-v[...,2],v[...,1]],-1)
G=lambda v: np.stack([v[...,0],v[...,2],-v[...,1]],-1)
def obj(name,v,f,uv=None,fuv=None,smooth=True,mat=None,col=None):
    me=bpy.data.meshes.new(name);me.from_pydata(B(np.asarray(v,float)).tolist(),[],[list(map(int,x)) for x in f]);me.validate();me.update()
    if uv is not None: l=me.uv_layers.new(name='uv');l.data.foreach_set('uv',np.asarray(uv)[np.concatenate([np.asarray(x) for x in fuv])].ravel())
    if smooth: me.shade_smooth()
    o=bpy.data.objects.new(name,me);(col or bpy.context.scene.collection).objects.link(o)
    if mat: me.materials.append(mat)
    return o
def verts(o,world=False):
    me=o.data;a=np.zeros(len(me.vertices)*3);me.vertices.foreach_get('co',a);return G(a.reshape(-1,3))
def simple(name,color=(.5,.5,.5),rough=.5,metal=0.,img=None,sss=0.,normal=None):
    m=bpy.data.materials.new(name);m.use_nodes=True;p=m.node_tree.nodes['Principled BSDF'];p.inputs['Base Color'].default_value=(*color,1);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
    if img:
        t=m.node_tree.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(img) if isinstance(img,str) else img;m.node_tree.links.new(t.outputs[0],p.inputs['Base Color'])
    if sss: p.inputs['Subsurface Weight'].default_value=sss;p.inputs['Subsurface Radius'].default_value=(.012,.004,.002)
    return m
def shot(path,target,dist,az=20,el=3,size=(600,900),samples=24,lens=70,world=(.30,.34,.40),key=1.,clear=False):
    """Three-point light portrait. target in game space, az 0 = front."""
    s=bpy.context.scene;T=Vector(B(np.array(target,float)))
    for o in [x for x in bpy.data.objects if x.type in('CAMERA','LIGHT')]: bpy.data.objects.remove(o)
    a=math.radians(az);e=math.radians(el);p=T+Vector((math.sin(a)*math.cos(e),-math.cos(a)*math.cos(e),math.sin(e)))*dist;c=bpy.data.cameras.new('c');c.lens=lens;co=bpy.data.objects.new('c',c);s.collection.objects.link(co);co.location=p;co.rotation_euler=(T-p).to_track_quat('-Z','Y').to_euler();s.camera=co
    for ang,h,en,sz,cl in ((az+48,2.4,150*key,.9,(1,.93,.84)),(az-65,.8,28,1.8,(.8,.9,1)),(az+165,2.2,190,.8,(1,.9,.78)),(az-150,1.6,90,.8,(.75,.87,1))):
        l=bpy.data.lights.new('l','AREA');l.energy=en;l.size=sz;l.color=cl;lo=bpy.data.objects.new('l',l);r=math.radians(ang);lo.location=T+Vector((math.sin(r)*2.6,-math.cos(r)*2.6,h));lo.rotation_euler=(T-lo.location).to_track_quat('-Z','Y').to_euler();s.collection.objects.link(lo)
    w=s.world or bpy.data.worlds.new('w');s.world=w;w.use_nodes=True;n=w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground');n.inputs[0].default_value=(*world,1);n.inputs[1].default_value=.5
    s.render.film_transparent=clear;s.render.image_settings.color_mode='RGBA' if clear else 'RGB';s.render.engine='CYCLES';s.cycles.samples=samples;s.cycles.use_denoising=False
    try: s.cycles.use_denoising=True;s.cycles.denoiser='OPENIMAGEDENOISE'
    except Exception: s.cycles.use_denoising=False
    s.render.resolution_x,s.render.resolution_y=size;s.view_settings.view_transform='AgX';s.render.filepath=path;quiet(bpy.ops.render.render,write_still=True)
