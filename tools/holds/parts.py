"""Modular parts for the ready-made houses, as plain arrays: boards with soft edges, beams, round logs, field stones, shingles, pantiles, sheets,
windows, doors, stairs. Game space: x = right, y = up, z = front, metres. Three detail levels: Q[0] = 0 near, 1 from 35 m, 2 far.
Every corner carries: uv, layer (0-9 the game's kit sheets, 16-28 the sheets of textures.py, 30 plain, 32 glass, 40 flag), tint, sway in the wind, use."""
import numpy as np
from math import sin,cos,pi,hypot,atan2,ceil,floor
Q=[0];RNG=[np.random.default_rng(1)]
SLATE,BLOCK,PLASTER,PLANKV,PLANKH,TILE,SHINGLE,THATCH,COBBLE,BARK=range(10);WOOD,WARM,PAINT,ROCK,SHEET,RUST,CLOTH,MOSS,END,RUBBLE,SHAKE,OLDP,LIME=range(16,29);PLAIN,GLASS,FLAG=30,32,40
SCALE={SLATE:2.4,BLOCK:2.4,PLASTER:2.4,PLANKV:2.2,PLANKH:2.2,TILE:2.6,SHINGLE:2.6,THATCH:2.,COBBLE:2.4,BARK:1.1,WOOD:1.15,WARM:1.2,PAINT:1.3,ROCK:1.5,SHEET:1.6,RUST:.9,CLOTH:.35,MOSS:1.6,END:1.,RUBBLE:1.9,SHAKE:1.6,OLDP:1.7,LIME:2.6,PLAIN:1.,GLASS:1.,FLAG:1.}
def rnd(a=0.,b=1.): return RNG[0].uniform(a,b)
def jit(c,k=.12): g=rnd(1-k,1+k);return np.asarray(c,float)*g*np.array([1+rnd(-.025,.025),1,1+rnd(-.035,.035)])
unit=lambda a: np.asarray(a,float)/max(np.linalg.norm(a),1e-9)
class Mesh:
    """Collects corners and triangles; a stack of frames places furniture."""
    def __init__(s): s.p=[];s.n=[];s.uv=[];s.t=[];s.s=[];s.f=[];s.k=0;s.fr=[(np.eye(3),np.zeros(3))];s.use=0
    def push(s,u,y,v,a=0.,R=None): R0,T0=s.fr[-1];c,n=cos(a),sin(a);r=np.array([[c,0,n],[0,1,0],[-n,0,c]]) if R is None else np.asarray(R);s.fr.append((R0@r,R0@np.array([u,y,v],float)+T0));return s
    def pop(s): s.fr.pop()
    def __enter__(s): return s
    def __exit__(s,*a): s.pop()
    def add(s,p,n,uv,layer,tint,f,sway=0.,ao=1.):
        """tint: one colour or one per corner"""
        p=np.asarray(p,float).reshape(-1,3);m=len(p);n=np.asarray(n,float);n=np.tile(n,(m,1)) if n.ndim==1 else n;R,T=s.fr[-1];n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9);t=np.asarray(tint,float);t=np.tile(t,(m,1)) if t.ndim==1 else t
        f=np.array(f,int).reshape(-1,3);k=np.sort(f,1)@np.array([1,m,m*m]);u,c=np.unique(k,return_counts=True)
        if c.max(initial=0)<2: w=(np.cross(p[f[:,1]]-p[f[:,0]],p[f[:,2]]-p[f[:,0]])*n[f].sum(1)).sum(1)<0;f[w]=f[w][:,::-1]  # triangles follow the given normals; leaves come twice and keep both sides
        s.p.append(p@R.T+T);s.n.append(n@R.T);s.uv.append(np.c_[np.asarray(uv,float).reshape(-1,2),np.full(m,layer)]);s.t.append(np.c_[t,np.full(m,1.)*ao]);s.s.append(np.c_[np.full(m,1.)*sway,np.full(m,s.use)]);s.f.append(np.asarray(f,int).reshape(-1,3)+s.k);s.k+=m
    def out(s): return dict(p=np.concatenate(s.p),n=np.concatenate(s.n),uv=np.concatenate(s.uv),t=np.concatenate(s.t),s=np.concatenate(s.s),f=np.concatenate(s.f)) if s.k else None
