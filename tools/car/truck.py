"""The off-road car of Kabza Kar: an own design, built panel by panel. usage: truck.py <work dir>  -> truck.npz (body, glass, wheel, axle, steer)"""
import sys,numpy as np
from hard import *
PAINT=Mat((1,1,1),.32,0,1);DARK=Mat((.012,.012,.013),.8);PLAST=Mat((.022,.022,.024),.72,0,7);STEEL=Mat((.045,.045,.048),.5,.6,7);ALU=Mat((.42,.42,.43),.38,1);CHROME=Mat((.75,.75,.76),.14,1);RUB=Mat((.014,.014,.015),.86,0,6);RIM=Mat((.05,.05,.055),.36,.85);SEAT=Mat((.05,.037,.028),.62,0,5);SEAT2=Mat((.16,.095,.055),.6,0,5);DASH=Mat((.02,.02,.022),.75,0,7);GLASS=Mat((.03,.04,.042),.05,0,8);RED=Mat((.55,.012,.01),.2,0,2);LAMP=Mat((.9,.9,.86),.12,0,3);AMB=Mat((.85,.28,.02),.22,0,4);CARPET=Mat((.018,.017,.016),.95);SHOCK=Mat((.55,.05,.03),.4,.1);CANVAS=Mat((.17,.15,.10),.92,0,5);YEL=Mat((.62,.40,.03),.5);ROPE=Mat((.30,.24,.15),.95);WOOD=Mat((.2,.12,.06),.8);GREEN=Mat((.07,.10,.045),.55,.2)
ZF,ZR,YW,TR,HX=1.33,-1.27,.41,.41,.765;K=.585;RS=.055;ARC=RS*np.pi/2
w=lambda z: .80-.05*np.clip((z-.66)/1.2,0,None)**2
hT=lambda z: 1.145-.055*np.clip((z-.66)/1.2,0,None)**1.7
def X(y): return -.018*((y-.82)/.32)**2
def low(q):
    z,t=q[...,0],q[...,1];yT=hT(z)-RS;y=np.where(t<0,yT+t*(yT-.50)/K,0);a=np.clip(t,0,ARC)/RS;x=w(z)+X(np.minimum(y,yT))*(t<0)+X(yT)*(t>=0)
    tx=w(z)+X(yT)-RS+RS*np.cos(a)-np.clip(t-ARC,0,None);ty=yT+RS*np.sin(a);cr=.032*np.clip(1-(np.abs(tx)/np.maximum(w(z)-RS,.1))**2,0,1);bulge=.016*np.clip(1-(np.abs(tx)/.40)**6,0,1)*np.clip((z-.8)/.1,0,1);nose=np.clip((z-1.70)/.14,0,1)**2*.03
    return np.stack([np.where(t<0,x,tx),np.where(t<0,y,ty+cr+bulge*(t>ARC)-nose*(t>0)),z],-1)
tI=lambda z,y: (y-(hT(z)-RS))/((hT(z)-RS)-.50)*K
tX=lambda z,x: ARC+w(z)+X(hT(z)-RS)-RS-x
door=lambda q: np.stack([.80+X(q[...,1]),q[...,1],q[...,0]],-1)
RG=.075;AG=RG*np.pi/2;Y0,Y1=1.16,1.805-RG
def gh(q):
    z,s=q[...,0],q[...,1];y=np.minimum(Y0+s,Y1);x=.788-.115*(y-Y0);h=Y1-Y0;t=s-h;xe=.788-.115*h;a=np.clip(t,0,AG)/RG;tx=xe-RG+RG*np.cos(a)-np.clip(t-AG,0,None);ty=Y1+RG*np.sin(a);cr=.035*np.clip(1-(np.abs(tx)/(xe-RG))**2,0,1);dr=.05*np.clip((z-.10)/.30,0,1)**2.2+.03*np.clip((-1.45-z)/.35,0,1)**2
    rib=.007*np.clip(1.6*np.cos(tx*2*np.pi/.17)-.55,0,1)*np.clip((.14-z)/.05,0,1)*np.clip((z+1.60)/.05,0,1)*(np.abs(tx)<.52)
    return np.stack([np.where(t<0,x,tx),np.where(t<0,y,ty+cr-dr+rib)-(t<0)*dr*np.clip((y-1.5)/.23,0,1),z],-1)
