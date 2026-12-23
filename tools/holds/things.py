"""Furniture and yard things. Each is drawn around its own middle, front towards +z; sizes follow THINGS in src/core/holds.js."""
from parts import *
OLD=(1.15,1.08,1.0);NEW=(1.25,1.15,1.05);DARK=(.62,.55,.5);IRON=(.42,.44,.47);STONE=(1.05,1.02,.98)
def legs(M,w,d,h,t=.07,layer=WARM,tint=NEW):
    for i in(-1,1):
        for j in(-1,1): beam(M,(i*w,0,j*d),(i*w*.96,h,j*d*.96),t,t,layer,jit(tint),(0,0,1))
def planks(M,w,d,y,n,layer=WARM,tint=NEW,t=.035):
    """Table top or seat of n boards along x."""
    for i in range(n if Q[0]<2 else 1): z=-d+(i+.5)*2*d/(n if Q[0]<2 else 1);beam(M,(-w+rnd(0,.015),y-t/2,z),(w-rnd(0,.015),y-t/2,z),2*d/(n if Q[0]<2 else 1)-.006,t,layer,jit(tint))
def cushion(M,c,size,tint,layer=CLOTH,puff=.5,n=6):
    n=n if Q[0]==0 else 2;a=np.linspace(-1,1,n+1);s=np.asarray(size,float)/2;P=[];N=[];U=[];F=[];o=rnd(0,5);sd=int(rnd(0,99))
    for side in(1,-1):
        k=len(P)
        for x in a:
            for z in a:
                e=(1-abs(x)**3)*(1-abs(z)**3);y=side*(1-puff+puff*max(e,0)**.45)*(1 if e>0 else 0)+(.18*(noise3(np.array([x*2.2,side,z*2.2]),sd)-.5) if e>0 else 0);P.append((c[0]+x*s[0]*(1-.04*(e<=0)),c[1]+y*s[1],c[2]+z*s[2]*(1-.04*(e<=0))));N.append((x*abs(x)**2*1.3,side*(.35+e),z*abs(z)**2*1.3));U.append((o+x*s[0]/.35,o+z*s[2]/.35))
        for i in range(n):
            for j in range(n): q=k+i*(n+1)+j;f=[[q,q+1,q+n+2],[q,q+n+2,q+n+1]];F+=f if side>0 else [t[::-1] for t in f]
    M.add(P,N,U,layer,tint,F)
def drape(M,c,w,d,y,fall,tint,layer=CLOTH):
    """Blanket over a bed: lies on top and hangs down at both sides."""
    m=10 if Q[0]==0 else 4;P=[];U=[];N=[];F=[];sd=int(rnd(0,99));a=np.linspace(-1,1,m+1);nz=6 if Q[0]==0 else 2
    for i,x in enumerate(a*(w+fall)):
        for j in range(nz+1):
            z=-d+2*d*j/nz;o=abs(x)-w;b=.018*(noise3(np.array([x*5,0,z*3]),sd)-.5)*2;Pn=(np.clip(x,-w,w)+np.sign(x)*(.02+.025*noise3(np.array([z*7,1,x]),sd))*(o>0),y+b-max(0,o),z);P.append((c[0]+Pn[0],c[1]+Pn[1],c[2]+Pn[2]));U.append((x/.35,z/.35));N.append((np.sign(x)*(1. if o>0 else .15*(abs(x)>w*.8)),(.15 if o>0 else 1),b*4))
    for i in range(m):
        for j in range(nz): q=i*(nz+1)+j;F+=[[q,q+1,q+nz+2],[q,q+nz+2,q+nz+1]]
    M.add(P,N,U,layer,tint,F)
WOOLS=[(.62,.18,.13),(.20,.32,.42),(.30,.40,.24),(.75,.55,.28),(.42,.28,.40)]
def bed(M,wool=None):
    wool=wool or WOOLS[int(rnd(0,5))];legs(M,.46,.94,.34,.08)
    for i in(-1,1): beam(M,(i*.47,.27,-.95),(i*.47,.27,.95),.045,.15,WARM,jit(NEW))
    for z,h in((-.97,.95),(.97,.55)):
        for i in(-1,1): beam(M,(i*.47,0,z),(i*.47,h,z),.075,.075,WARM,jit(NEW),(0,0,1))
        for y in np.arange(.4,h-.05,.17): beam(M,(-.46,y,z),(.46,y,z),.03,.14,WARM,jit(NEW))
        beam(M,(-.52,h,z),(.52,h,z),.09,.06,WARM,jit(NEW))
    cushion(M,(0,.42,0),(.92,.2,1.86),(1.15,1.08,.95),puff=.35);cushion(M,(0,.555,-.68),(.62,.17,.38),(1.5,1.45,1.35));drape(M,(0,0,.2),.465,.72,.53,.17,np.array(wool)*1.6);
    if Q[0]==0: face(M,(-.47,.539,-.36),(1,0,0),(0,0,-1),.94,.16,CLOTH,np.array([1.4,1.35,1.2]),cell=.2)
def bunk(M):
    bed(M)
    for i in(-1,1):
        for z in(-.97,.97): beam(M,(i*.47,.5,z),(i*.47,1.72,z),.075,.075,WARM,jit(NEW),(0,0,1))
        beam(M,(i*.47,1.3,-.95),(i*.47,1.3,.95),.045,.15,WARM,jit(NEW))
    for z in(-.97,.97): beam(M,(-.46,1.32,z),(.46,1.32,z),.03,.18,WARM,jit(NEW))
    cushion(M,(0,1.43,0),(.92,.17,1.86),(1.1,1.02,.9),puff=.35);cushion(M,(0,1.55,-.66),(.6,.15,.36),(1.4,1.35,1.2));drape(M,(0,0,.3),.465,.6,1.52,.1,np.array(WOOLS[1])*1.5)
    for z in(.35,.75): beam(M,(-.55,.15,z),(-.5,1.45,z),.05,.05,WARM,jit(NEW),(0,0,1))
    for y in(.45,.78,1.1): rod(M,[(-.54+y*.03,y,.33),(-.54+y*.03,y,.77)],.02,WARM,NEW,6)
def chest(M):
    w,d,h=.45,.27,.36
    for y in(.06,.17,.28):
        for z in(-1,1): beam(M,(-w,y+.03,z*d),(w,y+.03,z*d),.03,.105,WOOD,jit((1.25,1.0,.8)))
        for x in(-1,1): beam(M,(x*w,y+.03,-d),(x*w,y+.03,d),.03,.105,WOOD,jit((1.25,1.0,.8)))
    n=6 if Q[0]==0 else 3;a=[pi*i/n for i in range(n+1)]
    for i in range(n): p,q=((cos(t)*(d+.02),h+sin(t)*.17) for t in(a[i],a[i+1]));m=((p[0]+q[0])/2,(p[1]+q[1])/2);nn=np.array([0,sin((a[i]+a[i+1])/2)*1.3,cos((a[i]+a[i+1])/2)]);beam(M,(-w-.015,m[1],m[0]),(w+.015,m[1],m[0]),hypot(p[0]-q[0],p[1]-q[1])+.004,.03,WOOD,jit((1.25,1.,.8)),nn,.006)
    for x in(-w-.012,-.2,.2,w+.012):
        for z in(-1,1): beam(M,(x,.02,z*(d+.018)),(x,h,z*(d+.018)),.05,.012,RUST,IRON,(0,0,1),.003)
        if Q[0]==0: rod(M,[(x,h+sin(t)*.19,cos(t)*(d+.035)) for t in np.linspace(0,pi,9)],.018,RUST,IRON,4)
    box(M,(0,h,d+.035),(.11,.14,.03),RUST,(.9,.75,.5));box(M,(0,.0,0),(.9,.06,.54),WOOD,DARK)
