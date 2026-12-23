"""Everything the two heroes wear, as pieces that lie on the simulated clothes. X = the person's left, Y up, Z front, metres."""
import numpy as np
from surf import *
from garments import *
from cloth import loops,normals,relax,clear,compact,tree,edges
from mats import rgb
D2=np.pi/180
def ringpath(sk,c,th0,y,n=48,tilt=0,inside=False,R=.7,smooth=3,lift=0.):
    """Closed line around a body part at height y (+ tilt towards the front)."""
    P=[];N=[]
    for i in range(n):
        t=2*np.pi*i/n+th0;d=np.array([np.sin(t),0,np.cos(t)]);yy=y+tilt*np.cos(t);o=np.array([c[0],yy,c[1]])
        if inside: p,m=sk.ray(o,d)
        else: p,m=sk.around(t,yy,c,R)
        if p is None: continue
        m=m if m@d>0 else -m;P.append(p);N.append(unit(m*np.array([1,.3,1])))
    P=np.array(P);N=np.array(N);O=P.copy()
    for _ in range(smooth): P=P*.5+(np.roll(P,1,0)+np.roll(P,-1,0))*.25;N=N*.5+(np.roll(N,1,0)+np.roll(N,-1,0))*.25
    N=unit(N);P=sk.outer(P,N,True)+N*lift;return Path(P,N,True)
def sling(sk,pts,c,n=60,R=.7,smooth=5,closed=False,lift=0.,reach=.03):
    """Line laid on the clothes: directions from c through pts, seen from outside."""
    c=np.array(c,float);D=unit(np.array(pts,float)-c);P=[];N=[]
    for d in unit(spline(D,n,closed)):
        p,m=sk.ray(c+d*R,-d)
        if p is None: continue
        P.append(p);N.append(m if m@d>0 else -m)
    P=np.array(P);N=np.array(N);r=np.linalg.norm(P-c,axis=1);ok=np.array([abs(r[i]-np.median(r[max(0,i-4):i+5]))<.045 for i in range(len(r))]);P=P[ok];N=N[ok]
    for _ in range(smooth): P[1:-1]=P[1:-1]*.5+(P[:-2]+P[2:])*.25;N[1:-1]=N[1:-1]*.5+(N[:-2]+N[2:])*.25
    N=unit(N);P=sk.outer(P,N,closed,reach)+N*lift;return Path(P,N,closed)
def sweep(name,mat,P,fn,nt,ns,closed=False,size=None,flip=False,**k):
    """Surface over (t along the points P, s across). fn(t,s) -> positions; size = metres (long, across)."""
    q=[];f=[];c=[];L,W=size;m=ns+1
    if closed:
        for i in range(nt):
            for j in range(m): q.append([np.cos(2*np.pi*i/nt),np.sin(2*np.pi*i/nt),j/ns])
    else:
        for i in range(nt+1):
            for j in range(m): q.append([i/nt,0,j/ns])
    for i in range(nt):
        i2=(i+1)%nt if closed else i+1
        for j in range(ns): f.append([i*m+j,i2*m+j,i2*m+j+1,i*m+j+1]);c.append([loc((i+a)/nt*L,(j+b)/ns*W,((i+a)/nt-.5)*L,((j+b)/ns-.5)*W,L/2,W/2) for a,b in((0,0),(1,0),(1,1),(0,1))])
    g=(lambda q: fn((np.arctan2(q[:,1],q[:,0])/(2*np.pi))%1,q[:,2])) if closed else (lambda q: fn(q[:,0],q[:,2]))
    return Piece(name,mat,q,f,c,g,flip=flip,**k)
