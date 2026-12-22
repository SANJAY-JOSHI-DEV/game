"""Foliage atlases rendered from modelled leaves. plants.py <outdir>
leaf_*: 2x2 atlas for tree crowns (3 broadleaf sprigs + 1 pine sprig). flora_*: 4x2 atlas (fern, broad plant, bush sprig, tall grass | flowers, dry grass, ivy, dead twig)."""
import sys,os;sys.path.insert(0,os.path.dirname(__file__))
from soup import *
OUT=sys.argv[1];A=lambda *c:np.array(c,float)
def stick(s,a,b,r0,r1,c,seg=5,sag=0):
    a,b=A(*a),A(*b);d=b-a;V=[];F=[];u=np.cross(d,[0,0,1]);u/=np.linalg.norm(u);w=np.cross(u,d);w/=np.linalg.norm(w)
    for i in range(seg+1):
        t=i/seg;p=a+d*t+A(0,0,-sag*4*t*(1-t));r=r0*(1-t)+r1*t
        for j in range(5): q=j/5*6.283;V.append(p+u*math.cos(q)*r+w*math.sin(q)*r)
        if i:
            for j in range(5): k=5*i;F+=[[k-5+j,k-5+(j+1)%5,k+(j+1)%5],[k-5+j,k+(j+1)%5,k+j]]
    s.add(V,F,c)
def sprig(s,o,scale,seed,c0,c1,broad=1.):
    q=np.random.default_rng(seed);bark=A(.12,.085,.055);B=o+A(0,-.46,0)*scale
    tips=[(o+A(0,.40,0)*scale,B)]
    for k in range(9):
        t=.12+.80*k/9;sd=1 if k%2 else -1;p=B+(o+A(0,.40,0)*scale-B)*t;a=math.radians(90-sd*q.uniform(38,68));l=scale*q.uniform(.26,.42)*(1.15-.55*t);tips.append((p+A(math.cos(a)*l,math.sin(a)*l,q.uniform(-.03,.05)),p))
    stick(s,B,tips[0][0],.0085*scale,.003*scale,bark)
    for e,b in tips:
        stick(s,b,e,.004*scale,.0015*scale,bark,3);d=e-b;L=np.linalg.norm(d);n=int(5+L/scale*20);ya=math.atan2(d[1],d[0])
        for i in range(n):
            t=.12+.88*(i+q.random()*.5)/n;p=b+d*t+A(0,0,q.uniform(-.03,.06)*scale);u=q.random();c=(c0*(1-u)+c1*u)*q.uniform(.75,1.2);sz=scale*q.uniform(.095,.15);y=ya+(1 if i%2 else -1)*q.uniform(.35,1.15) if i<n-1 else ya
            s.add(*leaf(p,y,sz,sz*.56*broad,q.uniform(-.45,.35),q.uniform(-.6,.6),c,c*1.45,q.uniform(-.2,.7),.62))
def bough(s,o,seed,c0,c1,broad=1.):
    """forked branch carrying many small sprigs: real leaf size (4-6 cm) on a one-metre card"""
    q=np.random.default_rng(seed);bark=A(.11,.08,.055);B=o+A(0,-.48,0);T=o+A(q.uniform(-.06,.06),.16,0);stick(s,B,T,.010,.005,bark,4);k=0
    for t,a,l in((1,0,.02),(.92,34,.13),(.86,-36,.15),(.68,56,.22),(.60,-52,.24),(.44,66,.27),(.36,-70,.26),(.22,60,.20),(.16,-58,.17),(.74,14,.05),(.52,-16,.07),(.34,18,.07),(.20,-10,.05)):
        p=B+(T-B)*t;r=math.radians(90-a-q.uniform(-7,7));e=p+A(math.cos(r)*l,math.sin(r)*l,q.uniform(-.05,.08));stick(s,p,e,.005,.003,bark,3);sc=q.uniform(.30,.38);d=math.radians(90-a*.9);c,n=math.cos(d-math.pi/2),math.sin(d-math.pi/2)
        class R:                                                              # rotate a small sprig onto the twig end
            def add(z,V,F,C): V=(np.asarray(V,float)*sc);V=np.c_[V[:,0]*c-V[:,1]*n,V[:,0]*n+V[:,1]*c,V[:,2]];s.add(V+e+A(-n*.12*sc,c*.12*sc,k*.012),F,C)
        sprig(R(),A(0,0,0),1,seed*31+k,c0*q.uniform(.85,1.1),c1*q.uniform(.85,1.15),broad);k+=1
