"""Who wears what. Colours are cloth colours in sRGB."""
from cast import *
LOOKS=dict(LOOK)
def looks(**k):
    """Per-person material colours: looks(canvas='#...', leather=('#base','#edge'))"""
    LOOK.clear();LOOK.update(LOOKS)
    for n,c in k.items(): v=list(LOOKS[n]);(v.__setitem__(0,c) if isinstance(c,str) else (v.__setitem__(0,c[0]),v.__setitem__(6,c[1])));LOOK[n]=tuple(v)
def cargo_m(p,cloth,pad,boot,den=1.,gloss=.14,rel=1.1,tuck=.14):
    """Combat trousers with knee pads and laced boots."""
    b=Body('Professions/Military_Male_03');t=b.t[0];L=b.tri([4,5]);boots=b.tri(box=(None,(-1,.17),None))&~L;t.dye(b.area(L),cloth,flat=True,rel=rel,gloss=gloss)
    a=b.area(L);yy,xx=np.mgrid[0:N,0:N]/N
    for x in (.215,.79): e=a&((((xx-x)/.047)**2+((yy-.258)/.060)**2)<1);t.dye(e,pad,flat=True,rel=1,gloss=.5,wear=.3)
    st=a&(((yy>.216)&(yy<.246))|((yy>.268)&(yy<.294)))&((xx<.165)|((xx>.84)));t.dye(st,pad,flat=True,rel=.8,gloss=.3);t.dye(b.area(boots),boot,keep=1.05,wear=.35,gloss=.38);p.wear(b,waist(b.a.take(L),.89,.95,tuck),den);p.wear(b,boots,den);return b
def cargo_f(p,cloth,pad,boot,den=1.,gloss=.14,tuck=.26):
    b=Body('Professions/Military_Female_01');t=b.t[0];L=b.tri([4]);boots=b.tri(box=(None,(-1,.17),None))&~b.tri([4,6]);a=b.area(L);t.dye(a,cloth,flat=True,rel=1.1,gloss=gloss);yy,xx=np.mgrid[0:N,0:N]/N;e=a&((((xx-.787)/.047)**2+((yy-.318)/.066)**2)<1);t.dye(e,pad,flat=True,rel=1,gloss=.5,wear=.3);st=a&((((yy>.262)&(yy<.294))|((yy>.330)&(yy<.362)))&((xx>.835)|(xx<.74)));t.dye(st,pad,flat=True,rel=.8,gloss=.3);t.dye(b.area(boots),boot,keep=1.05,wear=.35,gloss=.38);l=b.a.take(L);p.wear(b,waist(join([l,swap(l)]),.88,.95,tuck,-.03),den);p.wear(b,boots,den);return b
def plain_m(p,cloth,boot,strap,den=1.,gloss=.15):
    """Slim cargo trousers tucked over black boots."""
    b=Body('Professions/Police_Male_04');t=b.t[0];m=b.tri([5,7]);boots=b.tri(box=(None,(-1,.21),None))&~m;a=b.area(m);t.dye(a,cloth,keep=.75,big=60,rel=.7,gloss=gloss);t.dye(b.area(boots),boot,keep=.9,rel=.3,gloss=.42,wear=.3);p.wear(b,waist(b.a.take(m),.85,.92,.13),den);p.wear(b,boots&~m,den);return b
def waist(part,y0,y1,k,zc=0.):
    """Takes the open top of a pair of trousers in, so it sits under the upper garment."""
    t=np.clip((part.p[...,1]-y0)/(y1-y0),0,1);f=1-k*t*t*(3-2*t);part.p=np.stack([part.p[...,0]*f,part.p[...,1],(part.p[...,2]-zc)*f+zc],-1);return part
