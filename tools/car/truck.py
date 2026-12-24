"""The closed off-road car "Pahad" of Kabza Kar: an own design, built panel by panel. usage: truck.py <assets/vehicles/offroad.bin> [-q]   File as in kit.py; doors are parts of their own that turn around HINGE."""
from kit import *
ZF,ZR,YW,TR,HX=1.33,-1.27,.41,.41,.765;RS=.050;ARC=RS*np.pi/2;HINGE=(.790,.648);AY=.43
ss=lambda a,b,x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
w=lambda z: .80-.055*np.clip((z-.66)/1.2,0,None)**2
hT=lambda z: 1.135-.062*np.clip((z-.66)/1.2,0,None)**1.8
def X(z,y):
    """How far the side stands out of its base line: barrel, a pressed line under the windows, a tucked-in sill, swollen wheel arches."""
    b=-.016*((y-.82)/.32)**2-.011*ss(.988,1.012,y)-.020*np.clip((.60-y)/.10,0,1)**1.5;d=np.minimum(np.hypot(z-ZF,y-AY),np.hypot(z-ZR,y-AY));return b+.034*ss(.70,.55,d)
BULGE=lambda x,z: .020*ss(.425,.375,np.abs(x))*ss(.70,.95,z)*ss(1.86,1.66,z)-.006*ss(.05,.0,np.abs(np.abs(x)-.20))*ss(.95,1.05,z)*ss(1.60,1.50,z)*0
def low(q):
    z,t=q[...,0],q[...,1];yT=hT(z)-RS;y=np.where(t<0,yT+t,0);a=np.clip(t,0,ARC)/RS;x=w(z)+X(z,np.minimum(y,yT))*(t<0)+X(z,yT)*(t>=0)
    tx=w(z)+X(z,yT)-RS+RS*np.cos(a)-np.clip(t-ARC,0,None);ty=yT+RS*np.sin(a);cr=.034*np.clip(1-(np.abs(tx)/np.maximum(w(z)-RS,.1))**2,0,1);nose=np.clip((z-1.66)/.18,0,1)**2*.034
    return np.stack([np.where(t<0,x,tx),np.where(t<0,y,ty+cr+BULGE(tx,z)*(t>ARC)-nose*(t>0)),z],-1)
tI=lambda z,y: y-(hT(z)-RS)
tX=lambda z,x: ARC+w(z)+X(z,hT(z)-RS)-RS-x
door=lambda q: np.stack([.80+X(q[...,0],q[...,1]),q[...,1],q[...,0]],-1)
RG=.070;AG=RG*np.pi/2;Y0,Y1=1.16,1.805-RG
def gh(q):
    z,s=q[...,0],q[...,1];y=np.minimum(Y0+s,Y1);x=.782-.112*(y-Y0);h=Y1-Y0;t=s-h;xe=.782-.112*h;a=np.clip(t,0,AG)/RG;tx=xe-RG+RG*np.cos(a)-np.clip(t-AG,0,None);ty=Y1+RG*np.sin(a);cr=.035*np.clip(1-(np.abs(tx)/(xe-RG))**2,0,1);dr=.05*np.clip((z-.10)/.30,0,1)**2.2+.03*np.clip((-1.45-z)/.35,0,1)**2
    rib=.008*ss(-.1,.5,np.cos(tx*2*np.pi/.19))*np.clip((.10-z)/.06,0,1)*np.clip((z+1.62)/.06,0,1)*(np.abs(tx)<.50)
    return np.stack([np.where(t<0,x,tx),np.where(t<0,y,ty+cr-dr+rib)-(t<0)*dr*np.clip((y-1.5)/.23,0,1),z],-1)
gT=lambda x: (Y1-Y0)+AG+(.782-.112*(Y1-Y0)-RG)-x
ROWS=[.56,.62,.74,.87,.982,.998,1.014,1.07]
def cut(P,rows,k=1):
    """Adds corners where the outline crosses the given heights, so that a pressed line runs clean to the edge."""
    o=[];P=np.asarray(P,float)
    for a,b in zip(P,np.roll(P,-1,0)):
        o.append(a);t=sorted((r-a[k])/(b[k]-a[k]) for r in rows if (r-a[k])*(b[k]-r)>1e-6) if Q[0]==0 else []
        for u in t: o.append(a+(b-a)*u)
    return np.array(o)
