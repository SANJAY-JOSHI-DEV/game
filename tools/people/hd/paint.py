"""One painter per material. Each gets the baked shape of its piece and returns colour, roughness and fine height."""
import numpy as np
from mats import *
from garments import noise,S,unit
import mats
OCHRE=rgb(150,112,62)
def outline(p,c,colr,ins=.006,r=.2):
    """Stitch line just inside the edge of a patch."""
    x=c.A-np.abs(c.a);y=c.B-np.abs(c.b);d=np.minimum(x,y);s=np.where(x<y,c.b,c.a);p.stitch(np.abs(d-ins),s,colr);return d
def P_jacket(c,o):
    p=leather(c,o.jbase,o.jworn,1.,.50);male=o.male
    for L in o.jlines: d,s,_=line(c.P0,L);p.seam(d,s,OCHRE,rows=(1,-0.) if False else (1,))
    for L in o.jzips: d,s,l=line(c.P0,L);p.zipper(d,s,l)
    p.dirt(rgb(92,74,56),.35,scale=9);return p
def P_leatherflap(c,o): p=leather(c,o.jbase*1.08,o.jworn,1.,.52);outline(p,c,OCHRE);p.dirt(rgb(92,74,56),.25);return p
def P_band(c,o):
    p=leather(c,o.jbase*.95,o.jworn,1.1,.52);b=(c.v-c.v.min())/max(np.ptp(c.v),1e-6);p.stitch(np.abs(c.b+c.B*.42),c.a,OCHRE);p.stitch(np.abs(c.b-c.B*.30),c.a,OCHRE);return p
def P_collar(c,o): p=leather(c,o.jbase*1.02,o.jworn,1.,.52);t=c.b/c.B;p.tint(o.lining,S(-.28,-.36,t));p.stitch(np.abs(c.b-c.B*.86),c.a,OCHRE);p.stitch(np.abs(np.abs(c.a)-c.A+.007),c.b,OCHRE);return p
def P_zip(c,o):
    p=leather(c,o.jbase*.8,o.jworn,.6,.55);t=(c.b/c.B+1)/2;m=S(.36,.42,t)*S(.70,.64,t);p.tint(rgb(30,25,22),m);k=(np.abs((c.a/.0045)%1-.5)>.2)*S(.40,.44,t)*S(.66,.62,t);p.tint(rgb(150,140,122),k);p.r+=(.36-p.r)*k;p.stitch(np.abs(c.b+c.B*.62),c.a,OCHRE);return p
def P_cuff(c,o):
    p=twill(c,rgb(140,118,88),rgb(178,158,126),.8,tex='rough_linen',seed=15);t=c.b/c.B;p.stitch(np.abs(c.b+c.B*.18),c.a,rgb(96,74,48));p.tint(rgb(78,60,44),S(.2,.8,noise(c.P*24,17))*.55);p.dirt(rgb(74,58,44),.5);return p
def P_shirt(c,o):
    if "shirt" not in o.g: return Paint(c,o.shirt)
    p=Paint(c,o.shirt,.88);p.grain('cotton_jersey',.12,.8,.00015);p.col*=(1+.14*noise(c.P*9,19))[...,None];p.edge(o.shirt*1.6,.35,.002,20)
    if o.male:
        d=np.abs(c.P0[...,0]);y=o.D.neck[1]-c.P0[...,1];f=(c.P0[...,2]>0);m=f&(y<.215*o.k);p.h+=S(.017,.0155,d)*m*.0012;p.stitch(np.where(m,np.abs(d-.0145),9),y,rgb(52,50,50));p.stitch(np.where(m,d+9*(d>.0012),9),y,rgb(14,13,13))
        for i in range(4): r=np.hypot(d,y-(.095+.034*i)*o.k)+9*(~f);p.h+=S(.0056,.0048,r)*.0014;p.tint(rgb(46,40,36),S(.0056,.0048,r))
    p.stitch(np.abs(c.P0[...,1]-o.g['shirt']['P0'][:,1].min()-.016),c.u,rgb(58,56,56));return p
def P_pants(c,o):
    p=twill(c,o.pants,o.pworn,.85)
    for L in o.plines: d,s,_=line(c.P0,L);p.seam(d,s,OCHRE*(.95 if o.male else .85),rows=(1,),depth=.0012);p.tint(o.pworn,np.exp(-(d/.006)**2)*(noise(c.P*50,23)*.5+.5)*.45)
    k=o.D.kn[1];y=c.P[...,1];kn=S(.14,.06,np.abs(y-k))*S(-.02,.03,c.N[...,2]);p.col*=(1+.0*kn)[...,None];p.tint(rgb(72,54,38),S(.15,.6,noise(c.P*13,25,4))*.28);p.dirt(rgb(88,70,52),.42,seed=27);p.tint(rgb(86,66,47),S(.55,.28,y+.10*noise(c.P*12,28))*S(-.2,.5,noise(c.P*34,29,4)+.25)*.75);return p
