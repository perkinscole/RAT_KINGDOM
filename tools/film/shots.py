"""The 17 shots. python shots.py NAME [first last step] renders frames; NAME test N renders N stills across it."""
import sys; sys.path.insert(0,'/tmp/w/film')
from world import *
import os,time
rng=np.random.default_rng(12); SH={}
lerp=lambda a,b,u:a+(b-a)*u
mixv=lambda a,b,u:[lerp(x,y,u) for x,y in zip(a,b)]
sm=lambda u:(lambda t:t*t*(3-2*t))(min(1,max(0,u)))
soft=lambda u:sm(u)*.7+u*.3
def hand(q,t,a=.012): # a held camera breathes
    q=list(q); 
    for i in range(3): q[i]+=a*float(wob(t+3,i+1,.7)); q[3+i]+=a*2.2*float(wob(t+3,i+11,.9))
    return q
def shot(name,a,b):
    def d(fn): SH[name]=(a,b,fn); return fn
    return d
def sun(frm,power,col,soft_=.03): return light('SUN',G(*frm),(0,0,0),power,col,soft_)
def hum(name,L,x,z,yaw,plan,F,speed=0,y=0,seed=0,scale=1.,look=None,mood={},spr=True,k=1.,pre=None,curl=.25,t0=0,path=None,breathe=1.):
    a,p,c=(person(name,L) if isinstance(L,dict) else L); s=Rig(a,F+1,t0); s.play(plan,seed); s.scale=scale; tt=np.arange(F+1)/FPS; s.yaw[:]=yaw; sp=np.broadcast_to(np.asarray(speed,float),(F+1,)); d=np.concatenate([[0],np.cumsum(sp[:-1])/FPS]); s.pos=np.stack([x+np.sin(yaw)*d,-(z+np.cos(yaw)*d),np.full(F+1,float(y))],1)
    if path is not None: s.pos,s.yaw=path
    s.breathe(.27+.05*np.sin(seed),breathe,seed); s.fingers(curl,seed)
    if pre: pre(s)
    if look is not None: s.look(look,k,1.,seed)
    else: s.fk()
    s.face(seed=seed,**mood)
    if spr: s.springs(['Cape','Hem','Mantle'],38,6)
    s.write(); return s
def rat(name,look,F,plague=0,hairs=60000,seed=0,x=0,z=0,yaw=0,y=0,scale=1.,speed=0.,feed=0.,rear=0.,lookat=None,wide=.6,back=0.,jaw=0.,t0=0,pitch=0,path=None,thick=1.,tailup=0.,wet=.1,sniff=1.):
    a,p,c=build(name,look,hairs,plague=plague,seed=seed,thick=thick,wet=wet); s=Rig(a,F+1,t0); s.scale=scale; tt=np.arange(F+1)/FPS; sp=np.broadcast_to(np.asarray(speed,float),(F+1,)); d=np.concatenate([[0],np.cumsum(sp[:-1])/FPS]); run=np.clip(sp/2.,0,1); s.yaw[:]=yaw; s.pitch[:]=pitch; s.pos=np.stack([x+np.sin(yaw)*d,-(z+np.cos(yaw)*d),np.full(F+1,float(y))],1)
    if path is not None: s.pos,s.yaw,s.pitch=path
    beast(s,d/scale+seed*.37,None,run=run,seed=seed,look=lookat,feed=feed,rear=rear,jaw=jaw,tailup=tailup,sniff=sniff); ratface(s,seed,back=np.maximum(back,run*.8),wide=wide); s.springs(['ear_l','ear_r'],170,13); s.write(); return s
class Crowd:
    """A few fully animated rats, borrowed over and over"""
    def __init__(s,F,mode='run',n=6,plague=0.,speed=3.,hairs=26000,seed=0,t0=0,looks=('rat','grey','brown','rat','plague','rat')):
        s.c=[]; s.speed=speed
        for i in range(n):
            nm=f'crowd {mode}{i}'; a,p,c=build(nm,looks[i%len(looks)],hairs,h=.006,plague=.55*plague*(.6+.4*((i*7)%3)/2),seed=seed+i,thick=2.3,wet=.1+plague*.12); r=Rig(a,F+1,t0); t=np.arange(F+1)/FPS; run=1. if mode=='run' else 0.; beast(r,t*speed+i/n,None,run=run,seed=i*3+seed,feed=1. if mode=='feed' else 0.,rear=(ease(.2,.9,t+.0*i)*(.5+.5*np.sin(t*.9+i)) if mode=='rear' else 0.)); ratface(r,i+seed,back=.8*run,wide=.7); r.write(); hidecol(c); s.c.append(c)
    def put(s,i,pos,yaw,scale=1.,pitch=None):
        e=instance(s.c[i%len(s.c)]); pos=np.asarray(pos,float)
        if pos.ndim==1: e.location=pos; e.rotation_euler=(0,0,yaw); e.scale=(scale,)*3
        else: keys(e,'location',pos); e.scale=(scale,)*3; keys(e,'rotation_euler',np.stack([np.zeros(len(pos)) if pitch is None else pitch,np.zeros(len(pos)),np.unwrap(yaw)],1))
        return e
    def stream(s,n,F,path,secs,gap,t0=0.,scale=(.75,1.05),seed=0,first=0):
        """path(u,i)->game x,y,z; rats set off one after another"""
        t=np.arange(F+1)/FPS+t0
        for i in range(n):
            u=(t-i*gap)/secs
            if u[-1]<=0 or u[0]>=1: continue
            uu=np.clip(u,0,1); P=np.array([G(*path(q,i)) for q in uu]); Q=np.array([G(*path(min(1,q+.012),i)) for q in uu]); R_=np.array([G(*path(max(0,q-.012),i)) for q in uu]); d=Q-R_; yaw=np.arctan2(d[:,0],-d[:,1]); pit=np.arctan2(-d[:,2],np.hypot(d[:,0],d[:,1])+1e-6)*-1.; sc=scale[0]+(scale[1]-scale[0])*((i*37)%11)/10; e=s.put(i+first,P,yaw,sc,-pit*-.8); on=(u>0)&(u<1); keys(e,'scale',np.where(on,sc,1e-4)[:,None].repeat(3,1))
