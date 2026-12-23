"""usage: make.py <work> <name>... : sculpts the bodies (high resolution) into <work>/<name>_hi.npz"""
import sys,os,time;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from species import *
def ball(c,r,n=10,m=14):
    v=[];f=[]
    for i in range(n+1):
        for j in range(m): a=np.pi*i/n;b=2*np.pi*j/m;v.append(c+r*V(np.sin(a)*np.cos(b),np.cos(a),np.sin(a)*np.sin(b)))
    for i in range(n):
        for j in range(m): f.append((i*m+j,i*m+(j+1)%m,(i+1)*m+(j+1)%m,(i+1)*m+j))
    return np.array(v),np.array(f)

def srgb(h): return np.array([int(h[i:i+2],16)/255 for i in (1,3,5)])
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def mix(a,b,t): t=np.asarray(t)[...,None];return a*(1-t)+b*t
def noise(p,f,seed=0):
    """Value noise on the rest pose, two octaves, 0..1."""
    def one(q):
        i=np.floor(q).astype(int);u=q-i;u=u*u*(3-2*u);r=0
        for a in (0,1):
            for b in (0,1):
                for c in (0,1):
                    j=i+[a,b,c];h=np.sin(j@np.array([127.1,311.7,74.7])+seed*17.3)*43758.5453;r=r+(h-np.floor(h))*(u[:,0] if a else 1-u[:,0])*(u[:,1] if b else 1-u[:,1])*(u[:,2] if c else 1-u[:,2])
        return r
    return one(p*f)*.65+one(p*f*2.3+5)*.35
