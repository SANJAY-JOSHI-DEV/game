"""Bakes ambient occlusion per corner, used by kit.py."""
import sys,os;sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'../people/hd'))
import bpy,numpy as np
from see import *
def ao(v,f,dist=.55,samples=64):
    reset();o=obj('m',v,f);a=o.data.color_attributes.new('ao','FLOAT_COLOR','POINT');o.data.color_attributes.active_color=a;s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=samples;w=bpy.data.worlds.new('w');s.world=w;w.light_settings.distance=dist;s.render.bake.target='VERTEX_COLORS';bpy.context.view_layer.objects.active=o;o.select_set(True);quiet(bpy.ops.object.bake,type='AO',target='VERTEX_COLORS');c=np.zeros(len(v)*4,np.float32);a.data.foreach_get('color',c);return c[::4]
