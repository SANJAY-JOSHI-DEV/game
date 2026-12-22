"""Trees by space colonisation inside the real crowns of scanned trees (see crowns.py). usage: trees.py <out folder> <crowns.npz>. COLOR_0 = (wind sway, crown AO, phase). Y up, metres."""
import sys,os;sys.path.insert(0,os.path.dirname(__file__))
from glbstatic import *;from scipy.spatial import cKDTree
def grow(seed,A,trunk,step=.32,kill=.55,infl=2.6,lean=.0):
    q=np.random.default_rng(seed);P=[np.zeros(3)];par=[-1];d=np.array([lean,1,lean*.5]);t=0
    while t<trunk:
        d=d+q.normal(size=3)*[.10,.02,.10];d/=np.linalg.norm(d);P.append(P[-1]+d*step);par.append(len(P)-2);t=P[-1][1]
    for it in range(120):
        if not len(A): break
        N=np.array(P);dist,i=cKDTree(N).query(A);ok=dist<infl if it>12 else dist<99
        if not ok.any(): break
        v=(A-N[i]);v/=np.linalg.norm(v,axis=1,keepdims=True);acc=np.zeros_like(N);np.add.at(acc,i[ok],v[ok]);k=np.nonzero(np.abs(acc).sum(1)>0)[0]
        for j in k:
            e=acc[j]/np.linalg.norm(acc[j])+q.normal(size=3)*.18+np.array([0,.06,0]);e/=np.linalg.norm(e);P.append(N[j]+e*step);par.append(j)
        dist,_=cKDTree(np.array(P)).query(A);A=A[dist>kill]
        if len(P)>5200: break
    return np.array(P),np.array(par)
def tree(P,par,base_r,tip=.012,exp=2.35):
    n=len(P);kids=[[] for _ in range(n)]
    for i in range(1,n): kids[par[i]].append(i)
    r=np.zeros(n)
    for i in range(n-1,-1,-1): r[i]=(sum(r[k]**exp for k in kids[i]))**(1/exp) if kids[i] else tip
    r*=base_r/r[0];r[0:3]*=[1.45,1.14,1.03];return kids,r
def tubes(P,par,kids,r,rmin,seg,H,skip=1):
    m=MB();st=[(0,None)]
    while st:
        i,p0=st.pop();ch=[i] if p0 is None else [p0,i];
        while True:
            K=[k for k in kids[ch[-1]] if r[k]>rmin]
            if not K: break
            K.sort(key=lambda k:-r[k]);st+=[(k,ch[-1]) for k in K[1:]];ch.append(K[0])
        if len(ch)<2: continue
        ch=[ch[0]]+ch[1:-1:skip]+[ch[-1]] if skip>1 else ch
        pts=P[ch].copy();rr=r[ch].copy()
        if p0 is not None: rr[0]=min(rr[0],rr[1]*1.25)
        z=np.linspace(0,1,len(ch));rr*=np.clip((1-z)*2.2+.06,0,1) if p0 is not None else np.clip((1-z)*3.5+.06,0,1)
        S=max(3,seg if rr[1]>.09 else seg-2 if rr[1]>.04 else 3);T=np.gradient(pts,axis=0);T/=np.maximum(np.linalg.norm(T,axis=1,keepdims=True),1e-6);u=np.cross(T[0],[.31,.2,.9]);V=[];N=[];U=[];C=[];F=[];L=0
        for k in range(len(ch)):
            u=u-T[k]*(u@T[k]);u/=np.linalg.norm(u);w=np.cross(T[k],u);L+=np.linalg.norm(pts[k]-pts[k-1]) if k else 0;y=pts[k][1]/H
            for j in range(S+1):
                a=j/S*2*np.pi;d=u*np.cos(a)+w*np.sin(a);bump=1+.05*np.sin(a*3+k*.4)*(rr[k]>.12)+(.16*max(0,np.sin(a*5+1))*(k<1) if p0 is None else 0);V.append(pts[k]+d*rr[k]*bump);N.append(d);U.append((j/S*max(1,round(rr[0]*2*np.pi/.55)),L/1.1));C.append((np.clip(y-.25,0,1)**1.5*.5+(.1 if rr[k]<.05 else 0),.45+.55*min(1,y*1.2) if y<.5 else .6,.5))
            if k:
                for j in range(S): b=k*(S+1)+j;F+=[[b-S-1,b,b+1],[b-S-1,b+1,b-S]]
        m.add(V,N,U,C,F)
    return m.out()
