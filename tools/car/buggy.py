"""The open desert pickup "Dhool" of Kabza Kar: an own design. Low angular tub, tube doors, roll cage without a roof, flat-topped flares, load bed.
usage: buggy.py <work dir> <assets/vehicles/dhool.bin>   File as in export.py, plus the tile in the colour's fourth byte and int16x2 uv (1/1024 tile)."""
import sys,json,struct,os;sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'../people/hd'))
import numpy as np
import hard
from hard import *
def coarse(f):
    def g(*a,**k):
        q=Q[0];Q[0]=min(2,q+1)
        try: return f(*a,**k)
        finally: Q[0]=q
    return g
bend,rp=coarse(hard.bend),coarse(hard.rp) # corners in fewer steps than the closed car
# colour x tile; kinds as in the game: 1 paint, 2 rear lamp, 3 head lamp, 4 amber, 5 cloth, 6 rubber, 7 plastic and steel, 8 glass, 9 screen
def M(col,rough,metal,kind,tile,scale): m=Mat(col,rough,metal,kind);m.tile=tile;m.scale=scale;m.fit=None;return m
def fit(m,ax,ay,r=(.02,.02,.98,.98)): q=M(m.col,m.rough,m.metal,m.kind,m.tile,1);q.fit=(ax,ay,r);return q
PAINT=M((1.08,1.08,1.08),.34,0,1,0,.9);PLAST=M((.040,.040,.043),.74,0,7,1,.30);DARK=M((.016,.016,.017),.85,0,0,1,.4);STEEL=M((.075,.075,.080),.48,.55,7,2,.55);CAGE=M((.055,.056,.060),.42,.35,7,2,.7);ALU=M((.55,.55,.56),.40,.9,0,2,.5);RUB=M((.026,.026,.027),.88,0,6,3,.22);RIM=M((.36,.33,.27),.42,.75,0,2,.5);SEAT=M((.085,.075,.065),.80,0,5,4,.26);SEAT2=M((.36,.15,.055),.78,0,5,4,.26)
WOOD=M((.50,.50,.50),.82,0,5,5,.5);CANVAS=M((.33,.31,.20),.93,0,5,6,.36);PLATE=M((.20,.20,.21),.45,.7,7,7,.26);ROPE=M((.62,.55,.42),.95,0,5,8,.05);LAMP=M((1,1,1),.12,0,3,9,1);RED=M((.62,.014,.010),.22,0,2,10,1);AMB=M((.90,.30,.02),.24,0,4,10,1);DASH=M((1,1,1),.30,0,9,11,1);BADGE=M((1,1,1),.40,0,1,12,1);SIGN=M((1,1,1),.55,0,0,12,1);MUD=M((.12,.12,.12),.95,0,0,13,.4);MESH=M((.20,.20,.21),.5,.5,0,14,.16);CAN=M((.145,.185,.085),.55,.1,7,15,1);RED2=M((.55,.05,.03),.42,.1,0,1,.3);GLASS=M((.03,.04,.042),.05,0,8,0,1);BELT=M((.50,.08,.03),.85,0,5,6,.2)
ZF,ZR,HX,TR=1.42,-1.36,.79,.43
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
def pipe(P,r,m,n=8,closed=False,cap=False): return tube(P,r,m,[max(5,n-1),4,3][Q[0]]/[.9,.6,.4][Q[0]]-.01,closed=closed,cap=cap)
def near(*p): return list(p) if Q[0]==0 else []
def mid(*p): return list(p) if Q[0]<2 else []
def sweep(path,prof,m):
    """Profile (sideways x, outwards o) carried along an open path of (z, y) points; o grows away from the wheel."""
    P=np.array(path,float);T=unit(np.gradient(P,axis=0));O=np.stack([T[:,1],-T[:,0]],1);O*=np.sign((O[len(P)//2]@[0,1]) or 1);k=len(P);n=len(prof)
    v=np.array([[x,P[i,1]+O[i,1]*o,P[i,0]+O[i,0]*o] for i in range(k) for x,o in prof]);f=[]
    for i in range(k-1):
        for j in range(n-1): a=i*n+j;f+=[(a,a+1,a+n+1),(a,a+n+1,a+n)]
    f=np.array(f);t=(k//2)*(n-1)*2;a=np.cross(v[f[t,1]]-v[f[t,0]],v[f[t,2]]-v[f[t,0]]) # the strip on top must look up
    return part(v,f if a[1]>0 else f[:,::-1],m)
# ---- shells
BX=lambda y: .775-.035*np.clip((.74-y)/.24,0,1)**1.6-.030*np.clip((y-.86)/.24,0,1)**1.5
side=lambda q: np.stack([BX(q[...,1])+0*q[...,0],q[...,1],q[...,0]],-1)
HW=lambda z: .600-.060*np.clip((z-.68)/1.30,0,1.1)
HY=lambda x,z: 1.125-.150*np.clip((z-.68)/1.30,0,1.1)**1.35-.022*(np.abs(x)/.55)**3+.030*np.clip((.235-np.abs(x))/.035,0,1)*np.clip((1.74-z)/.10,0,1)
hood=lambda q: np.stack([q[...,1],HY(q[...,1],q[...,0]),q[...,0]],-1)
def tub():
    o=[];sp=lambda P,**k: plate(np.array(P,float),side,PAINT,flip=True,r=.006,**k)
    # front pillar, sill, rear pillar around the opening; door with its own gap
    o.append(sp([(.515,.545),(.668,.545),(.668,1.105),(.60,1.115),(.515,1.075)],h=.12,grid=.2));o.append(plate(np.array([(-.675,.44),(.668,.44),(.668,.533),(-.675,.533)]),side,PLAST,flip=True,r=.008,h=.25,grid=.3))
    o.append(sp([(-.675,.545),(-.415,.545),(-.415,1.045),(-.47,1.10),(-.675,1.10)],h=.12,grid=.2))
    D=rp([(-.403,.545,.05),(.503,.545,.05),(.503,1.060,.03),(.36,.985,.08),(-.27,.965,.08),(-.403,1.030,.03)]);o.append(plate(D,side,PAINT,flip=True,h=.10,grid=.17,r=.007,d=.03,back=Q[0]<2))
    if Q[0]<2:
        o.append(plate(rp([(-.30,.62,.04),(.40,.62,.04),(.40,.84,.04),(-.30,.80,.04)]),lambda q: side(q)+[.010,0,0],PAINT,flip=True,h=.14,grid=.3,r=.010,d=.010))
        o.append(pipe(bend([(.750,1.03,.455),(.765,1.125,.36),(.765,1.105,-.24),(.750,1.00,-.35)],.07),.017,CAGE,7))
        o+=[cbox((.785,.905,-.315),(.020,.030,.115),PLAST,.006),cbox((.775,.86,-.315),(.012,.07,.13),DARK,.0)]
        if Q[0]==0:
          for y in(.66,.93): o.append(pipe([(.786,y-.04,.512),(.786,y+.04,.512)],.013,STEEL,7,cap=True))
    o+=near(cbox((.735,.80,.05),(.030,.30,.62),SEAT,.012,skip=[(0,1)]))
    # step bar
    o.append(pipe(bend([(.62,.46,.72),(.86,.40,.60),(.86,.40,-.62),(.62,.46,-.74)],.08),.030,STEEL,8));o+=near(cbox((.82,.432,.03),(.115,.010,.80),PLATE,0));o+=near(*[pipe([(.86,.40,z),(.50,.46,z)],.018,STEEL,6) for z in(-.40,.42)])
    # mirror on an arm from the cage
    o+=mid(pipe(bend([(.655,1.17,.545),(.80,1.20,.56),(.865,1.23,.545)],.03),.010,CAGE,6),cbox((.905,1.265,.535),(.155,.115,.05),PLAST,.016,rot('y',10)),cbox((.899,1.265,.507),(.135,.095,.006),M((.75,.76,.78),.06,1,0,1,3),0,rot('y',10),skip=[(2,1)]))
    # flares: flat tops, cut corners
    pr=[(.56,-.012),(.905,.0),(.942,-.014),(.950,-.040),(.944,-.078),(.915,-.082),(.905,-.050),(.60,-.045)]
    pr=[pr,[pr[i] for i in(0,1,3,4,6)],[pr[i] for i in(0,2,4)]][Q[0]]
    b=lambda P,r: bend([(z,y,0) for z,y in P],r)[:,:2];F=b([(.70,.55),(.80,.94),(.985,1.075),(1.64,1.055),(1.885,.915),(1.985,.70)],.10);o.append(sweep(F,pr,PAINT));R=b([(-2.02,.68),(-1.93,.93),(-1.70,1.055),(-1.02,1.065),(-.80,.92),(-.705,.55)],.10);o.append(sweep(R,pr,PAINT))
    o+=near(*[lathe([(0,.010),(.009,.008),(.011,0)],STEEL,6,'x',(.944,y,z)) for z,y in((.80,.86),(1.02,1.02),(1.32,1.02),(1.62,1.01),(1.87,.85),(-.80,.85),(-1.02,1.015),(-1.36,1.015),(-1.70,1.005),(-1.92,.86))])
    # inner arches: caked liners that hide the frame, seen from both sides
    for z0 in(ZF,ZR):
        a=np.linspace(np.deg2rad(195),np.deg2rad(-15),[12,8,6][Q[0]]);k=len(a);c=np.stack([.47+.55*np.sin(a),z0+.60*np.cos(a)],1);v=np.concatenate([np.stack([np.full(k,x),c[:,0],c[:,1]],1) for x in(.90,.50)]+[[[.50,.45,z0]]]);j=np.arange(k-1);f=np.concatenate([np.stack([j,j+k,j+k+1],1),np.stack([j,j+k+1,j+1],1),np.stack([j+k,np.full(k-1,2*k),j+k+1],1)]);o.append(part(v,np.concatenate([f,f[:,::-1]]) if Q[0]<2 else f[:,::-1],MUD))
    # nose flank between bonnet and flare
    zs=[.68,1.0,1.4,1.7,1.985];P=[(z,.60) for z in zs[::-1]]+[(z,HY(HW(z),z)-.014) for z in zs];o.append(plate(np.array(P),lambda q: np.stack([HW(q[...,0])+.004,q[...,1],q[...,0]],-1),PAINT,flip=True,h=.25,grid=.4,r=.006));o+=near(*[cbox((HW(z)+.008,HY(HW(z),z)-.075,z),(.010,.018,.085),DARK,0,rot('x',4)) for z in(.90,1.01,1.12)])
    # bed: outer skin above the flare, inner wall, rail with tie-down eyes, corner with the rear lamp
    P=[(-2.045,.70),(-1.955,.70),(-1.93,.93),(-1.70,1.045),(-1.02,1.055),(-.80,.91),(-.75,.70),(-.705,.60),(-.690,.60),(-.690,1.165),(-2.045,1.165)];o.append(plate(np.array(P),lambda q: np.stack([np.full(q.shape[:-1],.735),q[...,1],q[...,0]],-1),PAINT,flip=True,h=.22,grid=.35,r=.006));o.append(cbox((.625,.955,-1.365),(.016,.42,1.33),PLATE,0,skip=[(0,1),(1,-1),(1,1)]));o.append(cbox((.680,1.176,-1.367),(.135,.026,1.365),PLAST,.008))
    o+=near(*[pipe(np.array([(.680,1.188+.030*np.sin(t),z+.034*np.cos(t)) for t in np.linspace(0,np.pi,6)]),.007,STEEL,5) for z in(-.86,-1.36,-1.86)])
    o+=[cbox((.690,.98,-2.052),(.085,.30,.030),PLAST,.008),cbox((.690,1.045,-2.066),(.060,.145,.022),fit(RED,0,1),.006),cbox((.690,.900,-2.066),(.060,.075,.022),fit(AMB,0,1),.006)]
    o+=mid(cbox((.915,.985,1.905),(.060,.050,.020),fit(AMB,0,1),.004,rot('x',-32)),cbox((.76,.555,-1.99),(.24,.30,.012),RUB,0,rot('x',-7)))
    return o
def middle():
    o=[]
    zs=[.692,.95,1.25,1.55,1.80,1.985];P=[(z,HW(z)) for z in zs]+[(z,-HW(z)) for z in zs[::-1]];xs=[-.40,-.268,-.236,-.202,0,.202,.236,.268,.40];o.append(plate(np.array(P),hood,PAINT,h=.20,r=.007,d=.03,us=np.array([.82,1.05,1.28,1.50,1.66,1.75,1.88]),vs=np.array(xs)))
    o+=mid(cbox((0,1.108,.645),(1.22,.030,.085),PLAST,.006))
    o+=near(*[cbox((x,HY(x,z)+.004,z),(.10,.012,.022),DARK,0,rot('x',4)) for x in(-.12,0,.12) for z in(1.37,1.44)],*[cbox((s*.50,HY(.5,1.90)+.012,1.90),(.035,.018,.075),RUB,.005) for s in(-1,1)])
    # face: dark mask with two lamps a side, wire grille and the name
    o.append(plate(rp([(-.545,.655,.05),(.545,.655,.05),(.535,.955,.03),(-.535,.955,.03)]),lambda q: np.stack([q[...,0],q[...,1],1.988-.05*(q[...,0]/.55)**2],-1),PLAST,h=.25,grid=.4,r=.012,d=.05))
    for s in(-1,1):
        for y in(.755,.860): o.append(cbox((s*.418,y,1.968),(.185,.082,.040),fit(LAMP,0,1),.008,rot('y',s*4)))
    o.append(cbox((0,.768,1.985),(.56,.150,.014),MESH,0,skip=[(2,-1)]));o.append(cbox((0,.892,1.984),(.34,.066,.018),fit(SIGN,0,1,(.02,.04,.98,.44)),.004 if Q[0]<1 else 0));o+=near(cbox((0,.850,1.990),(.58,.014,.020),STEEL,.003),cbox((0,.688,1.992),(.58,.014,.020),STEEL,.003))
    # bumper of bent tube, skid plate, tow eyes
    o+=[pipe(bend([(-.80,.62,1.80),(-.66,.56,2.045),(.66,.56,2.045),(.80,.62,1.80)],.10),.036,STEEL,9),cbox((0,.50,1.955),(.92,.012,.36),ALU,0,rot('x',30))]
    o+=mid(pipe(bend([(-.52,.56,2.045),(-.40,.735,2.075),(.40,.735,2.075),(.52,.56,2.045)],.07),.022,STEEL,7),pipe([(-.30,.56,2.04),(-.30,.735,2.07)],.016,STEEL,6),pipe([(.30,.56,2.04),(.30,.735,2.07)],.016,STEEL,6),cbox((0,.645,2.075),(.30,.085,.008),fit(SIGN,0,1,(.02,.54,.98,.98)),0))
    o+=near(*[pipe(np.array([(s*.44+.036*np.cos(t),.535,2.085+.046*np.sin(t)) for t in np.linspace(-.5,np.pi+.5,8)]),.011,RED2,6) for s in(-1,1)])
    # windscreen frame leaning back, low glass
    W=lambda x,t: np.array([x*(1-.10*t),1.105+.44*t,.600-.30*t]);o.append(pipe(bend([W(-.655,0),W(-.655,1),W(.655,1),W(.655,0)],.06),.018,PLAST,7))
    if Q[0]<2: o.append(part([W(x,t) for x,t in((-.64,.0),(.64,.0),(.64,.97),(-.64,.97))],[(0,1,2),(0,2,3)],GLASS));o+=near(*[pipe([W(x,.03)+[0,.0,.028],W(x+.36,.30)+[0,.0,.020]],.006,PLAST,5) for x in(-.42,.06)])
    # cage
    for s in(-1,1):
        o.append(pipe(bend([(s*.705,.60,.655),(s*.690,1.12,.630),(s*.600,1.795,.215),(s*.585,1.835,-.56)],.10),.025,CAGE,8));o.append(pipe([(s*.590,1.815,-.60),(s*.675,1.17,-1.62)],.022,CAGE,7));o+=mid(pipe([(s*.655,1.36,-.585),(s*.675,1.165,-1.05)],.018,CAGE,6))
        o+=near(cbox((s*.680,1.192,-1.63),(.075,.014,.11),STEEL,0),cbox((s*.602,1.815,-.50),(.060,.055,.17),RUB,.012),cbox((s*.640,1.55,.375),(.050,.055,.20),RUB,.012,rot('x',33)))
    o.append(pipe(bend([(-.725,.60,-.565),(-.690,1.12,-.575),(-.590,1.835,-.585),(.590,1.835,-.585),(.690,1.12,-.575),(.725,.60,-.565)],.11),.027,CAGE,8));o.append(pipe([(-.605,1.79,.225),(.605,1.79,.225)],.023,CAGE,7));o+=mid(pipe([(-.605,1.75,-.595),(.665,1.16,-.585)],.019,CAGE,6),pipe([(.605,1.75,-.600),(-.665,1.16,-.590)],.019,CAGE,6),pipe([(-.67,1.23,-.58),(.67,1.23,-.58)],.018,CAGE,6))
    o+=[cbox((0,1.845,.250),(.92,.062,.055),PLAST,.012)]+mid(*[cbox((x,1.845,.279),(.205,.046,.010),fit(LAMP,0,1),0,skip=[(2,-1)]) for x in(-.33,-.11,.11,.33)])
    # tail: gate with pressed name, hinges, bumper, plate
    o.append(plate(rp([(-.632,.700,.02),(.632,.700,.02),(.632,1.155,.02),(-.632,1.155,.02)]),lambda q: np.stack([q[...,0],q[...,1],np.full(q.shape[:-1],-2.050)],-1),PAINT,flip=True,h=.4,grid=.5,r=.009,d=.03,back=Q[0]<2));o.append(cbox((0,.955,-2.056),(.80,.200,.014),fit(BADGE,0,1,(.98,.02,.02,.47)),.004 if Q[0]<1 else 0))
    o+=near(*[cbox((s*.52,.722,-2.062),(.10,.045,.026),STEEL,.005) for s in(-1,1)],cbox((0,1.115,-2.066),(.17,.032,.026),PLAST,.008),cbox((-.30,.755,-2.058),(.27,.075,.010),fit(SIGN,0,1,(.98,.54,.02,.98)),0))
    o+=[pipe(bend([(-.82,.62,-1.86),(-.70,.575,-2.075),(.70,.575,-2.075),(.82,.62,-1.86)],.09),.034,STEEL,8)]+mid(cbox((0,.565,-2.07),(.10,.09,.09),STEEL,.012),pipe([(.40,.50,-1.2),(.44,.50,-2.02),(.46,.485,-2.09)],.030,ALU,7,cap=True))
    # bed floor, cab floor and wall, frame
    o+=[cbox((0,.735,-1.365),(1.25,.018,1.34),PLATE,0,skip=[(0,1),(0,-1)]),cbox((0,.90,-.672),(1.40,.46,.018),PAINT,0),cbox((0,.545,-.02),(1.46,.022,1.32),PLATE,0),cbox((0,.80,.665),(1.18,.55,.018),PLAST,0)]
    o+=[cbox((s*.345,.49,.0),(.085,.13,3.80),STEEL,0) for s in(-1,1)]+[cbox((0,.60,1.30),(.62,.36,1.00),DARK,0),cbox((0,.62,-1.36),(.95,.18,1.25),DARK,0)]+mid(cbox((0,.43,.15),(.36,.16,.62),ALU,.02),cbox((0,.49,1.72),(.70,.07,.07),STEEL,0),cbox((0,.49,-.85),(.70,.07,.07),STEEL,0),pipe([(0,.43,-.15),(0,.43,-1.25)],.032,STEEL,7),cbox((.26,.42,-.55),(.18,.16,.50),ALU,.03))
    return o
def cabin():
    """Seats, dash, controls. The driver sits on the right; all of it 5 cm lower than in the closed car."""
    if Q[0]==2: return [cbox((x,.93,-.38),(.44,.55,.20),SEAT,0) for x in(-.36,.36)]+[cbox((0,.98,.53),(1.30,.22,.20),PLAST,0)]
    prof=[(.44,.80),(.36,.93),(.355,1.035),(.42,1.085),(.63,1.105)];n=len(prof);v=np.array([(x,y,z) for x in(-.655,.655) for z,y in prof]);f=[]
    for i in range(n-1): f+=[(i,i+1,i+1+n),(i,i+1+n,i+n)]
    f=np.array(f);c=np.cross(v[f[2,1]]-v[f[2,0]],v[f[2,2]]-v[f[2,0]]);o=[part(v,f if c[2]<0 else f[:,::-1],PLAST)]
    o+=[cbox((-.36,1.070,.345),(.30,.125,.055),PLAST,.014,rot('x',14)),cbox((-.36,1.073,.314),(.255,.100,.006),fit(DASH,0,1,(.98,.02,.02,.54)),0,rot('x',14)),cbox((0,.985,.352),(.23,.110,.012),fit(DASH,0,1,(.98,.56,.02,.97)),0),cbox((0,.70,.03),(.17,.27,.92),PLAST,.03)]
    o+=near(*[lathe([(.016,0),(.014,.010),(0,.012)],STEEL,7,'y',(x,.905,.36)) for x in(-.08,-.03,.03,.08)],cbox((.36,1.00,.352),(.36,.085,.02),PLAST,.01),pipe([(.20,1.075,.375),(.52,1.075,.375)],.011,CAGE,6),pipe([(0,.83,.17),(.0,.975,.135)],.009,STEEL,6),cbox((0,.985,.133),(.045,.055,.045),PLAST,.016),pipe([(.06,.83,-.05),(.06,.90,-.24)],.012,STEEL,6),pipe([(-.10,.62,-.42),(-.10,.88,-.42)],.045,RED2,9,cap=True),pipe([(-.10,.88,-.42),(-.10,.93,-.42)],.018,PLAST,7,cap=True))
    for x in(-.36,.36):
        o+=[cbox((x,.65,-.20),(.42,.15,.46),STEEL,.0),cbox((x,.755,-.18),(.36,.10,.50),SEAT2,.03),cbox((x,1.025,-.44),(.36,.62,.10),SEAT2,.03,rot('x',-14)),cbox((x,1.38,-.545),(.25,.16,.07),SEAT,.03,rot('x',-10))]
        for s in(-1,1):
            o+=[cbox((x+s*.205,.765,-.18),(.075,.13,.48),SEAT,.028),cbox((x+s*.200,1.015,-.395),(.070,.50,.13),SEAT,.028,rot('x',-14))]
            if x>0: o+=near(cbox((x+s*.075,1.035,-.378),(.045,.56,.008),BELT,0,rot('x',-14)))
        if x>0: o+=near(cbox((x,.84,-.25),(.40,.045,.008),BELT,0,rot('x',60)),cbox((x,.86,-.28),(.055,.055,.02),STEEL,.006,rot('x',60)))
    o+=near(*[cbox((-.36+x,.63,.30),(.055,.08,.012),RUB,0,rot('x',-28)) for x in(-.13,.0,.11)])
    return o
def cargo():
    o=[cbox((-.27,.895,-1.77),(.54,.285,.36),WOOD,.006),cbox((-.27,1.05,-1.77),(.57,.030,.39),WOOD,.004)]
    if Q[0]<2: o+=[pipe(np.array([(-.27+q,.90+y,-1.77+z) for y,z in((-.13,-.195),(.172,-.205),(.172,.205),(-.13,.195))]),.010,ROPE,5) for q in(-.15,.15)]
    for x in(-.525,-.345):
        o.append(cbox((x,.945,-1.03),(.150,.385,.300),fit(CAN,2,1),.030));o+=near(pipe(bend([(x,1.135,-1.12),(x,1.180,-1.10),(x,1.180,-.98),(x,1.135,-.96)],.02),.011,CAN,6),lathe([(.026,-.02),(.026,.03),(0,.034)],STEEL,8,'y',(x,1.145,-.915)))
    o+=mid(cbox((-.435,1.02,-1.03),(.345,.035,.315),BELT,.0))
    o.append(tube(np.array([(.05,.845,-1.80),(.33,.855,-1.80),(.60,.845,-1.80)]),.105,CANVAS,[11,10,10][Q[0]]));o+=near(*[pipe(np.array([(x,.85+.109*np.cos(t),-1.80+.109*np.sin(t)) for t in np.linspace(0,2*np.pi,10,endpoint=False)]),(.010,.010),ROPE,4,closed=True) for x in(.17,.48)]);o+=mid(cbox((.33,1.010,-1.80),(.46,.10,.26),CANVAS,.03))
    return o
def wheel(spare=False):
    """Centre on the origin, outside towards +X."""
    R,W,r=TR,.290,.215;s=W/2;q=Q[0];o=[];n=[24,14,8][q]
    ring=lambda P,m,k=n: lathe(P,m,k/[1,.6,.3][q]+.01)
    if q==2: return [ring([(r,-s),(R,-s+.03),(R,s-.03),(r,s-.01)][::-1],RUB),ring([(r,s-.01),(.05,s-.06),(0,s-.05)][::-1],RIM)]
    c=R-.024 if q==0 else R-.012;o.append(ring(([(r+.002,-s+.02),(r+.06,-s-.004),(c-.055,-s+.0),(c-.012,-s+.030),(c,-s+.075),(c,s-.075),(c-.012,s-.030),(c-.055,s-.0),(r+.06,s+.004),(r+.002,s-.02)] if q==0 else [(r,-s+.02),(c-.05,-s),(c,-s+.05),(c,s-.05),(c-.05,s),(r,s-.02)])[::-1],RUB))
    N=[16,10][q]
    for k in range(N):
        a=360/N*k;st=360/N
        for e in(-1,1):
            if q==0:
                # staggered centre blocks, shoulder blocks, and lugs on the sidewall
                b=cbox((0,0,0),(.074,.028,.100),RUB,0,rot('y',e*20),lambda v: v*np.where(v[:,1:2]>0,[.86,1,.84],[1,1,1]),skip=[(1,-1)]);o.append(move(move(b,(e*.042,R-.011,0)),R=rot('x',a+(.5*st if e>0 else 0))))
                b=cbox((0,0,0),(.062,.034,.072),RUB,0,rot('z',-e*13),lambda v: v*np.where(v[:,1:2]>0,[.90,1,.80],[1,1,1]),skip=[(1,-1)]);o.append(move(move(b,(e*.110,R-.016,0)),R=rot('x',a+(.5*st if e<0 else 0))))
                if k%2==0: b=cbox((0,0,0),(.016,.055,.040),RUB,0,skip=[(0,-e)]);o.append(move(move(b,(e*(s-.004),R-.075,0)),R=rot('x',a+(.5*st if e<0 else 0))))
            else: b=cbox((0,0,0),(.120,.022,.075),RUB,0,rot('y',e*14),skip=[(1,-1)]);o.append(move(move(b,(e*.068,R-.008,0)),R=rot('x',a+(.5*st if e>0 else 0))))
    o.append(ring(([(r-.006,s-.030),(r+.010,s-.004),(r+.004,s-.022),(r-.022,s-.050),(r-.026,-s+.03),(r+.006,-s+.012)] if q==0 else [(r+.010,s-.004),(r-.022,s-.05),(r-.022,-s+.03)])[::-1],RIM))
    # deep dish with seven split spokes, beadlock bolts, hub
    x0=s-.070
    if q==0:
        o.append(ring([(.085,x0-.055),(.088,x0-.012),(.070,x0+.004),(.040,x0+.012),(.034,x0+.034),(0,x0+.038)][::-1],RIM,14))
        for k in range(7):
            for t in(-1,1): b=cbox((x0-.030,.142,t*.021),(.030,.125,.021),RIM,0,rot('x',t*9),skip=[(1,1),(1,-1),(0,-1)]);b['v'][:,0]+=.028*np.clip((b['v'][:,1]-.10)/.10,0,1);o.append(move(b,R=rot('x',360/7*k)))
        for k in range(14): a=2*np.pi*k/14;o.append(cbox((s-.006,(r-.003)*np.cos(a),(r-.003)*np.sin(a)),(.012,.015,.015),ALU,0,rot('x',k*25.7),skip=[(0,-1)]))
        for k in range(5): a=2*np.pi*k/5;o.append(cbox((x0+.010,.055*np.cos(a),.055*np.sin(a)),(.016,.016,.016),STEEL,0,skip=[(0,-1)]))
    else: o.append(ring([(r-.02,x0),(.09,x0),(.04,x0+.02),(0,x0+.03)][::-1],RIM,14))
    if not spare: o+=[ring([(0,-.02),(.155,-.02),(.155,-.05)],ALU,14)]+near(cbox((-.02,.10,.10),(.06,.11,.06),RED2,.0,rot('x',45)))
    elif q==0: o.append(ring([(0,-.03),(r-.02,-.03)],DARK,12))
    return o
def axle(): return [pipe([(-.68,0,0),(.68,0,0)],.040,STEEL,8,cap=True),lathe([(0,-.12),(.075,-.09),(.130,-.02),(.115,.06),(.05,.12)],STEEL,12,'z',(.10,0,0))]+near(*[cbox((s*.40,.05,0),(.12,.03,.13),STEEL,0) for s in(-1,1)])
def spring():
    a=np.linspace(0,2*np.pi*4.5,28)
    if Q[0]: return [pipe([(0,0,0),(0,1.05,0)],.05,RED2,5)]
    return [tube(np.stack([.054*np.cos(a),.04+a/a[-1]*.90,.054*np.sin(a)],1),(.0095,.013),RED2,4,cap=False),pipe([(0,-.03,0),(0,.60,0)],.024,ALU,6),pipe([(0,.5,0),(0,1.05,0)],.011,STEEL,5)]
def steer():
    t=np.linspace(0,2*np.pi,[22,12][Q[0]],endpoint=False);o=[pipe(np.stack([.182*np.cos(t),.182*np.sin(t),0*t],1),(.016,.014),SEAT,7,closed=True),lathe([(0,-.024),(.040,-.020),(.046,0)],PLAST,10,'z')]
    for a in(0,180,270): c=np.deg2rad(a);o.append(cbox((.105*np.cos(c),.105*np.sin(c),.004),(.14,.034,.008),ALU,0,rot('z',a)))
    return o
def build(q):
    Q[0]=q;S=tub();S=flat(S+mirror(S)+middle()+cabin()+cargo());S=[p for p in S if np.ptp(p['v'],axis=0).max()>[0,.16,.45][q] or p['m'].tile in(9,10) and q<2];S=[p for p in S if q<2 or p['m'] not in(MUD,ALU) and not(p['m'] is STEEL and np.ptp(p['v'],axis=0)[2]>1)];Q[0]=min(2,q+1);sp=wheel(True);Q[0]=q;S+=flat(move(flat(sp),(.17,.905,-1.135),rot('x',7)@rot('z',90)))
    P=dict(body=[p for p in S if p['m'].kind!=8],body_glass=[p for p in S if p['m'].kind==8],wheel=wheel(),axle=axle(),spring=spring() if q<2 else [],steer=steer() if q<2 else []);return {k:flat(l) for k,l in P.items() if l}
# ---- packing
def join(L):
    """One mesh: corners with uv from a box projection (split where the side changes), colour, surface and tile."""
    V=[];F=[];C=[];D=[];n=0
    for p in L:
        m=p['m'];v,f=np.asarray(p['v']),np.asarray(p['f']);e=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]);ax=np.abs(e).argmax(1)
        if m.fit: ax[:]=0
        key=(f*3+ax[:,None]).ravel();u,inv=np.unique(key,return_inverse=True);i=u//3;a=u%3;w=v[i];k=len(u)
        if m.fit: x,y,r=m.fit;lo=v.min(0);hi=v.max(0);t=[(w[:,c]-lo[c])/max(hi[c]-lo[c],1e-6) for c in(x,y)];uv=np.stack([r[0]+t[0]*(r[2]-r[0]),r[1]+(1-t[1])*(r[3]-r[1])],1)
        else: uv=np.stack([np.where(a==2,w[:,0],w[:,2]) if m is not WOOD else np.where(a==0,w[:,2],w[:,0]),np.where(a==1,w[:,0] if m is not WOOD else w[:,2],-w[:,1])],1)/m.scale;uv-=np.stack([np.floor(uv[a==j].min(0)) if (a==j).any() else np.zeros(2) for j in range(3)])[a]
        V.append(w);F.append(inv.reshape(-1,3)+n);n+=k;C.append(np.concatenate([np.tile(m.col,(k,1)),np.full((k,1),m.tile),uv],1));D.append(np.tile([m.rough,m.metal,m.kind,1.],(k,1)))
    return dict(v=np.concatenate(V),f=np.concatenate(F),c=np.concatenate(C),d=np.concatenate(D))
if __name__=='__main__':
    from export import ao
    out=sys.argv[2];H={};B=[];off=0;quick='-q' in sys.argv
    for q in range(3):
        tot=0
        for n,L in build(q).items():
            m=join(L)
            if n!='body_glass' and not quick: m['d'][:,3]=np.clip(ao(m['v'],m['f'],.50 if n=='body' else .18),0,1)**.8
            v,N,c,d,f=shade(m,50);k=len(v);assert k<65536 and np.abs(c[:,4:]).max()<31;f=f.ravel();t=len(f)//3;tot+=t*{'wheel':4,'axle':2,'spring':4}.get(n,1);f=np.r_[f,[0]] if len(f)%2 else f
            b=np.round(np.c_[v/3,np.zeros(k)]*32767).astype('<i2').tobytes()+np.round(np.c_[N*127,np.zeros(k)]).astype('i1').tobytes()+np.c_[np.round(np.sqrt(np.clip(c[:,:3],0,1))*255),c[:,3]].astype('u1').tobytes()+np.round(np.c_[d[:,0]*255,d[:,1]*255,d[:,2]*10,d[:,3]*255]).astype('u1').tobytes()+np.round(c[:,4:]*1024).astype('<i2').tobytes()+f.astype('<u2').tobytes();b+=b'\0'*(-len(b)%4)
            H[f'{n}{q}']=[k,len(f),off,1];off+=len(b);B.append(b);print(n,q,k,t,flush=True)
        print('level',q,'drawn triangles',tot)
    j=json.dumps(H,separators=(',',':')).encode();j+=b' '*(-len(j)%4);open(out,'wb').write(b'KKM1'+struct.pack('<I',len(j))+j+b''.join(B));print(os.path.getsize(out))
