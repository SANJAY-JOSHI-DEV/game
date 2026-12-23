"""Fighting movements for one body type, moved over from two free animation libraries onto the game's skeleton.
Sources (both CC0): Quaternius Universal Animation Library 1 and 2 (Standard), KayKit Adventurers character pack (the kick).
usage: fight.py <m|f> <canonical Set/Name> <library 1 glb> <library 2 glb> <kaykit glb> <out.glb> <out.json>"""
import sys,json,struct,glob;from rig import *;from glb import Glb;from scipy.spatial.transform import Rotation as Q,Slerp
from swings import nz,aim,Grip;import swings
S,who,U1,U2,KK,out,meta=sys.argv[1:8];I={n:i for i,n in enumerate(BONES)};HZ=30
arm=load(sorted(glob.glob(RB+f'Avatars/{who}/Export/*.fbx'),key=lambda x:'facial' not in x)[0]);B,BP=bind(arm);par=parents(arm);BT=B.transpose(0,2,1)
import retarget;retarget.setup(BONES,par,B,BP);from retarget import *
clips={};M={}
def add(n,c,**k): clips[n]=c;M[n]=dict(duration=float(c[2]),**k)
A1=Src(U1,DE);A2=Src(U2,UE);K=Src(KK,KY)
for x in(A1,A2,K): fix(x)
print('hips',A1.hip,A2.hip,K.hip,BP[0][1])
add('jab',take(A1,'Punch_Jab'));add('cross',take(A1,'Punch_Cross'));add('hook',still(join(take(A2,'Melee_Hook'),take(A2,'Melee_Hook_Rec'))));add('kick',take(K,'Unarmed_Melee_Attack_Kick'))
add('batA',still(join(take(A2,'Sword_Regular_A'),take(A2,'Sword_Regular_A_Rec'))));add('batB',still(join(take(A2,'Sword_Regular_B'),take(A2,'Sword_Regular_B_Rec'))));add('batIdle',take(A1,'Sword_Idle'))
add('hitChest',take(A1,'Hit_Chest'));add('hitHead',take(A1,'Hit_Head'));add('knock',take(A2,'Hit_Knockback'));add('fall',take(A1,'Death01'));add('rise',take(A2,'LayToIdle'))
add('gunIdle',take(A1,'Pistol_Idle_Loop'));add('gunAim',take(A1,'Pistol_Aim_Neutral'));add('gunFire',take(A1,'Pistol_Shoot'));add('gunLoad',take(A1,'Pistol_Reload'));add('roll',take(A1,'Roll'));add('sprint',take(A1,'Sprint_Loop'))
# a jump in the game's own time: 0 push off, .13 leaving the ground, .5 highest point, .82 reaching down, 1 deepest bend after landing
KEY=[(0,'Jump_Start',.05),(.13,'Jump_Start',.24),(.30,'Jump_Start',.42),(.50,'Jump_Start',.75),(.66,'Jump_Loop',.4),(.82,'Jump_Land',.0),(1.,'Jump_Land',.17)];fr=[take(A1,n,t,t+1/HZ) for _,n,t in KEY];kt=[k[0] for k in KEY];D=np.zeros((25,len(BONES),3,3));R=np.zeros((25,3));tt=np.linspace(0,1,25)
for i in range(len(BONES)): D[:,i]=Slerp(kt,Q.from_matrix(np.stack([f[0][0,i] for f in fr])))(tt).as_matrix()
for c in range(3): R[:,c]=np.interp(tt,kt,[f[1][0,c] for f in fr])
add('leap',[D,R,1.])
q=take(A1,'Punch_Enter',.80,.866);add('guard',q)
# ---- keyed here: a long gun held in both hands (aimed, carried low, loading) on top of the pistol stance, and hands up
def arm_to(D,J,s,hand,pole,Rh):
    a,m,e=(BP[I[f'{s} {x}']] for x in('UpperArm','Forearm','Hand'));l1,l2=np.linalg.norm(m-a),np.linalg.norm(e-m);p=J[I[f'{s} UpperArm']];d=hand-p;D_=min(np.linalg.norm(d),(l1+l2)*.997);d=nz(d);pole=nz(pole-d*(pole@d));x=(l1*l1-l2*l2+D_*D_)/(2*D_);k=p+d*x+pole*np.sqrt(max(l1*l1-x*x,0));q=p+d*D_
    D[I[f'{s} UpperArm']]=aim(m-a,k-p,np.array([0,0,-1.]),pole);D[I[f'{s} Forearm']]=aim(e-m,q-k,np.array([0,0,-1.]),pole);D[I[f'{s} Hand']]=Rh
class Body: head=BP
NAME={'Pelvis':'Hips'}
for s_,L in(('L','Left'),('R','Right')):
    NAME[f'{s_} Hand']=L+'Hand'
    for i,f in enumerate(('Thumb','Index','Middle','Ring','Pinky')):
        for j,k in enumerate(('','1','2')): NAME[f'{s_} Finger{i}{k}']=f'{L}Hand{f}{j+1}'
Body.bones=[NAME.get(n,n) for n in BONES]
def curl(D,s,k):
    H=Grip(Body,'Left' if s=='L' else 'Right');h=I[f'{s} Hand']
    for i in range(1,5):
        W=D[h]
        for j,a in(('',62),('1',84),('2',52)): W=W@Q.from_rotvec(nz(np.cross(H.f,H.n))*np.radians(a*k)).as_matrix();D[I[f'{s} Finger{i}{j}']]=W
    W=D[h];t=nz(BP[I[f'{s} Finger01']]-BP[I[f'{s} Finger0']]);g=nz(H.n*.75+H.a*.55+H.f*.35);ax=nz(np.cross(t,g))
    for j,a in(('',26),('1',26),('2',30)): W=W@Q.from_rotvec(ax*np.radians(a*k)).as_matrix();D[I[f'{s} Finger0{j}']]=W
