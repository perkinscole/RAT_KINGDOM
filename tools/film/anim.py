"""Layers of movement, worked out as arrays (frames x bones) and then written to the rig as keys."""
import numpy as np,pickle,bpy
from mathutils import Vector,Matrix,Quaternion
FPS=24
def q2m(q):
    q=q/np.linalg.norm(q,axis=-1,keepdims=True); w,x,y,z=np.moveaxis(q,-1,0); return np.stack([np.stack([1-2*(y*y+z*z),2*(x*y-w*z),2*(x*z+w*y)],-1),np.stack([2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x)],-1),np.stack([2*(x*z-w*y),2*(y*z+w*x),1-2*(x*x+y*y)],-1)],-2)
def m2q(m):
    t=np.trace(m,axis1=-2,axis2=-1); w=np.sqrt(np.maximum(0,1+t))/2; x=np.sqrt(np.maximum(0,1+m[...,0,0]-m[...,1,1]-m[...,2,2]))/2; y=np.sqrt(np.maximum(0,1-m[...,0,0]+m[...,1,1]-m[...,2,2]))/2; z=np.sqrt(np.maximum(0,1-m[...,0,0]-m[...,1,1]+m[...,2,2]))/2
    best=np.argmax(np.stack([w,x,y,z]),0); a,b,c=m[...,2,1]-m[...,1,2],m[...,0,2]-m[...,2,0],m[...,1,0]-m[...,0,1]; d,e,f=m[...,0,1]+m[...,1,0],m[...,0,2]+m[...,2,0],m[...,1,2]+m[...,2,1]; e_=1e-9
    Q=[np.stack([w,a/(4*w+e_),b/(4*w+e_),c/(4*w+e_)],-1),np.stack([a/(4*x+e_),x,d/(4*x+e_),e/(4*x+e_)],-1),np.stack([b/(4*y+e_),d/(4*y+e_),y,f/(4*y+e_)],-1),np.stack([c/(4*z+e_),e/(4*z+e_),f/(4*z+e_),z],-1)]
    r=np.choose(best[...,None],Q); return r/np.linalg.norm(r,axis=-1,keepdims=True)
def slerp(a,b,t):
    d=(a*b).sum(-1,keepdims=True); b=np.where(d<0,-b,b); d=np.clip(np.abs(d),0,1); th=np.arccos(d); s=np.sin(th); t=np.broadcast_to(np.asarray(t,float),d.shape); r=np.where(s<1e-4,a*(1-t)+b*t,(np.sin((1-t)*th)*a+np.sin(t*th)*b)/np.maximum(s,1e-6)); return r/np.linalg.norm(r,axis=-1,keepdims=True)
def rotv(ax,an):
    ax=np.asarray(ax,float); an=np.asarray(an,float); ax=ax/np.maximum(np.linalg.norm(ax,axis=-1,keepdims=True),1e-9); h=an[...,None]/2; ax=np.broadcast_to(ax,an.shape+(3,)); return q2m(np.concatenate([np.cos(h),ax*np.sin(h)],-1))
def between(a,b,k=1.,lim=None):
    """Rotation that takes unit a to unit b, by a share k, at most lim"""
    a=a/np.linalg.norm(a,axis=-1,keepdims=True); b=b/np.maximum(np.linalg.norm(b,axis=-1,keepdims=True),1e-9); c=np.cross(a,b); s=np.linalg.norm(c,axis=-1); an=np.arctan2(s,(a*b).sum(-1)); c=np.where(s[...,None]<1e-6,[1.,0,0],c); an=an*k
    if lim is not None: an=np.minimum(an,lim)
    return rotv(c,an)
T=lambda m:np.swapaxes(m,-1,-2)
mv=lambda m,v:(m@np.asarray(v,float)[...,None])[...,0]
def ease(a,b,x): t=np.clip((np.asarray(x,float)-a)/(b-a),0,1); return t*t*t*(t*(t*6-15)+10)
def wob(t,seed,f=1.): # smooth random in -1..1
    t=np.asarray(t,float)*f; i=np.floor(t).astype(int); u=t-i; u=u*u*(3-2*u); h=lambda n:(np.sin((n+seed*17.3)*127.1)*43758.5453)%1*2-1; return h(i)*(1-u)+h(i+1)*u
CL=None
def clips():
    global CL
    if CL is None: CL=pickle.load(open('/tmp/w/film/cache/clips.pkl','rb'))
    return CL