def bodies(n,area,F,sick=1.,seed=0,looks=('farmer','goodwife','baker','smith','widow')):
    """The fallen, each posed once and laid out many times"""
    cs=[]
    for j,k in enumerate(looks):
        for v in range(2):
            a,p,c=person(f'dead {k}{v}',{**LOOKS[k],'sick':sick,'hat':LOOKS[k]['hat'] if v else 'none'}); s=Rig(a,1,j*3+v); s.play([(0,'Death01',1,.999,.1,False)]); r=np.random.default_rng(j*7+v)
            for b in('upperarm_l','upperarm_r','lowerarm_l','lowerarm_r','Head','neck_01','spine_02','thigh_l','thigh_r'): s.rot(b,r.normal(size=3),r.uniform(-.35,.35))
            s.fingers(.5,j); s.fk(); s.face(jaw=.8,close=.5+.5*v,blinks=False); s.fk(); lo=s.P[0,:,2].min(); s.pos[:,2]=0; s.write(); hidecol(c); cs.append(c)
    r=np.random.default_rng(seed)
    for i in range(n): x,z,y=area(i,r); e=instance(cs[i%len(cs)]); e.location=G(x,y,z); g=looks[(i%len(cs))//2] in('goodwife','widow'); e.rotation_euler=(r.uniform(-.1,.1),r.uniform(-.1,.1),np.pi+r.uniform(-1.2,1.2) if g else r.uniform(0,6.28))
    return cs
def fires(D,cam,F,h=.9,w=.62,power=95,far=60):
    for i,f in enumerate(D['fires']):
        if f[3]==0: flame(*G(f[0],1.2,f[2]),h=h,w=w,cam=cam,power=power,seed=i,F=F)
def townsky(moon=(-10,45,-132),mr=.055,**k): a=dict(low=(.06,.075,.115),high=(.01,.014,.03),cloud=(.045,.055,.08),lit=(.3,.36,.5),halo=.35,cover=.45); a.update(k); return sky(a.pop('low'),a.pop('high'),moon=G(*moon),mr=mr,**a)
def base(): S=bpy.context.scene; S.render.fps=24; S.frame_start=0; S.render.use_motion_blur=True; S.render.motion_blur_shutter=.45; S.render.use_persistent_data=True
# ---------------------------------------------------------------- the shots
@shot('ships',3.2,10.44)
def _(F,T0):
    O,D=loadset('sea'); sea(size=70,rep=5,F=F,t0=T0,height=.8,chop=1.25); cam=shoot(lambda u,t:hand(mixv([1,2.6,14,5,17,-60,36,38],[2.6,1.7,10.5,1,8.4,-30,42,30],soft(u)),t,.05),F)
    for i in range(5): sail(O[f'ship{i}'],D['ships'][i],T0,F,1.1,i,1.5)
    sky((.035,.05,.085),(.006,.01,.022),cloud=(.012,.016,.028),lit=(.34,.42,.6),moon=G(15,33,-132),mr=.085,halo=.55,cover=.5,strength=1.); sun((15,33,-60),2.6,(.72,.82,1)); sun((-14,14,40),1.1,(.55,.7,1),.3); lens((.035,.05,.085),18,150,.72,.5,.4,((.86,.95,1.12),(1.04,1.02,.98)))
@shot('orient',10.44,15.65)
def _(F,T0):
    O,D=loadset('orient'); sea(size=60,rep=4,F=F,t0=T0,height=.28,chop=1.,seed=3,deep=(.006,.013,.014)); cam=shoot(lambda u,t:hand(mixv([-1.4,1.3,8.5,1,4.6,-20,38,17],[2.8,3.6,14,0,7.4,-30,40,24],soft(u)),t,.03),F); dof(4)
    for i in range(3): sail(O[f'ship{i}'],D['ships'][i],T0,F,.5,i,.8)
    m=material('paper',lambda N:N('MixShader',i_0=.3,i_1=N('Emission',Color=(1,.36,.07,1),Strength=N('MapRange',Value=N('SeparateXYZ',2,Vector=N('TexCoord',0)),To_Min=11,To_Max=3.)),i_2=N('BsdfTranslucent',Color=(1,.6,.3,1)))); pr=spline([(.02,0),(.15,.02),(.2,.2),(.17,.38),(.09,.44)],14); a=np.linspace(0,6.2832,20,endpoint=False); v=np.array([(np.cos(t)*r,np.sin(t)*r,z) for r,z in pr for t in a]); f=[(i*20+j,i*20+(j+1)%20,(i+1)*20+(j+1)%20,(i+1)*20+j) for i in range(13) for j in range(20)]
    for i,(x,y,z) in enumerate(D['lamps']+[[-7,.35,-4],[4,.35,-1.5],[7,.35,-5]]): o=mesh('lamp',v,f,m); t=T0+np.arange(F+1)/FPS; keys(o,'location',np.stack([x+(t-T0)*.25,0*t-z,y-.2+.08*np.sin(t*1.3+x)],1)); (light('POINT',(0,0,0),(0,0,1),5,(1,.45,.15),.15) if i%2==0 else light('POINT',(0,0,0),(0,0,1),3,(1,.45,.15),.15)).parent=o
    light('POINT',G(13.5,5,-9),(0,0,0),260,(1,.55,.25),.6); light('POINT',G(-13,7,-20),(0,0,0),420,(1,.55,.25),.6); sky((.16,.12,.13),(.022,.024,.045),cloud=(.05,.045,.06),lit=(.6,.48,.42),moon=G(-6,40,-125),mr=.062,mcol=(1,.86,.62),halo=.5,cover=.42); sun((-16,26,-30),1.6,(1,.84,.68)); sun((16,14,30),.7,(.6,.66,1),.4); lens((.12,.1,.115),16,120,.86,.55,.35,((.92,.95,1.12),(1.08,1.,.9)))
@shot('hold',15.65,19.2)
def _(F,T0):
    O,D=loadset('hold'); B_=D['box']; bx=G(*B_['pos']); O['box'].location=bx; O['box'].rotation_euler=(0,0,B_['ry']); t=np.arange(F+1)/FPS; cam=shoot(lambda u,t:hand(mixv([-2.6,1.45,2.6,-1.8,.65,-3.4,34,5.7],[.25,1.32,1.75,1.05,.93,-2.3,29,3.75],sm(u*1.3)),t,.03),F); dof(2.2)
    op=ease(1.75,2.5,t)*.13+.012*np.sin(t*21)*ease(1.7,2.2,t); l=O['lid']; l.parent=O['box']; keys(l,'location',np.stack([0*t,0*t,B_['h']+op],1)); keys(l,'rotation_euler',np.stack([op*1.1,0*t,0*t],1)); c=np.cos(B_['ry']); s=np.sin(B_['ry'])
    for i,(dx,dz,k) in enumerate(((-.2,-.02,'rat'),(.24,.06,'plague'))): p=G(B_['pos'][0]+dx*c+.05*s,B_['h']-.36,B_['pos'][2]-.12+dz); rat(f'peek{i}',k,F,seed=i+2,path=(np.stack([p[0]+0*t,p[1]-.35*0+0*t,p[2]-.32+.30*ease(1.9+i*.25,2.7+i*.2,t)],1),np.full(F+1,B_['ry']+(-.15 if i else .2)),np.full(F+1,.12)),plague=.5*i,hairs=60000,scale=.72,wide=.9)
    lk=O['lamp']; a=np.sin((T0+t)*1.5)*.16; keys(lk,'rotation_euler',np.stack([.04*np.sin((T0+t)*1.1),a,0*t],1)); lk.location=G(*D['lamp']); p=light('POINT',(0,0,-1.42),(0,0,-3),170,(1,.62,.3),.07); p.parent=lk; light('AREA',G(3.8,3.0,3.2),G(.9,.8,-2),120,(.5,.64,1),1.4); light('AREA',G(-1.6,2.9,1.6),G(.8,.7,-2.4),95,(1,.66,.34),.8); coins((-1.8,-3.4),1.7,15000); light('AREA',G(-3.2,2.5,.2),G(-1.7,.4,-3.),85,(1,.74,.42),.5); light('AREA',G(4.6,2.4,-7),G(0,.6,-2.5),160,(1,.45,.16),.7); world((.02,.013,.01),1.); fogbox(.03,(1,.85,.65),(-7,-3,-.3),(7,12,5.4),.3); embers(60,(-3,-1.5,.3),(3,5,3),F,T0,.0028,.08,4,.05,3.); lens((0,0,0),60,300,0,.5,.45,((1,.93,.85),(1.05,1,.92)),thresh=1.6)
def loot():
    m=M_('gold').copy(); m.name='loot'
    for n in m.node_tree.nodes:
        if n.type=='BSDF_PRINCIPLED':
            for k,v in(('Metallic',.55),('Roughness',.3),('Base Color',(.92,.5,.08,1))):
                for l in list(n.inputs[k].links): m.node_tree.links.remove(l)
                n.inputs[k].default_value=v
    return m
def coins(c,r,n):
    """A slumped heap of loose coins over the old mound: ridges and a spill towards the crate, each coin lying on the slope with its own tilt"""
    bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); S=bpy.context.scene; rr=np.random.default_rng(3); N=61; g=np.linspace(-r*1.35,r*1.35,N); base=np.zeros((N,N))
    for i in range(N):
        for j in range(N):
            hit,p,*_=S.ray_cast(dg,Vector((c[0]+g[i],-(c[1]+g[j]),1.5)),Vector((0,0,-1))); base[i,j]=p.z if hit and np.hypot(g[i],g[j])<r*1.02 and p.z<1.1 else 0
    P=np.pad(base,2,mode='edge'); med=np.median(np.stack([P[a:a+N,b:b+N] for a in range(5) for b in range(5)]),0); X,Z=np.meshgrid(g,g,indexing='ij'); H=med+.075*(med>.05)
    for x,z,h,w in ((.75,.95,.3,.42),(-.7,.75,.24,.34),(1.25,.2,.26,.36),(.15,.3,.16,.3),(-.35,-.2,.2,.32),(.35,1.45,.12,.3)): H=np.maximum(H,0)+h*np.exp(-((X-x)**2+(Z-z)**2)/(w*w))*(1 if h<.2 else .9)
    for k in range(14): a=rr.uniform(0,6.28); f=rr.uniform(3,11); H=H+np.sin(X*np.cos(a)*f+Z*np.sin(a)*f+k)*.05/f**.5*np.clip(H*5,0,1)
    H=np.where(H<.035,-.05,H); at=lambda A,x,z:(lambda u,v:(lambda i,j,a,b:A[i,j]*(1-a)*(1-b)+A[i+1,j]*a*(1-b)+A[i,j+1]*(1-a)*b+A[i+1,j+1]*a*b)(int(u),int(v),u%1,v%1))(np.clip((x-g[0])/(g[1]-g[0]),0,N-1.01),np.clip((z-g[0])/(g[1]-g[0]),0,N-1.01))
    mesh('heap',np.stack([X+c[0],-(Z+c[1]),H-.012],-1).reshape(-1,3),[(i*N+j,i*N+j+1,(i+1)*N+j+1,(i+1)*N+j) for i in range(N-1) for j in range(N-1) if max(H[i,j],H[i+1,j],H[i,j+1],H[i+1,j+1])>0],loot())
    vs=[];fs=[]; a=np.linspace(0,6.2832,14,endpoint=False); k=0
    for i in range(n):
        q=rr.uniform(0,6.28); d=r*1.32*rr.random()**.55; x,z=np.cos(q)*d,np.sin(q)*d; h=at(H,x,z); on=h>.03
        if not on and (rr.random()<.9 or d>r*1.3): continue
        e=.05; nn=Vector((at(H,x-e,z)-at(H,x+e,z),at(H,x,z+e)-at(H,x,z-e),2*e)).normalized() if on else Vector((0,0,1)); nn=(nn+Vector(rr.normal(size=3)*(.3 if on else .03))).normalized(); M=nn.to_track_quat('Z','Y').to_matrix(); R0=rr.uniform(.03,.046); p=Vector((c[0]+x,-(c[1]+z),(h if on else .004)+rr.random()*.03*on))
        ring=[(np.cos(t)*R0,np.sin(t)*R0,y) for y in(0,.008) for t in a]; vs+=[tuple(p+M@Vector(w)) for w in ring]; b=k*28; fs+=[tuple(range(b+14,b+28)),tuple(range(b+13,b-1,-1))]+[(b+j,b+(j+1)%14,b+14+(j+1)%14,b+14+j) for j in range(14)]; k+=1
    mesh('coins',np.array(vs),fs,loot(),smooth=False)
def crate(sz=.6):
    O,D=loadset('hold',skip=('set','lamp')); e=O['box']; O['lid'].parent=e; O['lid'].location=(0,0,D['box']['h']); e.scale=(sz/D['box']['size'],)*3; return e