QUAD=np.array([[0,1,2],[0,2,3]]);RIM=np.concatenate([[[4+i,4+(i+1)%4,(i+1)%4],[4+i,(i+1)%4,i]] for i in range(4)])
def board(M,c,X,Y,l,h,layer,tint,b=.008,t=.02,uv=None,skew=0.,s=None,flat=False):
    """One board seen from its front: centre c of the front face, grain along X, height along Y, front = X x Y. The soft edge falls back by t."""
    X=np.asarray(X,float);Y=np.asarray(Y,float);N=np.cross(X,Y);c=np.asarray(c,float);l/=2;h/=2;b=min(b,l*.4,h*.4);o=(rnd(0,7),rnd(0,7)) if uv is None else uv;s=s or SCALE[layer];P=[];U=[];nn=[]
    for k,(d,z) in enumerate(((b,0),(0,-t))):
        for i,j in((-1,-1),(1,-1),(1,1),(-1,1)):
            a,e=i*(l-d),j*(h-d)+(skew*i*h if skew else 0);P.append(c+X*a+Y*e+N*z);U.append((o[0]+a/s,o[1]+(e+(j*t if k else 0))/s));nn.append(N if k==0 else N*.45+X*i*.55+Y*j*.8)
    if flat: M.add(P[:4],nn[:4],U[:4],layer,tint,QUAD)
    elif Q[0]: M.add(P[:4] if t<.03 else P,(np.array(nn[:4]) if t<.03 else nn),U[:4] if t<.03 else U,layer,tint,QUAD if t<.03 else np.r_[QUAD,RIM])
    else: M.add(P,nn,U,layer,tint,np.r_[QUAD,RIM])
def shingle(M,c,X,Y,l,h,layer,tint,t=.03,rough=0.):
    """Wooden shingle: only its face and lower edge (towards -Y) can be seen."""
    X=np.asarray(X,float);Y=np.asarray(Y,float);N=np.cross(X,Y);c=np.asarray(c,float);l/=2;h/=2;o=(rnd(0,7),rnd(0,7));s=SCALE[layer];k=rnd(-rough,rough);P=[c-X*l-Y*(h+k),c+X*l-Y*(h-k),c+X*l+Y*h,c-X*l+Y*h];P+=[P[0]-N*t-Y*.002,P[1]-N*t-Y*.002,P[0],P[1]];M.add(P,[N,N,N,N,-Y,-Y,N*.4-Y,N*.4-Y],[(o[0]+h*2/s,o[1]),(o[0]+h*2/s,o[1]+2*l/s),(o[0],o[1]+2*l/s),(o[0],o[1]),(o[0]+(h*2+t)/s,o[1]),(o[0]+(h*2+t)/s,o[1]+2*l/s),(o[0]+h*2/s,o[1]),(o[0]+h*2/s,o[1]+2*l/s)],layer,tint,[[0,1,2],[0,2,3],[4,5,7],[4,7,6]])