gT=lambda x: (Y1-Y0)+AG+(.788-.115*(Y1-Y0)-RG)-x
def arch(z0,R,a0,a1,n=22): a=np.linspace(np.deg2rad(a0),np.deg2rad(a1),n);return np.stack([z0+R*np.cos(a),YW+.02+R*np.sin(a)],1)
def side():
    o=[];AR=.505
    A=arch(ZF,AR,174,12);A=A[A[:,1]>.50];zt=np.linspace(1.80,.655,14);zs=np.linspace(.655,1.80,3)
    P=[(.655,tI(.655,.505))]+[(z,tI(z,y)) for z,y in A]+[(1.80,tI(1.80,.60))]+[(z,tX(z,.652)) for z in zt]
    o.append(plate(np.array(P),low,PAINT,flip=True,h=.055,grid=.09,r=.006))
    B=arch(ZR,AR,172,8);B=B[B[:,1]>.505];o.append(plate(np.array([(-1.80,.62)]+[tuple(b) for b in B]+[(-.435,.505),(-.435,1.150),(-1.80,1.150)]),door,PAINT,flip=True,h=.06,grid=.11,r=.006))
    o.append(plate(rp([(-.425,.505,.03),(.645,.505,.03),(.645,1.150,.02),(-.425,1.150,.02)]),door,PAINT,flip=True,h=.07,grid=.12,r=.006))
    o.append(plate(np.array([(-1.78,1.10),(.63,1.10),(.63,1.20),(-1.78,1.20)]),lambda q: door(q)*[0,1,1]+[.765,0,0],DARK,flip=True,h=.4,grid=.5,d=.004,r=.001));o.append(plate(np.array([(-.50,.55),(-.36,.55),(-.36,1.72),(-.50,1.72)]),lambda q: np.stack([np.where(q[...,1]<1.15,.77,.768-.115*(q[...,1]-Y0)),q[...,1],q[...,0]],-1),DARK,flip=True,h=.3,grid=.5,d=.004,r=.001))
    # pressed line along the door and a lower cladding strip
    o.append(plate(rp([(-.40,.525,.02),(.62,.525,.02),(.62,.60,.02),(-.40,.60,.02)]),lambda q: door(q)+[.012,0,0],PLAST,flip=True,r=.008,d=.018,h=.15))
    # greenhouse side
    zA=lambda y: .635-(y-Y0)*.47;top=gT(.585);yb=.008
    U=[(zA(Y0)+.022,yb),(zA(Y1)+.022,Y1-Y0)]+[(.335,(Y1-Y0)+.03),(.325,top),(-1.775,top),(-1.80,Y1-Y0),(-1.80,yb),(-.438,yb),(-.438,.548),(-.42,.566),(zA(1.75)-.05,.566),(zA(Y0)-.028,yb)]
    H=rp([(-1.66,.075,.05),(-.52,.075,.05),(-.52,.50,.05),(-1.66,.50,.05)]);o.append(plate(np.array(U),gh,PAINT,flip=True,h=.05,grid=.09,r=.006,holes=[H]));o.append(plate(inset(H if area(H)>0 else H[::-1],-.012),lambda q: gh(q)-[.012,0,0],GLASS,flip=True,r=.003,d=.004,h=.12))
    for zz in(-.90,-1.28): pass
    D=[(-.427,yb),(zA(Y0)-.036,yb),(zA(1.75)-.060,.553),(-.41,.553),(-.427,.54)];DH=rp([(-.372,.05,.04),(zA(Y0+.05)-.10,.05,.03),(zA(1.70)-.105,.505,.05),(-.372,.505,.05)]);o.append(plate(np.array(D),gh,PAINT,flip=True,h=.05,grid=.09,r=.006,holes=[DH]));o.append(plate(inset(DH if area(DH)>0 else DH[::-1],-.012),lambda q: gh(q)-[.010,0,0],GLASS,flip=True,r=.003,d=.004,h=.12))
    # black rubber around the windows
    for h_,e in((H,.003),(DH,.003)):
        L=fine(h_,.05);o.append(tube(gh(L)+[-.002,0,0],.0075,RUB,n=6,closed=True))
    # handle, hinges, lock, mirror, side step, fuel cap
    o+=[box((.806,1.045,-.33),(.022,.050,.15),PLAST,.01),box((.822,1.052,-.33),(.016,.022,.13),STEEL,.007)]
    for y in(.72,1.02): o+=[box((.812,y,.655),(.022,.055,.085),PAINT,.008),tube([(.822,y-.034,.655),(.822,y+.034,.655)],.010,STEEL,8)]
    o+=[tube(bend([(.80,1.13,.52),(.90,1.17,.53),(.93,1.20,.52)],.03),.011,PLAST,8),box((.975,1.275,.515),(.17,.215,.065),PLAST,.03,rot('y',8)),box((.972,1.275,.478),(.145,.185,.012),CHROME,.005,rot('y',8))]
    o.append(tube(bend([(.70,.46,.72),(.90,.43,.62),(.90,.43,-.60),(.70,.46,-.70)],.06),.030,STEEL,12));o.append(box((.83,.462,.0),(.13,.012,1.05),STEEL,.004))
    for z in np.arange(-.48,.5,.12): o.append(box((.83,.472,z),(.11,.010,.018),STEEL,.004))
    for z in(-.42,.42): o.append(tube([(.90,.43,z),(.55,.47,z)],.02,STEEL,8))
    o.append(lathe([(0,.012),(.05,.012),(.056,.006),(.056,-.01)],PLAST,22,'x',(.800,.98,-1.62)))
    # wheel-arch flares
    for z0,s in((ZF,1),(ZR,-1)):
        a=arch(z0,.507,196 if s<0 else 192,-14 if s>0 else -12,34);bx=lambda z,y: (low(np.array([z,tI(z,y)]))[0] if z>.66 else .80+X(y));C=[];
        for (z,y) in a: C.append((bx(min(z,1.80),max(y,.52)),y,z))
        C=np.array(C);q=np.linspace(np.deg2rad(192),np.deg2rad(-14),34);prof=[(-.012,-.012),(-.012,.095),(.004,.108),(.026,.104),(.040,.075),(.050,.02),(.052,-.012)];R=np.stack([0*q,np.sin(q),np.cos(q)],1);n=len(prof);v=np.concatenate([C+R*a_+np.array([1,0,0])*b_ for a_,b_ in prof]);k=len(C);f=[]
        for i in range(n-1): j=np.arange(k-1);f+=[np.stack([i*k+j,(i+1)*k+j,(i+1)*k+j+1],1),np.stack([i*k+j,(i+1)*k+j+1,i*k+j+1],1)]
        f=np.concatenate(f);p=part(v,f,PLAST);m=v[f].mean(1);nn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]);
        if (nn[:,0]).sum()<0: p['f']=f[:,::-1]
        o.append(p)
        for t in np.linspace(3,30,6).astype(int): o.append(lathe([(0,.008),(.007,.006),(.009,0)],STEEL,8,'x',C[t]+R[t]*.030+[.098,0,0]))
        # inner arch
        a=np.linspace(np.deg2rad(200),np.deg2rad(-20),20);v=np.concatenate([np.stack([np.full(20,x),YW+.02+.51*np.sin(a),z0+.51*np.cos(a)],1) for x in(.80,.40)]);j=np.arange(19);o.append(part(v,np.concatenate([np.stack([j,j+1,j+21],1),np.stack([j,j+21,j+20],1)]),DARK));o.append(part(np.concatenate([v[20:],[[.40,YW+.02,z0]]]),np.stack([j,j+1,np.full(19,20)],1)[:,::-1],DARK));o.append(part(np.concatenate([v[20:],[[.40,YW+.02,z0]]]),np.stack([j,j+1,np.full(19,20)],1),DARK))
    # rear lamps, tail corner
    o+=[plate(rp([(.655,.93,.02),(.755,.93,.02),(.755,1.13,.02),(.655,1.13,.02)]),lambda q: np.stack([q[...,0],q[...,1],np.full(q.shape[:-1],-1.853)],-1),PLAST,flip=True,r=.008,d=.03,h=.06),box((.705,1.075,-1.858),(.075,.075,.02),RED,.012),box((.705,.985,-1.858),(.075,.055,.02),AMB,.012)]
    o.append(box((.70,.44,-1.66),(.24,.30,.012),RUB,.005,rot('x',-6)))
    return o
