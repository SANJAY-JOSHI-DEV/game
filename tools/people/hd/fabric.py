"""Painters for the sportswear, boots and pack: woven, knitted and coated cloth drawn at texel size, panels with sewn borders."""
import numpy as np
from mats import *
from garments import noise,S,unit
from paint import P_eye,P_dial,P_watch,P_dark,P_bright
D2=np.pi/180
G_=lambda a,b,c: rgb(a,b,c)
# base colours: man graphite, stone and orange; woman slate, light grey and teal
LOOK=dict(
 ranger=dict(shirt=G_(150,155,160),shirt2=G_(74,80,88),outer=G_(58,63,70),outer2=G_(92,98,105),pants=G_(118,113,103),pants2=G_(62,64,67),accent=G_(232,104,26),line=G_(34,36,40),pack=G_(66,71,78),lid=G_(228,102,28),mesh=G_(40,42,46),web=G_(34,36,40),boot=G_(92,92,92),boot2=G_(48,50,54),mid=G_(168,164,156),glove=G_(46,48,52)),
 trailblazer=dict(shirt=G_(16,122,122),shirt2=G_(12,94,98),outer=G_(172,181,186),outer2=G_(74,88,102),pants=G_(56,64,76),pants2=G_(88,99,112),accent=G_(20,158,152),line=G_(52,60,70),pack=G_(84,98,112),lid=G_(22,136,134),mesh=G_(48,54,62),web=G_(44,50,58),boot=G_(134,138,140),boot2=G_(66,74,84),mid=G_(196,196,190),glove=G_(52,58,66)))
def finish(p,seed=4,amt=1.):
    """Folds: deeper in the hollows, a little paler on the ridges; very light use, no dirt."""
    c=p.c;p.col*=(1-.30*amt*S(.1,1.6,-c.cv/.0022))[...,None];p.col=mix(p.col,np.clip(p.col*1.28+.02,0,1),S(.35,1.7,c.cv/.0022)*.40*amt);p.col*=(1+.035*noise(c.P*9,seed)+.02*noise(c.P*60,seed+1))[...,None];return p
def weave(c,base,rough=.80,kind='twill',seed=11,mel=0.):
    """twill: fine diagonal stretch cloth. rip: ripstop squares. knit: small loops. mesh: open holes. plain: smooth shell."""
    p=Paint(c,base,rough);u,v,px=c.u,c.v,c.px
    if kind=='twill': t=np.sin((u+v*.9)*2*np.pi/max(.0017,4.2*px));p.col*=(1+.07*t)[...,None];p.h+=t*.00006
    if kind=='rip':
        w=max(.0058,9*px);l=np.maximum(S(.40,.47,np.abs(u/w%1-.5)),S(.40,.47,np.abs(v/w%1-.5)));p.col*=(1+.13*l)[...,None];p.h+=l*.00016;t=np.sin(u*2*np.pi/max(.0012,3.7*px))*np.sin(v*2*np.pi/max(.0012,3.7*px));p.col*=(1+.04*t)[...,None]
    if kind=='knit': t=np.sin(u*2*np.pi/max(.0021,4.4*px));q=np.sin(v*2*np.pi/max(.0030,5.3*px)+np.abs(t)*1.5);p.col*=(1+.07*t+.04*q)[...,None];p.h+=(t*.6+q*.4)*.00008
    if kind=='mesh':
        w=max(.0040,5*px);y=v/w;x=u/w+.5*(np.floor(y)%2);r=np.hypot(x%1-.5,(y%1-.5)*1.05);l=S(.36,.24,r);p.col*=(1-.55*l)[...,None];p.h-=l*.0004
    if mel: p.col*=(1+mel*noise(np.stack([u*1400,v*420,u*0+seed],-1),seed,2))[...,None]
    return p