def cells(z0,z1,n,rows=ROWS,arch=None):
    """Points for a pressed panel: rows at the lines, rings around the wheel arch."""
    if Q[0]: rows=rows[1::3];n=max(2,n//3)
    g=np.array([(z,y) for z in np.linspace(z0,z1,n) for y in rows])
    if arch is not None:
        g=g[np.hypot(g[:,0]-arch,g[:,1]-AY)>.70];r=np.array([(arch+R*np.cos(a),AY+R*np.sin(a)) for R in((.545,.60,.66) if Q[0]==0 else (.58,)) for a in np.linspace(0,np.pi,[15,6,4][Q[0]])]);g=np.concatenate([g,r[(r[:,0]>z0)&(r[:,0]<z1)]])
    return g
def arch(z0,R,a0,a1,n=18): n=[n,9,6][Q[0]];a=np.linspace(np.deg2rad(a0),np.deg2rad(a1),n);return np.stack([z0+R*np.cos(a),AY+R*np.sin(a)],1)
AR=.500
def side():
    o=[]
    A=arch(ZF,AR,171,16);A=A[A[:,1]>.50];zt=np.linspace(1.80,.655,8)
    P=[(.655,tI(.655,y)) for y in(.505,.62,.74,.87,.982,.998,1.014,1.07)]+[];P=[(.655,tI(.655,.505))]+[(z,tI(z,y)) for z,y in A]+[(1.80,tI(1.80,.60))]+[(1.80,0),(1.80,ARC)]+[(z,tX(z,.652)) for z in zt]+[(.655,ARC),(.655,0)]
    if Q[0]==0: P+=[(.655,tI(.655,y)) for y in ROWS[::-1]]
    g=cells(.72,1.76,9,arch=ZF);g=np.array([(z,tI(z,y)) for z,y in g if y<hT(z)-RS-.012]+[(z,t) for z in np.linspace(.72,1.76,[9,4,3][Q[0]]) for t in(0,ARC*.33,ARC*.67,ARC,ARC+.05)]);o.append(plate(np.array(P),low,PAINT,flip=True,h=.08,r=.006,seg=1,pts=g))
    B=arch(ZR,AR,170,10);B=B[B[:,1]>.505];o.append(plate(cut([(-1.80,.62)]+[tuple(b) for b in B]+[(-.435,.505),(-.435,1.150),(-1.80,1.150)],ROWS),door,PAINT,flip=True,h=.09,r=.006,seg=1,pts=cells(-1.74,-.50,10,arch=ZR)))
    # what one sees through the gaps
    o.append(plate(np.array([(-1.78,1.10),(-.42,1.10),(-.42,1.20),(-1.78,1.20)]),lambda q: door(q)*[0,1,1]+[.762,0,0],DARK,flip=True,h=.6,grid=.7,d=.004,r=.001,seg=0));o.append(cbox((.735,.85,-.44),(.05,.60,.09),DARK,0));o.append(part([(.752-.112*(y-Y0),y,z) for y in(1.14,1.74) for z in(-.47,-.39)],[(0,1,3),(0,3,2),(0,3,1),(0,2,3)],DARK));o.append(cbox((.735,.83,.655),(.07,.64,.05),DARK,0));o.append(cbox((.755,.515,.10),(.075,.035,1.10),PLAST,0))
    # quarter panel and window
    zA=lambda y: .635-(y-Y0)*.47;top=gT(.585);yb=.008
    U=[(zA(Y0)+.022,yb),(zA(Y1)+.022,Y1-Y0)]+[(.335,(Y1-Y0)+.03),(.325,top),(-1.775,top),(-1.80,Y1-Y0),(-1.80,yb),(-.438,yb),(-.438,.548),(-.42,.566),(zA(1.75)-.05,.566),(zA(Y0)-.028,yb)]
    H=rp([(-1.66,.080,.055),(-.55,.080,.055),(-.55,.49,.055),(-1.66,.49,.055)]);o.append(plate(np.array(U),gh,PAINT,flip=True,h=.10,grid=.20,r=.006,seg=1,holes=[H],pts=[(z,(Y1-Y0)+t) for z in np.linspace(-1.70,.25,[12,6,3][Q[0]]) for t in(0,AG*.33,AG*.67,AG)]));o.append(plate(inset(H if area(H)>0 else H[::-1],-.010),lambda q: gh(q)-[.012,0,0],GLASS,flip=True,r=.002,d=.003,h=.25,grid=.6,seg=0))
    o+=near(tube(gh(fine(H,.09))+[-.002,0,0],.0085,SEAL,n=6,closed=True),*[pipe([gh(np.array([z,.085]))+[.003,0,0],gh(np.array([z,.485]))+[.003,0,0]],.007,SEAL,5) for z in(-1.10,)])
    o+=near(pipe(gh(np.array([(z,(Y1-Y0)-.012) for z in np.linspace(.30,-1.77,9)]))+[.010,.012,0],.0075,PAINT,5)) # drip rail
    o+=near(*[cbox((.768-.112*.44,Y0+.44+.02*0,-1.735+.0),(.010,.10,.045),PLAST,0)],*[pipe([gh(np.array([-1.755,s]))+[.005,0,0],gh(np.array([-1.700,s]))+[.005,0,0]],.004,DARK,4) for s in np.arange(.16,.42,.035)])
    # fuel flap with its own gap, step bar with ribbed tread, badge
    o+=near(plate(rp([(-1.735,.905,.03),(-1.605,.905,.03),(-1.605,1.045,.03),(-1.735,1.045,.03)]),lambda q: door(q)+[.004,0,0],PAINT,flip=True,h=.2,grid=.3,r=.004,d=.008,seg=1),cbox((.805,.975,-1.598),(.012,.030,.018),DARK,0))
    o.append(pipe(bend([(.66,.47,.74),(.875,.415,.62),(.875,.415,-.58),(.66,.47,-.70)],.07),.032,POWDER,10));o+=mid(cbox((.80,.445,.02),(.145,.012,.98),PLATE,0))+near(*[cbox((.80,.455,z),(.13,.012,.020),RUB,0) for z in np.arange(-.40,.46,.105)],*[pipe([(.875,.415,z),(.55,.48,z)],.019,POWDER,6) for z in(-.38,.42)])
    # wheel-arch flares: a rounded black lip that follows the swollen sheet metal
    n=[24,12,7][Q[0]];prof=[(-.020,-.020),(-.020,.052),(-.013,.068),(.002,.073),(.020,.066),(.042,.040),(.058,.010),(.060,-.012)];prof=[prof,[prof[i] for i in(0,2,4,6,7)],[prof[i] for i in(0,2,6)]][Q[0]];m=len(prof)
    for z0,a0,a1 in((ZF,176,17),(ZR,160,4)):
        q=np.linspace(np.deg2rad(a0),np.deg2rad(a1),n);c=[]
        for t in q:
            z,y=z0+.507*np.cos(t),AY+.02*0+.507*np.sin(t);zz=min(z,1.80);c.append(((w(zz) if zz>.66 else .80)+X(zz,max(y,.52)),y,z))
        c=np.array(c);R=np.stack([0*q,np.sin(q),np.cos(q)],1);v=np.concatenate([c+R*a_+np.array([1,0,0])*b_ for a_,b_ in prof]);j=np.arange(n-1);f=np.concatenate([np.concatenate([np.stack([i*n+j,(i+1)*n+j,(i+1)*n+j+1],1),np.stack([i*n+j,(i+1)*n+j+1,i*n+j+1],1)]) for i in range(m-1)]);e=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]);p=part(v,f if e[:,0].sum()>0 else f[:,::-1],PLAST);o.append(p)
        if Q[0]==0: o+=bolts([c[t]+R[t]*.034+[.055,0,0] for t in(2,5,8,11,14,17,20)],r=.0085)
        # inner wing: caked liner, open towards the wheel
        k=[13,8,6][Q[0]];a=np.linspace(np.deg2rad(200 if z0>0 else 158),np.deg2rad(20 if z0>0 else -20),k);r=np.stack([AY+.505*np.sin(a),z0+.505*np.cos(a)],1);v=np.concatenate([np.stack([np.full(k,x),r[:,0],r[:,1]],1) for x in(.80,.42)]+[[[.42,AY-.05,z0]]]);j=np.arange(k-1);f=np.concatenate([np.stack([j,j+1,j+k+1],1),np.stack([j,j+k+1,j+k],1),np.stack([j+k,j+k+1,np.full(k-1,2*k)],1)]);o.append(part(v,np.concatenate([f,f[:,::-1]]) if Q[0]<2 else f[:,::-1] if 0 else np.concatenate([f,f[:,::-1]]),MUD))
        if z0<0: o+=mid(cbox((.755,.470,-1.845),(.225,.21,.012),RUB,0,rot('x',-6)))
    # tail lamp in a deep housing: brake and tail, indicator, reverse
    o+=lampstack((.722,1.005,-1.846))
    return o