@shot('dock',19.2,23.66)
def _(F,T0):
    O,D=loadset('dock',skip=('box','lid')); cobbles((95,28),(0,-6.5),(1.1,1,.88),.45); sea(size=60,rep=3,at=(0,60),F=F,t0=T0,height=.2,chop=.9,seed=5); cam=shoot(lambda u,t:hand(mixv([-5,3.6,7.4,1.0,1.9,-8,40,12.5],[-1.5,1.6,6.9,1.0,1.15,-5,36,7.2],soft(u)),t,.03),F); dof(3.2)
    for i in range(3): sail(O[f'ship{i}'],D['ships'][i],T0,F,0,i,.5)
    car=[('smith',1.4,-4,0,0.),('farmer',1.7,-1.9,.1,.4),('baker',.1,.9,-.2,.7)]; t=np.arange(F+1)/FPS
    def hold(s):
        for n,sd in(('l',1),('r',-1)): s.aim('upperarm_'+n,'lowerarm_'+n,[sd*.28,-.55,-.8]); s.aim('lowerarm_'+n,'hand_'+n,[-sd*.05,-1.,.05])
        s.rot('spine_01',[1.,0,0],-.1)
    for i,(k,x,z,yaw,ph) in enumerate(car):
        s=hum('car%d'%i,LOOKS[k],x,z,yaw,[(0,'Walk_Loop',.82,ph,.1,True)],F,1.0,seed=i,pre=hold,look=G(-2+i,1.2,9),mood=dict(frown=.2,smile=.2),k=.5); b=crate(.62); s.fk(); hp=(s.towld(s.P[:,s.id['hand_l']])+s.towld(s.P[:,s.id['hand_r']]))/2; keys(b,'location',hp+np.array([np.sin(yaw)*.12,-np.cos(yaw)*.12,-.18])); b.rotation_euler=(0,0,yaw)
    W=G(1.5,1.2,-3)
    hum('merch',{**LOOKS['baker'],'cloth':'#8c6a1e','apron':0,'seed':21,'hat':'cap','hatc':'#5a1f1f','beard':.05,'face':dict(fat=1,nose=1.3,jaw=1.1,age=.4)},-2.9,1.1,.9,[(0,'Idle_Talking_Loop',1,.1,.1,True)],F,seed=5,look=W,mood=dict(smile=1.,wide=.4,jaw=.25*np.abs(wob(t,3,5))))
    hum('watch',LOOKS['goodwife'],-4.1,-.2,1.3,[(0,'Yes',.8,.2,.1,True)],F,seed=6,look=W,mood=dict(smile=.8,wide=.4)); hum('old',LOOKS['widow'],5,-1.4,-1.1,[(0,'Idle_Talking_Loop',.8,.5,.1,True)],F,seed=8,look=G(0,1.3,0),mood=dict(frown=.7))
    fires(D,cam,F); townsky((-34,34,-120),.055,low=(.085,.1,.14)); sun((-20,26,-20),1.7,(.7,.8,1)); light('AREA',G(-6,4.5,9),G(0,1,-1),900,(1,.76,.52),2.2); light('AREA',G(9,6,-8),G(0,1,-1),420,(.5,.66,1),2.); lens((.065,.08,.115),18,110,.85,.4,.35,((.9,.96,1.1),(1.06,1.,.93)))
@shot('crate',23.66,31.1)
def _(F,T0):
    O,D=loadset('dock'); cobbles((95,28),(0,-6.5),(1.1,1,.88),.45); sea(size=60,rep=3,at=(0,60),F=F,t0=T0,height=.2,chop=.9,seed=5); t=np.arange(F+1)/FPS; T1=3.84; J=lambda t,a,k:k*np.exp(-max(t-a,0)*5)*(t>a)
    def path(u,t):
        q=mixv([2.0,1.15,5.6,0,1.15,.2,36],[.75,1.0,3.9,0,.98,.5,30],sm((t-1)/2.6)); q=mixv(q,[.35,.62,7.4,0,1.15,0,42],sm((t-3.84)/1.0)); q=hand(q,t,.018); j=J(t,1.34,.05)+J(t,3.84,.09); q[0]+=j*np.sin(t*71); q[1]+=j*np.cos(t*83); q[4]+=j*np.sin(t*97); return q+[lerp(5.3,3.3,sm((t-1)/2.6)) if t<3.84 else 5.2]
    cam=shoot(path,F); dof(2.4)
    for i in range(3): sail(O[f'ship{i}'],D['ships'][i],T0,F,0,i,.5)
    B_=D['box']; h=B_['h']; fall=np.clip(t/1.34,0,1); y=(1-fall**2)*3.4; bo=np.where(t>1.34,.05*np.abs(np.sin((t-1.34)*14))*np.exp(-(t-1.34)*7),0); rat_=np.where((t>2)&(t<T1),np.sin(t*46)*.035*np.clip((t-2)/1.8,0,1),0); b=O['box']; keys(b,'location',np.stack([0*t,-.6+0*t,y+bo],1)); b.rotation_mode='XYZ'; keys(b,'rotation_euler',np.stack([.03*rat_,.06*np.sin(t*4)*(1-fall)+rat_*.3,.25+rat_],1)); l=O['lid']; off=np.maximum(t-T1,0); pk=ease(2.2,2.8,t)*.12+np.abs(rat_)*1.5; c,s_=np.cos(.25),np.sin(.25)
    keys(l,'location',np.stack([0*t-off*1.7,-.6+off*2.8,y+bo+h+pk*(off==0)+np.maximum(off*7-off**2*9.8,.06-y-bo-h)*(off>0)],1)); l.rotation_mode='XYZ'; keys(l,'rotation_euler',np.stack([pk*.8+off*6*(off<.95)+5.7*(off>=.95),off*2.3*(off<.95)+2.2*(off>=.95),.25+off],1))
    rp=rat('peek','rat',F,seed=3,path=(np.stack([.05+0*t,-.62-.12*ease(2.3,3,t),y+bo+h-.72+.30*ease(2.3,3.1,t)+.05*rat_],1),np.full(F+1,.25),np.full(F+1,.15)),hairs=90000,scale=.8,wide=.95)
    rp.arm.hide_render=False; e=[o for o in rp.arm.children_recursive]; 
    for o in e: o.hide_render=False; o.keyframe_insert('hide_render',frame=int(T1*24)); o.hide_render=True; o.keyframe_insert('hide_render',frame=int(T1*24)+1)
    cr=Crowd(F,'run',7,.15,3.6,26000)
    def pth(w,i): a=(i*2.4)%6.283; fr=.62*np.sin(a) if i%3 else a; d=w*9.5; return [np.sin(fr)*d,max(0,h-.25+w*9.5-w*w*62),.6+np.cos(fr)*d]
    cr.stream(120,F,pth,1.9,.026,-T1,(.62,.95))
    C_=G(0,.9,.6); run_at=T1+.75
    for i,(k,x,z,yaw,cl) in enumerate([('baker',-1.95,.2,1.5,'Idle_Talking_Loop'),('goodwife',2.05,-.1,-1.4,'Idle_Loop'),('farmer',1.1,-1.7,-.45,'Yes'),('smith',-1.05,-2.,.4,'Idle_Loop')]):
        away=np.arctan2(x,z-.6); tr=ease(run_at-.1,run_at+.35,t); dy=(away-yaw+np.pi)%(2*np.pi)-np.pi; yw=yaw+dy*tr; v=4.6*ease(run_at,run_at+.5,t); px=x+np.cumsum(np.sin(yw)*v)/FPS; pz=z+np.cumsum(np.cos(yw)*v)/FPS; fr=ease(2.2,3.2,t)*.5+ease(T1-.02,T1+.15,t)*.7; look=np.where((t<run_at)[:,None],C_,np.stack([px*4,-pz*4,1.3+0*t],1))
        hum('by%d'%i,LOOKS[k],x,z,yaw,[(0,cl,1,.2*i,.1,True),(T1+.02*i,'Hit_Chest',.55,0,.08,False),(run_at,'Sprint_Loop',1,.2*i,.2,True)],F,seed=i,look=look,mood=dict(fear=fr,smile=np.clip(.6-t*.3,0,1),wide=fr,jaw=ease(T1,T1+.12,t)*.9),path=(np.stack([px,-pz,0*t],1),yw))
    fires(D,cam,F); townsky((-34,34,-120),.055,low=(.07,.085,.125)); sun((-20,26,-6),1.3,(.7,.8,1)); light('AREA',G(-5,4,6.5),G(0,.8,.4),620,(1,.74,.48),1.5); light('AREA',G(5.5,3,5),G(0,.8,0),150,(.6,.74,1),2); light('AREA',G(5,5,-6),G(0,1,0),420,(.48,.64,1),1.6); light('POINT',G(0,.35,.6),(0,0,0),6,(1,.3,.08),.1); lens((.055,.07,.105),14,100,.86,.4,.42,((.9,.96,1.1),(1.06,1.,.93)))