def rig(k,c=(-.098,.005),z=(.735,.655),side='R',y=.878,colour='leather',dark='leather2',pouch=True):
    """Thigh straps and holster pouch."""
    s=-1 if side=='R' else 1;t=k.leg(side);bn=side+' Thigh'
    for zz in z: P,Nn=k.strap([(a,zz+.006*np.cos(a)) for a in np.linspace(0,2*np.pi,8,endpoint=False)],.030,colour,20,.004,True,bind=bn,c=(s*abs(c[0]),c[1]),lift=.003,tree=t);i=int(np.argmin(P[:,1]));k.buckle(P[i],Nn[i],[0,0,1],.038,.034,bind=bn,t=.006)
    if not pouch: return
    p,n=k.around(s*1.38,(z[0]+z[1])/2,.004,c=(s*abs(c[0]),c[1]),t=t);k.pouch(p,n,.062,.175,.034,dark,colour,bn,flap=.3);q=p+n*.022+[0,0,.075];k.add(lathe([(.011,0),(.013,.01),(.012,.05),(.014,.075),(.010,.085)],8),'plastic',bn,q);q0=k.around(s*1.5,y-.02,.004)[0];k.add(ribbon(spline([q0,(q0+p)/2+n*.012,p+[0,0,.07]],7),np.tile(n,(7,1)),.032,.004),colour,bn)
def SL(q,low=.95): return [(-q*.19,-.02,low),(-q*.10,-.15,1.10),(q*.0,-.17,1.25),(q*.075,-.12,1.42),(q*.105,.0,1.54),(q*.06,.12,1.42),(-q*.02,.16,1.25),(-q*.11,.15,1.08),(-q*.18,.06,low)]
def SF(q,low=.96): return [(-q*.17,.02,low),(-q*.09,-.07,1.06),(q*.0,-.09,1.18),(q*.065,-.05,1.33),(q*.090,.06,1.455),(q*.05,.17,1.33),(-q*.02,.19,1.18),(-q*.10,.17,1.05),(-q*.16,.09,low)]
def phones(k,c,mat='plastic',pad='rubber',r=.078):
    """Headphones resting round the neck."""
    c=np.array(c);A=np.linspace(-2.35,2.35,16);P=np.array([c+[np.sin(a)*r,np.cos(a)*r*1.02,.012*np.cos(a)] for a in A]);k.add(ribbon(P,np.array([[np.sin(a),np.cos(a),.0] for a in A]),.022,.008),mat,'Neck')
    for q in (0,-1): d=P[q]-c;d/=np.linalg.norm(d);x=d;u=np.array([0,0,1.]);R=np.stack([np.cross(u,x),u,x],1);k.add(lathe([(.030,-.012),(.036,-.010),(.037,.004),(.030,.012),(.018,.015)],12),mat,'Neck',P[q]+[0,-.006,-.012],R);k.add(lathe([(.020,-.024),(.034,-.022),(.035,-.010),(.030,-.008)],12),pad,'Neck',P[q]+[0,-.006,-.012],R)
# ---------------------------------------------------------------- people
def ranger():
    p=Person('m',3);H=Body('Professions/Medical_Male_01');p.head(H);U=Body('Adults/Male_Adult_04');u=U.t[0];A=U.area;u.dye(A(U.tri([4,5,10,11,12,45,51,54,55,29,30])),'#472c1b',keep=.95,wear=.42,wearc='#8d6240',gloss=.42);u.dye(A(U.tri([8,15,16])),'#75603f',keep=1.1,gloss=.12);u.dye(A(U.tri([13,24,56,57])),'#1d2022',flat=True,rel=.9,gloss=.1);u.dye(A(U.tri([4,5]),(0,.745,1,.84)),'#86693f',keep=1.1,gloss=.12)
    p.wear(U,U.tri(no=[1,2,3,6,7,9,20,25,26,27,50,51,64,69])&(U.a.c[:,1]>.86));cargo_m(p,'#26241f','#39281a','#4a2f1c');G_=Body('Professions/Police_Male_02');m=G_.tri(box=(None,(.9,1.030),None))&(abs(G_.a.c[:,0])>.565);g=G_.t[0];ms=H.area(H.tri(k=1,box=(None,(1.60,1.69),(0,.3))));ar=G_.area(m);sk=ar&(g.c[...,0]>.09)&(g.c[...,0]>g.c[...,2]*1.6);skin_match(g,H.t[1],sk,ms);p.wear(G_,m,.8,1.);messy(p);looks(canvas=('#3d3823','#7d7450'),leather=('#432817','#8d5f38'),leather2=('#2f1d10','#74502f'),scarf='#6a6442')
    def gear(k):
        k.scarf([0,-.004,1.500],.086,.088,'scarf',drop=.05,r=.027);k.pack('trek','canvas','leather2',.150,z=1.25);P,Nn=k.sling(SL(-1),.040,'leather');k.buckle(P[13],Nn[13],P[14]-P[12],.048,.036,t=.008);k.belt(.878,.046,'leather')
        for a,w,h,d in ((-.62,.095,.105,.045),(-1.12,.075,.10,.042),(1.25,.085,.11,.045)): q,n=k.around(a,.868,.004);k.pouch(q,n,w,h,d,'leather','leather2','Pelvis')
        q,n=k.around(.36,.845,.006);k.clip(q+[0,-.010,-.02],.062,'Pelvis');q,n=k.around(.72,.80,.012);k.lantern(q+n*.018+[0,0,-.055],.10,'L Thigh');rig(k);q,n=k.cast([-.118,-.7,1.375],[0,1,0]);k.radio(q+np.array([0,-.012,0]),[-.15,-1,.1],'Spine2')
    p.gear=gear;return p
