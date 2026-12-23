"""Barks and extra ground layers from Poly Haven surfaces (CC0). usage: python3 -I surfaces.py <src> <out> [sheet]
<src>/<name>/{diff,nor,disp}.jpg at 1k. *_a = colour, *_n = normal.xy + height."""
import sys,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter,zoom
D,OUT=sys.argv[1:3]
def rd(a,k,R): return np.asarray(Image.open(f'{D}/{a}/{k}.jpg').convert('RGB' if k!='disp' else 'L').resize((R,R),Image.LANCZOS)).astype(float)/255
lin=lambda c:c**2.2
def flat(c,s,p=.85): l=gaussian_filter(c.mean(-1),s,mode='wrap');return c*((l.mean()/l)[...,None])**p
def sat(c,k): l=(c@[.3,.55,.15])[...,None];return l+(c-l)*k
def noise(R,n,seed,o=4):
    r=np.random.default_rng(seed);t=np.zeros((R,R));w=0
    for i in range(o):
        m=n*2**i;a=r.random((m,m));a=np.pad(a,((3,3),(3,3)),mode='wrap');z=zoom(a,R/m,order=3);p=int(3*R/m);z=z[p:p+R,p:p+R];t+=z*.55**i;w+=.55**i
    t/=w;return (t-t.min())/(t.max()-t.min())
S=[]
def out(n,c,nr,h,mean,q=84):
    c=c*(mean/(c@[.3,.55,.15]).mean());h=(h-np.percentile(h,1))/(np.percentile(h,99)-np.percentile(h,1));a=np.clip(c,0,1)**(1/2.2);S.append(a);u8=lambda x:Image.fromarray((np.clip(x,0,1)*255+.5).astype(np.uint8))
    u8(a).save(f'{OUT}/{n}_a.webp',quality=q,method=5);u8(np.dstack([nr[...,:2],h])).save(f'{OUT}/{n}_n.webp',quality=q-4,method=5)
def soft(n): # strength of a normal map
    return lambda x:np.dstack([(x[...,:2]-.5)*n+.5,x[...,2:]])
R=512
a='bark_brown_02';c=lin(rd(a,'diff',R));h=rd(a,'disp',R);g=np.clip((c[...,1]-c[...,0])/.03,0,1)[...,None];c=sat(c,.45)*np.array([1.1,1.,.86]);out('bark0',flat(c*(1-g*.15),40)*(.45+.75*h[...,None]),rd(a,'nor',R),h,.13)
a='sakura_bark';h=rd(a,'disp',R);y,x=np.mgrid[0:R,0:R]/R;r=np.random.default_rng(4);d=np.zeros((R,R))
def dab(cx,cy,w,t,k):
    dx=(x-cx+.5)%1-.5;dy=(y-cy+.5)%1-.5;q=(dx/w)**2+((dy+.06*w*(dx/w)**2)/t)**2;d[:]=np.maximum(d,np.clip(1.25-q,0,1)*abs(k))
for i in range(150): dab(r.random(),r.random(),r.uniform(.012,.07),r.uniform(.0022,.0055),r.uniform(.4,.95))
for i in range(6): dab(r.random(),r.random(),r.uniform(.06,.14),r.uniform(.012,.030),1)
d=np.clip(d*(.55+.9*noise(R,24,5)),0,1)[...,None];p=noise(R,4,6)[...,None];w=np.array([.70,.665,.59])*(.80+.28*p)+(noise(R,60,7,2)[...,None]-.5)*.08;peel=np.clip((noise(R,6,8)-.70)/.06,0,1)[...,None];w=w*(1-peel*.5)+np.array([.55,.36,.22])*peel*.5
out('bark1',w*(1-d)+np.array([.045,.038,.032])*d,rd(a,'nor',R),1-d[...,0]*.8+.1*h,.50)
a='pine_bark';c=lin(rd(a,'diff',R));h=rd(a,'disp',R);out('bark2',flat(sat(c,.9),50)*(.4+.9*h[...,None]),rd(a,'nor',R),h,.145)
a='tree_bark_03';c=lin(rd(a,'diff',R));h=rd(a,'disp',R);out('bark3',flat(sat(c,.22)*np.array([1.06,1.,.90]),60)*(.35+.9*h[...,None]),rd(a,'nor',R),h,.24)
y,x=np.mgrid[0:R,0:R]/R*2-1;x+=.10*(noise(R,3,21)-.5);y+=.10*(noise(R,3,22)-.5);r=np.hypot(x,y);an=np.arctan2(y,x);g=.5+.5*np.sin(r*70+3*noise(R,5,23));cr=np.clip(np.cos(an*3+2*noise(R,4,24))-.965,0,1)*28*np.clip(r*3,0,1);h=.55*g+.45*noise(R,40,25,2)-cr*.8;c=np.array([.30,.205,.115])*(.70+.45*g[...,None])*(1.15-.45*r[...,None])*(1-.75*np.clip(cr,0,1))[...,None]
gy,gx=np.gradient(gaussian_filter(h,1.2));out('bark4',c,np.dstack([.5-gx*3,.5+gy*3]),h,.17)
a='mossy_rock';c=lin(rd(a,'diff',R));h=rd(a,'disp',R);out('bark5',flat(sat(c,.45),50)*(.4+.8*h[...,None]),rd(a,'nor',R),h,.17)
w=(np.sin(np.arange(R)*2*np.pi/4)[None]*.5+.5)*.5+(np.sin(np.arange(R)*2*np.pi/4)[:,None]*.5+.5)*.5;n=noise(R,6,26);gy,gx=np.gradient(gaussian_filter(n,3));out('bark6',np.ones((R,R,3))*(.62+.30*n+.10*w+.08*(noise(R,80,27,2)-.5))[...,None],np.dstack([.5-gx*9,.5+gy*9]),n,.50,80)
R=1024
a,b='leaves_forest_ground','forest_leaves_03';h1,h2=rd(a,'disp',R),rd(b,'disp',R);k=np.clip((noise(R,5,11)-.47+(h1-h2)*.5)/.10,0,1)[...,None];c1=lin(rd(a,'diff',R));l=(c1@[.3,.55,.15])[...,None];c1=sat(c1,.62)/(1+l*2.2)*np.array([1.05,.92,.74]);c2=sat(lin(rd(b,'diff',R)),.9)*np.array([1.35,1.12,.9])*1.9
out('forest',flat(c1*k+c2*(1-k),90),rd(a,'nor',R)*k+rd(b,'nor',R)*(1-k),h1*k[...,0]+h2*(1-k[...,0]),.085,82)
a='ganges_river_pebbles';out('pebbles',flat(sat(lin(rd(a,'diff',R)),.75)*np.array([1.04,1.,.93]),120)*(.35+.9*rd(a,'disp',R)[...,None]),rd(a,'nor',R),rd(a,'disp',R),.17,80)
a='rocks_ground_02';out('scree',flat(sat(lin(rd(a,'diff',R)),.6),110),rd(a,'nor',R),rd(a,'disp',R),.17,80)
if len(sys.argv)>3: Image.fromarray((np.clip(np.concatenate([np.concatenate([s if len(s)==512 else s[::2,::2] for s in S[:4]],1),np.concatenate([s[::2,::2] for s in S[4:]]+[S[0]*0],1)]),0,1)*255).astype(np.uint8)).save(sys.argv[3])
