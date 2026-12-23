"""Moves clips of other free skeletons onto the game's own one. Call setup(names, parents, resting rotations, resting places) first."""
import json,struct,numpy as np
from scipy.spatial.transform import Rotation as Q
from swings import nz,aim,Grip;import swings
HZ=30;BONES=[];I={};B=BP=par=BT=None
def setup(names,parents,rot,pos):
    global BONES,I,B,BP,par,BT
    BONES=list(names);I={n:i for i,n in enumerate(BONES)};par=list(parents);B=rot;BP=pos;BT=B.transpose(0,2,1)
class Src:
    """A glTF skeleton with clips: global rotations and positions of its joints at any time."""
    def __init__(s,path,names):
        b=open(path,'rb').read();n=struct.unpack('<I',b[12:16])[0];s.j=j=json.loads(b[20:20+n]);s.bin=b[20+n+8:];s.N=j['nodes'];s.up=[-1]*len(s.N)
        for i,q in enumerate(s.N):
            for c in q.get('children',[]): s.up[c]=i
        s.order=[];seen=set()
        def go(i):
            if i in seen: return
            if s.up[i]>=0: go(s.up[i])
            seen.add(i);s.order.append(i)
        for i in range(len(s.N)): go(i)
        s.id={q.get('name'):i for i,q in enumerate(s.N)};s.map={k:s.id[v] for k,v in names.items() if v in s.id};s.rest=s.pose(None,0);miss=[v for v in names.values() if v not in s.id]
        if miss: print('missing joints',miss)
    def acc(s,i):
        a=s.j['accessors'][i];v=s.j['bufferViews'][a['bufferView']];w={'SCALAR':1,'VEC3':3,'VEC4':4}[a['type']];assert a['componentType']==5126,a;return np.frombuffer(s.bin,np.float32,a['count']*w,v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(a['count'],w).astype(float)
    def pose(s,clip,t):
        T=[np.array(q.get('translation',[0,0,0]),float) for q in s.N];R=[np.array(q.get('rotation',[0,0,0,1]),float) for q in s.N]
        if clip is not None:
            for c in clip['channels']:
                k=c['target'];p=k['path'];m=clip['samplers'][c['sampler']]
                if p=='scale': continue
                x=s.cache.setdefault((id(clip),c['sampler']),(s.acc(m['input'])[:,0],s.acc(m['output'])));tt,vv=x
                if m.get('interpolation')=='CUBICSPLINE': vv=vv.reshape(len(tt),3,-1)[:,1]
                i=int(np.clip(np.searchsorted(tt,t,'right')-1,0,len(tt)-1));e=min(i+1,len(tt)-1);u=0 if e==i or m.get('interpolation')=='STEP' else np.clip((t-tt[i])/(tt[e]-tt[i]),0,1);a,b=vv[i],vv[e]
                if p=='rotation':
                    if a@b<0: b=-b
                    q=a+(b-a)*u;R[k['node']]=q/np.linalg.norm(q)
                else: T[k['node']]=a+(b-a)*u
        G=[None]*len(s.N);P=[None]*len(s.N)
        for i in s.order:
            r=Q.from_quat(R[i]).as_matrix();sc=np.array(s.N[i].get('scale',[1,1,1]),float);u=s.up[i]
            if u<0: G[i]=r;P[i]=T[i];s.sc=getattr(s,'sc',{});s.sc[i]=sc
            else: P[i]=P[u]+G[u]@(T[i]*s.sc[u]);G[i]=G[u]@r;s.sc[i]=s.sc[u]*sc
        return np.array(G),np.array(P)
    cache={}
    def clip(s,n): return next(a for a in s.j['animations'] if a['name']==n)
    def length(s,n): c=s.clip(n);return max(s.acc(m['input'])[-1,0] for m in c['samplers'])
UE={'Pelvis':'pelvis','Spine':'spine_01','Spine1':'spine_02','Spine2':'spine_03','Neck':'neck_01','Head':'Head'};DE={'Pelvis':'DEF-hips','Spine':'DEF-spine.001','Spine1':'DEF-spine.002','Spine2':'DEF-spine.003','Neck':'DEF-neck','Head':'DEF-head'};KY={'Pelvis':'hips','Spine1':'spine','Spine2':'chest','Head':'head'}
for s_,l in(('L','l'),('R','r')):
    for a,u,d,k in(('Clavicle','clavicle','shoulder',None),('UpperArm','upperarm','upper_arm','upperarm'),('Forearm','lowerarm','forearm','lowerarm'),('Hand','hand','hand','hand'),('Thigh','thigh','thigh','upperleg'),('Calf','calf','shin','lowerleg'),('Foot','foot','foot','foot'),('Toe0','ball','toe','toes')):
        UE[f'{s_} {a}']=f'{u}_{l}';DE[f'{s_} {a}']=f'DEF-{d}.{s_}'
        if k: KY[f'{s_} {a}']=f'{k}.{l}'
    for i,f in enumerate(('thumb','index','middle','ring','pinky')):
        for j,k in enumerate(('','1','2')): UE[f'{s_} Finger{i}{k}']=f'{f}_0{j+1}_{l}';DE[f'{s_} Finger{i}{k}']=('DEF-thumb.0%d.%s' if i==0 else 'DEF-f_'+f+'.0%d.%s')%(j+1,s_)
NEXT={}
for s_ in 'LR':
    NEXT.update({f'{s_} Clavicle':f'{s_} UpperArm',f'{s_} UpperArm':f'{s_} Forearm',f'{s_} Forearm':f'{s_} Hand',f'{s_} Thigh':f'{s_} Calf',f'{s_} Calf':f'{s_} Foot'})
    for i in range(5):
        for a,b in(('','1'),('1','2')): NEXT[f'{s_} Finger{i}{a}']=f'{s_} Finger{i}{b}'
def turn(a,b):
    a,b=nz(a),nz(b);v=np.cross(a,b);c=a@b;n=np.linalg.norm(v);return np.eye(3) if n<1e-9 else Q.from_rotvec(v/n*np.arctan2(n,c)).as_matrix()
def fix(src):
    """How every bone of the game stands compared with the same bone of the library when both are at rest."""
    G,P=src.rest;A={}
    for n,i in src.map.items():
        A[n]=np.eye(3);m=NEXT.get(n)
        if m and m in src.map and 'Clavicle' not in n: A[n]=turn(BP[I[m]]-BP[I[n]],P[src.map[m]]-P[i])
        if n.endswith('Hand'):
            s=n[0]
            if f'{s} Finger2' in src.map:
                f=lambda q,w:swings.frame(nz(q[w(f'{s} Finger2')]-q[w(n)]),nz(np.cross(q[w(f'{s} Finger2')]-q[w(n)],q[w(f'{s} Finger1')]-q[w(f'{s} Finger4')])));A[n]=f(P,lambda k:src.map[k])@f(BP,lambda k:I[k]).T
            else: A[n]=A[f'{s} Forearm']
    for s in 'LR':
        n=f'{s} Finger'
        for i in range(5):
            if n+f'{i}2' in src.map: A[n+f'{i}2']=A[n+f'{i}1']
    src.A=A;src.hip=P[src.map['Pelvis']][1]
def fk(D,root):
    J=BP.copy();J[0]=root
    for i,p in enumerate(par):
        if p>=0: J[i]=J[p]+D[p]@(BP[i]-BP[p])
    return J
def take(src,name,t0=0,t1=None,stay=True):
    c=src.clip(name);t1=src.length(name) if t1 is None else t1;n=max(2,int(round((t1-t0)*HZ))+1);Ds=[];Rt=[];k=BP[0][1]/src.hip;p0=src.rest[1][src.map['Pelvis']]
    for t in np.linspace(t0,t1,n):
        G,P=src.pose(c,t);D=np.zeros((len(BONES),3,3))
        for i,b in enumerate(BONES):
            if b in src.map: m=src.map[b];D[i]=G[m]@src.rest[0][m].T@src.A[b]
            else: D[i]=D[par[i]] if par[i]>=0 else np.eye(3)
        Ds.append(D);Rt.append((P[src.map['Pelvis']]-p0)*k+BP[0]*[0,1,0])
    return [np.array(Ds),np.array(Rt),t1-t0]
def still(c):
    '''Takes out the way the body travels, so that it starts and ends over the same spot.'''
    R=c[1];u=np.linspace(0,1,len(R))[:,None];b=np.array([[1,0,1]]);R=R-(R[:1]*(1-u)+R[-1:]*u)*b;return [c[0],R,c[2]]
def join(*c):
    D=[c[0][0]];R=[c[0][1]];T=c[0][2]
    for d,r,t in c[1:]: D.append(d[1:]);R.append(r[1:]);T+=t
    return [np.concatenate(D),np.concatenate(R),T]
