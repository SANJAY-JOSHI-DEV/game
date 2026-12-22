"""Weathered hut, shipping container, crate, fence + one 2048x512 atlas: wood | painted metal | rusty sheet | dark wood.
COLOR_0 = (tone, ambient occlusion, moss)."""
import sys,os;sys.path.insert(0,os.path.dirname(__file__))
from glbstatic import *;from scipy.ndimage import gaussian_filter as G,map_coordinates;from PIL import Image
q=np.random.default_rng(4);N=512
def ns(sx,sy): a=G(q.normal(size=(N,N)),(sy,sx),mode='wrap');return (a-a.mean())/a.std()
def wood(base,dark):
    y,x=np.mgrid[0:N,0:N].astype(float);warp=ns(70,22)*9+ns(30,8)*2.5;
    for _ in range(5):
        kx,ky,r=q.uniform(0,N),q.uniform(0,N),q.uniform(7,14);dx=(x-kx+N/2)%N-N/2;dy=(y-ky+N/2)%N-N/2;warp+=np.sign(dy)*26*np.exp(-(dx/(r*3.4))**2-(np.abs(dy)/(r*1.7)))
    g=np.sin((y+warp)*.42)*.5+np.sin((y+warp)*1.03+1)*.35;fib=ns(46,.7)*.6+ns(16,.6)*.4;crack=np.clip(ns(60,.8)-1.75,0,1)*1.3;h=g*.35+fib*.5-crack*2.6;t=np.clip(.5+.13*g+.15*fib+.12*ns(60,40),0,1)[...,None]
    c=np.array(dark)*(1-t)+np.array(base)*t;c*=(1-.8*np.clip(crack,0,1))[...,None];return c,h*1.2
def metal(paint,rust):
    m=ns(26,30)*.6+ns(7,8)*.35+ns(3,40)*.45+ns(2,2)*.15;r=np.clip((m-rust)*1.6,0,1);rc=np.array([.20,.085,.035])*(1+.35*ns(3,3)[...,None])+np.array([.12,.05,.01])*np.clip(ns(12,12),0,2)[...,None]*.5
    st=np.clip(ns(3,60),0,2)[...,None]*.10;c=np.array(paint)*(1+.06*ns(20,20)[...,None]+.05*ns(1.2,1.2)[...,None])*(1-st);c=c*(1-r[...,None])+rc*r[...,None];sc=np.clip(ns(30,.7)-2.3,0,1)[...,None];return c+sc*.25,-r*1.5*(1+.5*ns(1.5,1.5))+ns(9,9)*.15