def P_ppocket(c,o): p=twill(c,o.pants*1.05,o.pworn,1.);outline(p,c,OCHRE);p.tint(rgb(72,54,38),S(.1,.6,noise(c.P*17,25,4))*.3);p.dirt(rgb(88,70,52),.4);return p
def P_pplain(c,o): p=twill(c,o.pants*.9,o.pworn,.8);p.stitch(np.abs(np.abs(c.b)-c.B*.62),c.a,OCHRE);return p
def P_belt(c,o):
    p=leather(c,rgb(56,37,26),rgb(122,82,52),1.,.48,seed=33);e=c.B-np.abs(c.b);p.h-=np.exp(-((e-.0030)/.0009)**2)*.0005;p.stitch(np.abs(e-.0042),c.a,rgb(160,120,72));p.tint(rgb(24,16,12),S(.0022,.0004,e)*.6);x=(c.a/.024)%1-.5;h=np.hypot(x*.024,c.b);p.tint(rgb(14,10,8),S(.0026,.0018,h)*(c.B>.011)*.9);p.h-=S(.003,.0018,h)*.0014*(c.B>.011);return p
def P_webbing(c,o):
    p=Paint(c,rgb(54,46,38),.86);w=np.sin(c.a*2*np.pi/max(.0032,2.4*c.px));p.col*=(1+.10*w)[...,None];p.h+=w*.00025;p.edge(rgb(112,88,62),.7,seed=35);e=c.B-np.abs(c.b);p.stitch(np.abs(e-.005),c.a,rgb(128,98,60));p.tint(rgb(84,58,38),S(.0,.6,noise(c.P*18,36))*.45);p.dirt(rgb(100,80,60),.5);return p
def P_pouch(c,o):
    p=leather(c,o.pouch,rgb(122,92,60),1.,.60,seed=37,cracks=.35);outline(p,c,rgb(142,108,64),.0055);p.dirt(rgb(98,80,58),.5);return p
def P_holster(c,o): p=leather(c,rgb(74,43,28),rgb(140,90,54),1.,.46,seed=39);outline(p,c,rgb(176,136,84),.005);return p
def P_kneepad(c,o):
    p=leather(c,rgb(52,38,31) if o.male else rgb(40,34,31),rgb(142,100,62) if o.male else rgb(104,80,58),1.35,.48,seed=43,cracks=.8);x=np.abs(c.a)/c.A;y=np.abs(c.b)/c.B;m=np.maximum(x,np.maximum(y,(x+y)*.70));d=np.abs(m-.90)*c.A;p.stitch(d,np.where(x>y,c.b,c.a),rgb(176,128,68));p.col*=(1-.5*np.exp(-((m-.83)/.03)**2))[...,None];p.tint(rgb(150,104,62),S(.68,.72,m)*S(.80,.74,m)*(noise(c.P*60,44)*.5+.6)*.55);p.tint(rgb(98,76,55),S(.0,.7,noise(c.P*20,45,4))*.55);return p
def P_pack(c,o):
    if o.male: base=camo(c.P,11,((58,56,42),(84,74,54),(30,29,25),(98,86,64)))
    else: base=rgb(58,54,45)
    p=twill(c,base,rgb(128,112,84),.75,tex='rough_linen',size=.14,seed=47);p.tint(rgb(74,50,34),S(.93,.95,np.abs(c.b)/c.B)*.55);outline(p,c,rgb(140,108,66),.008);p.dirt(rgb(96,78,58),.75);return p
