"""Trees by space colonisation. COLOR_0 = (wind sway, crown AO, phase). Y up, metres."""
import sys,os;sys.path.insert(0,os.path.dirname(__file__))
from glbstatic import *;from scipy.spatial import cKDTree
def grow(seed,H,blobs,trunk,step=.32,n=1500,kill=.55,infl=2.6,lean=.0):
    q=np.random.default_rng(seed);A=[]
    for (c,r) in blobs:
        u=q.normal(size=(int(n*np.prod(r)**(2/3)/sum(np.prod(b[1])**(2/3) for b in blobs)),3));u/=np.linalg.norm(u,axis=1,keepdims=True);A.append(np.array(c)+u*(q.random((len(u),1))**.38)*np.array(r))
    A=np.concatenate(A);P=[np.zeros(3)];par=[-1];d=np.array([lean,1,lean*.5]);t=0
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
def cards(pos,dirs,size,q,ctr,rad,H,cells,droop=.15,bend=True):
    m=MB()
    for p,d in zip(pos,dirs):
        s=size*q.uniform(.75,1.25);cell=cells[q.integers(len(cells))];d=d+q.normal(size=3)*.35;d[1]-=droop;d/=np.linalg.norm(d);out=(p-ctr)/rad;nn=q.normal(size=3)*.7+out;nn-=d*(nn@d);nn/=np.linalg.norm(nn);sd=np.cross(d,nn);u0,v0=(cell%2)*.5,(cell//2)*.5
        V=[];N=[];U=[];C=[];dep=np.clip(np.linalg.norm(out),0,1.15);ao=.30+.70*dep**2.2*(.78+.22*np.clip(out[1]+.6,0,1));ph=q.random()
        for a in(0,1):
            for b in(-1,1):
                x=p+d*s*(a-.06)+sd*b*s*.5-nn*(.18*s if bend else 0)*(a*a);V.append(x);o=(x-ctr)/rad;o=o/np.linalg.norm(o)*.8+nn*.35+np.array([0,.25,0]);N.append(o/np.linalg.norm(o));U.append((u0+.5*(b*.5+.5),v0+.5*(1-a)));C.append((np.clip(x[1]/H,0,1)*.6+.25+.15*a,ao*(.85+.15*a),ph))
        m.add(V,N,U,C,[[0,1,3],[0,3,2]])
    return m.out()
def make(name,seed,H,blobs,trunk,base_r,cells,size,n0,n1,**k):
    P,par=grow(seed,H,blobs,trunk,**k);kids,r=tree(P,par,base_r);q=np.random.default_rng(seed+9);ctr=np.average([b[0] for b in blobs],axis=0,weights=[np.prod(b[1]) for b in blobs]);ext=P[P[:,1]>trunk*.9];rad=np.maximum(np.abs(ext-ctr).max(0),.8)*1.02
    thin=np.nonzero((r<np.percentile(r,62))&(P[:,1]>trunk*.8))[0];D=np.array([P[i]-P[par[i]] for i in range(1,len(P))]);D=np.r_[[[0,1,0]],D];D/=np.maximum(np.linalg.norm(D,axis=1,keepdims=True),1e-6);o={}
    a=q.choice(thin,n0,n0>len(thin));b=q.choice(thin,n1,n1>len(thin));J=lambda i:P[i]+q.normal(size=(len(i),3))*.16
    o[name+'_b0:bark']=tubes(P,par,kids,r,base_r*.13,8,H,2);o[name+'_l0:leaf']=cards(J(a),D[a],size,q,ctr,rad,H,cells)
    o[name+'_b1:bark']=tubes(P,par,kids,r,base_r*.27,5,H,4);o[name+'_l1:leaf']=cards(J(b),D[b],size*2.1,q,ctr,rad,H,cells);return o
def pine(name,seed,H,base_r,n0,n1):
    q=np.random.default_rng(seed);P=[np.array([0,y,0.]) for y in np.linspace(0,H,14)]
    for i in range(1,14): P[i][[0,2]]=q.normal(size=2)*.05*i/3
    P=np.array(P);par=np.arange(-1,13);kids=[[i+1] if i<13 else [] for i in range(14)];r=base_r*(1-np.linspace(0,1,14)**.9*.97);r[0]*=1.4;o={};ctr=np.array([0,H*.5,0]);rad=np.array([H*.24,H*.55,H*.24])
    def fronds(n,sz):
        pos=[];dr=[];S=[]
        for k in range(n):
            t=(k+.5)/n;y=H*(.10+.88*t**.85);a=k*2.39996+q.normal()*.2;R=H*.235*(1-t)**.85+.12;d=np.array([np.cos(a),-.30+.80*t,np.sin(a)]);b=np.array([0,y,0]);m=max(1,int(np.ceil(R/(sz*.75))))
            for j in range(m): pos.append(b+d*R*(j/m));dr.append(d+q.normal(size=3)*.06)
        return np.array(pos),np.array(dr)
    for l,n,s,sg in((0,n0,H*.125,8),(1,n1,H*.17,5)):
        o[f'{name}_b{l}:bark']=tubes(P,par,kids,r,0,sg,H,1+l*3);p,d=fronds(n,s);m=MB()
        for x,e in zip(p,d):
            e/=np.linalg.norm(e);sd=np.cross(e,[0,1,0]);sd/=np.linalg.norm(sd);up=np.cross(sd,e);ph=q.random();ro=q.normal()*.35;sd=sd*np.cos(ro)+up*np.sin(ro);z=s*q.uniform(.85,1.2);dist=np.hypot(x[0],x[2])/(H*.235*(1-x[1]/H)**.85+.12);V=[];N=[];U=[];C=[]
            for a in(0,1):
                for b in(-1,1): w=x+e*z*(a-.05)+sd*b*z*.52-np.array([0,.16*z*a*a,0]);V.append(w);nn=np.array([w[0],.55*H*.2+.4,w[2]]);N.append(nn/np.linalg.norm(nn));U.append((.5+.5*(b*.5+.5),.5+.5*(1-a)));C.append((x[1]/H*.45+.1+.2*a,.32+.68*np.clip(dist*.8+.35*a,0,1),ph))
            m.add(V,N,U,C,[[0,1,3],[0,3,2]])
        o[f'{name}_l{l}:leaf']=m.out()
    return o
o={}
o|=make('oakA',11,9.5,[((0,6.3,0),(3.6,2.5,3.6)),((-2.4,5.2,1.0),(2.0,1.4,1.9)),((2.3,5.6,-1.2),(2.1,1.5,2.0)),((.6,7.6,.4),(2.0,1.5,2.0))],2.3,.31,[0,1,2],1.02,1700,230,lean=.10)
o|=make('oakB',23,7.4,[((0,5.0,0),(2.5,2.1,2.5)),((1.3,4.1,1.0),(1.5,1.1,1.5)),((-1.2,4.5,-.9),(1.5,1.3,1.4))],1.7,.24,[0,1],.90,1150,160,step=.28,lean=-.14,n=1100)
o|=pine('pine',5,13,.24,300,84)
write(sys.argv[1]+'/trees.glb',o)