def panel(p,f,colr,thread=None,s=None,soft=.0004,sew=True,rows=(1,),lift=0.,tex=None):
    """Where f (metres inside the panel) is positive the cloth is another colour; its border is a sewn seam."""
    c=p.c;gy,gx=np.gradient(f);g=np.clip(np.hypot(gx,gy)/c.px,.45,1.7);d=f/g;m=S(-c.px*.5,c.px*.6,d);q=(tex.col if tex is not None else np.broadcast_to(np.asarray(colr,np.float32),p.col.shape));p.col=p.col*(1-m[...,None])+q*m[...,None]
    if tex is not None: p.h+=(tex.h-p.h)*m;p.r+=(tex.r-p.r)*m
    p.h+=m*lift
    if sew: s=c.P0[...,1]*1.2+c.P0[...,0] if s is None else s;p.seam(np.abs(d),s,thread,w=.0042,depth=.0008,rows=rows,shade=.45)
    return m
def stripe(p,f,colr,w): c=p.c;gy,gx=np.gradient(f);d=np.abs(f)/np.clip(np.hypot(gx,gy)/c.px,.45,1.7);m=S(w+c.px*.5,w-c.px*.5,d);p.tint(colr,m);p.h+=m*.0003;p.r+=(.55-p.r)*m;return m
def zipline(p,f,s,inside,tape,teeth=rgb(120,124,128)):
    """A closed zip along f = 0 where inside > 0."""
    c=p.c;gy,gx=np.gradient(f);d=np.abs(f)/np.clip(np.hypot(gx,gy)/c.px,.45,1.7);e=S(0,.002,inside);m=S(.0070,.0062,d)*e;p.tint(tape,m);p.h-=S(.0040,.0030,d)*e*.0009;t=S(.0021,.0014,d)*e;p.tint(teeth*.5,t);p.tint(teeth,t*(np.abs(s/.0036%1-.5)>.2));p.stitch(np.abs(d-.0088)+9*(1-e),s,tape*1.6+.05);p.h+=np.exp(-((d-.0088)/.0025)**2)*e*.0007
def torso(c,o):
    D=o.D;k=o.k;P=c.P0;x=P[...,0];z=P[...,2]-(D.neck[2]+.012);az=np.abs(np.arctan2(x,z))/D2;return az,(D.sh[1]-P[...,1])/k,x/k,z/k
def arm(c,o):
    D=o.D;q=c.P0.copy();q[...,0]=np.abs(q[...,0]);t,ax=D.armpos(q);d=q-ax;a=unit(D.el-D.sh);u=unit(np.cross(a,[0,1.,0]));v=np.cross(a,u);return t,np.arctan2(d@v,d@u)/D2,np.linalg.norm(d,axis=-1)
def leg(c,o):
    D=o.D;P=c.P0;ax=D.legaxis(P[...,1],P[...,0]);sg=np.where(P[...,0]>0,1,-1);d=(P-ax);return np.arctan2(d[...,0]*sg,d[...,2])/D2,P[...,1]/o.k,np.maximum(np.hypot(d[...,0],d[...,2]),.02)
def P_shirt(c,o):
    az,y,x,z=torso(c,o);t,ph,r=arm(c,o)
    if o.male:
        p=weave(c,o.shirt,.82,'knit',mel=.10);th=o.shirt2*.7;L=np.linalg.norm(o.D.el-o.D.sh);on=t>-.6
        panel(p,(.34-t)*L+.020*np.cos(ph*D2),o.accent,th,ph*D2*.05,tex=weave(c,o.accent,.80,'knit'));panel(p,(.10-t)*L+9*(~on)*0+.02*np.cos(ph*D2),o.shirt2,th,ph*D2*.05,tex=weave(c,o.shirt2,.80,'knit'))
        e=.052-np.hypot((t-1.03)*L*.72,((ph-o.elbow+180)%360-180)*D2*r*1.0);panel(p,e,o.shirt2,th,ph*D2*.04+t*L,tex=weave(c,o.shirt2,.78,'rip'),lift=.0006)
        stripe(p,(t-1.72)*L,o.accent,.0035)
    else:
        p=weave(c,o.shirt,.66,'knit');th=o.shirt2*.8;panel(p,x*0+(np.abs(x)-.085-.05*y+.03*S(.18,.34,y))*o.k,o.shirt2,th,c.P0[...,1],tex=weave(c,o.shirt2,.72,'mesh'));p.stitch(np.abs(c.P0[...,1]-c.P0[...,1].min()-.016),x,th)
    return finish(p,20)
