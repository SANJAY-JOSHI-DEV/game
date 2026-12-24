"""The open desert pickup "Dhool" of Kabza Kar: an own design. Low tub, tube doors, roll cage without a roof, swept wings, load bed. usage: buggy.py <assets/vehicles/dhool.bin> [-q]   File as in kit.py; the half doors are parts of their own that turn around HINGE."""
from kit import *
ZF,ZR,HX,TR=1.42,-1.36,.79,.43;HINGE=(.768,.505)
ss=lambda a,b,x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
BX=lambda y: .775-.035*np.clip((.74-y)/.24,0,1)**1.6-.026*np.clip((y-.86)/.24,0,1)**1.5+.010*(ss(.935,.950,y)-1)*ss(.60,.70,y)
side=lambda q: np.stack([BX(q[...,1])+0*q[...,0],q[...,1],q[...,0]],-1)
HW=lambda z: .600-.060*np.clip((z-.68)/1.30,0,1.1)
HY=lambda x,z: 1.120-.135*np.clip((z-.68)/1.30,0,1.1)**1.7-.030*(np.abs(x)/.55)**3+.026*ss(.285,.215,np.abs(x))*ss(1.86,1.60,z)*ss(.68,.84,z)-.030*np.clip((z-1.90)/.09,0,1)**2
hood=lambda q: np.stack([q[...,1],HY(q[...,1],q[...,0]),q[...,0]],-1)
R_=lambda P,r: bend([(z,y,0) for z,y in P],r)[:,:2]
LINES=[.62,.74,.84,.932,.945,.958]
def lay(z0,z1,n): return np.array([(z,y) for z in np.linspace(z0,z1,n if Q[0]==0 else 2) for y in(LINES if Q[0]==0 else [.75,.945])])
def tub():
    o=[];sp=lambda P,p=None,**k: plate(np.array(P,float),side,PAINT,flip=True,r=.006,seg=1,pts=p,**k)
    # pillar before the door, sill, pillar behind it
    o.append(sp([(.515,.545),(.668,.545),(.668,1.100),(.60,1.112),(.515,1.075)],np.array([(z,y) for z in(.56,.62) for y in LINES]),h=.12))
    o.append(plate(np.array([(-.675,.44),(.668,.44),(.668,.533),(-.675,.533)]),side,PLAST,flip=True,r=.010,h=.3,grid=.4,seg=1));o.append(sp([(-.675,.545),(-.415,.545),(-.415,1.045),(-.47,1.10),(-.675,1.10)],lay(-.63,-.47,3),h=.12));o.append(cbox((.725,.75,-.41),(.05,.42,.05),DARK,0));o.append(cbox((.725,.75,.51),(.05,.42,.05),DARK,0))
    o.append(pipe(bend([(.62,.46,.74),(.875,.405,.60),(.875,.405,-.60),(.62,.46,-.74)],.08),.031,POWDER,9));o+=mid(cbox((.80,.436,.0),(.145,.012,.92),PLATE,0))+near(*[pipe([(.875,.405,z),(.50,.47,z)],.018,POWDER,6) for z in(-.38,.40)])
    # swept wings: crowned top, wide rounded shoulder, rolled lip with a rubber edge; they narrow towards the ends
    pr=[(.55,-.050),(.62,-.014),(.72,.002),(.82,.0),(.882,-.018),(.922,-.052),(.940,-.098),(.936,-.112),(.920,-.108),(.900,-.066),(.80,-.030),(.60,-.055)];pr=[pr,[pr[i] for i in(0,1,3,5,7,9,11)],[pr[i] for i in(0,2,5,7)]][Q[0]]
    ff=R_([(.69,.545),(.735,.80),(.90,1.035),(1.24,1.095),(1.62,1.080),(1.90,.975),(2.015,.80),(2.030,.655)],.20);rr=R_([(-2.050,.655),(-2.015,.83),(-1.84,1.010),(-1.52,1.085),(-1.18,1.080),(-.90,1.00),(-.745,.80),(-.70,.545)],.20)
    wf=lambda t: (-.020*ss(.18,0,t)-.105*ss(.62,1.,t),-.0*t);wr=lambda t: (-.085*ss(.38,0,t)-.020*ss(.82,1,t),0)
    for P,wd in((ff,wf),(rr,wr)):
        if Q[0]==2: P=P[[i for i in range(len(P)) if i%2==0 or i==len(P)-1]]
        o.append(sweep(P,pr,PAINT,wd));o+=mid(sweep(P,[(.918,-.100),(.934,-.092),(.948,-.100),(.946,-.120),(.930,-.126)] if Q[0]==0 else [(.930,-.092),(.950,-.110)],SEAL,wd))
    # inner wings: dark liners that hide the frame
    for z0,a0,a1 in((ZF,196,26),(ZR,154,-16)):
        k=[11,7,5][Q[0]];a=np.linspace(np.deg2rad(a0),np.deg2rad(a1),k);c=np.stack([.45+.555*np.sin(a),z0+.575*np.cos(a)],1);v=np.concatenate([np.stack([np.full(k,x),c[:,0],c[:,1]],1) for x in(.86,.52)]+[[[.52,.45,z0]]]);j=np.arange(k-1);f=np.concatenate([np.stack([j,j+k,j+k+1],1),np.stack([j,j+k+1,j+1],1),np.stack([j+k,np.full(k-1,2*k),j+k+1],1)]);o.append(part(v,np.concatenate([f,f[:,::-1]]),MUD))
    # flank between bonnet and wing with a vent
    zs=[.68,1.0,1.4,1.7,1.93];P=[(z,.60) for z in zs[::-1]]+[(z,HY(HW(z),z)-.014) for z in zs];o.append(plate(np.array(P),lambda q: np.stack([HW(q[...,0])+.004,q[...,1],q[...,0]],-1),PAINT,flip=True,h=.25,grid=.4,r=.006,seg=1))
    # bed: skin above the wing, ribbed inner wall, rail with tie-down eyes, tail lamps
    P=[(-2.045,.70),(-2.0,.84),(-1.84,1.0),(-1.52,1.07),(-1.18,1.065),(-.90,.985),(-.75,.78),(-.715,.60),(-.690,.60),(-.690,1.165),(-2.045,1.165)];o.append(plate(np.array(P),lambda q: np.stack([np.full(q.shape[:-1],.735)-.006*ss(1.095,1.105,q[...,1])*ss(1.150,1.140,q[...,1]),q[...,1],q[...,0]],-1),PAINT,flip=True,h=.2,r=.006,seg=1,pts=[(z,y) for z in np.linspace(-2.0,-.75,6) for y in(1.092,1.108,1.137,1.152)] if Q[0]==0 else [(-1.4,1.12)]))
    o.append(cbox((.625,.955,-1.365),(.016,.42,1.33),PLATE,0,skip=[(0,1),(1,-1),(1,1)]));o+=near(*[cbox((.612,.955,z),(.022,.40,.055),PAINT,.006) for z in(-.86,-1.20,-1.54,-1.88)]);o.append(cbox((.680,1.176,-1.367),(.140,.026,1.365),PLAST,.010))
    o+=near(*[pipe(np.array([(.680,1.188+.030*np.sin(t),z+.034*np.cos(t)) for t in np.linspace(0,np.pi,7)]),.007,CHROME,5) for z in(-.86,-1.36,-1.86)],*[turn([(0,.004),(.007,.003),(.009,0)],STEEL,6,'y',(.680,1.189,z)) for z in(-.74,-1.10,-1.62,-2.0)])
    o+=[cbox((.690,.985,-2.054),(.092,.315,.034),PLAST,.010)]+[cbox((.690,y,-2.070),(.066,h,.020),fit(m,0,1),.006) for y,h,m in((1.050,.130,RED),(.932,.066,AMB),(.868,.042,BACK))]+near(*[pipe([(.690+s*.052,.84,-2.082),(.690+s*.052,1.13,-2.082)],.006,POWDER,5) for s in(-1,1)],turn([(.024,0),(.026,-.004),(.026,-.010),(0,-.011)],RED,14,'z',(.690,1.050,-2.074)))
    # front corner: marker lamp on the wing; flap behind the rear wheel
    o+=mid(turn([(0,.016),(.022,.012),(.030,.0)],AMB,14,'z',(.735,.845,2.008)))+near(turn([(.028,.004),(.036,.004),(.038,-.012)],POWDER,14,'z',(.735,.845,2.008)));o+=mid(cbox((.775,.500,-2.035),(.235,.24,.012),RUB,0,rot('x',-7)))
    return o
