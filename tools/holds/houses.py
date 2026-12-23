"""Turns the plans of src/core/holds.js into houses: walls with thickness, openings with frames, roofs, floors, stairs, yards."""
from things import *
import things as TH
# look of each wall type: outside, inside, plinth
WHITE=(1.12,1.10,1.02);BARN=(.62,.115,.075);GREEN=(.36,.47,.34);SAGE=(.62,.70,.58);CEDAR=(1.15,.72,.48);HONEY=(1.75,1.45,1.15);PALE=(1.5,1.38,1.22);TIMBER=(.55,.47,.42)
TRIM=dict(log=(1.35,1.1,.88),white=(1.25,1.22,1.15),barn=(1.25,1.22,1.15),plank=(.95,.85,.76),stone=(1.0,.86,.74),castle=(.85,.74,.64),green=(1.2,1.16,1.02),dry=(1.05,.95,.85),modern=(.30,.29,.28),frame=(1.3,1.02,.8),timber=TIMBER,sage=(1.2,1.18,1.1))
FL=PLANKH;TINTF={'barn':(1.5,.42,.32),'white':(3.2,3.3,3.4),'green':(.85,1.3,.95),'sage':(1.6,2.1,1.8),'plank':(1.,1.,1.),'modern':(1.05,.8,.62),'log':(1.15,1.0,.86)}
def wpaint(look): return PAINT if look in('white','barn','green','sage') else WOOD
def sides(w,cu,cv):
    """Outer and inner face of a wall, and the holes measured along each."""
    a=np.array([w['u0'],0,w['v0']],float);b=np.array([w['u1'],0,w['v1']],float);L=np.linalg.norm(b-a);S=(b-a)/L;N=np.cross(S,UP);m=(a+b)/2-np.array([cu,0,cv]);H=w['holes']
    if N@m<0: S=-S;N=-N;a,b=b,a;H=[[L-h[0],*h[1:]] for h in H]
    t=w['t'];o=Side(a-S*t+N*t,S,L+2*t);i=Side(b-S*t-N*t,-S,L-2*t);return o,i,[[h[0]+t,*h[1:]] for h in H],[[L-h[0]-t,*h[1:]] for h in H],t
def shade_box(M,W,h,t,look,deep=None): return
def window(M,G,W,h,t,look,rail=True,shutters=True,curtain=None):
    m,w,a,b=h;T=TRIM.get(look,(1,.9,.8));L=PAINT if look in('white','barn','green','sage') else WOOD if look!='modern' else PLAIN;x0,x1=m-w/2,m+w/2;D=2*t
    if Q[0]==2:
        face(G,W.at(x0,a,.03),W.S,UP,w,b-a,GLASS,(1,1,1),cell=9,uv=(m,a),s=1.);return
    for p,q in(((x0,a),(x0,b)),((x1,a),(x1,b)),((x0-.03,b),(x1+.03,b)),((x0,a),(x1,a))): beam(M,W.at(p[0],p[1],-D/2),W.at(q[0],q[1],-D/2),D+.05,.05,L,jit(T,.06),W.S if p[0]==q[0] else UP,.006)
    if rail:
        k=.1;d=.018
        for p,q,ww in(((x0-k/2,a-.02),(x0-k/2,b+.05),k),((x1+k/2,a-.02),(x1+k/2,b+.05),k)): beam(M,W.at(*p,d),W.at(*q,d),.045,ww,L,jit(T,.06),W.S,.008)
        beam(M,W.at(x0-k-.03,b+k*.6,d+.008),W.at(x1+k+.03,b+k*.6,d+.008),.06,.13,L,jit(T,.06),UP,.008);beam(M,W.at(x0-k-.04,a-.035,d+.03),W.at(x1+k+.04,a-.035,d+.03),.14,.055,L,jit(T,.06),UP,.01)
    c=-D/2;nx=2 if w>.7 else 1;nx=3 if w>1.45 else nx;ny=2 if b-a>.7 else 1
    if look=='modern': nx=1 if w<2 else 2;ny=1
    bt=.035 if Q[0]==0 else .04
    for i in range(nx+1): x=x0+.025+(w-.05)*i/nx;beam(M,W.at(x,a,c),W.at(x,b,c),.05,.055 if 0<i<nx and nx!=3 else .04,L,jit(T,.05),W.S,.006)
    for j in range(1,ny): y=a+(b-a)*(j/ny if ny>1 else 1);beam(M,W.at(x0,y,c),W.at(x1,y,c),.04,.035,L,jit(T,.05),UP,.006)
    face(G,W.at(x0,a,c),W.S,UP,w,b-a,GLASS,(1,1,1),cell=.5,uv=(m,a),s=1.)
    if curtain is not None and Q[0]==0:
        for sg in(-1,1):
            cw=w*.24;P=[];U=[];F=[];n=7
            for i in range(n+1):
                for j in(0,1): x=m+sg*(w/2+.04-cw*i/n*(1 if j else .8));P.append(W.at(x,(a-.12,b+.02)[j],-D-.07-.03*(i%2)));U.append((x/.35,j*(b-a)/.35))
            for i in range(n): F+=[[2*i,2*i+2,2*i+3],[2*i,2*i+3,2*i+1]]
            F=np.array(F);M.add(P,-W.N,U,CLOTH,curtain,np.r_[F,F[:,::-1]])
        rod(M,[W.at(x0-.15,b+.04,-D-.09),W.at(x1+.15,b+.04,-D-.09)],.012,RUST,IRON,5)
    if shutters and w>.6:
        for sg in(-1,1):
            sw=w/2-.01;x=m+sg*(w/2+.11);ang=rnd(.05,.22);E=W.S*sg*cos(ang)+W.N*sin(ang);NN=np.cross(E,UP)*sg;O=W.at(x,a-.01,.05);H=b-a+.02
            for sd in(1,-1):
                n=3 if Q[0]==0 else 1
                for i in range(n): board(M,O+E*(i+.5)*sw/n+UP*H/2+NN*(.015*sd),UP,-np.cross(UP,NN*sd) if 0 else np.cross(NN*sd,UP),H,sw/n-.004,PAINT,jit(shutter[0],.08),t=.015)
            if Q[0]==0:
                for y in(.14,H-.14): beam(M,O+UP*y+NN*.026,O+E*sw+UP*y+NN*.026,.02,.09,PAINT,jit(shutter[0],.08))
shutter=[(.25,.34,.30)]
def leaf(M,W,x,y,w,h,side,ang,look,tint=None,layer=None):
    """Open door leaf, hinged at x, turned outwards by ang."""
    E=W.S*(side*-1)*cos(ang)+W.N*sin(ang);NN=unit(np.cross(E,UP));O=W.at(x,y,.03);tint=tint if tint is not None else (.95,.72,.52);layer=layer or WOOD;n=5 if Q[0]==0 else 1
    if Q[0]==2: return
    for sd in(1,-1):
        for i in range(n): board(M,O+E*(i+.5)*w/n+UP*h/2+NN*.022*sd,UP,np.cross(NN*sd,UP),h,w/n-.005,layer,jit(tint,.1),t=.02)
    for y_ in(.28,h-.3): beam(M,O+E*.03+UP*y_-NN*.035,O+E*(w-.03)+UP*y_-NN*.035,.03,.13,layer,jit(tint,.1))
    if Q[0]==0:
        beam(M,O+E*.08+UP*.34-NN*.035,O+E*(w-.1)+UP*(h-.38)-NN*.035,.028,.11,layer,jit(tint,.1))
        for y_ in(.28,h-.3): beam(M,O+UP*y_+NN*.03,O+E*w*.75+UP*y_+NN*.03,.012,.045,RUST,IRON,UP,.002)
        for sd in(1,-1): rod(M,[O+E*(w-.12)+UP*(1.0+q)+NN*sd*(.03+.045*(0<k<3)) for k,q in enumerate((0,.01,.15,.16))],.012,RUST,(.9,.8,.6),5)