def P_scarf(c,o): b=camo(c.P,24,((74,74,50),(104,98,68),(40,42,32),(122,114,84)));p=twill(c,b,rgb(140,134,102),.8,tex='rough_linen',size=.10,seed=49);p.col*=(1-.35*S(.0,.004,-c.cv))[...,None];return p
def P_hood(c,o): return twill(c,rgb(30,29,29) if o.male else rgb(58,42,33),rgb(78,72,66),.7,tex='rough_linen',seed=50)
def P_rope(c,o): return rope(c)
def P_lace(c,o): p=rope(c,rgb(122,92,64),.006);return p
def P_steel(c,o): return metal(c,rgb(108,102,94),.38,.5)
def P_bright(c,o): return metal(c,rgb(158,156,150),.28,.15)
def P_dark(c,o): return metal(c,rgb(50,46,43),.44,.35)
def P_bronze(c,o): return metal(c,rgb(118,100,78),.36,.4)
def P_bottle(c,o): p=metal(c,rgb(120,118,113),.33,.22);p.tint(rgb(56,52,46),S(.1,.7,noise(np.stack([c.P[...,0]*40,c.P[...,1]*9,c.P[...,2]*40],-1),53,4))*.55);return p
def P_glass(c,o): p=Paint(c,rgb(255,150,48),.2);t=np.exp(-((c.b if False else c.a)/.016)**2);p.col=mix(rgb(196,92,24)*np.ones_like(p.col),rgb(255,214,120),np.clip(t,0,1));return p
def P_rubber(c,o): return rubber(c)
def P_radio(c,o):
    p=rubber(c,rgb(34,34,34));m=(np.abs(c.a)<c.A*.68)&(np.abs(c.b)<c.B*.9);g=(np.abs((c.b/.0042)%1-.5)<.2)&m&(c.b>-.002)&(c.b<c.B*.52)&(c.A>.017)&(c.B>.03);p.h-=g*.001;p.col*=np.where(g,.45,1)[...,None];s=(np.abs(c.a)<c.A*.6)&(c.b<-.008)&(c.b>-.026)&(c.A>.017)&(c.B>.03);p.tint(rgb(58,66,56),s*.8);return p
def P_boot(c,o):
    t=c.a;a=np.abs(c.b);toe=S(.775,.79,t);stay=S(.62,.58,a)*S(.30,.33,a)*S(.70,.68,t);counter=S(2.05,2.15,a)*S(.34,.36,t)*S(.62,.60,t);band=S(.115,.105,t);strap=S(.028,.022,np.abs(t-.315-.035*np.cos(c.b)))*S(.5,.6,a);pan=np.clip(toe+stay+counter+band+strap,0,1)
    p=leather(c,rgb(62,43,30),rgb(122,88,58),1.,.56,seed=57);dark=twill(c,rgb(40,34,30),rgb(92,74,56),.8,tex='rough_linen',seed=58);m=1-np.clip(pan-toe,0,1);side=S(.70,.80,a)*S(.72,.66,t);k=np.clip(m*side,0,1)[...,None];p.col=p.col*(1-k)+dark.col*k;p.r=p.r*(1-k[...,0])+.86*k[...,0];p.tint(rgb(46,34,27),toe*.75)
    for q,v in((t,.775),(t,.115)): d=np.abs(q-v)*.62;p.stitch(np.abs(d-.005),c.b*.05,rgb(186,146,92))
    for v in(.62,): d=np.abs(a-v)*.055;p.stitch(np.abs(d-.004)+9*(t>.69),t*.62,rgb(186,146,92))
    d=np.abs(a-2.1)*.055;p.stitch(np.abs(d-.004)+9*((t<.35)|(t>.61)),t*.62,rgb(186,146,92));y=c.P[...,1];mud=S(.20,.03,y+.05*noise(c.P*22,59,4))*(.45+.55*S(-.3,.4,noise(c.P*46,60,4)));p.tint(rgb(98,77,54),mud*.6);p.r+=(.9-p.r)*mud*.8;p.dirt(rgb(98,78,56),.4,seed=61);return p
def P_sole(c,o): p=rubber(c,rgb(34,30,27));y=c.P[...,1];p.tint(rgb(122,92,60),S(.021,.024,y)*.9);p.tint(rgb(104,82,58),S(.1,.6,noise(c.P*36,62,4)+.25)*.72);p.r[:]=.9;return p
def P_tongue(c,o):
    p=leather(c,rgb(58,42,32),rgb(120,88,56),.8,.6,seed=63);x=c.a+c.A;outline(p,c,rgb(150,112,66),.004);return p
def P_bootpad(c,o): p=leather(c,rgb(44,34,28),rgb(110,82,56),1.,.6,seed=64);p.dirt(rgb(110,88,64),.4);return p
def P_glove(c,o):
    p=leather(c,rgb(38,33,30),rgb(98,80,62),1.,.5,seed=65,cracks=.5);p.r+=.05;return p
def P_gloverim(c,o): return leather(c,rgb(32,28,26),rgb(104,84,64),1.1,.52,seed=66)
def P_bedroll(c,o): return twill(c,rgb(150,118,80),rgb(186,154,110),.8,tex='rough_linen',size=.12,seed=67)
def P_rollend(c,o):
    p=twill(c,rgb(150,118,80),rgb(186,154,110),.5,tex='rough_linen',size=.12,seed=68);r=(c.B-c.b)
    return p