def paint(A,p,n,W,I):
    """Coat colours (display values) and gloss from the rest position, facing and bones."""
    N=A['name'];x,y,z=p.T;ax=np.abs(x);w=lambda *b:sum(W[:,I[i]] for i in b);legF,legH=[w(*[a+s for a in b for s in 'LR']) for b in(('rad','can','hof'),('tib','met','hif'))];H=A['H'];d=(p-H.o)/H.L;hs,hu=d@H.f,d@H.u;hx=ax/H.L;head=w('head','jaw','earL','earR');face=head*(1-w('earL','earR'));eara=w('earL','earR');under=ss(.05,-.75,n[:,1]);big=noise(p,3.2/A['H'].L*.3,1);fine=noise(p,26*.3/A['H'].L,2);gl=np.zeros(len(p));P=A['fore']['P'];G=A['hind']['P'];tail=w('tail1','tail2','tail3')
    a,b=A['earJ'];q=p*[1,1,1];q[:,0]=ax;e=nz(b-a);et=np.clip(((q-a)@e)/np.linalg.norm(b-a),0,1);inner=eara*ss(.05,.5,n[:,2]+np.sign(x)*n[:,0]*.15)
    if N in('stag','hind'):
        c=mix(srgb('#80654c'),srgb('#6a4e38'),big)
        if N=='hind': c=mix(srgb('#8d7256'),srgb('#7a5d43'),big)
        c=mix(c,srgb('#5b4128'),ss(.55,.95,n[:,1])*ss(.10,.0,ax)*.7*(1-head)); c=mix(c,srgb('#b39770'),under*(1-legF)*(1-legH)*(1-head)*.85)
        if N=='stag': c=mix(c,srgb('#4f3826'),w('neck1','neck2')*ss(1.25,.95,y)*.75+w('neck1','neck2','neck3')*.3)
        r=ss(-.60,-.70,z-ax*.25+(y-.95)*.08)*ss(.72,.84,y);c=mix(c,srgb('#d9c08d'),r*.95);c=mix(c,srgb('#a9803f'),tail*.6)
        c=mix(c,srgb('#5a4230'),ss(.52,.36,y)*np.maximum(legF,legH)*.75);c=mix(c,srgb('#b79c78'),np.maximum(legF,legH)*ss(-.1,-.7,n[:,0]*np.sign(x))*.5)
        c=mix(c,srgb('#6d5039'),face*ss(.3,.75,hs)*.6);c=mix(c,srgb('#c9b594'),face*ss(-.05,-.11,hu)*ss(.55,.8,hs));c=mix(c,srgb('#b99d78'),face*np.exp(-((hs-.33)**2+(hu-.085)**2)/.006)*.65);c=mix(c,srgb('#c7ad86'),inner*.8);c=mix(c,srgb('#4a3423'),eara*(1-inner)*ss(.8,1,et)*.6)
        nose=face*ss(.90,.95,hs)*ss(-.075,-.05,hu);c=mix(c,srgb('#17110e'),nose);gl+=nose*.75
    elif N=='horse':
        c=mix(srgb('#5f4130'),srgb('#4b3123'),big);c=mix(c,srgb('#7b5b43'),under*.4*(1-legF)*(1-legH));c=mix(c,srgb('#38241a'),ss(.55,1,n[:,1])*.5);c=mix(c,srgb('#3d281c'),w('neck2','neck3')*.35);c=mix(c,srgb('#3a251a'),np.maximum(legF,legH)*.4)
        k=np.maximum(legF*ss(.56,.44,y),legH*ss(.70,.52,y));c=mix(c,srgb('#17110e'),k*.95);c=mix(c,srgb('#2a1a12'),face*ss(.62,.92,hs)*.85);c=mix(c,srgb('#e8e2d6'),face*ss(.055,.035,hx+(hs-.4)**2*.05)*ss(.18,.26,hs)*ss(.80,.72,hs)*ss(.05,.10,hu)*.95)
        c=mix(c,srgb('#e4ddd0'),((x>0)&(z<0))*legH*ss(.33,.30,y+.03*fine)*.95);c=mix(c,srgb('#3a2417'),inner*.7);c=mix(c,srgb('#1a1310'),tail);c=mix(c,srgb('#1d1410'),face*np.exp(-((hs-.285)**2+(hu-.095)**2)/.003)*.7);gl+=.20+face*ss(.9,1,hs)*.2
    elif N=='cow':
        c=mix(srgb('#b9ad9c'),srgb('#a3978a'),big);c=mix(c,srgb('#756b60'),np.clip(ss(1.18,1.40,y)*w('chest')*.6+w('neck1','neck2')*.38+face*.15,0,.8));c=mix(c,srgb('#c9c0b2'),under*.5);c=mix(c,srgb('#82786c'),np.maximum(legF,legH)*ss(.50,.30,y)*.55);c=mix(c,srgb('#b08c7c'),w('loin')*ss(.63,.55,y)*(z<-.3)*.8)
        c=mix(c,srgb('#5b534b'),face*np.exp(-((hs-.36)**2+(hu-.075)**2)/.006)*.75);c=mix(c,srgb('#8a7f74'),face*ss(.55,.85,hs)*.7);nose=face*ss(.88,.95,hs)*ss(-.10,-.06,hu);c=mix(c,srgb('#221c1a'),nose);gl+=nose*.7;c=mix(c,srgb('#cfae9d'),inner*.75);c=mix(c,srgb('#2a2420'),tail*ss(.78,.66,y))
    elif N=='fox':
        c=mix(srgb('#a8673a'),srgb('#8f5229'),big);c=mix(c,srgb('#8a4a22'),ss(.5,1,n[:,1])*.45*(1-tail));c=mix(c,srgb('#ece6da'),(1-tail)*ss(.0,-.55,n[:,1])*(1-legF)*(1-legH)*(1-head)*.9);c=mix(c,srgb('#ece6da'),w('neck1','neck2','neck3','chest')*ss(.15,.75,n[:,2]-n[:,1]*.4)*ss(.05,.03,ax)*ss(.28,.33,y+z*.2)*.95)
        ch=face*np.maximum(ss(.02,-.05,hu),ss(-.02,-.05,hu+(hs-.55)*.10));c=mix(c,srgb('#efe9de'),ch*.95);k=np.maximum(legF*ss(.21,.12,y),legH*ss(.17,.09,y));c=mix(c,srgb('#1b1512'),k*.95);c=mix(c,srgb('#1c1613'),eara*(1-inner)*ss(.10,.4,et)*.95);c=mix(c,srgb('#d9c9b4'),inner*.8)
        c=mix(c,srgb('#7f4a28'),tail*ss(-.45,-.55,z)*.55);c=mix(c,srgb('#f3eee6'),tail*ss(-.615,-.645,z+.01*fine));c=mix(c,srgb('#4a2a18'),face*np.exp(-((hs-.62)**2/.012+(hu-.02)**2/.0015))*.5);nose=face*ss(.945,.965,hs);c=mix(c,srgb('#0e0b0a'),nose);gl+=nose*.8
    elif N=='boar':
        c=mix(srgb('#5c4e40'),srgb('#41372e'),big);c=mix(c,srgb('#2b2420'),ss(.35,.95,n[:,1])*ss(.16,.02,ax)*.8*(1-head));c=mix(c,srgb('#6f5f4c'),ss(.2,.8,fine)*.35);c=mix(c,srgb('#564838'),under*.5);c=mix(c,srgb('#1b1613'),np.maximum(legF*ss(.40,.24,y),legH*ss(.36,.22,y))*.92)
        c=mix(c,srgb('#7d6e5c'),face*np.exp(-((hs-.62)**2/.03+(hu+.10)**2/.006))*.55);c=mix(c,srgb('#2a221d'),face*ss(.55,.9,hs)*.65);c=mix(c,srgb('#1e1814'),face*np.exp(-((hs-.385)**2+(hu-.085)**2)/.004)*.7);c=mix(c,srgb('#231c18'),eara*(1-inner)*.8);c=mix(c,srgb('#5a4a3e'),inner*.6);nose=face*ss(.955,.975,hs);c=mix(c,srgb('#4a3a36'),nose);gl+=nose*.65;c=mix(c,srgb('#1d1714'),tail*ss(.60,.50,y))
    elif N=='bear':
        c=mix(srgb('#5f4227'),srgb('#46301d'),big);c=mix(c,srgb('#7c5a37'),ss(.2,.9,n[:,1])*(.35+.4*fine)*(1-head));c=mix(c,srgb('#33221a'),np.maximum(legF*ss(.72,.35,y),legH*ss(.62,.30,y))*.8);c=mix(c,srgb('#3a2818'),under*.6);c=mix(c,srgb('#74532f'),w('neck1','neck2','neck3')*.35)
        c=mix(c,srgb('#93714a'),face*ss(.52,.70,hs)*.75);c=mix(c,srgb('#33231a'),face*np.exp(-((hs-.475)**2+(hu-.075)**2)/.004)*.75);c=mix(c,srgb('#2c1e15'),inner*.7);nose=face*ss(.945,.965,hs)*ss(-.10,-.07,hu);c=mix(c,srgb('#0f0c0b'),nose);gl+=nose*.85
    else:
        c=mix(srgb('#9a7f58'),srgb('#7c6241'),big);c=mix(c,srgb('#5d4830'),fine*ss(.0,.8,n[:,1])*.55);c=mix(c,srgb('#ebe4d6'),ss(-.15,-.7,n[:,1])*(1-legF)*(1-legH)*.9);c=mix(c,srgb('#b08a58'),w('neck1','neck2')*.4+np.maximum(legF,legH)*.35);c=mix(c,srgb('#d9cbb2'),face*np.exp(-((hs-.42)**2+(hu-.10)**2)/.018)*.6);c=mix(c,srgb('#1d1713'),eara*ss(.82,.90,et));c=mix(c,srgb('#cdb294'),inner*.55*(1-ss(.8,.9,et)));c=mix(c,srgb('#f1ede5'),tail*.95);c=mix(c,srgb('#2a211a'),tail*ss(.2,.7,n[:,1])*.9);nose=face*ss(.965,.985,hs)*ss(-.03,.0,hu);c=mix(c,srgb('#5a4034'),nose*.8);gl+=nose*.4
    m=A.get('mouth')
    if m: c=mix(c,c*.28,face*np.exp(-((hu-m[0])/.016)**2)*ss(m[1]-.02,m[1]+.03,hs)*(1-ss(1.,1.03,hs)))
    if N in('stag','hind','horse','cow','boar'): # hooves
        for Q in (P,G): u=((np.abs(z-Q[-1][2])<.16)&(ax>0))*(w('hofL','hofR','hifL','hifR')>.35)*ss(Q[-1][1]*2.45,Q[-1][1]*2.15,y);c=mix(c,srgb('#2a221c' if N!='cow' else '#38302a')*(.8+.5*fine[:,None]),u);gl+=u*.35
    c=c*(.90+.20*fine)[:,None];leg=np.maximum(legF,legH);flow=np.clip(np.maximum(leg,face*.0+w('neck1','neck2','chest')*ss(.2,.8,n[:,2])),0,1);return np.clip(c,0,1),np.clip(gl,0,1),flow