def front():
    F=lambda q: np.stack([q[...,0],q[...,1],1.842-.045*(q[...,0]/.75)**2+0*q[...,1]],-1);o=[]
    circ=lambda x,y,r,n=28: np.stack([x+r*np.cos(np.arange(n)*2*np.pi/n),y+r*np.sin(np.arange(n)*2*np.pi/n)],1)
    slots=[rp([(x-.028,.80,.027),(x+.028,.80,.027),(x+.028,1.005,.027),(x-.028,1.005,.027)]) for x in np.arange(-3,3.1)*.098]
    gx=np.linspace(-.722,.722,21);gt=[(x,low(np.array([1.806,tX(1.806,abs(x)) if abs(x)<.69 else ARC*.62]))[1]-.012) for x in gx[::-1]];o.append(plate(np.array([(-.735,.705),(.735,.705),(.738,.98)]+gt+[(-.738,.98)]),F,PAINT,h=.05,grid=.06,r=.010,d=.04,holes=[circ(s*.535,.905,.103) for s in(-1,1)]+slots));o.append(box((0,.88,1.775),(1.40,.32,.02),DARK,.004))
    for i in range(5): o.append(box((0,.815+.043*i,1.80),(.66,.006,.012),STEEL,.002))
    for s in(-1,1):
        c=(s*.535,.905,1.80);o+=[lathe([(.103,.022),(.100,.034),(.092,.030),(.086,.005)],STEEL,32,'z',c),lathe([(.092,.004),(.07,-.022),(.03,-.04),(0,-.042)],CHROME,32,'z',c),lathe([(0,.030),(.05,.026),(.092,.010)][::-1],LAMP,32,'z',c),lathe([(.0,.041),(.022,.036),(.026,.022)][::-1],CHROME,16,'z',c)]
        o+=[box((s*.70,.905,1.80),(.045,.12,.03),AMB,.012)]
    # steel bumper with winch, shackles, fog lamps, hoop and skid plate
    o+=[box((0,.60,1.93),(1.02,.17,.16),STEEL,.018),box((.63,.61,1.885),(.30,.14,.15),STEEL,.018,rot('y',22)),box((-.63,.61,1.885),(.30,.14,.15),STEEL,.018,rot('y',-22)),box((0,.60,2.012),(.34,.09,.02),ALU,.008),box((0,.60,2.024),(.20,.026,.012),DARK,.004),tube([(-.07,.60,2.03),(0,.585,2.05),(.07,.60,2.03)],.012,SHOCK,8)]
    o+=[tube(bend([(-.36,.66,1.93),(-.32,.96,1.945),(.32,.96,1.945),(.36,.66,1.93)],.08),.024,STEEL,12)]
    for s in(-1,1): o+=[lathe([(.052,-.03),(.052,.012),(.045,.016),(.0,.018)],PLAST,20,'z',(s*.21,.775,1.945)),lathe([(.044,.018),(0,.024)],LAMP,20,'z',(s*.21,.775,1.945)),tube(np.array([(s*.40+.035*np.cos(a),.60+0*a,2.03+.045*np.sin(a)) for a in np.linspace(-.6,np.pi+.6,14)]),.011,SHOCK,8),box((s*.40,.60,2.012),(.022,.09,.05),STEEL,.006)]
    o.append(part(*(lambda p:(p['v'],p['f']))(box((0,.44,1.83),(.80,.012,.34),ALU,.004,rot('x',24))),ALU))
    # bonnet, cowl
    zs=np.linspace(.735,1.80,12);P=[(z,tX(z,.640)) for z in zs]+[(z,2*tX(z,0)-tX(z,.640)) for z in zs[::-1]]
    def hood(q):
        t=q[...,1];m=tX(q[...,0],0);g=t>m;v=low(np.stack([q[...,0],np.where(g,2*m-t,t)],-1));v[...,0]=np.where(g,-v[...,0],v[...,0]);return v
    o.append(plate(np.array(P),hood,PAINT,flip=True,h=.06,grid=.07,r=.007,d=.03));P=[(z,tX(z,.640)) for z in(.60,.725)]+[(z,2*tX(z,0)-tX(z,.640)) for z in(.725,.60)];o.append(plate(np.array(P),lambda q: hood(q)-[0,.006,0],PLAST,flip=True,h=.08,grid=.1,r=.005))
    for i in range(9): o.append(box((-.40+.1*i,1.178,.665),(.07,.006,.05),DARK,.002))
    for s in(-1,1): o+=[box((s*.33,1.150,1.22),(.13,.010,.26),PLAST,.005,rot('x',2.2)),box((s*.585,1.105,1.70),(.03,.03,.07),RUB,.01)]+[box((s*.33,1.158,1.13+.045*i),(.11,.008,.012),DARK,.003) for i in range(5)]
    # windscreen
    n=np.array([0,.32,.69]);zw=lambda y: .640-(y-Y0)*.47;W=lambda q: np.stack([q[...,0]*(.735-.095*q[...,1]/.62)/.735,Y0+q[...,1],zw(Y0+q[...,1])+.030-.06*(q[...,0]/.7)**2],-1);H=rp([(-.665,.045,.05),(.665,.045,.05),(.665,.535,.06),(-.665,.535,.06)])
    o+=[plate(np.array([(-.742,.0),(.742,.0)]+[(x*1.10,gh(np.array([.335,gT(abs(x)) if abs(x)<.62 else gT(.62)]))[1]-Y0-.004) for x in np.linspace(.668,-.668,19)]),W,PAINT,h=.06,grid=.1,r=.008,holes=[H]),plate(inset(H if area(H)>0 else H[::-1],-.012),lambda q: W(q)-[0,.004,.008],GLASS,r=.003,d=.004,h=.12),tube(W(fine(H,.06)),.008,RUB,6,closed=True)]
    for x in(-.50,.10): a=W(np.array([x,.03]))+[0,.01,.035];b=W(np.array([x+.42,.11]))+[0,.006,.024];o+=[tube([W(np.array([x,-.01]))+[0,0,.03],a,b],.006,PLAST,6),tube([W(np.array([x+.10,.055]))+[0,.004,.018],W(np.array([x+.60,.145]))+[0,.004,.018]],.006,RUB,6)]
    return o