def P_vest(c,o):
    az,y,x,z=torso(c,o);p=weave(c,o.outer,.72,'twill');th=o.outer2;R=.15;fr=z>0
    side=(.052-np.abs(az-96)*D2*R-.012*S(.30,.10,y));panel(p,side*o.k-9*(y<.05)*.01,o.mesh,th,c.P0[...,1],tex=weave(c,o.mesh,.86,'mesh'))
    yoke=np.where(fr,.062-y-.05*np.abs(x),.085-y);panel(p,yoke*o.k,o.outer2,o.line,x*o.k,tex=weave(c,o.outer2,.74,'rip'));stripe(p,np.where(fr,9,y-.100)*o.k,o.accent,.0022)
    zipline(p,np.where(fr,(np.abs(x)-.105-(y-.34)*.35),9.)*o.k,c.P0[...,1],np.where((y>.300)&(y<.425),.02,-.01),o.line)
    panel(p,(y-.435)*o.k,o.outer*.86,th,x*o.k,rows=(1,));return finish(p,21)
def P_jacket(c,o):
    az,y,x,z=torso(c,o);t,ph,r=arm(c,o);p=weave(c,o.outer,.58,'rip');th=o.outer2;L=np.linalg.norm(o.D.el-o.D.sh);fr=z>0;ar=c.mask*0+(t>0)
    yoke=np.where(fr,.050-y,.080-y)+.0*x;top=np.where(t>.0,(.30-t)*L+.028*np.cos((ph-o.elbow)*D2)*-1,yoke*o.k);panel(p,top,o.outer2,o.outer2*.7,np.where(t>0,ph*D2*.05,x*o.k),tex=weave(c,o.outer2,.62,'rip'))
    stripe(p,np.where(t>.0,(t-.30)*L-.028*np.cos((ph-o.elbow)*D2)*-1-.008,9.),o.accent,.0024)
    e=np.where(t>.3,.044-np.hypot((t-1.03)*L*.70,((ph-o.elbow+180)%360-180)*D2*r),-9);panel(p,e,o.outer2,o.outer2*.7,ph*D2*.04+t*L,tex=weave(c,o.outer2,.70,'twill'),lift=.0005)
    zipline(p,np.where(fr&(t<.2),(np.abs(x)-.108-(y-.30)*.30),9.)*o.k,c.P0[...,1],np.where((y>.235)&(y<.365),.02,-.01),o.accent*.9);panel(p,np.where(t<.2,-np.abs(az-100)*D2*.15+.0012,-9),o.outer*.9,th,c.P0[...,1]);return finish(p,22)