def doorway(M,W,h,t,look,side=1,ang=2.75,double=False,step=None,open_=True):
    m,w,a,b=h;T=TRIM.get(look,(1,.9,.8));L=PAINT if look in('white','barn','green','sage') else WOOD;x0,x1=m-w/2,m+w/2;D=2*t
    if Q[0]==2: face(M,W.at(x0,a,-D*.5),W.S,UP,w,b-a,PLAIN,(.035,.03,.026),cell=9);return
    for x in(x0,x1): beam(M,W.at(x,a-.05,-D/2),W.at(x,b,-D/2),D+.06,.07,L,jit(T,.06),W.S,.008);beam(M,W.at(x+(.05 if x>m else -.05),a-.05,.02),W.at(x+(.05 if x>m else -.05),b+.05,.02),.05,.13,L,jit(T,.06),W.S,.01)
    beam(M,W.at(x0-.06,b+.03,-D/2),W.at(x1+.06,b+.03,-D/2),D+.08,.1,L,jit(T,.06));beam(M,W.at(x0-.16,b+.07,.03),W.at(x1+.16,b+.07,.03),.07,.16,L,jit(T,.06),UP,.012);beam(M,W.at(x0,a-.01,-D/2+.02),W.at(x1,a-.01,-D/2+.02),D+.16,.05,WOOD,(1.0,.88,.76))
    if not open_: return
    if double:
        for s,x in((-1,x0),(1,x1)): leaf(M,W,x,a,w/2-.03,b-a-.03,s,ang,look,(.62,.5,.4) if look!='barn' else BARN,WOOD if look!='barn' else PAINT)
    else: leaf(M,W,x1 if side>0 else x0,a+.01,w-.04,b-a-.03,side,ang,look,dict(white=(.22,.36,.42),green=(.55,.28,.12),log=(.95,.7,.5),castle=(.62,.5,.42),stone=(.28,.38,.32),timber=(.5,.2,.12),plank=(1.05,.88,.72),dry=(.5,.22,.14),modern=(1.3,.8,.5),frame=(1.2,.8,.52),sage=(.42,.5,.38)).get(look),PAINT if look in('white','green','stone','timber','dry','sage') else WOOD)
def logs(M,rooms,w,holes,O,I,t,y0,y1,par,ends):
    """Round logs with crossing ends; every second course sits half a log higher so the corners notch."""
    d=.245;L=O.L-2*t;off=0 if par else d/2;y=y0+off-(d/2 if par else 0)+d/2-.02;C=lambda x,yy: O.at(x+0,yy,-t);tint=(1.45,1.12,.86)
    if Q[0]:
        for s_,H in((O,holes[0]),(I,holes[1])): boards(M,s_ if s_ is O or Q[0]==2 else Side(I.at(0,0,.05),I.S,I.L),y0,y1,H,WOOD,TINTF['log'],flat=PLANKH)   # the inner plane also casts the shadow: in front of the round logs, else the sun draws lines on them
        if Q[0]==1:
            for x in(t,O.L-t): 
                for k in range(int((y1-y0)/.49)): rod(M,[C(x-ends if x<1 else x,y0+.2+k*.49),C(x if x<1 else x+ends,y0+.2+k*.49)],.115,WOOD,tint,6)
        return
    while y<y1-.03:
        cut=[(-ends,O.L+ends)]
        for m,wd,a,b in holes[0]:
            if a-.06<y<b+.06: cut=[z for p,q in cut for z in((p,min(q,m-wd/2)),(max(p,m+wd/2),q)) if z[1]-z[0]>.08]
        for p,q in cut:
            n=max(2,int((q-p)/1.4)+1);r=d/2*rnd(1.0,1.08);sag=rnd(-.012,.012);rod(M,[C(p+(q-p)*i/(n-1)+(rnd(-.03,.03) if i in(0,n-1) and (p<0 or q>O.L) else 0),y+sag*sin(i*1.3)) for i in range(n)],[r*(1+rnd(-.05,.05)) for _ in range(n)],WOOD,jit(tint,.16),10,wob=.035)
        y+=d
    for s_,H in((O,holes[0]),(I,holes[1])):
        for a,b,cut in spans(s_.L,y0,y1,H,9):
            for x,yy in cut: face(M,s_.at(x,a,-t+.045 if s_ is O else -t+.045),s_.S,UP,yy-x,b-a,PLASTER,(.55,.49,.41),cell=1.5)
def base_stones(M,O,y1,holes,tint=STONE,h=.24):
    """Foundation stones along the foot of a wall; they reach into the ground."""
    W=Side(O.at(-.05,0,.05),O.S,O.L+.1)
    if Q[0]==2: return
    if Q[0]: face(M,W.at(0,-.3),W.S,UP,W.L,y1+.3,SLATE,(1,1,1));return
    x=0
    while x<W.L-.1:
        w=min(rnd(.32,.62),W.L-x);y=-.22;k=0
        while y<y1-.03: q=min(rnd(.2,.32),y1-y);q=y1-y if y1-y-q<.1 else q;c=W.at(x+w/2,y+q/2,-.10+rnd(-.02,.03));box(M,c,(1,1,1),ROCK,jit(tint,.2),.045,np.stack([W.S*(w-.015),UP*(q-.012),W.N*.32],1)) if 0 else stone(M,c,W,w-.012,q-.012,jit(tint,.2));y+=q;k+=1
        x+=w
def stone(M,c,W,w,h,tint): beam(M,c-W.S*w/2,c+W.S*w/2,.32,h,ROCK,tint,UP,.05,end=ROCK)
def skirting(M,I,f,H):
    """Board along the foot of the inner wall."""
    if Q[0]: return
    for a,b,cut in spans(I.L,f,f+.13,[h for h in H if h[2]<f+.2],9):
        for x,y in cut: board(M,I.at((x+y)/2,f+.065,.022),I.S,UP,y-x,.13,WOOD,jit((1.0,.82,.66),.1),.008,.03)
def corner_post(M,x,z,y0,y1,look):
    if look in('white','green','sage','barn'): beam(M,(x,y0,z),(x,y1,z),.15,.15,PAINT,TRIM[look],(0,0,1),.01)
    elif look=='plank': beam(M,(x,y0,z),(x,y1,z),.15,.15,WOOD,TRIM[look],(0,0,1),.01)