def trailblazer():
    p=Person('f',5);H=Body('Adults/Female_Adult_07');p.head(H);U=Body('Adults/Female_Adult_04');u=U.t[0];A=U.area;up=U.tri(box=(None,(.86,2),None),no=[2,3,58,59,5,6]);j=U.tri([1,4,10,18,19,71]);u.dye(A(j),'#4f2f1d',keep=.95,wear=.35,wearc='#94663f',gloss=.42);u.dye(A(U.tri([1]),(0,.30,.085,.52))|A(U.tri([1]),(.915,.30,1,.52)),'#86693f',keep=1.1,gloss=.12);u.dye(A(U.tri([14,17])),'#22262a',keep=.8,gloss=.12);hn=U.tri(box=(None,(.8,1.2),None))&(abs(U.a.c[:,0])>.49)&U.tri([2,3,58,59]);p.wear(U,up&~hn);p.hands(U,hn,'#231a14');cargo_f(p,'#33331f','#3d2a1b','#4d3220');ponytail(p);looks(canvas=('#40391f','#83784d'),leather=('#432817','#8d5f38'),leather2=('#2f1d10','#74502f'),steel=('#6c7064','#c9ccc4'))
    def gear(k):
        k.pack('trek','canvas','leather2',.215,z=1.19,w=.29,h=.41,d=.17,x=.098,strapw=.040);P,Nn=k.sling(SF(-1),.032,'leather',(0,.05,1.12));k.buckle(P[13],Nn[13],P[14]-P[12],.040,.032,t=.007);k.belt(.905,.042,'leather',c=(0,.03))
        for a,w,h,d in ((-.60,.085,.095,.040),(-1.1,.07,.09,.038),(1.2,.08,.10,.040)): q,n=k.around(a,.895,.004,c=(0,.03));k.pouch(q,n,w,h,d,'leather','leather2','Pelvis')
        q,n=k.around(.36,.875,.006,c=(0,.03));k.clip(q+[0,-.010,-.02],.055,'Pelvis');rig(k,(-.098,.03),(.745,.665),y=.905)
    p.gear=gear;return p
def skyline():
    """City runner: blue and white shell, slate cargo trousers."""
    p=Person('m',7);H=Body('Adults/Male_Adult_10');p.head(H);p.own_hair();U=Body('Adults/Male_Adult_17');u=U.t[0];A=U.area;yy,xx=np.mgrid[0:N,0:N]/N;u.plain(A(U.tri([3]))&(xx>.52)&(xx<.585)&(yy>.488)&(yy<.525),6)
    m=U.tri(no=[6,8,11,12,22,24,1,2])&(U.a.c[:,1]>.86);a=A(m);L=u.L;blue=a&(u.c[...,2]>u.c[...,0]*2.2)&(L<.25);white=a&(L>.28);u.dye(blue,'#1f62b8',keep=.9,gloss=.3);u.dye(white,'#cfd3d6',keep=1.1,big=50,gloss=.22);p.wear(U,m)
    p.hands(U,U.tri([1,2]));b=Body('Adults/Male_Adult_04');t=b.t[0];lg=b.tri([3,6,50,51]);t.dye(b.area(lg),'#33383f',keep=.95,gloss=.15);t.dye(b.area(lg)&(yy<.052),'#15181b',keep=1,gloss=.3);sh=b.tri(box=(None,(-1,.17),None))&~lg;s_=b.area(sh);cy=s_&(t.c[...,2]>t.c[...,0]*1.5)&(t.L>.04);mg=s_&(t.c[...,0]>t.c[...,1]*2)&(t.L>.02);t.dye(cy,'#1f62b8',keep=.8);t.dye(mg,'#1b1f24',keep=.8);p.wear(b,waist(b.a.take(lg),.90,.97,.08));p.wear(b,sh);looks(canvas='#20262e',canvas2='#1f62b8',strap=('#15181c','#4b5560'),leather2='#1f62b8')
    def gear(k): k.pack('city','canvas','canvas2',.148,z=1.27,w=.29,h=.43,d=.15,extras=(),strapw=.044);phones(k,[0,.004,1.500])
    p.gear=gear;return p
