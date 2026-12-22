"""Clay or painted previews. usage: look.py <work> <out.png> <name> <az> <el> <dist> <y> [z]"""
import sys,os;H=os.path.dirname(os.path.abspath(__file__));sys.path[:0]=[H+'/../people/hd',H]
from see import *
W,out,name,az,el,dist,y=sys.argv[1],sys.argv[2],sys.argv[3],*map(float,sys.argv[4:8]);z=float(sys.argv[8]) if len(sys.argv)>8 else 0
D=np.load(f'{W}/{name}.npz');reset();o=obj('b',D['v'],D['f'],smooth=True)
if 'c' in D.files:
    a=o.data.color_attributes.new('c','FLOAT_COLOR','POINT');a.data.foreach_set('color',np.c_[D['c'],np.ones(len(D['c']))].astype(np.float32).ravel());m=simple('m',(.5,.5,.5),.75);t=m.node_tree;n=t.nodes.new('ShaderNodeVertexColor');n.layer_name='c';t.links.new(n.outputs[0],t.nodes['Principled BSDF'].inputs[0])
else: m=simple('m',(.42,.33,.26),.6)
o.data.materials.append(m)
if 'ev' in D.files: e=obj('e',D['ev'],D['ef'],smooth=True);e.data.materials.append(simple('e',(.02,.012,.008),.08))
g=obj('g',[(-9,0,-9),(9,0,-9),(9,0,9),(-9,0,9)],[(0,3,2,1)]);g.data.materials.append(simple('g',(.18,.17,.15),.9));shot(out,[0,y,z],dist,az=az,el=el,size=(900,640),samples=16,lens=50,world=(.55,.62,.72),key=6.)
