"""Reads Microsoft Rocketbox FBX files (MIT) into plain arrays: Y up, metres, facing +Z."""
import bpy,sys,os,io,contextlib,numpy as np
RB=os.environ.get('ROCKETBOX','/home/user/microsoft/microsoft-rocketbox')+'/Assets/'
C=np.array([[1,0,0],[0,0,1],[0,-1,0]],float)          # Blender (x,y,z) -> game (x,z,-y)
FINGERS=['Finger%d%s'%(i,j) for i in range(5) for j in ('','1','2')]
CORE=['Pelvis','Spine','Spine1','Spine2','Neck','Head','REye','LEye','MJaw']
BONES=CORE+[f'{s} {p}' for s in 'LR' for p in ['Clavicle','UpperArm','Forearm','Hand']+FINGERS+['Thigh','Calf','Foot','Toe0']]
def load(path):
    bpy.ops.wm.read_factory_settings(use_empty=True);bpy.context.scene.render.fps=30
    with contextlib.redirect_stdout(io.StringIO()): bpy.ops.import_scene.fbx(filepath=path)
    return next(o for o in bpy.data.objects if o.type=='ARMATURE')
def unit(M):
    R=np.array(M)[:3,:3];return R/np.linalg.norm(R,axis=0,keepdims=True)
def bind(arm):
    """Global rotation and position of every kept bone at rest."""
    W=arm.matrix_world;R=[];P=[]
    for n in BONES: m=W@arm.data.bones['Bip01 '+n].matrix_local;R.append(C@unit(m));P.append(C@np.array(m.translation))
    return np.array(R),np.array(P)
def parents(arm):
    I={n:i for i,n in enumerate(BONES)};o=[]
    for n in BONES:
        p=arm.data.bones['Bip01 '+n].parent
        while p and p.name[6:] not in I: p=p.parent
        o.append(I[p.name[6:]] if p else -1)
    return o
def clip(path,hz=30):
    """Global rotations [f,b,3,3], positions [f,b,3], seconds."""
    arm=load(path);sc=bpy.context.scene;a=[x for x in bpy.data.actions];f0=min(x.frame_range[0] for x in a);f1=max(x.frame_range[1] for x in a);n=int(round((f1-f0)*hz/30))+1;R=[];P=[]
    for k in range(n):
        t=f0+k*30/hz;sc.frame_set(int(t),subframe=t-int(t));W=arm.matrix_world;r=[];p=[]
        for b in BONES: m=W@arm.pose.bones['Bip01 '+b].matrix;r.append(C@unit(m));p.append(C@np.array(m.translation))
        R.append(r);P.append(p)
    return np.array(R),np.array(P),(n-1)/hz,parents(arm)
def find(name):
    import glob
    return glob.glob(RB+f'Animations/*/{name}.max.fbx')[0]
