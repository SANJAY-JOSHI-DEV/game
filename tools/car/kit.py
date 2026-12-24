"""What both cars share: surfaces, cheap building parts, wheels, seats, lamps, lettering, and the packing for the game.
Kinds (as in src/render/cars.js): 1 paint, 2 rear lamp, 3 head lamp, 4 amber, 5 cloth, 6 rubber, 7 plastic and steel, 8 glass, 9 screen, 12 reversing lamp, 13 chrome and mirror, 14 worn metal, 15 lamp bowl, 16 speed dial, 17 rev dial.
Tiles as in atlas.py."""
import sys,json,struct,os;sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'../people/hd'))
import numpy as np
import hard
from hard import *
def M(col,rough,metal,kind,tile,scale): m=Mat(col,rough,metal,kind);m.tile=tile;m.scale=scale;m.fit=None;return m
def fit(m,ax,ay,r=(.02,.02,.98,.98)): q=M(m.col,m.rough,m.metal,m.kind,m.tile,1);q.fit=(ax,ay,r);return q
PAINT=M((1,1,1),.34,0,1,0,.9);PLAST=M((.024,.024,.026),.62,0,7,1,.26);DARK=M((.007,.007,.008),.9,0,0,1,.4);STEEL=M((.060,.060,.064),.44,.6,7,2,.55);POWDER=M((.020,.020,.021),.40,.10,7,12,.16);ALU=M((.62,.62,.63),.36,.95,14,2,.45);CHROME=M((.86,.87,.88),.08,1,13,0,1);MIRROR=M((.92,.93,.94),.03,1,13,0,1)
RUB=M((.021,.021,.022),.88,0,6,3,.20);SEAL=M((.010,.010,.011),.55,0,6,3,.3);RIM=M((.34,.34,.35),.34,.9,14,2,.6);RIMD=M((.030,.030,.032),.34,.55,14,12,.3);DISC=M((.42,.41,.40),.32,1,14,2,.25);IRON=M((.050,.042,.036),.75,.5,7,2,.3)
SEAT=M((.034,.031,.029),.58,0,5,1,.10);QUILT=M((.30,.125,.052),.60,0,5,4,.24);TRIM=M((.10,.095,.088),.72,0,5,1,.12);CARPET=M((.030,.028,.026),.96,0,5,6,.10);WOOD=M((.50,.50,.50),.80,0,5,5,.5);CANVAS=M((.30,.27,.17),.93,0,5,6,.30);PLATE=M((.24,.24,.25),.42,.8,14,7,.24);ROPE=M((.62,.55,.42),.95,0,5,8,.05);BELT=M((.10,.012,.010),.8,0,5,6,.10)
LAMP=M((.95,.95,.92),.12,0,3,9,1);BOWL=M((.80,.81,.82),.12,1,15,0,1);RED=M((.42,.008,.006),.10,0,2,10,1);AMB=M((.72,.20,.012),.12,0,4,10,1);BACK=M((.70,.70,.68),.12,0,12,10,1);SCREEN=M((1,1,1),.10,0,9,11,1);SPEED=M((.02,.02,.02),.18,0,16,0,1);REVS=M((.02,.02,.02),.18,0,17,0,1);SIGN=M((.72,.68,.52),.50,0,0,1,.3);INK=M((.012,.012,.012),.5,0,0,1,.3);LETTER=M((.26,.255,.24),.80,0,6,1,.3)
MUD=M((.075,.066,.055),.95,0,0,13,.4);MESH=M((.10,.10,.105),.5,.5,0,14,.12);CAN=M((.10,.125,.055),.48,.1,7,15,1);HOOK=M((.50,.030,.018),.36,.1,7,0,.3);ORANGE=M((.62,.11,.02),.5,0,7,1,.3);GLASS=M((.03,.04,.042),.04,0,8,0,1);LENS=M((.5,.5,.5),.03,1,8,0,1);YELLOW=M((.55,.36,.04),.4,.3,7,2,.3)
def cbox(c,size,m,r=.012,R=None,taper=None,skip=()):
    """Box with one flat bevel (44 triangles), or 12 without. skip: hidden faces as (axis, sign)."""
    h=np.array(size,float)/2;small=max(size)<[.05,.50,.6][Q[0]];r=0 if small or Q[0]>1 else min(r,h.min()*.8);F=[]
    if r==0:
        v=np.array([[x,y,z] for x in(-1,1) for y in(-1,1) for z in(-1,1)])*h;id_=lambda *s: (s[0]>0)*4+(s[1]>0)*2+(s[2]>0)
        for k in range(3):
            for sg in(-1,1):
                if (k,sg) in skip: continue
                i,j=(k+1)%3,(k+2)%3;q=[]
                for a,b in((-1,-1),(1,-1),(1,1),(-1,1)): s=[0,0,0];s[k]=sg;s[i]=a;s[j]=b;q.append(id_(*s))
                q=q if sg>0 else q[::-1];F+=[(q[0],q[1],q[2]),(q[0],q[2],q[3])]
    else:
        v=[];ix={}
        for x in(-1,1):
            for y in(-1,1):
                for z in(-1,1):
                    s=np.array([x,y,z],float)
                    for k in range(3): p=s*(h-r);p[k]=s[k]*h[k];ix[(x,y,z,k)]=len(v);v.append(p)
        v=np.array(v)
        def quad(q,n):
            a=np.cross(v[q[1]]-v[q[0]],v[q[2]]-v[q[0]]);q=q if a@n>0 else q[::-1];F.extend([(q[0],q[1],q[2])]+([(q[0],q[2],q[3])] if len(q)>3 else []))
        for k in range(3):
            i,j=(k+1)%3,(k+2)%3
            for sg in(-1,1):
                if (k,sg) in skip: continue
                q=[]
                for a,b in((-1,-1),(1,-1),(1,1),(-1,1)): s=[0,0,0];s[k]=sg;s[i]=a;s[j]=b;q.append(ix[(*s,k)])
                n=np.zeros(3);n[k]=sg;quad(q,n)
            for a in(-1,1): # edges along k
                for b in(-1,1):
                    s=[0,0,0];s[i]=a;s[j]=b;s[k]=-1;t=list(s);t[k]=1;n=np.zeros(3);n[i]=a;n[j]=b;quad([ix[(*s,i)],ix[(*t,i)],ix[(*t,j)],ix[(*s,j)]],n)
        for x in(-1,1):
            for y in(-1,1):
                for z in(-1,1): quad([ix[(x,y,z,k)] for k in range(3)],np.array([x,y,z],float))
    if taper is not None: v=taper(v)
    if R is not None: v=v@np.asarray(R).T
    return part(v+np.array(c,float),F,m)
