"""Rocketbox avatars as plain arrays that can be cut into parts and put together again (Y up, metres, facing +Z)."""
import sys,os,glob,numpy as np
sys.path.insert(0,os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from rig import *
from PIL import Image
KEEP={'Bip01 '+n:i for i,n in enumerate(BONES)}
class Part:
    """p,n,uv per corner [t,3,*]; w per corner [t,3,bones]; b = blink offset; k = 0 body 1 head 2 hair; isl = texture island"""
    F=('p','n','uv','w','b','k','isl')
    def __init__(s,**k): s.__dict__.update(k)
    def take(s,m): return Part(**{f:getattr(s,f)[m] for f in s.F},who=s.who)
    def __len__(s): return len(s.k)
    @property
    def c(s): return s.p.mean(1)
def comps(n,e):
    from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components
    return connected_components(coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(n,n)),directed=False)[1]
def avatar(who):
    d=RB+'Avatars/'+who;f=sorted(glob.glob(d+'/Export/*.fbx'),key=lambda x:'facial' not in x)[0];arm=load(f);R,P=bind(arm);par=parents(arm)
    o=max((x for x in bpy.data.objects if x.type=='MESH' and 'hipoly' in x.name),key=lambda x:len(x.data.vertices),default=None) or max((x for x in bpy.data.objects if x.type=='MESH'),key=lambda x:len(x.data.vertices))
    me=o.data;W=np.array(o.matrix_world);nv=len(me.vertices)
    def co(src): a=np.zeros(nv*3);src.foreach_get('co',a);return (a.reshape(-1,3)@W[:3,:3].T+W[:3,3])@C.T
    v=co(me.vertices);kb=me.shape_keys.key_blocks if me.shape_keys else {};bl=sum((co(k.data)-v for n,k in kb.items() if n.startswith(('AK_09','AK_10'))),np.zeros_like(v));G={}
    for g in o.vertex_groups:
        b=arm.data.bones.get(g.name)
        while b and b.name not in KEEP: b=b.parent
        G[g.index]=KEEP[b.name] if b else 0
    w=np.zeros((nv,len(BONES)),np.float32)
    for q in me.vertices:
        for g in q.groups: w[q.index,G[g.group]]+=g.weight
    me.calc_loop_triangles();T=np.array([t.loops for t in me.loop_triangles]);M=np.array([t.material_index for t in me.loop_triangles]);LV=np.zeros(len(me.loops),int);me.loops.foreach_get('vertex_index',LV)
    uv=np.zeros(len(me.loops)*2);me.uv_layers[0].data.foreach_get('uv',uv);uv=uv.reshape(-1,2);nn=np.zeros(len(me.loops)*3);me.corner_normals.foreach_get('vector',nn);N3=np.linalg.inv(W[:3,:3]).T;nn=nn.reshape(-1,3)@N3.T@C.T;ln=np.linalg.norm(nn,axis=1,keepdims=True);nn=np.where((ln>1e-6)&np.isfinite(ln),nn/np.where(ln>1e-6,ln,1),[0,1.,0])
    mats=[m.name.lower() for m in me.materials];kind=np.array([2 if 'opac' in m or 'hair' in m else 1 if 'head' in m else 0 for m in mats])[M]
    # texture islands: corners joined when they share a vertex and a texture position
    key=np.concatenate([LV[T].reshape(-1,1),np.round(uv[T].reshape(-1,2)*4096),kind.repeat(3)[:,None]],1).astype(np.int64);_,inv=np.unique(key,axis=0,return_inverse=True);inv=inv.reshape(-1,3);c=comps(inv.max()+1,np.concatenate([inv[:,:2],inv[:,1:]]))[inv[:,0]]
    n=np.bincount(c);order=np.argsort(-n);rank=np.empty_like(order);rank[order]=np.arange(len(order));vi=LV[T]
    return Part(p=v[vi],n=nn[T],uv=uv[T],w=w[vi],b=bl[vi],k=kind,isl=rank[c],who=who),R,P,par
def image(who,k,s=None,m='RGB'):
    f=[x for x in glob.glob(RB+'Avatars/'+who+'/Textures/*.tga') if k in x.lower()]
    if not f: return None
    i=Image.open(f[0]).convert(m);return i.resize((s,s),Image.LANCZOS) if s else i
