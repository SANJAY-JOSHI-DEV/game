"""Painters: turn baked shape information into colour, roughness and fine height for each material. Photographed detail: Poly Haven (CC0)."""
import os,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter as G
from garments import noise,S
TEX=os.environ.get('HD_TEX','.')+'/';_c={}
def photo(name,kind,size_m,px):
    """Tileable photo scaled so that it covers size_m metres at px metres per texel; mean-free for heights, mean-1 for colours."""
    n=int(np.clip(round(size_m/px),16,2048));k=(name,kind,n)
    if k not in _c:
        im=Image.open(f'{TEX}{name}_{kind}.jpg');a=np.asarray(im.convert('RGB' if kind=='Diffuse' else 'L').resize((n,n),Image.LANCZOS),np.float32)/255
        if kind=='Diffuse': a=a/a.mean((0,1))
        elif kind=='Displacement': a=a-G(a,n/24,mode='wrap')
        _c[k]=a
    return _c[k]
def tile(a,u,v,size_m):
    h,w=a.shape[:2];x=(u/size_m*w)%w;y=(-v/size_m*h)%h;x0=np.floor(x).astype(int)%w;y0=np.floor(y).astype(int)%h;fx=(x-np.floor(x));fy=(y-np.floor(y));x1=(x0+1)%w;y1=(y0+1)%h
    if a.ndim==3: fx=fx[...,None];fy=fy[...,None]
    return (a[y0,x0]*(1-fx)+a[y0,x1]*fx)*(1-fy)+(a[y1,x0]*(1-fx)+a[y1,x1]*fx)*fy
mix=lambda a,b,t: a+(np.asarray(b,np.float32)-a)*(t[...,None] if np.ndim(t)==np.ndim(a)-1 else t)
rgb=lambda *c: np.array(c,np.float32)/255
def line(P,L):
    """Distance to a polyline, length along it, and side (sign by the reference direction)."""
    L=np.asarray(L,float);best=np.full(P.shape[:-1],9.,np.float32);s=np.zeros_like(best);acc=0
    for a,b in zip(L[:-1],L[1:]):
        e=b-a;l=np.linalg.norm(e)
        if l<1e-6: continue
        t=np.clip(((P-a)@e)/(l*l),0,1);d=np.linalg.norm(P-a-t[...,None]*e,axis=-1);m=d<best;best=np.where(m,d,best);s=np.where(m,acc+t*l,s);acc+=l
    return best,s,acc
def dash(s,period=.0052,duty=.62): return S(0,.25,duty/2-np.abs((s/period)%1-.5)+.12)
class Paint:
    """Working state while a piece is painted."""
    def __init__(p,c,base,rough=.7): p.c=c;sh=c.ao.shape;p.col=np.broadcast_to(np.asarray(base,np.float32),sh+(3,)).copy();p.r=np.full(sh,rough,np.float32);p.h=np.zeros(sh,np.float32)
    def tint(p,colr,t): p.col=mix(p.col,colr,np.clip(t,0,1))
    def grain(p,name,size,amt=1.,depth=.0002,colour=1.):
        c=p.c;d=tile(photo(name,'Diffuse',size,c.px),c.u,c.v,size);l=d.mean(-1,keepdims=True);p.col*=1+(l-1)*amt;p.h+=tile(photo(name,'Displacement',size,c.px),c.u,c.v,size)*depth;return l[...,0]
    def seam(p,d,s,thread,w=.0055,depth=.0011,rows=(1,),shade=.55,two=True):
        """Sewn seam: a groove with a raised edge and one or two rows of stitches."""
        px=p.c.px;g=np.exp(-(d/.0014)**2);p.h-=g*depth;p.h+=np.exp(-((d-.004)/.0035)**2)*depth*.45;p.col*=(1-shade*np.exp(-(d/.0016)**2))[...,None]
        for r in rows:
            o=w*r;k=np.exp(-((d-o)/max(.0009,px*.62))**2);t=k*dash(s);p.h+=t*.0006-k*.0004;p.col*=(1-.35*np.exp(-((d-o)/.0022)**2))[...,None];p.tint(thread,t*.95)
    def stitch(p,d,s,thread,at=0.):
        k=np.exp(-((d-at)/max(.0009,p.c.px*.62))**2);t=k*dash(s);p.h+=t*.0006-k*.0004;p.tint(thread,t*.95)
    def zipper(p,d,s,L,metal=rgb(150,140,120)):
        """Closed zip in a welt pocket."""
        p.h+=np.exp(-((d-.0085)/.003)**2)*.0016;m=S(.0065,.0055,d);p.h-=m*.0012;p.tint(rgb(24,20,18),m*.9);t=S(.0030,.0022,d)*(np.abs((s/.0034)%1-.5)>.2);p.tint(metal,t);p.h+=t*.0009;p.r=p.r+(0.38-p.r)*t;k=np.exp(-((d-.0125)/max(.0009,p.c.px*.62))**2)*dash(s);p.tint(rgb(150,112,62),k*.9)
    def edge(p,colr,amt=1.,scale=.0012,seed=4):
        """Worn colour on raised folds and edges, dust and shade in the hollows."""
        c=p.c;n=noise(c.P*38,seed)*.5+.5;n2=noise(c.P*130,seed+1)*.5+.5;w=S(.25,1.4,c.cv/scale)*(.15+.95*n)*(.6+.6*n2);p.tint(colr,np.clip(w*amt,0,.85));p.col*=(1-.42*S(.1,1.4,-c.cv/scale))[...,None];return w
    def dirt(p,colr,amt,seed=7,scale=14):
        n=noise(p.c.P*scale,seed,4)*.5+.5;n2=noise(p.c.P*90,seed+2)*.5+.5;t=np.clip(S(.35,.75,n*.75+n2*.35)*amt,0,1);p.tint(colr,t);p.r+=(.92-p.r)*t*.8;return t
