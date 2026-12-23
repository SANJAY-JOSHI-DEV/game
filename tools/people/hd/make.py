"""usage: make.py <ranger|trailblazer> <work dir> [size]   Builds one hero: clothes, gear, bakes, textures. Writes <work>/<name>.npz + images.
Needs MAKEHUMAN (data folder of makehuman-data), HD_TEX (Poly Haven textures) and RASTER_SO."""
import sys,os,pickle,time,numpy as np
from PIL import Image
from mh import *;from people import SPEC;from garments import *;from surf import *;from feet import *;import dirtlines,bake as bk,paint,face
from mats import rgb
LOOK=dict(ranger=dict(jbase=rgb(47,33,26),jworn=rgb(108,74,49),pants=rgb(38,35,33),pworn=rgb(92,74,56),shirt=rgb(25,25,27),pouch=rgb(50,39,31),lining=rgb(112,94,70)),trailblazer=dict(jbase=rgb(56,36,28),jworn=rgb(118,79,54),pants=rgb(56,54,41),pworn=rgb(104,92,66),shirt=rgb(38,34,33),pouch=rgb(44,37,32),lining=rgb(62,44,34)))
CLOTH={'jacket','pants','shirt','packmain','scarf','hood','bedroll','rollend','cuff','collar','jacketband','zipedge','pantspocket','pantsflap','jacketpocket','jacketflap','pantsplain','webbing'}
DENS=dict(steel=.8,bright=.9,darkmetal=.9,rope=.8,lace=.8,sole=.8,packmain=.8,hood=.7,bedroll=.7,shirt=.75,badge=1.8,dial=1.6,kneepad=1.25,belt=1.1,boot=1.1,webbing=.9,cuff=.9,scarf=1.0,holster=1.1,pouch=1.1,glove=1.1)
def garments(D,sex,W,n):
    f=f'{W}/{n}_wear.pkl'
    if os.path.exists(f): return pickle.load(open(f,'rb'))
    k=D.k;male=sex=='male';g={}
    g['pants']=D.pants(D.hip+.045*k,.30*k,**({} if male else dict(girth=.09,loose=.006)));g['shirt']=D.shirt(D.hip+(.02 if male else .135)*k,(lambda x:D.neck[1]-(.075-.25*x)*k) if male else (lambda x:D.neck[1]-(.150-.8*x)*k));g['jacket']=D.jacket(D.hip+(.10 if male else .19)*k,(lambda y:.05+.02*(y<1.3)) if male else (lambda y:.062+0*y),**({} if male else dict(loose=.014)))
    pickle.dump(g,open(f,'wb'));return g
def tidy(D,g):
    """Layers in order: jacket outside the shirt, sleeve ends inside their cuffs."""
    j=g['jacket'];s=g['shirt'];f=j['fs'][-1];st=tree(s['v'],s['fs'][-1]);v=clear(j['v'],st,.006,.05);v=clear(relax(v,f,1,.5),st,.0045,.05);cu=j['tag'][:,1]>.5
    for sg in(1,-1):
        q=np.nonzero(cu&(v[:,0]*sg>0))[0];c=v[q].mean(0);a=unit((D.wr-D.el)*[sg,1,1]);d=v-c;t=d@a;r=d-t[:,None]*a;rl=np.linalg.norm(r,axis=1);r0=np.linalg.norm(r[q],axis=1).mean();m=(np.abs(t)<.05)&(v[:,0]*sg>.2)&(rl<.12);lim=r0*1.0+np.clip(-t[m]-.030,0,1)*.9;v[m]=c+a*t[m][:,None]+r[m]*np.minimum(1,lim/np.maximum(rl[m],1e-6))[:,None]
    j['v']=v
def hems(o,G):
    """Trouser legs always end outside the boot shafts."""
    th=np.linspace(-np.pi,np.pi,49);R=o.bootup(th*0+.01,th);c=R[:-1].mean(0);d=(R-c)*[1,0,1];a=np.arctan2(d[:,0],d[:,2]);r=np.linalg.norm(d,axis=1);i=np.argsort(a);a=a[i];r=r[i];v=G['v'];top=R[:,1].mean()
    for sg in(1,-1):
        q=(v-c*[sg,1,1])*[sg,0,1];rr=np.linalg.norm(q,axis=1);m=(rr<.2)&(v[:,0]*sg>0)&(v[:,1]<top+.07);need=np.interp(np.arctan2(q[:,0],q[:,2]),a,r,period=2*np.pi)+.013*S(top+.07,top+.015,v[:,1])-.02*S(top+.02,top+.07,v[:,1]);n=np.maximum(rr,need);v[m]+=(q*(n/np.maximum(rr,1e-6)-1)[:,None]*[sg,1,1])[m]
