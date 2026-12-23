"""MakeHuman base mesh, shape targets, skeleton and fitted parts as plain arrays (CC0 data of makehuman-data 1.1.1).
Y up, metres, facing +Z, feet on y = 0. Set MAKEHUMAN to the unpacked data folder."""
import os,json,numpy as np
D=os.environ.get('MAKEHUMAN','/usr/share/makehuman/data')+'/'
_t=None
def target(n):
    global _t
    if _t is None: _t=np.load(D+'targets.npz')
    return _t['targets/%s.index'%n].astype(int),_t['targets/%s.vector'%n].astype(float)*1e-3
class Mesh:
    def __init__(s,f):
        z=np.load(D+f+'.npz',allow_pickle=True);s.v=z['coord'].astype(float);s.uv=z['texco'].astype(float);s.f=z['fvert'].astype(int);s.fuv=z['fuvs'].astype(int);s.g=z['group'].astype(int)
        names=bytes(z['fgstr'].tobytes()).decode();ix=list(z['fgidx']);s.names=[names[a:b] for a,b in zip(ix,ix[1:]+[len(names)])]
BASE=None
def base():
    global BASE
    BASE=BASE or Mesh('3dobjs/base');return BASE
def macro(sex,muscle='max',weight='average',height=0.,prop=.5,age='young',race='caucasian'):
    """Weighted list of targets for an adult body."""
    m=dict(max='maxmuscle',avg='averagemuscle',min='minmuscle')
    ms=muscle if isinstance(muscle,dict) else {muscle:1.}
    o=[(f'macrodetails/{race}-{sex}-{age}',1.)]
    for k,w in ms.items():
        o+=[(f'macrodetails/universal-{sex}-{age}-{m[k]}-{weight}weight',w),(f'macrodetails/proportions/{sex}-{age}-{m[k]}-{weight}weight-idealproportions',prop*w)]
        if height: o.append((f'macrodetails/height/{sex}-{age}-{m[k]}-{weight}weight-{"max" if height>0 else "min"}height',abs(height)*w))
    return o
class Human:
    def __init__(s,targets,height=None,lids=None):
        b=base();s.B=b;v=b.v.copy();s.missing=[]
        for n,w in targets:
            for q in ([n] if '{s}' not in n else [n.replace('{s}',c) for c in 'lr']):
                try: i,d=target(q)
                except KeyError: s.missing.append(q);continue
                v[i]+=d*w
        body=s.body_faces();u=np.unique(b.f[body]);lo=v[u,1].min();h=v[u,1].max()-lo;s.k=(height/h) if height else .1;s.off=lo;s.v=(v-[0,lo,0])*s.k
        sk=json.load(open(D+'rigs/default.mhskel'));s.J={k:s.v[i].mean(0) for k,i in sk['joints'].items()};s.bones=sk['bones'];w=json.load(open(D+'rigs/default_weights.mhw'))['weights'];s.wn=list(w);s.W=np.zeros((len(s.v),len(s.wn)),np.float32)
        for j,n in enumerate(s.wn):
            a=np.array(w[n]);
            if len(a): s.W[a[:,0].astype(int),j]=a[:,1]
        s.W/=np.maximum(s.W.sum(1,keepdims=True),1e-6)
        if lids: s.open(*lids)
    def open(s,up,lo):
        """Turns the lids about the eyeball until their edges stand at the wanted angles."""
        from mathutils.bvhtree import BVHTree
        from mathutils import Vector
        for sd,sg in(('L',1),('R',-1)):
            A=s.W[:,s.wn.index('orbicularis03.'+sd)];B_=s.W[:,s.wn.index('orbicularis04.'+sd)]
            for _ in range(2):
                m=s.fit('eyes/low-poly');e=m.v[m.v[:,0]*sg>0];c=(e.max(0)+e.min(0))/2;t=BVHTree.FromPolygons(s.v.tolist(),s.B.f[s.body_faces()].tolist());a=np.arange(-60,61.);free=np.array([t.ray_cast(Vector(c),Vector((0,np.sin(np.radians(x)),np.cos(np.radians(x)))),.03)[0] is None for x in a]);u0,l0=a[free].max(),a[free].min();el=lambda w:s.v[w>.5,1].mean();U,L_=(A,B_) if el(A)>el(B_) else (B_,A)
                for w,g in((U,up-u0),(L_,lo-l0)): q=-np.radians(g)*np.clip(w*1.25,0,1);d=s.v-c;y=d[:,1]*np.cos(q)-d[:,2]*np.sin(q);z=d[:,1]*np.sin(q)+d[:,2]*np.cos(q);k=w>0;s.v[k,1]=(c[1]+y)[k];s.v[k,2]=(c[2]+z)[k]
    def body_faces(s): return np.nonzero(s.B.g==s.B.names.index('body'))[0]
    def head(s,b): return s.J[s.bones[b]['head']]
    def tail(s,b): return s.J[s.bones[b]['tail']]
    def fit(s,folder,name=None):
        """A MakeHuman part (eyes, teeth, lashes…) moved onto this body."""
        name=name or folder.split('/')[-1];m=Mesh(f'{folder}/{name}');sc=[1.,1.,1.];rows=[];on=False
        for l in open(D+f'{folder}/{name}.mhclo',errors='ignore'):
            q=l.split()
            if not q: continue
            if q[0] in('x_scale','y_scale','z_scale'): i='xyz'.index(q[0][0]);sc[i]=abs(s.v[int(q[1]),i]-s.v[int(q[2]),i])/float(q[3])
            elif q[0]=='verts': on=True
            elif on:
                if q[0].lstrip('-').isdigit(): rows.append(q)
                elif rows: break
        P=np.zeros((len(rows),3))
        for i,q in enumerate(rows):
            if len(q)==1: P[i]=s.v[int(q[0])]
            else: a=[int(x) for x in q[:3]];w=np.array([float(x) for x in q[3:6]]);d=np.array([float(x) for x in q[6:9]]) if len(q)>=9 else np.zeros(3);P[i]=(s.v[a]*w[:,None]).sum(0)+d*sc
        m.v=P;return m