def thin(P,n,q):
    """About n evenly spread points of P."""
    lo,hi=.02,6.
    for _ in range(22):
        m=(lo+hi)/2;o=q.random(3)*m;c=len(np.unique(np.floor((P+o)/m),axis=0));lo,hi=(m,hi) if c>n else (lo,m)
    _,i=np.unique(np.floor((P+o)/hi),axis=0,return_inverse=True);i=i.ravel();k=np.bincount(i);C=np.stack([np.bincount(i,P[:,a])/k for a in range(3)],1);return C
def light(X,P,cell=.55):
    """How much sky reaches each point through the leaves: rays through a leaf density grid."""
    lo=P.min(0)-2;G=np.zeros(np.ceil((P.max(0)+2-lo)/cell).astype(int)+1);np.add.at(G,tuple(((P-lo)/cell).astype(int).T),1);G=np.minimum(G/np.percentile(G[G>0],70),1.6)
    k=np.arange(40);y=1-(k+.5)/40*1.25;a=k*2.39996;r=np.sqrt(np.maximum(0,1-y*y));D=np.stack([r*np.cos(a),y,r*np.sin(a)],1);T=np.zeros(len(X))
    for d in D:
        o=np.zeros(len(X))
        for t in np.arange(.5,9,.55):
            c=((X+d*t-lo)/cell).astype(int);ok=((c>=0)&(c<G.shape)).all(1);o[ok]+=G[tuple(c[ok].T)]
        T+=np.exp(-.42*o)*(.6+.4*max(d[1],0))
    T/=np.percentile(T,96);return np.clip(T,0,1)
