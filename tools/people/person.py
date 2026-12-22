"""One Rocketbox person -> GLB: skinned mesh, blink, one skin+cloth atlas and hair cards. usage: person.py <out dir> <tmp dir> <Set/Name>..."""
import sys,glob;from rig import *;from glb import Glb;from PIL import Image
out,tmp=sys.argv[1:3]
def tex(d,k,s,m='RGB'):
    f=[x for x in glob.glob(d+'/*.tga') if k in x.lower()];return Image.open(f[0]).convert(m).resize((s,s),Image.LANCZOS) if f else None
for who in sys.argv[3:]:
    name=who.split('/')[-1];d=RB+'Avatars/'+who;f=sorted(glob.glob(d+'/Export/*.fbx'),key=lambda x:'facial' not in x)[0];arm=load(f);R,P=bind(arm);par=parents(arm)
    o=max((x for x in bpy.data.objects if x.type=='MESH' and 'hipoly' in x.name),key=lambda x:len(x.data.vertices),default=None) or max((x for x in bpy.data.objects if x.type=='MESH'),key=lambda x:len(x.data.vertices))
    me=o.data;W=np.array(o.matrix_world);nv=len(me.vertices)
    def co(src): a=np.zeros(nv*3);src.foreach_get('co',a);return (a.reshape(-1,3)@W[:3,:3].T+W[:3,3])@C.T
    v=co(me.vertices);kb=me.shape_keys.key_blocks if me.shape_keys else {};bl=sum((co(k.data)-v for n,k in kb.items() if n.startswith(('AK_09','AK_10'))),np.zeros_like(v))
    # weights; face bones that are not kept follow the head
    I={'Bip01 '+n:i for i,n in enumerate(BONES)};G={}
    for g in o.vertex_groups:
        b=arm.data.bones.get(g.name)
        while b and b.name not in I: b=b.parent
        G[g.index]=I[b.name] if b else 0
    w=np.zeros((nv,len(BONES)))
    for q in me.vertices:
        for g in q.groups: w[q.index,G[g.group]]+=g.weight
    me.calc_loop_triangles();T=np.array([t.loops for t in me.loop_triangles]);M=np.array([t.material_index for t in me.loop_triangles]);LV=np.zeros(len(me.loops),int);me.loops.foreach_get('vertex_index',LV)
    uv=np.zeros(len(me.loops)*2);me.uv_layers[0].data.foreach_get('uv',uv);uv=uv.reshape(-1,2);nn=np.zeros(len(me.loops)*3);me.corner_normals.foreach_get('vector',nn);N3=np.linalg.inv(W[:3,:3]).T;nn=nn.reshape(-1,3)@N3.T@C.T;ln=np.linalg.norm(nn,axis=1,keepdims=True);nn=np.where((ln>1e-6)&np.isfinite(ln),nn/np.where(ln>1e-6,ln,1),[0,1.,0])
    mats=[m.name.lower() for m in me.materials];kind=np.array([2 if 'opac' in m or 'hair' in m else 1 if 'head' in m else 0 for m in mats])[M];ex=[(uv[T[kind==k]].min(0).round(2).tolist(),uv[T[kind==k]].max(0).round(2).tolist()) for k in set(kind)]
    # atlas: body left, head right; normal map carries gloss in blue
    td=d+'/Textures';A=Image.new('RGB',(2048,1024));A.paste(tex(td,'body_color',1024),(0,0));A.paste(tex(td,'head_color',1024),(1024,0));A.save(f'{tmp}/{name}_c.webp',quality=86,method=6)
    B=Image.new('RGB',(1536,768))
    for i,k in enumerate(('body','head')):
        n=np.asarray(tex(td,k+'_normal',768)).copy();sp=tex(td,k+'_specular',768,'L');n[...,2]=np.asarray(sp) if sp else 40;B.paste(Image.fromarray(n),(i*768,0))
    B.save(f'{tmp}/{name}_n.webp',quality=88,method=6);H=tex(td,'opacity_color',768,'RGBA')
    if H:
        h=np.asarray(H).astype(float);a=h[...,3:]/255;from scipy.ndimage import gaussian_filter as gf
        c=h[...,:3].copy();acc=c*a;wt=a.copy()
        for s in (2,5,12,40): g=np.stack([gf(acc[...,i],s) for i in range(3)],-1);q=gf(wt[...,0],s)[...,None];m=wt<.04;acc=np.where(m,g,acc);wt=np.where(m,q,wt)
        c=np.clip(acc/np.maximum(wt,1e-4),0,255);Image.fromarray(np.concatenate([c,h[...,3:]],-1).astype(np.uint8)).save(f'{tmp}/{name}_h.webp',quality=86,method=6)
    g=Glb();base=g.bones(BONES,par,R,P);ib=np.zeros((len(BONES),4,4),np.float32)
    for i in range(len(BONES)): m=np.eye(4);m[:3,:3]=R[i].T;m[:3,3]=-R[i].T@P[i];ib[i]=m.T
    g.put('skins',dict(joints=list(range(base,base+len(BONES))),inverseBindMatrices=g.acc(ib.reshape(-1,16),'MAT4')));prim=[]
    g.put('materials',dict(name='person',pbrMetallicRoughness=dict(baseColorTexture=dict(index=g.image(f'{tmp}/{name}_c.webp')),metallicFactor=0,roughnessFactor=.8),normalTexture=dict(index=g.image(f'{tmp}/{name}_n.webp'))))
    if H and (kind==2).any(): g.put('materials',dict(name='hair',alphaMode='MASK',alphaCutoff=.4,doubleSided=True,pbrMetallicRoughness=dict(baseColorTexture=dict(index=g.image(f'{tmp}/{name}_h.webp')),metallicFactor=0,roughnessFactor=.6)))
    for k,sel in ((0,kind<2),(1,kind==2)):
        if not sel.any(): continue
        t=T[sel];l=t.reshape(-1);u=uv[l].copy()
        if k==0: hd=np.repeat(kind[sel]==1,3);u=np.clip(u,0.001,.999);u[:,0]=u[:,0]*.5+hd*.5
        u[:,1]=1-u[:,1];key=np.concatenate([LV[l][:,None],np.round(u*8192),np.round(nn[l]*200)],1).astype(np.int64);_,ix,inv=np.unique(key,axis=0,return_index=True,return_inverse=True);vi=LV[l][ix]
        ww=w[vi];oo=np.argsort(-ww,1)[:,:4];a=np.take_along_axis(ww,oo,1);a/=np.maximum(a.sum(1,keepdims=True),1e-9);oo=np.where(a>0,oo,0);q=np.round(a*255).astype(int);q[:,0]+=255-q.sum(1)
        at=dict(POSITION=g.acc(v[vi].astype(np.float32),'VEC3',34962,True),NORMAL=g.acc(nn[l][ix].astype(np.float32),'VEC3',34962),TEXCOORD_0=g.acc(u[ix].astype(np.float32),'VEC2',34962),JOINTS_0=g.acc(oo.astype(np.uint8),'VEC4',34962),WEIGHTS_0=g.acc(q.astype(np.uint8),'VEC4',34962,norm=True))
        prim=dict(attributes=at,indices=g.acc(inv.reshape(-1).astype(np.uint16),'SCALAR',34963),material=k);mm=dict(name='body' if k==0 else 'hair',primitives=[prim])
        if abs(bl[vi]).max()>1e-4: prim['targets']=[dict(POSITION=g.acc(bl[vi].astype(np.float32),'VEC3',34962,True))];mm['weights']=[0];mm['extras']=dict(targetNames=['blink'])
        g.put('meshes',mm);g.j['scenes'][0]['nodes'].append(g.put('nodes',dict(name=mm['name'],mesh=len(g.j['meshes'])-1,skin=0)))
    g.save(f'{out}/{name.lower()}.glb');print(name,'tris',len(T),'hair',int((kind==2).sum()),'mats',mats,'uv',ex,'hips %.3f height %.3f'%(P[0][1],v[:,1].max()),'blink %.4f'%abs(bl).max(),flush=True)