def table(M,w=.75,d=.42,h=.78,dish=True):
    legs(M,w-.09,d-.08,h-.04,.075)
    for j in(-1,1): beam(M,(-w+.1,h-.1,j*(d-.08)),(w-.1,h-.1,j*(d-.08)),.03,.1,WARM,jit(NEW))
    planks(M,w,d,h,5);
    if dish and Q[0]==0:
        rod(M,[(-.3,h,.1),(-.3,h+.05,.1)],[.05,.10],WARM,(.9,.8,.7),10);rod(M,[(.25,h,-.12),(.25,h+.11,-.12)],.042,RUST,(.9,.9,.9),8);rod(M,[(.02,h,-.05),(.02,h+.1,-.05)],[.022,.02],CLOTH,(1.6,1.5,1.2),6);box(M,(.42,h+.02,.12),(.2,.04,.26),CLOTH,(.35,.2,.15))
def desk(M):
    table(M,.7,.35,.78,False)
    if Q[0]==0: box(M,(-.3,.81,0),(.32,.05,.24),CLOTH,(.3,.4,.3));box(M,(-.28,.85,.01),(.28,.04,.22),CLOTH,(.55,.3,.2));face(M,(.0,.785,-.18),(1,0,0),(0,0,-1),.0001,.0001,PLAIN,(.8,.75,.6));M.push(.25,.783,.02,.2);face(M,(-.2,0,.11),(1,0,0),(0,0,-1),.30,.21,PLAIN,(.42,.35,.22));M.pop();lantern(M,(.55,.78,-.15))
def bench(M):
    planks(M,.7,.17,.46,2);
    for x in(-.5,.5): beam(M,(x,0,-.12),(x,.43,-.08),.06,.06,WARM,jit(NEW),(1,0,0));beam(M,(x,0,.12),(x,.43,.08),.06,.06,WARM,jit(NEW),(1,0,0))
    beam(M,(-.5,.2,0),(.5,.2,0),.04,.06,WARM,jit(NEW))
def stool(M):
    rod(M,[(0,.42,0),(0,.46,0)],.17,WARM,NEW,12)
    for a in(0,2.1,4.2): beam(M,(cos(a)*.17,0,sin(a)*.17),(cos(a)*.09,.43,sin(a)*.09),.04,.04,WARM,jit(NEW),(1,0,0))
def stove(M,pipe=2.6):
    slab(M,(0,.03,0),(1.05,.1,.9),0,ROCK,STONE);box(M,(0,.56,0),(.6,.66,.5),RUST,IRON,.03);box(M,(0,.92,0),(.68,.05,.58),RUST,IRON,.015)
    for i in(-1,1):
        for j in(-1,1): rod(M,[(i*.24,.03,j*.19),(i*.24,.26,j*.19)],[.02,.035],RUST,IRON,6)
    box(M,(0,.52,.262),(.36,.32,.03),RUST,np.array(IRON)*.8,.01);
    if Q[0]==0: M.use=3;face(M,(-.12,.44,.279),(1,0,0),(0,1,0),.24,.15,GLASS,(1.6,.55,.12));M.use=0;rod(M,[(.12,.70,.3),(.17,.6,.3)],.012,RUST,(.8,.8,.8),5);rod(M,[(-.15,.95,.02),(-.15,1.06,.02),(-.15,1.1,.02)],[.09,.1,.05],RUST,(.7,.72,.75),10);rod(M,[(-.05,1.05,.02),(.02,1.1,.02)],.014,RUST,(.7,.7,.7),5)
    rod(M,[(.12,.94,-.12),(.12,pipe,-.12)],.065,RUST,IRON,8,False)
def fire(M,c,s=1.):
    if Q[0]>1: return
    for i in range(5 if Q[0]==0 else 2): a=i*1.3;rod(M,[(c[0]+cos(a)*.26*s,c[1]+.04,c[2]+sin(a)*.2*s),(c[0]-cos(a)*.1*s,c[1]+.14*s,c[2]-sin(a)*.1*s)],.045*s,BARK,(.35,.3,.28),6)
def hearth(M,top=2.4):
    W=Side((-.8,0,.38),(1,0,0),1.6);hole=[(.8,.86,.12,.92)]
    stones(M,W,0,1.3,hole,STONE,.22,.34);
    for s,O,L in(((0,0,-1),(.8,0,.38),.76),((0,0,1),(-.8,0,-.38),.76)): stones(M,Side(O,s,L),0,1.3,[],STONE,.22,.34)
    for O,s,L in(((-.43,.12,-.3),(1,0,0),.86),): face(M,O,s,(0,1,0),L,.8,ROCK,(.18,.16,.15),cell=.4)
    face(M,(-.43,.12,.38),(0,0,-1),(0,1,0),.68,.8,ROCK,(.25,.22,.2),cell=.4);face(M,(.43,.12,-.3),(0,0,1),(0,1,0),.68,.8,ROCK,(.25,.22,.2),cell=.4);face(M,(-.43,.12,.38),(1,0,0),(0,0,-1),.86,.68,ROCK,(.4,.36,.33),cell=.4)
    beam(M,(-.92,1.38,.12),(.92,1.38,.12),.62,.14,WOOD,(1.1,.95,.8));n=6
    for y0,y1,a in((1.45,top,.5),):
        for O,s,L in(((-a,y0,.26),(1,0,0),2*a),((a,y0,.26),(0,0,-1),.64),((-a,y0,-.38),(0,0,1),.64),((a,y0,-.38),(-1,0,0),2*a)): stones(M,Side(O,s,L),0,y1-y0,[],STONE,.22,.34)
    slab(M,(0,.05,.62),(1.7,.1,.6),0,ROCK,STONE);fire(M,(0,.12,.05))
    if Q[0]==0:
        for x,h in((-.55,.2),(.5,.16),(.62,.11)): rod(M,[(x,1.45,.2),(x,1.45+h,.2)],[.05,.035],RUST,(1.1,.8,.5) if x<0 else (.7,.8,.9),8)
def shelf(M):
    for x in(-.58,.58): beam(M,(x,0,0),(x,1.8,0),.3,.035,WARM,jit(NEW),(1,0,0))
    for y in(.12,.55,.98,1.4,1.78): beam(M,(-.57,y,0),(.57,y,0),.3,.03,WARM,jit(NEW))
    if Q[0]==0:
        for y in(.135,.565,.995,1.415):
            x=-.5
            while x<.45:
                k=rnd();w=rnd(.05,.11)
                if k<.4: rod(M,[(x+w,y,rnd(-.03,.05)),(x+w,y+rnd(.1,.24),.02)],[w,w*.8],[RUST,CLOTH,WARM][int(rnd(0,3))],jit([(.9,.9,.9),(.7,.45,.3),(.6,.7,.5)][int(rnd(0,3))],.3),7);x+=2*w+.02
                elif k<.75: 
                    for _ in range(int(rnd(2,5))): t=rnd(.03,.055);h=rnd(.18,.27);box(M,(x+t/2,y+h/2,.02),(t-.004,h,.17),CLOTH,jit([(.45,.15,.1),(.2,.3,.25),(.25,.25,.4),(.6,.45,.25)][int(rnd(0,4))],.3),.004);x+=t
                    x+=.03
                else: x+=rnd(.08,.2)
def crate(M,h=.74):
    w=.36;y=.02
    while y<h-.05:
        for i in(-1,1): beam(M,(-w,y+.075,i*w),(w,y+.075,i*w),.025,.135,WOOD,jit((1.35,1.15,.9)));beam(M,(i*w,y+.075,-w),(i*w,y+.075,w),.025,.135,WOOD,jit((1.35,1.15,.9)))
        y+=.145
    for i in(-1,1):
        for j in(-1,1): beam(M,(i*(w+.012),0,j*(w+.012)),(i*(w+.012),h,j*(w+.012)),.07,.07,WOOD,jit((1.2,1.,.8)),(0,0,1))
    M.push(0,0,0);planks(M,w+.02,w+.02,h,5,WOOD,(1.35,1.15,.9));M.pop()
    if Q[0]==0:
        for a in(0,pi/2): M.push(0,0,0,a);beam(M,(-w+.02,.1,w+.022),(w-.02,h-.1,w+.022),.09,.02,WOOD,jit((1.3,1.1,.85)),(0,0,1));M.pop()