@shot('curse',31.1,34.7)
def _(F,T0):
    O,D=loadset('street'); cobbles(); t=np.arange(F+1)/FPS; cam=shoot(lambda u,t:hand(mixv([.7,.5,4.6,0,1.35,-14,40,8],[-.45,.62,2.8,0,1.3,-10,38,6.5],soft(u)),t,.03),F); dof(3.4)
    for i,(k,x,z,when) in enumerate([('farmer',-1.6,-4.4,.9),('smith',1.3,-3.4,1.55),('baker',.1,-7.6,.55),('widow',-2.7,-9.6,2.0),('goodwife',2.6,-8.4,1.2),('farmer',.9,-12,1.8),('goodwife',-1.2,-13,.7)]):
        yaw=.15*(-1)**i; sp=1.05*(1-ease(when-.25,when+.2,t)); co=ease(when-.8,when-.1,t); L={**LOOKS[k],'sick':.55,'seed':i+30}; 
        if i>4: L['cloth']='#4a5560'
        def cough(s,when=when,co=co,turn=(2.5,-2.1,1.9,-2.3,2.2,-1.8,2.0)[i]): s.yaw[:]=s.yaw+turn*ease(when-.15,when+.75,t); s.rot('spine_02',[1.,0,0],-.35*co*(1+.3*np.sin(t*22))); s.rot('neck_01',[1.,0,0],-.2*co)
        hum('v%d'%i,L,x,z,yaw,[(0,'Walk_Loop',.8*(.9+.03*i),i*.13,.1,True),(when,'Death01',1.05,0,.22,False)],F,sp,seed=i,pre=cough,mood=dict(fear=.4+co*.8,jaw=co*.8,close=ease(when+1.,when+1.5,t)*.9),look=G(x*.6,.9,3),k=1-ease(when,when+.4,t))
    cr=Crowd(F,'run',7,.3,3.4,26000); cr.stream(95,F,lambda w,i:[np.sin(i*12.9)*4.1+np.sin(w*9+i)*.4,0,-46+w*56],56/3.4/3.4*1.,.05,12.,(.7,1.05)); fires(D,cam,F); townsky(); sun((-8,26,-16),1.5,(.68,.78,1)); light('AREA',G(-3.4,4.4,3),G(0,1.,-5),900,(1,.74,.48),1.8); light('AREA',G(3,7,-16),G(0,1,-5),900,(.45,.62,1),2.5); lens((.045,.055,.085),9,80,.9,.4,.42,((.9,.96,1.1),(1.06,1.,.93)))
def deadarea(i,r):
    side=1 if i%2 else -1; z=1.5-r.random()*44; d=r.random()**1.3*3.1; 
    if i<7: z=[1.0,-.6,-2.3,-3.8,-1.6,-5,-6.4][i]; d=[1.2,1.7,2.6,.8,1.0,2.4,1.5][i]
    return side*(4.4-d),z,.02+max(0,.8-d)*r.random()*.9
@shot('bodies',34.7,40.6)
def _(F,T0):
    O,D=loadset('street'); cobbles(wet=.75); cam=shoot(lambda u,t:hand(mixv([.3,.62,3.8,-.2,1.2,-18,40,4.6],[0,5.2,8.8,0,2.6,-24,42,14],soft(u)),t,.02),F); dof(3.6)
    bodies(120,deadarea,F); [pool((-1)**i*(1.3+rng.random()*1.8),1.5+i*1.9,rng.uniform(.35,.95),i) for i in range(14)]; cr=Crowd(F,'run',5,.35,2.2,26000); cr.stream(40,F,lambda w,i:[np.sin(i*12.9)*3.2+np.sin(w*14+i)*.5,0,5-w*50],50/2.2,.55,13.,(.7,1.)); fe=Crowd(F,'feed',4,.4,1.,26000,40)
    for i in range(16): x,z,_=deadarea(i+3,np.random.default_rng(i+50)); fe.put(i,G(x*.86,0,z+.5),rng.uniform(0,6.28),.85)
    fires(D,cam,F); townsky(low=(.085,.09,.11),lit=(.34,.36,.42)); sun((-10,26,-8),1.6,(.76,.82,1)); light('AREA',G(4,7,9),G(0,.5,-4),900,(1,.76,.52),3); light('AREA',G(-3,8,-22),G(0,1,-6),1100,(.48,.62,1),3); lens((.07,.075,.09),12,85,.9,.35,.42,((.92,.96,1.06),(1.03,1.,.95)),.86)
@shot('eyes',40.6,45.9)
def _(F,T0):
    t=np.arange(F+1)/FPS; cam=shoot(lambda u,t:hand(mixv([.52,.50,-1.42,.115,.475,-2.16,17,.76],[0,1.15,3.2,0,.95,-8,38,5.],sm((u-.38)/.62)),t,.006),F); dof(2.8)
    r=rat('one','plague',F,1.,150000,seed=5,x=0,z=-2.75,yaw=.12,wide=np.where(t<.95,-.45,.75)+np.where((t>1.75)&(t<1.88),-1.2,0),lookat=G(0,.4,-1.4),wet=.5); em=bpy.data.materials['one eye']; 
    for n in em.node_tree.nodes:
        if n.type=='MATH' and n.operation=='MULTIPLY': q=n.inputs[0]; q.default_value=0; q.keyframe_insert('default_value',frame=int(2.3*24)); q.default_value=5.; q.keyframe_insert('default_value',frame=int(3.0*24))
    em2=material('lit eye',lambda N:N('Emission',Color=(1,.40,.06,1),Strength=9.)); 
    g=bpy.data.meshes.new('e'); import bmesh; bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=2,radius=.02); bm.to_mesh(g); bm.free(); g.materials.append(em2); rr=np.random.default_rng(4)
    for i in range(430):
        f=i/430; z=-4.2-f**1.2*30-rr.random()*1.5; x=(rr.random()-.5)*(5+f*60); y=.28+rr.random()*.55+f*f*5; at=2.5+2.0*(rr.random()**.5)*(.4+.6*f); q=(1.05+f*1.6); bl=rr.uniform(at+.4,at+4); sc=ease(at,at+.12,t)*(1-np.clip(1-np.abs(t-bl)/.09,0,1)); ya=rr.uniform(-.5,.5)
        for s in(-1,1): o=link(bpy.data.objects.new('e',g)); o.location=G(x+s*.058*q*np.cos(ya),y,z+s*.058*q*np.sin(ya)); keys(o,'scale',np.stack([sc*q,sc*q,sc*q*.72+1e-4],1)); o.visible_diffuse=False
    fe=Crowd(F,'idle',5,.8,1.,26000,60)
    for i in range(34): fe.put(i,G((rr.random()-.5)*9,0,-4-rr.random()*6),rr.uniform(-.5,.5),rr.uniform(.8,1.1))
    cobbles(wet=.8); world((.0016,.0018,.003),1.); a=light('AREA',G(1.3,1.2,-2.9),G(0,.4,-2.3),26,(.5,.66,1),.4); keys(a.data,'energy',26*ease(.2,1.2,t)); b=light('AREA',G(-1.0,.55,-3.4),G(0,.38,-2.3),9,(1,.35,.12),.3); keys(b.data,'energy',16*ease(.6,1.3,t)); g_=light('AREA',G(.75,.95,-1.35),G(.1,.45,-2.2),3.2,(1,.55,.25),.16); keys(g_.data,'energy',3.2*ease(.5,1.2,t)); light('AREA',G(0,9,-20),G(0,0,-6),260,(.35,.5,1),4); lens((.004,.005,.009),5,60,.8,.6,.3)
@shot('pestilence',46.2,49.58)
def _(F,T0):
    O,D=loadset('dock',skip=('box','lid')); cobbles((95,28),(0,-6.5),(1.1,1,.88),.7); sea(size=60,rep=3,at=(0,60),F=F,t0=T0,height=.2,chop=.9,seed=5); cam=shoot(lambda u,t:hand(mixv([-3.6,.75,6.6,.2,1.3,-6,38,4.2],[1.6,2.9,9.2,.4,1.5,-8,40,9.],soft(u)),t,.03),F); dof(2.8)
    for i in range(3): sail(O[f'ship{i}'],D['ships'][i],T0,F,0,i,.5)
    rat('hero','plague',F,1.,110000,seed=8,x=-2.7,z=3.1,yaw=.55,feed=.0,rear=0.,lookat=G(-3.4,.8,6),wet=.6,jaw=.35*np.maximum(0,wob(np.arange(F+1)/FPS,3,2.))); rat('hero2','grey',F,1.,90000,seed=11,x=-1.4,z=2.0,yaw=-.7,feed=1.,wet=.5)
    cr=Crowd(F,'run',6,1.,3.2,26000); idl=Crowd(F,'idle',4,1.,1.,26000,30); fe=Crowd(F,'feed',4,1.,1.,26000,40)
    for i in range(105):
        x=((i*7.13)%25)-12.5; z=-5+((i*3.77)%8.4); (idl if i%2 else fe).put(i,G(x,0,z),i*2.1,.8+(i%5)*.07)
    cr.stream(45,F,lambda w,i:[1.4+np.sin(i*9)*.6+(np.sin(i*5)*(w-.4)*9 if w>.4 else 0),max(0,2.35-w*5.9),-8.4+w*15],4.4,.10,3.,(.75,1.)); cr.stream(26,F,lambda w,i:[-14+w*28,0,-3.5+((i*2.3)%7)],8.,.35,8.,(.8,1.05),first=2)
    for j,(x,z,ya,sc) in enumerate(((-3.6,-1.9,.5,1.15),(5.2,-2.6,-.6,1.05))):
        a,p,c=boss('monster',f'brute{j}',90000,lay=(0,-.15,-.75),fine=1.3); s=Rig(a,F+1,j); s.scale=sc; beast(s,0*s.t,None,BIGMAP,run=0.,seed=j*3,jaw=.25+.2*wob(s.t,j,1.)); s.pos[:]=G(x,0,z); s.yaw[:]=ya+.1*wob(s.t,j,.4); s.write()
    fires(D,cam,F); townsky((-34,34,-120),.06,low=(.17,.13,.09),high=(.03,.025,.03),cloud=(.05,.04,.035),lit=(.5,.4,.3),mcol=(1,.78,.5)); sun((-20,26,-12),1.6,(1,.84,.62)); light('AREA',G(-6,4,8),G(-2,.4,1),800,(1,.62,.32),2); light('AREA',G(6,6,-7),G(0,.5,0),600,(.55,.75,.62),2.2); lens((.13,.105,.07),14,100,.86,.4,.42,((.97,1.,.92),(1.06,1.,.88)))
