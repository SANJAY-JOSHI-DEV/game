"""The cast. Each person: photographed head and cloth folds (Microsoft Rocketbox, MIT), new colours and materials,
hand-modelled equipment and grown hair, one atlas."""
import sys,time;from dress import *;import gear as Gr;from gear import Kit,spline,ribbon,sbox,lathe,tube,bake,arrays,rot,LOOK;import hair as Hr;from base import reset
from types import SimpleNamespace as NS
def swap(part):
    """Mirror image of a part: left becomes right."""
    I={b:i for i,b in enumerate(BONES)};o=[I[('R' if b[0]=='L' else 'L')+b[1:]] if b[:2] in('L ','R ') else I[{'LEye':'REye','REye':'LEye'}.get(b,b)] for b in BONES];f=[0,2,1];s=np.array([-1.,1,1]);return Part(p=part.p[:,f]*s,n=part.n[:,f]*s,uv=part.uv[:,f],w=part.w[:,f][...,o],b=part.b[:,f]*s,k=part.k,isl=part.isl,who=part.who)
def raster_attr(tri_uv,val,size=N):
    """Per-corner scalar painted into texture space."""
    p=NS(p=np.repeat(val[...,None],3,-1),uv=tri_uv);return Hr.posmap(p,size)[...,0]
