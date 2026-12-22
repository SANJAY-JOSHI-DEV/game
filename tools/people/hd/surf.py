"""Pieces: one coarse quad cage that is refined twice - a little for the game mesh, a lot for the high-poly source.
Because both come from the same cage they share texture positions, so detail moves over exactly."""
import numpy as np
from mathutils import Vector
from cloth import split,normals,tree,relax
from garments import S,unit,noise
def splitc(c):
    """Per-corner data [faces,4,k] follows the split of its quads."""
    o=[]
    for k in range(4): a=c[:,k];b=(c[:,k]+c[:,(k+1)%4])/2;m=c.mean(1);d=(c[:,k]+c[:,(k+3)%4])/2;o.append(np.stack([a,b,m,d],1))
    return np.stack(o,1).reshape(-1,4,c.shape[2])
class Piece:
    """c: per corner u,v in metres, then local coordinates a,b (metres from the middle) and half sizes A,B."""
    def __init__(s,name,mat,q,f,c,fn,low=0,high=3,bind=None,dens=1.,sheet=1,share=None,opt=None,flip=False):
        s.name=name;s.mat=mat;s.q=np.asarray(q,float);s.f=np.asarray(f,int);s.c=np.asarray(c,float);s.fn=fn;s.low=low;s.high=high;s.bind=bind;s.dens=dens;s.sheet=sheet;s.share=share;s.opt=opt or {};s.rev=flip;s.solid=False;s.test=None;s.follow=s.rigid=None
        if flip: s.f=s.f[:,::-1];s.c=s.c[:,::-1]
    def level(s,k):
        q,f,c=s.q,s.f,s.c
        for _ in range(k): f2,q=split(f,q);c=splitc(c);f=f2
        return s.fn(q),f,c
def loc(u,v,a,b,A,B): return np.stack(np.broadcast_arrays(u,v,a,b,A,B),-1).astype(float)
class Path:
    """Smooth curve with a surface normal along it. P,N arrays; t runs 0..1 by length."""
    def __init__(s,P,N,closed=False,smooth=0,n=240):
        P=np.asarray(P,float);N=np.asarray(N,float)
        for _ in range(smooth):
            if closed: P=P*.5+(np.roll(P,1,0)+np.roll(P,-1,0))*.25;N=N*.5+(np.roll(N,1,0)+np.roll(N,-1,0))*.25
            else: P[1:-1]=P[1:-1]*.5+(P[:-2]+P[2:])*.25;N[1:-1]=N[1:-1]*.5+(N[:-2]+N[2:])*.25
        if closed: P=np.concatenate([P,P[:1]]);N=np.concatenate([N,N[:1]])
        l=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]);t=np.linspace(0,l[-1],n);s.len=l[-1];s.closed=closed;s.t=t/l[-1];s.P=np.stack([np.interp(t,l,P[:,i]) for i in range(3)],1);s.N=unit(np.stack([np.interp(t,l,N[:,i]) for i in range(3)],1));T=np.gradient(s.P,axis=0)
        if closed: T[0]=T[-1]=s.P[1]-s.P[-2]
        s.T=unit(T);s.S=unit(np.cross(s.T,s.N));s.N=np.cross(s.S,s.T)
    def at(s,t): t=np.clip(t,0,1) if not s.closed else np.mod(t,1.0000001);f=lambda a: np.stack([np.interp(t,s.t,a[:,i]) for i in range(3)],-1);return f(s.P),f(s.T),unit(f(s.S)),unit(f(s.N))
def spline(P,n=60,closed=False):
    P=np.asarray(P,float);m=len(P);o=[]
    for t in np.linspace(0,m if closed else m-1,n,endpoint=not closed):
        i=int(min(t,m-1-(0 if closed else 1)));f=t-i;g=lambda k:P[k%m] if closed else P[min(max(k,0),m-1)];a,b,c,d=g(i-1),g(i),g(i+1),g(i+2);o.append(.5*((2*b)+(c-a)*f+(2*a-5*b+4*c-d)*f*f+(3*b-a-3*c+d)*f**3))
    return np.array(o)
