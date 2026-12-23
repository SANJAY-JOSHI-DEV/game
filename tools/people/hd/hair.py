"""Hair: a drawn strand sheet, a closed under-shape that follows the skull, and cards on top that break its outline."""
import numpy as np
from PIL import Image
from mathutils import Vector
from garments import noise,S,unit
from surf import *
from face import hairline,topmask
from mats import rgb
SZ=1024;TILE=.375;STRIP=.125   # left: closed combed hair (repeats sideways); then four locks from dense to thin; right: lashes above, brow hairs below
def sheet(path,lash,base,light,seed=1):
    """Colour + coverage. Every lock has its root at the top and thins out to the tip. Drawn three times finer across."""
    r=np.random.RandomState(seed);M=3;W=SZ*M;A=np.zeros((SZ,W),np.float32);C=np.zeros((SZ,W,3),np.float32);C[:]=rgb(*base);yy=np.arange(SZ);t=yy/SZ;D=rgb(*base);L=rgb(*light)
    def strand(x,wid,al,col,wrap=None):
        """x: pixel column at every row (already times M)."""
        for o in range(-int(wid+1),int(wid+2)):
            q=np.floor(x).astype(int)+o;k=np.clip(wid-np.abs(q+.5-x)+.5,0,1)*al
            if wrap: q=wrap[0]+(q-wrap[0])%wrap[1]
            m=(k>.02)&(q>=0)&(q<W);y=yy[m];q=q[m];k=k[m];C[y,q]=C[y,q]*(1-k[:,None])+col*k[:,None];A[y,q]=np.maximum(A[y,q],k)
    tone=lambda s: (D*(1-s)+L*s)
    # closed hair: darker below, lighter strands above, gathered in bundles
    w=int(TILE*W);per=lambda x,k,ph: np.sin(2*np.pi*(x/w)*k+ph);ph=r.uniform(0,6.3,9)
    for lay in range(4):
        for j in range([900,900,700,420][lay]):
            x0=r.uniform(0,w);wv=r.uniform(.5,2.6)*M;f=r.uniform(.5,1.6);g=.5+.5*(per(x0,7,ph[0])*.5+per(x0,17,ph[1])*.3+per(x0,29,ph[2])*.2);x=x0+wv*np.sin(t*6.283*round(f+.5)+r.uniform(0,6.3));s=np.clip((.10+.24*lay)*(.45+.9*g)+r.normal(0,.10),0,1)**1.3
            y0,y1=(0,1) if lay<2 else sorted(r.uniform(-.2,1.2,2));strand(x,r.uniform(.8,1.8),S(y0-.04,y0+.04,t)*S(y1+.04,y1-.04,t)*(1. if lay<2 else .85) if lay>1 else np.ones(SZ),tone(s)*r.uniform(.88,1.06),(0,w))
    A[:,:w]=1
    for i in range(4):
        x0=(TILE+i*STRIP)*W;w=STRIP*W;n=[150,105,64,26][i];cl=r.uniform(-.36,.36,[5,4,4,3][i])
        for j in np.argsort(np.arange(n)):
            u=r.uniform(-.45,.45);g=cl[r.randint(len(cl))];tip=1-r.beta(1.2,3.)*[.35,.45,.5,.5][i];p=r.uniform(0,6.3);f=r.uniform(.5,1.2);x=x0+w*.5+w*(u+(g-u)*[.35,.5,.6,.5][i]*S(.10,1.,t)+r.uniform(.004,.016)*np.sin(t*6.3*f+p)*t);x=np.clip(x,x0+M*3,x0+w-M*3);q=r.uniform(0,.07);al=S(q,q+.04,t)*S(tip,tip-.10,t);s=np.clip(j/n*.55+r.normal(.10,.16),0,1)**1.4;strand(x,r.uniform(1.0,2.0)*(1.15-.5*t.mean()),al*(1-.35*S(tip-.4,tip,t)),tone(s)*r.uniform(.9,1.08))
    # lashes, brows
    from scipy.ndimage import gaussian_filter
    x0=int((TILE+4*STRIP)*W)+4*M;w=W-x0-4*M;Lh=np.asarray(Image.open(lash).convert('RGBA').resize((w,500),Image.LANCZOS),np.float32)/255;A[4:504,x0:x0+w]=np.clip(Lh[...,3]*1.15,0,1);C[4:504,x0-6:x0+w+6]=rgb(26,19,16)
    for j in range(230):  # brow: x across the card = height, y along the brow from the nose out
        a=r.uniform(.02,.97);h0=r.uniform(-.40,.40);sl=np.interp(a,[0,.25,.6,1],[1.25,.75,.30,.12])*r.uniform(.8,1.2)-(h0*.9);ln=r.uniform(.13,.22);k=np.clip((t-(.52+a*.46))/(ln*.46),0,1);al=((t>=.52+a*.46)&(k<1))*S(1.,.55,k)*S(0,.06,k+.03);wd=np.interp(a,[0,.12,.5,1],[.75,1,.8,.25]);x=x0+w*(.5-(h0*wd+sl*k*.26-.10*k*k)*.92);strand(np.clip(x,x0,x0+w),r.uniform(1.4,2.2),al,D*.72*r.uniform(.8,1.25))
    C=C.reshape(SZ,SZ,M,3).mean(2);A=A.reshape(SZ,SZ,M).mean(2)
    from bake import fill
    m=A>.05;C=fill(C,m);Image.fromarray((np.dstack([C,A])*255+.5).clip(0,255).astype(np.uint8),'RGBA').save(path)