base=take(A1,'Pistol_Aim_Neutral',0,1/HZ);sh=BP[I['R UpperArm']][1];rx=lambda a:Q.from_euler('x',a,degrees=True).as_matrix();ry=lambda a:Q.from_euler('y',a,degrees=True).as_matrix();idle=take(A1,'Idle_Loop',0,1/HZ)
def long(yaw,pitch,right,left,curlL=.8,twist=-24):
    '''Right hand on the grip and left hand under the barrel, both in metres from the middle of the shoulders; yaw and pitch of the barrel.'''
    D=base[0][0].copy();r=base[1][0].copy()
    for n in BONES:
        if n in('Neck','Head','REye','LEye','MJaw'): D[I[n]]=ry(-10)@D[I['Head']] if n!='Neck' else D[I[n]]
    J=fk(D,r);c=(J[I['R UpperArm']]+J[I['L UpperArm']])/2;Y=ry(yaw)@rx(-pitch)
    for s,h in(('R',right),('L',left)):
        H=Grip(Body,'Left' if s=='L' else 'Right');f,a=((.22,0,1.),(0,-1.,.22)) if s=='R' else ((-.62,.35,.70),(-.62,-.45,-.45));f=nz(Y@np.array(f));a=Y@np.array(a);Rh=swings.frame(f,a)@swings.frame(H.f,H.a).T
        arm_to(D,J,s,c+np.array(h)-Rh@H.off,np.array([-.75 if s=='R' else .55,-1.,-.1]),Rh);curl(D,s,.95 if s=='R' else curlL)
    return D,r
AIM=dict(yaw=0,pitch=0,right=(-.125,-.075,.235),left=(-.085,-.075,.52));LOW=dict(yaw=52,pitch=-34,right=(-.13,-.34,.20),left=(.12,-.42,.37))
def steps(keys,T,n):
    P=[long(**k[1]) for k in keys];kt=[k[0] for k in keys];tt=np.linspace(0,1,n);D=np.stack([Slerp(kt,Q.from_matrix(np.stack([p[0][i] for p in P])))(tt).as_matrix() for i in range(len(BONES))],1);R=np.stack([np.interp(tt,kt,[p[1][c] for p in P]) for c in range(3)],1);return [D,R,T]
add('rifleAim',steps([(0,AIM),(1,AIM)],.1,2));add('rifleLow',steps([(0,LOW),(1,LOW)],.1,2))
TILT=dict(yaw=24,pitch=26,right=(-.14,-.16,.23));add('rifleLoad',steps([(0,AIM),(.16,dict(TILT,left=(-.02,-.10,.44))),(.30,dict(TILT,left=(-.02,-.22,.33),curlL=1.)),(.44,dict(TILT,left=(.14,-.56,.14),curlL=1.)),(.62,dict(TILT,left=(-.02,-.24,.32),curlL=1.)),(.70,dict(TILT,left=(-.02,-.17,.33),curlL=1.)),(.84,dict(TILT,left=(-.02,-.10,.42))),(1,AIM)],2.1,43))
D,r=idle[0][0].copy(),idle[1][0].copy();J=fk(D,r)
for s,x in(('L',1),('R',-1)):
    H=Grip(Body,'Left' if s=='L' else 'Right');Rh=swings.frame(np.array([x*.12,1.,.05]),np.array([-x*1.,.1,-.15]) if False else np.array([x*1.,0,.1]))@swings.frame(H.f,H.a).T;arm_to(D,J,s,J[I[f'{s} UpperArm']]+np.array([x*.17,.34,.10]),np.array([x*1.,-.3,-.2]),Rh);curl(D,s,.12)
add('hands',[np.stack([D]*2),np.stack([r]*2),.1])
if __name__=='__main__' and len(sys.argv)>8: np.savez(sys.argv[8],B=B,BP=BP,par=par,names=BONES,**{n+'_D':c[0] for n,c in clips.items()},**{n+'_R':c[1] for n,c in clips.items()})
g=Glb();base=g.bones(BONES,par,B,BP)
for n,(D,P,T) in clips.items():
    R=D@B;t=g.acc(np.linspace(0,T,len(R)).astype(np.float32),'SCALAR',mm=True);sm=[];ch=[]
    def track(node,path,a,typ): sm.append(dict(input=t,output=g.acc(a.astype(np.float32),typ)));ch.append(dict(sampler=len(sm)-1,target=dict(node=base+node,path=path)))
    for i,nm in enumerate(BONES):
        if nm in('REye','LEye','MJaw'): continue
        L=R[:,i] if par[i]<0 else R[:,par[i]].transpose(0,2,1)@R[:,i];q=Q.from_matrix(L).as_quat()
        for f in range(1,len(q)):
            if q[f]@q[f-1]<0: q[f]*=-1
        track(i,'rotation',q,'VEC4')
    track(0,'translation',P/BP[0][1],'VEC3');g.put('animations',dict(name=n,samplers=sm,channels=ch))
g.save(out);json.dump(M,open(meta,'w'));print(S,{k:round(v['duration'],2) for k,v in M.items()})
