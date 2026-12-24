"""Leaf cards for tree crowns: twigs and whole boughs built in 3D from photographed leaves and needle twigs, seen from above by Cycles.
usage: leafcards.py <photos> <out folder> [sheet.png] [cells, comma separated]
<photos> holds these Poly Haven files (CC0): tree_small_02_leaves_diff.jpg, fir_tree_01_twig_{diff.jpg,alpha.png}, pine_tree_01_twig_{diff.jpg,alpha.png}, all 2k.
Writes leaf_a.webp (colour with shade between the leaves, cut-out) and leaf_n.webp, 4 x 4 cells of 512, base of the twig at the bottom edge:
0,1 oak  2 beech  3 pine | 4 birch  5 spruce  6 ash  7 bare | the same as boughs 2 to 3 times the size, so that a leaf keeps its size further away: 8,9 oak  10 beech  11 pine | 12 birch  13 spruce  14 ash  15 birch"""
import sys,os,numpy as np,bpy
from PIL import Image
PH,OUT=sys.argv[1:3];C=512;TMP=OUT+'/_cell.exr'
un=lambda v:v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
# base -> tip and half width of single leaves in the photograph, in parts of its width
LEAF=[tuple(v/900 for v in l) for l in((165,108,58,65,33),(160,185,32,243,36),(185,300,58,340,36),(155,425,58,455,29),(170,550,42,612,36),(196,672,70,720,36),(163,795,72,830,29),(363,418,220,395,36),(370,520,238,520,36),(380,728,240,712,34),(388,828,260,850,36),(305,290,222,270,29))]
FIR=[(1628,755,1628,82,300),(640,638,640,95,250),(960,1589,1000,819,340),(1635,1700,1600,926,330)];PINE=[(275,900,262,92,190),(1340,960,1915,790,185)]
class Twig:
    def __init__(s,seed): s.q=np.random.default_rng(seed);s.V=[];s.F=[];s.U=[];s.K=[];s.M=[];s.k=0
    def grid(s,P,U,col,mat):
        a,b=P.shape[:2];i=np.arange((a-1)*b).reshape(a-1,b)[:,:-1].ravel()+s.k;s.F.append(np.stack([i,i+1,i+b+1,i+b],1));s.V.append(P.reshape(-1,3));s.U.append(U.reshape(-1,2));s.K.append(np.broadcast_to(col,(a*b,3)));s.M.append(np.full(len(i),mat));s.k+=a*b
    def path(s,p,d,L,n=10,pull=(0,0,0),wob=.05):
        X=[np.array(p,float)];d=un(np.array(d,float))
        for i in range(n): d=un(d+np.array(pull)/n+s.q.normal(size=3)*wob*[1,1,.7]);X.append(X[-1]+d*L/n)
        return np.array(X)
    def stem(s,X,r0,r1,col):
        T=un(np.gradient(X,axis=0));u=un(np.cross(T,[.1,.2,1.]));w=np.cross(T,u);a=np.linspace(0,2*np.pi,6);r=np.linspace(r0,r1,len(X))[:,None,None];P=X[:,None]+r*(np.cos(a)[None,:,None]*u[:,None]+np.sin(a)[None,:,None]*w[:,None]);s.grid(P,np.zeros(P.shape[:2]+(2,)),np.array(col)*s.q.uniform(.8,1.15),0)
    def leaf(s,p,d,up,L,shape,tint=1.):
        """A curved leaf: photographed surface on an outline of its own. shape = (outline, half width)."""
        q=s.q;t,w=shape;d=un(d);up=un(up-d*(up@d));sd=np.cross(d,up);u=np.linspace(-1,1,5);W=(w[:,None]*u)*L*q.uniform(.85,1.1);cu=q.uniform(-.1,.45);fo=q.uniform(.0,.45);wv=q.normal()*.05
        P=p+d*(t[:,None,None]*L)+sd*W[...,None]+up*((-cu*t**2)[:,None]*L+np.abs(W)*fo+(np.sin(t*9+q.random()*6)[:,None]*u*wv*L))[...,None]
        x0,y0,x1,y1,h=LEAF[q.integers(len(LEAF))];a=np.array([x1-x0,y1-y0]);n=un(np.array([-a[1],a[0]]));m=.04+.92*t;ws=np.sin(np.pi*np.clip(m,0,1)**.9)**.75*h*.86;U=np.array([x0,y0])+a*m[:,None,None]+n*(ws[:,None]*u)[...,None];U[...,1]=1-U[...,1]
        k=q.uniform(.72,1.28);hue=q.normal();s.grid(P,U,np.array([1+.13*hue,1+.03*hue,1-.10*hue])*k*tint,1)
    def sprite(s,p,d,up,L,box,mat,tint=1.,bend=.1,wide=1.):
        q=s.q;x0,y0,x1,y1,h=[v/2048 for v in box];d=un(d);up=un(up-d*(up@d));sd=np.cross(d,up);t=np.linspace(0,1,6);u=np.linspace(-1,1,5);a=np.array([x1-x0,y1-y0]);l=np.hypot(*a);n=un(np.array([-a[1],a[0]]));k=L/l
        P=p+d*(t[:,None,None]*L)+sd*(np.ones(6)[:,None]*u*h*k*wide)[...,None]+up*((-bend*t**2)[:,None]*L-np.abs(u)*h*k*.25)[...,None];U=np.array([x0,y0])+a*t[:,None,None]+n*(np.ones(6)[:,None]*u*h)[...,None];U[...,1]=1-U[...,1]
        hue=q.normal();s.grid(P,U,np.array([1+.10*hue,1,1-.08*hue])*q.uniform(.75,1.25)*tint,mat)
