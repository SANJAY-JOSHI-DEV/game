"""Seamless PBR ground layers. ground.py <layer> <outdir>  -> <layer>_a.webp (albedo) + <layer>_n.webp (normal.xy, height)"""
import sys,os;sys.path.insert(0,os.path.dirname(__file__))
from soup import *
from scipy.ndimage import gaussian_filter
L,OUT=sys.argv[1:3];S=2.0;R=1024;reset();s=Soup();n=512;A=lambda *c:np.array(c,float)
soil=A(.105,.066,.040)
def surf(H,c0,c1,seed): t=noise(n,6,seed,6)[...,None];t=np.clip((t-.3)/.4,0,1);return grid(S,n,H,c0*(1-t)+c1*t)
P=lambda k:rng.uniform(-S/2,S/2,(k,2))
if L=='grass':
    s.add(*surf(noise(n,6,1)*.03,soil*.7,soil*1.15,2));d=noise(256,4,3,3);g0,g1,g2=A(.060,.095,.018),A(.135,.185,.040),A(.27,.235,.095)
    for x,y in P(24000):
        k=d[int((y/S+.5)*255.9),int((x/S+.5)*255.9)];u=rng.random();c=g0*(1-u)+g1*u
        if rng.random()<.05+.30*max(0,k-.5): c=g2*rng.uniform(.6,1.1)
        s.add(*blade((x,y,0),rng.uniform(0,6.283),rng.uniform(.05,.13)*(.75+.5*k),rng.uniform(.006,.012),rng.uniform(.3,1.3),c*.55,c*rng.uniform(1.0,1.45),3,rng.uniform(.15,.9)))
    for x,y in P(110):
        q=noise(1,1,1) if 0 else 0;c=A(.07,.12,.03)*rng.uniform(.7,1.3);a=rng.uniform(0,6.28)
        for j in range(3): s.add(*leaf(A(x,y,.05+rng.random()*.03),a+j*2.09,.012,.012,0,rng.uniform(-.3,.3),c,c*1.4,.2,.6))
    z=(0,.13);ao=.05
elif L=='dirt':
    H=noise(n,7,11,4,.55)*.06+gaussian_filter(noise(n,3,12,24),1.5,mode='wrap')*.012;s.add(*surf(H,A(.20,.135,.083),A(.32,.225,.145),13))
    for i,(x,y) in enumerate(P(2600)):
        r=.003+.022*rng.random()**5;h=H[int((y/S+.5)*(n-1)),int((x/S+.5)*(n-1))];s.add(*pebble(A(x,y,h),r,A(.27,.235,.20)*rng.uniform(.6,1.35),i,2 if r>.008 else 1))
    for x,y in P(240):
        c=A(.30,.23,.12)*rng.uniform(.5,1.1);h=H[int((y/S+.5)*(n-1)),int((x/S+.5)*(n-1))];s.add(*blade((x,y,h+.002),rng.uniform(0,6.28),rng.uniform(.03,.09),.0025,.2,c,c,2,1.45))
    z=(0,.085);ao=.05
elif L=='forest':
    H=noise(n,6,21)*.06;s.add(*surf(H,soil*.55,soil*1.1,22))
    for x,y in P(3600):
        u=rng.random();c=(A(.20,.095,.030) if u<.4 else A(.28,.165,.060) if u<.72 else A(.115,.060,.030) if u<.92 else A(.10,.13,.03))*rng.uniform(.55,1.2);h=H[int((y/S+.5)*(n-1)),int((x/S+.5)*(n-1))]
        s.add(*leaf(A(x,y,h+rng.random()*.028),rng.uniform(0,6.28),rng.uniform(.045,.095),rng.uniform(.025,.045),rng.uniform(-.35,.35),rng.uniform(-.5,.5),c,c*1.35,rng.uniform(-.6,.8),.5,rng.choice([0,0,5])))
    for x,y in P(130):
        c=A(.11,.075,.05)*rng.uniform(.6,1.3);l=rng.uniform(.06,.35);a=rng.uniform(0,6.28);r=l*.018;h=.05
        V=[];F=[]
        for i in range(4):
            for j in range(6): t=j/6*6.283;V.append([x+math.cos(a)*l*i/3-math.sin(a)*math.cos(t)*r,y+math.sin(a)*l*i/3+math.cos(a)*math.cos(t)*r,h+math.sin(t)*r+rng.random()*.002])
            if i: 
                for j in range(6): p=6*i;F+=[[p-6+j,p-6+(j+1)%6,p+(j+1)%6],[p-6+j,p+(j+1)%6,p+j]]
        s.add(V,F,c)
    for x,y in P(500): c=A(.05,.10,.02)*rng.uniform(.7,1.5);s.add(*blade((x,y,.02),rng.uniform(0,6.28),rng.uniform(.04,.1),.005,.8,c,c*1.4,3,.6))
    z=(0,.10);ao=.06