def strip(i,u,v,m=.03):
    u,v=np.broadcast_arrays(np.asarray(u,float),np.asarray(v,float));return np.stack([TILE+(i+m+u*(1-2*m))*STRIP,1-v],-1)
def tile(u,v): return np.stack(np.broadcast_arrays(np.asarray(u,float)*TILE,1-np.asarray(v,float)),-1)
class Hair:
    def __init__(s,o,seed=3):
        s.o=o;H=o.D.H;s.E=H.head('eye.L')[1];s.k=o.k;s.r=np.random.RandomState(seed);v,f,_=o.headp.level(0);s.t=tree(v,f);s.v=v;s.f=f;s.c=np.array([0,s.E+.022*s.k,.040*s.k]);s.X={};s.V=[];s.N=[];s.U=[];s.W=[]
    def roots(s,n,test,mind=.007):
        c=s.v[s.f].mean(1);nn=np.cross(s.v[s.f[:,2]]-s.v[s.f[:,0]],s.v[s.f[:,3]]-s.v[s.f[:,1]]);ar=np.linalg.norm(nn,axis=1);ok=(hairline(c,s.E,s.o.male)>(.003 if s.o.male else -.004))&(np.abs(c[:,0])<.0815*s.k+.02*(c[:,1]>s.E+.02))&test(c);pr=ar*ok;pr/=pr.sum();P=[];N=[];g=0
        while len(P)<n and g<n*60:
            g+=1;i=s.r.choice(len(pr),p=pr);a,b=s.r.rand(2);q=s.v[s.f[i]];p=(q[0]*(1-a)+q[1]*a)*(1-b)+(q[3]*(1-a)+q[2]*a)*b
            if P and np.min(np.linalg.norm(np.array(P)-p,axis=1))<mind*(1-g/(n*60)): continue
            P.append(p);N.append(nn[i]/ar[i])
        return np.array(P),unit(np.array(N))
    def push(s,p,d):
        c,n,_,r=s.t.find_nearest(Vector(p));c=np.array(c);n=np.array(n);h=(p-c)@n;return (c+n*d) if h<d else p
    def card(s,P,w,i,twist=0.,weight=None,soft=.55,flip=False,arch=.18,prof=(.6,1.,.88,.55,.10),out=None):
        """Strip of quads along P; slightly arched; normals lean towards the head's own roundness."""
        P=np.asarray(P);m=len(P);T=unit(np.gradient(P,axis=0));O=unit(P-(s.c+np.array([0,-.02,-.01]))) if out is None else out;Sd=unit(np.cross(T,O));Nn=np.cross(Sd,T);a=twist*np.linspace(0,1,m)[:,None];X=Sd*np.cos(a)+Nn*np.sin(a);Y=Nn*np.cos(a)-Sd*np.sin(a);t=np.linspace(0,1,m);W=(w*np.interp(t,np.linspace(0,1,len(prof)),prof))[:,None];l=P-X*W/2-Y*W*arch;r=P+X*W/2-Y*W*arch;nl=unit(O*soft+Y*(1-soft)-X*.35);nr=unit(O*soft+Y*(1-soft)+X*.35);ul=strip(i,1. if flip else 0.,t);ur=strip(i,0. if flip else 1.,t);wt=np.zeros((m,4));wt[:,0]=1
        if weight is not None: wt=weight(P,t)
        for j in range(m-1):
            for q in((l,j),(l,j+1),(r,j+1),(l,j),(r,j+1),(r,j)): z=q[1];L=q[0] is l;s.V.append(q[0][z]);s.N.append((nl if L else nr)[z]);s.U.append((ul if L else ur)[z]);s.W.append(wt[z])
    def out(s,d):
        """Skin point seen from the middle of the head in direction d, and its normal."""
        d=unit(d);c,n,_,_=s.t.ray_cast(Vector(s.c+d*.4),Vector(-d));return (np.array(c),np.array(n)) if c is not None else (s.c+d*.1,d)
    def quads(s,P,N,U,W=None):
        """Grid of points [a,b,3] as triangles with their own normals and texture places."""
        W=np.tile([1.,0,0,0],P.shape[:2]+(1,)) if W is None else W;n,m=P.shape[:2]
        for i in range(n-1):
            for j in range(m-1):
                q=[(i,j),(i,j+1),(i+1,j+1),(i+1,j)];u=np.array([U[a] for a in q])
                if np.ptp(u[:,0])>TILE*.6: u[:,0]=np.where(u[:,0]<TILE*.5,u[:,0]+TILE,u[:,0]);u[:,0]=np.minimum(u[:,0],TILE*.999)
                for k in(0,1,2,0,2,3): s.V.append(P[q[k]]);s.N.append(N[q[k]]);s.U.append(u[k]);s.W.append(W[q[k]])
    def fall(s,p,n,dir0,L,lift,seg=9,wave=.006,wl=.055,grav=1.,off=(.004,.016),curl=0.,flow=None,steps=36):
        """Grows one guide: leaves the scalp along its combing direction, is held near a set height over the skull, drops under gravity, waves."""
        r=s.r;ds=L/steps;dir0=dir0-n*(dir0@n);d=unit(unit(dir0)+n*lift*.55);q=p+n*.001;Q=[q.copy()];ph=float(noise(p*22,191,2))*5+r.uniform(-.5,.5);wl*=r.uniform(.85,1.25)
        for i in range(steps):
            t=(i+1)/steps;c,m,_,_=s.t.find_nearest(Vector(q));m=np.array(m);h=(q-np.array(c))@m;lo=off[0]*min(1,t*4);hi=off[0]+(off[1]-off[0])*min(1,t*2.5)
            d=d+np.array([0,-1.,0])*grav*ds*(5+9*t)-m*np.clip((h-hi)/.008,0,1.5)*.22
            dn=d@m
            if h<lo and dn<0: d=d-m*dn
            d=unit(d);q=s.push(q+d*ds,lo);Q.append(q.copy())
        Q=np.array(Q)
        for _ in range(3): Q[1:-1]=Q[1:-1]*.5+(Q[:-2]+Q[2:])*.25
        t=np.linspace(0,1,len(Q));T=unit(np.gradient(Q,axis=0));O=unit(Q-s.c);X=unit(np.cross(T,O));O=np.cross(X,T);a=wave*S(.05,.5,t);Q=Q+X*(a*np.sin(2*np.pi*t*L/wl+ph))[:,None]+O*(a*.7*(1+np.sin(2*np.pi*t*L/wl+ph+1.4))+curl*t**3)[:,None];return np.stack([np.interp(np.linspace(0,1,seg+1),t,Q[:,i]) for i in range(3)],1)
    def comb(s,p,n,field,L,h,seg=8,steps=18,curl=0.,at=None):
        """One lock that lies along the skull in the direction it was combed; h(t) = height over the skin."""
        q=p.copy();Q=[p+n*.0005];m=n;d=None;ds=L/steps
        for i in range(steps):
            t=(i+1)/steps;e=field(q);e=e-m*(e@m);e=unit(e);d=e if d is None else unit(d*.62+e*.38);d=unit(d-m*(d@m));c,m2,_,_=s.t.find_nearest(Vector(q+d*ds));q=np.array(c);m=unit(m*.5+np.array(m2)*.5);Q.append(q+m*(at(t,q) if at else h(t))+np.array([0,-1.,0])*curl*t**2)
        Q=np.array(Q)
        for _ in range(3): Q[1:-1]=Q[1:-1]*.5+(Q[:-2]+Q[2:])*.25
        t=np.linspace(0,1,len(Q));return np.stack([np.interp(np.linspace(0,1,seg+1),t,Q[:,i]) for i in range(3)],1)
    def male(s):
        """Short sides that fade out, longer on top, brushed up from the forehead and back, a little to one side."""
        E=s.E;k=s.k;r=s.r;T=lambda p: float(topmask(np.asarray(p,float)[None],E,k)[0])
        def field(p):
            z=p[2];u=T(p);fr=S(.075,.115,z);sd=np.sign(p[0]);top=np.array([-.34-.10*fr,.55*fr,-1.]);side=np.array([.10*sd,-.55,-.85]);w=np.array([noise(p*30,201,2),0,noise(p*30,202,2)]);return unit(top*u+side*(1-u)+w*.13)
        def hgt(p):
            """How high the hair stands on top: fullest over the forehead, low at the crown."""
            e=hairline(p[None],E,True)[0];return (.0045+.0125*S(-.03,.10,p[2])+.0030*S(.03,-.05,p[0])*S(.0,.08,p[2]))*T(p)*S(-.001,.016,e)
        # closed under-shape
        nx,nz=17,15;P=np.zeros((nx,nz,3));N=P.copy();U=np.zeros((nx,nz,2))
        for i,a in enumerate(np.linspace(-1,1,nx)):
            for j,b in enumerate(np.linspace(0,1,nz)):
                lo=np.radians(24+6*abs(a)**2);el=lo+(np.radians(158)-lo)*b;d=np.array([a*.80*np.sin(np.clip(el,.35,2.5)),np.sin(el),np.cos(el)*(1-.25*abs(a)**2)]);c,n=s.out(d);h=hgt(c);P[i,j]=c+n*(h*.72-.0016);N[i,j]=n;U[i,j]=tile((a+1)/2*.98+.01,b*.62+.05)
        # normals of the raised shape
        for i in range(nx):
            for j in range(nz): x=P[min(i+1,nx-1),j]-P[max(i-1,0),j];y=P[i,min(j+1,nz-1)]-P[i,max(j-1,0)];m=np.cross(y,x);m=m if m@N[i,j]>0 else -m;N[i,j]=unit(m)
        s.quads(P,N,U)
        def lock(p,n,L,w,st,lift,rough,seg=5,prof=(.75,1.,1.,.85,.5),add=.0010):
            a=r.uniform(.94,1.05);j0=r.normal(0,rough,3);b0=r.uniform(-.0008,.0010);Q=s.comb(p,n,lambda q:field(q)+j0,L,None,seg,14,at=lambda t,q:hgt(q)*lift*a*np.clip(t*4.5,0,1)**.7+add+b0*np.sin(t*5+p[0]*300));s.card(Q,w,st,twist=r.uniform(-.14,.14),soft=.5,flip=r.rand()<.5,arch=.10,prof=prof)
        P_,N_=s.roots(130,lambda c:np.array([T(p)>.40 for p in c]),.0095)
        for p,n in sorted(zip(P_,N_),key=lambda q:q[0][2]): lock(p,n,r.uniform(.045,.068)*k,r.uniform(.017,.024),r.choice(4,p=[.45,.35,.2,0]),.90,.07)
        P_,N_=s.roots(75,lambda c:np.array([T(p)>.5 for p in c]),.012)
        for p,n in zip(P_,N_): lock(p,n,r.uniform(.036,.060)*k,r.uniform(.009,.014),r.choice(4,p=[.0,.3,.35,.35]),1.05,.13,add=.0022)
        # front edge: hairs that stand up out of the forehead before they lie back
        P_,N_=s.roots(70,lambda c:(np.abs(hairline(c,E,True)-.003)<.0055)&(c[:,2]>.055),.0045)
        for p,n in zip(P_,N_): lock(p,n,r.uniform(.030,.048)*k,r.uniform(.008,.013),r.choice(4,p=[.05,.3,.35,.30]),1.04,.10,5)
        # the step where the long top meets the short sides
        P_,N_=s.roots(100,lambda c:np.array([.10<T(p)<.65 for p in c])&(hairline(c,E,True)>.010)&(c[:,1]>E+.040),.0055)
        for p,n in zip(P_,N_): Q=s.comb(p,n,field,r.uniform(.022,.034)*k,lambda t:.0014+.0022*T(p)*(1-t),4,9);s.card(Q,r.uniform(.012,.018),r.choice(4,p=[.15,.35,.35,.15]),soft=.8,flip=r.rand()<.5,arch=.04,prof=(.8,1,.8,.4))
    def female(s):
        """Drawn back smoothly into a ponytail, a few fine loose hairs at the face."""
        E=s.E;k=s.k;r=s.r;T=np.array([0,E+.052*k,-.074*k]);s.tie=T;ct,nt=s.out(T-s.c);T=ct+nt*.012;s.tie=T
        def way(p,off,n=11,wob=0.):
            a=unit(p-s.c);b=unit(T-s.c);w=np.arccos(np.clip(a@b,-1,1));Q=[]
            for t in np.linspace(0,1,n): d=(np.sin((1-t)*w)*a+np.sin(t*w)*b)/max(np.sin(w),1e-3);c,m=s.out(d);Q.append(c+m*off(t)+np.cross(d,b-a)*wob*np.sin(np.pi*t))
            Q=np.array(Q);Q[1:-1]=Q[1:-1]*.5+(Q[:-2]+Q[2:])*.25;return Q
        # starting line: the hairline all round, found by direction around the tie
        b=unit(T-s.c);x=unit(np.cross([0,1.,0],b));y=np.cross(b,x);nA=44;nB=9;st=[]
        for i in range(nA):
            a=2*np.pi*i/nA;g=x*np.cos(a)+y*np.sin(a);p0=None
            for w in np.linspace(.15,2.9,130):
                d=b*np.cos(w)+g*np.sin(w);c,m=s.out(d);e=hairline(c[None],E,False)[0]
                if e<.0015 or abs(c[0])>.0795*k and c[1]<E+.022*k: break
                p0=c
            st.append(p0 if p0 is not None else s.out(b)[0])
        st=np.array(st)
        for _ in range(3): st=st*.5+(np.roll(st,1,0)+np.roll(st,-1,0))*.25
        lk=lambda i: .0016*np.sin(i/nA*2*np.pi*11+1)+.0012*np.sin(i/nA*2*np.pi*17+2);P=np.zeros((nA+1,nB,3));N=P.copy();U=np.zeros((nA+1,nB,2))
        for i in range(nA+1):
            full=.0060+.0045*S(E+.03*k,E+.09*k,st[i%nA][1]);P[i]=way(st[i%nA],lambda t:-.0014+full*np.sin(np.pi*min(1,t*1.0+.0))**.55+.0035*t+lk(i%nA)*np.sin(np.pi*t)**.5,nB);P[i,-1]=T+unit(P[i,-2]-T)*.006
            for j in range(nB): U[i,j]=tile(i/nA*.999*2%1. if False else i/nA*.999,.03+.60*j/(nB-1))
        for i in range(nA+1):
            for j in range(nB): a=P[(i+1)%nA,j]-P[(i-1)%nA,j];c=P[i,min(j+1,nB-1)]-P[i,max(j-1,0)];m=np.cross(a,c);o=unit(P[i,j]-s.c);m=m if m@o>0 else -m;N[i,j]=unit(unit(m)*.8+o*.2)
        s.quads(P,N,U)
        # cards on top: soft bundles, and a feathered hairline
        for i in range(120):
            f=r.uniform(0,nA);a=st[int(f)%nA]*(1-f%1)+st[(int(f)+1)%nA]*(f%1);t0=r.uniform(.0,.35);full=r.uniform(.009,.0135)*(1. if a[1]>E+.04 else .72);Q=way(a,lambda t:.0012+full*np.sin(np.pi*min(1,t*.92+.06))**.6,15,r.uniform(-.010,.010));Q=Q[int(t0*14):];Q=np.stack([np.interp(np.linspace(0,1,7),np.linspace(0,1,len(Q)),Q[:,c]) for c in range(3)],1);s.card(Q,r.uniform(.012,.019),r.choice(4,p=[.3,.35,.25,.1]),twist=r.uniform(-.12,.12),soft=.5,flip=r.rand()<.5,arch=.08,prof=(.9,1.,1.,.8,.45))
        for i in range(130):
            f=r.uniform(0,nA);a=st[int(f)%nA]*(1-f%1)+st[(int(f)+1)%nA]*(f%1);Q=way(a,lambda t:.0004+.0085*np.clip(t*3,0,1)**.8,24,r.uniform(-.006,.006))[:int(r.uniform(6,12))];p,m=s.out(Q[0]-s.c);Q[0]=p+m*.0002-unit(Q[1]-Q[0])*.003;Q=np.stack([np.interp(np.linspace(0,1,5),np.linspace(0,1,len(Q)),Q[:,c]) for c in range(3)],1);s.card(Q,r.uniform(.007,.012),r.choice(4,p=[.05,.25,.40,.30]),soft=.7,flip=r.rand()<.5,arch=.03,prof=(.8,1.,.9,.5))
        for sg in(1,-1):
            for i in range(4):
                d=unit(np.array([sg*r.uniform(.052,.070),r.uniform(.020,.050),.066]));c,n=s.out(d);Q=s.fall(c,n,np.array([sg*.5,-.2,.35]),r.uniform(.05,.12)*k,.7,7,r.uniform(.002,.004),.12,grav=1.0,off=(.002,.009),curl=.004);s.card(Q,r.uniform(.004,.008),r.choice([2,3]),twist=r.uniform(-.4,.4),soft=.5)
        s.pony(T)
    def drape(s,T,L):
        """Lets a heavy cord hang from the hair tie: over neck, clothes and backpack."""
        k=s.k;V=[];F=[];o=0
        for p in s.o.L:
            if p.name in s.o.packparts:
                v,f,_=p.level(1);n=np.cross(v[f[:,2]]-v[f[:,0]],v[f[:,3]]-v[f[:,1]])
                if p.solid and (n*(v[f].mean(1)-v.mean(0))).sum()<0: f=f[:,::-1]
                V.append(v);F.append(f+o);o+=len(v)
        tr=[(tree(s.o.all.v,s.o.all.f),.022*k),(s.t,.020*k)]+([(tree(np.concatenate(V),np.concatenate(F)),.020*k)] if V else []);n=36;ds=L/(n-1);st=unit(np.array([0,.45,-1.]));P=T+st*np.arange(n)[:,None]*ds;O=P.copy()
        for it in range(600):
            v=(P-O)*.94;O=P.copy();P=P+v+np.array([0,-1.,0])*.00006
            for _ in range(12):
                P[0]=T;P[1]=T+st*ds;P[2]=T+unit(st+[0,-.10,0])*2*ds;d=P[1:]-P[:-1];l=np.linalg.norm(d,axis=1,keepdims=True);c=d*(1-ds/l)*.5;P[:-1]+=c;P[1:]-=c;b=P[2:]+P[:-2]-2*P[1:-1];P[1:-1]+=b*.16
            for t,R_ in tr:
                for i in range(3,n):
                    h=t.find_nearest(Vector(P[i]),.06)
                    if h[0] is not None:
                        m=np.array(h[1]);z=(P[i]-np.array(h[0]))@m
                        if z<R_: P[i]+=m*min(R_-z,.004);O[i]+=(P[i]-O[i])*.3
        P[0]=T;return spline(P[::3],120)
    def pony(s,T):
        """Ponytail: a closed core and long cards around it; three bones let it swing."""
        k=s.k;r=s.r;L=.31*k;C=s.drape(T,L);pa=Path(C,np.repeat([[0,.35,-1.]],120,0),smooth=4);s.bones=[pa.at(np.array([t]))[0][0] for t in(.04,.34,.66,1.)]
        def wt(t):
            t=np.asarray(t,float);w=np.zeros(t.shape+(4,));a=np.interp(t,[0,.07],[1,0]);w[...,0]=a;b=np.clip(np.interp(t,[0,.05,.28,.40,.60,.72,1],[0,0,0,1,1,2,2]),0,2);i=np.minimum(np.floor(b).astype(int),1);f=b-i
            for j in(0,1): w[...,1+j]+=(1-a)*((i==j)*(1-f)+(i==j-1)*f)
            w[...,3]+=(1-a)*(i==1)*f;return w
        s.wt=wt;R=lambda t: k*np.interp(t,[0,.05,.16,.40,.75,1],[.011,.014,.0235,.0255,.017,.004]);nt=13;nr=9;tt=np.linspace(0,.93,nt);P,Tn,Sd,Nn=pa.at(tt);A=np.zeros((nr+1,nt,3));N=A.copy();U=np.zeros((nr+1,nt,2));W=np.zeros((nr+1,nt,4))
        for i in range(nr+1):
            a=2*np.pi*(i%nr)/nr;d=Sd*np.cos(a)*1.05+Nn*np.sin(a)*.85;A[i]=P+d*(R(tt)*.80*(1+.10*np.sin(a*3+tt*9)))[:,None];N[i]=unit(d);U[i]=tile(i/nr*.999,.08+.88*tt);W[i]=wt(tt)
        s.quads(A,N,U,W)
        for i in range(64):
            a0=r.uniform(0,6.3);t0=0. if i<44 else r.uniform(.1,.45);t1=min(1.05,t0+r.uniform(.62,1.02));t=np.linspace(t0,t1,9);p,_,Sq,Nq=pa.at(np.clip(t,0,1));dr=r.uniform(-.5,.5);a=a0+dr*(t-t0);g=r.uniform(.86,1.16);d=Sq*np.cos(a)[:,None]*1.05+Nq*np.sin(a)[:,None]*.85;Q=p+d*(R(t)*g+.0004)[:,None]+pa.at(np.array([1.]))[1]*np.clip(t-1,0,1)[:,None]*L;W_=wt(t);s.card(Q,r.uniform(.016,.026)*k,r.choice(4,p=[.35,.35,.2,.1]),weight=lambda P_,q,W_=W_:W_,soft=0.,flip=r.rand()<.5,arch=.16,prof=(.45,.9,1.,.9,.55),out=unit(d))
        p,_,Sq,Nq=pa.at(np.array([.035,.045]));a=np.linspace(0,2*np.pi,20,endpoint=False);c=p.mean(0);Q=c+(np.cos(a)[:,None]*Sq[0]*1.05+np.sin(a)[:,None]*Nq[0]*.9)*.0150*k;s.o.add(tube('hairtie','accent',Path(Q,unit(Q-c),True),.0052*k,seg=14,n=6,high=2),rigid=(s.o.skin,c))
    def lashes(s):
        from rig import blink
        H=s.o.D.H;keep=H.v;H.v=blink(H);v2=H.fit('eyelashes/eyelashes01').v;H.v=keep;m=H.fit('eyelashes/eyelashes01');v,f=m.v,m.f;u=m.uv[m.fuv];x0=TILE+4*STRIP+4/SZ;w=1-4/SZ-x0
        for t in((0,1,2),(0,2,3)):
            for fi in range(len(f)):
                if (1-u[fi,:,1]).mean()>.53: continue  # lower lashes are too fine to model
                for j in t: s.V.append(v[f[fi,j]]);s.X[len(s.V)-1]=v2[f[fi,j]];s.N.append(np.array([0,.3,1.]));q=u[fi,j];s.U.append([x0+q[0]*w,1-(4+(1-q[1])*500)/SZ]);s.W.append([1,0,0,0])
    def brows(s):
        """A strip of drawn hairs just above the skin, along the painted brow."""
        from face import BROW
        E=s.E;male=s.o.male;bl=np.array(BROW[male]);x=np.linspace(bl[0,0]-.002,bl[-1,0]+.002,8);y=np.interp(x,bl[:,0],bl[:,1]);y=y+E;hw=.0058 if male else .0044;x0=TILE+4*STRIP+4/SZ;w=1-4/SZ-x0
        for sg in(1,-1):
            G=np.zeros((8,3,3));N=G.copy();U=np.zeros((8,3,2))
            for i in range(8):
                for j,h in enumerate((-1,0,1)): c,n,_,_=s.t.ray_cast(Vector((sg*x[i],y[i]+h*hw,.4)),Vector((0,0,-1)));n=np.array(n);G[i,j]=np.array(c)+n*(.0009 if j==1 else .0005);N[i,j]=n;U[i,j]=[x0+w*(.5-h*.5),1-(.52+.47*i/7)]
            n0=len(s.V);s.quads(G,N,U)
    def save(s,W,n):
        from mh import D
        s.brows();s.lashes();Z=np.array(s.V);Z[list(s.X)]=np.array(list(s.X.values()));V=np.array(s.V).reshape(-1,3,3);N_=np.array(s.N).reshape(-1,3,3);w=(np.cross(V[:,1]-V[:,0],V[:,2]-V[:,0])*N_.sum(1)).sum(1)<0;ix=np.arange(len(V)*3).reshape(-1,3);ix[w]=ix[w][:,::-1];ix=ix.ravel();s.V,s.N,s.U,s.W,Z=[np.array(q)[ix] for q in(s.V,s.N,s.U,s.W,Z)];f=f'{W}/{n}_h.png'
        sheet(f,D+'eyelashes/eyelashes01/eyelashes01.png',*(((34,25,19),(98,72,52)) if s.o.male else ((58,37,25),(146,100,64))));np.savez(f'{W}/{n}_hair.npz',v=np.array(s.V),shut=Z,n=np.array(s.N),uv=np.array(s.U),w=np.array(s.W),bones=np.array(getattr(s,'bones',np.zeros((0,3)))));print('hair tris',len(s.V)//3,flush=True)