class Rig:
    def __init__(s,arm,F,t0=0):
        s.arm=arm; s.F=F; s.t=np.arange(F)/FPS+t0; B=arm.data.bones; s.names=[b.name for b in B]; s.id={n:i for i,n in enumerate(s.names)}; s.par=[s.id[b.parent.name] if b.parent else -1 for b in B]; s.rest=np.array([np.array(b.matrix_local) for b in B]); s.R=s.rest[:,:3,:3]; s.H=s.rest[:,:3,3]; s.tail=np.array([b.tail_local[:] for b in B]); n=len(B); s.order=sorted(range(n),key=lambda i:s.depth(i)); s.D=np.tile(np.eye(3),(F,n,1,1)); s.L=np.zeros((F,n,3)); s.pos=np.zeros((F,3)); s.yaw=np.zeros(F); s.pitch=np.zeros(F); s.roll=np.zeros(F); s.scale=1.; s.S={}
    def depth(s,i): d=0; 
    def depth(s,i):
        d=0
        while s.par[i]>=0: i=s.par[i]; d+=1
        return d
    def fk(s):
        G=np.zeros_like(s.D); P=np.zeros_like(s.L)
        for i in s.order:
            p=s.par[i]
            if p<0: G[:,i]=s.D[:,i]; P[:,i]=s.H[i]+s.L[:,i]
            else: G[:,i]=G[:,p]@s.D[:,i]; P[:,i]=P[:,p]+mv(G[:,p],s.H[i]-s.H[p]+s.L[:,i])
        s.G,s.P=G,P; return s
    def world(s): return rotv([0,0,1.],s.yaw)@rotv([1.,0,0],s.pitch)@rotv([0,1.,0],s.roll)
    def towld(s,p): return mv(s.world(),p*s.scale)+s.pos
    def rot(s,b,ax,an): i=s.id[b]; s.D[:,i]=rotv(ax,np.broadcast_to(np.asarray(an,float),(s.F,)))@s.D[:,i]; return s
    def setG(s,i,G): p=s.par[i]; s.D[:,i]=G if p<0 else T(s.G[:,p])@G
    def aim(s,b,child,d,k=1.):
        """Points a bone along d (the character's own space)"""
        s.fk(); i=s.id[b]; j=s.id[child]; cur=mv(s.G[:,i],s.H[j]-s.H[i]); s.setG(i,between(cur,np.broadcast_to(np.asarray(d,float),(s.F,3)),np.broadcast_to(np.asarray(k,float),(s.F,)))@s.G[:,i]); return s
    # --- people
    def play(s,plan,seed=0):
        """plan: list of (time, clip, speed, start fraction, fade seconds, loop)"""
        C=clips(); t=s.t-s.t[0]; Q=None; idx=None
        for k,(at,name,sp,fr,fade,loop) in enumerate(plan):
            c=C[name]; n=len(c['q']); m=(np.maximum(t-at,0))*FPS*sp+fr*(n-1); m=np.mod(m,n-1) if loop else np.minimum(m,n-1.001); a=np.floor(m).astype(int); u=(m-a)[:,None,None]; q=slerp(c['q'][a],c['q'][a+1],u); l=c['l'][a]*(1-u)+c['l'][a+1]*u
            if Q is None: Q,Lc,nm=q,l,c['names']
            else:
                o=[c['names'].index(x) if x in c['names'] else -1 for x in nm]; q=np.stack([q[:,j] if j>=0 else Q[:,i] for i,j in enumerate(o)],1); l=np.stack([l[:,j] if j>=0 else Lc[:,i] for i,j in enumerate(o)],1); w=np.clip((t-at)/max(fade,1e-3),0,1); w=(w*w*(3-2*w))[:,None,None]; Q=slerp(Q,q,w); Lc=Lc*(1-w)+l*w
        for i,b in enumerate(nm):
            if b in s.id: j=s.id[b]; R=s.R[j]; s.D[:,j]=R@q2m(Q[:,i])@R.T; s.L[:,j]=mv(R,Lc[:,i])
        return s
    def breathe(s,rate=.28,amp=1.,seed=0):
        p=np.sin(s.t*6.283*rate+seed*2.1); g=amp*.022
        for b,k in(('spine_02',.6),('spine_03',1.),('neck_01',-1.1)):
            if b in s.id: s.rot(b,[1.,0,0],-g*k*p)
        for x,b in((1,'clavicle_l'),(-1,'clavicle_r')):
            if b in s.id: s.rot(b,[0,1.,0],-x*g*1.3*np.sin(s.t*6.283*rate+seed*2.1-.4))
        sway=wob(s.t,seed+3,.35)*.02*amp; s.rot('spine_01',[0,1.,0],sway); s.rot('pelvis',[0,1.,0],-sway*.5); return s
    def look(s,target,k=1.,lim=1.1,seed=0,eyes=True,head='Head',neck='neck_01',fwd=(0,-1.,0),shy=.0):
        """target: world point(s); eyes lead and the head follows"""
        s.fk(); hi=s.id[head]; tg=np.broadcast_to(np.asarray(target,float),(s.F,3)); W=s.world(); hp=s.P[:,hi]; d=mv(T(W),(tg-s.pos)/s.scale)-hp; d/=np.linalg.norm(d,axis=1)[:,None]
        # the head is slower than the thought
        ds=d.copy(); v=np.zeros(3)
        for f in range(1,s.F): 
            for _ in range(4): acc=(d[f]-ds[f-1 if _==0 else f])*90-v*17; v=v+acc/(FPS*4); ds[f]=(ds[f-1 if _==0 else f])+v/(FPS*4)
        cur=mv(s.G[:,hi],fwd); R=between(cur,ds,np.broadcast_to(np.asarray(k,float),(s.F,)),lim); ni=s.id[neck]; q=m2q(R); I=np.tile([1.,0,0,0],(s.F,1)); half=q2m(slerp(I,q,.4)); s.setG(ni,half@s.G[:,ni]); s.fk(); cur=mv(s.G[:,hi],fwd); s.setG(hi,between(cur,ds,np.broadcast_to(np.asarray(k,float),(s.F,)),lim)@s.G[:,hi]); s.fk()
        if eyes and 'eye_l' in s.id:
            sac=np.stack([wob(np.floor(s.t*1.7+seed*.37),seed+5)*.09,wob(np.floor(s.t*1.7+seed*.37),seed+9)*.05],1)
            for b in('eye_l','eye_r'):
                i=s.id[b]; f0=s.tail[i]-s.H[i]; cur=mv(s.G[:,i],f0); up=mv(s.G[:,hi],[0,0,1.]); rt=np.cross(d,up); dd=d+rt*sac[:,:1]+up*sac[:,1:]; s.setG(i,between(cur,dd,1.,.42)@s.G[:,i])
        return s
    def face(s,frown=0,smile=0,fear=0,jaw=0,close=0,seed=0,wide=0,blinks=True):
        if 'brow_l' not in s.id: return s
        m=s.arm.get('mood',(0,0,0)); f=lambda a:np.broadcast_to(np.asarray(a,float),(s.F,)); frown,smile,fear,jaw,close=[f(a) for a in(frown,smile,fear,jaw,close)]; wide=f(wide)+m[2]*.5
        frown=np.clip(frown+m[0]+.12*wob(s.t,seed+1,.8),-.5,1.6); smile=smile+m[1]+.08*wob(s.t,seed+2,.6)
        b=np.zeros(s.F)
        if blinks:
            rn=np.random.default_rng(seed+77); at=rn.uniform(.3,2.5)
            while at<s.F/FPS+.5: u=(s.t-s.t[0]-at); b=np.maximum(b,np.clip(np.minimum((u+.07)/.07,(.17-u)/.13),0,1)); at+=rn.uniform(1.4,4.2) if rn.random()>.15 else .28
        cl=np.maximum(close,b); s.rot('jaw',[1.,0,0],jaw*.45)
        for sd,x in(('l',1),('r',-1)):
            i=s.id['brow_'+sd]; s.L[:,i]=np.stack([-x*.004*frown,-.001+0*frown,-.0065*frown+.0085*fear+.003*wide],1); s.rot('brow_'+sd,[0,1.,0],x*(-.28*frown+.38*fear)); i=s.id['mouth_'+sd]; s.L[:,i]=np.stack([x*(.004*smile-.003*fear),.001*smile,.0055*smile-.006*fear-.0025*frown],1); lk=0
            if 'eye_'+sd in s.id and hasattr(s,'G'): e=s.id['eye_'+sd]; dz=mv(s.D[:,e],[0,-1.,0])[:,2]; lk=-dz*.8
            s.rot('lid_'+sd,[1.,0,0],.80*cl+(1-cl)*(.14*frown-.24*fear-.36*wide+lk)); s.rot('low_'+sd,[1.,0,0],-(.38*cl+(1-cl)*(.12*frown+.14*smile-.1*fear)))
        return s
    def fingers(s,curl=.35,seed=0):
        for sd,x in(('l',1),('r',-1)):
            for j,f in enumerate(('index','middle','ring','pinky')):
                for k in(1,2,3):
                    b=f'{f}_0{k}_{sd}'
                    if b in s.id: s.rot(b,[0,1.,0],x*(curl*(.7+.12*j)+.1*wob(s.t,seed+j+x*7,.5)))
        return s
    def springs(s,bones,stiff=60,damp=7,grav=.0,wind=None,limit=1.2):
        """Each bone's tip is a weight on a spring, so it lags, overshoots and settles"""
        sub=4; dt=1/(FPS*sub)
        for b in bones:
            if b not in s.id: continue
            s.fk(); i=s.id[b]; p=s.par[i]; W=s.world(); v0=s.tail[i]-s.H[i]; L=np.linalg.norm(v0)*s.scale; Gp=W@s.G[:,p]; hd=s.towld(s.P[:,i]); want=mv(W@s.G[:,i],v0)/np.linalg.norm(v0); x=hd[0]+want[0]*L; v=np.zeros(3); out=np.zeros((s.F,3))
            for f in range(-10,s.F):
                f1=max(f,0); f0=max(f-1,0)
                for q in range(1,sub+1):
                    u=q/sub; h=hd[f0]*(1-u)+hd[f1]*u; w=want[f0]*(1-u)+want[f1]*u; tg=h+w*L; a=(tg-x)*stiff-v*damp+np.array([0,0,-grav]); 
                    if wind is not None: a=a+wind(f1/FPS+s.t[0],x)
                    v=v+a*dt; x=x+v*dt; r=x-h; r=r/np.linalg.norm(r)*L; x=h+r
                out[f1]=(x-hd[f1])/L
            cur=mv(s.G[:,i],v0); s.setG(i,between(cur,mv(T(W),out),1.,limit)@s.G[:,i])
        return s
    def write(s,name=None):
        a=bpy.data.actions.new(name or s.arm.name); s.arm.animation_data_create(); s.arm.animation_data.action=a; fr=np.arange(s.F,dtype=float)
        def put(path,i,v):
            if np.ptp(v)<1e-6: v=v[:1]; x=fr[:1]
            else: x=fr
            c=a.fcurve_ensure_for_datablock(s.arm,path,index=i); c.keyframe_points.add(len(v)); c.keyframe_points.foreach_set('co',np.stack([x,v],1).astype(np.float32).ravel()); c.keyframe_points.foreach_set('interpolation',np.ones(len(v),np.int32)); c.update()
        for i,n in enumerate(s.names):
            R=s.R[i]; q=m2q(R.T@s.D[:,i]@R); 
            for f in range(1,s.F):
                if q[f]@q[f-1]<0: q[f]=-q[f]
            for k in range(4): put(f'pose.bones["{n}"].rotation_quaternion',k,q[:,k])
            l=mv(R.T,s.L[:,i])
            if np.abs(l).max()>1e-6:
                for k in range(3): put(f'pose.bones["{n}"].location',k,l[:,k])
            if n in s.S:
                for k in range(3): put(f'pose.bones["{n}"].scale',k,s.S[n][:,k])
        for k in range(3): put('location',k,s.pos[:,k]); put('scale',k,np.full(1,s.scale))
        s.arm.rotation_mode='XYZ'; E=np.unwrap(np.array([Matrix(m.tolist()).to_euler('XYZ')[:] for m in s.world()]),axis=0)
        for k in range(3): put('rotation_euler',k,E[:,k])
        return s