def lampstack(c):
    o=[cbox((0,0,0),(.108,.310,.045),PLAST,.010)]
    if Q[0]==2: return move(o+[cbox((0,.05,-.025),(.075,.19,.01),RED,0)],c)
    for y,h,m in((.068,.135,RED),(-.052,.066,AMB),(-.114,.040,BACK)): o.append(cbox((0,y,-.024),(.082,h,.020),fit(m,0,1),.006))
    if Q[0]==0: o+=[cbox((0,y,-.030),(.090,.006,.022),PLAST,0) for y in(-.012,-.090)]+[turn([(.026,0),(.028,-.004),(.028,-.012),(.0,-.013)],RED,16,'z',(0,.068,-.026))]
    return move(o,c)
def doorside():
    """One door as it hangs in the car: skin, window frame, glass, card, handle, hinges, mirror."""
    o=[];D=rp([(-.425,.522,.035),(.645,.522,.035),(.645,1.150,.02),(-.425,1.150,.02)]);o.append(plate(cut(D,ROWS),door,PAINT,flip=True,h=.12,r=.006,seg=1,pts=cells(-.36,.58,7),d=.024))
    o.append(plate(rp([(-.40,.545,.02),(.62,.545,.02),(.62,.605,.02),(-.40,.605,.02)]),lambda q: door(q)*[0,1,1]+[.803,0,0],PLAST,flip=True,r=.008,d=.026,h=.4,grid=.5,seg=1))
    zA=lambda y: .635-(y-Y0)*.47;yb=.008;E=[(-.427,yb),(zA(Y0)-.036,yb),(zA(1.75)-.060,.553),(-.41,.553),(-.427,.54)];DH=rp([(-.372,.045,.035),(zA(Y0+.05)-.085,.045,.03),(zA(1.70)-.090,.508,.05),(-.372,.508,.05)]);o.append(plate(np.array(E),gh,PAINT,flip=True,h=.12,grid=.3,r=.006,seg=1,holes=[DH],back=Q[0]==0));o.append(plate(inset(DH if area(DH)>0 else DH[::-1],-.010),lambda q: gh(q)-[.011,0,0],GLASS,flip=True,r=.002,d=.003,h=.3,grid=.6,seg=0))
    o+=near(tube(gh(fine(DH,.09))+[-.002,0,0],.0085,SEAL,n=6,closed=True),pipe([gh(np.array([-.40,.018]))+[.004,0,0],gh(np.array([.57,.018]))+[.004,0,0]],.009,SEAL,5))
    # handle in a pressed cup, lock, hinges
    if Q[0]<2: o+=[plate(rp([(-.375,1.028,.018),(-.215,1.028,.018),(-.215,1.092,.018),(-.375,1.092,.018)]),lambda q: door(q)+[.002,0,0],DARK,flip=True,h=.2,grid=.3,r=.003,d=.004,seg=0),cbox((.803,1.066,-.297),(.018,.026,.142),POWDER,.007)]
    o+=near(turn([(0,.0),(.010,.0),(.012,-.004)],CHROME,10,'x',(.797,1.060,-.190)))
    for y in(.70,1.045): o+=near(cbox((.803,y,.602),(.016,.052,.075),PAINT,.005),pipe([(.812,y-.034,.645),(.812,y+.034,.645)],.0105,POWDER,8,cap=True))+bolts([(.811,y+d,.585) for d in(-.014,.014)],r=.007)
    # mirror: arm, shell, glass that shows the sky
    o+=mid(pipe(bend([(.785,1.165,.50),(.89,1.200,.515),(.93,1.235,.505)],.03),.012,POWDER,7),cbox((.972,1.300,.512),(.170,.205,.062),POWDER,.022,rot('y',9),lambda v: v*np.where(v[:,2:3]>0,[.86,.86,1],[1,1,1])),cbox((.967,1.300,.479),(.148,.180,.004),fit(MIRROR,0,1),0,rot('y',9),skip=[(2,1)]))
    # inside: card with arm rest, pocket, pull, window winder
    if Q[0]<2:
        o.append(plate(rp([(-.405,.56,.03),(.62,.56,.03),(.62,1.145,.03),(-.405,1.145,.03)]),lambda q: np.stack([.752+0*q[...,0],q[...,1],q[...,0]],-1),SEAT,h=.3,grid=.4,r=.012,d=.02,seg=1));o+=near(plate(rp([(-.34,.80,.04),(.50,.80,.04),(.50,1.03,.04),(-.34,1.03,.04)]),lambda q: np.stack([.744+0*q[...,0],q[...,1],q[...,0]],-1),QUILT,h=.3,grid=.4,r=.010,d=.01,seg=1),cbox((.715,.875,.02),(.065,.050,.42),SEAT,.018),cbox((.735,.655,.20),(.035,.13,.50),SEAT,.012),pipe(bend([(.742,1.055,-.16),(.705,1.055,-.14),(.705,1.055,.08),(.742,1.055,.10)],.03),.010,CHROME,6),turn([(.0,-.03),(.018,-.028),(.022,.0)][::-1],CHROME,10,'x',(.735,.93,.38)),pipe([(.712,.93,.38),(.700,.86,.40)],.007,CHROME,5),cbox((.728,1.10,-.30),(.018,.022,.07),CHROME,.004))
    return o
