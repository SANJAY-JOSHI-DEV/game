"""Minimal GLB writer for people and their movements."""
import json,struct,numpy as np
from scipy.spatial.transform import Rotation as Q
class Glb:
    def __init__(s): s.j=dict(asset=dict(version='2.0',generator='Kabza Kar tools'),scenes=[dict(nodes=[])],scene=0,nodes=[],accessors=[],bufferViews=[]);s.b=bytearray()
    def put(s,k,v): s.j.setdefault(k,[]).append(v);return len(s.j[k])-1
    def view(s,d,t=None):
        while len(s.b)%4: s.b.append(0)
        v=dict(buffer=0,byteOffset=len(s.b),byteLength=len(d));s.b+=d
        if t: v['target']=t
        return s.put('bufferViews',v)
    def acc(s,a,typ,target=None,mm=False,norm=False):
        a=np.ascontiguousarray(a);ct={'float32':5126,'uint16':5123,'uint32':5125,'uint8':5121}[a.dtype.name];d=dict(bufferView=s.view(a.tobytes(),target),componentType=ct,count=len(a),type=typ)
        if mm: r=a.reshape(len(a),-1);d['min']=r.min(0).tolist();d['max']=r.max(0).tolist()
        if norm: d['normalized']=True
        return s.put('accessors',d)
    def image(s,path): 
        i=s.put('images',dict(mimeType='image/webp',bufferView=s.view(open(path,'rb').read())));s.j['extensionsUsed']=['EXT_texture_webp'];s.j['samplers']=[dict(magFilter=9729,minFilter=9987)]
        return s.put('textures',dict(sampler=0,extensions=dict(EXT_texture_webp=dict(source=i))))
    def bones(s,names,par,R,P):
        base=len(s.j['nodes'])
        for i,n in enumerate(names):
            p=par[i];L=R[p].T@R[i] if p>=0 else R[i];t=R[p].T@(P[i]-P[p]) if p>=0 else P[i]
            s.j['nodes'].append(dict(name=n.replace(' ',''),translation=t.tolist(),rotation=Q.from_matrix(L).as_quat().tolist()))
            if p>=0: s.j['nodes'][base+p].setdefault('children',[]).append(base+i)
            else: s.j['scenes'][0]['nodes'].append(base+i)
        s.base=base;return base
    def save(s,path):
        s.j['buffers']=[dict(byteLength=len(s.b))];j=json.dumps(s.j,separators=(',',':')).encode();j+=b' '*(-len(j)%4);b=bytes(s.b)+b'\0'*(-len(s.b)%4)
        open(path,'wb').write(struct.pack('<III',0x46546C67,2,28+len(j)+len(b))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(b),0x004E4942)+b)