def horny(A):
    """Antlers or horns: tapering tubes. Returns (vertices, faces, colour, bone) in rest pose for both sides."""
    H=A['H'];L=H.L;T=[]
    def tube(P,R,m=8):
        P=np.array(P,float);n=len(P);from_=np.linspace(0,n-1,(n-1)*4+1);cr=lambda X,t:(lambda i,f:.5*(2*X[i]+(-X[max(i-1,0)]+X[i+1])*f+(2*X[max(i-1,0)]-5*X[i]+4*X[i+1]-X[min(i+2,n-1)])*f*f+(-X[max(i-1,0)]+3*X[i]-3*X[i+1]+X[min(i+2,n-1)])*f**3))(min(int(t),n-2),t-min(int(t),n-2));C=np.array([cr(P,t) for t in from_]);r=np.array([cr(np.array(R,float),t) for t in from_]);v=[];ref=V(.3,.2,1)
        for i,(c,q) in enumerate(zip(C,r)): d=nz(C[min(i+1,len(C)-1)]-C[max(i-1,0)]);a=nz(np.cross(d,ref));b=np.cross(d,a);v+=[c+max(q,.0012)*(a*np.cos(t)+b*np.sin(t))*(1+.07*np.sin(5*i+3*t)) for t in np.linspace(0,2*np.pi,m,endpoint=False)]
        f=[(i*m+j,i*m+(j+1)%m,(i+1)*m+(j+1)%m,(i+1)*m+j) for i in range(len(C)-1) for j in range(m)];T.append((np.array(v),np.array(f),np.repeat(np.linspace(0,1,len(C)),m)))
    if A['name']=='stag':
        o=H(.10,.25,.095);B=[o,o+V(.05,.10,-.06),o+V(.17,.27,-.17),o+V(.27,.48,-.18),o+V(.26,.68,-.06)];tube(B,[.021,.019,.0165,.014,.004]);tube([o+V(.012,.02,-.01),o+V(.045,.03,.10),o+V(.055,.10,.20),o+V(.045,.17,.235)],[.014,.012,.009,.002],6);tube([o+V(.05,.10,-.06),o+V(.10,.13,.04),o+V(.115,.21,.10)],[.012,.010,.002],6)
        tube([o+V(.17,.27,-.17),o+V(.24,.30,-.04),o+V(.25,.38,.05),o+V(.235,.44,.075)],[.013,.011,.008,.002],6);tube([o+V(.27,.48,-.18),o+V(.36,.57,-.20),o+V(.40,.68,-.17)],[.012,.010,.002],6);tube([o+V(.27,.48,-.18),o+V(.25,.60,-.25),o+V(.20,.72,-.28)],[.012,.010,.002],6);col=lambda t,v:mix(srgb('#5b4632'),srgb('#cdbb98'),ss(.55,1,t))*(.75+.4*noise(v,60)[:,None])
    elif A['name']=='cow': o=H(-.01,.13,.17);tube([o-V(.02,.0,0),o+V(.07,.03,-.02),o+V(.13,.13,-.02),o+V(.115,.25,.02),o+V(.085,.30,.04)],[.031,.029,.023,.013,.003],9);col=lambda t,v:mix(srgb('#6b6055'),srgb('#241d19'),ss(.5,1,t))*(.85+.3*noise(v,40)[:,None])
    elif A['name']=='boar':
        o=H(.70,-.135,.095);tube([o-V(.006,.02,.0),o+V(.018,.012,.008),o+V(.026,.048,-.004),o+V(.018,.080,-.026)],[.0095,.0085,.006,.001],6);u=H(.76,-.09,.10);tube([u-V(.006,.01,0),u+V(.014,.008,.002),u+V(.018,.030,-.008)],[.008,.007,.001],6);col=lambda t,v:mix(srgb('#b9a888'),srgb('#e6dcc6'),ss(.2,.8,t))*(.85+.25*noise(v,60)[:,None])
    elif A['name']=='bear': # claws, bound to the feet
        out=[]
        for b,z in(('hof',.515),('hif',-.395)):
            for i in range(5):
                T.clear();x=.170+(i-2)*.031;q=z-.010*abs(i-2)+.012;tube([(x,.036,q),(x,.028,q+.032),(x,.006,q+.055)],[.0085,.0070,.0012],4);v,f,t=T[0]
                for sx,s in((1,'L'),(-1,'R')): out.append((v*[sx,1,1],f if sx>0 else f[:,::-1],np.repeat(srgb('#2b2320')[None],len(v),0)*(.8+.6*t)[:,None],b+s))
        return out
    else: return None
    out=[]
    for sx in (1,-1):
        for v,f,t in T: out.append((v*[sx,1,1],f if sx>0 else f[:,::-1],np.clip(col(t,v),0,1)))
    return out