def stride(name,sc=1.):
    """How fast a clip walks, from the foot that is on the ground"""
    import functools; C=clips()[name]; return {'Walk_Loop':1.25,'Jog_Fwd_Loop':3.0,'Sprint_Loop':5.2}.get(name,0)*sc
# ---------- four legs
def ik2(A,B,C,tgt,pole):
    """Two-bone reach. A,B,C rest points; tgt per frame. Returns the new knee."""
    a=np.linalg.norm(B-A); b=np.linalg.norm(C-B); d=tgt-A; L=np.clip(np.linalg.norm(d,axis=-1),abs(a-b)+1e-3,(a+b)*.999); d=d/np.linalg.norm(d,axis=-1,keepdims=True); x=(a*a-b*b+L*L)/(2*L); h=np.sqrt(np.maximum(a*a-x*x,0)); p=pole-(pole*d).sum(-1,keepdims=True)*d; p/=np.linalg.norm(p,axis=-1,keepdims=True); return A+d*x[...,None]+p*h[...,None]
RATMAP=dict(body='hips',spine=['spine','chest'],neck='neck',head='head',jaw='jaw',tail=[f'tail{i}' for i in range(9)],front=[('shoulder_{}','arm_{}','fore_{}','hand_{}')],hind=[('thigh_{}','shin_{}','foot_{}','toe_{}')],size=1.)
BIGMAP=dict(body='rootx',spine=['spine_02x','spine_03x'],neck='neckx',head='headx',jaw='jaw',tail=[f'c_tail_0{i}x' for i in range(6)],front=[(None,'c_thigh_b_dupli_001{}','thigh_stretch_dupli_001{}','foot_dupli_001{}')],hind=[('c_thigh_b{}','leg_stretch{}','foot{}',None)],size=2.2)
def beast(rig,phase,speed,M=RATMAP,run=1.,seed=0,bob=1.,look=None,feed=0.,sniff=0.,stride_len=None,jaw=0.,rear=0.,tailup=0.):
    """phase: cycles so far (per frame). run: 0 standing, 1 bounding. Paws stay planted while they are down."""
    s=rig; F=s.F; z=M['size']; ph=np.asarray(phase,float); ru=np.broadcast_to(np.asarray(run,float),(F,)); fe=np.broadcast_to(np.asarray(feed,float),(F,)); rr=np.broadcast_to(np.asarray(rear,float),(F,)); st=(stride_len or .42*z)*ru; bi=s.id[M['body']]; w=ph*2*np.pi
    s.L[:,bi]=np.stack([.006*z*np.sin(w)*ru+.004*z*wob(s.t,seed,.5)*(1-ru),0*w-.03*z*rr,(.022*np.sin(w*1+.6)*ru*bob+.004*np.sin(s.t*9+seed)*(1-ru))*z-.02*z*fe+.05*z*rr],1)
    s.rot(M['body'],[1.,0,0],-.16*np.sin(w+.9)*ru*bob+.75*rr); s.rot(M['body'],[0,0,1.],.05*np.sin(w)*ru+.05*wob(s.t,seed+2,.4)*(1-ru))
    for k,b in enumerate(M['spine']): s.rot(b,[1.,0,0],(.26*np.sin(w+1.9+k*.5)*ru*bob+.012*np.sin(s.t*8+seed)*(1-ru))*.6-.0*fe-.12*rr+(.12*fe if k else 0)); s.rot(b,[0,0,1.],.07*np.sin(w-.5*k)*ru+.06*wob(s.t,seed+k,.5)*(1-ru))
    s.rot(M['neck'],[1.,0,0],-.18*np.sin(w+2.1)*ru*bob*.8+.5*fe-.25*rr+.10*wob(s.t,seed+4,.9)*(1-ru)*(1-fe)); s.rot(M['head'],[1.,0,0],-.10*np.sin(w+2.4)*ru*bob+.35*fe-.2*rr+.12*np.sin(s.t*17+seed)*fe+.03*np.sin(s.t*30)*sniff*(1-ru)); s.rot(M['head'],[0,0,1.],.35*wob(s.t,seed+6,.7)*(1-ru)*(1-fe)+.3*wob(s.t,seed+7,2.5)*fe)
    j=.12*ru+.3*np.maximum(0,np.sin(s.t*13+seed))*fe+np.broadcast_to(np.asarray(jaw,float),(F,)); s.rot(M['jaw'],[1.,0,0],j)
    if 'nose' in s.id: s.rot('nose',[1.,0,0],.05*np.sin(s.t*34+seed)*np.clip(wob(s.t,seed+8,1.3)+.6,0,1))
    if look is not None: s.look(look,.8,.9,head=M['head'],neck=M['neck'],eyes=False)
    s.fk()
    for legs,off,fr in((M['front'],(.0,.13),1),(M['hind'],(.52,.62),0)):
        for tmpl in legs:
            for sd,o in(('l',off[0]),('r',off[1])):
                A,Bn,Cn,Dn=[n.format(sd) if n else None for n in tmpl]
                if fr: up=s.id[Bn]; lo=s.id[Cn]; ft=s.id[Dn]
                else: up=s.id[A]; lo=s.id[Bn]; ft=s.id[Cn]
                c=np.mod(ph+o,1.); du=.42; stance=c<du; u=np.where(stance,c/du,(c-du)/(1-du)); fwd=np.where(stance,(.5-u),-.5+ (u*u*(3-2*u)))*st*(du/.42)*1.0; lift=np.where(stance,0,np.sin(np.pi*u)**.8)*.075*z*ru
                rest=s.H[ft]; tgt=rest+np.stack([0*fwd,-fwd,lift],1)
                if fr: tgt=tgt+np.stack([0*rr,-.02*z*rr,.36*z*rr+.03*z*np.sin(s.t*7+seed+(sd=='l'))*rr],1); paw=.02*z*fe*np.sin(s.t*9+(sd=='l')*2); tgt[:,2]+=np.maximum(0,paw)
                hip=s.P[:,up]; A0,B0,C0=s.H[up],s.H[lo],s.H[ft]; pole=(B0-(A0+C0)/2); pole=np.tile(pole+np.array([0,(.05 if fr else -.05)*z,0]),(F,1)); kn=ik2_(hip,A0,B0,C0,tgt,pole)
                G0=between(np.tile(B0-A0,(F,1)),kn-hip); s.setG(up,G0) if True else 0; s.fk(); G1=between(np.tile(C0-B0,(F,1)),tgt-kn); s.setG(lo,G1); s.fk(); roll=np.where(stance,0,np.sin(np.pi*u))*.9*ru*(1 if fr else -.6); s.setG(ft,rotv([1.,0,0],-roll if fr else roll*-1)); s.fk()
    # tail: a wave that travels down it
    for k,b in enumerate(M['tail']):
        s.rot(b,[0,0,1.],(.16*np.sin(w-k*.7)*ru+.13*np.sin(s.t*1.6-k*.55+seed)*(1-.5*ru))*(.4+k*.12)); s.rot(b,[1.,0,0],-(.05 if k<3 else -.02)*ru*(M['size']<2)-tailup*.1*(1 if k<4 else -.7))
    return s