T=[wood((.40,.33,.25),(.13,.095,.065)),metal((.055,.20,.215),.95),metal((.32,.33,.33),-.15),wood((.21,.15,.10),(.06,.04,.026))]
def srgb(c): c=np.clip(c,0,1);return np.where(c<.0031308,c*12.92,1.055*c**(1/2.4)-.055)
O=sys.argv[1];Image.fromarray((srgb(np.concatenate([t[0] for t in T],1))*255).astype(np.uint8)).save(O+'/props_a.webp',quality=86)
ims=[]
for _,h in T: gx=(np.roll(h,-1,1)-np.roll(h,1,1))*.32;gy=(np.roll(h,-1,0)-np.roll(h,1,0))*.32;n=np.dstack([-gx,gy,np.ones_like(h)]);ims.append(n/np.linalg.norm(n,axis=-1,keepdims=True))
Image.fromarray((np.concatenate(ims,1)*127.5+127.5).astype(np.uint8)).save(O+'/props_n.webp',quality=88)
F=np.array([[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]],float)
def box(m,c,s,R=np.eye(3),mat=0,tone=None,ao=1.,moss=.4,bev=.10,jit=.0):
    """bevelled plank; grain follows its longest axis"""
    s=np.asarray(s,float)/2;ax=int(np.argmax(s));tone=q.uniform(.35,.75) if tone is None else tone;b=min(bev*s.min()*2,.02);ou,ov=q.random(2);k=.34 if mat in(0,3) else .2;tw=q.normal(size=3)*jit
    def uvm(p,a1,a2): u=(ou+p[a1]*k)%1. ;return u
    for i,f in enumerate(F):
        a=int(np.argmax(np.abs(f)));o=[j for j in range(3) if j!=a];u,v=(o if s[o[0]]>=s[o[1]] else o[::-1]);P=[];U=[];L=2*s[u]*k;ou1=ou*(max(0,.98-L)) if L<.98 else .01;sc=k if L<.98 else .97/(2*s[u]);H=2*s[v]*k*1.0;ov1=ov*max(0,.98-H)
        for su,sv in((-1,-1),(1,-1),(1,1),(-1,1)): p=np.zeros(3);p[a]=f[a]*s[a];p[u]=su*(s[u]-b);p[v]=sv*(s[v]-b);P.append(p);U.append(((mat+np.clip(.01+ou1+(p[u]+s[u])*sc,.012,.988))/4,np.clip(.01+ov1+(p[v]+s[v])*min(k,.97/(2*s[v])),.01,.99)))
        P=np.array(P);n=np.repeat(f[None],4,0)+np.sign(P)*np.array([0 if j==a else .38 for j in range(3)]);n/=np.linalg.norm(n,axis=1,keepdims=True);fc=[[0,1,2],[0,2,3]]
        if np.cross(P[1]-P[0],P[2]-P[0])@f<0: fc=[[0,2,1],[0,3,2]]
        # outer rim closes the bevel
        Q=P.copy();Q[:,u]=np.sign(P[:,u])*s[u];Q[:,v]=np.sign(P[:,v])*s[v];Q[:,a]-=f[a]*b;V=np.r_[P,Q];nn=np.r_[n,n+np.sign(P)*np.array([0 if j==a else .6 for j in range(3)])];nn/=np.linalg.norm(nn,axis=1,keepdims=True)
        for e in range(4):
            g=(e+1)%4;t=[[e,4+e,4+g],[e,4+g,g]];
            if np.cross(V[4+e]-V[e],V[4+g]-V[e])@(f+np.sign(P[e])+np.sign(P[g]))<0: t=[x[::-1] for x in t]
            fc=fc+t
        m.add((V+tw*V[:,[ax]]*.5)@R.T+np.asarray(c),nn@R.T,np.r_[U,U],np.tile([tone,ao,moss],(8,1)),fc)
def rot(ax,a): c,s=np.cos(a),np.sin(a);return np.array({'x':[[1,0,0],[0,c,-s],[0,s,c]],'y':[[c,0,s],[0,1,0],[-s,0,c]],'z':[[c,-s,0],[s,c,0],[0,0,1]]}[ax])
out={}
m=MB()
for x in(-1.08,): box(m,(x,.55,0),(.13,1.45,.13),rot('z',q.normal()*.05),3)
for y in(.42,.86): box(m,(0,y,.075*(1 if y<.5 else -1)),(2.36,.13,.04),rot('z',q.normal()*.03)@rot('x',q.normal()*.06),0)
box(m,(.05,.56,.0),(.10,1.2,.05),rot('z',.05),0);out['fence:props']=m.out()
m=MB();S=1.05
for f in range(4):
    R=rot('y',f*np.pi/2)
    for i in range(6): box(m,R@np.array([0,.10+i*.175,S/2]),(S,.16,.03),R@rot('z',q.normal()*.006),0,ao=.85)
    for x in(-1,1): box(m,R@np.array([x*(S/2-.07),.53,S/2+.027]),(.14,1.08,.035),R,3)
    box(m,R@np.array([0,.53,S/2+.026]),(1.12,.13,.03),R@rot('z',.76),3)
for i in range(6): box(m,(-.44+i*.176,1.075,0),(.165,.03,S+.06),np.eye(3),0)
out['crate:props']=m.out()
m=MB();L,H,W=6.06,2.55,2.44
for z in(-1,1):
    n=30
    for i in range(n): x0=-L/2+.12+(L-.24)*(i+.5)/n;box(m,(x0,H/2+.1,z*(W/2-.035-(.028 if i%2 else 0))),((L-.24)/n*1.02,H-.28,.03),np.eye(3),1,tone=.5+.04*(i%2),ao=1. if i%2==0 else .72,moss=.25)
for x in(-1,1):
    for z in(-1,1): box(m,(x*(L/2-.08),H/2+.1,z*(W/2-.08)),(.16,H,.16),np.eye(3),1,tone=.42)
    for y in(.16,H+.04): box(m,(x*(L/2-.08),y,0),(.15,.16,W-.2),np.eye(3),1,tone=.4)