def doorside():
    """The half door as it hangs in the car: skin with a pressed panel, tube on top, latch, hinges, pull strap inside, mirror on an arm."""
    D=rp([(-.403,.545,.05),(.503,.545,.05),(.503,1.060,.03),(.36,.985,.08),(-.27,.965,.08),(-.403,1.030,.03)]);o=[plate(D,side,PAINT,flip=True,h=.12,r=.006,d=.026,seg=1,back=Q[0]<2,pts=lay(-.35,.45,6))]
    if Q[0]==2: return o
    o.append(plate(rp([(-.31,.605,.04),(.42,.605,.04),(.42,.85,.04),(-.31,.81,.04)]),lambda q: side(q)+[.008,0,0],PAINT,flip=True,h=.2,grid=.4,r=.010,d=.010,seg=1));o.append(pipe(bend([(.750,1.03,.455),(.765,1.125,.36),(.765,1.105,-.24),(.750,1.00,-.35)],.07),.0175,POWDER,8))
    o+=[cbox((.785,.895,-.315),(.018,.028,.125),POWDER,.006),cbox((.772,.86,-.315),(.010,.085,.15),DARK,0)]+near(*[p for y in(.65,.93) for p in(pipe([(.783,y-.04,.512),(.783,y+.04,.512)],.0125,POWDER,8,cap=True),cbox((.778,y,.465),(.012,.048,.085),PAINT,.004))])+bolts([(.784,y+d,.445) for y in(.65,.93) for d in(-.014,.014)],r=.007)
    o+=near(plate(rp([(-.33,.60,.04),(.43,.60,.04),(.43,.94,.04),(-.33,.92,.04)]),lambda q: np.stack([.728+0*q[...,0],q[...,1],q[...,0]],-1),SEAT,h=.3,grid=.5,r=.010,d=.012,seg=1),strap([(.722,.88,.22),(.700,.865,.10),(.700,.860,.0),(.722,.87,-.12)],.035,BELT,(0,1,0)))
    o+=mid(pipe(bend([(.745,1.09,.44),(.80,1.20,.50),(.865,1.235,.505)],.05),.0105,POWDER,7),cbox((.912,1.270,.500),(.165,.120,.050),POWDER,.018,rot('y',10),lambda v: v*np.where(v[:,2:3]>0,[.86,.84,1],[1,1,1])),cbox((.907,1.270,.4735),(.145,.100,.004),fit(MIRROR,0,1),0,rot('y',10),skip=[(2,1)]))
    return o