def sentinel():
    """Field guard: ochre shirt, load vest, beanie and beard."""
    p=Person('m',9);H=Body('Professions/Delivery_Male_01');p.head(H);U=Body('Professions/Military_Male_03');u=U.t[0];A=U.area;yy,xx=np.mgrid[0:N,0:N]/N
    m=(U.a.k==0)&(U.a.c[:,1]>.84)&(U.a.c[:,1]<1.56)&~U.tri([4,5,29,62,1,2,23,24,25,53,54,57,33,40]);sl=[9,10,34,45,13];V=Body('Professions/Military_Male_03');Z=Body('Professions/Military_Male_03');v=V.t[0];z=Z.t[0];c=U.a.c;ho=np.array([i for i in np.unique(U.a.isl[m]) if i!=3 and (lambda q:q[:,0].min()>-.01 and q[:,0].max()<.26 and q[:,1].min()>1.10 and q[:,1].max()<1.34)(U.a.p[U.a.isl==i].reshape(-1,3))]);m&=~U.tri(ho);v.plain(A(U.tri([9,10]))&(((xx>.148)&(xx<.218)&(yy>.495)&(yy<.62))|((xx>.785)&(xx<.865)&(yy>.50)&(yy<.605))),3);a=A(m);u.dye(a,'#33352c',keep=.85,big=30,gloss=.2);v.dye(A(U.tri(sl)),'#a87416',flat=True,rel=1.15,gloss=.12);p.wear(U,m&~U.tri(sl)&(abs(U.a.c[:,0])<.45));p.wear(V,U.tri(sl))
    ar=U.a.take(U.tri([23,24]));am=A(U.tri([23,24]));skin_match(z,H.t[1],am,H.area(H.tri(k=1,box=(None,(1.60,1.69),(.05,.3)))));p.L.append((ar,z,.8,1.));gl=U.tri([1,2,33,40]);u.dye(A(gl),'#26231d',flat=True,rel=1,gloss=.35,wear=.3);p.wear(U,gl,.8);cargo_m(p,'#5a4c33','#23221e','#5b4128');looks(leather=('#3a3a2e','#77745c'),leather2=('#26261f','#5b594a'))
    def gear(k):
        rig(k,colour='strap',dark='leather');q,n=k.around(-1.2,.86,.004);k.pouch(q,n,.08,.12,.045,'leather','leather2','Pelvis');q,n=k.cast([.10,-.7,1.40],[0,1,0]);k.radio(q+np.array([0,-.002,0]),[.1,-1,.1],'Spine2')
    p.gear=gear;return p
