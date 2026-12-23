"""What the two people wear and carry: fitted outdoor sportswear and a trekking pack that can be taken off. X = the person's left, Y up, Z front, metres."""
import numpy as np
from surf import *
from garments import *
from cloth import loops,normals,relax,clear,tree
from outfit import *
from feet import Full,mirror
D2=np.pi/180
def garments(D,sex):
    """Name -> how to make it, so that one can be cut again without the others."""
    k=D.k;male=sex=='male';g={};nk=D.neck;slope=lambda p,y0,s: y0-s*(p[...,2]-nk[2])
    if male:
        g['pants']=lambda: D.pants(D.hip+.045*k,.150*k,loose=.010,girth=.035,length=1.10,hemr=.056,frames=40);g['shirt']=lambda: D.top(D.sh[1]-.11*k,lambda p:slope(p,nk[1]+.020*k,.36),cuff=1.93,off=.0045,loose=.002,arm=.03,sleeve=1.07,wave=.003,log='shirt')
        g['vest']=lambda: D.top(D.hip+.030*k,lambda p:slope(p,nk[1]+.004*k,.42)-(p[...,2]>nk[2])*.070*k*np.exp(-(p[...,0]/(.030*k))**2),off=.013,loose=.009,length=1.035,hole=.30,mass=.6,tension=30,bend=4,wave=.003,seed=6,log='vest')
    else:
        g['pants']=lambda: D.pants(D.hip+.055*k,.150*k,loose=.0015,girth=.0,length=1.035,hemr=.050,frames=24);g['shirt']=lambda: D.top(D.hip+.010*k,lambda p:slope(p,nk[1]-.055*k,.30),off=.0045,loose=.002,length=1.02,hole=.30,wave=.002,keep=lambda v,a,t:v[:,2]>nk[2]-.055*k,log='shirt')
        g['jacket']=lambda: D.top(D.hip+.045*k,lambda p:slope(p,nk[1]+.006*k,.40),cuff=1.62,off=.010,loose=.007,arm=.08,length=1.035,sleeve=1.08,gap=lambda y:.050*k+.030*k*S(D.sh[1]-.05,D.sh[1]-.35,y)+0*y,mass=.5,tension=24,bend=1.6,wave=.004,frames=44,log='jacket')
    return g
