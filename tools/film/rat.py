import sys; sys.path.insert(0,'/tmp/w/film')
from sdf import *; from kitb import *
import os,pickle
from fur import groom
def ratclay(h=.004):
    """Nose along -y, up +z, metres. About as big as a dog."""
    c=Clay((-.26,-.82,-.01),(.26,.48,.56),h)
    # trunk: hunched, heavy behind, narrow at the shoulder
    c.ball((0,.2,.285),(.14,.2,.165),.06).ball((0,.03,.27),(.135,.22,.15),.08).ball((0,-.17,.262),(.105,.16,.125),.07).ball((0,.08,.38),(.075,.17,.07),.09)
    c.limb((0,-.24,.3),(0,-.42,.36),.095,.08,.06)
    # skull and face
    c.ball((0,-.49,.385),(.078,.1,.072),.05).limb((0,-.53,.368),(0,-.735,.33),.058,.0235,.045).ball((.036,-.555,.35),(.04,.06,.036),.03).ball((.019,-.71,.323),(.021,.034,.019),.016).ball((0,-.6,.398),(.026,.07,.018),.03)
    c.limb((0,-.52,.325),(0,-.69,.296),.036,.0125,.02) # jaw
    c.ball((0,-.7,.3095),(.02,.075,.0045),.006,mode='cut').ball((0,-.665,.311),(.026,.03,.005),.008,mode='cut')
    c.ball((0,-.757,.337),(.0125,.011,.0105),.008).ball((.0065,-.7665,.335),(.0032,.004,.0026),.003,mode='cut').limb((0,-.768,.332),(0,-.755,.318),.0016,.0016,.004,mode='cut')
    # eyes: brow, socket, lids with an almond opening
    e=np.array(EYE); c.limb((.026,-.6,.408),(.074,-.545,.417),.0125,.016,.03).limb((.036,-.625,.366),(.075,-.565,.362),.01,.013,.02)
    c.ball(e,.0285,.012); c.ball(e+EDIR*.021,(.0235,.0235,.0148),.004,rz=np.arctan2(EDIR[1],EDIR[0]),ry=-.0,mode='cut'); c.ball(e,.0242,.001,mode='cut')
    # forelegs
    c.ball((.088,-.185,.215),(.042,.065,.09),.05).limb((.105,-.19,.18),(.118,-.125,.108),.041,.03,.03).limb((.118,-.125,.108),(.112,-.205,.03),.028,.0155,.015)
    c.ball((.112,-.222,.021),(.0205,.028,.0125),.014)
    for i,(dx,dy,l) in enumerate([(-.017,-.03,.036),(-.006,-.04,.045),(.007,-.04,.045),(.019,-.03,.036)]): a=np.array([.112+dx*.7,-.232,.019]); b=a+[dx*.55,dy*.55,.007]; t=a+[dx,dy-.004,-.009]; c.limb(a,b,.0082,.0074,.006).limb(b,t,.0074,.0058,.003)
    # hind legs
    c.ball((.112,.19,.205),(.056,.125,.13),.05,rx=.25).limb((.142,.1,.13),(.15,.255,.072),.05,.025,.03).limb((.15,.255,.066),(.148,.262,.03),.022,.018,.015).limb((.148,.26,.026),(.158,.105,.018),.0185,.0165,.016)
    for i,(dx,dy) in enumerate([(-.02,-.05),(-.007,-.062),(.007,-.062),(.021,-.05)]): a=np.array([.158+dx*.75,.105,.017]); b=a+[dx*.5,dy*.55,.007]; t=a+[dx,dy,-.007]; c.limb(a,b,.0092,.0082,.007).limb(b,t,.0082,.0062,.003)
    c.limb((0,.33,.27),(0,.43,.235),.075,.034,.06) # root of the tail
    def lumps(p):
        body=ss(-.45,-.3,p[:,1]); return noise(p,9,1)*.006*body+noise(p,23,2)*.0025*(.25+body)+noise(p,70,3)*.0007
    return c.warp(lumps)