def walls(M,G,P,B):
    """All walls of the rooms. B: options per hold."""
    looks=('log','white','barn','plank','stone','castle','green','modern','glass','brick','dry','frame')
    for k,w in enumerate(P['walls']):
        lk=w['look']
        if lk not in looks: continue
        lk={'brick':'sage'}.get(lk,lk);R=min((r for r in P['rooms']),key=lambda r:abs((r['u0']+r['u1'])/2-(w['u0']+w['u1'])/2)/(r['u1']-r['u0'])+abs((r['v0']+r['v1'])/2-(w['v0']+w['v1'])/2)/(r['v1']-r['v0'])+(0 if {'brick':'sage'}.get(r['look'],r['look'])==lk else 5));cu,cv=(R['u0']+R['u1'])/2,(R['v0']+R['v1'])/2;f=R['y'];O,I,H,HI,t=sides(w,cu,cv);y1=w['y1'];n=Side
        if lk=='log':
            logs(M,P['rooms'],w,(H,HI),O,I,t,f-.02,y1,abs(O.N[2])>.5,.24);base_stones(M,O,f-.02,H)
        elif lk in('white','green','sage'):
            boards(M,O,f-.06,y1,H,PAINT,dict(white=WHITE,green=GREEN,sage=SAGE)[lk],.17,lap=.12,d=.004);upright(M,I,f,y1,HI,WARM,PALE if lk=='white' else HONEY,.16,d=.0,flat=PLANKV);base_stones(M,O,f-.06,H)
        elif lk=='barn': upright(M,O,0.05,y1,H,PAINT,BARN,.19,batten=1);upright(M,I,0.05,y1,HI,WOOD,(.9,.8,.7),.19,k=.2);base_stones(M,O,.1,H,h=.15)
        elif lk=='plank': upright(M,O,f-.06,y1,H,WOOD,(1.25,1.08,.92),.2,batten=1,k=.22);boards(M,I,f,y1,HI,WOOD,(1.35,1.15,.95),.19);base_stones(M,O,f-.06,H)
        elif lk in('stone','castle','dry'):
            st=dict(stone=(1.12,1.08,1.0),castle=(.92,.90,.87),dry=(1.0,.97,.92))[lk];big=lk=='castle';stones(M,O,-.35,y1,H,st,.42 if big else .27,.72 if big else .46,bump=.05 if big else .045,mortar=(.42,.39,.35) if lk=='dry' else (.62,.58,.52))
            if lk=='stone':
                for a,b,cut in spans(I.L,f,y1,HI,9):
                    for x,y in cut: face(M,I.at(x,a),I.S,UP,y-x,b-a,PLASTER,(1.0,.95,.86),uv=(x/2.4,a/2.4))
            else: stones(M,I,f,y1,HI,np.array(st)*1.05,.52,.95,bump=.035)
            for m,wd,a,b in H:    # reveals and long lintel stones
                if Q[0]<2:
                    for x,s in((m-wd/2,1),(m+wd/2,-1)): face(M,O.at(x,a,0 if s<0 else -2*t),-O.N*(1 if s<0 else -1),UP,2*t,b-a,ROCK,np.array(st)*.9)
                    if a>.6: face(M,O.at(m-wd/2,a,0),O.S,-O.N,wd,2*t,ROCK,st)
                    face(M,O.at(m-wd/2,b,-2*t),O.S,O.N,wd,2*t,ROCK,np.array(st)*.8)
                if Q[0]==0: beam(M,O.at(m-wd/2-.22,b+.12,-.06),O.at(m+wd/2+.22,b+.12,-.06),.24,.24,ROCK,jit(st,.1),UP,.035,end=ROCK)
        elif lk=='modern':
            boards(M,O,f-.06,y1,H,WARM,CEDAR,.14,d=.0,long=(2.2,4),k=.16,flat=PLANKH);boards(M,I,f,y1,HI,WARM,PALE,.2,long=(2.5,4),k=.08);base_stones(M,O,f-.06,H)
        elif lk=='glass': glasswall(M,G,O,H,w['y1'],f)
        elif lk=='frame': gablefront(M,G,O,I,H,HI,P)
        if lk not in('glass','barn','frame','castle'): skirting(M,I,f,HI)
        for m,wd,a,b in H:
            if lk in('glass','frame'): continue
            T=TRIM.get(lk);d=a<=f+.06
            if d:
                if wd>3: bigdoor(M,O,(m,wd,a,b),t,lk)
                elif lk=='modern' and wd>2: slide(M,G,O,(m,wd,a,b),t)
                else: doorway(M,O,(m,wd,a,b),t,lk,B.get('hinge',1),double=lk=='castle',open_=not (B.get('inner') and abs(O.N[0])>.5))
            elif lk=='castle': 
                if Q[0]==2: face(M,O.at(m-wd/2,a,.03),O.S,UP,wd,b-a,PLAIN,(.03,.03,.03),cell=9)
                else: 
                    for x in(m-.09,m+.09): rod(M,[O.at(x,a,-t),O.at(x,b,-t)],.014,RUST,IRON,5)
                    face(G,O.at(m-wd/2,a,-t-.05),O.S,UP,wd,b-a,GLASS,(1,1,1),cell=.5,s=1.)
            elif lk=='barn': window(M,G,O,(m,wd,a,b),t,lk,shutters=False)
            else: window(M,G,O,(m,wd,a,b),t,lk,rail=lk not in('stone','dry','log') or True,shutters=B.get('shutters',True),curtain=B.get('curtain'))
    for r in P['rooms']:
        lk={'brick':'sage'}.get(r['look'],r['look']);t=next((w['t'] for w in P['walls'] if w['look']==r['look']),.14)
        if Q[0]<2:
            for x,sx in((r['u0'],-1),(r['u1'],1)):
                for z,sz in((r['v0'],-1),(r['v1'],1)): corner_post(M,x+sx*(t+.005),z+sz*(t+.005),r['y']-.1 if lk!='barn' else 0,r['y']+r['h'],lk);(quoins(M,x+sx*t,z+sz*t,-.2,r['y']+r['h'],sx,sz,(1.15,1.12,1.04) if lk!='castle' else (.95,.93,.9)) if lk in('stone','castle') else 0)
def bigdoor(M,O,h,t,look):
    """Barn doors on a rail, pushed aside."""
    m,w,a,b=h;W=O;T=TRIM['barn']
    if Q[0]==2: face(M,W.at(m-w/2,a,-.05),W.S,UP,w,b-a,PLAIN,(.03,.025,.02),cell=9);return
    for x in(m-w/2,m+w/2): beam(M,W.at(x,0,-t),W.at(x,b,-t),2*t+.08,.14,PAINT,T,W.S,.01)
    beam(M,W.at(m-w/2-.1,b+.04,-t),W.at(m+w/2+.1,b+.04,-t),2*t+.08,.16,PAINT,T);beam(M,W.at(m-w-.1,b+.2,.09),W.at(m+w+.1,b+.2,.09),.04,.07,RUST,IRON)
    for s in(-1,1):
        x0=m+s*(w/2+.06);x1=m+s*(w-.02);a_,b_=min(x0,x1),max(x0,x1);D=Side(W.at(a_,0,.10),W.S,b_-a_)
        if a_<.02-O.L*0 or b_>O.L: 
            a_,b_=max(a_,.02),min(b_,O.L-.02);D=Side(W.at(a_,0,.10),W.S,b_-a_)
        upright(M,D,.08,b+.1,[],PAINT,BARN,.2);L=D.L
        for p,q in(((0,.2),(L,.2)),((0,b),(L,b)),((0,b*.52),(L,b*.52)),((.07,.1),(.07,b+.08)),((L-.07,.1),(L-.07,b+.08)),((.1,.25),(L-.1,b*.5)),((.1,b-.05),(L-.1,b*.55))): beam(M,D.at(*p,.025),D.at(*q,.025),.035,.13,PAINT,jit(T,.05),UP if p[0]!=q[0] else W.S,.006)
def slide(M,G,O,h,t):
    m,w,a,b=h;W=O;c=(.28,.27,.26)
    for x in(m-w/2,m+w/2): beam(M,W.at(x,a,-t),W.at(x,b,-t),2*t+.05,.07,PLAIN,c,W.S,.006)
    beam(M,W.at(m-w/2,b,-t),W.at(m+w/2,b,-t),2*t+.05,.09,PLAIN,c)
    x0=m+.05
    if Q[0]<2: [beam(M,W.at(x,a,-t),W.at(x,b,-t),.05,.06,PLAIN,c,W.S,.006) for x in(m+w/2-.05,m+.2)];face(G,W.at(m+.2,a+.04,-t),W.S,UP,w/2-.22,b-a-.1,GLASS,(1,1,1),cell=.6,s=1.)
def glasswall(M,G,O,H,y1,f):
    """Greenhouse wall: low planks, slim white bars, panes."""
    T=(1.3,1.32,1.26);lo=.62
    if Q[0]<2: boards(M,O,-.1,lo,H,PAINT,(.75,.85,.74),.16);boards(M,Side(O.at(O.L,0,-.12),-O.S,O.L),-.1,lo,[[O.L-h[0],*h[1:]] for h in H],PAINT,(.75,.85,.74),.16);
    else: face(M,O.at(0,-.1),O.S,UP,O.L,lo+.1,PAINT,(.75,.85,.74),cell=9)
    for a,b,cut in spans(O.L,lo,y1,H,9):
        for x,y in cut: face(G,O.at(x,a,-.05),O.S,UP,y-x,b-a,GLASS,(1,1,1),cell=.7,uv=(x,a),s=1.)
    n=round(O.L/.62) if Q[0]<2 else max(1,round(O.L/2))
    for i in range(n+1):
        x=O.L*i/n;d=[h for h in H if abs(x-h[0])<h[1]/2-.02]
        if d: x0=d[0];beam(M,O.at(x,x0[3],-.05),O.at(x,y1,-.05),.05,.04,PAINT,T,O.S,.006);continue
        beam(M,O.at(x,lo,-.05),O.at(x,y1,-.05),.06,.045 if i%3 else .07,PAINT,T,O.S,.006)
    for y in(lo,y1): 
        for a,b,cut in spans(O.L,y-.01,y+.04,H,9): [beam(M,O.at(p,y,-.05),O.at(q,y,-.05),.12,.07,PAINT,T) for p,q in cut]
    for m,w,a,b in H:
        for x in(m-w/2,m+w/2): beam(M,O.at(x,-.05,-.05),O.at(x,b,-.05),.08,.08,PAINT,T,O.S,.006)
        beam(M,O.at(m-w/2,b,-.05),O.at(m+w/2,b,-.05),.08,.08,PAINT,T)
        if abs(O.N[0])<.5 or O.N[0]<0: gleaf(M,G,O,m+w/2,.12,w-.04,b-.16,2.6)
def gleaf(M,G,W,x,y,w,h,ang):
    if Q[0]==2: return
    E=-W.S*cos(ang)+W.N*sin(ang);O=W.at(x,y,.03);T=(.42,.62,.52)
    for p,q in(((0,0),(0,h)),((w,0),(w,h)),((0,.1),(w,.1)),((0,.75),(w,.75)),((0,h),(w,h))): beam(M,O+E*p[0]+UP*p[1],O+E*q[0]+UP*q[1],.045,.09,PAINT,T,UP if p[0]!=q[0] else E,.006)
    face(M,O+UP*.1,E,UP,w,.65,PAINT,T);face(M,O+E*w+UP*.1,-E,UP,w,.65,PAINT,T);face(G,O+UP*.8,E,UP,w,h-.84,GLASS,(1,1,1),cell=.7,s=1.)
