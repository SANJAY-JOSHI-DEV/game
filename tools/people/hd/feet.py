"""Boots, gloves and the visible skin."""
import numpy as np
from surf import *
from garments import *
from cloth import loops,normals,compact,split,clear
from outfit import Outfit,frame,sweep,solid
class Quad(Piece):
    """A plain quad mesh whose finer levels are its smooth refinements."""
    def __init__(s,name,mat,v,f,c,fix=None,**k): s.v=np.asarray(v,float);s.fix=fix;Piece.__init__(s,name,mat,s.v,f,c,None,**k)
    def level(s,k,n0=3):
        n=len(s.v);v,f,c=s.v,s.f,s.c
        if k==0:
            g=f
            for _ in range(2): g,v=split(g,v,True)
            v=v[:n]
        for _ in range(k): f2,v=split(f,v,True);c=splitc(c);f=f2
        return (s.fix(v,f) if s.fix else v),f,c
def mirror(p,key):
    """The same piece on the other side of the body, using the same texture."""
    import copy
    q=copy.copy(p);p.share=key;q.share=key;q.lev=p.level;q.f=p.f[:,::-1];q.c=p.c[:,::-1];q.name=p.name+'_r';q.rev=not p.rev;q.solid=p.solid
    def level(k): v,f,c=p.level(k);return v*[-1,1,1],f[:,::-1],c[:,::-1]
    q.level=level
    if p.rigid is not None: q.rigid=(p.rigid[0],p.rigid[1]*np.array([-1,1,1]))
    return q
