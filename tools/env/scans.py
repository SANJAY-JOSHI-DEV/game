"""Packs Poly Haven scans (CC0) into the game's ground layers, matched to a target mean colour.
usage: python3 -I scans.py <scan dir> <assets/env>"""
import sys,numpy as np;from PIL import Image
D,O=sys.argv[1:3];lin=lambda c:np.where(c<.04045,c/12.92,((c+.055)/1.055)**2.4);srgb=lambda c:np.where(c<.0031308,c*12.92,1.055*np.clip(c,0,1)**(1/2.4)-.055)
im=lambda p,m:np.asarray(Image.open(p).convert(m).resize((1024,1024),3),float)/255
for layer,scan,mean,sat in(('dirt','rocky_trail',(.225,.165,.115),1.),('forest','forest_leaves_04',(.115,.072,.036),.95),('rock','rock_face_03',(.190,.172,.148),.55)):
    c=lin(im(f'{D}/{scan}_diff.jpg','RGB'));l=c.mean(-1,keepdims=True);c=l+(c-l)*sat;c*=np.array(mean)/c.mean((0,1));Image.fromarray((srgb(np.clip(c,0,1))*255).astype(np.uint8)).save(f'{O}/{layer}_a.webp',quality=84)
    n=im(f'{D}/{scan}_nor_gl.jpg','RGB');h=im(f'{D}/{scan}_disp.jpg','L');a,b=np.percentile(h,(1,99));n[...,2]=np.clip((h-a)/(b-a),0,1);Image.fromarray((n*255).astype(np.uint8)).save(f'{O}/{layer}_n.webp',quality=86)