def outline(kind):
    if kind=='oak': t=np.linspace(0,1,22);w=.33*np.sin(np.pi*np.clip(t*.93+.06,0,1)**1.35)**.7*(.62+.38*np.abs(np.sin(t*4*np.pi+.2))**.7);w[0]=.01;return t,w
    if kind=='birch': t=np.linspace(0,1,12);return t,.36*np.where(t<.28,(t/.28)**.6,((1-t)/.72)**1.0)
    t=np.linspace(0,1,10);return t,(.29 if kind=='beech' else .20)*np.sin(np.pi*t**.88)**.8
Z=np.array([0,0,1.])
def dress(k,X,n,L,shape,out=.9,hang=0.,z=.35):
    """Leaves alternate along a shoot and turn their faces to the light."""
    q=k.q;g=1
    for i in range(n):
        t=.10+.90*(i+.5*q.random())/n;j=min(int(t*(len(X)-1)),len(X)-2);p=X[j]+(X[j+1]-X[j])*(t*(len(X)-1)-j);d=un(X[j+1]-X[j]);g=-g;sd=un(np.cross(Z,d))*g;e=d*q.uniform(.1,1.)+sd*out*q.uniform(.1,1.3)*(i<n-1)+Z*q.normal()*z+np.array([0,hang,0]);k.leaf(p+un(e)*L*.12+Z*q.uniform(-.02,.03),e,Z+q.normal(size=3)*.55,L*q.uniform(.62,1.15)*(1-.25*t),shape)
def broad(seed,kind,L,side,leaves,big=False,spread=.95,reach=(.52,.30),pull=0.,hang=0.,wood=(.10,.075,.05),out=.9):
    k=Twig(seed);q=k.q;sh=outline(kind);main=k.path((.5,-.01,0),(q.normal()*.05,1,0),.90,18,(0,0,0),.045);T=[(main,.0065)]
    for i in range(side):
        t=.09+.86*(i+.5*q.random())/side;j=int(t*17);g=1 if i%2 else -1;d=un(main[j+1]-main[j]);a=spread*q.uniform(.7,1.2);e=d*np.cos(a)+un(np.cross(Z,d))*g*np.sin(a)+Z*q.uniform(-.40,.40);ln=(reach[0]*(1-t)+reach[1]*t)*q.uniform(.75,1.15);X=k.path(main[j],e,ln,12,(0,.22+pull,-.1),.085);T.append((X,.0032))
        if big:
            for u in range(int(3+ln*13)):
                m=min(11,int(2+q.random()*10));d2=un(X[m]-X[m-1]);g2=1 if u%2 else -1;e=d2*.75+un(np.cross(Z,d2))*g2*.8+Z*q.normal()*.5;T.append((k.path(X[m],e,ln*q.uniform(.22,.46),6,(0,.2+pull,0),.09),.0019))
    for X,r in T: k.stem(X,r,r*.4,wood);l=np.linalg.norm(np.diff(X,axis=0),axis=1).sum();dress(k,X,max(3,int(leaves*l)),L,sh,out,hang)
    return k