def hair(A,S):
    """Mane, forelock and tail as flat locks that follow the neck: list of (vertices [n,4], colours, bones)."""
    rng=np.random.default_rng(5);out=[];N=A['name'];up=lambda z:np.interp(z,ZT,YT)
    def lock(P,w0,c,bone,side): # P: points along the lock
        P=np.array(P);n=len(P);v=[];
        for i in range(n):
            d=nz(P[min(i+1,n-1)]-P[max(i-1,0)]);s=nz(np.cross(d,side));t=i/(n-1);w=w0*(1-t**2.2)*(.75+.5*min(1,t*4));v+=[P[i]-s*w,P[i]+s*w]
        f=[(2*i,2*i+1,2*i+3,2*i+2) for i in range(n-1)];out.append((np.array(v),np.array(f),np.clip(np.repeat(c[None],len(v),0)*(.7+.5*np.repeat(np.linspace(0,1,n),2))[:,None],0,1),bone))
    if N=='horse':
        t=np.linspace(0,1,74);nk=np.array(A['neck'])[1:,:];H=A['H'];top=[]
        for q in t: # crest line of the neck from the withers to the poll
            i=min(int(q*(len(nk)-1)),len(nk)-2);f=q*(len(nk)-1)-i;a=nk[i]*(1-f)+nk[i+1]*f;d=nz(V(0,*(nk[i+1]-nk[i])[[1,0]]));u=V(0,d[2],-d[1]);u=u if u[1]>0 else -u;c=V(0,a[1],a[0]);r=a[3]*1.25
            for _ in range(40):
                if S.sample((c+u*r)[None])[0]<0: break
                r-=.006
            top.append((c+u*r,q))
        for c0,q in top:
            for j in range(3):
                l=rng.uniform(.22,.34)*(1-.35*q*(q>.9))*(.55+.45*min(1,q*5));c0j=c0+V(rng.uniform(-.008,.008),0,rng.uniform(-.015,.015));P=[c0j-V(0,.012,0)];x=.02
                for k in range(1,6): s=k/5;P.append(c0j+V(.028+.085*np.sin(min(1,s*1.5)*1.4)+rng.uniform(-.006,.006),.018*np.sin(s*3)-l*s*s*.9-l*.12*s,-.05*s+rng.uniform(-.01,.01)))
                P=[P[0]]+[pp if S.sample(pp[None])[0]>.006 else pp+V(1,0,0)*(.012+max(0,-S.sample(pp[None])[0])*1.4) for pp in P[1:]];g=rng.uniform(.75,1.25);lock(P,.013,srgb('#1f1713')*g,'neck1' if q<.33 else 'neck2' if q<.70 else 'neck3',V(1,.2,0))
        for j in range(14): a=H(.02,.15,rng.uniform(-.05,.05));l=rng.uniform(.14,.24);lock([a]+[a+H.f*l*s+H.u*(.018*np.sin(s*3)+.012)+V(rng.uniform(-.012,.012)*s*3,0,0) for s in(.25,.5,.75,1)],.011,srgb('#1f1713')*rng.uniform(.8,1.2),'head',H.u)
        for j in range(64):
            a=rng.uniform(0,6.28);r=rng.uniform(.3,1);s0=rng.uniform(0,.55);l=rng.uniform(.62,.98);T=np.array(A['tail']);i=min(int(s0*3),2);f=s0*3-i;q=T[i]*(1-f)+T[i+1]*f;b=V(np.cos(a)*q[2]*r,q[1],q[0]+np.sin(a)*q[2]*r-.01);P=[b]+[b+V(np.cos(a)*(.03+.045*np.sin(s*2.6))*r,-l*s+.02*np.sin(s*2),-.05*np.sin(s*2.4)+np.sin(a)*(.02+.04*np.sin(s*2.6))*r) for s in(.2,.4,.6,.8,1)];lock(P,.016,srgb('#1b1411')*rng.uniform(.75,1.3),None,V(np.cos(a),0,np.sin(a)+.001))
    if N=='cow':
        for j in range(22): a=rng.uniform(0,6.28);b=V(np.cos(a)*.014,.68-rng.uniform(0,.06),-.97+np.sin(a)*.014);l=rng.uniform(.14,.24);lock([b]+[b+V(np.cos(a)*.03*np.sin(s*2.4),-l*s,np.sin(a)*.03*np.sin(s*2.4)) for s in(.33,.66,1)],.011,srgb('#241d19')*rng.uniform(.8,1.3),'tail3',V(np.cos(a),0,np.sin(a)+.001))
    if N in('boar','bear'): # shaggy coat: tufts laid along the hair over neck, shoulders, back and haunches, a bristle crest on the boar
        v,f=S.surface(A['h']);Hd=A['H'];n=S.normal(v,A['h']*1.5);bn=['pelvis','loin','chest','neck1','neck2','neck3','humL','femL','scapL'];M=dict(boar=(230,.055,.0065),bear=(330,.095,.0105))[N];lo=A['fore']['P'][2][1]*(.80 if N=='bear' else .95)
        d=np.linalg.norm(v-Hd(.42),axis=1);ok=np.flatnonzero((v[:,1]>lo)&(d>Hd.L*(.50 if N=='bear' else .62))&(v[:,0]>=0));at=v[ok];WW=S.weights(at,bn,A['k']*np.ones(len(bn)))
        pr=.25+ss(.0,.35,at[:,2])+.5*ss(lo*1.5,lo,at[:,1]);pick=rng.choice(len(ok),M[0],replace=False,p=pr/pr.sum());base=srgb('#4c4035') if N=='boar' else srgb('#5c4128')
        for i in pick:
            p,nn=at[i],n[ok[i]];b=bn[int(WW[i].argmax())];back=nz(V(.05*nn[0],-.55-.5*(p[1]<lo*1.4),-1.));t_=nz(back-nn*(back@nn));l=M[1]*rng.uniform(.7,1.4);P_=[p-nn*.006]+[p+t_*l*s+nn*(l*.20*np.sin(s*2.6)-.001) for s in(.4,.75,1.)];sd=nz(np.cross(t_,nn));g=rng.uniform(.75,1.35)*(1.1 if nn[1]>.3 else .9)
            for sx in(1,-1):
                k0=len(out);lock([q*[sx,1,1] for q in P_],M[2]*rng.uniform(.8,1.3),base*g,b if sx>0 or b[-1]!='L' else b[:-1]+'R',nn*[sx,1,1]);out[k0]=(*out[k0],nz(nn*[sx,1,1]+V(0,.25,0)))
        if N=='boar':
            zz=np.linspace(-.30,.60,84);top=[max((q for q in v[np.abs(v[:,2]-z)<.012] if abs(q[0])<.02),key=lambda q:q[1],default=None) for z in zz]
            for z,c0 in zip(zz,top):
                if c0 is None: continue
                l=(.045+.075*ss(-.30,.15,z))*rng.uniform(.8,1.25);b='loin' if z<-.05 else 'chest' if z<.34 else 'neck1' if z<.44 else 'neck2' if z<.52 else 'neck3';x=rng.uniform(-.014,.014);a=V(x,c0[1]-.008,z);lock([a]+[a+V(x*1.2*s,l*s*.80,-l*s*s*.85) for s in(.4,.75,1.)],.0065,srgb('#1e1815')*rng.uniform(.8,1.7),b,V(1,.0,rng.uniform(-.8,.8)))
    return out
