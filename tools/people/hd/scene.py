"""Finished heroes in a real river valley (Poly Haven HDRI, CC0), posed with a frame of the game's own movements.
usage: scene.py <work dir> <glb dir> <moves dir> <hdr> <out.png> <WxH> <samples> <view> <name:clip:time:x:z:turn> ...
view = heading:lens:aim height:distance. The camera stands where the photo was taken, so picture and ground fit without tricks."""
import sys,json,struct,math,numpy as np
from see import *
import look
from mathutils import Matrix
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation as Ro
class Bin:
    def __init__(s,p):
        b=open(p,'rb').read();l=struct.unpack('<I',b[12:16])[0];s.j=json.loads(b[20:20+l]);s.b=b[28+l:]
    def get(s,i):
        a=s.j['accessors'][i];v=s.j['bufferViews'][a['bufferView']];t={5126:np.float32,5121:np.uint8,5123:np.uint16,5125:np.uint32}[a['componentType']];n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']];o=v.get('byteOffset',0)+a.get('byteOffset',0);z=np.dtype(t).itemsize*n;st=v.get('byteStride',z)
        x=np.stack([np.frombuffer(s.b,t,n,o+k*st) for k in range(a['count'])]) if st!=z else np.frombuffer(s.b,t,a['count']*n,o).reshape(-1,n);return x.astype(np.float64)/({np.uint8:255,np.uint16:65535}.get(t,1) if a.get('normalized') else 1)
def pose(n,W,glb,moves,clip,time):
    """Skins the finished meshes on the hero's own bones and saves them as <name>@.npz."""
    h=Bin(f'{glb}/{n}.glb');m=Bin(moves);N=h.j['nodes'];S=h.j['skins'][0];par={c:i for i,o in enumerate(N) for c in o.get('children',[])};rest={i:(np.array(o.get('translation',[0,0,0]),float),np.array(o.get('rotation',[0,0,0,1]),float)) for i,o in enumerate(N)};loc=dict(rest);ix={o['name']:i for i,o in enumerate(N)}
    a=next(q for q in m.j['animations'] if q['name']==clip);mr={o['name']:np.array(o.get('translation',[0,0,0]),float) for o in m.j['nodes']}
    for c in a['channels']:
        nm=m.j['nodes'][c['target']['node']]['name'];q=a['samplers'][c['sampler']];t=m.get(q['input'])[:,0];v=m.get(q['output']);i=ix.get(nm)
        if i is None: continue
        k=int(np.clip(np.searchsorted(t,time),1,len(t)-1));f=np.clip((time-t[k-1])/max(t[k]-t[k-1],1e-6),0,1);x,y=v[k-1],v[k];T,R=loc[i]
        if c['target']['path']=='rotation': y=y*(1 if x@y>0 else -1);r=x*(1-f)+y*f;loc[i]=(T,r/np.linalg.norm(r))
        elif c['target']['path']=='translation': loc[i]=((x*(1-f)+y*f)*rest[i][0][1]/mr[nm][1],R)
    G_={}
    def world(i):
        if i not in G_:
            M=np.eye(4);M[:3,:3]=Ro.from_quat(loc[i][1]).as_matrix();M[:3,3]=loc[i][0];G_[i]=world(par[i])@M if i in par else M
        return G_[i]
    ib=h.get(S['inverseBindMatrices']).reshape(-1,4,4).transpose(0,2,1);J=np.stack([world(j)@ib[k] for k,j in enumerate(S['joints'])]);P=[];M_=[]
    for me in h.j['meshes']:
        for p in me['primitives']: at=p['attributes'];P.append(h.get(at['POSITION']));w=h.get(at['WEIGHTS_0']);j=h.get(at['JOINTS_0']).astype(int);M_.append((J[j]*w[...,None,None]).sum(1)/np.maximum(w.sum(1),1e-9)[:,None,None])
    out={}
    for f,pick in((f'{W}/{n}.npz',slice(0,-1)),(f'{W}/{n}_hair.npz',slice(-1,None))):
        z=dict(np.load(f,allow_pickle=True));X=np.concatenate(P[pick]);D=np.concatenate(M_[pick]);A=D[cKDTree(X).query(z['v'])[1]];z['v']=np.einsum('nij,nj->ni',A[:,:3,:3],z['v'])+A[:,:3,3];z['n']=np.einsum('nij,nj->ni',A[:,:3,:3],z['n']);out[f]=z
    b,g=out.values();low=b['v'][b['f'].ravel()][:,1].min();b['v'][:,1]-=low;g['v'][:,1]-=low;np.savez(f'{W}/{n}@.npz',**b);np.savez(f'{W}/{n}@_hair.npz',**g)
    import shutil
    for q in('c0','c1','n0','n1','h'): shutil.copy(f'{W}/{n}_{q}.png',f'{W}/{n}@_{q}.png')