for z in(-1,1):
    for y in(.16,H+.04): box(m,(0,y,z*(W/2-.07)),(L-.2,.15,.13),np.eye(3),1,tone=.42)
for i in range(16): box(m,(-L/2+.3+i*(L-.6)/15,H+.06+(.02 if i%2 else 0),0),((L-.4)/15,.03,W-.2),np.eye(3),1,tone=.5,moss=.7)
for i in range(9): box(m,(-L/2+.05,H/2+.1,-W/2+.25+i*(W-.5)/8),(.03,H-.3,(W-.5)/8),np.eye(3),1,tone=.5,ao=1 if i%2 else .75)
for z in(-1,1):
    R=rot('y',0) if z>0 else rot('y',.95);h=np.array([L/2-.06,0,z*(W/2-.12)]);box(m,h+R@np.array([0,H/2+.1,-z*.56]),(.05,H-.34,1.08),R,1,tone=.52)
    for k in(.35,.75): box(m,h+R@np.array([.05,H/2+.1,-z*k]),(.035,H-.3,.035),R,2,tone=.7)
box(m,(0,.14,0),(L-.2,.06,W-.2),np.eye(3),3,ao=.35);out['container:props']=m.out()
m=MB();X,Z,h=5.2,4.2,2.35
def wall(R,w,off,door=None,win=None):
    for i in range(13):
        y=.12+i*.178
        if y>h: break
        spans=[(-w/2,w/2)]
        for o in(door,win):
            if o and o[2]<y<o[3]: spans=[p for a,b in spans for p in((a,min(b,o[0])),(max(a,o[1]),b)) if p[1]-p[0]>.1]
        for a,b in spans:
            if q.random()<.07: continue
            box(m,R@np.array([(a+b)/2+q.normal()*.01,y,off+q.normal()*.006]),(b-a+q.uniform(0,.06),.172,.03),R@rot('z',q.normal()*.006),0,ao=np.clip(.55+y*.3,0,1),moss=np.clip(1-y*.5,.1,1))
wall(np.eye(3),X,Z/2,door=(-.62,.62,0,2.0));wall(rot('y',np.pi),X,Z/2,win=(-.5,.5,1.,1.75));wall(rot('y',np.pi/2),Z,X/2,win=(-.55,.55,1.,1.75));wall(rot('y',-np.pi/2),Z,X/2)
for x in(-1,1):
    for z in(-1,1): box(m,(x*X/2,h/2+.02,z*Z/2),(.17,h+.15,.17),np.eye(3),3)
for x in(-.68,.68): box(m,(x,1.02,Z/2+.02),(.10,2.05,.10),np.eye(3),3)
box(m,(0,2.05,Z/2+.02),(1.5,.11,.11),np.eye(3),3);R=rot('y',-1.9);box(m,np.array([-.62,1.0,Z/2+.03])+R@np.array([.55,0,0]),(1.1,1.9,.045),R@rot('z',.03),3)
rise=1.35
for i in range(14):                                                       # gable boards
    y=h+.05+i*.1
    for x in(-1,1): w=Z*(1-(y-h)/rise); (w>.25 and box(m,(x*X/2,y,0),(.03,.105,w),np.eye(3),0))
a=np.arctan2(rise,Z/2+.35);Ls=np.hypot(rise,Z/2+.35)
for s in(-1,1):
    R=rot('x',s*a)
    for i in range(12):
        if (s,i) in((1,8),(-1,3)): continue
        x=-X/2-.3+(i+.5)*(X+.6)/12;box(m,(x,h+rise/2+.02+.015*(i%2),s*(Z/2+.35)/2),((X+.6)/12+.03,.022,Ls+.05),R@rot('z',q.normal()*.02),2,moss=.55,tone=q.uniform(.4,.6))
    for t in(.12,.5,.88): box(m,(0,h+rise*(1-t)-.05,s*(Z/2+.35)*t),(X+.4,.08,.08),np.eye(3),3,ao=.4)
box(m,(0,h+rise+.05,0),(X+.65,.05,.26),np.eye(3),2);box(m,(0,.05,0),(X,.08,Z),np.eye(3),3,ao=.3)
for i in range(5): box(m,(-1.0+i*.5,.10,Z/2+.55),(.47,.05,1.0),np.eye(3),0,moss=.8)
out['hut:props']=m.out()
write(O+'/props.glb',out)