class Wear(Full):
    def __init__(s,D,g,sex):
        s.D=D;s.sex=sex;s.k=D.k;s.g=g;s.L=[];s.male=sex=='male';s.packing=False;t=lambda q:(q['v'],q['fs'][-1],q['W']);s.over='vest' if s.male else 'jacket'
        s.under=Skin([t(g['shirt']),t(g['pants'])]) if not s.male else Skin([t(g['vest']),t(g['pants'])]);s.top=s.all=Skin([t(g[x]) for x in g]);s.jk=Skin([t(g[s.over])]);s.pants=Skin([t(g['pants'])]);s.shirt=Skin([t(g['shirt'])]);v,f,u=compact(D.H.v,D.H.B.f[D.H.body_faces()]);s.skin=Skin([(v,f,D.H.W[u])])
    packparts=('pack','packlid','packpocket','packside','packstrap')
    def add(s,p,sk=None,rigid=None):
        p.grp='pack' if s.packing else 'body'
        if s.packing and p.share: p.share='P'+p.share
        return super().add(p,sk,rigid)
    # ---- edges
    def runs(s,name):
        """Open or closed stretches of a garment's rim by kind: 0 hem, 1 cuff or arm hole, 2 front edge, 3 neck."""
        g=s.g[name];f=g['fs'][-1];v=g['v'];tg=g['tag'];nn=normals(v,f);o=[]
        for lp in loops(f):
            q=lp[:-1] if lp[0]==lp[-1] else lp;kind=tg[q].argmax(1);kind[tg[q].max(1)<.2]=9;n=len(q);co=[i for i in range(n) if kind[i]!=kind[i-1]]
            if len(co)<2: o.append((int(np.bincount(kind).argmax()),True,v[q],nn[q]));continue
            q=np.roll(q,-co[0]);kind=np.roll(kind,-co[0]);i=0
            while i<n:
                j=i
                while j<n and kind[j]==kind[i]: j+=1
                run=q[max(i-1,0):min(j+1,n)] if j<n else np.append(q[i:],q[0])
                if len(run)>7 and kind[i]!=9: o.append((int(kind[i]),False,v[run],nn[run]))
                i=j
        return o
    def bind(s,P,N,closed,sk,mat='trim',w=.012,th=.0028,seg=28,back=.0,name='bind',share=None,out=None):
        """A flat band sewn round an edge: a little on the outside, over the rim, a little on the inside."""
        pa=Path(P,N,closed,smooth=3);C=P.mean(0);pr=np.array([[w,.0004],[w*.96,th],[w*.15,th*1.15],[-.0016,th*.2],[-.0010,-th],[w*.5,-th*1.1]]);l=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(pr,axis=0),axis=1))]);l/=l[-1];p0,T0,S0,N0=pa.at(np.array([.31]));mid=s.toward(sk,p0[0],S0[0]);sg=1. if mid else -1.
        def fn(t,q): p,T,S_,n=pa.at(t);o=np.interp(q,l,pr[:,0]);h=np.interp(q,l,pr[:,1]);return p+S_*sg*o[:,None]+n*h[:,None]
        return s.add(sweep(name,mat,P,fn,seg,5,closed,(pa.len,w*2.2),flip=sg<0,high=3,share=share),sk=sk)
    def toward(s,sk,p,d):
        """Does direction d lead from the rim point p onto the cloth?"""
        e=lambda x: sk.t.find_nearest(Vector(x))[3];return e(p+d*.012)<e(p-d*.012)
    def stand(s,P,N,closed,sk,H,mat='collar',lean=.10,th=.0035,seg=30,name='collar',ends=1.):
        """Collar that stands up from the neckline. H(t): height along the rim."""
        pa=Path(P,N,closed,smooth=6);c=np.array([0,0,P[:,2].mean()]);pr=np.array([[-.006,th],[.0,th*1.2],[.5,th*1.15],[.93,th],[1.,.2*th],[.93,-th],[.4,-th*1.1],[-.004,-th]]);l=np.linspace(0,1,len(pr))
        def fn(t,q):
            p,T,S_,n=pa.at(t);o=unit((p-c)*[1,0,1]);h=H(t);u=np.interp(q,l,pr[:,0]);d=np.interp(q,l,pr[:,1]);u=np.where(np.abs(u)<.01,u*0+u/np.maximum(h,1e-3)*1.,u);up=unit(np.array([0,1.,0])+o*lean);w=noise(np.stack([p[:,0]*14,u*1.3,p[:,2]*14],-1),83)*.0025*np.clip(u,0,1);x=p+up*(u*h)[:,None]+o*(d+w)[:,None];return clear(x,s.skin.t,.0045+.003*(d>0),.03)
        L=pa.len;return s.add(sweep(name,mat,P,fn,seg,7,closed,(L,float(np.mean(H(np.linspace(0,1,9))))*2.1),high=3),sk=sk)
    def seamzip(s,x0,y0,y1,sk,pull=True,w=.013):
        """Zip down the middle of the front, with its pull tab."""
        ys=np.linspace(y0,y1,26);P=[];N=[]
        for y in ys: p,n=sk.around(np.arctan2(x0,.13),y);P.append(p);N.append(unit(n*[.2,.2,1]))
        P=np.array(P);P[:,0]=x0;N=np.array(N);P=sk.outer(P,N,reach=.05)+N*.001;pa=Path(P,N,smooth=2);s.add(ribbon('zip','zip',pa,w,.0022,seg=14,high=3),sk=sk)
        if pull: p,T,S_,n=[a[0] for a in pa.at(np.array([.02]))];s.tab(p+n*.005,n,sk)
    def tab(s,p,n,sk,l=.026,up=(0,1,0)):
        k=s.k;o,R=frame(p,n,up);s.add(sbox('pull','accent',(o-R[:,1]*l*.5*k,R),(.0062*k,l*k,.0030*k),(1,3,1),6,0,high=2,share='pull%.3f'%l),rigid=(sk,p))
    def pocket(s,A,sz,mat,sk,h=.007,zipat=None,r=.16,name='pocket',share=None):
        """Sewn-on pocket that follows the cloth, with a zip across it."""
        cast=lambda q,m: sk.cast(q,m,.08,.05);W,H=sz;s.add(decal(name,mat,A,sz,cast,(5,6),lambda a,b:.0022+h*np.clip((1-np.abs(a)**4)*(1-np.abs(b)**5),0,1)**.55*(1+.16*noise(np.stack([a*2.2,b*2.6,a*0+W*90],-1),101)),rounded(r),low=1,high=3,share=share),sk=sk)
        if zipat is not None: p,R=A;q=sk.cast((p+R[:,1]*zipat*H/2-R[:,0]*W*.36)[None],R[:,2],.08,.05)[0]+R[:,2]*(h+.006);s.tab(q,R[:,2],sk,.018,up=unit(R[:,1]+R[:,0]*.3))
    # ---- upper body
    def tops(s):
        k=s.k;D=s.D;male=s.male
        for name in(('shirt','vest') if male else ('shirt','jacket')):
            sk=s.jk if name==s.over else s.shirt
            for kind,closed,P,N in s.runs(name):
                if name=='shirt':
                    if kind==1 and male: s.bind(P,N,closed,sk,'cuff',.026,.0030,20,name='cuff',share='cuff')
                    elif kind==3 and male: s.stand(P,N,closed,sk,lambda t:.034*k+0*t,'shirtcollar',.02,.0028,26,name='shirtcollar')
                    elif kind==3: s.bind(P,N,closed,sk,'topbind',.011,.0022,26,name='topbind')
                    elif kind==0 and not male: s.bind(P,N,closed,sk,'topbind',.014,.0020,22,name='tophem')
                elif kind==1: s.bind(P,N,closed,sk,'cuff' if not male else 'trim',.030 if not male else .013,.0036 if not male else .0028,20 if not male else 26,name='cuff' if not male else 'armhole',share='cuff' if not male else 'armhole')
                elif kind==0: s.bind(P,N,closed,sk,'trim',.028 if not male else .022,.0036,36,name='hem')
                elif kind==2: s.bind(P,N,closed,sk,'zip2',.016,.0030,22,name='edge')
                elif kind==3:
                    if male: mid=lambda t,c=P: 0;pa=Path(P,N,closed,smooth=6);X=np.array([pa.at(np.array([t]))[0][0] for t in np.linspace(0,1,80)]);front=np.exp(-(X[:,0]/(.036*k))**2)*(X[:,2]>X[:,2].mean());s.stand(P,N,closed,sk,lambda t:k*(.050-.034*np.interp(t,np.linspace(0,1,80),front)),'collar',-.10,.0046,36)
                    else: s.stand(P,N,closed,sk,lambda t:k*(.050+0*t)*np.clip(np.minimum(t,1-t)*30+.35,0,1)**.5,'collar',-.12,.0042,28)
        y=D.sh[1]
        if male:
            pv=min(P[:,1].min() for kd,cl,P,N in s.runs('vest') if kd==3);s.seamzip(0.,pv-.004,D.hip+.040*k,s.jk)
            for sg in(1,-1):
                p,n=s.jk.around(sg*31*D2,y-.232*k);s.pocket(frame(p,unit(n*[1,.3,1])),(.100*k,.112*k),'vestpocket',s.jk,.010,.55,share='chestp' if False else None)
        else: s.hoodroll()
    def hoodroll(s):
        """The hood, folded down behind the collar."""
        k=s.k;c=s.D.neck;n=60;th=np.linspace(-112*D2,112*D2,n)+np.pi;P=np.stack([np.sin(th)*.098*k,c[1]-.034*k-.030*k*np.cos(th-np.pi)**2,c[2]-.020*k+np.cos(th)*.094*k],1);N=unit((P-[0,c[1],c[2]])*[1,0,1]+[0,.5,0]);pa=Path(P,N)
        s.add(tube('hood','jacketplain',pa,lambda t:(.010+.026*np.sin(np.pi*t)**.8)*k,seg=18,n=8,squash=.70,cap=True,disp=lambda t,a:.0045*np.sin(a*2+noise(np.stack([t*6,t*0,t*0],-1),91)*5)*np.sin(np.pi*t)+noise(np.stack([t*20,np.cos(a)*1.4,np.sin(a)*1.4],-1),92)*.004,high=4),sk=s.top)
    # ---- waist and legs
    def waist(s):
        k=s.k;male=s.male;y=s.D.hip+(.018 if male else .022)*k;s.by=y;W=(.036 if male else .032)*k;pa=ringpath(s.pants,(0,0),np.pi,y,60,tilt=-.006,smooth=8,lift=.0015);s.beltpath=pa;s.add(ribbon('belt','webbelt',pa,W,.0032,seg=36,high=3),sk=s.pants);P=s.pants;at=lambda a,yy,l=.006: s.at(a,yy,l,P)
        p,n=at(0,y,.007);o,R=frame(p,n);s.add(sbox('plate','beltbuckle',(o,R),(.050*k,.036*k,.009*k),(4,3,1),5,.1,high=2),rigid=(P,p))
        p,n=at(-40,y-.028*k,.010);s.carabiner(p,n,.85)
        q,n2=at(-30,y-.030*k,.012);x=np.linspace(0,1,8);s.add(tube('cord','accent',Path(q+np.stack([x*.0,-.055*x,.004*np.sin(x*6)],1)*k,np.repeat(n2[None],8,0)),.0022*k,seg=6,n=5,high=2,cap=True),rigid=(P,q))
        if male:
            p,n=at(68,y-.012*k,.0);s.zippouch(p,n,(.092*k,.070*k,.030*k),P)
            p,n=at(-100,y-.055*k,.004);o,R=frame(p,n,(0,1,0));o=o+R[:,2]*.012*k;s.add(sbox('sheath','sheath',(o-R[:,1]*.02*k,R),(.034*k,.125*k,.018*k),(2,4,1),6,.05,high=2),rigid=(P,p));s.add(lathe('knife','grip',(o+R[:,1]*.085*k,np.stack([R[:,0],R[:,1],R[:,2]*.7],1)),np.array([[.001,-.050],[.0115,-.046],[.0105,-.01],[.0120,.022],[.0135,.040],[.010,.048],[.001,.050]])*k,8,high=3),rigid=(P,p))
        else: p,n=at(150,y-.004*k,.0);s.zippouch(p,n,(.120*k,.066*k,.030*k),P)
        for sg in(1,-1):
            for kind,closed,P_,N in [r for r in s.runsp() if np.sign(r[2][:,0].mean())==sg]:
                if male: s.bind(P_,N,closed,s.pants,'panthem',.024,.0026,20,name='panthem',share='panthem')
    def runsp(s):
        g=s.g['pants'];f=g['fs'][-1];v=g['v'];nn=normals(v,f);o=[]
        for lp in loops(f):
            q=lp[:-1] if lp[0]==lp[-1] else lp
            if v[q,1].mean()<s.D.kn[1]: o.append((1,True,v[q],nn[q]))
        return o
    def zippouch(s,p,n,sz,sk):
        w,h,d=sz;n=unit(np.asarray(n)*[1,.25,1]);o,R=frame(p,n);c=o+R[:,2]*d*.44;s.add(sbox('beltpouch','pouch',(c,R),(w,h,d),(4,3,2),5,.12,back=False),rigid=(sk,p));s.tab(c+R[:,2]*d*.60+R[:,1]*h*.22+R[:,0]*w*.30,R[:,2],sk,.018)
    def legs(s):
        k=s.k;kn=s.D.kn[1];P=s.pants
        if s.male: p,n=s.legpoint(68,.745*k,1);s.pocket(frame(p,n),(.100*k,.146*k),'thighpocket',P,.008,.62,name='thighpocket')
        else: p,n=s.legpoint(72,.735*k,1);s.pocket(frame(p,n),(.080*k,.150*k),'thighpocket',P,.0035,.72,name='thighpocket')
    # ---- the pack
    def pack(s):
        s.packing=True;k=s.k;D=s.D;male=s.male;h=(.440 if male else .415)*k;w=(.280 if male else .262)*k;dp=(.150 if male else .142)*k;yc=D.sh[1]-(.158 if male else .168)*k;T=s.jk;z=min(T.around(np.pi+a,yc+b)[0][2] for a in(-.25,0,.25) for b in(-.1,0,.1));a=.075;ca,sa=np.cos(a),np.sin(a);R=np.array([[-1,0,0],[0,1,0],[0,0,-1.]]).T@np.array([[1,0,0],[0,ca,sa],[0,-sa,ca]]);r=(T,np.array([0,yc,z]));o=np.array([0,yc,z-dp/2-.004]);X,Y,Z=R.T;s.packat=(o,R,w,h,dp,r);s.packz=z
        print('pack at',o.round(4).tolist(),'size',np.round([w,h,dp],3).tolist(),'tilt',a);wr=lambda f,am,sd:(lambda v:am*noise(np.stack([v[:,0]*f,v[:,1]*f*1.6,v[:,2]*f],-1),sd))
        def shape(p,g):
            f0=p.fn;p.fn=lambda q:(lambda l:o+g(l)@R.T)((f0(q)-o)@R);return p
        def body(l): t=l[:,1]/h;l=l.copy();l[:,0]*=1-.13*np.clip(-t,-.1,.55)*1.4+.02*t;l[:,2]=np.where(l[:,2]>0,l[:,2]*(1-.30*np.clip(t,0,.6))+.004*np.cos(l[:,0]/w*6),l[:,2]);return l
        S1=lambda p: s.add(p,rigid=r)
        S1(shape(sbox('pack','packmain',(o,R),(w,h,dp),(5,7,3),5,.11,disp=wr(3,.009,111)),body))
        S1(shape(sbox('packlid','packlid',(o+Y*(h/2+.004*k)-Z*.006*k,R),(w*.94,.098*k,dp*.98),(5,3,3),4,.12,disp=wr(3.2,.008,112)),lambda l:l*[1,1,1]+np.stack([l[:,0]*0,-.10*np.clip(l[:,2],0,1),l[:,0]*0],1)))
        S1(shape(sbox('packpocket','packmesh',(o-Y*.088*k+Z*(dp*.46+.010*k),R),(w*.80,h*.50,.050*k),(4,5,2),5,.14,back=False,disp=wr(3.4,.006,114)),body))
        ed=np.array([[x,h*.165+.010*np.cos(x/w*3),dp*.5+.032*k-.045*(x/w)**2] for x in np.linspace(-w*.385,w*.385,12)]);S1(tube('pocketrim','packtrim',Path(o+ed@R.T,np.repeat(Z[None],12,0)),.0042*k,seg=12,n=6,high=2,cap=True))
        for sg in(1,-1): S1(shape(sbox('packside','packmesh',(o+X*sg*(w/2+.010*k)-Y*.120*k,R@np.diag([sg,1,1])),(.046*k,.165*k,dp*.70),(2,4,3),5,.10,disp=wr(3,.006,113),share='packside'),body))
        # straps over the lid, side straps, loops for tools
        for x in(-.074,.074):
            q=np.array([[.44,-.10],[.50,.02],[.47,.18],[.44,.32],[.47,.44],[.42,.58],[.10,.63],[-.25,.60],[-.48,.44]]);q=spline(q,40);P=o+X*x*k+Y*(q[:,1:]*h)+Z*(q[:,:1]*dp+.012*k*np.clip(q[:,1:],0,1));t=unit(np.gradient(P,axis=0));N=np.cross(X,t);N=N*np.sign((N*(P-o)).sum(1,keepdims=True));S1(ribbon('packwrap','packweb',Path(P,unit(N),smooth=3),.019*k,.003,seg=14,high=2,share='packwrap'))
            c=P[13]+unit(N)[13]*.006;S1(sbox('clip','clip',(c,frame(c,unit(N)[13],Y)[1]),(.027*k,.034*k,.010*k),(2,3,1),5,.1,high=2,share='clip'))
        for sg in(1,-1):
            for yy,am in((.215,1.),(-.02,1.)):
                x=np.linspace(0,1,14);P=o+X*sg*((w/2*(1.03+.03*np.sin(np.pi*x))+.006*k)[:,None])+Y*(h*yy+.05*k*(x-.5)*(1 if yy>0 else -1))[:,None]+Z*((x-.5)*dp*.86)[:,None];S1(ribbon('packsidestrap','packweb',Path(P,np.repeat((X*sg)[None],14,0)),.014*k,.0025,seg=5,high=2,share='packsidestrap'))
        x=np.linspace(0,1,24);P=o+Y*((-.04+.36*x)*h+.10*h)[:,None]*1.+Z*((.5-.06*x)*dp+.016*k)[:,None];S1(ribbon('daisy','packweb',Path(P,np.repeat(Z[None],24,0)),.018*k,.003,seg=10,high=3,disp=lambda a,b:.0032*np.clip(np.sin(a*2*np.pi/.034),-.2,1)))
        q=np.linspace(0,np.pi,14);P=o+Y*(h*.5+.035*k+np.sin(q)*.034*k)[:,None]-Z*(dp*.44)+X*(np.cos(q)*.040*k)[:,None];S1(ribbon('haul','packweb',Path(P,unit(np.cos(q)[:,None]*X+np.sin(q)[:,None]*Y)),.016*k,.004,seg=8,high=2))
        c=o+X*(w/2+.030*k)-Y*.075*k;s.bottle(c,np.stack([X,Y,Z],1),r,.92)
        s.straps();s.packing=False
    def bottle(s,o,R,rig,k=1.):
        k=k*s.k;A=(o,R);s.add(lathe('bottle','bottle',A,np.array([[.001,-.100],[.030,-.100],[.0345,-.095],[.0355,-.088],[.0355,.050],[.033,.062],[.024,.074],[.0185,.080],[.0185,.088]])*k,14,high=2),rigid=rig);s.add(lathe('cap','clip',A,np.array([[.0185,.086],[.0215,.087],[.0215,.106],[.018,.112],[.001,.113]])*k,12,high=2),rigid=rig);q=np.linspace(0,np.pi,12);P=o+(R@np.stack([np.cos(q)*.012*k,.110*k+np.sin(q)*.018*k,q*0])).T;s.add(tube('bottlering','accent',Path(P,np.repeat(R[:,2][None],12,0)),.0026,seg=8,n=4,high=2),rigid=rig)
    def straps(s):
        k=s.k;D=s.D;male=s.male;y=D.sh[1];T=s.all;s.sp={};Q={}
        for sg in(1,-1):
            x=(.106 if male else .100)*k;c=(sg*.085*k,y-.17*k,-.005);pts=[(sg*x*.8,y-.07*k,-.17),(sg*x*.9,y+.03*k,-.12),(sg*x*.95,y+.12*k,-.01),(sg*x,y+.03*k,.11),(sg*x*1.04,y-.09*k,.16),(sg*x*1.26,y-.20*k,.13),(sg*x*1.75,y-.27*k,.02),(sg*x*1.6,y-.31*k,-.10)];pa=sling(T,pts,c,64,smooth=6,lift=.0015,reach=.07);s.sp[sg]=pa;L=pa.len
            i=int(240*.62);s.add(ribbon('packstrap','packpad',Path(pa.P[:i],pa.N[:i]),.050*k,.0085,seg=20,high=3,share='packstrap'),sk=s.top);s.add(ribbon('strapweb','packweb',Path(pa.P[6:i-8]+pa.N[6:i-8]*.0088,pa.N[6:i-8]),.018*k,.002,seg=14,high=2,share='strapweb'),sk=s.top)
            e=np.array([sg*.100*k,y-.350*k,s.packz-.02*k]);t_=np.linspace(0,1,14)[1:,None];p1=pa.P[-1];x_=p1*(1-t_)+e*t_+np.array([sg*.012,-.01,0])*np.sin(np.pi*t_);n_=unit(pa.N[-1]*(1-t_)+np.array([sg*.8,-.5,.0])*t_);lo=Path(np.concatenate([pa.P[i-6:-1:4]+pa.N[i-6:-1:4]*.002,x_]),np.concatenate([pa.N[i-6:-1:4],n_]),smooth=3);s.add(ribbon('straplow','packweb',lo,.020*k,.0028,seg=14,high=2,share='straplow'),sk=s.top)
            p,Tn,S_,N=[a[0] for a in pa.at(np.array([.60]))];s.add(sbox('strapclip','clip',(p+N*.010,frame(p,N,Tn)[1]),(.030*k,.036*k,.011*k),(2,3,1),5,.1,high=2,share='strapclip'),rigid=(s.top,p));Q[sg]=[a[0] for a in pa.at(np.array([.49]))]
        a,b=Q[1][0]+Q[1][3]*.010,Q[-1][0]+Q[-1][3]*.010;x=np.linspace(0,1,18)[:,None];P=a*(1-x)+b*x;P=T.outer(P,np.repeat([[0,0,1.]],18,0),reach=.05);P[:,2]=np.maximum(P[:,2],np.linspace(a[2],b[2],18));pa=Path(P+[0,0,.003],np.repeat([[0,.1,1.]],18,0),smooth=6);s.add(ribbon('sternum','packweb',pa,.017*k,.0026,seg=12,high=2),sk=s.top);p,Tn,S_,N=[q[0] for q in pa.at(np.array([.5]))];s.add(sbox('sternumclip','accent',(p+N*.004,frame(p,N,(0,1,0))[1]),(.040*k,.024*k,.010*k),(3,2,1),5,.1,high=2),rigid=(s.top,p))
def dress(D,g,sex):
    o=Wear(D,g,sex);o.skins();o.eyes();o.boots();o.tops();o.waist();o.legs();o.pack();o.wrists();return o
