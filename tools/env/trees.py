"""Eight kinds of tree grown from rules: skeleton first, then bark tubes with root flare, then twig cards (see leafcards.py) on the thin ends.
usage: trees.py <out folder>. Y up, metres. COLOR_0 = (bend: height in the tree, light in the crown, phase of its limb, alpha: bark layer / 4 on wood, flutter on leaves)."""
import sys,os;sys.path.insert(0,os.path.dirname(__file__))
from glbstatic import *;from scipy.spatial import cKDTree
un=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
# ---- skeletons: a list of limbs, each limb = (points, radii, phase, level)
def smooth(X,k=2):
    X=X.copy()
    for _ in range(k): X[1:-1]=(X[:-2]+2*X[1:-1]+X[2:])/4
    return X
def colon(seed,A,trunk,base,step=.30,kill=.55,infl=2.4,tip=.011,exp=2.3,lean=(0,0),up=.07,start=None):
    """Space colonisation for broad crowns: grows towards the points A."""
    q=np.random.default_rng(seed);P=[np.zeros(3)];par=[-1];d=np.array([lean[0],1,lean[1]]);A=A.copy()
    while P[-1][1]<trunk: d=un(d+q.normal(size=3)*[.09,.0,.09]+np.array([-P[-1][0]*.05,.1,-P[-1][2]*.05]));P.append(P[-1]+d*step);par.append(len(P)-2)
    for it in range(110):
        if not len(A): break
        N=np.array(P);dist,i=cKDTree(N).query(A);ok=dist<(infl if it>14 else 99);
        if not ok.any(): break
        acc=np.zeros_like(N);np.add.at(acc,i[ok],un(A-N[i])[ok])
        for j in np.nonzero(np.abs(acc).sum(1)>0)[0]:
            if j<len(P) and N[j][1]<trunk*.72: continue
            e=un(un(acc[j])+q.normal(size=3)*.20+np.array([0,up,0]));P.append(N[j]+e*step);par.append(j)
        dist,_=cKDTree(np.array(P)).query(A);A=A[dist>kill]
        if len(P)>4200: break
    P=np.array(P);par=np.array(par);n=len(P);kids=[[] for _ in range(n)]
    for i in range(1,n): kids[par[i]].append(i)
    r=np.zeros(n)
    for i in range(n-1,-1,-1): r[i]=(sum(r[k]**exp for k in kids[i]))**(1/exp) if kids[i] else tip
    r=np.maximum(r*base/r[0],.006);r[1:]=np.minimum(r[1:],r[par[1:]]);L=[];st=[(0,None,.0,0)]
    while st:
        i,p0,ph,lv=st.pop();ch=[i] if p0 is None else [p0,i]
        while kids[ch[-1]]:
            K=sorted(kids[ch[-1]],key=lambda k:-r[k]);
            for k in K[1:]: st.append((k,ch[-1],q.random() if lv<1 else ph,lv+1))
            ch.append(K[0])
        X=smooth(P[ch]);R=r[ch].copy()
        if p0 is not None: X[0]=P[p0];R[0]=min(R[0],R[1]*1.15)
        L.append((X,R,ph,lv))
    return L
def limb(q,p,d,L,r0,r1,n,bend=0.,wob=.10,sag=0.):
    """One free limb: starts at p along d, turns up (bend) or down (sag) towards its end."""
    X=[np.array(p,float)];d=un(np.array(d,float))
    for i in range(n): t=(i+1)/n;d=un(d+q.normal(size=3)*wob*(L/n)**.5+np.array([0,(bend-sag*t*2)/n*1.6,0]));X.append(X[-1]+d*L/n)
    t=np.linspace(0,1,n+1);return np.array(X),r0+(r1-r0)*t**.85
