"""Paints every surface in the game from noise: colour, height, roughness. textures.py OUTDIR"""
import numpy as np,sys,os
from PIL import Image
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter,map_coordinates
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def fbm(n,seed,beta=2.,lo=1,hi=400,sx=1.,sy=1.):
    """Tiling noise, -1..1. sx, sy stretch it"""
    r=np.random.default_rng(seed); f=np.fft.fft2(r.normal(size=(n,n))); fy,fx=np.meshgrid(np.fft.fftfreq(n)*n,np.fft.fftfreq(n)*n,indexing='ij'); k=np.hypot(fx*sx,fy*sy); f*=np.where((k>=lo)&(k<=hi),1/np.maximum(k,.5)**(beta/2),0); q=np.fft.ifft2(f).real; return np.clip(q/(q.std()*2.4),-1.4,1.4)
def warp(a,dx,dy): n=a.shape[0]; y,x=np.mgrid[0:n,0:n]; return map_coordinates(a,[y+dy,x+dx],order=1,mode='wrap')
def cells(n,pts,aspect=1.):
    """Distances to the two nearest points, wrapping round. pts in 0..1"""
    P=np.concatenate([pts+[i,j] for i in(-1,0,1) for j in(-1,0,1)]); y,x=np.mgrid[0:n,0:n]/n; q=np.stack([x.ravel(),y.ravel()],1); w=[1,aspect]; d,i=cKDTree(P*w).query(q*w,k=3); a,b=P[i[:,0]]*w,P[i[:,1]]*w; m=(a+b)/2; e=b-a; e/=np.linalg.norm(e,axis=1,keepdims=True); edge=((m-q*w)*e).sum(1); c=P[i[:,2]]*w; m2=(a+c)/2; e2=c-a; e2/=np.linalg.norm(e2,axis=1,keepdims=True); edge2=((m2-q*w)*e2).sum(1); return np.minimum(edge,edge2).reshape(n,n),(i[:,0]%len(pts)).reshape(n,n),(q-P[i[:,0]]).reshape(n,n,2)
hexc=lambda h:np.array([int(h[i:i+2],16)/255 for i in(1,3,5)])
def mix(a,b,t): return a*(1-t[...,None])+np.asarray(b)*t[...,None]
def bricks(n,rows,cols,seed,gap=.05,rnd=.5,off=True):
    """Courses of blocks: returns edge distance (0 in the joint), and a random number per block"""
    r=np.random.default_rng(seed); y,x=np.mgrid[0:n,0:n]/n; wob=fbm(n,seed+9,3,1,12)*.006; y=(y+wob)%1; x=(x+fbm(n,seed+8,3,1,12)*.006)%1; row=(y*rows).astype(int); e=np.zeros((n,n)); idd=np.zeros((n,n)); fy=(y*rows)%1; fx=np.zeros((n,n))
    for i in range(rows):
        c=np.sort((np.arange(cols)+(.5*(i%2) if off else 0)+r.uniform(-rnd,rnd,cols)*.5)/cols)%1; c=np.sort(c); m=row==i; xs=x[m]; k=np.searchsorted(c,xs)%cols; a=c[k-1]; b=c[k]; w=(b-a)%1; t=((xs-a)%1); dx=np.minimum(t,w-t)*cols; dy=np.minimum(fy[m],1-fy[m]); e[m]=np.minimum(dx*rows/cols*1.0,dy); v=r.random(cols); idd[m]=v[k]; fx[m]=t/np.maximum(w,1e-5)
    return e,idd,fy,fx
# --- grounds: 1024, colour + (height, roughness)
def cobble(n=1024):
    r=np.random.default_rng(3); k=17; pts=np.array([((i+.5*(j%2)+r.uniform(-.2,.2)+.25)/k%1,(j+.5+r.uniform(-.16,.16))/k%1) for j in range(k) for i in range(k)]); e,idd,off=cells(n,pts); e=e*k; q=e+fbm(n,1,2.4,3,60)*.035; dome=ss(.02,.30,q); rn=r.random((len(pts),4)); tilt=(off[...,0]*(rn[idd,0]-.5)+off[...,1]*(rn[idd,1]-.5))*k*.5
    fine=fbm(n,5,1.5,20,400); mid=fbm(n,6,2.2,4,60); h=dome*(.72+.16*rn[idd,2])+tilt*dome*.25+(fine*.03+mid*.05)*dome; joint=1-ss(.015,.10,q); mud=fbm(n,7,2.6,1,30); h=np.maximum(h,.20+.10*mud+.03*fine)
    c=mix(np.full((n,n,3),hexc('#6f6a63')),hexc('#8b8379'),rn[idd,2]); c=mix(c,hexc('#5d6068'),(rn[idd,3]>.6)*.65); c=mix(c,hexc('#7b6450'),(rn[idd,0]>.8)*.5); c=c*(1+fine*.13+mid*.16)[...,None]*(.72+.36*dome)[...,None]; dirt=np.clip(joint+ss(.1,.8,mud)*.4*(1-dome*.6),0,1); c=mix(c,hexc('#2b251e')*(1+.25*fine[...,None]),dirt); rough=.62+.12*fine-.14*rn[idd,2]*dome; wet=ss(.38,.24,h); rough=rough*(1-wet)+.18*wet; return c,h*.05,rough,8.
