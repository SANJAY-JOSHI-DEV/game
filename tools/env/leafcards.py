"""Leaf cards for tree crowns, painted from rules: every card is one real twig with stem, side shoots and leaves, base at the bottom edge.
usage: leafcards.py <out folder> [sheet.png]   writes leaf_a.webp and leaf_n.webp, 4 x 2 cells of 512:
0,1 oak  2 beech  3 pine tufts | 4 birch  5 fir bough  6 young ash  7 bare twig"""
import sys,numpy as np
from PIL import Image,ImageDraw
OUT=sys.argv[1];C=512;K=3;W=C*K
def oak(n=4):
    t=np.linspace(0,1,64);w=.34*np.sin(np.pi*np.clip(t*.93+.07,0,1)**1.35)**.7*(.60+.40*np.abs(np.sin(t*n*np.pi+.2))**.6);w[0]=.01;return t,w
def oval(p=.9,w=.30,saw=0):
    t=np.linspace(0,1,30);return t,w*np.sin(np.pi*t**p)**.8*(1+saw*(np.arange(30)%2))
def tri():
    t=np.linspace(0,1,30);return t,.36*np.where(t<.28,(t/.28)**.6,((1-t)/.72)**1.05)*(1+.10*(np.arange(30)%2))
class Card:
    def __init__(s,seed): s.q=np.random.default_rng(seed);s.a=Image.new('RGBA',(W,W));s.n=Image.new('RGB',(W,W),(128,128,255));s.da=ImageDraw.Draw(s.a);s.dn=ImageDraw.Draw(s.n)
    def col(s,c,k): return tuple(int(np.clip(v*k,0,1)*255) for v in c)+(255,)
    def nor(s,x,y,z=1): l=np.sqrt(x*x+y*y+z*z);return tuple(int((v/l*.5+.5)*255) for v in(x,y,z))
    def leaf(s,p,ang,L,shape,c,tilt=1.,back=.12):
        """One leaf: two halves lit differently, pale rib. Coordinates 0..1, y up."""
        q=s.q;t,w=shape;d=np.array([np.cos(ang),np.sin(ang)]);u=np.array([-d[1],d[0]]);fore=q.uniform(.45,1.)**.6;sq=q.uniform(.45,1.)*tilt;bend=q.normal()*.18;ax=np.outer(t*L*fore,d)+np.outer(np.sin(t*1.6)*bend*L,u)+p;A=ax+np.outer(w*L*sq,u);B=ax-np.outer(w*L*sq*q.uniform(.7,1),u)
        k=q.uniform(.72,1.22);hue=q.normal(size=3)*[.035,.02,.012];cc=np.array(c)*(1+hue*3);
        if q.random()<back: cc=cc*.7+np.array([.42,.48,.30])*.4                                         # the pale underside
        P=lambda X:[(float(x*W),float((1-y)*W)) for x,y in X];nx,ny=u*.75;tx,ty=d*q.uniform(-.4,.5)
        for E,g,sg in((A,1.10,1),(B,.84,-1)): s.da.polygon(P(np.r_[ax,E[::-1]]),fill=s.col(cc,k*g));s.dn.polygon(P(np.r_[ax,E[::-1]]),fill=s.nor(nx*sg*.8+tx,ny*sg*.8+ty))
        s.da.line(P(ax[:-3]),fill=s.col(cc*.75+.13,k),width=max(1,int(L*W*.014)))
    def stem(s,X,w0,w1,c):
        n=len(X)
        for i in range(n-1):
            w=(w0+(w1-w0)*i/n)*W;d=X[i+1]-X[i];d=d/(np.hypot(*d)+1e-9)*w/2;u=np.array([-d[1],d[0]])/W;a,b=X[i],X[i+1]
            for lo,hi,k,nn in((-1,-.2,.62,-.8),(-.2,.35,.95,0),(.35,1,1.2,.8)): f=[a+u*lo,a+u*hi,b+u*hi,b+u*lo];f=[(float(x*W),float((1-y)*W)) for x,y in f];s.da.polygon(f,fill=s.col(c,k));s.dn.polygon(f,fill=s.nor(u[0]*W/w*2*nn,u[1]*W/w*2*nn))
    def path(s,p,ang,L,n=12,curl=.0,wob=.05):
        X=[np.array(p,float)]
        for i in range(n): ang+=curl/n+s.q.normal()*wob;X.append(X[-1]+np.array([np.cos(ang),np.sin(ang)])*L/n)
        return np.array(X)
    def out(s):
        a=np.asarray(s.a.resize((C,C),Image.LANCZOS)).astype(float)/255;n=np.asarray(s.n.resize((C,C),Image.LANCZOS)).astype(float)/255;return a,n
