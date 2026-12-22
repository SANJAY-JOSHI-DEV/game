"""Sculpting with distance fields: soft unions of elliptical limbs on a half grid (mirrored), surface nets, bone weights and soft shade. numpy only."""
import numpy as np
nz=lambda v:v/max(np.linalg.norm(v),1e-9)
V=lambda *a:np.array(a,float)
class Sculpt:
    """Prims are given for the animal's left side (+x) or its middle; the field is mirrored. y up, z forward, metres."""
    def __init__(s): s.p=[];s.g=[]
    def groove(s,P,w,d):
        """A soft furrow (d > 0) or ridge (d < 0) of width w along the points P, pressed into the finished surface on both sides."""
        P=[np.array(p,float) for p in P];s.g+=[(a,b,w,d,i==0,i==len(P)-2) for i,(a,b) in enumerate(zip(P[:-1],P[1:]))]
    def cone(s,bone,a,b,ra,rb,k=.03,cut=False,side=None):
        """A tapering limb from a to b; radii = (sideways, across in the plane of the animal)."""
        a,b=np.array(a,float),np.array(b,float);ra=np.broadcast_to(np.array(ra,float),2).copy();rb=np.broadcast_to(np.array(rb,float),2).copy()
        if side is not None: lat=nz(np.array(side,float))
        else: lat=V(1,0,0)
        s.p.append(dict(bone=bone,a=a,b=b,ra=ra,rb=rb,k=k,cut=cut,lat=lat))
    def blob(s,bone,c,r,k=.03,cut=False,rot=0):
        """An ellipsoid (rx, ry, rz), turned by rot degrees in the plane of the animal."""
        s.p.append(dict(bone=bone,c=np.array(c,float),r=np.broadcast_to(np.array(r,float),3).copy(),k=k,cut=cut,rot=np.radians(rot)))
    def chain(s,bones,P,R,k=.03,sub=5,cut=False):
        """A smooth tube through stations P [n,3] with radii R [n,2]; bones: one name per station."""
        P=np.array(P,float);R=np.array(R,float);n=len(P)
        def cr(A,t):
            i=min(int(t),n-2);f=t-i;g=lambda j:A[min(max(j,0),n-1)] if 0<=j<n else (2*A[0]-A[1] if j<0 else 2*A[-1]-A[-2])
            p0,p1,p2,p3=g(i-1),g(i),g(i+1),g(i+2);return .5*((2*p1)+(-p0+p2)*f+(2*p0-5*p1+4*p2-p3)*f*f+(-p0+3*p1-3*p2+p3)*f**3)
        T=np.linspace(0,n-1,(n-1)*sub+1)
        for u,v in zip(T[:-1],T[1:]): s.cone(bones[int(round((u+v)/2))],cr(P,u),cr(P,v),np.maximum(cr(R,u),.002),np.maximum(cr(R,v),.002),k,cut)
    @staticmethod
    def dist(q,p):
        if 'c' in q:
            d=p-q['c'];c,s=np.cos(q['rot']),np.sin(q['rot']);y,z=d[...,1]*c-d[...,2]*s,d[...,1]*s+d[...,2]*c;e=np.stack([d[...,0],y,z],-1);k0=np.sqrt(((e/q['r'])**2).sum(-1));k1=np.sqrt(((e/q['r']**2)**2).sum(-1));return k0*(k0-1)/np.maximum(k1,1e-6)
        ab=q['b']-q['a'];L=np.linalg.norm(ab);ax=ab/max(L,1e-9);lat=nz(q['lat']-ax*(q['lat']@ax));up=np.cross(ax,lat);d=p-q['a'];h=d@ax;t=np.clip(h/max(L,1e-9),0,1);r=q['ra']+(q['rb']-q['ra'])*t[...,None];e=h-t*L;m=r.min(-1)
        x,y,z=d@lat/r[...,0],d@up/r[...,1],e/m;k0=np.sqrt(x*x+y*y+z*z);k1=np.sqrt((x/r[...,0])**2+(y/r[...,1])**2+(z/m)**2);return np.where(k0<1e-4,-m,k0*(k0-1)/np.maximum(k1,1e-6))
    @staticmethod
    def box(q):
        if 'c' in q: r=max(q['r'][1:]);w=np.array([q['r'][0],r,r]);return q['c']-w,q['c']+w
        r=max(q['ra'].max(),q['rb'].max());return np.minimum(q['a'],q['b'])-r,np.maximum(q['a'],q['b'])+r
    def field(s,h,pad=.05):
        B=[s.box(q) for q in s.p];lo=np.min([b[0] for b in B],0)-pad;hi=np.max([b[1] for b in B],0)+pad;lo[0]=h/2;n=np.ceil((hi-lo)/h).astype(int)+1;ax=[lo[i]+h*np.arange(n[i]) for i in range(3)];F=np.full(n,.2,np.float32);s.ax=ax;s.h=h
        for q in s.p:
            for flip in ((False,) if q.get('mid') else (False,True)):
                a,b=s.box(q);m=q['k']+4*h
                if flip: a,b=np.array([-b[0],a[1],a[2]]),np.array([-a[0],b[1],b[2]])
                i0=np.clip(((a-m-lo)/h).astype(int),0,n);i1=np.clip(np.ceil((b+m-lo)/h).astype(int)+1,0,n)
                if (i1<=i0).any(): continue
                sl=tuple(slice(i0[j],i1[j]) for j in range(3));g=np.stack(np.meshgrid(*[ax[j][sl[j]] for j in range(3)],indexing='ij'),-1)
                if flip: g[...,0]*=-1
                d=s.dist(q,g).astype(np.float32);f=F[sl];k=max(q['k'],1e-5)
                if q['cut']: e=-d;u=np.maximum(k-np.abs(f-e),0)/k;F[sl]=np.maximum(f,e)+u*u*k*.25
                else: u=np.maximum(k-np.abs(f-d),0)/k;F[sl]=np.minimum(f,d)-u*u*k*.25
        G=np.zeros_like(F)
        for a,b,w,d,_,_ in s.g:
            m=w*2.6;l=np.minimum(a,b)-m;u=np.maximum(a,b)+m;i0=np.clip(((l-lo)/h).astype(int),0,n);i1=np.clip(((u-lo)/h).astype(int)+1,0,n)
            if (i1<=i0).any(): continue
            sl=tuple(slice(i0[j],i1[j]) for j in range(3));g=np.stack(np.meshgrid(*[ax[j][sl[j]] for j in range(3)],indexing='ij'),-1);e=b-a;t=np.clip(((g-a)@e)/(e@e),0,1);r=np.linalg.norm(g-a-t[...,None]*e,axis=-1);v=(d*np.exp(-(r/w)**2)).astype(np.float32);G[sl]=np.where(np.abs(v)>np.abs(G[sl]),v,G[sl])
        return F+G
    def surface(s,h,floor=True):
        F=s.field(h);X=s.ax
        if floor: F=np.maximum(F,(-X[1])[None,:,None].astype(np.float32))
        F=np.concatenate([F[::-1],F],0);x=np.concatenate([-X[0][::-1],X[0]]);s.F=F;s.lo=np.array([x[0],X[1][0],X[2][0]]);return nets(F,s.lo,h)
    def sample(s,p):
        from scipy.ndimage import map_coordinates as mc
        return mc(s.F,((p-s.lo)/s.h).T,order=1,mode='nearest')
    def normal(s,p,e=None):
        e=e or s.h*1.5;n=np.stack([s.sample(p+d)-s.sample(p-d) for d in np.eye(3)*e],-1);return n/np.maximum(np.linalg.norm(n,axis=-1,keepdims=True),1e-9)
    def shade(s,p,n,R):
        """Ambient shade from the field: how much closer the surface is than it would be over open ground."""
        o=0;w=0
        for i,k in enumerate((.12,.3,.6,1.)): d=s.sample(p+n*R*k);o=o+np.clip(1-d/(R*k),0,1.6)*.75**i;w+=.75**i
        return np.clip(1-o/w*.95,.12,1)
    def weights(s,p,bones,soft):
        """Envelope weights: every bone pulls in proportion to how close its own limbs are to the skin."""
        W=np.zeros((len(p),len(bones)));I={b:i for i,b in enumerate(bones)}
        for i,b in enumerate(bones):
            D=np.full(len(p),1.)
            for q in s.p:
                if q['cut']: continue
                for side in 'LR':
                    nm=q['bone'] if not q['bone'].endswith('*') else q['bone'][:-1]+side
                    if nm!=b: continue
                    g=p.copy()
                    if side=='R': g[:,0]*=-1
                    a,c=s.box(q);so=soft[i];m=((g>a-so*8)&(g<c+so*8)).all(1)
                    if m.any(): D[m]=np.minimum(D[m],s.dist(q,g[m]))
            W[:,i]=np.exp(-np.maximum(D,-soft[i]*.4)/soft[i])*soft[i]**-.0
        return W
