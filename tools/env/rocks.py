"""Fractured boulders + stones. COLOR_0.g = ambient occlusion. Triplanar textured in-game."""
import sys,os;sys.path.insert(0,os.path.dirname(__file__))
from glbstatic import *;import bpy
from mathutils import Vector,noise as mn
from scipy.spatial import cKDTree
def rock(seed,sc,cuts=26,sub=5):
    bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub,radius=1);o=bpy.context.object;q=np.random.default_rng(seed);v=np.array([x.co[:] for x in o.data.vertices]);d=np.full(len(v),1.3)
    for i in range(cuts):
        n=q.normal(size=3);n/=np.linalg.norm(n);h=q.uniform(.62,.98);s=v@n;d=np.minimum(d,np.where(s>.05,h/np.maximum(s,.05),9))
    p=v*d[:,None];c=q.uniform(-1.2,1.2,(34,3));dd,ii=cKDTree(c).query(p+q.normal(size=3)*.0,k=2);e=np.clip(1-(dd[:,1]-dd[:,0])/.07,0,1)
    p+=v*(q.random(34)[ii[:,0]][:,None]-.5)*.16;p-=v*e[:,None]**2*.05
    f=np.array([mn.fractal(Vector(x*3+seed),.8,2.1,5) for x in p]);p+=v*f[:,None]*.055;st=np.sin(p[:,1]*13+f*3)*.012;p+=v*st[:,None];p*=sc;p[:,1]-=p[:,1].min()+.16*np.ptp(p[:,1]);p=p[:,[0,1,2]]
    o.data.vertices.foreach_set('co',p.astype(np.float32).ravel());o.data.update();return o
def lod(o,tris):
    c=o.copy();c.data=o.data.copy();bpy.context.collection.objects.link(c);bpy.context.view_layer.objects.active=c;m=c.modifiers.new('d','DECIMATE');m.ratio=tris/len(o.data.polygons);dg=bpy.context.evaluated_depsgraph_get();me=c.evaluated_get(dg).to_mesh();me.calc_loop_triangles()
    p=np.array([v.co[:] for v in me.vertices]);n=np.array([v.normal[:] for v in me.vertices]);f=np.array([t.vertices[:] for t in me.loop_triangles])
    fn=np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]]);
    if (fn*p[f].mean(1)).sum()<0: f=f[:,::-1];n=-n
    # harden facets: split verts, blend face + smooth normal
    fn=np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]]);fn/=np.maximum(np.linalg.norm(fn,axis=1,keepdims=True),1e-9)
    ctr=p.mean(0);t=cKDTree(p);ao=np.array([np.clip(1-((p[j]-p[i])@n[i]).clip(0).mean()*5/np.ptp(p),.25,1) for i,j in enumerate(t.query(p,k=min(24,len(p)))[1])]);ao*=np.clip(.45+.8*(p[:,1]-p[:,1].min())/np.ptp(p[:,1]),0,1)
    return dict(p=p,n=n,uv=p[:,[0,1]],c=np.c_[ao*0,ao,ao*0],f=f)
o={}
for i,(seed,sc) in enumerate(((3,(1.25,1.0,1.05)),(8,(1.0,1.45,.95)),(14,(1.7,.72,1.2)),(27,(1,.8,1)))):
    r=rock(seed,np.array(sc));o[f'rock{i}_0:rock']=lod(r,1500 if i<3 else 420);o[f'rock{i}_1:rock']=lod(r,260 if i<3 else 90)
write(sys.argv[1]+'/rocks.glb',o)
