"""Blender helpers for the preview renders (Blender space: Z up, facing -Y, metres)."""
import bpy,io,contextlib,math,numpy as np
from mathutils import Vector
def quiet(f,*a,**k):
    with contextlib.redirect_stdout(io.StringIO()): return f(*a,**k)
def reset(): bpy.ops.wm.read_factory_settings(use_empty=True)
def shot(path,target,dist,az=20,el=5,size=600,samples=16,lens=60,clear=False):
    """Quick look render."""
    s=bpy.context.scene;T=Vector(target)
    for o in [x for x in bpy.data.objects if x.type in('CAMERA','LIGHT')]: bpy.data.objects.remove(o)
    a=math.radians(az);e=math.radians(el);p=T+Vector((math.sin(a)*math.cos(e),-math.cos(a)*math.cos(e),math.sin(e)))*dist;c=bpy.data.cameras.new('c');c.lens=lens;co_=bpy.data.objects.new('c',c);s.collection.objects.link(co_);co_.location=p;co_.rotation_euler=(T-p).to_track_quat('-Z','Y').to_euler();s.camera=co_
    for ang,h,en,sz in ((az+50,3,170,1.),(az-60,1.6,45,2),(az+180,2.6,120,1.5)):
        l=bpy.data.lights.new('l','AREA');l.energy=en;l.size=sz;lo=bpy.data.objects.new('l',l);r=math.radians(ang);lo.location=T+Vector((math.sin(r)*2.6,-math.cos(r)*2.6,h-1));lo.rotation_euler=(T-lo.location).to_track_quat('-Z','Y').to_euler();s.collection.objects.link(lo)
    w=s.world or bpy.data.worlds.new('w');s.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.32,.36,.42,1);w.node_tree.nodes['Background'].inputs[1].default_value=.55
    s.render.film_transparent=clear;s.render.image_settings.color_mode='RGBA' if clear else 'RGB';s.render.engine='CYCLES';s.cycles.samples=samples;s.cycles.use_denoising=False;s.render.resolution_x=size if isinstance(size,int) else size[0];s.render.resolution_y=size if isinstance(size,int) else size[1];s.view_settings.view_transform='AgX';s.render.filepath=path;quiet(bpy.ops.render.render,write_still=True)