def barrel(M,h=.92,water=False):
    n=14 if Q[0]==0 else 7;ys=np.linspace(0,h,7 if Q[0]==0 else 4);r=lambda y:.27+.06*sin(pi*y/h)
    if Q[0]==0:
        for i in range(n):
            a=i/n*2*pi;b=(i+.94)/n*2*pi;P=[];N=[];U=[];F=[];o=rnd(0,5)
            for y in ys:
                for t in(a,b): P.append((cos(t)*r(y),y,sin(t)*r(y)));N.append((cos((a+b)/2+(t-(a+b)/2)*1.6),0,sin((a+b)/2+(t-(a+b)/2)*1.6)));U.append((y/1.15,o+t*.27))
            for j in range(len(ys)-1): k=2*j;F+=[[k,k+2,k+1],[k+1,k+2,k+3]]
            M.add(P,N,U,WOOD,jit((1.2,.95,.72)),F)
        rod(M,[(0,0.02,0),(0,h-.03,0)],.268,WOOD,DARK,n)
    else: rod(M,[(0,y,0) for y in ys],[r(y) for y in ys],WOOD,(1.2,.95,.72),n)
    for y in(.06,.27*h/.92,.65*h/.92,h-.06): rod(M,[(0,y-.02,0),(0,y+.02,0)],r(y)+.006,RUST,(.8,.75,.7),n,False)
def sacks(M):
    for x,y,z,a,s in((-.28,.16,0,.1,1),(.28,.15,.05,-.2,.95),(0,.42,.02,.3,.9)): M.push(x,y,z,a);cushion(M,(0,0,0),(.62*s,.32*s,.42*s),jit((1.0,.85,.6)),puff=.7);M.pop()
def logpile(M,w=1.1,d=.36,h=1.1):
    for x in(-w,w): beam(M,(x,0,-d*.7),(x,h+.15,-d*.7),.08,.08,WOOD,jit(OLD),(0,0,1));beam(M,(x,0,d*.7),(x,h+.15,d*.7),.08,.08,WOOD,jit(OLD),(0,0,1))
    if Q[0]: box(M,(0,h/2,0),(2*w-.1,h,2*d),BARK,(.8,.75,.7)); face(M,(-w+.05,.02,d+.01),(1,0,0),(0,1,0),2*w-.1,h,END,(.8,.75,.7),cell=.6,s=.22); return
    y=.09;k=0
    while y<h:
        x=-w+.1+(.09 if k%2 else 0)
        while x<w-.08: r=rnd(.065,.095);l=rnd(-.05,.05);rod(M,[(x,y+rnd(-.015,.015),-d+l),(x,y,d+l)],r,BARK,jit((1.,.92,.85),.2),7,wob=.07);x+=r*2+.005
        y+=.155;k+=1
    for x in np.arange(-w,w,.42): board(M,(x+.2,h+.12,0),(1,0,0),(0,0,-1),.46,.95,WOOD,jit(OLD),t=.03)
def well(M):
    n=11 if Q[0]==0 else 6
    for row in range(4 if Q[0]==0 else 1):
        for i in range(n): a=(i+.5*(row%2))/n*2*pi;H=.21 if Q[0]==0 else .84;boulder(M,(cos(a)*.66,H/2+row*.21-.02,sin(a)*.66),(.44 if Q[0]==0 else .75,H*1.3,.30 if Q[0]==0 else .4),n=2,rough=.12,tint=jit(STONE)) if Q[0]==0 and 0 else box(M,(cos(a)*.66,H/2+row*.21,sin(a)*.66),(.36 if Q[0]==0 else .62,H-.015,.28),ROCK,jit(STONE,.18),.035,np.array([[-sin(a),0,cos(a)],[0,1,0],[cos(a),0,sin(a)]]).T)
    rod(M,[(0,.3,0),(0,.31,0)],.55,PLAIN,(.02,.03,.035),10,end=PLAIN)
    for x in(-.72,.72): beam(M,(x,0,0),(x,2.05,0),.12,.12,WOOD,jit(OLD),(0,0,1))
    rod(M,[(-.85,1.55,0),(.95,1.55,0)],.07,WOOD,OLD,8);rod(M,[(.95,1.55,0),(1.,1.55,0),(1.,1.3,0),(1.15,1.3,0)],.018,RUST,IRON,5);rod(M,[(-.1,1.55,.07),(-.1,.95,.07)],.012,CLOTH,(.9,.75,.5),4);M.push(-.1,.68,.07);bucket(M);M.pop()
    for s in(-1,1):
        for i in range(4 if Q[0]==0 else 1):
            k=4 if Q[0]==0 else 1;c,q=cos(.7),sin(.7);z=(i+.5)*.86/k;board(M,(0,2.42-q*z+.02*(k-i)*0,s*c*z),(s,0,0),(0,q,-s*c),2.05,.86/k+.05,WOOD,jit(OLD),t=.03)
def bucket(M): rod(M,[(0,0,0),(0,.26,0)],[.11,.145],WOOD,(1.2,1.,.8),10);rod(M,[(0,.2,0),(0,.23,0)],.145,RUST,IRON,10,False);rod(M,[(cos(t)*.14,.26+sin(t)*.13,0) for t in np.linspace(0,pi,7)],.008,RUST,IRON,4,False)
def boat(M,up=False):
    """Clinker-built rowing boat, 3.8 m."""
    n=10 if Q[0]==0 else 5;S=5 if Q[0]==0 else 2;X=np.linspace(-1,1,n+1);hw=lambda t:.72*(1-abs(t)**2.4*.92) if t<0 else .72*(1-t**2.4*.35);keel=lambda t:.05+.16*abs(t)**3;top=lambda t:.5+.16*t*t
    def pt(t,k,o=0.): e=k/S;a=e**.75;w=hw(t);return np.array([w*a+o,keel(t)+(top(t)-keel(t))*e**1.7,t*1.9])
    for sg in(-1,1):
        for k in range(S):
            for ins in(0,1):
                P=[];U=[];N=[];F=[];o=rnd(0,5)
                for i,t in enumerate(X):
                    a,b=pt(t,k,.018*(k>0)*(1-ins)),pt(t,k+1,-.0);a=a-[.022*ins,-.02*ins,0];b=b-[.022*ins,0,0];nn=np.array([(b-a)[1],-(b-a)[0],0]);nn=nn/np.linalg.norm(nn)*(1-2*ins);P+=[a*[sg,1,1],b*[sg,1,1]];N+=[nn*[sg,1,1]]*2;U+=[(t*1.9/1.3,o),(t*1.9/1.3,o+.2)]
                for i in range(n): q=2*i;f=[[q,q+1,q+3],[q,q+3,q+2]];F+=f if (sg>0)==(ins==0) else [x[::-1] for x in f]
                M.add(P,N,U,PAINT if not ins else WOOD,jit((.35,.62,.66),.08) if not ins else jit((1.2,1.,.8)),F)
        rod(M,[pt(t,S)*[sg,1,1]+[0,.01,0] for t in X],.025,WARM,NEW,5)
    M.add([pt(1,k)*[s,1,1] for k in range(S+1) for s in(-1,1)],(0,0,1),[(k*.1,s*.5) for k in range(S+1) for s in(-1,1)],WOOD,(1.2,1.,.8),[f for k in range(S) for f in([2*k,2*k+1,2*k+3],[2*k,2*k+3,2*k+2])]);beam(M,(0,.04,-1.85),(0,.04,1.85),.05,.08,WOOD,OLD)
    for z in(-1.05,-.1,.9): w=hw(z/1.9)*.86;beam(M,(-w,.38,z),(w,.38,z),.22,.03,WARM,jit(NEW))
    if Q[0]==0:
        for s in(-1,1): M.push(s*.12,.43,-.1,0,None);oar(M);M.pop()
