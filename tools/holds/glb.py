"""npz of build.py -> plain GLB: <id>.glb with detail levels 0 and 1, far.glb with level 2 of all places. usage: python3 glb.py <npz folder> <out folder> [ids]"""
import sys,os,glob,numpy as np;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))+'/../env');from charlib import GLB
N,O=sys.argv[1:3];os.makedirs(O,exist_ok=True);ids=sys.argv[3].split(',') if len(sys.argv)>3 else None;K=('solid','glass','cloth','wheel')
def put(g,name,D,k):
    p,n,uv,t,s,f=(D[f'{k}.{a}'] for a in('p','n','uv','t','s','f'));f=f.astype(np.int64)
    # whole repeats of a texture do not matter: every loose part starts near zero
    par=np.arange(len(p));
    for _ in range(64):
        q=par.copy();m=par[f].min(1);[np.minimum.at(q,f[:,i],m) for i in range(3)];q=q[q]
        if (q==par).all(): break
        par=q
    lay=np.round(uv[:,2]);ok=lay!=40;lo=np.full((len(p),2),1e9);np.minimum.at(lo,par,uv[:,:2]);sh=np.floor(lo[par]);U=uv[:,:2]-np.where(ok[:,None],sh,0);U=np.clip(U/20,0,1);T=np.c_[np.sqrt(np.clip(t[:,:3]/4,0,1)),np.round(np.clip(t[:,3],0,1)*20)/20];L=np.c_[lay,np.clip(s[:,0],0,1)*255,s[:,1],np.zeros(len(p))]
    at=dict(POSITION=g.acc(p.astype(np.float32),'VEC3',34962,True),NORMAL=g.acc((n/np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9)).astype(np.float32),'VEC3',34962),TEXCOORD_0=g.acc(U.astype(np.float32),'VEC2',34962),COLOR_0=g.acc((np.round(T*51)*5).astype(np.uint8),'VEC4',34962,norm=True),_L=g.acc(np.round(L).astype(np.uint8),'VEC4',34962))
    g.j['meshes'].append(dict(name=name,primitives=[dict(attributes=at,indices=g.acc(f.reshape(-1).astype(np.uint32),'SCALAR',34963),material=0)]));g.j['nodes'].append(dict(name=name,mesh=len(g.j['meshes'])-1));g.j['scenes'][0]['nodes'].append(len(g.j['nodes'])-1)
far=GLB();far.mat(name='m')
for p in sorted(glob.glob(N+'/*.npz')):
    id=os.path.basename(p)[:-4];D=np.load(p);g=GLB();g.mat(name='m')
    for k in K:
        for q in(0,1):
            if f'{q}.{k}.p' in D: put(g,f'{k}{q}',D,f'{q}.{k}')
        if f'2.{k}.p' in D: put(far,f'{id}_{k}',D,f'2.{k}')
    if not ids or id in ids.split(','): g.save(f'{O}/{id}.glb')
far.save(O+'/far.glb')