def spruce(seed,big=False):
    k=Twig(seed);q=k.q;w=(.075,.05,.03);main=k.path((.5,-.01,0),(0,1,0),.93,18,(0,0,0),.012);n=22 if not big else 30;k.stem(main,.0065,.003,w)
    for i in range(n):
        t=.02+.93*(i+.3*q.random())/n;j=int(t*17);g=1 if i%2 else -1;d=un(main[j+1]-main[j]);ln=(.54*(1-t)**.7+.07)*q.uniform(.75,1.12);e=d*.50+np.array([g*.95,0,q.normal()*.15]);X=k.path(main[j],e,ln,10,(0,.35,-.3),.03);k.stem(X,.0032,.0015,w)
        if not big:
            for u in range(max(1,int(ln/.040))): m=min(9,int((u+.3)/max(1,ln/.040)*10));f=un(X[m+1]-X[m]);g2=1 if u%2 else -1;k.sprite(X[m],f+un(np.cross(Z,f))*g2*.75+Z*q.normal()*.25,Z+q.normal(size=3)*.25,q.uniform(.13,.21)*(1.15-.5*t),FIR[q.integers(4)],2)
            k.sprite(X[-3],X[-1]-X[-3],Z,.17,FIR[q.integers(4)],2,1.25)
        else:
            for u in range(max(2,int(ln/.020))):
                m=min(9,int((u+.3)/max(1,ln/.020)*10));f=un(X[m+1]-X[m]);g2=1 if u%2 else -1;k.sprite(X[m],f*.8+un(np.cross(Z,f))*g2*.8+Z*q.normal()*.3,Z+q.normal(size=3)*.3,q.uniform(.075,.12)*(1.1-.4*t),FIR[q.integers(4)],2)
            k.sprite(X[-2],X[-1]-X[-3],Z,.10,FIR[q.integers(4)],2,1.25)
    k.sprite(main[-3],main[-1]-main[-3],Z,.16 if not big else .10,FIR[2],2,1.2);return k
def pine(seed,big=False):
    k=Twig(seed);q=k.q;w=(.16,.085,.045);main=k.path((.5,-.01,0),(0,1,0),.80,14,(0,0,0),.05);k.stem(main,.009,.004,w);T=[main[-5:],main[-9:-4]];n=11 if not big else 15
    for i in range(n):
        t=.10+.86*i/n;j=min(int(t*14),12);g=1 if i%2 else -1;e=np.array([g*q.uniform(.7,1.),.75,q.normal()*.45]);X=k.path(main[j],e,(.42*(1-t)+.12)*q.uniform(.8,1.1),9,(0,.7,.2),.06);k.stem(X,.0045,.0025,w);T.append(X);T.append(X[:-3])
        for m in((4,7) if not big else (2,3,5,6,8)): Y=k.path(X[m],un(X[m]-X[m-1])*.6+np.array([-g*.7*(-1)**m,.6,q.normal()*.5]),q.uniform(.08,.17),5,(0,.5,.1),.05);k.stem(Y,.004,.002,w);T.append(Y)
    s=.23 if not big else .125
    for X in T:
        d=un(X[-1]-X[-3])
        for u in range(5): k.sprite(X[-2]-d*s*(.45-.1*u),d+q.normal(size=3)*[.35,.35,.35],Z+q.normal(size=3)*.9,s*q.uniform(.85,1.15),PINE[q.integers(2)],3)
    return k
def bare(seed):
    k=Twig(seed);q=k.q
    def go(p,d,L,r,n):
        X=k.path(p,d,L,10,(0,.2,0),.09);k.stem(X,r,max(r*.4,.003),(.20,.17,.135))
        if n: [go(X[j],un(X[j]-X[j-1])*.7+np.array([g*q.uniform(.4,.9),0,q.normal()*.4]),L*q.uniform(.4,.62),r*.5,n-1) for j,g in((3,1),(5,-1),(7,1),(9,-1))]
    go((.5,-.01,0),(0,1,0),.62,.013,3);return k