def along(X,R,t): k=t*(len(X)-1);i=min(int(k),len(X)-2);f=k-i;return X[i]+(X[i+1]-X[i])*f,R[i]+(R[i+1]-R[i])*f,un(X[i+1]-X[i])
def leader(seed,H,base,first,n,length,angle,bend=0.,sag=0.,sub=0,sublen=.45,lean=.02,wob=.06,whorl=0,thick=.42,top=.985,subang=.7):
    """A straight leader with limbs around it: birch, fir, pine, saplings, dead snags. length and angle (from the vertical) are functions of the height 0..1."""
    q=np.random.default_rng(seed);X,R=limb(q,(0,0,0),(lean,1,lean*.4),H*top,base,base*.05,18,.05,wob*.5);out=[(X,R,0.,0)];az=q.random()*6.28
    for i in range(n):
        t=first+(1-first)*(i+q.random()*.6)/n;
        if whorl: t=first+(1-first)*((i//whorl)+.12*q.random())/(n/whorl)
        t=min(t,.985);az+=2.39996 if not whorl else 6.283/whorl+q.normal()*.22;p,r,d=along(X,R,t);a=angle(t)+q.normal()*.10;s=length(t)*q.uniform(.78,1.18)
        if s<.12: continue
        dr=np.array([np.cos(az)*np.sin(a),np.cos(a),np.sin(az)*np.sin(a)]);ph=q.random();Y,S=limb(q,p,dr,s,max(min(r*thick*2,.02+s*.018),.012),.006,max(4,int(s*2.4)),bend,wob*1.6,sag);out.append((Y,S,ph,1))
        for k in range(sub if s>.7 else 0):
            u=.30+.62*(k+q.random()*.5)/sub;p2,r2,d2=along(Y,S,u);sd=un(np.cross(d2,[0,1,0])*(1 if k%2 else -1)+q.normal(size=3)*.25);dd=un(d2*np.cos(subang)+sd*np.sin(subang)+np.array([0,.08,0]));Z,T=limb(q,p2,dd,s*sublen*(1.15-u*.7),max(r2*.6,.008),.005,4,bend,wob*1.6,sag);out.append((Z,T,ph,2))
    return out
# ---- wood
def tubes(L,rmin,seg,H,layer,skip=1,flare=.9,lobes=5,cap=False):
    m=MB();bend=lambda X,lv:min(max(X[1]/H,0)**1.6,1)
    for X,R,ph,lv in L:
        k=np.nonzero(R>rmin)[0]
        if lv and (R[min(1,len(R)-1)]<rmin or len(k)<2): continue
        e=min(k[-1]+1,len(X)-1);X,R=X[:e+1],R[:e+1].copy()
        if lv==0:                                                                       # rings close together where the roots spread
            t=np.r_[-.25,0,.12,.28,.50,.85,1.35] if skip==1 else np.r_[-.25,0,.35,1.0];y=X[:,1];keep=y>t[-1]+.25;Q=np.stack([np.interp(t,y,X[:,a]) for a in range(3)],1);Q[:,1]=t;X=np.r_[Q,X[keep][::skip]] if skip>1 else np.r_[Q,X[keep]];R=np.r_[np.interp(np.maximum(t,0),y,R),R[keep][::skip]]
        elif skip>1: i=np.unique(np.r_[np.arange(0,len(X),skip),len(X)-1]);X,R=X[i],R[i]
        if lv: R[-1]=min(R[-1],.012)
        S=seg if lv==0 else max(3,seg//2+1 if R[0]>.09 else 4 if R[0]>.04 else 3);T=un(np.gradient(X,axis=0));u=np.cross(T[0],[.31,.2,.9]);V=[];N=[];U=[];C=[];F=[];l=0;rep=max(1,round(R[min(6,len(R)-1)]*2*np.pi/.9))
        for i in range(len(X)):
            u=un(u-T[i]*(u@T[i]));w=np.cross(T[i],u);l+=np.linalg.norm(X[i]-X[i-1]) if i else 0;y=X[i][1];f=np.exp(-max(y,0)/.34) if lv==0 else 0
            for j in range(S+1):
                a=j/S*2*np.pi;d=u*np.cos(a)+w*np.sin(a);lob=(.5+.5*np.sin(a*lobes+1.3+.6*np.sin(a*2)))**1.5;b=1+(.06*np.sin(a*3+i*.5)+.04*np.sin(a*5-i*.8))*(R[i]>.10)+f*flare*(.25+1.5*lob);V.append(X[i]+d*R[i]*b);N.append(un(d+np.array([0,.55*f,0])));U.append((j/S*rep,l/1.15));C.append((bend(X[i],lv),.40+.60*min(1,(y+.1)*1.6) if lv==0 and y<.5 else .92-.30*min(1,lv*.5+y/H*.5),ph,layer/4))
            if i:
                for j in range(S): b=i*(S+1)+j;F+=[[b-S-1,b,b+1],[b-S-1,b+1,b-S]]
        m.add(V,N,U,C,F)
        if cap: n=(len(X)-1)*(S+1);m.add([X[-1]+T[-1]*R[-1]*.6]+V[n:],[T[-1]]*(S+2),[(.5,.5)]*(S+2),[C[-1]]*(S+2),[[0,j+2,j+1] for j in range(S)])
    return m.out()
# ---- leaves
def light(X,P,cell=.55):
    """How much sky reaches each point through the leaves: rays through a leaf density grid."""
    lo=P.min(0)-2;G=np.zeros(np.ceil((P.max(0)+2-lo)/cell).astype(int)+1);np.add.at(G,tuple(((P-lo)/cell).astype(int).T),1);G=np.minimum(G/np.percentile(G[G>0],70),1.6);k=np.arange(40);y=1-(k+.5)/40*1.25;a=k*2.39996;r=np.sqrt(np.maximum(0,1-y*y));T=np.zeros(len(X))
    for d in np.stack([r*np.cos(a),y,r*np.sin(a)],1):
        o=np.zeros(len(X))
        for t in np.arange(.5,9,.55): c=((X+d*t-lo)/cell).astype(int);ok=((c>=0)&(c<G.shape)).all(1);o[ok]+=G[tuple(c[ok].T)]
        T+=np.exp(-.42*o)*(.6+.4*max(d[1],0))
    return np.clip(T/np.percentile(T,96),0,1)
def buds(L,q,every,lo=.25,levels=(1,2,3,4,5,6,7,8,9),rmax=.05):
    """Places for twigs: along the outer part of thin limbs. Returns point, direction, phase."""
    P=[];D=[];H=[]
    for X,R,ph,lv in L:
        if lv not in levels: continue
        s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(X,axis=0),axis=1))];n=max(1,int(s[-1]*(1-lo)/every))
        for i in range(n+1):
            t=lo+(1-lo)*(i+q.random()*.5)/(n+.5);t=min(t,1);p,r,d=along(X,R,t)
            if r<rmax: P.append(p);D.append(d);H.append(ph)
    return np.array(P),np.array(D),np.array(H)
