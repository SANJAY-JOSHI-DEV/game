"""Things that lie in the wild: fallen trees, stumps, mushrooms, mossy stones, standing stones, a dam of sticks.
usage: wild.py <out folder>. One surface array for all (see surfaces.py): 0-3 barks, 4 cut wood, 5 mossy rock, 6 plain.
COLOR_0 = (tint / 2, layer / 16). Light in the corners is part of the tint."""
import sys,os;sys.path.insert(0,os.path.dirname(__file__))
from trees import *
o={}
def col(n,tint,layer,ao=1.): t=np.clip(np.array(tint,float)*np.reshape(ao,(-1,1))/2,0,1)*np.ones((n,3));return np.c_[t,np.full(n,layer/16)]
def tube(m,X,R,seg,layer,tint=(1,1,1),lob=0.,seed=0,caps=(0,0),ground=True,rag=0.):
    """Bark along a line, round rings of cut or broken wood at the ends (caps: 0 none, 1 cut, 2 broken)."""
    q=np.random.default_rng(seed);X=np.asarray(X,float);T=un(np.gradient(X,axis=0));u=np.cross(T[0],[.31,.9,.2]);V=[];N=[];U=[];F=[];A=[];l=0;rep=max(1,round(np.max(R)*6.283/.9));f1,f2=q.uniform(0,6,2)
    for i in range(len(X)):
        u=un(u-T[i]*(u@T[i]));w=np.cross(T[i],u);l+=np.linalg.norm(X[i]-X[i-1]) if i else 0
        for j in range(seg+1):
            a=j/seg*2*np.pi;d=u*np.cos(a)+w*np.sin(a);b=1+.05*np.sin(a*3+i*.6+f1)+.04*np.sin(a*5-i+f2)+lob*max(0,np.sin(a*4+f1));end=(rag*q.uniform(-1,1)*T[i] if (i==0 and caps[0]==2) or (i==len(X)-1 and caps[1]==2) else 0);p=X[i]+d*R[i]*b+end*(j%seg!=0 or 1);V.append(p);N.append(d);U.append((j/seg*rep,l/1.15));A.append(.42+.58*min(1,max(0,p[1])/.35+.15) if ground else .8+.2*d[1])
        if i:
            for j in range(seg): b=i*(seg+1)+j;F+=[[b-seg-1,b,b+1],[b-seg-1,b+1,b-seg]]
    m.add(V,N,U,col(len(V),tint,layer,A),F)
    for e,k in((0,caps[0]),(1,caps[1])):
        if not k: continue
        i=(len(X)-1) if e else 0;n=T[i]*(1 if e else -1);ring=np.array(V[i*(seg+1):(i+1)*(seg+1)]);c=X[i]+n*(.0 if k==1 else -.12*R[i]*4);P=np.r_[[c],ring];uv=np.r_[[(.5,.5)],[(.5+.48*np.cos(j/seg*6.2832),.5+.48*np.sin(j/seg*6.2832)) for j in range(seg+1)]];f=[[0,j+1,j+2] if e else [0,j+2,j+1] for j in range(seg)];m.add(P,np.tile(n,(len(P),1)),uv,col(len(P),np.array(tint)*(1 if k==1 else .6),4,.85),f)
def flip(m):
    """All faces outward for a closed convex-ish mesh around its own centre is not needed: materials are two-sided."""
    return m.out()
def ico(n):
    t=(1+5**.5)/2;V=un(np.array([[-1,t,0],[1,t,0],[-1,-t,0],[1,-t,0],[0,-1,t],[0,1,t],[0,-1,-t],[0,1,-t],[t,0,-1],[t,0,1],[-t,0,-1],[-t,0,1]],float));F=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]]
    for _ in range(n):
        V=list(V);M={};G=[]
        def mid(a,b):
            k=(min(a,b),max(a,b))
            if k not in M: M[k]=len(V);V.append(un(V[a]+V[b]))
            return M[k]
        for a,b,c in F: x,y,z=mid(a,b),mid(b,c),mid(c,a);G+=[[a,x,z],[b,y,x],[c,z,y],[x,y,z]]
        F=G;V=np.array(V)
    return V,np.array(F)
