"""Downsamples baked cells with coverage-correct colour and bleeds colour into empty texels. usage: python3 atlas.py <in.png> <out.webp> <w> <h> [quality] [normal]"""
import sys,numpy as np;from PIL import Image;from scipy import ndimage as nd
i,o,w,h=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]);q=int(sys.argv[5]) if len(sys.argv)>5 else 84;nor=len(sys.argv)>6
a=np.asarray(Image.open(i).convert('RGBA'),float)/255;A=a[...,3];c=a[...,:3] if nor else a[...,:3]**2.2;f=a.shape[0]//h
B=lambda x:x.reshape(h,f,w,f,-1).mean((1,3));al=B(A[...,None])[...,0];c=B(c*A[...,None])/np.maximum(al,1e-5)[...,None]
_,(y,x)=nd.distance_transform_edt(al<.08,return_indices=True);c=c[y,x];c=c if nor else c**(1/2.2)
# keep thin leaves visible at small sizes: slight coverage gain
al=np.clip(al*1.25,0,1);im=Image.fromarray((np.dstack([c,al])*255).round().astype(np.uint8));im=im.convert('RGB') if nor else im;im.save(o,quality=q,method=6,exact=True);print(o,im.size,round(al.mean(),3))