def ribbon(name,mat,path,w,th=.004,seg=16,disp=None,**k):
    """Flat strap: side, top, side. disp(along m, across -1..1) lifts it."""
    ac=np.array([[-1,0.],[-.97,1],[.97,1],[1,0]]);L=path.len;q=[];f=[];c=[];n=len(ac)
    m=seg if path.closed else seg+1
    for i in range(seg+1):
        for a in ac: q.append([i/seg,a[0],a[1]])
    vv=np.array([-w/2-th,-w/2,w/2,w/2+th])
    for i in range(seg):
        for j in range(n-1): f.append([i*n+j,i*n+j+1,(i+1)*n+j+1,(i+1)*n+j]);c.append([loc(L*(i+a)/seg,vv[j+b],L*((i+a)/seg-.5),vv[j+b],L/2,w/2) for a,b in((0,0),(0,1),(1,1),(1,0))])
    def fn(q):
        P,T,S_,N=path.at(q[:,0]);x=q[:,1];y=q[:,2];h=th*np.clip(y,0,1)**.6*(1-.35*np.abs(x)**8)
        if disp is not None: h=h+disp(q[:,0]*L,x)*y
        return P+S_*(x*w/2)[:,None]+N*h[:,None]
    return Piece(name,mat,q,f,c,fn,flip=True,**k)
def tube(name,mat,path,r,seg=16,n=6,squash=1.,disp=None,cap=False,**k):
    """Round cord; r number or function of t. disp(t, angle) in metres."""
    L=path.len;R=r if callable(r) else (lambda t: np.full_like(t,r));q=[];f=[];c=[];rm=float(np.mean(R(np.linspace(0,1,9))))
    ang=lambda j: 2*np.pi*j/n
    for i in range(seg+1):
        for j in range(n): q.append([i/seg,np.cos(ang(j)),np.sin(ang(j))])
    for i in range(seg):
        for j in range(n): j2=(j+1)%n;f.append([i*n+j,i*n+j2,(i+1)*n+j2,(i+1)*n+j]);c.append([loc(L*(i+a)/seg,ang(j+b)*rm,L*((i+a)/seg-.5),ang(j+b),L/2,rm) for a,b in((0,0),(0,1),(1,1),(1,0))])
    def fn(q):
        P,T,S_,N=path.at(q[:,0]);x,y=q[:,1],q[:,2];l=np.maximum(np.hypot(x,y),1e-9);x=x/l;y=y/l;rr=R(q[:,0]);
        if cap: e=np.minimum(q[:,0],1-q[:,0])*L;rr=rr*np.sqrt(np.clip(1-(1-np.clip(e/np.maximum(rr,1e-6),0,1))**2,1e-4,1))
        if disp is not None: rr=rr+disp(q[:,0],np.arctan2(y,x))
        return P+S_*(x*rr)[:,None]+N*(y*rr*squash)[:,None]
    p_=Piece(name,mat,q,f,c,fn,**k);p_.solid=True;return p_
def frame(p,n,up=(0,1,0)):
    """Columns right, up, out."""
    n=unit(np.asarray(n,float));u=np.asarray(up,float);u=unit(u-n*(u@n));return np.asarray(p,float),np.stack([np.cross(u,n),u,n],1)
def lathe(name,mat,at,prof,n=14,**k):
    """prof: radius, height (along the up axis), bottom to top. at: (origin, R)."""
    o,R=at;prof=np.asarray(prof,float);m=len(prof);l=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(prof,axis=0),axis=1))]);q=[];f=[];c=[];rm=prof[:,0].max();L=l[-1];ang=lambda j:2*np.pi*j/n
    for i in range(m):
        for j in range(n): q.append([l[i],np.cos(ang(j)),np.sin(ang(j))])
    for i in range(m-1):
        for j in range(n): j2=(j+1)%n;f.append([i*n+j,i*n+j2,(i+1)*n+j2,(i+1)*n+j]);c.append([loc(ang(j+b)*rm,l[i+a],l[i+a]-L/2,ang(j+b),L/2,rm) for a,b in((0,0),(0,1),(1,1),(1,0))])
    def fn(q):
        r=np.interp(q[:,0],l,prof[:,0]);h=np.interp(q[:,0],l,prof[:,1]);z=np.maximum(np.hypot(q[:,1],q[:,2]),1e-9);return o+np.stack([r*q[:,1]/z,h,r*q[:,2]/z],1)@R.T
    p_=Piece(name,mat,q,f,c,fn,flip=True,**k);p_.solid=True;return p_
