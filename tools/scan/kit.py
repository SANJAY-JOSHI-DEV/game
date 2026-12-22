"""Packs Poly Haven materials (CC0) for buildings and bark. Normal map keeps displacement in blue. usage: python3 -I kit.py <scan dir> <assets dir>"""
import sys,numpy as np;from PIL import Image
D,O=sys.argv[1:3];lin=lambda c:np.where(c<.04045,c/12.92,((c+.055)/1.055)**2.4);srgb=lambda c:np.where(c<.0031308,c*12.92,1.055*np.clip(c,0,1)**(1/2.4)-.055)
def im(p,m,s): return np.asarray(Image.open(p).convert(m).resize((s,s),3),float)/255
def do(scan,out,s,mean=None,sat=1.,q=82):
    c=lin(im(f'{D}/{scan}_diff.jpg','RGB',s));l=c.mean(-1,keepdims=True);c=l+(c-l)*sat
    if mean: c*=mean/c.mean()
    Image.fromarray((srgb(np.clip(c,0,1))*255).astype(np.uint8)).save(out+'_a.webp',quality=q,method=6)
    n=im(f'{D}/{scan}_nor.jpg','RGB',s);h=im(f'{D}/{scan}_disp.jpg','L',s);a,b=np.percentile(h,(1,99));n[...,2]=np.clip((h-a)/max(b-a,1e-3),0,1);Image.fromarray((n*255).astype(np.uint8)).save(out+'_n.webp',quality=q,method=6);print(out,c.mean((0,1)).round(3))
for i,(s,m,t) in enumerate((('castle_wall_slates',.17,.75),('medieval_blocks_05',.19,.5),('white_rough_plaster',.42,.8),('old_planks_02',.12,1.05),('weathered_brown_planks',.11,.9),('roof_07',.10,.8),('roof_slates_02',.13,.6),('thatch_roof_angled',.13,1.),('cobblestone_floor_08',.17,.6),('pine_bark',.10,.6))): do(s,f'{O}/kit/{i}',512,m,t)
do('jolcham_oak_bark_01',f'{O}/env/bark',512,.075,.85)
