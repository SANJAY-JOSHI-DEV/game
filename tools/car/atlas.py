"""Draws the surface sheet of the open pickup: 4 x 4 tiles of 256 px, all made here. usage: atlas.py <assets/vehicles/dhool.webp>"""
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
# 0 paint: sun-bleached, fine scratches along the car, stone chips down to primer
a=.90+.10*(noise(26,seed=1)-.5)+.05*(noise(1.2,seed=2)-.5)-.10*scratches(46,60,3);p=rgb(a);p=mix(p,(.45,.40,.36),ss(.80,.88,noise(2.2,seed=5))*.75);T[0]=p
# 1 moulded plastic, 2 steel, 3 rubber
T[1]=rgb(.78+.42*(noise(.9,seed=6)-.5)+.16*(noise(22,seed=7)-.5));a=.80+.30*(noise(18,.7,8)-.5)+.12*(noise(30,seed=9)-.5)+.15*scratches(30,70,10);T[2]=mix(rgb(a),(.42,.23,.12),ss(.66,.82,noise(5,seed=11)*.75+noise(1,seed=12)*.25)*.55);T[3]=mix(rgb(.72+.30*(noise(1,seed=13)-.5)+.10*(noise(16,seed=14)-.5)),(.80,.68,.52),ss(.45,.8,noise(14,seed=15))*.35)
# 4 seat cloth: ribs with stitching
r=np.abs(np.sin(np.pi*xx/32));a=.55+.35*r**.5+.13*(((xx//2+yy//2)%2)-.5)+.10*(noise(12,seed=16)-.5);st=(np.abs((xx+16)%32-16)<1.2)&(yy%10<6);T[4]=mix(rgb(a),(1,.86,.62),st*.0+0.);T[4][(np.abs(xx%32-5)<1)&(yy%9<5)]=(.98,.80,.52)
# 5 crate boards
p=np.zeros((N,N,3))
for k in range(4):
    s=yy//64==k;g=noise(40,1.1,20+k)*.55+noise(60,5,30+k)*.45;p[s]=(np.array([.80,.62,.40])*(.72+.12*(k%3)+.55*(g[...,None]-.45)))[s]
e=np.minimum(yy%64,63-yy%64);p*=(.25+.75*ss(0,3,e))[...,None]
for k in range(4):
    for x in(14,242):
        d=np.hypot(xx-x,yy-(k*64+32));p=mix(p,(.16,.13,.11),1-ss(3,4.5,d));p*=(1-.35*(1-ss(4,16,np.abs(xx-x)))*(yy-(k*64+32)>0)*(1-ss(0,26,yy-(k*64+32))))[...,None]
T[5]=np.clip(p,0,1)
# 6 canvas, 7 chequer plate, 8 twisted rope
a=.74+.14*np.sin(xx*np.pi/2)*np.sin(yy*np.pi/2)+.45*(noise(20,5,40)-.5)+.12*(noise(2,seed=41)-.5);T[6]=mix(rgb(a),(.55,.44,.30),ss(.6,.85,noise(18,seed=42))*.5)
def diamonds(d,s):
    for i in range(9):
        for j in range(9):
            x,y=i*32,j*32;t=(i+j)%2
            q=[(-13,0),(0,3.6),(13,0),(0,-3.6)] if t else [(0,-13),(3.6,0),(0,13),(-3.6,0)];d.polygon([((x+u)*s,(y+v)*s) for u,v in q],fill=255)
d=draw(diamonds);sh=np.roll(np.roll(d,2,0),2,1);T[7]=rgb(np.clip(.62+.30*d-.30*np.clip(sh-d,0,1)+.22*(noise(9,seed=43)-.5)+.12*(noise(1,seed=44)-.5),0,1));a=((xx+yy)/64)%1;T[8]=rgb(.45+.5*np.sin(np.pi*a)+.2*(noise(1,6,45)-.5),(1,.90,.72))
# 9 head lamp: two reflector cups behind a clear cover, 10 tail lamp with ribs
p=np.full((N,N,3),.30)
for cx in(64,192):
    d=np.hypot(xx-cx,(yy-128)*.62);a=np.arctan2(yy-128,xx-cx);c=.55+.35*np.cos(a*8)*ss(12,50,d)+.25*(1-ss(0,20,d));p=mix(p,(.96,.98,1.),(1-ss(54,58,d))*np.clip(c,0,1));p=mix(p,(1,1,1),1-ss(12,15,d));p=mix(p,(.12,.12,.13),ss(54,57,d)*(1-ss(59,62,d)))
p[(yy<10)|(yy>245)|(xx<8)|(xx>247)]=.06;T[9]=p;a=.60+.40*np.abs(np.sin(yy*np.pi/32))-.25*(xx%64<5);T[10]=rgb(a);T[10][(yy<8)|(yy>247)|(xx<8)|(xx>247)]=.10
# 11 dials and screen, 12 lettering, 13 caked earth, 14 honeycomb, 15 pressed can side
F=lambda z: ImageFont.load_default(z)
def dash(d,s):
    d.rectangle([0,0,N*s,N*s],fill=(16,17,18))
    for cx,top in((66,8),(190,14)):
        d.ellipse([(cx-56)*s,(70-56)*s,(cx+56)*s,(70+56)*s],fill=(6,7,8),outline=(150,152,155),width=3*s)
        for k in range(top*2+1): a=np.deg2rad(135+270*k/(top*2));r=46-(6 if k%2 else 10);d.line([((cx+48*np.cos(a))*s,(70+48*np.sin(a))*s),((cx+r*np.cos(a))*s,(70+r*np.sin(a))*s)],fill=(235,235,225),width=int(1.6*s))
        a=np.deg2rad(160);d.line([(cx*s,70*s),((cx+40*np.cos(a))*s,(70+40*np.sin(a))*s)],fill=(240,90,30),width=3*s);d.ellipse([(cx-7)*s,63*s,(cx+7)*s,77*s],fill=(40,40,42))
    d.rounded_rectangle([14*s,142*s,242*s,246*s],8*s,fill=(12,34,40),outline=(70,72,74),width=3*s)
    for y in(160,180,200): d.line([(26*s,y*s),(110*s,(y+16*(y%3))*s)],fill=(60,150,150),width=2*s)
    d.line([(130*s,236*s),(150*s,200*s),(190*s,190*s),(228*s,152*s)],fill=(240,190,70),width=4*s);d.polygon([(186*s,196*s),(194*s,196*s),(190*s,182*s)],fill=(255,255,255))
T[11]=draw(dash,4,0,'RGB')
def word(d,s):
    def t(y,w,z,sp): 
        f=F(z*s);x=[d.textlength(c,f) for c in w];X=(N*s-sum(x)-sp*s*(len(w)-1))/2
        for c,q in zip(w,x): d.text((X,y*s),c,fill=(22,22,23),font=f,stroke_width=2*s,stroke_fill=(22,22,23));X+=q+sp*s
    t(20,'DHOOL',58,9)
    d.rectangle([0,128*s,N*s,N*s],fill=(226,214,176));d.rounded_rectangle([8*s,140*s,248*s,248*s],8*s,outline=(24,24,24),width=4*s);t(150,'KK 27',66,2)
q=draw(word,4,(235,235,235),'RGB');T[12]=q*(.92+.16*(noise(6,seed=50)-.5))[...,None];a=noise(5,seed=51)*.5+noise(1.4,seed=52)*.5;T[13]=rgb(.45+.75*(a-.3),(1,.86,.70))
u=xx/32;v=yy/(32*.8660254*1.);v=yy/256*8;A=np.stack([(u%1)-.5,((v%2)-1)],-1);best=np.full((N,N),9.)
for i in range(-1,10):
    for j in range(-1,11): best=np.minimum(best,np.maximum(np.abs(xx-(i+.5*(j%2))*32),np.abs(xx-(i+.5*(j%2))*32)*.5+np.abs(yy-j*32*.8*1.25)*.62*.8*1.1))
T[14]=rgb(.05+.85*ss(11.5,14,best));e=np.minimum(np.abs(xx-yy),np.abs(xx+yy-255))/1.4;b=np.minimum(np.minimum(xx,255-xx),np.minimum(yy,255-yy));a=.72+.22*(1-ss(6,12,e))-.22*ss(9,13,e)*(1-ss(14,20,e))+.18*(noise(3,seed=53)-.5);T[15]=mix(rgb(a),(.45,.27,.16),ss(.62,.8,noise(4,seed=54))*(.3+.7*(1-ss(4,18,b))))
o=np.zeros((N*4,N*4,3))
for k,v in T.items(): o[k//4*N:k//4*N+N,k%4*N:k%4*N+N]=v
Image.fromarray((np.clip(o,0,1)*255).round().astype(np.uint8)).save(sys.argv[1],quality=86,method=6)
