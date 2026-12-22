"""Retargets CMU mocap onto the MakeHuman 'mixamo' skeleton and cuts loops / one-shots.
Target joints have identity rest rotation, so global_target = delta_source * align."""
import numpy as np
from scipy.spatial.transform import Rotation as R, Slerp
from bvh import BVH
MAP={'Hips':'Hips','Spine':'LowerBack','Spine1':'Spine','Spine2':'Spine1','Neck':'Neck1','Head':'Head'}
for S in('Left','Right'):
    for b in('Shoulder','Arm','ForeArm','Hand','UpLeg','Leg','Foot','ToeBase'): MAP[S+b]=S+b
CH={'Arm':'ForeArm','ForeArm':'Hand','UpLeg':'Leg','Leg':'Foot'}
FPS=30;DROP=9
def align(a,b):
    a=a/np.linalg.norm(a);b=b/np.linalg.norm(b);v=np.cross(a,b);n=np.linalg.norm(v)
    return R.from_rotvec(v/n*np.arctan2(n,a@b) if n>1e-8 else [0,0,0]).as_matrix()
class Clip:
    """global rotations G [f,bones,3,3] and hips path P [f,3], heading along +Z"""
def load(b,path,travel=True,mirror=False):
    s=BVH(path,4);ix=s.names.index;n=len(s.G)-1
    G=np.tile(np.eye(3),(n,len(b.bones),1,1));A={}
    for i,t in enumerate(b.bones):
        side=t.startswith(('Left','Right'));core=t.replace('Left','').replace('Right','')
        if side and core in CH:
            pre='Left' if t.startswith('Left') else 'Right';c=pre+CH[core]
            A[t]=align(b.head[b.bones.index(c)]-b.head[i],s.P[0,ix(c)]-s.P[0,ix(t)])
        elif side and core=='Hand': A[t]=A[t.replace('Hand','ForeArm')]
        else: A[t]=np.eye(3)
    for i,t in enumerate(b.bones):
        if t in MAP:
            j=ix(MAP[t]);D=s.G[1:,j]@s.G[0,j].T;G[:,i]=D@A[t]
            if 'Shoulder' in t: G[:,i]=G[:,i]@R.from_euler('z',-DROP if 'Left' in t else DROP,degrees=True).as_matrix()
        else: G[:,i]=G[:,b.parent[i]]      # fingers follow the hand (curl added later)
    leg=lambda P,I:sum(np.linalg.norm(P[I[k+1]]-P[I[k]]) for k in range(2))
    sc=leg(b.head,[b.bones.index(x) for x in('LeftUpLeg','LeftLeg','LeftFoot')])/leg(s.P[0],[ix(x) for x in('LeftUpLeg','LeftLeg','LeftFoot')])
    P=s.P[1:,ix('Hips')]*sc;P[:,[0,2]]-=P[0,[0,2]]
    c=Clip();c.G,c.P,c.dt,c.b=G,P,s.dt,b
    if travel: rot_y(c,-np.arctan2(*(P[-1,[0,2]]-P[0,[0,2]])))
    else:
        f=G[:,0]@[0,0,1];f=f.mean(0);rot_y(c,-np.arctan2(f[0],f[2]))
    return c
def rot_y(c,a):
    """a: scalar or per-frame yaw"""
    r=R.from_euler('y',np.array(np.broadcast_to(a,len(c.G)))[:,None]).as_matrix();c.G=r[:,None]@c.G;c.P=np.einsum('nij,nj->ni',r,c.P)
def straighten(c):
    """remove a constant-rate turn so a veer becomes a cyclic banked run"""
    v=np.gradient(c.P,c.dt,axis=0);n=len(v);t=np.arange(n);h=np.unwrap(np.arctan2(v[:,0],v[:,2]));a=np.polyval(np.polyfit(t,h,1),t)
    y=c.P[:,1].copy();r=R.from_euler('y',-a[:,None]).as_matrix();c.G=r[:,None]@c.G;v=np.einsum('nij,nj->ni',r,v)
    c.P=np.cumsum(v,0)*c.dt;c.P[:,1]=y;c.yawrate=(a[-1]-a[0])/(n*c.dt);return c
