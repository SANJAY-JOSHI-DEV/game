"""What each of the 14 places has of its own, and the order in which a place is put together."""
import zlib
from houses import *
import houses as HO
def roof_y(P,u,v):
    y=-9
    for R in P['roofs']:
        for A,B,C,tri in slopes(R):
            n=np.cross(B-A,C-A);n=n/np.linalg.norm(n)
            if abs(n[1])<.05: continue
            if R['u0']-.01<=u<=R['u1']+.01 and R['v0']-.01<=v<=R['v1']+.01: y=max(y,A[1]-(n[0]*(u-A[0])+n[2]*(v-A[2]))/n[1]) if not tri else (max(y,min((A2[1]-(m[0]*(u-A2[0])+m[2]*(v-A2[2]))/m[1]) for A2,B2,C2,_ in slopes(R) for m in[np.cross(B2-A2,C2-A2)])))
    return y
STYLE=dict(cabin=dict(shutter=(.16,.30,.24),curtain=(1.3,.5,.35)),farm=dict(shutter=(.16,.27,.36),curtain=(1.6,1.5,1.3),trim='white'),lodge=dict(shutters=False,trim='frame'),tower=dict(shutters=False,trim='plank'),mill=dict(shutter=(.30,.36,.40),curtain=None,trim='plank'),mine=dict(shutters=False,trim='plank'),
  hunter=dict(shutter=(.42,.20,.10),curtain=(.8,.7,.4)),keep=dict(shutters=False),cliff=dict(shutters=False,trim='modern'),bridge=dict(shutter=(.35,.12,.08),curtain=(1.6,1.5,1.2),trim='timber'),stilts=dict(shutter=(.18,.42,.46),curtain=(1.4,1.3,1.),trim='plank'),ranger=dict(shutter=(.24,.32,.20),curtain=(.9,.8,.5),trim='green'),green=dict(shutter=(.30,.42,.33),curtain=(1.5,1.4,1.2),trim='sage'),shelter=dict(shutters=False,trim='plank'))
def seed(*k): RNG[0]=np.random.default_rng(zlib.crc32('/'.join(map(str,k)).encode()))
def posts(M,P,look):
    for u,v,a,b in P.get('posts',[]):
        if look in('log','plank'): rod(M,[(u,a-.05,v),(u,(a+b)/2,v),(u,b,v)],[.105,.095,.09],WOOD,(1.35,1.08,.84),9,wob=.05);boulder(M,(u,a-.0,v),(.42,.26,.40),n=2) if a<.2 else 0;[beam(M,(u,b-.5,v),(u+s*.42,b-.05,v),.07,.08,WOOD,jit(OLD),(0,0,1)) for s in(-1,1)]
        else: beam(M,(u,a,v),(u,b,v),.14,.14,PAINT if look in('green','white') else WOOD,TRIM.get(look,(1,.9,.8)),(0,0,1),.012);[beam(M,(u,b-.5,v),(u+s*.42,b-.08,v),.06,.08,PAINT if look in('green','white') else WOOD,TRIM.get(look,(1,.9,.8)),(0,0,1)) for s in(-1,1)];beam(M,(u,a,v),(u,a+.16,v),.2,.2,PAINT if look in('green','white') else WOOD,TRIM.get(look,(1,.9,.8)),(0,0,1))
def chimney_cap(M,u,v,y,a,yaw=0):
    M.push(u,y,v,yaw);box(M,(0,.05,0),(a*2+.22,.12,.86),ROCK,(.95,.92,.88),.03);[rod(M,[(x,.1,0),(x,.42,0)],[.12,.10],ROCK,(1.5,.72,.48),10,end=PLAIN) for x in(-.18,.18)];M.pop()
def stovepipe(M,P,k,u,v,a,y):
    r=roof_y(P,u,v);c,s=cos(a),sin(a);pu,pv=u+.12*c-.12*s,v-.12*s-.12*c;r=roof_y(P,pu,pv);r=r if r>0 else y+3
    if Q[0]==2: rod(M,[(pu,r-.1,pv),(pu,r+.9,pv)],.09,RUST,IRON,4,False);return y+1.2
    rod(M,[(pu,r-.15,pv),(pu,r+.95,pv)],.075,RUST,(.62,.6,.6),9);rod(M,[(pu,r-.12,pv),(pu,r+.22,pv)],[.26,.09],RUST,(.8,.8,.8),9,False);rod(M,[(pu,r+1.0,pv),(pu,r+1.12,pv)],[.17,.03],RUST,(.6,.6,.6),9);[rod(M,[(pu+x,r+.9,pv),(pu+x,r+1.02,pv)],.008,RUST,IRON,3) for x in(-.07,.07)];return r
def upper(M,G,P,B,look):
    """Storey above: a mill's plank loft or a half-timbered floor that juts out."""
    U=P['upper'];u0,v0,u1,v1,y,h=(U[k] for k in('u0','v0','u1','v1','y','h'));R=P['roofs'][0];S=[Side((u0,0,v1),(1,0,0),u1-u0),Side((u1,0,v0),(-1,0,0),u1-u0),Side((u1,0,v1),(0,0,-1),v1-v0),Side((u0,0,v0),(0,0,1),v1-v0)];half=(R['v1']-R['v0'])/2;sl=(R['ridge']-R['eave'])/half;mid=(R['v0']+R['v1'])/2
    for k,W in enumerate(S):
        yt=R['ridge']-sl*(v1-mid)-.02;top=None
        if k>1: c=(v1-mid) if k==2 else (mid-v0);top=lambda x,c=c:R['ridge']-.05-sl*abs(x-c)
        n=[2,2,1,1][k];H=[[W.L*(i+.5)/n if n==1 else W.L*(.27+.46*i),1.0,y+.75,y+1.75] for i in range(n)]
        if look=='plank':
            if top: upright(M,W,y,yt,H,WOOD,(1.25,1.05,.88),.2,batten=1);gfill(M,W,yt,top,'plank')
            else: upright(M,W,y,yt,H,WOOD,(1.25,1.05,.88),.2,batten=1)
        else:
            if top: timberwall(M,W,y,yt,H);gab(M,W,yt,top)
            else: timberwall(M,W,y,yt,H)
        for h_ in H: window(M,G,W,h_,.08,'plank' if look=='plank' else 'timber',shutters=look!='plank',curtain=B.get('curtain'))
        if top and Q[0]<2: window(M,G,W,[W.L/2,.7,yt+.7,yt+1.5],.06,'plank' if look=='plank' else 'timber',shutters=False)
        if Q[0]==0:
            for x in np.arange(.12,W.L,.72): beam(M,W.at(x,y-.10,-.35),W.at(x,y-.10,.10),.13,.17,WOOD,jit(TIMBER if look!='plank' else OLD))
        beam(M,W.at(-.06,y-.0,.01),W.at(W.L+.06,y-.0,.01),.12,.2,WOOD,jit(TIMBER if look!='plank' else OLD))
        for x in(0,W.L): beam(M,W.at(x,y,0),W.at(x,yt,0),.17,.17,WOOD,jit(TIMBER if look!='plank' else OLD),W.S)
    r=P['rooms'][0];
    if Q[0]==0:   # ceiling of the room below
        n=round((r['v1']-r['v0'])/.24)
        for i in range(n): v=r['v0']+(i+.5)*(r['v1']-r['v0'])/n;board(M,((r['u0']+r['u1'])/2,y-.04,v),(-1,0,0),(0,0,-1),r['u1']-r['u0'],.235,WARM,jit((1.2,1.,.82)),flat=True)
        for u in np.arange(r['u0']+.5,r['u1'],1.1): beam(M,(u,y-.14,r['v0']),(u,y-.14,r['v1']),.15,.19,WOOD,jit((1.0,.82,.66)),caps=False)
    elif Q[0]==1: face(M,(r['u0'],y-.05,r['v0']),(1,0,0),(0,0,1),r['u1']-r['u0'],r['v1']-r['v0'],PLANKH,(.9,.8,.7))
    for z in(v0,v1): face(M,(u0,y-.08,z-.45 if z>0 else z),(1,0,0),(0,0,1),u1-u0,.45,PLANKH,(.7,.6,.5),cell=2)