def middle():
    o=[];zs=[.692,.95,1.25,1.55,1.80,1.93];P=[(z,HW(z)) for z in zs]+[(1.975,x) for x in(.40,.2,-.2,-.40)]+[(z,-HW(z)) for z in zs[::-1]];xs=[(0,.12,.205,.232,.262,.292,.40,.49),(0,.21,.29,.45),(0,.25)][Q[0]];zz=[(.76,.84,1.0,1.2,1.4,1.55,1.66,1.76,1.85,1.91),(.84,1.3,1.7,1.88),(1.4,)][Q[0]];o.append(plate(np.array(P),hood,PAINT,h=.16,r=.007,d=.03,seg=1,pts=[(z,s*x) for z in zz for x in xs for s in({1,-1} if x else {1})]))
    o+=mid(cbox((0,1.105,.645),(1.22,.030,.085),PLAST,.006))+near(*[cbox((x,1.121,.648),(.085,.004,.045),DARK,0) for x in np.arange(-.5,.51,.10)])
    # air slots, rubber hold-downs
    o+=near(*[p for x in(-.10,.10) for z in np.arange(1.06,1.34,.050) for p in(cbox((x,HY(x,z)+.003,z),(.135,.012,.018),PAINT,.004,rot('x',-20)),cbox((x,HY(x,z)-.0015,z+.020),(.135,.006,.022),DARK,0,rot('x',4)))],*[p for s in(-1,1) for z in(1.70,) for p in(cbox((s*.505,HY(.505,z)+.008,z),(.045,.018,.100),RUB,.006,rot('x',6)),cbox((s*.505,HY(.505,z)+.018,z+.02),(.030,.008,.030),CHROME,0,rot('x',6)))])
    # face: painted surround, deep opening, mesh, bars with the name, two round lamps a side
    F=lambda q: np.stack([q[...,0],q[...,1],1.985-.055*(q[...,0]/.55)**2-.045*np.clip((np.abs(q[...,0])-.44)/.11,0,1)**2+.014*np.clip((q[...,1]-.80)/.15,-1,1)-.030*np.clip((q[...,1]-.92)/.05,0,1)**2],-1);IN=lambda q: F(q)-[0,0,.055]
    H=rp([(-.500,.735,.060),(.500,.735,.060),(.500,.920,.050),(-.500,.920,.050)]);gt=[(x,HY(x,1.975)-.012) for x in np.linspace(.52,-.52,9)];o.append(plate(np.array([(-.545,.635),(.545,.635),(.548,.90)]+gt+[(-.548,.90)]),F,PAINT,h=.10,grid=.12,r=.012,d=.056,seg=1,holes=[H]));o.append(plate(np.array([(-.52,.70),(.52,.70),(.52,.93),(-.52,.93)]),IN,POWDER,h=.3,grid=.4,r=.002,d=.004,seg=0))
    o.append(plate(rp([(-.235,.748,.02),(.235,.748,.02),(.235,.907,.02),(-.235,.907,.02)]),lambda q: IN(q)+[0,0,.012],MESH,h=.3,grid=.4,r=.002,d=.004,seg=0));bar=lambda y,h,z: skin(lambda g: IN(np.stack([g[...,0],y+g[...,1]*h/2],-1))+np.stack([0*g[...,0],0*g[...,0],z-.020*np.abs(g[...,1])**3],-1),np.linspace(-.235,.235,5),(-1,-.85,.85,1),POWDER,(0,0,1))
    o+=[bar(.828,.052,.046)]+mid(bar(.772,.014,.036),bar(.884,.014,.036))+mid(word('DHOOL',.030,lambda u: (IN(np.array([u,.828]))+[0,0,.0475],(1,0,0),(0,1,0)),CHROME,.004,.22,.70))
    for s in(-1,1):
        for x,r in((.422,.067),(.292,.050)): c=IN(np.array([s*x,.828]));o+=headlamp(c+[0,0,.040],r,rot('y',s*3),CHROME if Q[0]==0 else POWDER)
    # bent tube bumper, winch, plate, folded skid plate
    o+=[pipe(bend([(-.78,.655,1.80),(-.66,.590,2.075),(.66,.590,2.075),(.78,.655,1.80)],.12),.037,POWDER,10)]+mid(pipe(bend([(-.50,.590,2.075),(-.40,.735,2.105),(.40,.735,2.105),(.50,.590,2.075)],.07),.022,POWDER,8),*[pipe([(s*.27,.59,2.07),(s*.27,.735,2.10)],.016,POWDER,6) for s in(-1,1)],winch((0,.640,2.015),.40),fairlead((0,.655,2.112)))+[cbox((s*.36,.575,1.95),(.07,.09,.26),POWDER,0) for s in(-1,1)]
    o+=near(shackle((-.44,.560,2.110)),shackle((.44,.560,2.110)))+mid(signplate((0,.7785 if 0 else .505,2.095) if 0 else (0,.685,2.020) if 0 else (.0,.520,2.092),rot('x',-10)))
    S=lambda q: np.stack([q[...,0],.545-.42*(2.04-q[...,1])+.010*ss(.022,.008,np.abs(np.abs(q[...,0])-.20))-.03*np.clip((np.abs(q[...,0])-.36)/.06,0,1)*0,q[...,1]],-1);hol=[np.stack([x+.024*np.cos(np.arange(8)*np.pi/4),z+.024*np.sin(np.arange(8)*np.pi/4)],1) for x in(-.30,-.10,.10,.30) for z in(1.93,1.80)] if Q[0]==0 else [];o.append(plate(rp([(-.38,1.62,.04),(.38,1.62,.04),(.42,2.045,.03),(-.42,2.045,.03)]),S,ALU,h=.16,r=.004,d=.012,seg=1,holes=hol,us=np.array([-.36,-.225,-.208,-.192,-.175,0,.175,.192,.208,.225,.36]),vs=np.linspace(1.68,2.0,4),back=Q[0]<2))
    # windscreen frame leaning back, low glass, wipers
    W=lambda x,t: np.array([x*(1-.10*t),1.105+.44*t,.600-.30*t]);o.append(pipe(bend([W(-.655,0),W(-.655,1),W(.655,1),W(.655,0)],.06),.019,POWDER,8))
    if Q[0]<2: o.append(part([W(x,t) for x,t in((-.64,.0),(.64,.0),(.64,.97),(-.64,.97))],[(0,1,2),(0,2,3)],GLASS));o+=near(*[p for x in(-.44,.06) for p in(pipe([W(x,-.02)+[0,.0,.030],W(x+.20,.13)+[0,.0,.034]],.0055,POWDER,5),pipe([W(x+.02,.055)+[0,0,.018],W(x+.40,.215)+[0,0,.018]],.0055,SEAL,5),turn([(0,.016),(.011,.014),(.013,0)],POWDER,8,'z',W(x,-.02)+[0,0,.026]))])
    # cage with padding, gussets and feet
    for s in(-1,1):
        o.append(pipe(bend([(s*.705,.60,.655),(s*.690,1.12,.630),(s*.600,1.795,.215),(s*.585,1.835,-.56)],.10),.025,POWDER,9));o.append(pipe([(s*.590,1.815,-.60),(s*.675,1.17,-1.62)],.0225,POWDER,8));o+=mid(pipe([(s*.655,1.36,-.585),(s*.675,1.165,-1.05)],.018,POWDER,6))
        o+=near(cbox((s*.680,1.194,-1.63),(.085,.014,.12),POWDER,.004),cbox((s*.602,1.815,-.50),(.060,.055,.17),SEAT,.014),cbox((s*.640,1.55,.375),(.052,.057,.22),SEAT,.014,rot('x',33)),part([(s*.600,1.79,.21),(s*.598,1.812,.08),(s*.618,1.69,.265)],[(0,1,2),(0,2,1)],POWDER),part([(s*.588,1.825,-.585),(s*.588,1.822,-.44),(s*.600,1.72,-.583)],[(0,1,2),(0,2,1)],POWDER),*bolts([(s*.680+a,1.200,-1.63+b) for a in(-.03,.03) for b in(-.045,.045)],'y',.007))
    o.append(pipe(bend([(-.725,.60,-.565),(-.690,1.12,-.575),(-.590,1.835,-.585),(.590,1.835,-.585),(.690,1.12,-.575),(.725,.60,-.565)],.11),.027,POWDER,9));o.append(pipe([(-.605,1.79,.225),(.605,1.79,.225)],.023,POWDER,8));o+=mid(pipe([(-.605,1.75,-.595),(.665,1.16,-.585)],.019,POWDER,7),pipe([(.605,1.75,-.600),(-.665,1.16,-.590)],.019,POWDER,7),pipe([(-.67,1.23,-.58),(.67,1.23,-.58)],.018,POWDER,6))
    o+=ledbar((0,1.853,.262),.98,8)
    # tail gate with a pressed field and the name, hinges, latch, bumper, plate
    TG=lambda q: np.stack([q[...,0],q[...,1],-2.050+.010*(ss(.735,.750,q[...,1])-ss(1.095,1.110,q[...,1]))*ss(.585,.570,np.abs(q[...,0]))],-1);o.append(plate(rp([(-.632,.700,.02),(.632,.700,.02),(.632,1.155,.02),(-.632,1.155,.02)]),TG,PAINT,flip=True,h=.2,r=.009,d=.03,seg=1,back=Q[0]<2,pts=[(x,y) for x in(-.608,-.588,-.567,-.28,0,.28,.567,.588,.608) for y in(.718,.733,.752,.92,1.092,1.112,1.135)] if Q[0]==0 else [(0,.9)]))
    o+=mid(word('DHOOL',.118,line((0,.945,-2.041),(-1,0,0),(0,1,0)),POWDER,.007,.26,.62))+near(*[p for s in(-1,1) for p in(cbox((s*.52,.722,-2.062),(.10,.045,.026),POWDER,.005),pipe([(s*.612,1.10,-2.060),(s*.612,1.135,-2.075)],.008,CHROME,5))],cbox((0,1.130,-2.058),(.20,.034,.026),POWDER,.008))
    o+=[pipe(bend([(-.80,.62,-1.88),(-.70,.565,-2.100),(.70,.565,-2.100),(.80,.62,-1.88)],.09),.036,POWDER,9)]+mid(cbox((0,.555,-2.10),(.085,.085,.10),STEEL,.010),signplate((-.36,.655,-2.066),rot('y',180)))+near(turn([(0,.030),(.022,.022),(.028,0),(.018,-.020),(.012,-.05)],CHROME,12,'y',(0,.635,-2.130)),*[move(p,(s*.42,.545,-2.130),rot('y',180)) for s in(-1,1) for p in shackle((0,0,0))])
    # bed floor, cab floor and wall, frame and drive line
    o+=[cbox((0,.735,-1.365),(1.25,.018,1.34),PLATE,0,skip=[(0,1),(0,-1)]),cbox((0,.90,-.672),(1.40,.46,.018),PAINT,0),cbox((0,.545,-.02),(1.46,.022,1.32),PLATE,0),cbox((0,.80,.665),(1.18,.55,.018),PLAST,0)]
    return o