def sbox(name,mat,at,size,n=(3,4,2),q_=8,puff=0.,disp=None,back=True,**k):
    """Soft box, size = right, up, out. puff bulges the sides like a filled bag. disp(p unit cube, face) in metres along the normal direction of the face."""
    o,R=at;h=np.array(size,float)/2;V={};f=[];c=[];N=n
    for ax in range(3):
        a,b=[(1,2),(0,2),(0,1)][ax]
        for sg in (0,N[ax]):
            if ax==2 and sg==0 and not back: continue
            for i in range(N[a]):
                for j in range(N[b]):
                    F=[];C=[]
                    for di,dj in ((0,0),(1,0),(1,1),(0,1)):
                        t=[0,0,0];t[ax]=sg;t[a]=i+di;t[b]=j+dj;F.append(V.setdefault(tuple(t),len(V)));x=(t[a]/N[a]*2-1)*h[a];y=(t[b]/N[b]*2-1)*h[b];C.append(loc(x,y,x,y,h[a],h[b]))
                    if (sg>0)==(ax==1): F=F[::-1];C=C[::-1]
                    f.append(F);c.append(C)
    q=np.array(list(V),float)/np.array(N)*2-1
    def fn(p):
        g=np.sign(p)*np.sin(np.abs(p)*np.pi/2)**.85;g=np.where(np.abs(p)>=1-1e-9,np.sign(p),g);r=(np.abs(g)**q_).sum(1)**(1/q_);v=g/r[:,None]
        w=v
        if puff: kk=np.cos(np.clip(v,-1,1)*np.pi/2*.94);w=v*(1+puff*np.stack([kk[:,1]*kk[:,2]*.5,kk[:,0]*kk[:,2]*.25,kk[:,0]*kk[:,1]],1))
        x=w*h
        if disp is not None: x=x+unit(v**7+1e-9)*disp(v)[:,None]
        return o+x@R.T
    p_=Piece(name,mat,q,f,c,fn,**k);p_.solid=True;return p_
def decal(name,mat,at,size,cast,n=(4,4),height=None,shape=None,lift=.0015,**k):
    """Patch that lies on the clothes: grid in the plane of `at`, dropped onto the surface. height(a,b) in metres over a,b = -1..1. shape(a,b) -> a,b warps the outline."""
    o,R=at;A,B_=size[0]/2,size[1]/2;q=[];f=[];c=[];m=n[1]+1;gr=lambda i,N:(i/N*2-1)
    for i in range(n[0]+1):
        for j in range(n[1]+1): q.append([gr(i,n[0]),gr(j,n[1])])
    for i in range(n[0]):
        for j in range(n[1]): f.append([i*m+j,(i+1)*m+j,(i+1)*m+j+1,i*m+j+1]);c.append([loc(gr(i+a,n[0])*A,gr(j+b,n[1])*B_,gr(i+a,n[0])*A,gr(j+b,n[1])*B_,A,B_) for a,b in((0,0),(1,0),(1,1),(0,1))])
    def fn(q):
        a,b=q[:,0],q[:,1];e=np.minimum(1-np.abs(a),(1-np.abs(b)));h=height(a,b) if height else np.full(len(a),.003);x,y=shape(a,b) if shape else (a,b);p=o+(np.stack([x*A,y*B_,np.zeros(len(a))],1))@R.T;p=cast(p,R[:,2]);rim=np.where(e<1e-6,-.003,0.);return p+R[:,2]*(lift+np.where(e<1e-6,0,h)+rim)[:,None]
    return Piece(name,mat,q,f,c,fn,**k)
def rounded(r=.25):
    """Outline warp: square to rounded rectangle."""
    def fn(a,b):
        m=np.maximum(np.abs(a),np.abs(b));n=2/r;l=(np.abs(a)**n+np.abs(b)**n)**(1/n);s=np.where(l>1e-6,m/np.maximum(l,1e-6),1);return a*s,b*s
    return fn
