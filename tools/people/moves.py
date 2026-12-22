"""Shared movements for one body type: captured clips (Rocketbox, MIT) plus keyed tool swings, driving pose and fist. usage: moves.py <m|f> <canonical Set/Name> <out.glb> <out.json>"""
import sys,json;from rig import *;from glb import Glb;from scipy.spatial.transform import Rotation as Q
import swings;from swings import nz,aim,Grip
S,who,out,meta=sys.argv[1:5];I={n:i for i,n in enumerate(BONES)}
arm=load(sorted(__import__('glob').glob(RB+f'Avatars/{who}/Export/*.fbx'),key=lambda x:'facial' not in x)[0]);B,BP=bind(arm);par=parents(arm)
NAME={'Pelvis':'Hips','Spine':'Spine','Spine1':'Spine1','Spine2':'Spine2','Neck':'Neck','Head':'Head'}
for s,L in(('L','Left'),('R','Right')):
    for a,b in(('Clavicle','Shoulder'),('UpperArm','Arm'),('Forearm','ForeArm'),('Hand','Hand'),('Thigh','UpLeg'),('Calf','Leg'),('Foot','Foot'),('Toe0','ToeBase')): NAME[f'{s} {a}']=L+b
    for i,f in enumerate(('Thumb','Index','Middle','Ring','Pinky')):
        for j,k in enumerate(('','1','2')): NAME[f'{s} Finger{i}{k}']=f'{L}Hand{f}{j+1}'
class Body: bones=[NAME.get(n,n) for n in BONES];head=BP;parent=par
b=Body();clips={};M={}
def add(n,R,P,T,**k): clips[n]=(R,P[:,0],T);M[n]=dict(duration=T,**k)
def take(n,src,gait=False,span=None):
    R,P,T,_=clip(find(f'{S}_{src}'))
    if span: a,e=[int(x*30) for x in span];R,P,T=R[a:e+1],P[a:e+1],(e-a)/30
    d=P[-1,0]-P[0,0];k={}
    if gait:
        v=np.hypot(d[0],d[2])/T;k['speed']=v;t=np.linspace(0,1,len(P));P=P.copy();P[...,0]-=(t*d[0])[:,None]+P[0,0,0];P[...,2]-=(t*d[2])[:,None]+P[0,0,2]
        i=int(np.argmax(P[:-1,I['L Foot'],2]));R=np.concatenate([R[i:-1],R[:i+1]]);P=np.concatenate([P[i:-1],P[:i+1]]);P[...,2]-=P[:-1,0,2].mean()
    else: P=P-P[:1,:1]*[1,0,1]
    add(n,R,P,T,**k)
for n,s in dict(walk='walk_neutral',jog='run_neutral',run='run_fast_01').items(): take(n,s,True)
take('idle','idle_neutral_01');take('look','idle_look_around_01');take('crouch','crouch_idle');take('sit','sit_chair_idle_neutral_01',span=(0,3));take('wave','wave_01');take('cheer','cheer_01',span=(0,6));take('dance','dancing_cool' if S=='m' else 'dancing_neutral',span=(0,14));take('clap','claphands_01',span=(0,4))
# in the air: legs of the sprint in flight, arms a little out
R,P,T=clips['run'];f=int(np.argmax(P[:,1]));add('air',np.stack([R[f],R[f]]),np.stack([BP]*2),.1)
def fk(D,root):
    J=BP.copy();J[0]=root
    for i,p in enumerate(par):
        if p>=0: J[i]=J[p]+D[p]@(BP[i]-BP[p])
    return J
def arm_to(D,J,s,hand,pole,Rh):
    a,m,e=(BP[I[f'{s} {x}']] for x in('UpperArm','Forearm','Hand'));l1,l2=np.linalg.norm(m-a),np.linalg.norm(e-m);p=J[I[f'{s} UpperArm']];d=hand-p;D_=min(np.linalg.norm(d),(l1+l2)*.997);d=nz(d);pole=nz(pole-d*(pole@d));x=(l1*l1-l2*l2+D_*D_)/(2*D_);k=p+d*x+pole*np.sqrt(max(l1*l1-x*x,0));q=p+d*D_
    D[I[f'{s} UpperArm']]=aim(m-a,k-p,np.array([0,0,-1.]),pole);D[I[f'{s} Forearm']]=aim(e-m,q-k,np.array([0,0,-1.]),pole);D[I[f'{s} Hand']]=Rh