def timberwall(M,W,y0,y1,H,T=TIMBER,fill=(1.18,1.10,.95)):
    for a,b,cut in spans(W.L,y0,y1,H,9):
        for x,y in cut: face(M,W.at(x,a,-.01),W.S,UP,y-x,b-a,PLASTER,fill,cell=.6,uv=(x/2.4,a/2.4))
    b=lambda p,q,w=.15: beam(M,W.at(*p,.0),W.at(*q,.0),.09,w,WOOD,jit(T,.14),UP if abs(p[1]-q[1])<.01 else W.S,.01)
    if Q[0]==2: return
    b((0,y1-.06),(W.L,y1-.06));ym=y0+.72;b((0,ym),(W.L,ym),.12);X=sorted([0,W.L,*[h[0]-h[1]/2-.17 for h in H],*[h[0]+h[1]/2+.17 for h in H]])
    for p,q in zip(X,X[1:]):
        n=max(1,round((q-p)/1.0));win=any(p<h[0]<q for h in H)
        for i in range(n+1): x=p+(q-p)*i/n;b((x,y0),(x,y1)) if (not win or i in(0,n)) and .05<x<W.L-.05 else 0
        if win: b((p,y0+.08),((p+q)/2,ym),.10);b((q,y0+.08),((p+q)/2,ym),.10)
        else: s=p<W.L/2;b((p if s else q,y1-.1),(q if s else p,ym),.12);b((q if s else p,y0+.08),(p if s else q,ym),.12)
def gab(M,W,y,top):
    n=24 if Q[0]<2 else 4;X=np.linspace(0,W.L,n+1);P=[];U=[];F=[]
    for x in X: P+=[W.at(x,y,-.01),W.at(x,max(y,top(x)),-.01)];U+=[(x/2.4,y/2.4),(x/2.4,max(y,top(x))/2.4)]
    for i in range(n): F+=[[2*i,2*i+2,2*i+3],[2*i,2*i+3,2*i+1]]
    M.add(P,W.N,U,PLASTER,(1.18,1.10,.95),F)
    if Q[0]==2: return
    m=W.L/2;b=lambda p,q,w=.15: beam(M,W.at(*p,.0),W.at(*q,.0),.09,w,WOOD,jit(TIMBER,.14),UP if abs(p[1]-q[1])<.01 else W.S,.01)
    for y2 in(y+.05,y+.6,y+1.62):
        X=[x for x in np.linspace(0,W.L,200) if top(x)>y2+.05]
        if X: b((X[0],y2),(X[-1],y2))
    for s in(-1,1):
        for d in(.52,1.5,2.4): b((m+s*d,y),(m+s*d,top(m+s*d)-.02),.13)
        b((m+s*1.5,y+.1),(m+s*.6,y+.6),.11);b((m+s*2.35,y+.1),(m+s*1.55,y+.6),.11);b((m+s*.52,y+1.65),(m,top(m)-.1),.1)
def battlement(M,P):
    u0,v0,u1,v1,y,h=P['battlement'];k=0
    if Q[0]==0:
        for i in range(-1,2): beam(M,(i*2.2,y-.32,-4),(i*2.2,y-.32,4),.26,.3,WOOD,jit((.85,.72,.6)))
        n=26
        for i in range(n): v=-4+(i+.5)*8/n;board(M,(0,y-.18,v),(-1,0,0),(0,0,-1),8.8,8/n-.006,WOOD,jit((.95,.8,.68)),flat=True)
    else: face(M,(-4.4,y-.2,-4),(1,0,0),(0,0,1),8.8,8,PLANKH,(.7,.6,.5))
    for O,S,L in(((u0,0,v1),(1,0,0),u1-u0),((u1,0,v0),(-1,0,0),u1-u0),((u1,0,v1),(0,0,-1),v1-v0),((u0,0,v0),(0,0,1),v1-v0)):
        W=Side(O,S,L);side_stair=S[2]==1;n=round(L/1.32);w=L/n;lo=.42;t=.34;st=(.92,.90,.87)
        if Q[0]==0 : 
            for x in np.arange(.2,L,.62): box(M,W.at(x,y-.25,.12),(.26,.3,.26) if abs(S[0]) else (.26,.3,.26),ROCK,jit(st,.15),.04)
        for part in range(2 if Q[0]<2 else 1):
            pass
        def block_(x0,x1,a,b):
            if Q[0]==0:
                stones(M,Side(W.at(x0,0,.12),W.S,x1-x0),a,b,[],st,.38,.62,bump=.035);stones(M,Side(W.at(x1,0,.12-t),-W.S,x1-x0),a,b,[],st,.45,.75,bump=.03)
                for x,s in((x0,-1),(x1,1)): stones(M,Side(W.at(x,0,.12-t if s<0 else .12),W.N*(1 if s<0 else -1),t),a,b,[],st,.3,.34,bump=.03)
            else:
                face(M,W.at(x0,a,.13),W.S,UP,x1-x0,b-a,SLATE,(1,1,1));face(M,W.at(x1,a,.12-t),-W.S,UP,x1-x0,b-a,SLATE,(1,1,1));face(M,W.at(x0,a,.12-t),W.N,UP,t,b-a,SLATE,(1,1,1));face(M,W.at(x1,a,.12),-W.N,UP,t,b-a,SLATE,(1,1,1))
        def cap(x0,x1,b): box(M,W.at((x0+x1)/2,b+.03,.12-t/2),(x1-x0+.06,.1,t+.08) if abs(W.S[0])>.5 else (t+.08,.1,x1-x0+.06),ROCK,jit((1,.98,.94),.1),.03)
        gapS=side_stair and True
        if side_stair:   # opening where the outer stair arrives
            a,b=1.75,None;runs=[(2.0,L)]
        elif abs(S[0])>.5 and O[2]<0: runs=[(0,L)]
        else: runs=[(0,L)]
        for r0,r1 in runs:
            block_(r0,r1,y-.1,y+lo);n=max(1,round((r1-r0)/1.32));w=(r1-r0)/n
            for i in range(n): x0=r0+i*w+w*.21;x1=r0+(i+1)*w-w*.21;x0=r0+i*w if i==0 else x0;x1=r0+(i+1)*w if i==n-1 else x1;block_(x0,x1,y+lo,y+h);cap(x0,x1,y+h)
            if Q[0]==0:
                for i in range(n-1): cap(r0+(i+1)*w-w*.18,r0+(i+1)*w+w*.18,y+lo-.04)
