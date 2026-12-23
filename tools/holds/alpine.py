"""The mountain houses: cabin (round logs), lodge (squared logs, balcony) and mill (field stone below, timber frame above).
Large forms are modelled, fine detail comes from scanned sheets, so that a house stays near 12000 / 3000 / 500 triangles.
make(id, plan, q) -> meshes; q = 0 near, 1 middle, 2 far. The plan of src/core/holds.js gives walls, openings, floors, roofs and furniture."""
from places import *
OAK=(.95,.80,.64);HONEYLOG=(1.42,1.12,.84);DARKLOG=(.92,.70,.52);STONEC=(1.62,1.48,1.28);ROOFC=(.92,.86,.80);BOARDC=(1.25,1.08,.92);LIMEC=(1.42,1.24,1.0)
q_=[0]
def lite(k=1):
    """Lean furniture: the simple variant of the shared parts also stands in the near model."""
    Q[0]=max(k,q_[0])
def shade(P,base,moss=.5,seed=3,foot=.75):
    """Weather: uneven bleaching, damp green and dark along the foot of a wall."""
    P=np.asarray(P,float);n=noise3(P*.9,seed);m=noise3(P*2.3,seed+5);t=np.asarray(base,float)*(.80+.40*n)[:,None]*(.94+.12*m)[:,None];g=np.clip((foot-P[:,1])*1.1+(m-.5)*1.5,0,1)[:,None]*moss;return t*(1-g)+t*np.array([.46,.56,.25])*g
def grid(M,W,x0,x1,y0,y1,layer,tint,cell=.9,d=0.,moss=.5,s=None,tilt=0.,vary=0.,foot=.75,uv=None):
    cell=[cell,cell*2.4,99][q_[0]];a=max(1,ceil((x1-x0)/cell-.2));b=max(1,ceil((y1-y0)/cell-.2));s=s or SCALE[layer];P=[];U=[];F=[];o=uv or (0,0)
    for j in range(b+1):
        for i in range(a+1): x=x0+(x1-x0)*i/a;y=y0+(y1-y0)*j/b;P.append(W.at(x,y+(rnd(-vary,vary) if j==b and vary else 0),d-tilt*(j/b)));U.append((o[0]+x/s,o[1]-y/s))
    w=a+1
    for j in range(b):
        for i in range(a): k=j*w+i;F+=[[k,k+1,k+w+1],[k,k+w+1,k+w]]
    M.add(P,W.N+UP*tilt,U,layer,shade(P,tint,moss,foot=foot),F)
def wall(M,W,y0,y1,holes,layer,tint,**k):
    for a,b,cut in spans(W.L,y0,y1,holes,9):
        for x,y in cut: grid(M,W,x,y,a,b,layer,tint,**k)
def gable(M,W,y0,top,layer,tint,holes=[],d=0.,moss=0.):
    """Wall that ends under a sloping roof; top(x) = height."""
    X=sorted({0.,W.L/2,W.L,*[h[0]-h[1]/2 for h in holes],*[h[0]+h[1]/2 for h in holes],*(np.linspace(0,W.L,7) if q_[0]==0 else [])});s=SCALE[layer]
    for a,b in zip(X,X[1:]):
        if b-a<.01: continue
        m=(a+b)/2;Y=[(y0,None)];h=[h for h in holes if abs(m-h[0])<h[1]/2]
        if h: Y=[(y0,h[0][2]),(h[0][3],None)]
        for p,r in Y:
            ta,tb=(max(p,top(a)),max(p,top(b))) if r is None else (r,r)
            if max(ta,tb)-p<.02: continue
            P=[W.at(a,p,d),W.at(b,p,d),W.at(b,tb,d),W.at(a,ta,d)];M.add(P,W.N,[(a/s,-p/s),(b/s,-p/s),(b/s,-tb/s),(a/s,-ta/s)],layer,shade(P,tint,moss),QUAD)
def log(M,a,b,r,up,tint,ends=(1,1),square=0.,n=8,layer=WOOD,seg=4.2,hid=()):
    """Tree trunk or hewn timber between two points. ends = which sawn ends can be seen."""
    a=np.asarray(a,float);b=np.asarray(b,float);L=np.linalg.norm(b-a)
    if L<.05: return
    X=(b-a)/L;Z=unit(np.cross(X,up));Y=np.cross(Z,X);k=max(1,round(L/seg)) if q_[0]==0 else 1;s=SCALE[layer];ou,ov=rnd(0,7),rnd(0,7);P=[];N=[];U=[];F=[];r0,r1=r*rnd(.93,1.04),r*rnd(.93,1.04);n=n if q_[0]==0 else 4;ph=pi/n if not square else 0
    if square: ring=[(square,.72*r),(square*.88,r),(-square*.88,r),(-square,.72*r),(-square,-.72*r),(-square*.88,-r),(square*.88,-r),(square,-.72*r)] if n==8 else [(square,r),(-square,r),(-square,-r),(square,-r)]
    else: ring=[(cos(ph+i/n*2*pi),sin(ph+i/n*2*pi)) for i in range(n)]
    m=len(ring);bow=rnd(-.012,.012);T=np.asarray(tint)
    for i in range(k+1):
        t=i/k;rr=r0+(r1-r0)*t;c=a+X*L*t+Y*bow*sin(pi*t)
        for j in range(m+1):
            z,y=ring[j%m];v=Z*z+Y*y if square else (Z*z+Y*y)*rr*(1+.03*sin(j%m*2.4+ou));P.append(c+v);N.append(unit(Z*z/(square or 1)+Y*y/r*.8) if square else Z*z+Y*y);U.append((ou+L*t/s,ov+j/m*2*pi*r/s))
        if i:
            for j in range(m):
                if j in hid and q_[0]==0: continue
                p=(i-1)*(m+1)+j;e=p+m+1;F+=[[p,e,p+1],[p+1,e,e+1]]
    M.add(P,N,U,layer,shade(P,T,.55,4),F)
    for w,e,c in zip(ends,(-1,1),(a,b)):
        if not w: continue
        R=[P[(0 if e<0 else k*(m+1))+j] for j in range(m)];M.add(R,X*e,[(.5+(q-c)@Z/(2.1*max(r,square)),.5+(q-c)@Y/(2.1*max(r,square))) for q in R],END,T*.72,[[0,j,j+1] for j in range(1,m-1)])
def logwalls(M,P,y0,step,r,tint,square=0.,over=.30,hi=0.):
    """Four walls of crossed logs. Those along v lie half a log higher."""
    R=P['rooms'][0];cu,cv=(R['u0']+R['u1'])/2,(R['v0']+R['v1'])/2;q=q_[0]
    for w in P['walls'][:4]:
        O,I,H,HI,t=sides(w,cu,cv);al=abs(O.S[0])>.5;y1=w['y1']+hi
        if q==2: wall(M,O,y0,y1,[],WOOD,np.array(tint)*.86);continue
        y=y0+step/2+(0 if al else -step/2);C=Side(O.at(t,0,-t),O.S,O.L-2*t);H=[[h[0]-t,*h[1:]] for h in H];first=True
        while y<y1+step*.2:
            cut=[(-over-rnd(0,.10),C.L+over+rnd(0,.10))]
            for m,wd,a,b in H:
                if a-.05<y<b+.05: cut=[z for p,e in cut for z in((p,min(e,m-wd/2)),(max(p,m+wd/2),e)) if z[1]-z[0]>.05]
            for p,e in cut: log(M,C.at(p,y),C.at(e,y),r,UP,jit(tint,.17),(p<-.05,e>C.L+.05),square,hid=() if y+step>=y1+step*.2 else (1,5) if square else (1,5))
            y+=step
        # moss and mud between the logs, also closes the wall behind them
        if q==0: wall(M,Side(C.at(0,0),C.S,C.L),y0,y1,H,LIME,(.30,.27,.22),cell=9,moss=0)