def gablefront(M,G,O,I,H,HI,P):
    """A-frame end: heavy timbers, glass up to the ridge on the front, boards at the back."""
    R=P['roofs'][0];front=O.N[2]>0;w=O.L;mid=w/2;half=(R['u1']-R['u0'])/2;sl=(R['ridge']-R['eave'])/half;top=lambda x:R['ridge']-.42-sl*abs(x-mid);T=TRIM['frame'];f=P['rooms'][0]['y']
    x0=lambda y:max(0,mid-(R['ridge']-.42-y)/sl)
    W2=Side(O.at(-.9,0),O.S,w+1.8);m2=W2.L/2;t2=lambda x:R['ridge']-.42-sl*abs(x-m2);H2=[[h[0]+.9,*h[1:]] for h in H];HI2=[[h[0]+.9,*h[1:]] for h in HI];I2=Side(I.at(-.9,0),I.S,I.L+1.8);mi=I2.L/2;ti=lambda x:R['ridge']-.42-sl*abs(x-mi)
    if front:
        ys=[f,f+.35,f+2.3,3.9,5.4]
        if Q[0]==2: face(G,O.at(mid-2.2,f+.3,.02),O.S,UP,4.4,2.4,GLASS,(1,1,1),cell=9,s=1.);M.add([O.at(mid-3.9,f,0),O.at(mid+3.9,f,0),O.at(mid,R['ridge']-.6,0)],O.N,[(0,0),(3,0),(1.5,3)],PLANKV,(1.1,.95,.8),[[0,1,2]]);return
        low=[h for h in H2 if h[2]>f+.05]
        for W_,HH in((W2,H2),(I2,HI2)): 
            for m,wd,a,b in HH:
                if a>f+.05: boards(M,Side(W_.at(m-wd/2-.2,0),W_.S,wd+.4),0,a,[],WOOD,(1.35,1.08,.85),.17)
            for a_,b_ in((max(0,m2-3.95),HH[0][0]-9),): pass
        def bar(x,y0,y1,s=.15): beam(M,O.at(x,y0,-.1),O.at(x,y1,-.1),.2,s,WOOD,jit(T,.08),O.S,.015)
        def rail_(y,s=.16): x=x0(y);beam(M,O.at(x,y,-.1),O.at(w-x,y,-.1),.22,s,WOOD,jit(T,.08),UP,.015)
        for m,wd,a,b in H:
            for x in(m-wd/2,m+wd/2): bar(x,0,min(top(x),b+.05))
        rail_(f+2.37);rail_(4.5);bar(mid,2.9,R['ridge']-.5,.18);bar(mid-1.55,2.9,top(mid-1.55));bar(mid+1.55,2.9,top(mid+1.55))
        for m,wd,a,b in H:
            if a>f+.05: beam(M,O.at(m-wd/2,a,-.1),O.at(m+wd/2,a,-.1),.2,.1,WOOD,jit(T,.08));face(G,O.at(m-wd/2,a,-.1),O.S,UP,wd,b-a,GLASS,(1,1,1),cell=.7,s=1.);bar(m,a,b,.07) if Q[0]==0 else 0
        # glass triangle above the beam
        y=f+2.4;n=8;P_=[];U=[];F=[];k=0
        for i in range(n+1): x=x0(y)+(w-2*x0(y))*i/n;P_+=[O.at(x,y,-.1),O.at(x,max(y,top(x)),-.1)];U+=[(x,y),(x,max(y,top(x)))]
        for i in range(n): F+=[[2*i,2*i+2,2*i+3],[2*i,2*i+3,2*i+1]]
        G.add(P_,O.N,U,GLASS,(1,1,1),F)
        for s in(-1,1): # closed corners beside the windows
            e=[h for h in H if (h[0]-mid)*s>1][0];x1=e[0]+s*e[1]/2;L_=abs((mid+s*4.6)-x1)
            for W_,sg in((O,1),(I,-1)):
                xa=min(x1,mid+s*4.6) if W_ is O else min(w-x1,w-(mid+s*4.6));xa=xa if W_ is O else xa-(w-I.L)/2;C=Side(W_.at(xa,0),W_.S,L_);cc=(mid if W_ is O else I.L/2)-xa;upright(M,C,0,f+2.4,[],WOOD,(1.35,1.08,.85),.17,top=lambda x,cc=cc:min(f+2.4,max(.02,R['ridge']-.42-sl*abs(x-cc))))
        if Q[0]==0: doorway(M,O,[h for h in H if h[2]<=f+.05][0],.1,'frame',1)
    else:
        upright(M,W2,0,8,H2,WOOD,(1.35,1.08,.85),.18,batten=1,top=t2);upright(M,I2,f,8,HI2,WARM,PALE,.18,top=ti)
        if Q[0]<2: [window(M,G,O,h,.1,'frame',shutters=False) for h in H]
# ---- roofs
def slopes(R):
    e,r=R['eave'],R['ridge'];u0,v0,u1,v1=(R[k] for k in('u0','v0','u1','v1'));mu,mv=(u0+u1)/2,(v0+v1)/2;P=lambda u,y,v:np.array([u,y,v],float)
    if R['type']=='shed': return [(P(u0,e,v0),P(u1,e,v0),P(u0,r,v1),0)][:1] and ([(P(u1,e,v0),P(u0,e,v0),P(u1,r,v1),0)] if R['to']=='v1' else [(P(u0,e,v1),P(u1,e,v1),P(u0,r,v0),0)])
    if R['type']=='hip': c=P(mu,r,mv);return [(P(u0,e,v1),P(u1,e,v1),c,1),(P(u1,e,v1),P(u1,e,v0),c,1),(P(u1,e,v0),P(u0,e,v0),c,1),(P(u0,e,v0),P(u0,e,v1),c,1)]
    if R['axis']=='u': return [(P(u0,e,v1),P(u1,e,v1),P(u0,r,mv),0),(P(u1,e,v0),P(u0,e,v0),P(u1,r,mv),0)]
    return [(P(u1,e,v1),P(u1,e,v0),P(mu,r,v1),0),(P(u0,e,v0),P(u0,e,v1),P(mu,r,v0),0)]