B1=dict(spread=.62,hang=.55,wood=(.055,.038,.03),out=1.2,pull=.25)
CELLS={0:lambda:broad(3,'oak',.118,12,44,reach=(.56,.36)),1:lambda:broad(14,'oak',.108,13,48,spread=1.15,reach=(.56,.36)),2:lambda:broad(25,'beech',.086,15,58,reach=(.56,.34)),3:lambda:pine(4),
    4:lambda:broad(36,'birch',.056,17,74,reach=(.66,.40),**B1),5:lambda:spruce(5),6:lambda:broad(47,'ash',.086,13,50,spread=1.),7:lambda:bare(8),
    8:lambda:broad(53,'oak',.056,14,62,True,1.05,(.55,.34)),9:lambda:broad(54,'oak',.052,15,66,True,1.15,(.55,.36)),10:lambda:broad(55,'beech',.042,15,84,True,1.05,(.55,.34)),11:lambda:pine(56,True),
    12:lambda:broad(57,'birch',.029,19,110,True,reach=(.66,.38),**B1),13:lambda:spruce(58,True),14:lambda:broad(59,'ash',.042,14,76,True,1.),15:lambda:broad(60,'birch',.028,17,112,True,reach=(.60,.40),**{**B1,'spread':.8})}
# mean colour each cell is brought to (linear), as measured on real leaves: dull, more yellow than blue
TONE={0:(.058,.079,.020),1:(.060,.085,.022),2:(.052,.075,.019),3:(.054,.069,.027),4:(.075,.105,.028),5:(.040,.054,.023),6:(.066,.098,.026),7:(.12,.10,.08)};TONE.update({8:TONE[0],9:TONE[1],10:TONE[2],11:TONE[3],12:TONE[4],13:TONE[5],14:TONE[6],15:TONE[4]})
def scene():
    bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene;S.render.engine='CYCLES';S.cycles.samples=40;S.cycles.use_denoising=False;S.cycles.max_bounces=0;S.cycles.transparent_max_bounces=64;S.render.film_transparent=True;S.render.resolution_x=S.render.resolution_y=C;S.render.image_settings.file_format='OPEN_EXR';S.render.image_settings.color_mode='RGBA';S.render.image_settings.color_depth='32';S.render.filepath=TMP;S.view_settings.view_transform='Raw'
    c=bpy.data.cameras.new('c');c.type='ORTHO';c.ortho_scale=1.09;o=bpy.data.objects.new('c',c);o.location=(.5,.545,4);S.collection.objects.link(o);S.camera=o;return S
def material(name,pic,cut,normal):
    m=bpy.data.materials.new(name);m.use_nodes=True;t=m.node_tree;N=t.nodes;L=t.links;N.clear();E=N.new('ShaderNodeEmission');O=N.new('ShaderNodeOutputMaterial');A=N.new('ShaderNodeAttribute');A.attribute_name='tint'
    if normal:
        G=N.new('ShaderNodeNewGeometry');v=N.new('ShaderNodeVectorMath');v.operation='MULTIPLY_ADD';v.inputs[1].default_value=v.inputs[2].default_value=(.5,.5,.5);L.new(G.outputs['Normal'],v.inputs[0]);L.new(v.outputs[0],E.inputs['Color'])
    else:
        mx=N.new('ShaderNodeVectorMath');mx.operation='MULTIPLY';L.new(A.outputs['Color'],mx.inputs[0])
        if pic: T=N.new('ShaderNodeTexImage');T.image=bpy.data.images.load(pic,check_existing=True);L.new(T.outputs['Color'],mx.inputs[1])
        else: mx.inputs[1].default_value=(1,1,1)
        ao=N.new('ShaderNodeAmbientOcclusion');ao.samples=8;ao.inputs['Distance'].default_value=.10;r=N.new('ShaderNodeMapRange');r.inputs['To Min'].default_value=.22;L.new(ao.outputs['AO'],r.inputs['Value']);m2=N.new('ShaderNodeVectorMath');m2.operation='SCALE';L.new(mx.outputs[0],m2.inputs[0]);L.new(r.outputs[0],m2.inputs['Scale']);L.new(m2.outputs[0],E.inputs['Color'])
    if cut:
        T=N.new('ShaderNodeTexImage');T.image=bpy.data.images.load(cut,check_existing=True);T.image.colorspace_settings.name='Non-Color';X=N.new('ShaderNodeBsdfTransparent');M=N.new('ShaderNodeMixShader');L.new(T.outputs['Color'],M.inputs[0]);L.new(X.outputs[0],M.inputs[1]);L.new(E.outputs[0],M.inputs[2]);L.new(M.outputs[0],O.inputs['Surface'])
    else: L.new(E.outputs[0],O.inputs['Surface'])
    return m
