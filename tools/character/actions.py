"""Tool swings: a hand-keyed tool path, solved with two-bone IK so both hands really hold the shaft."""
import numpy as np
from scipy.spatial.transform import Rotation as R
from scipy.interpolate import PchipInterpolator
from retarget import Clip
nz=lambda v:v/np.maximum(np.linalg.norm(v),1e-9)
def frame(f,a):
    """columns: finger direction, index->pinky, palm normal"""
    f=nz(f);a=nz(a-f*(a@f));return np.stack([f,a,np.cross(f,a)],1)
def aim(rest,to,pole_rest,pole): 
    A=frame(rest,pole_rest);B=frame(to,pole);return B@A.T
class Grip:
    def __init__(s,b,S):
        I=b.bones.index;s.i=I(S+'Hand');h=b.head[s.i];s.f=nz(b.head[I(S+'HandMiddle1')]-h);s.a=nz(b.head[I(S+'HandPinky1')]-b.head[I(S+'HandIndex1')]);s.a=nz(s.a-s.f*(s.a@s.f));n=np.cross(s.f,s.a);s.L=S=='Left';s.n=n if n[1]<0 else -n    # palms face down in the rest pose
        s.reach=np.linalg.norm(b.head[I(S+'HandMiddle1')]-h);s.off=s.f*s.reach*.92+s.n*.034
KEYS=dict(
 # t, right-hand grip point, shaft direction (towards the tool head), hand gap (left hand sits this far down the shaft), hips (x,y,z), body pitch, body yaw, left foot z, right foot z
 axe=dict(gap=.30,feet=(.20,.18,-.13,-.12),keys=[(0,(-.16,1.02,.36),(-.10,.72,.62),.34,(0,-.05,0),8,-8),(.22,(-.30,1.30,.06),(-.52,.62,-.60),.36,(-.05,-.03,-.03),2,-44),(.33,(-.22,1.24,.28),(-.62,.62,.10),.32,(-.02,-.06,.01),8,-22),(.45,(.04,.98,.52),(.10,.10,.97),.16,(.03,-.12,.05),17,16),(.56,(.05,.96,.50),(.14,.08,.96),.16,(.03,-.12,.05),17,17),(.78,(-.06,1.02,.42),(.0,.5,.80),.26,(.01,-.07,.02),11,4)]),
 pick=dict(gap=.34,feet=(.22,.16,-.15,-.10),keys=[(0,(-.12,1.02,.36),(-.05,.80,.58),.36,(0,-.05,0),10,-4),(.24,(-.12,1.62,.10),(-.06,.70,-.70),.34,(0,-.01,-.03),-8,-10),(.35,(-.08,1.50,.34),(-.03,.95,.28),.30,(0,-.07,.02),10,-4),(.45,(-.02,.82,.60),(0,-.42,.90),.18,(0,-.20,.02),40,2),(.57,(-.02,.80,.58),(0,-.40,.91),.18,(0,-.20,.02),40,2),(.80,(-.08,.96,.44),(-.02,.35,.93),.30,(0,-.10,.01),20,0)]),
 spade=dict(gap=-.46,feet=(.24,.14,-.16,-.08),keys=[(0,(-.10,.78,.40),(.10,-.66,.74),-.46,(0,-.08,0),22,-10),(.20,(-.12,.86,.24),(.12,-.72,.68),-.46,(-.02,-.05,-.05),14,-16),(.45,(-.05,.52,.48),(.10,-.88,.46),-.46,(.02,-.22,.05),42,-4),(.55,(-.05,.54,.46),(.10,-.80,.58),-.46,(.02,-.22,.03),42,-4),(.74,(-.02,.86,.46),(.42,-.10,.90),-.46,(.02,-.08,.0),20,20),(.86,(-.06,.82,.44),(.26,-.40,.86),-.46,(.0,-.08,0),21,4)]),
 hammer=dict(gap=None,feet=(.16,.14,-.12,-.09),keys=[(0,(-.20,1.10,.40),(-.05,.90,.42),0,(0,-.03,0),6,-4),(.22,(-.32,1.42,.18),(-.10,.62,-.72),0,(0,-.02,-.01),0,-20),(.34,(-.28,1.40,.34),(-.06,.95,.28),0,(0,-.03,.01),4,-8),(.45,(-.10,1.16,.56),(0,.06,1.0),0,(0,-.05,.03),13,8),(.54,(-.11,1.18,.54),(0,.16,.98),0,(0,-.05,.03),13,7),(.78,(-.17,1.14,.46),(-.03,.62,.78),0,(0,-.04,.01),9,1)]))