@shot('feast',49.58,52.25)
def _(F,T0):
    O,D=loadset('street'); cobbles(wet=.8); cam=shoot(lambda u,t:hand(mixv([1.55,.52,1.9,.0,.28,-1.35,30,3.2],[.95,.46,1.35,.05,.32,-1.25,27,2.6],soft(u)),t,.012),F); dof(1.9); L={**LOOKS['baker'],'sick':1.}
    hum('eaten',L,.1,-1.3,1.25,[(0,'Death01',1,.999,.1,False)],F,seed=3,breathe=0,mood=dict(jaw=.9,close=.6,blinks=False)); pool(.1,1.15,1.75,3); pool(-.6,.55,.8,5)
    for i in range(7): a=np.radians([12,-28,-68,-108,-150,-190,-222][i]); d=.86+(i%3)*.14; rat('f%d'%i,['plague','grey','rat','brown'][i%4],F,.3+.1*(i%4),110000,seed=i+2,x=.1+np.cos(a)*d*1.1,z=-1.3+np.sin(a)*d*.85,yaw=np.arctan2(-np.cos(a),-np.sin(a))+.1*i%.4,feed=1.,wet=.25,scale=.82+.05*(i%3),tailup=.3)
    bodies(26,lambda i,r:(deadarea(i+9,r)[0]*1.1,deadarea(i+9,r)[1]-3,0),F); hum('walker',LOOKS['goodwife'],1.9,-11.5,0,[(0,'Walk_Loop',.7,0,.1,True)],F,.85,seed=9,look=G(0,.4,-1.4),mood=dict(fear=.9,wide=.8)); fires(D,cam,F); townsky((-10,46,-128),low=(.12,.09,.085),lit=(.42,.34,.3),mcol=(1,.8,.6)); light('AREA',G(-2.2,2.4,1.8),G(0,.3,-1.3),190,(1,.6,.3),.8); light('AREA',G(1.8,2.6,-4.2),G(0,.3,-1.3),170,(.5,.65,1),.9); light('AREA',G(3,1.4,2),G(0,.3,-1.),40,(1,.8,.7),1.); lens((.07,.055,.055),8,75,.9,.4,.45,((1.,.95,.98),(1.06,1.,.92)))
@shot('chase',52.25,55.7)
def _(F,T0):
    O,D=loadset('street'); cobbles(wet=.8); t=np.arange(F+1)/FPS; J=lambda t,a,k:k*np.exp(-max(t-a,0)*4)*(t>a); go=.75
    def path(u,t): q=hand(mixv([-.6,.85,-1.4,.25,1.5,-12,38,9],[-1.5,.62,4.4,.2,1.35,-2,40,5.6],sm((t-.4)/2.6)),t,.035); j=J(t,.42,.05); q[0]+=j*np.sin(t*70); q[4]+=j*np.cos(t*88)*2; return q
    cam=shoot(path,F); dof(3.); v=np.concatenate([[0],np.cumsum(5.0*ease(go,go+.5,t)[:-1])/FPS]); z0=-9.4; tr=ease(.35,.75,t); yaw=np.pi*(1-tr)*0+0.; yw=np.where(t<go,.0,0)+0*t; lk=np.where((t<go+.35)[:,None],G(-.6,1.,-16),np.where((t>go+1.05)[:,None]&(t<go+1.5)[:,None],G(-.6,1.,-16),G(1.2,1.5,9)))
    hum('runner',LOOKS['goodwife'],1.35,z0,0,[(0,'Idle_Loop',1,.3,.1,True),(.35,'Hit_Chest',.5,0,.12,False),(go,'Sprint_Loop',1.03,0,.18,True)],F,seed=9,look=lk,k=.9,mood=dict(fear=1.,wide=1.,jaw=ease(.4,.55,t)*.95),path=(np.stack([1.35-.1*v*.1,-(z0+v),0*t],1),yw))
    a,p,c=boss('monster','brute',170000,lay=(0,-.15,-.75)); s=Rig(a,F+1,2); s.scale=1.95; ds=np.concatenate([[0],np.cumsum(5.35*ease(.3,.95,t)[:-1])/FPS]); lunge=ease(2.55,2.95,t)*(1-ease(3.1,3.4,t)); beast(s,ds/(2.2*1.95)+.1,None,BIGMAP,run=ease(.3,.8,t),seed=2,jaw=.35*ease(.1,.4,t)+.35*lunge+.1*np.sin(t*14)*ease(.1,.4,t),rear=.18*ease(.05,.35,t)*(1-ease(.5,.9,t))+.22*lunge); s.pos=np.stack([-.75+0*t+.05*ds*.4,-(-14.0+ds),0*t],1); s.yaw[:]=.07; s.springs(['c_tail_03x','c_tail_04x','c_tail_05x'],50,6); s.write()
    cr=Crowd(F,'run',6,.8,4.2,26000); cr.stream(60,F,lambda w,i:[np.sin(i*12.9)*3.8,0,-30+w*42],10.,.06,4.,(.75,1.05)); bodies(34,lambda i,r:(deadarea(i+9,r)[0]*1.08,deadarea(i+9,r)[1],0),F,looks=('farmer','baker','smith')); [pool((-1)**i*(1.6+rng.random()),2+i*2,rng.uniform(.3,.8),i+20) for i in range(7)]
    fires(D,cam,F); townsky((-10,46,-128),low=(.12,.085,.08),lit=(.42,.33,.3),mcol=(1,.8,.6)); light('AREA',G(-3.6,3.6,4),G(0,1.2,-5),950,(1,.66,.36),1.6); light('AREA',G(3,6,-16),G(0,1,-7),1500,(.46,.62,1),2.4); light('AREA',G(3.6,3,2),G(0,1.2,-4),260,(.7,.8,1),1.6); lens((.065,.05,.052),9,80,.9,.4,.45,((1.,.95,.98),(1.06,1.,.92)))
@shot('fall',55.7,60.66)
def _(F,T0):
    O,D=loadset('burn'); (timber(D) if F>90 else 0); t=np.arange(F+1)/FPS; J=lambda t,a,k:k*np.exp(-max(t-a,0)*3)*(t>a)
    def path(u,t): q=hand(mixv([-7,8.4,6,-1,7.4,-40,38,34],[3,11.5,8,1,8.6,-44,40,36],soft(u)),t,.05); j=J(t,3.75,.10); q[0]+=j*np.sin(t*60); q[1]+=j*np.cos(t*77); return q
    cam=shoot(path,F); f=np.clip((t-2.05)/1.8,0,1); tw=O['tower']; tw.location=G(*D['tower']); keys(tw,'rotation_euler',np.stack([0*t-.06*f,f**2.2*1.42,0*t],1)); keys(tw,'location',np.stack([D['tower'][0]+0*t,-D['tower'][2]+0*t,D['tower'][1]-f*f*1.6],1)); fr=[q for q in D['fires'] if q[3]>.1]
    for i,q in enumerate(fr): flame(*G(q[0],q[1]-.8,q[2]+.6),h=q[3]*1.9,w=q[3]*1.35,cam=cam,power=900*q[3]/3 if i%2==0 else 0,seed=i,F=F,shadow=1.2,n=2)
    smoke([G(q[0],q[1]+1.5,q[2]-.5) for q in fr[::2]],9,cam,F,T0,4,(.035,.02,.017),(.55,.11,.02),.62,1.6); embers(260,(-26,-6,1),(26,52,26),F,T0,.05,3.,3,1.2,24.); light('POINT',G(-6.4,1.2,-22),(0,0,0),1500,(1,.42,.12),1.); sky((.62,.17,.045),(.045,.014,.016),cloud=(.05,.018,.016),lit=(.75,.2,.06),moon=G(38,50,-120),mr=.05,mcol=(1,.5,.3),halo=.4,cover=.7,strength=.9); sun((16,16,-30),1.5,(1,.5,.25),.1); light('AREA',G(-6,22,16),G(0,4,-24),11000,(.5,.58,1),8); light('AREA',G(10,14,4),G(0,3,-18),3500,(1,.5,.22),4); lens((.30,.075,.022),24,170,.8,.55,.4,((1.05,.92,.92),(1.06,1.,.88)))
