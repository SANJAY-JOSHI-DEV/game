"""Hand-modelled equipment, fitted to a dressed body and baked to one texture tile.
Blender space: X = the person's left, -Y = front, Z up, metres."""
import bpy,math,numpy as np,random
from mathutils import Vector,Matrix
from mathutils.bvhtree import BVHTree
B=lambda p:np.stack([p[...,0],-p[...,2],p[...,1]],-1)      # game -> Blender
Y=lambda p:np.stack([p[...,0],p[...,2],-p[...,1]],-1)      # Blender -> game
rot=lambda x=0,y=0,z=0:np.array((Matrix.Rotation(z,3,'Z')@Matrix.Rotation(y,3,'Y')@Matrix.Rotation(x,3,'X')))
def sbox(w,d,h,n=(4,3,5),q=7,puff=0.):
    """Soft box: a cube surface pulled towards a superellipsoid, optionally bulging like a filled bag."""
    V={};F=[];nx,ny,nz=n;N=(nx,ny,nz)
    def vid(i): return V.setdefault(i,len(V))
    for ax in range(3):
        a,b=[k for k in range(3) if k!=ax]
        for s in (0,N[ax]):
            for i in range(N[a]):
                for j in range(N[b]):
                    c=[]
                    for di,dj in ((0,0),(1,0),(1,1),(0,1)): t=[0,0,0];t[ax]=s;t[a]=i+di;t[b]=j+dj;c.append(vid(tuple(t)))
                    if (s>0)==(ax==1): c=c[::-1]
                    F.append(c)
    p=np.array(list(V),float)/np.array(N)*2-1;g=np.sign(p)*np.sin(np.abs(p)*np.pi/2)**.8*1.0;g=np.where(np.abs(p)>=1,np.sign(p),g);r=(np.abs(g)**q).sum(1)**(1/q);v=g/r[:,None]
    if puff: k=np.cos(v*np.pi/2*.92);v=v*(1+puff*np.stack([k[:,1]*k[:,2],k[:,0]*k[:,2],k[:,0]*k[:,1]*.4],1))
    return v*np.array([w,d,h])/2,F
def frames(P,closed=False):
    P=np.asarray(P,float);T=(np.roll(P,-1,0)-np.roll(P,1,0)) if closed else np.gradient(P,axis=0);return T/np.maximum(np.linalg.norm(T,axis=1,keepdims=True),1e-9)
def tube(P,r,n=6,closed=False,cap=True,squash=None):
    """Round cord along a path. r may vary."""
    P=np.asarray(P,float);T=frames(P,closed);r=np.broadcast_to(r,(len(P),));u=np.cross(T[0],[0,0,1.]);u=u if np.linalg.norm(u)>.1 else np.cross(T[0],[1.,0,0]);u/=np.linalg.norm(u);v=[];F=[]
    for i in range(len(P)):
        u=u-T[i]*(u@T[i]);u/=np.linalg.norm(u);w=np.cross(T[i],u)
        for k in range(n): a=2*np.pi*k/n;v.append(P[i]+r[i]*(np.cos(a)*u+np.sin(a)*w))
    m=len(P)
    for i in range(m if closed else m-1):
        for k in range(n): a,b=i*n+k,i*n+(k+1)%n;c,d=((i+1)%m)*n+(k+1)%n,((i+1)%m)*n+k;F.append([a,b,c,d])
    if cap and not closed: F+=[list(range(n))[::-1],[(m-1)*n+k for k in range(n)]]
    return np.array(v),F
def ribbon(P,N,w,t,closed=False):
    """Flat strap along a path, lying on normals N."""
    P=np.asarray(P,float);N=np.asarray(N,float);T=frames(P,closed);S=np.cross(T,N);S/=np.linalg.norm(S,axis=1,keepdims=True);N=np.cross(S,T);w=np.broadcast_to(w,(len(P),))[:,None];o=[P-S*w/2,P-S*w*.42+N*t,P+S*w*.42+N*t,P+S*w/2];v=np.stack(o,1).reshape(-1,3);F=[];m=len(P)
    for i in range(m if closed else m-1):
        j=(i+1)%m
        for k in range(3): F.append([i*4+k,j*4+k,j*4+k+1,i*4+k+1][::-1])
    return v,F
def lathe(prof,n=12):
    """prof: (radius, height) pairs from bottom to top."""
    v=[];F=[]
    for r,h in prof:
        for k in range(n): a=2*np.pi*k/n;v.append((r*np.cos(a),r*np.sin(a),h))
    for i in range(len(prof)-1):
        for k in range(n): F.append([i*n+k,i*n+(k+1)%n,(i+1)*n+(k+1)%n,(i+1)*n+k])
    F+=[list(range(n))[::-1],[(len(prof)-1)*n+k for k in range(n)]];return np.array(v,float),F