EYE=(.0525,-.578,.392); EDIR=np.array([.8,-.55,.2]); EDIR=EDIR/np.linalg.norm(EDIR)
TAIL=[(0,.42,.24),(0,.55,.17),(.01,.72,.085),(.03,.92,.035),(.02,1.12,.022),(-.03,1.32,.018),(-.05,1.5,.016)]; NT=9
def SC(p):
    p=np.asarray(p,float); k=1+.2*ss(-.36,-.5,p[...,1:2]); c=np.array([0,-.42,.35]); return c+(p-c)*k
def bones(): return [(n,p,tuple(SC(a)),tuple(SC(b))) for n,p,a,b in bones0()]
def bones0():
    T=spline(TAIL,NT+1); B=[('root',None,(0,.3,0),(0,.3,.1)),('hips','root',(0,.26,.29),(0,.1,.31)),('spine','hips',(0,.1,.31),(0,-.08,.3)),('chest','spine',(0,-.08,.3),(0,-.26,.3)),('neck','chest',(0,-.26,.3),(0,-.42,.355)),('head','neck',(0,-.42,.355),(0,-.6,.38)),('jaw','head',(0,-.535,.325),(0,-.7,.296)),('nose','head',(0,-.68,.33),(0,-.77,.335))]
    for s,x in (('l',1),('r',-1)):
        B+=[('ear_'+s,'head',(x*.062,-.462,.43),(x*.125,-.45,.53)),('eye_'+s,'head',(x*EYE[0],EYE[1],EYE[2]),(x*(EYE[0]+EDIR[0]*.05),EYE[1]+EDIR[1]*.05,EYE[2]+EDIR[2]*.05)),
         ('lid_'+s,'head',(x*(EYE[0]-LIDAX[0]*.0),EYE[1],EYE[2]),(x*(EYE[0]+LIDAX[0]*.03),EYE[1]+LIDAX[1]*.03,EYE[2]+LIDAX[2]*.03)),('shoulder_'+s,'chest',(x*.06,-.16,.27),(x*.1,-.19,.2)),('arm_'+s,'shoulder_'+s,(x*.1,-.19,.2),(x*.118,-.125,.108)),('fore_'+s,'arm_'+s,(x*.118,-.125,.108),(x*.112,-.205,.03)),('hand_'+s,'fore_'+s,(x*.112,-.205,.03),(x*.112,-.275,.012)),
         ('thigh_'+s,'hips',(x*.1,.22,.24),(x*.142,.1,.13)),('shin_'+s,'thigh_'+s,(x*.142,.1,.13),(x*.15,.258,.06)),('foot_'+s,'shin_'+s,(x*.15,.258,.06),(x*.158,.1,.016)),('toe_'+s,'foot_'+s,(x*.158,.1,.016),(x*.158,.04,.012))]
    for i in range(NT): B.append((f'tail{i}','hips' if i==0 else f'tail{i-1}',tuple(T[i]),tuple(T[i+1])))
    return B
RAD=dict(hips=.17,spine=.15,chest=.12,neck=.09,head=.08,shoulder=.05,arm=.036,fore=.022,hand=.02,thigh=.075,shin=.035,foot=.02,toe=.016,tail0=.05,jaw=.03,nose=.02)
def setf(o,n,a): o.data.attributes.new(n,'FLOAT','POINT').data.foreach_set('value',np.broadcast_to(np.asarray(a,np.float32),len(o.data.vertices)).copy())
def cached(name,fn):
    p=f'/tmp/w/film/cache/{name}.pkl'; os.makedirs('/tmp/w/film/cache',exist_ok=True)
    if os.path.exists(p): return pickle.load(open(p,'rb'))
    r=fn(); pickle.dump(r,open(p,'wb')); return r