def plinth(M,u0,v0,u1,v1,y1,out=.16,gap=()):
    """Rough stone base all round, leaning in towards the top, with big stones at the corners."""
    for O,S,L in(((u0-out,0,v1+out),(1,0,0),u1-u0+2*out),((u1+out,0,v0-out),(-1,0,0),u1-u0+2*out),((u0-out,0,v0-out),(0,0,1),v1-v0+2*out),((u1+out,0,v1+out),(0,0,-1),v1-v0+2*out)):
        W=Side(O,S,L);wall(M,W,-.35,y1,[],RUBBLE,STONEC,cell=.8,tilt=.05,moss=.75,foot=.35)
        if q_[0]<2: P=[W.at(0,y1,-.05),W.at(L,y1,-.05),W.at(L,y1+.05,-out-.05),W.at(0,y1+.05,-out-.05)];M.add(P,UP+W.N*.3,[(0,0),(L/1.9,0),(L/1.9,.1),(0,.1)],RUBBLE,shade(P,STONEC,.8),QUAD)
    if q_[0]==0:
        lite()
        for u,su in((u0,-1),(u1,1)):
            for v,sv in((v0,-1),(v1,1)): boulder(M,(u+su*.08,.10,v+sv*.08),(rnd(.55,.75),rnd(.5,.7),rnd(.55,.75)),tint=np.array(STONEC)*.95,n=2)
def quoin(M,x,z,sx,sz,y0,y1,t=.05):
    if q_[0]: return
    y=y0;i=0;lite()
    while y<y1-.08: h=min(rnd(.28,.40),y1-y);a,b=(.58,.32) if i%2 else (.32,.58);a*=rnd(.85,1.1);b*=rnd(.85,1.1);k=t*rnd(.6,1.2);box(M,(x+sx*(k-a/2),y+h/2,z+sz*(k-b/2)),(a,h-.015,b),ROCK,jit(np.array(STONEC)*.98,.16));y+=h;i+=1
def slope(M,E,X,D,L,H,moss=.5,seg=.55,row=.4,lift=.045,sag=.0):
    """Courses of split shingles from the eave E upwards; every group of shingles ends a little higher or lower than the next."""
    X=np.asarray(X,float);D=unit(D);E=np.asarray(E,float);N=np.cross(X,D);N=N if N[1]>0 else -N;q=q_[0]
    if q==2: P=[E,E+X*L,E+X*L+D*H,E+D*H];M.add(P,N,[(0,0),(L/1.6,0),(L/1.6,-H/1.6),(0,-H/1.6)],SHAKE,[roofc(p,.5,moss) for p in P],QUAD);return
    row,seg=(row,seg) if q==0 else (row*2.4,2.4);n=max(2,round(H/row));e=H/n;m=max(2,round(L/seg));rows=max(1,round(e/.2))/8
    for k in range(n):
        ou=rnd(0,5);B=np.linspace(0,L,m+1);B[1:-1]+=np.array([rnd(-.12,.12) for _ in range(m-1)]);P=[];NN=[];U=[];T=[];F=[]
        for i in range(m):
            a,b=B[i],B[i+1];j=rnd(-.035,.03) if q==0 else rnd(-.02,.02);z=lift*(rnd(.75,1.35) if q==0 else .6)+(rnd(0,.03) if q==0 and k and rnd()<.06 else 0);j=j if k else -.05;r=rnd(-.012,.012);g=rnd(.82,1.18)
            dn=lambda x:-UP*sag*sin(pi*x/L);p0,p1=E+X*(a+.004)+D*(k*e+j+r)+N*z+dn(a),E+X*(b-.004)+D*(k*e+j-r)+N*z+dn(b);p2,p3=E+X*(b-.004)+D*((k+1)*e+.05)+N*.012+dn(b),E+X*(a+.004)+D*((k+1)*e+.05)+N*.012+dn(a)
            c=len(P);P+=[p0,p1,p2,p3,p0,p1,p1-N*(z+.01),p0-N*(z+.01)];NN+=[N]*4+[N*.8-D]*4;va,vb=-k*rows,-(k+1)*rows;U+=[(ou+a/1.6,va),(ou+b/1.6,va),(ou+b/1.6,vb),(ou+a/1.6,vb)]+[(ou+a/1.6,va-.05),(ou+b/1.6,va-.05),(ou+b/1.6,va-.07),(ou+a/1.6,va-.07)]
            C=[roofc(p,g,moss,1-k/n) for p in(p0,p1,p2,p3)];T+=C+[C[0]*1.05,C[1]*1.05,C[1]*.75,C[0]*.75];F+=(QUAD+c).tolist()+(QUAD+c+4).tolist()
        M.add(P,NN,U,SHAKE,np.array(T),F)
def roofc(p,g=1.,moss=.5,low=.5):
    p=np.asarray(p)[None];a=noise3(p*.55,11)[0];b=noise3(p*1.7,12)[0];k=np.clip((a-.50)*3.+(b-.5)*1.3+(low-.5)*.5,0,1)*moss;c=np.array(ROOFC)*(g if q_[0]<2 else 1.)*(.78+.5*noise3(p*.8,13)[0]);return c*(1-k)+np.array([.62,.80,.26])*(.8+.4*b)*k
def gableroof(M,R,moss=.5,rake=(.05,.26),tint=DARKLOG,rafters=.85,ridge=True,seg=.55,row=.4,sag=.05,ends=(1,1)):
    """Two slopes with boards and rafters below, verge boards and a ridge. R as in the plan."""
    u0,v0,u1,v1,e,r=(R[k] for k in('u0','v0','u1','v1','eave','ridge'));ax=R.get('axis','u')=='u';q=q_[0];half=((v1-v0) if ax else (u1-u0))/2;L=(u1-u0) if ax else (v1-v0);S=hypot(half,r-e);X=np.array([1.,0,0]) if ax else np.array([0,0,1.]);mid=(v0+v1)/2 if ax else (u0+u1)/2;o=u0 if ax else v0
    at=lambda x,h,y:np.array([x,y,h]) if ax else np.array([h,y,x])
    for sd in(-1,1):
        E=at(o,mid+sd*half,e);D=unit(at(0,-sd*half,r-e)-at(0,0,0)*0) if ax else unit(np.array([-sd*half,r-e,0]));N=np.cross(X,D);N=N if N[1]>0 else -N
        slope(M,E,X,D,L,S,moss*(1.25 if sd<0 else .85),sag=sag,seg=seg,row=row)
        if q==2: continue
        # boarding seen from below
        P=[E-N*.03,E+X*L-N*.03,E+X*L+D*S-N*.03,E+D*S-N*.03]
        if q==0:
            n=4;P=[E-N*.03+X*L*i/n+D*S*j/2 for j in range(3) for i in range(n+1)];F=[f for j in range(2) for i in range(n) for k in [j*(n+1)+i] for f in([k,k+1,k+n+2],[k,k+n+2,k+n+1])];M.add(P,-N,[(S*j/2/1.7,L*i/n/1.7) for j in range(3) for i in range(n+1)],OLDP,(1.0,.84,.68),F)
        else: M.add(P,-N,[(0,0),(0,L/1.7),(S/1.7,L/1.7),(S/1.7,0)],OLDP,(1.,.84,.68),QUAD)
        lite()
        if rafters and q==0:
            for x in np.arange(.28,L-.1,rafters): p=E+X*x-N*.10;beam(M,p+D*.06,p+D*(S-.05),.10,.15,WOOD,jit(tint,.12),N,caps=False);M.add([p+D*.06+X*s*.05+N*y for s,y in((-1,-.075),(1,-.075),(1,.075),(-1,.075))],-D,[(.2,.2),(.8,.2),(.8,.8),(.2,.8)],END,np.array(tint)*.8,QUAD)
        for x,w in((-.02,ends[0]),(L+.02,ends[1])):
            if w: beam(M,E+X*x-N*.06-D*.06,E+X*x+D*(S+.0)-N*.06,rake[0],rake[1],WOOD,jit(tint,.08),N)
        beam(M,E-N*.05-D*.02,E+X*L-N*.05-D*.02,.04,.14,WOOD,jit(tint,.08),N)
    if ridge and q<2:
        lite();n=5 if q==0 else 1
        for i in range(n):
            a,b=L*i/n,L*(i+1)/n;dy=lambda x:-sag*sin(pi*x/L)
            for sd in(-1,1): D=unit(np.array([0,-(r-e),sd*half])) if ax else unit(np.array([sd*half,-(r-e),0]));N=np.cross(X,D);N=N if N[1]>0 else -N;P=[at(o+a-.05*(i==0),mid,r+.085+dy(a)),at(o+b+.05*(i==n-1),mid,r+.085+dy(b))];P+=[P[1]+D*.24-N*.012,P[0]+D*.24-N*.012];M.add(P,N,[(0,0),((b-a)/1.15,0),((b-a)/1.15,.2),(0,.2)],WOOD,jit((.95,.86,.74),.12),QUAD);P2=[P[3],P[2],P[2]-N*.05,P[3]-N*.05];M.add(P2,D,[(0,0),(1,0),(1,.05),(0,.05)],WOOD,(.5,.45,.4),QUAD)