def grid(f,nu,nv,cu=False):
    v=np.array([f(i/nu,j/nv) for i in range(nu+(0 if cu else 1)) for j in range(nv+1)]);F=[];m=nu if cu else nu+1
    for i in range(nu):
        for j in range(nv): a,b=i*(nv+1)+j,((i+1)%m)*(nv+1)+j;F.append([a,b,b+1,a+1])
    return v,F
def spline(P,n,closed=False):
    P=np.asarray(P,float);m=len(P);o=[]
    for t in np.linspace(0,m if closed else m-1,n,endpoint=not closed):
        i=int(min(t,m-1-(0 if closed else 1)));f=t-i;g=lambda k:P[k%m] if closed else P[min(max(k,0),m-1)];a,b,c,d=g(i-1),g(i),g(i+1),g(i+2);o.append(.5*((2*b)+(c-a)*f+(2*a-5*b+4*c-d)*f*f+(3*b-a-3*c+d)*f**3))
    return np.array(o)
class Kit:
    def __init__(s,part,bones,seed=1):
        """part: dressed body (corner arrays in game space) with full bone weights."""
        s.v=B(part.p).reshape(-1,3);s.w=part.w.reshape(-1,part.w.shape[-1]);s.bones=bones;s.items=[];s.rnd=random.Random(seed);s.F=np.arange(len(s.v)).reshape(-1,3);limb=[i for i,b in enumerate(bones) if any(k in b for k in ('UpperArm','Forearm','Hand','Finger'))];cw=s.w[:,limb].sum(1).reshape(-1,3).mean(1);s.torso=s._bvh(cw<.45);s.all=s._bvh(cw<9)
        s.cx=s.v[s.F].mean(1);s.cw=cw;from scipy.spatial import cKDTree
        s.kd=cKDTree(s.v)
    def _bvh(s,m): f=s.F[m];return BVHTree.FromPolygons(s.v.tolist(),f.tolist())
    def leg(s,side): x=s.cx[:,0]*(1 if side=='L' else -1);return s._bvh((x>0)&(s.cx[:,2]<.93)&(s.cw<.45))
    def cast(s,o,d,t=None): 
        h=(t or s.torso).ray_cast(Vector(o),Vector(d).normalized());return (np.array(h[0]),np.array(h[1])) if h[0] is not None else (None,None)
    def add(s,m,mat,bind='skin',at=None,R=None,scale=None):
        v,F=m;v=np.array(v,float)
        if scale is not None: v=v*scale
        if R is not None: v=v@np.asarray(R).T
        if at is not None: v=v+np.asarray(at)
        s.items.append((v,F,mat,bind));return v
    def around(s,th,z,lift=.004,c=(0,0),t=None,R=.7):
        """Surface point at angle th (0 = front, + = the person's left) and height z."""
        d=np.array([np.sin(th),-np.cos(th),0]);o=np.array([c[0],c[1],z])+d*R;p,n=s.cast(o,-d,t)
        if p is None: return None,None
        n=n if n@d>0 else -n;return p+n*lift,n
    def strap(s,pts,w,mat,n=20,t=.004,closed=False,bind='skin',c=(0,0),lift=.003,tree=None,smooth=3):
        """Strap through (angle, height) stations laid on the clothes."""
        Q=spline(pts,n,closed);P=[];N=[]
        for th,z in Q:
            p,m=s.around(th,z,0,c,tree)
            if p is None: continue
            P.append(p);N.append(m)
        P=np.array(P);N=np.array(N);O=P.copy()
        for _ in range(smooth):
            if closed: P=P*.5+(np.roll(P,1,0)+np.roll(P,-1,0))*.25;N=N*.5+(np.roll(N,1,0)+np.roll(N,-1,0))*.25
            else: P[1:-1]=P[1:-1]*.5+(P[:-2]+P[2:])*.25;N[1:-1]=N[1:-1]*.5+(N[:-2]+N[2:])*.25
        N/=np.linalg.norm(N,axis=1,keepdims=True);d=np.maximum(((O-P)*N).sum(1),0);d=np.maximum(d,np.maximum(np.roll(d,1),np.roll(d,-1))*.8);P=P+N*(d+lift)[:,None];s.add(ribbon(P,N,w,t,closed),mat,bind);return P,N
    def over(s,x,y0,z0,a0,a1,w,mat,n=16,t=.006,lift=.004,sway=0):
        """Shoulder strap: goes over the shoulder in a vertical plane; angles from the back (0) over the top (90) to the front (180)."""
        P=[];N=[]
        for i,a in enumerate(np.linspace(np.radians(a0),np.radians(a1),n)):
            f=i/(n-1);xx=x+sway*np.sin(f*np.pi)*np.sign(x);d=np.array([0,np.cos(a),np.sin(a)]);p,m=s.cast(np.array([xx,y0,z0])+d*.7,-d)
            if p is None: continue
            P.append(p);N.append(m if m@d>0 else -m)
        P=np.array(P);N=np.array(N);O=P.copy()
        for _ in range(4): P[1:-1]=P[1:-1]*.5+(P[:-2]+P[2:])*.25;N[1:-1]=N[1:-1]*.5+(N[:-2]+N[2:])*.25
        N/=np.linalg.norm(N,axis=1,keepdims=True);d=np.maximum(((O-P)*N).sum(1),0);P=P+N*(d+lift)[:,None];s.add(ribbon(P,N,w,t),mat);return P,N
    def sling(s,pts,w,mat,c=(0,.02,1.2),n=40,t=.005,lift=.004,closed=False):
        """Strap that may pass over a shoulder: laid on the clothes by looking at them from outside, towards c."""
        c=np.array(c);D=np.array([(np.array(p)-c)/np.linalg.norm(np.array(p)-c) for p in pts]);P=[];Nn=[]
        for d in spline(D,n,closed):
            d=d/np.linalg.norm(d);p,m=s.cast(c+d*.75,-d)
            if p is not None: P.append(p);Nn.append(m if m@d>0 else -m)
        P=np.array(P);Nn=np.array(Nn);r=np.linalg.norm(P-c,axis=1);ok=np.array([abs(r[i]-np.median(r[max(0,i-4):i+5]))<.045 for i in range(len(r))]);P=P[ok];Nn=Nn[ok];O=P.copy()
        for _ in range(5): P[1:-1]=P[1:-1]*.5+(P[:-2]+P[2:])*.25;Nn[1:-1]=Nn[1:-1]*.5+(Nn[:-2]+Nn[2:])*.25
        Nn/=np.linalg.norm(Nn,axis=1,keepdims=True);d=np.maximum(((O-P)*Nn).sum(1),0);d=np.maximum(d,np.maximum(np.roll(d,1),np.roll(d,-1))*.8);P=P+Nn*(d+lift)[:,None];s.add(ribbon(P,Nn,w,t),mat,'skin');return P,Nn
    # ---- gear pieces
    def buckle(s,p,n,up,w,h,mat='metal',bind='skin',t=.004):
        n=np.asarray(n)/np.linalg.norm(n);u=np.asarray(up,float);u=u-n*(u@n);u/=np.linalg.norm(u);r=np.cross(u,n);q=[(-w/2,-h/2),(-w/2,h/2),(w/2,h/2),(w/2,-h/2)];P=[p+r*a+u*b+n*t for a,b in spline(q,8,True)*np.array([1.05,1.05])];s.add(tube(P,.0028,4,True),mat,bind);s.add(tube([p-u*h*.45+n*t*1.2,p+u*h*.45+n*t*1.4],.002,4),mat,bind)
    def pouch(s,p,n,w,h,d,mat,trim,bind,flap=.45,strap=True,metal='metal'):
        n=np.asarray(n,float);n[2]*=.3;n/=np.linalg.norm(n);r=np.cross([0,0,1.],n)*1.;r/=np.linalg.norm(r);u=np.cross(n,r);R=np.stack([r,-n,u],1);c=p+n*(d/2)
        s.add(sbox(w,d,h,(3,2,3),6,.10),mat,bind,c,R);s.add(sbox(w*1.07,d*1.12,h*flap,(3,2,2),7,.05),trim,bind,c+u*h*(.5-flap/2+.03)+n*.002,R)
        if strap: s.add(sbox(w*.2,.004,h*.62,(1,1,2),9),trim,bind,c+n*(d*.58+.003)+u*h*.08,R);s.add(sbox(w*.26,.006,h*.13,(1,1,1),9),metal,bind,c+n*(d*.6+.004)-u*h*.10,R)
    def belt(s,z,w,mat,metal='metal',n=30,tilt=.0,c=(0,.01)):
        P,N=s.strap([(a,z+tilt*np.cos(a)) for a in np.linspace(0,2*np.pi,8,endpoint=False)],w,mat,n,.005,True,c=c,lift=.004);i=int(np.argmin(P[:,1]+abs(P[:,0])));s.buckle(P[i],N[i],[0,0,1],w*1.25,w*1.15,metal,t=.006);return P,N
    def skirt(s,z0,z1,mat,lift=-.012,c=(0,.01),n=22,rows=3):
        """Hem of an inner shirt between trousers (height z0) and jacket (z1), just under both."""
        A=np.linspace(0,2*np.pi,n,endpoint=False);R=[]
        for z in (z0,z1):
            q=[s.around(a,z,lift,c)[0] for a in A];g=[np.linalg.norm(v[:2]-c) for v in q if v is not None];m=np.median(g);r=np.array([np.linalg.norm(v[:2]-c) if v is not None and abs(np.linalg.norm(v[:2]-c)-m)<.06 else np.nan for v in q]);ok=~np.isnan(r);r=np.interp(np.arange(n),np.arange(n)[ok],r[ok],period=n);r=np.minimum(r,np.minimum(np.roll(r,1),np.roll(r,-1))+.006);R.append((np.roll(r,1)+np.roll(r,-1)+2*r)/4)
        def f(u,v): i=int(round(u*n))%n;r=R[0][i]*(1-v)+R[1][i]*v+.004*np.sin(i*2.7+v*5);return (c[0]+np.sin(A[i])*r,c[1]-np.cos(A[i])*r,z0+(z1-z0)*v)
        s.add(grid(f,n,rows,True),mat,'skin')
    def roll(s,a,b,r,mat,trim,bind,metal='metal',n=14):
        a=np.asarray(a,float);b=np.asarray(b,float);d=b-a;t=np.array([0,.02,.05,.5,.95,.98,1]);rr=r*np.array([.86,.97,1,1.02,1,.97,.86]);s.add(tube([a+d*k for k in t],rr,n),mat,bind);e=d/np.linalg.norm(d)
        for k in (0,1):  # rolled layers visible at the ends
            q=a if k==0 else b;o=-e if k==0 else e;u=np.cross(e,[0,0,1.]);v=np.cross(e,u);P=[q+o*.002+(u*np.cos(x)+v*np.sin(x))*(r*(.12+.72*x/15.7)) for x in np.linspace(0,15.7,26)];s.add(tube(P,.0055,3),trim,bind)
        for k in (.2,.8):
            q=a+d*k;u=np.cross(e,[0,0,1.]);v=np.cross(e,u);P=np.array([q+(u*np.cos(x)+v*np.sin(x))*(r*1.03) for x in np.linspace(0,2*np.pi,n,endpoint=False)]);N=(P-q)/np.linalg.norm(P-q,axis=1,keepdims=True);s.add(ribbon(P,N,.026,.004,True),trim,bind);i=int(np.argmax(P[:,1]));s.buckle(P[i],N[i],e,.03,.03,metal,bind)
    def rope(s,c,rx,rz,n,mat,bind,loops=4,r=.0085,yaw=0):
        Rz=rot(0,0,yaw);rn=s.rnd
        for k in range(loops):
            j=[rn.uniform(-1,1) for _ in range(4)];P=[]
            for a in np.linspace(0,2*np.pi,n,endpoint=False): P.append([ (rx+j[0]*.012)*np.cos(a)*(1+.25*np.sin(a)*-.6), j[1]*.010+.012*np.sin(a*2+k)+(k-loops/2)*.008,(rz+j[2]*.014)*np.sin(a)-.006*k])
            s.add(tube(np.array(P),r,5,True),mat,bind,c,Rz)
        P=[[np.cos(a)*.016+.0,np.sin(a)*.03,rz*.75+.008*(a/6.28)-.02] for a in np.linspace(0,6.28*4,22)];s.add(tube(np.array(P),r*.9,4),mat,bind,c,Rz)
    def bottle(s,c,h,r,mat,cap,bind,lean=0):
        s.add(lathe([(r*.86,0),(r,.012),(r,h*.70),(r*.92,h*.77),(r*.5,h*.86),(r*.46,h*.90)],12),mat,bind,c,rot(0,lean));s.add(lathe([(r*.54,h*.885),(r*.56,h*.90),(r*.56,h*.985),(r*.45,h)],10),cap,bind,c,rot(0,lean));s.add(lathe([(r*1.03,h*.40),(r*1.05,h*.41),(r*1.05,h*.47),(r*1.03,h*.48)],12),'strap',bind,c,rot(0,lean))
    def lantern(s,p,h,bind,metal='gunmetal'):
        r=.020;s.add(lathe([(r*.8,0),(r,.004),(r,h*.18),(r*.85,h*.2)],10),metal,bind,p);s.add(lathe([(r*.78,h*.2),(r*.8,h*.72)],10),'glow',bind,p);s.add(lathe([(r*.85,h*.72),(r,h*.74),(r*.95,h*.88),(r*.4,h)],10),metal,bind,p)
        for a in (0,2.1,4.2): q=np.array([np.cos(a)*r*.92,np.sin(a)*r*.92,0]);s.add(tube([p+q+[0,0,h*.18],p+q+[0,0,h*.75]],.0022,4),metal,bind)
        s.add(tube([p+np.array([np.cos(a)*.011,0,h+.006+np.sin(a)*.011]) for a in np.linspace(0,2*np.pi,8,endpoint=False)],.002,4,True),metal,bind)
    def clip(s,p,h,bind,mat='steel'):
        P=[[.35,.5],[.42,.1],[.22,-.5],[-.22,-.5],[-.36,.2],[-.2,.52]];s.add(tube([p+np.array([a*h*.9,0,b*h]) for a,b in spline(P,14,True)],.0042,5,True),mat,bind)
    def radio(s,p,n,bind,up=(0,0,1)):
        n=np.asarray(n,float);n/=np.linalg.norm(n);u=np.asarray(up,float);u-=n*(u@n);u/=np.linalg.norm(u);r=np.cross(u,n);R=np.stack([r,-n,u],1);c=p+n*.017;s.add(sbox(.052,.030,.098,(2,2,3),9),'plastic',bind,c,R);s.add(sbox(.036,.004,.024,(1,1,1),9),'screen',bind,c+n*.016+u*.026,R)
        for k in range(3): s.add(sbox(.034,.003,.005,(1,1,1),9),'gunmetal',bind,c+n*.0155-u*(.004+k*.011),R)
        s.add(tube([c+u*.045+r*.016,c+u*.15+r*.018],[.0052,.0036],5),'plastic',bind);s.add(lathe([(.007,0),(.007,.012)],8),'gunmetal',bind,c+u*.048-r*.012,R)
    def scarf(s,c,rx,ry,mat,drop=.12,r=.030,rings=4,seed=3,bind=None):
        """Loosely wound shemagh: overlapping flattened rolls that sag at the front."""
        rn=np.random.default_rng(seed)
        for k in range(rings):
            f=k/(rings-1);ph=rn.uniform(0,6.28,4);tilt=rn.uniform(-.25,.25)
            def F(u,v,k=k,f=f,ph=ph,tilt=tilt):
                a=u*2*np.pi;b=v*2*np.pi;fr=max(0,-np.cos(a+np.pi+tilt))**1.6;w=1+.16*np.sin(3*a+ph[0])+.10*np.sin(5*a+ph[1]);cr=r*w*(1.05-.12*f);rr=1+.10*f+.05*np.sin(2*a+ph[2]);cx=np.sin(a)*(rx*rr);cy=-np.cos(a)*(ry*rr)-fr*(.020+.030*f);cz=.020-.030*f-fr*drop*f+.007*np.sin(4*a+ph[3]);e=cr*np.cos(b)*.62;g=cr*np.sin(b)*(1.0+.35*fr*f);fold=.0035*np.sin(b*3+a*4+ph[1]);d=np.array([np.sin(a),-np.cos(a),0])
                return np.array([cx,cy,cz])+d*(e+fold)+np.array([0,0,g])
            v,Q=grid(F,30,8,True);s.add((v,Q),mat,bind or 'skin',c)
        def T(u,v):  # hanging point at the front
            x=(u-.5)*2;wd=.082*(1-v)**.75+.004;return np.array([x*wd,-(ry+.026-.030*x*x+.006*np.sin(x*9+v*4)-.012*v),-.040-drop*.55-v*.105])
        v,Q=grid(T,8,5);s.add((v,[q[::-1] for q in Q]),mat,bind or 'skin',c)
    def pack(s,kind,mat,trim,y,z=1.27,w=.33,h=.47,d=.20,bind='Spine2',extras=('bedroll','rope','bottle'),strapw=.05,x=.112,glow=False,strapm=None,lift=.004):
        """Expedition backpack hung on the back at depth y."""
        c=np.array([0,y+d/2,z]);i0=len(s.items);s.add(sbox(w,d,h,(5,4,6),5.5,.07),mat,bind,c)
        s.add(sbox(w*1.04,d*1.12,h*.20,(5,4,2),4.5,.10),trim if kind=='trek' else mat,bind,c+[0,.006,h*.49],rot(-.14))
        s.add(sbox(w*.72,.075,h*.44,(4,2,4),5,.12),mat,bind,c+[0,d/2+.022,-h*.17]);s.add(sbox(w*.76,.086,h*.13,(4,2,2),6,.05),trim,bind,c+[0,d/2+.024,h*.045],rot(-.1))
        for q in (-1,1):
            s.add(sbox(.075,d*.66,h*.40,(2,3,3),5,.12),mat,bind,c+[q*(w/2+.022),0,-h*.22]);s.add(sbox(.082,d*.72,h*.09,(2,3,1),6,.05),trim,bind,c+[q*(w/2+.022),0,-h*.03])
            # compression straps laid over the pack
            if q<0:
                V=[];F=[];o=0
                for v,f,_,bb in s.items[i0:]: V.append(v);F+=[[i+o for i in t] for t in f];o+=len(v)
                T=BVHTree.FromPolygons(np.concatenate(V).tolist(),F)
            P=[]
            for zz in np.linspace(h*.60,-h*.52,26):
                g=T.ray_cast(Vector(c+[q*w*.24,1.,zz]),Vector((0,-1,0)))
                if g[0] is not None: P.append(np.array(g[0]))
            P=np.array(P);O=P.copy()
            for _ in range(3): P[1:-1]=np.maximum(P[1:-1]*.5+(P[:-2]+P[2:])*.25,O[1:-1]*[0,1,0]+P[1:-1]*[1,0,1])
            P=P+[0,.003,0];Nn=np.gradient(P,axis=0);Nn=np.stack([Nn[:,0]*0,-Nn[:,2],Nn[:,1]],1);Nn/=np.linalg.norm(Nn,axis=1,keepdims=True)+1e-9;s.add(ribbon(P[::1],Nn,.024,.005),'strap',bind);s.buckle(P[7],Nn[7],P[6]-P[8],.036,.032,bind=bind,t=.007);s.add(sbox(.030,.012,.036,(1,1,2),7),'plastic',bind,P[17]+[0,.006,0])
        s.add(tube([c+[a*.045,-d*.15+b,h*.60+e] for a,b,e in ((-1,0,-.02),(-.8,.0,.022),(.8,.0,.022),(1,0,-.02))],.007,5),'strap',bind)
        if glow:
            for q in (-1,1): s.add(ribbon(spline([c+[q*w*.36,d/2+a,b] for a,b in ((.024,h*.40),(.034,h*.1),(.030,-h*.25),(.012,-h*.42))],8),np.tile([0,1.,0],(8,1)),.016,.006),'glow',bind)
            s.add(ribbon([c+[a*w*.26,d/2+.068,-h*.18] for a in np.linspace(-1,1,5)],np.tile([0,1.,0],(5,1)),.014,.004),'glow',bind)
        if 'bedroll' in extras: s.roll(c+[-w*.66,.02,-h*.5-.062],c+[w*.66,.02,-h*.5-.062],.066,'canvas','strap',bind)
        if 'mat' in extras: s.roll(c+[-w*.6,-.01,h*.62+.055],c+[w*.6,-.01,h*.62+.055],.052,'canvas2','strap',bind)
        if 'rope' in extras: s.rope(c+[-(w/2+.075),.01,-.02],.058,.115,18,'rope',bind,yaw=1.45)
        if 'bottle' in extras: s.bottle(c+[w/2+.036,-.005,-h*.40],.25,.036,'steel','plastic',bind)
        for q in (-1,1):
            P,N=s.over(q*x,.0,z-.02,35,196,strapw,strapm or (trim if kind=='trek' else 'strap'),18,.010,lift,.012);i=int(len(P)*.60);s.buckle(P[i],N[i],P[i-1]-P[i+1],strapw*.95,.03,t=.012)
            e=P[-1];a0=math.atan2(e[0],-(e[1]));s.strap([(a0,e[2]+.012),(q*1.05,e[2]-.03),(q*1.75,e[2]-.075),(q*2.3,z-h*.42)],.024,'strap',12,.004,lift=.005)
        return c
    # ---- mesh and bake
    def build(s,name='gear'):
        """One Blender object with material slots, sharp edges marked and unique UVs; keeps weights on the side."""
        mats=[];V=[];F=[];M=[];W=[];o=0
        for v,f,m,b in s.items:
            if m not in mats: mats.append(m)
            V.append(v);F+=[[i+o for i in q] for q in f];M+=[mats.index(m)]*len(f);o+=len(v)
            if b=='skin': d,i=s.kd.query(v,k=6);k=1/(d+.004)**2;k/=k.sum(1,keepdims=True);w=(s.w[i]*k[...,None]).sum(1)
            else:
                w=np.zeros((len(v),len(s.bones)));L=b if isinstance(b,dict) else {b:1}
                for n,x in L.items(): w[:,s.bones.index(n)]=x
            W.append(w)
        me=bpy.data.meshes.new(name);me.from_pydata(np.concatenate(V).tolist(),[],F);me.update();ob=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(ob);me.polygons.foreach_set('material_index',M);s.W=np.concatenate(W)
        for m in mats: me.materials.append(MATS[m]() if callable(MATS.get(m)) else material(m))
        bpy.context.view_layer.objects.active=ob;ob.select_set(True);me.shade_smooth();me.set_sharp_from_angle(angle=math.radians(48));me.uv_layers.new(name='UV');bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.uv.smart_project(angle_limit=math.radians(62),island_margin=.004,area_weight=.6);bpy.ops.object.mode_set(mode='OBJECT');return ob