def turret(M,G,P):
    u,v,r,H=P['turret'];st=(.90,.88,.85);n=22 if Q[0]==0 else 12
    if Q[0]==0:
        y=-.3;k=0;rod(M,[(u,-.3,v),(u,H,v)],r-.02,PLASTER,(.60,.56,.50),n,False)
        while y<H-.05:
            h=min(rnd(.26,.40),H-y);m=16
            for i in range(m):
                a=(i+.5*(k%2)+rnd(-.08,.08))/m*2*pi;X=np.array([-sin(a),0,cos(a)]);N=np.array([cos(a),0,sin(a)]);w=2*pi*r/m-.015
                W=Side((u+cos(a)*r+X[0]*w/2,0,v+sin(a)*r+X[2]*w/2),-X,w);l,t=w/2,h/2-.008;D=.035*rnd(.6,1.4);T=jit(st,.2);P_=[];N_=[];U=[];o=rnd(0,5);F=[]
                for f,z,e in((1.,-.03,1.2),(.84,D,.3)):
                    for i_,j in((-1,-1),(1,-1),(1,1),(-1,1)): P_.append(W.at(w/2+i_*l*f,y+h/2+j*t*(f if f==1 else .76),z));N_.append(W.N+(W.S*i_+UP*j)*e);U.append((o+i_*l*f/1.5,o+j*t*f/1.5))
                F=[[4,5,6],[4,6,7]]+[q for i_ in range(4) for q in([i_,(i_+1)%4,4+(i_+1)%4],[i_,4+(i_+1)%4,4+i_])];M.add(P_,N_,U,ROCK,T,F)
            y+=h;k+=1
    else:
        for i in range(n): a,b=i/n*2*pi,(i+1)/n*2*pi;M.add([(u+cos(b)*r,-.3,v+sin(b)*r),(u+cos(a)*r,-.3,v+sin(a)*r),(u+cos(a)*r,H,v+sin(a)*r),(u+cos(b)*r,H,v+sin(b)*r)],[(cos(b),0,sin(b)),(cos(a),0,sin(a)),(cos(a),0,sin(a)),(cos(b),0,sin(b))],[(b*r/2.4,0),(a*r/2.4,0),(a*r/2.4,H/2.4),(b*r/2.4,H/2.4)],SLATE,(1,1,1),QUAD)
    rod(M,[(u,H-.05,v),(u,H+.12,v)],r+.14,ROCK,(.95,.92,.88),n);nn=n;top=H+2.6;rows=9 if Q[0]==0 else 1;rod(M,[(u,H+.05,v),(u,top-.02,v)],[r+.32,.02],SLATE,(.5,.55,.6),n,False) if Q[0]==0 else 0
    for j in range(rows):
        t0,t1=j/rows,(j+1)/rows;R0=(r+.34)*(1-t0)+.03;R1=(r+.34)*(1-t1)+.03;m=max(6,int(2*pi*R0/.30)) if Q[0]==0 else nn
        for i in range(m):
            a,b=(i+.5*(j%2))/m*2*pi,(i+1+.5*(j%2))/m*2*pi;d=.0 if Q[0] else rnd(0,.02);y0,y1=H+.08+(top-H)*t0-(.05 if Q[0]==0 else 0),H+.08+(top-H)*t1;N=np.array([cos((a+b)/2),.72,sin((a+b)/2)]);g=.004*0
            M.add([(u+cos(b-.01)*(R0+.04),y0,v+sin(b-.01)*(R0+.04)),(u+cos(a+.01)*(R0+.04),y0,v+sin(a+.01)*(R0+.04)),(u+cos(a+.01)*(R1+d),y1,v+sin(a+.01)*(R1+d)),(u+cos(b-.01)*(R1+d),y1,v+sin(b-.01)*(R1+d))],N,[(b*R0/1.5,t0*2),(a*R0/1.5,t0*2),(a*R0/1.5,t1*2),(b*R0/1.5,t1*2)],ROCK if Q[0]==0 else SHINGLE,jit((.42,.47,.52) if Q[0]==0 else (.6,.7,.8),.2),QUAD)
    for k in range(3 if Q[0]<2 else 0): # arrow slits
        a=[1.3,2.3,.2][k];y=[3.,6.2,6.6][k];X=np.array([-sin(a),0,cos(a)]);c=np.array([u+cos(a)*(r+.045),y,v+sin(a)*(r+.045)]);face(M,c+X*.09-UP*.45,-X,UP,.18,.9,PLAIN,(.02,.02,.022));[box(M,c+X*s*.17,(.14,1.1,.14),ROCK,jit(st,.1),.03) for s in(-1,1)];box(M,c+UP*.58,(.5,.2,.5),ROCK,jit(st,.1),.04) if 0 else 0
    rod(M,[(u,top-.1,v),(u,top+.75,v)],.018,RUST,IRON,4);C=[(u,top+.35,v),(u+.5,top+.42,v),(u+.5,top+.62,v),(u,top+.68,v)];M.add(C,(0,0,1),[(0,0)]*4,RUST,(.8,.7,.5),np.r_[QUAD,QUAD[:,::-1]])
def rockmesa(M,P):
    """Natural rock with a level top: rings of a noisy outline, flat where the floor is."""
    u0,v0,u1,v1,H=P['rock'];n=[56,28,12][Q[0]];m=[9,5,2][Q[0]];V=[];F=[];seed_=5
    def rad(a): c,s=abs(cos(a)),abs(sin(a));return 4.62/max(c,s)*(1.-.13*max(0,(min(c,s)/max(c,s))-.55)/.45)
    for j in range(m+1):
        t=j/m
        for i in range(n):
            a=i/n*2*pi;d=np.array([cos(a),0,sin(a)]);y=H-t*(H+.7);bulge=.10+.75*t**.8;q=np.array([d[0]*3.1,y*1.3,d[2]*3.1]);led=.55*(noise3(q,seed_)-.42)+.25*(noise3(q*2.3,seed_+1)-.5);r=rad(a)+bulge+led*(.15+.85*min(1,t*2.2));V.append((d[0]*r,y-(.10*noise3(q*1.7,9) if j==0 else 0)-.02*(j==0),d[2]*r))
    k=len(V)
    for i in range(n): a=i/n*2*pi;r=rad(a)-.35;V.append((cos(a)*r,H-.005,sin(a)*r))
    V=np.array(V)
    for j in range(m):
        for i in range(n): i2=(i+1)%n;a,b,c,d=j*n+i,j*n+i2,(j+1)*n+i2,(j+1)*n+i;F+=[[a,b,c],[a,c,d]]
    for i in range(n): i2=(i+1)%n;F+=[[k+i,k+i2,i2],[k+i,i2,i]]
    V=np.r_[V,[(0,H-.005,0)]];F+=[[len(V)-1,k+(i+1)%n,k+i] for i in range(n)];F=np.array(F);fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]);N=np.zeros_like(V);[np.add.at(N,F[:,q],fn) for q in range(3)];N/=np.linalg.norm(N,axis=1,keepdims=True)
    a=np.arctan2(V[:,2],V[:,0]);up=np.clip((N[:,1]-.55)*3,0,1);S=1.5
    # box projection needs split corners
    W=V[F].reshape(-1,3);NN=N[F].reshape(-1,3);ax=np.repeat(np.abs(fn).argmax(1),3);U=np.stack([W[np.arange(len(W)),np.array([2,0,0])[ax]],W[np.arange(len(W)),np.array([1,2,1])[ax]]],1)/S
    g=np.clip((NN[:,1]-.45)*1.6+(noise3(W*1.3,4)-.5)*1.6,0,1)[:,None]*.7;T=np.array([1.02,.99,.95])*(.82+.36*noise3(W*.9,12))[:,None];T=T*(1-g)+T*np.array([.5,.64,.27])*g;key=np.round(np.c_[W,ax],4);_,ix,inv=np.unique(key,axis=0,return_index=True,return_inverse=True);M.add(W[ix],NN[ix],U[ix],ROCK,T[ix],inv.reshape(-1,3))
    if Q[0]<2:
        for k in range(16 if Q[0]==0 else 7): a=k*2.399;r=rad(a)+1.15+rnd(-.2,.5);x,z=cos(a)*r,sin(a)*r;s=rnd(.5,1.5);(boulder(M,(x,s*.18,z),(s*1.2,s*.9,s),n=4 if Q[0]==0 else 2) if not(abs(x)<1.7 and z>4) and x*x+z*z<54 else 0)
        for k in range(24 if Q[0]==0 else 0): a=k*2.4+.3;r=rad(a)-.1;tuft(M,(cos(a)*r,H-.05,sin(a)*r),.12,rnd(.12,.3),7,(.08,.13,.03),(.25,.28,.09),.3,.01)