def oar(M,l=2.3): rod(M,[(0,0,-l/2),(0,.02,l*.28)],.024,WARM,NEW,6);beam(M,(0,.02,l*.26),(0,.03,l/2),.14,.018,WARM,NEW)
def trough(M): 
    for z in(-.27,.27): beam(M,(-.9,.3,z),(.9,.3,z),.05,.36,WOOD,jit(OLD))
    for x in(-.87,.87): beam(M,(x,.3,-.27),(x,.3,.27),.05,.36,WOOD,jit(OLD));beam(M,(x*.7,.06,-.33),(x*.7,.06,.33),.1,.12,WOOD,jit(DARK))
    beam(M,(-.86,.14,0),(.86,.14,0),.5,.04,WOOD,DARK);face(M,(-.85,.39,.25),(1,0,0),(0,0,-1),1.7,.5,GLASS if 0 else PLAIN,(.05,.09,.10))
def axe(M,p,a=0.): 
    M.push(*p,a);rod(M,[(0,0,0),(.03,.35,.0),(0,.68,0)],.018,WARM,NEW,6);beam(M,(-.05,.63,0),(.16,.61,0),.03,.12,RUST,(.9,.95,1.),(0,1,0),.008);M.pop()
def block(M):
    rod(M,[(0,0,0),(0,.48,0)],[.3,.27],BARK,(1,.92,.85),11,wob=.07)
    if Q[0]==0: M.push(.05,.44,0,.4,np.array([[cos(2.7),-sin(2.7),0],[sin(2.7),cos(2.7),0],[0,0,1]]));axe(M,(-.13,-.62,0));M.pop()
    for i in range(4 if Q[0]==0 else 0): a=i*1.7+.5;rod(M,[(cos(a)*.6,.06,sin(a)*.55),(cos(a)*.6+.3*cos(a*2),.07,sin(a)*.55+.3*sin(a*2))],.06,BARK,jit((1,.9,.8)),6,wob=.1)
def rack(M):
    """Poles for drying meat and fish."""
    for x in(-1,1): beam(M,(x,0,-.35),(x*.95,1.75,.03),.06,.06,WOOD,jit(OLD),(1,0,0));beam(M,(x,0,.35),(x*.95,1.75,-.03),.06,.06,WOOD,jit(OLD),(1,0,0))
    for y,z in((1.62,0),(1.2,.13),(1.2,-.13)): rod(M,[(-1.1,y,z),(1.1,y,z)],.025,WOOD,OLD,6)
    for x in np.arange(-.8,.85,.2):
        if rnd()<.85: h=rnd(.22,.36);y=1.6 if rnd()<.5 else 1.18;z=0 if y>1.5 else .13;M.add([(x-.05,y,z),(x+.05,y,z),(x+.075,y-h*.7,z+.01),(x-.07,y-h*.75,z+.01),(x+.0,y-h,z)],(0,0,1),[(0,0),(.2,0),(.2,.5),(0,.5),(.1,.8)],CLOTH,jit((.42,.16,.10),.3),[[0,3,2],[0,2,1],[3,4,2],[0,2,3],[0,1,2],[3,2,4]],[0,0,.05,.05,.08])
def hide(M):
    """Skin stretched on a frame."""
    for x in(-.75,.75): rod(M,[(x,0,0),(x*.96,1.85,-.12)],.04,WOOD,OLD,7,wob=.08)
    for y in(.3,1.7): rod(M,[(-.9,y,-.02-.065*y),(.9,y+.03,-.02-.065*y)],.035,WOOD,OLD,7,wob=.08)
    a=np.linspace(0,2*pi,17)[:-1];r=[.62+.14*cos(4*t-.4)+.06*sin(3*t) for t in a];P=[(0,1.,-.075)]+[(cos(t)*q*.95,1.+sin(t)*q*.98,-.08) for t,q in zip(a,r)];F=[[0,1+i,1+(i+1)%16] for i in range(16)];M.add(P,(0,.05,1),[(p[0]/.6,p[1]/.6) for p in P],CLOTH,[(.55,.33,.18)]+[(.85,.6,.38) if i%3 else (.7,.45,.28) for i in range(16)],F+[f[::-1] for f in F])
    if Q[0]==0:
        for i in range(0,16,2): p=np.array(P[1+i]);d=p-np.array(P[0]);e=p+d*.32;e=(np.clip(e[0],-.74,.74),np.clip(e[1],.31,1.7),-.08);rod(M,[p,e],.007,CLOTH,(.8,.7,.5),3,False)
def wheel(M,r,w=.05,n=10,layer=WOOD,tint=OLD,spokes=8):
    a=np.linspace(0,2*pi,(18 if Q[0]==0 else 9)+1);P=[];N=[];U=[];F=[];pro=((r,-w/2,1,0),(r,w/2,1,0),(r,w/2,0,1),(r-.07,w/2,0,1),(r-.07,w/2,-1,0),(r-.07,-w/2,-1,0),(r-.07,-w/2,0,-1),(r,-w/2,0,-1));m=len(pro)
    for t in a:
        for q,z,nr,nz in pro: P.append((z,sin(t)*q,cos(t)*q));N.append((nz,sin(t)*nr,cos(t)*nr));U.append((t*r/1.15,q+z))
    for i in range(len(a)-1):
        for j in range(0,m,2): k=i*m+j;l=k+m;F+=[[k,l+1,l],[k,k+1,l+1]]
    F=np.array(F);M.add(P,N,U,layer,tint,F[:,::-1])
    for i in range(spokes if Q[0]==0 else 4): t=i/(spokes if Q[0]==0 else 4)*2*pi;beam(M,(0,0,0),(0,sin(t)*(r-.05),cos(t)*(r-.05)),w*.7,w*.8,layer,jit(tint),(1,0,0))
    rod(M,[(-w*1.4,0,0),(w*1.4,0,0)],w*1.4,layer,tint,8)
def farmcart(M):
    for i in(-1,1): M.push(i*.62,.5,.15);wheel(M,.5);M.pop();beam(M,(i*.45,.72,-.9),(i*.45,.72,.9),.06,.09,WOOD,jit(OLD));beam(M,(i*.45,.95,-.85),(i*.45,.95,.85),.03,.3,WOOD,jit(OLD));beam(M,(i*.4,.72,.8),(i*.32,.18,2.1),.06,.07,WOOD,jit(OLD))
    rod(M,[(-.68,.5,.15),(.68,.5,.15)],.04,WOOD,DARK,6);planks_z(M,.45,.88,.78,5);
    for x in(-.3,.25): M.push(x,.95,-.35,x);cushion(M,(0,0,0),(.5,.34,.6),(1,.85,.6),puff=.7);M.pop()
def planks_z(M,w,d,y,n): M.push(0,0,0,pi/2);planks(M,d,w,y,n,WOOD,OLD);M.pop()
def orecart(M):
    for z in(-.45,.45):
        for x in(-1,1): rod(M,[(x*.36,.2,z),(x*.44,.2,z)],.18,RUST,IRON,12,end=RUST)
        rod(M,[(-.4,.2,z),(.4,.2,z)],.03,RUST,IRON,6)
    a,b,h0,h1=.33,.6,.36,1.05
    for O,X,L in(((-a,h0,b),(1,0,0),2*a),((a,h0,b),(0,0,-1),2*b),((a,h0,-b),(-1,0,0),2*a),((-a,h0,-b),(0,0,1),2*b)):
        X=np.array(X,float);N=np.cross(X,UP);Y=unit(UP+N*.22);O=np.array(O,float);e=.15
        for q,(d,tt) in enumerate(((0.,(1,.95,.9)),(-.03,(.6,.55,.5)))): P=[O+N*d,O+X*L+N*d,O+X*(L+e)+Y*(h1-h0)+N*d,O-X*e+Y*(h1-h0)+N*d];M.add(P,N if q==0 else -N,[(0,0),(L/.9,0),((L+e)/.9,.8),(-e/.9,.8)],RUST,tt,QUAD if q==0 else QUAD[:,::-1])
        beam(M,O-X*e+Y*(h1-h0),O+X*(L+e)+Y*(h1-h0),.06,.06,RUST,IRON)
    box(M,(0,.36,0),(.66,.06,1.25),RUST,IRON)
    for i in range(9 if Q[0]==0 else 3): boulder(M,(rnd(-.27,.27),rnd(.88,1.02),rnd(-.5,.5)),np.array([.34,.28,.34])*rnd(.7,1.2)*(1 if Q[0]==0 else 1.8),tint=jit((.7,.68,.66)) if i%3 else (1.1,.75,.45),n=2,moss=False)