def spray(seed,shape,c,L,side,leaves,spread=.95,droop=0.,stem=(.30,.24,.16),bare=.10,reach=(.55,.30),rev=1.):
    """A twig: main shoot, side shoots left and right, leaves alternate along all of them, the front ones painted last."""
    k=Card(seed);q=k.q;main=k.path((.5,.0),np.pi/2+q.normal()*.05,.90,18,droop*.3,.05);tw=[(main,.011)];S=[]
    for i in range(side):
        t=bare+(.93-bare)*(i+.4*q.random())/side;j=int(t*17);sg=1 if i%2 else -1;a=np.arctan2(*(main[j+1]-main[j])[::-1])+sg*spread*q.uniform(.75,1.15);ln=(reach[0]*(1-t)+reach[1]*t*1.1)*q.uniform(.8,1.1);tw.append((k.path(main[j],a,ln,12,-sg*.5+droop*np.cos(a),.07),.007))
    for X,w in tw[::-1]:
        S.append(('s',X,w)); n=max(3,int(leaves*len(X)/12*np.hypot(*(X[-1]-X[0]))/.45)); g=1 if q.random()<.5 else -1
        for i in range(n):
            t=(i+.6)/n;t=.12+.88*t;j=min(int(t*(len(X)-1)),len(X)-2);p=X[j]+(X[j+1]-X[j])*(t*(len(X)-1)-j);a=np.arctan2(*(X[j+1]-X[j])[::-1]);g=-g;S.append(('l',p,a+(g*q.uniform(.55,1.25) if i<n-1 else 0)+droop*np.cos(a)*.5,L*q.uniform(.7,1.15)*(1-.25*t)))
    order=[x for x in S if x[0]=='s' and x[2]<.01]+[S[-1]]*0
    ls=[x for x in S if x[0]=='l'];q.shuffle(ls);h=len(ls)//2
    for x in ls[:h]: k.leaf(x[1],x[2],x[3],shape,np.array(c)*.62)
    for x in S:
        if x[0]=='s': k.stem(x[1],x[2],x[2]*.35,stem)
    for x in ls[h:]: k.leaf(x[1],x[2],x[3],shape,c)
    return k.out()
def needles(k,X,L,c,n,ang,w=.0022):
    q=k.q
    for i in range(n):
        t=q.random();j=min(int(t*(len(X)-1)),len(X)-2);p=X[j]+(X[j+1]-X[j])*(t*(len(X)-1)-j);a=np.arctan2(*(X[j+1]-X[j])[::-1])+q.choice([-1,1])*q.uniform(*ang);l=L*q.uniform(.6,1.1);e=p+np.array([np.cos(a),np.sin(a)])*l;m=(p+e)/2+q.normal(size=2)*l*.05;kk=q.uniform(.55,1.3);cc=np.array(c)*(1+q.normal(size=3)*.06);f=[(float(x*W),float((1-y)*W)) for x,y in(p,m,e)];ww=max(1,int(w*W));k.da.line(f,fill=k.col(cc,kk),width=ww);k.dn.line(f,fill=k.nor(-np.sin(a)*.5+q.normal()*.3,np.cos(a)*.5+.2),width=ww)
def fir(seed):
    k=Card(seed);q=k.q;c=(.17,.29,.17);wood=(.25,.19,.13);main=k.path((.5,0),np.pi/2,.95,18,0,.015);T=[]
    for i in range(20):
        t=.05+.90*i/20;j=int(t*17);sg=1 if i%2 else -1;X=k.path(main[j],np.pi/2-sg*q.uniform(.85,1.05),.46*(1-t)**.75+.05,10,sg*.45,.02);T.append(X)
        for u in range(3+int(4*(1-t))):
            m=int(2+u*1.2);
            if m<9: a=np.arctan2(*(X[m+1]-X[m])[::-1]);s2=1 if u%2 else -1;T.append(k.path(X[m],a+s2*.75,.15*(1-t)+.03,6,-s2*.3,.02))
    for X in T: needles(k,X,.030,np.array(c)*.6,int(190*np.hypot(*(X[-1]-X[0]))/.3),(.3,1.1))
    for X in T+[main]: k.stem(X,.006 if X is not main else .011,.003,wood)
    for X in T: needles(k,X,.027,c,int(230*np.hypot(*(X[-1]-X[0]))/.3),(.2,1.0))
    for X in T: needles(k,X[-3:],.022,(.27,.42,.20),16,(.1,.8))
    needles(k,main,.03,c,260,(.3,1.1));return k.out()
