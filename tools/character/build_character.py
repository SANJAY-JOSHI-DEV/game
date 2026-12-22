"""python3 build_character.py <mpfb data dir> <makehuman assets dir> <bvh dir> <out dir> [backpack.npz]"""
import sys,os,json
import numpy as np
from PIL import Image,ImageFilter
from scipy.ndimage import gaussian_filter,uniform_filter
from charlib import *
from retarget import *
DATA,MH,BV,OUT=sys.argv[1:5];os.makedirs(OUT,exist_ok=True);TMP=OUT
SPEC=dict(
 male=dict(race=dict(caucasian=.6,african=.12,asian=.28),muscle=.7,weight=.44,height=.6,prop=.85,
  face={'chin/chin-width-incr':.15,'chin/chin-prominent-incr':.2,'cheek/l-cheek-bones-incr':.4,'cheek/r-cheek-bones-incr':.4,'head/head-fat-decr':.35,'head/head-oval':.25,'nose/nose-scale-horiz-decr':.15,'mouth/mouth-scale-horiz-incr':.1},
  skin='young_lightskinned_male_diffuse2',skin_mul=(.60,.46,.37),clothes='male_casualsuit05',hair='short02',brow='eyebrow009',lash='eyelashes03',hair_mul=(.22,.19,.18)),
 female=dict(race=dict(caucasian=.6,african=.1,asian=.3),muscle=.58,weight=.42,height=.55,prop=.85,
  face={'head/head-oval':.35,'cheek/l-cheek-bones-incr':.3,'cheek/r-cheek-bones-incr':.3,'nose/nose-scale-horiz-decr':.2},
  skin='young_lightskinned_female_diffuse2',skin_mul=(.68,.53,.44),clothes='female_casualsuit01',hair='ponytail01',brow='eyebrow001',lash='eyelashes01',hair_mul=(.42,.34,.30)))
def lum(a): return a[...,:3]@[.3,.59,.11]
def save(a,name,size,q=88):
    f=lambda c:np.asarray(Image.fromarray(np.clip(c,0,255).astype(np.uint8)).resize((size,size),Image.LANCZOS))
    o=np.dstack([f(a[...,:3]),f(a[...,3])]) if a.shape[2]==4 else f(a)      # never premultiply: alpha is a mask
    p=f'{TMP}/{name}.webp';Image.fromarray(o).save(p,quality=q,method=4,exact=True);return p
def load_img(p,size=2048,mode='RGBA'): return np.asarray(Image.open(p).convert(mode).resize((size,size),Image.LANCZOS)).astype(float)
def bleed(rgb,mask,it=24):
    """push colours outwards from valid texels so mips never pick up the black/magenta gutters"""
    im=rgb*mask[...,None];m=mask.astype(float)
    for s in(2,4,8,16,32,64):
        f=lambda x:uniform_filter(x.astype(np.float32),2*s+1)
        w=f(m);b=np.stack([f(im[...,k]) for k in range(3)],-1)/np.maximum(w,1e-5)[...,None];need=(m<.5)&(w>1e-3)
        im[need]=b[need];m=np.where(need,1,m)
    return im