ROOFT=dict(shingle=(SHINGLE,(1,.96,.9)),tile=(TILE,(1.25,1.0,.9)),thatch=(THATCH,(1.5,1.3,1.0)),barn=(SHINGLE,(.8,.78,.78)),sheet=(SHEET,(1,1,1)),seam=(PLAIN,(.085,.095,.10)),moss=(SHINGLE,(.72,.85,.5)),sod=(MOSS,(.9,1.25,.55)))
def roof(M,G,R,B):
    look=R['look'];TH_={'thatch':.26,'sod':.2,'seam':.1,'glass':.03}.get(look,.07)
    for A,Bb,C,tri in slopes(R):
        S=Bb-A;L=np.linalg.norm(S);S/=L;V=C-A;V=V-S*(V@S) if not tri else (C-(A+Bb)/2);K=np.linalg.norm(V);V/=K;N=np.cross(S,V);at=lambda x,y,d=0:A+S*x+V*y+N*d;wid=lambda y:(L/2*(y/K) if tri else 0)
        if look=='glass':
            face(G,at(0,0),S,V,L,K,GLASS,(1,1,1),cell=.8,s=1.);n=round(L/.62) if Q[0]<2 else 3
            for i in range(n+1): beam(M,at(L*i/n,0),at(L*i/n,K),.04 if i%3 else .06,.06,PAINT,(1.3,1.32,1.26),N,.006)
            for y in(0,K*.5,K) if Q[0]<2 else (0,K): beam(M,at(0,y),at(L,y),.07,.06,PAINT,(1.3,1.32,1.26),N,.006)
            continue
        if Q[0]:   # a slab with the right texture
            kl,kt=ROOFT[look];TH_-=.035  # shadows come from this version: a little below the boards of the near one
            if tri: M.add([at(0,0,TH_),at(L,0,TH_),at(L/2,K,TH_)],N,[(0,0),(L/2.6,0),(L/5.2,K/2.6)],kl,kt,[[0,1,2]]);M.add([at(0,0),at(L,0),at(L/2,K)],-N,[(0,0),(L/2.2,0),(L/4.4,K/2.2)],PLANKH,(.8,.7,.6),[[0,2,1]]);continue
            face(M,at(0,0,TH_),S,V,L,K,kl,kt);face(M,at(L,0,-.02),-S,V,L,K,PLANKH,(.85,.75,.65));face(M,at(0,0,-.02),S,N,L,TH_+.02,kl,np.array(kt)*.8,cell=2);face(M,at(0,K,-.02),-V,N,K,TH_+.02,PLAIN if look=='seam' else WOOD,(.1,.1,.1) if look=='seam' else (1.0,.86,.74),cell=2);face(M,at(L,0,-.02),V,N,K,TH_+.02,PLAIN if look=='seam' else WOOD,(.1,.1,.1) if look=='seam' else (1.0,.86,.74),cell=2)
            continue
        # dark layer, underside and rafters
        F2=np.array([[0,1,2]]) if tri else QUAD
        for s_ in(1,-1): M.add([at(0,0,.0),at(L,0,.0),at(L/2,K,.0)] if tri else [at(0,0,.0),at(L,0,.0),at(L,K,.0),at(0,K,.0)],N*s_,[(0,0)]*(3 if tri else 4),WOOD,(.35,.3,.26),F2)
        for i in range(max(1,round(K/.2))):
            n=max(1,round(K/.2));y=(i+.5)*K/n;o=wid(y);
            for a,b in split(o,L-o,2.2,3.4): board(M,at((a+b)/2,y,-.012),-S,V,b-a-.004,K/n-.004,WOOD,jit((1.3,1.1,.9),.14),flat=True)
        if not tri:
            n=max(2,round(L/.8))
            for i in range(n+1): x=.06+(L-.12)*i/n;beam(M,at(x,-.06,-.085),at(x,K,-.085),.085,.13,WOOD,jit((1.1,.9,.72)),N)
        else:
            for x,y0 in((L/2,0),): beam(M,at(x,-.06,-.08),at(x,K,-.08),.08,.12,WOOD,jit((1.1,.9,.72)),N)
            beam(M,at(0,0,-.05),at(L/2,K,-.05),.1,.14,WOOD,jit((1.1,.9,.72)),N)
        if look in('shingle','moss','barn'):
            ex=.255;n=round(K/ex);ex=K/n;tn=dict(shingle=(1.42,1.2,1.0),moss=(1.2,1.12,.85),barn=(.85,.82,.82))[look]
            for i in range(n+1):
                y=i*ex-.05;ln=.36
                for a,b in split(wid(max(0,y)),L-wid(max(0,y)),.17,.34):
                    g=noise3(np.array([a*.55,y*.55,A[2]]),3)*.62+noise3(np.array([a*1.9,y*1.9,A[2]]),4)*.38+rnd(-.10,.10);T=jit(tn,.2)
                    if look=='moss' or g>.60: q=np.clip((g-(.34 if look=='moss' else .56))*2.6,0,1);T=T*(1-q*.8)+np.array([.75,1.0,.32])*q*.8*T.mean()
                    tl=rnd(.0,.02);Y=unit(V-N*(.075+tl));X=S;top=min(y+ln,K+.02);shingle(M,at((a+b)/2+rnd(-.004,.004),(y+top)/2+rnd(-.018,.018),.055+rnd(0,.008)),X,Y,b-a-.008,top-y,WOOD,T,.03,.006)
        elif look=='tile':
            ex=.34;n=round(K/ex);ex=K/n;w=.235;m=round(L/w);w=L/m;pr=[(-.5,.012),(-.08,-.022),(.34,.034),(.56,.028)]
            for i in range(n+1):
                y=i*ex-.05;top=min(y+ex+.09,K+.03)
                for k in range(m):
                    x=(k+.5)*w;T=jit((1.45,.62,.40) if rnd()<.8 else (1.1,.50,.36),.22);q=np.clip(noise3(np.array([x*.7,y*.9,A[2]+3]),5)-.62,0,.3)*2.6;T=T*(1-q)+np.array([.55,.60,.33])*q;P=[];N_=[];U=[];o=rnd(0,4);dy=rnd(-.012,.012)
                    for e,(f,h) in enumerate(pr):
                        f0,h0=pr[max(0,e-1)];f1,h1=pr[min(3,e+1)];nn=N-S*((h1-h0)/((f1-f0)*w))*.9
                        for yy,lift in((y+dy,.062),(top,.030)): P.append(at(x+f*w,yy,h+lift));N_.append(nn);U.append((o+f*w/1.5,o+yy/1.5))
                    k0=len(P)
                    for f,h in pr: P+=[at(x+f*w,y+dy,h+.062),at(x+f*w,y+dy+.004,h+.034)];N_+=[-V+N*.4,-V];U+=[(o+f*w/1.5,o),(o+f*w/1.5,o+.02)]
                    F=[]
                    for e in range(3): a=2*e;F+=[[a,a+2,a+3],[a,a+3,a+1]];b=k0+2*e;F+=[[b,b+1,b+3],[b,b+3,b+2]]
                    M.add(P,N_,U,ROCK,T,F)
        elif look=='thatch':
            face(M,at(0,0,.02),S,-N,L,.1,THATCH,(.7,.6,.45));n=5
            for i in range(n):
                y0=i*K/n-.12;y1=(i+1)*K/n+(.1 if i<n-1 else 0);m=24;P=[];U=[];N_=[];F=[];T=[]
                for j in range(m+1):
                    x=L*j/m;w_=.05*(noise3(np.array([x*2.6,i*3.,1.]),7)-.5);b=np.array([1.75,1.5,1.12])*(.85+.35*noise3(np.array([x*1.3,i,A[2]]),2));
                    for y,d,nn,q in((y0+w_*2,.02,-V+N*.1,.55),(y0+w_*2+.02,.20+w_,N*.7-V,.9),(y0+.2,.255+w_*.6,N,1.),((y0+y1)/2,.25+w_*.6,N,1.),(y1,.19,N,.85)): P.append(at(x,y,d));N_.append(nn);U.append((x/2.,(y+d)/2.));T.append(b*q)
                for j in range(m):
                    for k in range(4): a=j*5+k;F+=[[a,a+5,a+6],[a,a+6,a+1]]
                M.add(P,N_,U,THATCH,T,F);fringe(M,at(0,y0+.03,.17),at(L,y0+.03,.17),-V*.12+N*.01,0.,9 if i else 16,(1.8,1.5,1.05),w=.035)
            for x in(0,L): face(M,at(x,-.1,0) if x else at(0,K,0),V if x else -V,N,K+.1,.22,THATCH,(1.3,1.1,.8),cell=.7)
        elif look=='sheet':
            w=.78;m=round(L/w);w=L/m
            for k in range(m):
                g=rnd();T=(np.array([1.,1.02,1.]) if g<.62 else np.array([1.15,.72,.5]) if g<.85 else np.array([.62,.8,.72]))*rnd(.85,1.12);nw=9 if L<9 else 7;P=[];N_=[];U=[];F=[];sk=rnd(-.02,.02)
                for j in range(nw*2+1):
                    x=k*w+(w+.05)*j/(nw*2);h=.055+.004*(k%2)+(.016 if j%2 else -.004)
                    for y in(-.06+sk,K*.5,K+.02): P.append(at(x,y,h+rnd(-.002,.002)));N_.append(N+S*(.0 if 0 else (.55 if j%4==1 else -.55 if j%4==3 else 0))*0+S*(rnd(-.2,.2)));U.append((x/1.6,y/1.6))
                for j in range(nw*2):
                    for q in range(2): a=j*3+q;F+=[[a,a+3,a+4],[a,a+4,a+1]]
                P=np.array(P);M.add(P,N_,U,SHEET,T,F)
                for y in(.05,K*.5,K-.08): 
                    for q in(.15,.5,.85): rod(M,[at(k*w+w*q,y,.066),at(k*w+w*q,y,.078)],.012,RUST,(.9,.8,.7),5,end=RUST) if rnd()<.8 else 0
        elif look=='seam':
            face(M,at(0,-.02,TH_),S,V,L,K+.04,PLAIN,(.085,.095,.10));face(M,at(0,-.02,-.03),S,N,L,TH_+.03,PLAIN,(.11,.12,.12));face(M,at(0,K+.02,-.03),-V,N,K+.04,TH_+.03,PLAIN,(.11,.12,.12));face(M,at(L,-.02,-.03),V,N,K+.04,TH_+.03,PLAIN,(.11,.12,.12));face(M,at(L,K+.02,-.03),-S,N,L,TH_+.03,PLAIN,(.11,.12,.12));m=round(L/.45)
            for k in range(m+1): beam(M,at(L*k/m,-.02,TH_+.012),at(L*k/m,K+.02,TH_+.012),.018,.035,PLAIN,(.10,.11,.115),N,.004)
        elif look=='sod':
            m,n=22,8;P=[];U=[];N_=[];T=[];F=[]
            for j in range(m+1):
                for i in range(n+1):
                    x=L*j/m;y=-.05+(K+.05)*i/n;h=.17+.09*noise3(np.array([x*1.4,y*1.4,2.]),4)*(i>0);P.append(at(x,y,h));N_.append(N+S*rnd(-.12,.12));U.append((x/1.6,y/1.6));g=noise3(np.array([x*1.1,y*1.1,A[2]]),8);T.append((np.array([.85,1.25,.42]) if g<.6 else np.array([1.25,1.2,.6]))*(.7+.5*g))
            for j in range(m):
                for i in range(n): a=j*(n+1)+i;F+=[[a,a+n+1,a+n+2],[a,a+n+2,a+1]]
            M.add(P,N_,U,MOSS,T,F);rod(M,[at(-.03,-.06,.09),at(L+.03,-.06,.09)],.09,WOOD,(1.1,.95,.8),8,wob=.04)
            for x in(0,L): beam(M,at(x,-.05,.09),at(x,K,.09),.07,.24,WOOD,jit((1.1,.95,.8)),N)
            for _ in range(int(L*K*7)): p=at(rnd(.1,L-.1),rnd(.05,K),.2);tuft(M,p,.09,rnd(.10,.24),5,(.10,.17,.03),(.32,.34,.10),.25,.008)
        # edge boards
        if look in('shingle','moss','barn','tile','sheet') and not tri:
            T=TRIM.get(B.get('trim','log'));lay=PAINT if B.get('trim') in('white','green','sage','barn') else WOOD
            for x in(-.0,L): beam(M,at(x,-.07,-.02),at(x,K+.02,-.02),.045,.21,lay,jit(T,.06),N,.008)
            beam(M,at(-.0,-.05,-.02),at(L,-.05,-.02),.04,.15,lay,jit(T,.06),UP,.008)
    if Q[0]<2 and R['type']=='gable' and look!='glass':   # ridge
        r=R['ridge'];mu,mv=(R['u0']+R['u1'])/2,(R['v0']+R['v1'])/2;a,b=((R['u0'],r,mv),(R['u1'],r,mv)) if R['axis']=='u' else ((mu,r,R['v0']),(mu,r,R['v1']));a,b=np.array(a),np.array(b);X=unit(b-a);W=np.cross(X,UP);L=np.linalg.norm(b-a)
        if look=='tile':
            m=round(L/.42)
            for k in range(m): p=a+X*k*L/m;q=a+X*(k+1.12)*L/m;rod(M,[p+UP*.02,q+UP*.045],[.115,.10],ROCK,jit((1.4,.62,.40),.16),8,end=ROCK)
        elif look=='thatch':
            rod(M,[a-X*.05+UP*.17,(a+b)/2+UP*.14,b+X*.05+UP*.17],.2,THATCH,(1.35,1.15,.85),9,wob=.05,end=THATCH)
            for k in range(6 if Q[0]==0 else 0): p=a+X*(k+.5)*L/6;[rod(M,[p+W*s*.75-UP*.42+W*s*.1,p+UP*.42-W*s*.12],.022,WOOD,OLD,5) for s in(-1,1)]
        elif look=='sod': rod(M,[a+UP*.14,b+UP*.14],.16,MOSS,(.9,1.2,.5),8,wob=.08,end=MOSS)
        else:
            sl=(R['ridge']-R['eave'])/((R['v1']-R['v0'])/2 if R['axis']=='u' else (R['u1']-R['u0'])/2);
            for s in(-1,1): D=unit(W*s-UP*sl);nn=unit(np.cross(X*s,D));nn=nn if nn[1]>0 else -nn;c=(a+b)/2+UP*.10+D*.09+nn*.0;board(M,c,X*s if np.cross(X*s,-D)@nn>0 else -X*s,-D,L+.05,.2,WOOD if look!='sheet' else SHEET,jit((1.2,1.,.85) if look!='sheet' else (.9,.9,.9)),t=.03)
    if R['type']=='hip' and Q[0]<2: rod(M,[((R['u0']+R['u1'])/2,R['ridge']-.05,(R['v0']+R['v1'])/2),((R['u0']+R['u1'])/2,R['ridge']+.55,(R['v0']+R['v1'])/2)],[.07,.02],WOOD,OLD,6)