def P_pants(c,o):
    a,y,r=leg(c,o);k=o.k;kn=o.D.kn[1]/k;hj=o.D.hipj[1]/k;w=o.D.hip/k;th=o.pants2*.8 if o.male else o.pants2*1.2;aa=np.abs(a);sew=dict(s=c.P0[...,1]);A=a*D2*r
    if o.male:
        p=weave(c,o.pants,.84,'twill');low=lambda y0:S(y0,y0-.05,y)
        # knee: a shaped patch with darts, reinforced seat and inner ankle
        f=np.minimum(.100-np.abs(y-kn-.012)*1.0,(62-aa*1.0)*D2*r+.012*np.sin((y-kn)*18));panel(p,f*k,o.pants2,th,c.P0[...,1]+A,tex=weave(c,o.pants2,.80,'rip'),lift=.0008,rows=(1,2.1))
        for dy in(.030,-.036): m=np.exp(-((y-kn-dy-.010*np.cos(a*D2*2))/.0016)**2)*(aa<56);p.h-=m*.0010;p.col*=(1-.40*m)[...,None]
        panel(p,np.minimum(np.minimum((aa-122)*D2*r,y-kn-.20+.05*np.cos((a-180)*D2*1.5)),w-.03-y)*k,o.pants2,th,c.P0[...,1],tex=weave(c,o.pants2,.82,'rip'));panel(p,np.minimum(-(a+38)*D2*r,.215-y)*k,o.pants2,th,c.P0[...,1],tex=weave(c,o.pants2,.80,'rip'))
        stripe(p,np.where((y>w-.135)&(y<w-.02)&(aa<100),(y-(w-.035)+(aa-34)*.0016),9.)*k*.0+np.where((aa>25)&(aa<95),(y-(w-.030)+(aa-30)*.00165),9.)*k,o.line,.0011);zipline(p,np.where((aa>28)&(aa<95),(y-(w-.030)+(aa-30)*.00165),9.)*k,A,np.where((aa>34)&(aa<88),.02,-.01),o.pants2)
        for g in(92,): d=np.abs(a-g)*D2*r;p.seam(d*k+9*(aa<0),c.P0[...,1],th,w=.0042,depth=.0009)
    else:
        p=weave(c,o.pants,.70,'knit');f=(np.abs(a-(100-34*S(kn+.10,kn+.38,y)))*-1*D2*r+.026-.010*S(kn,.2,y));panel(p,f*k,o.pants2,th,c.P0[...,1],tex=weave(c,o.pants2,.72,'mesh'))
        stripe(p,(np.abs(a-(100-34*S(kn+.10,kn+.38,y)))*D2*r-.034+.010*S(kn,.2,y))*k*np.where(a>0,1,9)+np.where(a<(100-34*S(kn+.10,kn+.38,y)),0,.5),o.accent,.0016)
        f=np.minimum(.085-np.abs(y-kn-.012),(58-aa)*D2*r+.010*np.sin((y-kn)*18));panel(p,f*k,o.pants*.72,o.pants2,c.P0[...,1]+A,tex=weave(c,o.pants*.74,.78,'rip'),lift=.0006)
        for dy in(.026,-.030): m=np.exp(-((y-kn-dy-.010*np.cos(a*D2*2))/.0015)**2)*(aa<52);p.h-=m*.0008;p.col*=(1-.35*m)[...,None]
        panel(p,(y-(w-.030))*k,o.pants*.80,o.pants2,A,tex=weave(c,o.pants*.80,.70,'knit'))
    p.seam(np.abs(c.P0[...,0])+9*(y<hj-.075)+9*(c.P0[...,2]>0)*(y>w),c.P0[...,1],th,w=.0042,depth=.0008);m=S(.26,.13,y+.02*noise(c.P*30,29))*S(-.2,.6,noise(c.P*40,30));p.tint(rgb(120,104,82),m*.22);return finish(p,23)
def strip_(c,base,kind='twill',rough=.8,seed=31,rows=(.70,)):
    p=weave(c,base,rough,kind,seed)
    for q in rows: p.stitch(np.abs(np.abs(c.b)-c.B*q),c.a,np.clip(base*1.6+.04,0,1))
    return finish(p,seed,.6)
def P_trim(c,o): return strip_(c,o.line,'knit',.82)
def P_cuff(c,o):
    p=weave(c,o.shirt2 if o.male else o.outer2,.82,'knit');t=np.sin(c.a*2*np.pi/.0042);p.h+=t*.00035;p.col*=(1+.16*t)[...,None];return finish(p,32,.6)
