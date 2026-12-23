"""More movements for one body type: sprint, pulling up onto an edge, eating, picking something up, and shooting with a bow.
Sources (CC0): Quaternius Universal Animation Library 1 and 2 (Standard). The bow is keyed here.
usage: acts.py <moves_x.glb, not compressed> <library 1 glb> <library 2 glb> <out.glb> <out.json>"""
import sys,os,json,numpy as np
sys.path.append(os.path.join(os.path.dirname(os.path.abspath(__file__)),'hd'))
from scipy.spatial.transform import Rotation as Q,Slerp
import importlib.util
from glb import Glb;import retarget as rt;from retarget import *
_s=importlib.util.spec_from_file_location('hdrig',os.path.join(os.path.dirname(os.path.abspath(__file__)),'hd','rig.py'));hd=importlib.util.module_from_spec(_s);_s.loader.exec_module(hd)
MV,U1,U2,out,meta=sys.argv[1:6];full=lambda n:n[0]+' '+n[1:] if n[0] in 'LR' and n not in('LEye','REye') else n
names,par,B,BP=hd.skeleton(MV);names=[full(n) for n in names];setup(names,par,B,BP);from retarget import BONES,I
A1=Src(U1,DE);A2=Src(U2,UE);G0=Src(MV,{n:n.replace(' ','') for n in names});fix(A1);fix(A2);G0.A={n:np.eye(3) for n in names};G0.hip=1.
clips={};M={}
def add(n,c,**k): clips[n]=c;M[n]=dict(duration=float(c[2]),**k);print(n,round(c[2],2),k)
def resample(c,t):
    D,R,T=c;s=np.linspace(0,T,len(D));t=np.clip(t,0,T);return [np.stack([Slerp(s,Q.from_matrix(D[:,i]))(t).as_matrix() for i in range(D.shape[1])],1),np.stack([np.interp(t,s,R[:,k]) for k in range(3)],1),T]
def joints(c): return np.stack([fk(d,r) for d,r in zip(c[0],c[1])])
def early(J): x=J[:,I['L Foot'],2]-J[:,0,2];return int(np.argmax(x))/(len(J)-1)
# ---- sprint: in step with the run of the game, with its real speed over the ground
r=take(A1,'Sprint_Loop');n=len(r[0]);ru=take(G0,'run');ru[1]=np.stack([np.zeros(len(ru[0])),np.ones(len(ru[0])),np.zeros(len(ru[0]))],1);a,b=early(joints(r)),early(joints(ru));T=r[2];p=(np.linspace(0,1,n)+a-b)%1.;r=resample(r,p*T);r[0][-1]=r[0][0];r[1][-1]=r[1][0]
J=joints(r);v=[]
for s in 'LR':
    f=J[:,I[s+' Toe0']];low=f[:,1]<f[:,1].min()+.025;d=np.gradient(f[:,2],T/(n-1));v+=list(-d[low&(d<0)])
add('sprint',r,speed=float(np.percentile(v,70)));print('phase',round(a,2),round(b,2),'hips',BP[0][1])
# ---- climb: the library's own way up a 1 m edge, minus the way the game moves the person (sim.climbing)
def sm(u,a,b): u=np.clip((u-a)/(b-a),0,1);return u*u*(3-2*u)
c=take(A2,'ClimbUp_1m_RM');D,R,T=c;y=R[:,1]-R[0,1];z=R[:,2]-R[0,2];print('climb rise',np.round(y[::4],2),'ahead',np.round(z[::4],2),'T',T)
u0=np.linspace(0,1,31);c=resample(c,u0*T);R=c[1];rise=R[-1,1]-R[0,1];go=R[-1,2]-R[0,2];z0=R[0,2]
c[1]=np.stack([R[:,0]-R[0,0],R[:,1]-rise*sm(u0,.14,.76),R[:,2]-z0-go*sm(u0,.46,.94)],1);c[2]=1.;add('climb',c,rise=float(rise),go=float(go))
q=take(A2,'Farm_Harvest');u=np.linspace(0,1.45,45);c=resample(q,np.interp(u,[0,.50,.72,1.25,1.45],[0,.70,1.20,2.25,2.5]));c[2]=1.45;add('pickup',c)
# ---- keyed: eating from the hand, and a bow
class Body: head=BP
NAME={'Pelvis':'Hips'}
for s_,L in(('L','Left'),('R','Right')):
    NAME[s_+' Hand']=L+'Hand'
    for i,f in enumerate(('Thumb','Index','Middle','Ring','Pinky')):
        for j,k in enumerate(('','1','2')): NAME[f'{s_} Finger{i}{k}']=f'{L}Hand{f}{j+1}'