def gable_end(M,R,r,look,t,G=None,inner=True):
    """Triangle between wall top and roof at both ends."""
    if R['type']=='shed':
        u0,u1,v0,v1=r['u0'],r['u1'],r['v0'],r['v1'];yb=r['y']+r['h'];k=(R['ridge']-R['eave'])/(R['v1']-R['v0']);Y=(lambda v:R['eave']+(v-R['v0'])*k-.03) if R['to']=='v1' else (lambda v:R['ridge']-(v-R['v0'])*k-.03)
        for O,S,L,f in(((u0-t,0,v0-t),(0,0,1),v1-v0+2*t,lambda x:Y(v0-t+x)),((u1+t,0,v1+t),(0,0,-1),v1-v0+2*t,lambda x:Y(v1+t-x))): W=Side(O,S,L);gfill(M,W,yb,f,look);gfill(M,Side(W.at(L,0,-2*t),-W.S,L),yb,lambda x,f=f,L=L:f(L-x),'in')
        for v,s in((v1+t,1),(v0-t,-1)):
            W=Side((u0-t,0,v),(1,0,0),u1-u0+2*t) if s>0 else Side((u1+t,0,v),(-1,0,0),u1-u0+2*t)
            if Y(v)>yb+.02: gfill(M,W,yb,lambda x:Y(v),look);gfill(M,Side(W.at(W.L,0,-2*t),-W.S,W.L),yb,lambda x:Y(v),'in')
        return
    ax=R['axis'];yb=r['y']+r['h'];half=((R['v1']-R['v0']) if ax=='u' else (R['u1']-R['u0']))/2;sl=(R['ridge']-R['eave'])/half
    for s in(-1,1):
        if ax=='u': mid=(R['v0']+R['v1'])/2;x=(r['u1']+t) if s>0 else (r['u0']-t);W=Side((x,0,r['v1']+t),(0,0,-1),r['v1']-r['v0']+2*t) if s>0 else Side((x,0,r['v0']-t),(0,0,1),r['v1']-r['v0']+2*t);c=(r['v1']+t-mid) if s>0 else (mid-r['v0']+t)
        else: mid=(R['u0']+R['u1'])/2;z=(r['v1']+t) if s>0 else (r['v0']-t);W=Side((r['u0']-t,0,z),(1,0,0),r['u1']-r['u0']+2*t) if s>0 else Side((r['u1']+t,0,z),(-1,0,0),r['u1']-r['u0']+2*t);c=(mid-r['u0']+t) if s>0 else (r['u1']+t-mid)
        f=lambda x,c=c:R['ridge']-.05-sl*abs(x-c);gfill(M,W,yb,f,look);
        if inner and Q[0]<2: gfill(M,Side(W.at(W.L,0,-2*t),-W.S,W.L),yb,lambda x,c=c,L=W.L:f(L-x,c),'in')
    # wall plates close the gap at the eaves
    if Q[0]==0 and look!='glass':
        for s in(-1,1):
            if ax=='u': z=(r['v1']) if s>0 else r['v0'];beam(M,(r['u0']-t,yb+.03,z),(r['u1']+t,yb+.03,z),2*t,.12,WOOD,jit((1.1,.92,.76)))
            else: x=r['u1'] if s>0 else r['u0'];beam(M,(x,yb+.03,r['v0']-t),(x,yb+.03,r['v1']+t),2*t,.12,WOOD,jit((1.1,.92,.76)))
def gfill(M,W,yb,f,look):
    k=dict(log=(WOOD,(1.4,1.1,.85),1),white=(PAINT,WHITE,0),green=(PAINT,GREEN,1),sage=(PAINT,SAGE,1),barn=(PAINT,BARN,1),plank=(WOOD,(1.25,1.08,.92),1),stone=(WOOD,(1.2,1.02,.86),1),dry=(WOOD,(1.1,.95,.8),1),modern=(WARM,CEDAR,0),timber=(WOOD,(1.1,.92,.78),1),castle=(WOOD,(1,.9,.8),1)).get(look,(WOOD,(1.2,1.02,.85),0));upright(M,W,yb-.01,9,[],k[0],k[1],.18,batten=k[2],top=lambda x:max(yb,f(x)))