def furmat(name,dark,light,rough=.32,wet=0):
    def b(N):
        r=N.t.nodes.new('ShaderNodeHairInfo'); t=N('Attribute',attribute_name='tint'); col=N('Mix',2,data_type='RGBA',blend_type='MULTIPLY',i_0=1,i_6=t,i_7=ramp(N,r.outputs['Intercept'],[(0,.45),(.55,1.),(1,1.7)])); col=N('HueSaturation',Color=col,Value=N('MapRange',Value=r.outputs['Random'],To_Min=.6,To_Max=1.4))
        return N('BsdfHairPrincipled',Color=col,Roughness=rough,Radial_Roughness=.4,Random_Roughness=.25,Coat=wet,IOR=1.5)
    return material(name,b)
def fleshmat(name='rat skin',tint=(1,1,1),wet=.2,gore=0):
    def b(N):
        c=N('VertexColor',layer_name='col'); tc=N('TexCoord',3); n1=N('TexNoise',Vector=tc,Scale=60,Detail=6); n2=N('TexVoronoi',Vector=tc,Scale=170); col=N('Mix',2,data_type='RGBA',blend_type='MULTIPLY',i_0=.6,i_6=c,i_7=ramp(N,n1,[(.3,.55),(.7,1.0)]))
        if gore: gm=ramp(N,N('TexNoise',Vector=tc,Scale=7,Detail=8,Roughness=.7),[(.5-gore*.15,0),(.72-gore*.12,1)]); col=N('Mix',2,data_type='RGBA',i_0=gm,i_6=col,i_7=(.12,.004,.004,1))
        bump=N('Bump',Strength=.35,Distance=.002,Height=N('Math',operation='ADD',i_0=n1,i_1=n2))
        return N('BsdfPrincipled',Base_Color=col,Roughness=N('MapRange',Value=N('Attribute',2,attribute_name='bare'),To_Min=.95,To_Max=.46),Subsurface_Weight=.35,Subsurface_Radius=(.03,.01,.006),Subsurface_Scale=.4,Specular_IOR_Level=N('MapRange',Value=N('Attribute',2,attribute_name='bare'),To_Min=.05,To_Max=.5),Coat_Weight=N('Math',operation='MULTIPLY',i_0=wet,i_1=N('Attribute',2,attribute_name='bare')),Coat_Roughness=.2,Normal=bump)
    return material(name,b)
def eyemat(name,iris=(.35,.03,.01),glow=0):
    def b(N):
        g=N('Attribute',2,attribute_name='iris'); col=ramp(N,g,[(.0,(.004,.002,.002)),(.46,(.004,.002,.002)),(.5,tuple(x*1.6 for x in iris)),(.72,iris),(.8,(.01,.004,.004)),(.86,(.32,.2,.17))])
        return N('BsdfPrincipled',Base_Color=col,Roughness=.12,Coat_Weight=1,Coat_Roughness=.02,Emission_Color=(*iris,1),Emission_Strength=N('Math',operation='MULTIPLY',i_0=glow,i_1=ramp(N,g,[(.36,0),(.42,1),(.7,1),(.8,.0)])))
    return material(name,b)
def ball(name,c,r,d,mat,col=None,seg=32):
    """An eyeball whose iris points along d; attribute iris runs 0 at the pupil"""
    import bmesh; bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=seg,v_segments=seg//2,radius=r); me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.shade_smooth(); q=Vector((0,0,1)).rotation_difference(Vector(d)); 
    at=me.attributes.new('iris','FLOAT','POINT'); v=np.array([x.co[:] for x in me.vertices]); at.data.foreach_set('value',(np.arccos(np.clip(v[:,2]/r,-1,1))/1.1).astype(np.float32))
    bulge=1+.09*np.exp(-(np.arccos(np.clip(v[:,2]/r,-1,1))/.45)**2); v*=bulge[:,None]
    for x,p in zip(me.vertices,v): x.co=SC(np.array(Vector(c)+q@Vector(p)))
    me.materials.append(mat); return link(bpy.data.objects.new(name,me),col)
