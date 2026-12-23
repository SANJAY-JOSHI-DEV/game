"""Garment cuts and drapes for both heroes. Everything is measured from the body's own joints, so it fits either person."""
import numpy as np
from cloth import *
S=lambda a,b,x: (lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
unit=lambda v: v/np.maximum(np.linalg.norm(v,axis=-1,keepdims=True),1e-9)
import ctypes,os
_l=ctypes.CDLL(os.environ.get('RASTER_SO','raster.so'));_r={}
def noise(p,seed=0,oct=3):
    """Smooth value noise in 3D, about -1..1."""
    if seed not in _r: _r[seed]=(np.random.RandomState(seed).rand(64,64,64)*2-1).astype(np.float32)
    p=np.ascontiguousarray(p,np.float32);o=np.empty(p.shape[:-1],np.float32);_l.vnoise(p.ctypes.data_as(ctypes.c_void_p),ctypes.c_long(o.size),_r[seed].ctypes.data_as(ctypes.c_void_p),int(oct),o.ctypes.data_as(ctypes.c_void_p));return o
class Dress:
    def __init__(s,H,sex,seed=1):
        s.H=H;s.sex=sex;b=H.B;t=np.nonzero(b.g==b.names.index('helper-tights'))[0];s.v,s.f,s.src=compact(H.v,b.f[t]);s.fuv=b.fuv[t];s.uv=b.uv;s.W=H.W[s.src];s.k=H.v[H.B.f[H.body_faces()]].max()/1.83
        j=H.head;s.hip=j('pelvis.L')[1];s.neck=j('neck01');s.sh=j('upperarm01.L');s.el=j('lowerarm01.L');s.wr=j('wrist.L');s.hipj=j('upperleg01.L');s.kn=j('lowerleg01.L');s.an=j('foot.L');s.vn=normals(s.v,s.f)
        arm=np.array([any(k in n for k in('upperarm','lowerarm','wrist','finger','metacarpal')) for n in H.wn]);s.arm=s.W[:,arm].sum(1);s.bv,s.bf=subdiv_body(H,H.body_faces()[H.v[b.f[H.body_faces()]].mean(1)[:,1]<s.neck[1]+.12*s.k],1);s.skin=tree(s.bv,s.bf)
    def region(s,vm):
        """Faces whose corners all satisfy vm; returns v,f,fuv,index into tights."""
        fm=vm[s.f].all(1);v,f,u=compact(s.v,s.f[fm]);return v,f,s.fuv[fm],u
    def legaxis(s,y,x):
        """Centre line of the leg at height y."""
        sg=np.where(x>0,1,-1);t=np.clip((s.kn[1]-y)/(s.kn[1]-s.an[1]),-3,1)[...,None];a=np.where(t<0,s.kn+(s.hipj-s.kn)*(-t*(s.kn[1]-s.an[1])/(s.hipj[1]-s.kn[1])),s.kn+(s.an-s.kn)*t);return a*np.stack([sg,np.ones_like(sg),np.ones_like(sg)],-1)
    def armpos(s,p):
        """Distance along the arm: 0 shoulder, 1 elbow, 2 wrist; and distance to its axis."""
        q=p*np.array([1,1,1.]);q=np.stack([np.abs(p[...,0]),p[...,1],p[...,2]],-1);a=s.el-s.sh;t=((q-s.sh)@a)/(a@a);b=s.wr-s.el;u=((q-s.el)@b)/(b@b);tt=np.where(u>0,1+u,np.minimum(t,1));c=np.where((u>0)[...,None],s.el+u[...,None]*b,s.sh+np.minimum(t,1)[...,None]*a);return tt,c*np.stack([np.sign(p[...,0]+1e-9),np.ones(p.shape[:-1]),np.ones(p.shape[:-1])],-1)
    # ---------------------------------------------------------------- trousers
    def pants(s,waist,hem,loose=.018,girth=.16,length=1.26,lv=2,frames=45,hemr=.066,seed=3):
        k=s.k;y=s.v[:,1];v,f,fuv,u=s.region((s.arm<.05)&(y<waist+.02*k)&(y>hem-.02*k));top=v[:,1]>waist-.012*k;L=loops(f);ring=[l for l in L];isw=np.zeros(len(v),bool);ish=np.zeros(len(v),bool)
        for l in ring: (isw if v[l,1].mean()>s.hip-.1 else ish)[l]=1
        v=relax(v,f,6,.5);v[isw,1]=waist;v[ish,1]=hem;n=normals(v,f);ax=s.legaxis(v[:,1],v[:,0]);low=S(s.hipj[1]-.02,s.hipj[1]-.22,v[:,1]);calf=S(s.kn[1],s.an[1]+.2,v[:,1])
        st=v+n*(.004+loose*S(waist,waist-.12*k,v[:,1]))[:,None];d=st-ax;d[:,1]=0;st=st+d*(girth*low+.25*calf)[:,None];st=st*1.;
        for l in ring:
            if ish[l[0]]: c=v[l].mean(0);dd=v[l]-c;dd[:,1]=0;st[l]=c+unit(dd)*hemr*k+[0,0,0];st[l,1]=hem
        rest=st.copy();gy=np.linspace(0,waist+.1,400);gs=1.06+(length-1.06)*S(s.hipj[1]-.05,s.kn[1]-.06,gy)+.10*np.exp(-((gy-s.hipj[1]+.09*k)/(.05*k))**2);gc=np.concatenate([[0],np.cumsum((gs[1:]+gs[:-1])/2*(gy[1]-gy[0]))]);rest[:,1]=np.interp(rest[:,1],gy,gc-gc[-1]+gy[-1]);rest[ish]+=(rest[ish]-np.array([v[l].mean(0) for l in ring if ish[l[0]]])[(v[ish,0]<0).astype(int)*0+0]*0)*0
        for l in ring:
            if ish[l[0]]: c=rest[l].mean(0);rest[l]=c+(rest[l]-c)*1.5
        g=f;P=st;R=rest;P0=st;pin=np.maximum(isw*1.,ish*1.);pin=pin[:,None];fu=fuv;U=None;fs=[f];src=s.W[u]
        for i in range(lv):
            g2,P=split(g,P,True);_,P0=split(g,P0,True);_,R=split(g,R,True);_,pin=split(g,pin);_,src=split(g,src);g=g2;fs.append(g)
        for _ in range(3): P=clear(P,s.skin,.010*k);P=relax(P,g,2,.5,hold=pin[:,0]>.5)
        P=clear(P,s.skin,.009*k);P=P+normals(P,g)*(noise(P*np.array([13,30,13]),seed)*.007*S(waist,waist-.15,P[:,1]))[:,None]
        fl=s.bv[s.bf].mean(1)[:,1]>s.an[1]+.09;R=clear(R,s.skin,.009*k);out=simulate(P,R,g,(pin[:,0]>.99)*1.,[(s.bv,s.bf[fl])],frames=frames,thick=.005*k,mass=.4,tension=20,bend=1.6,gravity=.4,air=5,log='pants',friction=4);return dict(v=out,P0=P0,v0=st,fs=fs,fuv=fuv,W=src)
    # ---------------------------------------------------------------- jacket
    def jacket(s,hem,gap,cuff=1.10,loose=.02,sleeve=.20,length=1.14,lv=2,frames=45,under=None,seed=5):
        k=s.k;y=s.v[:,1];tt,c=s.armpos(s.v);torso=s.arm<.5;ny=s.neck[1]+.0*k
        nr=np.linalg.norm((s.v-[0,s.neck[1],s.neck[2]-.01])[:,[0,2]],axis=1);keep=((torso&(y>hem-.02*k)&(y<ny+.0*k))|(~torso&(tt<cuff+.12)));front=(s.v[:,2]>s.neck[2]+.01)&(np.abs(s.v[:,0])<gap(y)*.62)&torso;v,f,fuv,u=s.region(keep&~front)
        v0=v;tt,c=s.armpos(v);tor=s.arm[u]<.5;v=relax(v,f,8,.5);L=loops(f);hemv=np.zeros(len(v),bool);cuffv=hemv.copy();frontv=hemv.copy();neckv=hemv.copy()
        for l in L:
            for q in np.unique(l):
                p=v0[q]
                if not tor[q] and tt[q]>.6: cuffv[q]=1
                elif abs(p[0])<gap(p[1])*1.25+.012 and p[2]>s.neck[2]+.03 and p[1]>hem+.012: frontv[q]=1
                elif p[1]<hem+.05: hemv[q]=1
                else: neckv[q]=1
        n=normals(v,f);ta,ca=s.armpos(v);sl=(1-tor)*1.;sl=s.arm[u];bust=1.;st=v+n*(loose*(1-sl)+.006)[:,None];d=v-ca;st=st+unit(d)*(sleeve*np.linalg.norm(d,axis=1)*S(-.1,.35,ta)*sl)[:,None]
        st[hemv,1]=hem;st[frontv,0]=np.sign(st[frontv,0])*gap(st[frontv,1])
        for l in L:
            q=np.unique(l);q=q[cuffv[q]]
            if len(q):
                cc=v[q].mean(0);a=unit((s.wr-s.sh)*np.array([np.sign(cc[0]),1,1]));e=s.el*np.array([np.sign(cc[0]),1,1])+a*(cuff-1)*np.linalg.norm(s.wr-s.el);dd=st[q]-e;dd-=(dd@a)[:,None]*a;st[q]=e+unit(dd)*np.linalg.norm(dd,axis=1).mean()*1.
        rest=st.copy();a=unit(s.el-s.sh);t2=np.clip(ta,0,None)*sl;rest+=(np.stack([np.sign(v[:,0]),np.ones(len(v)),np.ones(len(v))],1)*a)*(t2*(length-1)*np.linalg.norm(s.el-s.sh))[:,None];rest[:,1]-=(1-sl)*np.clip(s.sh[1]-rest[:,1],0,None)*.05
        pin=(hemv*1.+cuffv+neckv)[:,None].clip(0,1);tag=np.stack([hemv,cuffv,frontv,neckv],1)*1.
        g=f;P=st;R=rest;P0=st;fs=[f];src=s.W[u]
        for i in range(lv):
            g2,P=split(g,P,True);_,P0=split(g,P0,True);_,R=split(g,R,True);_,pin=split(g,pin);_,src=split(g,src);_,tag=split(g,tag);g=g2;fs.append(g)
        for _ in range(3): P=clear(P,s.skin,.017*k);P=relax(P,g,2,.5,hold=tag[:,2]>.5)
        P=clear(P,s.skin,.016*k);P=P+normals(P,g)*(noise(P*np.array([20,22,14]),seed)*.005)[:,None];R=clear(R,s.skin,.016*k);body=[(s.bv,s.bf)]+([under] if under else [])
        out=simulate(P,R,g,(pin[:,0]>.99)*1.,body,frames=frames,thick=.005*k,mass=.7,tension=30,bend=3,gravity=.4,air=5,log='jacket');return dict(v=out,P0=P0,v0=st,fs=fs,fuv=fuv,W=src,tag=tag)
    # ---------------------------------------------------------------- shirt
    def shirt(s,hem,neck,arm=.18,loose=.006,length=1.07,lv=2,frames=36,seed=9,low_arm=.5):
        """neck(x): height of the front neckline at |x|."""
        k=s.k;tt,c=s.armpos(s.v);y=s.v[:,1];tor=s.arm<low_arm;fr=s.v[:,2]>s.neck[2]-.02*k;v,f,fuv,u=s.region(tor&(y>hem-.02*k)&(np.where(fr,y<neck(np.abs(s.v[:,0])),y<s.neck[1]-.02*k)));v0=v;v=relax(v,f,5,.5);L=loops(f);h=np.zeros(len(v),bool);o=h.copy()
        for l in L:
            q=np.unique(l);b=v0[q,1]<hem+.05;h[q[b]]=1;o[q[~b]]=1
        nk=o&(np.abs(v0[:,0])<.12*k)&(v0[:,2]>s.neck[2]-.02*k);v[nk,1]=np.minimum(neck(np.abs(v[nk,0])),v[nk,1]+.02);v[h,1]=hem;st=clear(v+normals(v,f)*loose,s.skin,.006*k);rest=st.copy();m=st[:,1].max();rest[:,1]=m-(m-st[:,1])*length;c0=np.array([0,0,st[:,2].mean()]);rest[:,[0,2]]=c0[[0,2]]+(rest[:,[0,2]]-c0[[0,2]])*1.03
        pin=(h|o)[:,None]*1.;tag=np.stack([h,o],1)*1.;g=f;P=st;R=rest;P0=st;fs=[f];src=s.W[u]
        for i in range(lv): g2,P=split(g,P,True);_,P0=split(g,P0,True);_,R=split(g,R,True);_,pin=split(g,pin);_,src=split(g,src);_,tag=split(g,tag);g=g2;fs.append(g)
        P=clear(P,s.skin,.007*k);R=clear(R,s.skin,.007*k);P=P+normals(P,g)*(noise(P*np.array([20,30,20]),seed)*.003)[:,None];out=simulate(P,R,g,(pin[:,0]>.99)*1.,[(s.bv,s.bf)],frames=frames,thick=.004*k,mass=.2,tension=15,bend=.4,gravity=.3,air=5,selfc=False,log='shirt');return dict(v=out,P0=P0,v0=st,fs=fs,fuv=fuv,W=src,tag=tag)
    # ---------------------------------------------------------------- fitted tops: shirt, vest, jacket
    def top(s,hem,limit,cuff=None,off=.006,loose=.006,arm=.10,length=1.03,sleeve=1.06,gap=None,hole=.42,keep=None,lv=2,frames=36,under=None,seed=5,mass=.35,tension=22,bend=1.2,wave=.004,log='top'):
        """A sewn top. hem: height; limit(p): height of the neckline above point p; cuff: how far the sleeves reach (1 elbow, 2 wrist) or None for a vest;
        gap(y): half width of an open front; off/loose: distance from the skin at the edges / in between; arm: extra girth of the sleeves; length, sleeve: surplus cloth that turns into folds."""
        k=s.k;y=s.v[:,1];tt,_=s.armpos(s.v);tor=s.arm<.5;m=(tor&(y>hem-.02*k)&(y<limit(s.v)+.006))|(~tor&(tt<cuff+.10) if cuff else np.zeros(len(y),bool))
        if not cuff: m&=s.arm<hole
        if gap: m&=~((s.v[:,2]>s.neck[2]+.01)&(np.abs(s.v[:,0])<gap(y)*.62)&tor)
        if keep is not None: m&=keep(s.v,s.arm,tt)
        v,f,fuv,u=s.region(m);v0=v;tt,_=s.armpos(v);tor=s.arm[u]<.5;v=relax(v,f,6,.5);tag=np.zeros((len(v),4))   # hem, cuff or arm hole, front edge, neck
        for l in loops(f):
            for q in np.unique(l):
                p=v0[q]
                if (cuff and not tor[q] and tt[q]>.6) or (not cuff and s.arm[u[q]]>.03 and abs(p[0])>.10*k and p[1]>s.sh[1]-.20*k): tag[q,1]=1
                elif gap and abs(p[0])<gap(p[1])*1.25+.012 and p[2]>s.neck[2]+.03 and p[1]>hem+.012: tag[q,2]=1
                elif p[1]<hem+.05: tag[q,0]=1
                else: tag[q,3]=1
        n=normals(v,f);ta,ca=s.armpos(v);sl=s.arm[u] if cuff else np.zeros(len(v));d=v-ca;st=v+n*(off+loose*(1-sl)*S(hem,hem+.10*k,v[:,1]))[:,None];st=st+unit(d)*(arm*np.linalg.norm(d,axis=1)*S(-.1,.35,ta)*(1-.75*S(1.6,1.95,ta))*sl)[:,None]
        h=tag[:,0]>0;st[h,1]=hem;fr=tag[:,2]>0
        if gap: st[fr,0]=np.sign(st[fr,0])*gap(st[fr,1])
        nk=tag[:,3]>0;st[nk,1]=np.minimum(limit(st[nk]),st[nk,1]+.02)
        for l in loops(f):
            q=np.unique(l);q=q[tag[q,1]>0]
            if len(q) and cuff:
                sg=np.sign(v[q].mean(0)[0]);M=np.array([sg,1,1]);a=unit((s.el-s.sh if cuff<1 else s.wr-s.el)*M);e=s.sh*M+(s.el-s.sh)*M*cuff if cuff<1 else s.el*M+(s.wr-s.el)*M*(cuff-1);dd=st[q]-e;dd-=(dd@a)[:,None]*a;r=np.linalg.norm(dd,axis=1);st[q]=e+dd
        rest=st.copy()
        if cuff:
            M=np.stack([np.sign(v[:,0]),np.ones(len(v)),np.ones(len(v))],1);L1=np.linalg.norm(s.el-s.sh);L2=np.linalg.norm(s.wr-s.el);rest+=M*unit(s.el-s.sh)*(np.clip(ta,0,1)*sl*(sleeve-1)*L1)[:,None]+M*unit(s.wr-s.el)*(np.clip(ta-1,0,1.2)*sl*(sleeve-1)*L2)[:,None]
        rest[:,1]-=(1-sl)*np.clip(s.sh[1]-rest[:,1],0,None)*(length-1);pin=(tag.sum(1)>0)[:,None]*1.;g=f;P=st;R=rest;P0=st;fs=[f];src=s.W[u];A=sl[:,None]
        for i in range(lv):
            g2,P=split(g,P,True);_,P0=split(g,P0,True);_,R=split(g,R,True);_,pin=split(g,pin);_,src=split(g,src);_,tag=split(g,tag);g=g2;fs.append(g)
        for _ in range(3): P=clear(P,s.skin,off*.95);P=relax(P,g,2,.5,hold=tag[:,2]>.5)
        P=clear(P,s.skin,off*.9);P=P+normals(P,g)*(noise(P*np.array([20,26,20]),seed)*wave)[:,None];R=clear(R,s.skin,off*.9);out=simulate(P,R,g,(pin[:,0]>.99)*1.,[(s.bv,s.bf)]+([under] if under else []),frames=frames,thick=.004*k,mass=mass,tension=tension,bend=bend,gravity=.35,air=5,selfc=False,log=log);return dict(v=out,P0=P0,v0=st,fs=fs,fuv=fuv,W=src,tag=tag)