class Full(Outfit):
    def boots(s):
        k=s.k*(1. if s.male else .95);D=s.D;an=D.an;v=D.H.v[np.unique(D.H.B.f[D.H.body_faces()])];ft=v[(v[:,1]<.09*s.k)&(v[:,0]>0)];toe=ft[ft[:,2]>ft[:,2].max()-.05].mean(0);F=unit((toe-an)*[1,0,1]);Sd=np.cross([0,1.,0],F);f0=(ft-an)@F;off=(f0.max()+f0.min())/2-.056*k;ls=((ft-an)@Sd);c0=np.array([an[0],0,an[2]])+F*off
        # f, y, tilt, half width, front/up, back/down
        T=np.array([[-.020,.330,0,.061,.066,.062],[-.022,.295,0,.058,.062,.058],[-.024,.250,0,.055,.060,.055],[-.024,.200,0,.054,.059,.053],[-.024,.150,4,.050,.060,.052],[-.020,.118,12,.048,.071,.066],[-.012,.094,30,.049,.080,.088],[.004,.076,44,.050,.077,.112],[.042,.060,70,.052,.060,.07],[.082,.052,83,.055,.047,.05],[.120,.047,90,.057,.040,.05],[.155,.043,90,.055,.037,.04],[.182,.040,90,.046,.032,.03],[.199,.036,90,.028,.022,.02],[.207,.033,90,.004,.004,.01]])
        t0=np.linspace(0,1,len(T));P0=np.stack([T[:,0]+T[:,4]*np.cos(T[:,2]*np.pi/180),T[:,1]+T[:,4]*np.sin(T[:,2]*np.pi/180)],1);Pb=np.stack([T[:,0]-T[:,5]*np.cos(T[:,2]*np.pi/180),np.maximum(T[:,1]-T[:,5]*np.sin(T[:,2]*np.pi/180),.028)],1);sg_=lambda P: np.linalg.norm(np.diff(P,axis=0),axis=1);l=np.concatenate([[0],np.cumsum(np.maximum(sg_(P0),sg_(Pb)*.9))]);lt=l/l[-1]
        from scipy.interpolate import PchipInterpolator as Pc
        I=[Pc(t0,T[:,i]) for i in range(6)]
        def up(t,th,out=0.):
            f,y,a,w,ru,rd=[i(t) for i in I];a=a*np.pi/180;co=np.cos(th);si=np.sin(th);e=2/2.35;cx=np.sign(co)*np.abs(co)**e;sx=np.sign(si)*np.abs(si)**e;r=np.where(co>0,ru,rd)+out;ff=f+cx*r*np.cos(a);yy=y+cx*r*np.sin(a);sd=sx*(w+out)*(1+.05*np.where(t>.7,np.sign(sx),0));yb=.028;yy=np.where(yy<yb,yb,yy);return c0+(F*ff[:,None]+Sd*sd[:,None])*k+np.array([0,1.,0])*(yy*k)[:,None]
        s.bootup=up;n=14;nt=20;q=[];f=[];c=[];ts=np.interp(np.linspace(0,1,nt+1),lt,t0);L=l[-1]*k;ang=lambda j:-np.pi+2*np.pi*j/n
        for i in range(nt+1):
            for j in range(n): q.append([ts[i],np.cos(ang(j)),np.sin(ang(j))])
        for i in range(nt):
            for j in range(n): f.append([i*n+j,(i+1)*n+j,(i+1)*n+(j+1)%n,i*n+(j+1)%n]);c.append([loc((i+a)/nt*L,ang(j+b)*.055*k,ts[i+a],ang(j+b),1,1) for a,b in((0,0),(1,0),(1,1),(0,1))])
        def det(t,th):
            """Raised panels and creases."""
            ath=np.abs(th);toecap=S(.775,.79,t);stay=S(.62,.58,ath)*S(.30,.33,ath)*S(.70,.68,t);counter=S(2.05,2.15,ath)*S(.34,.36,t)*S(.62,.60,t);band=S(.115,.105,t);strap=S(.028,.022,np.abs(t-.315-.035*np.cos(th)))*S(.5,.6,ath);h=.0018*toecap+.0020*stay+.0018*counter+.0020*band+.0024*strap
            fold=np.sin(t*150+noise(np.stack([th*1.2,t*9,t*0],-1),121)*3.2)*.0018*S(.30,.40,t)*S(.62,.52,t)*S(1.3,.5,ath)+np.sin(t*170+th*1.5)*.0013*S(.62,.67,t)*S(.78,.73,t)*S(1.6,.8,ath);return h+fold+.0014*noise(np.stack([th*2,t*16,t*0],-1),122)
        def fn(q): th=np.arctan2(q[:,2],q[:,1]);return up(q[:,0],th,det(q[:,0],th))
        bm='boot';mk=lambda p: (s.add(p,sk=s.skin),s.add(mirror(p,p.name),sk=s.skin));B=lambda n,m,*a,**kw: mk(Piece(n,m,*a,**kw))
        B('boot','boot',q,f,c,fn,high=3)
        # sole
        pts=np.array([[-.098,0],[-.090,.026],[-.062,.038],[-.02,.037],[.03,.040],[.08,.051],[.125,.057],[.165,.052],[.195,.034],[.212,.006],[.206,-.020],[.180,-.040],[.135,-.048],[.09,-.044],[.03,-.036],[-.02,-.036],[-.062,-.036],[-.090,-.024]]);O=Path(np.stack([pts[:,1],pts[:,1]*0,pts[:,0]],1)[::1]*1.,np.repeat([[0,1.,0]],len(pts),0),True);O=Path(spline(np.stack([pts[:,1],pts[:,1]*0,pts[:,0]],1),120,True),np.repeat([[0,1.,0]],120,0),True)
        pr=np.array([[-.004,.054],[.004,.050],[.0065,.040],[.005,.026],[.0085,.021],[.0095,.003],[.007,.0],[-.012,.0],[-.040,.0]]);ls_=np.linspace(0,1,len(pr))
        def sole(t,q):
            p=np.stack([np.interp(t,O.t,O.P[:,i]) for i in(0,1,2)],1);cc=np.stack([p[:,0]*0+.004,p[:,0]*0,np.clip(p[:,2],-.055,.155)],1);d=p-cc;r=np.linalg.norm(d,axis=1);u=d/np.maximum(r,1e-6)[:,None];o=np.interp(q,ls_,pr[:,0]);y=np.interp(q,ls_,pr[:,1]);o=np.maximum(o,-r*.96);z=p[:,2];w=np.abs((t*O.len/.021)%1-.5);lug=S(.17,.12,w)*(y<.0195)*(q<.80);o=o-lug*.0065;y=np.where((q>.70),y+.006*S(.17,.12,w),y);arch=S(-.045,-.02,z)*S(.055,.02,z);y=np.where(y<.021,y+arch*.010*(y<.012),y);y=y+np.where(y>.022,.006*S(.10,.20,z)*(y-.022)/.03,0)+np.where(z>.16,.010*S(.16,.215,z)*(y<.05),0);x=p+u*o[:,None];return c0+(Sd*x[:,:1]+F*x[:,2:])*k+np.array([0,1.,0])*(y*k)[:,None]
        mk(solid(sweep('sole','sole',None,sole,30,8,True,(O.len*k,.105*k),flip=False,high=3)))
        # padded top, tongue, laces, eyelets
        th=np.linspace(0,2*np.pi,40,endpoint=False);P=up(np.zeros(40)+.006,th,.0);N=unit((P-P.mean(0))*[1,0,1]);mk(tube('boottop','bootpad',Path(P,N,True),lambda t:.0078*k,seg=18,n=6,high=2,disp=lambda t,a:.0008*np.sin(t*2*np.pi*22)))
        tt=np.linspace(-.05,.615,30);P=up(np.clip(tt,0,1),tt*0,.0012-.006*S(.56,.615,tt));P[tt<0]+=(np.array([0,1.,0])*(-tt[tt<0])*.50*k)[:,None]*1. if False else (-tt[tt<0])[:,None]*np.array([0,.55*k,0])+F*(-tt[tt<0])[:,None]*.10*k;N=[]
        a_=up(np.clip(tt,0,1),tt*0,.0);b_=up(np.clip(tt,0,1),tt*0,.01);N=unit(b_-a_);mk(ribbon('tongue','tongue',Path(P,N),.050*k,.005,seg=10,high=3))
        hs=np.linspace(.03,.60,9);w=.335
        def e(t,sg,o=.0045): return up(np.array([t]),np.array([sg*w*(1+.18*t)]),o)[0]
        for i,t in enumerate(hs):
            for sg in(1,-1):
                p=e(t,sg);p2=e(t,sg,.02);n=unit(p2-p);u=unit(up(np.array([t+.01]),np.array([sg*w]),.0045)[0]-up(np.array([t-.01]),np.array([sg*w]),.0045)[0]);v=np.cross(n,u);x=np.linspace(0,2*np.pi,10,endpoint=False);q=Path(p+(np.cos(x)[:,None]*u+np.sin(x)[:,None]*v)*.0042*k,np.repeat(n[None],10,0),True);A=tube('eyelet','bright',q,.0015*k,seg=8,n=4,high=2,share='eyelet');s.add(A,sk=s.skin);mm=mirror(A,'eyelet');s.add(mm,sk=s.skin)
        for sg in(1,-1):
            P=[];N=[]
            for i in range(len(hs)-1):
                x0=e(hs[i],sg*(-1)**i,.0055);x1=e(hs[i+1],-sg*(-1)**i,.0055);m=up(np.array([(hs[i]+hs[i+1])/2]),np.array([0.]),.0115+(.0025 if sg>0 else 0))[0];P+=[x0,x0*.45+m*.55+(m-(x0+x1)/2)*.35,m,x1*.45+m*.55+(m-(x0+x1)/2)*.35]
            P.append(x1);P=np.array(P);mk(tube('lace%d'%(sg>0),'lace',Path(spline(P,140),np.repeat(unit(F+[0,.4,0])[None],140,0),n=500),.0026*k,seg=52,n=4,high=2,share='lace'))
        o=up(np.array([.035]),np.array([0.]),.016)[0]
        for sg in(1,-1):
            q=np.array([[0,0,0],[.018,.014,.006],[.036,.006,.004],[.034,-.018,.000],[.016,-.014,.004],[0,0,.002]])*k;P=o+Sd*q[:,:1]*sg+np.array([0,1.,0])*q[:,1:2]+F*q[:,2:];mk(tube('bow%d'%(sg>0),'lace',Path(spline(P,40),np.repeat(F[None],40,0)),.0025*k,seg=14,n=4,high=2,share='bow'));q=np.array([[0,0,0],[.010,-.018,.006],[.017,-.042,.004],[.021,-.066,.002]])*k;P=o+Sd*q[:,:1]*sg+np.array([0,1.,0])*q[:,1:2]+F*q[:,2:];mk(tube('laceend%d'%(sg>0),'lace',Path(spline(P,20),np.repeat(F[None],20,0)),.0025*k,seg=6,n=4,high=2,share='laceend',cap=True))
    def skins(s,skinuv=1.):
        """Head with neck and chest, arms with fingers, belly for the short top."""
        H=s.D.H;b=H.B;bf=H.body_faces();F=b.f[bf];U=b.uv[b.fuv[bf]];c=H.v[F].mean(1);W=H.W;nm=H.wn;k=s.k;D=s.D;v=H.v
        def per(fs,uvs,scale): z=np.zeros(uvs.shape[:2]);u=uvs.reshape(-1,2);u=u*scale;m=u.mean(0);return np.concatenate([u.reshape(uvs.shape),np.stack([z,z,z+1,z+1],-1),uvs],-1)
        def metric(fs,uvs): a=np.linalg.norm(np.cross(v[fs[:,2]]-v[fs[:,0]],v[fs[:,3]]-v[fs[:,1]]),axis=1).sum()/2;d=lambda a,b:a[:,0]*b[:,1]-a[:,1]*b[:,0];return np.sqrt(a/np.abs(d(uvs[:,2]-uvs[:,0],uvs[:,3]-uvs[:,1])/2).sum())
        def piece(m,name,mat,**kw): fs=F[m];uu=U[m];vv,ff,_=compact(v,fs);return Quad(name,mat,vv,ff,per(fs,uu,metric(fs,uu)),**kw)
        mc=U.mean(1);inner=((mc[:,0]<.165)&(mc[:,1]>.50)&(mc[:,1]<.68))|((mc[:,0]>.74)&(mc[:,1]<.145)|((mc[:,0]>.25)&(mc[:,0]<.45)&(mc[:,1]<.40)&(mc[:,1]>.16)&(c[:,1]>D.neck[1])))
        tt,_=D.armpos(c);arm=D.H.W[F].mean(1)[:,[i for i,n in enumerate(nm) if any(x in n for x in('upperarm','lowerarm','wrist','finger','metacarpal'))]].sum(1)>.5
        isl=mc[:,0]>.63;headm=isl&(mc[:,1]>.14)&(c[:,1]>D.neck[1]-.12)&~inner;low=(.115 if s.male else .23)*k;chest=~isl&~inner&~arm&(c[:,1]>D.neck[1]-low)&(np.abs(c[:,0])<.125*k)&(c[:,1]<D.neck[1]+.2)&((c[:,2]>-.03)|(c[:,1]>D.neck[1]-.06))
        s.headp=s.add(piece(headm,'head','face',high=2,dens=2.5,sheet=0),sk=s.skin);s.add(piece(chest,'chest','skin',high=2,dens=1.0,sheet=0),sk=s.skin)
        if not s.male: y0=s.D.hip-.0*k;y1=s.D.hip+.21*k;s.add(piece(~isl&~arm&(c[:,1]>y0)&(c[:,1]<y1),'belly','skin',high=2,dens=.9,sheet=0),sk=s.skin)
        L=c[:,0]>0;fg=lambda *n: W[F].mean(1)[:,[nm.index(x+'.L') for x in n]].sum(1);tips=fg(*['finger%d-%d'%(i,j) for i in range(2,6) for j in(2,3)],'finger1-3',);s.arml=piece(arm&L&(tt>.93)&(tt<1.95),'arm','skin',high=2,dens=1.0,sheet=0);s.add(s.arml,sk=s.skin);s.add(mirror(s.arml,'arm'),sk=s.skin)
        hand=arm&L&(tt>=1.9);t2=fg(*['finger%d-%d'%(i,j) for i in range(2,6) for j in(2,3)],'finger1-2','finger1-3');fin=piece(hand&(t2>.12),'fingers','skin',high=2,dens=1.35,sheet=0);s.add(fin,sk=s.skin);s.add(mirror(fin,'fingers'),sk=s.skin)
        gm=hand&(tips+fg('finger1-2')*0<.50);fs=F[gm];vv,ff,ui=compact(v,fs);nn=normals(v,F)[ui];Lp=loops(ff);op=np.zeros(len(vv),bool)
        gl=Quad('glove','glove',vv+nn*.0020,ff,per(fs,U[gm],metric(fs,U[gm])),high=2,dens=1.0);s.add(gl,sk=s.skin);s.add(mirror(gl,'glove'),sk=s.skin);gv=gl.level(0)[0]
        for i,lp in enumerate(Lp):
            q=lp[:-1] if lp[0]==lp[-1] else lp;P=gv[q];n=unit(P-P.mean(0));big=len(q)>16 and np.linalg.norm(P-P.mean(0),axis=1).mean()>.02;p=tube('gloverim%d'%i,'gloverim',Path(P,n,True,smooth=1),(.0032 if big else .0017)*k,seg=16 if big else 10,n=5,high=2);s.add(p,sk=s.skin);s.add(mirror(p,p.name),sk=s.skin)
        # knuckle guards
        G=Skin([(gv,ff,W[ui])])
        for i in range(2,6):
            a=H.head('finger%d-1.L'%i);bb=H.tail('finger%d-1.L'%i);up=unit(np.cross(H.head('finger5-1.L')-H.head('finger2-1.L'),bb-a));up=up if up[1]>0 or up[0]>0 else -up;p,n=G.ray(a+(bb-a)*.10,up)
            if p is None: continue
            A=frame(p,up,unit(bb-a));q=decal('knuckle%d'%i,'gloverim',A,(.0165*k,.024*k),lambda x,m:G.cast(x,m,.03,.012),(3,3),lambda a,b:.0035*np.clip((1-a**4)*(1-b**4),0,1)**.5+.0006,rounded(.5),lift=.0008,high=3,share='knuckle');s.add(q,sk=s.skin);s.add(mirror(q,'knuckle'),sk=s.skin)
    def eyes(s):
        H=s.D.H;m=H.fit('eyes/low-poly');c=m.v[m.f].mean(1);k=(c[:,0]>0);v,f,_=compact(m.v,m.f[k]);o=np.array([v[:,0].min()+v[:,0].max(),v[:,1].min()+v[:,1].max(),0])/2;o[2]=v[:,2].max();r=(v[:,0].max()-v[:,0].min())/2;s.eyeo=o;s.eyer=r;fc=v[f].mean(1);fr=fc[:,2]>o[2]-r*1.15;v,f,_=compact(v,f[fr]);u=v[f]-o;c=np.concatenate([u[...,:2],u[...,:2],np.full(u.shape[:2]+(2,),r)],-1);p=Quad('eye','eye',v,f,c,high=2,low=1,dens=2.4,sheet=0);s.add(p,sk=s.skin);s.add(mirror(p,'eye'),sk=s.skin)
def dress(D,g,sex):
    o=Full(D,g,sex);o.skins();o.eyes();o.boots();o.jacket();o.belt();o.hips();o.legs();o.pack();o.straps();o.badges();o.wrists()
    if o.male: o.scarf();o.hood()
    else: o.necklace();o.hood()
    return o