def under():
    o=[cbox((s*.345,.49,-.02),(.085,.13,3.76),IRON,0) for s in(-1,1)]+[cbox((0,.62,1.28),(.62,.30,.96),DARK,0),cbox((0,.62,-1.36),(.95,.18,1.25),DARK,0)]
    if Q[0]==2: return o
    return o+[cbox((0,.44,.38),(.30,.22,.50),ALU,.035),cbox((.03,.43,-.04),(.36,.19,.26),ALU,.03),cbox((-.28,.44,-.62),(.32,.17,.55),IRON,.03),pipe(bend([(.20,.45,.9),(.25,.43,-.05),(.25,.43,-1.0),(.44,.56,-1.4),(.52,.50,-1.90),(.53,.490,-2.10)],.1),.028,ALU,8),turn([(0,.24),(.070,.23),(.074,.22),(.074,-.22),(.070,-.23),(0,-.24)],ALU,12,'z',(.25,.425,-.45))]+[cbox((0,.49,z),(.70,.075,.075),IRON,0) for z in(1.72,-.85,.72)]+near(pipe([(.10,.42,.12),(.10,.43,1.28)],.026,IRON,7),pipe([(.08,.42,-.16),(.10,.43,-1.22)],.026,IRON,7),turn([(0,-.004),(.028,-.004),(.030,0),(.030,.05)],CHROME,14,'z',(.53,.490,-2.125)),*[pipe([(s*.30,.46,z),(s*.44,.43,z2)],.018,IRON,6) for s in(-1,1) for z,z2 in((.62,1.32),(-.62,-1.26))])
