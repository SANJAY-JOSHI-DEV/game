"""Skin and faces: MakeHuman's CC0 skin photo as a base, everything else (tan, stubble, brows, lips, pores, scars, dirt) painted from the shape."""
import numpy as np
from mats import *
from mh import D
from garments import noise,S,unit
_s={}
def skinphoto(n):
    if n not in _s: _s[n]=np.asarray(Image.open(f'{D}skins/textures/{n}.png').convert('RGB'),np.float32)/255
    return _s[n]
def base(c,o):
    a=skinphoto(o.spec['skin']);h,w=a.shape[:2];u,v=c.ex[...,0],c.ex[...,1];x=np.clip(u*w-.5,0,w-1.01);y=np.clip((1-v)*h-.5,0,h-1.01);x0=x.astype(int);y0=y.astype(int);fx=(x-x0)[...,None];fy=(y-y0)[...,None];q=(a[y0,x0]*(1-fx)+a[y0,x0+1]*fx)*(1-fy)+(a[y0+1,x0]*(1-fx)+a[y0+1,x0+1]*fx)*fy
    p=Paint(c,rgb(200,150,120),.52);p.col=q.astype(np.float32);return p
def P_skin(c,o):
    p=base(c,o);tan=rgb(190,134,100) if o.male else rgb(190,134,101);l=p.col.mean(-1,keepdims=True);p.col=p.col*.40+(l/.70*tan)*.60;p.col*=(1+.05*noise(c.P*40,151)+.05*noise(c.P*160,152))[...,None];p.h+=noise(c.P*620,153,2)*.00006;p.tint(rgb(168,98,78),S(.0,.7,noise(c.P*26,154))*.12);p.dirt(rgb(112,84,62),.42,seed=155,scale=20);p.r+=.05*noise(c.P*70,156);return p
HAIR=rgb(30,21,17)
def hairline(P,E,male):
    """> 0 inside the hair, metres above the hairline. E: eye height."""
    az=np.abs(np.arctan2(P[...,0],P[...,2]-.035))*180/np.pi
    y=np.interp(az,[0,20,42,58,70,78,88,100,125,180],[.070,.071,.058,.042,.018,-.008,-.014,-.030,-.062,-.080] if male else [.061,.060,.046,.026,.006,-.014,-.022,-.026,-.050,-.064]);return P[...,1]-E-y
def strokes(u,v,seed,fu=40,fv=260):
    """Fine parallel hairs: long along u, thin across v (both metres)."""
    return noise(np.stack([u*fu,v*fv*4,u*0+seed],-1),seed,2)