class Person:
    def __init__(s,sex,seed=1): s.sex=sex;s.L=[];s.gear=None;s.hair=None;s.seed=seed;s.tail=None
    def wear(s,body,m,den=1.,skin=0.):
        a=body.a.take(m) if isinstance(m,np.ndarray) else m
        if len(a): s.L.append((a,body.t[int(a.k[0])],den,skin))
        return a
    def head(s,body,den=1.05,no=None):
        m=body.a.k==1
        if no is not None: m&=~no
        s.h=body;s.hd=s.wear(body,m,den,1.)
    def own_hair(s,color=None):
        a=s.h.a.take(s.h.a.k==2);im=np.asarray(image(s.h.who,'opacity_color',1024,'RGBA'),np.float32)/255
        if color: l=im[...,:3]@[.3,.6,.1];l=np.clip(l/max(1e-3,np.median(l[im[...,3]>.5])),.1,3);im=im.copy();im[...,:3]=srgb(np.clip(hexc(color)*l[...,None]**1.1,0,1))
        s.hair=(a.p,a.n,a.uv,im)
    def hands(s,body,m,glove=None,den=.8,tone=None):
        """Bare hands in the colour of the face; glove = leather colour for fingerless gloves."""
        a=body.a.take(m);sh=body.t[0];ar=body.area(m);ms=s.h.area(s.h.tri(k=1,box=(None,(1.60,1.69),(-.0,.3))) if s.sex=='m' else s.h.tri(k=1,box=(None,(1.53,1.61),(-.05,.3))));L=sh.c[ar]@[.2,.7,.1];skin_match(sh,s.h.t[1],ar,ms)
        if glove:
            far=[i for i,b in enumerate(BONES) if 'Finger' in b and b[-2:] not in('r0','r1','r2','r3','r4')];arm=[i for i,b in enumerate(BONES) if 'Forearm' in b or 'UpperArm' in b];wf=raster_attr(a.uv,a.w[...,far].sum(-1));wa=raster_attr(a.uv,a.p[...,1]);d,i=edt(np.isnan(wf),return_indices=True);wf=wf[i[0],i[1]];wa=wa[i[0],i[1]];top=1.052 if s.sex=='m' else 1.075;g=ar&(wf<.45)&(wa<top);sh.dye(g,glove,flat=True,rel=.9,gloss=.4,wear=.4);e=g&(edt(g)<5);sh.c[e]*=.45
            k=(a.w[...,far].sum(-1)<.45)&(a.p[...,1]<top);a.p=a.p+a.n*np.where(k,.0016,0)[...,None]
        s.L.append((a,sh,den,1.))
    def finish(s,name,out,tmp,tile=832,size=2048,preview=None):
        t0=time.time();parts,C_,Nn,Me,use,ex,k=atlas([(a,b,c) for a,b,c,_ in s.L],size,tile if s.gear else None);J=join(parts);sk=np.concatenate([np.full((len(p),3),d) for p,(_,_,_,d) in zip(parts,s.L)]);mt=np.zeros((len(J),3));gl=np.zeros((len(J),3));wear=np.concatenate([np.ones(len(p),bool) if d==0 else np.zeros(len(p),bool) for p,(_,_,_,d) in zip(parts,s.L)])
        log=[name,'density %.2f'%k];uv=J.uv.copy();P,Nr,Wt,Bl=J.p,J.n,J.w,J.b
        if s.gear:
            reset();kit=Kit(NS(p=J.p[wear],w=J.w[wear]),BONES,s.seed);s.gear(kit);ob=kit.build();col,nm,aux=bake(ob,tile);g=arrays(ob,kit.W);x,y=ex;sl=(slice(y,y+tile),slice(x,x+tile));C_[sl]=col;q=nm.copy();q[...,2]=np.clip((.92-aux[...,0])/.62,0,1);Nn[sl]=q;use[sl]=1
            u=g['uv'];gu=np.stack([(u[...,0]*tile+x)/size,1-((1-u[...,1])*tile+y)/size],-1);ob.data.calc_loop_triangles();mi=np.array([t.material_index for t in ob.data.loop_triangles]);nam=[m.name.split('.')[0] for m in ob.data.materials];mm=np.array([LOOK[a][2] for a in nam],float)[mi];gg=np.array([Gr.GLOW.get(a,0) for a in nam],float)[mi]
            P=np.concatenate([P,g['p']]);Nr=np.concatenate([Nr,g['n']]);Wt=np.concatenate([Wt,g['w'].astype(np.float32)]);Bl=np.concatenate([Bl,np.zeros_like(g['p'])]);uv=np.concatenate([uv,gu]);r3=lambda a:np.repeat(a[:,None],3,1);sk=np.concatenate([sk,r3(np.zeros(len(mi)))]);mt=np.concatenate([mt,r3(mm)]);gl=np.concatenate([gl,r3(gg)]);log.append('gear %d'%len(mi))
        # contact shadow per vertex
        from mathutils import Vector;from mathutils.bvhtree import BVHTree
        fl=P.reshape(-1,3);key=np.concatenate([np.round(fl*3000),np.round(Nr.reshape(-1,3)*3)],1).astype(int);_,ix,inv=np.unique(key,axis=0,return_index=True,return_inverse=True);inv=inv.ravel();tr=BVHTree.FromPolygons(fl.tolist(),np.arange(len(fl)).reshape(-1,3).tolist());i=np.arange(20)+.5;ph=np.arccos(1-1*i/20);th=np.pi*(1+5**.5)*i;D=np.stack([np.cos(th)*np.sin(ph),np.sin(th)*np.sin(ph),np.cos(ph)],1);ao=np.zeros(len(ix));nn=Nr.reshape(-1,3)[ix]
        for j,(p,n) in enumerate(zip(fl[ix],nn)):
            t=np.cross(n,[0,1.,0] if abs(n[1])<.9 else [1.,0,0]);t/=np.linalg.norm(t)+1e-9;b=np.cross(n,t);d=D[:,:1]*t+D[:,1:2]*b+D[:,2:]*n;o=Vector(p+n*.004);h=0.
            for v,c in zip(d,D[:,2]):
                r=tr.ray_cast(o,Vector(v),.22)
                if r[0] is not None: h+=c*(1-r[3]/.22)**.7
            ao[j]=1-h/D[:,2].sum()
        ao=np.clip(ao*1.12,.12,1)[inv].reshape(-1,3);log.append('verts %d'%len(ix))
        c=np.clip(srgb(fill(C_,use)),0,1);n8=np.clip(fill(Nn,use),0,1);cim=Image.fromarray((c*255+.5).astype(np.uint8));nim=Image.fromarray((n8*255+.5).astype(np.uint8));log.append('%.0fs'%(time.time()-t0))
        if preview is not None:
            cim.save(f'{tmp}/{name}_c.png');nim.save(f'{tmp}/{name}_n.png');np.savez(f'{tmp}/{name}.npz',p=P,n=Nr,uv=uv,hp=s.hair[0] if s.hair else np.zeros((0,3,3)),hn=s.hair[1] if s.hair else np.zeros((0,3,3)),huv=s.hair[2] if s.hair else np.zeros((0,3,2)))
            if s.hair: Image.fromarray((np.clip(s.hair[3],0,1)*255).astype(np.uint8)).save(f'{tmp}/{name}_h.png')
        s.write(name,out,tmp,cim,nim,P,Nr,uv,Wt,Bl,np.stack([sk,mt,gl,ao],-1));print(*log,'tris',len(P),'hair',len(s.hair[0]) if s.hair else 0,'total %.0fs'%(time.time()-t0),flush=True)
    def write(s,name,out,tmp,cim,nim,P,Nr,uv,Wt,Bl,Mk):
        from glb import Glb
        R,Pb,par=s.h.R,s.h.P,list(s.h.par);names=list(BONES);R=list(R);Pb=list(Pb)
        if s.tail is not None:  # three swinging bones for long hair
            for i,q in enumerate(s.tail[0]): names.append('Tail%d'%i);par.append(BONES.index('Head') if i==0 else len(names)-2);R.append(np.eye(3));Pb.append(np.array(q,float))
        cim.save(f'{tmp}/{name}_c.webp',quality=84,method=6);nim.resize((1536,1536),Image.LANCZOS).save(f'{tmp}/{name}_n.webp',quality=84,method=6);g=Glb();nb=len(names);base=g.bones(names,par,np.array(R),np.array(Pb));ib=np.zeros((nb,4,4),np.float32)
        for i in range(nb): m=np.eye(4);m[:3,:3]=R[i].T;m[:3,3]=-R[i].T@Pb[i];ib[i]=m.T
        g.put('skins',dict(joints=list(range(base,base+nb)),inverseBindMatrices=g.acc(ib.reshape(-1,16),'MAT4')));g.put('materials',dict(name='hero',pbrMetallicRoughness=dict(baseColorTexture=dict(index=g.image(f'{tmp}/{name}_c.webp')),metallicFactor=0,roughnessFactor=.8),normalTexture=dict(index=g.image(f'{tmp}/{name}_n.webp'))))
        def mesh(nm,mat,p,n,u,w,b=None,mk=None):
            fl=[p.reshape(-1,3),n.reshape(-1,3),u.reshape(-1,2),w.reshape(-1,w.shape[-1])];key=[np.round(fl[0]*20000),np.round(fl[1]*120),np.round(fl[2]*8192)]
            if mk is not None: mk=mk.reshape(-1,4);key.append(np.round(mk[:,:3]*2))
            _,ix,inv=np.unique(np.concatenate(key,1).astype(np.int64),axis=0,return_index=True,return_inverse=True);inv=inv.ravel();F=inv.reshape(-1,3);F=F[(F[:,0]!=F[:,1])&(F[:,1]!=F[:,2])&(F[:,0]!=F[:,2])];ww=fl[3][ix];oo=np.argsort(-ww,1)[:,:4];a=np.take_along_axis(ww,oo,1);a=np.where(a<.02,0,a);a/=np.maximum(a.sum(1,keepdims=True),1e-9);oo=np.where(a>0,oo,0);q=np.round(a*255).astype(int);q[:,0]+=255-q.sum(1);un=fl[1][ix];un=un/np.maximum(np.linalg.norm(un,axis=1,keepdims=True),1e-9);uu=fl[2][ix].copy();uu[:,1]=1-uu[:,1]
            at=dict(POSITION=g.acc(fl[0][ix].astype(np.float32),'VEC3',34962,True),NORMAL=g.acc(un.astype(np.float32),'VEC3',34962),TEXCOORD_0=g.acc(uu.astype(np.float32),'VEC2',34962),JOINTS_0=g.acc(oo.astype(np.uint8),'VEC4',34962),WEIGHTS_0=g.acc(q.astype(np.uint8),'VEC4',34962,norm=True))
            if mk is not None: at['_MASK']=g.acc(np.round(np.clip(mk[ix],0,1)*255).astype(np.uint8),'VEC4',34962,norm=True)
            pr=dict(attributes=at,indices=g.acc(F.reshape(-1).astype(np.uint16 if len(ix)<65535 else np.uint32),'SCALAR',34963),material=mat);mm=dict(name=nm,primitives=[pr])
            if b is not None and abs(b).max()>1e-4: pr['targets']=[dict(POSITION=g.acc(b.reshape(-1,3)[ix].astype(np.float32),'VEC3',34962,True))];mm['weights']=[0];mm['extras']=dict(targetNames=['blink'])
            g.put('meshes',mm);g.j['scenes'][0]['nodes'].append(g.put('nodes',dict(name=nm,mesh=len(g.j['meshes'])-1,skin=0)))
        pad=lambda w:np.concatenate([w,np.zeros(w.shape[:-1]+(nb-w.shape[-1],),w.dtype)],-1);mesh('body',0,P,Nr,uv,pad(Wt),Bl,Mk)
        if s.hair:
            hp,hn,hu,im=s.hair;Image.fromarray((np.clip(im,0,1)*255).astype(np.uint8)).save(f'{tmp}/{name}_h.webp',quality=86,method=6,exact=True);g.put('materials',dict(name='hair',alphaMode='MASK',alphaCutoff=.4,doubleSided=True,pbrMetallicRoughness=dict(baseColorTexture=dict(index=g.image(f'{tmp}/{name}_h.webp')),metallicFactor=0,roughnessFactor=.6)));w=np.zeros(hp.shape[:2]+(nb,));H=BONES.index('Head')
            if s.tail is None: w[...,H]=1
            else:
                Q,face=s.tail;Q=np.array(Q);ys=Q[:,1];y=hp[...,1];on=np.repeat(face[:,None],3,1);t=np.clip((ys[0]+.02-y)/max(1e-6,ys[0]-ys[1]),0,3);i=np.minimum(t.astype(int),2);f=np.where(i>=2,0,t-i);a,b,c_=np.indices(y.shape)[0],np.indices(y.shape)[1],len(BONES);w[...,H]=np.where(on,np.clip(1-t*1.6,0,1),1);r=1-w[...,H];w[a,b,c_+i]+=r*(1-f)*on;w[a,b,c_+np.minimum(i+1,2)]+=r*f*on
            mesh('hair',1,hp,hn,hu,w)
        g.save(f'{out}/{name}.glb')
