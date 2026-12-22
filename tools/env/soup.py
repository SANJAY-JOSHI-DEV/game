"""Numpy triangle-soup builders + orthographic Cycles bakes (albedo / normal / height / alpha)."""
import bpy,numpy as np,math
from PIL import Image
rng=np.random.default_rng(7)
class Soup:
    def __init__(s): s.v=[];s.f=[];s.c=[];s.n=0
    def add(s,v,f,c):
        v=np.asarray(v,float);c=np.asarray(c,float);c=np.broadcast_to(c,(len(v),3))
        s.v.append(v);s.f.append(np.asarray(f)+s.n);s.c.append(c);s.n+=len(v)
    def wrap(s,S):
        """replicate over the 8 neighbour tiles -> seamless render"""
        v=np.concatenate(s.v).astype(np.float32);f=np.concatenate(s.f).astype(np.int32);c=np.concatenate(s.c).astype(np.float32);V=[];F=[];C=[];n=0;m=S/2+.07
        for i in(-1,0,1):
            for j in(-1,0,1):
                w=v+np.float32([i*S,j*S,0]);k=(np.abs(w[f][:,:,:2]).min(1)<m).all(1);u,r=np.unique(f[k],return_inverse=True)
                V.append(w[u]);F.append(r.reshape(-1,3)+n);C.append(c[u]);n+=len(u)
        s.v,s.f,s.c,s.n=V,F,C,n
    def mesh(s,name='soup',smooth=True):
        v=np.concatenate(s.v);f=np.concatenate(s.f);c=np.concatenate(s.c);m=bpy.data.meshes.new(name)
        m.vertices.add(len(v));m.vertices.foreach_set('co',v.astype(np.float32).ravel());m.loops.add(len(f)*3);m.loops.foreach_set('vertex_index',f.ravel().astype(np.int32))
        m.polygons.add(len(f));m.polygons.foreach_set('loop_start',np.arange(0,len(f)*3,3,dtype=np.int32));m.update(calc_edges=True)
        if smooth: m.polygons.foreach_set('use_smooth',np.ones(len(f),bool))
        a=m.color_attributes.new('Col','FLOAT_COLOR','POINT');a.data.foreach_set('color',np.c_[c,np.ones(len(c))].astype(np.float32).ravel())
        o=bpy.data.objects.new(name,m);bpy.context.collection.objects.link(o);return o
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;S.render.engine='CYCLES';S.cycles.device='CPU';S.cycles.use_denoising=False;S.view_settings.view_transform='Raw';S.render.film_transparent=True;S.world=bpy.data.worlds.new('w')
    S.cycles.max_bounces=0;S.cycles.transparent_max_bounces=2;return S
def material(rock=None):
    m=bpy.data.materials.new('m');m.use_nodes=True;N=m.node_tree.nodes;L=m.node_tree.links;N.clear();o=N.new('ShaderNodeOutputMaterial');e=N.new('ShaderNodeEmission');L.new(e.outputs[0],o.inputs[0])
    c=N.new('ShaderNodeVertexColor');c.layer_name='Col';g=N.new('ShaderNodeNewGeometry');mm=N.new('ShaderNodeVectorMath');mm.operation='MULTIPLY_ADD';mm.inputs[1].default_value=(.5,.5,.5);mm.inputs[2].default_value=(.5,.5,.5);L.new(g.outputs['Normal'],mm.inputs[0])
    sx=N.new('ShaderNodeSeparateXYZ');L.new(g.outputs['Position'],sx.inputs[0]);mr=N.new('ShaderNodeMapRange');L.new(sx.outputs['Z'],mr.inputs['Value'])
    ao=N.new('ShaderNodeAmbientOcclusion');ao.samples=4
    m['_']=0;return m,e,L,dict(albedo=c.outputs['Color'],normal=mm.outputs[0],height=mr.outputs[0],ao=ao.outputs['AO']),mr,ao
def ortho(size,res,zmin,zmax,ao=.08,passes=('albedo','normal','height','ao'),spp=6,top=6,resy=None):
    S=bpy.context.scene;m,e,L,O,mr,an=material();mr.inputs['From Min'].default_value=zmin;mr.inputs['From Max'].default_value=zmax;an.inputs['Distance'].default_value=ao
    for o in bpy.data.objects:
        if o.type=='MESH': o.data.materials.clear();o.data.materials.append(m)
    c=bpy.data.cameras.new('c');c.type='ORTHO';c.ortho_scale=size;co=bpy.data.objects.new('c',c);co.location=(0,0,top);S.collection.objects.link(co);S.camera=co;S.render.resolution_x=res;S.render.resolution_y=resy or res;out={}
    S.render.image_settings.file_format='OPEN_EXR';S.render.image_settings.color_mode='RGBA';S.render.image_settings.color_depth='16';import tempfile,os
    for p in passes:
        for l in list(e.inputs['Color'].links): L.remove(l)
        L.new(O[p],e.inputs['Color']);S.cycles.samples=spp*(3 if p=='ao' else 1);f=tempfile.mktemp('.exr');S.render.filepath=f;bpy.ops.render.render(write_still=True)
        im=bpy.data.images.load(f);im.colorspace_settings.name='Non-Color';w,h=im.size;a=np.empty(w*h*4,np.float32);im.pixels.foreach_get(a);out[p]=a.reshape(h,w,4)[::-1];bpy.data.images.remove(im);os.remove(f)
    return out