def fk(b,G,P):
    J=np.zeros((len(G),len(b.bones),3));J[:,0]=P
    for i,p in enumerate(b.parent):
        if p>=0: J[:,i]=J[:,p]+np.einsum('nij,j->ni',G[:,p],b.head[i]-b.head[p])
    return J
def smoothG(a,b,w):
    """slerp a->b"""
    r=(R.from_matrix(np.swapaxes(a,-1,-2).reshape(-1,3,3)@b.reshape(-1,3,3))).as_rotvec().reshape(*a.shape[:-2],3)
    return a@R.from_rotvec((r*w).reshape(-1,3)).as_matrix().reshape(a.shape)
def loop(c,lo=.55,hi=.9,detrend=True):
    """Best cycle, cross-faded into its own pre-roll so the last frame flows into the first."""
    n=len(c.G);best=None;v=np.gradient(c.P,axis=0)
    for T in range(int(lo/c.dt),min(int(hi/c.dt),n-6)):
        for i in range(5,n-T):
            e=((c.G[i]-c.G[i+T])**2).sum()+((c.G[i-3]-c.G[i+T-3])**2).sum()+40*(c.P[i,1]-c.P[i+T,1])**2
            if best is None or e<best[0]: best=(e,i,T)
    e,i,T=best;k=min(i,int(T*.45));G=c.G[i:i+T].copy();P=c.P[i:i+T].copy()
    vel=(c.P[i+T]-c.P[i])/(T*c.dt);yaw=lambda g:np.arctan2(g[0,2]*1.0,g[2,2])
    for q in range(k):
        f=T-k+q;w=.5-.5*np.cos(np.pi*(q+1)/(k+1));G[f]=smoothG(G[f][None],c.G[i-k+q][None],w)[0];P[f]=P[f]*(1-w)+(c.P[i-k+q]+c.P[i+T]-c.P[i])*w
    P[:,[0,2]]-=np.arange(T)[:,None]*c.dt*vel[[0,2]];P[:,[0,2]]-=P[:,[0,2]].mean(0)
    o=Clip();o.G,o.P,o.dt,o.b,o.vel,o.err=G,P,c.dt,c.b,vel,e;return o
def toes(b): return [b.bones.index(x) for x in('LeftToeBase','RightToeBase','LeftFoot','RightFoot')]
def ground(c,per_frame=False):
    """Put the lowest sole point on y=0 (joint height minus its rest height)."""
    b=c.b;J=fk(b,c.G,c.P);t=toes(b);h=np.stack([J[:,i,1]-b.head[i,1] for i in t],1).min(1)
    if per_frame: 
        from scipy.ndimage import gaussian_filter1d
        c.P[:,1]-=gaussian_filter1d(np.minimum(h,h),4)
    else: c.P[:,1]-=np.percentile(h,4)
def stance_speed(c):
    b=c.b;J=fk(b,c.G,c.P);sp=[]
    for t in toes(b)[:2]:
        y=J[:,t,1];z=np.gradient(J[:,t,2],c.dt);sp.append(-np.median(z[y<y.min()+.03]))
    return float(np.mean(sp))
def phase_align(c):
    """start at left foot strike: left toe furthest forward"""
    J=fk(c.b,c.G,c.P);k=int(np.argmax(J[:,c.b.bones.index('LeftFoot'),2]-c.P[:,2]));c.G=np.roll(c.G,-k,0);c.P=np.roll(c.P,-k,0)
