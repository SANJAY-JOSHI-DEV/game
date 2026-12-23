"""Grows hair cards on a scalp and paints beards. Game space: X left, Y up, Z forward."""
import numpy as np
from PIL import Image,ImageDraw
from scipy.spatial import cKDTree
from mathutils import Vector
from mathutils.bvhtree import BVHTree
COL=8
def strands(path,seed=1,curl=0.,w=1024,h=512):
    """Eight painted locks side by side, root at the top."""
    r=np.random.default_rng(seed);S=2;W,H=w*S,h*S;im=np.zeros((H,W,2),np.float32);cw=W/COL
    lum=Image.new('L',(W,H),0);al=Image.new('L',(W,H),0);dl=ImageDraw.Draw(lum);da=ImageDraw.Draw(al)
    for c in range(COL):
        x0=c*cw;tips=r.uniform(.25,.75,3+c%3)
        for i in range(150):
            a=r.uniform(.06,.94);k=tips[np.argmin(abs(tips-a)+r.uniform(0,.15,len(tips)))];L=r.uniform(.55,1.) if i>50 else r.uniform(.3,.7);b=k+(a-k)*r.uniform(.05,.45);ph=r.uniform(0,6.28);am=r.uniform(.004,.02)*(1+curl*3);fr=r.uniform(2,5)*(1+curl);q=int(np.clip(r.normal(150,38),45,255));P=[]
            for t in np.linspace(0,1,22): u=t**1.35;x=a+(b-a)*u+am*np.sin(ph+fr*t*3)*(t*(1.3-t)*2);P.append((x0+np.clip(x,.02,.98)*cw,t*L*H))
            for j in range(21):
                wd=max(1,round(S*(1.7-1.1*j/21)));dl.line([P[j],P[j+1]],fill=int(q*(.62+.38*min(1,j/7))),width=wd);da.line([P[j],P[j+1]],fill=255,width=wd)
    l=np.asarray(lum.resize((w,h),Image.LANCZOS),np.float32)/255;a=np.asarray(al.resize((w,h),Image.LANCZOS),np.float32)/255
    from scipy.ndimage import gaussian_filter as G
    c=l.copy();wt=a.copy();l=np.where(a>.02,l/np.maximum(a,.05),0)
    for s in (2,6,16): g=G(l*a,s)/np.maximum(G(a,s),1e-3);l=np.where(a<.25,g,l)
    return np.clip(l,0,1),a
def tint(l,a,root,tip,path):
    """Colours the locks from root to tip."""
    from paint import hexc,srgb
    t=np.linspace(0,1,l.shape[0])[:,None,None]**1.3;c=hexc(root)*(1-t)+hexc(tip)*t;o=np.clip(srgb(np.clip(c*(l[...,None]*1.7)**1.4,0,1)),0,1);Image.fromarray((np.concatenate([o,a[...,None]],-1)*255).astype(np.uint8)).save(path)