def rear():
    o=[];R=lambda q: np.stack([q[...,0],q[...,1],-1.842+.0*q[...,0]+np.where(q[...,1]>Y0,(q[...,1]-Y0)*.045,0)],-1)
    wx=lambda y: np.where(y>Y0,.788-.115*(y-Y0),.80+X(y))-.004
    ys=np.linspace(.56,1.74,14);P=np.concatenate([[(wx(y),y) for y in ys],[(.66,1.795),(-.66,1.795)],[(-wx(y),y) for y in ys[::-1]]]);D=rp([(-.60,.64,.03),(.60,.64,.03),(.60,1.72,.05),(-.60,1.72,.05)]);o.append(plate(P,R,PAINT,flip=True,h=.06,grid=.1,r=.018,d=.045,holes=[D]))
    G=rp([(-.50,1.24,.05),(.50,1.24,.05),(.50,1.62,.06),(-.50,1.62,.06)]);o+=[plate(inset(D if area(D)>0 else D[::-1],.006),lambda q: R(q)-[0,0,.004],PAINT,flip=True,h=.07,grid=.1,r=.007,holes=[G]),plate(inset(G if area(G)>0 else G[::-1],-.012),lambda q: R(q)+[0,0,.006],GLASS,flip=True,r=.003,d=.004,h=.12),tube(R(fine(G,.06)),.008,RUB,6,closed=True)]
    o+=[box((0,.58,-1.93),(1.30,.15,.14),STEEL,.02),box((.72,.60,-1.86),(.20,.13,.16),STEEL,.02,rot('y',-20)),box((-.72,.60,-1.86),(.20,.13,.16),STEEL,.02,rot('y',20)),box((0,.53,-2.0),(.09,.07,.10),STEEL,.01)]
    for y in(.78,1.12): o+=[box((.60,y,-1.86),(.10,.05,.03),STEEL,.008),tube([(.645,y-.035,-1.868),(.645,y+.035,-1.868)],.010,STEEL,8)]
    o+=[box((-.50,.93,-1.862),(.13,.045,.03),PLAST,.012),box((.05,.95,-1.90),(.30,.30,.10),STEEL,.02)]
    o+=[box((-.36,.72,-1.853),(.34,.10,.012),Mat((.75,.72,.60),.6),.006),box((0,1.66,-1.845),(.26,.022,.02),RED,.006)]
    return o