def millstone(M):
    for y0,y1,r in((0.0,.42,.75),(.44,.66,.66)): rod(M,[(0,y0,0),(0,y1,0)],r,ROCK,STONE,20,wob=.012,end=ROCK)
    rod(M,[(0,.6,0),(0,3.05,0)],.09,WOOD,OLD,8);beam(M,(-.35,.92,-.35),(.35,.92,-.35),.05,.05,WOOD,OLD);beam(M,(-.35,.92,.35),(.35,.92,.35),.05,.05,WOOD,OLD)
    for s in(-1,1): board(M,(s*.18,1.12,0),(0,0,-s),(s*.75,.66,0),.7,.45,WOOD,jit(OLD),t=.03);board(M,(s*.2,1.12,0),(0,0,s),(s*.75,.66,0),.7,.45,WOOD,jit(OLD),t=.03)
def cabbage(M,c,r,g):
    if Q[0]>1: return
    n=9 if Q[0]==0 else 4
    for i in range(n):
        a=i*2.4;t=.35+.65*i/n;d=np.array([cos(a),0,sin(a)]);w=np.array([-d[2],0,d[0]])*r*.48*t;p=np.asarray(c)+UP*.02;q=p+d*r*.55*t+UP*r*(.75-.3*t);e=p+d*r*t+UP*r*(.75-.55*t);gg=jit(g,.15);nn=unit(UP*1.2-d*.2);M.add([p,q-w,q+w,e],nn,[(0,0)]*4,PLAIN,[gg*.4,gg,gg,gg*1.25],[[0,1,2],[1,3,2],[0,2,1],[1,2,3]],[0,0,0,.04])
def stalk(M,c,h,g,tomato=False):
    if Q[0]>1: return
    c=np.asarray(c,float)
    for i in range(9 if Q[0]==0 else 3): a=i*2.2+c[0]*9;y=h*(.18+.72*i/7);tuft_leaf(M,c+UP*y,a,h*.34*(1.2-.6*i/7),jit(g,.2))
    rod(M,[c,c+UP*h],.007,PLAIN,np.array(g)*.8,4,False)
    if tomato and Q[0]==0:
        for i in range(3): p=c+UP*h*rnd(.35,.8)+[rnd(-.1,.1),0,rnd(-.1,.1)];rod(M,[p,p+UP*.03,p+UP*.06],[.016,.028,.014],PLAIN,jit((.50,.07,.02) if rnd()<.75 else (.45,.26,.03),.2),7,end=PLAIN)
def tuft_leaf(M,p,a,l,g): d=np.array([cos(a),0,sin(a)]);w=np.array([-d[2],0,d[0]])*l*.13;m=p+d*l*.5+UP*l*.28;q=p+d*l+UP*l*.02;M.add([p,m-w,m+w,q],unit(UP-d*.2),[(0,0)]*4,PLAIN,[g*.5,g,g,g*1.2],[[0,1,2],[1,3,2],[0,2,1],[1,2,3]],[0,.15,.15,.3])
LEAF=(.10,.20,.045)
def planter(M):
    for z in(-.48,.48):
        for y in(.2,.5): beam(M,(-1.7,y,z),(1.7,y,z),.04,.28,WOOD,jit(OLD))
    for x in(-1.68,0,1.68): beam(M,(x,0,-.5),(x,.68,-.5),.06,.06,WOOD,DARK,(0,0,1));beam(M,(x,0,.5),(x,.68,.5),.06,.06,WOOD,DARK,(0,0,1));beam(M,(x,.35,-.46),(x,.35,.46),.04,.55,WOOD,jit(OLD))
    face(M,(-1.66,.58,.46),(1,0,0),(0,0,-1),3.32,.92,PLAIN,(.045,.03,.02),cell=.6);k=int(rnd(0,3))
    for x in np.arange(-1.5,1.6,.36 if k!=2 else .27):
        for z in(-.23,.23): p=(x+rnd(-.05,.05),.58,z+rnd(-.05,.05));(cabbage(M,p,rnd(.2,.27),(.14,.26,.06)) if k==0 else stalk(M,p,rnd(.6,1.),LEAF,True) if k==1 else tuft(M,p,.14,.3,10,(.08,.2,.04),(.16,.3,.07),.2))
def bed2(M):
    for z in(-.6,.6): beam(M,(-1.6,.13,z),(1.6,.13,z),.05,.27,WOOD,jit(OLD))
    for x in(-1.6,1.6): beam(M,(x,.13,-.6),(x,.13,.6),.05,.27,WOOD,jit(OLD))
    face(M,(-1.58,.22,.58),(1,0,0),(0,0,-1),3.16,1.16,PLAIN,(.05,.033,.022),cell=.6);k=int(rnd(0,3))
    for x in np.arange(-1.4,1.5,.4):
        for z in(-.3,.12 if k else .3): p=(x+rnd(-.05,.05),.22,z);(cabbage(M,p,rnd(.22,.3),(.15,.27,.09) if k==0 else (.22,.10,.16)) if k<2 else stalk(M,p,rnd(.9,1.3),LEAF,True))
def barrow(M): M.push(0,.2,.62);wheel(M,.2,.05,8,WOOD,OLD,6);M.pop();[(beam(M,(i*.12,.2,.62),(i*.3,.52,-.85),.045,.05,WOOD,jit(OLD)),beam(M,(i*.26,0,-.3),(i*.26,.42,-.3),.045,.045,WOOD,jit(OLD),(0,0,1)),board(M,(i*.27,.5,.02),(0,0,-i),unit((i*.5,1,0)),.8,.3,WOOD,jit(OLD)),board(M,(i*.25,.5,.02),(0,0,i),unit((i*.5,1,0)),.8,.3,WOOD,jit(OLD))) for i in(-1,1)];planks_z(M,.25,.42,.4,3);M.push(0,.55,0);cushion(M,(0,0,0),(.5,.3,.7),(.12,.08,.05),PLAIN,.8);M.pop()
def infoboard(M):
    for x in(-.75,.75): beam(M,(x,0,0),(x,2.,0),.11,.11,WOOD,jit(OLD),(0,0,1))
    for i in range(4): beam(M,(-.72,.95+i*.24,0),(.72,.95+i*.24,0),.04,.23,WARM,jit(NEW))
    for s in(-1,1): board(M,(0,2.13,s*.16),(s,0,0),unit((0,.5,-s*.85)),1.9,.42,WOOD,jit(OLD),t=.03)
    if Q[0]==0:
        face(M,(-.6,1.0,.024),(1,0,0),(0,1,0),.75,.68,PLAIN,(.62,.60,.48),cell=.2)
        for x,y,w,h,c in((-.56,1.05,.3,.25,(.25,.38,.18)),(-.2,1.2,.28,.4,(.33,.45,.25)),(-.42,1.36,.2,.26,(.2,.42,.5)),(.27,1.3,.34,.36,(.7,.66,.55)),(.3,1.02,.26,.2,(.65,.5,.3))): face(M,(x,y,.027),(1,0,0),(0,1,0),w,h,PLAIN,c)
def mast(M):
    H=9.
    for a in(0,2.09,4.19): rod(M,[(cos(a)*.2,0,sin(a)*.2),(cos(a)*.06,H,sin(a)*.06)],.022,RUST,(1.1,1.1,1.1),5,False)
    if Q[0]<2:
        n=18 if Q[0]==0 else 8
        for i in range(n):
            for a in(0,2.09,4.19): r=lambda y:.2-.14*y/H;y=i*H/n;y2=(i+1)*H/n;rod(M,[(cos(a)*r(y),y,sin(a)*r(y)),(cos(a+2.09)*r(y2),y2,sin(a+2.09)*r(y2))],.01,RUST,(1.1,1.1,1.1),4,False)
    else: rod(M,[(0,0,0),(0,H,0)],.09,RUST,(.9,.9,.9),4)
    for y,l in((H-.2,.7),(H-.7,.55),(H-1.2,.45)): rod(M,[(-l,y,0),(l,y,0)],.014,RUST,(1.2,1.2,1.2),4)
    rod(M,[(0,H,0),(0,H+1.1,0)],.015,RUST,(1.2,1.2,1.2),4);boulder(M,(0,0,0),(.8,.4,.8),n=2)