def cards(X,dirs,ao,size,q,ctr,rad,H,cells,droop,flat=0.,wide=.5):
    m=MB()
    for p,d,l in zip(X,dirs,ao):
        s=size*q.uniform(.78,1.25);cell=cells[q.integers(len(cells))];d=d+q.normal(size=3)*(.30 if not flat else .10);d[1]-=droop;d/=np.linalg.norm(d);out=(p-ctr)/rad;nn=(q.normal(size=3)*.7+out) if not flat else np.array([0,1,0])+q.normal(size=3)*flat;nn-=d*(nn@d);nn/=np.linalg.norm(nn);sd=np.cross(d,nn);u0,v0=(cell%2)*.5,(cell//2)*.5;V=[];N=[];U=[];C=[];ph=q.random()
        for a in(0,1):
            for b in(-1,1):
                x=p+d*s*(a-.45)+sd*b*s*wide-nn*.16*s*(a*a);V.append(x);o=(x-ctr)/rad;o=o/(np.linalg.norm(o)+1e-6)*.8+nn*.35+np.array([0,.3,0]);N.append(o/np.linalg.norm(o));U.append((u0+.5*(b*.5+.5),v0+.5*(1-a)));C.append((np.clip(x[1]/H,0,1)*.6+.2+.2*a,np.clip(l*(.82+.18*a),0,1),ph))
        m.add(V,N,U,C,[[0,1,3],[0,3,2]])
    return m.out()
R=np.load(sys.argv[2])
def shape(key,box,H):
    L,W=R[key+'_leaf'][:,:3],R[key+'_wood'][:,:3];L,W=[p[(p[:,0]>box[0])&(p[:,0]<box[1])] for p in(L,W)];b=W[W[:,1]<.4].mean(0);k=H/(L[:,1].max());o=np.array([b[0],0,b[2]]);return (L-o)*k,(W-o)*k
def broad(name,seed,key,H,trunk,base_r,cells,size,n0,n1,step=.32,box=(-99,99)):
    L,W=shape(key,box,H);q=np.random.default_rng(seed);up=W[W[:,1]>trunk];A=np.concatenate([thin(up,1500,q),thin(L,900,q)]);t=W[np.abs(W[:,1]-trunk)<.4];c=t.mean(0) if len(t) else np.zeros(3);P,par=grow(seed,A,trunk,step,lean=0);sh=np.clip(P[:,1:2]/trunk,0,1)**1.5
    kids,r=tree(P,par,base_r);ctr=(L.min(0)+L.max(0))/2;rad=(L.max(0)-L.min(0))/2;o={};kd=cKDTree(P);D=np.array([P[i]-P[max(par[i],0)] for i in range(len(P))]);D/=np.maximum(np.linalg.norm(D,axis=1,keepdims=True),1e-6)
    for l,n,s,rm,sg,sk in((0,n0,size,.13,8,2),(1,n1,size*2.0,.27,5,4)):
        X=thin(L,n,q);_,i=kd.query(X);d=D[i]*.8+(X-P[i])*.8+(X-ctr)/rad*.45;o[f'{name}_b{l}:bark']=tubes(P,par,kids,r,base_r*rm,sg,H,sk);o[f'{name}_l{l}:leaf']=cards(X,d/np.linalg.norm(d,axis=1,keepdims=True),light(X,L),s,q,ctr,rad,H,cells,.12)
    return o
def conifer(name,seed,key,H,base_r,size,n0,n1,box):
    L,W=shape(key,box,H);q=np.random.default_rng(seed);ys=np.linspace(0,H*.985,16);P=[]
    for y in ys: c=W[(np.abs(W[:,1]-y)<.5)&(np.hypot(W[:,0],W[:,2])<.9)];P.append([*(np.median(c[:,[0,2]],0) if len(c) and y>.4 else (0,0)),y])
    P=np.array(P)[:,[0,2,1]];par=np.arange(-1,15);kids=[[i+1] if i<15 else [] for i in range(16)];r=base_r*(1-np.linspace(0,1,16)**.9*.97);r[0]*=1.4;ctr=np.array([0,H*.5,0]);rad=np.array([H*.2,H*.55,H*.2]);o={}
    for l,n,s,sg in((0,n0,size,8),(1,n1,size*1.75,5)):
        X=thin(L,n,q);ax=np.stack([np.interp(X[:,1],P[:,1],P[:,a]) for a in range(3)],1);d=X-ax;d[:,1]=0;h=np.linalg.norm(d,axis=1,keepdims=True);d/=np.maximum(h,.05);d[:,1]=-.18+.75*(X[:,1]/H)**3;o[f'{name}_b{l}:bark']=tubes(P,par,kids,r,0,sg,H,1+l*2);o[f'{name}_l{l}:leaf']=cards(X,d/np.linalg.norm(d,axis=1,keepdims=True),light(X,L),s,q,ctr,rad,H,[3],.0,.42,.52)
    return o
o={}
o|=broad('oakA',11,'jacaranda_tree',11.2,2.2,.33,[0,1,2],1.08,1700,330)
o|=broad('oakB',23,'island_tree_01',7.6,1.7,.25,[0,1],.86,1250,240,.28)
o|=broad('oakC',31,'island_tree_02',6.6,2.0,.23,[2,0],.86,1050,210,.28)
o|=conifer('pine',5,'fir_tree_01',14,.25,1.5,620,170,(-3.4,3.38))
o|=conifer('pineB',6,'pine_sapling_medium',11.5,.21,1.45,560,150,(-3,3))
write(sys.argv[1]+'/trees.glb',o)