def roof():
    o=[];zs=np.linspace(-1.775,.325,16);tm=gT(0.)
    def r2(q): g=q[...,1]>tm;v=gh(np.stack([q[...,0],np.where(g,2*tm-q[...,1],q[...,1])],-1));v[...,0]=np.where(g,-v[...,0],v[...,0]);return v
    a=gT(.577);xs=[a+(2*tm-2*a)*k for k in np.linspace(0,1,49)][1:-1];o.append(plate(np.array([(-1.775,a),(.325,a),(.325,2*tm-a),(-1.775,2*tm-a)]),r2,PAINT,flip=True,h=.05,r=.006,us=np.linspace(-1.72,.28,18),vs=xs))
    # rack: rails, slats, feet, load
    Y=1.93;rx=.60;L=bend([(rx,Y,.08),(rx,Y,-1.68),(-rx,Y,-1.68),(-rx,Y,.08),(0,Y,.16)],.07)
    ring=np.concatenate([bend([(0,Y,.10),(rx,Y,.10),(rx,Y,-1.68),(-rx,Y,-1.68),(-rx,Y,.10),(0,Y,.10)],.08)]);o.append(tube(ring,.016,STEEL,8,cap=False));o.append(tube(ring+[0,.085,0],.013,STEEL,8,cap=False))
    for z in np.arange(-1.55,.05,.20): o.append(box((0,Y,z),(1.19,.014,.05),STEEL,.005))
    for z in(-1.6,-1.05,-.5,.02):
        for s in(-1,1): o+=[tube([(s*rx,Y+.085,z),(s*rx,Y,z)],.010,STEEL,6),tube([(s*rx,Y,z),(s*.665,1.80,z)],.014,STEEL,8),box((s*.668,1.795,z),(.03,.03,.09),STEEL,.008)]
    o+=[box((0,1.985,.145),(1.02,.062,.05),PLAST,.014),box((0,1.985,.172),(.98,.040,.010),LAMP,.004)]
    # load: canvas roll, crate, two cans, shovel
    c=np.array([(-.50,2.03,-1.42),(.50,2.03,-1.42)]);o.append(tube(np.linspace(c[0],c[1],8),.095,CANVAS,18))
    for x in(-.32,0,.32): o.append(tube(np.array([(x,2.03+.099*np.cos(t),-1.42+.099*np.sin(t)) for t in np.linspace(0,2*np.pi,20,endpoint=False)]),(.018,.004),SEAT2,6,closed=True))
    o+=[box((-.27,2.03,-.95),(.52,.19,.42),PLAST,.03),box((-.27,2.135,-.95),(.54,.035,.44),PLAST,.014)]+[box((-.27+q,2.10,-.735),(.05,.07,.02),STEEL,.006) for q in(-.15,.15)]
    for i,m in enumerate((GREEN,GREEN)):
        x=.18+.20*i;o+=[box((x,2.075,-.95),(.165,.30,.345),m,.035),tube(bend([(x,2.20,-1.06),(x,2.262,-1.04),(x,2.262,-.90),(x,2.20,-.88)],.02),.010,m,8),lathe([(.028,-.02),(.028,.03),(.022,.036),(0,.036)],STEEL,14,'y',(x,2.225,-.82))]
        for s in(-1,1): o+=[box((x+s*.083,2.075,-.95),(.008,.20,.03),m,.003,rot('x',38)),box((x+s*.083,2.075,-.95),(.008,.20,.03),m,.003,rot('x',-38))]
    o+=[tube([(.47,1.965,-.62),(.47,1.965,-.02)],.013,WOOD,8),box((.47,1.965,.03),(.17,.02,.22),STEEL,.008)]
    # snorkel and aerial
    o+=[tube(bend([(-.80,1.03,1.02),(-.845,1.06,.92),(-.845,1.13,.74),(-.80,1.40,.60),(-.745,1.88,.385)],.06),(.040,.030),PLAST,12),box((-.745,1.93,.385),(.085,.13,.10),PLAST,.03),tube([(.72,1.06,1.55),(.73,1.75,1.44)],.004,STEEL,5)]
    return o
