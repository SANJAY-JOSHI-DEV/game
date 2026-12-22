"""Preview sheets and menu portraits of finished people, rendered from the arrays make.py leaves in its work folder."""
from base import *
def scene(S,name):
    z=np.load(S+name+'.npz');B=lambda p:np.stack([p[...,0],-p[...,2],p[...,1]],-1)
    def add(p,n,uv,mat):
        m=bpy.data.meshes.new('m');m.from_pydata(B(p).reshape(-1,3).tolist(),[],np.arange(p.shape[0]*3).reshape(-1,3).tolist());l=m.uv_layers.new();l.data.foreach_set('uv',uv.reshape(-1).astype(np.float32));m.normals_split_custom_set(B(n).reshape(-1,3).tolist());m.materials.append(mat);o=bpy.data.objects.new('m',m);bpy.context.scene.collection.objects.link(o)
    def mat(c,n,a=False):
        m=bpy.data.materials.new('x');m.use_nodes=True;t=m.node_tree;b=t.nodes['Principled BSDF'];i=t.nodes.new('ShaderNodeTexImage');i.image=bpy.data.images.load(c);t.links.new(i.outputs[0],b.inputs['Base Color']);b.inputs['Roughness'].default_value=.6
        if a: t.links.new(i.outputs[1],b.inputs['Alpha'])
        if n:
            j=t.nodes.new('ShaderNodeTexImage');j.image=bpy.data.images.load(n);j.image.colorspace_settings.name='Non-Color';sp=t.nodes.new('ShaderNodeSeparateColor');t.links.new(j.outputs[0],sp.inputs[0]);cb=t.nodes.new('ShaderNodeCombineColor');cb.inputs[2].default_value=.95;t.links.new(sp.outputs[0],cb.inputs[0]);t.links.new(sp.outputs[1],cb.inputs[1]);q=t.nodes.new('ShaderNodeNormalMap');t.links.new(cb.outputs[0],q.inputs[1]);t.links.new(q.outputs[0],b.inputs['Normal'])
            mm=t.nodes.new('ShaderNodeMath');mm.operation='MULTIPLY_ADD';mm.inputs[1].default_value=-.62;mm.inputs[2].default_value=.92;t.links.new(sp.outputs[2],mm.inputs[0]);t.links.new(mm.outputs[0],b.inputs['Roughness'])
        return m
    add(z['p'],z['n'],z['uv'],mat(S+name+'_c.png',S+name+'_n.png'))
    if len(z['hp']): add(z['hp'],z['hn'],z['huv'],mat(S+name+'_h.png',None,True))
def show(S,name,out,views):
    scene(S,name);V={'full':((0,0,.93),3.6,25,4,(500,800)),'back':((0,0,.93),3.6,205,6,(500,800)),'top':((0,0,1.45),1.7,20,4,(500,800)),'face':((0,-.02,1.62),.95,25,3,(500,800)),'legs':((0,0,.4),1.7,30,8,(500,800)),'side':((0,0,1.1),2.6,95,4,(500,800))};F=[]
    for v in views: f=f'{S}_{name}_{v}.png';a=V[v];shot(f,a[0],a[1],a[2],a[3],a[4],12,70);F.append(f)
    from PIL import Image
    I=[Image.open(f).convert('RGB') for f in F];im=Image.new('RGB',(sum(i.width for i in I),I[0].height));x=0
    for i in I: im.paste(i,(x,0));x+=i.width
    im.save(out)
def portrait(S,name,out,tint,sex):
    """Head and shoulders for the character menu, on a dark ground tinted with the outfit's colour."""
    from PIL import Image
    scene(S,name);y=1.50 if sex=='m' else 1.42;shot(f'{S}_{name}_card.png',(0,0,y),1.62,24,1,(480,600),64,78,True);i=Image.open(f'{S}_{name}_card.png').convert('RGBA');h,w=600,480;yy,xx=np.mgrid[0:h,0:w];t=np.array([int(tint[k:k+2],16) for k in (1,3,5)],float);g=np.exp(-(((xx/w-.5)/.55)**2+((yy/h-.42)/.5)**2))[...,None];b=np.clip(np.array([17,21,26])*(1-g*.6)+t*g*.6,0,255).astype(np.uint8);im=Image.fromarray(b).convert('RGBA');im.alpha_composite(i);im.convert('RGB').resize((240,300),Image.LANCZOS).save(out,quality=84,method=6)