def pipe(P,r,m,n=8,closed=False,cap=False): return tube(P,r,m,[max(5,n),4,3][Q[0]]/[.9,.6,.4][Q[0]]-.01,closed=closed,cap=cap)
def seal(P,m=SEAL): return tube(P,.0085,m,4.4,closed=True)
def turn(P,m,n=20,axis='x',c=(0,0,0)): return lathe(P,m,[n,max(6,n*.5),5][Q[0]]/[1,.6,.3][Q[0]]+.01,axis,c)
def near(*p): return flat(list(p)) if Q[0]==0 else []
def mid(*p): return flat(list(p)) if Q[0]<2 else []
def sweep(path,prof,m,wide=None):
    """Profile (sideways x, outwards o) carried along an open path of (z, y) points; o grows away from the wheel. wide(i/n): scale of x and o at each station."""
    P=np.array(path,float);T=unit(np.gradient(P,axis=0));O=np.stack([T[:,1],-T[:,0]],1);O*=np.sign((O[len(P)//2]@[0,1]) or 1);k=len(P);n=len(prof);S=[wide(i/(k-1)) if wide else (0,0) for i in range(k)]
    v=np.array([[x+S[i][0]*max(0,(x-.60)/.35),P[i,1]+O[i,1]*(o+S[i][1]),P[i,0]+O[i,0]*(o+S[i][1])] for i in range(k) for x,o in prof]);f=[]
    for i in range(k-1):
        for j in range(n-1): a=i*n+j;f+=[(a,a+1,a+n+1),(a,a+n+1,a+n)]
    f=np.array(f);t=(k//2)*(n-1)*2;a=np.cross(v[f[t,1]]-v[f[t,0]],v[f[t,2]]-v[f[t,0]]) # the strip on top must look up
    return part(v,f if a[1]>0 else f[:,::-1],m)
def skin(F,us,vs,m,out,two=False):
    """Grid over a surface F(u,v)->xyz; out: a direction the front should look at."""
    us=np.asarray(us,float);vs=np.asarray(vs,float)
    if Q[0]: us=us[np.unique(np.r_[0:len(us):[1,2,4][Q[0]],len(us)-1])];vs=vs[np.unique(np.r_[0:len(vs):[1,2,4][Q[0]],len(vs)-1])]
    g=np.stack(np.meshgrid(us,vs,indexing='ij'),-1);v=F(g).reshape(-1,3);a,b=len(us),len(vs);I=np.arange(a*b).reshape(a,b);f=np.concatenate([np.stack([I[:-1,:-1],I[1:,:-1],I[1:,1:]],-1).reshape(-1,3),np.stack([I[:-1,:-1],I[1:,1:],I[:-1,1:]],-1).reshape(-1,3)]);e=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]).sum(0);f=f if e@np.array(out,float)>0 else f[:,::-1]
    return [part(v,f,m),part(v,f[:,::-1],m)] if two else part(v,f,m)
# ---- lettering of straight strokes, sharp at any distance: boxes 1 wide, 1.4 high
W_,H_=1.,1.4;GL={'A':[(0,0,0,1.05),(0,1.05,.35,1.4),(.35,1.4,.65,1.4),(.65,1.4,1,1.05),(1,1.05,1,0),(0,.6,1,.6)],'B':[(0,0,0,1.4),(0,1.4,.85,1.4),(.85,1.4,.85,.75),(0,.75,1,.75),(1,.75,1,0),(1,0,0,0)],'D':[(0,0,0,1.4),(0,1.4,.7,1.4),(.7,1.4,1,1.1),(1,1.1,1,.3),(1,.3,.7,0),(.7,0,0,0)],'E':[(0,0,0,1.4),(0,1.4,1,1.4),(0,.72,.8,.72),(0,0,1,0)],'H':[(0,0,0,1.4),(1,0,1,1.4),(0,.72,1,.72)],'I':[(.5,0,.5,1.4)],'K':[(0,0,0,1.4),(0,.62,1,1.4),(.3,.85,1,0)],'L':[(0,1.4,0,0),(0,0,.95,0)],'M':[(0,0,0,1.4),(0,1.4,.5,.7),(.5,.7,1,1.4),(1,1.4,1,0)],'O':[(0,.3,0,1.1),(0,1.1,.3,1.4),(.3,1.4,.7,1.4),(.7,1.4,1,1.1),(1,1.1,1,.3),(1,.3,.7,0),(.7,0,.3,0),(.3,0,0,.3)],'P':[(0,0,0,1.4),(0,1.4,1,1.4),(1,1.4,1,.65),(1,.65,0,.65)],'R':[(0,0,0,1.4),(0,1.4,1,1.4),(1,1.4,1,.65),(1,.65,0,.65),(.45,.65,1,0)],'T':[(.5,0,.5,1.4),(0,1.4,1,1.4)],'Z':[(0,1.4,1,1.4),(1,1.4,0,0),(0,0,1,0)],'2':[(0,1.4,1,1.4),(1,1.4,1,.75),(1,.75,0,.65),(0,.65,0,0),(0,0,1,0)],'7':[(0,1.4,1,1.4),(1,1.4,.35,0)],'3':[(0,1.4,1,1.4),(1,1.4,1,0),(1,0,0,0),(.2,.72,1,.72)],'4':[(0,1.4,0,.6),(0,.6,1,.6),(.8,1.4,.8,0)],'/':[(0,0,1,1.4)],' ':[]}
def word(t,h,place,m,d=0,bold=.24,gap=.42):
    """place(u,v)->(point, right, up) for the letter's middle, u along the line in metres; d: height of the letters above the face (0 = flat)."""
    s=h/1.4;st=(1+gap+bold)*s;V=[];F=[];n=0
    for i,c in enumerate(t):
        o,r,u=place((i-(len(t)-1)/2)*st);o,r,u=map(lambda a:np.array(a,float),(o,r,u));N=np.cross(r,u)
        for x0,y0,x1,y1 in GL[c]:
            a=np.array([x0-.5,y0-.7]);b=np.array([x1-.5,y1-.7]);e=unit(b-a);p=np.array([-e[1],e[0]])*bold/2;a=a-e*bold*.42;b=b+e*bold*.42;q=[(k[0]*r+k[1]*u)*s+o for k in(a-p,b-p,b+p,a+p)];V+=[k+N*d for k in q];F+=[(n,n+1,n+2),(n,n+2,n+3)]
            if d and Q[0]==0: V+=[k-N*.002 for k in q];F+=[f for k in range(4) for f in((n+k,n+4+k,n+4+(k+1)%4),(n+k,n+4+(k+1)%4,n+(k+1)%4))]
            n=len(V)
    return {**part(V,F,m),'free':1}
line=lambda o,r,u: (lambda t: (np.array(o,float)+np.array(r,float)*t,r,u))
def mirrorglass(c,w,h,R=None,k=.9): # slightly domed, looks backwards
    t=np.linspace(-1,1,5);return move(skin(lambda g: np.stack([g[...,0]*w/2,g[...,1]*h/2,k*((g[...,0]*w/2)**2+(g[...,1]*h/2)**2)],-1),t,t,MIRROR,(0,0,-1)),c,R)
# ---- lamps, looking along +Z; the lens goes into the glass mesh
def headlamp(c,r,R=None,ring=POWDER):
    if Q[0]==2: return [move(turn([(r,.0),(r*.8,.018),(0,.020)][::-1],LAMP,8,'z'),c,R)]
    o=[turn([(r+.012,-.02),(r+.014,.012),(r+.006,.022),(r,.016),(r-.004,-.004)][::-1],ring,22,'z'),turn([(r-.003,.0),(r*.93,-.018),(r*.76,-.034),(r*.52,-.047),(r*.25,-.055),(0,-.056)][::-1],BOWL,20,'z')]
    if Q[0]==0: o+=[turn([(0,-.004),(r*.30,-.006),(r*.33,-.022),(r*.20,-.05)],CHROME,16,'z'),turn([(r*.40,-.036),(r*.62,-.030)],LAMP,20,'z'),turn([(0,.030),(r*.45,.026),(r*.80,.016),(r*.99,.002)],LENS,20,'z')]
    else: o.append(turn([(0,-.010),(r*.45,-.014)],LAMP,10,'z'))
    return move(o,c,R)
def ledbar(c,w,n,R=None):
    o=[cbox((0,0,0),(w,.062,.056),POWDER,.010)]
    if Q[0]==2: return move(o+[cbox((0,0,.029),(w-.04,.036,.004),LAMP,0)],c,R)
    for i in range(n if Q[0]==0 else 1):
        a=(w-.05)/(n if Q[0]==0 else 1);x=-(w-.05)/2+a*(i+.5);o+=[cbox((x,0,.026),(a*.88,.042,.012),fit(LAMP,0,1),0,skip=[(2,-1)])]
    if Q[0]==0: o+=[cbox((0,.034,.022),(w+.006,.006,.030),POWDER,0),cbox((0,-.034,.022),(w+.006,.006,.030),POWDER,0)]+[cbox((0,y,-.034),(w*.96,.006,.020),POWDER,0,skip=[(2,1)]) for y in(-.02,0,.02)]+[cbox((s*(w/2-.06),-.045,0),(.022,.035,.03),STEEL,0) for s in(-1,1)]
    return move(o,c,R)
# ---- wheel: centre on the origin, outside towards +X
def wheel(R,W,r,style,spare=False):
    q=Q[0];s=W/2;o=[];n=[30,18,8][q];ring=lambda P,m,k=n: lathe(P[::-1],m,k/[1,.6,.3][q]+.01)
    if q==2: return [ring([(r,-s+.01),(R-.02,-s),(R,-s+.05),(R,s-.05),(R-.02,s),(r,s-.01)],RUB),ring([(r,s-.01),(r-.03,s-.06),(.07,s-.05),(0,s-.02)],RIM if style else RIMD)]
    c=R-.022 if q==0 else R-.010
    o.append(ring([(r-.004,-s+.035),(r+.016,-s+.010),(r+.055,-s-.004),(r+.085,-s-.002),(c-.030,-s+.016),(c-.006,-s+.042),(c,-s+.090),(c,s-.090),(c-.006,s-.042),(c-.030,s-.016),(r+.085,s+.002),(r+.055,s+.004),(r+.016,s-.010),(r-.004,s-.035)] if q==0 else [(r,-s+.02),(r+.06,-s),(c-.03,-s+.01),(c,-s+.06),(c,s-.06),(c-.03,s-.01),(r+.06,s),(r,s-.02)],RUB))
    N=[18,12][q];st=360/N;tp=lambda a,b: (lambda v: v*np.where(v[:,1:2]>0,[a,1,b],[1,1,1]))
    for k in range(N):
        a=st*k
        for e in(-1,1):
            if q==0:
                b=cbox((0,0,0),(.068,.026,.104),RUB,0,rot('y',e*24),tp(.86,.88),skip=[(1,-1)]);o.append(move(move(b,(e*.036,R-.013,0)),R=rot('x',a+(.5*st if e>0 else 0))))
                w=.066 if k%2 else .050;b=cbox((0,0,0),(w,.032,.086),RUB,0,rot('z',-e*12)@rot('y',-e*8),tp(.90,.84),skip=[(1,-1)]);o.append(move(move(b,(e*(s-.020-w/2),R-.018,0)),R=rot('x',a+(.5*st if e<0 else 0))))
                b=cbox((0,0,0),(.014,.050 if k%2 else .034,.058),RUB,0,rot('z',-e*16),lambda v: v*np.where(v[:,1:2]<0,[.6,1,.7],[1,1,1]),skip=[(0,-e),(1,1)]);o.append(move(move(b,(e*(s-.010),R-.055,0)),R=rot('x',a+(.5*st if e<0 else 0))))
            else: b=cbox((0,0,0),(s*.92,.020,.080),RUB,0,rot('y',e*14),skip=[(1,-1)]);o.append(move(move(b,(e*s*.48,R-.008,0)),R=rot('x',a+(.5*st if e>0 else 0))))
    if q==0 and not spare: # side wall: a raised ring and the name
        o.append(ring([(r+.040,s+.002),(r+.036,s+.0062),(r+.031,s+.006),(r+.028,s+.0005)],RUB,36));m=(r+R-.03)/2+.014
        for t,off in(('KABZA',0),('MITTI',np.pi)): o.append(word(t,.036,lambda u,off=off: ((s+.0075,m*np.cos(off-u/m),m*np.sin(off-u/m)),(0,np.sin(off-u/m),-np.cos(off-u/m)),(0,np.cos(off-u/m),np.sin(off-u/m))),LETTER,0,.26))
    A=RIM if style else RIMD
    o.append(ring([(r+.012,s-.012),(r+.004,s-.004),(r-.008,s-.010),(r-.018,s-.040),(r-.030,s-.085),(r-.030,-s+.06),(r-.004,-s+.02),(r+.010,-s+.012)] if q==0 else [(r+.008,s-.006),(r-.012,s-.02),(r-.03,s-.08),(r-.03,-s+.03)],A))
    x0=s-.062
    if q==0:
        if style: # forged: six twin spokes, bead ring with bolts
            for k in range(6):
                for t in(-1,1):
                    b=cbox((0,.128,t*.026),(.030,.132,.024),A,.005,rot('x',t*6),skip=[(1,1),(1,-1),(0,-1)]);b['v'][:,0]+=x0-.020+.036*np.clip((b['v'][:,1]-.09)/.10,0,1)**1.4;o.append(move(b,R=rot('x',60*k)))
            o.append(ring([(r+.006,s-.004),(r+.004,s+.006),(r-.016,s+.006),(r-.022,s-.012)],RIMD,36))
            for k in range(18): a=2*np.pi*k/18;o.append(turn([(.0075,0),(.006,.008),(0,.009)][::-1],CHROME,6,'x',(s+.006,(r-.006)*np.cos(a),(r-.006)*np.sin(a))))
        else: # pressed steel with round windows
            F=lambda p: (lambda R_: np.stack([x0-.016+.040*np.clip((R_-.07)/.10,0,1)**1.3*np.clip((r-.024-R_)/.022,0,1)**.5,p[...,0],p[...,1]],-1))(np.hypot(p[...,0],p[...,1]));cc=lambda x,y,R_,n: np.stack([x+R_*np.cos(np.arange(n)*2*np.pi/n),y+R_*np.sin(np.arange(n)*2*np.pi/n)],1)
            o.append(plate(cc(0,0,r-.027,24),F,A,h=.07,grid=.055,r=.004,d=.012,seg=1,holes=[cc(.128*np.cos(a),.128*np.sin(a),  .027,8) for a in np.arange(8)*np.pi/4]))
        o.append(turn([(.082,x0-.030),(.084,x0-.010),(.060,x0+.002),(.046,x0+.006),(.042,x0+.030),(.034,x0+.040),(0,x0+.042)][::-1],A,18));o.append(turn([(.030,x0+.040),(.026,x0+.0445),(0,x0+.045)][::-1],POWDER,14))
        for k in range(6): a=2*np.pi*(k+.5)/6;o.append(turn([(.0105,0),(.0095,.018),(.004,.023),(0,.023)][::-1],CHROME,6,'x',(x0-.002,.066*np.cos(a),.066*np.sin(a))))
        o.append(pipe([(s-.030,r-.022,0),(s-.010,r-.040,0)],.004,DARK,5))
    else: o.append(ring([(r-.02,x0-.0),(.085,x0-.02),(.05,x0+.01),(.03,x0+.04),(0,x0+.042)],A,14))
    if spare: o.append(ring([(r-.02,-.03),(0,-.03)],DARK,12))
    else:
        o.append(ring([(.160,-.034),(.160,-.018),(.158,-.012),(.090,-.012)],DISC,24));o.append(ring([(.092,-.012),(.075,.0),(0,.0)],IRON,14));o+=near(*[cbox((-.022,.146*np.cos(a),.146*np.sin(a)),(.060,.052,.110),HOOK,.010,rot('x',np.rad2deg(a))) for a in(.95,)]);o.append(ring([(r-.032,-.055),(0,-.055)],DARK,14))
    return o
# ---- suspension, unit height from the axle to the frame
def spring():
    a=np.linspace(0,2*np.pi*5.5,34)
    if Q[0]: return [pipe([(0,0,0),(0,1.05,0)],.05,HOOK,5)]
    return [tube(np.stack([.054*np.cos(a),.05+a/a[-1]*.88,.054*np.sin(a)],1),(.0095,.013),HOOK,4,cap=False),turn([(.062,.02),(.064,.045),(.02,.05)][::-1],IRON,12,'y'),turn([(.02,.95),(.064,.955),(.062,.99)][::-1],IRON,12,'y'),pipe([(.095,-.04,.02),(.095,.56,.02)],.026,YELLOW,9),pipe([(.095,.5,.02),(.095,1.05,.02)],.011,CHROME,6),pipe([(.095,-.055,-.01),(.095,-.055,.05)],.018,RUB,7,cap=True)]
def axle(hx):
    o=[pipe([(-hx+.11,0,0),(hx-.11,0,0)],.042,IRON,9),turn([(0,-.15),(.070,-.13),(.128,-.05),(.134,.03),(.10,.09),(.05,.125),(.04,.17)][::-1],IRON,16,'z',(.12,0,0))]
    if Q[0]==0:
        o+=[turn([(.142,-.012),(.146,0),(.142,.012)][::-1],IRON,16,'z',(.12,0,-.01))]+[turn([(.009,0),(.008,.010),(0,.010)][::-1],STEEL,6,'z',(.12+.112*np.cos(a),.112*np.sin(a),.078)) for a in np.arange(8)*np.pi/4]
        o+=[pipe([(-hx+.14,-.02,-.12),(hx-.14,-.02,-.12)],.016,STEEL,7)]
        for s in(-1,1): o+=[turn(([(0,0),(.082,.0),(.088,.02),(.078,.06),(.045,.09)] if s<0 else [(.045,-.09),(.078,-.06),(.088,-.02),(.082,0),(0,0)])[::-1],IRON,14,'x',(s*(hx-.10),0,0)),cbox((s*.40,.055,0),(.13,.028,.13),IRON,.006),pipe([(s*(hx-.12),-.02,-.12),(s*(hx-.12),.0,0)],.018,IRON,6)]
    return o
# ---- cabin parts
def seat(x,y,z,m=QUILT,b=SEAT,tilt=-13,w=.50):
    """Sports seat: cushion and back each one pressed surface with side bolsters, piping between the covers, head rest, runners."""
    if Q[0]==2: return [cbox((x,y+.05,z),(w-.04,.14,.48),b,0),cbox((x,y+.36,z-.27),(w-.04,.60,.12),b,0,rot('x',tilt)),cbox((x,y+.73,z-.36),(.25,.15,.07),b,0,rot('x',tilt))]
    H=w/2;o=[];t=np.array([-1,-.93,-.80,-.66,-.60,-.30,0,.30,.60,.66,.80,.93,1]);B=lambda u: .055*np.exp(-((np.abs(u)-.82)/.15)**2)-.05*np.clip((np.abs(u)-.90)/.10,0,1)**2
    def cush(g): u,v=g[...,0],g[...,1];e=np.clip((np.abs(v)-.80)/.20,0,1);return np.stack([x+u*H*(1-.05*e),y+.075+B(u)*(1-.5*np.clip(v,0,1))-.045*e**2+.018*np.cos(u*2.2)*0-.012*np.exp(-(u/.45)**2),z+.25*v],-1)
    vs=[-1,-.93,-.80,-.4,0,.4,.80,.93,1]
    split=lambda F,V,out: [skin(F,t[3:10],V,m,out),skin(F,t[:4],V,b,out),skin(F,t[9:],V,b,out)]
    o+=split(cush,vs,(0,1,0));o.append(cbox((x,y+.0,z),(w-.02,.11,.49),b,.02,skip=[(1,1)]))
    R=rot('x',tilt);bp=np.array([x,y+.07,z-.235])
    def back(g): u,v=g[...,0],g[...,1];e=np.clip((np.abs(v-.5)-.42)/.08,0,1);n=H*(1-.20*np.clip((v-.55)/.45,0,1)**2);p=np.stack([u*n,v*.60,.045+B(u)*(.35+.65*np.clip(1.25-v,0,1))+.018*np.sin(v*np.pi*1.1)-.045*e**2],-1);return p@R.T+bp
    vb=[0,.04,.10,.3,.5,.7,.9,.96,1];o+=split(back,vb,(0,0,1));o.append(move(cbox((0,.30,-.012),(w-.03,.60,.085),b,.028,taper=lambda v: v*np.where(v[:,1:2]>0,[.84,1,.8],[1,1,1]),skip=[(2,1)]),bp,R))
    o.append(move(cbox((0,.700,.012),(.25,.155,.085),b,.030),bp,R));o+=near(move([cbox((0,.70,.056),(.17,.10,.012),m,.004)]+[pipe([(s*.055,.58,.005),(s*.055,.66,.008)],.007,CHROME,6) for s in(-1,1)],bp,R))
    for s in(-1,1):
        a=.63*s;o+=near(pipe(back(np.array([[a,v] for v in vb]))+[0,0,.003],.0045,TRIM,4),cbox((x+s*(H-.10),y-.075,z),(.035,.04,.46),STEEL,0))
    return o
def strap(P,w,m,side=(1,0,0)):
    """A belt: flat band along points, seen from both sides."""
    P=np.array(P,float);s=np.array(side,float)*w/2;v=np.concatenate([P-s,P+s]);k=len(P);j=np.arange(k-1);f=np.concatenate([np.stack([j,j+1,j+k+1],1),np.stack([j,j+k+1,j+k],1)]);return part(v,np.concatenate([f,f[:,::-1]]),m)
def belt(x,y,z,tilt=-13,m=BELT):
    s=-1 if x<0 else 1;top=np.array([x+s*.235,y+.86,z-.44]);return near(strap([top,(x+s*.12,y+.62,z-.250),(x+s*.02,y+.40,z-.225),(x-s*.10,y+.20,z-.165),(x-s*.20,y+.10,z-.13)],.045,m),strap([(x-s*.21,y+.10,z-.13),(x-s*.10,y+.118,z-.10),(x+s*.08,y+.118,z-.10),(x+s*.22,y+.08,z-.13)],.045,m,(0,.2,1)),cbox((x-s*.235,y+.06,z-.14),(.022,.10,.040),HOOK,.004),cbox((x-s*.20,y+.12,z-.13),(.050,.030,.050),CHROME,.004))
def dial(c,r,m,R): # face, glass ring
    p=turn([(0,.0),(r,.0)],fit(m,0,1,(1,0,0,1)),24 if Q[0]==0 else 10,'z');return move([p]+near(turn([(r-.002,.002),(r+.004,.010),(r+.010,.0)],CHROME,24,'z')),c,R)
def handwheel(r,m=SEAT,hub=POWDER):
    t=np.linspace(0,2*np.pi,[36,14][Q[0]] if Q[0]<2 else 8,endpoint=False);P=np.stack([r*np.cos(t),r*np.sin(t),0*t],1);o=[tube(P,(.0175,.0145),m,8 if Q[0]==0 else 5,closed=True)] if Q[0]==0 else [pipe(P,.016,m,6,closed=True)];o+=[cbox((0,0,.016),(.125,.095,.040),hub,.014)]
    for a in(0,180,270): c=np.deg2rad(a);o.append(cbox((.112*np.cos(c),.112*np.sin(c),.010),(r-.05,.036 if a!=270 else .046,.012),ALU,.004,rot('z',a)))
    o+=near(word('KK',.020,line((0,.002,-.0045),(-1,0,0),(0,1,0)),CHROME,.0015),*[cbox((s*.085,.0,.002),(.030,.018,.010),PLAST,.003) for s in(-1,1)])
    return o
def pedals(x,y,z): return near(*[p for i,(a,w,h) in enumerate(((-.12,.050,.075),(.0,.060,.055),(.11,.060,.055))) for p in(cbox((x+a,y,z),(w,h,.012),RUB,.003,rot('x',-28)),pipe([(x+a,y+.01,z+.01),(x+a,y+.17,z+.07)],.008,STEEL,5))])
def lever(x,y,z,h,lean=0.,knob=POWDER): return near(turn([(.060,0),(.052,.012),(.030,.040),(.014,.075)][::-1],SEAT,12,'y',(x,y,z)),pipe([(x,y+.05,z),(x+lean,y+h,z-.03)],.0075,CHROME,7),turn([(0,-.026),(.018,-.018),(.024,.004),(.018,.022),(0,.028)][::-1],knob,10,'y',(x+lean,y+h+.012,z-.032)))
# ---- recovery gear
def winch(c,w=.42):
    o=[turn([(0,-w/2+.10),(.034,-w/2+.10),(.034,w/2-.10),(0,w/2-.10)][::-1],ROPE,12)]
    o+=[cbox((s*(w/2-.04),0,0),(.10,.105,.12),POWDER,.012) for s in(-1,1)]+[pipe([(-w/2+.04,.05,.04),(w/2-.04,.05,.04)],.010,STEEL,6)]
    return move(o,c)
def fairlead(c): return move([cbox((0,0,0),(.26,.075,.020),ALU,.008)]+near(cbox((0,0,.0105),(.150,.026,.004),DARK,0),pipe(np.array([(0,-.005,.0),(0,-.012,.05),(-.05,-.04,.07),(-.12,-.05,.06)]),.007,ROPE,5),pipe(np.array([(-.12+.020*np.cos(t),-.075+.026*np.sin(t),.060) for t in np.linspace(1.2,6.2,9)]),.007,HOOK,5)),c)
def shackle(c): return near(move([cbox((0,0,-.02),(.022,.085,.075),STEEL,.006),pipe(np.array([(.034*np.cos(t),-.012-.052*np.sin(t),.012) for t in np.linspace(-.25,np.pi+.25,11)]),.0095,HOOK,7),pipe([(-.046,.0,.012),(.046,.0,.012)],.009,STEEL,6,cap=True)],c))
def signplate(c,R=None,t='KK 27'): return move([cbox((0,0,0),(.32,.085,.008),SIGN,.003)]+near(word(t,.050,line((0,0,.0045),(1,0,0),(0,1,0)),INK,0,.22))+near(*[pipe([(-.152,y,.005),(.152,y,.005)],.0018,INK,4) for y in(-.036,.036)]),c,R)
def bolts(P,axis='x',r=.008,m=STEEL): return near(*[turn([(r,0),(r*.85,.006),(0,.007)][::-1],m,6,axis,p) for p in P])
# ---- packing
def join(L):
    """One mesh: corners with uv from a box projection (split where the side changes), colour, surface and tile."""
    V=[];F=[];C=[];D=[];n=0
    for p in L:
        m=p['m'];v,f=np.asarray(p['v']),np.asarray(p['f']);e=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]);ax=np.abs(e).argmax(1)
        if m.fit: ax[:]=0
        key=(f*3+ax[:,None]).ravel();u,inv=np.unique(key,return_inverse=True);i=u//3;a=u%3;w=v[i];k=len(u)
        if m.fit:
            x,y,r=m.fit;lo=v.min(0);hi=v.max(0)
            t=[(w[:,c]-lo[c])/max(hi[c]-lo[c],1e-6) for c in(x,y)];uv=np.stack([r[0]+t[0]*(r[2]-r[0]),r[1]+(1-t[1])*(r[3]-r[1])],1)
        else: uv=np.stack([np.where(a==2,w[:,0],w[:,2]) if m is not WOOD else np.where(a==0,w[:,2],w[:,0]),np.where(a==1,w[:,0] if m is not WOOD else w[:,2],-w[:,1])],1)/m.scale;uv-=np.stack([np.floor(uv[a==j].min(0)) if (a==j).any() else np.zeros(2) for j in range(3)])[a]
        V.append(w);F.append(inv.reshape(-1,3)+n);n+=k;C.append(np.concatenate([np.tile(m.col,(k,1)),np.full((k,1),m.tile),uv],1));D.append(np.tile([m.rough,m.metal,m.kind,2. if p.get('free') else 1.],(k,1)))
    return dict(v=np.concatenate(V),f=np.concatenate(F),c=np.concatenate(C),d=np.concatenate(D))
