import sys,os;sys.path.insert(0,os.path.join(os.path.dirname(__file__),'../character'))
from charlib import GLB
import numpy as np
def write(path,meshes):
    """meshes: {name: dict(p,n,uv,c,f)}; material name = suffix after ':'"""
    g=GLB();mats={}
    for name,m in meshes.items():
        n,mt=name.split(':');
        if mt not in mats: mats[mt]=g.mat(name=mt)
        at=dict(POSITION=g.acc(m['p'].astype(np.float32),'VEC3',34962,True),NORMAL=g.acc(m['n'].astype(np.float32),'VEC3',34962),TEXCOORD_0=g.acc(m['uv'].astype(np.float32),'VEC2',34962))
        c=np.clip(m['c'],0,1);c=np.c_[c,np.ones(len(c))] if c.shape[1]==3 else c;at['COLOR_0']=g.acc(np.round(c*255).astype(np.uint8),'VEC4',34962,norm=True)
        f=np.asarray(m['f']).reshape(-1).astype(np.uint16 if len(m['p'])<65536 else np.uint32)
        g.j['meshes'].append(dict(name=n,primitives=[dict(attributes=at,indices=g.acc(f,'SCALAR',34963),material=mats[mt])]));g.j['nodes'].append(dict(name=n,mesh=len(g.j['meshes'])-1));g.j['scenes'][0]['nodes'].append(len(g.j['nodes'])-1)
        print(name,'tris',len(f)//3)
    g.save(path);print(os.path.getsize(path)//1024,'KB',path)
class MB:
    def __init__(s): s.d=dict(p=[],n=[],uv=[],c=[],f=[]);s.k=0
    def add(s,p,n,uv,c,f):
        s.d['p'].append(np.asarray(p,float));s.d['n'].append(np.asarray(n,float));s.d['uv'].append(np.asarray(uv,float));s.d['c'].append(np.asarray(c,float));s.d['f'].append(np.asarray(f,int).reshape(-1,3)+s.k);s.k+=len(p)
    def out(s): return {k:np.concatenate(v) for k,v in s.d.items()}