def inside_():
    o=[box((0,.575,-.55),(1.50,.03,2.40),CARPET,.005),box((0,.86,.70),(1.50,.56,.03),DASH,.006),box((0,.60,.2),(1.50,.03,1.0),CARPET,.004)]
    o+=[box((0,1.03,.52),(1.46,.20,.26),DASH,.05),box((0,1.135,.50),(1.44,.03,.30),DASH,.012),box((0,.93,.40),(.30,.34,.10),DASH,.03,rot('x',14)),box((0,1.04,.385),(.21,.12,.012),Mat((.02,.05,.07),.15,0,9),.004)]
    o+=[box((-.36,1.09,.375),(.27,.11,.03),DASH,.02),lathe([(0,.010),(.040,.010),(.044,.0)],Mat((.06,.09,.10),.2,0,9),20,'z',(-.42,1.09,.36)),lathe([(0,.010),(.040,.010),(.044,.0)],Mat((.06,.09,.10),.2,0,9),20,'z',(-.31,1.09,.36))]
    for p in o[-2:]: p['v'][:,2]=.72-p['v'][:,2];p['f']=p['f'][:,::-1]
    for x in(-.62,.62,-.16,.16): o.append(lathe([(0,-.012),(.030,-.012),(.034,0)][::-1],STEEL,14,'z',(x,1.05,.385)))
    for x in(-.36,.36):
        o+=[box((x,.70,-.16),(.44,.10,.46),STEEL,.02),box((x,.79,-.14),(.50,.13,.52),SEAT,.055),box((x,1.08,-.40),(.48,.60,.14),SEAT,.06,rot('x',-14)),box((x,1.44,-.51),(.26,.17,.10),SEAT,.045,rot('x',-10))]
        o+=[box((x,.835,-.13),(.27,.06,.42),SEAT2,.028),box((x,1.09,-.345),(.26,.46,.06),SEAT2,.028,rot('x',-14))]
        for s in(-1,1): o+=[box((x+s*.215,.83,-.14),(.075,.10,.48),SEAT,.035),box((x+s*.205,1.08,-.355),(.08,.48,.10),SEAT,.035,rot('x',-14)),tube([(x+s*.06,1.32,-.47),(x+s*.06,1.40,-.49)],.007,CHROME,6)]
    o+=[box((0,.76,-1.10),(1.20,.14,.42),SEAT,.05),box((0,1.05,-1.34),(1.20,.52,.13),SEAT,.05,rot('x',-12)),box((0,.70,.05),(.18,.16,.62),DASH,.03),tube([(0,.76,.22),(0,.93,.19)],.009,CHROME,8),lathe([(0,.026),(.02,.02),(.026,0),(.02,-.02),(0,-.026)][::-1],DASH,12,'y',(0,.945,.188)),tube([(.05,.76,.08),(.05,.86,.05)],.008,CHROME,6)]
    for s in(-1,1): o+=[tube(bend([(s*.70,.60,-.58),(s*.68,1.60,-.60),(s*.60,1.74,-.60),(0,1.77,-.60)],.10),.022,PLAST,10),tube(bend([(s*.60,1.735,-.60),(s*.58,1.72,-1.2),(s*.66,1.2,-1.70)],.15),.020,PLAST,10),box((s*.752,.88,.10),(.03,.50,1.02),DASH,.012),box((s*.725,.93,.05),(.05,.06,.40),SEAT2,.02),box((s*.755,.86,-1.12),(.03,.50,1.30),DASH,.012)]
    o+=[box((0,1.70,.30),(.22,.06,.02),PLAST,.01),box((0,.875,-1.80),(1.36,.55,.02),DASH,.005)]
    return o