MATS={}
LOOK={ # base colour, roughness, metal, bump size, bump strength, colour variation, edge wear colour
 'leather':('#4b2d1a',.52,0,.018,.35,.35,'#9a6a40'),'leather2':('#33200f',.5,0,.018,.35,.3,'#80552f'),'canvas':('#4a4a2e',.9,0,.030,.55,.3,'#8a8560'),'canvas2':('#7a6440',.9,0,.030,.55,.3,'#b7a274'),'strap':('#2b2219',.8,0,.004,.25,.25,'#6b563b'),'metal':('#8d8676',.38,1,.01,.06,.35,'#d8cfb8'),'steel':('#9aa0a3',.3,1,.02,.05,.2,'#e6e9ea'),'gunmetal':('#2c2d2e',.42,1,.01,.05,.2,'#8d8f90'),'plastic':('#17181a',.55,0,.006,.06,.15,'#3b3d40'),'screen':('#0d1a16',.15,0,.01,0,.0,None),'rope':('#b08a4a',.85,0,.006,.5,.35,'#dcc08a'),'scarf':('#5d5a3c',.95,0,.022,.6,.2,None),'glow':('#ffb03a',.4,0,.01,0,0,None),'rubber':('#141414',.8,0,.008,.15,.2,None),'cloth':('#a9a397',.9,0,.03,.6,.15,None),'knit':('#3a3b3d',.95,0,.012,.5,.2,None),'shell':('#c9481d',.6,0,.02,.3,.2,'#e08a5a'),'shell2':('#1c2126',.6,0,.02,.3,.2,'#4c555d')}