def leather(c,base=rgb(58,38,29),worn=rgb(133,88,52),wear=1.,rough=.52,size=.16,cracks=.5,seed=4):
    p=Paint(c,base,rough);p.col*=(1+.30*noise(c.P*7,seed,4)+.10*noise(c.P*40,seed+3))[...,None];p.grain('brown_leather',size,.55,.0006)
    k=tile(photo('fabric_leather_02','Diffuse',.34,c.px),c.u,c.v,.34).mean(-1);p.tint(worn,S(1.10,1.5,k)*cracks*.8);p.h+=tile(photo('fabric_leather_02','Displacement',.34,c.px),c.u,c.v,.34)*.0009
    w=p.edge(worn,wear,seed=seed);p.r+=.10*noise(c.P*22,seed+5);p.r-=.10*np.clip(w,0,1)
    # scratches
    q=np.abs(noise(np.stack([c.u*22+c.v*9,c.v*150-c.u*40,c.u*0+seed],-1),seed+9,2));p.tint(worn*1.15,S(.028,.004,q)*S(.1,.5,noise(c.P*16,seed+8))*.55*wear);return p
def twill(c,base,worn,wear=.6,rough=.86,size=.20,seed=11,tex='denim_fabric'):
    p=Paint(c,base,rough);p.col*=(1+.16*noise(c.P*8,seed,4))[...,None];k='rough_linen' if tex=='rough_linen' else tex
    if tex=='denim_fabric':
        # diagonal weave drawn at texel size, denim photo only for fading
        t=np.sin((c.u+c.v)*2*np.pi/max(.0016,2.3*c.px));p.col*=(1+.10*t)[...,None];p.h+=t*.00006
    else: p.grain(k,size,.8,.0002)
    p.edge(worn,wear,.0022,seed);f=noise(np.stack([c.P[...,0]*160,c.P[...,1]*26,c.P[...,2]*160],-1),seed+4);p.col*=(1+.07*f)[...,None];return p
def metal(c,base=rgb(126,124,120),rough=.36,rust=.25,seed=21):
    p=Paint(c,base,rough);p.col*=(1+.16*noise(c.P*60,seed))[...,None];p.tint(rgb(190,186,178),S(.2,1.2,c.cv/.0006)*.6);p.r+=.16*noise(c.P*90,seed+1);p.tint(rgb(70,46,30),S(.25,.7,noise(c.P*45,seed+2)-c.cv/.002)*rust);p.col*=(1-.35*S(.0,.0012,-c.cv))[...,None];return p
def rubber(c,base=rgb(27,26,26),seed=31): p=Paint(c,base,.78);p.col*=(1+.22*noise(c.P*50,seed))[...,None];p.edge(rgb(74,68,62),.6,.0012,seed);return p
def camo(P,scale=16,cols=((62,62,42),(92,86,60),(36,36,28),(112,104,78)),seed=41):
    o=np.broadcast_to(rgb(*cols[0]),P.shape).copy()
    for i,(c,t) in enumerate(zip(cols[1:],(.08,.14,.24))): o=mix(o,rgb(*c),S(t-.03,t+.03,noise(P*scale*(1+.2*i),seed+i*3,3)))
    return o
def rope(c,base=rgb(176,142,92),turns=.011):
    p=Paint(c,base,.9);t=((c.a/turns+c.b/(2*np.pi)*1.)%1);k=np.abs(np.sin(t*np.pi*1));p.h+=(k**.6)*.0012;p.col*=(.45+.62*k**.7)[...,None];p.col*=(1+.25*noise(np.stack([c.a*900+c.b*30,c.b*20,c.a*0],-1),51))[...,None];p.tint(rgb(96,74,48),S(.2,.6,noise(c.P*30,52))*.35);return p