def blossom():
    """Street runner: rose hoodie, dark leggings, ponytail."""
    p=Person('f',11);H=Body('Professions/Sports_Female_02');p.head(H);U=Body('Adults/Female_Adult_12');u=U.t[0];A=U.area;yy,xx=np.mgrid[0:N,0:N]/N;m=U.tri(box=(None,(.84,2),None),no=[2,3,12,13,22,57]);a=A(m);C0=u.c;pr=a&(C0.max(-1)-C0.min(-1)>.022)&((C0[...,2]>C0[...,1]*1.5)|(C0[...,1]>C0[...,0]*1.6));st=pr&(C0[...,1]>C0[...,0]*1.6);u.plain(pr,2);u.dye(a,'#c2587c',keep=.8,big=60,rel=.5,gloss=.16);u.dye(st,'#f0e3e6',keep=.4,flat=True,rel=.4,gloss=.2)
    zp=a&(abs(xx-.497)<.006)&(yy>.80);u.dye(zp,'#b9b4b6',flat=True,rel=1,gloss=.6);p.wear(U,m);v=U.tri([22,57]);skin_match(u,H.t[1],A(v),H.area(H.tri(k=1,box=(None,(1.53,1.61),(-.05,.3)))));p.wear(U,v,1.,1.);p.hands(U,U.tri([2,3]));b=Body('Adults/Female_Adult_14');t=b.t[0];lg=b.tri(box=(None,(-1,.98),None))&b.tri([6,7]);ar=b.area(lg);t.dye(ar,'#1c1f25',keep=.7,rel=.3,gloss=.3);bo=b.tri(box=(None,(-1,.30),None))&~lg;t.dye(b.area(bo),'#d8d3d2',keep=.55,rel=.6,gloss=.35);p.wear(b,waist(b.a.take(lg),.90,.97,.12,-.03));p.wear(b,bo);ponytail(p,'#1c1512','#3a2a22',6,.8,3,64,(0,1.640,-.140),.6);looks(strap='#22242a',canvas='#23262d',canvas2='#c2587c',leather2='#c2587c')
    def gear(k): k.pack('city','canvas','canvas2',.205,z=1.20,w=.24,h=.34,d=.12,extras=(),strapw=.034,x=.092);phones(k,[0,.070,1.425],'screen','canvas2',.070)
    p.gear=gear;return p
def viper():
    """Tech scout: green hoodie, black cargo trousers, pack with light strips."""
    p=Person('m',13);H=Body('Adults/Male_Adult_12');p.head(H);U=Body('Adults/Male_Adult_20');u=U.t[0];A=U.area;m=U.tri([3,4,9,10,15,22,23]);u.dye(A(m),'#2f6b35',keep=.95,gloss=.16);p.wear(U,m);p.hands(U,U.tri([1,2]),'#17191a');plain_m(p,'#1d2023','#141516','strap');looks(canvas=('#16191a','#3f4a45'),canvas2='#1f2422',leather2=('#1b1e1f','#4c5553'),leather=('#1b1e1f','#4c5553'),strap=('#101213','#39413e'),glow='#38ff6a')
    def gear(k): k.pack('city','canvas','leather2',.150,z=1.26,w=.30,h=.44,d=.16,extras=(),strapw=.046,glow=True);rig(k,colour='strap',dark='leather',y=.86)
    p.gear=gear;return p
def rescue():
    """Rescue medic: white and red shell over navy."""
    p=Person('f',15);H=Body('Professions/Business_Female_01');p.head(H);p.own_hair();U=Body('Professions/Military_Female_01');u=U.t[0];A=U.area;yy,xx=np.mgrid[0:N,0:N]/N;m=(U.a.k==0)&(U.a.c[:,1]>.84)&(U.a.c[:,1]<1.49)&~U.tri([4,6,2,3]);sl=[7,8,32,40,12];V=Body('Professions/Military_Female_01');v=V.t[0];v.plain(A(U.tri([7,8]))&(((xx>.132)&(xx<.218)&(yy>.525)&(yy<.635))|((xx>.790)&(xx<.872)&(yy>.525)&(yy<.635))),3);u.dye(A(m),'#c04a12',keep=.75,big=30,gloss=.22);v.dye(A(U.tri(sl)),'#c3c8cc',flat=True,rel=1.1,gloss=.15);p.wear(U,m&~U.tri(sl));p.wear(V,U.tri(sl))
    gl=U.tri([2,3]);u.dye(A(gl),'#1a1d22',flat=True,rel=1,gloss=.35,wear=.2);p.wear(U,gl,.8);cargo_f(p,'#1e2836','#15181d','#23201d');looks(shell=('#c04a12','#e8925f'),leather2=('#d6d8da','#ffffff'),strap='#1a1d22',canvas=('#c04a12','#e8925f'),canvas2='#d6d8da')
    def gear(k):
        c=k.pack('trek','canvas','leather2',.225,z=1.20,w=.27,h=.36,d=.14,x=.098,strapw=.036,extras=('bottle',),strapm='strap',lift=.010)
        for w,h,o in ((.090,.030,0),(.030,.030,.030),(.030,.030,-.030)): k.add(sbox(w,.008,h,(1,1,1),12),'leather2','Spine2',c+[0,.07+.022+.0375+.012,-.36*.20+o])
        rig(k,(-.098,.03),(.745,.665),y=.905,colour='strap',dark='shell')
    p.gear=gear;return p
