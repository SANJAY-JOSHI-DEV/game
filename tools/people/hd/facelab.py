"""Only head, neck, eyes and hair, for work on the faces. usage: facelab.py <name> <work dir> <out prefix> <views as in look.py> [size]"""
import sys,make,look
from make import *;from people import body
from see import reset,shot
class Head(Full):
    packparts=()
    def add(s,p,sk=None,rigid=None): p.grp='body';return super().add(p,sk,rigid)
    def __init__(s,D,sex): s.D=D;s.sex=sex;s.k=D.k;s.g={};s.L=[];s.male=sex=='male';v,f,u=compact(D.H.v,D.H.B.f[D.H.body_faces()]);s.skin=Skin([(v,f,D.H.W[u])]);s.all=s.skin;s.packing=False
def pieces(n,W):
    s=SPEC[n];h=body(n);print('missing',h.missing) if h.missing else 0;D=Dress(h,s['sex']);o=Head(D,s['sex']);o.__dict__.update(LOOK[n]);o.spec=s;o.skins();o.L=[p for p in o.L if p.name in('head','chest')];o.eyes();marks(o);o.L[-1].sheet=0;o.L+=[sbox('dummy','trim',(np.array([0,-1.,0]),np.eye(3)),(.02,.02,.02),n=(1,1,1),low=0,high=1)];o.L[-1].follow=o.skin;o.L[-1].grp='body'
    if 'nohair' not in sys.argv: import hair;H=hair.Hair(o);(H.male if o.male else H.female)();H.save(W,n);o.H=H
    return o
if __name__=='__main__':
    n,W,out,v=sys.argv[1:5];make.pieces=pieces;build(n,W,int(sys.argv[5]) if len(sys.argv)>5 else 1024);reset();look.load(n,W)
    if 'nohair' not in sys.argv: look.hair(n,W)
    for i,a in enumerate(v.split(',')): q=[float(x) for x in a.split(':')];shot(f'{out}{i}.png',[0,q[1],0],q[2],az=q[0],size=(720,860),samples=24)