def ear(sgn,col,mat):
    n,m=22,16; vs=[]; 
    for i in range(n+1):
        for j in range(m+1):
            u=i/n; a=(j/m-.5)*2; w=.062*np.sqrt(np.clip(1-((u-.53)/.53)**2,0,1))**.9*(1-.1*u)+.012*(1-u)**3; x=a*w; cup=.03*(1-a*a)*np.sin(np.pi*min(1,u*1.05))**.7; rim=-.014*abs(a)**5; z=u*.125-.012*a*a*u*u; vs.append((x+.006*np.sin(u*9)*a*a, cup+rim-.012*u*u+.003*np.sin(a*7+u*5), z))
    f=[(i*(m+1)+j,i*(m+1)+j+1,(i+1)*(m+1)+j+1,(i+1)*(m+1)+j) for i in range(n) for j in range(m)]
    R=np.array(Euler((-.12,.5,.45)).to_matrix()); v=np.array(vs)@R.T; v[:,0]*=sgn; v+=np.array([sgn*.06,-.468,.425]); f=f if sgn>0 else [q[::-1] for q in f]
    o=mesh('ear',SC(v),f,mat,col); s=o.modifiers.new('s','SOLIDIFY'); s.thickness=.0045; s.offset=0; b=o.modifiers.new('b','SUBSURF'); b.levels=1; b.render_levels=1
    u=np.array([i/n for i in range(n+1) for j in range(m+1)]); a=np.array([abs((j/m-.5)*2) for i in range(n+1) for j in range(m+1)]); paint(o,'col',np.array(lin('#b0766c'))*(1-.45*(a[:,None]**4))*(.75+.25*u[:,None])); setf(o,'bare',1); return o
LIDAX=np.cross(EDIR,[0,0,1.]); LIDAX/=np.linalg.norm(LIDAX)
def lid(x,s,arm,mat,col):
    # a shell over the eye, hinged at its corners; rests part way down in a scowl
    e=np.array(EYE); up=np.cross(LIDAX,EDIR); up=up if up[2]>0 else -up; n,m=14,24; vs=[]
    for i in range(n+1):
        for j in range(m+1):
            a=(j/m)*np.pi; b=-.05+(i/n)*1.35; d=np.cos(a)*LIDAX+np.sin(a)*(np.sin(b)*up+np.cos(b)*EDIR); r=.0252+.0016*np.exp(-(i/2.2)**2); vs.append(e+d*r)
    v=np.array(vs); R=np.array(Quaternion(LIDAX,.0).to_matrix()); f=[(i*(m+1)+j,i*(m+1)+j+1,(i+1)*(m+1)+j+1,(i+1)*(m+1)+j) for i in range(n) for j in range(m)]
    v[:,0]*=x; o=mesh('lid',SC(v),f,mat,col); paint(o,'col',np.tile(np.array(lin('#4a2a26')),(len(v),1))); setf(o,'bare',.8); q=o.modifiers.new('s','SOLIDIFY'); q.thickness=.002; skin(o,arm,{'lid_'+s:np.ones(len(v))}); return o
