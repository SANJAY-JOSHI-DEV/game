"""Crown shapes of scanned trees: where the leaves of a Poly Haven tree really are. usage: python3 -I crowns.py <folder> <out.npz>"""
import json,sys,os,numpy as np
D,out=sys.argv[1:3];res={}
def mat(n):
    m=np.eye(4)
    if 'matrix' in n: return np.array(n['matrix']).reshape(4,4).T
    s=np.array(n.get('scale',[1,1,1]));x,y,z,w=n.get('rotation',[0,0,0,1]);R=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]]);m[:3,:3]=R*s;m[:3,3]=n.get('translation',[0,0,0]);return m
for name in sorted(os.listdir(D)):
    f=f'{D}/{name}/{name}.gltf'
    if not os.path.exists(f): continue
    j=json.load(open(f));B=np.memmap(f'{D}/{name}/{name}.bin',np.uint8,'r');mats=[m['name'] for m in j['materials']]
    def acc(i):
        a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];o=v.get('byteOffset',0)+a.get('byteOffset',0);s=v.get('byteStride',12);assert a['componentType']==5126
        return np.frombuffer(B[o:o+s*a['count']].tobytes(),np.float32).reshape(-1,s//4)[:,:3]
    leaf={};wood=[]
    for k,n in enumerate(j['nodes']):
        if 'mesh' not in n: continue
        M=mat(n)
        for p in j['meshes'][n['mesh']]['primitives']:
            m=mats[p['material']];v=acc(p['attributes']['POSITION'])@M[:3,:3].T+M[:3,3];q=np.round(v[::max(1,len(v)//4000000)]/.12).astype(np.int32)
            u,c=np.unique(q,axis=0,return_counts=True);print(name,n['name'],m,len(v),'y',v[:,1].min().round(2),v[:,1].max().round(2),'x',v[:,0].min().round(1),v[:,0].max().round(1),flush=True)
            (leaf.setdefault(k,[]) if any(w in m for w in('leaves','twig')) else wood).append(np.c_[u*.12,np.minimum(c,65000)])
    res[name+'_leaf']=np.concatenate([a for l in leaf.values() for a in l]).astype(np.float32) if leaf else np.zeros((0,4));res[name+'_wood']=np.concatenate(wood).astype(np.float32) if wood else np.zeros((0,4))
np.savez_compressed(out,**res);print(os.path.getsize(out)//1024,'KB')
