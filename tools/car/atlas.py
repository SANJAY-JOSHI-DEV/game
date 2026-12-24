"""Draws the surface sheets of both cars: 4 x 4 tiles of 256 px, all made here. usage: atlas.py <assets/vehicles/dhool.webp>
Beside the colours it writes <name>_n.webp: red and green = slope of the surface, blue = roughness (half = as the part says)."""
import sys,numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageFilter
N=256;R=np.random.default_rng(4);yy,xx=np.mgrid[0:N,0:N];T={}
def noise(sx,sy=None,seed=0):
    """Tiling noise, blur radius sx by sy pixels, 0..1."""
    sy=sy or sx;f=np.fft.fftfreq(N)[None]**2;g=np.exp(-2*np.pi**2*(f*sx*sx+f.T*sy*sy));a=np.fft.ifft2(np.fft.fft2(np.random.default_rng(seed).normal(size=(N,N)))*g).real;a=(a-a.mean())/a.std();return np.clip(.5+a*.22,0,1)
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
def rgb(a,c=(1,1,1)): return np.clip(np.asarray(a)[...,None]*np.array(c),0,1)
def mix(a,b,t): return a*(1-t[...,None])+np.asarray(b)*t[...,None]
def draw(f,s=4,bg=0,mode='L'):
    i=Image.new(mode,(N*s,N*s),bg);f(ImageDraw.Draw(i),s);return np.asarray(i.resize((N,N),Image.LANCZOS)).astype(float)/255
def scratches(n,l,seed,w=1):
    r=np.random.default_rng(seed)
    def f(d,s):
        for _ in range(n):
            x,y=r.uniform(0,N,2);a=r.normal(0,.35);q=r.uniform(.3,1)*l;c=int(r.uniform(60,255))
            for ox in(-N,0,N): d.line([((x+ox)*s,y*s),((x+ox+q*np.cos(a))*s,(y+q*np.sin(a))*s)],fill=c,width=w)
    return draw(f)
HT={};RO={}   # height in pixels, roughness -.5..+.5
# 0 paint: even, with the faintest cloud; 1 grained plastic and leather; 2 metal: rolled, scratched, a trace of rust
T[0]=rgb(.97+.05*(noise(30,seed=1)-.5));HT[0]=.0*xx+.5*noise(9,seed=2);RO[0]=.10*(noise(20,seed=3)-.5)
g=noise(1.7,seed=6);g=np.minimum(g,noise(2.1,seed=60)+.12);T[1]=rgb(.86+.28*(g-.5)+.14*(noise(26,seed=7)-.5));HT[1]=1.0*g;RO[1]=.25*(.5-g)+.2*(noise(18,seed=61)-.5)
c=scratches(34,70,10);a=.86+.12*(noise(22,.8,8)-.5)+.10*(noise(30,seed=9)-.5);ru=ss(.70,.86,noise(6,seed=11)*.75+noise(1,seed=12)*.25)*.5;T[2]=mix(rgb(a+.14*c),(.40,.24,.14),ru);HT[2]=.22*noise(20,.8,8)+.4*noise(3,seed=62)-.35*c;RO[2]=.5*ru+.12*(noise(16,.8,63)-.5)-.10*c
T[3]=mix(rgb(.80+.26*(noise(1,seed=13)-.5)+.10*(noise(16,seed=14)-.5)),(.95,.80,.62),ss(.5,.85,noise(14,seed=15))*.22);HT[3]=.9*noise(1.2,seed=64);RO[3]=.1*(noise(10,seed=65)-.5)
# 4 seat cover: upright pipes with a cross seam and stitches in a lighter thread
r=np.abs(np.sin(np.pi*xx/64))**.38;q=np.abs(np.sin(np.pi*(yy+0)/128))**.16;g=noise(1.8,seed=16);a=(.42+.58*r)*(.55+.45*q)*(.90+.22*(g-.5)+.12*(noise(20,seed=17)-.5));T[4]=rgb(a);st=(np.minimum(np.abs(xx%64-6),np.abs(xx%64-58))<1.3)&(yy%11<7);T[4][st]=(1,.93,.80);HT[4]=9*r*q**.6+1.5*g+1.0*st;RO[4]=.15*(.5-g)
# 5 crate boards
p=np.zeros((N,N,3))
for k in range(4):
    s=yy//64==k;g=noise(40,1.1,20+k)*.55+noise(60,5,30+k)*.45;p[s]=(np.array([.80,.62,.40])*(.72+.12*(k%3)+.55*(g[...,None]-.45)))[s]
e=np.minimum(yy%64,63-yy%64);p*=(.25+.75*ss(0,3,e))[...,None]
for k in range(4):
    for x in(14,242): d=np.hypot(xx-x,yy-(k*64+32));p=mix(p,(.16,.13,.11),1-ss(3,4.5,d))
T[5]=np.clip(p,0,1);HT[5]=4*ss(0,4,e)+3*p[...,0];RO[5]=0*xx
# 6 woven cloth, 7 five-bar plate, 8 rope
wv=np.sin(xx*np.pi/4)*np.sin(yy*np.pi/4);a=.76+.18*wv+.40*(noise(20,5,40)-.5)+.12*(noise(2,seed=41)-.5);T[6]=mix(rgb(a),(.62,.52,.38),ss(.6,.85,noise(18,seed=42))*.4);HT[6]=1.5*wv+4*noise(16,6,40);RO[6]=0*xx
def bars(d,s):
    for i in range(-1,5):
        for j in range(-1,5):
            t=(i+j)%2
            for k in(-1,0,1):
                x,y=i*64+32,j*64+32;q=(0,k*13) if t else (k*13,0);w,h=(21,3.4) if t else (3.4,21);d.ellipse([(x+q[0]-w)*s,(y+q[1]-h)*s,(x+q[0]+w)*s,(y+q[1]+h)*s],fill=255)