FLAT.update({(PAINT,PLANKH):3.0,(PAINT,PLANKV):3.0,(WOOD,PLANKH):.95,(WOOD,PLANKV):.95,(WARM,PLANKH):1.15,(WARM,PLANKV):1.15})
# ---- floors, stairs, rails
def floors(M,P,C):
    for f in P['floors']:
        u0,v0,u1,v1,y=f['u0'],f['v0'],f['u1'],f['v1'],f['y'];lk=f['look']
        if lk=='none': continue
        if lk=='stairs': stairs(M,f);continue
        if lk in('slab','gravel','dirt'):
            if Q[0]==2: face(M,(u0,y,v1),(1,0,0),(0,0,-1),u1-u0,v1-v0,COBBLE,(1,1,1));continue
            if lk=='slab' and Q[0]==0:
                face(M,(u0,y-.012,v1),(1,0,0),(0,0,-1),u1-u0,v1-v0,ROCK,(.45,.42,.38));W=Side((u0,y,v1),(1,0,0),u1-u0);v=v0;out=y<.5 and (v1-v0)<1.2 or y>3
                while v<v1-.02:
                    d=min(rnd(.42,.62),v1-v);d=v1-v if v1-v-d<.2 else d
                    for a,b in split(u0,u1,.45,.85): board(M,((a+b)/2,y+rnd(-.004,.004),v+d/2),(1,0,0),(0,0,-1),b-a-.014,d-.014,ROCK,jit((1.0,.97,.92),.16),.02,.03)
                    v+=d
                if out:
                    for p,q in(((u0,v1),(u1,v1)),((u0,v0),(u0,v1)),((u1,v0),(u1,v1)),((u0,v0),(u1,v0))): beam(M,(p[0],y-.13 if y<3 else y-.2,p[1]),(q[0],y-.13 if y<3 else y-.2,q[1]),.16,.24 if y<3 else .38,ROCK,jit((.95,.92,.88)),UP,.03,end=ROCK)
            else: face(M,(u0,y+.002,v1),(1,0,0),(0,0,-1),u1-u0,v1-v0,ROCK if lk!='slab' else COBBLE,dict(gravel=(.95,.88,.75),dirt=(.62,.47,.33)).get(lk,(1,1,1)),s=.8 if lk=='gravel' else None)
            continue
        inside=any(abs(r['u0']-u0)<.01 and abs(r['v0']-v0)<.01 for r in P['rooms']);w=.15 if not inside else .19;tn=(1.35,1.15,.95) if not inside else HONEY;layer=WOOD if not inside else WARM
        if Q[0]: 
            if 'y2' in f: M.add([(u0,y,v0),(u1,y,v0),(u1,f['y2'],v1),(u0,f['y2'],v1)],UP,[(0,0),((u1-u0)/2.2,0),((u1-u0)/2.2,(v1-v0)/2.2),(0,(v1-v0)/2.2)],PLANKH,(1,.95,.88),[[0,2,1],[0,3,2],[0,1,2],[0,2,3]])
            else: face(M,(u0,y,v1),(1,0,0),(0,0,-1),u1-u0,v1-v0,PLANKH,(1,.95,.88) if not inside else (1.1,.95,.8));[face(M,O,S,UP,L,.2 if y>.6 else y+.25,PLANKH,(.85,.78,.7)) for O,S,L in(((u0,(y-.2 if y>.6 else -.25),v1),(1,0,0),u1-u0),((u1,(y-.2 if y>.6 else -.25),v1),(0,0,-1),v1-v0),((u0,(y-.2 if y>.6 else -.25),v0),(0,0,1),v1-v0))] if not inside else 0
            if y>1 or f.get('up') : face(M,(u0,y-.2,v0),(1,0,0),(0,0,1),u1-u0,v1-v0,PLANKH,(.7,.62,.55))
            continue
        if 'y2' in f:   # sloping walkway: boards across, two bearers
            n=int((v1-v0)/.17)
            for i in range(n): v=v0+(i+.5)*(v1-v0)/n;yy=y+(f['y2']-y)*(i+.5)/n;beam(M,(u0+rnd(-.05,.03),yy-.02,v),(u1+rnd(-.03,.05),yy-.02,v),.155,.04,WOOD,jit(tn,.18))
            for u in(u0+.15,u1-.15): beam(M,(u,y-.12,v0),(u,f['y2']-.12,v1),.1,.16,WOOD,jit(OLD))
            continue
        if y>1.5: face(M,(u0,y-.045,v0),(1,0,0),(0,0,1),u1-u0,v1-v0,WOOD,(.5,.43,.36))   # no light through the gaps from below
        along=(u1-u0)>=(v1-v0) or inside
        if along and not (not inside and v1-v0<2.6 and u1-u0>3):
            for a,b,cut in spans(v1-v0,0,1,[],9):
                n=round((v1-v0)/w)
                for i in range(n): v=v0+(i+.5)*(v1-v0)/n;[board(M,((p+q)/2,y+rnd(-.002,.002),v),(1,0,0),(0,0,-1),q-p-.004,(v1-v0)/n-.005,layer,jit(tn,.13),.005,.015) for p,q in split(u0,u1,1.6,3.)]
        else:
            n=round((u1-u0)/w)
            for i in range(n): u=u0+(i+.5)*(u1-u0)/n;beam(M,(u,y-.02,v0+.0),(u,y-.02,v1+.05+rnd(0,.02)),(u1-u0)/n-.008,.04,layer,jit(tn,.16),UP,.006)
        if not inside:
            lo=y-.2 if y>.6 or f.get('up') else -.05
            for p,q in(((u0,v1),(u1,v1)),((u0,v0),(u0,v1)),((u1,v0),(u1,v1))): beam(M,(p[0],y-.13,p[1]),(q[0],y-.13,q[1]),.07,.17,WOOD,jit((1.1,.92,.76)),UP)
            if f.get('up'):
                for i in range(int((u1-u0)/.7)+1): u=u0+.05+(u1-u0-.1)*i/max(1,int((u1-u0)/.7));beam(M,(u,y-.12,v0),(u,y-.12,v1),.09,.15,WOOD,jit((1.0,.85,.7)))
            elif y<.6:
                for u in np.arange(u0+.1,u1,1.9): boulder(M,(u,y/2-.12,v1-.05),(.42,y+.2,.36),n=3,moss=False)
