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
take('idle','idle_neutral_01');take('look','idle_look_around_01');take('sit','sit_chair_idle_neutral_01',span=(0,3));take('wave','wave_01');take('cheer','cheer_01',span=(0,6));take('dance','dancing_cool' if S=='m' else 'dancing_neutral',span=(0,14));take('clap','claphands_01',span=(0,4))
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
# ---- keyed on top of the captured idle and walk: crouching, a jump and picking something up
from scipy.interpolate import PchipInterpolator as Pc
from scipy.spatial.transform import Slerp
rx=lambda a: Q.from_euler('x',a,degrees=True).as_matrix()
BT=B.transpose(0,2,1);hipy=BP[0][1];LEG=np.linalg.norm(BP[I['L Calf']]-BP[I['L Thigh']])+np.linalg.norm(BP[I['L Foot']]-BP[I['L Calf']])
def leg(D,J,s,ankle,Rf,pole=(0,0,1.)):
    a,m,e=(BP[I[f'{s} {x}']] for x in('Thigh','Calf','Foot'));l1,l2=np.linalg.norm(m-a),np.linalg.norm(e-m);p=J[I[f'{s} Thigh']];d=ankle-p;D_=min(np.linalg.norm(d),(l1+l2)*.997);d=nz(d);pole=np.array(pole);pole=nz(pole-d*(pole@d));x=(l1*l1-l2*l2+D_*D_)/(2*D_);k=p+d*x+pole*np.sqrt(max(l1*l1-x*x,0));q=p+d*D_
    D[I[f'{s} Thigh']]=aim(m-a,k-p,np.array([0,0,1.]),pole);D[I[f'{s} Calf']]=aim(e-m,q-k,np.array([0,0,1.]),pole);D[I[f'{s} Foot']]=D[I[f'{s} Toe0']]=Rf
UPPER={n:(.3 if n=='Pelvis' else .6 if n=='Spine' else .85 if n=='Spine1' else .55 if n=='Neck' else .2 if n in('Head','REye','LEye','MJaw') else 1.) for n in BONES if not any(x in n for x in('Thigh','Calf','Foot','Toe'))}
def bow(D,a,arms=.55):
    for n,w in UPPER.items(): D[I[n]]=rx(a*(w if n[:2] not in('L ','R ') or 'Clavicle' in n else arms))@D[I[n]]
def lower(D,root,drop,a,wide=.03):
    """Bends the knees and leans forward; the feet stay where they were."""
    J=fk(D,root);F={s:(J[I[f'{s} Foot']]+[(.0+wide)*(1 if s=='L' else -1),0,0],D[I[f'{s} Foot']].copy()) for s in 'LR'};D=D.copy();bow(D,a);r=root+[0,-drop*hipy,-.10*drop*hipy];J=fk(D,r)
    for s in 'LR': leg(D,J,s,F[s][0],F[s][1],((.22 if s=='L' else -.22),0,1.))
    return D,r
def crouched(n,src,drop,a,step=1):
    R,P,T=clips[src];o=[lower(R[f]@BT,P[f],drop,a) for f in range(0,len(R),step)];add(n,np.stack([d@B for d,_ in o]),np.stack([fk(d,r) for d,r in o]),T,**({'speed':M[src]['speed']} if 'speed' in M[src] else {}))
crouched('sneak','walk',.23,24);crouched('crouch','idle',.31,26,3)
D0=clips['idle'][0][0]@BT;P0i=clips['idle'][1][0]
def limb(D,s,sw,out,el):
    x=1 if s=='L' else -1;r=np.radians;u=nz(np.array([x*np.sin(r(out)),-np.cos(r(out))*np.cos(r(sw)),np.cos(r(out))*np.sin(r(sw))]));f=nz(np.array([x*np.sin(r(out))*.45,-np.cos(r(sw+el)),np.sin(r(sw+el))]));pole=nz(-(f-u*(f@u)));a,m,e=(BP[I[f'{s} {q}']] for q in('UpperArm','Forearm','Hand'));back=np.array([0,0,-1.]);D[I[f'{s} UpperArm']]=aim(m-a,u,back,pole);D[I[f'{s} Forearm']]=aim(e-m,f,back,pole);turn(D,s,D[I[f'{s} Forearm']])