def fingers(b,G,curl):
    for i,n in enumerate(b.bones):
        if 'Hand' in n and n[-1].isdigit():
            L=n.startswith('Left');p=b.parent[i];pn=b.bones[p]
            d=b.head[b.bones.index(n[:-1]+'2')]-b.head[b.bones.index(n[:-1]+'1')];d/=np.linalg.norm(d)
            k=b.bones.index(('Left' if L else 'Right')+'HandIndex1');q=b.bones.index(('Left' if L else 'Right')+'HandPinky1')
            across=b.head[q]-b.head[k];across/=np.linalg.norm(across)       # index->pinky
            ax=across if L else -across
            a=curl*(.55 if 'Thumb' in n else 1)*{'1':.8,'2':1.25,'3':.8}[n[-1]]
            if 'Thumb' in n:
                fd=b.head[k+1]-b.head[k];t=np.cross(d,fd);t/=np.linalg.norm(t);down=np.cross(across,fd) if L else np.cross(fd,across)
                ax,a=(t,-.8*curl) if n[-1]=='1' else (ax,.75*curl)
            G[:,i]=G[:,p]@R.from_rotvec(ax*a).as_matrix()
def look_ahead(c,k):
    """pull head/neck towards the travel direction so the runner looks where they go"""
    b=c.b;c.G=c.G.copy();tgt=np.tile(R.from_euler('x',6,degrees=True).as_matrix(),(len(c.G),1,1))
    for n,w in(('Neck',k*.6),('Head',k)): i=b.bones.index(n);c.G[:,i]=smoothG(c.G[:,i],tgt,w)
    return c
def bake(c,curl=.5,fps=FPS,cyclic=False):
    b=c.b;G=c.G.copy();fingers(b,G,curl);n=len(G);P=c.P
    L=np.zeros((n,len(b.bones),4))
    for i,p in enumerate(b.parent):
        m=G[:,i] if p<0 else np.swapaxes(G[:,p],1,2)@G[:,i];q=R.from_matrix(m).as_quat()
        for f in range(1,n):
            if q[f]@q[f-1]<0: q[f]*=-1
        L[:,i]=q
    if cyclic: L=np.concatenate([L,L[:1]*np.sign((L[:1]*L[-1:]).sum(-1,keepdims=True))]);P=np.concatenate([P,P[:1]])
    T=(len(L)-1)*c.dt;m=max(2,round(T*fps)+1);t=np.linspace(0,len(L)-1,m);o=np.zeros((m,len(b.bones),4))
    a=np.floor(t).astype(int).clip(0,len(L)-2);w=(t-a)
    o=L[a]*(1-w)[:,None,None]+L[a+1]*w[:,None,None];o/=np.linalg.norm(o,axis=-1,keepdims=True)
    return np.linspace(0,T,m),o,P[a]*(1-w)[:,None]+P[a+1]*w[:,None]
def cut(c,a,b_):
    i,j=int(a/c.dt),int(b_/c.dt);o=Clip();o.G,o.P,o.dt,o.b=c.G[i:j].copy(),c.P[i:j].copy(),c.dt,c.b;return o
def join(a,b,ov=.25):
    """concatenate b after a: match hips xz+yaw then cross-fade"""
    f=lambda g:np.arctan2(*(g@[0,0,1])[[0,2]]);k=int(ov/a.dt)
    rot_y(b,f(a.G[-k,0])-f(b.G[0,0]));b.P[:,[0,2]]+=a.P[-k,[0,2]]-b.P[0,[0,2]]
    w=(.5-.5*np.cos(np.pi*np.arange(k)/k));o=Clip();o.dt,o.b=a.dt,a.b
    mid=np.stack([smoothG(a.G[len(a.G)-k+q][None],b.G[q][None],w[q])[0] for q in range(k)]);mp=a.P[-k:]*(1-w)[:,None]+b.P[:k]*w[:,None]
    o.G=np.concatenate([a.G[:-k],mid,b.G[k:]]);o.P=np.concatenate([a.P[:-k],mp,b.P[k:]]);return o