def shoot(k):
    r=[]
    for normal in(0,1):
        S=scene();me=bpy.data.meshes.new('t');V=np.concatenate(k.V);F=np.concatenate(k.F);me.from_pydata(V.tolist(),[],F.tolist());uv=me.uv_layers.new(name='uv');li=np.zeros(len(me.loops),int);me.loops.foreach_get('vertex_index',li);uv.data.foreach_set('uv',np.concatenate(k.U)[li].ravel());a=me.color_attributes.new('tint','FLOAT_COLOR','POINT');a.data.foreach_set('color',np.c_[np.concatenate(k.K),np.ones(len(V))].astype(np.float32).ravel())
        for n,p,c in(('wood',None,None),('leaf',PH+'/tree_small_02_leaves_diff.jpg',None),('fir',PH+'/fir_tree_01_twig_diff.jpg',PH+'/fir_tree_01_twig_alpha.png'),('pine',PH+'/pine_tree_01_twig_diff.jpg',PH+'/pine_tree_01_twig_alpha.png')): me.materials.append(material(n,p,c,normal))
        me.polygons.foreach_set('material_index',np.concatenate(k.M).astype(np.int32));me.polygons.foreach_set('use_smooth',np.ones(len(F),bool));S.collection.objects.link(bpy.data.objects.new('t',me));bpy.ops.render.render(write_still=True);im=bpy.data.images.load(TMP);im.colorspace_settings.name='Non-Color';x=np.empty(C*C*4,np.float32);im.pixels.foreach_get(x);r.append(x.reshape(C,C,4)[::-1].copy())
    a,n=r;al=a[...,3];rgb=a[...,:3]/np.maximum(al,.02)[...,None];n=n[...,:3]/np.maximum(n[...,3:],.02)*2-1;return rgb,al,un(n)
if __name__=='__main__':
    from scipy.ndimage import uniform_filter,gaussian_filter
    only=[int(x) for x in sys.argv[4].split(',')] if len(sys.argv)>4 else list(CELLS);A=np.zeros((C*4,C*4,4));B=np.zeros((C*4,C*4,3))
    for i in only:
        rgb,al,n=shoot(CELLS[i]());m=al>.5;T=np.array(TONE[i]);l=rgb@[.3,.55,.15];mu=rgb[m].mean(0);sat=.62 if i in(3,11) else .8;rgb=(rgb/mu);g=(rgb@[.3,.55,.15])[...,None];rgb=np.clip(g+(rgb-g)*sat,0,3.2)*T;rgb=np.minimum(rgb,.5)
        if i in(3,5,11,13): h=gaussian_filter(l/l[m].mean(),.7);gy,gx=np.gradient(h);n=un(n+np.stack([-gx,gy,gx*0],-1)*1.2)                                      # needles are finer than the mesh
        al=np.clip((al-.06)*1.12,0,1);al[:3]=al[:,:3]=al[:,-3:]=0;im=np.concatenate([np.clip(rgb,0,1)**(1/2.2),n*.5+.5],-1);w=(al>.5).astype(float);im*=w[...,None]
        for s in(3,7,15,31,63,127,255):                                                                                                                       # colour runs on beyond the edge of every leaf
            W=uniform_filter(w,s);b=np.stack([uniform_filter(im[...,k],s) for k in range(6)],-1)/np.maximum(W,1e-6)[...,None];h=(w<.5)&(W>1e-4);im[h]=b[h];w[h]=1
        y,x=(i//4)*C,(i%4)*C;A[y:y+C,x:x+C,:3]=im[...,:3];A[y:y+C,x:x+C,3]=al;B[y:y+C,x:x+C]=im[...,3:];print(i,'covered',(al>.4).mean().round(2),flush=True)
    os.remove(TMP);A=Image.fromarray((np.clip(A,0,1)*255+.5).astype(np.uint8));A.save(OUT+'/leaf_a.webp',quality=80,alpha_quality=75,method=6,exact=True);Image.fromarray((B*255+.5).astype(np.uint8)).resize((C*2,C*2),Image.LANCZOS).save(OUT+'/leaf_n.webp',quality=74,method=6)
    if len(sys.argv)>3: bg=Image.new('RGBA',A.size,(190,200,215,255));bg.alpha_composite(A);bg.convert('RGB').resize((1400,1400),Image.LANCZOS).save(sys.argv[3])