def beam(M,a,b,w,h,layer=WOOD,tint=(1,1,1),up=(0,1,0),c=.012,caps=True,end=None,twist=0.):
    """Squared timber from a to b, w wide and h high (full sizes), edges taken off."""
    a=np.asarray(a,float);b=np.asarray(b,float);L=np.linalg.norm(b-a)
    if L<1e-4: return
    if Q[0]==2 and max(w,h)<.12: return
    X=(b-a)/L;Z=np.cross(X,np.asarray(up,float));Z=unit(Z if np.linalg.norm(Z)>1e-4 else np.cross(X,(1,0,0)));Y=np.cross(Z,X);w/=2;h/=2;c=min(c,w*.5,h*.5);s=SCALE[layer];ou,ov=rnd(0,7),rnd(0,7)
    ring=[(-w+c,-h),(w-c,-h),(w,-h+c),(w,h-c),(w-c,h),(-w+c,h),(-w,h-c),(-w,-h+c)] if Q[0]==0 else [(-w,-h),(w,-h),(w,h),(-w,h)]
    m=len(ring);P=[];N=[];U=[];F=[]
    if Q[0]==0:
        per=0
        for i,(z,y) in enumerate(ring):
            n=Z*(np.sign(z)*(1 if abs(z)>w-c*.5 else .28))+Y*(np.sign(y)*(1 if abs(y)>h-c*.5 else .28))
            for q,e in enumerate((a,b)): P.append(e+Z*z+Y*y);N.append(n);U.append((ou+q*L/s,ov+per/s))
            z2,y2=ring[(i+1)%m];per+=hypot(z2-z,y2-y)
        P+=P[:2];N+=N[:2];U+=[(ou,ov+per/s),(ou+L/s,ov+per/s)]
        for i in range(m): k=2*i;F+=[[k,k+2,k+1],[k+2,k+3,k+1]]
    else:
        for i in range(4):
            z,y=ring[i];z2,y2=ring[(i+1)%4];n=np.cross(X,Z*(z2-z)+Y*(y2-y));n=-n if n@(Z*(z+z2)+Y*(y+y2))<0 else n;k=len(P);H=hypot(z2-z,y2-y)/s
            P+=[a+Z*z+Y*y,b+Z*z+Y*y,b+Z*z2+Y*y2,a+Z*z2+Y*y2];N+=[n]*4;U+=[(ou,ov),(ou+L/s,ov),(ou+L/s,ov+H),(ou,ov+H)];F+=[[k,k+2,k+1],[k,k+3,k+2]]
    M.add(P,N,U,layer,tint,F)
    if caps and (Q[0]<1 or max(w,h)>.05):
        for e,d in((a,-1),(b,1)):
            P=[e+Z*z+Y*y+X*d*c*.2*(Q[0]==0) for z,y in ring];el=END if end is None and layer in(WOOD,WARM,BARK) else layer;r=1.9*max(w,h) if el==END else s;M.add(P,X*d,[(.5+z/r,.5+y/r) if el==END else (ou+z/r,ov+y/r) for z,y in ring],el,np.asarray(tint)*(.8 if el==END else 1),[[0,i,i+1] if d<0 else [0,i+1,i] for i in range(1,m-1)])