def P_panthem(c,o): return strip_(c,o.pants2,'rip')
def P_topbind(c,o): return strip_(c,o.shirt2,'knit')
def P_shirtcollar(c,o): p=weave(c,o.shirt2,.82,'knit');q=(c.b/c.B+1)/2;stripe(p,(q-.40)*c.B*2,o.accent,.0016);return finish(p,33,.6)
def P_collar(c,o): p=weave(c,o.outer2 if o.male else o.outer2,.74,'rip');q=(c.b/c.B+1)/2;p.stitch(np.abs(q-.34)*c.B*2,c.a,np.clip(o.outer2*1.5,0,1));p.tint(o.accent,S(.66,.68,q)*(0. if o.male else .9));return finish(p,34,.6)
def P_plain(c,o): return finish(weave(c,o.outer2,.62,'rip'),35)
def P_zip(c,o):
    p=weave(c,o.line,.8,'twill');d=np.abs(c.b);t=S(.0026,.0018,d);k=np.abs(c.a/.0040%1-.5)>.18;p.tint(rgb(20,21,23),t);p.tint(rgb(150,153,156),t*k);p.h+=t*k*.0009;p.r+=(.38-p.r)*t*k;p.stitch(np.abs(d-c.B*.78),c.a,np.clip(o.line*1.8,0,1));return p
def P_zip2(c,o): p=weave(c,o.accent*.85 if not o.male else o.line,.8,'twill');q=(c.b/c.B+1)/2;t=S(.50,.53,q)*S(.70,.67,q);k=np.abs(c.a/.0042%1-.5)>.2;p.tint(rgb(30,32,34),t);p.tint(rgb(190,194,196),t*k);p.r+=(.4-p.r)*t*k;p.h+=t*k*.0007;return p
def patchy(c,o,base,kind,zipat,tape,seed=36):
    p=weave(c,base,.74,kind);x=c.A-np.abs(c.a);y=c.B-np.abs(c.b);d=np.minimum(x,y);p.stitch(np.abs(d-.005),np.where(x<y,c.b,c.a),np.clip(base*1.7+.03,0,1));p.col*=(1-.35*S(.0025,.0,d))[...,None];zipline(p,c.b-zipat*c.B,c.a,c.A*.82-np.abs(c.a),tape);return finish(p,seed,.8)
def P_vestpocket(c,o): return patchy(c,o,o.outer2,'rip',.55,o.line)
def P_thighpocket(c,o): return patchy(c,o,o.pants2 if o.male else o.pants*.8,'rip',.62 if o.male else .72,o.accent*.9)
def web(c,base,edge=None,seed=38):
    p=Paint(c,base,.72);w=np.sin(c.a*2*np.pi/max(.0030,4*c.px));q=np.sin(c.b*2*np.pi/max(.0032,4.6*c.px));p.col*=(1+.12*w*q)[...,None];p.h+=w*q*.0002;e=c.B-np.abs(c.b);p.col*=(1-.35*S(.0018,.0,e))[...,None]
    if edge is not None: p.tint(edge,S(.0052,.0045,e)*S(.0022,.0028,e))
    return finish(p,seed,.5)
def P_web(c,o): return web(c,o.web)
def P_webbelt(c,o): return web(c,o.line,o.accent)
def P_packpad(c,o): p=weave(c,o.mesh,.88,'mesh');e=c.B-np.abs(c.b);p.tint(o.accent,S(.0055,.0045,e));p.stitch(np.abs(e-.0085),c.a,np.clip(o.mesh*2,0,1));return finish(p,39,.6)
def P_pack(c,o):
    p=weave(c,o.pack,.66,'rip');x=c.A-np.abs(c.a);y=c.B-np.abs(c.b);d=np.minimum(x,y);P=c.P;O,R,w,h,dp,_=o.packat;l=(P-O)@R;q=l[...,1]/h;panel(p,(-.30-q)*h,o.pack*.62,np.clip(o.pack*1.5,0,1),l[...,0],tex=weave(c,o.pack*.62,.74,'twill'))
    a=np.abs(l[...,0]);out=l[...,2]>0;zipline(p,np.where(out&(q>-.05),a-w*.355,9.),l[...,1],np.where((q>.02)&(q<.40),.02,-.01),o.line);p.seam(np.abs(np.abs(l[...,2])-dp*.36)+9*(a<w*.42),l[...,1],np.clip(o.pack*1.6,0,1),w=.0040,depth=.0008);return finish(p,40)