def under():
    o=[box((s*.36,.50,.02),(.09,.13,3.50),STEEL,.012) for s in(-1,1)]+[box((0,.50,z),(.80,.09,.09),STEEL,.012) for z in(-1.70,-.75,.05,.75,1.62)]
    o+=[box((0,.55,.0),(1.44,.05,3.3),DARK,.004),box((0,.66,1.22),(.76,.40,.86),DARK,.02),box((0,.42,.12),(.34,.20,.50),ALU,.04),box((-.30+.0,.44,-.55),(.0+.36,.17,.62),DARK,.03),tube(bend([(.22,.44,.9),(.25,.42,-.2),(.25,.42,-1.0),(.42,.52,-1.4),(.46,.46,-1.95)],.1),.026,ALU,10),lathe([(0,-.25),(.075,-.24),(.075,.24),(0,.25)],ALU,16,'z',(.25,.42,-.45))]
    # radiator, light guards
    return o
def wheel():
    """Centre on the origin, outside towards +X."""
    R,W,r=TR,.265,.215;o=[];s=W/2
    o.append(lathe([(r+.004,-s+.02),(r+.03,-s+.004),(r+.085,-s-.008),(R-.055,-s),(R-.018,-s+.018),(R-.012,-s+.04),(R-.012,s-.04),(R-.018,s-.018),(R-.055,s),(r+.085,s+.008),(r+.03,s-.004),(r+.004,s-.02)],RUB,48))
    N=20 if Q[0]<2 else 0
    for k in range(N):
        a=360/N*k
        for x,w_,l,yaw,off in((-.040,.062,.078,16,0),(.040,.062,.078,16,.5),(-.102,.062,.058,-6,.45),(.102,.062,.058,-6,.0)):
            b=box((x,R-.004,0),(w_,.030,l),RUB,.006,seg=0,taper=lambda v: v*np.where(v[:,1:2]>0,[.88,1,.86],[1,1,1]));b['v']=(b['v']-[x,0,0])@rot('y',yaw).T+[x,0,0];o.append(move(b,R=rot('x',a+off*360/N)))
        for sx in(-1,1): o.append(move(box((sx*(s-.004),R-.050,0),(.024,.066,.050),RUB,.006,seg=0),R=rot('x',a+(.25 if sx<0 else .75)*360/N)))
    for sx in((-1,1) if Q[0]<1 else ()): # raised ring and letters-like bars on the sidewall
        o.append(lathe([(r+.045,sx*(s+.004)),(r+.049,sx*(s+.010)),(r+.055,sx*(s+.010)),(r+.060,sx*(s+.005))][::sx],RUB,40))
        for k in range(26): 
            if k%13 not in(5,6,11,12): o.append(move(box((sx*(s+.006),r+.082,0),(.010,.028,.016+.010*(k%3)),RUB,.002,seg=0),R=rot('x',k*8+(180 if k>12 else 0)-13*8*(k>12))))
    o.append(lathe([(r-.012,s-.040),(r+.006,s-.006),(r+.014,s-.004),(r+.012,s-.016),(r-.010,s-.05),(r-.03,s-.12),(r-.03,-s+.06),(r-.004,-s+.02),(r+.010,-s+.012)],RIM,48))
    F=lambda q: np.stack([.052+.045*np.clip((np.hypot(q[...,0],q[...,1])-.06)/.13,0,1)**1.5*np.ones(q.shape[:-1])-.05*np.clip((np.hypot(q[...,0],q[...,1])-.185)/.02,0,1),q[...,0],q[...,1]],-1);c=lambda R_,n=40: np.stack([R_*np.cos(np.arange(n)*2*np.pi/n),R_*np.sin(np.arange(n)*2*np.pi/n)],1);H=[]
    for k in range(6): a=np.deg2rad(60*k+30);M=np.array([[np.cos(a),-np.sin(a)],[np.sin(a),np.cos(a)]]);H.append(rp([(.105,-.030,.014),(.172,-.062,.016),(.180,0,.03),(.172,.062,.016),(.105,.030,.014)])@M.T)
    o.append(plate(c(.203),F,RIM,h=.035,grid=.035,r=.006,d=.03,holes=H,seg=2))
    for k in range(12): a=2*np.pi*k/12;o.append(lathe([(0,.012),(.007,.010),(.008,0)],ALU,8,'x',(s-.012,(r-.012)*np.cos(a),(r-.012)*np.sin(a))))
    o.append(lathe([(0,.086),(.030,.084),(.036,.076),(.038,.045)],PLAST,20))
    for k in range(5): a=2*np.pi*k/5;o.append(lathe([(0,.074),(.009,.072),(.010,.05)],CHROME,6,'x',(0,.062*np.cos(a),.062*np.sin(a))))
    o+=[lathe([(0,.01),(.150,.01),(.152,.0),(.150,-.012),(0,-.012)],ALU,32),box((-.01,.10,.10),(.06,.10,.07),SHOCK,.015,rot('x',45))]
    return o