def turn(D,s,Rh):
    h=I[f'{s} Hand'];q=Rh@D0[h].T
    for n in BONES:
        if n.startswith(f'{s} Finger'): D[I[n]]=q@D0[I[n]]
    D[h]=Rh
#      t    root  pitch  left leg (stretch, forward, toe) right leg            arms: swing out elbow (left, right)
K=[(0.,  -.17,  26,  (.80,10,0),     (.80,-8,18),    (-42,14,38), (-38,14,38)),
   (.13,  .00,   6,  (.985,-7,48),   (.95,10,40),    (62,18,62),  (34,20,66)),
   (.50,  .00,  12,  (.74,34,12),    (.82,-24,52),   (38,38,56),  (20,42,58)),
   (.82,  .00,  10,  (.93,15,-6),    (.93,-4,16),    (22,44,34),  (18,46,34)),
   (1.,  -.20,  30,  (.77,14,0),     (.77,2,0),      (4,26,42),   (0,26,42))]
tk=[k[0] for k in K];c=lambda f: Pc(tk,np.array([np.atleast_1d(f(k)).astype(float) for k in K]));cs=[c(lambda k,i=i:k[i]) for i in range(1,7)];jr=[];jp=[]
for t in np.linspace(0,1,25):
    drop,pit,l,r,al,ar=[f(t) for f in cs];D=D0.copy();bow(D,pit[0]);root=np.array([0,hipy*(1+drop[0]),0]);J=fk(D,root)
    for s,q in(('L',l),('R',r)): h=J[I[f'{s} Thigh']];an=np.radians(q[1]);leg(D,J,s,h+LEG*q[0]*np.array([(.05 if s=='L' else -.05),-np.cos(an),np.sin(an)]),rx(q[2])@D0[I[f'{s} Foot']])
    limb(D,'L',*al);limb(D,'R',*ar);jr.append(D@B);jp.append(fk(D,root))
add('jump',np.stack(jr),np.stack(jp),1.)
J0=fk(D0,P0i);HR=Grip(b,'Right');HL=Grip(b,'Left');h0={s:J0[I[f'{s} Hand']] for s in 'LR'}
# t, how low, lean, right hand, left hand (None = as in the idle)
K=[(0,0,0,h0['R'],h0['L']),(.16,.16,20,(-.20,.70,.22),(.17,.70,.20)),(.40,.44,46,(-.10,.15,.46),(.20,.47,.30)),(.54,.44,46,(-.09,.14,.46),(.20,.47,.30)),(.74,.12,12,(-.13,.98,.33),(.17,.80,.18)),(.86,.02,4,(-.14,1.02,.26),(h0['L']+[0,.03,.03])),(1,0,0,h0['R'],h0['L'])];tk=[k[0] for k in K];sc=hipy/.92;f=[Pc(tk,np.array([np.atleast_1d(np.asarray(k[i],float)) for k in K])) for i in(1,2,3,4)]
fd=nz(np.array([.18,-.80,.55]));GR=swings.frame(fd,np.array([-.25,.35,.9]))@swings.frame(HR.f,HR.a).T if False else swings.frame(fd,nz(np.array([-.35,.45,.82])))@swings.frame(HR.f,-HR.a).T
rot=lambda ks: Slerp([k[0] for k in ks],Q.from_matrix(np.stack([k[1] for k in ks])));g0=D0[I['R Hand']];hold=swings.frame(nz(np.array([.55,.1,.8])),nz(np.array([-.1,-1,.2])))@swings.frame(HR.f,HR.a).T;SR=rot([(0,g0),(.36,GR),(.56,GR),(.76,hold),(.86,hold),(1,g0)]);l0=D0[I['L Hand']];lk=swings.frame(nz(np.array([-.35,-.55,.75])),nz(np.array([.9,-.2,.3])))@swings.frame(HL.f,HL.a).T;SL=rot([(0,l0),(.36,lk),(.56,lk),(.86,l0),(1,l0)]);jr=[];jp=[]
for t in np.linspace(0,1,31):
    drop,pit,hr,hl=[q(t) for q in f];D,r=lower(D0,P0i,drop[0],pit[0],.02);J=fk(D,r);turn(D,'R',SR(t).as_matrix());turn(D,'L',SL(t).as_matrix());w=np.interp(t,[0,.12,.9,1],[0,1,1,0])
    for s,h,x in(('R',hr,-1),('L',hl,1)): tgt=h*(sc if s=='R' else sc);tgt=tgt*w+h0[s]*(1-w);Rh=D[I[f'{s} Hand']].copy();arm_to(D,J,s,tgt,np.array([x*.55,-.25,-1.]),Rh)
    k=np.interp(t,[0,.34,.50,.80,.92,1],[0,.15,1,1,0,0])
    if k>0:
        E=D.copy();curl(E,'R',.85)
        for i,n in enumerate(BONES):
            if n.startswith('R Finger'): D[i]=Slerp([0,1],Q.from_matrix(np.stack([D[i],E[i]])))(k).as_matrix()
    jr.append(D@B);jp.append(fk(D,r))
