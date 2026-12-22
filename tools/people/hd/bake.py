"""Packs the texture sheets, bakes the high-poly surfaces into tangent-space normals and AO, and paints the materials."""
import bpy,os,ctypes,numpy as np,time
from scipy.ndimage import gaussian_filter,distance_transform_edt
from see import *
from cloth import normals,edges
from garments import unit
_l=ctypes.CDLL(os.environ.get('RASTER_SO','raster.so'));_f=np.ctypeslib.ndpointer(np.float32,flags='C')
def raster(px,at,W,H):
    """px [t,3,2] in texels (y down), at [t,3,k] -> image [H,W,k], triangle index or -1."""
    W=int(W);H=int(H);p=np.ascontiguousarray(px,np.float32);a=np.ascontiguousarray(at,np.float32);k=a.shape[2];o=np.zeros((H,W,k),np.float32);i=np.full((H,W),-1,np.int32)
    _l.raster(p.ctypes.data_as(ctypes.c_void_p),a.ctypes.data_as(ctypes.c_void_p),len(p),k,W,H,o.ctypes.data_as(ctypes.c_void_p),i.ctypes.data_as(ctypes.c_void_p));return o,i
def tris(f): return np.concatenate([f[:,[0,1,2]],f[:,[0,2,3]]])
def tric(c): return np.concatenate([c[:,[0,1,2]],c[:,[0,2,3]]])
def pack(pieces,margin=.0035):
    """Places the texture islands of all pieces (positions in metres x density) on one square sheet."""
    reset();V=[];F=[];U=[];o=0
    for p in pieces: v=np.zeros((len(p.q),3));v[:,0]=np.arange(len(p.q));v[:,1]=np.arange(len(p.q))**2%7;V.append(p.level(0)[0]);F+= [list(map(int,x+o)) for x in p.f];U.append(p.c[...,:2].reshape(-1,2)*p.dens);o+=len(p.q)
    me=bpy.data.meshes.new('p');me.from_pydata(np.concatenate(V).tolist(),[],F);ob=bpy.data.objects.new('p',me);bpy.context.scene.collection.objects.link(ob);l=me.uv_layers.new(name='uv');l.data.foreach_set('uv',np.concatenate(U).ravel().astype(np.float32));bpy.context.view_layer.objects.active=ob;ob.select_set(True)
    quiet(bpy.ops.object.mode_set,mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.select_all(action='SELECT');bpy.ops.uv.pack_islands(udim_source='CLOSEST_UDIM',rotate=True,rotate_method='AXIS_ALIGNED',scale=True,margin_method='FRACTION',margin=margin,shape_method='CONCAVE');quiet(bpy.ops.object.mode_set,mode='OBJECT')
    l=me.uv_layers['uv'];u=np.zeros(len(me.loops)*2,np.float32);l.data.foreach_get('uv',u);u=u.reshape(-1,4,2);i=0;tot=0
    for p in pieces: p.uv=u[i:i+len(p.f)].copy();i+=len(p.f);q=p.uv;tot+=np.abs((q[:,2,0]-q[:,0,0])*(q[:,3,1]-q[:,1,1])-(q[:,3,0]-q[:,1,0])*(q[:,2,1]-q[:,0,1])).sum()/2
    print('sheet filled %.0f%%'%(tot*100),flush=True)
def vertex_ao(meshes,dist=.22,samples=48):
    """Ambient occlusion of every vertex of all meshes together, with Cycles."""
    reset();obs=[]
    for i,(v,f) in enumerate(meshes): o=obj('m%d'%i,v,f);a=o.data.color_attributes.new('ao','FLOAT_COLOR','POINT');o.data.color_attributes.active_color=a;obs.append(o)
    s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=samples;w=bpy.data.worlds.new('w');s.world=w;w.light_settings.distance=dist;s.render.bake.target='VERTEX_COLORS';bpy.context.view_layer.objects.active=obs[0]
    for o in obs: o.select_set(True)
    quiet(bpy.ops.object.bake,type='AO',target='VERTEX_COLORS');out=[]
    for o in obs: d=o.data.color_attributes['ao'].data;c=np.zeros(len(d)*4,np.float32);d.foreach_get('color',c);out.append(c[::4].copy())
    return out
def fill(a,m):
    """Spreads the painted area outwards so mip levels never pick up empty texels."""
    i=distance_transform_edt(~m,return_distances=False,return_indices=True);return a[tuple(i)]
class Tex:
    """What a painter gets for one piece: images cropped to the piece."""
    pass
def curvature(v,f):
    """How far each point stands out from its surroundings (metres), at two sizes."""
    from cloth import relax
    n=normals(v,f);a=relax(v,f,5,.6);b=relax(a,f,16,.6);return ((v-a)*n).sum(1)*1.4+((a-b)*n).sum(1)
def uvs(p,k):
    c=p.uv.astype(float)
    from surf import splitc
    for _ in range(k): c=splitc(c)
    return c
def bake(p,ao,size,painter,out):
    """Paints piece p into the sheet images `out` = (colour, normal, ao, mask). ao: per vertex of its high level."""
    v,f,c=p.hi;u=uvs(p,p.high);n=normals(v,f);cv=curvature(v,f);p0=p.attr('P0',p.high) if hasattr(p,'attr') else v
    vl,fl,_=p.lo;ul=uvs(p,p.low);nl=normals(vl,fl);px=lambda q: np.stack([q[...,0]*size,(1-q[...,1])*size],-1);a=px(u);lo=np.maximum(np.floor(a.min((0,1))).astype(int)-6,0);hi=np.minimum(np.ceil(a.max((0,1))).astype(int)+6,size);W,H=hi-lo;tf=tris(f);tv=lambda x: x[tf]
    at=np.concatenate([tv(v),tv(n),tv(p0),tv(ao[:,None]),tv(cv[:,None]),tric(c)],-1);I,m=raster(tric(a)-lo,at,W,H);t2=tris(fl);L,ml=raster(tric(px(ul))-lo,nl[t2],W,H);ok=(m>=0)&(ml>=0)
    if ok.sum()<4: return 0
    # tangent frame exactly as the game's shader derives it: u right, v down, scaled by the longer one
    q=vl[t2];w=tric(px(ul))/size;d1=q[:,1]-q[:,0];d2=q[:,2]-q[:,0];s1=w[:,1]-w[:,0];s2=w[:,2]-w[:,0];det=s1[:,0]*s2[:,1]-s2[:,0]*s1[:,1];det=np.where(np.abs(det)<1e-14,1e-14,det);T=(d1*s2[:,1:]-d2*s1[:,1:])/det[:,None];Bt=(d2*s1[:,:1]-d1*s2[:,:1])/det[:,None]
    I=fill(I,m>=0);L=fill(L,ml>=0);ti=fill(ml,ml>=0);N=unit(I[...,3:6]);Nl=unit(L);t=T[ti];b=Bt[ti];t=t-Nl*(t*Nl).sum(-1,keepdims=True);b=b-Nl*(b*Nl).sum(-1,keepdims=True);sc=1/np.sqrt(np.maximum((t*t).sum(-1),(b*b).sum(-1))+1e-20);t*=sc[...,None];b*=sc[...,None];tt=(t*t).sum(-1);bb=(b*b).sum(-1);tb=(t*b).sum(-1);nt=(N*t).sum(-1);nb=(N*b).sum(-1);D=np.maximum(tt*bb-tb*tb,1e-4);x=(nt*bb-nb*tb)/D;y=(nb*tt-nt*tb)/D;z=np.maximum((N*Nl).sum(-1),.15)
    class C: pass
    C=C();C.P=I[...,:3];C.N=N;C.P0=I[...,6:9];C.ao=np.clip(I[...,9],0,1);C.cv=I[...,10];C.u,C.v,C.a,C.b,C.A,C.B=[I[...,11+i] for i in range(6)];C.ex=I[...,17:];C.mask=m>=0;C.p=p
    ar=np.linalg.norm(np.cross(d1,d2),axis=1).sum()/2;ap=np.abs(det).sum()/2*size*size;C.px=float(np.sqrt(ar/ap));r=painter(C)
    hy,hx=np.gradient(r.h);x=x-hx/C.px;y=y-hy/C.px;l=np.sqrt(x*x+y*y+z*z);nm=np.stack([x/l,y/l],-1);cy=slice(lo[1],hi[1]);cx=slice(lo[0],hi[0]);k=m>=0;gl=np.clip((.92-r.r)/.62,0,1)
    out[0][cy,cx][k]=np.clip(r.col,0,1)[k];out[1][cy,cx][k]=np.concatenate([nm*.5+.5,gl[...,None]],-1)[k];out[2][cy,cx][k]=np.clip(C.ao,0,1)[k];out[3][cy,cx][k]=1;return C.px
