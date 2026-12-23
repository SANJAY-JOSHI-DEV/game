"""Builds the ready-made houses. usage: python3 build.py plan.json <out folder> [ids,comma] [look folder] [lod]
Writes <out>/<id>.npz per place with three detail levels including baked light access; pack.mjs turns them into GLB."""
import sys,json,os,time;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import bpy,numpy as np
from places import *
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))+'/../people/hd');from see import reset,obj,quiet,B as BL
PLAN=json.load(open(sys.argv[1]));OUT=sys.argv[2];IDS=sys.argv[3].split(',') if len(sys.argv)>3 and sys.argv[3]!='all' else list(PLAN['plans']);os.makedirs(OUT,exist_ok=True)
def ground():
    import bmesh;return obj('g',[(-60,-.02,60),(60,-.02,60),(60,-.02,-60),(-60,-.02,-60)],[(0,1,2,3)])
def open_sky(m,gnd,far):
    """How much light reaches each corner: small gaps and, further out, the dark of a room."""
    v,f=m['p'],m['f'];r=[]
    for dist,smp in((1.1,24),(7.,48)) if far<2 else ((3.,32),):
        reset();o=obj('m',v+m['n']*.004,f)
        if gnd: ground()
        a=o.data.color_attributes.new('ao','FLOAT_COLOR','POINT');o.data.color_attributes.active_color=a;s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=smp;w=bpy.data.worlds.new('w');s.world=w;w.light_settings.distance=dist;s.render.bake.target='VERTEX_COLORS';bpy.context.view_layer.objects.active=o;o.select_set(True);quiet(bpy.ops.object.bake,type='AO',target='VERTEX_COLORS');c=np.zeros(len(v)*4,np.float32);a.data.foreach_get('color',c);r.append(np.clip(c[::4],0,1))
    return r[0]**.8*(.22+.78*r[1]**.7) if len(r)>1 else .25+.75*r[0]**.8
if __name__=='__main__':
    for id in IDS:
        t0=time.time();P=PLAN['plans'][id];D={};rep=[]
        for q in range(3):
            L=place(id,P,q)
            for k,m in L.items():
                if m is None: continue
                if k=='solid': m['t'][:,3]*=open_sky(m,'stilts' not in P or id=='cliff',q)
                # keep texture coordinates small: whole repeats do not matter
                for a in 'p n uv t s f'.split(): D[f'{q}.{k}.{a}']=m[a].astype(np.float32 if a!='f' else np.uint32)
                rep.append(f"{q}{k[0]}:{len(m['f'])}")
        np.savez(f'{OUT}/{id}.npz',**D);print(id,' '.join(rep),round(time.time()-t0,1),'s',flush=True)