add('grab',np.stack(jr),np.stack(jp),1.)
# getting up onto a ledge: reach, push off, pull the chest over the edge, one knee up, stand. The game moves the body and puts the hands on the real edge.
#      t   root  shift pitch left leg (stretch, forward, toe) right leg     hands: half width, height, ahead
K=[(0.,  -.02, .00,   2, (.985,-2,0),   (.985,-2,0),   (.19,1.50,.40)),
   (.16, -.16, .02,  10, (.82,14,8),    (.83,4,16),    (.20,1.55,.41)),
   (.34,  .00, .06,   2, (.96,-12,50),  (.80,22,34),   (.21,1.12,.42)),
   (.52, -.02, .10,  22, (.90,-22,58),  (.58,66,10),   (.23,.62,.42)),
   (.68, -.12, .12,  50, (.78,-30,60),  (.50,58,-4),   (.24,.20,.40)),
   (.84, -.24, .02,  38, (.62,24,14),   (.70,24,-2),   (.24,.34,.46)),
   (1.,   .00, .00,   0, (.985,-2,0),   (.985,2,0),    (.24,.86,.06))]
tk=[k[0] for k in K];cs=[c(lambda k,i=i:k[i]) for i in range(1,7)];jr=[];jp=[];sc=hipy/.92
for t in np.linspace(0,1,31):
    drop,sh,pit,l,r,hd=[f(t) for f in cs];w=np.interp(t,[0,.12,.80,1],[0,1,1,0]);D=D0.copy();bow(D,pit[0],.4);root=np.array([0,P0i[1]*(1-w)+hipy*w+hipy*drop[0],P0i[2]*(1-w)+sh[0]*sc]);J=fk(D,root);F0={s:(J0[I[f'{s} Foot']],D0[I[f'{s} Foot']]) for s in 'LR'}
    for s,q in(('L',l),('R',r)): h=J[I[f'{s} Thigh']];an=np.radians(q[1]);tg=h+LEG*q[0]*np.array([(.05 if s=='L' else -.05),-np.cos(an),np.sin(an)]);u=np.interp(t,[0,.10,.88,1],[0,1,1,0]);leg(D,J,s,tg*u+F0[s][0]*(1-u),rx(q[2]*u)@D0[I[f'{s} Foot']],((.16 if s=='L' else -.16),0,1.))
    for s,x,H in(('L',1,HL),('R',-1,HR)):
        flat=swings.frame(nz(np.array([-x*.12,.12,1.])),np.array([0,-1.,0]))@swings.frame(H.f,H.n).T;Rh=Slerp([0,1],Q.from_matrix(np.stack([D[I[f'{s} Hand']],flat])))(w).as_matrix();turn(D,s,Rh);arm_to(D,J,s,np.array([x*hd[0],hd[1],hd[2]])*sc*w+h0[s]*(1-w),np.array([x*.8,-.5,-.9]),Rh)
    jr.append(D@B);jp.append(fk(D,root))
add('climb',np.stack(jr),np.stack(jp),1.)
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