def mound(M,P):
    """Rock hill with the mine's mouth in front, open tunnel inside."""
    u0,v0,u1,v1,H=P['mound'];W=1.18;h=2.65;m,n=([40,26],[20,13],[8,6])[Q[0]];cu,cv=0,(v0+v1)/2-.6
    X=np.linspace(-5.4,5.4,m+1);Z=np.linspace(v0-1.6,v1+.15,n+1);
    def top(x,z):
        r=np.sqrt((x/5.4)**2*1.+((z-(-6.9))/4.9)**2*(1 if z<-6.9 else .32));b=np.clip(1-r**2.6,0,1)**.62;q=np.array([x*.55,0,z*.55]);y=(H+.7)*b*(.80+.42*noise3(q,3))+.5*(noise3(q*2.6,4)-.5)*min(1,b*2);return y-.35*(1-min(1,b*3))
    V=np.array([(x+.25*(noise3(np.array([x,z,1.])*1.7,6)-.5),top(x,z),z) for x in X for z in Z]);idx=lambda i,j:i*(n+1)+j;F=[]
    for i in range(m):
        for j in range(n): a,b,c,d=idx(i,j),idx(i,j+1),idx(i+1,j+1),idx(i+1,j);F+=[[a,b,c],[a,c,d]]
    # the rim towards the yard falls straight down; leave the mouth free
    k=len(V);rows=7 if Q[0]==0 else 3;E=[idx(i,n) for i in range(m+1)];base=[V[e].copy() for e in E];R=[E]
    for q in range(1,rows+1):
        t=q/rows;r=[]
        for i,b in enumerate(base): y=b[1]*(1-t)-.4*t;p=np.array([b[0],y,b[2]+.55*t**.7+.45*(noise3(np.array([b[0]*1.1,y*1.2,2.]),7)-.45)*min(1,t*2)]);V=np.r_[V,[p]];r.append(len(V)-1)
        R.append(r)
    for q in range(rows):
        for i in range(m): a,b,c,d=R[q][i],R[q+1][i],R[q+1][i+1],R[q][i+1];cen=(V[a]+V[b]+V[c]+V[d])/4;(F.extend([[a,b,c],[a,c,d]]) if not(abs(cen[0])<W+.12 and cen[1]<h+.12) else 0)
    F=np.array(F);fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]);N=np.zeros_like(V);[np.add.at(N,F[:,q],fn) for q in range(3)];N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9);A=V[F].reshape(-1,3);NN=N[F].reshape(-1,3);ax=np.repeat(np.abs(fn).argmax(1),3);S=1.7;U=np.stack([A[np.arange(len(A)),np.array([2,0,0])[ax]],A[np.arange(len(A)),np.array([1,2,1])[ax]]],1)/S;g=np.clip((NN[:,1]-.62)*3+(noise3(A*.8,4)-.5)*1.8,0,1)[:,None]*.8;T=np.array([1.0,.95,.88])*(.78+.44*noise3(A*.7,12))[:,None];T=T*(1-g)+T*np.array([.48,.60,.26])*g;_,ix,inv=np.unique(np.round(np.c_[A,ax],4),axis=0,return_index=True,return_inverse=True);M.add(A[ix],NN[ix],U[ix],ROCK,T[ix],inv.reshape(-1,3))
    if Q[0]==2: face(M,(-W,0,v1+.3),(1,0,0),UP,2*W,h,PLAIN,(.015,.013,.012));return
    z0,z1=-9.05,v1+.75;D=(.55,.50,.45)
    face(M,(-W,0,z1),(0,0,-1),UP,z1-z0,h,ROCK,D,cell=.6);face(M,(W,0,z0),(0,0,1),UP,z1-z0,h,ROCK,D,cell=.6);face(M,(-W,0,z0),(1,0,0),UP,2*W,h,ROCK,D,cell=.6);face(M,(-W,h,z0),(1,0,0),(0,0,1),2*W,z1-z0,ROCK,np.array(D)*.8,cell=.6);face(M,(-W,.012,z1),(1,0,0),(0,0,-1),2*W,z1-z0,ROCK,(.62,.5,.4),cell=.6,s=.9)
    for z in np.arange(z1-.02,z0+.4,-1.35):   # pit props
        T=jit((1.3,1.05,.82));[rod(M,[(s*(W-.1),0,z),(s*(W-.16),h-.12,z)],.12,WOOD,T,9,wob=.06) for s in(-1,1)];rod(M,[(-W-.1,h-.1,z),(W+.1,h-.06,z)],.13,WOOD,T,9,wob=.06)
        if Q[0]==0 and z>z0+1.8:
            for x in np.arange(-W+.15,W,.32): beam(M,(x,h+.04,z),(x+rnd(-.05,.05),h+.05,z-1.35),.24,.04,WOOD,jit(OLD,.2))
            for s in(-1,1):
                for y in(.5,1.1,1.7,2.2): beam(M,(s*(W-.02),y+rnd(-.05,.05),z),(s*(W-.02),y+rnd(-.05,.05),z-1.35),.04,.2,WOOD,jit(OLD,.2))
    lantern(M,(-.62,h-.62,z1-1.3),1.3);rod(M,[(-.62,h-.2,z1-1.3),(-.62,h-.12,z1-1.3)],.01,RUST,IRON,4)
    box(M,(0,h+.42,z1+.08),(1.7,.36,.05),WOOD,(1.35,1.12,.85))
    for x,z,s in((-2.3,-2.95,1.1),(2.4,-3.0,.8),(-4.6,-3.4,1.5),(4.7,-4.6,1.4),(-1.75,-2.6,.55),(-5.2,-6,1.3)): boulder(M,(x,s*.22,z),(s*1.2,s*.95,s))
def track(M,P):
    x,a,b=P['rails']
    if Q[0]==2: return
    for z in np.arange(a+.2,b,.62): beam(M,(x-.62+rnd(-.05,.05),.03,z),(x+.62+rnd(-.05,.05),.03,z+rnd(-.04,.04)),.17,.1,WOOD,jit(DARK,.2))
    for s in(-1,1): beam(M,(x+s*.36,.115,a),(x+s*.36,.115,b),.05,.09,RUST,(1.1,1.,.95),UP,.012)
    beam(M,(x-.62,.42,b+.1),(x+.62,.42,b+.1),.18,.2,WOOD,OLD);[beam(M,(x+s*.45,0,b+.12),(x+s*.45,.55,b+.12),.12,.12,WOOD,OLD,(0,0,1)) for s in(-1,1)]
def crops(M,P):
    u0,v0,u1,v1=P['crops']
    for r in range(7):
        v=v0+.7+r*(v1-v0-1.2)/6.6;n=14 if Q[0]==0 else 5;Y=[];U=[];F=[];T=[]
        for i in range(n+1):
            x=u0+(u1-u0)*i/n
            for d,y in((-.52,-.02),(-.22,.13),(.0,.17),(.22,.13),(.52,-.02)): Y.append((x,y+rnd(-.02,.02),v+d));U.append((x/1.3,d/1.3+r*.3));T.append(np.array([.085,.055,.036])*rnd(.8,1.2)*(.75 if y<0 else 1.))
        for i in range(n):
            for k in range(4): a=i*5+k;F+=[[a,a+1,a+6],[a,a+6,a+5]]
        M.add(Y,UP,U,PLAIN,T,F)
        if Q[0]<2:
            for x in np.arange(u0+.4,u1-.2,.62 if r%3!=2 else .5) if Q[0]==0 else np.arange(u0+.4,u1-.2,1.):
                p=(x+rnd(-.08,.08),.14,v+rnd(-.05,.05))
                if abs(p[0]+8)<.5 and abs(v-8.6)<.6: continue
                if r%3==0: cabbage(M,p,rnd(.26,.36),(.17,.30,.11))
                elif r%3==1: stalk(M,p,rnd(.8,1.15),(.11,.22,.05),r==4) if Q[0]==0 or rnd()<.6 else 0
                else: tuft(M,p,.2,rnd(.35,.5),11,(.07,.17,.04),(.18,.33,.08),.35,.014)
        else: face(M,(u0,.32,v+.3),(1,0,0),(0,0,-1),u1-u0,.6,PLAIN,(.10,.19,.06),cell=9)