def rock(m,seed,size,at=(0,0,0),n=2,rough=.28,layer=5,tint=(1,1,1),planes=7,dip=.25,yaw=0.,uvs=.8):
    """A boulder: a ball cut by planes and shaken; box-mapped."""
    q=np.random.default_rng(seed);V,F=ico(n);r=np.ones(len(V))
    for _ in range(planes): d=un(q.normal(size=3));h=q.uniform(.55,.88);c=V@d;r=np.minimum(r,np.where(c>.05,h/np.maximum(c,.05),9))
    for s,a in((2.1,.5),(4.7,.3),(9.,.12)): f=q.uniform(0,6,3);r+=rough*a*.4*(np.sin(V[:,0]*s+f[0])*np.sin(V[:,1]*s*1.1+f[1])+np.sin(V[:,2]*s*.9+f[2]))
    P=V*r[:,None]*np.array(size);c,s=np.cos(yaw),np.sin(yaw);P=P@np.array([[c,0,-s],[0,1,0],[s,0,c]]);P[:,1]+=size[1]*(1-dip)
    P=P[F].reshape(-1,3);fn=np.repeat(un(np.cross(P[1::3]-P[::3],P[2::3]-P[::3])),3,0);k=np.round(P,4);_,inv=np.unique(k,axis=0,return_inverse=True);inv=inv.ravel();N=np.zeros((inv.max()+1,3));np.add.at(N,inv,fn);N=un(N[inv]*.55+fn*.9);a=np.argmax(np.abs(fn),1);U=np.where((a==0)[:,None],P[:,[2,1]],np.where((a==1)[:,None],P[:,[0,2]],P[:,[0,1]]))*uvs+q.random(2)
    m.add(P+np.array(at),N,U,col(len(P),tint,layer,.45+.55*np.clip(P[:,1]/max(size[1]*.7,.12),0,1)),np.arange(len(P)).reshape(-1,3))
def lathe(m,prof,at,tilt,layer,tint,seg=8,k=1.,dark=None):
    R=un(np.array([tilt[0],1,tilt[1]]));u=un(np.cross(R,[0,0,1]));w=np.cross(R,u);V=[];N=[];U=[];F=[];C=[]
    for i,(r,y) in enumerate(prof):
        e=np.array(prof[min(i+1,len(prof)-1)])-np.array(prof[max(i-1,0)]);nr,ny=e[1],-e[0];l=np.hypot(nr,ny)+1e-9
        for j in range(seg+1): a=j/seg*6.2832;d=u*np.cos(a)+w*np.sin(a);V.append(np.array(at)+(d*r+R*y)*k);N.append(un(d*nr/l+R*ny/l));U.append((j/seg*.5,y*.6+r));C.append(np.array(tint)*(dark[i] if dark else 1))
        if i:
            for j in range(seg): b=i*(seg+1)+j;F+=[[b-seg-1,b-seg,b+1],[b-seg-1,b+1,b]]
    m.add(V,N,U,np.c_[np.clip(np.array(C)/2,0,1),np.full(len(V),layer/16)],F)
def line(q,p,d,L,n=5,wob=.06): X,_=limb(q,p,d,L,1,1,n,0,wob);return X
def stick(m,q,p,d,L,r,layer=0,tint=(1,1,1),seg=5,caps=(1,1),wob=.05): X=line(q,p,d,L,4,wob);tube(m,X,np.linspace(r,r*.55,5),seg,layer,tint,seed=int(q.integers(999)),caps=caps,ground=False)
def put(name,m): o[name+':wild']=m.out()
q=np.random.default_rng(7)
# fallen logs, half sunk into the leaves
for l,sg in((0,10),(1,6)):
    m=MB();X=np.c_[np.linspace(-2.1,2.1,7),.24+.03*np.sin(np.arange(7)),.10*np.sin(np.linspace(0,2.6,7))];tube(m,X[::1 if l==0 else 2],np.linspace(.37,.27,7)[::1 if l==0 else 2],sg,0,lob=.05,seed=1,caps=(2,1),rag=.16);h=np.random.default_rng(3)
    if l==0: [stick(m,h,X[i]+[0,.1,0],(h.normal()*.4,.5,s),.5+.4*h.random(),.055,0,caps=(0,2)) for i,s in((2,.9),(4,-.8),(5,.7))]
    put(f'log_{l}',m);m=MB();X=np.c_[np.linspace(-1.7,1.7,6),.13+.02*np.cos(np.arange(6)*2),.16*np.sin(np.linspace(.5,2.9,6))];tube(m,X,np.linspace(.17,.12,6),sg-2-l,1,seed=2,caps=(1,2),rag=.10);put(f'logb_{l}',m)
    m=MB();n=5 if l==0 else 3;y=np.array([-.15,0,.18,.45,1.15]);R=np.array([.78,.60,.44,.38,.34]);i=[0,1,2,3,4] if l==0 else [0,2,4];tube(m,np.c_[.05*y,y,.08*y][i],R[i],sg+2,3,lob=.30 if l==0 else .2,seed=5,caps=(0,2),rag=.30);put(f'stump_{l}',m)
    m=MB();y=np.array([-.12,0,.14,.42]);R=np.array([.70,.54,.40,.36]);tube(m,np.c_[y*0,y,y*0],R,sg+2,0,lob=.28,seed=6,caps=(0,1));put(f'cut_{l}',m)
