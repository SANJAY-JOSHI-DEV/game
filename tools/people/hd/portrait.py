"""Menu portrait, 240x300. usage: portrait.py <name> <work> <glb dir> <moves dir> <out.webp>"""
import sys;from see import *;import look,scene,os
from PIL import Image
n,W,glb,mv,out=sys.argv[1:6];m=n=='ranger';scene.pose(n,W,glb,f"{mv}/moves_{'m' if m else 'f'}.glb",'idle',2. if m else 3.);reset();look.load(n+'@',W);look.hair(n+'@',W);t=f'{W}/{n}_por.png'
shot(t,[0,1.63 if m else 1.53,.02],1.75,az=-22 if m else 24,el=2,size=(480,600),samples=48,lens=100,clear=True)
a=np.asarray(Image.open(t).convert('RGBA'),np.float32)/255;y,x=np.mgrid[0:600,0:480];r=np.hypot((x-240)/420,(y-250)/480);c=np.array((.28,.17,.10) if m else (.16,.22,.10));bg=(c*np.clip(1-r,.0,1)[...,None]+.06);o=np.clip(a[...,:3]*1.18,0,1)**.95*a[...,3:]+bg*(1-a[...,3:]);Image.fromarray((o.clip(0,1)*255).astype(np.uint8)).resize((240,300),Image.LANCZOS).save(out,quality=84,method=6)