def cabin():
    """The driver sits on the right; all of it 5 cm lower than in the closed car."""
    if Q[0]==2: return flat([seat(x,.655,-.19) for x in(-.36,.36)])+[cbox((0,.98,.53),(1.30,.22,.20),PLAST,0)]
    pr=np.array([(.63,1.108),(.50,1.106),(.40,1.092),(.365,1.068),(.360,1.030),(.385,.985),(.390,.920),(.430,.860),(.54,.800)]);o=[skin(lambda g: np.stack([g[...,0],np.interp(g[...,1],np.arange(9),pr[:,1]),np.interp(g[...,1],np.arange(9),pr[:,0])],-1),np.linspace(-.655,.655,3),np.arange(9),SEAT,(0,.3,-1)),cbox((0,.945,.380),(1.29,.016,.012),ALU,0)]
    TI=rot('y',180)@rot('x',-14);o+=[skin(lambda g: np.stack([-.36+.160*np.sin(g[...,0]),1.050+.088*np.sqrt(np.clip(np.cos(g[...,0]),0,1)),.312+.15*g[...,1]],-1),np.linspace(-np.pi/2,np.pi/2,11),(0,1),SEAT,(0,1,0),True),cbox((-.36,1.050,.354),(.32,.160,.016),POWDER,0,rot('x',14))]
    o+=dial((-.434,1.058,.344),.060,SPEED,TI)+dial((-.286,1.058,.344),.060,REVS,TI)+[cbox((0,.945,.368),(.28,.205,.050),POWDER,.016),cbox((0,.985,.342),(.200,.100,.006),fit(SCREEN,0,1,(.98,.02,.02,.98)),0)]
    o+=near(*[p for x in(-.075,-.025,.025,.075) for p in(cbox((x,.905,.343),(.022,.030,.010),PLAST,.003),pipe([(x,.905,.340),(x,.913,.318)],.005,CHROME,5))],*[p for x in(-.585,.585,.21) for p in([turn([(.042,-.002),(.044,-.012),(.036,-.012),(.034,.0)][::-1],CHROME,16,'z',(x,1.018,.366)),turn([(0,0),(.035,0)],DARK,12,'z',(x,1.018,.365))])],pipe(bend([(.27,1.075,.370),(.27,1.075,.318),(.56,1.075,.318),(.56,1.075,.370)],.025),.0115,POWDER,7),cbox((.40,.900,.384),(.34,.075,.014),SEAT,.005))
    o+=[cbox((0,.635,.02),(.18,.18,.90),PLATE,.02),cbox((0,.745,-.24),(.165,.09,.32),SEAT,.02)]+lever(0,.725,.20,.195,-.015)+lever(.052,.725,.09,.145,.01,HOOK)+near(pipe([(-.05,.75,.02),(-.05,.85,-.13)],.011,CHROME,6),pipe([(-.05,.845,-.12),(-.05,.875,-.175)],.014,SEAT,6,cap=True))
    # extinguisher between the seats
    o+=mid(pipe([(-.0,.62,-.47),(-.0,.90,-.47)],.045,HOOK,12,cap=True))+near(pipe([(-.0,.90,-.47),(-.0,.95,-.47)],.018,CHROME,7,cap=True),cbox((.0,.945,-.445),(.02,.014,.08),DARK,0),strap([(-.047,.80,-.46),(-.03,.80,-.424),(.03,.80,-.424),(.047,.80,-.46)],.03,DARK,(0,1,0)))
    o+=pedals(-.36,.655,.385)
    for x in(-.36,.36): o+=seat(x,.655,-.19)+belt(x,.655,-.19,m=HOOK)
    return o