def P_face(c,o):
    H=o.D.H;E=H.head('eye.L');mo=H.tail('oris07.L');nt=o.nose;chin=o.chin;male=o.male;P=c.P;x=np.abs(P[...,0]);y=P[...,1];z=P[...,2];k=o.k;fr=S(-.02,.03,z-.05)
    p=base(c,o);tan=rgb(180,123,89) if male else rgb(186,127,92);l=p.col.mean(-1,keepdims=True);p.col=p.col*.34+(l/.68*tan)*.66
    p.col*=(1+.035*noise(P*30,161)+.035*noise(P*110,162))[...,None];pores=noise(P*900,163,2);p.h+=pores*.00005+np.minimum(noise(P*1500,164,1),0)*.00005;blob=lambda q,r,a: np.exp(-(((x-q[0])/r[0])**2+((y-q[1])/r[1])**2))*a*fr
    red=rgb(178,88,70) if male else rgb(196,102,88);p.tint(red,blob((.040,nt[1]+.004),(.020,.015),.26)+blob((0,nt[1]),(.014,.011),.26)+blob((0,chin[1]+.012),(.016,.010),.12)+blob((.087,E[1]-.006),(.014,.03),.0));p.tint(rgb(226,184,150),blob((.0,E[1]+.055),(.040,.020),.12)+blob((0,nt[1]+.026),(.006,.022),.14))
    p.tint(rgb(108,64,54),blob((E[0],E[1]+.002),(.022,.0125),.30 if male else .24)+blob((E[0],E[1]-.017),(.017,.005),.16));p.tint(rgb(150,98,74),S(.30,.75,noise(P*420,165,1))*S(.05,.02,np.abs(y-nt[1]-.012))*S(.07,.05,x)*(.22 if not male else .16)*fr)
    p.tint(rgb(122,74,54),np.exp(-(((x-.056)/.016)**2+((y-mo[1]-.020-(x-.056)*.7)/.010)**2))*fr*.34);p.tint(rgb(122,74,54),blob((.0125,nt[1]+.030),(.0045,.020),.22)+blob((0,mo[1]-.0095),(.013,.0035),.30))  # hollows under the cheekbone, beside the nose, under the lip
    # lips
    lip=np.clip(S(.90,.97,1-((x/(mo[0]+.0065))**2+((y-(mo[1]+.0045))/(.0105 if male else .0122))**2)*.0),0,0)
    q=p.col;ra=base(c,o).col;lp=S(1.30,1.55,ra[...,0]/np.maximum(ra[...,1],.05))*S(.036,.028,x)*S(.022,.015,np.abs(y-mo[1]-.005))*fr;p.tint(rgb(148,84,70) if male else rgb(168,80,72),lp*(.70 if male else .85));p.r-=lp*.14
    p.tint(rgb(70,34,30),np.exp(-((y-mo[1]-.0055+.0018*np.cos(x/.008))/.0011)**2)*S(.026,.018,x)*fr*.55)
    # brows
    bl=np.array([[.0125,.0185],[.022,.0215],[.036,.0245],[.046,.0228],[.056,.0165]]) if male else np.array([[.0135,.0175],[.024,.0225],[.037,.0275],[.047,.0245],[.0555,.0180]])
    d,s,L=line(np.stack([x,y-E[1]],-1),bl);th=np.interp(s/L,[0,.15,.55,1],[.0062,.0076,.0056,.0016] if male else [.0036,.0046,.0037,.0011]);sg=(y-E[1])-np.interp(x,bl[:,0],bl[:,1]);st=strokes(s+sg*.55,sg-s*.38,171,150,420);m=S(1.45,.25,d/th)*fr*S(.004,.0,-(s-.0));p.tint(HAIR,np.clip(m*(1.02+.95*st),0,1)*.96);p.h+=m*st*.0002
    # beard: dots everywhere it grows, denser on chin and lip
    if male:
        cheek=np.interp(x,[0,.02,.035,.05,.062,.075,.09],[nt[1]-.012,nt[1]-.013,mo[1]+.004,mo[1]+.004,mo[1]+.016,E[1]-.030,E[1]-.020]);low=np.interp(x,[0,.05,.09],[chin[1]-.030,chin[1]-.020,chin[1]+.02]);b=S(.004,-.012,y-cheek+.004*noise(P*60,172))*S(-.02,.012,y-low)*S(-.02,.02,z-.012);gote=np.clip(np.exp(-((x)/.017)**2)*S(.0,.006,chin[1]+.034-y)+np.exp(-((y-mo[1]-.0155)/.0055)**2)*S(.030,.022,x)+np.exp(-((x-.029)/.006)**2)*S(.012,-.01,np.abs(y-mo[1]+.008)-.012),0,1)*fr;b=np.clip(b*(.55+.75*gote),0,1.25)*(1-lp)
        dots=S(.05,.60,noise(P*1700,173,1)+.25*noise(P*300,174));hairs=S(.05,.45,strokes(y,P[...,0]*1.+y*.12,175,90,300));p.tint(rgb(70,48,39),b*.46);p.tint(rgb(32,23,19),np.clip(b*(dots*.52+hairs*.36),0,.8));p.h+=b*dots*.00012;p.r+=b*.12
    else: p.tint(rgb(92,56,44),blob((E[0]+.004,E[1]+.0085),(.021,.0045),.30))
    # scars: thin healed scratches with a red rim
    sc=[[(-.049,-.021),(-.030,-.039)],[(-.055,-.028),(-.041,-.043)],[(-.036,-.020),(-.029,-.028)]] if male else [[(-.046,-.026),(-.031,-.036)],[(-.050,-.032),(-.040,-.039)]]
    for i,(a,b_) in enumerate(sc):
        a=np.array(a);b_=np.array(b_);w=np.stack([P[...,0],y-E[1]],-1);dd,ss,ll=line(w+(.0012*noise(P*160,181+i))[...,None],np.array([a,(a+b_)/2+[.001,-.001],b_]));tp=np.sin(np.pi*np.clip(ss/ll,0.03,.97))**.5;m=np.exp(-(dd/(.0011*tp))**2)*(P[...,2]>.06);p.tint(rgb(196,84,66),np.exp(-(dd/.0030)**2)*(P[...,2]>.06)*.24*tp);p.tint(rgb(112,32,28),m*(.58 if i<2 else .4));p.h-=m*.0003
    if male:
        w=np.stack([P[...,0],y-E[1]],-1);dd,ss,ll=line(w,np.array([(.0235,.0305),(.0265,.0120)]));m=np.exp(-(dd/.0012)**2)*(z>.06);p.tint(rgb(214,164,140),m*.9);p.h-=m*.0002  # old cut through the brow
    # hair roots on the scalp
    e=hairline(P,E[1],male)+(.006 if male else .010)*noise(P*70,183);t=S(-.004 if male else -.009,.011,e);p.tint(HAIR*1.15,np.clip(t*(.93+.12*strokes(y,P[...,0],184,30,150)),0,1));p.r+=(.92-p.r)*t;c.ao=c.ao*(1-.72*np.clip(t,0,1))  # the hair above keeps the light off
    if male: sb=S(.004,-.0,np.abs(x-.078)-.010)*S(E[1]-.050,E[1]-.030,y)*S(E[1]+.01,E[1]-.01,y);
    p.dirt(rgb(104,76,56),.34,seed=185,scale=17);p.r=np.clip(p.r-.10*np.exp(-(x/.014)**2)*S(.05,.0,np.abs(y-nt[1]-.02))*fr-.05*S(.03,.05,y-E[1])*fr+.05*pores,.3,.9);return p
MAT=dict(face=P_face,skin=P_skin)
