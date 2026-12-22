"""Re-dyes photographed clothing: keeps folds, seams and stitching, replaces the cloth colour, prints and logos."""
import numpy as np
from PIL import Image,ImageDraw
from scipy.ndimage import gaussian_filter as G, distance_transform_edt as edt
N=2048
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
srgb=lambda c:np.where(c<=.0031308,c*12.92,1.055*np.clip(c,1e-9,None)**(1/2.4)-.055)
def hexc(h): return lin(np.array([int(h[i:i+2],16)/255 for i in (1,3,5)]))
def raster(tri,s=N):
    im=Image.new('L',(s,s),0);d=ImageDraw.Draw(im)
    for t in tri%1.00001:
        q=[(float(x*s),float((1-y)*s)) for x,y in t];d.polygon(q,fill=255,outline=255)
    return np.asarray(im)>0
def blur(x,m,s):
    """Blur that ignores everything outside the mask."""
    if s>=12 and min(m.shape)>64:  # wide blurs run at quarter size
        from scipy.ndimage import zoom
        h,wd=m.shape;H,Wd=h//4*4,wd//4*4;q=lambda a:a[:H,:Wd].reshape((H//4,4,Wd//4,4)+a.shape[2:]).mean((1,3));mq=q(m.astype(np.float32));w=G(mq,s/4)+1e-5;xq=q(x*(m if x.ndim==2 else m[...,None]).astype(np.float32));o=G(xq,(s/4,s/4) if x.ndim==2 else (s/4,s/4,0))/(w if x.ndim==2 else w[...,None]);o=np.asarray(Image.fromarray(o.astype(np.float32)).resize((wd,h),Image.BILINEAR)) if x.ndim==2 else np.stack([np.asarray(Image.fromarray(o[...,i].astype(np.float32)).resize((wd,h),Image.BILINEAR)) for i in range(3)],-1);return o
    w=G(m.astype(np.float32),s)+1e-5;return (G(x*(m if x.ndim==2 else m[...,None]),(s,s) if x.ndim==2 else (s,s,0)))/(w if x.ndim==2 else w[...,None])
def height(nm,m):
    """Relief from a normal map (least squares, periodic)."""
    gx=-(nm[...,0]*2-1)*m;gy=(nm[...,1]*2-1)*m;h,w=gx.shape;fx=np.fft.rfftfreq(w)[None]*2*np.pi;fy=np.fft.fftfreq(h)[:,None]*2*np.pi;d=fx**2+fy**2;d[0,0]=1;F=(-1j*fx*np.fft.rfft2(gx)-1j*fy*np.fft.rfft2(gy))/d;F[0,0]=0;return np.fft.irfft2(F,s=(h,w)).astype(np.float32)
class Sheet:
    """One source texture set being re-dyed."""
    def __init__(s,c,n,g): s.c=lin(np.asarray(c.resize((N,N)),np.float32)/255);s.n=np.asarray(n.resize((N,N)),np.float32)/255;s.g=np.asarray(g.resize((N,N)),np.float32)/255 if g is not None else np.full((N,N),.2,np.float32);s.skin=np.zeros((N,N),np.float32);s.metal=np.zeros((N,N),np.float32);s.L=(s.c@np.array([.2126,.7152,.0722])).astype(np.float32)
    def dye(s,m,base,keep=1.,big=70,rel=0,wear=0,wearc=None,gloss=None,glossk=1,flat=False,hue=0,stripe=None,top=None):
        """m: mask. keep: contrast of the photo's own shading. rel: shading taken from the relief instead (for printed cloth). wear: rubbed edges."""
        if not m.any(): return
        base=hexc(base) if isinstance(base,str) else base;ys,xs=np.where(m);y0,y1,x0,x1=max(0,ys.min()-40),min(N,ys.max()+41),max(0,xs.min()-40),min(N,xs.max()+41);S=(slice(y0,y1),slice(x0,x1));mm=m[S];L=s.L[S]
        r=np.ones_like(L)
        if not flat: r=np.clip((L+.004)/(blur(L,mm,big)+.004),.12,3.2)**keep
        if rel or wear:
            h=height(s.n[S],mm);a=h-blur(h,mm,26);b=h-blur(h,mm,5);sa=a[mm].std()+1e-6;sb=b[mm].std()+1e-6;r=r*np.clip(1+rel*(.22*a/sa+.12*b/sb),.25,1.9)
            sh=np.clip((s.n[S][...,1]*2-1),-1,1);r=r*(1+rel*.35*sh)
        o=np.asarray(base)[None,None]*r[...,None] if np.ndim(base)==1 else base[S]*r[...,None]
        if hue: k=s.c[S]/(L[...,None]+.003);o=o*(1+(k/np.maximum(blur(k,mm,big),.05)-1)*hue)
        if wear: e=np.clip(b/sb*.5-.55,0,1)*wear;o=o*(1-e[...,None])+(hexc(wearc) if wearc else np.asarray(base)*2.4)*e[...,None]*np.clip(r,.6,1.4)[...,None]
        s.c[S]=np.where(mm[...,None],np.clip(o,0,1),s.c[S])
        if gloss is not None: g=s.g[S];g2=np.clip(gloss*(1+(g/(blur(g,mm,40)+.02)-1)*.6*glossk),0,1);s.g[S]=np.where(mm,g2,g)
    def plain(s,m,grow=4):
        """Removes a printed logo: fills colour and relief from the cloth around it."""
        from scipy.ndimage import binary_dilation as D
        m=D(m,iterations=grow);i=edt(m,return_distances=False,return_indices=True);ys,xs=np.where(m);y0,y1,x0,x1=max(0,ys.min()-60),min(N,ys.max()+61),max(0,xs.min()-60),min(N,xs.max()+61);S=(slice(y0,y1),slice(x0,x1));k=(~m)[S]
        for a in (s.c,s.n,s.g): b=blur(a[S],k,14);a[S]=np.where(m[S] if a.ndim==2 else m[S][...,None],b,a[S])
        s.L[S]=(s.c[S]@np.array([.2126,.7152,.0722]))
def fill(a,m,far=24):
    """Bleeds colours past the edge of the used area so mipmaps stay clean."""
    d,i=edt(~m,return_indices=True);o=a[i[0],i[1]];return o
