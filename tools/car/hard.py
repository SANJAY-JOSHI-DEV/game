"""Hard-surface modelling with plain arrays: bevelled panels on curved shells, rounded boxes, tubes, turned parts.
Y up, Z forward, X to the car's left, metres. Every part is a dict v (n,3), f (m,3), col, rough, metal, kind."""
import numpy as np
from scipy.spatial import Delaunay
unit=lambda a: a/np.maximum(np.linalg.norm(a,axis=-1,keepdims=True),1e-12)
Q=[0]   # detail level: 0 near, 1 middle, 2 far
class Mat:
    def __init__(s,col,rough=.5,metal=0.,kind=0): s.col=np.array(col,float);s.rough=rough;s.metal=metal;s.kind=kind
def part(v,f,m,n=None): return dict(v=np.asarray(v,float),f=np.asarray(f,int).reshape(-1,3),m=m)
def rp(pts,seg=5):
    """Closed polygon from (x, y, corner radius)."""
    o=[];n=len(pts);seg=[4,2,1][Q[0]]
    for i in range(n):
        p=np.array(pts[i][:2],float);r=pts[i][2] if len(pts[i])>2 else 0;a=np.array(pts[i-1][:2],float);b=np.array(pts[(i+1)%n][:2],float)
        if r<=0: o.append(p);continue
        u=unit(a-p);w=unit(b-p);c=np.clip(u@w,-1,1);t=r/np.tan(np.arccos(c)/2);t=min(t,.49*np.linalg.norm(a-p),.49*np.linalg.norm(b-p));A=p+u*t;C=p+w*t
        for k in np.linspace(0,1,seg+1): o.append((1-k)**2*A+2*k*(1-k)*p+k*k*C)
    return np.array(o)
def fine(P,h):
    o=[]
    for i in range(len(P)):
        a,b=P[i],P[(i+1)%len(P)];n=max(1,int(np.ceil(np.linalg.norm(b-a)/h)));o+=[a+(b-a)*k/n for k in range(n)]
    return np.array(o)
def area(P): x,y=P.T;return .5*np.sum(x*np.roll(y,-1)-np.roll(x,-1)*y)
def inside(P,q):
    r=np.zeros(len(q),bool);a=P;b=np.roll(P,-1,0)
    for (x0,y0),(x1,y1) in zip(a,b):
        if y0==y1: continue
        c=(y0>q[:,1])!=(y1>q[:,1]);r^=c&(q[:,0]<(x1-x0)*(q[:,1]-y0)/(y1-y0)+x0)
    return r
def inset(P,d):
    """Moves a counter-clockwise loop inwards by d."""
    e=unit(np.roll(P,-1,0)-P);n=np.stack([-e[:,1],e[:,0]],1);m=np.roll(n,1,0);b=n+m;b/=np.maximum((b*n).sum(1,keepdims=True),.35)*1.0;return P+b*d
def frame(F,q,e=1e-3):
    p=F(q);du=(F(q+[e,0])-F(q-[e,0]))/(2*e);dv=(F(q+[0,e])-F(q-[0,e]))/(2*e);return p,unit(np.cross(du,dv))
