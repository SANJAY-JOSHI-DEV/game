"""Leaf cards for tree crowns: thin slices through the crowns of scanned Poly Haven trees (CC0), so real leaves, real gaps.
usage: python3 -I crowncards.py <scans> <leaf_a.webp in> <leaf_n.webp in> <out folder> [sheet.png]
<scans>/<name>/ holds the 1k glTF and alpha.png (the leaf alpha map)."""
import bpy,sys,os,math,tempfile,numpy as np
from mathutils import Vector
from PIL import Image
D,IA,IN,OUT=sys.argv[1:5];C=512
# atlas cell: scan, range of heights, width (m), part to cover. Slices from random sides are laid behind each other until the card is full enough.
PLAN={0:('tree_small_02',(2.7,3.9),.80,.50),1:('tree_small_02',(2.3,3.5),.72,.44),2:('island_tree_02',(2.1,2.9),.68,.44)}
def mat(a,leaf,tex,kind):
    m=bpy.data.materials.new('m');m.use_nodes=True;N=m.node_tree.nodes;L=m.node_tree.links;N.clear();out=N.new('ShaderNodeOutputMaterial');e=N.new('ShaderNodeEmission')
    if kind=='a':
        i=N.new('ShaderNodeTexImage');i.image=bpy.data.images.load(f'{D}/{a}/textures/{tex}_diff_1k.jpg');ao=N.new('ShaderNodeAmbientOcclusion');ao.inputs['Distance'].default_value=.10;ao.samples=6;r=N.new('ShaderNodeMapRange');r.inputs['To Min'].default_value=.30;L.new(ao.outputs['AO'],r.inputs['Value']);s=N.new('ShaderNodeVectorMath');s.operation='SCALE';L.new(i.outputs[0],s.inputs[0]);L.new(r.outputs[0],s.inputs['Scale']);L.new(s.outputs[0],e.inputs[0])
    else:
        g=N.new('ShaderNodeNewGeometry');t=N.new('ShaderNodeVectorTransform');t.vector_type='NORMAL';t.convert_from='WORLD';t.convert_to='CAMERA';L.new(g.outputs['Normal'],t.inputs[0]);s=N.new('ShaderNodeVectorMath');s.operation='MULTIPLY_ADD';s.inputs[1].default_value=(.5,.5,-.5);s.inputs[2].default_value=(.5,.5,.5);L.new(t.outputs[0],s.inputs[0]);L.new(s.outputs[0],e.inputs[0])
    if leaf:
        k=N.new('ShaderNodeTexImage');k.image=bpy.data.images.load(f'{D}/{a}/alpha.png');k.image.colorspace_settings.name='Non-Color';x=N.new('ShaderNodeMixShader');t=N.new('ShaderNodeBsdfTransparent');L.new(k.outputs[0],x.inputs[0]);L.new(t.outputs[0],x.inputs[1]);L.new(e.outputs[0],x.inputs[2]);L.new(x.outputs[0],out.inputs[0])
    else: L.new(e.outputs[0],out.inputs[0])
    return m
def shoot(S):
    f=tempfile.mktemp('.exr');S.render.image_settings.file_format='OPEN_EXR';S.render.image_settings.color_mode='RGBA';S.render.filepath=f;bpy.ops.render.render(write_still=True);i=bpy.data.images.load(f);i.colorspace_settings.name='Non-Color';w,h=i.size;a=np.empty(w*h*4,np.float32);i.pixels.foreach_get(a);os.remove(f);return a.reshape(h,w,4)[::-1]
def fill(rgb,a):
    from scipy.ndimage import uniform_filter
    m=(a>.5).astype(float);im=rgb*m[...,None]
    for s in(3,7,15,31,63,127):
        w=uniform_filter(m,s);b=np.stack([uniform_filter(im[...,k],s) for k in range(3)],-1)/np.maximum(w,1e-6)[...,None];g=(m<.5)&(w>1e-4);im[g]=b[g];m[g]=1
    return im
def smooth(n,seed):
    from scipy.ndimage import zoom
    return zoom(np.random.default_rng(seed).random((n,n)),C/n,order=3)[:C,:C]