def rod(M,pts,r,layer=WOOD,tint=(1,1,1),n=8,caps=True,wob=0.,end=END,sway=None,close=False):
    """Round thing along points: logs, poles, ropes, pipes. r: one radius or one per point."""
    if Q[0]==2 and np.max(r)<.06: return
    n=max(3,[n,n//2+1 if n>5 else 4,4][Q[0]]);p=np.asarray(pts,float);m=len(p);r=np.full(m,r,float) if np.ndim(r)==0 else np.asarray(r,float);s=SCALE[layer];ou,ov=rnd(0,7),rnd(0,7);P=[];N=[];U=[];F=[];d=0;ph=rnd(0,6.28);lob=[1+wob*rnd(-1,1) for _ in range(n)];V=None
    for i in range(m):
        X=unit(p[min(i+1,m-1)]-p[max(i-1,0)]);V=unit(np.cross(X,(0,1,0) if abs(X[1])<.9 else (1,0,0))) if V is None else unit(V-X*(V@X));W=np.cross(X,V);d+=np.linalg.norm(p[i]-p[i-1]) if i else 0
        for k in range(n+1): t=ph+k%n/n*2*pi;q=V*cos(t)+W*sin(t);P.append(p[i]+q*r[i]*lob[k%n]*(1+wob*.5*rnd(-1,1) if wob and k%n else 1));N.append(q);U.append((ou+d/s,ov+k/n*2*pi*r.max()/s))
        if i:
            for k in range(n): a=(i-1)*(n+1)+k;b=a+n+1;F+=[[a,b,a+1],[a+1,b,b+1]]
    P=np.array(P)
    if wob:
        for i in range(m): P[i*(n+1)+n]=P[i*(n+1)]
    T=np.asarray(tint,float);M.add(P,N,U,layer,T,F,0. if sway is None else np.repeat(sway,n+1))
    if caps:
        for i,dr in((0,-1),(m-1,1)):
            X=unit(p[min(i+1,m-1)]-p[max(i-1,0)])*dr;R=P[i*(n+1):i*(n+1)+n];c=p[i];q=R-c;A=np.array([(.5+.48*cos(ph+k/n*2*pi),.5+.48*sin(ph+k/n*2*pi)) for k in range(n)]);M.add(np.r_[[c+X*r[i]*.06],R],X,np.r_[[(.5,.5)],A],end,T*(.95 if end==END else 1),[[0,1+k,1+(k+1)%n] if dr>0 else [0,1+(k+1)%n,1+k] for k in range(n)],0. if sway is None else sway[i])
def face(M,O,S,Y,L,H,layer,tint,cell=1.1,uv=(0,0),s=None,sway=0.):
    """Plain surface from O along S and Y, cut into cells so that shading can vary."""
    a=max(1,int(round(L/cell)));b=max(1,int(round(H/cell)));a,b=(a,b) if Q[0]<2 else (1,1);O=np.asarray(O,float);S=np.asarray(S,float);Y=np.asarray(Y,float);s=s or SCALE[layer];P=[O+S*L*i/a+Y*H*j/b for j in range(b+1) for i in range(a+1)];U=[(uv[0]+L*i/a/s,uv[1]+H*j/b/s) for j in range(b+1) for i in range(a+1)];F=[];w=a+1
    for j in range(b):
        for i in range(a): k=j*w+i;F+=[[k,k+1,k+w+1],[k,k+w+1,k+w]]
    M.add(P,np.cross(S,Y),U,layer,tint,F,sway)
def box(M,c,size,layer,tint,r=.012,R=None): 
    """Block with soft edges, built from a short beam along its longest side."""
    s=np.asarray(size,float);k=int(np.argmax(s));e=np.zeros(3);e[k]=s[k]/2;o=[i for i in range(3) if i!=k];c=np.asarray(c,float);up=np.zeros(3);up[1 if k!=1 else 2]=1;v=1 if k!=1 else 2;w=[i for i in o if i!=v][0]
    if R is not None: R=np.asarray(R);e=R@e;up=R@up
    beam(M,c-e,c+e,s[w],s[v],layer,tint,up,r,end=layer)
def noise3(p,seed=0):
    p=np.asarray(p,float)+seed*17.3;i=np.floor(p).astype(int);f=p-i;f=f*f*(3-2*f)
    def h(x,y,z): v=np.sin(x*127.1+y*311.7+z*74.7+seed)*43758.5453;return v-np.floor(v)
    r=0
    for a in(0,1):
        for b in(0,1):
            for c in(0,1): r=r+h(i[...,0]+a,i[...,1]+b,i[...,2]+c)*np.where(a,f[...,0],1-f[...,0])*np.where(b,f[...,1],1-f[...,1])*np.where(c,f[...,2],1-f[...,2])
    return r
def boulder(M,c,size,layer=ROCK,tint=(1,1,1),n=None,rough=.28,moss=True):
    """Weathered rock: a cube sphere pushed about by noise and cut by a few planes."""
    n=n or [5,3,2][Q[0]];seed=int(rnd(0,999));P=[];F=[];k=0;a=np.linspace(-1,1,n+1)
    for ax in range(3):
        for sg in(-1,1):
            A,B=np.meshgrid(a,a,indexing='ij');q=np.zeros((n+1,n+1,3));q[...,ax]=sg;q[...,(ax+1)%3]=np.tan(A*pi/4);q[...,(ax+2)%3]=np.tan(B*pi/4);P.append(q.reshape(-1,3));I=np.arange((n+1)**2).reshape(n+1,n+1)+k;f=np.concatenate([np.stack([I[:-1,:-1],I[1:,:-1],I[1:,1:]],-1).reshape(-1,3),np.stack([I[:-1,:-1],I[1:,1:],I[:-1,1:]],-1).reshape(-1,3)]);F.append(f if sg>0 else f[:,::-1]);k+=(n+1)**2
    P=np.concatenate(P);P/=np.linalg.norm(P,axis=1,keepdims=True)
    def shape(d):
        r=1+rough*(noise3(d*1.6,seed)-.5)*2+rough*.45*(noise3(d*4.2,seed+1)-.5)*2;g=np.random.default_rng(seed)
        for _ in range(7): t=unit(g.normal(size=3));r=np.minimum(r,g.uniform(.72,.95)/np.maximum(d@t,1e-3))
        return d*r[:,None]*np.asarray(size)/2
    V=shape(P);e=.02;t1=np.cross(P,[.3,.9,.2]);t1/=np.linalg.norm(t1,axis=1,keepdims=True);t2=np.cross(P,t1);nr=lambda d:d/np.linalg.norm(d,axis=1,keepdims=True);N=np.cross(shape(nr(P+t1*e))-V,shape(nr(P+t2*e))-V);N*=np.sign((N*P).sum(1,keepdims=True));N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9)
    s=SCALE[layer];ax=np.repeat(np.repeat(np.arange(3),2),(n+1)**2);U=np.stack([V[np.arange(len(V)),(ax+1)%3],V[np.arange(len(V)),(ax+2)%3]],1)/s+rnd(0,5);T=np.tile(np.asarray(tint,float),(len(V),1))
    if moss: g=np.clip((N[:,1]-.35)*1.5+(noise3(V*2.2,seed+4)-.5)*1.4,0,1)[:,None]*.75;T=T*(1-g)+T*np.array([.48,.62,.25])*g
    M.add(V+np.asarray(c),N,U,layer,T,np.concatenate(F))
def spans(L,y0,y1,holes,step,vary=.25):
    """Courses between y0 and y1 around openings: yields (bottom, top, [(from, to), ...])."""
    B=sorted({y0,y1,*[min(max(h[2],y0),y1) for h in holes],*[min(max(h[3],y0),y1) for h in holes]});o=[]
    for a,b in zip(B,B[1:]):
        if b-a<.02: continue
        n=max(1,round((b-a)/step));w=np.array([1+rnd(-vary,vary) for _ in range(n)]);w=np.r_[0,np.cumsum(w/w.sum())]*(b-a)+a
        for c,d in zip(w,w[1:]):
            cut=[(0,L)]
            for m,wd,h0,h1 in holes:
                if h0<(c+d)/2<h1: cut=[z for x,y in cut for z in((x,min(y,m-wd/2)),(max(x,m+wd/2),y)) if z[1]-z[0]>.03]
            o.append((c,d,cut))
    return o
def split(a,b,lo,hi):
    n=max(1,int(round((b-a)/((lo+hi)/2))));w=np.array([rnd(lo,hi) for _ in range(n)]);w=np.r_[0,np.cumsum(w/w.sum())]*(b-a)+a;return list(zip(w,w[1:]))
UP=np.array([0,1.,0])
class Side:
    """One face of a wall: O = foot of its left end seen from outside, S = to the right, length L, N = outwards."""
    def __init__(s,O,S,L): s.O=np.asarray(O,float);s.S=unit(S);s.L=L;s.N=np.cross(s.S,UP)
    def at(s,x,y,d=0.): return s.O+s.S*x+UP*y+s.N*d
def backing(M,W,y0,y1,holes,tint,d):
    """Dark layer behind boards, so that no daylight shows between them."""
    for a,b,cut in spans(W.L,y0,y1,holes,9):
        for x,y in cut: face(M,W.at(x,a,d-.03),W.S,UP,y-x,b-a,WOOD,(.3,.27,.24),cell=2.5)
def boards(M,W,y0,y1,holes,layer,tint,h=.18,lap=.0,long=(1.6,2.8),d=0.,t=.02,k=.14,flat=PLANKH):
    if Q[0]:
        for a,b,cut in spans(W.L,y0,y1,holes,9): 
            for x,y in cut: face(M,W.at(x,a,d),W.S,UP,y-x,b-a,flat,np.asarray(tint)*FLAT.get((layer,flat),1.),uv=(x/2.2,a/2.2))
        return
    backing(M,W,y0,y1,holes,tint,d)
    for a,b,cut in spans(W.L,y0,y1,holes,h,.1):
        for x,y in cut:
            for u,v in split(x,y,*long): Y=unit(UP-W.N*lap) if lap else UP;board(M,W.at((u+v)/2,(a+b)/2,d+rnd(0,.006)+lap*.5*h),W.S,Y,v-u-.004,b-a+(.02 if lap else -.006),layer,jit(tint,k),t=t+(.012 if lap else 0),skew=rnd(-.02,.02))
FLAT={}
def upright(M,W,y0,y1,holes,layer,tint,w=.17,batten=0.,d=0.,t=.02,k=.14,flat=PLANKV,top=None):
    """Standing boards; `top(x)` cuts them along a slope."""
    if Q[0] and top is None:
        for a,b,cut in spans(W.L,y0,y1,holes,9):
            for x,y in cut: face(M,W.at(x,a,d),W.S,UP,y-x,b-a,flat,np.asarray(tint)*FLAT.get((layer,flat),1.),uv=(x/2.2,a/2.2))
        return
    if Q[0]:
        n=max(2,int(W.L/1.2))//2*2;X=np.linspace(0,W.L,n+1);P=[];U=[];F=[]
        for x in X: P+=[W.at(x,y0,d),W.at(x,max(y0,top(x)),d)];U+=[(x/2.2,0),(x/2.2,(max(y0,top(x))-y0)/2.2)]
        for i in range(n): F+=[[2*i,2*i+2,2*i+3],[2*i,2*i+3,2*i+1]]
        M.add(P,W.N,U,flat,np.asarray(tint)*FLAT.get((layer,flat),1.),F);return
    if top is None: backing(M,W,y0,y1,holes,tint,d)
    else: M.add([W.at(0,y0,d-.03),W.at(W.L,y0,d-.03),*[W.at(x,max(y0,top(x)),d-.03) for x in np.linspace(W.L,0,9)]],W.N,[(0,0)]*11,WOOD,(.3,.27,.24),[[0,i,i+1] for i in range(1,10)])
    edges=sorted({0,W.L,*[m-wd/2 for m,wd,_,_ in holes],*[m+wd/2 for m,wd,_,_ in holes]});edges=[e for e in edges if -1e-6<=e<=W.L+1e-6];s=SCALE[layer]
    for e0,e1 in zip(edges,edges[1:]):
        if e1-e0<.02: continue
        for a,b in split(e0,e1,w*.85,w*1.2):
            c=(a+b)/2;Y=[(y0,y1 if top is None else top(c))]
            for m,wd,h0,h1 in holes:
                if abs(c-m)<wd/2: Y=[z for p,q in Y for z in((p,min(q,h0)),(max(p,h1),q)) if z[1]-z[0]>.03]
            for p,q in Y:
                if q-p<.05: continue
                if top is None: board(M,W.at(c,(p+q)/2,d+rnd(0,.005)),UP,-W.S,q-p+rnd(-.01,.0),b-a-.006,layer,jit(tint,k),t=t)
                else:
                    ta,tb=max(p,top(a)),max(p,top(b));o=(rnd(0,7),rnd(0,7));dd=d+rnd(0,.005);M.add([W.at(a+.003,p,dd),W.at(b-.003,p,dd),W.at(b-.003,tb,dd),W.at(a+.003,ta,dd)],W.N,[(o[0]+p/s,o[1]+b/s),(o[0]+p/s,o[1]+a/s),(o[0]+tb/s,o[1]+a/s),(o[0]+ta/s,o[1]+b/s)],layer,jit(tint,k),QUAD)
                q2=q if top is None else top(b)
                if batten and b<e1-.01 and q2-p>.05: board(M,W.at(b,(p+q2)/2,d+.03),UP,-W.S,q2-p,.05,layer,jit(tint,k),.007,.03)
def stones(M,W,y0,y1,holes,tint,h=.26,w=.42,d=0.,bump=.045,layer=ROCK,mortar=(.62,.58,.52),k=.2,flat=SLATE,ft=(1,1,1),corner=True):
    """Coursed rubble: every stone a domed cushion with its own outline in front of a bed of mortar."""
    if Q[0]:
        for a,b,cut in spans(W.L,y0,y1,holes,9):
            for x,y in cut: face(M,W.at(x,a,d+.01),W.S,UP,y-x,b-a,flat,ft,uv=(x/2.4,a/2.4))
        return
    for a,b,cut in spans(W.L,y0,y1,holes,9):
        for x,y in cut: face(M,W.at(x,a,d-.012),W.S,UP,y-x,b-a,PLASTER,mortar,cell=1.6,uv=(x/2.4,a/2.4))
    s=SCALE[layer]
    for a,b,cut in spans(W.L,y0,y1,holes,h,.28):
        for x,y in cut:
            H=b-a
            for u,v in split(x,y,w*.6,w*1.45):
                g=.012;end=.05 if corner and (u<.02 or v>W.L-.02) else 0;cx,cy=(u+v)/2,(a+b)/2;l,t=(v-u)/2-g,H/2-g;pts=[]
                for i,j in((-1,-1),(1,-1),(1,1),(-1,1)):
                    c=min(l,t)*rnd(.18,.5);p0=(i*l,j*(t-c*rnd(.6,1.)));p1=(i*(l-c),j*t);pts+=[p0,p1] if i*j>0 else [p1,p0]
                pts=np.array(pts)+np.array([[rnd(-.012,.012),rnd(-.01,.01)] for _ in range(8)]);D=bump*rnd(.45,1.25);o=(rnd(0,5),rnd(0,5));P=[];N=[];U=[];tl=rnd(-.35,.35),rnd(-.3,.3)
                for f,z,e in((1.,-.012,1.4),(.80,D*.86,.42)):
                    for q in pts: x_,y_=q*f;P.append(W.at(cx+x_,cy+y_,d+z+(tl[0]*x_+tl[1]*y_)*.12*(f<1)));N.append(W.N+(W.S*q[0]/l+UP*q[1]/t)*e+(W.S*-tl[0]+UP*-tl[1])*.12);U.append((o[0]+x_/s,o[1]+y_/s))
                P.append(W.at(cx,cy,d+D));N.append(W.N);U.append(o);T=jit(tint,k)*np.array([1+rnd(-.05,.07),1,1+rnd(-.08,.05)]);F=[]
                for i in range(8): j=(i+1)%8;F+=[[i,j,8+j],[i,8+j,8+i],[8+i,8+j,16]]
                M.add(P,N,U,layer,T,F)
def quoins(M,x,z,y0,y1,sx,sz,tint,h=.32,t=.05):
    """Big dressed stones that tie a corner together; sx, sz point outwards."""
    if Q[0]: return
    y=y0;i=0
    while y<y1-.08:
        q=min(rnd(h*.8,h*1.2),y1-y);a,b=(.52,.30) if i%2 else (.30,.52);a*=rnd(.85,1.1);b*=rnd(.85,1.1);box(M,(x+sx*(t-a/2),y+q/2,z+sz*(t-b/2)),(a,q-.018,b),ROCK,jit(tint,.16),.03);y+=q;i+=1
def slab(M,c,size,a=0.,layer=ROCK,tint=(1,1,1)): 
    n=7 if Q[0]==0 else 5;s=SCALE[layer];o=(rnd(0,5),rnd(0,5));R=[(cos(a+t)*size[0]/2*rnd(.85,1.06),sin(a+t)*size[2]/2*rnd(.85,1.06)) for t in np.linspace(0,2*pi,n,False)];P=[];N=[];U=[];F=[]
    for f,y,ny in((1.03,-size[1],.1),(1,-.012,.5),(.9,0,1.2)):
        for x,z in R: P.append((c[0]+x*f,c[1]+y,c[2]+z*f));N.append((x,ny*size[0]*.6,z));U.append((o[0]+x*f/s,o[1]+(z*f+y)/s))
    P.append(c);N.append((0,1,0));U.append(o)
    for k in range(2):
        for i in range(n): j=(i+1)%n;F+=[[k*n+i,(k+1)*n+i,(k+1)*n+j],[k*n+i,(k+1)*n+j,k*n+j]]
    F+=[[2*n+i,3*n,2*n+(i+1)%n] for i in range(n)];M.add(P,N,U,layer,tint,F)
def fringe(M,a,b,out,drop,n,tint,layer=THATCH,w=.05,sway=0.):
    """Loose straw or grass along an edge: thin leaves that hang or stand."""
    if Q[0]: return
    a=np.asarray(a,float);b=np.asarray(b,float);X=unit(b-a);L=np.linalg.norm(b-a);s=SCALE[layer]
    for _ in range(int(n*L)):
        p=a+X*rnd(0,L);k=rnd(.6,1.25);q=p+np.asarray(out)*k*rnd(.6,1.3)+UP*drop*k+X*rnd(-.07,.07);ww=w*rnd(.6,1.3);n_=unit(np.cross(X,q-p));n_=n_ if n_[1]>0 else -n_;o=rnd(0,5);M.add([p-X*ww,p+X*ww,(p+q)/2+X*ww*.7+n_*.02,(p+q)/2-X*ww*.7+n_*.02,q],n_,[(0,o),(ww*2/s,o),(ww*2/s,o+.1),(0,o+.1),(ww/s,o+.2)],layer,jit(tint,.25),[[0,1,2],[0,2,3],[3,2,4],[1,0,2],[2,0,3],[2,3,4]],[0,0,sway*.5,sway*.5,sway])
def tuft(M,c,r,h,n,tint,tip,sway=.4,w=.012):
    """Bunch of grass or leaves."""
    if Q[0]>1: return
    n=n if Q[0]==0 else max(3,n//4);w=w if Q[0]==0 else w*2.2
    for _ in range(n):
        a=rnd(0,6.28);k=rnd(.55,1.2);d=np.array([cos(a),0,sin(a)]);p=np.asarray(c,float)+d*r*rnd(0,.6);t=np.array([-d[2],0,d[0]])*w*k;m=p+d*r*.35*k+UP*h*.62*k;q=p+d*r*k*rnd(.6,1.3)+UP*h*k*rnd(.75,1.);nn=unit(d*.3+UP);g=jit(tint,.2);M.add([p-t,p+t,m+t*.8,m-t*.8,q],nn,[(0,0)]*5,PLAIN,[g*.55,g*.55,g,g,np.asarray(tip)*rnd(.8,1.15)],[[0,1,2],[0,2,3],[3,2,4],[1,0,2],[2,0,3],[2,3,4]],[0,0,sway*.35,sway*.35,sway],[.5,.5,.9,.9,1])
