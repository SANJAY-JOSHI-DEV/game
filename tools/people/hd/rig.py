"""Puts a finished hero on the game's skeleton and writes the GLB. usage: rig.py <name> <work dir> <moves_x.glb> <out dir>
The movements hold absolute bone rotations, so every bone's resting rotation is turned by the same amount as the limb differs between the two resting poses."""
import sys,json,struct,os,pickle,numpy as np
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
from PIL import Image
from glb import Glb
from mh import *;from people import SPEC,body;from garments import unit
from scipy.spatial.transform import Rotation as Ro
CORE={'root':'Pelvis','pelvis':'Pelvis','spine05':'Pelvis','spine04':'Spine','spine03':'Spine1','spine02':'Spine2','spine01':'Spine2','breast':'Spine2','neck01':'Neck','neck02':'Neck'}
LIMB={'clavicle':'Clavicle','shoulder01':'Clavicle','upperarm01':'UpperArm','upperarm02':'UpperArm','lowerarm01':'Forearm','lowerarm02':'Forearm','wrist':'Hand','metacarpal':'Hand','upperleg01':'Thigh','upperleg02':'Thigh','lowerleg01':'Calf','lowerleg02':'Calf','foot':'Foot','toe':'Toe0'}
def target_bone(n,have):
    b,_,s=n.partition('.');pre=s if s else ''
    if b in CORE: return CORE[b]
    if b=='eye': return s+'Eye'
    if b.startswith('finger'): f,j=b[6:].split('-');return f"{s}Finger{int(f)-1}{['','1','2'][int(j)-1]}"
    for k,v in LIMB.items():
        if b.startswith(k): return s+v
    return 'Head'
def skeleton(path):
    b=open(path,'rb').read();l=struct.unpack('<I',b[12:16])[0];j=json.loads(b[20:20+l]);N=j['nodes'];par=[-1]*len(N)
    for i,n in enumerate(N):
        for c in n.get('children',[]): par[c]=i
    R=[None]*len(N);P=[None]*len(N)
    def go(i):
        p=par[i];L=Ro.from_quat(N[i].get('rotation',[0,0,0,1])).as_matrix();t=np.array(N[i].get('translation',[0,0,0]),float);R[i]=L if p<0 else R[p]@L;P[i]=t if p<0 else P[p]+R[p]@t
        for c in N[i].get('children',[]): go(c)
    for i in range(len(N)):
        if par[i]<0: go(i)
    return [n['name'] for n in N],par,np.array(R),np.array(P)
def frame(d,r): d=unit(d);r=unit(r-d*(r@d));return np.stack([d,r,np.cross(d,r)],1)
def fit(H,names,par,R,P):
    """New resting rotations and joint places for this body."""
    I={n:i for i,n in enumerate(names)};J=P.copy();Q=[np.eye(3)]*len(names);hd=H.head
    for a,b in(('Spine','spine04'),('Spine1','spine03'),('Spine2','spine02'),('Neck','neck01'),('Head','neck03')): J[I[a]]=hd(b)
    for s in 'LR':
        J[I[s+'Eye']]=hd('eye.'+s)
        for a,b in(('Clavicle','clavicle'),('UpperArm','upperarm01'),('Forearm','lowerarm01'),('Hand','wrist'),('Thigh','upperleg01'),('Calf','lowerleg01'),('Foot','foot'),('Toe0','toe2-1')): J[I[s+a]]=hd(f'{b}.{s}')
        for f in range(5):
            for k,c in enumerate(('','1','2')): J[I[f'{s}Finger{f}{c}']]=hd(f'finger{f+1}-{k+1}.{s}')
        g=lambda X,a,b: X[I[s+b]]-X[I[s+a]]
        tip=lambda X,f: X[I[f'{s}Finger{f}2']]-X[I[f'{s}Finger{f}1']]
        pn=lambda X: unit(np.cross(X[I[s+'Finger1']]-X[I[s+'Hand']],X[I[s+'Finger4']]-X[I[s+'Hand']]))
        back=np.array([0,0,-1.]);fw=np.array([0,0,1.])
        for b,c,r in(('UpperArm','Forearm',back),('Forearm','Hand',back),('Thigh','Calf',fw),('Calf','Foot',fw)): Q[I[s+b]]=frame(g(J,b,c),r)@frame(g(P,b,c),r).T
        Q[I[s+'Hand']]=frame(g(J,'Hand','Finger2'),pn(J))@frame(g(P,'Hand','Finger2'),pn(P)).T
        A=Q[I[s+'Forearm']].T@Q[I[s+'Hand']];print(s,'wrist turn',np.degrees(np.linalg.norm(Ro.from_matrix(A).as_rotvec())).round(1),'arm',np.degrees(np.linalg.norm(Ro.from_matrix(Q[I[s+'UpperArm']]).as_rotvec())).round(1))
        for f in range(5):
            for a,b in(('','1'),('1','2')): Q[I[f'{s}Finger{f}{a}']]=frame(g(J,f'Finger{f}{a}',f'Finger{f}{b}'),pn(J))@frame(g(P,f'Finger{f}{a}',f'Finger{f}{b}'),pn(P)).T
            t=hd(f'finger{f+1}-3.{s}');e=H.tail(f'finger{f+1}-3.{s}');Q[I[f'{s}Finger{f}2']]=Q[I[f'{s}Finger{f}1']]
        d=g(J,'Foot','Toe0')*[1,0,1];e=g(P,'Foot','Toe0')*[1,0,1];Q[I[s+'Foot']]=Q[I[s+'Toe0']]=frame(d,np.array([0,1.,0]))@frame(e,np.array([0,1.,0])).T
    leg=lambda X: np.mean([np.linalg.norm(X[I[s+'Calf']]-X[I[s+'Thigh']])+np.linalg.norm(X[I[s+'Foot']]-X[I[s+'Calf']]) for s in 'LR']);k=leg(J)/leg(P);J[I['Pelvis']]=[0,P[I['Pelvis']][1]*k,hd('spine05')[2]];print('leg scale',round(k,3));return np.array([q@r for q,r in zip(Q,R)]),J