class Skin:
    """A finished piece of clothing that other pieces can lie on."""
    def __init__(s,parts):
        """parts: list of v,f,W"""
        o=0;V=[];F=[];W=[]
        for v,f,w in parts: V.append(v);F.append(f+o);W.append(w);o+=len(v)
        s.v=np.concatenate(V);s.f=np.concatenate(F);s.W=np.concatenate(W);s.t=tree(s.v,s.f)
        from scipy.spatial import cKDTree
        s.kd=cKDTree(s.v)
    def ray(s,o,d):
        h=s.t.ray_cast(Vector(o),Vector(d));return (np.array(h[0]),np.array(h[1])) if h[0] is not None else (None,None)
    def cast(s,p,n,reach=.12,near=.06):
        """Drops points onto the surface along -n; points that miss follow their neighbours."""
        r=np.full(len(p),np.nan)
        for i,q in enumerate(p):
            h=s.t.ray_cast(Vector(q+n*reach),Vector(-n),reach*2)
            if h[0] is not None: r[i]=reach-h[3]
        m=np.nanmedian(r) if np.isfinite(r).any() else 0.;r=np.where(np.isfinite(r)&(np.abs(r-m)<near),r,m);return p+n*r[:,None]
    def around(s,th,y,c=(0,0),R=.8):
        """Surface at angle th (0 front, + the person's left) and height y, seen from outside."""
        d=np.array([np.sin(th),0,np.cos(th)]);o=np.array([c[0],y,c[1]])+d*R;p,n=s.ray(o,-d)
        if p is None: return None,None
        return p,(n if n@d>0 else -n)
    def weights(s,p,k=6): d,i=s.kd.query(p,k);w=1/np.maximum(d,1e-4)**2;w/=w.sum(-1,keepdims=True);return (s.W[i]*w[...,None]).sum(-2)
    def outer(s,P,N,closed=False,reach=.03):
        """Lifts a smoothed line so that it never dips below the surface."""
        P=P.copy();up=np.zeros(len(P))
        for i,(p,n) in enumerate(zip(P,N)):
            h=s.t.ray_cast(Vector(p+n*reach),Vector(-n),reach)
            if h[0] is not None: up[i]=reach-h[3]
        for _ in range(3): up=np.maximum(up,np.maximum(np.roll(up,1),np.roll(up,-1))*.85) if closed else np.maximum(up,np.concatenate([[0],up[:-1]])*.85)
        for _ in range(2): u2=(np.roll(up,1)+up*2+np.roll(up,-1))/4;up=np.maximum(up,u2)
        return P+N*up[:,None]
class Cloth(Piece):
    """A simulated garment: levels up to the simulated one come straight from it, finer ones are smooth refinements."""
    def __init__(s,name,mat,g,c0,uvsrc,low=1,high=3,crease=None,**k):
        s.g=g;Piece.__init__(s,name,mat,np.zeros((g['fs'][0].max()+1,1)),g['fs'][0],c0,None,low=low,high=high,**k);s.crease=crease;s.sim=len(g['fs'])-1
    def level(s,k):
        g=s.g;c=s.c
        for _ in range(k): c=splitc(c)
        if k<=s.sim: v=relax(g['v'],g['fs'][-1],3 if k<2 else 0,.5) if k<s.sim else g['v'];return v[:g['fs'][k].max()+1],g['fs'][k],c
        f=g['fs'][-1];v=g['v']
        for _ in range(k-s.sim): f,v=split(f,v,True)
        if s.crease is not None: v=v+normals(v,f)*s.crease(s.attr('P0',k))[:,None]
        return v,f,c
    def attr(s,n,k):
        a=s.g[n];f=s.g['fs'][-1]
        if k<=s.sim: return a[:s.g['fs'][k].max()+1]
        for _ in range(k-s.sim): f,a=split(f,a)
        return a
def unwrap(v,f,fuv,uv):
    """Flattens a garment along the seams of an existing layout; result in metres."""
    import bpy;from see import reset,obj,quiet
    reset();o=obj('u',v,f,uv,fuv);bpy.context.view_layer.objects.active=o;o.select_set(True);quiet(bpy.ops.object.mode_set,mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.select_all(action='SELECT');bpy.ops.uv.seams_from_islands();bpy.ops.uv.unwrap(method='ANGLE_BASED',margin=.01);quiet(bpy.ops.object.mode_set,mode='OBJECT')
    u=np.zeros(len(o.data.loops)*2,np.float32);o.data.uv_layers[0].data.foreach_get('uv',u);u=u.reshape(-1,4,2).astype(float)
    # islands to true size
    from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components
    k=np.round(np.concatenate([f[...,None],u*4096],-1)).astype(np.int64).reshape(-1,3);_,i=np.unique(k,axis=0,return_inverse=True);i=i.reshape(-1,4);n=i.max()+1;e=np.concatenate([i[:,[0,1]],i[:,[1,2]],i[:,[2,3]]]);l=connected_components(coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(n,n)),directed=False)[1][i[:,0]]
    a3=np.linalg.norm(np.cross(v[f[:,2]]-v[f[:,0]],v[f[:,3]]-v[f[:,1]]),axis=1)/2;d=lambda a,b:a[:,0]*b[:,1]-a[:,1]*b[:,0];a2=np.abs(d(u[:,2]-u[:,0],u[:,3]-u[:,1]))/2
    for j in np.unique(l): m=l==j;u[m]*=np.sqrt(a3[m].sum()/max(a2[m].sum(),1e-12))
    return u