class Head:
    def __init__(s,part,cover=None,region=None):
        p=part.p.reshape(-1,3);s.p=p;s.tri=part.p;s.bvh=BVHTree.FromPolygons(p.tolist(),np.arange(len(p)).reshape(-1,3).tolist());c=part.p.mean(1);n=np.cross(part.p[:,1]-part.p[:,0],part.p[:,2]-part.p[:,0]);s.area=np.linalg.norm(n,axis=1)/2;s.n=n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-12);s.c=c;ok=np.ones(len(c),bool)
        if cover is not None: ok&=cKDTree(cover.reshape(-1,3)).query(c)[0]<.011
        if region: ok&=region(c)
        s.ok=ok;s.mid=np.array([0,1.68,.0]);s.V=[];s.N=[];s.U=[];s.F=[];s.k=0
        s.top=c[ok][:,1].max();s.cx=np.array([0,s.top-.095,c[ok][:,2].mean()])
    def roots(s,n,r,w=None):
        a=s.area*s.ok*(w(s.c) if w else 1);i=r.choice(len(a),n,p=a/a.sum());u=r.random((n,2));f=u.sum(1)>1;u[f]=1-u[f];t=s.tri[i];return t[:,0]+u[:,:1]*(t[:,1]-t[:,0])+u[:,1:]*(t[:,2]-t[:,0]),s.n[i]
    def push(s,p,h):
        q,n,_,d=s.bvh.find_nearest(Vector(p))
        if q is None: return p,None
        k=(Vector(p)-q).dot(n);return (np.array(Vector(p)+n*(h-k)) if k<h else p),np.array(n)
    def card(s,P,N,w,col,flip=False,v0=0.,v1=1.):
        """P: points root to tip, N: facing normals."""
        P=np.array(P);T=np.gradient(P,axis=0);T/=np.maximum(np.linalg.norm(T,axis=1,keepdims=True),1e-9);S=np.cross(T,N);S/=np.maximum(np.linalg.norm(S,axis=1,keepdims=True),1e-9);n=len(P);t=np.linspace(0,1,n);ww=(np.broadcast_to(w,(n,)))[:,None]/2;m=np.cross(S,T);b=s.k;u0,u1=(col+.02)/COL,(col+.98)/COL
        if flip: u0,u1=u1,u0
        bow=ww*.28;mid=P+m*bow
        for i in range(n):
            nn=P[i]-s.cx;nn/=np.linalg.norm(nn);k=N[i]*.45+nn*.55
            for q,uu,sd in ((P[i]-S[i]*ww[i],u0,-.35),(mid[i],(u0+u1)/2,0),(P[i]+S[i]*ww[i],u1,.35)): x=k+S[i]*sd;s.V.append(q);s.N.append(x/np.linalg.norm(x));s.U.append((uu,1-(v0+(v1-v0)*t[i])))
        for i in range(n-1):
            for j in (0,1): a=b+i*3+j;s.F+=[(a,a+1,a+4),(a,a+4,a+3)]
        s.k+=n*3
    def grow(s,n,r,flow,length,width,lift=.4,grav=1.,mess=.35,h=(.002,.016),seg=6,wt=None,curl=0.,roll=.35,v=(0,1),stiff=0.,hug=False):
        P,Nn=s.roots(n,r,wt)
        for p,nr in zip(P,Nn):
            L=length(p)*r.uniform(.8,1.18);d=flow(p,nr);d=d/np.linalg.norm(d);d=d+r.normal(0,mess,3)*.6;d-=nr*(d@nr);d/=np.linalg.norm(d)+1e-9;d=d+nr*lift*r.uniform(.4,1.4);d/=np.linalg.norm(d);q=p-nr*.003;Q=[q];M=[nr];layer=r.uniform(0,1);ax=r.normal(size=3);ax/=np.linalg.norm(ax);ph=r.uniform(0,6.28)
            for i in range(1,seg):
                f=i/(seg-1);q=q+d*L/(seg-1);g=h[0]+(h[1]-h[0])*layer*min(1,f*2.2);q,m=s.push(q,g)
                if hug: c_,n_,_,_=s.bvh.find_nearest(Vector(q));q=np.array(c_)+np.array(n_)*g;m=np.array(n_);d=flow(q,m);d=d-m*(d@m);d/=np.linalg.norm(d)+1e-9  # combed flat
                if curl: q=q+ax*curl*np.sin(ph+f*7)*.006
                M.append(m if m is not None else M[-1]);Q.append(q);d=d+np.array([0,-grav*.16,0])+(flow(q,M[-1])-d)*.12*(1-stiff);d=d-M[-1]*min(0,d@M[-1])*.8;d/=np.linalg.norm(d)
            M=np.array(M);T=np.gradient(np.array(Q),axis=0);T/=np.linalg.norm(T,axis=1,keepdims=True);a=r.normal(0,roll);M=M*np.cos(a)+np.cross(T,M)*np.sin(a);t=np.linspace(0,1,seg);s.card(Q,M,width*r.uniform(.75,1.25)*(1-.35*t**2),r.integers(COL),r.random()<.5,*v)
    def tail(s,r,P,n,rad,width,spread=1.,seg=9,curl=.0):
        """Ponytail: cards bundled around a guide curve; rad(t) = bundle radius."""
        P=np.array(P);T=np.gradient(P,axis=0);T/=np.linalg.norm(T,axis=1,keepdims=True)
        for k in range(n):
            a=2*np.pi*(k*.618034);q=np.sqrt((k+.5)/n);L=r.uniform(.72,1.0);ph=r.uniform(0,6.28);Q=[];M=[]
            for i in range(seg):
                t=i/(seg-1)*L;j=t*(len(P)-1);i0=int(min(j,len(P)-2));f=j-i0;c=P[i0]*(1-f)+P[i0+1]*f;tt=T[i0]*(1-f)+T[i0+1]*f;u=np.cross(tt,[1.,0,0]);u/=np.linalg.norm(u);w=np.cross(tt,u);aa=a+t*1.2*spread;o=u*np.cos(aa)+w*np.sin(aa);R=rad(t)*q;Q.append(c+o*R+(u*np.sin(ph+t*9)+w*np.cos(ph*2+t*8))*curl*.012*t);M.append(o)
            s.card(Q,np.array(M),width*r.uniform(.8,1.2)*(1-.45*np.linspace(0,1,seg)**3),r.integers(COL),r.random()<.5)
    def out(s): V,N,U=map(np.array,(s.V,s.N,s.U));F=np.array(s.F);return V[F],N[F],U[F]
def posmap(part,size=2048):
    """World position for every texel of a head texture."""
    o=np.full((size,size,3),np.nan,np.float32)
    for t,u in zip(part.p,part.uv):
        x=u[:,0]*size-.5;y=(1-u[:,1])*size-.5;x0,x1=int(max(0,np.floor(x.min()))),int(min(size-1,np.ceil(x.max())));y0,y1=int(max(0,np.floor(y.min()))),int(min(size-1,np.ceil(y.max())))
        if x1<x0 or y1<y0: continue
        X,Y=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1));d=(y[1]-y[2])*(x[0]-x[2])+(x[2]-x[1])*(y[0]-y[2])
        if abs(d)<1e-9: continue
        a=((y[1]-y[2])*(X-x[2])+(x[2]-x[1])*(Y-y[2]))/d;b=((y[2]-y[0])*(X-x[2])+(x[0]-x[2])*(Y-y[2]))/d;c=1-a-b;m=(a>=-.02)&(b>=-.02)&(c>=-.02);o[y0:y1+1,x0:x1+1][m]=(a[...,None]*t[0]+b[...,None]*t[1]+c[...,None]*t[2])[m]
    return o
