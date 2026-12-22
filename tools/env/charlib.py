"""Assembles a rigged human from MakeHuman CC0 core data (plain text base mesh, morph
targets, rig + weights) without needing the MakeHuman application or the MPFB add-on.
Units: metres, Y up, facing +Z (glTF convention)."""
import gzip, json, os, itertools
import numpy as np

class Base:
    def __init__(s, data):
        s.data = data; V=[];VT=[];F=[];g=None
        for l in open(f'{data}/3dobjs/base.obj'):
            p=l.split()
            if not p: continue
            if p[0]=='v': V.append([float(x) for x in p[1:4]])
            elif p[0]=='vt': VT.append([float(x) for x in p[1:3]])
            elif p[0]=='g': g=p[1]
            elif p[0]=='f': F.append((g,[tuple(int(k)-1 for k in x.split('/')[:2]) for x in p[1:]]))
        s.v=np.array(V);s.vt=np.array(VT);s.faces=F
        s.groups={}
        for g,f in F: s.groups.setdefault(g,set()).update(i for i,_ in f)
    def target(s,path,w):
        if abs(w)<1e-4: return
        p=f'{s.data}/targets/{path}.target.gz'
        with gzip.open(p,'rt') as fh:
            for l in fh:
                if l[0] in '#\n' : continue
                a=l.split()
                if len(a)==4: s.v[int(a[0])]+=w*np.array([float(a[1]),float(a[2]),float(a[3])])
    def macro(s,gender,race,muscle,weight,height=.5,prop=.5,cup=.5,firm=.5):
        """gender 'male'/'female'; adult ('young' = 25y); other sliders 0..1"""
        def seg(x,lo,mid,hi):
            return [(lo,1-2*x),(mid,2*x)] if x<.5 else [(mid,2-2*x),(hi,2*x-1)]
        for r,w in race.items(): s.target(f'macrodetails/{r}-{gender}-young',w)
        M=seg(muscle,'minmuscle','averagemuscle','maxmuscle');W=seg(weight,'minweight','averageweight','maxweight')
        for (m,a),(q,b) in itertools.product(M,W):
            s.target(f'macrodetails/universal-{gender}-young-{m}-{q}',a*b)
            h,hw=('minheight',1-2*height) if height<.5 else ('maxheight',2*height-1)
            s.target(f'macrodetails/height/{gender}-young-{m}-{q}-{h}',a*b*hw)
            h,hw=('uncommonproportions',1-2*prop) if prop<.5 else ('idealproportions',2*prop-1)
            s.target(f'macrodetails/proportions/{gender}-young-{m}-{q}-{h}',a*b*hw)
            if gender=='female':
                for (c,cw),(f,fw) in itertools.product(seg(cup,'mincup','averagecup','maxcup'),seg(firm,'minfirmness','averagefirmness','maxfirmness')):
                    if c=='averagecup' and f=='averagefirmness': continue
                    s.target(f'breast/female-young-{m}-{q}-{c}-{f}',a*b*cw*fw)
    def finish(s):
        body=np.array(sorted(s.groups['body']))
        s.scale=.1; s.off=np.array([0,-s.v[body][:,1].min(),0]); 
        s.m=(s.v+s.off)*s.scale
    def rig(s,name='mixamo'):
        r=json.load(open(f'{s.data}/rigs/standard/rig.{name}.json'))['bones']
        def pos(e):
            if e['strategy']=='CUBE': return s.m[sorted(s.groups[e['cube_name']])].mean(0)
            if e['strategy']=='MEAN': return s.m[e['vertex_indices']].mean(0)
            if e['strategy']=='VERTEX': return s.m[e['vertex_index']]
            raise ValueError(e['strategy'])
        order=[]
        def add(p):
            for k,b in r.items():
                if (b['parent'] or '')==p: order.append(k);add(k)
        add('')
        s.bones=[k.split(':')[-1] for k in order]
        s.parent=[order.index(r[k]['parent']) if r[k]['parent'] else -1 for k in order]
        s.head=np.array([pos(r[k]['head']) for k in order]);s.tail=np.array([pos(r[k]['tail']) for k in order])
        w=json.load(open(f'{s.data}/rigs/standard/weights.{name}.json'))['weights']
        s.W=np.zeros((len(s.v),len(order)))
        for k,l in w.items():
            if k in order:
                for i,x in l: s.W[i,order.index(k)]=x
        s.W/=np.maximum(s.W.sum(1,keepdims=True),1e-9)

def tri(f): return [(f[0],f[i],f[i+1]) for i in range(1,len(f)-1)]