def joints(A):
    J={};t=np.array(A['torso']);n=np.array(A['neck']);F,G=A['fore']['P'],A['hind']['P'];at=lambda T,i:V(0,np.interp(i,range(len(T)),T[:,1]),np.interp(i,range(len(T)),T[:,0]));m=len(n)-1
    J['pelvis']=V(0,G[0][1]+.06*G[0][1],G[0][2]+.0);J['loin']=at(t,len(t)*.42);J['chest']=at(t,len(t)*.62);J['neck1']=at(n,.45);J['neck2']=at(n,m*.45);J['neck3']=at(n,m*.75);H=A['H'];J['head']=H(.02,-.02);J['jaw']=H(.26,-.05)
    T=A['J']['tail'];k=len(T)-1;at3=lambda i:T[int(i)]*(1-i%1)+T[min(int(i)+1,k)]*(i%1);J['tail1']=T[0];J['tail2']=at3(k*.36);J['tail3']=at3(k*.68)
    for s,x in(('L',1),('R',-1)):
        f=V(x,1,1);J['ear'+s]=A['earJ'][0]*f
        for b,p in zip(('scap','hum','rad','can','hof'),F): J[b+s]=V(*p)*f
        for b,p in zip(('fem','tib','met','hif'),G): J[b+s]=V(*p)*f
        J['toeF'+s]=V(*F[-1])*f;J['toeH'+s]=V(*G[-1])*f
    return J
