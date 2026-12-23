"""Meadow plants for the flora atlas, photographed from the side from Poly Haven scans (CC0).
usage: python3 -I meadow.py <folder with one sub-folder per scan> <flora_a.webp in> <flora_a.webp out> [sheet.png]"""
import bpy,sys,os,math,tempfile,numpy as np
from PIL import Image
D,SRC,OUT=sys.argv[1:4];C=512
def start(w,h):
    bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;S.render.engine='CYCLES';S.cycles.device='CPU';S.cycles.use_denoising=False;S.cycles.samples=20;S.cycles.max_bounces=0;S.cycles.transparent_max_bounces=24;S.view_settings.view_transform='Raw';S.render.film_transparent=True;S.world=bpy.data.worlds.new('w');S.world.use_nodes=False;S.world.color=(0,0,0)
    c=bpy.data.cameras.new('c');c.type='ORTHO';c.ortho_scale=max(w,h);o=bpy.data.objects.new('c',c);o.location=(0,-5,h/2);o.rotation_euler=(math.pi/2,0,0);S.collection.objects.link(o);S.camera=o;S.render.resolution_x=C;S.render.resolution_y=round(C*h/w);return S
def load(a):
    b=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=f'{D}/{a}/{a}_1k.gltf');n=[o for o in bpy.data.objects if o not in b and o.type=='MESH'];m=bpy.data.materials.new(a);m.use_nodes=True;N=m.node_tree.nodes;L=m.node_tree.links;N.clear();out=N.new('ShaderNodeOutputMaterial');mix=N.new('ShaderNodeMixShader');t=N.new('ShaderNodeBsdfTransparent');e=N.new('ShaderNodeEmission')
    i=N.new('ShaderNodeTexImage');i.image=bpy.data.images.load(f'{D}/{a}/textures/{a}_diff_1k.jpg');k=N.new('ShaderNodeTexImage');k.image=bpy.data.images.load(f'{D}/{a}/alpha.png');k.image.colorspace_settings.name='Non-Color';ao=N.new('ShaderNodeAmbientOcclusion');ao.inputs['Distance'].default_value=.05;ao.samples=8;mr=N.new('ShaderNodeMapRange');mr.inputs['To Min'].default_value=.35;mu=N.new('ShaderNodeVectorMath');mu.operation='SCALE'
    L.new(ao.outputs['AO'],mr.inputs['Value']);L.new(i.outputs[0],mu.inputs[0]);L.new(mr.outputs[0],mu.inputs['Scale']);L.new(mu.outputs[0],e.inputs[0]);L.new(k.outputs[0],mix.inputs[0]);L.new(t.outputs[0],mix.inputs[1]);L.new(e.outputs[0],mix.inputs[2]);L.new(mix.outputs[0],out.inputs[0])
    for o in n: o.data.materials.clear();o.data.materials.append(m);o.hide_render=True
    return n
def put(o,x,y,s,yaw):
    q=o.copy();q.hide_render=False;q.location=(x,y,0);q.rotation_mode='XYZ';q.rotation_euler=(0,0,yaw);q.scale=(s,s,s);bpy.context.scene.collection.objects.link(q);return q
def shoot(S):
    f=tempfile.mktemp('.exr');S.render.image_settings.file_format='OPEN_EXR';S.render.image_settings.color_mode='RGBA';S.render.filepath=f;bpy.ops.render.render(write_still=True);i=bpy.data.images.load(f);i.colorspace_settings.name='Non-Color';w,h=i.size;a=np.empty(w*h*4,np.float32);i.pixels.foreach_get(a);os.remove(f);return a.reshape(h,w,4)[::-1]
def cell(w,h,plan,seed):
    """plan = [(scan, how many, size, share of the width used)]"""
    S=start(w,h);q=np.random.default_rng(seed)
    for a,n,s,k in plan:
        M=load(a)
        for i in range(n):
            o=M[i%len(M)];put(o,((i+.5)/n-.5+q.normal()*.06)*w*k,q.uniform(-.12,.12),s*q.uniform(.8,1.15),q.uniform(0,6.28))
    return shoot(S)
def fill(rgb,a):
    from scipy.ndimage import uniform_filter
    m=(a>.5).astype(float);im=rgb*m[...,None]
    for s in(3,7,15,31,63,127):
        w=uniform_filter(m,s);b=np.stack([uniform_filter(im[...,k],s) for k in range(3)],-1)/np.maximum(w,1e-6)[...,None];g=(m<.5)&(w>1e-4);im[g]=b[g];m[g]=1
    return im
PLANS={4:(.62,.52,[('grass_medium_02',8,1.,.66),('flower_heliophila',3,.62,.26)],4),7:(.62,.46,[('grass_medium_02',11,1.,.78),('dandelion_01',6,1.05,.66),('celandine_01',4,1.,.6)],9)}
A=np.asarray(Image.open(SRC).convert('RGBA')).copy()
for k,(w,h,plan,seed) in PLANS.items():
    a=cell(w,h,plan,seed);al=np.clip(a[...,3],0,1);c=a[...,:3]/np.maximum(al,1e-3)[...,None];c=np.clip(fill(c,al),0,1)**(1/2.2);im=Image.fromarray((np.dstack([c,al])*255+.5).astype(np.uint8)).resize((C,C),Image.LANCZOS);r=np.asarray(im).copy();r[:,:2,3]=r[:,-2:,3]=0;r[:3,:,3]=0;y,x=(k//4)*C,(k%4)*C;A[y:y+C,x:x+C]=r;print(k,(al>.5).mean().round(3))
for k,straw in((3,(150,138,92)),(5,(156,134,100))):                          # the old tall grass had burnt black tips
    y,x=(k//4)*C,(k%4)*C;q=A[y:y+C,x:x+C,:3].astype(float);l=q.max(-1,keepdims=True)/255;w=np.clip((.42-l)/.30,0,1);A[y:y+C,x:x+C,:3]=(q*(1-w)+np.array(straw)*w*.8+q*w*.2).astype(np.uint8)
Image.fromarray(A).save(OUT,quality=88,method=4,exact=True)
if len(sys.argv)>4:
    bg=Image.new('RGBA',(A.shape[1],A.shape[0]),(150,160,150,255));bg.alpha_composite(Image.fromarray(A));bg.convert('RGB').save(sys.argv[4])