def pine(seed):
    k=Card(seed);q=k.q;main=k.path((.5,0),np.pi/2,.80,14,0,.05);T=[]
    for i in range(13):
        t=.10+.88*i/13;j=min(int(t*13),12);sg=1 if i%2 else -1;X=k.path(main[j],np.pi/2-sg*q.uniform(.75,1.15)*(1-t*.5),(.44*(1-t)+.13)*q.uniform(.8,1.1),9,sg*.7,.05);T.append(X)
        if t<.7: T.append(k.path(X[4],np.pi/2-sg*q.uniform(.1,.5),q.uniform(.10,.17),6,0,.05))
    T.append(main[-6:])
    for f,n in((.55,95),(1.,120)):
        for X in T:
            if f==1.: k.stem(X,.007,.003,(.38,.25,.15))
            needles(k,X[-4:],.062,np.array((.22,.32,.17))*f,n,(.10,1.15),.0022)
    k.stem(main,.013,.004,(.38,.25,.15));return k.out()
def bare(seed):
    k=Card(seed);q=k.q;c=(.40,.35,.29)
    def go(p,a,L,w,d):
        X=k.path(p,a,L,10,q.normal()*.3*(d<3),.06);k.stem(X,w,max(w*.45,.0055),c)
        if d: [go(X[j],a+s*q.uniform(.4,.9),L*q.uniform(.4,.62),w*.5,d-1) for j,s in((3,1),(5,-1),(7,1),(9,-1))]
    go((.5,0),np.pi/2,.62,.026,3);return k.out()
def reed(seed):
    """Reeds with brown heads for the water's edge; goes into the plant atlas (cell 5 of 4 x 2)."""
    k=Card(seed);q=k.q
    for f in(.6,1.):
        for i in range(17):
            x=.5+q.normal()*.13;a=np.pi/2+(x-.5)*1.1+q.normal()*.06;L=q.uniform(.55,.93);X=k.path((x,0),a,L,12,q.normal()*.12,.015);c=np.array((.27,.35,.13))*f*q.uniform(.8,1.2)
            if i%3==0:
                k.stem(X,.006,.004,c);j=X[-3:];k.stem(j,.022,.020,np.array((.27,.155,.07))*f)
            else:
                bend=q.normal()*.35;Y=np.array([X[0]+(X[-1]-X[0])*t+np.array([bend*t**3*.35,-abs(bend)*t**3*.12]) for t in np.linspace(0,1,14)]);k.stem(Y,.015,.002,c)
    return k.out()
g=(.235,.34,.105)
cells=[spray(3,oak(),g,.115,12,19,1.05,reach=(.50,.34)),spray(14,oak(),(.26,.35,.115),.105,13,20,1.15,reach=(.52,.32)),spray(25,oval(.85,.29),(.215,.325,.125),.085,14,24,1.0,reach=(.52,.32)),pine(4),
       spray(36,tri(),(.30,.385,.135),.058,14,24,.85,-.9,(.22,.17,.14)),fir(5),spray(47,oval(.8,.21),(.33,.42,.14),.088,11,20,.95,0,(.32,.30,.17)),bare(8)]
from scipy.ndimage import uniform_filter
if len(sys.argv)>3:                                                                   # put the reeds into an existing plant atlas
    a,_=reed(9);im=Image.open(sys.argv[3]).convert('RGBA');rgb=a[...,:3]/np.maximum(a[...,3:],.02);im.paste(Image.fromarray((np.dstack([np.where(a[...,3:]>.1,rgb,(.22,.28,.11)),a[...,3]]).clip(0,1)*255).astype(np.uint8)),(C,C));im.save(OUT+'/flora_a.webp',quality=86,method=5,exact=True)
A=np.zeros((C*2,C*4,4));B=np.zeros((C*2,C*4,3))
for i,(a,n) in enumerate(cells):
    al=a[...,3];al=np.clip(al*1.15,0,1);rgb=a[...,:3]/np.maximum(a[...,3:],.02);m=(al>.5).astype(float);im=np.concatenate([rgb,n],-1)*m[...,None]
    for s in(3,7,15,31,63,127,255):
        w=uniform_filter(m,s);b=np.stack([uniform_filter(im[...,k],s) for k in range(6)],-1)/np.maximum(w,1e-6)[...,None];h=(m<.5)&(w>1e-4);im[h]=b[h];m[h]=1
    y,x=(i//4)*C,(i%4)*C;al[:4]=al[:,:4]=al[:,-4:]=0;A[y:y+C,x:x+C,:3]=np.clip(im[...,:3],0,1);A[y:y+C,x:x+C,3]=al;B[y:y+C,x:x+C]=im[...,3:];print(i,'covered',(al>.4).mean().round(2),'colour',rgb[al>.5].mean(0).round(2))
A=Image.fromarray((A*255+.5).astype(np.uint8));A.save(OUT+'/leaf_a.webp',quality=86,method=5,exact=True);Image.fromarray((B*255+.5).astype(np.uint8)).resize((C*2,C)).save(OUT+'/leaf_n.webp',quality=82,method=5)
if len(sys.argv)>2: bg=Image.new('RGBA',A.size,(190,200,215,255));bg.alpha_composite(A);bg.convert('RGB').save(sys.argv[2])
