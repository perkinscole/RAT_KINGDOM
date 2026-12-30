"""Clay for numpy: blobs melted into one skin, turned into a mesh."""
import numpy as np
from skimage.measure import marching_cubes
def V(*a): return np.array(a,dtype=np.float32)
def hashn(ix,iy,iz):
    h=(ix*374761393+iy*668265263+iz*1274126177)&0xFFFFFFFF; h=((h^(h>>13))*1274126177)&0xFFFFFFFF; return ((h^(h>>16))&0xFFFFFFFF)/4294967296.0
def noise(p,f=1.0,seed=0):
    q=p*f+seed*17.13; i=np.floor(q).astype(np.int64); g=(q-i).astype(np.float32); u=g*g*(3-2*g); r=0
    for a in (0,1):
        for b in (0,1):
            for c in (0,1):
                w=(u[...,0] if a else 1-u[...,0])*(u[...,1] if b else 1-u[...,1])*(u[...,2] if c else 1-u[...,2]); r=r+w*hashn(i[...,0]+a,i[...,1]+b,i[...,2]+c)
    return (r*2-1).astype(np.float32)
def smin(a,b,k):
    if k<=0: return np.minimum(a,b)
    h=np.maximum(k-np.abs(a-b),0)/k; return np.minimum(a,b)-h*h*k*.25
def smax(a,b,k): return -smin(-a,-b,k)
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def rot(rx=0,ry=0,rz=0):
    cx,sx,cy,sy,cz,sz=np.cos(rx),np.sin(rx),np.cos(ry),np.sin(ry),np.cos(rz),np.sin(rz)
    return (np.array([[cz,-sz,0],[sz,cz,0],[0,0,1]])@np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]])@np.array([[1,0,0],[0,cx,-sx],[0,sx,cx]])).astype(np.float32)