def chimney(M,u,v,w,d,y0,y1):
    M.use=1
    for O,S,L in(((u-w,0,v+d),(1,0,0),2*w),((u+w,0,v-d),(-1,0,0),2*w),((u-w,0,v-d),(0,0,1),2*d),((u+w,0,v+d),(0,0,-1),2*d)): grid(M,Side(O,S,L),0,L,y0,y1,RUBBLE,STONEC,cell=1.1,moss=0,uv=(rnd(0,3),0))
    M.use=0
    if q_[0]==2: return
    lite();box(M,(u,y1+.05,v),(2*w+.18,.12,2*d+.18),ROCK,(1.0,.97,.9));
    for a in(-1,1):
        for b in(-1,1): box(M,(u+a*(w-.1),y1+.2,v+b*(d-.1)),(.17,.2,.17),ROCK,jit(STONEC))
    box(M,(u,y1+.34,v),(2*w+.12,.09,2*d+.12),ROCK,(.9,.9,.84));M.add([(u-w*.7,y1+.115,v-d*.7),(u+w*.7,y1+.115,v-d*.7),(u+w*.7,y1+.115,v+d*.7),(u-w*.7,y1+.115,v+d*.7)],UP,[(0,0)]*4,PLAIN,(.02,.02,.02),QUAD)
def window(M,G,W,h,t,T,shut=None,curtain=None,sill=True,box_=False,inside=True,ny=2):
    m,w,a,b=h;x0,x1=m-w/2,m+w/2;D=2*t;q=q_[0]
    if q==2:
        face(G,W.at(x0,a,.05),W.S,UP,w,b-a,GLASS,(1,1,1),cell=9,uv=(m,a),s=1.)
        if shut is not None: [M.add([W.at(x,a,.05),W.at(x+w/2,a,.05),W.at(x+w/2,b,.05),W.at(x,b,.05)],W.N,[(0,0),(0,.4),(.8,.4),(.8,0)],PAINT,shut,QUAD) for x in(x0-w/2-.08,x1+.08)]
        return
    lite();k=.13;d=.02;P=[]
    for p,s,l in((W.at(x0,a,0),-W.S,b-a),(W.at(x1,a,0),W.S,b-a)):   # reveal
        M.add([p,p+UP*l,p+UP*l-W.N*D,p-W.N*D],-s,[(0,0),(l,0),(l,D),(0,D)],WOOD,np.array(T)*.8,QUAD)
    for y,n in((a,UP),(b,-UP)): M.add([W.at(x0,y,0),W.at(x1,y,0),W.at(x1,y,-D),W.at(x0,y,-D)],n,[(0,0),(w,0),(w,D),(0,D)],WOOD,np.array(T)*.8,QUAD)
    if q==0 and inside:
        for xa,xb,ya,yb in((x0-k,x0,a-k,b+k),(x1,x1+k,a-k,b+k),(x0,x1,b,b+k),(x0,x1,a-k,a)): M.add([W.at(x,y,-D-.03) for x,y in((xa,ya),(xb,ya),(xb,yb),(xa,yb))],-W.N,[(y/1.15,x/1.15) if yb-ya>xb-xa else (x/1.15,y/1.15) for x,y in((xa,ya),(xb,ya),(xb,yb),(xa,yb))],WOOD,jit(T,.07),QUAD)
    for sd,dd in((1,d),):
        for x in(x0-k/2,x1+k/2): beam(M,W.at(x,a-.03,dd),W.at(x,b+.01,dd),.06,k,WOOD,jit(T,.07),W.S,caps=False)
        beam(M,W.at(x0-k-.05,b+k*.55,dd+.01*sd),W.at(x1+k+.05,b+k*.55,dd+.01*sd),.08,k*1.2,WOOD,jit(T,.07),UP,caps=sd>0 and q==0)
        beam(M,W.at(x0-k-.03,a-.05,dd+.05*sd),W.at(x1+k+.03,a-.05,dd+.05*sd),.17,.07,WOOD,jit(T,.07),UP,caps=False)
    c=-min(.12,D*.4)
    if q==0:
        nx=3 if w>1.35 else 2;pale=np.array(T)*1.0
        for x in(x0+.03,x1-.03): beam(M,W.at(x,a,c),W.at(x,b,c),.05,.06,WOOD,pale,W.S,caps=False)
        for y in(a+.03,b-.03): beam(M,W.at(x0,y,c),W.at(x1,y,c),.05,.06,WOOD,pale,UP,caps=False)
        for i in range(1,nx): x=x0+w*i/nx;beam(M,W.at(x,a,c),W.at(x,b,c),.04,.045,WOOD,pale,W.S,caps=False)
        for j in range(1,ny): y=a+(b-a)*(j/ny+.06);beam(M,W.at(x0,y,c),W.at(x1,y,c),.035,.035,WOOD,pale,UP,caps=False)
    elif w>.7: beam(M,W.at(m,a,c),W.at(m,b,c),.04,.06,WOOD,T,W.S,caps=False)
    face(G,W.at(x0,a,c),W.S,UP,w,b-a,GLASS,(1,1,1),cell=9,uv=(m,a),s=1.)
    if curtain is not None and q==0:
        for sg in(-1,1):
            cw=w*.26;n=5;P=[];U=[];F=[]
            for i in range(n+1):
                for j in(0,1): x=m+sg*(w/2+.06-cw*i/n*(1 if j else .72));P.append(W.at(x,(a-.12,b+.04)[j],-D-.10-.045*(i%2)));U.append((x/.35,j*(b-a)/.35))
            for i in range(n): F+=[[2*i,2*i+2,2*i+3],[2*i,2*i+3,2*i+1]]
            F=np.array(F);M.add(P,-W.N,U,CLOTH,curtain,np.r_[F,F[:,::-1]])
    if shut is not None:
        for sg in(-1,1):
            sw=w/2+.01;ang=rnd(.04,.16);E=W.S*sg*cos(ang)+W.N*sin(ang);n=np.cross(E,UP)*sg;O=W.at(m+sg*(w/2+.10),a-.03,.055);H=b-a+.06;tt=jit(shut,.08);C=O+E*sw/2+UP*H/2
            for f in((1,-1) if q==0 else (1,)): M.add([C+n*f*.018+E*x*sw/2+UP*y*H/2 for x,y in((-1,-1),(1,-1),(1,1),(-1,1))],n*f,[(0,0),(0,sw/1.3),(H/1.3,sw/1.3),(H/1.3,0)],PAINT,tt,QUAD)
            if q==0:
                M.add([C+E*sw/2*sx+UP*y*H/2+n*f*.018 for sx in(1,) for y,f in((-1,1),(-1,-1),(1,-1),(1,1))],E,[(0,0),(0,.03),(1,.03),(1,0)],PAINT,tt*.8,QUAD)
                for i in(1,2): p=O+E*sw*i/3+n*.0195;M.add([p-E*.006,p+E*.006,p+E*.006+UP*H,p-E*.006+UP*H],n,[(0,0)]*4,PLAIN,(.03,.03,.025),QUAD)
                for y in(.2,H-.2): beam(M,O+UP*y+n*.03+E*.02,O+E*(sw-.02)+UP*y+n*.03,.025,.11,PAINT,tt*1.1,UP,caps=False)
    if box_ and q==0: flowers(M,W.at(x0-.05,a-.21,.20),W.S,w+.1,W.N)