def front():
    F=lambda q: np.stack([q[...,0],q[...,1],1.838-.055*(q[...,0]/.75)**2-.05*np.clip((np.abs(q[...,0])-.60)/.14,0,1)**2+.012*np.clip((.86-q[...,1])/.15,-1,1)],-1);o=[];IN=lambda q: F(q)-[0,0,.052]
    H=rp([(-.665,.785,.075),(.665,.785,.075),(.665,1.012,.055),(-.665,1.012,.055)]);gx=np.linspace(-.722,.722,13);gt=[(x,low(np.array([1.806,tX(1.806,abs(x)) if abs(x)<.69 else ARC*.62]))[1]-.012) for x in gx[::-1]]
    o.append(plate(np.array([(-.735,.660),(.735,.660),(.738,.98)]+gt+[(-.738,.98)]),F,PAINT,h=.10,grid=.13,r=.012,d=.055,seg=1,holes=[H]));o.append(plate(np.array([(-.70,.76),(.70,.76),(.70,1.02),(-.70,1.02)]),IN,POWDER,h=.25,grid=.3,r=.002,d=.004,seg=0))
    o.append(plate(rp([(-.405,.800,.03),(.405,.800,.03),(.405,.998,.03),(-.405,.998,.03)]),lambda q: IN(q)+[0,0,.010],MESH,h=.3,grid=.3,r=.002,d=.004,seg=0));bar=lambda y,h,m,z=.045: skin(lambda g: IN(np.stack([g[...,0],y+g[...,1]*h/2],-1))+np.stack([0*g[...,0],0*g[...,0],z-.030*np.abs(g[...,1])**3],-1),np.linspace(-.41,.41,9),(-1,-.85,.85,1),m,(0,0,1))
    o+=[bar(.900,.062,POWDER,.050)]+mid(bar(.835,.018,POWDER,.036),bar(.965,.018,POWDER,.036))+mid(word('PAHAD',.032,lambda u: (IN(np.array([u,.900]))+[0,0,.0515],(1,0,0),(0,1,0)),CHROME,.004,.22,.75))
    for s in(-1,1): c=IN(np.array([s*.530,.900]));o+=[headlamp(c+[0,0,.040],.090,rot('y',s*4),CHROME if Q[0]==0 else POWDER)]+near(turn([(.112,.0),(.106,.012),(.100,.014)][::-1],POWDER,28,'z',c+[0,0,.014]))
    # bumper: folded steel with end wings, winch behind the fairlead, lamps, hoop
    B=lambda q: np.stack([q[...,0],q[...,1],1.985-.16*np.clip((np.abs(q[...,0])-.50)/.32,0,1)**1.25-.10*np.clip((.565-q[...,1])/.07,0,1)],-1);O=rp([(-.20,.585,.015),(.20,.585,.015),(.20,.660,.015),(-.20,.660,.015)]);sl=[rp([(s*x-.05,.600,.012),(s*x+.05,.600,.012),(s*x+.05,.640,.012),(s*x-.05,.640,.012)]) for s in(-1,1) for x in(.66,)]
    o.append(plate(np.array([(-.845,.555),(-.55,.500),(.55,.500),(.845,.555),(.845,.690),(-.845,.690)]),B,POWDER,h=.12,grid=.11,r=.008,d=.05,seg=1,holes=[O]+(sl if Q[0]==0 else [])));T=[(x,B(np.array([x,.69]))[2]) for x in np.linspace(-.845,.845,13)];o.append(part([(x,.690,z-.004) for x,z in T]+[(x,.690,1.78) for x,z in T],[f for i in range(12) for f in((i,i+13,i+14),(i,i+14,i+1))],POWDER));o[-1]=skin(lambda g: np.stack([g[...,0],np.full(g.shape[:-1],.690),1.77+(B(np.stack([g[...,0],0*g[...,0]+.69],-1))[...,2]-.004-1.77)*g[...,1]],-1),np.linspace(-.845,.845,13),(0,1),PLATE,(0,1,0))
    o+=mid(winch((0,.625,1.90)),fairlead((0,.622,1.997)))+near(shackle((-.40,.600,2.005)),shackle((.40,.600,2.005)),*[cbox((s*.66,.620,1.925),(.10,.042,.02),fit(AMB,0,1),0,rot('y',s*25)) for s in(-1,1)])
    o+=[pipe(bend([(-.37,.68,1.945),(-.335,1.005,1.955),(.335,1.005,1.955),(.37,.68,1.945)],.09),.0245,POWDER,10)]+mid(pipe([(-.352,.86,1.950),(.352,.86,1.950)],.018,POWDER,7))+near(*[cbox((s*.37,.70,1.945),(.085,.012,.085),POWDER,0) for s in(-1,1)])
    for s in(-1,1): o+=headlamp((s*.215,.940,1.975),.058,None,POWDER)+near(turn([(.066,-.012),(.055,-.050),(.028,-.068),(0,-.070)],POWDER,18,'z',(s*.215,.940,1.975)),cbox((s*.215,.872,1.955),(.03,.03,.02),STEEL,0))
    o+=mid(signplate((-.0,.735,2.000) if 0 else (0,.745,1.868),rot('x',0)))
    # skid plate: folded, ribbed, with drain holes
    S=lambda q: np.stack([q[...,0],.505-.60*(1.90-q[...,1])*.62*1.0+.010*ss(.022,.008,np.abs(np.abs(q[...,0])-.20)),q[...,1]-.0],-1);hol=[np.stack([x+.024*np.cos(np.arange(8)*np.pi/4),z+.024*np.sin(np.arange(8)*np.pi/4)],1) for x in(-.30,-.10,.10,.30) for z in(1.80,1.68)] if Q[0]==0 else [];xs=np.array([-.36,-.225,-.208,-.192,-.175,0,.175,.192,.208,.225,.36])
    o.append(plate(rp([(-.40,1.56,.04),(.40,1.56,.04),(.44,1.905,.02),(-.44,1.905,.02)]),S,ALU,h=.16,r=.004,d=.012,seg=1,holes=hol,us=xs,vs=np.linspace(1.60,1.88,5),flip=False,back=Q[0]<2))
    # bonnet with a raised middle, cowl with slots, hold-downs
    def hood(q):
        t=q[...,1];m=tX(q[...,0],0);g=t>m;v=low(np.stack([q[...,0],np.where(g,2*m-t,t)],-1));v[...,0]=np.where(g,-v[...,0],v[...,0]);return v
    zs=np.linspace(.735,1.80,8);P=[(z,tX(z,.640)) for z in zs]+[(1.80,tX(1.80,x)) for x in(.42,.38,.2)]+[(1.80,2*tX(1.80,0)-tX(1.80,x)) for x in(.2,.38,.42)]+[(z,2*tX(z,0)-tX(z,.640)) for z in zs[::-1]]+[(.735,2*tX(.735,0)-tX(.735,x)) for x in(.42,.38,.2)][::1]+[(.735,tX(.735,x)) for x in(.2,.38,.42)]
    xs=[(.60,.50,.43,.41,.39,.37,.24,.12,0.),(.41,.38,0.),(.38,0.)][Q[0]];zz=[(.78,.86,.95,1.1,1.25,1.4,1.55,1.66,1.72,1.77),(.86,1.2,1.6),(1.2,)][Q[0]];o.append(plate(np.array(P),hood,PAINT,flip=True,h=.16,r=.007,d=.03,seg=1,pts=[(z,t) for z in zz for x in xs for t in({tX(z,x),2*tX(z,0)-tX(z,x)})]))
    P=[(z,tX(z,.640)) for z in(.60,.725)]+[(z,2*tX(z,0)-tX(z,.640)) for z in(.725,.60)];o.append(plate(np.array(P),lambda q: hood(q)-[0,.006,0],PLAST,flip=True,h=.12,grid=.14,r=.005,seg=1))
    top=lambda x,z: hood(np.array([z,tX(z,abs(x))]))[1]
    o+=near(*[cbox((x,top(x,.665)-.003,.665),(.085,.006,.045),DARK,0) for x in np.arange(-.5,.51,.10)],*[cbox((s*.30,top(.30,z)+.002,z),(.125,.012,.016),POWDER,.003,rot('x',-22)) for s in(-1,1) for z in np.arange(1.13,1.38,.040)],*[cbox((s*.30,top(.30,1.25)-.002,1.25),(.150,.006,.255),DARK,0,rot('x',2)) for s in(-1,1)],*[p for s in(-1,1) for p in(cbox((s*.622,top(.622,1.62)+.006,1.62),(.050,.020,.085),RUB,.006,rot('x',5)),cbox((s*.655,top(.655,1.62)+.010,1.62),(.032,.010,.050),CHROME,.003,rot('x',5)),cbox((s*.52,top(.52,.755)+.006,.755),(.055,.016,.060),PAINT,.005),turn([(0,.010),(.008,.009),(.010,0)],POWDER,8,'y',(s*.22,top(.22,.80),.80)))])
    # windscreen in rubber, wipers, visor strip
    zw=lambda y: .640-(y-Y0)*.47;W=lambda q: np.stack([q[...,0]*(.732-.092*q[...,1]/.62)/.732,Y0+q[...,1],zw(Y0+q[...,1])+.030-.06*(q[...,0]/.7)**2],-1);H=rp([(-.668,.042,.05),(.668,.042,.05),(.668,.540,.06),(-.668,.540,.06)])
    o+=[plate(np.array([(-.742,.0),(.742,.0)]+[(x*1.10,gh(np.array([.335,gT(abs(x)) if abs(x)<.62 else gT(.62)]))[1]-Y0-.004) for x in np.linspace(.668,-.668,11)]),W,PAINT,h=.12,grid=.2,r=.008,seg=1,holes=[H]),plate(inset(H if area(H)>0 else H[::-1],-.010),lambda q: W(q)-[0,.004,.008],GLASS,r=.002,d=.003,h=.16,grid=.22,seg=0)]+near(tube(W(fine(H,.10)),.0095,SEAL,6,closed=True))
    for x in(-.50,.08):
        p=lambda u,v,d: W(np.array([u,v]))+[0,.010*d,.022*d];o+=near(pipe([p(x,-.012,1.2),p(x,.02,1.6),p(x+.36,.085,1.2)],.0055,POWDER,5),pipe([p(x+.06,.052,.6),p(x+.36,.080,.6),p(x+.62,.108,.6)],.0060,SEAL,5),turn([(0,.018),(.012,.016),(.014,0)],POWDER,8,'z',p(x,-.012,.6)))
    return o