def stairs(M,f):
    u0,v0,u1,v1=f['u0'],f['v0'],f['u1'],f['v1'];a,b=f['y'],f['y2'];ax=f['axis'];L=(u1-u0) if ax=='u' else (v1-v0);n=max(3,round(abs(b-a)/.21));stone=f.get('stone')
    if Q[0]==2: 
        P=[(u0,a,v0),(u1,b if ax=='u' else a,v0),(u1,b,v1),(u0,a if ax=='u' else b,v1)];M.add(P,UP,[(0,0),(1,0),(1,2),(0,2)],PLANKH if not stone else COBBLE,(1,.95,.9),[[0,2,1],[0,3,2]]);return
    if Q[0] and not stone: n=max(3,n//2)
    for i in range(n):
        t=(i+.5)/n;y=a+(b-a)*t;d=L/n
        if stone:
            lo=min(a,b)-.4;H=y-lo if y>lo else .2;H=min(H,.9)
            if ax=='v': beam(M,(u0,y-H/2,v0+t*L),(u1,y-H/2,v0+t*L),d-.01,H,ROCK,jit((1.0,.97,.92),.14),UP,.03,end=ROCK)
            else: beam(M,(u0+t*L,y-H/2,v0),(u0+t*L,y-H/2,v1),d-.01,H,ROCK,jit((1.,.97,.92),.14),UP,.03,end=ROCK)
        else:
            if ax=='v': beam(M,(u0+.03,y-.025,v0+t*L),(u1-.03,y-.025,v0+t*L),d*1.12,.05,WOOD,jit((1.35,1.15,.95)))
            else: beam(M,(u0+t*L,y-.025,v0+.03),(u0+t*L,y-.025,v1-.03),d*1.12,.05,WOOD,jit((1.35,1.15,.95)))
    if not stone:
        for s in(0,1):
            if ax=='v': u=(u0+.03,u1-.03)[s];beam(M,(u,a-.1,v0),(u,b-.1,v1),.06,.26,WOOD,jit((1.1,.92,.76)))
            else: v=(v0+.03,v1-.03)[s];beam(M,(u0,a-.1,v),(u1,b-.1,v),.06,.26,WOOD,jit((1.1,.92,.76)))
def rails(M,P,style):
    seen=set()
    for w in P['walls']:
        if w['look']!='rail': continue
        a=np.array([w['u0'],0,w['v0']]);b=np.array([w['u1'],0,w['v1']]);y,h=w['y0']+.1,w['y1']-w['y0']-.1;L=np.linalg.norm(b-a);X=(b-a)/L;Y=lambda q:y
        sl=[f for f in P['floors'] if f.get('axis')];ys=[]
        for q in(0.,1.):
            p=a+(b-a)*q;g=y
            for f in sl:
                if f['u0']-.2<=p[0]<=f['u1']+.2 and f['v0']-.02<=p[2]<=f['v1']+.02:
                    k=(p[0]-f['u0'])/(f['u1']-f['u0']) if f['axis']=='u' else (p[2]-f['v0'])/(f['v1']-f['v0']);g=f['y']+(f['y2']-f['y'])*np.clip(k,0,1)
            ys.append(g)
        if not any(abs(v-y)>1e-6 for v in ys): ys=[y,y]
        h=.98;n=max(1,round(L/1.5));T=TRIM[style] if style!='modern' else (.3,.29,.28);lay=PAINT if style in('white','green','sage') else WOOD if style!='modern' else PLAIN;g=lambda t:ys[0]+(ys[1]-ys[0])*t;pt=lambda t,q:a+(b-a)*t+UP*(g(t)+q)
        for i in range(n+1):
            p=a+(b-a)*i/n;key=(round(p[0],1),round(p[2],1),round(g(i/n),1))
            if key in seen: continue
            seen.add(key);beam(M,pt(i/n,-.12),pt(i/n,h+.04),.09,.09,lay,jit(T,.08),X,.01)
        if style=='modern':
            [beam(M,pt(0,q),pt(1,q),.012 if q<h else .07,.012 if q<h else .04,PLAIN if q<h else WARM,(.35,.35,.35) if q<h else CEDAR) for q in(.2,.4,.6,.8,h)];continue
        if style in('log','frame','plank'):
            rod(M,[pt(0,h),pt(1,h)],.045,WOOD,jit(T),7,wob=.05);rod(M,[pt(0,.2),pt(1,.2)],.035,WOOD,jit(T),7,wob=.05)
            if Q[0]<2:
                m=max(1,round(L/n/.75))*n
                for i in range(m): t0,t1=(i+.04)/m,(i+.96)/m;rod(M,[pt(t0,.22),pt(t1,h-.03)],.026,WOOD,jit(T),6,wob=.06);rod(M,[pt(t1,.22),pt(t0,h-.03)],.026,WOOD,jit(T),6,wob=.06)
        else:
            beam(M,pt(0,h),pt(1,h),.1,.05,lay,jit(T,.08));beam(M,pt(0,h-.12),pt(1,h-.12),.05,.08,lay,jit(T,.08));beam(M,pt(0,.14),pt(1,.14),.05,.08,lay,jit(T,.08))
            m=int(L/(.16 if Q[0]==0 else .4))
            for i in range(m): t=(i+.5)/m;beam(M,pt(t,.14),pt(t,h-.12),.035,.035,lay,jit(T,.08),X,.004)
def fences(M,P):
    for u0,v0,u1,v1,*gap in P['fences']:
        a=np.array([u0,0,v0],float);b=np.array([u1,0,v1],float);L=np.linalg.norm(b-a);X=(b-a)/L;n=round(L/2.1);g=gap[0] if gap else None
        for i in range(n+1): p=a+X*L*i/n;beam(M,p-UP*.25,p+UP*(1.18+rnd(-.04,.05)),.11,.11,WOOD,jit(OLD,.2),X) if not (g and abs(p[0]-g[0])<g[1]/2-.05) else 0
        for i in range(n):
            p,q=a+X*L*i/n,a+X*L*(i+1)/n
            if g and p[0]<g[0]+g[1]/2 and q[0]>g[0]-g[1]/2:
                if p[0]<g[0]-g[1]/2-.1: q=np.array([g[0]-g[1]/2,0,v0])
                elif q[0]>g[0]+g[1]/2+.1: p=np.array([g[0]+g[1]/2,0,v0])
                else: continue
            for y in(.38,.70,1.02) if Q[0]<2 else (.7,1.02): beam(M,p-X*.08+UP*(y+rnd(-.03,.03))+np.cross(X,UP)*.06,q+X*.08+UP*(y+rnd(-.03,.03))+np.cross(X,UP)*.06,.035,.12,WOOD,jit(OLD,.2))
        if g:
            for s in(-1,1): p=np.array([g[0]+s*g[1]/2,0,v0]);beam(M,p-UP*.25,p+UP*1.45,.14,.14,WOOD,jit(OLD))
def flag(M,C,P):
    u,v=P['flag'];y=P.get('flagY',0);H=6.7;boulder(M,(u,y-.02,v),(.62,.3,.55),n=3) if Q[0]<2 else 0
    if Q[0]==0:
        for a in(.4,2.,3.6,5.1): boulder(M,(u+cos(a)*.3,y+.05,v+sin(a)*.3),(.34,.26,.3),n=2)
    rod(M,[(u,y-.3,v),(u,y+3,v),(u,y+H,v)],[.065,.055,.038],WOOD,(1.45,1.2,1.0),8,end=WOOD);rod(M,[(u,y+H,v),(u,y+H+.05,v),(u,y+H+.13,v)],[.05,.07,.01],RUST,(1.5,1.1,.5),8,end=RUST);n,m=(12,7) if Q[0]==0 else (6,4) if Q[0]==1 else (3,1);w,h=1.9,1.15;P_=[];U=[];F=[];S=[]
    for j in range(m+1):
        for i in range(n+1): a,b=i/n,j/m;P_.append((u+.05+w*a,y+H-.12-h*b-.05*a,v));U.append((a,b));S.append(a)
    for j in range(m):
        for i in range(n): k=j*(n+1)+i;F+=[[k,k+n+1,k+n+2],[k,k+n+2,k+1]]
    C.add(P_,(0,0,1),U,FLAG,(1,1,1),F,S)
    if Q[0]==0: [rod(M,[(u,y+H-q,v),(u+.07,y+H-q,v)],.008,CLOTH,(1.4,1.3,1.1),4,False) for q in(.14,1.22)];rod(M,[(u+.055,y+1.1,v+.03),(u+.045,y+H-.1,v+.02)],.006,CLOTH,(1.2,1.1,.9),3,False)
def yard(M,P):
    """Flat stones on the trodden way."""
    if Q[0]>1: return
    for k,(a,b,c,d) in enumerate(P['path']):
        L=hypot(c-a,d-b);n=int(L/.62) if k!=1 else int(L/.7)
        for i in range(n):
            t=(i+.5)/n
            if rnd()<.14: continue
            x,z=a+(c-a)*t+rnd(-.1,.1),b+(d-b)*t+rnd(-.1,.1)
            if any(not f.get('up') and f['u0']-.3<x<f['u1']+.3 and f['v0']-.3<z<f['v1']+.3 for f in P['floors']): continue
            slab(M,(x,.035+rnd(-.01,.012),z),(rnd(.42,.62),.12,rnd(.36,.5)),rnd(0,6),ROCK,jit((1.,.97,.92),.16))
    for _ in range(26 if Q[0]==0 else 0):   # weeds along the foot of the walls
        r=P['rooms'][int(rnd(0,len(P['rooms'])))];s=int(rnd(0,4));x,z=(rnd(r['u0'],r['u1']),r['v0']-.32) if s==0 else (rnd(r['u0'],r['u1']),r['v1']+.32) if s==1 else (r['u0']-.32,rnd(r['v0'],r['v1'])) if s==2 else (r['u1']+.32,rnd(r['v0'],r['v1']))
        if any(f['u0']-.1<x<f['u1']+.1 and f['v0']-.1<z<f['v1']+.1 and not f.get('up') and f['look']!='none' for f in P['floors']) or r['y']>1 or abs(x-P['door'][0])<1 and abs(z-P['door'][1])<1.5: continue
        tuft(M,(x,0,z),.13,rnd(.14,.3),9,(.07,.13,.03),(.20,.27,.07),.25,.01)