def firepit(M):
    for i in range(9 if Q[0]==0 else 5): a=i/(9 if Q[0]==0 else 5)*6.28;boulder(M,(cos(a)*.48,.08,sin(a)*.48),(.32,.26,.26),tint=jit((.8,.77,.74)),n=2,moss=False)
    face(M,(-.4,.03,.4),(1,0,0),(0,0,-1),.8,.8,PLAIN,(.03,.027,.025),cell=.4);fire(M,(0,.03,0),1.2)
    if Q[0]==0:
        for a in(.3,2.4,4.5): rod(M,[(cos(a)*.75,0,sin(a)*.75),(0,1.5,0)],.022,WOOD,OLD,5)
        rod(M,[(0,1.42,0),(0,.72,0)],.006,RUST,IRON,3,False);rod(M,[(0,.42,0),(0,.48,0),(0,.62,0),(0,.70,0)],[.08,.16,.17,.14],RUST,(.35,.35,.37),12,end=RUST)
def rocks(M):
    for x,z,s in((-.35,.1,1.35),(.65,-.25,1.),(.35,.62,.6),(-1.,.5,.45)): boulder(M,(x,s*.3,z),(s*1.15,s,s))
def hay(M):
    for y,r in((0,1),):
        rod(M,[(0,.0,-.55),(0,.0,.55)],.0001,CLOTH,(1,1,1),3)
    P=[(0,.6,-.6),(0,.6,.6)];n=18 if Q[0]==0 else 9;rod(M,P,.6,THATCH,(2.3,1.9,1.05),n,wob=.03,end=THATCH)
    if Q[0]==0:
        for z in(-.62,.62):
            for i in range(60): a=rnd(0,6.28);q=rnd(.05,.58);p=np.array([cos(a)*q,.6+sin(a)*q,z]);d=np.array([-sin(a),cos(a),0])*rnd(.08,.16);M.add([p-d,p+d,p+[0,0,rnd(.03,.08)*np.sign(z)]],(0,0,np.sign(z)),[(0,0),(.2,0),(.1,.1)],THATCH,jit((2.3,1.9,1.),.3),[[0,1,2],[2,1,0]])
def signpost(M,arms=2): 
    beam(M,(0,-.2,0),(0,1.95,0),.1,.1,WOOD,jit(OLD),(0,0,1));rod(M,[(0,1.95,0),(0,2.03,0)],[.075,.01],WOOD,OLD,4)
    for y,a in((1.7,.25),(1.42,-2.6))[:arms]:
        M.push(0,y,.0,a);t=jit((1.3,1.1,.85));P=[(-.12,-.09),(.62,-.09),(.76,0),(.62,.09),(-.12,.09)]
        for z,sg in((.075,1),(.045,-1)): M.add([(x,y_,z) for x,y_ in P],(0,0,sg),[(x/1.15,y_/1.15) for x,y_ in P],WOOD,t,[[0,1,2],[0,2,3],[0,3,4]] if sg>0 else [[2,1,0],[3,2,0],[4,3,0]])
        for i in range(5): x,y_=P[i];x2,y2=P[(i+1)%5];n=(y2-y_,x-x2,0);M.add([(x,y_,.045),(x2,y2,.045),(x2,y2,.075),(x,y_,.075)],n,[(0,0),(.3,0),(.3,.03),(0,.03)],WOOD,t*.8,QUAD)
        if Q[0]==0: beam(M,(-.02,.0,.078),(.5,.0,.078),.035,.004,PLAIN,(.05,.04,.03),(0,0,1),.0)
        M.pop()
def lantern(M,c,s=1.):
    x,y,z=c
    if Q[0]>1: return
    rod(M,[(x,y,z),(x,y+.03*s,z)],.07*s,RUST,IRON,8,end=RUST);M.use=2;rod(M,[(x,y+.03*s,z),(x,y+.10*s,z),(x,y+.2*s,z)],[.045*s,.06*s,.04*s],GLASS,(1.7,1.0,.4),8,end=GLASS);M.use=0;rod(M,[(x,y+.2*s,z),(x,y+.26*s,z),(x,y+.29*s,z)],[.065*s,.035*s,.012*s],RUST,IRON,8,end=RUST)
    if Q[0]==0:
        for a in range(4): a=a*pi/2+.4;rod(M,[(x+cos(a)*.062*s,y+.02*s,z+sin(a)*.062*s),(x+cos(a)*.062*s,y+.21*s,z+sin(a)*.062*s)],.005*s,RUST,IRON,3,False)
        rod(M,[(x+cos(t)*.055*s,y+.27*s+sin(t)*.09*s,z) for t in np.linspace(0,pi,6)],.005*s,RUST,IRON,3,False)
def lamp(M): beam(M,(0,-.2,0),(0,2.3,0),.09,.09,WOOD,jit(OLD),(0,0,1));beam(M,(0,2.18,-.05),(0,2.18,.42),.06,.06,WOOD,jit(OLD));beam(M,(0,1.85,.03),(0,2.15,.3),.04,.04,WOOD,jit(OLD),(1,0,0));rod(M,[(0,2.15,.36),(0,2.03,.36)],.006,RUST,IRON,3,False);lantern(M,(0,1.68,.36),1.2)
def scarecrow(M):
    rod(M,[(0,0,0),(0,1.75,0)],.035,WOOD,OLD,6);rod(M,[(-.75,1.32,0),(.75,1.36,0)],.028,WOOD,OLD,6);w=8 if Q[0]==0 else 4
    M.add([(-.62,1.40,.04),(.62,1.44,.04),(.62,1.22,.05),(.26,1.15,.09),(.34,.62,.07),(-.34,.6,.07),(-.26,1.15,.09),(-.62,1.18,.05)]+[(-.62,1.40,-.04),(.62,1.44,-.04),(.62,1.22,-.05),(.26,1.15,-.09),(.34,.62,-.07),(-.34,.6,-.07),(-.26,1.15,-.09),(-.62,1.18,-.05)],[(0,0,1)]*8+[(0,0,-1)]*8,[(x*2.5,y*2.5) for x,y in((-.62,1.4),(.62,1.44),(.62,1.22),(.26,1.15),(.34,.62),(-.34,.6),(-.26,1.15),(-.62,1.18))]*2,CLOTH,(.62,.24,.14),[f for F in([[0,7,6],[0,6,3],[0,3,1],[1,3,2],[6,5,4],[6,4,3]],) for f in F]+[[a+8,c+8,b+8] for a,b,c in([0,7,6],[0,6,3],[0,3,1],[1,3,2],[6,5,4],[6,4,3])],[0,0,.1,.03,.25,.25,.03,.1]*2);cushion(M,(0,1.68,0),(.32,.36,.3),(1.1,.9,.6),puff=.9);rod(M,[(0,1.8,0),(0,1.82,0)],.27,THATCH,(1.9,1.5,.85),12,end=THATCH);rod(M,[(0,1.82,0),(0,1.98,0)],[.15,.1],THATCH,(1.9,1.5,.85),10,end=THATCH)
    for x in(-.7,.7): fringe(M,(x-.03,1.35,0),(x+.03,1.35,0),(np.sign(x)*.12,0,0),-.05,120,(2.,1.6,.9),w=.012)
def tools(M):
    """Pickaxe, shovel and axe leaning on a wall behind."""
    for x,k in((-.3,0),(0,1),(.3,2)):
        rod(M,[(x,0,.22),(x+.03,1.15,-.05)],.018,WARM,NEW,6)
        if k==0: rod(M,[(x-.26,1.03,.0),(x,1.14,-.04),(x+.3,1.04,.0)],[.008,.028,.008],RUST,(.8,.8,.85),6)
        elif k==1: board(M,(x,.12,.23),(1,0,0),(0,1,-.2),.2,.28,RUST,(.8,.8,.85),t=.01)
        else: beam(M,(x-.02,1.08,-.03),(x+.18,1.06,-.03),.03,.13,RUST,(.8,.8,.85))