GLOW={'glow':1.}
def material(k,over={}):
    """Procedural surface; every channel ends in its own node so it can be baked as light."""
    base,ro,me,sz,bs,var,wear=LOOK[k];m=bpy.data.materials.new(k);m.use_nodes=True;t=m.node_tree;t.nodes.clear();L=t.links.new;N=t.nodes.new;from paint import hexc
    rgb=lambda h:(*map(float,hexc(h)),1.);out=N('ShaderNodeOutputMaterial');out.name='OUT';b=N('ShaderNodeBsdfPrincipled');b.name='BSDF';g=N('ShaderNodeNewGeometry');n1=N('ShaderNodeTexNoise');n1.inputs['Scale'].default_value=9;n1.inputs['Detail'].default_value=8;n2=N('ShaderNodeTexNoise');n2.inputs['Scale'].default_value=.55/sz;n2.inputs['Detail'].default_value=6;n2.inputs['Distortion'].default_value=1.2 if k in('leather','leather2','canvas','canvas2') else .2
    for x in (n1,n2): L(g.outputs['Position'],x.inputs['Vector'])
    base_=N('ShaderNodeRGB');base_.outputs[0].default_value=rgb(base);col=base_.outputs[0]
    def mix(a,b_,f,mode='MIX'):
        q=N('ShaderNodeMix');q.data_type='RGBA';q.blend_type=mode;q.inputs[0].default_value=f if isinstance(f,float) else 1;L(a,q.inputs[6])
        if isinstance(b_,tuple): q.inputs[7].default_value=b_
        else: L(b_,q.inputs[7])
        if not isinstance(f,float): L(f,q.inputs[0])
        return q.outputs[2]
    def ramp(s_,a,b_,c0=0.,c1=1.): q=N('ShaderNodeMapRange');q.interpolation_type='SMOOTHSTEP';L(s_,q.inputs[0]);q.inputs[1].default_value=a;q.inputs[2].default_value=b_;q.inputs[3].default_value=c0;q.inputs[4].default_value=c1;return q.outputs[0]
    if k=='scarf':  # woven check of a shemagh
        sep=N('ShaderNodeSeparateXYZ');L(g.outputs['Position'],sep.inputs[0]);w=[]
        for a in (0,2):
            q=N('ShaderNodeMath');q.operation='SINE';mu=N('ShaderNodeMath');mu.operation='MULTIPLY_ADD';mu.inputs[1].default_value=250;L(sep.outputs[a],mu.inputs[0]);n3=N('ShaderNodeMath');n3.operation='MULTIPLY';n3.inputs[1].default_value=9;L(n1.outputs[0],n3.inputs[0]);L(n3.outputs[0],mu.inputs[2]);L(mu.outputs[0],q.inputs[0]);w.append(q.outputs[0])
        q=N('ShaderNodeMath');q.operation='MULTIPLY';L(w[0],q.inputs[0]);L(w[1],q.inputs[1]);col=mix(col,rgb(over.get('scarf2','#14150f')),ramp(q.outputs[0],-.05,.25))
    v=N('ShaderNodeMath');v.operation='MULTIPLY_ADD';v.inputs[1].default_value=2*var;v.inputs[2].default_value=1-var;L(n1.outputs[0],v.inputs[0]);cc=N('ShaderNodeCombineColor')
    for i in range(3): L(v.outputs[0],cc.inputs[i])
    col=mix(col,cc.outputs[0],1.,'MULTIPLY');be=N('ShaderNodeBevel');be.samples=6;be.inputs[0].default_value=.006;dot=N('ShaderNodeVectorMath');dot.operation='DOT_PRODUCT';L(be.outputs[0],dot.inputs[0]);L(g.outputs['Normal'],dot.inputs[1])
    if wear: e=ramp(dot.outputs['Value'],.985,.86);e2=N('ShaderNodeMath');e2.operation='MULTIPLY';L(e,e2.inputs[0]);L(ramp(n2.outputs[0],.35,.62),e2.inputs[1]);e3=N('ShaderNodeMath');e3.operation='MULTIPLY';e3.inputs[1].default_value=.75;L(e2.outputs[0],e3.inputs[0]);col=mix(col,rgb(wear),e3.outputs[0])
    ao=N('ShaderNodeAmbientOcclusion');ao.samples=8;ao.inputs['Distance'].default_value=.035;a=ramp(ao.outputs['AO'],.15,.95,.32,1.);ac=N('ShaderNodeCombineColor')
    for i in range(3): L(a,ac.inputs[i])
    if k!='glow': col=mix(col,ac.outputs[0],1.,'MULTIPLY')
    c=N('ShaderNodeEmission');c.name='COL';L(col,c.inputs[0]);r=N('ShaderNodeEmission');r.name='AUX';rr=N('ShaderNodeCombineColor');rv=N('ShaderNodeMath');rv.operation='MULTIPLY_ADD';rv.inputs[1].default_value=.25;rv.inputs[2].default_value=ro-.125;L(n1.outputs[0],rv.inputs[0]);L(rv.outputs[0],rr.inputs[0]);rr.inputs[1].default_value=me;rr.inputs[2].default_value=GLOW.get(k,0);L(rr.outputs[0],r.inputs[0])
    bu=N('ShaderNodeBump');bu.inputs['Strength'].default_value=min(1,bs);bu.inputs['Distance'].default_value=sz*.25;L(n2.outputs[0],bu.inputs['Height'])
    if k in('canvas','canvas2','leather','leather2','shell','shell2'):  # sagging folds
        n4=N('ShaderNodeTexNoise');n4.inputs['Scale'].default_value=11;n4.inputs['Detail'].default_value=2;n4.inputs['Distortion'].default_value=2.2;L(g.outputs['Position'],n4.inputs['Vector']);bb=N('ShaderNodeBump');bb.inputs['Strength'].default_value=.5 if k.startswith('canvas') else .2;bb.inputs['Distance'].default_value=.02;L(n4.outputs[0],bb.inputs['Height']);L(bb.outputs[0],bu.inputs['Normal'])
    if k=='rope':
        wv=N('ShaderNodeTexWave');wv.wave_type='BANDS';wv.bands_direction='DIAGONAL';wv.inputs['Scale'].default_value=38;L(g.outputs['Position'],wv.inputs['Vector']);L(wv.outputs[0],bu.inputs['Height']);bu.inputs['Strength'].default_value=1;bu.inputs['Distance'].default_value=.003
    L(bu.outputs[0],b.inputs['Normal']);L(col,b.inputs['Base Color']);b.inputs['Metallic'].default_value=me;L(rv.outputs[0],b.inputs['Roughness']);L(b.outputs[0],out.inputs[0]);return m