m=MB();h=np.random.default_rng(12)
for i in range(11): a=h.uniform(0,6.28);stick(m,h,(h.normal()*.35,.05+i*.022,h.normal()*.35),(np.cos(a),h.uniform(-.02,.10),np.sin(a)),h.uniform(.8,1.7),h.uniform(.018,.04),int(h.choice([0,1,3])),seg=4)
put('twigs_0',m)
# roots that run over the ground from the foot of a big tree
m=MB();h=np.random.default_rng(13)
for i in range(6):
    a=i*1.047+h.normal()*.25;n=7;L=h.uniform(1.3,2.4);t=np.linspace(0,1,n);b=a+np.cumsum(h.normal(size=n))*.10;X=np.c_[np.cumsum(np.cos(b))*L/n,.13*(1-t)**1.5-.05*t+.035*np.sin(t*9+i),np.cumsum(np.sin(b))*L/n];tube(m,X,.13*(1-t)**.8+.018,6,0,seed=i)
put('roots_0',m)
# mushrooms: brown boletes to eat, red ones to look at
def mush(name,seed,n,cap,stem,spots,wide,flat):
    m=MB();h=np.random.default_rng(seed)
    for i in range(n):
        s=h.uniform(.55,1.15)*(1.25 if i==0 else 1);a=i*2.4+h.random();r=0 if i==0 else h.uniform(.13,.26);p=(np.cos(a)*r,-.02,np.sin(a)*r);t=(h.normal()*.12,h.normal()*.12);H=.17*s
        lathe(m,[(.036*s,0),(.030*s,H*.4),(.024*s,H)],p,t,6,stem,7,1,[.7,1,.8]);R=wide*s;c=[(.020*s,H*.97),(R*.72,H*.93),(R,H*1.02),(R*.93,H*1.02+R*.32*flat),(R*.62,H*1.02+R*.66*flat),(R*.28,H*1.02+R*.80*flat),(0.001,H*1.02+R*.84*flat)];lathe(m,c,p,t,6,cap,10,1,[.45,.55,.85,.95,1.05,1.12,1.12])
        if spots:
            for k in range(9): b=k*2.4;e=(k+.6)/9.5;x=R*.88*e**.6;y=H*1.02+R*.84*flat*(1-(x/R)**2)**.6;c0=np.array([p[0]+np.cos(b)*x+t[0]*y,p[1]+y+.002,p[2]+np.sin(b)*x+t[1]*y]);lathe(m,[(.011*s,0),(.008*s,.006*s),(.0005,.008*s)],c0,(np.cos(b)*x/R*1.2,np.sin(b)*x/R*1.2),6,(1.7,1.6,1.4),5)
    put(name,m)
mush('mushroom_0',21,6,(.62,.33,.15),(1.45,1.25,.95),False,.105,1.05);mush('toadstool_0',22,4,(1.15,.10,.06),(1.6,1.5,1.3),True,.095,.95)
# berries that hang in the bush of trees.glb
m=MB();h=np.random.default_rng(91);V=np.array([[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]],float);F=np.array([[0,2,4],[4,2,1],[1,2,5],[5,2,0],[4,3,0],[1,3,4],[5,3,1],[0,3,5]])
for i in range(46):
    a=h.uniform(0,6.283);e=h.uniform(-.1,1);r=.62*np.cos(e*1.3)*h.uniform(.85,1.05);p=np.array([np.cos(a)*r,.42+.78*np.sin(max(e,0)*1.45)*h.uniform(.8,1.02),np.sin(a)*r])
    for k in range(3): d=h.normal(size=3)*.024;s=.025*h.uniform(.8,1.2);m.add(p+d+V*s,V,V[:,:2]*.1,col(6,(1.0,.05,.06) if (i+k)%5 else (.5,.03,.10),6,.8+.2*V[:,1]),F)