def flags(n=1024):
    e,v,fy,fx=bricks(n,8,7,5); q=e+fbm(n,3,2.,4,80)*.02; dome=ss(.015,.075,q); fine=fbm(n,5,1.4,20,400); mid=fbm(n,6,2.2,2,50); wear=fbm(n,9,2.8,1,14); h=dome*(.8+.12*v)+fine*.03+mid*.06*dome; crack=ss(.035,.0,np.abs(fbm(n,12,2.4,2,60)))*(fbm(n,13,3,1,8)>.35); h-=crack*.25; c=mix(np.full((n,n,3),hexc('#5f5c5a')),hexc('#7d766c'),v); c=c*(1+fine*.12+mid*.16+wear*.10)[...,None]; c=mix(c,hexc('#1d1a18'),np.clip(1-dome+crack,0,1)*.9); return c,h*.035,np.clip(.5+.13*fine-.16*ss(.0,.8,wear)*dome+.2*(1-dome),.2,1),8.
def dirt(n=1024):
    fine=fbm(n,5,1.3,20,500); mid=fbm(n,6,2.2,3,60); big=fbm(n,7,2.8,1,10); h=.5+mid*.22+fine*.08; c=mix(np.full((n,n,3),hexc('#8a7a62')),hexc('#a89878'),ss(-.6,.8,mid)); r=np.random.default_rng(5); pts=r.random((620,2)); e,idd,off=cells(n,pts); rad=(r.random(620)**2*.55+.18)[idd]; d=np.hypot(off[...,0],off[...,1])*26; st=ss(rad,rad*.6,d+fbm(n,8,2,8,80)*.08); h=np.maximum(h,st*(.55+rad*.55)+h*.25*(st>0)); c=mix(c,mix(np.full((n,n,3),hexc('#a39c90')),hexc('#7b766e'),r.random(620)[idd])*(1+fine*.12)[...,None],st); c=c*(1+fine*.16+mid*.14)[...,None]; return c,h*.05,np.clip(.86+.1*fine-.25*ss(.2,-.6,mid)*(1-st),.35,1),6.
# --- building surfaces: 512, colour multiplier around mid grey
def wood(n):
    ring=fbm(n,1,2.2,1,60,1.,.10); w=warp(fbm(n,2,1.9,2,120,1.,.05),fbm(n,3,3,1,8)*10,ring*10)*.75+fbm(n,22,1.5,8,220,.8,.06)*.45; grain=np.sin((np.mgrid[0:n,0:n][0]/n*12+ring*1.6)*6.2832)*.5; crack=ss(.05,.0,np.abs(fbm(n,8,2.0,3,60,1.,.045)))*ss(.0,.6,fbm(n,9,3,1,14)); k=.5+w*.24+grain*.09-crack*.3; h=.6+w*.2+grain*.1-crack*.6; r=np.random.default_rng(2)
    for _ in range(5): cx,cy=r.random(2)*n; y,x=np.mgrid[0:n,0:n]; d=np.hypot((np.abs(x-cx+n/2)%n-n/2)*.55,(np.abs(y-cy+n/2)%n-n/2)); g=np.exp(-(d/9)**2); k-=g*.24; h-=g*.2; k+=np.sin(d*.8)*.05*np.exp(-(d/26)**2)
    return np.repeat(k[...,None],3,2)*[1.02,1,.96],h,.74-.14*w,1.2
def masonry(n):
    e,v,fy,fx=bricks(n,6,4,3); q=e+fbm(n,3,2.,4,80)*.025; d=ss(.02,.10,q); fine=fbm(n,5,1.4,14,250); mid=fbm(n,6,2.2,3,50); k=(.40+.17*v+fine*.09+mid*.10)*d+.2*(1-d); h=d*(.68+.2*v)+fine*.09*d+mid*.1; tint=np.stack([1+.05*(v-.5),1+0*v,1-.06*(v-.5)],-1); return k[...,None]*tint,h,.8+.1*fine,2.1