def axle():
    """One rigid axle, origin between the wheels at hub height."""
    o=[tube([(-.66,0,0),(.66,0,0)],.042,STEEL,12),lathe([(0,-.13),(.06,-.12),(.135,-.05),(.140,.03),(.09,.10),(.05,.13)],STEEL,20,'z',(.12,0,0)),box((0,.0,.0),(1.16,.05,.10),STEEL,.02)]
    for s in(-1,1): o+=[lathe([(.0,s*.03),(.075,s*.03),(.080,0),(.07,-s*.04),(.04,-s*.06)][::-s],STEEL,16,'x',(s*.62,0,0)),box((s*.36,.06,0),(.14,.03,.14),STEEL,.01)]
    return o
def spring():
    """Coil and shock, unit height 1 m from the axle (0) to the frame (1); squeezed by the game."""
    a=np.linspace(0,2*np.pi*6,110);return [tube(np.stack([.052*np.cos(a),.04+a/a[-1]*.92,.052*np.sin(a)],1),(.0085,.012),SHOCK,6),tube([(.10,-.05,.02),(.10,.55,.02)],.026,ALU,12),tube([(.10,.5,.02),(.10,1.05,.02)],.011,CHROME,8)]
def steer():
    t=np.linspace(0,2*np.pi,40,endpoint=False);o=[tube(np.stack([.19*np.cos(t),.19*np.sin(t),0*t],1),(.017,.013),SEAT,10,closed=True),box((0,0,.01),(.12,.09,.035),DASH,.025)]
    for a in(0,180,270): c=np.deg2rad(a);o.append(box((.115*np.cos(c),.115*np.sin(c),.006),(.15,.032,.012),STEEL,.005,rot('z',a)))
    return o
def build(q):
    """All parts at one detail level: {name: merged mesh}."""
    Q[0]=q;S=side();Q[0]=min(2,q+1);sp=[move(p,(.05,.97,-2.06),rot('y',90)) for p in flat(wheel())];Q[0]=q
    P=dict(body=S+mirror(S)+front()+rear()+roof()+(inside_() if q<2 else [])+under()+sp,wheel=wheel(),axle=axle(),spring=spring() if q<2 else [],steer=steer() if q<2 else []);out={}
    for k,L in P.items():
        L=flat(L);L=[p for p in L if q==0 or np.ptp(p['v'],axis=0).max()>[0,.03,.13][q]]
        for n,l in((k,[p for p in L if p['m'].kind!=8]),(k+'_glass',[p for p in L if p['m'].kind==8])):
            if l: out[n]=merge(l)
    return out
if __name__=='__main__':
    for q in range(3):
        o=build(q);print(q,{k:len(m['f']) for k,m in o.items()},flush=True);np.savez(sys.argv[1]+'/truck%d.npz'%q,**{f'{k}.{a}':v[a] for k,v in o.items() for a in v})