put('berries_0',m)
# stones
for l,n in((0,2),(1,1)):
    m=MB();rock(m,31,(.75,.52,.62),n=n);rock(m,32,(.36,.26,.32),(.86,0,.35),1,yaw=1);rock(m,33,(.24,.15,.28),(-.60,0,.66),1,yaw=2);put(f'stones_{l}',m)
    m=MB();rock(m,34,(1.5,.42,1.1),n=n,rough=.18,planes=9,dip=.3);put(f'slab_{l}',m)
    m=MB();rock(m,35,(.62,1.75,.42),n=n,rough=.16,planes=8,dip=.18,uvs=.55);put(f'menhirA_{l}',m);m=MB();rock(m,38,(.80,1.45,.40),n=n,rough=.18,planes=9,dip=.18,uvs=.55);put(f'menhirB_{l}',m)
    m=MB();rock(m,37,(1.75,.36,.62),n=n,rough=.10,planes=8,dip=1.,uvs=.55);put(f'lintel_{l}',m)
    m=MB();rock(m,41,(4.6,1.5,3.6),n=n+1,rough=.20,planes=12,dip=.9,uvs=.35);put(f'roofrock_{l}',m);m=MB();rock(m,42,(1.7,2.0,2.6),n=n+1,rough=.22,planes=10,dip=.22,uvs=.35);put(f'sidérock_{l}'.replace('é','e'),m)
# the fallen giant: a hollow trunk with its root plate torn out of the ground
for l,sg in((0,18),(1,9)):
    m=MB();n=13;t=np.linspace(0,1,n);X=np.c_[t*19,1.05-.25*t+.10*np.sin(t*7),1.2*np.sin(t*1.7)];R=1.22-.62*t;tube(m,X,R,sg,0,lob=.10,seed=51,caps=(0,2),rag=.5);h=np.random.default_rng(52)
    for i in range(16 if l==0 else 9): a=i*2.4;d=np.array([-.55-.4*h.random(),np.cos(a),np.sin(a)]);L=h.uniform(1.4,2.9);Y=limb(h,(.2,1.05+np.cos(a)*.8,np.sin(a)*.8),d,L,1,1,6,0,.22)[0];tube(m,Y,np.linspace(.30,.03,7),6 if l==0 else 4,0,(.85,.75,.65),seed=i,ground=False)
    rock(m,53,(.75,1.75,1.75),(-.1,-.35,0),2 if l==0 else 1,.35,5,(.62,.45,.32),5,.2)
    for i,(k,s) in enumerate(((5,1),(7,-1),(9,1),(10,-1),(11,1))): Y=limb(h,X[k]+[0,.2,0],(.6,.55,s*.9),3.4-.25*i,1,1,6,.2,.18)[0];tube(m,Y,np.linspace(.30-.03*i,.04,7),6 if l==0 else 4,0,seed=70+i,ground=False)
    put(f'giant_{l}',m)
# a dam of gnawed sticks and mud, 15 m along x
for l,k in((0,115),(1,45)):
    m=MB();h=np.random.default_rng(61)
    for i in range(k): x=h.uniform(-7.5,7.5);w=1-(abs(x)/8.5)**2;a=h.normal()*.45+(0 if h.random()<.5 else 1.4);y=h.random();stick(m,h,(x-1.2*np.cos(a),-.5+(1.35*w)*y,h.normal()*.95*(1.1-y)-1.2*np.sin(a)*.4),(np.cos(a),h.normal()*.16,np.sin(a)*.5),h.uniform(1.6,3.2),h.uniform(.04,.095)*(1 if l==0 else 1.5),int(h.choice([0,1,3,3])),(1.05,.95,.8),4,wob=.03)
    for i in range(7): rock(m,80+i,(1.5,.55,.95),(-6+i*2,-.75,.0),1,.3,5,(.42,.33,.24),4,.3)
    put(f'dam_{l}',m)
write(sys.argv[1]+'/wild.glb',o)