def rough(n): fine=fbm(n,5,1.4,10,250); mid=fbm(n,6,2.2,2,40); pit=ss(.5,.9,fbm(n,8,1.2,20,90)); k=.5+fine*.12+mid*.13-pit*.16; return np.repeat(k[...,None],3,2),.6+fine*.18+mid*.3-pit*.35,.82+.1*fine,1.3
def plaster(n):
    fine=fbm(n,5,1.5,10,250); mid=fbm(n,6,2.4,2,30); big=fbm(n,7,2.8,1,6); trowel=fbm(n,4,2.2,3,70,1.,.35); crack=ss(.022,.0,np.abs(fbm(n,12,2.6,2,50)+.0))*ss(.2,.6,fbm(n,13,3,1,8)); off=ss(.62,.72,fbm(n,21,2.3,2,60)); k=.52+fine*.045+mid*.07+big*.06-crack*.22; c=np.repeat(k[...,None],3,2); c=mix(c,np.array([.36,.29,.23])*(1+.3*fine[...,None]),off*.8); st=ss(.1,.9,big); c=mix(c,c*[.86,.80,.68],st); return c,.6+trowel*.16+fine*.05-crack*.4-off*.32,.9+.05*fine,3.2
def slate(n):
    e,v,fy,fx=bricks(n,8,7,6,rnd=.35); fine=fbm(n,5,1.5,10,250); mid=fbm(n,6,2.2,2,40); lip=(1-fy); d=ss(.0,.05,np.minimum(fx,1-fx)*1.2+fine*.01); h=(.25+.6*lip+.15*v)*d+fine*.05; k=(.36+.24*v+fine*.07+mid*.10)*(.45+.55*d)*(.62+.38*ss(1.,.8,fy)); moss=ss(.25,.8,fbm(n,11,2.4,2,60))*ss(.3,.9,fy); c=np.repeat(k[...,None],3,2); c=mix(c,np.array([.34,.42,.20])*.9,moss*.45); return c,h[::1],.72+.12*fine-.1*v,2.
def thatch(n):
    a=fbm(n,2,1.5,8,250,.06,1.); b=fbm(n,3,1.8,3,90,.10,1.); y=np.mgrid[0:n,0:n][0]/n; lay=(y*4+fbm(n,4,2.6,2,24)*.10)%1; k=.5+a*.2+b*.13-.22*ss(.86,1.,lay)+.08*(1-lay); return k[...,None]*np.array([1.06,1.,.84]),.4+a*.25+b*.2+.35*(1-lay),.92+.05*a,2.2
def iron(n): fine=fbm(n,5,1.4,10,250); mid=fbm(n,6,2.2,2,50); rust=ss(.15,.7,mid); k=.5+fine*.08; c=np.repeat(k[...,None],3,2); c=mix(c,np.array([.78,.42,.24])*(1+.4*fine[...,None]),rust*.55); return c,.6+fine*.12+rust*.14*fine-.1*rust,.42+.4*rust+.08*fine,1.
def cloth(n): y,x=np.mgrid[0:n,0:n]/n*6.2832; w=np.sin(x*64)*np.sin(y*64); big=fbm(n,6,2.6,1,12,1.,.3); fine=fbm(n,5,1.5,10,200); return np.repeat((.5+.05*w+.09*big+.05*fine)[...,None],3,2),.5+.12*w+.5*big,.94+0*w,1.1
def plain(n): f=fbm(n,5,1.6,4,200); return np.repeat((.5+.07*f)[...,None],3,2),.5+.12*f,.62+.12*f,.7
LAYERS=[wood,masonry,rough,plaster,slate,thatch,iron,cloth,plain]
def normal(h,size,depth=1.): n=h.shape[0]; g=n/size; dx=(np.roll(h,-1,1)-np.roll(h,1,1))*g/2*depth; dy=(np.roll(h,-1,0)-np.roll(h,1,0))*g/2*depth; l=np.sqrt(dx**2+dy**2+1); return -dx/l,dy/l
def occl(h,r): return np.clip(1-np.maximum(gaussian_filter(h,r,mode='wrap')-h,0)/max(h.std()*1.6,1e-6),0,1)
if __name__=='__main__':
    out=sys.argv[1]; os.makedirs(out,exist_ok=True); im=lambda a,p,q=88:Image.fromarray((np.clip(a,0,1)*255).round().astype(np.uint8)).save(p,quality=q,subsampling=0)
    for f in(cobble,flags,dirt): c,h,r,s=f(); a,b=normal(h,s); o=occl(h,5); im(c*(.55+.45*o)[...,None],f'{out}/{f.__name__}.jpg',86); im(np.stack([a*.5+.5,b*.5+.5,r],-1),f'{out}/{f.__name__}_n.jpg',88); print(f.__name__,c.mean((0,1)),r.mean())
    A=[];B=[]
    for f in LAYERS: c,h,r,s=f(512); d={'wood':.018,'masonry':.05,'rough':.02,'plaster':.018,'slate':.06,'thatch':.07,'iron':.006,'cloth':.012,'plain':.004}[f.__name__]; a,b=normal(h*d,s); o=occl(h,4); A.append(c*(.55+.45*o)[...,None]); B.append(np.stack([a*.5+.5,b*.5+.5,r],-1)); print(f.__name__,round(float(c.mean()),3),s)
    im(np.concatenate(A,0),f'{out}/walls.jpg',88); im(np.concatenate(B,0),f'{out}/walls_n.jpg',88)