def rear():
    o=[];R=lambda q: np.stack([q[...,0],q[...,1],-1.842-.012*np.exp(-((q[...,1]-1.0)/.012)**2)*0+np.where(q[...,1]>Y0,(q[...,1]-Y0)*.045,0)-.010*(ss(.70,.715,q[...,1])-ss(1.055,1.07,q[...,1]))*ss(.52,.505,np.abs(q[...,0]))],-1)
    wx=lambda y: np.where(y>Y0,.782-.112*(y-Y0),.80+X(-1.80,y))-.004
    ys=np.r_[.56,.62,.74,.87,.982,.998,1.014,1.1,1.16,1.4,1.6,1.735];P=np.concatenate([[(wx(y),y) for y in ys],[(.66,1.795),(-.66,1.795)],[(-wx(y),y) for y in ys[::-1]]]);D=rp([(-.60,.64,.03),(.60,.64,.03),(.60,1.72,.05),(-.60,1.72,.05)]);o.append(plate(P,R,PAINT,flip=True,h=.16,grid=.3,r=.018,d=.045,seg=1,holes=[D]))
    G=rp([(-.505,1.225,.05),(.505,1.225,.05),(.505,1.625,.06),(-.505,1.625,.06)]);gp=[(x,y) for x in([-.56,-.522,-.503,-.3,0,.3,.503,.522,.56] if Q[0]==0 else [-.5,0,.5]) for y in([.68,.698,.717,.85,1.0,1.053,1.072,1.14] if Q[0]==0 else [.7,1.06])]
    o+=[plate(inset(D if area(D)>0 else D[::-1],.006),lambda q: R(q)-[0,0,.004],PAINT,flip=True,h=.14,r=.007,seg=1,holes=[G],pts=gp,back=False),plate(inset(G if area(G)>0 else G[::-1],-.010),lambda q: R(q)+[0,0,.006],GLASS,flip=True,r=.002,d=.003,h=.3,grid=.5,seg=0)]+near(tube(R(fine(G,.10)),.009,SEAL,6,closed=True),pipe([(-.10,1.262,-1.850),(.24,1.330,-1.856)],.006,SEAL,5),turn([(.0,-.03),(.016,-.028),(.020,.0)],POWDER,8,'z',(-.12,1.250,-1.838)))
    B=lambda q: np.stack([q[...,0],q[...,1],-1.985+.13*np.clip((np.abs(q[...,0])-.52)/.30,0,1)**1.3],-1);o.append(plate(np.array([(-.835,.530),(.835,.530),(.835,.665),(-.835,.665)]),B,POWDER,flip=True,h=.13,grid=.14,r=.008,d=.05,seg=1));o.append(skin(lambda g: np.stack([g[...,0],np.full(g.shape[:-1],.664),-1.82+(B(np.stack([g[...,0],0*g[...,0]],-1))[...,2]+.004+1.82)*g[...,1]],-1),np.linspace(-.835,.835,11),(0,1),PLATE,(0,1,0)))
    o+=mid(cbox((0,.545,-2.0),(.075,.075,.10),STEEL,.008))+near(turn([(0,.030),(.022,.022),(.028,0),(.018,-.020),(.012,-.05)],CHROME,12,'y',(0,.610,-2.045)),shackle((.0,0,0)) and [move(p,(s*.44,.600,-2.000),rot('y',180)) for s in(-1,1) for p in shackle((0,0,0))],*[cbox((s*.66,.60,-1.962),(.10,.040,.02),fit(RED,0,1),0,rot('y',s*24)) for s in(-1,1)])
    for y in(.80,1.10): o+=near(cbox((.585,y,-1.862),(.11,.052,.022),PAINT,.006),pipe([(.640,y-.036,-1.868),(.640,y+.036,-1.868)],.011,POWDER,8,cap=True))
    o+=mid(cbox((-.545,.95,-1.864),(.045,.15,.028),POWDER,.010),cbox((.05,.95,-1.900),(.26,.26,.10),STEEL,.02))+near(turn([(.0,-.01),(.012,-.008),(.012,0)],CHROME,10,'z',(-.545,.85,-1.852)))
    o+=mid(signplate((-.36,.605,-1.990) if 0 else (-.40,.745,-1.868),rot('y',180)))+[cbox((0,1.672,-1.845),(.30,.022,.022),fit(RED,0,1),0)]+near(word('PAHAD',.030,line((-.345,1.120,-1.8475),(-1,0,0),(0,1,0)),CHROME,.004,.22,.7))
    return o