def build(W,n,tri=(9000,2800,900)):
    """High-resolution sculpt -> three detail levels with normals and shade taken from the sculpt itself."""
    sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))+'/../people/hd');from see import reset,obj,G;import bpy
    A=ALL[n];S=body(A);v,f=S.surface(A['h']);I={b:i for i,b in enumerate(BONES)};H=A['H'];z=A.get('size',1);out={};J=joints(A);R=A['fore']['P'][0][1]*.16
    for q,t in enumerate(tri):
        reset();o=obj('m',v,f,smooth=True);g=o.vertex_groups.new(name='w');d=np.linalg.norm((v-H(.5))/H.L,axis=1);keep=np.round(np.clip(1.05-ss(.5,.9,d)*.75,0,1),1) if q<2 else np.ones(len(v));ed=np.linalg.norm(np.c_[np.abs(v[:,0]),v[:,1:]]-A['eye'][0],axis=1);keep=np.where(ed<A['eye'][1]*2.1,1.087 if q==0 else 1.05,keep)
        for lv in np.unique(np.round(keep,2)): g.add(np.where(np.round(keep,2)==lv)[0].tolist(),float(max(0,1-lv*.92)),'REPLACE')
        s=o.modifiers.new('s','SMOOTH');s.factor=.5;s.iterations=3;m=o.modifiers.new('d','DECIMATE');m.ratio=t/(len(f)*2);m.use_collapse_triangulate=True;m.vertex_group='w' if q<2 else '';m.vertex_group_factor=1. if q<2 else 0;m.use_symmetry=False;e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh();p=np.zeros(len(e.vertices)*3);e.vertices.foreach_get('co',p);p=p.reshape(-1,3);p=G(p);e.calc_loop_triangles();F=np.zeros(len(e.loop_triangles)*3,int);e.loop_triangles.foreach_get('vertices',F);F=F.reshape(-1,3)
        N=S.normal(p,S.h*1.2);Fn=np.cross(p[F[:,1]]-p[F[:,0]],p[F[:,2]]-p[F[:,0]]);
        W_=S.weights(p,BONES,A['k']*np.array([1.5 if b in('pelvis','loin','chest','neck1','neck2','neck3') else 1.25 if b[:-1] in('fem','scap','hum') else .5 for b in BONES]));side=ss(-A['k']*.6,A['k']*.6,p[:,0]);
        for b in SIDE: W_[:,I[b+'L']]*=side;W_[:,I[b+'R']]*=1-side
        E=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]);W_/=W_.sum(1,keepdims=True)
        hi=ss(.42,.60,p[:,1]/J['femL'][1])[:,None]
        for _ in range((10,6,2)[q]):
            a=np.zeros_like(W_);c=np.zeros(len(p));np.add.at(a,E[:,0],W_[E[:,1]]);np.add.at(a,E[:,1],W_[E[:,0]]);np.add.at(c,E[:,0],1);np.add.at(c,E[:,1],1);m_=.10+.45*hi;W_=W_*(1-m_)+a/np.maximum(c,1)[:,None]*m_
        ao=S.shade(p,N,R);col,gl,flow=paint(A,p,N,W_,I);parts=[(p,F,N,col,np.c_[gl,flow,np.zeros(len(p)),ao],W_)]
        def add(v_,f_,c_,g_,bone,kind=0,n_=None):
            f_=np.array(f_);f_=np.concatenate([f_[:,[0,1,2]],f_[:,[0,2,3]]]) if f_.shape[1]==4 else f_;nn=np.zeros_like(v_)
            if n_ is None:
                for a_ in range(3): fn=np.cross(v_[f_[:,1]]-v_[f_[:,0]],v_[f_[:,2]]-v_[f_[:,0]]);np.add.at(nn,f_[:,a_],fn)
                nn/=np.maximum(np.linalg.norm(nn,axis=1,keepdims=True),1e-9)
            else: nn=n_
            w=np.zeros((len(v_),len(BONES)))
            if bone is None: u=v_[:,1];a_=ss(J['tail2'][1],J['tail3'][1]-.25,u);w[:,I['tail3']]=a_;w[:,I['tail2']]=1-a_
            else: w[:,I[bone]]=1
            parts.append((v_,f_,nn,c_,np.c_[np.full(len(v_),g_),np.ones(len(v_)),np.full(len(v_),kind),np.ones(len(v_))],w))
        if q<2:
            c,r=A['eye']
            for sx in (1,-1): a,b=ball(c*[sx,1,1],r,*((8,10) if q==0 else (5,7)));u=nz(V(sx,.0,.35));front=((a-c*[sx,1,1])@u)/r;iris=srgb({'fox':'#8a5a1c','hare':'#3d2410'}.get(n,'#21110a'));cc=mix(iris,srgb('#060404'),np.maximum(ss(.84,.92,front),ss(.55,.40,front)*.8));add(a,b[:,::-1],cc,1.,'head',2)
        h=horny(A)
        if h and q<2:
            for a,b,c,*e in h: add(a,b,c,.35,e[0] if e else 'head',1)
        elif h:
            for a,b,c,*e in h:
                if not e: add(a,b,c,.3,'head',1) if len(a)>100 else None
        HR=hair(A,S);HR=HR[::1 if q==0 else 2 if q==1 else 9] if n in('boar','bear') else HR if q<2 else HR[::3]
        for a,b,c,bone,*e in HR: add(a,b,c,.22 if not e else .05,bone,3,np.tile(e[0] if e else nz(V(.5,.6,0)),(len(a),1)) if bone else None)
        k=0;P=[];Q=[]
        for a in parts: Q.append(a[1]+k);k+=len(a[0])
        cat=lambda i:np.concatenate([a[i] for a in parts]);out[f'v{q}']=cat(0)*z;out[f'f{q}']=np.concatenate(Q);out[f'n{q}']=cat(2);out[f'c{q}']=cat(3);out[f'd{q}']=cat(4);out[f'w{q}']=cat(5);print(n,q,'verts',k,'tris',len(out[f'f{q}']),flush=True)
        if q==0: np.savez(f'{W}/{n}_look.npz',v=out['v0'],f=out['f0'],c=(out['c0']**2.2)*np.clip(out['d0'][:,3:4],0,1))
    for b,p in J.items(): out['J.'+b]=p*z
    np.savez(f'{W}/{n}.npz',**out)
if __name__=='__main__':
    W=sys.argv[1]
    for n in sys.argv[2:]: t=time.time();build(W,n);print(round(time.time()-t,1),'s',flush=True)
