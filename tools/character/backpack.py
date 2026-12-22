"""Models + bakes the runner's backpack in Blender (original design). backpack.py <out prefix> <ref dir> <kinds>"""
import bpy,sys,math,numpy as np,os
from mathutils import Vector
out,ref,kinds=sys.argv[1:4]
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def box(n,size,loc,bev,sub=1,taper=0,puff=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.object;o.name=n;o.scale=size;bpy.ops.object.transform_apply(location=False,scale=True)
    m=o.modifiers.new('b','BEVEL');m.width=bev;m.segments=3 if bev>.01 else 1;bpy.ops.object.modifier_apply(modifier='b')
    if sub:
        m=o.modifiers.new('s','SUBSURF');m.levels=sub;m.subdivision_type='SIMPLE';bpy.ops.object.modifier_apply(modifier='s')
    for v in o.data.vertices:
        t=v.co.z/size[2]+.5
        if taper: v.co.x*=1-taper*max(0,t-.3)
        if puff and v.co.y>0: v.co.y+=puff*(1-(2*v.co.x/size[0])**2)*(1-(2*v.co.z/size[2])**2)
    return o
# Blender space: x right, y = away from the back, z up. Origin = centre of the back panel.
MAT={}
def mat(name,col,rough,metal=0,weave=0,emit=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;N=m.node_tree.nodes;L=m.node_tree.links;b=N['Principled BSDF']
    b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
    tc=N.new('ShaderNodeTexCoord');no=N.new('ShaderNodeTexNoise');no.inputs['Scale'].default_value=22;no.inputs['Detail'].default_value=6;L.new(tc.outputs['Object'],no.inputs['Vector'])
    r=N.new('ShaderNodeMapRange');r.inputs['To Min'].default_value=.55;r.inputs['To Max'].default_value=1.4;L.new(no.outputs['Fac'],r.inputs['Value'])
    mx=N.new('ShaderNodeVectorMath');mx.operation='SCALE';mx.inputs[0].default_value=col;L.new(r.outputs['Result'],mx.inputs['Scale']);L.new(mx.outputs['Vector'],b.inputs['Base Color'])
    if weave:
        w1=N.new('ShaderNodeTexWave');w1.inputs['Scale'].default_value=90;w1.bands_direction='X';w2=N.new('ShaderNodeTexWave');w2.inputs['Scale'].default_value=90;w2.bands_direction='Z'
        for w in(w1,w2): L.new(tc.outputs['Object'],w.inputs['Vector'])
        ad=N.new('ShaderNodeMath');L.new(w1.outputs['Fac'],ad.inputs[0]);L.new(w2.outputs['Fac'],ad.inputs[1])
        ad2=N.new('ShaderNodeMath');ad2.operation='MULTIPLY_ADD';L.new(no.outputs['Fac'],ad2.inputs[0]);ad2.inputs[1].default_value=3;L.new(ad.outputs[0],ad2.inputs[2])
        bp=N.new('ShaderNodeBump');bp.inputs['Strength'].default_value=.35;bp.inputs['Distance'].default_value=.002;L.new(ad2.outputs[0],bp.inputs['Height']);L.new(bp.outputs['Normal'],b.inputs['Normal'])
    m['emit']=emit;MAT[name]=m;return m
def bag():
    A=[]
    def add(o,m): o.data.materials.clear();o.data.materials.append(MAT[m]);A.append(o)
    add(box('main',(.285,.12,.43),(0,.062,0),.035,1,.10,.018),'nylon')
    add(box('pocket',(.215,.055,.20),(0,.15,-.085),.022,1,.05,.012),'nylon2')
    add(box('lid',(.262,.135,.075),(0,.075,.205),.028,1,.06,.006),'nylon2')
    add(box('upper',(.17,.03,.09),(0,.145,.085),.012,0),'nylon')
    for s in(-1,1):
        add(box('side',(.045,.085,.19),(s*.152,.062,-.09),.018,0),'nylon2')
        add(box('comp',(.012,.13,.022),(s*.147,.066,.075),.004,0),'web')
        o=box('neon',(.012,.010,.155),(s*.088,.139,.078),.004,0);o.rotation_euler=(0,s*.22,0);add(o,'neon')
        add(box('neon2',(.055,.010,.011),(s*.057,.186,-.155),.003,0),'neon')
        o=box('stp',(.022,.006,.17),(s*.062,.160,.115),.002,0);o.rotation_euler=(.20,0,0);add(o,'web')
        add(box('buckle',(.032,.012,.026),(s*.062,.186,.035),.004,0),'plastic')
    add(box('logo',(.05,.008,.012),(0,.163,.10),.003,0),'neon')
    add(box('zip',(.19,.006,.008),(0,.186,-.005),.002,0),'plastic')
    bpy.ops.mesh.primitive_torus_add(major_radius=.032,minor_radius=.007,major_segments=16,minor_segments=6,location=(0,.03,.245),rotation=(0,math.pi/2,math.pi/2));add(bpy.context.object,'web')
    return A
def straps(z,y0):
    """ribbons laid over the actual jacket surface: over the shoulder, down the chest, under the arm"""
    from mathutils.bvhtree import BVHTree
    P=z['cloth_p'];nm=[str(x) for x in z['bones']];arm=z['w'][:,[i for i,n in enumerate(nm) if 'Arm' in n]].sum(1)>.55;t=BVHTree.FromPolygons([Vector(p) for p in P],[tuple(int(i) for i in f) for f in z['f'] if not arm[f].any()]);H=dict(zip([str(x) for x in z['bones']],z['head']));sh=H['LeftArm'];sp=H['Spine1'];hw=abs(sh[0]);res=[]
    for s in(-1,1):
        x=hw*.60;ty=sh[1];K=[(.62,-140,-.05),(.72,-115,-.01),(.80,-90,.02),(.88,-60,.03),(.95,-25,.0),(1.0,0,-.04),(1.05,0,-.12),(1.12,-0,-.19),(1.25,0,-.24),(1.5,-1,-.28),(1.5,-2,-.30),(1.2,-3,-.32),(.8,-3,-.34)]
        pts=[]
        for i in range(37):
            u=i/36*(len(K)-1);j=min(int(u),len(K)-2);w=u-j;q=[K[j][k]*(1-w)+K[j+1][k]*w for k in range(3)]
            y=ty+q[2]
            if j<5 and K[j][1]<0:                      # over the shoulder: rays towards a point inside the chest
                e=math.radians(q[1]);d=Vector((0,-math.sin(e)*.9 if e<0 else 0,math.cos(e)));o0=Vector((s*x*q[0],ty-.10,0))
            elif i/36*(len(K)-1)<8: d=Vector((0,0,1));o0=Vector((s*x*q[0],y,0))       # straight down the chest
            else:                                       # wrap round the ribs
                k=(i/36*(len(K)-1)-8)/4;e=math.radians(20+k*150);d=Vector((s*math.sin(e),0,math.cos(e)));o0=Vector((s*.03,ty-.24-.10*k,0))
            h=t.ray_cast(o0+d.normalized()*.5,-d.normalized(),.6)
            if h[0]: pts.append((h[0],h[1]))
        c=np.array([p[0] for p in pts]);n=np.array([p[1] for p in pts])
        for _ in range(16): c[1:-1]=(c[:-2]+2*c[1:-1]+c[2:])/4;n[1:-1]=(n[:-2]+2*n[1:-1]+n[2:])/4
        for i in range(len(n)):
            if n[i]@(c[i]-[s*.06,min(c[i][1],ty-.1),0])<0: n[i]=-n[i]
        n/=np.linalg.norm(n,axis=1,keepdims=True);T=np.gradient(c,axis=0);T/=np.linalg.norm(T,axis=1,keepdims=True);B=np.cross(T,n);B/=np.linalg.norm(B,axis=1,keepdims=True);V=[];F=[]
        for i in range(len(c)):
            w=.026 if i<len(c)*.62 else .013
            for a,h in((-w,.004),(-w*.9,.019),(w*.9,.019),(w,.004)): V.append(c[i]+B[i]*a+n[i]*h)
            if i: k=4*i;F+=[(k-4+j,k-4+j+1,k+j+1,k+j) for j in range(3)]
        res.append((V,F))
    return res
def bl2gl(p,o): return np.c_[p[:,0],p[:,2],-p[:,1]]+o     # bag local -> character space (y+ = away from back = -Z)
first=True
for kind in kinds.split(','):
    z=dict(np.load(f'{ref}/{kind}_ref.npz'));z['cloth_p']=z['p'];H=dict(zip([str(x) for x in z['bones']],z['head']));top=H['LeftArm'][1]
    reset();MAT.clear()
    mat('nylon',(.030,.031,.034),.82,0,1);mat('nylon2',(.044,.045,.048),.78,0,1);mat('web',(.02,.02,.022),.7,0,1);mat('plastic',(.012,.012,.013),.35);mat('neon',(.9,.9,.9),.4,0,0,1)
    A=bag();P=z['p'];cy=top-.235;m=(np.abs(P[:,0])<.12)&(np.abs(P[:,1]-cy)<.16);back=np.percentile(P[m][:,2],8);o=np.array([0,cy,back+.012])
    for V,F in straps(z,back):
        me=bpy.data.meshes.new('strap');q=np.array(V)-o;me.from_pydata(np.c_[q[:,0],-q[:,2],q[:,1]].tolist(),[],F);ob=bpy.data.objects.new('strap',me);bpy.context.collection.objects.link(ob);me.materials.append(MAT['web']);A.append(ob);ob['strap']=1
    for a in A: a.select_set(True)
    bpy.context.view_layer.objects.active=A[0];vg=0
    for a in A:
        g=a.vertex_groups.new(name='strap' if a.get('strap') else 'bag');g.add(list(range(len(a.data.vertices))),1,'REPLACE')
    bpy.ops.object.join();ob=bpy.context.object;bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.uv.smart_project(angle_limit=1.15,island_margin=.006) if first else None;bpy.ops.object.mode_set(mode='OBJECT')
    bpy.ops.object.shade_auto_smooth(angle=.8) if hasattr(bpy.ops.object,'shade_auto_smooth') else bpy.ops.object.shade_smooth()
    ul=ob.data.uv_layers.active or ob.data.uv_layers.new()
    if first: UV=[tuple(q.uv) for q in ul.data]
    else:
        for q,u in zip(ul.data,UV,strict=True): q.uv=u
    if first:
        S=bpy.context.scene;S.render.engine='CYCLES';S.cycles.samples=24;S.cycles.device='CPU';R=1024;S.render.bake.margin=8
        def bake(typ,name,noncol=True,**k):
            im=bpy.data.images.new(name,R,R,float_buffer=True);im.colorspace_settings.name='Non-Color'
            for mm in ob.data.materials:
                nt=mm.node_tree;t=nt.nodes.new('ShaderNodeTexImage');t.image=im;nt.nodes.active=t
            bpy.ops.object.bake(type=typ,**k);a=np.array(im.pixels[:]).reshape(R,R,4)[::-1,:,:3];return a
        S.world=bpy.data.worlds.new('w');ao=bake('AO','ao')[...,0];S.cycles.samples=4;alb=bake('DIFFUSE','alb',pass_filter={'COLOR'});nr=bake('NORMAL','nrm');ro=bake('ROUGHNESS','ro')[...,0]
        em=alb.min(-1)>.4;from PIL import Image
        srgb=np.clip(alb,0,1)**(1/2.2);f=lambda a:Image.fromarray((np.clip(a,0,1)*255).astype(np.uint8))
        f(np.dstack([srgb,em.astype(float)])).save(out+'_alb.webp',quality=88,exact=True);f(nr).resize((1024,1024)).save(out+'_n.webp',quality=88);f(np.dstack([ao,ro,np.zeros_like(ro)])).resize((512,512)).save(out+'_orm.webp',quality=82);first=False
        np.save(out+'_uv.npy',0)
    me=ob.data;me.calc_loop_triangles();uv=me.uv_layers.active.data;cn=me.corner_normals;gi=[g.group for v in me.vertices for g in v.groups[:1]];isb=np.array([ob.vertex_groups[g].name=='strap' for g in gi])
    key={};p=[];n=[];t=[];src=[];F=[]
    for lt in me.loop_triangles:
        for li in lt.loops:
            vi=me.loops[li].vertex_index;u=uv[li].uv;nn=cn[li].vector;k=(vi,round(u[0],5),round(u[1],5),round(nn[0],2),round(nn[1],2),round(nn[2],2))
            if k not in key: key[k]=len(p);p.append(me.vertices[vi].co[:]);n.append(nn[:]);t.append((u[0],1-u[1]));src.append(vi)
            F.append(key[k])
    p=bl2gl(np.array(p),o);n=bl2gl(np.array(n),0);src=np.array(src);st=isb[src]
    from scipy.spatial import cKDTree
    names=[str(x) for x in z['bones']];w=np.zeros((len(p),len(names)));d,i=cKDTree(z['p']).query(p[st],k=6);ww=1/(d+1e-3);w[st]=(z['w'][i]*ww[...,None]).sum(1)/ww.sum(1)[:,None]
    w[np.ix_(~st,[names.index('Spine1'),names.index('Spine2')])]=[.45,.55]
    np.savez(f'{out}_{kind}.npz',p=p,n=n,uv=np.array(t),f=np.array(F,np.uint32).reshape(-1,3),w=w,bones=np.array(names));print(kind,'backpack tris',len(F)//3,'verts',len(p))
