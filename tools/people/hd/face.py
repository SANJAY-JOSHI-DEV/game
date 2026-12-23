"""Skin and faces: MakeHuman's CC0 skin photo as a base, everything else (tone, stubble, brows, lips, pores) painted from the shape."""
import numpy as np
from mats import *
from mh import D
from garments import noise,S,unit
_s={}
def skinphoto(n):
    if n not in _s:
        from scipy.ndimage import gaussian_filter as G
        a=np.asarray(Image.open(f'{D}skins/textures/{n}.png').convert('RGB'),np.float32)/255;_s[n]=np.clip(a+.9*(a-G(a,(6,6,0))),0,1)  # the photograph with its small spots, pores and lines brought out
    return _s[n]
def base(c,o):
    a=skinphoto(o.spec['skin']);h,w=a.shape[:2];u,v=c.ex[...,0],c.ex[...,1];x=np.clip(u*w-.5,0,w-1.01);y=np.clip((1-v)*h-.5,0,h-1.01);x0=x.astype(int);y0=y.astype(int);fx=(x-x0)[...,None];fy=(y-y0)[...,None];q=(a[y0,x0]*(1-fx)+a[y0,x0+1]*fx)*(1-fy)+(a[y0+1,x0]*(1-fx)+a[y0+1,x0+1]*fx)*fy
    p=Paint(c,rgb(200,150,120),.52);p.col=q.astype(np.float32);return p
def P_skin(c,o):
    p=base(c,o);tan=TONE[o.male];l=p.col.mean(-1,keepdims=True);p.col=p.col*.22+(np.clip(l/.70,.82,1.12)*tan)*.30+tan*.48;p.col*=(1+.025*noise(c.P*40,151)+.02*noise(c.P*160,152))[...,None];p.h+=noise(c.P*620,153,2)*.00006;p.tint(rgb(178,112,94),S(.0,.7,noise(c.P*26,154))*.09);p.r+=.05*noise(c.P*70,156);return p
HAIR=rgb(38,27,21)
TONE={True:rgb(186,134,104),False:rgb(204,154,126)}
def hairline(P,E,male):
    """> 0 inside the hair, metres above the hairline. E: eye height."""
    az=np.abs(np.arctan2(P[...,0],P[...,2]-.035))*180/np.pi
    y=np.interp(az,[0,20,40,52,62,72,80,88,100,125,180],[.065,.0655,.0615,.053,.036,.010,-.016,-.020,-.034,-.060,-.074] if male else [.065,.0635,.055,.039,.019,-.006,-.022,-.026,-.050,-.064,-.064]);return P[...,1]-E-y
def topmask(P,E,k):
    """1 where the man's hair is long, 0 on the short sides."""
    x=np.abs(P[...,0]);y=P[...,1]-E;z=P[...,2];return S(.046,.076,y+.012*S(.0,-.08,z)-.006)*S(.076,.052,x)*S(-.090,-.050,z)
BROW={True:[[.0140,.0170],[.022,.0195],[.036,.0222],[.047,.0212],[.056,.0162]],False:[[.0155,.0200],[.024,.0230],[.037,.0262],[.047,.0246],[.0555,.0190]]}
_e={}
def earmask(P,H):
    from scipy.spatial import cKDTree;from mh import target
    q=np.zeros(len(H.v),bool)
    for sd in 'lr': i,d=target(f'ears/{sd}-ear-scale-incr');q[i[np.linalg.norm(d,axis=1)>.0025]]=1
    for sg in(1,-1):
        m=q&(H.v[:,0]*sg>0);x=H.v[m,0]*sg;c=np.median(H.v[m][x>np.percentile(x,80)],0);d=(H.v-c)/[1,.034,.021];q[m&((d[:,1]**2+d[:,2]**2)>1)]=0
    fa=H.B.f[H.body_faces()]
    for _ in(0,1): q[fa[~q[fa].all(1)]]=0  # not the scalp around it
    b=np.unique(fa);b=b[(H.v[b,1]>H.head('neck01')[1]-.05)];a=b[q[b]];o=b[~q[b]];X=P.reshape(-1,3);v=H.v[b];d,i=cKDTree(v).query(X,k=10,workers=4);w=np.exp(-((d/np.maximum(d[:,:1]*1.2,.0035))**2));return S(.35,.70,(w*q[b][i]).sum(1)/w.sum(1)).reshape(P.shape[:-1])  # weighed over the neighbours, so its edge runs smooth