Body.bones=[NAME.get(n,n) for n in BONES]
def curl(D,s,k,only=(1,2,3,4)):
    H=Grip(Body,'Left' if s=='L' else 'Right');h=I[f'{s} Hand']
    for i in range(1,5):
        W=D[h]
        for j,a in(('',62),('1',84),('2',52)): W=W@Q.from_rotvec(nz(np.cross(H.f,H.n))*np.radians(a*(k if i in only else .1))).as_matrix();D[I[f'{s} Finger{i}{j}']]=W
    W=D[h];t=nz(BP[I[f'{s} Finger01']]-BP[I[f'{s} Finger0']]);g=nz(H.n*.75+H.a*.55+H.f*.35);ax=nz(np.cross(t,g))
    for j,a in(('',26),('1',26),('2',30)): W=W@Q.from_rotvec(ax*np.radians(a*k)).as_matrix();D[I[f'{s} Finger0{j}']]=W
def arm_to(D,J,s,hand,pole,Rh):
    a,m,e=(BP[I[f'{s} {x}']] for x in('UpperArm','Forearm','Hand'));l1,l2=np.linalg.norm(m-a),np.linalg.norm(e-m);p=J[I[f'{s} UpperArm']];d=hand-p;D_=min(np.linalg.norm(d),(l1+l2)*.995);d=nz(d);pole=nz(pole-d*(pole@d));x=(l1*l1-l2*l2+D_*D_)/(2*D_);k=p+d*x+pole*np.sqrt(max(l1*l1-x*x,0));q=p+d*D_
    D[I[f'{s} UpperArm']]=aim(m-a,k-p,np.array([0,0,-1.]),pole);D[I[f'{s} Forearm']]=aim(e-m,q-k,np.array([0,0,-1.]),pole);D[I[f'{s} Hand']]=Rh
ry=lambda a:Q.from_euler('y',a,degrees=True).as_matrix();rx=lambda a:Q.from_euler('x',a,degrees=True).as_matrix();idle=take(A1,'Idle_Loop',0,1/HZ);HEAD=('Neck','Head','REye','LEye','MJaw');LEGS=[I[f'{s} {b}'] for s in 'LR' for b in('Thigh','Calf','Foot','Toe0')]+[0];hands=lambda s:Grip(Body,'Left' if s=='L' else 'Right')
def bent(yaw=0,pitch=0,face=0,nod=0):
    """The idle stance with the back turned and the face kept to the front."""
    D=idle[0][0].copy();r=idle[1][0].copy()
    for i,n in enumerate(BONES):
        if i in LEGS: continue
        f={'Spine':.35,'Spine1':.7}.get(n,1.);D[i]=(ry(yaw*f)@rx(pitch*f) if n not in HEAD else ry(yaw*(.45 if n=='Neck' else 0)+face)@rx(nod))@D[i]
    return D,r
def keyed(keys,T,n):
    """Joint turns between hand-made poses, eased in and out."""
    P=[k[1] for k in keys];kt=[k[0] for k in keys];u=np.linspace(0,1,n);e=u.copy()
    for a,b in zip(kt,kt[1:]): m=(u>=a)&(u<=b);x=(u[m]-a)/(b-a);e[m]=a+(b-a)*x*x*(3-2*x)
    return [np.stack([Slerp(kt,Q.from_matrix(np.stack([p[0][i] for p in P])))(e).as_matrix() for i in range(len(BONES))],1),np.stack([np.interp(e,kt,[p[1][c] for p in P]) for c in range(3)],1),T]
K=BP[I['Head']][1]/1.53;mouth=lambda D,J:J[I['Head']]+D[I['Head']]@(np.array([0,.028,.118])*K)
def eat(at,nod):
    """at: 0 food in front of the chest, 1 at the mouth."""
    D,r=bent(0,3*at,0,nod);J=fk(D,r);m=mouth(D,J);p=m*at+(J[I['Head']]+np.array([-.10,-.34,.30])*K)*(1-at);H=hands('R');f=nz(np.array([.50,.62,-.55])*at+np.array([.45,.35,.80])*(1-at));a=nz(np.array([-.35,-.15,-.75])*0+np.cross(f,nz(np.array([.55,.35,-.75])*at+np.array([.25,.85,-.40])*(1-at))));Rh=swings.frame(f,-a)@swings.frame(H.f,H.a).T;arm_to(D,J,'R',p-Rh@(H.f*H.reach*1.35+H.n*.03),np.array([-.8,-.9,-.1]),Rh);curl(D,'R',.55);return D,r