def cargo():
    o=[cbox((-.27,.895,-1.77),(.54,.285,.36),WOOD,.006),cbox((-.27,1.05,-1.77),(.57,.030,.39),WOOD,.004)]+near(*[cbox((-.27+q,.895,-1.77+e*.186),(.05,.285,.014),WOOD,.003) for q in(-.22,.22) for e in(-1,1)])
    o+=mid(*[pipe(np.array([(-.27+q,.90+y,-1.77+z) for y,z in((-.13,-.200),(.172,-.205),(.172,.205),(-.13,.200))]),.010,ROPE,5) for q in(-.15,.15)])
    for x in(-.525,-.345): o.append(cbox((x,.945,-1.03),(.150,.385,.300),fit(CAN,2,1),.030));o+=near(*[pipe(bend([(x+d,1.135,-1.12),(x+d,1.180,-1.10),(x+d,1.180,-.98),(x+d,1.135,-.96)],.02),.007,CAN,5) for d in(-.028,.028)],turn([(0,.034),(.022,.034),(.026,.026),(.026,-.02)],POWDER,10,'y',(x,1.145,-.915)))
    o+=mid(cbox((-.435,1.02,-1.03),(.345,.035,.315),BELT,0));o.append(tube(np.array([(.05,.845,-1.80),(.08,.853,-1.80),(.33,.858,-1.80),(.57,.853,-1.80),(.60,.845,-1.80)]),.105,CANVAS,13));o+=near(*[tube(np.array([(x,.856+.108*np.cos(t),-1.80+.108*np.sin(t)) for t in np.linspace(0,2*np.pi,12,endpoint=False)]),(.016,.004),BELT,4,closed=True) for x in(.17,.48)])
    # two recovery boards strapped to the wall of the bed
    for k in(0,1): o+=[cbox((.585-k*.030,.985,-1.22),(.022,.30,.80),ORANGE,0)]
    o+=near(*[cbox((.541,y,z),(.012,.022,.14),ORANGE,0) for y in(.89,.95,1.01,1.07) for z in(-1.50,-1.31,-1.12,-.93)])
    return o