def timber(D,far=75,seed=5):
    """Turns the plain block houses of a town into timber-framed ones: plaster, posts, sills, braces, windows, barge boards, chimneys and bricks"""
    rr=np.random.default_rng(seed); W=Bin(); Pl=Bin(); St=Bin(); Li=Bin(); q8=[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]
    def beam(B,a,b,w,d,n,c):
        a,b,n=np.array(a,float),np.array(b,float),np.array(n,float); u=b-a; L=np.linalg.norm(u); u/=L; s=np.cross(n,u); s/=np.linalg.norm(s); V=np.array([a+u*L*i+s*w*(j-.5)+n*d*k for i in(0,1) for j in(0,1) for k in(-.3,1)]); V+=rr.normal(0,.012,V.shape); T=[t for f in q8 for t in((f[0],f[1],f[2]),(f[0],f[2],f[3]))]
        B.add(V,np.array(T),np.array(c)*rr.uniform(.75,1.2),(V if B is not W else V@np.stack([s,n,u],1))+rr.uniform(-9,9,3),rr.random())
    for m in D['meshes']:
        if m['tag']!='set': continue
        P=dec(m['pos']); P=np.stack([P[:,0],-P[:,2],P[:,1]],1); a=0; prev=None
        for typ,n in m['parts']:
            v=P[a:a+n]; a+=n
            if typ=='Gable' and prev is not None and prev[:,1].mean()<far:
                b=np.unique(prev.round(3),axis=0); z0,z1=b[:,2].min(),b[:,2].max(); lo=b[b[:,2]<z0+.01][:,:2]; c=lo.mean(0); e=lo[1]-lo[0]; cand=[q-lo[0] for q in lo[1:]]; cand.sort(key=np.linalg.norm); X,Y=cand[0],cand[1]; w,d=np.linalg.norm(X),np.linalg.norm(Y); X=X/w; Y=Y/d; h=z1-z0; near=c[1]<48
                shade=np.array([(.46,.36,.25),(.52,.44,.33),(.40,.30,.21),(.44,.33,.27)][rr.integers(4)]); dark=np.array((.055,.036,.024)); nf=max(1,int(round(h/2.7))); Z=np.array([0,0,1.])
                top=v[v[:,2]>v[:,2].max()-1e-2]; rz=v[:,2].max(); ra=top[np.argmin(top[:,0]*3+top[:,1])]; rb=top[np.argmax(top[:,0]*3+top[:,1])]; ax=(rb-ra)[:2]; ax=ax/max(np.linalg.norm(ax),1e-6)
                for N,U,half,wide in((X,Y,w/2,d),(-X,Y,w/2,d),(Y,X,d/2,w),(-Y,X,d/2,w)):
                    if np.dot(np.array([-2,8])-(c+N*half),N)<0: continue
                    N3=np.array([*N,0]); U3=np.array([*U,0]); at=lambda u,z,o=0:np.array([*(c+N*(half+o)+U*u),z]); H=wide/2
                    V=np.array([at(-H,z0,.03),at(H,z0,.03),at(H,z1,.03),at(-H,z1,.03)]); Pl.add(V,np.array([(0,1,2),(0,2,3)]),shade,V.copy(),rr.random())
                    k=max(2,int(round(wide/1.55))); us=np.linspace(-H,H,k+1)
                    for i,u in enumerate(us): beam(W,at(np.clip(u,-H+.12,H-.12),z0),at(np.clip(u,-H+.12,H-.12),z1),.30 if i in(0,k) else .19,.13,N3,dark)
                    for f in range(nf+1): z=z0+h*f/nf; z=min(max(z,z0+.15),z1-.12); beam(W,at(-H-.05,z),at(H+.05,z),.30,.17,N3,dark)
                    for f in range(nf):
                        za,zb=z0+h*f/nf+.15,z0+h*(f+1)/nf-.15
                        for i in range(k):
                            r=rr.random(); ua,ub=us[i]+.1,us[i+1]-.1; um=(ua+ub)/2; zm=(za+zb)/2+.1
                            if r<.34 or (i in(0,k-1) and r<.7): beam(W,at(ua,za) if i<k/2 else at(ub,za),at(ub,zb) if i<k/2 else at(ua,zb),.17,.11,N3,dark)
                            elif r<.80:
                                ww,hh=min(.42,(ub-ua)*.36),.5; V=np.array([at(um-ww,zm-hh,.06),at(um+ww,zm-hh,.06),at(um+ww,zm+hh,.06),at(um-ww,zm+hh,.06)]); on=rr.random()<.55; (Li if on else W).add(V,np.array([(0,1,2),(0,2,3)]),np.array((1,.62,.2) if on else (.01,.01,.014)),V.copy(),rr.random())
                                for s_ in(-1,1): beam(W,at(um+s_*ww,zm-hh-.08),at(um+s_*ww,zm+hh+.08),.11,.17,N3,dark); beam(W,at(um-ww-.1,zm+s_*hh),at(um+ww+.1,zm+s_*hh),.12,.2,N3,dark)
                                if near:
                                    beam(W,at(um,zm-hh),at(um,zm+hh),.05,.1,N3,dark); beam(W,at(um-ww,zm),at(um+ww,zm),.05,.1,N3,dark)
                                    for s_ in(-1,1):
                                        if rr.random()<.7: beam(W,at(um+s_*(ww+.27),zm-hh),at(um+s_*(ww+.27),zm+hh),.36,.12,N3,(.10,.045,.03))
                    if abs(np.dot(N,ax))>.8: # a gable end: boards up to the ridge, a king post and a tie beam
                        g=at(0,rz,.0); 
                        for s_ in(-1,1): beam(W,at(s_*(H+.25),z1-.05,.18),g+N3*.18,.3,.16,N3,dark); beam(W,at(s_*H*.5,z1,.05),at(s_*H*.5,z1+(rz-z1)*.5,.05),.18,.13,N3,dark)
                        V=np.array([at(-H,z1,.03),at(H,z1,.03),g+N3*.03]); Pl.add(V,np.array([(0,1,2)]),shade,V.copy(),rr.random()); beam(W,at(0,z1,.05),g+N3*.05-Z*.2,.22,.14,N3,dark); beam(W,at(-H*.5,z1+(rz-z1)*.5,.05),at(H*.5,z1+(rz-z1)*.5,.05),.2,.14,N3,dark)
                ra3,rb3=ra-np.array([*ax,0])*.2,rb+np.array([*ax,0])*.2; beam(W,ra3,rb3,.34,.16,Z,(.07,.045,.035))
                if rr.random()<.8: p=ra+(rb-ra)*rr.uniform(.2,.8)+np.array([-ax[1],ax[0],0])*rr.uniform(-.9,.9); ch=rr.uniform(.8,1.7); beam(St,p-Z*1.4,p+Z*ch,.85,.62,np.array([*ax,0]),(.24,.15,.12)); beam(St,p+Z*(ch-.16),p+Z*(ch+.06),1.08,.8,np.array([*ax,0]),(.2,.13,.11))
            prev=v if typ=='BoxGeometry' else None
    for B,k,bev in((W,'wood',0),(Pl,'plaster',0),(St,'stone',.02),(Li,'glow',0)): B.obj('timber '+k,k,None,bev,smooth=False)
def piper(F):
    L=dict(cloth='#0a090c',trim='#0a090c',hose='#050505',skin='#1a1614',hair='#050505',hat='none',robe=1,style='long',face=dict(nose=1.6,hook=1,jaw=.8,cheek=1.4,age=1),seed=40); a,p,c=person('piper',L); bk=M_('black')
    n,m=50,64; pr=spline([(0,2.62),(.02,2.5),(.05,2.3),(.085,2.1),(.115,1.93),(.135,1.86),(.2,1.835),(.32,1.80),(.42,1.77)],n); vs=[]
    for i in range(n):
        for j in range(m): b=j/m*6.2832; r,z=pr[i]; dr=.05*np.sin(b+1)*(i/n)**5+.02*np.sin(b*3)*(i/n)**4; le=max(z-1.95,0)**1.5*.55; vs.append((np.cos(b)*r+le,-.01+np.sin(b)*r*1.05+le*.2,z+dr))
    o=mesh('phat',np.array(vs),[(i*m+j,(i+1)*m+j,(i+1)*m+(j+1)%m,i*m+(j+1)%m) for i in range(n-1) for j in range(m)],bk,c); q=o.modifiers.new('s','SOLIDIFY'); q.thickness=.008; skin(o,a,{'Head':np.ones(len(vs))})
    fe=spline([(.12,.0,1.9),(.26,.06,2.05),(.42,.1,2.1),(.56,.12,2.0)],24); tv,tf,_=tube(fe,[.004+.045*np.sin(np.pi*i/23)**.8 for i in range(24)],8); tv[:,1]=.06+(tv[:,1]-.06)*.35; o=mesh('feather',tv,tf,bk,c); skin(o,a,{'Head':np.ones(len(tv))})
    fl=[(-.78+i*0,.065-.02,1.441) for i in range(2)]; tv,tf,_=tube([(-.80,.55-.05*k,1.43) for k in range(22)],[.016+.004*(k>17)+.012*(k>19) for k in range(22)],12); o=mesh('pipe',tv,tf,bk,c); skin(o,a,{'hand_r':np.ones(len(tv))})
    def cape():
        n,m=34,46; vs=[]
        for i in range(n):
            for j in range(m): u=j/(m-1)*2-1; h=i/(n-1); b=u*(1.75-.25*h); r=.19+h*.30+.028*np.sin(u*21+h*2)*(.2+h); z=1.50-h*(1.38+.10*np.sin(u*17)+.05*np.sin(u*41)); vs.append((np.sin(b)*r*1.15,.03+np.cos(b)*r+.05*h,z))
        return np.array(vs),[(i*m+j,i*m+j+1,(i+1)*m+j+1,(i+1)*m+j) for i in range(n-1) for j in range(m-1) if not(i>24 and (j*7+i*3)%11==0)]
    v,f=cape(); o=mesh('cloak',v,f,bk,c); h=ss(1.5,.2,v[:,2]); l=ss(-.2,.2,v[:,0]); skin(o,a,{'spine_03':1-h,'pelvis':h*.45,'thigh_l':h*.55*l,'thigh_r':h*.55*(1-l)}); 
    for q in p: 
        if hasattr(q.data,'materials') and q.type=='MESH': q.data.materials.clear(); q.data.materials.append(bk)
    return a,p,c