def pine(s,o,scale,seed):
    q=np.random.default_rng(seed);B=o+A(0,-.47,0)*scale;E=o+A(0,.44,0)*scale;tw=[(B,E)]
    for k in range(12): t=.05+.8*k/12;sd=1 if k%2 else -1;p=B+(E-B)*t;a=math.radians(90-sd*q.uniform(42,58));l=scale*.44*(1.05-.75*t);tw.append((p,p+A(math.cos(a)*l,math.sin(a)*l,q.uniform(-.02,.04))))
    for b,e in tw:
        stick(s,b,e,.006*scale,.002*scale,A(.10,.065,.04),3);d=e-b;ya=math.atan2(d[1],d[0]);n=int(np.linalg.norm(d)/scale*150)
        for i in range(n):
            t=.05+.95*i/n;u=q.random();c=A(.028,.060,.022)*(1-u)+A(.065,.115,.040)*u;s.add(*blade(b+d*t+A(0,0,.005),ya+(1 if i%2 else -1)*q.uniform(.45,1.0),scale*q.uniform(.06,.095),.0045*scale,.1,c,c*1.3,1,1.35))
def render(cells,W,Hh,name,sz,z=(-.2,.35)):
    reset();s=Soup()
    for k,f in enumerate(cells): f(s,A((k%W)-(W-1)/2,(Hh-1)/2-(k//W),0))
    s.mesh();o=ortho(max(W,Hh),sz,z[0],z[1],.12,resy=sz*Hh//W,spp=10);a=o['albedo'][...,3];al=np.maximum(a,1e-3)[...,None];alb=o['albedo'][...,:3]/al*(.35+.65*o['ao'][...,:1]/al);nr=o['normal'][...,:3]/al;fl=nr[...,2]<.5;nr[fl]=1-nr[fl]
    save(np.dstack([srgb(fill(alb,a)),a]),f'{OUT}/{name}_a.webp',q=88);save(fill(nr,a),f'{OUT}/{name}_n.webp',size=None,q=84);print(name,(a>.5).mean().round(3))
g0,g1=A(.050,.088,.018),A(.135,.190,.045)
def fern(s,o):
    """rosette of arching fronds"""
    q=np.random.default_rng(3);B=o+A(0,-.47,0);st=A(.10,.13,.04)
    for f,(th,L) in enumerate(((-74,.52),(72,.54),(-52,.72),(50,.74),(-30,.86),(28,.90),(-9,.92),(10,.80))):
        P=[];n=26;a0=math.radians(90-th*.55)
        for k in range(n+1): t=k/n;a=a0-math.radians(th*.95)*t**1.5;P.append((P[-1] if P else B+A(0,0,f*.012))+A(math.cos(a),math.sin(a),0)*L/n*(1 if k else 0))
        P=np.array(P);P[:,0]=o[0]+np.clip(P[:,0]-o[0],-.47,.47);P[:,1]=np.minimum(P[:,1],o[1]+.46)
        for k in range(1,n+1):
            stick(s,P[k-1],P[k],.004,.003,st,1);t=k/n
            if t<.12: continue
            d=P[k]-P[k-1];ang=math.atan2(d[1],d[0]);l=.125*math.sin(math.pi*(.10+.88*t)**.75)*L/.8+.008
            for z in(-1,1):
                m=max(2,int(l*60));e=ang+z*q.uniform(1.05,1.25);E=P[k]+A(math.cos(e)*l,math.sin(e)*l,-.01)
                for i in range(m):
                    u=(i+.6)/m;c=(g0*(1-u)+g1*u)*q.uniform(.75,1.2)*(.75+.5*t)
                    for w in(-1,1): s.add(*leaf(P[k]+(E-P[k])*u,e+w*.95,.026*(1.15-u*.8),.010,q.uniform(-.2,.2),0,c,c*1.3,.3,.7))
def broad(s,o):
    q=np.random.default_rng(5)
    for k in range(17):
        a=math.radians(90+q.uniform(-78,78));l=q.uniform(.22,.52);b=o+A(q.uniform(-.05,.05),-.46,k*.006);e=b+A(math.cos(a)*l,math.sin(a)*l,0);stick(s,b,e,.005,.003,A(.09,.13,.05),2);u=q.random();c=g0*(1-u)+g1*u;L=q.uniform(.20,.33)
        L=min(L,(.48-abs(e[0]-o[0]))/max(abs(math.cos(a)),.2),max(.12,(o[1]+.48-e[1])/max(math.sin(a),.2)));s.add(*leaf(e,a+q.uniform(-.2,.2),L,L*.50,q.uniform(-.3,.2),q.uniform(-.3,.3),c,c*1.5,.4,.62))
def tall(s,o,dry=0):
    q=np.random.default_rng(6+dry)
    for k in range(95):
        u=q.random();c=(A(.30,.25,.11)*(1-u)+A(.40,.34,.17)*u) if dry else g0*(1-u)+g1*u;h=q.uniform(.35,.93);x=q.normal()*.11;bend=np.clip(q.normal()*.30,-.42,.42);V=[];C=[];F=[];w=q.uniform(.007,.013)
        for i in range(8):
            t=i/7;r=w*(1-t**1.8)*.5+.0006;px=x+bend*t*t*h*.8+x*t*.9
            for sd in(-1,1): V.append(o+A(np.clip(px,-.47,.47)+sd*r,-.49+h*t*(1-.15*abs(bend)*t),k*.002+sd*r*.5));C.append(c*(.45+.75*t))
            if i: j=2*i;F+=[[j-2,j-1,j+1],[j-2,j+1,j]]
        s.add(V,F,C)
def flowers(s,o):
    tall(s,o+A(0,0,0)) if 0 else None;q=np.random.default_rng(9)
    for k in range(15):
        x=q.uniform(-.33,.33);h=q.uniform(.45,.86);b=o+A(x*.35,-.48,0);e=o+A(x,-.48+h,.05+k*.01);stick(s,b,e,.0035,.002,A(.08,.13,.04),4)
        for i in range(5): t=q.uniform(.08,.8);c=g0*(1-t)+g1*t;s.add(*leaf(b+(e-b)*t,q.uniform(0,6.28),.10,.026,0,0,c,c*1.3,.4,.6))
        col=[A(.55,.20,.42),A(.62,.55,.60),A(.35,.22,.55)][k%3]*q.uniform(.8,1.15);n=11
        for i in range(n): s.add(*leaf(e+A(0,0,.01),i/n*6.283+q.uniform(-.1,.1),.052,.021,-.15,0,col,col*.85,.5,.45))
        s.add(*pebble(e+A(0,0,.02),.013,A(.55,.38,.05),k,1))
def ivy(s,o):
    q=np.random.default_rng(12)
    for k in range(7):
        x=q.uniform(-.30,.30);p=o+A(x,.49,0);L=q.uniform(.6,.95)
        for i in range(int(L*26)):
            n=p+A(q.normal()*.012,-L/int(L*26),0);stick(s,p,n,.003,.003,A(.08,.06,.03),1);p=n;u=q.random();c=(g0*(1-u)+g1*u)*.9
            for z in range(2): s.add(*leaf(p+A(0,0,q.random()*.04),q.uniform(3.4,6.0),.085,.075,q.uniform(-.4,.3),q.uniform(-.4,.4),c,c*1.5,.5,.35))
def twig(s,o):
    q=np.random.default_rng(15)
    def br(p,a,l,r,d):
        e=p+A(math.cos(a)*l,math.sin(a)*l,q.uniform(-.02,.02));stick(s,p,e,r,r*.6,A(.13,.10,.075)*q.uniform(.7,1.2),3)
        if d:
            for i in range(3): br(p+(e-p)*q.uniform(.45,1),a+q.uniform(-.8,.8),l*q.uniform(.45,.75),r*.6,d-1)
    br(o+A(0,-.47,0),1.55,.33,.013,4)
w=sys.argv[2]
if w=='leaf': render([lambda s,o:bough(s,o,1,g0,g1),lambda s,o:bough(s,o,2,g0*1.1,g1*A(1.15,1.05,.9)),lambda s,o:bough(s,o,4,g0*.85,g1*.85,1.25),lambda s,o:pine(s,o,1,8)],2,2,'leaf',1024)
else: render([fern,broad,lambda s,o:bough(s,o,21,g0*.9,g1*.95,1.1),tall,flowers,lambda s,o:tall(s,o,1),ivy,twig],4,2,'flora',2048)