def build(name='rat',look='rat',hairs=130000,h=.004,plague=0,seed=1,wet=0,long=1,thick=1):
    """Returns (armature, objects, collection)"""
    col=bpy.data.collections.new(name); bpy.context.scene.collection.children.link(col)
    def make():
        v,f=ratclay(h).mesh(); return relax(v,f,3),f
    v,f=cached(f'rat{h}',make); P=v
    pal={'rat':(lin('#0c0908'),lin('#4a3a30')),'grey':(lin('#121214'),lin('#565259')),'brown':(lin('#1a0d06'),lin('#6b4627')),'baby':(lin('#5a3d2c'),lin('#b08a6a')),'plague':(lin('#0b0706'),lin('#33261c'))}[look]
    skinm=fleshmat(name+' skin',gore=plague*.45,wet=.15+plague*.5); o=mesh(name,SC(v),f,skinm,col)
    # where the skin is bare
    ax=np.abs(P[:,0]); paw=np.maximum(ss(.055,.03,P[:,2])*ss(-.05,-.16,P[:,1]),ss(.05,.028,P[:,2])*(P[:,1]>0)); nose=ss(-.735,-.752,P[:,1])*ss(.322,.33,P[:,2]); lids=ss(.0335,.0285,np.linalg.norm(np.c_[ax,P[:,1:]]-np.array(EYE),axis=1)); mouth=ss(.009,.004,np.abs(P[:,2]-(.3095+(P[:,1]+.7)*-.02)))*ss(-.6,-.64,P[:,1]); tail=ss(.4,.43,P[:,1])
    bare=np.clip(np.maximum.reduce([paw,nose,lids,mouth,tail]),0,1); mange=ss(.2,.42,noise(P,6,seed+5))*min(plague,1)*.8; sores=ss(.42,.6,noise(P,14,seed+9))*plague
    base=np.array(lin('#33241f')); pink=np.array(lin('#b8796c')); c=base[None]*(.8+.4*noise(P,20,4)[:,None]); c=c*(1-bare[:,None])+pink*bare[:,None]*(.85+.2*noise(P,50,6)[:,None]); c=c*(1-lids[:,None]*.75)+np.array(lin('#3a1f1d'))*lids[:,None]*.75; c=c*(1-mouth[:,None])+np.array(lin('#5e1a1c'))*mouth[:,None]; c=c*(1-mange[:,None]*.8)+np.array(lin('#9a5a4c'))*mange[:,None]*.8; c=c*(1-sores[:,None])+np.array(lin('#7a0f0c'))*sores[:,None]; paint(o,'col',c); setf(o,'bare',np.clip(bare+mange+sores,0,1))
    arm=armature(name+'.rig',bones(),col); segs={}
    for n,p,a,b in bones0():
        k=n.split('_')[0]
        if k in RAD and k not in('nose','jaw'): segs[n]=(a,b,RAD[k])
    W=autoweights(P,segs); side={'l':P[:,0]>-.012,'r':P[:,0]<.012}
    for n in W:
        if n[-2:] in('_l','_r'): W[n]=W[n]*side[n[-1]]
        if n.split('_')[0] in('shoulder','arm','fore','hand','thigh','shin','foot','toe'): W[n]=W[n]*(P[:,1]>-.45)
    face=ss(-.44,-.5,P[:,1]); 
    for n in W: W[n]=W[n]*(1-face) if n!='head' else W[n]*(1-face)+face
    jaw=ss(.3115,.3075,P[:,2]+(P[:,1]+.7)*.03)*ss(-.52,-.6,P[:,1]); nz=ss(-.7,-.75,P[:,1])*(1-jaw); W['jaw']=jaw*W['head']; W['nose']=nz*W['head']*.8; W['head']=W['head']*(1-jaw)*(1-nz*.8)
    t=sum(W.values()); W={k:w/np.maximum(t,1e-6) for k,w in W.items()}; skin(o,arm,W)
    parts=[o]; em=eyemat(name+' eye',(.42,.2,.1) if plague else (.13,.022,.008),glow=0)
    for s,x in (('l',1),('r',-1)):
        for ob,bn in ((ball('eye',(x*EYE[0],EYE[1],EYE[2]),.024,(x*EDIR[0],EDIR[1],EDIR[2]),em,col),'eye_'+s),(ear(x,col,skinm),'ear_'+s)):
            skin(ob,arm,{bn:np.ones(len(ob.data.vertices))}) if ob.name.startswith('eye') else skin(ob,arm,(lambda z:{bn:z,'head':1-z})(ss(.43,.46,np.array([q.co.z for q in ob.data.vertices])))); parts.append(ob)
        parts.append(lid(x,s,arm,skinm,col))
    # teeth
    def ivory(N): tc=N('TexCoord',3); return N('BsdfPrincipled',Base_Color=ramp(N,N('TexNoise',Vector=tc,Scale=90),[(.3,lin('#a8742a')),(.7,lin('#dcc386'))]),Roughness=.25,Subsurface_Weight=.2,Subsurface_Scale=.01,Coat_Weight=.6)
    iv=material(name+' ivory',ivory)
    for x in (-1,1):
        for (a,b,cc,r,bn) in (((x*.0045,-.742,.322),(x*.0043,-.748,.308),(x*.0036,-.741,.293),.0046,'head'),((x*.0038,-.7,.292),(x*.0036,-.712,.303),(x*.003,-.713,.316),.0036,'jaw')):
            p=spline([a,b,cc],8); tv,tf,_=tube(p,[r*(1-.55*(i/7)**3) for i in range(8)],10); oo=mesh('tooth',SC(tv),tf,iv,col); skin(oo,arm,{bn:np.ones(len(tv))}); parts.append(oo)
    # claws
    cl=material(name+' claw',lambda N:N('BsdfPrincipled',Base_Color=(*lin('#2c211a'),1),Roughness=.3,Coat_Weight=.4)); cv=[];cf=[]; cw={}
    for x,s in ((1,'l'),(-1,'r')):
        for (cx,cy,cz,bn,fl) in [(.112+q*.7+q,-.266+d,.0105,'hand_'+s,1) for q,d in((-.017,.004),(-.006,-.01),(.007,-.01),(.019,.004))]+[(.158+q*1.75,.045+d,.0105,'toe_'+s,1) for q,d in((-.02,.01),(-.007,-.002),(.007,-.002),(.021,.01))]:
            p=spline([(x*cx,cy+.006,cz+.002),(x*cx,cy-.008,cz+.004),(x*cx,cy-.02,cz-.007)],7); tv,tf,_=tube(p,[.0042*(1-i/6)**.7+.0003 for i in range(7)],8); b=len(cv)*0+sum(map(len,cv)); cf+=[tuple(b+i for i in q) for q in tf]; cv.append(tv); cw.setdefault(bn,[]).append((b,len(tv)))
    cv=np.concatenate(cv); oo=mesh('claws',cv,cf,cl,col); W={}
    for bn,rs in cw.items():
        w=np.zeros(len(cv)); 
        for b,n in rs: w[b:b+n]=1
        W[bn]=w
    skin(oo,arm,W); parts.append(oo)
    # tail: ringed skin
    n=150; T=spline(TAIL,n); rs=[.036*(1-i/(n-1))**.75+.0045 for i in range(n)]; tv,tf,tt=tube(T,rs,18,lambda i:1+.035*(i%2)); tm=o_t=mesh('tail',tv,tf,skinm,col); paint(tm,'col',np.array(lin('#a56a5e'))*(1-.45*tt[:,None])*(.85+.25*noise(tv,30,3)[:,None])); u=tt*NT; setf(tm,'bare',1); W={f'tail{i}':np.clip(1-np.abs(u-(i+.5)),0,1) for i in range(NT)}; W['tail0']=np.maximum(W['tail0'],(u<.5)*1.); W[f'tail{NT-1}']=np.maximum(W[f'tail{NT-1}'],(u>NT-.5)*1.); skin(tm,arm,W); sb=tm.modifiers.new('s','SUBSURF'); sb.levels=0; sb.render_levels=1; parts.append(tm)
    # whiskers
    wv=[];wf=[];rn=np.random.default_rng(seed)
    for x in (-1,1):
        for i in range(14):
            a=np.array([x*(.028+rn.uniform(-.004,.004)),-.715+rn.uniform(-.018,.022),.325+rn.uniform(-.012,.012)]); d=np.array([x*rn.uniform(.75,1.1),rn.uniform(-.35,.35),rn.uniform(-.25,.45)]); L=rn.uniform(.09,.17); p=spline([a,a+d*L*.5+[0,0,.012],a+d*L+[0,.02,-.02]],9); tv,tf,_=tube(p,[.0009*(1-j/8.5) for j in range(9)],4); b=sum(map(len,wv)); wf+=[tuple(b+q for q in z) for z in tf]; wv.append(tv)
    wv=np.concatenate(wv); oo=mesh('whiskers',SC(wv),wf,material(name+' whisk',lambda N:N('BsdfPrincipled',Base_Color=(.35,.3,.26,1),Roughness=.3)),col); skin(oo,arm,{'nose':np.ones(len(wv))}); parts.append(oo)
    if hairs:
        face=ss(-.44,-.66,P[:,1]); low=ss(.13,.045,P[:,2]); ridge=ss(.3,.42,P[:,2])*ss(-.52,-.25,P[:,1])
        dens=np.clip(1-bare*1.25,0,1)*np.clip(1-mange*1.1,0,1)*np.clip(1-sores,0,1)*(1+1.2*face); ln=.047*(1-.72*face)*(1-.6*low)*(1+.5*ridge)*(.75+.5*noise(P,8,7))*np.clip(dens+.3,0,1)*long
        flow=np.zeros_like(P); flow[:,1]=1; flow[:,2]=-.45*ss(.38,.2,P[:,2])-1.6*low; flow[:,0]=np.sign(P[:,0])*.25*ridge; flow[:,2]+=.35*face
        dk,lt=np.array(pal[0]),np.array(pal[1]); belly=ss(.24,.13,P[:,2])*ss(.45,.2,ax/.14)*(P[:,1]>-.5); m=np.clip(.35+.55*noise(P,11,8)+.5*face*ss(.36,.3,P[:,2])+.7*belly,0,1)[:,None]; tint=dk*(1-m)+lt*m; fm=furmat(name+' fur',None,None,wet=wet)
        parts.append(groom(o,name+' under',fm,int(hairs*.72),ln*.72,flow,dens,lift=.5,curl=.6,clump=.35+wet*.5,rad=.00042*thick,seed=seed,col=col,colour=tint*.8,mess=.35)); parts.append(groom(o,name+' guard',fm,int(hairs*.28),ln*1.35,flow,dens*(1-.6*face),lift=.45,curl=.7,clump=.75,size=.022,rad=.0006*thick,seed=seed+50,col=col,colour=tint*1.25,mess=.22))
    return arm,parts,col
def blink(arm,a):
    for s,x in(('l',1),('r',-1)): arm.pose.bones['lid_'+s].rotation_quaternion=Quaternion((0,1,0),a*x)
if __name__=='__main__':
    reset(); arm,parts,col=build(plague=float(sys.argv[1]) if len(sys.argv)>1 else 0); blink(arm,float(sys.argv[2]) if len(sys.argv)>2 else 0)
    bpy.ops.mesh.primitive_plane_add(size=30); bpy.context.object.data.materials.append(material('g',lambda N:N('BsdfPrincipled',Base_Color=(.07,.06,.055,1),Roughness=.6)))
    world((.05,.07,.12),1); light('AREA',(-1.6,-2.2,1.8),(0,-.2,.25),70,(1,.78,.55),.8); light('AREA',(1.8,1.2,1.6),(0,0,.3),90,(.5,.68,1),.6); light('AREA',(1.6,-2,.8),(0,-.3,.3),12,(.7,.8,1),1.2)
    cycles(1100,700,32); camera((-1.35,-1.75,.75),(0,.02,.24),26,2.8,1.95); still('/tmp/w/film/rat_a.png'); camera((.5,-1.45,.5),(0.02,-.52,.36),17,2.8); still('/tmp/w/film/rat_b.png')