def outfit(kind,s):
    d=f"{MH}/clothes/{s['clothes']}/{s['clothes']}";c=load_img(d+'_diffuse.png');n=load_img(d+'_normal.png',mode='RGB');ao=load_img(d+'_ao.png',mode='L')
    H=2048;y,x=np.mgrid[0:H,0:H]/H;L=lum(c);rgb=c[...,:3].copy()
    jac=s['clothes']=='male_casualsuit05';jeans=(y>.55)&(x<.62) if jac else (y>.43)&((x<.722)|(y<.565))
    if jac:
        from scipy.ndimage import label,binary_closing
        valid=binary_closing(L>14,iterations=4);valid[:50,1700:]=False;lb,nl=label(valid)
        red=np.bincount(lb.ravel(),((c[...,0]-c[...,1])>25).ravel(),nl+1)/np.maximum(np.bincount(lb.ravel(),minlength=nl+1),1)
        stripe=(red>.12)[lb]&valid&~jeans;tint=valid&~jeans&~stripe
        # jacket: neutral grey so the player colour multiplies it cleanly
        g=L/np.median(L[tint])*150;rgb[tint]=np.repeat(np.clip(g,20,235)[tint][:,None],3,1)
        # striped shirt -> soft grey melange tee
        lo=gaussian_filter(L,14);rng=np.random.default_rng(1)
        g=150+(lo-np.median(lo[stripe&valid]))*.6+rng.normal(0,7,L.shape);rgb[stripe]=np.repeat(g[stripe][:,None],3,1)*[1.0,.99,.97]
    else:
        valid=~((np.abs(c[...,:3]-c[2,2,:3]).sum(-1)<14)|(c[...,3]<20));tint=~jeans
        from scipy.ndimage import label
        lb,nl=label(valid);jeans=np.zeros_like(valid)
        for q in range(1,nl+1):
            m=lb==q
            if m.sum()>.04*H*H and y[m].mean()>.55: jeans|=m
        tint=~jeans
        sat=c[...,:3].max(-1)-c[...,:3].min(-1);o=(c[...,0]>c[...,2]+15)|((sat<60)&valid)
        o=np.asarray(Image.fromarray((o&tint).astype(np.uint8)*255).filter(ImageFilter.MaxFilter(9)))>0
        base=np.median(c[tint&valid&~o][:,:3],0);k=np.where(o,np.median(L[tint&valid]),L)
        k=np.where(o,k+np.random.default_rng(2).normal(0,3,L.shape),k);g=k/np.median(L[tint&valid])*150
        rgb[tint]=np.repeat(np.clip(g,20,235)[tint][:,None],3,1);tint=tint&valid
    # denim -> dark charcoal cargo cloth, keeping seams and wear
    j=jeans&valid;w=L/np.median(L[j]);rgb[j]=(np.array([62,60,58])*(.35+.65*w)[...,None])[j]
    rgb=bleed(rgb,valid);a=np.asarray(Image.fromarray((tint*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2)))
    alb=np.dstack([rgb,a]);r=np.where(jeans,.88,.78);aob=110+145*bleed(np.dstack([ao]*3),valid)[...,0]/255;aob[(ao<40)&~jeans]=205
    orm=np.dstack([np.clip(aob,60,255),(r+ (lum(rgb)-120)/255*-.12)*255,np.zeros_like(r)])
    return save(alb,kind+'_cloth',1024,86),save(n,kind+'_cloth_n',1024,90),save(orm,kind+'_cloth_orm',512,82)
def skin(kind,s):
    c=load_img(f"{MH}/skins/textures/{s['skin']}.png",mode='RGB');H=2048;y,x=np.mgrid[0:H,0:H]/H
    c=(c/255)**2.2*np.array(s['skin_mul']);c=c**(1/2.2)*255
    L=lum(c);f=lambda r:gaussian_filter(L,r)
    h=(f(.8)-f(5));gx=np.gradient(h,axis=1);gy=np.gradient(h,axis=0)     # pores / fine creases from the photo detail
    n=np.dstack([-gx*.10,gy*.10,np.ones_like(h)]);n/=np.linalg.norm(n,axis=-1,keepdims=True)
    red=c[...,0]-c[...,1];lips=(x>.86)&(x<.96)&(y>.44)&(y<.60)&(red>np.percentile(red[int(.44*H):int(.6*H),int(.86*H):int(.96*H)],80))
    rough=np.full_like(L,.56)-(h/40).clip(-.1,.1);rough[lips]=.38
    orm=np.dstack([np.full_like(L,255),rough*255,np.zeros_like(L)])
    return save(c,kind+'_skin',2048,86),save(n*127.5+127.5,kind+'_skin_n',1024,86),save(orm,kind+'_skin_orm',512,80)
def cutout(path,name,size,mul=(1,1,1)):
    c=load_img(path,size);m=c[...,3]>100;rgb=bleed(c[...,:3],m)*np.array(mul);return save(np.dstack([rgb,c[...,3]]),name,size,86)
def glove(b,src):
    """fingerless glove: hand skin faces pushed out along the normal, cut at the first knuckle joint"""
    g=[]
    for S in('Left','Right'):
        cols=[b.bones.index(S+'Hand')]+[b.bones.index(f'{S}Hand{f}1') for f in('Index','Middle','Ring','Pinky','Thumb')]
        w=src['w'][:,cols].sum(1);ax=b.head[cols[0]]-b.head[b.bones.index(S+'ForeArm')];ax/=np.linalg.norm(ax)
        d=(src['p']-b.head[cols[0]])@ax;g.append((w>.5)|((d>-.045)&(d<.03)&(src['w'][:,[b.bones.index(S+'ForeArm'),cols[0]]].sum(1)>.9)))
    k=g[0]|g[1];t=src['f'][k[src['f']].all(1)];u,inv=np.unique(t,return_inverse=True)
    m={q:src[q][u].copy() for q in('p','n','uv','w')};m['f']=inv.reshape(-1,3).astype(np.uint32);m['p']+=m['n']*.0028;m['uv']=m['p'][:,[0,1]]*9+m['p'][:,2:3]*7
    # rolled rim: border verts sit slightly further out
    e=np.sort(np.concatenate([m['f'][:,[0,1]],m['f'][:,[1,2]],m['f'][:,[2,0]]]),1);q,cn=np.unique(e,axis=0,return_counts=True);bd=np.unique(q[cn==1]);m['p'][bd]-=m['n'][bd]*.0022
    return m
