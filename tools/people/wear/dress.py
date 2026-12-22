"""Assembles one person: cuts parts from several avatars, dyes them, packs one atlas."""
from parts import *;from paint import *
import functools
@functools.lru_cache(None)
def av(who): return avatar(who)
@functools.lru_cache(None)
def raw(who,k): return Sheet(image(who,k+'_color'),image(who,k+'_normal') or Image.new('RGB',(N,N),(128,128,255)),image(who,k+'_specular',m='L'))
def fresh(who,k):
    a=raw(who,k);b=Sheet.__new__(Sheet)
    for n,v in a.__dict__.items(): setattr(b,n,v.copy())
    return b
class Body:
    """A source avatar with its textures; part(...) selects triangles, area(...) selects texture."""
    def __init__(s,who): s.who=who;s.a,s.R,s.P,s.par=av(who);s.t={0:fresh(who,'body'),1:fresh(who,'head')}
    def tri(s,isl=None,k=0,box=None,no=()):
        a=s.a;m=a.k==k
        if isl is not None: m&=np.isin(a.isl,isl)
        if len(no): m&=~np.isin(a.isl,no)
        if box: c=a.c;m&=np.all([(c[:,i]>=box[i][0])&(c[:,i]<=box[i][1]) for i in range(3) if box[i]],0)
        return m
    def area(s,m,uv=None):
        r=raster(s.a.uv[m]);d=edt(~r);r=d<7
        if uv: q=np.zeros_like(r);q[int(uv[1]*N):int(uv[3]*N),int(uv[0]*N):int(uv[2]*N)]=1;r=r&q
        return r
def skin_match(dst,src,m,ms):
    """Gives hands the complexion of the face."""
    a=srgb(dst.c[m]);b=srgb(src.c[ms]);l=b.sum(1);b=b[l>=np.percentile(l,45)];t=np.median(b,0)/np.maximum(np.median(a,0),1e-3);dst.c[m]=lin(np.clip(a*t,0,1))
def pack(rects,W,H,pad=6):
    """Skyline packing; returns top-left positions or None."""
    order=sorted(range(len(rects)),key=lambda i:(-rects[i][1],-rects[i][0]));sky=[(0,0,W)];pos=[None]*len(rects)
    for i in order:
        w,h=rects[i][0]+pad,rects[i][1]+pad;best=None
        for j in range(len(sky)):
            x=sky[j][0]
            if x+w>W: continue
            y=0;r=w;k=j
            while r>0: y=max(y,sky[k][1]);r-=sky[k][2];k+=1
            if y+h<=H and (best is None or (y+h,x)<best[:2]): best=(y+h,x,y)
        if best is None: return None
        _,x,y=best;pos[i]=(x,y);n=[]
        for a,b,c in sky:
            if a+c<=x or a>=x+w: n.append((a,b,c));continue
            if a<x: n.append((a,b,x-a))
            if a+c>x+w: n.append((x+w,b,a+c-x-w))
        n.append((x,y+h,w));n.sort();sky=[]
        for q in n:
            if sky and sky[-1][1]==q[1] and sky[-1][0]+sky[-1][2]==q[0]: sky[-1]=(sky[-1][0],q[1],sky[-1][2]+q[2])
            else: sky.append(q)
    return pos