def action(b,kind,idle,n=31):
    K=KEYS[kind];I=b.bones.index;ks=K['keys'];t=np.array([k[0] for k in ks]+[1.0]);col=lambda j:PchipInterpolator(np.r_[t[-3:-1]-1,t],np.array([np.atleast_1d(k[j]).astype(float) for k in ks[-2:]+ks+ks[:1]]))
    T=np.linspace(0,1,n);sc=b.head[I('Head')][1]/1.53;grip,shaft,gap,hip,pit,yaw=[col(j)(T) for j in(1,2,3,4,5,6)];RH,LH=Grip(b,'Right'),Grip(b,'Left');c=Clip();c.b=b;c.dt=1/(n-1);c.G=np.zeros((n,len(b.bones),3,3));c.P=np.zeros((n,3));up=np.array([0,1.,0])
    def ik(G,root,mid,end,tgt,pole,J):
        a,m,e=(b.head[I(x)] for x in(root,mid,end));l1,l2=np.linalg.norm(m-a),np.linalg.norm(e-m);p=J[I(root)];d=tgt-p;D=min(np.linalg.norm(d),(l1+l2)*.997);d=nz(d);pole=nz(pole-d*(pole@d));x=(l1*l1-l2*l2+D*D)/(2*D);h=np.sqrt(max(l1*l1-x*x,0));k=p+d*x+pole*h;q=p+d*D
        # keep the limb's own bend plane so skin does not twist
        rp=np.cross(e-a,[0,1.,0]) if 'Arm' in root else np.array([0,0,1.]);rp=np.cross(rp,e-a) if 'Arm' in root else rp;rp=np.array([0,0,-1.]) if 'Arm' in root else rp
        G[I(root)]=aim(m-a,k-p,rp,pole);G[I(mid)]=aim(e-m,q-k,rp,pole);J[I(mid)]=k;J[I(end)]=q
    for f in range(n):
        G=np.tile(np.eye(3),(len(b.bones),1,1));J=b.head.copy();h=hip[f]*[1,1,1]*sc;c.P[f]=b.head[0]+h;Y=lambda a:R.from_euler('y',a,degrees=True).as_matrix();X=lambda a:R.from_euler('x',a,degrees=True).as_matrix();p,y=float(pit[f,0]),float(yaw[f,0])
        G[0]=Y(y*.3)@X(p*.25)
        for bn,q in(('Spine',.5),('Spine1',.75),('Spine2',1.)): G[I(bn)]=Y(y*q)@X(p*q)
        look=nz(np.array([0,min(1.35,grip[f,1])*sc,1.0])-np.array([0,1.5*sc,0]));hp=np.degrees(np.arcsin(-look[1]))*.55
        for bn,q in(('Neck',.5),('Head',1.)): G[I(bn)]=Y(y*(1-q)*.7)@X(p*(1-q)*.6+hp*q)
        for s in('Left','Right'): G[I(s+'Shoulder')]=G[I('Spine2')]@R.from_euler('z',(-4 if s=='Left' else 4),degrees=True).as_matrix()
        J[0]=c.P[f]
        for i,pa in enumerate(b.parent):
            if pa>=0: J[i]=J[pa]+G[pa]@(b.head[i]-b.head[pa])
        for s,x,z,o in(('Left',K['feet'][0]*.62,K['feet'][1],14),('Right',-K['feet'][0]*.62,K['feet'][2],-22)):
            a=b.head[I(s+'Foot')];ft=np.array([x*sc,a[1],z*sc]);k=Y(o)@np.array([0,.02,1.]);ik(G,s+'UpLeg',s+'Leg',s+'Foot',ft,k,J);G[I(s+'Foot')]=Y(o);G[I(s+'ToeBase')]=Y(o)
        S=nz(shaft[f]);g=grip[f]*sc
        for H,s,pt,on in((RH,'Right',g,True),(LH,'Left',g-S*float(gap[f,0])*sc if K['gap'] is not None else None,K['gap'] is not None)):
            sh=J[I(s+'Arm')]
            if not on: # free arm: held low in front for balance
                fr=np.array([.30,.98,.26])*sc;G_f=frame(nz(fr-sh+[-.1,.1,.5]),np.array([.25,-1.,.2]));hand=fr
                G[H.i]=G_f@frame(H.f,H.a).T;ik(G,s+'Arm',s+'ForeArm',s+'Hand',hand,np.array([.5,-.6,-.6]),J);continue
            fd=nz(pt-sh+np.array([0,.02,.12]));a=-S;fd=nz(fd-a*(fd@a))   # the shaft lies exactly in the palm
            Rg=frame(fd,a)@frame(H.f,H.a).T;hand=pt-Rg@H.off;pole=np.array([(-.75 if s=='Right' else .75),-.75,-.25]);ik(G,s+'Arm',s+'ForeArm',s+'Hand',hand,pole,J);G[H.i]=Rg
        for i,nm in enumerate(b.bones):
            if 'Hand' in nm and nm[-1].isdigit(): G[i]=G[b.parent[i]]
        c.G[f]=G
    return c
def grips(b):
    o={}
    for S in('Right','Left'): g=Grip(b,S);o[S]=dict(palm=g.off.tolist(),shaft=(-g.a).tolist(),front=g.f.tolist(),normal=g.n.tolist())
    return o