d=draw(bars);T[7]=rgb(np.clip(.66+.30*d+.18*(noise(9,seed=43)-.5)+.10*(noise(1,seed=44)-.5),0,1));HT[7]=5*d+.6*noise(2,seed=66);RO[7]=-.22*d+.12*(noise(9,seed=43)-.5);a=((xx+yy)/64)%1;T[8]=rgb(.45+.5*np.sin(np.pi*a)+.2*(noise(1,6,45)-.5),(1,.90,.72));HT[8]=9*np.sin(np.pi*a);RO[8]=0*xx
# 9 light bar cell: four-sided reflector round a chip; 10 ribbed lens with prisms
u,v=np.abs(xx-127.5)/128,np.abs(yy-127.5)/128;d=np.maximum(u,v);p=rgb(.35+.55*ss(.18,.95,d)*(.6+.4*(u>v)));p=mix(p,(1,1,1),1-ss(.16,.20,d));p=mix(p,(.05,.05,.05),ss(.93,.97,d));T[9]=p;HT[9]=30*d;RO[9]=0*xx
pr=np.abs(((xx/16)%1)-.5)*2;pq=np.abs(((yy/32)%1)-.5)*2;T[10]=rgb(.62+.38*pr*(.6+.4*pq)-.30*ss(.90,1,np.maximum(u,v)));HT[10]=5*pr+3*pq;RO[10]=0*xx
# 11 screen in the dash: own map with a route, 12 powder coat
def dash(d,s):
    B=lambda b,**k: d.rectangle([c*s for c in b],**k)
    B((0,0,N,N),fill=(10,16,18))
    for k in range(9): y=20+k*26;d.line([(0,y*s),(80*s,(y-16)*s),(170*s,(y+12)*s),(N*s,(y-10)*s)],fill=(22,46,44),width=2*s)
    d.line([(30*s,250*s),(60*s,190*s),(120*s,170*s),(150*s,110*s),(210*s,90*s),(240*s,20*s)],fill=(90,96,92),width=9*s);d.line([(30*s,250*s),(60*s,190*s),(120*s,170*s),(150*s,110*s)],fill=(255,176,40),width=9*s);d.ellipse([140*s,100*s,160*s,120*s],fill=(255,255,255));B((0,0,N,26),fill=(20,24,26))
    for k in range(4): d.ellipse([(12+k*24)*s,8*s,(22+k*24)*s,18*s],fill=(120,190,180))
    B((190,200,246,246),fill=(20,24,26),outline=(120,190,180),width=2*s);d.polygon([(218*s,208*s),(230*s,238*s),(218*s,230*s),(206*s,238*s)],fill=(240,240,235))
T[11]=draw(dash,4,0,'RGB');HT[11]=0*xx;RO[11]=0*xx;T[12]=rgb(.96+.10*(noise(24,seed=70)-.5));HT[12]=.45*noise(1.6,seed=71);RO[12]=.12*(noise(18,seed=72)-.5)
# 13 caked earth, 14 woven wire, 15 pressed can side
a=noise(5,seed=51)*.5+noise(1.4,seed=52)*.5;T[13]=rgb(.45+.75*(a-.3),(1,.86,.70));HT[13]=16*a;RO[13]=0*xx
w=lambda q: np.minimum(q%32,32-q%32);m=np.minimum(w(xx+yy),w(xx-yy));T[14]=rgb(.02+.95*(1-ss(3,5.5,m)));HT[14]=7*(1-ss(0,6,m));RO[14]=.4*ss(3,6,m)
e=np.minimum(np.abs(xx-yy),np.abs(xx+yy-255))/1.4;b=np.minimum(np.minimum(xx,255-xx),np.minimum(yy,255-yy));rib=(1-ss(9,16,e))*ss(18,34,b);wear=ss(.60,.80,noise(4,seed=54))*(.25+.75*(1-ss(4,18,b)));T[15]=mix(rgb(.86+.12*rib+.12*(noise(9,seed=53)-.5)),(.75,.72,.66),wear*.7);HT[15]=12*rib+8*ss(6,14,b);RO[15]=.15*wear
o=np.zeros((N*4,N*4,3));n=np.zeros((N*4,N*4,3))
for k in range(16):
    s=np.s_[k//4*N:k//4*N+N,k%4*N:k%4*N+N];o[s]=T[k];h=HT[k];gx=(np.roll(h,-1,1)-np.roll(h,1,1))/2;gy=(np.roll(h,-1,0)-np.roll(h,1,0))/2
    if k in(9,11,15): gx[:,[0,-1]]=0;gy[[0,-1]]=0
    n[s]=np.stack([.5+.5*np.clip(gx,-1,1),.5+.5*np.clip(gy,-1,1),np.clip(.5+RO[k],0,1)],-1)
Image.fromarray((np.clip(o,0,1)*255).round().astype(np.uint8)).save(sys.argv[1],quality=88,method=6)
Image.fromarray((np.round(n*63)/63*255).round().astype(np.uint8)).save(sys.argv[1].replace('.webp','_n.webp'),quality=92,method=6)
Image.fromarray((np.clip(o,0,1)*255).round().astype(np.uint8)).resize((800,800)).save('/tmp/claude-0/s/644463877827/scratchpad/carlook/atlas.jpg') if len(sys.argv)>2 else None