def millwheel(M,P):
    """The turning wheel, drawn around its own axle."""
    R,w=P['wheel']['R'],P['wheel']['w'];n=16 if Q[0]==0 else 10
    for x in(-w/2+.05,w/2-.05):
        for i in range(n):
            a,b=i/n*2*pi,(i+1)/n*2*pi;p=np.array([x,sin(a)*(R-.22),cos(a)*(R-.22)]);q=np.array([x,sin(b)*(R-.22),cos(b)*(R-.22)]);beam(M,p,q,.09,.3,WOOD,jit((1.0,.85,.7),.16),p,.01)
        for i in range(8 if Q[0]<2 else 4): a=i/8*2*pi+.1 if Q[0]<2 else i/4*2*pi;beam(M,(x,sin(a)*.12,cos(a)*.12),(x,sin(a)*(R-.3),cos(a)*(R-.3)),.09,.12,WOOD,jit((1.1,.92,.76)),(1,0,0))
    for i in range(n):
        a=i/n*2*pi;d=np.array([0,sin(a),cos(a)]);t=np.array([0,cos(a),-sin(a)]);p=d*(R-.34);q=d*(R+.02)+t*.16
        for s in(1,-1): board(M,(p+q)/2+t*.012*s,(1,0,0),unit(np.cross(np.cross((1,0,0),q-p)*s,(1,0,0))),w-.04,.42,WOOD,jit((.85,.75,.6),.2),t=.025) if s>0 or Q[0]==0 else 0
        c=d*(R-.33);beam(M,c-np.array([w/2-.05,0,0]),c+np.array([w/2-.05,0,0]),.34,.035,WOOD,jit((.8,.7,.55)),d)
    rod(M,[(-w/2-1.15,0,0),(w/2+.42,0,0)],.13,WOOD,(1.0,.85,.7),10)
    if Q[0]==0: [rod(M,[(x-.05,0,0),(x+.05,0,0)],.2,RUST,IRON,12,end=RUST) for x in(-w/2-.08,w/2+.08)]
def millwork(M,P):
    W=P['wheel'];u,v,y,R,w=W['u'],W['v'],W['y'],W['R'],W['w'];x=u+w/2+.42
    for dz in(-.85,.85): beam(M,(x,-2.6,v+dz*1.35),(x,y-.1,v+dz*.12),.2,.2,WOOD,jit(DARK),(1,0,0))
    beam(M,(x,y-.14,v-.55),(x,y-.14,v+.55),.26,.2,WOOD,jit(DARK))
    z0=v-7.2;yt=y+R+.36   # water channel on trestles, fed from the hill behind
    for k in range(2): beam(M,(u+(k*2-1)*.42,yt+.22,z0),(u+(k*2-1)*.42,yt+.22,v-.15),.06,.4,WOOD,jit(OLD))
    beam(M,(u,yt+.04,z0),(u,yt+.04,v-.15),.8,.06,WOOD,jit(DARK));face(M,(u-.38,yt+.26,v-.2),(1,0,0),(0,0,-1),.76,v-.2-z0,PLAIN,(.06,.10,.10),cell=2)
    for z in(v-3.2,v-5.2,v-7.):
        for s in(-1,1): beam(M,(u+s*.75,-2,z),(u+s*.38,yt,z),.13,.13,WOOD,jit(OLD),(0,0,1))
        beam(M,(u-.55,yt-.06,z),(u+.55,yt-.06,z),.14,.14,WOOD,jit(OLD));beam(M,(u-.66,yt-2.2,z),(u+.5,yt-.4,z),.07,.1,WOOD,jit(OLD),(0,0,1))
    for i in range(8 if Q[0]==0 else 0): boulder(M,(3.55+rnd(-.1,.3),-.35,-3+i*.85),(rnd(.7,1.1),rnd(.6,.9),rnd(.7,1.)),n=3)
    # sack hoist under the front gable-less eave: beam and rope above the door
    if Q[0]<2 and P['upper']['look']=='plank': beam(M,(-2.2,5.15,2.6),(-2.2,5.15,4.5),.14,.16,WOOD,OLD);rod(M,[(-2.2,5.05,4.35),(-2.2,2.9,4.35)],.014,CLOTH,(.9,.75,.5),4);M.push(-2.2,2.62,4.35);cushion(M,(0,0,0),(.42,.6,.4),(1,.85,.6),puff=.8);M.pop()
def stilts(M,P,id):
    for u,v in P['stilts']:
        if id=='cliff': rod(M,[(u,-3.4,v),(u,.12,v)],.11,WOOD,(.9,.72,.58),9);[beam(M,(u,-1.1,v),(u+s*1.1,.05,v),.09,.12,WOOD,jit((.9,.72,.58)),(0,0,1)) for s in(-1,1) if abs(u+s)<5.6];boulder(M,(u,-1.9,v),(1.,1.,1.),n=3);continue
        k=0 if v<3.5 else (v-3.6)/8.4*1.05;top=1.0 if v<3.5 and abs(u)>3 or v>3.5 else 0.05;top=k-.05 if not top>.5 else k+(1.05 if v>3.5 else 1.02);rod(M,[(u+rnd(-.05,.05),-4.6,v+rnd(-.05,.05)),(u,-1.5,v),(u,min(top,k-.05) if v<3.5 and abs(u)<3 else top,v)],[.15,.135,.115],WOOD,(1.05,.92,.8),9,wob=.07)
        if v>3.5 and u>0: beam(M,(-1.0,k-.28,v),(1.0,k-.28,v),.12,.14,WOOD,jit(OLD))
    if id=='stilts' and Q[0]<2:
        for v in(-3.2,0,3.4): beam(M,(-3.7,-.22,v),(3.7,-.22,v),.15,.18,WOOD,jit(OLD))
        for a,b in(((-3.4,-1.9,-3.2),(0,-.35,-3.2)),((3.4,-1.9,-3.2),(0,-.35,-3.2)),((-3.4,-1.9,3.4),(-3.4,-.35,0)),((3.4,-1.9,3.4),(3.4,-.35,0))): beam(M,a,b,.08,.11,WOOD,jit(OLD),(0,1,0))
        rod(M,[(3.45,.75,1.9),(4.2,.1,2.3),(4.75,-1.25,2.)],.016,CLOTH,(.9,.75,.5),5);[rod(M,[(3.35+rnd(-.1,.1),.35,z),(3.4,.75,z)],.06,WARM,(1.7,.5,.2) if i%2 else (1.6,1.5,1.3),8,wob=.05) for i,z in enumerate((2.5,2.75,3.0))]
def lowwalls(M,P):
    for w in P['walls']:
        if w['look']!='low': continue
        a,b=np.array([w['u0'],0,w['v0']],float),np.array([w['u1'],0,w['v1']],float);L=np.linalg.norm(b-a);S=(b-a)/L;t=w['t'];H=w['y1'];n=max(1,round(L/1.15));hs=[H*(rnd(.72,1.05) if 0<i<n else rnd(.45,.8)) for i in range(n+1)]
        for i in range(n):
            p,l,h=a+S*L*i/n,L/n,(hs[i]+hs[i+1])/2
            for s in(1,-1):
                N=np.cross(S*s,UP);W=Side((p if s>0 else p+S*l)+N*t,S*s,l);st=(1.0,.97,.91);(stones(M,W,-.3,h,[],st,.40,.78,corner=False) if Q[0]==0 else face(M,W.at(0,-.3),W.S,UP,l,h+.3,SLATE,(1,1,1),cell=2))
                if Q[0]==0 and i in(0,n-1): e=(i==0)==(s>0);E=Side(W.at(0 if e else l,0,-2*t if e else 0),W.N if e else -W.N,2*t);stones(M,E,-.3,h,[],st,.36,.55) if e and s>0 and i==0 or (not e and s>0 and i==n-1) else 0
            if Q[0]==0: 
                x=0
                while x<l: q=min(rnd(.4,.7),l-x+.05);box(M,p+S*(x+q/2)+UP*(h+.03+rnd(-.02,.03)),(q-.02,.17,2*t+rnd(.0,.14)) if abs(S[0])>.5 else (2*t+rnd(.0,.14),.17,q-.02),ROCK,jit((.95,.96,.82),.16),.05);x+=q
            else: face(M,p+np.cross(S,UP)*t+UP*h,S,-np.cross(S,UP),l,2*t,SLATE,(.9,1,.8),cell=2)