class Clay:
    """sym: x is mirrored, so give the +x side only."""
    def __init__(s,lo,hi,h,sym=True):
        s.lo=np.array(lo,np.float32); s.h=h; s.sym=sym; n=[int(np.ceil((b-a)/h))+1 for a,b in zip(lo,hi)]
        if sym: # only the +x half, with one row past the middle
            s.lo[0]=-h; n[0]=int(np.ceil(hi[0]/h))+2
        ax=[s.lo[i]+np.arange(n[i])*h for i in range(3)]; s.ax=[a.astype(np.float32) for a in ax]; s.D=np.full(n,1.0,np.float32)
    def _box(s,c,R):
        sl=[]
        for i in range(3):
            a=int(np.clip(np.floor((c[i]-R-s.lo[i])/s.h),0,s.D.shape[i])); b=int(np.clip(np.ceil((c[i]+R-s.lo[i])/s.h)+1,0,s.D.shape[i])); sl.append(slice(a,b))
        return tuple(sl)
    def pts(s,sl): return np.stack(np.meshgrid(*[s.ax[i][sl[i]] for i in range(3)],indexing='ij'),-1)
    def apply(s,c,R,fn,k,mode='add'):
        for m in ([1,-1] if s.sym and c[0]-R<0 and c[0]>1e-6 else [1]): # the far side's half can reach over the middle
            cc=np.array(c,np.float32)*[m,1,1]; sl=s._box(cc,R+k+s.h*2)
            if min(q.stop-q.start for q in sl)<1: continue
            p=s.pts(sl)*np.array([m,1,1],np.float32); d=fn(p); cur=s.D[sl]
            s.D[sl]=smin(cur,d,k) if mode=='add' else smax(cur,-d,k) if mode=='cut' else smax(cur,d,k)
        return s
    def ball(s,c,r,k=.02,rx=0,ry=0,rz=0,mode='add'):
        r=np.array(r if np.ndim(r) else [r]*3,np.float32); c=np.array(c,np.float32); M=rot(rx,ry,rz)
        def f(p): q=(p-c)@M; a=np.sqrt(((q/r)**2).sum(-1)); b=np.sqrt(((q/r**2)**2).sum(-1)); return np.where(a<1e-4,-r.min(),a*(a-1)/np.maximum(b,1e-6))
        return s.apply(c,float(r.max()),f,k,mode)
    def limb(s,a,b,ra,rb,k=.02,mode='add',flat=None):
        a=np.array(a,np.float32); b=np.array(b,np.float32); d=b-a; L=float(d@d)+1e-9
        def f(p):
            t=np.clip(((p-a)@d)/L,0,1); q=p-a-t[...,None]*d
            if flat is not None: ax,sc=flat; q=q+(q@np.array(ax,np.float32))[...,None]*np.array(ax,np.float32)*(sc-1)
            return np.sqrt((q*q).sum(-1))-(ra+(rb-ra)*t)
        c=(a+b)/2; return s.apply(c,float(np.linalg.norm(b-a))/2+max(ra,rb)*(1 if flat is None else 1.6),f,k,mode)
    def chain(s,pts,rs,k=.02,mode='add'):
        for i in range(len(pts)-1): s.limb(pts[i],pts[i+1],rs[i],rs[i+1],k,mode)
        return s
    def warp(s,fn,band=.04):
        """fn(points)->offset, applied near the skin only"""
        for x0 in range(0,s.D.shape[0],24):
            sl=(slice(x0,x0+24),slice(None),slice(None)); m=np.abs(s.D[sl])<band
            if m.any(): p=s.pts(sl)[m]; q=s.D[sl]; q[m]+=fn(p); s.D[sl]=q
        return s
    def mesh(s):
        D=s.D
        lo=s.lo.copy()
        if s.sym: D=np.concatenate([D[:0:-1][:-2][: ],D[1:]],0) if False else np.concatenate([D[:1:-1],D[1:]],0); lo[0]=-(s.D.shape[0]-2)*s.h
        v,f,_,_=marching_cubes(D,0.0); v=v*s.h+lo; return v.astype(np.float32),(f if ((v[f[:,0]]*np.cross(v[f[:,1]],v[f[:,2]])).sum()>0) else f[:,::-1]).astype(np.int32)
def relax(v,f,n=2,lam=.5):
    from scipy.sparse import coo_matrix,diags
    e=np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]); e=np.concatenate([e,e[:,::-1]]); A=coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(len(v),)*2).tocsr(); A.data[:]=1; D=diags(1/np.maximum(np.asarray(A.sum(1)).ravel(),1)); W=D@A
    for i in range(n): v=v+lam*(W@v-v); v=v-lam*1.04*(W@v-v) if i<n-1 else v
    return v.astype(np.float32)
def tube(pts,rs,sides=16,ridge=None):
    """A swept tube through points. Returns verts, quads and how far along each vert is."""
    pts=np.array(pts,np.float32); n=len(pts); T=np.gradient(pts,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]; N=np.cross(T[0],[0,0,1.]) ; N=N if np.linalg.norm(N)>.1 else np.array([1.,0,0]); N/=np.linalg.norm(N); vs=[];ts=[]
    for i in range(n):
        N=N-T[i]*(N@T[i]); N/=np.linalg.norm(N); B=np.cross(T[i],N); r=rs[i]*(ridge(i) if ridge else 1)
        for j in range(sides): a=j/sides*2*np.pi; vs.append(pts[i]+r*(np.cos(a)*N+np.sin(a)*B)); ts.append(i/(n-1))
    q=[(i*sides+j,i*sides+(j+1)%sides,(i+1)*sides+(j+1)%sides,(i+1)*sides+j) for i in range(n-1) for j in range(sides)]
    return np.array(vs,np.float32),q,np.array(ts)
def spline(P,n):
    from scipy.interpolate import CubicSpline
    P=np.array(P,float); d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]; return CubicSpline(d/d[-1],P)(np.linspace(0,1,n))