def build(q):
    Q[0]=q;S=tub();D=doorside();inner=flat(cabin())+flat(under());body=flat(S+mirror(S)+middle()+cargo()+inner);sp=flat(wheel(TR,.290,.215,1,True)) if q else flat(wheel(TR,.290,.215,1,True));body+=move(sp,(.17,.905,-1.135) if 0 else (.10,.915,-1.10),rot('x',7)@rot('z',90));body=flat(body);D=flat(D)
    big=lambda L: L if q==0 else [p for p in L if np.ptp(np.asarray(p['v']),axis=0).max()>[0,.055,.30][q] or p['m'].kind in(2,3)]
    body=big(body);D=big(D);DR=mirror(D);g=lambda L,k: [p for p in L if (p['m'].kind==8)==k];small=lambda p: np.ptp(np.asarray(p['v']),axis=0).max()<.16 or any(p is c for c in inner)
    if q==2: body+=D+DR;D=DR=[]
    P={'body':[p for p in g(body,0) if not small(p)],'trim':[p for p in g(body,0) if small(p)],'body_glass':g(body,1),'doorL':D,'doorR':DR,'wheel':wheel(TR,.290,.215,1),'axle':axle(HX),'spring':spring() if q<2 else [],'steer':handwheel(.182) if q<2 else []};return {k:flat(l) for k,l in P.items() if l}
if __name__=='__main__': export(build,sys.argv[1],HINGE,'-q' in sys.argv)