def solid(p): p.solid=True;return p
def test(p,f): p.test=f;return p
class Outfit:
    def __init__(s,D,g,sex):
        """D: Dress; g: simulated garments (pants, jacket, shirt)."""
        s.D=D;s.sex=sex;s.k=D.k;s.g=g;s.L=[];s.male=sex=='male'
        t=lambda q: (q['v'],q['fs'][-1],q['W']);s.under=Skin([t(g['shirt']),t(g['pants'])]);s.top=Skin([t(g['shirt']),t(g['jacket'])]);s.all=Skin([t(g[x]) for x in('shirt','pants','jacket')]);s.pants=Skin([t(g['pants'])]);s.jk=Skin([t(g['jacket'])]);s.body=Skin([(D.bv,D.bf,D.H.W[:1].repeat(len(D.bv),0))])
        v,f,u=compact(D.H.v,D.H.B.f[D.H.body_faces()]);s.skin=Skin([(v,f,D.H.W[u])])
    def add(s,p,sk=None,rigid=None):
        """sk: clothes whose movement the piece follows; rigid: point whose movement the whole piece takes over."""
        p.follow=sk;p.rigid=rigid;s.L.append(p);return p
    # ---- small parts
    def buckle(s,p,n,up,w,h,sk,mat='steel',bars=1,share=None,r=.0024):
        o,R=frame(p+np.asarray(n)*.004,n,up);q=spline(np.array([[-w/2,-h*.36],[-w/2,h*.36],[-w*.40,h/2],[w*.40,h/2],[w/2,h*.36],[w/2,-h*.36],[w*.40,-h/2],[-w*.40,-h/2]])*1.04,28,True);P=o+q[:,:1]*R[:,0]+q[:,1:]*R[:,1];N=np.repeat(R[:,2][None],len(P),0);key=f'buckle{w:.3f}'
        s.add(tube('buckle',mat,Path(P,N,True),r,seg=16,n=5,squash=.8,high=2,share=key+'f'),rigid=(sk,p))
        for b in np.linspace(-1,1,bars+2)[1:-1]:
            P=np.array([o+R[:,0]*x+R[:,1]*b*h/2+R[:,2]*(.002-.003*(x/(w/2))**2) for x in np.linspace(-w/2,w/2,5)]);s.add(tube('bar',mat,Path(P,np.repeat(R[:,2][None],5,0)),r*.8,seg=2,n=4,high=2,share=key+'b'),rigid=(sk,p))
    def pouch(s,p,n,size,mat,sk,flap=.46,tag='pouch',up=(0,1,0),puff=.12,strapmat=None,share=None):
        w,h,d=size;n=np.asarray(n,float)*np.array([1,.25,1]);o,R=frame(p,n,up);c=o+R[:,2]*d*.46;r=(sk,p);sh=(lambda x: (share+x) if share else None)
        s.add(sbox(tag,mat,(c,R),(w,h,d),(3,4,2),7,puff,back=False,share=sh('b')),rigid=r)
        fh=h*flap;s.add(sbox(tag+'_flap',mat,(c+R[:,1]*(h/2-fh/2+.006)+R[:,2]*.0035,R),(w*1.05,fh,d*1.05),(3,2,2),9,puff*.9,back=False,share=sh('f')),rigid=r)
        x=np.linspace(0,1,8);P=c+R[:,2]*(d/2*(1+puff)+.007)+R[:,1]*(h*.36-x*h*.62)[:,None];s.add(ribbon(tag+'_strap',strapmat or mat,Path(P,np.repeat(R[:,2][None],8,0)),w*.24,.003,seg=3,high=2,share=sh('s')),rigid=r);s.buckle(c+R[:,2]*(d/2*(1+puff)+.007)-R[:,1]*h*.08,R[:,2],R[:,1],w*.30,.014,sk,share=sh('k'),r=.0018)
        return o,R
    def strapbuckle(s,path,t,w,h,sk,bars=1,mat='steel'): p,T,S_,N=[a[0] for a in path.at(np.array([t]))];s.buckle(p+N*.003,N,T,w,h,sk,mat,bars)
    # ---- jacket trims, all grown from the garment's own edges
    def jacket(s):
        g=s.g['jacket'];f=g['fs'][-1];v=g['v'];tg=g['tag'];nn=normals(v,f);k=s.k;male=s.male;ax=s.D.neck
        for lp in loops(f):
            q=lp[:-1] if lp[0]==lp[-1] else lp;kind=tg[q].argmax(1);kind[tg[q].max(1)<.3]=2
            if (kind==1).mean()>.7: s.cuff(v[q],nn[q]);continue
            n=len(q);corner=[i for i in range(n) if kind[i]!=kind[i-1]];q=np.roll(q,-corner[0]);kind=np.roll(kind,-corner[0]);i=0
            while i<n:
                j=i
                while j<n and kind[j]==kind[i]: j+=1
                run=q[i:min(j+1,n)] if j<n else np.append(q[i:],q[0]);K=kind[i];i=j
                if len(run)<6: continue
                if K==2: s.zipedge(v[run],nn[run])
                elif K==0: s.hemband(v[run],nn[run])
                elif K==3: s.collar(v[run],nn[run])
    def cuff(s,P,N):
        c=P.mean(0);sg=np.sign(c[0]);a=unit((s.D.wr-s.D.el)*np.array([sg,1,1]));d=P-c;d-=(d@a)[:,None]*a;o=np.argsort(np.arctan2(d@np.cross(a,[0,1.,0]),d@np.cross(a,np.cross(a,[0,1.,0]))));r0=np.linalg.norm(d,axis=1).mean();e1=unit(np.cross([0,0,1.],a));e2=np.cross(a,e1);W=.058*s.k;Lr=2*np.pi*r0
        prof=np.array([[-.55,-.006],[-.62,.001],[-.55,.0085],[-.2,.0115],[.2,.0115],[.52,.009],[.60,.002],[.52,-.007],[.2,-.012]]);l=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(prof*[W,1],axis=0),axis=1))]);l/=l[-1]
        def fn(t,q):
            th=2*np.pi*t;x=np.interp(q,l,prof[:,0])*W;r=r0*1.03+np.interp(q,l,prof[:,1]);dr=unit(np.cos(th)[:,None]*e1+np.sin(th)[:,None]*e2);p=c+a*(-.004)+dr*r[:,None]+a*x[:,None];w=noise(np.stack([np.cos(th)*3.2,np.sin(th)*3.2,x*46+sg],-1),61)*.0042*np.clip(np.interp(q,l,prof[:,1])/.008,0,1)+noise(np.stack([np.cos(th)*1.2,np.sin(th)*1.2,x*8],-1),62)*.004;return p+dr*w[:,None]+a*(noise(np.stack([np.cos(th)*2,np.sin(th)*2,x*3],-1),63)*.004)[:,None]
        s.add(solid(sweep('cuff','cuff',P,fn,16,8,True,(Lr,.13*s.k),flip=sg<0,share='cuff')),sk=s.jk)
    def zipedge(s,P,N):
        if P[0,1]>P[-1,1]: P=P[::-1];N=N[::-1]
        sg=np.sign(P[len(P)//2,0]);pa=Path(P,N,smooth=6);pa.inn=sg
        # profile: from 20 mm inside the outer face, over the edge, back 12 mm on the inner face
        pr=np.array([[.021,.0008],[.0205,.0026],[.010,.0030],[.0075,.0022],[.001,.0030],[-.003,.0008],[.000,-.0022],[.012,-.0030]]);l=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(pr,axis=0),axis=1))]);l/=l[-1]
        def fn(t,q):
            p,T,S_,n=pa.at(t);o=np.interp(q,l,pr[:,0]);h=np.interp(q,l,pr[:,1]);side=S_*np.sign((S_[:,0]*sg).mean());teeth=np.where((o<.0066)&(h>.001),(np.abs((t*pa.len/.0045)%1-.5)>.22)*.0011,0);return p+side*o[:,None]+n*(h+teeth)[:,None]
        s.add(test(sweep('zip','zipedge',P,fn,18,7,False,(pa.len,.042),flip=sg<0,high=4,share=None),lambda c:c[...,3]<-.004),sk=s.jk)
    def hemband(s,P,N):
        pa=Path(P,N,smooth=10);W=.046*s.k;pr=np.array([[-.012,-.004],[-.013,.002],[-.008,.0075],[.2*W,.0085],[.8*W,.0085],[W-.004,.007],[W,.001]]);l=np.linspace(0,1,len(pr))
        sgn=np.sign(P[0,0]-P[-1,0])
        def fn(t,q): p,T,S_,n=pa.at(t);n=unit(n*[1,.1,1]);o=np.interp(q,l,pr[:,0]);h=np.interp(q,l,pr[:,1]);w=noise(np.stack([t*pa.len*70,o*20,t*0],-1),71)*.0022*np.clip(h/.006,0,1);return p*[1,0,1]+[0,1,0]*(P[:,1].mean()+o)[:,None]+n*(h+w)[:,None]
        s.add(sweep('hem','jacketband',P,fn,28,5,False,(pa.len,.062),flip=sgn>0),sk=s.jk)
    def collar(s,P,N):
        male=s.male;k=s.k;pa=Path(P,N,smooth=8);ax=np.array([0,0,P[:,2].mean()*.35+.0]);sgn=np.sign(P[0,0]-P[-1,0]);H=.030*k;W=(.060 if male else .066)*k
        jt=s.jk.t
        def fn(t,q):
            p,T,S_,n=pa.at(t);o=unit((p-ax)*[1,0,1]);fr=np.abs(t*2-1);h=H*(1-.35*fr**4);u=np.clip(q/.36,0,1);w=np.clip((q-.36)/.64,0,1);lap=W*(1+.55*fr**3);a=np.minimum(np.pi*u,np.pi);rise=h*np.sin(np.minimum(a,np.pi/2));x=p+[0,1,0]*(rise-.006)[:,None]+o*(-.004+.010*(1-np.cos(a))*.5+.004*u)[:,None]
            down=lap*w;dir_=unit(o*.72+np.array([0,-1,0])*(.62+.25*fr)[:,None]);x=x+dir_*down[:,None];wob=noise(np.stack([t*5,w*1.4,t*0],-1),81)*.006*w;x=x+o*wob[:,None];m=w>.0
            if m.any(): x[m]=clear(x[m],jt,.007+.003*w[m],.05)
            return x
        raw=fn;gt=np.linspace(0,1,64);gq=np.linspace(0,1,20);A,B_=np.meshgrid(gt,gq,indexing='ij');G=raw(A.ravel(),B_.ravel()).reshape(64,20,3)
        for _ in range(10):
            M=G.copy();M[1:-1]=G[1:-1]*.4+(G[:-2]+G[2:])*.3;K=M.copy();K[:,1:-1]=M[:,1:-1]*.6+(M[:,:-2]+M[:,2:])*.2;w_=S(.30,.45,gq)[None,:,None];G=G*(1-w_)+K*w_
        from scipy.interpolate import RectBivariateSpline as RB
        sp=[RB(gt,gq,G[...,i],kx=3,ky=3) for i in range(3)];fn=lambda t,q: np.stack([a.ev(t,q) for a in sp],1)
        s.add(test(sweep('collar','collar',P,fn,16,7,False,(pa.len,H+W*1.25),flip=sgn>0),lambda c:c[...,3]>0),sk=s.jk)
    def hood(s):
        k=s.k;c=s.D.neck;n=60;th=np.linspace(-118*D2,118*D2,n)+np.pi;rx=.088*k;rz=.082*k;P=np.stack([np.sin(th)*rx*1.12,c[1]-.012*k-.040*k*np.cos(th-np.pi)**2*1.+.0*th,c[2]-.018*k+np.cos(th)*rz*1.12],1);N=unit((P-[0,c[1],c[2]])*[1,0,1]+[0,.5,0]);pa=Path(P,N);L=pa.len
        r=lambda t: (.014+.026*np.sin(np.pi*t)**.8)*k
        s.add(tube('hood','hood',pa,r,seg=18,n=8,squash=.72,cap=True,disp=lambda t,a: .0055*np.sin(a*2+noise(np.stack([t*6,t*0,t*0],-1),91)*5)*np.sin(np.pi*t)+noise(np.stack([t*20,np.cos(a)*1.4,np.sin(a)*1.4],-1),92)*.005,high=4),sk=s.top)
    def scarf(s):
        k=s.k;c=s.D.neck
        for i,(ry,rx,rz,dy,r,dr,ph) in enumerate(((.012,.079,.083,.030,.0215,.035,0.),(-.022,.092,.098,.052,.024,.030,1.7),(-.006,.086,.088,.066,.018,.02,3.1))):
            th=np.linspace(0,2*np.pi,64,endpoint=False);f=np.clip(np.cos(th),0,1);P=np.stack([np.sin(th)*rx*k,c[1]+(ry-dy*f**1.6)*k+.004*np.sin(2*th+ph),c[2]+(.006+np.cos(th)*rz+.012*f)*k],1);P=clear(P,s.D.skin,.6*r*k,.08);N=unit((P-[0,c[1],c[2]])*[1,0,1]+[0,.35,0]);pa=Path(P,N,True)
            R=lambda t,r=r,ph=ph: r*k*(1+.18*np.sin(2*np.pi*t*2+ph)+.15*np.sin(2*np.pi*t*3+ph*2))
            s.add(tube('scarf%d'%i,'scarf',pa,R,seg=22,n=8,squash=.78,disp=lambda t,a,ph=ph: k*(.0042*np.sin(a*5+np.sin(2*np.pi*t*2+ph)*2.2+ph)+.0030*np.sin(a*9-np.sin(2*np.pi*t*3)*2)+.004*noise(np.stack([np.cos(2*np.pi*t)*5,np.sin(2*np.pi*t)*5,np.cos(a)+ph],-1),95)),high=4),sk=s.top)
    # ---- belt line
    def belt(s):
        k=s.k;male=s.male;y=s.D.hip+(.026 if male else .012)*k;s.by=y;c=(0,s.g['pants']['v'][:,2].mean()*.0);W=(.044 if male else .050)*k
        pa=ringpath(s.under,c,np.pi,y,60,tilt=-.006 if male else -.012,smooth=8,lift=.001);s.beltpath=pa;s.add(ribbon('belt','belt',pa,W,.0055,seg=36,high=3),sk=s.pants)
        p,n=s.at(3 if male else -8,y);s.buckle(p,n,(0,1,0),.048*k,.048*k,s.pants,'steel',1,r=.0032)
        for a in (-55,-28,28,60,100,140,-140,-100):
            p,n=s.at(a,y);u=np.array([0,1.,0]);P=np.array([p+u*x+n*(.0045 if abs(x)<W*.62 else 0) for x in np.array([-1,-.8,-.5,.5,.8,1])*W*.72]);s.add(ribbon('loop','pantsplain',Path(P,np.repeat(n[None],6,0)),.013,.003,seg=5,high=2,share='loop'),rigid=(s.pants,p))
    def at(s,deg,y,lift=.006,sk=None):
        p,n=(sk or s.under).around(deg*D2,y);n=unit(n*[1,.0,1]);return p+n*lift,n
    def carabiner(s,p,n,sc=1.,sk=None):
        k=s.k*sc;o,R=frame(p,n);q=spline(np.array([[-.013,.030],[.004,.036],[.015,.026],[.013,-.026],[.002,-.036],[-.014,-.028]])*k,28,True);P=o+q[:,:1]*R[:,0]+q[:,1:]*R[:,1];s.add(tube('carabiner','bright',Path(P,np.repeat(R[:,2][None],28,0),True),.0040*k,seg=20,n=6,high=2),rigid=(sk or s.pants,p))
    def lantern(s,p,n):
        k=s.k;o,R=frame(p,n);r=(s.pants,p);o=o+R[:,2]*.030*k;A=(o,R)
        s.add(lathe('lampbase','darkmetal',A,np.array([[.001,-.076],[.024,-.075],[.026,-.070],[.026,-.052],[.022,-.048],[.001,-.047]])*k,12,high=2),rigid=r);s.add(lathe('glass','glass',A,np.array([[.0185,-.049],[.0205,-.03],[.0205,.012],[.0185,.026]])*k,12,high=2),rigid=r);s.add(lathe('lamptop','darkmetal',A,np.array([[.001,.024],[.024,.025],[.026,.029],[.026,.040],[.018,.052],[.008,.058],[.001,.060]])*k,12,high=2),rigid=r)
        for a in range(4): t=a*np.pi/2+.4;x=np.array([np.cos(t),0,np.sin(t)])*.0245*k;P=np.array([o+R@(x+[0,h*k,0]) for h in(-.055,-.02,.0,.032)]);s.add(tube('lampbar','darkmetal',Path(P,np.repeat((R@unit(x))[None],4,0)),.0019,seg=2,n=4,high=2,share='lampbar'),rigid=r)
        q=np.linspace(0,np.pi,14);P=o+(R@np.stack([np.cos(q)*.015*k,.056*k+np.sin(q)*.026*k,q*0])).T;s.add(tube('lamphandle','steel',Path(P,np.repeat(R[:,2][None],14,0)),.0017,seg=8,n=4,high=2),rigid=r)
        x=np.linspace(0,1,6);P=o+R[:,1]*((.074+.05*x)*k)[:,None]-R[:,2]*(.022*k*x)[:,None];s.add(ribbon('lampstrap','belt',Path(P,np.repeat(R[:,2][None],6,0)),.018*k,.003,seg=3,high=2),rigid=r)
    def bottle(s,o,R,rig,k=1.):
        k=k*s.k;A=(o,R);s.add(lathe('bottle','bottle',A,np.array([[.001,-.100],[.030,-.100],[.0345,-.095],[.0355,-.088],[.0355,.050],[.033,.062],[.024,.074],[.0185,.080],[.0185,.088]])*k,14,high=2),rigid=rig);s.add(lathe('cap','darkmetal',A,np.array([[.0185,.086],[.0215,.087],[.0215,.106],[.018,.112],[.001,.113]])*k,12,high=2),rigid=rig)
        q=np.linspace(0,np.pi,12);P=o+(R@np.stack([np.cos(q)*.012*k,.110*k+np.sin(q)*.018*k,q*0])).T;s.add(tube('bottlering','steel',Path(P,np.repeat(R[:,2][None],12,0)),.0022,seg=8,n=4,high=2),rigid=rig)
        for y in(-.045,.030): t=np.linspace(0,2*np.pi,30,endpoint=False);x=np.stack([np.sin(t),0*t,np.cos(t)],1);P=o+(x*.0358*k+[0,y*k,0])@R.T;s.add(ribbon('bottleband','belt',Path(P,x@R.T,True),.013*k,.0025,seg=14,high=2,share='bottleband'),rigid=rig)
    def hips(s):
        k=s.k;y=s.by;P=s.pants
        if s.male:
            p,n=s.at(-34,y-.020*k);s.pouch(p,n,(.066*k,.098*k,.036*k),'pouch',P,share='pa')
            p,n=s.at(-62,y-.016*k);s.pouch(p,n,(.054*k,.088*k,.034*k),'pouch',P,share='pb');p,n=s.at(-88,y-.016*k);s.pouch(p,n,(.054*k,.088*k,.034*k),'pouch',P,share='pb')
            p,n=s.at(17,y-.052*k,.012);s.carabiner(p,n);p,n=s.at(44,y-.140*k,.004);s.lantern(p,n);p,n=s.at(100,y-.040*k,.002);o,R=frame(p+n*.036*k,n,(0,1,.08));s.bottle(o,R,(P,p),.95)
        else:
            p,n=s.at(-36,y+.004*k);s.pouch(p,n,(.056*k,.064*k,.026*k),'pouch',P,share='pc',flap=.5);p,n=s.at(-66,y-.004*k);s.pouch(p,n,(.058*k,.084*k,.034*k),'pouch',P,share='pb');p,n=s.at(-94,y-.004*k);s.pouch(p,n,(.058*k,.084*k,.034*k),'pouch',P,share='pb')
            p,n=s.at(52,y-.010*k);s.pouch(p,n,(.040*k,.090*k,.028*k),'pouch',P,share='pd');p,n=s.at(76,y-.008*k);s.pouch(p,n,(.050*k,.084*k,.032*k),'pouch',P,share='pe')
            p,n=s.at(-30,y-.075*k,.012);s.carabiner(p,n,.95)
    # ---- legs
    def leg(s,y,sg): c=s.D.legaxis(np.array(y),np.array(sg*1.));return c
    def legpoint(s,deg,y,sg,lift=0.):
        c=s.leg(y,sg);t=deg*D2;d=np.array([np.sin(t),0,np.cos(t)]);p,n=s.pants.ray(np.array([c[0],y,c[2]]),d);return p+d*lift,d
    def legstrap(s,y,sg,w,mat='belt',tilt=0,name='legstrap',share=None,buckle=0.,seg=22,lift=.001):
        c=s.leg(y,sg);pa=ringpath(s.pants,(c[0],c[2]),np.pi*(1 if sg>0 else 1),y,44,tilt=tilt,inside=True,smooth=6,lift=lift);s.add(ribbon(name,mat,pa,w,.004,seg=seg,high=2,share=share),sk=s.pants)
        if buckle is not None: s.strapbuckle(pa,(buckle/360.)%1,w*.92,w*.92,s.pants,1)
        return pa
    def legs(s):
        k=s.k;D=s.D;kn=D.kn[1];male=s.male;P=s.pants
        # right thigh: holster and two leather straps
        y0=(.735 if male else .755)*k;s.legstrap(y0,-1,.030*k,share='ls1',buckle=205);s.legstrap(y0-.088*k,-1,.028*k,share='ls2',buckle=205)
        p,n=s.legpoint(-88,y0-.030*k,-1,.004);o,R=frame(p,n);c=o+R[:,2]*.018*k
        s.add(sbox('holster','holster',(c-R[:,0]*(-.030*k),R),(.056*k,.205*k,.032*k),(3,5,2),7,.10,back=False),rigid=(P,p));s.pouch(p-R[:,0]*.034*k+R[:,1]*.012*k,n,(.066*k,.165*k,.034*k),'pouch',P,share='pt',flap=.36)
        if male: s.add(lathe('knife','knife',(c+R[:,0]*.030*k+R[:,2]*.002+R[:,1]*.118*k,R),np.array([[.001,-.055],[.012,-.050],[.0115,.0],[.013,.030],[.010,.040],[.001,.042]])*k,8,high=3),rigid=(P,p))
        else:
            for dx,h in((-.012,.02),(.012,.0)): s.add(sbox('mag','darkmetal',(c+R[:,0]*(.030*k+dx*k)+R[:,1]*(.112+h)*k,R),(.017*k,.06*k,.016*k),(2,2,1),6,0,high=2,share='mag'),rigid=(P,p))
        # drop strap from the belt
        a=s.at(-84,s.by-.02*k,.004,P);b=s.legpoint(-84,y0+.080*k,-1,.010);x=np.linspace(0,1,8)[:,None];Q=a[0]*(1-x)+b[0]*x+np.array([-.006,0,0])*np.sin(np.pi*x);s.add(ribbon('drop','belt',Path(P.outer(Q,np.repeat(b[1][None],8,0)),np.repeat(b[1][None],8,0)),.026*k,.0035,seg=4,high=2),sk=P)
        # left thigh: cargo pocket
        if male: y=.715*k;deg=78;S_=(.115*k,.165*k)
        else: y=.700*k;deg=86;S_=(.060*k,.180*k);s.legstrap(.780*k,1,.024*k,tilt=.020*k,share=None,buckle=150)
        p,n=s.legpoint(deg,y,1);A=frame(p,n);cast=lambda q,m: P.cast(q,m,.08,.05);bulge=lambda a,b: (.004+.017*np.clip((1-np.abs(a)**3.5)*(1-np.abs(b)**4),0,1)**.6)*(1+.12*noise(np.stack([a*2.5,b*3,a*0],-1),101))
        s.add(decal('cargo','pantspocket',A,S_,cast,(4,5),bulge,rounded(.22)),sk=P);A2=(p+A[1][:,1]*S_[1]*.36,A[1]);s.add(decal('cargoflap','pantsflap',A2,(S_[0]*1.05,S_[1]*.32),cast,(4,2),lambda a,b:.024-.004*np.abs(a)**3-.006*np.clip(-b,0,1)*0,rounded(.18)),sk=P)
        x=np.linspace(0,1,6)[:,None]
        for dx in((-.028,.028) if male else (0.,)): Q=p+A[1][:,0]*dx*k+A[1][:,1]*(S_[1]*(.30-.42*x))+n*0.;h_=cast(Q,n);Q=h_+n*(.0235 if male else .0245);s.add(ribbon('cargostrap','belt',Path(Q,np.repeat(n[None],6,0)),.014*k,.003,seg=3,high=2,share='cargostrap'),sk=P)
        # knee pads
        for sg in(1,-1):
            p,n=s.legpoint(6*sg,kn+.012*k,sg);n=unit(n+[0,.06,0]);o,R=frame(p,n);R=R*np.array([sg,1,1]);W=(.108 if male else .102)*k;H=(.150 if male else .158)*k
            def pad(a,b): m=np.maximum(np.abs(a),np.abs(b));rim=S(1.,.95,m);o_=np.maximum(np.abs(a),np.maximum(np.abs(b),(np.abs(a)+np.abs(b))*.70));face=S(.86,.70,o_);dome=np.clip(1-(a*a*.75+b*b*.55),0,1);cr=np.maximum(np.abs(a)*1.15,np.abs(b)*.9);return .005*rim+.0065*face+.010*dome*face+.0025*S(.60,.52,cr)*face
            s.add(decal('kneepad','kneepad',(o,R),(W,H),lambda q,m:relaxcast(P,q,m),(8,10),pad,rounded(.42),lift=.006,share='kneepad',high=3),rigid=(P,p-[0,.0,0]))
            for dy in(.045,-.050): s.legstrap(kn+.012*k+dy*k,sg,.020*k,mat='webbing',name='kneestrap',share='kneestrap',buckle=None,seg=14,lift=-.001)
    # ---- chest and back
    def straps(s):
        k=s.k;D=s.D;male=s.male;y=D.sh[1];T=s.all;s.sp={}
        for sg in(1,-1):
            x=(.112 if male else .098)*k;c=(sg*.085*k,y-.17*k,-.005)
            pts=[(sg*x*.8,y-.10*k,-.17),(sg*x*.9,y+.02*k,-.12),(sg*x*.95,y+.12*k,-.01),(sg*x,y+.03*k,.11),(sg*x*1.08,y-.09*k,.16),(sg*x*1.32,y-.20*k,.13),(sg*x*1.75,y-.27*k,.02),(sg*x*1.6,y-.31*k,-.10)]
            pa=sling(T,pts,c,64,smooth=6,lift=.001);e=np.array([sg*.120*k,y-.355*k,s.packz-.03*k]);t_=np.linspace(0,1,14)[1:,None];p1=pa.P[-1];x_=p1*(1-t_)+e*t_+np.array([sg*.012,-.01,0])*np.sin(np.pi*t_);n_=unit(pa.N[-1]*(1-t_)+np.array([sg*.8,-.5,.0])*t_);pa=Path(np.concatenate([pa.P[::4],x_]),np.concatenate([pa.N[::4],n_]),smooth=3);s.sp[sg]=pa;s.add(ribbon('packstrap','webbing',pa,.042*k,.0060,seg=22,high=3,share='packstrap'),sk=s.top);s.add(ribbon('packstrap2','belt',Path(pa.P[45:140]+pa.N[45:140]*.0058,pa.N[45:140]),.020*k,.003,seg=12,high=2,share='packstrap2'),sk=s.top)
            for t in((.50,.62) if male else (.50,)): p,T_,S_,N=[a[0] for a in pa.at(np.array([t]))];s.buckle(p+N*.010,N,T_,.046*k,.034*k,s.top,'steel',2)
        if male:
            pts=[(.10*k,y+.10*k,-.06),(.095*k,y+.09*k,.02),(.075*k,y-.03*k,.14),(.0,y-.14*k,.16),(-.10*k,y-.24*k,.14),(-.17*k,y-.31*k,.06),(-.17*k,y-.33*k,-.05)];pa=sling(T,pts,(0,y-.18*k,0),60,smooth=8,lift=.003);s.add(ribbon('chest','belt',pa,.036*k,.005,seg=22,high=3),sk=s.top);p,T_,S_,N=[a[0] for a in pa.at(np.array([.47]))];s.buckle(p+N*.006,N,T_,.040*k,.030*k,s.top,'steel',2)
            p,T_,S_,N=[a[0] for a in s.sp[-1].at(np.array([.50]))];o,R=frame(p+N*.026,unit(N*[1,.2,1]),(0,1,0));r=(s.top,p);s.add(sbox('radio','radio',(o-R[:,1]*.012*k,R),(.044*k,.082*k,.026*k),(3,4,2),9,.02),rigid=r);s.add(lathe('antenna','rubber',(o+R[:,0]*(-.013*k)+R[:,1]*.055*k,R),np.array([[.0065,-.03],[.0065,-.008],[.0045,-.004],[.004,.048],[.001,.052]])*k,8,high=2),rigid=r);s.add(lathe('knob','rubber',(o+R[:,0]*(.010*k)+R[:,1]*.034*k,R),np.array([[.006,-.008],[.006,.006],[.001,.007]])*k,8,high=2),rigid=r)
    def pack(s):
        k=s.k;D=s.D;male=s.male;yc=D.sh[1]-(.165 if male else .175)*k;T=s.jk;z=min(T.around(np.pi+a,yc+b)[0][2] for a in(-.25,0,.25) for b in(-.1,0,.1));R=np.array([[-1,0,0],[0,1,0],[0,0,-1.]]).T;a=.07;ca,sa=np.cos(a),np.sin(a);R=R@np.array([[1,0,0],[0,ca,sa],[0,-sa,ca]]);r=(T,np.array([0,yc,z]));dp=(.150 if male else .140)*k;w,h=(.285 if male else .262)*k,(.430 if male else .400)*k;o=np.array([0,yc,z-dp/2-.004]);mat='packmain';wr=lambda f,am,sd: (lambda v: am*noise(np.stack([v[:,0]*f,v[:,1]*f*1.6,v[:,2]*f],-1),sd))
        X,Y,Z=R.T;s.packat=(o,R,w,h,dp,r);s.packz=z
        s.add(sbox('pack',mat,(o,R),(w,h,dp),(5,6,3),6,.09,disp=wr(3,.011,111)),rigid=r);s.add(sbox('packlid',mat,(o+Y*(h/2+.012*k)+Z*.012*k,R),(w*1.03,.105*k,dp*1.12),(5,3,3),5,.10,disp=wr(3.4,.010,112)),rigid=r)
        s.pouch(o-Y*.075*k+Z*(dp/2+.004),Z,(.195*k,.190*k,.050*k),mat,T,tag='packpocket',flap=.36,strapmat='webbing')
        for sg in(1,-1): s.add(sbox('packside',mat,(o+X*sg*(w/2+.018*k)-Y*.085*k,R@np.diag([sg,1,1])),(.050*k,.190*k,dp*.72),(2,4,3),6,.10,disp=wr(3,.007,113),share='packside'),rigid=r)
        for x in(-.082,.082):
            q=np.array([[-.30,-.51],[.2,-.53],[.56,-.44],[.60,-.2],[.60,.1],[.60,.36],[.64,.52],[.45,.68],[.0,.71],[-.35,.68]]);q=spline(q,40);P=o+X*x*k+Y*(q[:,1:]*h)+Z*(q[:,:1]*dp);t=unit(np.gradient(P,axis=0));N=np.cross(X,t);N=N*np.sign((N*(P-o)).sum(1,keepdims=True));s.add(ribbon('packwrap','webbing',Path(P,unit(N),smooth=3),.024*k,.004,seg=18,high=2,share='packwrap'),rigid=r);s.buckle(o+X*x*k+Y*h*.30+Z*(dp*.60+.008),Z,Y,.030*k,.024*k,T,'steel',1)
        # things tied to the pack
        if male:
            s.ropecoil(o-X*(-1)*(w/2+.058*k)*1.+Y*.03*k+Z*.0,np.stack([Z,Y,X],1),r,(.046*k,.105*k))
        else:
            c=o+X*(w/2+.052*k)+Y*(.155*k)-Z*.005;s.bedroll(c,R,r);s.ropecoil(o+X*(w/2+.052*k)+Y*(-.005*k)+Z*.01*k,np.stack([Z,Y,X],1),r,(.042*k,.080*k));o2=o+X*(w/2+.062*k)-Y*.185*k+Z*.004;s.bottle(o2,np.stack([X,Y,Z],1),r,1.)
    def ropecoil(s,o,R,rig,sz):
        """Oval coil with a few turns side by side and a wrap in the middle."""
        k=s.k;n=5;a=np.linspace(0,2*np.pi*n,n*36);rr=np.random.RandomState(5);off=(a/(2*np.pi)-n/2)*.0098*k;w=1+.07*np.sin(a*.37+1)+.05*np.sin(a*1.31);P=np.stack([np.cos(a)*sz[0]*w,np.sin(a)*sz[1]*(1+.04*np.sin(a*.6)),off+.004*np.sin(a*2.2)],1);P=o+P@R.T;N=unit(np.stack([np.cos(a),np.sin(a),a*0],1)@R.T);s.add(tube('rope','rope',Path(P,N,n=900),.0053*k,seg=n*17,n=5,high=2,disp=None),rigid=rig)
        b=np.linspace(0,2*np.pi*4,90);P=np.stack([sz[0]*.92+np.cos(b)*.011*k,(b/(2*np.pi)-2)*.0098*k,np.sin(b)*.030*k],1)*[1,1,1]
        for sg in(1,-1): Q=P*[sg,1,1];s.add(tube('ropewrap','rope',Path(o+Q@R.T,unit(np.stack([np.cos(b)*sg,b*0,np.sin(b)],1)@R.T),n=400),.0050*k,seg=30,n=5,high=2,share='ropewrap'),rigid=rig)
        t=np.linspace(0,1,10);P=np.stack([sz[0]*.9+t*0,-t*.12*k-.01,.012+.012*np.sin(t*4)],1);s.add(tube('ropeend','rope',Path(o+P@R.T,np.repeat(R[:,2][None],10,0)),.0050*k,seg=8,n=5,high=2,cap=True),rigid=rig)
    def bedroll(s,c,R,rig):
        k=s.k;X,Y,Z=R.T;L=.26*k;r=.050*k;turn=3.2;th=np.linspace(0,2*np.pi*turn,90)
        s.add(lathe('roll','bedroll',(c,np.stack([X,Z,-Y],1)),np.array([[r*.97,-L/2],[r,-L/2+.004],[r*1.02,-L*.2],[r*1.0,L*.2],[r,L/2-.004],[r*.97,L/2]]),14,high=3),rigid=rig)
        for e in(-1,1): s.add(lathe('rollend','rollend',(c+Z*e*(L/2-.001),np.stack([X,Z*e,-Y*e],1)),np.array([[r*.985,-.002],[r*.95,.002],[r*.55,.001],[.0008,0]]),14,high=3,share='rollend'),rigid=rig)
        for z in(-.075,.075): t=np.linspace(0,2*np.pi,30,endpoint=False);x=X*np.cos(t)[:,None]+Y*np.sin(t)[:,None];s.add(ribbon('rollstrap','belt',Path(c+Z*z*k+x*(r*1.02),x,True),.020*k,.003,seg=14,high=2,share='rollstrap'),rigid=rig);s.buckle(c+Z*z*k+X*(r*1.06)+0*Y,X,Y,.024*k,.022*k,s.jk)
    def badges(s):
        k=s.k;D=s.D;sg=1 if s.male else -1;a=D.sh*[sg,1,1];b=D.el*[sg,1,1];d=unit(b-a);p=a+(b-a)*(.24 if s.male else .22);out=unit(np.array([sg*.82,.35,.42]));out=unit(out-d*(out@d));q,n=s.jk.ray(p+out*.3,-out);R=frame(q,out,-d);cast=lambda x,m:relaxcast(s.jk,x,m)
        hexa=lambda a,b: (a*np.where(b>0,1-.0*b,1-.45*np.clip(-b-.35,0,1)/.65)*(1-.10*np.clip(b-.6,0,1)/.4),b*(1-.0*np.abs(a))-.18*(1-np.abs(a))*(b<-.5)*np.clip(-b-.5,0,1)*2)
        s.add(decal('badge','badge',R,(.066*k,.076*k),cast,(6,6),lambda a,b:.0032+.0012*S(.84,.9,np.maximum(np.abs(a),np.abs(b))),hexa,lift=.003,high=4),sk=s.jk)
        A=lambda deg,y,up=(0,1,0): (lambda pn: frame(pn[0],unit(pn[1]*[1,.25,1]),up))(s.jk.around(deg*D2,y));y=D.sh[1]
        if not s.male:
            p2=a+(b-a)*.62;q,n=s.jk.ray(p2+out*.3,-out);R2=frame(q,out,-d);s.add(decal('sleevepocket','jacketpocket',R2,(.070*k,.080*k),cast,(3,3),lambda a,b:.004+.006*np.clip((1-a**4)*(1-b**4),0,1),rounded(.2)),sk=s.jk);s.add(decal('sleeveflap','jacketflap',(R2[0]-d*.030*k,R2[1]),(.074*k,.030*k),cast,(3,2),lambda a,b:.0125,rounded(.2)),sk=s.jk)
    def necklace(s):
        k=s.k;c=s.D.neck
        for i,(drop,r) in enumerate(((.085,.0016),(.118,.0014))):
            th=np.linspace(0,2*np.pi,60,endpoint=False);f=np.clip(np.cos(th),0,1);P=np.stack([np.sin(th)*(.064+.012*i)*k,c[1]+(.012-.028*(1-np.cos(th))*0-drop*f**1.5)*k,c[2]+(np.cos(th)*.064+.045*f)*k],1);cc=np.array([0,c[1]-.05*k,c[2]-.02])
            Q=[]
            for p in P: h=s.skin.t.find_nearest(Vector(p));Q.append(np.array(h[0])+np.array(h[1])*.0025)
            Q=np.array(Q);N=unit(Q-cc);s.add(tube('chain%d'%i,'cord',Path(Q,N,True,smooth=2),r,seg=32,n=4,high=2),sk=s.skin)
        p=Q[0];h=s.skin.t.find_nearest(Vector(p));n=unit(np.array(h[1]));o,R=frame(p+n*.003,n);o=o-R[:,1]*.014*k;s.add(lathe('pendant','bronze',(o,np.stack([R[:,0],R[:,2],-R[:,1]],1)),np.array([[.0135,-.001],[.0145,.0012],[.0125,.0026],[.0105,.0018],[.001,.0020]])*k,14,high=3),rigid=(s.skin,p))
    def wrists(s):
        k=s.k;D=s.D
        for sg in(1,-1):
            m=np.array([sg,1,1]);e=D.el*m;w=D.wr*m;a=unit(w-e);c=e+(w-e)*.90;u=unit(np.cross(a,[0,1.,0]));v=np.cross(a,u);P=[];N=[]
            for t in np.linspace(0,2*np.pi,30,endpoint=False):
                d=u*np.cos(t)+v*np.sin(t);p,n=s.skin.ray(c,d);p=p if p is not None else c+d*.028;P.append(p);N.append(d)
            pa=Path(np.array(P)+np.array(N)*.001,N,True,smooth=2);s.add(ribbon('wrist','watchband',pa,.022*k,.0035,seg=16,high=2,share='wrist'),sk=s.skin)
            back=unit(np.cross(D.H.head('finger5-1.L')-D.H.head('finger2-1.L'),D.wr-D.el)*m);back=back if back[1]>0 else -back;p,n=s.skin.ray(c,back);o,R=frame(p+back*.006,back,-a)
            if sg>0: Q=(o,np.stack([R[:,0],R[:,2],-R[:,1]],1));s.add(lathe('watch','darkmetal',Q,np.array([[.0195,-.005],[.0215,-.002],[.0215,.004],[.019,.007],[.0165,.0062]])*k,16,high=2),rigid=(s.skin,p));s.add(lathe('dial','dial',Q,np.array([[.0168,.0060],[.010,.0062],[.0005,.0062]])*k,16,high=2),rigid=(s.skin,p))
            else: s.buckle(p+back*.004,back,np.cross(a,back),.022*k,.018*k,s.skin)
def relaxcast(sk,q,m,r=6):
    """Drops a stiff patch on the clothes: it bridges small folds."""
    p=sk.cast(q,m,.08,.05);h=((p-q)@m);from numpy.linalg import lstsq
    u=unit(np.cross(m,[0,1.,.01]));v=np.cross(m,u);x=(q-q.mean(0))@u;y=(q-q.mean(0))@v;A=np.stack([np.ones(len(x)),x,y,x*x,y*y,x*y],1);c=lstsq(A,h,rcond=None)[0];f=A@c;f=f+np.percentile(h-f,88);return q+m*f[:,None]