def clips(b,g):
    st={};fs=f'{BV}/bvh_%s.bvh'
    c=loop(load(b,fs%'16_46'));ground(c);phase_align(c);look_ahead(c,.6);st['run']=(bake(c,1.0,cyclic=True),dict(speed=stance_speed(c)))
    for n,f in(('runL','16_48'),('runR','16_49')):
        c=straighten(load(b,fs%f));y=c.yawrate;c=loop(c,.6,.85);ground(c);phase_align(c);look_ahead(c,.6);st[n]=(bake(c,1.0,cyclic=True),dict(speed=stance_speed(c),yawRate=y));print(n,c.err,y)
    best=None
    for f in('82_08','140_07','137_28','140_06'):
        c=load(b,fs%f,travel=False);J=fk(b,c.G,c.P);I=b.bones.index;k=int(2.9/c.dt)
        hy=np.maximum(J[:,I('LeftHand'),1],J[:,I('RightHand'),1])-c.P[:,1];hx=np.abs(J[:,I('LeftHand'),0]-J[:,I('RightHand'),0]);hf=np.einsum('nji,nj->ni',c.G[:,0],c.G[:,I('Head')]@[0,0,1]);sp=np.r_[0,np.linalg.norm(np.diff(c.P,axis=0),axis=1)]/c.dt
        cost=6*np.clip(hy+.02,0,1)+2*np.abs(hf[:,0])+np.abs(hf[:,1]+.05)+4*sp+3*np.abs(hx-.55)+25*np.clip(np.percentile(c.P[:,1],98)-.012-c.P[:,1],0,1)+3*np.abs(J[:,I('LeftFoot'),2]-J[:,I('RightFoot'),2])+4*np.clip(J[:,I('Hips'),2]-J[:,I('Head'),2]+.0,-1,1)*-1
        for i in range(8,len(c.G)-k-1,4):
            v=cost[i:i+k].mean()
            if best is None or v<best[0]: best=(v,f,i,c,k)
    v,f,i,c,k=best;print('idle',f,i*c.dt,v);c=look_ahead(loop(cut(c,i*c.dt,(i+k)*c.dt),2.0,2.6),.85);ground(c);st['idle']=(bake(c,.45,20,True),{})
    a=load(b,fs%'90_18',travel=False);a=cut(a,.35,1.75);u=load(b,fs%'140_08',travel=False);u=cut(u,2.6,6.4)
    d=join(a,u,.3);ground(d,True);n=len(d.G);w=np.linspace(0,1,n)**2*(3-2*np.linspace(0,1,n));f=d.G[:,0]@[0,0,1]
    d.P[:,[0,2]]-=w[:,None]*d.P[-1,[0,2]];e=np.arctan2(f[-1,0],f[-1,2]);x=d.P.copy();rot_y(d,-e*w);d.P=x;st['fall']=(bake(d,.5),dict(standAt=len(d.G)*d.dt));return st
