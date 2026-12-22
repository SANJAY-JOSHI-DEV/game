"""python3 build_cast.py <mpfb data> <makehuman assets> <bvh dir> <out dir> [backpack prefix]
Writes one base file per body (skeleton, head, eyes, lashes, animation) plus separate outfits, hair styles and extras."""
import sys,os,json
import numpy as np
sys.argv=sys.argv+['']*(6-len(sys.argv));from build_character import *
import build_character as B
from actions import action,grips,KEYS
from scipy.ndimage import label
EXP='expression/units/caucasian/'
OUTFITS=dict(male=[('Traveller','male_casualsuit05','shoes02','jacket',(.60,.58,.56)),('Field shirt','male_casualsuit03','shoes01','auto',(.62,.60,.62)),('Longsleeve','male_casualsuit01','shoes04','auto',(1,1,1)),('Dungarees','male_worksuit01','shoes02','auto',(.42,.50,.66)),('T-shirt','male_casualsuit04','shoes05','auto',(.80,.74,.62)),('Suit','male_elegantsuit01',None,'plain',(1,1,1))],
 female=[('Traveller','female_casualsuit01','shoes02','jacketf',(.60,.58,.56)),('Runner','female_sportsuit01','shoes05','auto',(1,1,1)),('Shorts','female_casualsuit02','shoes04','auto',(.80,.76,.72)),('Shirt and skirt','female_elegantsuit01','shoes04','auto',(1,1,1))])
HAIR=dict(male=[('Short','short02',(.30,.26,.24)),('Side part','short01',(.55,.45,.38)),('Swept','short04',(.62,.48,.36)),('Cropped','short03',(.40,.34,.30)),('Afro','afro01',(.34,.28,.25))],female=[('Ponytail','ponytail01',(.42,.34,.30)),('Bob','bob01',(.60,.46,.36)),('Braid','braid01',(.52,.38,.28)),('Long','long01',(.40,.33,.30)),('Afro','afro01',(.34,.28,.25))])
def raster(uv,f,sel,H):
    """texture mask of the selected triangles"""
    from PIL import ImageDraw
    im=Image.new('L',(H,H));d=ImageDraw.Draw(im)
    for t in f[sel]: d.polygon([tuple(p) for p in(uv[t]*H)],fill=255,outline=255)
    return np.asarray(im)>0
def islands(n,f):
    from scipy.sparse import coo_matrix;from scipy.sparse.csgraph import connected_components
    r=np.r_[f[:,0],f[:,1]];c=np.r_[f[:,1],f[:,2]];return connected_components(coo_matrix((np.ones(len(r)),(r,c)),(n,n)),False)[1]
def outfit2(key,name,m,b,mode,mul):
    """auto: garment islands on arms and chest become neutral cloth (alpha=1) that takes the player's colour"""
    d=f'{MH}/clothes/{name}/{name}';H=2048;c=load_img(d+'_diffuse.png');n=load_img(d+'_normal.png',mode='RGB') if os.path.exists(d+'_normal.png') else None;ao=load_img(d+'_ao.png',mode='L') if os.path.exists(d+'_ao.png') else None
    f=m['f'];uv=m['uv']%1.0001;I=b.bones.index;w=m['w'];leg=w[:,[I(s+x) for s in('Left','Right') for x in('UpLeg','Leg','Foot','ToeBase')]].sum(1);arm=w[:,[I(s+x) for s in('Left','Right') for x in('Shoulder','Arm','ForeArm')]+[I('Spine2')]].sum(1);L=islands(len(w),f);k=L.max()+1;cnt=np.bincount(L,minlength=k);ma=np.bincount(L,arm,k)/cnt;ml=np.bincount(L,leg,k)/cnt;yy=np.bincount(L,m['p'][:,1],k)/cnt
    topi=(ma>.22)&(ml<.12)
    if mode=='plain': topi[:]=False
    tri=L[f[:,0]];valid=raster(uv,f,np.ones(len(f),bool),H);top=raster(uv,f,topi[tri],H);rgb=c[...,:3].copy();Lm=lum(c)
    if name=='male_worksuit01': # white tee under blue dungarees
        sat=c[...,:3].max(-1)-c[...,:3].min(-1);top=valid&(sat<34)&(Lm>150)
    if top.any():
        base=np.median(rgb[top],0);sat=np.abs(rgb-base).sum(-1);stripes='03' in name or 'elegant' in name
        g=Lm/max(np.median(Lm[top]),1)
        if stripes: g=1+(np.clip(g,.4,2.2)-1)*.38
        else:
            odd=top&(sat>95);odd=np.asarray(Image.fromarray(odd.astype(np.uint8)*255).filter(ImageFilter.MaxFilter(9)))>0;lo=gaussian_filter(np.where(odd,1,g),9);g=np.where(odd,lo+np.random.default_rng(2).normal(0,.03,g.shape),g)
        rgb[top]=np.repeat(np.clip(g*150,20,238)[top][:,None],3,1)
    bot=valid&~top;j=rgb[bot]
    if mode=='auto' and len(j): l=j@[.3,.59,.11];rgb[bot]=(l[:,None]*.55+j*.45)*np.array(mul)*(1.0 if np.mean(mul)>.99 else 1.15)
    if mode=='plain': rgb=np.clip(rgb*1.35+6,0,255)
    rgb=bleed(rgb,valid);a=np.asarray(Image.fromarray((top*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2)));alb=np.dstack([rgb,a]);r=np.where(top,.82,.88);A=np.full((H,H),255.) if ao is None else 110+145*bleed(np.dstack([ao]*3),valid&(ao>8))[...,0]/255
    if n is None: l=gaussian_filter(lum(rgb),1.2);n=np.dstack([-np.gradient(l,axis=1)*.05,np.gradient(l,axis=0)*.05,np.ones_like(l)]);n=n/np.linalg.norm(n,axis=-1,keepdims=True)*127.5+127.5
    orm=np.dstack([np.clip(A,60,255),r*255,np.zeros_like(r)]);return save(alb,key+'_cloth',1024,84),save(n,key+'_cloth_n',1024,86),save(orm,key+'_cloth_orm',512,78)