A=np.asarray(Image.open(IA).convert('RGBA').resize((C*2,C*2))).copy();B=np.asarray(Image.open(IN).convert('RGB').resize((C*2,C*2))).copy();last=None
for k,(a,hs,w,want) in PLAN.items():
    if a!=last:
        bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;S.render.engine='CYCLES';S.cycles.device='CPU';S.cycles.use_denoising=False;S.cycles.max_bounces=0;S.cycles.transparent_max_bounces=16;S.view_settings.view_transform='Raw';S.render.film_transparent=True;S.render.resolution_x=S.render.resolution_y=C;bpy.ops.import_scene.gltf(filepath=f'{D}/{a}/{a}_1k.gltf');O=[o for o in bpy.data.objects if o.type=='MESH'];slots=[(o,i,s.material.name) for o in O for i,s in enumerate(o.material_slots)];M={}
        for kind in 'an':
            for o,i,n in slots: M[kind,o.name,i]=mat(a,'leaves' in n,n if os.path.exists(f'{D}/{a}/textures/{n}_diff_1k.jpg') else a+'_branch',kind)
        P=[];[P.append((o.matrix_world@v.co)[:]) for o in O for v in list(o.data.vertices)[::40]];P=np.array(P);last=a;c=bpy.data.cameras.new('c');c.type='ORTHO';co=bpy.data.objects.new('c',c);S.collection.objects.link(co);S.camera=co;wood={i for o,i,n in slots if 'leaves' not in n}
        for o in O:                                                                                    # leaves keep their own stems; thick wood looks wrong on a card
            import bmesh;b=bmesh.new();b.from_mesh(o.data);bmesh.ops.delete(b,geom=[f for f in b.faces if f.material_index in wood],context='FACES');b.to_mesh(o.data);b.free()
    q0=np.random.default_rng(40+k);col=np.zeros((C,C,3));nor=np.zeros((C,C,3));al=np.zeros((C,C));n=0;un=lambda v:v[...,:3]/np.maximum(v[...,3],1e-3)[...,None];y,x=np.mgrid[0:C,0:C]/(C-1)*2-1;r=np.maximum(np.hypot(x,y*.96),np.maximum(abs(x),abs(y))*1.02)
    while (al>.5).mean()<want and n<9:
        yaw,h=q0.uniform(0,360),q0.uniform(*hs);d=np.array([math.cos(math.radians(yaw)),math.sin(math.radians(yaw)),.25]);d/=np.linalg.norm(d);mid=np.median(P[np.abs(P[:,2]-h)<.3],0);mid[2]=h;q=P-mid;side=np.linalg.norm(q-np.outer(q@d,d),axis=1);skin=np.percentile((q@d)[side<w*.35],99.5)
        c.ortho_scale=w;co.location=Vector(mid+d*(skin+1));co.rotation_euler=Vector(-d).to_track_quat('-Z','Y').to_euler();c.clip_start=.6;c.clip_end=1.42;im={}
        for kind,spp in(('a',20),('n',8)):
            for o,i,nm in slots: o.material_slots[i].material=M[kind,o.name,i]
            S.cycles.samples=spp;im[kind]=shoot(S)
        b=np.clip(im['a'][...,3],0,1)*np.clip((.97-r+(smooth(22,k*9+n)-.5)*.62)/.03,0,1)*(np.maximum(abs(x),abs(y))<.985);v=((1-al)*b)[...,None];col+=un(im['a'])*v*(.80 if n else 1.);nor+=un(im['n'])*v;al+=(1-al)*b;n+=1
    c3=col/np.maximum(al,1e-3)[...,None];col=np.clip(fill(c3,al),0,1)**(1/2.2);nr=nor/np.maximum(al,1e-3)[...,None];nr=fill(np.where(nr[...,2:]<.5,1-nr,nr),al);Y,X=(k//2)*C,(k%2)*C;A[Y:Y+C,X:X+C]=(np.dstack([col,al])*255+.5).astype(np.uint8);B[Y:Y+C,X:X+C]=(np.clip(nr,0,1)*255+.5).astype(np.uint8);print('cell',k,'covered',(al>.4).mean().round(3),'colour',col[al>.5].mean(0).round(3))
Image.fromarray(A).save(f'{OUT}/leaf_a.webp',quality=88,method=4,exact=True);Image.fromarray(B).save(f'{OUT}/leaf_n.webp',quality=84,method=4)
if len(sys.argv)>5:
    bg=Image.new('RGBA',(C*2,C*2),(190,200,215,255));bg.alpha_composite(Image.fromarray(A));bg.convert('RGB').save(sys.argv[5])