def sawhorse(M):
    for x in(-.5,.5): beam(M,(x,0,-.28),(x,.85,.12),.06,.06,WOOD,jit(OLD),(1,0,0));beam(M,(x,0,.28),(x,.85,-.12),.06,.06,WOOD,jit(OLD),(1,0,0))
    beam(M,(-.5,.35,0),(.5,.35,0),.05,.06,WOOD,jit(OLD));rod(M,[(-.95,.82,0),(.95,.84,0)],.11,BARK,(1,.9,.85),9,wob=.05)
    if Q[0]==0: M.push(.15,.95,0,1.57);board(M,(0,.05,.004),(1,0,0),(0,1,0),.75,.1,RUST,(1,1,1.1),t=.004);board(M,(0,.05,-.004),(-1,0,0),(0,1,0),.75,.1,RUST,(1,1,1.1),t=.004);M.pop()
def tank(M):
    rod(M,[(0,.15,0),(0,1.5,0)],.58,SHEET,(1,1.02,1.),16 if Q[0]==0 else 8,end=SHEET);[rod(M,[(0,y,0),(0,y+.04,0)],.60,RUST,(1.1,1.1,1.1),16,False) for y in(.18,.6,1.02,1.45)];rod(M,[(0,1.5,0),(0,1.62,0)],[.6,.1],SHEET,(1,1.02,1.),16 if Q[0]==0 else 8,end=SHEET)
    for a in range(4): boulder(M,(cos(a*1.57)*.38,.06,sin(a*1.57)*.38),(.35,.24,.35),n=2)
    rod(M,[(0,.35,.58),(0,.35,.72),(0,.28,.74)],.02,RUST,(1.2,.9,.5),6)
def generator(M):
    box(M,(0,.42,0),(.72,.42,.44),PAINT,(.75,.35,.12),.03)
    for i in(-1,1): rod(M,[(-.46,.08,i*.28),(.46,.08,i*.28),(.46,.72,i*.28),(-.46,.72,i*.28),(-.46,.08,i*.28)],.018,RUST,IRON,6)
    box(M,(.1,.7,0),(.4,.14,.36),RUST,(.35,.37,.4),.03);rod(M,[(-.36,.5,.1),(-.52,.5,.1),(-.52,.75,.1)],.03,RUST,IRON,6)
def compost(M):
    for i in range(4):
        for z in(-.58,.58): beam(M,(-.7,.12+i*.21,z),(.7,.12+i*.21,z),.03,.13,WOOD,jit(OLD))
        for x in(-.68,.68): beam(M,(x,.12+i*.21,-.6),(x,.12+i*.21,.6),.03,.13,WOOD,jit(OLD))
    M.push(0,.55,0);cushion(M,(0,0,0),(1.3,.6,1.1),(.07,.05,.025),PLAIN,.8);M.pop()
    for _ in range(12): tuft(M,(rnd(-.5,.5),.75,rnd(-.4,.4)),.12,.1,4,(.12,.16,.04),(.3,.24,.08),0)
def net(M):
    """Fishing net hung up to dry between two posts, floats along its edge."""
    for x in(-.85,.85): rod(M,[(x,0,0),(x,1.7,0)],.035,WOOD,OLD,6)
    rod(M,[(-.85,1.62,0),(0,1.55,.02),(.85,1.62,0)],.012,CLOTH,(.8,.7,.5),4,False);n=12 if Q[0]==0 else 5
    if Q[0]<2:
        T=lambda i,j:np.array([-.82+1.64*i/n,1.6-.06*sin(pi*i/n)-j*.115*(1+.3*sin(i*.9)),.05*sin(i*1.7+j*.5)])
        for i in range(n+1):
            for j in range(n):
                for k in((1,1),(-1,1)):
                    if 0<=i+k[0]<=n and (i+j)%2==0: rod(M,[T(i,j),T(i+k[0],j+1)],.004 if Q[0]==0 else .008,CLOTH,(.35,.45,.42),3,False,sway=[.12*j/n,.12*(j+1)/n])
    for i in range(6 if Q[0]==0 else 0): x=-.7+i*.28;rod(M,[(x,1.6-.06*sin(pi*(x+.82)/1.64),0),(x+.09,1.6-.06*sin(pi*(x+.9)/1.64),0)],.03,WARM,(1.6,.6,.25),6)
def beehive(M):
    for y,h in((.12,.24),(.38,.24),(.64,.2)): box(M,(0,y+h/2,0),(.46,h-.01,.44),PAINT,jit((1.25,1.12,.75)),.01)
    box(M,(0,.88,0),(.54,.06,.52),PAINT,(1.1,1.1,1.1));box(M,(0,.14,.24),(.3,.03,.1),WOOD,OLD)
    for i in(-1,1): beam(M,(i*.17,0,-.18),(i*.17,.13,-.18),.05,.05,WOOD,DARK,(0,0,1));beam(M,(i*.17,0,.18),(i*.17,.13,.18),.05,.05,WOOD,DARK,(0,0,1))
def rug(M,tint=None):
    t=np.array(tint or WOOLS[int(rnd(0,5))])*1.1;n=5
    for i in range(n): x=-.95+i*1.9/n;face(M,(x,.014,.62),(1,0,0),(0,0,-1),1.9/n,1.24,CLOTH,t*(1. if i%2 else 1.5) if i not in(0,n-1) else np.array([.9,.8,.6]),cell=.62)
    if Q[0]: return
    for s in(-1,1):
        for z in np.arange(-.6,.61,.05): d=rnd(-.02,.02);M.add([(s*.95,.013,z-.012),(s*.95,.013,z+.012),(s*1.02,.008,z+d)],UP,[(0,0),(.03,0),(0,.1)],CLOTH,(1.0,.88,.66),[[0,1,2]])
        x=s*.76
        for k in range(8): z=-.54+k*.155;M.add([(x-.07,.017,z),(x,.017,z-.07),(x+.07,.017,z),(x,.017,z+.07)],UP,[(0,0),(.1,.1),(.2,0),(.1,-.1)],CLOTH,t*.7 if k%2 else t*1.7,[[0,1,2],[0,2,3]])
def line(C,M,L=4.2):
    """Washing line: posts in the solid mesh, sheets in the moving one."""
    for z in(-L/2,L/2): rod(M,[(0,0,z),(0,2.1,z)],.045,WOOD,OLD,7,wob=.05);beam(M,(-.4,2.02,z),(.4,2.02,z),.05,.05,WOOD,OLD)
    for x in(-.3,.3): rod(M,[(x,2.03,z) if abs(z)>2 else (x,1.95,z) for z in(-L/2,-L/4,0,L/4,L/2)],.006,CLOTH,(1.3,1.2,1.),3,False)
    z=-L/2+.3
    for w,h,t in((1.05,1.15,(1.7,1.65,1.55)),(.5,.62,(.35,.5,.65)),(.55,.7,(1.0,.35,.25)),(.8,1.,(1.5,1.4,1.1))): sheet(C,(.3 if t[0]>1.2 else -.3,1.96,z),(0,0,1),w,h,t);z+=w+.12
def sheet(C,c,X,w,h,tint,sway=.55):
    n,m=(6,6) if Q[0]==0 else (2,2);X=np.asarray(X,float);c=np.asarray(c,float);N=np.cross(X,UP);P=[];U=[];F=[];S=[];T=[]
    for j in range(m+1):
        for i in range(n+1): a,b=i/n,j/m;P.append(c+X*w*a-UP*h*b+N*(.02*sin(a*14+b*2)*b));U.append((w*a/.35,h*b/.35));S.append(sway*b**1.3);T.append(np.array(tint)*(.9 if j==0 else 1))
    for j in range(m):
        for i in range(n): k=j*(n+1)+i;F+=[[k,k+n+1,k+n+2],[k,k+n+2,k+1]]
    C.add(P,N,U,CLOTH,T,F,S)