def plate(P,F,m,r=.007,d=.02,h=.10,grid=.16,holes=(),us=None,vs=None,flip=False,seg=2,back=False,pts=None):
    """A sheet-metal panel: outline P in the shell's own coordinates, shell F(q)->xyz, rounded edge r, edge depth d."""
    s=-1 if flip else 1;q_=Q[0];h*=[1.1,2.2,5][q_];grid*=[1.1,2,4][q_];seg=[2,1,0][q_];us=us if us is None or q_==0 else us[::[1,2,6][q_]];vs=vs if vs is None or q_==0 else vs[::[1,3,12][q_]];loops=[fine(P if area(P)>0 else P[::-1],h)]+[fine(H if area(H)<0 else H[::-1],h) for H in holes];V=[];FF=[];ins=[];off=0
    for L in loops:
        rings=[];a=np.linspace(0,np.pi/2,seg+1);prof=[(0,-d)]+([(r*(1-np.cos(t)),-r*(1-np.sin(t))) for t in a] if seg else [(0,0)]);r=r if seg else 0;n=len(L)
        for i,o in prof: q=inset(L,i);p,N=frame(F,q);rings.append(p+N*o*s)
        k=len(rings);V.append(np.concatenate(rings));j=np.arange(n);jn=(j+1)%n
        for t in range(k-1): A=off+t*n+j;B=off+t*n+jn;C=A+n;D=B+n;FF.append(np.concatenate([np.stack([A,B,D],1),np.stack([A,D,C],1)]))
        ins.append((inset(L,r),off+(k-1)*n));off+=k*n
    lo=loops[0].min(0);hi=loops[0].max(0);U=np.arange(lo[0]+grid/2,hi[0],grid) if us is None else np.asarray(us);W=np.arange(lo[1]+grid/2,hi[1],grid) if vs is None else np.asarray(vs);g=np.stack(np.meshgrid(U,W),-1).reshape(-1,2) if pts is None else np.asarray(pts,float);O=ins[0][0]
    ok=inside(inset(O,.012),g) if len(g) else np.zeros(0,bool)
    for H,_ in ins[1:]: ok&=~inside(H[::-1],g)
    for L,_ in ins:
        if len(g): ok&=np.min(np.linalg.norm(g[:,None]-L[None],axis=2),1)>.22*min(grid,h)*(1 if pts is None else .5)
    g=g[ok] if len(g) else np.zeros((0,2));q=np.concatenate([i[0] for i in ins]+[g]);T=Delaunay(q).simplices;c=q[T].mean(1);k=inside(O,c)
    for H,_ in ins[1:]: k&=~inside(H[::-1],c)
    T=T[k];ar=(q[T[:,1]]-q[T[:,0]]);br=(q[T[:,2]]-q[T[:,0]]);z=ar[:,0]*br[:,1]-ar[:,1]*br[:,0];T=T[np.abs(z)>1e-9];z=z[np.abs(z)>1e-9];T[z<0]=T[z<0][:,::-1]
    ix=np.concatenate([np.arange(len(i[0]))+i[1] for i in ins]+[np.arange(len(g))+off]);V.append(F(g) if len(g) else np.zeros((0,3)));f=np.concatenate(FF+[ix[T]]);v=np.concatenate(V)
    if flip: f=f[:,::-1]
    if back: p=part(v,f,m);b=F(q)-frame(F,q)[1]*d*s;t=T if flip else T[:,::-1];return [p,part(b,t,m)]
    return part(v,f,m)
def box(c,size,m,r=.01,R=None,seg=1,taper=None):
    big=max(size);seg=[2 if big>.3 and r>.02 else seg,1 if big>.25 and seg else 0,0][Q[0]];r=r if seg else 0
    h=np.array(size,float)/2;r=min(r,h.min()*.98);a=np.linspace(0,1,seg+1);o=[]
    ax=[np.unique(np.concatenate([-H+r*a,H-r*a])) for H in h];V=[];F=[];n=0
    for k in range(3):
        i,j=(k+1)%3,(k+2)%3
        for sg in(-1,1):
            A,B=np.meshgrid(ax[i],ax[j],indexing='ij');q=np.zeros(A.shape+(3,));q[...,i]=A;q[...,j]=B;q[...,k]=sg*h[k];na,nb=A.shape;I=np.arange(na*nb).reshape(na,nb)+n;f=np.concatenate([np.stack([I[:-1,:-1],I[1:,:-1],I[1:,1:]],-1).reshape(-1,3),np.stack([I[:-1,:-1],I[1:,1:],I[:-1,1:]],-1).reshape(-1,3)]);F.append(f if sg>0 else f[:,::-1]);V.append(q.reshape(-1,3));n+=na*nb
    v=np.concatenate(V);k=np.clip(v,-h+r,h-r);v=k+unit(v-k)*r*(np.linalg.norm(v-k,axis=1,keepdims=True)>1e-9) if r else v
    if taper is not None: v=taper(v)
    if R is not None: v=v@np.asarray(R).T
    return part(v+np.array(c,float),np.concatenate(F),m)
def rot(axis,deg):
    a=np.deg2rad(deg);c,s=np.cos(a),np.sin(a);return np.array({'x':[[1,0,0],[0,c,-s],[0,s,c]],'y':[[c,0,s],[0,1,0],[-s,0,c]],'z':[[c,-s,0],[s,c,0],[0,0,1]]}[axis])
def bend(P,r,seg=4):
    seg=[4,2,1][Q[0]]
    """Open path with rounded corners."""
    P=[np.array(p,float) for p in P];o=[P[0]]
    for a,p,b in zip(P,P[1:],P[2:]):
        t=min(r,.45*np.linalg.norm(a-p),.45*np.linalg.norm(b-p));A=p+unit(a-p)*t;C=p+unit(b-p)*t;o+=[(1-k)**2*A+2*k*(1-k)*p+k*k*C for k in np.linspace(0,1,seg+1)]
    return np.array(o+[P[-1]])