def flowers(M,O,S,L,N,col=(1.0,.09,.06)):
    """Wooden box with leaves and red or white blossoms."""
    lite();beam(M,O+UP*0,O+S*L,.2,.2,WOOD,jit(DARKLOG),UP);g=np.random.default_rng(int(rnd(0,9999)))
    for i in range(int(L/.13)):
        p=O+S*g.uniform(.03,L-.03)+N*g.uniform(-.05,.09)+UP*.09;a=g.uniform(0,6.28);d=S*cos(a)*.7+N*(sin(a)*.6+.35);h=g.uniform(.10,.24);w=unit(np.cross(d,UP))*g.uniform(.08,.13);tip=p+d*.13+UP*h;n=unit(UP*.7+N*.7);c=np.array([.055,.13,.03])*g.uniform(.7,1.6);F=np.array([[0,1,2],[0,2,1]]);M.add([p-w,p+w,tip],n,[(0,0)]*3,PLAIN,c,F,.15)
        if i%2==0:
            r=g.uniform(.035,.055);b=tip+N*.02+UP*.01;V=unit(np.cross(n,S));M.add([b+(S*cos(t)+V*sin(t))*r for t in(.2,1.45,2.7,3.95,5.2)],n,[(0,0)]*5,PLAIN,np.array(col)*g.uniform(.7,1.15),[[0,1,2],[0,2,3],[0,3,4]],.15)
def doorway(M,W,h,t,T,leafc,side=1,ang=2.72,step=True):
    m,w,a,b=h;x0,x1=m-w/2,m+w/2;D=2*t;q=q_[0]
    if q==2: face(M,W.at(x0,a,.03),W.S,UP,w,b-a,PLAIN,(.03,.026,.022),cell=9);return
    lite()
    for x,s in((x0,1),(x1,-1)): beam(M,W.at(x-s*.03,a-.05,-D/2),W.at(x-s*.03,b,-D/2),D+.10,.08,WOOD,jit(T,.06),W.S);beam(M,W.at(x-s*.10,a-.05,.05),W.at(x-s*.10,b+.05,.05),.06,.17,WOOD,jit(T,.06),W.S)
    beam(M,W.at(x0-.08,b+.03,-D/2),W.at(x1+.08,b+.03,-D/2),D+.1,.1,WOOD,jit(T,.06));beam(M,W.at(x0-.26,b+.13,.06),W.at(x1+.26,b+.13,.06),.12,.24,WOOD,jit(T,.06));beam(M,W.at(x0,a-.02,-D/2+.04),W.at(x1,a-.02,-D/2+.04),D+.24,.06,WOOD,(.8,.7,.6))
    X=x1 if side>0 else x0;w-=.04;H=b-a-.04;E=W.S*(side*-1)*cos(ang)+W.N*sin(ang);n=unit(np.cross(E,UP));O=W.at(X,a+.02,.07);C=O+E*w/2+UP*H/2;c=np.asarray(leafc)
    box(M,C,(w,H,.05),PAINT,c,R=np.c_[E,UP,n])
    if q: return
    for sd in(1,-1):
        for i in range(1,5): p=O+E*w*i/5+n*sd*.0262;M.add([p-E*.006,p+E*.006,p+E*.006+UP*H,p-E*.006+UP*H],n*sd,[(0,0)]*4,PLAIN,(.03,.028,.022),QUAD)
        for y in(.3,H/2,H-.3): beam(M,O+E*.03+UP*y+n*sd*.04,O+E*(w-.03)+UP*y+n*sd*.04,.03,.15,PAINT,c*1.12,UP);beam(M,O+E*.0+UP*(y+.0)+n*sd*.058,O+E*w*.6+UP*y+n*sd*.058,.008,.045,RUST,IRON,UP,caps=False)
        rod(M,[O+E*(w-.12)+UP*(H*.44+z)+n*sd*o for z,o in((0,.03),(.02,.085),(.18,.085),(.2,.03))],.012,RUST,(.9,.8,.6),6)