def pieces(n,W):
    s=SPEC[n];h=Human(s['t'],s['h']);D=Dress(h,s['sex']);g=garments(D,s['sex'],W,n);tidy(D,g);o=dress(D,g,s['sex']);o.__dict__.update(LOOK[n]);o.spec=s;o.g=g;b=h.B;hems(o,g['pants'])
    # hidden parts of the shirt are left out
    def cl(q,crease,keep=None,**kw):
        G=g[q];v0=G['v0'];f0=G['fs'][0];u=unwrap(relax(G['v'],G['fs'][-1],6,.5)[:len(v0)],f0,G['fuv'],b.uv);z=np.zeros(u.shape[:2]);c=np.concatenate([u,np.stack([z,z,z+1,z+1],-1)],-1);p=Cloth(q,q,G,c,None,crease=crease,**kw);p.follow='self';p.w0=G['W'];o.L.append(p);return p
    ridge=lambda P,f,sd,w=.09: np.clip(1-np.abs(noise(P*np.array(f),sd,2))/w,0,1)**2
    cl('jacket',lambda P: -.0011*ridge(P,[17,30,20],131)-.0007*ridge(P,[40,52,44],132));cl('pants',lambda P: .0010*noise(P*np.array([22,48,22]),133)-.0010*ridge(P,[15,26,15],134));cl('shirt',lambda P:.0008*noise(P*np.array([30,40,30]),135))
    o.jlines,o.jzips=dirtlines.jacket(D,g['jacket'],o.male);o.plines,_=dirtlines.pants(D,g['pants'],o.male);v,f,_=o.headp.level(0);c=v[np.abs(v[:,0])<.004*o.k];o.nose=c[c[:,2].argmax()];q=c[(c[:,1]<o.nose[1]-.06*o.k)&(c[:,1]>o.nose[1]-.095*o.k)];o.chin=q[q[:,2].argmax()];print('nose',o.nose.round(3),'chin',o.chin.round(3));import hair;H=hair.Hair(o);(H.male if o.male else H.female)();H.save(W,n);o.H=H;return o
def orient(p,o):
    v,f,c=p.level(p.low);n=np.cross(v[f[:,2]]-v[f[:,0]],v[f[:,3]]-v[f[:,1]]);m=v[f].mean(1)
    if p.solid or p.name in('boot','boot_r'): s=np.sum(n*(m-v.mean(0)))
    elif p.name.startswith('tongue'): s=n[:,2].sum()
    elif p.follow=='self' or isinstance(p,Quad) or p.name.endswith('_r') and not p.solid and p.name[:4] in('head','ches','arm_','fing','glov','eye_'): return False
    else:
        w=np.ones(len(f),bool) if p.test is None else p.test(c).mean(1)>.5;s=0
        for a,b,k in zip(m[w],n[w],range(400)): h=o.near.find_nearest(Vector(a));s+=np.array(h[1])@b
    return s<0
def occlusion(L,W,n):
    """Baked shade, kept between runs while the shapes stay the same."""
    import hashlib
    h=hashlib.md5(b''.join(np.round(p.hi[0],4).astype(np.float32).tobytes() for p in L)).hexdigest();f=f'{W}/{n}_ao.pkl'
    if os.path.exists(f):
        q=pickle.load(open(f,'rb'))
        if q[0]==h or os.environ.get('KEEP_AO') and len(q[1])==len(L) and all(len(a)==len(p.hi[0]) for a,p in zip(q[1],L)): return q[1]
    a=bk.vertex_ao([(p.hi[0],p.hi[1]) for p in L],samples=int(os.environ.get('AO','16')));pickle.dump((h,a),open(f,'wb'));return a