def bake(ob,size,samples=8):
    """-> linear colour, tangent normal (0..1), rough/metal/glow"""
    s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=samples;s.cycles.use_denoising=False;s.render.bake.margin=6;R=[]
    for x in bpy.context.view_layer.objects: x.select_set(x is ob)
    bpy.context.view_layer.objects.active=ob
    for ch in ('COL','NORMAL','AUX'):
        im=bpy.data.images.new('bake_'+ch,size,size,float_buffer=True,alpha=False);im.colorspace_settings.name='Non-Color'
        for m in ob.data.materials:
            t=m.node_tree;n=t.nodes.get('TARGET') or t.nodes.new('ShaderNodeTexImage');n.name='TARGET';n.image=im;t.nodes.active=n;o=t.nodes['OUT'];t.links.new(t.nodes['BSDF' if ch=='NORMAL' else ch].outputs[0],o.inputs[0])
        s.cycles.samples=samples if ch=='COL' else 4;bpy.ops.object.bake(type='NORMAL' if ch=='NORMAL' else 'EMIT');a=np.zeros(size*size*4,np.float32);im.pixels.foreach_get(a);R.append(a.reshape(size,size,4)[::-1,:,:3].copy())
    return R
def arrays(ob,W):
    """Corner arrays of the finished gear in game space."""
    me=ob.data;me.calc_loop_triangles();T=np.array([t.loops for t in me.loop_triangles]);nv=len(me.vertices);v=np.zeros(nv*3);me.vertices.foreach_get('co',v);v=v.reshape(-1,3);LV=np.zeros(len(me.loops),int);me.loops.foreach_get('vertex_index',LV);nn=np.zeros(len(me.loops)*3);me.corner_normals.foreach_get('vector',nn);uv=np.zeros(len(me.loops)*2);me.uv_layers[0].data.foreach_get('uv',uv);return dict(p=Y(v[LV[T]]),n=Y(nn.reshape(-1,3)[T]),uv=uv.reshape(-1,2)[T],w=W[LV[T]])