def light(o,p,t,e,s,c): l=bpy.data.lights.new('l','AREA');l.energy=e;l.size=s;l.color=c;q=bpy.data.objects.new('l',l);q.location=p;q.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler();bpy.context.scene.collection.objects.link(q);return q
if __name__=='__main__':
    W,glb,mv,hdr,out,size,spp,view=sys.argv[1:9];w,h=map(int,size.split('x'));head,lens,aim,dist=map(float,view.split(':'));reset();s=bpy.context.scene;EYE=1.45;seen=[]
    for i,q in enumerate(sys.argv[9:]):
        n,clip,t,x,z,turn=q.split(':');from people import SPEC
        pose(n,W,glb,f"{mv}/moves_{'m' if n=='ranger' else 'f'}.glb",clip,float(t));c=bpy.data.collections.new(n);s.collection.children.link(c);look.load(n+'@',W,c);look.hair(n+'@',W,c);M=Matrix.Translation((float(x),dist-float(z),0))@Matrix.Rotation(math.radians(float(turn)),4,'Z')
        for o in c.objects: o.matrix_world=M
    c=bpy.data.cameras.new('c');c.lens=lens;c.sensor_fit='VERTICAL';c.sensor_height=36;co=bpy.data.objects.new('c',c);s.collection.objects.link(co);co.location=(0,0,EYE);co.rotation_euler=(Vector((0,dist,aim))-co.location).to_track_quat('-Z','Y').to_euler();s.camera=co;c.dof.use_dof=False
    wd=bpy.data.worlds.new('w');s.world=wd;wd.use_nodes=True;T=wd.node_tree;b=T.nodes['Background'];e=T.nodes.new('ShaderNodeTexEnvironment');e.image=bpy.data.images.load(hdr);mp=T.nodes.new('ShaderNodeMapping');tc=T.nodes.new('ShaderNodeTexCoord');mp.inputs['Rotation'].default_value=(0,0,math.radians(head));T.links.new(tc.outputs['Generated'],mp.inputs['Vector']);T.links.new(mp.outputs[0],e.inputs[0]);T.links.new(e.outputs[0],b.inputs[0]);b.inputs[1].default_value=1.
    light(0,(-2.6,dist-3.2,2.6),(0,dist,1.2),150,1.1,(1,.90,.78));light(0,(2.4,dist+2.4,2.6),(0,dist,1.3),150,.8,(1,.86,.68));light(0,(-2.6,dist+2.0,2.2),(0,dist,1.3),45,.8,(.90,.95,1))
    bpy.ops.mesh.primitive_plane_add(size=16,location=(0,dist,0));g=bpy.context.object;g.is_shadow_catcher=True
    r=s.render;r.engine='CYCLES';s.cycles.samples=int(spp);s.cycles.use_denoising=True;s.cycles.denoiser='OPENIMAGEDENOISE';r.resolution_x=w;r.resolution_y=h;s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Punchy';s.view_settings.exposure=.15;r.image_settings.color_mode='RGBA';r.film_transparent=True;r.filepath=out[:-4]+'_fg.png';quiet(bpy.ops.render.render,write_still=True)
    for o in s.objects:
        if o.type=='MESH': o.hide_render=True
    r.film_transparent=False;s.cycles.samples=8;s.cycles.use_denoising=False;r.filepath=out[:-4]+'_bg.png';quiet(bpy.ops.render.render,write_still=True)
    from PIL import Image,ImageFilter
    f=np.asarray(Image.open(out[:-4]+'_fg.png').convert('RGBA'),np.float32)/255;q=Image.open(out[:-4]+'_bg.png').convert('RGB');sh=np.asarray(q,np.float32)/255;far=np.asarray(q.filter(ImageFilter.GaussianBlur(h/520)),np.float32)/255
    py=np.arange(h)[:,None,None]/h;pitch=math.atan2(EYE-aim,dist);ang=pitch+np.arctan((py-.5)*36/lens);gd=np.where(ang>.02,EYE/np.tan(np.maximum(ang,.02)),60);k=np.clip(abs(gd-dist)/3.,0,1);k=np.where(ang>.02,k,1.);bg=sh*(1-k)+far*k;a=f[...,3:];Image.fromarray(((f[...,:3]*a+bg*(1-a)).clip(0,1)*255).astype(np.uint8)).save(out);print('saved',out,flush=True)