def strokes(u,v,seed,fu=40,fv=260):
    """Fine parallel hairs: long along u, thin across v (both metres)."""
    return noise(np.stack([u*fu,v*fv*4,u*0+seed],-1),seed,2)
def P_face(c,o):
    H=o.D.H;E=H.head('eye.L');mo=H.tail('oris07.L');nt=o.nose;chin=o.chin;male=o.male;P=c.P;x=np.abs(P[...,0]);y=P[...,1];z=P[...,2];k=o.k;fr=S(-.02,.03,z-.05)
    p=base(c,o);tan=TONE[male]*.97;l=p.col.mean(-1,keepdims=True);w=.55 if male else .30;p.col=p.col*w+(l/.68*tan)*(1-w)  # the same tone as the neck below
    p.col*=(1+.035*noise(P*30,161)+.035*noise(P*110,162))[...,None];pores=noise(P*900,163,2);p.h+=pores*.00005+np.minimum(noise(P*1500,164,1),0)*.00005;blob=lambda q,r,a: np.exp(-(((x-q[0])/r[0])**2+((y-q[1])/r[1])**2))*a*fr
    red=rgb(178,88,70) if male else rgb(196,102,88);p.tint(red,blob((.040,nt[1]+.004),(.024,.018),.17)+blob((0,nt[1]),(.014,.011),.15)+blob((0,chin[1]+.012),(.016,.010),.12)+blob((.087,E[1]-.006),(.014,.03),.0));p.tint(rgb(226,184,150),blob((.0,E[1]+.055),(.040,.020),.12)+blob((0,nt[1]+.026),(.006,.022),.14))
    p.tint(rgb(108,64,54),blob((E[0],E[1]+.002),(.022,.0125),.10 if male else .12)+blob((E[0],E[1]-.017),(.017,.005),.05));p.tint(rgb(150,98,74),S(.30,.75,noise(P*420,165,1))*S(.05,.02,np.abs(y-nt[1]-.012))*S(.07,.05,x)*(.10 if not male else .08)*fr)
    p.tint(rgb(122,74,54),np.exp(-(((x-.056)/.016)**2+((y-mo[1]-.020-(x-.056)*.7)/.010)**2))*fr*(.12 if male else .10));p.tint(rgb(150,98,78),blob((.0125,nt[1]+.030),(.0045,.020),.14)+blob((0,mo[1]-.0095),(.013,.0035),.30))  # hollows under the cheekbone, beside the nose, under the lip
    # lips
    lip=np.clip(S(.90,.97,1-((x/(mo[0]+.0065))**2+((y-(mo[1]+.0045))/(.0105 if male else .0122))**2)*.0),0,0)
    q=p.col;ra=base(c,o).col;lp=S(1.30,1.55,ra[...,0]/np.maximum(ra[...,1],.05))*S(.036,.028,x)*S(.022,.015,np.abs(y-mo[1]-.005))*fr;p.tint(rgb(172,106,94) if male else rgb(184,94,90),lp*(.36 if male else .62));p.r-=lp*.14
    p.tint(rgb(70,34,30),np.exp(-((y-mo[1]-.0055+.0018*np.cos(x/.008))/.0011)**2)*S(.026,.018,x)*fr*.55)
    p.tint(TONE[male]*(1.02 if male else 1.04),blob((E[0]-.002,E[1]+.0160),(.027,.0125),.72))  # the photograph has dark upper lids, which look tired
    # brows
    bl=np.array(BROW[male])
    d,s,L=line(np.stack([x,y-E[1]],-1),bl);th=np.interp(s/L,[0,.15,.55,1],[.0044,.0058,.0048,.0020] if male else [.0032,.0042,.0034,.0014]);sg=(y-E[1])-np.interp(x,bl[:,0],bl[:,1]);st=strokes(s+sg*.55,sg-s*.38,171,150,420);m=S(1.7,.15,d/th)*fr*S(-.001,.009,s)*S(L+.004,L-.012,s);p.tint(HAIR if male else rgb(84,56,40),np.clip(m*(.92+.7*st),0,1)*(.60 if male else .55));p.h+=m*st*.0001
    # beard: dots everywhere it grows, denser on chin and lip
    if male:
        cheek=np.interp(x,[0,.02,.035,.05,.062,.075,.09],[nt[1]-.012,nt[1]-.013,mo[1]+.004,mo[1]+.004,mo[1]+.016,E[1]-.030,E[1]-.020]);low=np.interp(x,[0,.05,.09],[chin[1]-.030,chin[1]-.020,chin[1]+.02]);b=S(.004,-.012,y-cheek+.004*noise(P*60,172))*S(-.02,.012,y-low)*S(-.012,.022,z-.022);gote=np.clip(np.exp(-((x)/.017)**2)*S(.0,.006,chin[1]+.034-y)+np.exp(-((y-mo[1]-.0155)/.0055)**2)*S(.030,.022,x)+np.exp(-((x-.029)/.006)**2)*S(.012,-.01,np.abs(y-mo[1]+.008)-.012),0,1)*fr;b=np.clip(b*(.62+.38*gote),0,1)*(1-lp)
        dots=S(.05,.60,noise(P*1700,173,1)+.25*noise(P*300,174));hairs=S(.05,.45,strokes(y,P[...,0]*1.+y*.12,175,90,300));p.tint(rgb(104,78,66),b*.34);p.tint(rgb(44,32,26),np.clip(b*(dots*.50+hairs*.20),0,.62));p.h+=b*dots*.00012;p.r+=b*.12
    else: p.tint(rgb(120,76,62),blob((E[0]+.004,E[1]+.0085),(.021,.0045),.16))
    # hair roots on the scalp
    ear=earmask(P,H);e=hairline(P,E[1],male)
    if male:  # shaved sides: density grows with height above the line, every hair is a dot
        tp=topmask(P,E[1],k);grow=np.clip(S(-.004,.040,e+.004*noise(P*60,183))**.7*.88+tp*.6,0,1);sharp=S(-.003,.0045,e+.0015*noise(P*160,185));dots=S(-.25,.55,noise(P*1300,186,1)+.35*strokes(y,P[...,2],184,60,260));t=np.clip(sharp*(.30+.70*grow)*(.55+.45*dots+tp*.4),0,.97)*(1-ear)
        p.tint(rgb(92,70,60),sharp*(1-ear)*.35*(1-tp));p.tint(HAIR*1.1,t);p.h+=dots*sharp*(1-ear)*.00018*(1-tp);p.r+=(.80-p.r)*t*.7;c.ao=c.ao*(1-.55*tp)
    else: t=S(-.008,.013,e+.004*noise(P*70,183)+.006*strokes(y,P[...,0],184,30,330))*(1-ear);p.tint(rgb(62,41,29),np.clip(t*(.92+.12*strokes(y,P[...,0],184,30,150)),0,.97));p.r+=(.85-p.r)*t;c.ao=c.ao*(1-.55*S(.002,.02,e)*(1-ear))
    p.r=np.clip(p.r+.05-.06*np.exp(-(x/.014)**2)*S(.05,.0,np.abs(y-nt[1]-.02))*fr+.07*pores,.3,.9);c.ao=1-(1-c.ao)*(1-.45*blob((E[0],E[1]+.006),(.030,.020),1.));return p
MAT=dict(face=P_face,skin=P_skin)