def roof():
    o=[];zs=np.linspace(-1.775,.325,16);tm=gT(0.)
    def r2(q): g=q[...,1]>tm;v=gh(np.stack([q[...,0],np.where(g,2*tm-q[...,1],q[...,1])],-1));v[...,0]=np.where(g,-v[...,0],v[...,0]);return v
    a=gT(.577);xs=np.concatenate([[c-.060,c-.036,c+.036,c+.060] for c in np.arange(-2.,2.1)*.19]);xs=np.sort(np.concatenate([xs,[-.54,.54]]));vs=tm+xs;o.append(plate(np.array([(-1.775,a),(.325,a),(.325,2*tm-a),(-1.775,2*tm-a)]),r2,PAINT,flip=True,h=.16,r=.006,seg=1,us=np.array([-1.70,-1.62,-1.56,-1.0,-.45,.04,.10,.20,.27]),vs=vs if Q[0]==0 else np.linspace(vs[0],vs[-1],25)))
    # rack: rails, slats, feet
    Y=1.93;rx=.60;ring=bend([(0,Y,.10),(rx,Y,.10),(rx,Y,-1.68),(-rx,Y,-1.68),(-rx,Y,.10),(0,Y,.10)],.08);o.append(pipe(ring,.0165,POWDER,7));o+=[pipe(ring+[0,.085,0],.0135,POWDER,7)]
    o+=mid(*[cbox((0,Y,z),(1.19,.016,.055),POWDER,0) for z in np.arange(-1.55,.05,.20)])
    for z in(-1.6,-1.05,-.5,.02):
        for s in(-1,1): o+=mid(pipe([(s*rx,Y+.085,z),(s*rx,Y,z)],.010,POWDER,5),pipe([(s*rx,Y,z),(s*.660,1.80,z)],.014,POWDER,6))+near(cbox((s*.664,1.797,z),(.032,.032,.095),POWDER,.008),turn([(0,.012),(.009,.010),(.009,0)],CHROME,6,'y',(s*.664,1.812,z+.03)))
    o+=ledbar((0,1.985,.150),1.04,8)
    # load: canvas roll with straps, box with ribs and latches, two cans, shovel
    o.append(tube(np.array([(-.50,2.03,-1.42),(-.47,2.032,-1.42),(0,2.028,-1.42),(.47,2.032,-1.42),(.50,2.03,-1.42)]),.095,CANVAS,14 if Q[0]==0 else 10))
    for x in(-.32,.32): o+=near(tube(np.array([(x,2.03+.099*np.cos(t),-1.42+.099*np.sin(t)) for t in np.linspace(0,2*np.pi,12,endpoint=False)]),(.018,.004),BELT,4,closed=True),cbox((x,2.10,-1.345),(.045,.030,.010),CHROME,0,rot('x',-45)))
    o+=[cbox((-.27,2.025,-.95),(.56,.18,.44),PLAST,.028),cbox((-.27,2.128,-.95),(.58,.040,.46),PLAST,.014)]+near(*[cbox((-.27+q,2.10,-.722),(.05,.075,.016),CHROME,.004) for q in(-.17,.17)],*[cbox((-.27+q,2.150,-.95),(.030,.010,.42),PLAST,0) for q in(-.18,-.06,.06,.18)],pipe(bend([(-.37,2.07,-.72),(-.37,2.05,-.695),(-.17,2.05,-.695),(-.17,2.07,-.72)],.02),.008,POWDER,5))
    for i in range(2):
        x=.19+.195*i;o+=[cbox((x,2.075,-.95),(.165,.30,.345),fit(CAN,2,1),.032)]+near(*[pipe(bend([(x+d,2.20,-1.06),(x+d,2.262,-1.04),(x+d,2.262,-.90),(x+d,2.20,-.88)],.02),.007,CAN,5) for d in(-.03,.03)],turn([(0,.036),(.022,.036),(.028,.028),(.028,-.02)],POWDER,10,'y',(x,2.225,-.82)))
    o+=mid(cbox((.29,2.09,-.95),(.375,.035,.355),BELT,0),pipe([(.47,1.965,-.62),(.47,1.965,-.02)],.014,WOOD,6),cbox((.47,1.965,.03),(.17,.016,.22),STEEL,0))
    # snorkel with seams and clamps, aerial
    o+=[tube(bend([(-.80,1.03,1.02),(-.845,1.06,.92),(-.845,1.13,.74),(-.80,1.40,.60),(-.745,1.88,.385)],.06),(.040,.030),PLAST,10),cbox((-.745,1.935,.390),(.088,.135,.105),PLAST,.026)]+near(*[cbox((-.745,1.90+i*.018,.446),(.066,.007,.010),DARK,0) for i in range(5)],cbox((-.785,1.40,.592),(.085,.025,.080),POWDER,.004,rot('x',22)),pipe([(.72,1.06,1.55),(.722,1.12,1.54)],.010,POWDER,6),pipe([(.722,1.12,1.54),(.73,1.75,1.44)],.0032,STEEL,4))
    return o