def ik2_(hip,A0,B0,C0,tgt,pole):
    a=np.linalg.norm(B0-A0); b=np.linalg.norm(C0-B0); d=tgt-hip; L0=np.linalg.norm(d,axis=1); L=np.clip(L0,abs(a-b)+1e-3,(a+b)*.998); d=d/L0[:,None]; x=(a*a-b*b+L*L)/(2*L); h=np.sqrt(np.maximum(a*a-x*x,0)); p=pole-(pole*d).sum(1,keepdims=True)*d; p/=np.linalg.norm(p,axis=1,keepdims=True); return hip+d*x[:,None]+p*h[:,None]
def ratface(s,seed=0,back=0.,wide=.55,twitch=1.):
    rn=np.random.default_rng(seed+5); b=np.zeros(s.F); at=rn.uniform(.2,2)
    while at<s.F/FPS+.5: u=s.t-s.t[0]-at; b=np.maximum(b,np.clip(np.minimum((u+.05)/.05,(.13-u)/.1),0,1)); at+=rn.uniform(1.2,4)
    for sd,x in(('l',1),('r',-1)):
        if 'lid_'+sd in s.id: i=s.id['lid_'+sd]; ax=(s.tail[i]-s.H[i]); s.rot('lid_'+sd,ax,(wide*(1-b)-.5*b)*x)
        if 'ear_'+sd in s.id: tw=np.clip(wob(s.t,seed+x*3,3.)-.45,0,1)*1.2*twitch; s.rot('ear_'+sd,[1.,0,0],-.7*np.asarray(back)-.35*tw); s.rot('ear_'+sd,[0,0,1.],x*(.3*np.asarray(back)+.4*tw))
        if 'eye_'+sd in s.id: s.rot('eye_'+sd,[0,0,1.],.12*wob(np.floor(s.t*1.3),seed+3)); s.rot('eye_'+sd,[1.,0,0],.08*wob(np.floor(s.t*1.3),seed+4))
    return s
