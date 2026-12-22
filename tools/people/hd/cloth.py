"""Clothes: a region of the MakeHuman tights helper, refined, given extra fabric and left to fall in Blender's cloth simulation.
The simulated level-3 surface is the high-poly source; the game mesh is its own level-1 ancestor, so both share every texture position."""
import bpy,numpy as np
from see import *
def compact(v,f,*attrs):
    u,i=np.unique(f,return_inverse=True);return (v[u],i.reshape(f.shape),u)+tuple(a[u] for a in attrs)
def edges(f):
    e=np.stack([f,np.roll(f,-1,1)],-1).reshape(-1,2);s=np.sort(e,1);u,i,c=np.unique(s,axis=0,return_inverse=True,return_counts=True);return u,i.reshape(f.shape),c
def refine(f,uvf=None):
    """Splits quads into four. Vertex order: old ones, edge middles, face middles. Returns the averaging lists too."""
    n=f.max()+1;u,ei,c=edges(f);m=len(u);fc=n+m+np.arange(len(f));o=[]
    for k in range(4): o.append(np.stack([f[:,k],n+ei[:,k],fc,n+ei[:,(k+3)%4]],1))
    return np.stack(o,1).reshape(-1,4),u,ei,c
def split(f,a,smooth=None):
    """One refinement of vertex data a; with smooth=True positions follow Catmull-Clark."""
    g,u,ei,c=refine(f);mid=a[u].mean(1);cen=a[f].mean(1);out=np.concatenate([a,mid,cen])
    if smooth:
        n=len(a);m=len(u);fs=np.zeros((m,a.shape[1]));np.add.at(fs,ei.ravel(),np.repeat(cen,4,0));inn=c==2;e2=mid.copy();e2[inn]=(mid[inn]*2+fs[inn])/4
        val=np.bincount(f.ravel(),minlength=n)[:,None];F=np.zeros_like(a);np.add.at(F,f.ravel(),np.repeat(cen,4,0));F/=np.maximum(val,1);ev=np.zeros((n,1));R=np.zeros_like(a);np.add.at(R,u.ravel(),np.repeat(mid,2,0));np.add.at(ev,u.ravel(),1.);R/=np.maximum(ev,1)
        v=(F+2*R+(ev-3)*a)/np.maximum(ev,1);be=u[~inn];b=np.unique(be);B_=np.zeros_like(a);np.add.at(B_,be.ravel(),mid[~inn].repeat(2,0));k=np.bincount(be.ravel(),minlength=n);v[b]=a[b]*.5+B_[b]/np.maximum(k[b],1)[:,None]*.5;out[:n]=v;out[n:n+m]=e2
    return g,out
def splituv(f,fuv,uv):
    """Texture positions follow the same split, linearly."""
    c=uv[fuv];o=[]
    for k in range(4): a=c[:,k];b=(c[:,k]+c[:,(k+1)%4])/2;m=c.mean(1);d=(c[:,k]+c[:,(k+3)%4])/2;o.append(np.stack([a,b,m,d],1))
    return np.stack(o,1).reshape(-1,4,2)
def normals(v,f):
    q=v[f];n=np.cross(q[:,2]-q[:,0],q[:,3]-q[:,1]);o=np.zeros_like(v);np.add.at(o,f.ravel(),np.repeat(n,f.shape[1],0));return o/np.maximum(np.linalg.norm(o,axis=1,keepdims=True),1e-12)
def relax(v,f,it=5,k=.5,hold=None):
    e,_,c=edges(f);v=v.copy();b=np.zeros(len(v),bool);b[np.unique(e[c==1])]=1;be=e[c==1];d=np.bincount(e.ravel(),minlength=len(v))[:,None];db=np.bincount(be.ravel(),minlength=len(v))[:,None]
    for _ in range(it):
        s=np.zeros_like(v);np.add.at(s,e[:,0],v[e[:,1]]);np.add.at(s,e[:,1],v[e[:,0]]);t=s/np.maximum(d,1);sb=np.zeros_like(v);np.add.at(sb,be[:,0],v[be[:,1]]);np.add.at(sb,be[:,1],v[be[:,0]]);t[b]=(sb/np.maximum(db,1))[b];w=v+(t-v)*k
        if hold is not None: w[hold]=v[hold]
        v=w
    return v