def skirts(M,P,look):
    c=[np.mean([r['u0']+r['u1'] for r in P['rooms']])/2,np.mean([r['v0']+r['v1'] for r in P['rooms']])/2]
    for w in P['walls']:
        if w['look']!='skirt' or w['y1']<.35: continue
        a,b=np.array([w['u0'],0,w['v0']],float),np.array([w['u1'],0,w['v1']],float);L=np.linalg.norm(b-a);S=(b-a)/L;N=np.cross(S,UP);m=(a+b)/2
        if N[0]*(m[0]-c[0])+N[2]*(m[2]-c[1])<0: a,S,N=b,-S,-N
        upright(M,Side(a+N*.03,S,L),-.1,w['y1']-.02,[],PAINT if look=='green' else WOOD,(.9,.88,.8) if look=='green' else (1.1,.95,.8),.12)
def extras(id,M,G,C,P):
    if id=='cabin' and Q[0]<2:
        M.push(-.35,2.02,3.17,0,np.array([[cos(1.45),-sin(1.45),0],[sin(1.45),cos(1.45),0],[0,0,1]]));oar(M,1.9);M.pop();[rod(M,[(x,2.75,5.4),(x,2.42,5.4)],.006,RUST,IRON,3,False) for x in(-2.0,)];lantern(M,(-2.0,2.10,5.4),1.1)
        for u in(-3.9,-2.6,.1,2.,3.9): rod(M,[(u,.3,5.2),(u,2.5,5.2)],[.1,.09],WOOD,(1.4,1.1,.85),9,wob=.05);boulder(M,(u,.05,5.2),(.45,.5,.42),n=2)
        beam(M,(-4.4,2.52,5.2),(4.4,2.52,5.2),.17,.17,WOOD,(1.3,1.05,.8));[beam(M,(x,.13,5.55),(x+1.3,.13,5.55),.35,.1,WOOD,OLD) for x in(-1.95,)]
    if id=='farm':
        for u in(-9.5,-5.3): beam(M,(u,.4,.95),(u,2.62,.95),.13,.13,PAINT,TRIM['white'],(0,0,1),.012)
        beam(M,(-9.6,2.62,.95),(-5.2,2.62,.95),.14,.16,PAINT,TRIM['white'])
        if Q[0]<2:
            box(M,(-7.4,.12,1.4),(1.5,.24,.5),ROCK,(1,.97,.92),.04)
            for u in(8.5,): W=Side((4-.1,0,-1.4),(1,0,0),9.2);window(M,G,W,[4.6,1.1,4.3,5.4],.05,'barn',shutters=False)
            for x in(-9.2,): flowerbox(M,(-10.8,1.28,-.55),1.2)
            M.push(12.6,.06,-7.4);[beam(M,(-.25,0,0),(-.25,3.2,.5),.06,.06,WOOD,OLD,(1,0,0)) for i in(0,)];[beam(M,(.25,0,0),(.25,3.2,.5),.06,.06,WOOD,OLD,(1,0,0))];[beam(M,(-.25,y,y*.156),(.25,y,y*.156),.04,.04,WOOD,OLD) for y in np.arange(.3,3.1,.32)];M.pop()
        if Q[0]==0:   # loft in the barn
            for i in range(9): beam(M,(4.05,3.3,-8.9+i*.29),(12.95,3.3,-8.9+i*.29),.28,.04,WOOD,jit(OLD,.2))
            for x in(5.4,8.5,11.6): beam(M,(x,3.18,-9),(x,3.18,-1.5),.14,.2,WOOD,jit(OLD))
            for x,z in((6,-8),(7.3,-7.7),(10.4,-8.1)): M.push(x,3.3,z,x);hay(M);M.pop()
    if id=='lodge' and Q[0]<2:
        for s in(-1,1): beam(M,(s*5.05,.0,4.32),(s*.0,7.72,4.32),.12,.3,WOOD,jit((1.2,.95,.72)),(0,0,1),.02);beam(M,(s*2.4,4.15,4.25),(0,4.15,4.25),.12,.16,WOOD,jit((1.2,.95,.72)))
        for i in range(2): beam(M,(-1.15,.33-.17*i,6.6+.3*i),(1.15,.33-.17*i,6.6+.3*i),.34,.07,WOOD,jit((1.35,1.15,.95)));
        rod(M,[(0,3.75,4.2),(0,4.1,4.2)],.006,RUST,IRON,3,False);lantern(M,(0,3.4,4.2),1.4)
        for z in(-3.2,-.6,2.): beam(M,(-2.75,3.7,z),(2.75,3.7,z),.13,.18,WOOD,jit((1.2,.95,.75)))
        M.push(0,0,0);antlers(M,(0,3.0,3.23+.0));M.pop()
        if Q[0]==0: tuft(M,(-4.3,.5,3.8),.3,.7,22,(.05,.12,.03),(.13,.26,.07),.2,.03);rod(M,[(-4.3,.5,3.8),(-4.3,.85,3.8)],[.15,.21],ROCK,(1.5,.7,.45),10)
    if id=='tower':
        W=3.2+1.92;u0,v0,u1,v1=-2.52,-2.52,2.52,2.52
        for O,S in(((u0,0,v1),(1,0,0)),((u1,0,v0),(-1,0,0)),((u1,0,v1),(0,0,-1)),((u0,0,v0),(0,0,1))):
            if Q[0]==0: [beam(M,Side(O,S,5).at(x,4.72,-.1),Side(O,S,5).at(x,5.32,.32),.12,.13,WOOD,jit(OLD),S) for x in(.3,1.7,3.35,4.75)]
        if Q[0]<2: M.push(-2.2,5.5+.74,1.6);rod(M,[(0,0,0),(.0,.1,0)],.05,RUST,(1.4,1.,.5),8);rod(M,[(-.05,.14,-.22),(.08,.24,.26)],[.035,.055],RUST,(1.5,1.1,.5),10);M.pop()
        rod(M,[(-.15,9.6,.15),(-.15,10.7,.15)],.02,RUST,IRON,5)
        for a,b in(((3.7,1.85,-2.5),(3.7,4.0,-3.7)),): pass
        for u,v,y in((3.7,-3.7,4.1),(2.65,-3.7,4.1),(3.7,-2.6,4.1),(-2.85,-3.7,5.5),(1.0,-3.7,4.8),(-.4,-3.7,5.5)): beam(M,(u,1.7,v),(u,y-.05,v),.14,.14,WOOD,jit(OLD),(0,0,1))
        beam(M,(3.7,1.9,-3.7),(3.7,3.9,-2.6),.08,.1,WOOD,jit(OLD),(1,0,0));beam(M,(-2.7,1.9,-3.7),(-.6,5.2,-3.7),.08,.1,WOOD,jit(OLD),(0,0,1))
    if id=='mine' and Q[0]<2:
        for u,v in((2.9,1.45),(7.7,1.45)): beam(M,(u,0,v),(u,3.25,v),.11,.11,WOOD,jit(OLD),(0,0,1))
        beam(M,(2.6,3.28,1.45),(8.,3.28,1.45),.1,.13,WOOD,jit(OLD));M.push(1.95,0,-.9,-.3)
        M.pop()
        for i in range(12 if Q[0]==0 else 4): a=i*2.4;s=rnd(.25,.6);boulder(M,(-1.5+cos(a)*.0-rnd(.2,1.6),.1,6.2+rnd(-.9,.9)),(s*1.2,s,s),n=2,tint=(.75,.73,.70) if i%3 else (1.15,.72,.42),moss=False)
    if id=='hunter' and Q[0]<2:
        antlers(M,(-.9,3.02,3.42 if 0 else 2.3));beam(M,(-2.8,2.5,3.2),(2.8,2.5,3.2),.16,.16,WOOD,(1.3,1.05,.8));[rod(M,[(2.25,.4+.0,2.32),(2.2,1.9,2.2)],.02,WARM,NEW,5)]
        for i in range(5): tuft(M,(rnd(-2.6,2.6),3.0+rnd(0,.3),0),.1,.15,1,(.1,.15,.04),(.2,.3,.08))
    if id=='keep':
        turret(M,G,P)
        if Q[0]<2: banner(C,(-1.55,4.9,4.55),.8,2.3);banner(C,(.75,4.9,4.55),.8,2.3)
        for i in range(9 if Q[0]==0 else 3): a=i*2.4;boulder(M,(-9.2+rnd(-.6,.9),.1,.0+rnd(-1.6,1.6)),np.array([.6,.45,.5])*rnd(.6,1.3),n=2)
        # flank of the outer stair
        st=(.92,.90,.87)
        for s in(-1,1):
            u=-6.2 if s<0 else -4.86
            if s>0: continue
            W=Side((u,0,-4.3),(0,0,1),9.7)
            if Q[0]==0:
                for i in range(10): x0=i*.97;t=lambda z:5.5 if z<1.7 else 5.5*(1-(z-1.7)/8.0);h=min(t(x0),t(x0+.97));stones(M,Side(W.at(x0,0),W.S,.97),-.3,h-.12,[],st,.44,.7,corner=False);face(M,W.at(x0,0,-.06),W.S,UP,.97,max(t(x0),t(x0+.97))-.02,ROCK,(.6,.58,.55))
            else: M.add([W.at(0,-.3),W.at(9.7,-.3),W.at(9.7,0),W.at(1.7,5.4),W.at(0,5.4)],W.N,[(0,0),(4,0),(4,.1),(.7,2.2),(0,2.2)],SLATE,(1,1,1),[[0,1,2],[0,2,3],[0,3,4]])
        W=Side((-4.6,0,-4.3),(-1,0,0),1.6);(stones(M,W,-.3,5.4,[],st,.44,.7) if Q[0]==0 else face(M,W.at(0,-.3),W.S,UP,1.6,5.7,SLATE,(1,1,1)))
        E=Side((-6.2,0,-4.2),(0,0,1),1.7)
        if Q[0]==0: [box(M,E.at(x,6.0,0),(.3,1.,.5),ROCK,jit(st,.12),.03) for x in(.1,.62,1.14,1.6)];[box(M,W.at(x,6.0,0),(.5,1.,.3),ROCK,jit(st,.12),.03) for x in(.3,.85,1.4)]
    if id=='cliff' and Q[0]<2:
        for x in(-5.0,0,5.0): beam(M,(x,.3,4.2),(x,3.85,4.2),.13,.13,WARM,CEDAR,(0,0,1),.01)
        beam(M,(-5.4,3.82,4.2),(5.4,3.82,4.2),.12,.2,WARM,CEDAR);W=Side((5.0,0,-3.62),(-1,0,0),10);
        for i in range(3): box(M,(-2.4,.06+.0,-4.05-.42*i),(1.9,.12,.38),ROCK,(.9,.9,.9),.02)
        hut=(3.2,.3,5.4)
    if id=='bridge' and Q[0]<2:
        for x in(2.15,6.15-3.0): pass
        flowerbox(M,(1.6,3.55,3.62),1.1);flowerbox(M,(-1.85,3.55,3.62),1.1);flowerbox(M,(1.85,3.55,3.62),0) if 0 else 0;ivy(M,Side((-3.8,0,3.2),(1,0,0),7.6),.2,3.0)
    if id=='ranger' and Q[0]<2:
        box(M,(-1,3.05,4.38),(2.3,.42,.06),WARM,(1.1,.8,.55),.02);[beam(M,(-1.95+i*.2,3.05,4.42),(-1.85+i*.2,3.05,4.42),.02,.12 if i%3 else .2,PAINT,(1.6,1.5,1.2)) for i in range(10)] if Q[0]==0 else 0
        beam(M,(-4.3,3.32,4.1),(4.3,3.32,4.1),.13,.18,PAINT,TRIM['green'])
    if id=='green' and Q[0]<2:
        for x in(-5.4,-3.9,-.4,.9): rod(M,[(x,2.55,0),(x,2.15,0)],.005,RUST,IRON,3,False);rod(M,[(x,1.95,0),(x,2.15,0)],[.10,.16],ROCK,(1.5,.7,.45),9);tuft(M,(x,2.12,0),.3,.05,26 if Q[0]==0 else 8,(.07,.17,.04),(.16,.32,.08),.3,.02)
        flowerbox(M,(5,.98,2.78),1.0);ivy(M,Side((1.7,0,2.56),(1,0,0),4.3),.1,2.3)
        for k in range(10 if Q[0]==0 else 0): rod(M,[(1.9+rnd(0,.7),.1,2.9+rnd(0,.5)),(1.9+rnd(0,.7),.1,2.9+rnd(0,.5))],.01,PLAIN,(1,1,1),3) if 0 else 0
        for i,(x,z,s) in enumerate(((2.05,3.0,.17),(2.45,2.95,.13),(2.2,3.35,.11))): rod(M,[(x,.0,z),(x,s*1.9,z)],[s*.75,s],ROCK,jit((1.5,.7,.45)),10);tuft(M,(x,s*1.85,z),.16,.3,12,(.06,.16,.04),[(.6,.12,.2),(.7,.5,.08),(.5,.2,.6)][i],.2,.014)
    if id=='shelter' and Q[0]==0:
        for x in(-3.3,3.3): rod(M,[(x,3.2,-.1),(x,3.2,.1)],.05,ROCK,(1,1,1),5) if 0 else 0