def cabin():
    """Right-hand drive. Facing -Z: what the driver sees."""
    T=rot('y',180);o=[cbox((0,.575,-.55),(1.48,.03,2.40),CARPET,0)]
    if Q[0]==2: return o+[cbox((0,1.03,.50),(1.46,.20,.26),SEAT,0)]+flat([seat(x,.71,-.15) for x in(-.36,.36)])+[cbox((0,1.0,-1.34),(1.20,.55,.13),SEAT,0)]
    # dash: one pressed form across the car, soft top, trim band
    pr=np.array([(.665,1.150),(.52,1.150),(.42,1.138),(.385,1.115),(.378,1.075),(.400,1.030),(.405,.955),(.440,.900),(.56,.840),(.66,.800)]);o.append(skin(lambda g: np.stack([g[...,0],np.interp(g[...,1],np.arange(10),pr[:,1])-.006*(g[...,0]/.74)**4,np.interp(g[...,1],np.arange(10),pr[:,0])],-1),np.linspace(-.745,.745,5),np.arange(10),SEAT,(0,.3,-1)));o.append(cbox((0,.86,.70),(1.48,.56,.03),DARK,0))
    o.append(cbox((.16 if 0 else 0,.985,.396),(1.44,.018,.012),ALU,0))
    # hood over the dials
    TI=T@rot('x',-14);o+=[skin(lambda g: np.stack([-.36+.165*np.sin(g[...,0]),1.120+.075*np.maximum(np.cos(g[...,0]),-.15)**.6*np.sign(1) if 0 else 1.100+.090*np.sqrt(np.clip(np.cos(g[...,0]),0,1)),.350+.15*g[...,1]],-1),np.linspace(-np.pi/2,np.pi/2,11),(0,1),SEAT,(0,1,0),True),cbox((-.36,1.100,.392),(.33,.165,.016),POWDER,0,rot('x',14))]
    o+=dial((-.436,1.108,.382),.062,SPEED,TI)+dial((-.284,1.108,.382),.062,REVS,TI)+near(cbox((-.36,1.075,.380),(.030,.022,.004),fit(AMB,0,1),0))
    # centre: screen, vents, knobs, switches; grab bar and drawer for the passenger
    o+=[cbox((0,.985,.385),(.30,.235,.060),POWDER,.018),cbox((0,1.035,.353),(.210,.110,.006),fit(SCREEN,0,1,(.98,.02,.02,.98)),0)]+near(*[p for x in(-.085,0,.085) for p in(turn([(0,-.026),(.016,-.025),(.020,.0)],POWDER,14,'z',(x,.930,.354)),turn([(.022,-.004),(.025,0)],CHROME,14,'z',(x,.930,.354)))],*[cbox((x,.888,.358),(.030,.016,.010),PLAST,.002) for x in(-.10,-.06,-.02,.02,.06,.10)])
    o+=near(*[p for x in(-.655,.655,.215,-.17) for p in([turn([(.044,-.002),(.046,-.012),(.038,-.012),(.036,.0)][::-1],CHROME,18,'z',(x,1.058,.384)),turn([(0,-.0),(.037,.0)],DARK,14,'z',(x,1.058,.383))]+[cbox((x,1.058+y,.380),(.066 if y==0 else .054,.004,.012),POWDER,0) for y in(-.018,0,.018)])],pipe(bend([(.27,1.115,.385),(.27,1.115,.335),(.60,1.115,.335),(.60,1.115,.385)],.025),.011,POWDER,7),cbox((.44,.945,.402),(.36,.085,.014),SEAT,.005),cbox((.44,.972,.393),(.07,.012,.010),CHROME,.002))
    # tunnel, levers, boxes
    o+=[cbox((0,.665,-.02),(.19,.17,.80),CARPET,.03),cbox((0,.775,-.24),(.17,.10,.34),SEAT,.020)]+lever(.0,.745,.22,.205,-.015)+lever(.055,.745,.10,.150,.01,HOOK)+near(pipe([(-.055,.76,.02),(-.055,.84,-.14)],.011,CHROME,6),pipe([(-.055,.835,-.13),(-.055,.862,-.185)],.014,SEAT,6,cap=True),turn([(.040,.003),(.036,-.0),(.0,-.02)][::-1],DARK,14,'y',(.04,.752,-.02)))
    o+=pedals(-.36,.70,.42)
    for x in(-.36,.36): o+=seat(x,.71,-.15)+belt(x,.71,-.15)
    # rear bench of three places
    o+=[cbox((0,.745,-1.10),(1.20,.15,.46),SEAT,.04)]
    for x in(-.40,0,.40): o+=[cbox((x,.820,-1.09),(.37,.035,.43),QUILT,.016),cbox((x,1.05,-1.275),(.37,.44,.05),QUILT,.022,rot('x',-13)),cbox((x,1.365,-1.390),(.24,.13,.075),SEAT,.028,rot('x',-13))]
    o+=[cbox((0,1.03,-1.335),(1.20,.52,.10),SEAT,.03,rot('x',-13)),cbox((0,.875,-1.80),(1.36,.55,.02),SEAT,0)]
    for s in(-1,1): o+=[pipe(bend([(s*.70,.60,-.58),(s*.68,1.60,-.60),(s*.60,1.74,-.60),(0,1.77,-.60)],.10),.022,POWDER,8),cbox((s*.752,.86,-1.12),(.02,.55,1.30),SEAT,0)]+mid(pipe(bend([(s*.60,1.735,-.60),(s*.58,1.72,-1.2),(s*.66,1.2,-1.70)],.15),.020,POWDER,7),cbox((s*.655,1.66,.13),(.07,.012,.0),SEAT,0) if 0 else cbox((s*.36,1.715,.235),(.34,.012,.13),SEAT,0,rot('x',12)))
    o+=mid(cbox((0,1.665,.335),(.235,.062,.022),POWDER,.010),cbox((0,1.665,.3225),(.215,.046,.003),fit(MIRROR,0,1),0))+[cbox((0,1.752,-.70),(1.16,.006,2.0),TRIM,0)]
    return o