def sub(m,k):
    t=m['f'][k];u,i=np.unique(t,return_inverse=True);o={q:m[q][u].copy() for q in m if q not in('f','P')};o['f']=i.reshape(-1,3).astype(np.uint32);return o
def texm(g,paths,**k):
    a,n,o=(tuple(paths)+(None,None,None))[:3];p=dict(metallicFactor=0,roughnessFactor=k.pop('rough',.8))
    if a: p['baseColorTexture']=dict(index=g.image(a))
    m=dict(name=k.pop('name'),pbrMetallicRoughness=p,**k)
    if n: m['normalTexture']=dict(index=g.image(n))
    if o: i=g.image(o);p['metallicRoughnessTexture']=dict(index=i);p['roughnessFactor']=1;m['occlusionTexture']=dict(index=i)
    return g.mat(**m)
def morph(g,m,delta):
    p=g.j['meshes'][-1];pr=p['primitives'][0];d=delta[m['src']] if 'src' in m else delta;pr['targets']=[dict(POSITION=g.acc(d.astype(np.float32),'VEC3',34962,True))];p['weights']=[0];p['extras']=dict(targetNames=['blink'])
def clips2(b):
    st={};fs=f'{BV}/bvh_%s.bvh'
    def cyc(n,f,lo,hi,curl,look=.6): c=loop(load(b,fs%f),lo,hi);ground(c);phase_align(c);look_ahead(c,look);st[n]=(bake(c,curl,cyclic=True),dict(speed=stance_speed(c)))
    cyc('walk','08_03',.8,1.4,.6,.8);cyc('jog','09_04',.5,.85,.95);cyc('run','16_46',.55,.9,1.05)
    for n,f in(('runL','16_48'),('runR','16_49')): c=straighten(load(b,fs%f));y=c.yawrate;c=loop(c,.6,.85);ground(c);phase_align(c);look_ahead(c,.6);st[n]=(bake(c,1.0,cyclic=True),dict(speed=stance_speed(c),yawRate=y))
    old=B.clips.__globals__;I=b.bones.index
    best=None
    for f in('82_08','140_07','137_28','140_06'):
        c=load(b,fs%f,travel=False);J=fk(b,c.G,c.P);k=int(4.2/c.dt)
        if len(c.G)<k+12: continue
        hy=np.maximum(J[:,I('LeftHand'),1],J[:,I('RightHand'),1])-c.P[:,1];hx=np.abs(J[:,I('LeftHand'),0]-J[:,I('RightHand'),0]);hf=np.einsum('nji,nj->ni',c.G[:,0],c.G[:,I('Head')]@[0,0,1]);sp=np.r_[0,np.linalg.norm(np.diff(c.P,axis=0),axis=1)]/c.dt
        leg=np.minimum(*[np.linalg.norm(J[:,I(x+'Foot')]-J[:,I(x+'UpLeg')],axis=1)/np.linalg.norm(b.head[I(x+'Foot')]-b.head[I(x+'UpLeg')]) for x in('Left','Right')])
        cost=40*np.clip(.965-leg,0,1)+6*np.clip(hy+.02,0,1)+2*np.abs(hf[:,0])+np.abs(hf[:,1]+.05)+4*sp+3*np.abs(hx-.55)+25*np.clip(np.percentile(c.P[:,1],98)-.012-c.P[:,1],0,1)+3*np.abs(J[:,I('LeftFoot'),2]-J[:,I('RightFoot'),2])
        for i in range(8,len(c.G)-k-1,6):
            v=cost[i:i+k].mean()
            if best is None or v<best[0]: best=(v,f,i,c,k)
    v,f,i,c,k=best;print('idle',f,round(i*c.dt,2),round(v,3));c=look_ahead(loop(cut(c,i*c.dt,(i+k)*c.dt),2.8,3.8),.85);ground(c)
    n=len(c.G);ph=np.arange(n)/n*2*np.pi          # one calm breath per loop: chest lifts, shoulders follow
    for bn,a in(('Spine1',-.8),('Spine2',-1.6),('Neck',.6)): i=I(bn);c.G[:,i]=c.G[:,i]@R.from_euler('x',(a*np.sin(ph))[:,None],degrees=True).as_matrix()
    for s,z in(('LeftShoulder',1),('RightShoulder',-1)): i=I(s);c.G[:,i]=c.G[:,i]@R.from_euler('z',(1.3*z*np.sin(ph-.25))[:,None],degrees=True).as_matrix()
    st['idle']=(bake(c,.45,20,True),{})
    for a in('axe','pick','spade','hammer'): st[a]=(bake(action(b,a,None),1.75),dict(gap=[[k[0],k[3]] for k in KEYS[a]['keys']]))
    return st