def corners_to_mesh(P,W,UV,faces):
    """faces: list of polygons of (vi,ti). Splits on uv seams; smooth normals across seams."""
    idx={};pi=[];ti=[];T=[]
    for f in faces:
        c=[]
        for k in f:
            if k not in idx: idx[k]=len(pi);pi.append(k[0]);ti.append(k[1])
            c.append(idx[k])
        T+=tri(c)
    T=np.array(T,np.uint32);pi=np.array(pi);ti=np.array(ti)
    N=np.zeros_like(P);a,b,c=(P[pi[T[:,i]]] for i in range(3));n=np.cross(b-a,c-a)
    for i in range(3): np.add.at(N,pi[T[:,i]],n)
    N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12)
    uv=UV[ti].copy();uv[:,1]=1-uv[:,1]
    return dict(p=P[pi],n=N[pi],uv=uv,w=W[pi],f=T,src=pi)

def body_mesh(b,hidden=(),group='body'):
    hidden=set(hidden)
    fs=[f for g,f in b.faces if g==group and not all(i in hidden for i,_ in f)]
    return corners_to_mesh(b.m,b.W,b.vt,fs)

def read_obj(p):
    V=[];T=[];F=[]
    for l in open(p):
        a=l.split()
        if not a: continue
        if a[0]=='v': V.append([float(x) for x in a[1:4]])
        elif a[0]=='vt': T.append([float(x) for x in a[1:3]])
        elif a[0]=='f': F.append([tuple(int(k)-1 for k in x.split('/')[:2]) for x in a[1:]])
    return np.array(V),np.array(T),F

def smooth_weights(P,W,r,it=3):
    """average weights over spatial neighbours so separately modelled panels (sleeve/yoke) never tear apart"""
    from scipy.spatial import cKDTree
    D=cKDTree(P).sparse_distance_matrix(cKDTree(P),r,output_type='coo_matrix').tocsr();D.data=1-(D.data/r)**2
    D.setdiag(1);S=np.asarray(D.sum(1))
    for _ in range(it): W=(D@W)/S
    # verts sharing a position must share weights
    return W
def fit(b,mhclo,smooth=0):
    """Fits a MakeHuman clothing/hair asset to the morphed body; returns mesh, hidden body verts."""
    sc=np.ones(3);lines=[];hide=set();mode=None;obj=None
    for l in open(mhclo,errors='ignore'):
        a=l.split()
        if not a or a[0][0]=='#': continue
        if a[0] in('x_scale','y_scale','z_scale'):
            k='xyz'.index(a[0][0]);sc[k]=abs(b.v[int(a[1]),k]-b.v[int(a[2]),k])/float(a[3]);continue
        if a[0]=='obj_file': obj=a[1];continue
        if a[0]=='verts': mode='v';continue
        if a[0]=='delete_verts': mode='d';continue
        if mode=='v' and a[0][0].isdigit(): lines.append(a);continue
        if mode=='d' and a[0][0].isdigit():
            i=0
            while i<len(a):
                if i+2<len(a) and a[i+1]=='-': hide.update(range(int(a[i]),int(a[i+2])+1));i+=3
                else: hide.add(int(a[i]));i+=1
    n=len(lines);P=np.zeros((n,3));W=np.zeros((n,b.W.shape[1]))
    for i,a in enumerate(lines):
        if len(a)==1: P[i]=b.v[int(a[0])];W[i]=b.W[int(a[0])]
        else:
            I=[int(x) for x in a[:3]];w=np.array([float(x) for x in a[3:6]]);o=np.array([float(x) for x in a[6:9]]) if len(a)>8 else 0
            P[i]=w@b.v[I]+sc*o;w2=np.clip(w,0,None);W[i]=(w2/max(w2.sum(),1e-9))@b.W[I]
    P=(P+b.off)*b.scale;W/=np.maximum(W.sum(1,keepdims=True),1e-9)
    if smooth: W=smooth_weights(P,W,smooth)
    _,T,F=read_obj(os.path.join(os.path.dirname(mhclo),obj))
    m=corners_to_mesh(P,W,T,F);m['P']=P;return m,hide