def blink(H):
    """Body with both eyes shut: upper lids turned about the eyeball down to the lower ones."""
    v=H.v.copy()
    for s in 'LR':
        c=H.head('eye.'+s);a=H.W[:,H.wn.index('orbicularis03.'+s)];b=H.W[:,H.wn.index('orbicularis04.'+s)];el=lambda m:np.degrees(np.arctan2(H.v[m,1]-c[1],H.v[m,2]-c[2]));up,lo=(a,b) if el(a>.5).mean()>el(b>.5).mean() else (b,a);mid=np.abs(H.v[:,0]-c[0])<.007;eu=el((up>.45)&mid).min();ed=el((lo>.45)&mid).max();turn=eu-ed;print(s,'lids',eu.round(1),ed.round(1))
        for w,g in((up,turn*.86),(lo,-turn*.14)): t=np.radians(g)*np.clip(w*1.25,0,1);d=v-c;y=d[:,1]*np.cos(t)-d[:,2]*np.sin(t);z=d[:,1]*np.sin(t)+d[:,2]*np.cos(t);m=w>0;v[m,1]=(c[1]+y)[m];v[m,2]=(c[2]+z+.0006*np.clip(w,0,1))[m]
    return v
def write(n,W,moves,out,cq=86,nq=86):
    s=SPEC[n];H=body(n);names,par,R0,P0=skeleton(moves);R,P=fit(H,names,par,R0,P0);names=list(names);par=list(par);R=list(R);P=list(P);I={k:i for i,k in enumerate(names)};nb0=len(names);z=np.load(f'{W}/{n}.npz');h=np.load(f'{W}/{n}_hair.npz');M=np.zeros((len(H.wn),nb0),np.float32)
    for j,w in enumerate(H.wn): M[j,I[target_bone(w,I)]]=1
    tail=len(h['bones'])>0
    if tail:
        for i in range(3): names.append(f'Tail{i}');par.append(I['Head'] if i==0 else len(names)-2);R.append(np.eye(3));P.append(h['bones'][i])
    nb=len(names);g=Glb();base=g.bones(names,par,np.array(R),np.array(P));ib=np.zeros((nb,4,4),np.float32)
    for i in range(nb): m=np.eye(4);m[:3,:3]=R[i].T;m[:3,3]=-R[i].T@P[i];ib[i]=m.T
    g.put('skins',dict(joints=list(range(base,base+nb)),inverseBindMatrices=g.acc(ib.reshape(-1,16),'MAT4')))
    for i in(0,1):
        Image.open(f'{W}/{n}_c{i}.png').save(f'{W}/{n}_c{i}.webp',quality=cq,method=6,exact=True,alpha_quality=80);Image.open(f'{W}/{n}_n{i}.png').save(f'{W}/{n}_n{i}.webp',quality=nq,method=6);g.put('materials',dict(name='hero2',pbrMetallicRoughness=dict(baseColorTexture=dict(index=g.image(f'{W}/{n}_c{i}.webp')),metallicFactor=0,roughnessFactor=.8),normalTexture=dict(index=g.image(f'{W}/{n}_n{i}.webp'))))
    Image.open(f'{W}/{n}_h.png').save(f'{W}/{n}_h.webp',quality=88,method=6,exact=True);g.put('materials',dict(name='hair',alphaMode='MASK',alphaCutoff=.4,doubleSided=True,pbrMetallicRoughness=dict(baseColorTexture=dict(index=g.image(f'{W}/{n}_h.webp')),metallicFactor=0,roughnessFactor=.55)))
    def mesh(nm,mat,p,nr,u,w,b,mk):
        """Corner lists in, shared vertices out; four strongest bones each."""
        key=[np.round(p*20000),np.round(nr*200),np.round(u*8192)]
        if mk is not None: key.append(np.round(mk*8))
        _,ix,inv=np.unique(np.concatenate(key,1).astype(np.int64),axis=0,return_index=True,return_inverse=True);F=inv.reshape(-1,3);F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2])];ww=w[ix];oo=np.argsort(-ww,1)[:,:4];a=np.take_along_axis(ww,oo,1);a=np.where(a<.02,0,a);a/=np.maximum(a.sum(1,keepdims=True),1e-9);oo=np.where(a>0,oo,0);q=np.round(a*255).astype(int);q[:,0]+=255-q.sum(1);uu=u[ix].copy();uu[:,1]=1-uu[:,1]
        at=dict(POSITION=g.acc(p[ix].astype(np.float32),'VEC3',34962,True),NORMAL=g.acc(unit(nr[ix]).astype(np.float32),'VEC3',34962),TEXCOORD_0=g.acc(uu.astype(np.float32),'VEC2',34962),JOINTS_0=g.acc(oo.astype(np.uint8),'VEC4',34962),WEIGHTS_0=g.acc(q.astype(np.uint8),'VEC4',34962,norm=True))
        if mk is not None: at['_MASK']=g.acc(np.round(np.clip(mk[ix],0,1)*255).astype(np.uint8),'VEC4',34962,norm=True)
        pr=dict(attributes=at,indices=g.acc(F.reshape(-1).astype(np.uint16 if len(ix)<65535 else np.uint32),'SCALAR',34963),material=mat);mm=dict(name=nm,primitives=[pr])
        if b is not None and abs(b).max()>1e-4: pr['targets']=[dict(POSITION=g.acc(b[ix].astype(np.float32),'VEC3',34962,True))];mm['weights']=[0];mm['extras']=dict(targetNames=['blink'])
        g.put('meshes',mm);g.j['scenes'][0]['nodes'].append(g.put('nodes',dict(name=nm,mesh=len(g.j['meshes'])-1,skin=0)));print(nm,len(F),'triangles',len(ix),'points')
    wt=z['w']@M
    # Sleeves, cuffs and the skin inside them bend as one tube: the share of the forearm depends only on how far down the arm a point is.
    for sd in 'LR':
        u,f=I[sd+'UpperArm'],I[sd+'Forearm'];e=P[f];a=e-P[u];b=P[I[sd+'Hand']]-e;t=1+np.where((z['v']-e)@b>0,((z['v']-e)@b)/(b@b),((z['v']-e)@a)/(a@a));x=np.clip((t-.80)/.26,0,1);x=x*x*(3-2*x);tot=wt[:,u]+wt[:,f];m=(t>.55)&(t<1.6)&(tot>.05);wt[m,f]=(tot*x)[m];wt[m,u]=(tot*(1-x))[m]
    wt=np.concatenate([wt,np.zeros((len(wt),nb-nb0),np.float32)],1)
    for k,nm in enumerate(z['names']):
        if nm=='hairtie': ids=np.unique(z['f'][z['piece']==k]);c=z['v'][ids].mean(0);t=int(np.argmin(np.linalg.norm(h['bones']-c,axis=1)));wt[ids]=0;wt[ids,I['Head'] if t==0 else nb0+min(2,t-1)]=1
    back=z['spine'][z['piece']];ids=np.unique(z['f'][back]);wt[ids]=0;wt[ids,I['Spine2']]=.8;wt[ids,I['Spine1']]=.2   # the bag itself is stiff, only its straps bend
    pk=z['pack'][z['piece']]
    for nm,mat,m in(('body',0,(z['sheet']==0)&~pk),('body1',1,(z['sheet']==1)&~pk),('pack',1,pk)):
        f=z['f'][m].ravel();mesh(nm,mat,z['v'][f],z['n'][f],z['uv'][m].reshape(-1,2),wt[f],z['shut'][f]-z['v'][f] if mat==0 else None,np.repeat(z['mask'][m],3,0))
    hw=np.zeros((len(h['v']),nb));hw[:,I['Head']]=h['w'][:,0]
    for i in range(3): hw[:,(nb0+i) if tail else I['Head']]+=h['w'][:,1+i]
    mesh('hair',2,h['v'],h['n'],h['uv'],hw,h['shut']-h['v'],None);g.save(f'{out}/{n}.glb');print('saved',os.path.getsize(f'{out}/{n}.glb')//1024,'KB')
if __name__=='__main__': write(*sys.argv[1:5])