def P_badge(c,o):
    x=c.a/c.A;y=c.b/c.B;p=Paint(c,rgb(38,40,40),.8);m=np.maximum(np.abs(x),np.abs(y));rim=S(.80,.84,m);p.tint(rgb(142,120,84),S(.78,.80,m)*S(.88,.86,m));p.tint(rgb(52,40,32),S(.88,.9,m))
    pk=lambda x0,h,w: (y+.45)<(h-np.abs(x-x0)*h/w)+.06*noise(np.stack([x*9,y*3,x*0],-1),69)
    for x0,h,w in((-.30,.62,.55),(.34,.70,.55),(.02,1.02,.62)): q=pk(x0,h,w)&(y>-.45)&(m<.78);p.tint(rgb(160,146,118) if x0==.02 else rgb(112,104,86),q*1.);sn=q&(y+.45>h*.62+.10*np.abs(noise(np.stack([x*8,x*0,x*0],-1),70)));p.tint(rgb(214,206,186),sn*.9)
    p.tint(rgb(34,36,32),((y<-.45+.18*np.abs(((x*4.5)%1)-.5)*2*(1)+.0)&(y>-.72)&(m<.78))*1.);w=np.sin((c.a+c.b)*2*np.pi/.0018);p.h+=w*.0001;p.edge(rgb(170,150,120),.5,seed=71);p.dirt(rgb(90,74,56),.4);return p
def P_watch(c,o): p=rubber(c,rgb(30,29,29));return p
def P_dial(c,o):
    r=(c.B-c.b);th=c.u/.0168;R=.0168*o.k;x=np.clip(r/np.maximum(c.B*2,1e-6),0,1);p=Paint(c,rgb(16,17,19),.18);q=(np.abs((th/(2*np.pi)*12)%1-.5)>.40)&(x<.42)&(x>.2);p.tint(rgb(214,206,186),q*.95);return p
def P_cord(c,o): return rubber(c,rgb(48,38,30))
def P_eye(c,o):
    x=c.a;y=c.b;r=np.hypot(x,y);R=o.eyer;ir=R*.455;pu=ir*.36;th=np.arctan2(y,x);p=Paint(c,rgb(214,204,196),.16);v=np.abs(noise(np.stack([np.cos(th)*5,np.sin(th)*5,r/R*2.5],-1),73,4));p.tint(rgb(190,96,84),S(.05,.0,v)*S(ir*1.15,R*1.0,r)*.25);p.tint(rgb(186,140,128),S(ir*1.2,R*1.05,r)*.35)
    f=noise(np.stack([np.cos(th)*26,np.sin(th)*26,r/ir*1.3],-1),74,3);dk,lt=((58,40,24),(150,108,62)) if o.male else ((44,52,44),(126,140,112));i=mix(np.broadcast_to(rgb(*dk),x.shape+(3,)),rgb(*lt),np.clip(.42+.8*f,0,1)*S(.98,.5,r/ir));i=mix(i,rgb(112,78,42),S(.75,.40,r/ir)*.45);i=mix(i,rgb(20,16,13),S(.82,1.,r/ir)*.9);i=mix(i,rgb(5,4,4),S(1.12,.92,r/pu));m=S(ir*1.04,ir*.95,r);p.col=mix(p.col,i,m);p.r=np.where(r<ir*1.1,.08,.18).astype(np.float32);p.col*=(1-.38*S(R*.18,R*.72,y))[...,None];return p
MAT=dict(jacket=P_jacket,jacketpocket=P_leatherflap,jacketflap=P_leatherflap,jacketband=P_band,collar=P_collar,zipedge=P_zip,cuff=P_cuff,shirt=P_shirt,pants=P_pants,pantspocket=P_ppocket,pantsflap=P_ppocket,pantsplain=P_pplain,belt=P_belt,webbing=P_webbing,pouch=P_pouch,holster=P_holster,kneepad=P_kneepad,packmain=P_pack,scarf=P_scarf,hood=P_hood,rope=P_rope,lace=P_lace,steel=P_steel,bright=P_bright,darkmetal=P_dark,bronze=P_bronze,bottle=P_bottle,glass=P_glass,rubber=P_rubber,radio=P_radio,knife=P_holster,boot=P_boot,sole=P_sole,tongue=P_tongue,bootpad=P_bootpad,glove=P_glove,gloverim=P_gloverim,bedroll=P_bedroll,rollend=P_rollend,badge=P_badge,watchband=P_watch,dial=P_dial,cord=P_cord,accent=P_cord,eye=P_eye)
METAL=dict(steel=1,bright=1,darkmetal=.9,bronze=1,bottle=1);GLOW=dict(glass=1.)