def tube(P,r,m,n=10,closed=False,cap=True,prof=None,up=None):
    n=max([5,4,3][Q[0]],int(np.ceil(n*[.9,.6,.4][Q[0]])));k=[1,2,4][Q[0]] if closed else 1;P=np.array(P,float)[::k];T=np.gradient(P,axis=0) if not closed else np.roll(P,-1,0)-np.roll(P,1,0);T=unit(T);N=np.zeros_like(P);u=np.array(up if up is not None else ([0,1,0] if abs(T[0][1])<.9 else [1,0,0]),float)
    for i in range(len(P)): u=u-(u@T[i])*T[i];u=unit(u);N[i]=u
    B=np.cross(T,N);a=np.arange(n)*2*np.pi/n;C=np.stack([np.cos(a),np.sin(a)],1)*np.array(r) if prof is None else np.asarray(prof,float);n=len(C);v=(P[:,None]+N[:,None]*C[None,:,:1]+B[:,None]*C[None,:,1:]).reshape(-1,3);k=len(P);f=[]
    for i in range(k if closed else k-1):
        j=(i+1)%k;q=np.arange(n);w=(q+1)%n;f+=[np.stack([i*n+q,j*n+q,j*n+w],1),np.stack([i*n+q,j*n+w,i*n+w],1)]
    f=np.concatenate(f)[:,::-1]
    if cap and not closed:
        v=np.concatenate([v,P[[0,-1]]]);q=np.arange(n);w=(q+1)%n;f=np.concatenate([f,np.stack([np.full(n,k*n),q,w],1)[:,::-1],np.stack([np.full(n,k*n+1),(k-1)*n+w,(k-1)*n+q],1)[:,::-1]])
    p=part(v,f,m);return fix(p)
def fix(p):
    """Closed parts: make the faces look outwards."""
    v,f=p['v'],p['f'];c=v.mean(0);a,b,d=(v[f[:,i]]-c for i in range(3))
    if (np.cross(a,b)*d).sum()<0: p['f']=f[:,::-1]
    return p
def lathe(prof,m,n=32,axis='x',c=(0,0,0),arc=None):
    """Turned part: prof = [(radius, along axis)], outside on the left of the direction of travel."""
    n=max([6,5,4][Q[0]],int(n*[1,.6,.3][Q[0]]));p=np.array(prof,float);a=np.linspace(0,2*np.pi,n,endpoint=False);k=len(p);R=p[:,0][:,None];v=np.stack([np.broadcast_to(p[:,1][:,None],(k,n)),R*np.cos(a),R*np.sin(a)],-1).reshape(-1,3);q=np.arange(n);w=(q+1)%n;f=np.concatenate([np.concatenate([np.stack([i*n+q,(i+1)*n+q,(i+1)*n+w],1),np.stack([i*n+q,(i+1)*n+w,i*n+w],1)]) for i in range(k-1)])
    M={'x':np.eye(3),'y':np.array([[0,1,0],[1,0,0],[0,0,-1]]).T,'z':np.array([[0,0,-1],[0,1,0],[1,0,0]])}[axis];return part(v@M.T+np.array(c,float),f,m)
def move(p,t=(0,0,0),R=None):
    if isinstance(p,list): return [move(q,t,R) for q in p]
    v=p['v'] if R is None else p['v']@np.asarray(R).T;return {**p,'v':v+np.array(t,float)}
def mirror(p):
    if isinstance(p,list): return [mirror(q) for q in p]
    return {**p,'v':p['v']*[-1,1,1],'f':p['f'][:,::-1]}
def flat(L):
    o=[]
    for p in L: o+=flat(p) if isinstance(p,list) else [p]
    return o
def merge(L):
    L=flat(L);n=0;V=[];F=[];C=[];D=[]
    for p in L: k=len(p['v']);m=p['m'];V.append(p['v']);F.append(p['f']+n);n+=k;C.append(np.tile(m.col,(k,1)));D.append(np.tile([m.rough,m.metal,m.kind,1.],(k,1)))
    return dict(v=np.concatenate(V),f=np.concatenate(F),c=np.concatenate(C),d=np.concatenate(D))
def shade(M,deg=38):
    """Per-corner normals, smooth below the angle; corners that agree are shared again. Returns v, n, c, d, f."""
    v,f=M['v'],M['f'];key=np.unique(np.round(v,5),axis=0,return_inverse=True)[1].ravel();e=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]);A=np.linalg.norm(e,axis=1);ok=A>1e-12;f=f[ok];e=e[ok];u=unit(e);co=key[f].ravel();fi=np.repeat(np.arange(len(f)),3);o=np.argsort(co,kind='stable');s=np.flatnonzero(np.r_[True,np.diff(co[o])>0,True]);N=np.zeros((len(co),3));cs=np.cos(np.deg2rad(deg))
    for a,b in zip(s[:-1],s[1:]): i=o[a:b];g=u[fi[i]];N[i]=((g@g.T)>cs).astype(float)@e[fi[i]]
    N=unit(N);c=f.ravel();full=np.concatenate([np.round(v[c],5),np.round(N,2),M['c'][c],M['d'][c]],1);_,ix,inv=np.unique(full,axis=0,return_index=True,return_inverse=True);inv=inv.ravel();return v[c][ix],N[ix],M['c'][c][ix],M['d'][c][ix],inv.reshape(-1,3)