def forge():
    """Mechanic: check work shirt, tool belt, heavy boots."""
    p=Person('m',17);H=Body('Adults/Male_Adult_08');p.head(H);p.own_hair();U=Body('Professions/Construction_Male_01');u=U.t[0];A=U.area;c=U.a.c;m=U.tri(box=(None,(.16,1.56),None),no=[i for i in np.unique(U.a.isl[U.a.k==0]) if (lambda q:q[:,1].min()>.80 and q[:,1].max()<1.10 and abs(q[:,0]).max()<.30)(U.a.p[(U.a.isl==i)&(U.a.k==0)].reshape(-1,3))])&(U.a.k==0);hn=(U.a.k==0)&(abs(c[:,0])>.565)&(c[:,1]<1.045)&(c[:,1]>.86);up=A((U.tri([4,8,9,78,81])|(m&(c[:,1]>1.12)))&~hn);yy,xx=np.mgrid[0:N,0:N]/N;h=u.c.copy();g=(h@np.array([.3,.6,.1]))[...,None];q=np.clip(g*.55+(h[...,[2,1,0]]-g)*1.25*.55,0,1)*np.array([.86,.60,.46]);u.c=np.where(up[...,None],np.clip(q,0,1),u.c).astype(np.float32);je=U.tri([5,6])&m;ja=A(je)&(u.c[...,2]>u.c[...,0]*1.15);u.dye(ja,'#22303f',keep=1.05,hue=.2,gloss=.14);p.wear(U,m&~hn)
    p.hands(U,hn,'#3a2616');b=Body('Professions/Military_Male_03');bo=b.tri(box=(None,(-1,.17),None))&~b.tri([4,5]);b.t[0].dye(b.area(bo),'#3a2818',keep=1.05,wear=.35,gloss=.38);p.wear(b,bo);looks(leather=('#5a3a20','#a2744a'),leather2=('#33210f','#80552f'),canvas=('#4b4637','#8d8567'))
    def gear(k):
        P,Nn=k.sling(SL(-1,.96),.040,'leather');k.buckle(P[13],Nn[13],P[14]-P[12],.048,.036,t=.008);k.belt(.955,.050,'leather')
        q,n=k.around(1.45,.86,.02);k.pouch(q,n,.20,.20,.075,'canvas','leather','Pelvis',flap=.5);k.add(sbox(.012,.012,.16,(1,1,1),9),'steel','Pelvis',q+n*.03+[.0,.05,.12]);k.add(sbox(.024,.022,.09,(1,1,1),6),'shell','Pelvis',q+n*.03+[.0,-.04,.12])
        for a,w,h,d in ((-.95,.105,.15,.050),(-1.55,.080,.17,.045),(.75,.085,.11,.042)): q,n=k.around(a,.875,.006);k.pouch(q,n,w,h,d,'leather','leather2','Pelvis',flap=.28)
        for a,l,m,g in ((-1.05,.15,'steel','shell'),(-.88,.13,'steel','rubber')): q,n=k.around(a,.975,.026);k.add(lathe([(.0045,0),(.0045,l*.55)],8),m,'Pelvis',q);k.add(lathe([(.009,l*.5),(.012,l*.55),(.012,l*.92),(.008,l)],8),g,'Pelvis',q)
        q,n=k.around(-1.62,.86,.040);k.add(lathe([(.012,-.12),(.014,-.10),(.011,0),(.011,.10)],8),'rubber','Pelvis',q);k.add(sbox(.030,.115,.030,(2,3,2),7),'steel','Pelvis',q+[0,-.005,.115])
    p.gear=gear;return p
