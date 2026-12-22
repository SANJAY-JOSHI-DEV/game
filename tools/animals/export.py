"""Packs the animals for the game. usage: export.py <work dir> <assets/animals/animals.bin> <name>...
File: 'KKN1', uint32 length of the JSON, JSON {name: {S: size of the box, J: {bone: [x,y,z]}, B: [bones], P: [parents], L: [[vertices, indices, offset] x3]}}, then per level
int16x4 position (1/32767 of S), int8x4 normal, uint8x4 colour (square root), uint8x4 gloss flow kind shade, uint8x4 bones, uint8x4 weights, uint16 indices."""
import sys,json,struct,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from species import BONES,PARENT
W,out=sys.argv[1:3];H={};B=[];off=0
for n in sys.argv[3:]:
    D=np.load(f'{W}/{n}.npz');S=float(np.abs(D['v0']).max()*1.02);L=[]
    for q in range(3):
        v,f,N,c,d,w=[D[k+str(q)] for k in 'vfncdw'];k=len(v);i=np.argsort(-w,1)[:,:4];x=np.take_along_axis(w,i,1);x/=x.sum(1,keepdims=True);b=np.round(x*255).astype(int);b[:,0]+=255-b.sum(1);f=f.ravel();f=np.r_[f,np.zeros(len(f)%2,int)]
        kind=d[:,2:3];z=np.zeros((k,1));o=np.round(np.c_[v/S,z]*32767).astype('<i2').tobytes()+np.round(np.c_[N,z]*127).astype('i1').tobytes()+np.round(np.c_[np.clip(c,0,1),z]*255).astype('u1').tobytes()+np.round(np.c_[d[:,0]*255,d[:,1]*255,kind*10,d[:,3]*255]).astype('u1').tobytes()+i.astype('u1').tobytes()+b.astype('u1').tobytes()+f.astype('<u2').tobytes();o+=b'\0'*(-len(o)%4);L.append([k,len(f),off]);off+=len(o);B.append(o)
    H[n]=dict(S=S,J={k[2:]:[round(float(a),4) for a in D[k]] for k in D.files if k.startswith('J.')},L=L)
H['_']=dict(B=BONES,P=[BONES.index(PARENT[b[:-1]]+(b[-1] if PARENT[b[:-1]]+b[-1] in BONES else '')) if b[-1] in 'LR' and b[:-1] in PARENT else (-1 if PARENT[b] is None else BONES.index(PARENT[b])) for b in BONES])
j=json.dumps(H,separators=(',',':')).encode();j+=b' '*(-len(j)%4);os.makedirs(os.path.dirname(out),exist_ok=True);open(out,'wb').write(b'KKN1'+struct.pack('<I',len(j))+j+b''.join(B));print(os.path.getsize(out),H['_']['P'],len(BONES))
