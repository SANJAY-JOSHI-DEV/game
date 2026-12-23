"""Bakes ambient occlusion and writes the car for the game. usage: export.py <work dir> <assets/vehicles/offroad.bin>
File: 'KKM1', uint32 length of the JSON, JSON {name: [vertices, indices, byte offset]}, then per mesh int16x4 position (1/32767 of 3 m),
int8x4 normal, uint8x4 colour (square root), uint8x4 roughness metal kind occlusion, uint16 indices."""
import sys,json,struct,os;sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'../people/hd'))
import bpy,numpy as np
from see import *
from hard import *
def ao(v,f,dist=.55,samples=64):
    reset();o=obj('m',v,f);a=o.data.color_attributes.new('ao','FLOAT_COLOR','POINT');o.data.color_attributes.active_color=a;s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=samples;w=bpy.data.worlds.new('w');s.world=w;w.light_settings.distance=dist;s.render.bake.target='VERTEX_COLORS';bpy.context.view_layer.objects.active=o;o.select_set(True);quiet(bpy.ops.object.bake,type='AO',target='VERTEX_COLORS');c=np.zeros(len(v)*4,np.float32);a.data.foreach_get('color',c);return c[::4]
if __name__=='__main__':
    W,out=sys.argv[1:3]
    H={};B=[];off=0
    for q in range(3):
        D=np.load(W+'/truck%d.npz'%q)
        for n in sorted({k.split('.')[0] for k in D.files}):
            M={k:D[n+'.'+k] for k in 'vfcd'}
            if 'glass' not in n: M['d']=M['d'].copy();M['d'][:,3]=np.clip(ao(M['v'],M['f'],.18 if n!='body' else .55),0,1)**.8
            v,N,c,d,f=shade(M);k=len(v);assert k<65536,(n,k);f=np.concatenate([f.ravel(),np.zeros(-f.size%2,int)]) if f.size%2 else f.ravel()
            b=np.concatenate([v/3,np.zeros((k,1))],1);b=np.round(b*32767).astype('<i2').tobytes()+np.concatenate([np.round(N*127),np.zeros((k,1))],1).astype('i1').tobytes()
            b+=np.concatenate([np.round(np.sqrt(np.clip(c,0,1))*255),np.zeros((k,1))],1).astype('u1').tobytes()+np.stack([np.round(d[:,0]*255),np.round(d[:,1]*255),d[:,2]*10,np.round(d[:,3]*255)],1).astype('u1').tobytes()+f.astype('<u2').tobytes();b+=b'\0'*(-len(b)%4)
            H[f'{n}{q}']=[k,len(f),off];off+=len(b);B.append(b);print(n,q,k,len(f)//3,flush=True)
    j=json.dumps(H,separators=(',',':')).encode();j+=b' '*(-len(j)%4);os.makedirs(os.path.dirname(out),exist_ok=True);open(out,'wb').write(b'KKM1'+struct.pack('<I',len(j))+j+b''.join(B));print(os.path.getsize(out))