add('eat',keyed([(0,eat(0,8)),(.17,eat(.98,4)),(.27,eat(.92,-3)),(.42,eat(.25,6)),(.55,eat(.98,4)),(.65,eat(.92,-3)),(.82,eat(.15,3)),(1,eat(0,2))],2.6,54))
def bow(pull,quiver=0,low=0.):
    """Left hand holds the bow, right hand on the string (pull 0 to 1), or at the quiver over the right shoulder. low = carried at the side."""
    y=-52*(1-low);D,r=bent(y,(5 if not low else 0),-4*(1-low),0);J=fk(D,r);c=(J[I['R UpperArm']]+J[I['L UpperArm']])/2;L,R_=hands('L'),hands('R')
    if low:
        for s,H,h,f in(('L',L,np.array([.22,-.44,.22]),np.array([.10,-.80,.62])),('R',R_,np.array([-.25,-.52,.10]),np.array([.05,-1.,.25]))):
            a=nz(np.array([.0,-.62,-.80])) if s=='L' else np.array([.0,-.25,-1.]);Rh=swings.frame(f,a)@swings.frame(H.f,H.a).T;arm_to(D,J,s,c+h*K-Rh@H.off,np.array([.45 if s=='L' else -.45,-.2,-1.]),Rh);curl(D,s,.92 if s=='L' else .35)
        return D,r
    f=nz(np.array([-.30,.18,1.]));Rh=swings.frame(f,np.array([.12,-1.,.10]))@swings.frame(L.f,L.a).T;g=c+np.array([-.005,.085,.62])*K;arm_to(D,J,'L',g-Rh@L.off,np.array([.75,-.65,0]),Rh);curl(D,'L',.92);g=J[I['L UpperArm']]*0+g
    if quiver: h=c+np.array([-.17,.24,-.10])*K;f=nz(np.array([.25,-.35,-1.]));a=np.array([-.95,.0,-.25]);pole=np.array([-.55,.9,.25])
    else: h=c+(np.array([-.012,.085,.44])*(1-pull)+np.array([-.062,.105,.085])*pull)*K;f=nz(np.array([.42,.06,.9]));a=np.array([-.25,-.95,.1]);pole=np.array([-.85,.18,-.45])
    Rh=swings.frame(f,a)@swings.frame(R_.f,R_.a).T;arm_to(D,J,'R',h-Rh@(R_.f*R_.reach*1.25+R_.n*.012),pole,Rh);curl(D,'R',.62,(1,2,3));return D,r
lowp=bow(0,0,1.);ready=bow(0);drawn=bow(1.);late=bow(1.12);q_=bow(0,1)
add('bowLow',keyed([(0,lowp),(1,lowp)],.1,2));add('bowAim',keyed([(0,drawn),(1,drawn)],.1,2));add('bowDraw',keyed([(0,lowp),(.26,q_),(.36,q_),(.58,ready),(.66,ready),(1,drawn)],1.15,35));add('bowShoot',keyed([(0,drawn),(.10,late),(.45,late),(1,ready)],.70,22))
if os.environ.get('LOOK'):
    J=joints(clips[os.environ['LOOK']]);print(np.round(J[::4,[I['Head'],0,I['R Hand'],I['L Hand'],I['L Foot'],I['R Foot']]],2).tolist())
g=Glb();base=g.bones(BONES,par,B,BP)
for n,(D,P,T) in clips.items():
    R=D@B;t=g.acc(np.linspace(0,T,len(R)).astype(np.float32),'SCALAR',mm=True);sm_=[];ch=[]
    def track(node,path,a,typ): sm_.append(dict(input=t,output=g.acc(a.astype(np.float32),typ)));ch.append(dict(sampler=len(sm_)-1,target=dict(node=base+node,path=path)))
    for i,nm in enumerate(BONES):
        if nm in('REye','LEye','MJaw'): continue
        L=R[:,i] if par[i]<0 else R[:,par[i]].transpose(0,2,1)@R[:,i];q=Q.from_matrix(L).as_quat()
        for f in range(1,len(q)):
            if q[f]@q[f-1]<0: q[f]*=-1
        track(i,'rotation',q,'VEC4')
    track(0,'translation',P/BP[0][1],'VEC3');g.put('animations',dict(name=n,samplers=sm_,channels=ch))
g.save(out);json.dump(M,open(meta,'w'))