def noise(n,octs,seed,base=4,gain=.5):
    """tileable value-noise fbm n x n"""
    r=np.random.default_rng(seed);o=np.zeros((n,n));a=1;t=0;x=np.arange(n)/n
    for k in range(octs):
        g=base*2**k
        if g>n: break
        G=r.random((g,g));u=x*g;i=u.astype(int);f=u-i;f=f*f*f*(f*(f*6-15)+10);j=(i+1)%g
        A=G[np.ix_(i,i)]*(1-f)+G[np.ix_(i,j)]*f;B=G[np.ix_(j,i)]*(1-f)+G[np.ix_(j,j)]*f;o+=a*(A*(1-f[:,None])+B*f[:,None]);t+=a;a*=gain
    return o/t
def grid(S,n,H,col):
    """displaced tile surface"""
    x=np.linspace(-S/2,S/2,n+1);X,Y=np.meshgrid(x,x);h=np.pad(H,((0,1),(0,1)),mode='wrap');c=np.pad(col,((0,1),(0,1),(0,0)),mode='wrap');v=np.c_[X.ravel(),Y.ravel(),h.ravel()];i=np.arange(n*(n+1)).reshape(n,n+1)[:,:n].ravel();f=np.r_[np.c_[i,i+1,i+n+2],np.c_[i,i+n+2,i+n+1]];return v,f,c.reshape(-1,3)
def blade(p,yaw,L,W,bend,col,tip,seg=4,lean=.5,roll=0):
    t=np.linspace(0,1,seg+1);ang=lean+bend*t;dl=L/seg;r=np.r_[0,np.cumsum(np.sin(ang[1:]))*dl];z=np.r_[0,np.cumsum(np.cos(ang[1:]))*dl];w=W*(1-t**2.2)*.5+W*.02
    d=np.array([math.cos(yaw),math.sin(yaw)]);s=np.array([-d[1],d[0]]);V=[];C=[]
    for i in range(seg+1):
        for k in(-1,1): V.append([p[0]+d[0]*r[i]+s[0]*w[i]*k,p[1]+d[1]*r[i]+s[1]*w[i]*k,p[2]+z[i]+k*w[i]*roll]);C.append(col*(1-t[i])+tip*t[i])
    F=[];
    for i in range(seg): a=2*i;F+=[[a,a+1,a+3],[a,a+3,a+2]]
    return V,F,C
def leaf(p,yaw,L,W,pitch,roll,col,vein,curl=.25,shape=.45,lobes=0):
    """pointed oval leaf with a midrib"""
    n=7;t=np.linspace(0,1,n);w=W*np.sin(np.pi*np.clip(t,0,1)**shape)*.5;w[0]=W*.02;w[-1]=0
    if lobes: w*=1+.28*np.sin(t*np.pi*lobes)
    V=[];C=[]
    for i in range(n):
        z=-curl*L*(t[i]-.3)**2
        for k in(-1,-.5,0,.5,1): V.append([t[i]*L,w[i]*k,z+abs(k)*w[i]*.35]);C.append(vein if k==0 else col*(1-.12*(1-abs(k))))
    F=[]
    for i in range(n-1):
        for k in range(4): a=5*i+k;F+=[[a,a+5,a+6],[a,a+6,a+1]]
    V=np.array(V);cy,sy,cp,sp,cr,sr=math.cos(yaw),math.sin(yaw),math.cos(pitch),math.sin(pitch),math.cos(roll),math.sin(roll)
    R=np.array([[cy,-sy,0],[sy,cy,0],[0,0,1]])@np.array([[cp,0,sp],[0,1,0],[-sp,0,cp]])@np.array([[1,0,0],[0,cr,-sr],[0,sr,cr]])
    return V@R.T+p,F,C
_ico={}
def pebble(p,r,col,seed,sub=2,flat=.6):
    if sub not in _ico:
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub,radius=1);o=bpy.context.object;m=o.data;_ico[sub]=(np.array([v.co[:] for v in m.vertices]),np.array([q.vertices[:] for q in m.polygons]));bpy.data.objects.remove(o)
    v,f=_ico[sub];q=np.random.default_rng(seed);d=np.ones(len(v))
    for k in range(7):                       # facet cuts -> angular stones
        n=q.normal(size=3);n/=np.linalg.norm(n);h=q.uniform(.55,.95);s=v@n;d=np.minimum(d,np.where(s>h,h/np.maximum(s,1e-3),1))
    sc=np.array([q.uniform(.75,1.25),q.uniform(.75,1.25),flat])*r;a=q.uniform(0,6.28);u=v*d[:,None]*sc;u=u@np.array([[math.cos(a),math.sin(a),0],[-math.sin(a),math.cos(a),0],[0,0,1]]);return u+p,f,col*(1+.10*q.normal(size=(len(v),1)))
def srgb(a): return np.clip(a,0,1)**(1/2.2)
def fill(rgb,a):
    from scipy.ndimage import uniform_filter
    im=rgb*(a>.5)[...,None];m=(a>.5).astype(float)
    for s in(3,7,15,31,63,127):
        w=uniform_filter(m,s);b=np.stack([uniform_filter(im[...,k],s) for k in range(3)],-1)/np.maximum(w,1e-6)[...,None];q=(m<.5)&(w>1e-4);im[q]=b[q];m[q]=1
    return im
def save(a,p,size=None,q=88):
    im=Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8));im=im.resize((size,size),Image.LANCZOS) if size else im;im.save(p,quality=q,method=4,exact=True)