def curl(D,s,k=1.):
    H=Grip(b,'Left' if s=='L' else 'Right');h=I[f'{s} Hand']
    for i in range(1,5):
        W=D[h]
        for j,a in(('',62),('1',84),('2',52)): W=W@Q.from_rotvec(nz(np.cross(H.f,H.n))*np.radians(a*k)).as_matrix();D[I[f'{s} Finger{i}{j}']]=W
    W=D[h];t=nz(BP[I[f'{s} Finger01']]-BP[I[f'{s} Finger0']]);g=nz(H.n*.75+H.a*.55+H.f*.35);ax=nz(np.cross(t,g))
    for j,a in(('',26),('1',26),('2',30)): W=W@Q.from_rotvec(ax*np.radians(a*k)).as_matrix();D[I[f'{s} Finger0{j}']]=W
# seated, both hands on a wheel in front of the chest
R0,P0,_=clips['sit'];D=R0[0]@B.transpose(0,2,1);J=fk(D,P0[0])
for s,x in(('R',-.17),('L',.17)):
    H=Grip(b,'Left' if s=='L' else 'Right');tgt=np.array([x,P0[0][1]+.36,P0[0][2]+.47]);fd=nz(np.array([-x*.7,.25,1.]));sh=nz(np.array([x*1.2,1.,-.35]));sh=nz(sh-fd*(sh@fd));Rh=swings.frame(fd,-sh)@swings.frame(H.f,H.a).T;arm_to(D,J,s,tgt-Rh@H.off,np.array([x*3,-1.,-.3]),Rh);curl(D,s,.9)
add('drive',np.stack([D@B]*2),np.stack([fk(D,P0[0])]*2),.1)
for k in('axe','pick','spade','hammer'):
    c=swings.action(b,k,None);G=c.G.copy()
    for i,n in enumerate(BONES):
        if n in('REye','LEye','MJaw'): G[:,i]=G[:,I['Head']]
    for f in range(len(G)): curl(G[f],'R'); k!='hammer' and curl(G[f],'L')
    K=swings.KEYS[k];add(k,G@B,np.stack([fk(G[f],c.P[f]) for f in range(len(G))]),1.,gap=[[q[0],q[3]] for q in K['keys']] if K['gap'] is not None else [[0,0]])
D=np.tile(np.eye(3),(len(BONES),1,1));curl(D,'R');curl(D,'L');add('fist',np.stack([D@B]*2),np.stack([BP]*2),.1)
g=Glb();base=g.bones(BONES,par,B,BP)
for n,(R,P,T) in clips.items():
    t=g.acc(np.linspace(0,T,len(R)).astype(np.float32),'SCALAR',mm=True);sm=[];ch=[]
    def track(node,path,a,typ): sm.append(dict(input=t,output=g.acc(a.astype(np.float32),typ)));ch.append(dict(sampler=len(sm)-1,target=dict(node=base+node,path=path)))
    for i,nm in enumerate(BONES):
        if n=='fist' and 'Finger' not in nm: continue
        L=R[:,i] if par[i]<0 else R[:,par[i]].transpose(0,2,1)@R[:,i];q=Q.from_matrix(L).as_quat()
        for f in range(1,len(q)):
            if q[f]@q[f-1]<0: q[f]*=-1
        track(i,'rotation',q,'VEC4')
    if n not in('fist',): track(0,'translation',P/BP[0][1],'VEC3')      # in hip heights, scaled per person
    g.put('animations',dict(name=n,samplers=sm,channels=ch))
g.save(out);hb=B[I['R Hand']]
M['grip']={s:{k:(B[I[f'{s[0]} Hand']].T@np.array(v)).tolist() for k,v in o.items()} for s,o in swings.grips(b).items()};M['hips']=BP[0][1];json.dump(M,open(meta,'w'));print(S,{k:(round(v['duration'],2),round(v.get('speed',0),2)) for k,v in M.items() if isinstance(v,dict) and 'duration' in v})