def flowerbox(M,c,w):
    x,y,z=c;beam(M,(x-w/2,y,z),(x+w/2,y,z),.2,.18,WOOD,jit(OLD))
    if Q[0]==0:
        for i in range(int(w*13)): p=(x-w/2+.06+(w-.12)*rnd(),y+.08,z+rnd(-.04,.06));tuft(M,p,.09,rnd(.14,.24),5,(.06,.15,.04),[(.65,.08,.10),(.72,.62,.60),(.62,.10,.25)][i%3],.12,.014)
    else: box(M,(x,y+.17,z),(w,.18,.2),PLAIN,(.25,.14,.09))
def ivy(M,W,y0,y1):
    if Q[0]: return
    for k in range(5):
        x=rnd(.1,W.L-.1);y=y0
        while y<y1*rnd(.6,1.):
            x+=rnd(-.14,.14);y+=.075
            for _ in range(4): p=W.at(x+rnd(-.16,.16),y+rnd(-.05,.05),.06+rnd(0,.05));s=rnd(.05,.085);g=jit((.07,.16,.045),.35);a=rnd(-1,1);e=W.S*cos(a)+UP*sin(a);f=UP*cos(a)-W.S*sin(a);M.add([p-f*s,p+e*s*.8,p+f*s*.7+W.N*.01,p-e*s*.8],W.N+UP*.4,[(0,0)]*4,PLAIN,[g*.6,g,g*1.3,g],[[0,1,2],[0,2,3]],.03)
def antlers(M,c):
    x,y,z=c
    if Q[0]: return
    box(M,(x,y,z),(.2,.3,.05),WARM,(.9,.7,.5),.03)
    for s in(-1,1): rod(M,[(x+s*.04,y+.05,z+.04),(x+s*.22,y+.18,z+.12),(x+s*.36,y+.42,z+.1),(x+s*.3,y+.62,z+.12)],[.022,.02,.015,.005],PLAIN,(.42,.34,.24),6);[rod(M,[(x+s*a,y+b,z+.11),(x+s*(a+.02),y+b+.22,z+.2)],[.014,.003],PLAIN,(.42,.34,.24),5) for a,b in((.22,.18),(.31,.31))]
def banner(C,c,w,h):
    n,m=(4,10) if Q[0]==0 else (1,2);P=[];U=[];F=[];S=[]
    for j in range(m+1):
        for i in range(n+1): a,b=i/n,j/m;P.append((c[0]+w*a,c[1]-h*b-(.22*(1-abs(a*2-1)) if j==m else 0)*-1*0-(.0 if j<m else -.25*abs(a*2-1)),c[2]));U.append((a,b*.99));S.append(.25*b)
    for j in range(m):
        for i in range(n): k=j*(n+1)+i;F+=[[k,k+n+1,k+n+2],[k,k+n+2,k+1]]
    C.use=1;C.add(P,(0,0,1),U,FLAG,(.9,.9,.9),F,S);C.use=0
