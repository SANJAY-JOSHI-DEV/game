"""Preview of a finished hero with Cycles. usage: look.py <name> <work dir> <out prefix> az[:y[:dist[:x]]],..."""
import sys,numpy as np
from see import *
def load(n,W,col=None):
    """Adds the finished hero to the scene; textures are unpacked into the form Blender expects."""
    from PIL import Image
    z=np.load(f'{W}/{n}.npz')
    for i in(0,1):
        m=z['sheet']==i;me=bpy.data.meshes.new(f'{n}{i}');u_,f=np.unique(z['f'][m],return_inverse=True);f=f.reshape(-1,3);me.from_pydata(B(z['v'][u_]).tolist(),[],f.tolist());me.update();l=me.uv_layers.new(name='uv');l.data.foreach_set('uv',z['uv'][m].reshape(-1).astype(np.float32));me.shade_smooth();me.normals_split_custom_set_from_vertices(B(z['n'][u_]).tolist());o=bpy.data.objects.new(me.name,me);(col or bpy.context.scene.collection).objects.link(o)
        c=np.asarray(Image.open(f'{W}/{n}_c{i}.png'),np.float32)/255;q=np.asarray(Image.open(f'{W}/{n}_n{i}.png'),np.float32)/255;x=q[...,0]*2-1;y=1-q[...,1]*2;nz=np.sqrt(np.clip(1-x*x-y*y,0,1));P=f'{W}/_{n}{i}_'
        Image.fromarray((np.stack([x*.5+.5,y*.5+.5,nz*.5+.5],-1)*255).astype(np.uint8)).save(P+'n.png');Image.fromarray(((.92-q[...,2]*.62)*255).astype(np.uint8)).save(P+'r.png');Image.fromarray((c[...,:3]*(c[...,3:]**.30)*255).astype(np.uint8)).save(P+'c.png')
        k=z['mask'][m];kind=k[:,0]*1+(k[:,1]>.5)*2+(k[:,2]>.5)*3;ks=np.unique(kind).astype(int);me.polygons.foreach_set('material_index',np.searchsorted(ks,kind).astype(np.int32))
        for j in ks:
            mt=bpy.data.materials.new(f'{n}{i}{j}');mt.use_nodes=True;T=mt.node_tree;N=T.nodes;p=N['Principled BSDF'];im=lambda s,cs: (lambda t:(setattr(t,'image',bpy.data.images.load(P+s+'.png',check_existing=True)),setattr(t.image.colorspace_settings,'name',cs),t)[2])(N.new('ShaderNodeTexImage'))
            ci=im('c','sRGB');T.links.new(ci.outputs[0],p.inputs['Base Color']);T.links.new(im('r','Non-Color').outputs[0],p.inputs['Roughness']);nm=N.new('ShaderNodeNormalMap');T.links.new(im('n','Non-Color').outputs[0],nm.inputs['Color']);T.links.new(nm.outputs[0],p.inputs['Normal'])
            if j==1: p.inputs['Subsurface Weight'].default_value=.12;p.inputs['Subsurface Radius'].default_value=(.010,.0035,.002)
            if j==2: p.inputs['Metallic'].default_value=1.
            if j==3: T.links.new(ci.outputs[0],p.inputs['Emission Color']);p.inputs['Emission Strength'].default_value=3.
            me.materials.append(mt)
def hair(n,W,col=None):
    z=np.load(f'{W}/{n}_hair.npz');v=z['v'];me=bpy.data.meshes.new(n+'hair');me.from_pydata(B(v).tolist(),[],np.arange(len(v)).reshape(-1,3).tolist());me.update();l=me.uv_layers.new(name='uv');l.data.foreach_set('uv',z['uv'].ravel().astype(np.float32));me.shade_smooth();me.normals_split_custom_set(B(z['n']).tolist());o=bpy.data.objects.new(me.name,me);(col or bpy.context.scene.collection).objects.link(o);mt=bpy.data.materials.new('hair'+n);mt.use_nodes=True;T=mt.node_tree;p=T.nodes['Principled BSDF'];t=T.nodes.new('ShaderNodeTexImage');t.image=bpy.data.images.load(f'{W}/{n}_h.png');T.links.new(t.outputs[0],p.inputs['Base Color']);T.links.new(t.outputs[1],p.inputs['Alpha']);p.inputs['Roughness'].default_value=.5;p.inputs['Specular IOR Level'].default_value=.2;me.materials.append(mt)
if __name__=='__main__':
    n,W,out,v=sys.argv[1:5];reset();load(n,W);hair(n,W)
    for i,a in enumerate(v.split(',')):
        q=[float(x) for x in a.split(':')];full=len(q)<3;shot(f'{out}{i}.png',[q[3] if len(q)>3 else 0,q[1] if len(q)>1 else .93,0],q[2] if len(q)>2 else 4.6,az=q[0],size=(620,1150) if full else (900,900),samples=24)
