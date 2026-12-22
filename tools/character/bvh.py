"""Minimal BVH reader. CMU mocap (MotionBuilder-friendly BVH release): frame 0 is a T-pose."""
import numpy as np
from scipy.spatial.transform import Rotation as R
class BVH:
    def __init__(s,path,step=4):
        s.names=[];s.par=[];off=[];ch=[];st=[];L=open(path).read().split('\n');i=0
        while not L[i].startswith('MOTION'):
            a=L[i].split()
            if a:
                if a[0] in('ROOT','JOINT'): s.names.append(a[1]);s.par.append(st[-1] if st else -1);st.append(len(s.names)-1)
                elif a[0]=='End': st.append(st[-1]);end=True
                elif a[0]=='OFFSET':
                    if len(off)<len(s.names): off.append([float(x) for x in a[1:]])
                elif a[0]=='CHANNELS': ch.append(a[2:])
                elif a[0]=='}': st.pop()
            i+=1
        s.dt=float(L[i+2].split()[-1]);D=np.array([[float(x) for x in l.split()] for l in L[i+3:] if l.strip()])
        D=np.concatenate([D[:1],D[1::step]]);s.dt*=step
        n=len(D);s.off=np.array(off);J=len(s.names);s.G=np.zeros((n,J,3,3));s.P=np.zeros((n,J,3));k=0
        for j in range(J):
            c=ch[j];v=D[:,k:k+len(c)];k+=len(c);pos=np.tile(s.off[j],(n,1));rc=[x for x in c if x.endswith('rotation')]
            for q,x in enumerate(c):
                if x.endswith('position'): pos[:,'XYZ'.index(x[0])]=v[:,q]+(0)
            r=R.from_euler(''.join(x[0] for x in rc),v[:,[c.index(x) for x in rc]],degrees=True).as_matrix()
            p=s.par[j]
            if p<0: s.G[:,j]=r;s.P[:,j]=pos
            else: s.G[:,j]=s.G[:,p]@r;s.P[:,j]=s.P[:,p]+np.einsum('nij,nj->ni',s.G[:,p],pos)