class GLB:
    def __init__(s): s.j=dict(asset=dict(version='2.0',generator='Kabza Run tools'),scenes=[dict(nodes=[])],scene=0,nodes=[],meshes=[],accessors=[],bufferViews=[],materials=[],textures=[],images=[],samplers=[dict()],skins=[],animations=[]);s.b=bytearray()
    def view(s,data,target=None):
        while len(s.b)%4: s.b.append(0)
        v=dict(buffer=0,byteOffset=len(s.b),byteLength=len(data));
        if target: v['target']=target
        s.b+=data;s.j['bufferViews'].append(v);return len(s.j['bufferViews'])-1
    def acc(s,a,typ,target=None,mm=False,norm=False):
        a=np.ascontiguousarray(a);ct={'f':5126,'H':5123,'I':5125,'B':5121}[a.dtype.char if a.dtype.char!='L' else 'I']
        d=dict(bufferView=s.view(a.tobytes(),target),componentType=ct,count=len(a) if typ=='SCALAR' else a.shape[0],type=typ)
        if mm: r=a.reshape(len(a),-1);d['min']=r.min(0).tolist();d['max']=r.max(0).tolist()
        if norm: d['normalized']=True
        s.j['accessors'].append(d);return len(s.j['accessors'])-1
    def image(s,path):
        m='image/webp' if path.endswith('webp') else 'image/png' if path.endswith('png') else 'image/jpeg'
        s.j['images'].append(dict(mimeType=m,bufferView=s.view(open(path,'rb').read()),name=os.path.basename(path)))
        t=dict(sampler=0,source=len(s.j['images'])-1)
        if m=='image/webp': t=dict(sampler=0,extensions=dict(EXT_texture_webp=dict(source=t['source'])));s.j['extensionsUsed']=['EXT_texture_webp']
        s.j['textures'].append(t);return len(s.j['textures'])-1
    def mat(s,**k): s.j['materials'].append(k);return len(s.j['materials'])-1
    def skin(s,b):
        base=len(s.j['nodes'])
        for i,n in enumerate(b.bones):
            t=b.head[i]-(b.head[b.parent[i]] if b.parent[i]>=0 else 0)
            s.j['nodes'].append(dict(name=n,translation=t.tolist()))
        for i,p in enumerate(b.parent):
            if p>=0: s.j['nodes'][base+p].setdefault('children',[]).append(base+i)
            else: s.j['scenes'][0]['nodes'].append(base+i)
        ib=np.tile(np.eye(4,dtype=np.float32),(len(b.bones),1,1));ib[:,3,:3]=-b.head
        s.j['skins'].append(dict(joints=[base+i for i in range(len(b.bones))],inverseBindMatrices=s.acc(ib.reshape(-1,16).astype(np.float32),'MAT4')))
        s.bone0=base
    def mesh(s,name,m,mat,skinned=True):
        w=m['w'];o=np.argsort(-w,1)[:,:4];ww=np.take_along_axis(w,o,1);ww/=np.maximum(ww.sum(1,keepdims=True),1e-9);o=np.where(ww>0,o,0)
        q=np.round(ww*255).astype(int);q[:,0]+=255-q.sum(1)
        at=dict(POSITION=s.acc(m['p'].astype(np.float32),'VEC3',34962,True),NORMAL=s.acc(m['n'].astype(np.float32),'VEC3',34962),TEXCOORD_0=s.acc(m['uv'].astype(np.float32),'VEC2',34962),JOINTS_0=s.acc(o.astype(np.uint8),'VEC4',34962),WEIGHTS_0=s.acc(q.astype(np.uint8),'VEC4',34962,norm=True))
        f=m['f'].reshape(-1);f=f.astype(np.uint16) if len(m['p'])<65536 else f.astype(np.uint32)
        s.j['meshes'].append(dict(name=name,primitives=[dict(attributes=at,indices=s.acc(f,'SCALAR',34963),material=mat)]))
        s.j['nodes'].append(dict(name=name,mesh=len(s.j['meshes'])-1,skin=0));s.j['scenes'][0]['nodes'].append(len(s.j['nodes'])-1)
    def anim(s,name,times,rot,root):
        """rot: [frames,bones,4] xyzw local; root: [frames,3] hips translation"""
        t=s.acc(times.astype(np.float32),'SCALAR',mm=True);S=[];C=[]
        for i in range(rot.shape[1]):
            r=rot[:,i]
            if np.abs(r-[0,0,0,1]).max()<1e-4: continue
            S.append(dict(input=t,output=s.acc(r.astype(np.float32),'VEC4')));C.append(dict(sampler=len(S)-1,target=dict(node=s.bone0+i,path='rotation')))
        S.append(dict(input=t,output=s.acc(root.astype(np.float32),'VEC3')));C.append(dict(sampler=len(S)-1,target=dict(node=s.bone0,path='translation')))
        s.j['animations'].append(dict(name=name,samplers=S,channels=C))
    def save(s,path):
        import struct
        while len(s.b)%4: s.b.append(0)
        s.j['buffers']=[dict(byteLength=len(s.b))];s.j={k:v for k,v in s.j.items() if v!=[]}
        j=json.dumps(s.j,separators=(',',':')).encode();j+=b' '*(-len(j)%4)
        open(path,'wb').write(struct.pack('<III',0x46546C67,2,28+len(j)+len(s.b))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(s.b),0x004E4942)+bytes(s.b))

def covered(b,cloth,near=.03,inset=.03):
    """body verts that sit safely under cloth: close to it, and well inside its open hems"""
    from scipy.spatial import cKDTree
    P=cloth['p'];_,w=np.unique(np.round(P,4),axis=0,return_inverse=True);w=w.ravel();f=w[cloth['f']]
    e=np.sort(np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]),1);q,n=np.unique(e,axis=0,return_counts=True)
    rim=np.isin(w,q[n==1]);d,_=cKDTree(P).query(b.m);r,_=cKDTree(P[rim]).query(b.m)
    nk=b.W[:,[b.bones.index('Neck'),b.bones.index('Head')]].sum(1)
    return set(np.nonzero((d<near)&(r>inset)&(nk<.05))[0].tolist())
