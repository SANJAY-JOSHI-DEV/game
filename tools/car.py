"""Turns the CarConcept sample (CC BY 4.0, (c) 2024 Darmstadt Graphics Group GmbH, model by Eric Chadwick) into a light game car.
Logos, plate and hidden parts are removed; materials become vertex data, so the whole car is one opaque mesh, one glass mesh and one shared wheel.
usage: python3 car.py car.glb out.glb"""
import sys,json,struct,bpy,numpy as np
sys.path.insert(0,__file__.rsplit('/',1)[0]+'/people')
src,out=sys.argv[1:3]
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=src);O=list(bpy.data.objects)
DROP=('Wiper','License','Emblem','Pedal','Engine','Axles','Floormat','InteriorSteeringBase','InteriorSteeringDashColumn','HoodInterior','InteriorDoorR06','InteriorDoorL06','InteriorSteeringWheel04','InteriorSteeringWheel03','HandleL','HandleR')
KIND={'Paint 1':1,'Paint 2':2,'Brakelight':3,'Headlight':4,'Signallight':5}
img=next(i for i in bpy.data.images if i.size[0]>=1024 and i.packed_file and i.packed_file.size==1567628);W,H=img.size;px=np.empty(W*H*4,np.float32);img.pixels.foreach_get(px);AO=px.reshape(H,W,4)[...,0]
dg=bpy.context.evaluated_depsgraph_get()
def grab(o,ratio):
    """triangles of one object in world space with per-corner data"""
    me=o.data
    if ratio<1 and len(me.polygons)>60:
        bpy.context.view_layer.objects.active=o
        w=o.modifiers.new('w','WELD');w.merge_threshold=1e-5;m=o.modifiers.new('d','DECIMATE');m.ratio=ratio;m.use_collapse_triangulate=True
        dg.update();me=o.evaluated_get(dg).to_mesh()
    me.calc_loop_triangles();n=len(me.loop_triangles);L=np.empty(n*3,np.int32);me.loop_triangles.foreach_get('loops',L);V=np.empty(n*3,np.int32);me.loop_triangles.foreach_get('vertices',V);co=np.empty(len(me.vertices)*3,np.float32);me.vertices.foreach_get('co',co);M=np.array(o.matrix_world);p=(co.reshape(-1,3)@M[:3,:3].T+M[:3,3])[V]
    N=np.empty(len(me.loops)*3,np.float32);me.corner_normals.foreach_get('vector',N);N=N.reshape(-1,3)[L]@np.linalg.inv(M[:3,:3]);N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9);mi=np.empty(n,np.int32);me.loop_triangles.foreach_get('material_index',mi)
    ao=np.ones(n*3)
    if len(me.uv_layers)>1:
        u=np.empty(len(me.loops)*2,np.float32);me.uv_layers[1].data.foreach_get('uv',u);u=u.reshape(-1,2)[L]%1;ao=AO[np.clip((u[:,1]*H).astype(int),0,H-1),np.clip((u[:,0]*W).astype(int),0,W-1)]
    C=np.zeros((n*3,4));D=np.zeros((n*3,4));glass=np.zeros(n,bool)
    for k in range(max(1,len(me.materials))):
        m=me.materials[k] if me.materials else None;s=np.repeat(mi==k,3);nm=m.name if m else 'black';b=next((x for x in m.node_tree.nodes if x.type=='BSDF_PRINCIPLED'),None) if m else None;g=lambda q,d:b.inputs[q].default_value if b and not b.inputs[q].is_linked else d
        c=g('Base Color',(.02,.02,.02,1));ro=g('Roughness',.5);me_=g('Metallic',0.)
        if nm.startswith('Tire'): c=(.012,.012,.012,1);ro=.78;me_=0
        if nm=='Disc': c=(.35,.35,.36,1);ro=.35;me_=1
        if nm=='Dashboard': c=(.004,.004,.004,1)
        if nm.startswith('Glass'): glass|=mi==k
        kd=next((v for q,v in KIND.items() if nm.startswith(q)),0);C[s]=[*c[:3],1];D[s]=[ro,me_,kd,0]
    D[:,3]=ao;return p,N,C[:,:3],D,glass
def cat(objs,rate):
    r=[grab(o,rate(o)) for o in objs];return [np.concatenate([x[i] for x in r]) for i in range(5)]
def base(o):
    while o.parent and not o.name.startswith('Wheel'): o=o.parent
    return o