# ---- hair styles
def dark(H,part,ymin,thr):
    im=np.asarray(image(H.who,'head_color',256),float)/255;l=im@[.3,.6,.1];u=part.uv.mean(1);x=np.clip((u[:,0]*256).astype(int),0,255);y=np.clip(((1-u[:,1])*256).astype(int),0,255);return (l[y,x]<thr)&(part.c[:,1]>ymin)
def locks(root,tip,curl,tmp='/tmp',seed=2):
    l,a=Hr.strands(None,seed,curl);t=np.linspace(0,1,l.shape[0])[:,None,None]**1.3;c=hexc(root)*(1-t)+hexc(tip)*t;return np.concatenate([np.clip(srgb(np.clip(c*(l[...,None]*1.7)**1.4,0,1)),0,1),a[...,None]],-1)
def messy(p,root='#130d08',tip='#3a281b',seed=4,part=.022,long=1.,n=170):
    hd=p.hd;ok=dark(p.h,hd,1.60,.27)&~((hd.c[:,2]>.052)&(hd.c[:,1]<1.748));h=Hr.Head(hd,None,lambda c:ok);r=np.random.default_rng(seed)
    def flow(q,n):
        s=1. if q[0]>part else -1.;f=np.clip(q[2]/.09,-1,1);up=np.clip((q[1]-1.70)/.09,0,1);return np.array([s*(.62+.2*up),-.18+.25*up,.55*up+.10-.35*(1-up)]) if f>0 else np.array([s*.35,-.55,-.75-.2*f])
    L=lambda q:long*(.062+.040*np.clip((q[2]+.02)/.1,0,1)+.018*np.clip((1.72-q[1])/.08,0,1));h.grow(n,r,flow,L,.030,lift=.20,grav=1.9,mess=.32,h=(.002,.016),seg=5,curl=.5,roll=.30);h.grow(n//3,r,flow,lambda q:L(q)*.85,.016,lift=.45,grav=2.4,mess=.55,h=(.006,.022),seg=6,curl=1.3,roll=.7,wt=lambda c:np.clip((c[:,1]-1.68)/.05,.05,1));V,Nh,U=h.out();p.hair=(V,Nh,U,locks(root,tip,.4))
def curls(p,root,tip,length,n,seed=5,thr=.30,ymin=1.60,grav=.6,width=.024,curl=1.5,front=1.748):
    """Tight curls: many short coiled locks that stand away from the scalp and fall a little."""
    hd=p.hd;ok=dark(p.h,hd,ymin,thr)&~((hd.c[:,2]>.052)&(hd.c[:,1]<front));h=Hr.Head(hd,None,lambda c:ok);r=np.random.default_rng(seed);fl=lambda q,nn:nn+np.array([0,-.25,-.10])
    h.grow(n,r,lambda q,nn:np.array([np.sign(q[0]+.001)*.4,-.6,-.4]),lambda q:.022,.024,lift=.08,grav=.3,mess=.5,h=(.001,.004),seg=3,roll=.2)
    h.grow(n,r,fl,lambda q:length*.75,width,lift=1.1,grav=grav,mess=.45,h=(.003,length*.45),seg=5,curl=curl,roll=1.2,stiff=.5);h.grow(n,r,fl,lambda q:length,width*.85,lift=1.5,grav=grav,mess=.6,h=(.004,length*.8),seg=6,curl=curl*1.2,roll=1.5,stiff=.5);V,Nh,U=h.out();p.hair=(V,Nh,U,locks(root,tip,1.6))
def ponytail(p,root='#1d120b',tip='#4c311f',seed=4,length=1.,strandsn=9,n=60,tie=(0,1.645,-.150),curl=1.6,thr=.30,cut=.0):
    hd=p.hd;ok=dark(p.h,hd,1.53,thr)&(hd.c[:,2]>-.175)&~((hd.c[:,2]>-.022)&(hd.c[:,1]<1.690));h=Hr.Head(hd,None,lambda c:ok);r=np.random.default_rng(seed);T=np.array(tie);fl=lambda q,nn:(T-q)/np.linalg.norm(T-q);h.grow(230,r,fl,lambda q:min(.17,np.linalg.norm(T-q)*1.02+.012),.026,lift=.03,grav=.1,mess=.03,h=(.002,.006),seg=8,roll=.06,hug=True)
    if strandsn: h.grow(strandsn,r,lambda q,nn:np.array([np.sign(q[0]+.001)*.62,-.55,.10]),lambda q:r.uniform(.09,.16),.013,lift=.18,grav=3.,mess=.15,h=(.003,.009),seg=7,roll=.6,curl=1.7,wt=lambda c:((c[:,2]>-.055)&(c[:,1]>1.61))*1.)
    a=len(h.F);k=length;G_=spline(T+np.array([[0,0,.010],[0,.022,-.035],[0,-.008,-.074],[0,-.10*k,-.088],[0,-.21*k,-.078],[0,-.33*k,-.066],[0,-.42*k,-.058]]),24);h.tail(r,G_,n,lambda t:.012+.046*np.sin(min(1,t*1.25+.12)*np.pi*.62)*(1-.35*t),.034,seg=8,curl=curl);V,Nh,U=h.out();p.hair=(V,Nh,U,locks(root,tip,.6));f=np.arange(len(V))>=a;p.tail=([T+[0,.0,-.055],T+[0,-.13*k,-.085],T+[0,-.27*k,-.070]],f)
