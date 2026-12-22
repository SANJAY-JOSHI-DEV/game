"""Where the sewn lines run. Points are found on the unwrinkled garment, so lines follow every fold of the finished one."""
import numpy as np
from surf import Skin,unit
D2=np.pi/180
def on(sk,L,c=(0,0)):
    o=[]
    for (d0,y0),(d1,y1) in zip(L[:-1],L[1:]):
        n=max(2,int(max(abs(d1-d0)/6,abs(y1-y0)/.02)))
        for t in np.linspace(0,1,n,endpoint=False): o.append(sk.around((d0+(d1-d0)*t)*D2,y0+(y1-y0)*t,c)[0])
    o.append(sk.around(L[-1][0]*D2,L[-1][1],c)[0]);return np.array([p for p in o if p is not None])
def inside(sk,D,L,sg):
    """Leg lines: angle around the leg axis (0 front, + outwards), height."""
    o=[]
    for (d0,y0),(d1,y1) in zip(L[:-1],L[1:]):
        n=max(2,int(max(abs(d1-d0)/10,abs(y1-y0)/.02)))
        for t in np.linspace(0,1,n+1):
            y=y0+(y1-y0)*t;c=D.legaxis(np.array(y),np.array(1.*sg));a=(d0+(d1-d0)*t)*D2*sg;p,_=sk.ray(np.array([c[0],y,c[2]]),np.array([np.sin(a),0,np.cos(a)]))
            if p is not None: o.append(p)
    return np.array(o)
def ring(sk,D,t,sg,a0=0,a1=360):
    m=np.array([sg,1,1]);a=D.sh*m;b=D.el*m;w=D.wr*m;c=a+(b-a)*t if t<1 else b+(w-b)*(t-1);x=unit(b-a);u=unit(np.cross(x,[0,1.,0]));v=np.cross(x,u);o=[]
    for q in np.linspace(a0,a1,40)*D2:
        p,_=sk.ray(c,u*np.cos(q)+v*np.sin(q))
        if p is not None and np.linalg.norm(p-c)<.16: o.append(p)
    return np.array(o)
def along(sk,D,t0,t1,q,sg):
    m=np.array([sg,1,1]);a=D.sh*m;b=D.el*m;x=unit(b-a);u=unit(np.cross(x,[0,1.,0]));v=np.cross(x,u);d=u*np.cos(q*D2)+v*np.sin(q*D2);o=[]
    for t in np.linspace(t0,t1,16):
        p,_=sk.ray(a+(b-a)*t,d)
        if p is not None and np.linalg.norm(p-a-(b-a)*t)<.16: o.append(p)
    return np.array(o)
def jacket(D,g,male):
    s=Skin([(g['P0'],g['fs'][-1],g['W'])]);k=D.k;y=D.sh[1];hem=g['P0'][:,1].min();L=[];z=[]
    for sg in(1,-1):
        L+=[ring(s,D,.04,sg),ring(s,D,.66,sg),along(s,D,.04,1.05,100 if sg>0 else 80,sg),along(s,D,.04,1.05,250 if sg>0 else 290,sg)]
        q=lambda P: on(s,[(a*sg,b) for a,b in P])
        L+=[q([(22,y-.055*k),(66,y-.075*k)]),q([(52,y-.07*k),(50,(y+hem)/2),(46,hem+.05)]),q([(93,y-.16*k),(93,hem+.05)]),q([(180,y-.045*k),(120,y-.065*k)]),q([(142,y-.06*k),(150,hem+.05)])]
        z+=([q([(29,y-.105*k),(45,y-.185*k)]),q([(38,hem+.175*k),(46,hem+.060*k)])] if male else [q([(34,y-.085*k),(49,y-.150*k)])])
    return [x for x in L if len(x)>2],[x for x in z if len(x)>2]
def pants(D,g,male):
    s=Skin([(g['P0'],g['fs'][-1],g['W'])]);k=D.k;w=g['P0'][:,1].max();h=D.hipj[1];kn=D.kn[1];L=[];F=[]
    for sg in(1,-1):
        q=lambda P: inside(s,D,P,sg)
        L+=[q([(92,w-.03),(92,kn),(92,g['P0'][:,1].min()+.02)]),q([(-92,h-.13*k),(-92,kn),(-92,g['P0'][:,1].min()+.02)]),q([(-80,kn+.125*k),(88,kn+.125*k)]),q([(-80,kn-.115*k),(88,kn-.115*k)]),q([(48,w-.035),(88,h-.06*k)]),q([(38,h-.10*k),(30,kn+.13*k)]),q([(150,w-.05),(200,w-.07)]),q([(34,kn-.12*k),(26,g['P0'][:,1].min()+.05)])]
    F=[on(s,[(0,w-.01),(0,h-.05*k)]),on(s,[(180,w-.01),(180,h-.06*k)]),on(s,[(9,w-.01),(8,h-.02*k),(0,h-.055*k)])]
    return [x for x in L+F if len(x)>2],[]