def cards(P,D,ph,size,q,H,cells,ao,lod=0,rows=3,back=.08,spread=.55,sag=.1,flat=0.,wide=.5,taper=0.,ctr=None,rad=None):
    """Bent cards. NORMAL is not a unit vector here: it is the place in the crown, centre 0, skin about 1. From it the shader knows the way out and how much crown lies between a leaf and the sun. The whole part of u is the level of detail (0..2) + 4 x a number 0..15 of the card's own."""
    m=MB();ts=np.linspace(0,1,rows)
    for p,d,f,l in zip(P,D,ph,ao):
        s=size*q.uniform(.75,1.2)*(1-taper*min(p[1]/H,1));own=4*int(q.integers(16));cell=int(cells[q.integers(len(cells))]);out=(p-ctr)/rad;d=un(d+q.normal(size=3)*spread+out*[.5,.25,.5]-np.array([0,sag,0]));nn=(q.normal(size=3)*.75+out+[0,.35,0]) if not flat else np.array([0,1,0])+q.normal(size=3)*flat;nn=un(nn-d*(nn@d));sd=np.cross(d,nn);u0,v0=(cell%4)*.25,(cell//4)*.25;V=[];N=[];U=[];C=[];mir=1 if q.random()<.5 else -1;bn=q.uniform(.12,.30);tw=q.normal()*.35
        for a in ts:
            for b in(-1,1):
                e=(a-back)*s;x=p+d*e+(sd*np.cos(tw*a)+nn*np.sin(tw*a))*b*s*wide-nn*bn*s*a*a;V.append(x);N.append((x-ctr)/rad);U.append((lod+own+u0+.25*(b*mir*.496+.5),v0+.25*(1-a*.994-.003)));C.append((min(max(x[1]/H,0)**1.6,1),np.clip(l*(.72+.28*a),0,1),f,.25+.75*a))
        m.add(V,N,U,C,[t for k in range(rows-1) for t in([2*k,2*k+1,2*k+3],[2*k,2*k+3,2*k+2])])
    return m.out()
def pick(P,D,H,n,q):
    """About n of the places, evenly spread."""
    if len(P)<=n: return P,D,H
    lo,hi=.01,4.
    for _ in range(20): m=(lo+hi)/2;c=len(np.unique(np.floor(P/m),axis=0));lo,hi=(m,hi) if c>n else (lo,m)
    _,i=np.unique(np.floor(P/hi),axis=0,return_index=True);return P[i],D[i],H[i]
o={}
def make(name,L,H,layer,seed,every,size,cells,n0,n1,n2,rm=(.018,.05),seg=(11,6),flare=.9,lo=.25,grow=(2.1,2.8),dense=1,**kw):
    """_l0 twigs, _l1 and _l2 boughs with leaves of the same size: far fewer cards, the same crown."""
    q=np.random.default_rng(seed);b=buds(L,q,every/dense,lo);P=np.concatenate([b[0]]) if len(b[0]) else np.zeros((1,3))
    for l in(0,1): o[f'{name}_b{l}:bark']=tubes(L,rm[l],seg[l],H,layer,1+l*2,flare,cap=name=='dead')
    ctr=(P.min(0)+P.max(0))/2;ctr[1]-=.12*(P[:,1].max()-P[:,1].min());rad=np.maximum((P.max(0)-P.min(0))/2+size*.45,.3)
    for l,n,s in((0,n0,size),(1,n1,size*grow[0]),(2,n2,size*grow[1])): x=pick(*b,n,q);o[f'{name}_l{l}:leaf']=cards(*x,s,q,H,[c if l==0 or c==7 else {0:8,1:9,2:10,3:11,4:12,5:13,6:14,15:15}[c] for c in cells],np.maximum(light(x[0],P),.06),l,3 if l<2 else 2,(.08,.34,.42)[l],ctr=ctr,rad=rad,**kw)
def crown(seed,lobes,n):
    """Points inside a cloud of ellipsoids, more of them near the skin. lobe = centre, half size."""
    q=np.random.default_rng(seed);A=[]
    for c,r in lobes: k=int(n*np.prod(r)**.7/sum(np.prod(b)**.7 for a,b in lobes));A.append(np.array(c)+un(q.normal(size=(k,3)))*(q.random((k,1))**.45)*np.array(r))
    return np.concatenate(A)
if __name__=='__main__':
    # old broad oak: short heavy trunk, limbs like arms, crown of several clouds
    A=crown(1,[((0,8.9,0),(3.2,2.3,3.0)),((3.6,6.5,.8),(2.6,1.7,2.3)),((-3.5,6.9,1.4),(2.5,1.8,2.3)),((.8,6.3,-3.5),(2.5,1.7,2.3)),((-1.4,6.2,3.6),(2.3,1.6,2.1)),((-2.6,5.4,-2.6),(1.9,1.2,1.9)),((4.7,4.9,-1.7),(1.5,.9,1.5))],1500)
    make('oakA',colon(11,A,2.5,.40),11.3,0,1,.10,1.12,[0,1],980,215,88,(.055,.10),(12,6),1.0)
    A=crown(2,[((.3,6.3,0),(2.5,1.7,2.4)),((-2.0,4.9,.8),(1.9,1.3,1.8)),((2.2,4.7,-.7),(1.8,1.2,1.8)),((.2,4.6,2.1),(1.7,1.1,1.6)),((-.6,4.5,-2.2),(1.7,1.1,1.6))],1050)
    make('oakB',colon(23,A,1.7,.31,.27),8.1,0,2,.10,1.02,[2],760,165,70,(.036,.07),(11,6),.85,dense=2.)
    A=crown(3,[((.9,7.3,.3),(1.9,2.0,1.9)),((-.9,5.7,-.6),(2.1,1.6,1.9)),((1.7,5.1,1.2),(1.5,1.1,1.5)),((-.4,4.3,1.6),(1.4,.9,1.3))],900)
    make('oakC',colon(31,A,2.3,.27,.27,lean=(.16,.05)),9.3,0,3,.10,1.02,[2,6],680,150,64,(.032,.06),(10,6),.8,dense=2.)
    make('birch',leader(41,13.2,.165,.27,44,lambda t:2.7*np.sin(np.pi*min(1,(t-.12)*1.04))**.8*(1-.35*t)+.2,lambda t:.95-.45*t,.22,.55,4,.50,.03,.07,thick=.30),13.2,1,4,.36,1.15,[4],560,120,52,(.012,.04),(10,6),.55,.22,(2.0,2.7),sag=.75,spread=.40,dense=1.9)
    make('young',leader(51,4.6,.052,.24,17,lambda t:1.35*(1-t)**.7+.25,lambda t:.75-.25*t,.25,.0,2,.5,.03,.07,thick=.4),4.6,0,5,.33,.80,[6,2],190,62,30,(.008,.02),(7,5),.6,.25,(1.9,2.5),dense=1.6)
    make('pine',leader(61,15.5,.27,.56,21,lambda t:3.0*np.sin(np.pi*np.clip((t-.42)*1.25+.12,0,1))**.8+.3,lambda t:1.35-.75*(t-.5),.32,.0,5,.50,.05,.11,thick=.45,top=.95),15.5,2,6,.17,1.05,[3],600,190,110,(.018,.05),(11,6),.65,.35,(1.5,1.85),sag=-.25,spread=.45,wide=.55)
    make('fir',leader(71,14.6,.23,.075,78,lambda t:3.15*(1-t)**.92*(.7+.3*min(1,t*7))*(.80+.36*abs(np.sin(t*37)))+.14,lambda t:1.72-.65*t**1.6,.18,.16,0,.4,.0,.035,whorl=6,thick=.22),14.6,0,7,.40,1.30,[5],640,300,190,(.016,.05),(10,6),.6,.08,(1.4,1.6),sag=.30,spread=.30,flat=.55,wide=.42,taper=.60,dense=2.)
    make('dead',leader(81,8.6,.29,.30,13,lambda t:2.2*(1-t)**.5+.35,lambda t:1.15-.5*t,.30,.0,3,.45,.17,.16,thick=.62,top=.90),8.6,3,8,.8,.95,[7],46,22,14,(.007,.03),(11,6),1.0,.5,(1.4,1.8),spread=.5)
    def shrub(seed,H,n,r,twigs):
        q=np.random.default_rng(seed);L=[]
        for i in range(n):
            a=i*2.39996+q.normal()*.3;t=q.uniform(.25,.85);X,R=limb(q,(np.cos(a)*r*.18,-.05,np.sin(a)*r*.18),(np.cos(a)*t,1,np.sin(a)*t),H*q.uniform(.75,1.05),.016+.006*H,.005,7,.05,.16,.10);ph=q.random();L.append((X,R,ph,1))
            for k in range(twigs): p,w,d=along(X,R,.35+.6*k/twigs);L.append((*limb(q,p,d+q.normal(size=3)*.8,H*.34,.007,.003,3,.1,.2),ph,2))
        return L
    make('berry',shrub(91,1.25,11,1.,4),1.25,0,9,.13,.50,[6,2],300,85,40,(.003,.012),(5,3),0,.25,(1.7,2.3),spread=.5)
    make('bush',shrub(95,2.3,13,1.4,5),2.3,0,10,.20,.80,[2],320,90,42,(.004,.014),(5,3),0,.22,(1.8,2.4),spread=.5)
    write(sys.argv[1]+'/trees.glb',{k:v for k,v in o.items()})