def under():
    o=[cbox((s*.36,.50,.0),(.085,.13,3.50),IRON,0) for s in(-1,1)]+[cbox((0,.555,.0),(1.42,.04,3.3),DARK,0),cbox((0,.66,1.22),(.74,.38,.86),DARK,0)]
    if Q[0]==2: return o
    o+=[cbox((0,.50,z),(.72,.085,.085),IRON,0) for z in(-1.70,-.75,.72,1.60)]+[cbox((0,.43,.40),(.30,.22,.52),ALU,.035),cbox((.03,.42,-.02),(.36,.19,.26),ALU,.03),cbox((-.30,.44,-.62),(.34,.18,.60),IRON,.03),pipe(bend([(.20,.45,.9),(.25,.42,-.05),(.25,.42,-1.0),(.42,.55,-1.4),(.52,.47,-1.80),(.52,.455,-1.96)],.1),.026,ALU,8),turn([(0,.26),(.075,.25),(.078,.24),(.078,-.24),(.075,-.25),(0,-.26)],ALU,12,'z',(.25,.415,-.45))]
    o+=near(pipe([(.12,.41,.10),(.12,.41,1.18)],.026,IRON,7),pipe([(.10,.41,-.14),(.12,.41,-1.12)],.026,IRON,7),turn([(0,-.004),(.026,-.004),(.028,0),(.028,.05)],CHROME,14,'z',(.52,.455,-1.985)),*[pipe([(s*.30,.45,z),(s*.42,.42,z2)],.018,IRON,6) for s in(-1,1) for z,z2 in((.55,1.22),(-.55,-1.16))])
    return o
def build(q):
    Q[0]=q;S=side();D=doorside();inner=flat(cabin())+flat(under());body=S+mirror(S)+front()+rear()+roof()+inner;Q[0]=min(2,q+1) if q else 0;sp=flat(wheel(TR,.265,.205,0,True));Q[0]=q;body+=move(sp,(.05,.97,-2.05),rot('y',90));body=flat(body);D=flat(D)
    big=lambda L: L if q==0 else [p for p in L if np.ptp(np.asarray(p['v']),axis=0).max()>[0,.055,.24][q] or p['m'].kind in(2,3) and q==1]
    body=big(body);D=big(D);DR=mirror(D);g=lambda L,k: [p for p in L if (p['m'].kind==8)==k]
    if q==2: body+=D+DR;D=DR=[]
    small=lambda p: np.ptp(np.asarray(p['v']),axis=0).max()<.16 or any(p is c for c in inner);P={'body':[p for p in g(body,0) if not small(p)],'trim':[p for p in g(body,0) if small(p)],'body_glass':g(body,1),'doorL':g(D,0),'doorR':g(DR,0),'doorL_glass':g(D,1),'doorR_glass':g(DR,1),'wheel':wheel(TR,.265,.205,0),'axle':axle(HX),'spring':spring() if q<2 else [],'steer':handwheel(.19) if q<2 else []};return {k:flat(l) for k,l in P.items() if l}
if __name__=='__main__': export(build,sys.argv[1],HINGE,'-q' in sys.argv)