def build2(kind):
    s=SPEC[kind];b=Base(DATA);b.macro(kind,s['race'],s['muscle'],s['weight'],s['height'],s['prop'],.45,.6)
    for k,v in s['face'].items(): b.target(k,v)
    v0=b.v.copy();b.target(EXP+'eye-left-closure',1.);b.target(EXP+'eye-right-closure',1.);dv=(b.v-v0)*.1;v1=b.v.copy();b.v=v0;b.finish();b.rig();A=lambda t,n:f'{MH}/{t}/{n}/{n}.mhclo';K=kind[0];only=os.environ.get('ONLY','');ref={}
    full=body_mesh(b);I=b.bones.index;hw=full['w'][:,[I('Head')]].sum(1);ff=full['f'];ish=(hw[ff]>.5).all(1);head=sub(full,ish)
    br,_=fit(b,A('eyebrows',s['brow']));la,_=fit(b,A('eyelashes',s['lash']));ey,_=fit(b,A('eyes','low-poly'))
    if not only or 'base' in only:
        g=GLB();g.skin(b);g.mesh('head',head,texm(g,skin(kind,s),name='skin'));morph(g,head,dv)
        b.v=v1;lb,_=fit(b,A('eyelashes',s['lash']));bb,_=fit(b,A('eyebrows',s['brow']));b.v=v0
        bp=[x for x in os.listdir(f"{MH}/eyebrows/{s['brow']}") if x.endswith('.png')][0];lp=[x for x in os.listdir(f"{MH}/eyelashes/{s['lash']}") if x.endswith('.png')][0]
        g.mesh('brows',br,texm(g,(cutout(f"{MH}/eyebrows/{s['brow']}/{bp}",kind+'_brow',256,(.5,.45,.45)),),name='brows',alphaMode='BLEND',doubleSided=True))
        g.mesh('lashes',la,texm(g,(cutout(f"{MH}/eyelashes/{s['lash']}/{lp}",kind+'_lash',256,(.4,.4,.4)),),name='lashes',alphaMode='BLEND',doubleSided=True));morph(g,dict(),lb['p']-la['p'])
        e=load_img(f'{MH}/eyes/materials/brown_eye.png',256,'RGB');z=np.clip((e.max(-1)-e.min(-1)-45)/60,0,1)[...,None];e=e*(1-z)+(lum(e)[...,None]*np.array([.62,.42,.27]))*z;g.mesh('eyes',ey,texm(g,(save(e,'eye',256,90),),name='eyes',rough=.08))
        meta={}
        for n,((t,q,p),m) in clips2(b).items(): g.anim(n,t,q,p);meta[n]=dict(duration=float(t[-1]),**m)
        meta['grip']=grips(b);meta['height']=float(b.m[sorted(b.groups['body'])][:,1].max());meta['outfits']=[o[0] for o in OUTFITS[kind]];meta['hair']=[h[0] for h in HAIR[kind]];g.save(f'{OUT}/{K}.glb');json.dump(meta,open(f'{OUT}/{K}.json','w'));print(kind,'base ok',{k:v.get('speed') for k,v in meta.items() if isinstance(v,dict)},flush=True)
    shoes={}
    for i,(nm,cn,sn,mode,mul) in enumerate(OUTFITS[kind]):
        if only and f'o{i}' not in only: continue
        cl,h1=fit(b,A('clothes',cn),.035);h2=set();sh=None
        if sn:
            sh,h2=fit(b,A('clothes',sn))
            if sn=='shoes02': k=sh['uv'];sock=(k[:,0]>.74)&(k[:,1]>.83)&(sh['p'][:,1]>.10);sh['f']=sh['f'][~sock[sh['f']].any(1)]
        hid=np.zeros(len(b.v),bool);hid[list(h1|h2|covered(b,cl))]=True;keep=~ish&~hid[full['src'][ff]].all(1);bd=sub(full,keep);g=GLB();g.skin(b);g.mesh('body',bd,texm(g,(),name='skin'))
        if mode.startswith('jacket'): gl=glove(b,full);g.mesh('gloves',gl,g.mat(name='gloves',pbrMetallicRoughness=dict(baseColorFactor=[.018,.018,.02,1],metallicFactor=0,roughnessFactor=.6)))
        t=outfit(kind,dict(clothes=cn)) if mode.startswith('jacket') else outfit2(f'{kind}{i}',cn,cl,b,mode,mul);g.mesh('outfit',cl,texm(g,t,name='cloth',doubleSided=True))
        if sh:
            c=load_img(f'{MH}/clothes/{sn}/{sn}_diffuse.png',1024);v=raster(sh['uv']%1.0001,sh['f'],np.ones(len(sh['f']),bool),1024);sc=bleed(c[...,:3],v);l=lum(sc);sc=(sc*.35+l[...,None]*.65)*.72 if sn=='shoes02' else sc*(1.5 if sn=='shoes04' else .85);l=gaussian_filter(lum(sc),1)
            n=np.dstack([-np.gradient(l,axis=1)*.05,np.gradient(l,axis=0)*.05,np.ones_like(l)]);n/=np.linalg.norm(n,axis=-1,keepdims=True);g.mesh('shoes',sh,texm(g,(save(sc,f'{kind}{i}_shoe',512,84),save(n*127.5+127.5,f'{kind}{i}_shoe_n',512,82)),name='shoes',rough=.62))
        g.save(f'{OUT}/{K}_o{i}.glb');print(kind,nm,'ok',flush=True);ref[i]=cl
    for i,(nm,hn,mul) in enumerate(HAIR[kind]):
        if only and f'h{i}' not in only: continue
        hr,_=fit(b,A('hair',hn));fd=[x for x in os.listdir(f'{MH}/hair/{hn}') if x.endswith('_diffuse.png')][0];g=GLB();g.skin(b);g.mesh('hair',hr,texm(g,(cutout(f'{MH}/hair/{hn}/{fd}',f'{kind}_h{i}',1024,mul),),name='hair',rough=.72,alphaMode='MASK',alphaCutoff=.4,doubleSided=True));g.save(f'{OUT}/{K}_h{i}.glb')
    if not only or 'x' in only:
        z=np.load(f'{sys.argv[5]}_{kind}.npz');P=z['p'].copy();q=P[:,[0,2]]-[0,.03];d=np.linalg.norm(q,axis=1,keepdims=True);P[:,[0,2]]+=q/np.maximum(d,1e-3)*.016*np.clip((P[:,[2]]-.0)/.05,0,1);W=np.zeros((len(z['p']),len(b.bones)));W[:,[I(str(x)) for x in z['bones']]]=z['w'];g=GLB();g.skin(b);g.mesh('backpack',dict(p=P,n=z['n'],uv=z['uv'],w=W,f=z['f']),texm(g,(sys.argv[5]+'_alb.webp',sys.argv[5]+'_n.webp',sys.argv[5]+'_orm.webp'),name='backpack'));g.save(f'{OUT}/{K}_x1.glb')
        ht,_=fit(b,f'{MH}/clothes/fedora01/fedora.mhclo');c=np.array([0,ht['p'][:,1].min(),.062]);ht['p']=(ht['p']-c)*[1.40,1.42,1.24]+c-[0,.028,0];md=f'{MH}/clothes/fedora01/materials';dp='fedora_texture.png';c=load_img(f'{md}/{dp}',1024);g=GLB();g.skin(b);g.mesh('hat',ht,texm(g,(save(c[...,:3],'hat',512,86),),name='hat',rough=.9,doubleSided=True));g.save(f'{OUT}/{K}_x2.glb')
    print(kind,'done')
if __name__=='__main__':
    for k in(os.environ.get('KIND') or 'male,female').split(','): build2(k)