def build(n,W,size=2048,only=None):
    t0=time.time();o=pieces(n,W);o.near=tree(np.concatenate([o.all.v]),o.all.f);L=o.L;print('pieces',len(L),'%.0fs'%(time.time()-t0),flush=True);keys={}
    for p in L:
        if orient(p,o):
            if hasattr(p,'lev'): pl=p.level;p.level=lambda k,pl=pl:(lambda r:(r[0],r[1][:,::-1],r[2][:,::-1]))(pl(k))
            p.f=p.f[:,::-1];p.c=p.c[:,::-1];p.rev=not p.rev
        p.sheet=1 if p.mat in CLOTH else 0;p.dens=p.dens*DENS.get(p.mat,1.);p.src=p
        if p.share:
            if p.share in keys and keys[p.share].f.shape==p.f.shape: p.src=keys[p.share]
            else: keys[p.share]=p
    uvf=f'{W}/{n}_uv.pkl';kept=[q for q in L if q.src is q]
    if only and os.path.exists(uvf):  # quick look: same layout as last time, only some pieces painted again
        for q,u in zip(kept,pickle.load(open(uvf,'rb'))): q.__dict__.update(u)
    else:
        b4=[set(q.__dict__) for q in kept]
        for k in(0,1): bk.pack([p for p in kept if p.sheet==k])
        pickle.dump([{k:q.__dict__[k] for k in q.__dict__ if k not in b or k=='uv'} for q,b in zip(kept,b4)],open(uvf,'wb'))
    if only=='layout': return o
    for p in L:
        if p.src is not p: p.uv=p.src.uv[:,::-1] if p.src.rev!=p.rev else p.src.uv
    for p in L: p.lo=p.level(p.low);p.hi=p.level(p.high)
    print('low tris',sum(len(p.lo[1])*2 for p in L),'high tris',sum(len(p.hi[1])*2 for p in L),'%.0fs'%(time.time()-t0),flush=True);ao=occlusion(L,W,n);print('ao %.0fs'%(time.time()-t0),flush=True)
    out=[[np.full((size,size,3),.2,np.float32),np.full((size,size,3),.5,np.float32),np.ones((size,size),np.float32),np.zeros((size,size),bool)] for _ in(0,1)];M=dict(paint.MAT);M.update(face.MAT);px={}
    for p,a in zip(L,ao):
        if p.src is p and (not only or p.mat in only.split(',')): px[p.name]=bk.bake(p,a,size,lambda c,p=p:M[p.mat](c,o),out[p.sheet])
    print('painted %.0fs'%(time.time()-t0),{k:round(v*1000,2) for k,v in px.items() if k in('head','jacket','pants','boot','belt','pack')},flush=True)
    for i,(c,nm,a,m) in enumerate(out):
        c,nm,a=bk.fill(c,m),bk.fill(nm,m),bk.fill(a,m)
        if only:
            c0=np.asarray(Image.open(f'{W}/{n}_c{i}.png'),np.float32)/255;n0=np.asarray(Image.open(f'{W}/{n}_n{i}.png'),np.float32)/255;import scipy.ndimage as nd;g=nd.binary_dilation(m,iterations=2);k=g[...,None];c=np.where(k,c,c0[...,:3]);a=np.where(g,a,c0[...,3]);nm=np.where(k,nm,n0)
        Image.fromarray((np.dstack([c,a])*255+.5).clip(0,255).astype(np.uint8),'RGBA').save(f'{W}/{n}_c{i}.png');Image.fromarray((nm*255+.5).clip(0,255).astype(np.uint8)).save(f'{W}/{n}_n{i}.png')
    save(o,n,W);print('done %.0fs'%(time.time()-t0),flush=True);return o
def save(o,n,W):
    """Low meshes as one list of triangles per sheet, with MakeHuman bone weights."""
    from rig import blink
    S_=[];V=[];F=[];U=[];K=[];Mt=[];Sh=[];Wt=[];Nn=[];off=0
    for p in o.L:
        v,f,c=p.lo;u=bk.uvs(p,p.low)
        if p.src is not p and p.mat=='eye':  # the other eye: every corner takes the place of its mirror image
            w=p.src;a=v[f];b=w.lo[0][w.lo[1]];a=(a-a.mean((0,1)))*[-1,1,1];b=b-b.mean((0,1));fi=np.argmin(((a.mean(1)[:,None]-b.mean(1)[None])**2).sum(-1),1);ci=np.argmin(((a[:,:,None]-b[fi][:,None])**2).sum(-1),2);u=bk.uvs(w,w.low)[fi[:,None],ci]
        nl=normals(v,f)
        if p.follow=='self': w=p.w0[:len(v)]
        elif p.rigid is not None: w=np.repeat(p.rigid[0].weights(p.rigid[1][None],12),len(v),0)
        else: w=p.follow.weights(v)
        tf=bk.tris(f);V.append(v);Nn.append(nl);F.append(tf+off);U.append(bk.tric(u));Wt.append(w.astype(np.float32));off+=len(v);k=len(tf);Sh.append(np.full(k,p.sheet));Mt.append(np.repeat([[p.mat in('face','skin'),paint.METAL.get(p.mat,0),paint.GLOW.get(p.mat,0)]],k,0).astype(np.float32));K.append(np.full(k,o.L.index(p)))
    # the same mesh with the eyes shut
    H=o.D.H;sh=blink(H);p=o.headp;keep=p.v.copy();q=p.src;t=np.argmin(((H.v[None,np.unique(H.B.f[H.body_faces()])]-keep[:,None])**2).sum(-1),1);ui=np.unique(H.B.f[H.body_faces()])[t];p.v=sh[ui];V2=[x for x in V];V2[o.L.index(p)]=p.level(p.low)[0];p.v=keep
    np.savez(f'{W}/{n}.npz',shut=np.concatenate(V2),v=np.concatenate(V),n=np.concatenate(Nn),f=np.concatenate(F),uv=np.concatenate(U),w=np.concatenate(Wt),sheet=np.concatenate(Sh),mask=np.concatenate(Mt),piece=np.concatenate(K),names=[p.name for p in o.L])
if __name__=='__main__':
    if len(sys.argv)>4 and sys.argv[4]=='hair': pieces(sys.argv[1],sys.argv[2]);sys.exit()
    build(sys.argv[1],sys.argv[2],int(sys.argv[3]) if len(sys.argv)>3 else 2048,sys.argv[4] if len(sys.argv)>4 else None)