def P_packlid(c,o):
    p=weave(c,o.lid,.62,'rip');O,R,w,h,dp,_=o.packat;l=(c.P-O)@R;e=np.where(l[...,2]>0,l[...,1]-h*.5,9.);zipline(p,e,l[...,0],w*.40-np.abs(l[...,0]),o.line);p.col*=(1+.0*e)[...,None];return finish(p,41)
def P_packmesh(c,o): return finish(weave(c,o.mesh,.86,'mesh'),42)
def P_packtrim(c,o): return strip_(c,o.accent,'knit',.8,43,())
def P_pouch(c,o):
    p=weave(c,o.outer if o.male else o.pack,.70,'rip');zipline(p,np.where((c.N[...,1]>.72)|(c.A<.02),9.,c.b-c.B*.42),c.a,c.A*.86-np.abs(c.a),o.line);return finish(p,44)
def plastic(c,base,rough=.46,seed=45): p=Paint(c,base,rough);p.col*=(1+.06*noise(c.P*80,seed))[...,None];p.tint(np.clip(base*1.9+.04,0,1),S(.2,1.3,c.cv/.0007)*.30);p.h+=noise(c.P*1500,seed+1,1)*.00002;return p
def P_clip(c,o): return plastic(c,rgb(34,35,38))
def P_beltbuckle(c,o): p=plastic(c,rgb(52,54,58),.40);p.h-=S(.0016,.0008,np.abs(c.a-.004)+9*(np.abs(c.b)>c.B*.8))*.001;return p
def P_accent(c,o): return plastic(c,o.accent,.55)
def P_sheath(c,o): return plastic(c,rgb(40,42,45),.55)
def P_grip(c,o): p=plastic(c,rgb(44,45,48),.72);p.tint(o.accent,S(.0040,.0032,np.abs(c.a+.020)));t=np.sin(c.u*2*np.pi/.004);p.h+=t*.0002;return p
def P_bottle(c,o): p=Paint(c,rgb(150,154,156),.30);p.col*=(1+.05*noise(np.stack([c.P[...,0]*40,c.P[...,1]*9,c.P[...,2]*40],-1),53,4))[...,None];y=c.v-c.v.min();p.tint(o.accent,S(.080,.082,y)*S(.128,.126,y));return p
def P_boot(c,o):
    t=c.a;a=np.abs(c.b);toe=S(.785,.80,t);stay=S(.62,.58,a)*S(.10,.13,t)*S(.70,.68,t);heel=S(2.0,2.12,a)*S(.30,.33,t)*S(.66,.63,t);cap=np.clip(toe+heel,0,1);side=S(.75,.85,a)*S(1.95,1.8,a)*S(.40,.46,t)*S(.80,.76,t)
    p=weave(c,o.boot,.82,'mesh');T=weave(c,o.boot2,.60,'twill',seed=47);p.col=mix(p.col,T.col,np.clip(cap+stay,0,1));p.r+=(.62-p.r)*np.clip(cap+stay,0,1);sh=S(.34,.30,t);p.col=mix(p.col,weave(c,o.boot*.80,.80,'twill').col,sh*(1-np.clip(stay+heel,0,1)));q=side*(np.abs(((t*5.2-a*.55)%1)-.5)<.17);p.tint(o.boot2*1.15,q);p.h+=q*.0006
    p.tint(o.accent,S(.012,.009,np.abs(t-.36))*S(1.9,2.0,a));p.tint(o.accent,S(.055,.045,np.abs(a-2.62))*S(.10,.13,t)*S(.33,.31,t)*0)
    for v,x in((.785,t),(.62,a)): d=np.abs(x-v)*(.62 if v>.7 else .055);p.stitch(np.abs(d-.004)+9*((x is a)&(t>.69)),c.b*.05 if v>.7 else t*.62,np.clip(o.boot2*2,0,1))
    y=c.P[...,1];mud=S(.085,.02,y+.03*noise(c.P*22,59,4))*(.4+.6*S(-.3,.4,noise(c.P*46,60,4)));p.tint(rgb(110,92,70),mud*.35);p.r+=(.9-p.r)*mud*.6;return finish(p,48,.8)
