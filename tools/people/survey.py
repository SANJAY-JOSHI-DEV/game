import sys;from rig import *
from scipy.spatial.transform import Rotation as Q
I={n:i for i,n in enumerate(BONES)}
for n in sys.argv[1:]:
    R,P,T,_=clip(find(n));p=P[:,0];d=p[-1]-p[0];loop=np.degrees(Q.from_matrix(np.einsum('bji,bjk->bik',R[0],R[-1])).magnitude());st=np.degrees(Q.from_matrix(np.einsum('bji,bjk->bik',R[0],R[1])).magnitude())
    lf=P[:,I['L Foot']]-p;print(f"{n:24s} {T:5.2f}s frames {len(P)} move ({d[0]:.2f},{d[1]:.2f},{d[2]:.2f}) speed {np.hypot(d[0],d[2])/max(T,1e-6):.2f} loop err {loop.max():.1f} (step {st.max():.1f}) hips {p[:,1].min():.3f}-{p[:,1].max():.3f} foot swing {np.ptp(lf[:,2]):.2f} low {P[:,I['L Toe0'],1].min():.3f}",flush=True)