def wallthings(M,W,H,y,busy,n=3):
    """Small things on the inner side of a wall, where neither opening nor tall furniture is. busy(x) = taken."""
    if Q[0]: return
    x=.45;k=int(rnd(0,6))
    while x<W.L-.45 and n:
        if any(abs(x-h[0])<h[1]/2+.42 for h in H) or busy(x): x+=.25;continue
        c=lambda a,b,d=.03: W.at(x+a,y+b,d);k+=1;n-=1;q=k%6
        if q==0:   # pegs with coat, rope and hat
            beam(M,c(-.32,1.72),c(.32,1.72),.03,.09,WARM,jit(NEW));[rod(M,[c(a,1.72,.04),c(a,1.75,.12)],.012,WARM,NEW,5) for a in(-.24,0,.24)]
            P=[c(-.13,1.70,.07),c(-.07,1.75,.12),c(.0,1.70,.13),c(.05,1.4,.13),c(.09,.85,.12),c(-.09,.82,.14),c(-.24,.86,.11),c(-.2,1.35,.13),c(-.38,.86+.5,.05),c(-.30,1.62,.06)];cushion(M,(0,0,0),(.001,.001,.001),(1,1,1),n=1) if 0 else M.add([c(-.24,1.7,.10),c(-.37,1.55,.05),c(-.42,1.02,.05),c(-.34,1.0,.09),c(-.32,1.3,.10),c(-.34,.78,.06),c(-.13,.76,.12),c(-.12,1.3,.13),c(-.08,1.02,.07),c(-.03,1.5,.07)],W.N,[(0,0),(.4,.4),(.5,1.9),(.2,2.),(.2,1.1),(.3,2.6),(.9,2.6),(.9,1.1),(1.1,1.9),(1.2,.4)],CLOTH,[(.42,.33,.20)]+[(.32,.25,.15)]*9,[[0,1,4],[1,2,3],[1,3,4],[0,4,7],[4,5,6],[4,6,7],[0,7,9],[7,8,9]])
            [rod(M,[c(.24+cos(t)*.11,1.55+sin(t)*.2,.07+.012*j) for t in np.linspace(0,6.28,13)],.011,CLOTH,(.95,.8,.55),4,False) for j in range(3)]
        elif q==1:   # pans and ladle over a rail
            rod(M,[c(-.38,1.78,.05),c(.38,1.78,.05)],.01,RUST,IRON,5)
            for a,r in((-.27,.13),(.03,.10),(.27,.075)): rod(M,[c(a,1.77,.05),c(a,1.6,.05)],.009,RUST,IRON,4);M.push(0,0,0);p=c(a,1.6-r,.03);rod(M,[p,p+W.N*.045],[r*.85,r],RUST,(.55,.55,.58) if a else (1.3,.75,.4),12,end=RUST);M.pop()
        elif q==2:   # shelf with jars
            beam(M,c(-.4,1.5,.09),c(.4,1.5,.09),.17,.03,WARM,jit(NEW));[beam(M,c(a,1.32,.02),c(a,1.48,.14),.03,.03,WARM,NEW,W.S) for a in(-.3,.3)]
            for i in range(6): a=-.33+i*.13;r=rnd(.035,.05);h=rnd(.09,.18);rod(M,[c(a,1.515,.09),c(a,1.515+h,.09)],[r,r*.85],[RUST,CLOTH,WARM][i%3],jit([(.9,.95,1.),(.75,.5,.3),(.8,.7,.6)][i%3],.2),8,end=WARM)
        elif q==3:   # herbs hung up to dry
            rod(M,[c(-.42,1.95,.06),c(.42,1.95,.06)],.008,CLOTH,(.9,.75,.5),4)
            for a in(-.32,-.1,.12,.33):
                rod(M,[c(a,1.95,.06),c(a,1.86,.06)],.006,CLOTH,(.9,.75,.5),3,False);g=jit([(.16,.20,.07),(.30,.22,.09),(.24,.13,.18)][int(rnd(0,3))],.2)
                for _ in range(11): t=rnd(-.075,.075);z=rnd(.03,.12);l=rnd(.16,.3);M.add([c(a-.008,1.88,.06),c(a+.008,1.88,.06),c(a+t+.02,1.88-l,z),c(a+t-.02,1.88-l*.9,z)],W.N,[(0,0)]*4,PLAIN,[g*.6,g*.6,g,g*1.2],[[0,1,2],[0,2,3]],.02)
        elif q==4:   # painted landscape in a frame
            for a,b,l,v in((0,1.42,.62,0),(0,1.86,.62,0),(-.29,1.64,.44,1),(.29,1.64,.44,1)): beam(M,c(a-(0 if v else l/2),b-(l/2 if v else 0),.02),c(a+(0 if v else l/2),b+(l/2 if v else 0),.02),.03,.045,WARM,(1.1,.8,.5),W.S if v else UP)
            V=int(rnd(0,4));
            for y0,y1,col in[((1.44,1.56,(.10,.15,.05)),(1.56,1.62,(.16,.24,.27)),(1.62,1.84,(.45,.50,.52))),((1.44,1.52,(.12,.07,.03)),(1.52,1.62,(.30,.14,.05)),(1.62,1.84,(.62,.34,.14))),((1.44,1.60,(.05,.09,.11)),(1.60,1.64,(.20,.24,.24)),(1.64,1.84,(.30,.33,.36))),((1.44,1.55,(.34,.27,.08)),(1.55,1.60,(.12,.16,.05)),(1.60,1.84,(.50,.55,.55)))][V]: face(M,c(-.27,y0,.015),W.S,UP,.54,y1-y0,PLAIN,col)
            M.add([c(-.22,1.6,.017),c(.12,1.6,.017),c(-.05,1.77,.017),c(.0,1.6,.018),c(.26,1.6,.018),c(.14,1.71,.018)],W.N,[(0,0)]*6,PLAIN,[(.22,.25,.28)]*2+[(.6,.62,.64)]+[(.16,.2,.18)]*3,[[0,1,2],[3,4,5]])
        else:   # broom and shovel leaning
            rod(M,[c(-.12,.05,.22),c(-.08,1.35,.03)],.013,WARM,NEW,6);[M.add([c(-.12+a,.32,.19),c(-.12+a+.02,.32,.19),c(-.12+a*2.2,.01,.24)],W.N,[(0,0),(.1,0),(0,.3)],THATCH,jit((1.9,1.4,.7),.2),[[0,1,2],[0,2,1]]) for a in np.linspace(-.055,.045,9)]
            rod(M,[c(.14,.25,.17),c(.12,1.2,.03)],.014,WARM,NEW,6);board(M,c(.14,.15,.2),W.S,UP,.19,.27,RUST,(.8,.85,.9),t=.01)
        x+=1.25
def basket(M):
    for y,r in((0,.17),(.07,.19),(.14,.205),(.21,.215)): rod(M,[(0,y,0),(0,y+.066,0)],[r,r+.012],WARM,jit((1.2,.85,.5),.1),12,y==0)
    if Q[0]==0: [rod(M,[(rnd(-.09,.09),rnd(.1,.2),rnd(-.1,.1)),(rnd(-.16,.16),rnd(.38,.5),rnd(-.12,.12))],.04,BARK,jit((1,.92,.85),.2),6,wob=.1) for _ in range(6)]
KIT=dict(bed=bed,bunk=bunk,chest=chest,table=table,desk=desk,bench=bench,stool=stool,stove=stove,hearth=hearth,shelf=shelf,crate=crate,barrel=barrel,sacks=sacks,woodpile=logpile,well=well,boat=boat,trough=trough,block=block,rack=rack,hide=hide,millstone=millstone,planter=planter,bed2=bed2,barrow=barrow,board=infoboard,mast=mast,firepit=firepit,rocks=rocks,hay=hay,signpost=signpost,lamp=lamp,scarecrow=scarecrow,tools=tools,sawhorse=sawhorse,tank=tank,generator=generator,compost=compost,net=net,beehive=beehive,rug=rug,oar=lambda M:oar(M))