def atlas(parts,size=2048,extra=None):
    """parts: list of (Part, Sheet, density). Rewrites uv into one atlas; returns colour, normal+gloss, metal arrays."""
    R=[]
    for pi,(a,sh,den) in enumerate(parts):
        u=a.uv;boxes={}
        for i in np.unique(a.isl*4+a.k): m=(a.isl*4+a.k)==i;q=u[m].reshape(-1,2);boxes[i]=[*q.min(0),*q.max(0)]
        gs=[[i,b] for i,b in boxes.items()];ch=True
        while ch:
            ch=False
            for x in range(len(gs)):
                for y in range(x+1,len(gs)):
                    A,B=gs[x][-1],gs[y][-1];ox=min(A[2],B[2])-max(A[0],B[0]);oy=min(A[3],B[3])-max(A[1],B[1])
                    if ox>0 and oy>0 and ox*oy>.35*min((A[2]-A[0])*(A[3]-A[1]),(B[2]-B[0])*(B[3]-B[1])): gs[x]=gs[x][:-1]+gs[y][:-1]+[[min(A[0],B[0]),min(A[1],B[1]),max(A[2],B[2]),max(A[3],B[3])]];gs.pop(y);ch=True;break
                if ch: break
        for g in gs: R.append((pi,g[:-1],g[-1],den))
    lo,hi=.2,1.6;best=None
    ex=[(e,e) for e in ([extra] if extra else [])]
    for _ in range(14):
        k=(lo+hi)/2;rc=[(int(np.ceil((b[2]-b[0])*1024*d*k))+4,int(np.ceil((b[3]-b[1])*1024*d*k))+4) for _,_,b,d in R]+ex;p=pack(rc,size,size)
        if p: best=(k,rc,p);lo=k
        else: hi=k
    k,rc,p=best;C=np.zeros((size,size,3),np.float32);Nn=np.zeros((size,size,3),np.float32);Me=np.zeros((size,size),np.float32);use=np.zeros((size,size),bool);out=[Part(**{f:getattr(a,f).copy() for f in Part.F},who=a.who) for a,_,_ in parts]
    for (pi,ids,b,d),(w,h),(x,y) in zip(R,rc,p):
        a,sh,_=parts[pi];o=out[pi];m=np.isin(a.isl*4+a.k,ids);u=a.uv[m];sc=1024*d*k;px=(u[...,0]-b[0])*sc+2+x;py=(b[3]-u[...,1])*sc+2+y;o.uv[m]=np.stack([px/size,1-py/size],-1)
        # resample the source rectangle
        X=(np.arange(w)-2+.5)/sc+b[0];Y=b[3]-(np.arange(h)-2+.5)/sc;f=N/sc;  # source pixels per atlas pixel
        def take(t):
            t=G(t,(f*.42,f*.42,0) if t.ndim==3 else f*.42) if f>1.15 else t;gx=np.clip(X*N-.5,0,N-1.001);gy=np.clip((1-Y)*N-.5,0,N-1.001);ix=gx.astype(int);iy=gy.astype(int);fx=(gx-ix).astype(np.float32);fy=(gy-iy).astype(np.float32)
            if t.ndim==3: fx=fx[None,:,None];fy=fy[:,None,None]
            else: fx=fx[None];fy=fy[:,None]
            return (t[iy][:,ix]*(1-fx)+t[iy][:,ix+1]*fx)*(1-fy)+(t[iy+1][:,ix]*(1-fx)+t[iy+1][:,ix+1]*fx)*fy
        x0,x1=int(max(0,b[0]*N-40)),int(min(N,b[2]*N+40));y0,y1=int(max(0,(1-b[3])*N-40)),int(min(N,(1-b[1])*N+40))
        def crop(t): z=np.zeros_like(t);z[y0:y1,x0:x1]=t[y0:y1,x0:x1];return z
        def quick(t):
            # filter only the needed window
            s_=t[y0:y1,x0:x1];s_=G(s_,(f*.42,f*.42,0) if t.ndim==3 else f*.42) if f>1.15 else s_;gx=np.clip(X*N-.5-x0,0,s_.shape[1]-1.001);gy=np.clip((1-Y)*N-.5-y0,0,s_.shape[0]-1.001);ix=gx.astype(int);iy=gy.astype(int);fx=(gx-ix).astype(np.float32);fy=(gy-iy).astype(np.float32)
            if t.ndim==3: fx=fx[None,:,None];fy=fy[:,None,None]
            else: fx=fx[None];fy=fy[:,None]
            return (s_[iy][:,ix]*(1-fx)+s_[iy][:,ix+1]*fx)*(1-fy)+(s_[iy+1][:,ix]*(1-fx)+s_[iy+1][:,ix+1]*fx)*fy
        W=(slice(y,min(size,y+h)),slice(x,min(size,x+w)));C[W]=quick(sh.c);q=quick(sh.n);q[...,2]=quick(sh.g);Nn[W]=q;Me[W]=quick(sh.metal);use[W]=1
    return out,C,Nn,Me,use,(p[-1] if extra else None),k
def join(L): return Part(**{f:np.concatenate([getattr(a,f) for a in L]) for f in Part.F},who='mix')