@shot('rumour',60.66,71)
def _(F,T0):
    t=np.arange(F+1)/FPS; cam=shoot(lambda u,t:hand(mixv([-2,2.3,14,1,9.5,-50,34,64],[0,1.6,7.5,0,8.2,-50,35,58],soft(u)),t,.03),F); W=piper(F); s=Rig(W[0],F+1,T0); s.play([(0,'Walk_Loop',.30,0,.1,True)]); s.scale=8.6; s.aim('upperarm_r','lowerarm_r',[-.5,-.35,-.8]); s.aim('lowerarm_r','hand_r',[-.15,-.9,.42]); s.aim('upperarm_l','lowerarm_l',[.38,.1,-.9]); s.aim('lowerarm_l','hand_l',[.35,-.25,-.9]); s.rot('spine_02',[1.,0,0],-.12); s.breathe(.15,1.); turn=ease(6.6,8.2,t); s.yaw[:]=-1.15+1.0*turn; sp=2.35*(1-turn); d=np.cumsum(sp)/FPS; s.pos=np.stack([14.5-d,np.full(F+1,58.),np.full(F+1,-1.5)],1); s.rot('neck_01',[1.,0,0],-.15*turn); s.springs(['Hem'],20,4); s.write()
    b=Bin(); 
    n=200; xs=np.linspace(-130,130,n); ys=np.linspace(4,140,60); v=np.array([(x,y,-.9+1.5*noise(np.array([[x,y,0]]),.05,2)[0]+4.5*ss(60,120,y)*(.5+.5*noise(np.array([[x,y,0]]),.03,5)[0])) for y in ys for x in xs]); f=[(j*n+i,j*n+i+1,(j+1)*n+i+1,(j+1)*n+i) for j in range(59) for i in range(n-1)]; g=mesh('moor',v,f,material('moor',lambda N:N('BsdfPrincipled',Base_Color=(.012,.009,.009,1),Roughness=.9,Normal=N('Bump',Strength=.8,Distance=.3,Height=N('TexNoise',Vector=N('NewGeometry',0),Scale=1.6,Detail=9)))))
    rr=np.random.default_rng(8)
    grass=[];gf=[]
    for i in range(5200): x=rr.uniform(-16,16); y=-rr.uniform(-9,3.5)*1.+0; y=rr.uniform(-9,14); h=rr.uniform(.12,.5); a=rr.uniform(0,3.14); k=len(grass); le=rr.uniform(-.2,.3); grass+=[(x-np.cos(a)*.012,y-np.sin(a)*.012,-1.1),(x+np.cos(a)*.012,y+np.sin(a)*.012,-1.1),(x+le*h,y,-1.1+h+1.1*0+.35)]; gf.append((k,k+1,k+2))
    mesh('grass',np.array(grass)+[0,0,.75],gf,M_('black')); bpy.ops.mesh.primitive_plane_add(size=80,location=(0,-15,-.9)); bpy.context.object.data.materials.append(bpy.data.materials['moor'])
    em=material('lit eye',lambda N:N('Emission',Color=(1,.33,.05,1),Strength=12.)); import bmesh; bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=1,radius=.055); me=bpy.data.meshes.new('e'); bm.to_mesh(me); bm.free(); me.materials.append(em)
    for i in range(760):
        f=rr.random(); y=9+f**.8*48; x=(rr.random()-.5)*(16+y*1.35); z=-.35+rr.random()*.7+.6*ss(20,57,y); q=.75+f*.9; at=3.4+4.2*rr.random()**.7*(.5+.5*f)+.0; bl=at+rr.uniform(.4,5); sc=ease(at,at+.14,t)*(1-np.clip(1-np.abs(t-bl)/.09,0,1))*(1-.0)
        for s_ in(-1,1): o=link(bpy.data.objects.new('e',me)); o.location=(x+s_*.17*q,y,z); keys(o,'scale',np.stack([sc*q,sc*q,sc*q*.75+1e-4],1)); o.visible_diffuse=False
    sky((.05,.012,.011),(.008,.004,.007),cloud=(.012,.005,.006),lit=(.35,.07,.035),moon=G(0,15.2,-128),mr=.105,mcol=(.95,.16,.055),halo=.55,cover=.42,strength=1.,seed=3,mpow=30); smoke([(-26,70,0),(-8,76,-1),(12,72,0),(30,78,0)],20,cam,F,T0,2,(.02,.007,.008),(.11,.02,.012),.6,.4,4); embers(70,(-8,-6,-.5),(8,16,8),F,T0,.012,.35,6,.6,18.); lens((.045,.011,.010),25,150,.6,.6,.38)
@shot('ratking',71,76)
def _(F,T0):
    O,D=loadset('street'); cobbles(wet=.85); t=np.arange(F+1)/FPS; cam=shoot(lambda u,t:hand(mixv([1.5,.35,2.9,.1,.75,-1.5,32,3.6],[-1.0,1.05,3.7,.02,2.05,-1.3,37,5.0],sm(u*1.7)),t,.02),F); dof(2.6); a,p,c=boss('ratking','ratking',230000); s=Rig(a,F+1,T0); s.scale=1.62; roar=ease(3.55,3.95,t); s.play([(0,'Idle_Loop',.55,0,.1,True)]); s.breathe(.22,3.2)
    s.aim('upperarm_l','lowerarm_l',[.62,-.10,-.75]); s.aim('lowerarm_l','hand_l',[.42,-.5,-.55]); s.aim('upperarm_r','lowerarm_r',[-.8,.05,-.55]); s.aim('lowerarm_r','hand_r',[-.5,-.75,.25])
    s.rot('spine_01',[1.,0,0],-.16+.30*roar); s.rot('spine_03',[1.,0,0],-.10+.24*roar); 
    for n,x in(('l',1),('r',-1)): s.rot('upperarm_'+n,[0,1.,0],-x*.62*roar); s.rot('lowerarm_'+n,[1.,0,0],.25*roar)
    s.rot('hand_r',[-.5,-.75,.25],1.45); s.fingers(.15,2); s.look(np.stack([-.75+0*t,-3.6+0*t,1.3+.8*0+0*t],1),.95,.9,2,False); s.rot('Head',[0,1.,0],.10*wob(t,3,.5)); s.rot('jaw',[1.,0,0],.10+.08*np.sin(t*1.6)+.62*roar+.05*np.sin(t*30)*roar); 
    for i,b in enumerate(('tail1','tail2','tail3')): s.rot(b,[0,0,1.],.22*np.sin(t*1.3-i*.8))
    s.pos=np.stack([0*t,1.6-.12*t,0*t],1); s.yaw[:]=.12; s.springs(['cape'],22,4,wind=lambda t,x:np.array([.6*np.sin(t*1.7),1.4+.8*np.sin(t*2.3),.2])); s.write()
    idl=Crowd(F,'idle',5,.9,1.,26000,30); fe=Crowd(F,'feed',4,.9,1.,26000,40); re_=Crowd(F,'rear',3,.9,1.,26000,70)
    for i in range(52): sd=1 if i%2 else -1; x=sd*(1.7+((i*1.7)%3.2)); z=.9-((i*2.3)%16); (idl,fe,re_)[i%3].put(i,G(x,0,z),-sd*(.5+(i%4)*.25),.85+(i%4)*.07)
    rat('fg','plague',F,.9,120000,seed=4,x=1.0,z=-.05,yaw=-.75,lookat=np.stack([.2+0*t,1.4+0*t,1.8+0*t],1),wet=.6,wide=.8); rat('fg2','grey',F,.8,90000,seed=7,x=-1.55,z=.35,yaw=.9,lookat=G(0,2,-1.6),wet=.5); bodies(26,lambda i,r:(deadarea(i+9,r)[0]*1.1,deadarea(i+9,r)[1]-3,0),F,looks=('farmer','baker','smith')); pool(0,.6,1.5,2); fires(D,cam,F); townsky((-10,46,-128),low=(.17,.055,.045),high=(.02,.01,.016),cloud=(.05,.02,.02),lit=(.5,.2,.13),mcol=(1,.5,.3)); light('AREA',G(-2.6,3.6,3.),G(0,2.2,-1.4),620,(1,.70,.44),1.); light('AREA',G(2.6,5.4,-5),G(0,2,-1.6),900,(1,.26,.12),1.4); light('AREA',G(-2.8,4.4,-5),G(0,2,-1.6),420,(.4,.56,1),1.2); light('AREA',G(2.4,.5,2.),G(0,1.6,-1.4),70,(1,.42,.25),1.); embers(60,(-6,-3,0),(6,12,7),F,T0,.009,.8,5,.4,20.); lens((.085,.03,.027),8,75,.9,.45,.45,((1.04,.93,.95),(1.06,.99,.9)))
def hall(F,T0,cam):
    pass
def sitting(s):
    for n,x in(('l',1),('r',-1)): s.aim('thigh_'+n,'calf_'+n,[x*.24,-1,-.06]); s.aim('calf_'+n,'foot_'+n,[x*.02,-.10,-1]); s.aim('foot_'+n,'ball_'+n,[x*.1,-1,-.35]); s.aim('upperarm_'+n,'lowerarm_'+n,[x*.34,-.42,-.85]); s.aim('lowerarm_'+n,'hand_'+n,[-x*.10,-.95,-.30])