def loops(f):
    """Closed or open chains of boundary vertices, in order."""
    e=np.stack([f,np.roll(f,-1,1)],-1).reshape(-1,2);s=np.sort(e,1);u,i,c=np.unique(s,axis=0,return_inverse=True,return_counts=True);b=e[c[i]==1];nx={int(a):int(d) for a,d in b};o=[]
    while nx:
        a=next(iter(nx));st=[x for x in nx if x not in nx.values()];a=st[0] if st else a;L=[a]
        while a in nx: a=nx.pop(a);L.append(a)
        o.append(np.array(L))
    return o
def simulate(v,rest,f,pin,body,frames=60,thick=.004,mass=.35,tension=15,bend=.5,shear=5,air=2.,gravity=1.,selfc=True,friction=8,quality=7,pull=.12,settle=.3,log=''):
    """Cloth is cut in the shape and size of `rest` and gathered to `v`: pinned points (pin = 1) travel there, all others are only led there loosely,
    so the surplus cloth buckles into folds. The last part of the run lets it settle."""
    import time;t0=time.time();reset();sc=bpy.context.scene
    for bv,bf in body:
        o=obj('body',bv,bf);o.modifiers.new('c','COLLISION');o.collision.thickness_outer=thick;o.collision.thickness_inner=.02;o.collision.cloth_friction=friction;o.collision.use_culling=False
    o=obj('cloth',rest,f);o.shape_key_add(name='Basis');m=o.shape_key_add(name='to');m.data.foreach_set('co',B(v).ravel());m.value=0;m.keyframe_insert('value',frame=1);m.value=1;m.keyframe_insert('value',frame=int(frames*(1-settle)))
    g=o.vertex_groups.new(name='pin');w_=np.round(np.where(pin>.99,1,pull*(1-pin)),2)
    for w in np.unique(w_):
        if w>0: g.add(np.nonzero(w_==w)[0].tolist(),float(w),'REPLACE')
    c=o.modifiers.new('cloth','CLOTH');s=c.settings;s.quality=quality;s.mass=mass;s.air_damping=air;s.tension_stiffness=s.compression_stiffness=tension;s.shear_stiffness=shear;s.bending_stiffness=bend;s.tension_damping=s.compression_damping=8;s.shear_damping=8;s.bending_damping=1.;s.vertex_group_mass='pin';s.pin_stiffness=1.;s.effector_weights.gravity=gravity
    q=c.collision_settings;q.collision_quality=3;q.distance_min=thick*.5;q.use_self_collision=selfc;q.self_distance_min=.0025;q.self_friction=5
    c.point_cache.frame_start=1;c.point_cache.frame_end=frames;sc.frame_start=1;sc.frame_end=frames
    for i in range(1,frames+1): sc.frame_set(i)
    d=bpy.context.evaluated_depsgraph_get();e=o.evaluated_get(d);out=verts(e);print(log,'cloth',len(v),'%.0fs'%(time.time()-t0),'moved %.3f'%np.linalg.norm(out-v,axis=1).mean(),flush=True);return out
def tree(v,f):
    from mathutils.bvhtree import BVHTree
    return BVHTree.FromPolygons(np.asarray(v).tolist(),np.asarray(f).tolist())
def clear(p,t,d,reach=.08):
    """Pushes points out until they are at least d outside the closed surface t."""
    p=p.copy();d=np.broadcast_to(d,(len(p),))
    for i,q in enumerate(p):
        c,n,_,r=t.find_nearest(Vector(q))
        if c is None: continue
        c=np.array(c);n=np.array(n);h=(q-c)@n
        if h<d[i] and r<reach: p[i]=c+n*d[i] if h<.3*d[i] or r<1e-6 else c+(q-c)/r*d[i]
    return p
def subdiv_body(H,faces,lv=1):
    v,f,_=compact(H.v,H.B.f[faces])
    for _ in range(lv): f,v=split(f,v,True)
    return v,f