def P_sole(c,o):
    p=rubber(c,rgb(34,35,37));y=c.P[...,1];p.tint(o.mid,S(.0225,.0245,y)*S(.050,.047,y+.0*c.P[...,2])*.95);p.tint(o.accent,S(.0205,.0215,y)*S(.0245,.0235,y)*.9);p.tint(rgb(110,92,70),S(.1,.6,noise(c.P*36,62,4)+.05)*.40);p.r[:]=.88;return p
def P_tongue(c,o): p=weave(c,o.boot2,.82,'mesh');p.stitch(np.abs(c.B-np.abs(c.b)-.004),c.a,np.clip(o.boot2*2,0,1));return p
def P_bootpad(c,o): return finish(weave(c,o.boot2,.84,'knit'),49,.7)
def P_lace(c,o): p=Paint(c,o.accent,.8);t=((c.a/.005+c.b/(2*np.pi))%1);k=np.abs(np.sin(t*np.pi));p.col*=(.70+.35*k)[...,None];p.h+=k*.0004;return p
def P_glove(c,o): p=weave(c,o.glove,.80,'twill',seed=50);q=c.N[...,1];p.edge(np.clip(o.glove*1.8,0,1),.35,seed=65);return finish(p,51,.8)
def P_gloverim(c,o): return strip_(c,o.line,'knit',.8,52,())
MAT=dict(shirt=P_shirt,vest=P_vest,jacket=P_jacket,pants=P_pants,trim=P_trim,cuff=P_cuff,panthem=P_panthem,topbind=P_topbind,shirtcollar=P_shirtcollar,collar=P_collar,jacketplain=P_plain,zip=P_zip,zip2=P_zip2,vestpocket=P_vestpocket,thighpocket=P_thighpocket,webbelt=P_webbelt,packweb=P_web,packpad=P_packpad,packmain=P_pack,packlid=P_packlid,packmesh=P_packmesh,packtrim=P_packtrim,pouch=P_pouch,clip=P_clip,beltbuckle=P_beltbuckle,accent=P_accent,sheath=P_sheath,grip=P_grip,bottle=P_bottle,boot=P_boot,sole=P_sole,tongue=P_tongue,bootpad=P_bootpad,lace=P_lace,glove=P_glove,gloverim=P_gloverim,watchband=P_watch,darkmetal=P_dark,bright=P_bright,steel=P_bright,dial=P_dial,eye=P_eye)
METAL=dict(bright=1,steel=1,darkmetal=.9,bottle=1);GLOW={}
CLOTH={'shirt','vest','jacket','pants','trim','cuff','panthem','topbind','shirtcollar','collar','jacketplain','zip','zip2','vestpocket','thighpocket'}
# which dye a piece takes in the variants of the two people: 1 shirt, 2 vest or jacket, 3 trousers, 4 pack
DYE=dict(shirt=1,cuff=1,topbind=1,shirtcollar=1,vest=2,jacket=2,trim=2,collar=2,jacketplain=2,vestpocket=2,pants=3,panthem=3,thighpocket=3,packmain=4,packlid=4,packmesh=4,packweb=4,packpad=4,packtrim=4)
DENS=dict(pants=.95,shirt=.95,vest=1.1,jacket=.95,packmain=.62,packlid=.70,packmesh=.55,packweb=.6,packpad=.7,packtrim=.6,clip=.8,bottle=.6,accent=.8,sole=.75,lace=.7,bright=.8,darkmetal=.9,dial=1.6,boot=.95,vestpocket=1.1,thighpocket=1.1,pouch=.9,collar=1.05,jacketplain=.6,webbelt=.9)
