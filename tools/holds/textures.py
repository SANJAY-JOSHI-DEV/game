"""Texture sheets of the ready-made houses, from Poly Haven scans (CC0). Grain runs along u. Height goes into the blue channel of the normal map.
usage: python3 -I textures.py <folder with name_diff.jpg, name_nor.jpg, name_disp.jpg> <assets/holds>"""
import sys,os,numpy as np;from PIL import Image
D,O=sys.argv[1:3];os.makedirs(O,exist_ok=True);N=512;lin=lambda c:np.where(c<.04045,c/12.92,((c+.055)/1.055)**2.4);srgb=lambda c:np.where(c<.0031308,c*12.92,1.055*np.clip(c,1e-9,1)**(1/2.4)-.055)
def im(n,m):
    p=f'{D}/{n}.jpg';return np.asarray(Image.open(p).convert(m).resize((N,N),Image.LANCZOS),float)/255 if os.path.exists(p) else np.full((N,N),.5)
def save(i,c,n): Image.fromarray((srgb(np.clip(c,0,1))*255+.5).astype(np.uint8)).save(f'{O}/{i}_a.webp',quality=80,method=6);Image.fromarray((np.clip(n,0,1)*255+.5).astype(np.uint8)).save(f'{O}/{i}_n.webp',quality=80,method=6)
def layer(i,scan,mean=None,sat=1.,turn=False,keep=0.):
    """mean = target mean colour (linear), keep = how much of the slow light and dark patches stays out"""
    c=lin(im(scan+'_diff','RGB'));n=im(scan+'_nor','RGB');h=im(scan+'_disp','L')
    if turn: c=np.rot90(c).copy();h=np.rot90(h).copy();n=np.rot90(n).copy();n[...,0],n[...,1]=1-n[...,1].copy(),n[...,0].copy()
    l=c.mean(-1,keepdims=True);c=l+(c-l)*sat
    if mean is not None: c*=np.array(mean)/c.mean((0,1))
    if h.std()<.01: h=l[...,0]
    a,b=np.percentile(h,(1,99));n[...,2]=np.clip((h-a)/(b-a+1e-6),0,1);return i,c,n
save(*layer(0,'rough_wood',(.165,.128,.092),.9,True))
save(*layer(1,'wood_table_worn',(.200,.112,.056),.75))
i,c,n=layer(2,'wood_peeling_paint_weathered');wood=np.clip((c[...,0]-c[...,2]*1.05)*14,0,1)[...,None];p=c.mean(-1,keepdims=True);p=p/np.median(p);c=wood*c*np.array([1.5,1.35,1.15])+(1-wood)*np.clip(.56*p**.45,0,.8);save(2,c,n)
save(*layer(3,'rock_boulder_dry',(.250,.232,.205),.55))
save(*layer(4,'worn_corrugated_iron',(.26,.265,.26),.6))
save(*layer(5,'rusty_metal_02',(.150,.095,.062),.65))
save(*layer(6,'hessian_230',(.42,.38,.31),.45))
save(*layer(7,'mossy_rock',(.120,.125,.072),.95))
# sawn end of a trunk: rings, cracks, saw marks
y,x=np.mgrid[0:N,0:N]/(N-1)*2-1;r=np.hypot(x,y);a=np.arctan2(y,x);w=r+.018*np.sin(a*3+1)+.010*np.sin(a*7+2)+.006*np.sin(a*13);q=np.random.default_rng(3);R=np.sin(w*78+2.2*np.sin(w*9))*.5+.5
k=np.zeros((N,N))
for t in q.uniform(-3.14,3.14,9): k=np.maximum(k,np.exp(-(np.abs(np.angle(np.exp(1j*(a-t-.08*np.sin(r*9+t)))))*r/(.006+.012*r))**2)*np.clip((r-q.uniform(.05,.5))*4,0,1))
g=.82+.18*R+.05*q.normal(size=(N,N))+.05*np.sin((x*.9+y*.4)*160);g*=1-.75*k;c=np.array([.36,.235,.125])*g[...,None]*(1-.35*np.clip(r-.80,0,.2)/.2)[...,None];h=np.clip(.6+.25*R-.6*k,0,1);gx=np.gradient(h,axis=1)*3;gy=np.gradient(h,axis=0)*3;n=np.dstack([.5-gx*.5,.5+gy*.5,h]);save(8,c,n)
print({f:os.path.getsize(f'{O}/{f}')//1024 for f in sorted(os.listdir(O)) if f.endswith('webp')})