def pile(M,w=1.1,d=.36,h=1.1):
    """Stack of split firewood under a little lean-to."""
    q=q_[0];lite();T=(1.,.9,.8)
    if q==2: box(M,(0,h/2,0),(2*w,h,2*d),BARK,T);return
    for x in(-w,w): beam(M,(x,0,0),(x,h+.12,0),.09,2*d-.1,WOOD,jit(OAK),(0,0,1))
    box(M,(0,h/2-.02,-.02),(2*w-.1,h-.06,2*d-.06),BARK,(.35,.3,.26))
    if q: grid(M,Side((-w+.05,0,d),(1,0,0),2*w-.1),0,2*w-.1,.04,h,END,(.8,.7,.58),s=.2,moss=0)
    else:
        y=.13;k=0
        while y<h:
            x=-w+.16+(.10 if k%2 else 0)
            while x<w-.1:
                r=rnd(.11,.145);l=rnd(-.03,.07);a0=rnd(0,6);n=5 if rnd()<.5 else 6;kk=rnd(.55,1.) ;R=[(x+cos(a0+i/n*6.283)*r*(kk if i%n==0 else 1),y+sin(a0+i/n*6.283)*r*(kk if i%n==0 else 1)) for i in range(n)];c=jit((1.,.86,.68),.25);z=d+l
                M.add([(p[0],p[1],z) for p in R],(0,0,1),[(.5+(p[0]-x)/r*.42,.5+(p[1]-y)/r*.42) for p in R],END,c,[[0,i,i+1] for i in range(1,n-1)]);P=[(p[0],p[1],zz) for p in R for zz in(z,z-.16)];M.add(P,[(p[0]-x,p[1]-y,0) for p in R for _ in(0,1)],[(i//2*.1,i%2*.15) for i in range(2*n)],BARK,c*.6,[f for i in range(n) for j in[(i+1)%n] for f in([2*i,2*j,2*j+1],[2*i,2*j+1,2*i+1])]);x+=r*1.9
            y+=.225;k+=1
    slope(M,(-w-.15,h+.12,d+.18),(1,0,0),(0,.32,-1),2*w+.3,2*d+.3,.8);P=[(-w-.15,h+.10,d+.18),(w+.15,h+.10,d+.18),(w+.15,h+.33,-d-.1),(-w-.15,h+.33,-d-.1)];M.add(P,(0,-1,0),[(0,0),(1,0),(1,1),(0,1)],OLDP,BOARDC,QUAD)
def fireplace(M,top,w=.8,cw=.48):
    q=q_[0]
    if q==2: return
    M.use=1
    W=Side((-w,0,.38),(1,0,0),2*w)
    wall(M,W,0,1.32,[(w,.9,.14,.96)],RUBBLE,STONEC,cell=.6,moss=0)
    for O,S in(((w,0,.38),(0,0,-1)),((-w,0,-.38),(0,0,1))): grid(M,Side(O,S,.76),0,.76,0,1.32,RUBBLE,STONEC,moss=0)
    for P,n in(([(-.45,.14,-.25),(.45,.14,-.25),(.45,.96,-.25),(-.45,.96,-.25)],(0,0,1)),([(-.45,.14,.38),(-.45,.14,-.25),(-.45,.96,-.25),(-.45,.96,.38)],(1,0,0)),([(.45,.14,-.25),(.45,.14,.38),(.45,.96,.38),(.45,.96,-.25)],(-1,0,0)),([(-.45,.14,.38),(.45,.14,.38),(.45,.14,-.25),(-.45,.14,-.25)],(0,1,0))): M.add(P,n,[(0,0),(.4,0),(.4,.4),(0,.4)],RUBBLE,(.22,.18,.16),QUAD)
    lite();beam(M,(-w-.1,1.40,.12),(w+.1,1.40,.12),.66,.16,WOOD,OAK);slab(M,(0,.05,.64),(1.7,.1,.6),0,ROCK,STONE)
    if q==0:
        for i in range(4): a=i*1.5;rod(M,[(cos(a)*.26,.18,.02+sin(a)*.14),(-cos(a)*.1,.30,.02-sin(a)*.05)],.045,BARK,(.4,.32,.28),7)
        M.use=3
        for x,z,h in((-.12,.04,.26),(.03,.0,.40),(.15,.05,.24)): rod(M,[(x,.2,z),(x,.2+h*.4,z),(x+.02,.2+h,z)],[.05,.07,.008],GLASS,(1.7,.9,.3),6,False)
        M.use=1
        for x,h in((-.55,.2),(.5,.16),(.62,.11)): rod(M,[(x,1.48,.2),(x,1.48+h,.2)],[.05,.035],RUST,(1.1,.8,.5) if x<0 else (.7,.8,.9),8)
    M.use=0
def floor(M,F,tint,step=1.4,s=1.7):
    if q_[0]==2: return
    u0,v0,u1,v1,y=F['u0'],F['v0'],F['u1'],F['v1'],F['y'];a=max(1,round((u1-u0)/step)) if q_[0]==0 else 1;b=max(1,round((v1-v0)/step)) if q_[0]==0 else 1;P=[(u0+(u1-u0)*i/a,y,v0+(v1-v0)*j/b) for j in range(b+1) for i in range(a+1)];w=a+1;al=(u1-u0)>=(v1-v0)
    M.add(P,UP,[(p[2]/s,p[0]/s) if al else (p[0]/s,p[2]/s) for p in P],OLDP,np.array([np.array(tint)*(.85+.3*noise3(np.array([p])*.8,9)[0]) for p in P]),[f for j in range(b) for i in range(a) for k in[j*w+i] for f in([k,k+1,k+w+1],[k,k+w+1,k+w])])
def deck(M,F,tint=(1.3,1.18,1.05),front=()):
    """Porch floor: boards run outwards, joist ends and stone piers below."""
    u0,v0,u1,v1,y=F['u0'],F['v0'],F['u1'],F['v1'],F['y'];q=q_[0]
    if q==2: box2(M,(u0,0,v0),(u1,y,v1),OLDP,tint);return
    n=5 if q==0 else 1;m=2 if q==0 else 1;P=[(u0+(u1-u0)*i/n,y,v0+(v1-v0)*j/m) for j in range(m+1) for i in range(n+1)];w=n+1;M.add(P,UP,[(p[0]/1.7,p[2]/1.7) for p in P],OLDP,shade(P,tint,.0),[f for j in range(m) for i in range(n) for k in[j*w+i] for f in([k,k+1,k+w+1],[k,k+w+1,k+w])])
    lite()
    for a,b in(((u0,y-.09,v1),(u1,y-.09,v1)),((u0,y-.09,v0),(u0,y-.09,v1)),((u1,y-.09,v0),(u1,y-.09,v1))): beam(M,a,b,.07,.19,WOOD,jit(OAK,.1))
    for O,S,L in(((u0+.05,0,v1-.12),(1,0,0),u1-u0-.1),((u0+.05,0,v0),(0,0,1),v1-v0-.12),((u1-.05,0,v1-.12),(0,0,-1),v1-v0-.12)): grid(M,Side(O,S,L),0,L,-.25,y-.15,RUBBLE,np.array(STONEC)*.85,moss=.7,foot=.3)
def box2(M,a,b,layer,tint): a=np.array(a,float);b=np.array(b,float);lite();box(M,(a+b)/2,b-a,layer,tint)
def railing(M,a,b,y,h=.92,kind='x',tint=OAK):
    a=np.array([a[0],y,a[1]],float);b=np.array([b[0],y,b[1]],float);L=np.linalg.norm(b-a);X=(b-a)/L;q=q_[0]
    if q==2: return
    lite();beam(M,a+UP*h,b+UP*h,.11,.07,WOOD,jit(tint));beam(M,a+UP*.12,b+UP*.12,.07,.08,WOOD,jit(tint),caps=False);N=np.cross(X,UP)
    if q: return
    if kind=='x':
        n=max(1,round(L/1.25))
        for i in range(n):
            p,r=a+X*L*i/n,a+X*L*(i+1)/n;log(M,p+UP*.14,r+UP*(h-.04),.032,UP,jit(tint),(0,0),n=5);log(M,p+UP*(h-.04)+N*.02,r+UP*.14+N*.02,.032,UP,jit(tint),(0,0),n=5)
            if i: beam(M,p,p+UP*h,.08,.08,WOOD,jit(tint),N,caps=False)
    else:   # cut boards with a waist, as on alpine balconies
        n=max(2,round(L/.29))
        for i in range(n):
            c=a+X*L*(i+.5)/n;w=[.118,.07,.118];Y=[.14,h*.55,h-.03];T=jit(tint,.12)
            for f in(1,-1): P=[c+X*s*w[j]+UP*Y[j]+N*f*.012 for j in range(3) for s in(-1,1)];M.add(P,N*f,[(p@UP/1.15,(p@X)/1.15) for p in P],WOOD,T,[[0,1,3],[0,3,2],[2,3,5],[2,5,4]])
def post(M,u,v,y0,y1,round_=True,brace=(1,0),tint=OAK,pier=True):
    q=q_[0];lite()
    if q==2: beam(M,(u,y0,v),(u,y1,v),.2,.2,WOOD,tint,(0,0,1),caps=False);return
    if round_: log(M,(u,y0,v),(u,y1,v),.115,(0,0,1),jit(tint),(0,0),n=7)
    else: beam(M,(u,y0,v),(u,y1,v),.2,.2,WOOD,jit(tint),(0,0,1),caps=False)
    for s in(-1,1):
        if q==0 and brace and (brace[0] if s<0 else brace[-1]): beam(M,(u,y1-.62,v),(u+s*.55,y1-.05,v),.09,.12,WOOD,jit(tint),(0,0,1),caps=False)
def steps(M,u,v,y,w,n=2,d=.36):
    if q_[0]==2: return
    lite()
    for i in range(1,n+1): h=y*(n+1-i)/(n+1);slab(M,(u+rnd(-.04,.04),h,v+d*(i-.45)),(w*rnd(1.0,1.12),h+.15,d*1.75),0,ROCK,jit((1.02,1.,.94)))
def wheel(M,P):
    q=q_[0];R,w=P['wheel']['R'],P['wheel']['w'];n=[18,10,8][q];lite();T=(.82,.70,.56)
    for x in(-w/2+.05,w/2-.05):
        for i in range(n):
            a,b=i/n*2*pi,(i+1)/n*2*pi;p=np.array([x,sin(a)*(R-.22),cos(a)*(R-.22)]);r=np.array([x,sin(b)*(R-.22),cos(b)*(R-.22)])
            if q==2: d=np.array([1. if x>0 else -1,0,0]);M.add([p*[1,.93,.93],r*[1,.93,.93],r*[1,1.08,1.08],p*[1,1.08,1.08]],d,[(0,0),(1,0),(1,.2),(0,.2)],WOOD,T,np.r_[QUAD,QUAD[:,::-1]])
            else: beam(M,p,r,.09,.3,WOOD,jit(T,.14),p,caps=False)
        for i in range(4 if q else 8): a=i/(4 if q else 8)*2*pi+.1;beam(M,(x,sin(a)*.12,cos(a)*.12),(x,sin(a)*(R-.3),cos(a)*(R-.3)),.10,.14,WOOD,jit((.95,.8,.66)),(1,0,0),caps=False) if q<2 else 0
    for i in range(n):
        a=i/n*2*pi;d=np.array([0,sin(a),cos(a)]);t=np.array([0,cos(a),-sin(a)]);p=d*(R-.42);e=d*(R+.02)+t*.18;F=QUAD if q==2 else np.r_[QUAD,QUAD[:,::-1]];X=np.array([w/2-.03,0,0]);M.add([p-X,p+X,e+X,e-X],t if q<2 else d,[(0,0),(w/1.15,0),(w/1.15,.4),(0,.4)],WOOD,jit((.62,.60,.42),.2),F)
    if q<2: rod(M,[(-w/2-1.15,0,0),(w/2+.42,0,0)],.14,WOOD,(.9,.76,.62),12)
def weeds(M,P,n=20):
    """Grass, ferns and stones that grow along the walls: the house stands in the ground, not on it."""
    if q_[0]: return
    lite();r=P['rooms'][0]
    for i in range(n):
        s=i%4;x,z=(rnd(r['u0'],r['u1']),r['v0']-.38) if s==0 else (rnd(r['u0'],r['u1']),max(f['v1'] for f in P['floors'])+.22) if s==1 else (r['u0']-.4,rnd(r['v0'],r['v1'])) if s==2 else (r['u1']+.4,rnd(r['v0'],r['v1']))
        if abs(x-P['door'][0])<1.2 and z>r['v1']: continue
        if i%5==4: boulder(M,(x,.02,z),(rnd(.2,.45),rnd(.15,.3),rnd(.2,.4)),n=2)
        else: tuft(M,(x,0,z),.16,rnd(.18,.42),5,(.06,.11,.025),(.19,.27,.07),.25,.013)
def lamp_(M,c,s=1.):
    if q_[0]: return
    lite();lantern(M,c,s)
def things(M,C,P,skip=()):
    q=q_[0]
    for i,(k,u,v,a,*y) in enumerate(P['things']):
        y=y[0] if y and y[0] is not None else base(P,u,v);inroom=any(r['u0']<u<r['u1'] and r['v0']<v<r['v1'] for r in P['rooms']);seed('alp',i,k)
        if q==2 and k!='woodpile' or q==1 and (inroom and k!='hearth' or k in('firepit','lamp','bench','block','sacks')): continue
        M.push(u,y,v,a);lite()
        if k=='hearth': fireplace(M,0)
        elif k=='woodpile': pile(M)
        elif k=='line': C.push(u,y,v,a);line(C,M);C.pop()
        elif k=='cart': farmcart(M)
        elif k=='sacks' and q==0:
            Q[0]=0;[(M.push(x,y_,z,b),cushion(M,(0,0,0),(.62,h,.42),jit((1.,.86,.62),.12),puff=.4,n=4),M.pop()) for x,y_,z,b,h in((-.26,.14,.02,.2,.27),(.30,.14,-.03,1.4,.27),(.02,.38,0,-.3,.25))];lite()
        elif k=='shelf': shelf(M);books(M)
        else: KIT[k](M)
        M.pop()
def books(M):
    if q_[0]: return
    for y in(.135,.565,.995,1.415):
        x=-.52
        while x<.45:
            t=rnd(.07,.14);h=rnd(.18,.28)
            if rnd()<.42: box(M,(x+t/2,y+h/2,.02),(t-.006,h,.2),CLOTH,jit([(.45,.15,.1),(.2,.3,.25),(.25,.25,.4),(.6,.45,.25)][int(rnd(0,4))],.3))
            x+=t+(rnd(.0,.14) if rnd()<.4 else 0)
def picture(M,I,x,y,w=.5,h=.36):
    lite();c=I.at(x,y,.03);[beam(M,I.at(x-w/2,y+s*h/2,.03),I.at(x+w/2,y+s*h/2,.03),.03,.045,WOOD,OAK) for s in(-1,1)];[beam(M,I.at(x+s*w/2,y-h/2,.03),I.at(x+s*w/2,y+h/2,.03),.03,.045,WOOD,OAK,I.S) for s in(-1,1)];Z=[(-1,-1,(.10,.17,.05)),(1,-1,(.12,.20,.06)),(1,-.1,(.2,.3,.16)),(-1,-.2,(.16,.25,.12)),(1,1,(.35,.5,.7)),(-1,1,(.45,.6,.78))];M.add([I.at(x+a*w/2,y+b*h/2,.025) for a,b,_ in Z],I.N,[(0,0)]*6,PLAIN,np.array([t for *_,t in Z]),[[0,1,2],[0,2,3],[3,2,4],[3,4,5]]);M.add([I.at(x+a*w/2,y+b*h/2,.027) for a,b in((-.7,-.15),(-.1,.62),(.15,.3),(.3,.5),(.8,-.1))],I.N,[(0,0)]*5,PLAIN,(.62,.66,.70),[[0,1,2],[0,2,4],[2,3,4]])
# ---- the three houses
def cabin(M,G,C,P):
    q=q_[0];R,PR,EN=P['roofs'];S0=dict(shut=(.30,.50,.40),curtain=(1.25,.42,.28))
    seed('cabin','base');plinth(M,-4.15,-3.15,4.15,3.15,.34);seed('cabin','log');logwalls(M,P,.36,.262,.158,HONEYLOG,hi=.12)
    top=lambda v:R['ridge']-.10-(R['ridge']-R['eave'])/3.9*abs(v)
    for w in P['walls'][:4]:
        O,I,H,HI,t=sides(w,0,0);seed('cabin','open',*O.O)
        for h in H: doorway(M,O,h,t,(.95,.78,.60),(.34,.52,.42),1) if h[3]-h[2]>1.9 and h[2]<.6 else window(M,G,O,h,t,(1.05,.86,.66),**S0)
        if abs(O.N[0])>.5:
            m=O.L/2;f=lambda x:top(x-m);hole=[(m,.9,3.75,4.55)];gable(M,O,3.18,f,OLDP,BOARDC,hole,-.02);window(M,G,Side(O.at(0,0,-.02),O.S,O.L),hole[0],.05,(1.05,.86,.66),(.30,.50,.40),inside=False)
            if q==0: gable(M,I,3.0,lambda x:top(x-I.L/2),OLDP,BOARDC,[(I.L/2,.9,3.75,4.55)],-.04)
            if q<2: lite();beam(M,O.at(-.1,3.20,.02),O.at(O.L+.1,3.20,.02),.16,.16,WOOD,jit(DARKLOG))
            if q==0:
                for y,x in((R['ridge']-.33,m),(3.42,.12),(3.42,O.L-.12),(4.55,m-1.5),(4.55,m+1.5)): p=O.at(x,y,-.1);log(M,p,p+O.N*(.80+rnd(0,.06)),.12,UP,jit(DARKLOG),(0,1),n=7)
    if q<2:
        lite()
        for v in(-3.,3.): log(M,(-4.3,3.27,v),(4.3,3.27,v),.13,UP,DARKLOG,(1,1),n=7)
        if q==0:
            for u in(-1.6,1.5): log(M,(u,3.12,-3.),(u,3.12,3.),.11,UP,DARKLOG,(0,0),n=7);beam(M,(u,3.15,0),(u,R['ridge']-.3,0),.13,.13,WOOD,OAK,(0,0,1),caps=False)
    seed('cabin','roof');gableroof(M,R,.65)
    seed('cabin','porch');F=P['floors'][1];deck(M,F);floor(M,P['floors'][0],(1.55,1.22,.92))
    v,e=5.12,PR['eave'];sl=(PR['ridge']-e)/(PR['v1']-PR['v0']);D=unit((0,PR['ridge']-e,PR['v0']-PR['v1']));Hs=hypot(PR['ridge']-e,PR['v1']-PR['v0']);E=np.array([PR['u0'],e,PR['v1']]);Ls=PR['u1']-PR['u0'];slope(M,E,(1,0,0),D,Ls,Hs,.6,lift=.028)
    yb=e+(PR['v1']-v)*sl-.20
    if q<2:
        lite();N=np.array([0,-D[2],D[1]]);M.add([E-N*.03,E+[Ls,0,0]-N*.03,E+[Ls,0,0]+D*Hs-N*.03,E+D*Hs-N*.03],-N,[(0,0),(0,Ls/1.7),(Hs/1.7,Ls/1.7),(Hs/1.7,0)],OLDP,(1.,.84,.68),QUAD);log(M,(-4.55,yb-.02,v),(4.55,yb-.02,v),.12,UP,DARKLOG,(1,1),n=7);beam(M,E-N*.05,E+[Ls,0,0]-N*.05,.04,.14,WOOD,DARKLOG,N)
        for x in(-.02,Ls+.02): beam(M,E+[x,0,0]-N*.06,E+[x,0,0]+D*Hs-N*.06,.05,.22,WOOD,DARKLOG,N)
        if q==0: [beam(M,E+[x,0,0]-N*.1+D*.05,E+[x,0,0]-N*.1+D*Hs,.09,.13,WOOD,jit(DARKLOG),N) for x in np.arange(.4,Ls,.95)]
    for u in(-3.9,-2.75,.2,2.05,3.9): post(M,u,v,.4,yb,True,(u>-3.8 and u!=.2,u<3.8 and u!=-2.75),HONEYLOG)
    [railing(M,a,b,.4) for a,b in(((.2,v),(2.05,v)),((2.05,v),(3.9,v)),((-3.9,v),(-2.75,v)),((3.9,v),(3.9,3.2)),((-3.9,v),(-3.9,3.2)))]
    steps(M,-1.25,5.3,.4,1.7,1)
    # little gable over the way in
    seed('cabin','entry');u0,v0,u1,v1,e2,r2=(EN[k] for k in('u0','v0','u1','v1','eave','ridge'));m=(u0+u1)/2
    if q<2:
        gableroof(M,EN,.4,(.05,.2),rafters=0,sag=0,ends=(0,1));W=Side((u0+.25,0,v1-.28),(1,0,0),u1-u0-.5);k=(r2-e2)/((u1-u0)/2);gable(M,W,e2+.08,lambda x:r2-.10-k*abs(x-W.L/2),OLDP,np.array(BOARDC)*1.35);lite();beam(M,(u0+.1,e2+.06,v1-.22),(u1-.1,e2+.06,v1-.22),.16,.18,WOOD,DARKLOG)
        for u in(-2.75,.2): beam(M,(u,yb,v),(u,yb+.02,v1-.15),.13,.15,WOOD,DARKLOG)
        lamp_(M,(m,2.42,v1-.45),1.25)
    else: gableroof(M,EN,.4,ridge=False)
    seed('cabin','chim');chimney(M,3.5,-.6,.46,.36,1.8 if q<2 else 5,6.75)
    if q==0:
        lamp_(M,(0,2.2,0),1.2);lite();rod(M,[(0,2.45,0),(0,3.1,0)],.007,RUST,IRON,3,False);I=Side((-3.8,0,2.85),(0,0,-1),5.7);O,I,*_=sides(P['walls'][1],0,0);picture(M,I,.85,2.0);picture(M,sides(P['walls'][3],0,0)[1],.9,2.05,.42,.5)
def lodge(M,G,C,P):
    q=q_[0];R=P['roofs'][0];S0=dict(shut=(.46,.10,.065),curtain=(1.5,1.4,1.2));T=(1.25,1.05,.84)
    seed('lodge','base');plinth(M,-4.75,-4.65,4.75,3.55,.46,.18);seed('lodge','log');logwalls(M,P,.48,.325,.166,DARKLOG,.155,.26,hi=.0)
    k=(R['ridge']-R['eave'])/5.95;top=lambda u:R['ridge']-.10-k*abs(u)
    for w in P['walls'][:4]:
        O,I,H,HI,t=sides(w,0,-.55);seed('lodge','open',*O.O)
        for h in H: doorway(M,O,h,t,T,(.44,.11,.07),1) if h[2]<.6 else window(M,G,O,h,t,T,box_=O.N[2]>.5,**S0)
        if abs(O.N[2])>.5:
            m=O.L/2;fr=O.N[2]>0;hole=[(m,1.1,4.05 if not fr else 3.62,5.75)]+([(m-2.35,.9,4.45,5.45),(m+2.35,.9,4.45,5.45)] if fr else []);y0=4.36
            low=[h for h in hole if h[2]<y0];gable(M,O,y0,lambda x:top(x-m),OLDP,np.array(BOARDC)*(.92,.82,.74),[(h[0],h[1],max(y0,h[2]),h[3]) for h in hole],.02)
            if q==0: gable(M,I,y0,lambda x:top(x-I.L/2),OLDP,BOARDC,[(h[0]-t*2,h[1],max(y0,h[2]),h[3]) for h in hole],.0)
            for h in hole: window(M,G,O,(h[0],h[1],max(y0,h[2]),h[3]),.12,T,(.46,.10,.065) if fr else None,inside=False,box_=h[1]<1)
            if q<2: lite();beam(M,O.at(-.05,y0,.03),O.at(O.L+.05,y0,.03),.2,.22,WOOD,jit(DARKLOG))
            if q==0:
                for x in(m,m-2.5,m+2.5,.1,O.L-.1): y=top(x-m)-.24;p=O.at(x,y,-.1);z=1.95 if fr else .72;beam(M,p,p+O.N*z,.2,.26,WOOD,jit(DARKLOG));beam(M,O.at(x,y-.75,.05),p+O.N*.72-UP*.08,.12,.14,WOOD,jit(DARKLOG),O.S,caps=False)
    if q==0:
        lite()
        for v in(-2.6,1.6): beam(M,(-4.6,4.3,v),(4.6,4.3,v),.2,.24,WOOD,DARKLOG);beam(M,(0,4.3,v),(0,R['ridge']-.3,v),.18,.18,WOOD,DARKLOG,(0,0,1),caps=False);[beam(M,(s*2.6,4.3,v),(0,6.2,v),.14,.16,WOOD,OAK,(0,0,1),caps=False) for s in(-1,1)]
    seed('lodge','roof');gableroof(M,R,.6,(.06,.32),rafters=1.4,seg=.72,row=.6)
    seed('lodge','porch');deck(M,P['floors'][1]);floor(M,P['floors'][0],(1.5,1.12,.80));yb=3.35;v1=4.75
    # balcony on joists and posts
    if q<2:
        lite();P_=[(-4.7,yb,3.5),(4.7,yb,3.5),(4.7,yb,v1),(-4.7,yb,v1)];M.add(P_,UP,[(p[0]/1.7,p[2]/1.7) for p in P_],OLDP,BOARDC,QUAD);M.add([np.array(p)-UP*.07 for p in P_],-UP,[(p[0]/1.7,p[2]/1.7) for p in P_],OLDP,(1.,.85,.7),QUAD)
        beam(M,(-4.75,yb-.10,v1),(4.75,yb-.10,v1),.10,.26,WOOD,DARKLOG);[beam(M,(u,yb-.19,3.5),(u,yb-.19,v1+.28),.16,.22,WOOD,jit(DARKLOG)) for u in np.linspace(-4.6,4.6,9 if q==0 else 5)]
    else: box2(M,(-4.7,yb-.2,3.5),(4.7,yb+.75,v1),WOOD,DARKLOG)
    railing(M,(-4.65,v1),(4.65,v1),yb,.95,'cut',T);railing(M,(-4.65,v1),(-4.65,3.6),yb,.95,'cut',T);railing(M,(4.65,v1),(4.65,3.6),yb,.95,'cut',T)
    if q==0: [flowers(M,np.array([u,yb+.72,v1+.16]),np.array([1.,0,0]),1.9,np.array([0,0,1.]),c) for u,c in((-4.3,(1.,.09,.06)),(-2.05,(.95,.9,.85)),(.2,(1.,.09,.06)),(2.4,(.95,.9,.85)))]
    for u in(-4.6,-1.35,1.35,4.6): post(M,u,v1-.05,.5,yb-.28,False,(u>-4.5,u<4.5),DARKLOG)
    [railing(M,a,b,.5,.92,'cut',T) for a,b in(((-4.8,6.1),(-1.2,6.1)),((1.2,6.1),(4.8,6.1)),((-4.8,6.1),(-4.8,3.6)),((4.8,6.1),(4.8,3.6)))]
    if q<2: lite();[beam(M,(u,.5,6.1),(u,1.55,6.1),.16,.16,WOOD,DARKLOG,(0,0,1)) for u in(-4.8,-1.2,1.2,4.8)]
    steps(M,0,6.2,.5,2.1,2);[lamp_(M,(u,2.45,4.35),1.25) for u in(-1.35,1.35)] if q<2 else 0
    seed('lodge','chim');chimney(M,3.98,-1.6,.55,.42,1.8 if q<2 else 5,8.25)
    if q==0: lamp_(M,(0,2.6,-.5),1.6);lite();rod(M,[(0,3.0,-.5),(0,4.2,-.5)],.008,RUST,IRON,3,False);I=sides(P['walls'][1],0,-.55)[1];picture(M,I,.95,2.4,.6,.44);picture(M,sides(P['walls'][2],0,-.55)[1],4.3,2.1)
def mill(M,G,C,W_,P):
    q=q_[0];R=P['roofs'][0];U=P['upper'];S0=dict(shut=(.22,.30,.36),curtain=(1.3,1.2,.9));T=(.92,.76,.60);cu=-.3
    # field stone, thicker at the foot
    for i,w in enumerate(P['walls'][:4]):
        O,I,H,HI,t=sides(w,cu,0);seed('mill','stone',i);wall(M,O,-.4 if O.N[0]<.5 else -2.2,3.2,[h for h in H] if q<2 else [],RUBBLE,STONEC,cell=.85,moss=.8,foot=1.0)
        if q<2: wall(M,I,.5,3.2,HI,LIME,(1.75,1.42,1.02),cell=1.5,moss=0)
        for h in H:
            if h[2]<.6: doorway(M,O,h,t,T,(.24,.33,.38),1)
            else: window(M,G,O,h,t,T,**S0);(lite(),beam(M,O.at(h[0]-h[1]/2-.32,h[3]+.20,.04),O.at(h[0]+h[1]/2+.32,h[3]+.20,.04),.14,.22,WOOD,jit(OAK))) if q==0 else 0
    if q<2:
        seed('mill','quoin');[quoin(M,u,v,su,sv,-.1,3.0) for u,su in((-4.22,-1),(3.62,1)) for v,sv in((-3.22,-1),(3.22,1))]
        for O,S,L in(((-4.34,0,3.34),(1,0,0),7.9),((3.56,0,-3.34),(-1,0,0),7.9),((-4.34,0,-3.34),(0,0,1),6.68)):
            W=Side(O,S,L);cuts=[(0,L)] if W.N[2]<.5 else [(0,1.05),(3.1,L)]
            for a,b in cuts: grid(M,W,a,b,-.35,.42,RUBBLE,STONEC,moss=.9,tilt=.04,foot=.5);P_=[W.at(a,.42,-.04),W.at(b,.42,-.04),W.at(b,.52,-.14),W.at(a,.52,-.14)];M.add(P_,UP+W.N,[(a/2,0),(b/2,0),(b/2,.08),(a/2,.08)],RUBBLE,shade(P_,STONEC,.9),QUAD)
    # timber frame with lime plaster, reaching out over the stone
    k=(R['ridge']-R['eave'])/4.25;top=lambda v:R['ridge']-.10-k*abs(v);y0,y1=3.2,5.42;u0,v0,u1,v1=U['u0'],U['v0'],U['u1'],U['v1'];seed('mill','frame')
    if q<2:
        lite();P_=[(u0,y0,v0),(u1,y0,v0),(u1,y0,v1),(u0,y0,v1)];M.add(P_,-UP,[(p[2]/1.7,p[0]/1.7) for p in P_],OLDP,(1.2,1.,.8),QUAD)
        for u in np.linspace(u0+.12,u1-.12,9 if q==0 else 4): beam(M,(u,y0-.08,v0-.02),(u,y0-.08,v1+.02),.16,.17,WOOD,jit(OAK))
    for O,S,L,ga in(((u0,0,v1),(1,0,0),u1-u0,0),((u1,0,v0),(-1,0,0),u1-u0,0),((u0,0,v0),(0,0,1),v1-v0,1),((u1,0,v1),(0,0,-1),v1-v0,1)):
        W=Side(O,S,L);fr=W.N[2]>.5;hs=[(1.55,.95,4.05,5.0),(5.2,.95,4.05,5.0)] if fr else [(L/2,.95,4.05,5.0)] if not ga or W.N[0]<0 else [];wall(M,W,y0,y1,hs if q<2 else [],LIME,LIMEC,cell=1.1,moss=0)
        for h in hs: window(M,G,W,h,.08,T,S0['shut'],box_=fr or ga,inside=False)
        if ga:
            hg=[(L/2,.8,6.35,7.05)];gable(M,W,y1,lambda x:top(x-L/2),OLDP,BOARDC,hg if q<2 else [],.03);window(M,G,W,hg[0],.06,T,None,inside=False)
        if q==2: continue
        lite();B=lambda a,b,w=.2,d=.03:beam(M,W.at(*a,d),W.at(*b,d),.16,w,WOOD,jit((.78,.62,.48),.1),W.S if abs(b[1]-a[1])>abs(b[0]-a[0]) else UP,caps=False)
        B((-.03,y0+.12),(L+.03,y0+.12),.25,.05);B((-.03,y1-.03),(L+.03,y1-.03),.24,.05);X=sorted({.1,L-.1,*[h[0]+s*(h[1]/2+.12) for h in hs for s in(-1,1)],*([L/2] if not hs else [])});ext=[]
        for x in X: B((x,y0+.2),(x,y1-.1))
        if q==0:
            for a,b in zip(X,X[1:]):
                in_=[h for h in hs if a<h[0]<b]
                if in_: h=in_[0];B((a,h[2]-.10),(b,h[2]-.10),.16);B((a,h[3]+.10),(b,h[3]+.10),.16);B(((a+b)/2,y0+.2),((a+b)/2,h[2]-.15),.14)
                elif b-a>.75: B((a+.05,y0+.25),(b-.05,y1-.15),.17,.02) if a<L/2 else B((b-.05,y0+.25),(a+.05,y1-.15),.17,.02);B((a,(y0+y1)/2+.05),(b,(y0+y1)/2+.05),.15,.025)
            if ga:
                for x in(L/2,.12,L-.12): y=top(x-L/2)-.22;p=W.at(x,y,-.1);log(M,p,p+W.N*(.9 if W.N[0]<0 else .62),.12,UP,jit(OAK),(0,1),n=7)
    seed('mill','roof');gableroof(M,R,.75,(.05,.28),rafters=.95,sag=.09)
    floor(M,P['floors'][0],(1.35,1.1,.86))
    if q<2:
        lite();steps(M,-2.2,3.25,.5,1.8,2)
        if q==0: [beam(M,(u,3.08,-3),(u,3.08,3),.2,.22,WOOD,jit(OAK)) for u in(-2.9,-1.1,.7,2.5)]
        # sack hoist: beam, wheel and rope under a small gable
        beam(M,(-.3,5.95,2.4),(-.3,5.95,4.95),.18,.2,WOOD,OAK);rod(M,[(-.3,5.85,4.8),(-.3,3.3,4.8)],.014,CLOTH,(.9,.75,.5),4);M.push(-.3,3.0,4.8);Q[0]=0 if q==0 else 1;cushion(M,(0,0,0),(.42,.62,.42),(1,.85,.6),puff=.45,n=4);lite();M.pop();lamp_(M,(-1.35,2.75,3.55),1.2);beam(M,(-1.35,3.05,3.2),(-1.35,3.05,3.62),.05,.06,WOOD,OAK)
    seed('mill','chim');chimney(M,2.84,-1.9,.38,.46,1.8 if q<2 else 5.4,9.15)
    seed('mill','work');lite();millwork(M,P) if q<2 else farwork(M,P)
    seed('mill','wheel');wheel(W_,P)
    if q==0: lamp_(M,(-1.6,2.1,.2),1.15);lite();rod(M,[(-1.6,2.35,.2),(-1.6,3.,.2)],.007,RUST,IRON,3,False);picture(M,sides(P['walls'][2],cu,0)[1],1.0,2.0)
def farwork(M,P):
    W=P['wheel'];u,v,y,R,w=W['u'],W['v'],W['y'],W['R'],W['w'];yt=y+R+.36;beam(M,(u,yt+.2,v-7.2),(u,yt+.2,v-.15),.9,.4,WOOD,OLD,caps=False);[beam(M,(u+s*.6,-2,z),(u+s*.4,yt,z),.16,.16,WOOD,OLD,(0,0,1),caps=False) for z in(v-3.2,v-7.) for s in(-1,1)]
def make(id,P,q):
    q_[0]=Q[0]=q;M,G,C,W=Mesh(),Mesh(),Mesh(),Mesh();seed(id,'yard');lite();yard(M,P) if q==0 else 0;seed(id,'weeds');weeds(M,P,6 if id=='lodge' else 20)
    mill(M,G,C,W,P) if id=='mill' else globals()[id](M,G,C,P);things(M,C,P);seed(id,'flag');lite();flag(M,C,P);Q[0]=q
    return dict(solid=M.out(),glass=G.out(),cloth=C.out(),wheel=W.out())