def indoor(id,M,P):
    """Small things that make a room lived in; nothing of it reaches far into the room."""
    tall=[(t[1],t[2]) for t in P['things'] if t[0] in('hearth','shelf','stove','bunk')]
    for r in P['rooms']:
        if r['look'] in('glass','barn'): continue
        lk=r['look'];cu,cv=(r['u0']+r['u1'])/2,(r['v0']+r['v1'])/2;y=r['y'];n=0
        for w in P['walls']:
            if w['look']!=lk or not(r['u0']-.01<=min(w['u0'],w['u1']) and max(w['u0'],w['u1'])<=r['u1']+.01 and r['v0']-.01<=min(w['v0'],w['v1']) and max(w['v0'],w['v1'])<=r['v1']+.01): continue
            O,I,H,HI,t=sides(w,cu,cv)
            if lk=='frame' and I.N[2]<0: continue
            low=[(q[1],q[2]) for q in P['things'] if q[0] in('bed','chest','desk','table','crate','barrel','sacks')]
            def busy(x): p=I.at(x,0,.2);return any(hypot(p[0]-a,p[2]-b)<1.05 for a,b in tall) or any(hypot(p[0]-a,p[2]-b)<.7 for a,b in low) or id=='keep' and hypot(p[0]-3.7,p[2]+3.4)<2.3
            wallthings(M,I,HI,y,busy,2)
        top=min(y+2.75,roof_y(P,cu,cv)-.3) if 'upper' not in P and lk!='castle' and id!='tower' else (y+r['h']-.12)
        rod(M,[(cu,top,cv),(cu,y+2.12,cv)],.006,RUST,IRON,3,False);lantern(M,(cu,y+1.78,cv),1.15)
        for t in P['things']:
            if t[0]=='hearth' and r['u0']<t[1]<r['u1']: c,s=cos(t[3]),sin(t[3]);M.push(t[1]+1.12*c+.1*s,y,t[2]-1.12*s+.1*c,t[3]);basket(M);M.pop()
def place(id,P,q):
    """All meshes of one place at one detail level."""
    if id in ('cabin','lodge','mill'): from alpine import make;return make(id,P,q)
    Q[0]=q;B=dict(STYLE[id]);HO.shutter[0]=B.get('shutter',(.25,.34,.30));B.setdefault('trim','log');B['inner']=id=='green';M,G,C,W=Mesh(),Mesh(),Mesh(),Mesh();look=P['rooms'][0]['look']
    seed(id,'yard');yard(M,P)
    seed(id,'floor');floors(M,P,C)
    seed(id,'wall');walls(M,G,P,B)
    for i,R in enumerate(P['roofs']):
        seed(id,'roof',i);b=dict(B)
        if R['look']=='barn': b['trim']='barn'
        roof(M,G,R,b)
        # which room carries this roof
        for r in P['rooms']:
            inside=R['u0']<=r['u0']+.05 and R['u1']>=r['u1']-.05 and R['v0']<=r['v0']+.05 and R['v1']>=r['v1']-.05
            if inside and r['look']not in('glass','frame') and R['type']!='hip' and 'upper' not in P and id not in('tower','keep'): gable_end(M,R,r,{'brick':'sage'}.get(r['look'],r['look']),next(w['t'] for w in P['walls'] if w['look']==r['look']))
            elif inside and r['look']=='glass': glassgable(M,G,R,r)
    seed(id,'upper')
    if 'upper' in P: upper(M,G,P,B,P['upper']['look'])
    seed(id,'rails');rails(M,P,'log' if look=='log' else 'frame' if look=='frame' else 'modern' if look=='modern' else 'green' if look=='green' else 'white' if look=='white' else 'plank')
    if q<2: seed(id,'posts');posts(M,P,look);skirts(M,P,look)
    seed(id,'low');lowwalls(M,P);fences(M,P)
    if 'battlement' in P: seed(id,'bat');battlement(M,P)
    if 'rock' in P: seed(id,'rock');rockmesa(M,P)
    if 'mound' in P: seed(id,'mound');mound(M,P)
    if 'rails' in P: seed(id,'track');track(M,P)
    if 'crops' in P: seed(id,'crops');crops(M,P)
    if 'stilts' in P: seed(id,'stilts');stilts(M,P,id)
    if 'wheel' in P: seed(id,'work');millwork(M,P);seed(id,'wheel');millwheel(W,P)
    for i,(k,u,v,a,*y) in enumerate(P['things']):
        y=y[0] if y and y[0] is not None else base(P,u,v);seed(id,'thing',i,k);inroom=any(r['u0']<u<r['u1'] and r['v0']<v<r['v1'] for r in P['rooms'])
        if k in('hearth','stove') and inroom:
            r=roof_y(P,u,v)
            if k=='hearth': 
                H=(r if r>0 else y+5.4)+.75
                if id=='keep': H=7.0
                if q==2: M.push(u,0,v,a);box(M,(0,(H+r-1)/2,-.06),(.86,H-r+1,.64),ROCK,STONE);M.pop();continue
                M.push(u,y,v,a);hearth(M,H-y);M.pop();c,s=cos(a),sin(a);chimney_cap(M,u-.06*s,v-.06*c,H,.5,a)
            else:
                if id=='tower': rr=5.35;M.push(u,y,v,a) if q<2 else 0;(stove(M,3.2),rod(M,[(.12,3.2,-.12),(.12,3.2,-.9)],.065,RUST,IRON,8),M.pop()) if q<2 else 0;continue
                rr=stovepipe(M,P,k,u,v,a,y)
                if q<2: M.push(u,y,v,a);stove(M,rr-y);M.pop()
            continue
        if q==2 and (inroom or k in('stool','tools','rug','lamp','bucket','block','barrel','oar','bench','firepit','signpost','net','beehive','barrow','hide','rack','barrel','sacks','generator')): continue
        if q==1 and inroom and k in('stool','rug','shelf','sacks','oar'): continue
        M.push(u,y,v,a)
        if k=='line': line(C,M) if False else None
        if k=='cart': (orecart if id=='mine' else farmcart)(M)
        elif k in KIT: KIT[k](M)
        M.pop()
        if k=='line': C.push(u,y,v,a+(0));M.push(u,y,v,a);line(C,M);C.pop();M.pop()
    if q==0: seed(id,'indoor');indoor(id,M,P)
    seed(id,'extra');extras(id,M,G,C,P)
    seed(id,'flag');flag(M,C,P)
    return dict(solid=M.out(),glass=G.out(),cloth=C.out(),wheel=W.out())
def base(P,u,v):
    y=0
    for f in P['floors']:
        if f['u0']-.05<=u<=f['u1']+.05 and f['v0']-.05<=v<=f['v1']+.05 and not f.get('up') and f['look']!='stairs' and 'y2' not in f and f['y']<3: y=max(y,f['y'])
    return y
def glassgable(M,G,R,r):
    mid=0;half=(R['v1']-R['v0'])/2;yb=r['y']+r['h'];sl=(R['ridge']-R['eave'])/half
    for s,x in((-1,r['u0']-.06),(1,r['u1']+.0)):
        if s>0: continue
        W=Side((x,0,r['v0']),(0,0,1),r['v1']-r['v0']);m=W.L/2;t=lambda q:R['ridge']-.03-sl*abs(q-m);G.add([W.at(0,yb,-.03),W.at(W.L,yb,-.03),W.at(m,t(m),-.03)],W.N,[(0,0),(3,0),(1.5,1.5)],GLASS,(1,1,1),[[0,1,2]]);[beam(M,W.at(q,yb,-.03),W.at(q,t(q),-.03),.05,.05,PAINT,(1.3,1.32,1.26),W.S,.006) for q in(m-1.25,m,m+1.25)]