def export(build,out,hinge,quick=False):
    """build(level)->{name: parts}; doors are baked where they hang and stored around their hinge."""
    from export import ao
    H={};B=[];off=0
    for q in range(3):
        tot=0;P={k:join(l) for k,l in build(q).items() if l};solid=[k for k in P if 'glass' not in k and (k in('body','trim') or k.startswith('door'))]
        if not quick:
            for g in [solid]+[[k] for k in P if 'glass' not in k and k not in solid]:
                V=np.concatenate([P[k]['v'] for k in g]);n=np.cumsum([0]+[len(P[k]['v']) for k in g]);F=np.concatenate([P[k]['f']+a for k,a in zip(g,n)]);A=np.clip(ao(V,F,.50 if g is solid else .18,96),0,1)**.8
                for k,a,b in zip(g,n,n[1:]): P[k]['d'][:,3]=np.where(P[k]['d'][:,3]>1.5,1,A[a:b])
        for n,m in P.items():
            m['d'][:,3]=np.minimum(m['d'][:,3],1)
            if n.startswith('door'): s=1 if n[4]=='L' else -1;m['v']=m['v']-[s*hinge[0],0,hinge[1]]
            v,N,c,d,f=shade(m,50);k=len(v);assert k<65536 and np.abs(c[:,4:]).max()<31,(n,k,np.abs(c[:,4:]).max());f=f.ravel();t=len(f)//3;tot+=t*{'wheel':4,'axle':2,'spring':4}.get(n,1);f=np.r_[f,[0]] if len(f)%2 else f
            b=np.round(np.c_[v/3,np.zeros(k)]*32767).astype('<i2').tobytes()+np.round(np.c_[N*127,np.zeros(k)]).astype('i1').tobytes()+np.c_[np.round(np.sqrt(np.clip(c[:,:3],0,1))*255),c[:,3]].astype('u1').tobytes()+np.round(np.c_[d[:,0]*255,d[:,1]*255,d[:,2]*10,d[:,3]*255]).astype('u1').tobytes()+np.round(c[:,4:]*1024).astype('<i2').tobytes()+f.astype('<u2').tobytes();b+=b'\0'*(-len(b)%4)
            H[f'{n}{q}']=[k,t*3,off,1];off+=len(b);B.append(b);print(n,q,k,t,flush=True)
        print('level',q,'drawn triangles',tot)
    j=json.dumps(H,separators=(',',':')).encode();j+=b' '*(-len(j)%4);open(out,'wb').write(b'KKM1'+struct.pack('<I',len(j))+j+b''.join(B));print(os.path.getsize(out))