wheel=[o for o in O if o.type=='MESH' and base(o).name.startswith('Wheel')];body=[o for o in O if o.type=='MESH' and o not in wheel and not any(d in o.name for d in DROP)]
def rate(q):
    def f(o):
        n=o.name;k=1.
        if n.startswith('Interior'): k=.28
        elif any(x in n for x in('RearPanels','PanelsColor2','BodyHood','Pillars')): k=.42
        elif 'Handle' in n or 'Mirror' in n or 'Gasket' in n: k=.4
        elif 'Window' in n or 'Windshield' in n: k=.12
        elif 'Rim' in n: k=.22
        elif 'BrakePad' in n: k=.05
        else: k=.6
        return k*q
    return f
Y=lambda a:np.stack([a[:,0],a[:,2],-a[:,1]],1)       # Blender Z up -> Y up; the nose already points to -Z there, so turn it to +Z below
R=np.eye(3)
hubs={}
for o in O:
    if o.name in('WheelFrontL','WheelFrontR','WheelRearL','WheelRearR'): hubs[o.name]=(Y(np.array(o.matrix_world)[None,:3,3])@R.T)[0]
print({k:np.round(v,3).tolist() for k,v in hubs.items()})
bin=bytearray();J=dict(asset=dict(version='2.0',copyright='CarConcept (c) 2024 Darmstadt Graphics Group GmbH, model by Eric Chadwick, CC BY 4.0, simplified'),buffers=[{}],bufferViews=[],accessors=[],meshes=[],nodes=[],scenes=[dict(nodes=[])],scene=0,materials=[dict(name='car'),dict(name='glass')])
def acc(a,t,ct,**k):
    b=a.tobytes();J['bufferViews'].append(dict(buffer=0,byteOffset=len(bin),byteLength=len(b)));bin.extend(b+b'\0'*(-len(b)%4));J['accessors'].append(dict(bufferView=len(J['bufferViews'])-1,componentType=ct,count=len(a) if t!='SCALAR' else a.size,type=t,**k));return len(J['accessors'])-1
def mesh(name,d,sel,mat,off=np.zeros(3)):
    s=np.repeat(sel,3);p=(Y(d[0][s])@R.T-off).astype(np.float32);n=(Y(d[1][s])@R.T).astype(np.float32);c=d[2][s].astype(np.float32);e=d[3][s].astype(np.float32)
    key=np.concatenate([np.round(p*2e4),np.round(n*60),np.round(c*400),np.round(e*[40,4,1,12])],1).astype(np.int64);_,ix,inv=np.unique(key,axis=0,return_index=True,return_inverse=True);inv=inv.reshape(-1).astype(np.uint32)
    at=dict(POSITION=acc(p[ix],'VEC3',5126,min=p.min(0).tolist(),max=p.max(0).tolist()),NORMAL=acc(n[ix],'VEC3',5126),COLOR_0=acc(c[ix],'VEC3',5126),TEXCOORD_0=acc(e[ix][:,:2].copy(),'VEC2',5126),TEXCOORD_1=acc(np.stack([e[ix][:,2]/8,e[ix][:,3]],1).astype(np.float32),'VEC2',5126));J['meshes'].append(dict(name=name,primitives=[dict(attributes=at,indices=acc(inv,'SCALAR',5125),material=mat)]));J['nodes'].append(dict(name=name,mesh=len(J['meshes'])-1));J['scenes'][0]['nodes'].append(len(J['nodes'])-1);print(name,len(inv)//3,'tris',len(ix),'verts',p.min(0).round(2),p.max(0).round(2))
for lod,q in((0,1.),(1,.24)):
    for o in body+wheel:
        for m in list(o.modifiers): o.modifiers.remove(m)
    b=cat([o for o in body if lod==0 or not o.name.startswith('Interior') or 'Seats' in o.name],rate(q));mesh(f'body{lod}',b,~b[4],0);mesh(f'glass{lod}',b,b[4],1)
    w=cat([o for o in wheel if base(o).name=='WheelFrontL' or (o.parent and o.parent.name=='WheelFrontL')],rate(q*(1 if lod==0 else .8)));mesh(f'wheel{lod}',w,np.ones(len(w[4]),bool),0,hubs['WheelFrontL'])
J['asset']['extras']=dict(hubs={k:v.tolist() for k,v in hubs.items()});J['buffers'][0]['byteLength']=len(bin);j=json.dumps(J).encode();j+=b' '*(-len(j)%4);open(out,'wb').write(struct.pack('<III',0x46546C67,2,28+len(j)+len(bin))+struct.pack('<II',len(j),0x4E4F534A)+j+struct.pack('<II',len(bin),0x004E4942)+bin);print(round((28+len(j)+len(bin))/1024),'KB')