def build(kind):
    s=SPEC[kind];b=Base(DATA);b.macro(kind,s['race'],s['muscle'],s['weight'],s['height'],s['prop'],.45,.6)
    for k,v in s['face'].items(): b.target(k,v)
    b.finish();b.rig();A=lambda t,n:f'{MH}/{t}/{n}/{n}.mhclo'
    cl,h1=fit(b,A('clothes',s['clothes']),.035);sh,h2=fit(b,A('clothes','shoes02'));hr,_=fit(b,A('hair',s['hair']));br,_=fit(b,A('eyebrows',s['brow']));la,_=fit(b,A('eyelashes',s['lash']));ey,_=fit(b,A('eyes','low-poly'))
    k=sh['uv'];sock=(k[:,0]>.74)&(k[:,1]>.83)&(sh['p'][:,1]>.10);sh['f']=sh['f'][~sock[sh['f']].any(1)]
    bd=body_mesh(b,h1|h2|covered(b,cl));gl=glove(b,bd);g=GLB();g.skin(b)
    def tex(paths,**k):
        a,n,o=(paths+(None,None))[:3];p=dict(baseColorTexture=dict(index=g.image(a)),metallicFactor=0,roughnessFactor=k.pop('rough',.8));m=dict(name=k.pop('name'),pbrMetallicRoughness=p,**k)
        if n: m['normalTexture']=dict(index=g.image(n))
        if o: i=g.image(o);p['metallicRoughnessTexture']=dict(index=i);p['roughnessFactor']=1;m['occlusionTexture']=dict(index=i)
        return g.mat(**m)
    g.mesh('body',bd,tex(skin(kind,s),name='skin'))
    g.mesh('outfit',cl,tex(outfit(kind,s),name='cloth',doubleSided=True))
    d=f'{MH}/clothes/shoes02/shoes02_diffuse.png';c=load_img(d,1024);v=lum(c)>6;sc=bleed(c[...,:3],v);l=lum(sc);sc=(sc*.35+l[...,None]*.65)*.72;l=gaussian_filter(lum(sc),1)
    n=np.dstack([-np.gradient(l,axis=1)*.05,np.gradient(l,axis=0)*.05,np.ones_like(l)]);n/=np.linalg.norm(n,axis=-1,keepdims=True)
    g.mesh('shoes',sh,tex((save(sc,kind+'_shoe',512,86),save(n*127.5+127.5,kind+'_shoe_n',512,86)),name='shoes',rough=.62))
    hd=[x for x in os.listdir(f"{MH}/hair/{s['hair']}") if x.endswith('_diffuse.png')][0]
    g.mesh('hair',hr,tex((cutout(f"{MH}/hair/{s['hair']}/{hd}",kind+'_hair',1024,s['hair_mul']),),name='hair',rough=.72,alphaMode='MASK',alphaCutoff=.4,doubleSided=True))
    bp=[x for x in os.listdir(f"{MH}/eyebrows/{s['brow']}") if x.endswith('.png')][0];lp=[x for x in os.listdir(f"{MH}/eyelashes/{s['lash']}") if x.endswith('.png')][0]
    g.mesh('brows',br,tex((cutout(f"{MH}/eyebrows/{s['brow']}/{bp}",kind+'_brow',256,(.5,.45,.45)),),name='brows',alphaMode='BLEND',doubleSided=True))
    g.mesh('lashes',la,tex((cutout(f"{MH}/eyelashes/{s['lash']}/{lp}",kind+'_lash',256,(.4,.4,.4)),),name='lashes',alphaMode='BLEND',doubleSided=True))
    e=load_img(f'{MH}/eyes/materials/brown_eye.png',256,'RGB');z=np.clip((e.max(-1)-e.min(-1)-45)/60,0,1)[...,None];e=e*(1-z)+(lum(e)[...,None]*np.array([.62,.42,.27]))*z;g.mesh('eyes',ey,tex((save(e,'eye',256,90),),name='eyes',rough=.08))
    g.mesh('gloves',gl,g.mat(name='gloves',pbrMetallicRoughness=dict(baseColorFactor=[.018,.018,.02,1],metallicFactor=0,roughnessFactor=.6)))
    if len(sys.argv)>5:
        z=np.load(f'{sys.argv[5]}_{kind}.npz');W=np.zeros((len(z['p']),len(b.bones)));W[:,[b.bones.index(str(x)) for x in z['bones']]]=z['w']
        g.mesh('backpack',dict(p=z['p'],n=z['n'],uv=z['uv'],w=W,f=z['f']),tex((sys.argv[5]+'_alb.webp',sys.argv[5]+'_n.webp',sys.argv[5]+'_orm.webp'),name='backpack'))
    st=clips(b,g);meta={}
    for n,((t,q,p),m) in st.items(): g.anim(n,t,q,p);meta[n]=dict(duration=float(t[-1]),**m)
    g.save(f'{OUT}/{kind}.glb');json.dump(meta,open(f'{OUT}/{kind}.json','w'),indent=1);print(kind,meta,os.path.getsize(f'{OUT}/{kind}.glb')//1024,'KB','tris',{x['name']:g.j['accessors'][x['primitives'][0]['indices']]['count']//3 for x in g.j['meshes']})
    np.savez(f'{OUT}/{kind}_ref.npz',cloth=cl['P'],p=cl['p'],f=cl['f'],w=cl['w'],n=cl['n'],head=b.head,bones=np.array(b.bones))
if __name__=='__main__':
    for k in(os.environ.get('KIND') or 'male,female').split(','): build(k)