def throneroom(F,T0,cam):
    O,D=loadset('throne'); cobbles((44,48),(0,10),(.8,.78,.9),.2,1.3,'flags'); fires(D,cam,F,1.,.7,130); world((.02,.022,.04),1.)
    for x in(-10.5,-3.4,3.4,10.5): light('AREA',G(x,7.2,-14.2),G(x*.6-1.,1,-4),620,(.42,.56,1),1.7)
    light('AREA',G(-5,6.5,2),G(0,2,-10),360,(1,.72,.42),1.6); fogbox(.007,(.85,.9,1),(-14,-6,0),(14,14.4,12),.5); embers(50,(-4,0,.3),(4,11,6),F,T0,.006,.4,7,.2,12.); lens((0,0,0),60,300,0,.45,.45,((.95,.95,1.1),(1.07,1.,.9)),thresh=1.6)
@shot('king',76,79.1)
def _(F,T0):
    cam=shoot(lambda u,t:hand(mixv([1.15,2.05,-6.6,0,2.2,-10.7,30,4.1],[.62,2.22,-8.35,0.02,2.34,-10.55,27,2.15],soft(u)),t,.008),F); dof(1.8); throneroom(F,T0,cam); t=np.arange(F+1)/FPS
    hum('king',LOOKS['king'],0,-10.65,0,[(0,'Idle_Loop',.7,0,.1,True)],F,y=.66,seed=4,scale=1.12,pre=lambda s:(sitting(s),s.rot('spine_02',[1.,0,0],-.12-.06*ease(.5,2.2,t))),look=np.where((t<1.35)[:,None],G(-1.6,1.1,-7),G(1.2,1.9,-5.5)),mood=dict(fear=.75,frown=.35,smile=-.3,jaw=.16*np.maximum(0,wob(t,4,3.))),breathe=1.6,curl=.7); light('AREA',G(2.3,3.6,-7.6),G(0,2.3,-10.6),46,(1,.74,.46),.6); light('AREA',G(-1.8,3.6,-11.2),G(0,2.4,-10.6),60,(.5,.66,1),.5)
KN=['Hayleigh','Colewyn','Samanthild','Richiemund','Blaecwyn','Gracia','Scotard','Kerrinwald']
@shot('court',79.1,81.8)
def _(F,T0):
    cam=shoot(lambda u,t:hand(mixv([0,1.75,.2,0,1.9,-11,34,8.5],[0,2.4,3.3,0,2.1,-10,37,9.5],soft(u)),t,.012),F); dof(3.2); throneroom(F,T0,cam); t=np.arange(F+1)/FPS
    hum('king',LOOKS['king'],0,-10.65,0,[(0,'Idle_Loop',.7,0,.1,True)],F,y=.66,seed=3,scale=1.12,pre=lambda s:(sitting(s),s.aim('upperarm_r','lowerarm_r',[-.45,-.75,.05+0*t[0]],ease(.4,1.2,t)),s.aim('lowerarm_r','hand_r',[-.1,-1,.25],ease(.4,1.2,t))),look=G(0,1.5,-2),mood=dict(frown=.9,jaw=.35*np.maximum(0,wob(t,4,4.))),breathe=1.4,curl=.3); lt=light('AREA',G(0,6,-6),G(0,2,-10.6),160,(1,.76,.5),.8)
    for i,k in enumerate(KN): sd=1 if i%2 else -1; n=i>>1; hum(k,knight(k,.6),sd*(2.25+n*.38),-7.1+n*1.95,-sd*(2.15-n*.13)+0,[(0,'Idle_Loop',.8,i*.13,.1,True)],F,seed=i,look=G(0,2.3,-10.6),k=.8)
@shot('quest',81.8,85.5)
def _(F,T0):
    O,D=loadset('street'); cobbles(wet=.7); t=np.arange(F+1)/FPS; cam=shoot(lambda u,t:hand(mixv([-1.5,.85,1.9,-.3,1.55,-2,36,3.7],[.35,.72,4.4,0,1.62,-2,37,5.9],soft(u)),t,.014),F); dof(2.6); order=['Hayleigh','Scotard','Samanthild','Richiemund','Colewyn','Gracia','Blaecwyn','Kerrinwald']
    for j,k in enumerate(order):
        x=(j-3.5)*1.06+(.0); z=-1.5-abs(x)*.36; up=ease(.75,1.55,t)
        def pre(s,k=k):
            if k=='Richiemund': dip=ease(.45,.8,t)*(1-ease(.8,1.2,t)); s.rot('spine_02',[1.,0,0],.16*dip-.10*up*-1); s.aim('upperarm_r','lowerarm_r',[-.32,-.22,1.],up); s.aim('lowerarm_r','hand_r',[.04,-.10,1],up)
        hum(k,knight(k,1.),x,z,-x*.05,[(0,'Idle_Loop',.8,j*.17,.1,True)],F,seed=j,pre=pre,look=G(x*.3,1.55,7) if k!='Richiemund' else np.stack([0*t-.2,0*t-6,1.6+0*t],1),k=.6,mood=dict(frown=.35,jaw=(ease(1.2,1.5,t)*(1-ease(2.6,3.,t))*.8 if k=='Richiemund' else 0)),breathe=1.3)
    fires(D,cam,F); townsky(low=(.10,.11,.15),lit=(.36,.42,.56)); sun((-10,26,-14),1.5,(.72,.82,1)); light('AREA',G(-4,3.8,4),G(0,1.3,-1.8),260,(1,.74,.48),1.4); light('AREA',G(4.5,2.2,4),G(0,1.3,-1.8),50,(.65,.78,1),1.6); light('AREA',G(2,6,-8),G(0,1.5,-2),1100,(.5,.66,1),2.2); embers(50,(-5,-2,0),(5,10,6),F,T0,.008,.7,8,.4,18.); lens((.075,.085,.12),9,85,.88,.42,.42,((.92,.96,1.08),(1.06,1.,.93)))
@shot('banish',85.5,90.3)
def _(F,T0):
    O,D=loadset('hill'); t=np.arange(F+1)/FPS; cam=shoot(lambda u,t:hand(mixv([.8,1.35,4.6,.2,1.75,-10,32,4.6],[0,1.75,8.2,0,4.,-30,37,9.],soft(u)),t,.014),F); dof(4.)
    for i,k in enumerate(KN): x=(i-3.5)*1.28; hum(k,knight(k,.6),x,.6+abs(x)*.12,np.pi-x*.03,[(0,'Idle_Loop',.75,i*.13,.1,True)],F,y=.0,seed=i,look=G(x*.4,5,-60),k=.7)
    fr=[q for q in D['fires'] if q[3]>.1]
    for i,q in enumerate(fr): flame(*G(q[0],q[1]-.8,q[2]+.6),h=q[3]*1.9,w=q[3]*1.35,cam=cam,power=1000*q[3]/3 if i%2==0 else 0,seed=i,F=F,shadow=1.2,n=2)
    smoke([G(q[0],q[1]+1.5,q[2]-.5) for q in fr[::2]],9,cam,F,T0,4,(.04,.02,.017),(.5,.11,.025),.55,1.4,2); embers(120,(-14,-3,-1),(14,24,13),F,T0,.018,1.1,3,.8,24.); sky((.55,.15,.045),(.05,.016,.02),cloud=(.05,.018,.018),lit=(.7,.2,.07),moon=G(-34,40,-124),mr=.05,mcol=(1,.55,.32),halo=.4,cover=.65,strength=.9,seed=2); sun((14,14,-34),1.4,(1,.5,.26),.1); light('AREA',G(0,3,-9),G(0,1.2,1),420,(1,.42,.16),5); light('AREA',G(-5,5,9),G(0,1,1),90,(.5,.6,1),3); lens((.34,.09,.028),26,130,.85,.5,.42,((1.04,.93,.94),(1.06,1.,.88)))
def main():
    n=sys.argv[1]; a,b,fn=SH[n]; f0,f1=round(a*24),round(b*24); F=f1-f0; reset(); base(); t=time.time(); fn(F,a); print('BUILT',n,F,round(time.time()-t,1),flush=True); S=bpy.context.scene; out='/tmp/w/film/fr1'; os.makedirs(out,exist_ok=True)
    if len(sys.argv)>2 and sys.argv[2]=='test':
        cycles(960,408,10); k=int(sys.argv[3]); fs=[float(x) for x in sys.argv[4].split(',')] if len(sys.argv)>4 else [(i+.5)/k for i in range(k)]
        for i,u in enumerate(fs): t=time.time(); S.frame_set(int(u*(F-1))); still(f'/tmp/w/film/test/{n}_{i}.png'); print('FRAME',round(time.time()-t,1),flush=True)
        return
    step=int(sys.argv[2]) if len(sys.argv)>2 else 1; cycles(1280,544,int(sys.argv[3]) if len(sys.argv)>3 else 12); S.render.image_settings.file_format='JPEG'; S.render.image_settings.quality=95
    C=S.cycles; S.cycles_curves.shape='RIBBONS'; C.max_bounces=4; C.diffuse_bounces=1; C.glossy_bounces=2; C.use_fast_gi=n not in('king','court','eyes','hold'); C.fast_gi_method='REPLACE'; C.ao_bounces=1; C.ao_bounces_render=1
    for f in range(0,F,step):
        p=f'{out}/{f0+f:05d}.jpg'; k=p+'.claim'
        if os.path.exists(p) or (os.path.exists(k) and time.time()-os.path.getmtime(k)<400): continue
        open(k,'w').close(); t=time.time(); S.frame_set(f); S.render.filepath=p+'.tmp.jpg'; bpy.ops.render.render(write_still=True); os.rename(p+'.tmp.jpg',p); print('FRAME',f0+f,round(time.time()-t,1),flush=True)
if __name__=='__main__': main()