def nomad():
    """Rider: black leather over a pale shirt, satchel."""
    p=Person('m',19);H=Body('Adults/Male_Adult_04');p.head(H);curls(p,'#120d0a','#33241b',.021,460,7,width=.018);U=Body('Adults/Male_Adult_12');u=U.t[0];A=U.area;yy,xx=np.mgrid[0:N,0:N]/N;ja=U.tri([3,6,7,10,22,23]);jk=A(ja);sh=U.tri([14]);u.dye(jk,'#1f1e1f',keep=.62,big=40,rel=.9,wear=.5,wearc='#77706a',gloss=.55);u.dye(A(sh),'#a9a397',keep=1.,gloss=.1);p.wear(U,ja);p.wear(U,sh);oth=(U.a.k==0)&(U.a.c[:,1]>.86)&(abs(U.a.c[:,0])<.3)&~ja&~sh&~U.tri([4,5]);(p.wear(U,oth) if oth.any() else None);p.hands(U,U.tri([1,2]),'#1b1613');cargo_m(p,'#2c3138','#17181a','#1f1a17',tuck=.02);looks(leather=('#6a4424','#b98a58'),leather2=('#3f2814','#8d5f38'),canvas=('#5d5138','#978a63'),scarf='#7a2a22',cloth='#a39d91')
    def gear(k):
        k.skirt(.885,1.035,'cloth',-.018)
        P,Nn=k.sling(SL(1,.98),.040,'leather');k.buckle(P[13],Nn[13],P[14]-P[12],.048,.036,t=.008);q,n=k.around(-1.6,.84,.02);k.pouch(q,n,.27,.22,.080,'canvas','leather2','Pelvis',flap=.62);k.belt(.890,.040,'leather2',c=(0,.0),tilt=.014);k.scarf([0,-.002,1.500],.080,.082,'scarf',drop=.035,r=.022,rings=3,seed=8);rig(k,z=(.70,),side='L',colour='leather',pouch=False)
    p.gear=gear;return p
def horizon():
    """Trail guide: dark plum leather, scarf and satchel."""
    p=Person('f',21);H=Body('Adults/Female_Party_02');p.head(H);ponytail(p,'#241812','#5a3d2b',9,.62,0,80,(0,1.655,-.140),2.4);U=Body('Adults/Female_Adult_04');u=U.t[0];A=U.area;up=U.tri(box=(None,(.86,2),None),no=[2,3,58,59,5,6]);j=U.tri([1,4,10,18,19,71]);hn=U.tri([2,3,58,59])&(abs(U.a.c[:,0])>.49);u.dye(A(j),'#3a1c26',keep=.95,wear=.35,wearc='#8a5262',gloss=.45);u.dye(A(U.tri([14,17])),'#8f8470',keep=.8,gloss=.12);sk=U.tri([24]);skin_match(u,H.t[1],A(sk),H.area(H.tri(k=1,box=(None,(1.53,1.61),(-.05,.3)))));p.wear(U,up&~hn&~sk);p.wear(U,sk,1.,1.);p.hands(U,hn,'#2a1a12');cargo_f(p,'#2e2b2c','#3a2417','#3a2417',tuck=.13);looks(leather=('#5a3a20','#a2744a'),leather2=('#33210f','#80552f'),canvas=('#6d5f41','#a4966c'),scarf='#b58a3c',cloth='#857a66')
    def gear(k):
        k.skirt(.88,1.0,'cloth',-.010,(0,.03));k.scarf([0,.070,1.425],.082,.080,'scarf',drop=.035,r=.022,rings=4,seed=12);P,Nn=k.sling(SF(1,.93),.032,'leather',(0,.05,1.12));k.buckle(P[13],Nn[13],P[14]-P[12],.040,.032,t=.007);q,n=k.around(-1.6,.86,.02,c=(0,.03));k.pouch(q,n,.23,.19,.070,'canvas','leather2','Pelvis',flap=.62);k.belt(.890,.040,'leather2',c=(0,.03),tilt=.014);q,n=k.around(1.0,.89,.004,c=(0,.03));k.pouch(q,n,.08,.10,.04,'leather','leather2','Pelvis');k.rope(k.around(1.55,.80,.03,c=(0,.03))[0],.045,.085,16,'rope','Pelvis',loops=3,r=.007,yaw=1.5)
    p.gear=gear;return p
CAST=dict(ranger=ranger,trailblazer=trailblazer,skyline=skyline,blossom=blossom,sentinel=sentinel,viper=viper,rescue=rescue,forge=forge,nomad=nomad,horizon=horizon)