def nets(F,lo,h):
    """Surface nets: one vertex per crossed cell, quads around crossed edges."""
    S=F<0;n=np.array(F.shape);c=np.zeros(n-1,bool);cnt=np.zeros(n-1,np.uint8)
    for i in (0,1):
        for j in (0,1):
            for k in (0,1): cnt+=S[i:n[0]-1+i,j:n[1]-1+j,k:n[2]-1+k]
    c=(cnt>0)&(cnt<8);id=np.full(n-1,-1,np.int64);C=np.argwhere(c);id[c]=np.arange(len(C));P=np.zeros((len(C),3));N=np.zeros(len(C));cor=[(i,j,k) for i in(0,1) for j in(0,1) for k in(0,1)]
    val={o:F[C[:,0]+o[0],C[:,1]+o[1],C[:,2]+o[2]] for o in cor}
    for o in cor:
        for a in range(3):
            if o[a]: continue
            q=list(o);q[a]=1;q=tuple(q);u,v=val[o],val[q];m=(u<0)!=(v<0);t=u[m]/(u[m]-v[m]);e=np.tile(np.array(o,float),(m.sum(),1));e[:,a]=t;P[m]+=e;N[m]+=1
    P=(P/N[:,None]+C)*h+lo;Q=[]
    for a in range(3):
        b,d=(a+1)%3,(a+2)%3;s0=[slice(None)]*3;s1=[slice(None)]*3;s0[a]=slice(0,-1);s1[a]=slice(1,None);A,B=S[tuple(s0)],S[tuple(s1)]
        for inside in (True,False):
            E=np.argwhere((A!=B)&(A==inside));E=E[(E[:,b]>0)&(E[:,d]>0)&(E[:,b]<n[b]-1)&(E[:,d]<n[d]-1)]
            def cell(db,dd): q=E.copy();q[:,b]-=db;q[:,d]-=dd;return id[q[:,0],q[:,1],q[:,2]]
            q=np.stack([cell(1,1),cell(0,1),cell(0,0),cell(1,0)],1);Q.append(q if inside else q[:,::-1])
    return P,np.concatenate(Q)