else:      # rock: warped strata, cracks and lichen
    from scipy.spatial import cKDTree
    n=768;ii,jj=np.mgrid[0:n,0:n];a=noise(n,8,31,3,.55);w0=noise(n,5,32,4)-.5;w1=noise(n,5,39,4)-.5;H=np.zeros((n,n));cr=np.zeros((n,n));tone=np.zeros((n,n))
    for k,(N,am,seed) in enumerate(((14,.115,1),(60,.045,2),(320,.014,3))):     # nested fractured blocks: every cell is a tilted facet
        q=np.random.default_rng(seed+40);p=q.random((N,2));T=np.concatenate([p+[i,j] for i in(-1,0,1) for j in(-1,0,1)]);id=np.tile(np.arange(N),9);X=np.stack([jj/n+w0*.10/(k+1),(ii/n+w1*.10/(k+1))],-1)
        d,i=cKDTree(T*[1,1.7]).query(X.reshape(-1,2)*[1,1.7],k=2);g=q.normal(size=(N,2))*1.6;h=q.random(N);c=id[i[:,0]];r=(X.reshape(-1,2)-T[i[:,0]]);z_=(h[c]*.9+(r*g[c]).sum(1)*math.sqrt(N)*.45).reshape(n,n);e=np.clip(1-(d[:,1]-d[:,0])*math.sqrt(N)/.16,0,1).reshape(n,n)
        H+=am*(z_-.30*e**2);cr=np.maximum(cr,e**3*(1,.7,.35)[k]);tone+=(h[c].reshape(n,n)-.5)*(.5,.35,.2)[k]
    H+=.05*a+.010*noise(n,4,36,64);H=gaussian_filter(H,.8,mode='wrap');t=np.clip(.5+(a-.5)*1.4+tone*1.0,0,1)[...,None];c=A(.150,.138,.122)*(1-t)+A(.345,.315,.280)*t;c=c*(1-.28*cr[...,None])*(.8+.4*noise(n,4,36,48)[...,None])
    li=np.clip((noise(n,6,37,6)-.60)/.06,0,1)[...,None];c=c*(1-li*.55)+A(.24,.25,.16)*li*.55;mo=np.clip((.40-a)/.08,0,1)[...,None]*np.clip((noise(n,5,38,8)-.42)/.1,0,1)[...,None];c=c*(1-mo*.8)+A(.055,.075,.02)*mo*.8
    s.add(*grid(S,n,H,c));z=(float(H.min()),float(H.max()));ao=.12
if L!='rock' : s.wrap(S)
elif 1: s.wrap(S)
s.mesh();o=ortho(S,R,z[0],z[1],ao)
alb=o['albedo'][...,:3]*(.30+.70*o['ao'][...,:1]**1.2);nr=o['normal'][...,:3];nr[nr[...,2]<.5]=1-nr[nr[...,2]<.5]
h=o['height'][...,0];h=(h-np.percentile(h,1))/(np.percentile(h,99)-np.percentile(h,1))
# flatten low-frequency brightness so tiling never shows as blotches
lf=gaussian_filter(alb.mean(-1),120,mode='wrap');alb*=(lf.mean()/lf)[...,None]**.8
save(srgb(alb),f'{OUT}/{L}_a.webp',q=90);save(np.dstack([nr[...,0],nr[...,1],np.clip(h,0,1)]),f'{OUT}/{L}_n.webp',q=90);print(L,'mean',alb.mean((0,1)).round(3))
