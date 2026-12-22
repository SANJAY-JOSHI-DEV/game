"""Preview renders. usage: look.py <work> <out.png> <az> <el> <dist> <y> [w h]"""
import sys;sys.path.insert(0,'/home/user/game/tools/people/hd')
from see import *
W,out,az,el,dist,y=sys.argv[1],sys.argv[2],*map(float,sys.argv[3:7]);import os;D=np.load(W+'/truck%s.npz'%os.environ.get('LOD','0'));reset();T={}
def mat(c,d):
    k=(tuple(np.round(c,4)),tuple(np.round(d[:3],3)))
    if k not in T:
        c=tuple(c) if d[2]!=1 else (.23,.27,.17);m=simple('m%d'%len(T),c,float(d[0]),float(d[1]));T[k]=m;p=m.node_tree.nodes['Principled BSDF']
        if d[2]==1: p.inputs['Coat Weight'].default_value=1;p.inputs['Coat Roughness'].default_value=.06
        if d[2] in(2,3): p.inputs['Emission Color'].default_value=(*c,1);p.inputs['Emission Strength'].default_value=.25
        if d[2]==8: p.inputs['Transmission Weight'].default_value=0;p.inputs['Alpha'].default_value=.35
    return T[k]
from hard import *
def put(n,t=(0,0,0),R=None,flip=False,sc=(1,1,1)):
    if n+'.v' not in D: return
    v=D[n+'.v']*sc;f=D[n+'.f'];c=D[n+'.c'];d=D[n+'.d']
    if flip: v=v*[-1,1,1];f=f[:,::-1]
    if R is not None: v=v@R.T
    o=obj(n,v+np.array(t),f,smooth=False);ms={};ix=[]
    for a,b in zip(c[f[:,0]],d[f[:,0]]):
        m=mat(a,b)
        if m.name not in ms: ms[m.name]=len(ms);o.data.materials.append(m)
        ix.append(ms[m.name])
    o.data.polygons.foreach_set('material_index',np.array(ix,np.int32));o.data.shade_smooth();o.data.set_sharp_from_angle(angle=.66)
put('body');put('body_glass');St=.35 if len(sys.argv)>9 else 0
for z in(1.33,-1.27):
    for s in(1,-1): put('wheel',(s*.765,.41,z),rot('y',20*(z>0)*(len(sys.argv)>9)),s<0);put('spring',(s*.40,.45,z),sc=(1,.32,1))
    put('axle',(0,.41,z))
put('steer',(-.36,1.10,.255),rot('x',-24)@rot('y',180));g=obj('g',[(-9,0,-9),(9,0,-9),(9,0,9),(-9,0,9)],[(0,3,2,1)]);g.data.materials.append(simple('g',(.18,.17,.15),.9))
w,h=(int(sys.argv[7]),int(sys.argv[8])) if len(sys.argv)>8 else (1200,800)
shot(out,[0,y,0],dist,az=az,el=el,size=(w,h),samples=24,lens=50,world=(.55,.62,.72),key=9.)
