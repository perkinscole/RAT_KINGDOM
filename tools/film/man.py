"""Townspeople and the King, sculpted on the knights' skeleton. Metres, facing -y."""
import sys; sys.path.insert(0,'/tmp/w/film')
from rat import *
HC=np.array([0,-.012,1.69]) # middle of the head
F0=dict(jaw=1,chin=1,nose=1,nosew=1,hook=0,cheek=1,brow=1,fat=0,age=0,ears=1,lips=1,long=1,eye=1)
def E_(F): return np.array([.0365,-.094,1.708])
def headclay(F,h=.0026):
    c=Clay((-.17,-.19,1.46),(.17,.15,1.90),h); fa=F['fat']; L=F['long']
    c.ball((0,.012,1.745),(.084,.1,.088),.03).ball((0,-.035,1.715),(.07,.068,.075),.03)
    c.ball((0,-.045,1.65),(.058*F['jaw']+fa*.006,.057,.055*L),.035).ball((0,-.086,1.598+.012*(1-L)),(.024*F['chin'],.019,.018),.022)
    c.limb((.063*F['jaw']+fa*.003,-.006,1.66),(.03*F['jaw'],-.078,1.603),.018+fa*.003,.015,.03) # jawline
    c.ball((.044,-.076,1.668),(.026+fa*.005,.022,.02+fa*.004),.022).ball((.058,-.06,1.688),(.016*F['cheek'],.022,.013),.02) # cheeks
    if F.get('plump'): c.ball((.047,-.062,1.655),(.026,.03,.034),.03).ball((.041,-.082,1.676),(.022,.018,.017),.02)
    if fa: c.ball((0,-.055,1.592),(.05,.05,.028*fa+.004),.03)
    c.limb((.012,-.106,1.735),(.055,-.082,1.737),.0125*F['brow'],.011*F['brow'],.016) # brow ridge
    e=E_(F); c.ball(e+[0,-.012,0],(.021,.016,.0145),.016,mode='cut')
    c.ball(e+[0,.004,.0],(.0225,.0205,.0205),.008)
    c.ball(e+[0,-.017,-.0002],(.0165*F['eye']**.5,.02,.0098*F['eye']**2),.0035,rz=-.12,mode='cut').ball(e,.0166,.001,mode='cut')
    n=F['nose']; w=F['nosew']; hk=F['hook']
    c.limb((0,-.1,1.729),(0,-.112-.012*n-hk*.008,1.70),.0085*w,.0095*w,.012).limb((0,-.112-.012*n-hk*.008,1.70),(0,-.12-.024*n,1.677-hk*.008),.009*w,.0125*w,.008).ball((.0125*w,-.112-.01*n,1.674),(.0088*w,.014,.0088),.013).ball((.0068*w,-.118-.014*n,1.6655-hk*.004),(.0036*w,.006,.003),.003,mode='cut')
    c.limb((.0045,-.112,1.668),(.0055,-.111,1.653),.0032,.0036,.006) # philtrum
    l=F['lips']; c.ball((0,-.1,1.642),(.034,.02,.02),.015); c.limb((0,-.1185,1.6475),(.024,-.107,1.6435),.0052*l,.0028,.004).limb((0,-.1175,1.637),(.021,-.107,1.6395),.0062*l,.003,.004)
    c.ball((0,-.112,1.6424),(.0285,.021,.0016),.0022,mode='cut').ball((0,-.094,1.6418),(.024,.018,.0035),.003,mode='cut'); c.ball((0,-.116,1.624),(.018,.006,.004),.008,mode='cut')
    c.limb((.026,-.108,1.668),(.036,-.097,1.64),.0004+.0028*F['age'],.0006,.008,mode='cut') # smile line
    # ears
    q=.0095*F['ears']; c.ball((.087,.012,1.69),(.0085,.019*F['ears'],.031*F['ears']),.006,ry=.22,rx=.15).ball((.094,.007,1.692),(.005,.0115*F['ears'],.02*F['ears']),.005,ry=.3,rx=.15,mode='cut').ball((.087,-.004,1.688),(.005,.005,.008),.005)
    c.limb((0,.012,1.66),(0,.006,1.47),.052+fa*.012,.058+fa*.012,.03).limb((.026,.03,1.71),(.012,-.035,1.49),.016,.011,.02) # neck and its cords
    a=F['age']
    def lines(p):
        d=noise(p,45,3)*.0006; fz=ss(-.05,-.08,p[:,1])
        if a: d=d+a*fz*(.0016*np.sin((p[:,2]-1.76)*520+p[:,0]**2*400)*ss(1.752,1.765,p[:,2])*ss(1.81,1.79,p[:,2])*ss(.055,.03,np.abs(p[:,0])) + .0012*np.sin(np.arctan2(p[:,2]-1.705,np.abs(p[:,0])-.045)*13)*np.exp(-((np.hypot(p[:,2]-1.705,np.abs(p[:,0])-.045)-.029)/.008)**2)) + a*noise(p*[1,1,2.5],28,8)*.0016
        return d
    return c.warp(lines,.02)
def handclay(J,h=.0034):
    """+x hand; J gives finger joints"""
    c=Clay((.68,-.07,1.32),(1.02,.15,1.49),h,sym=False); w=(.735,.065,1.441)
    c.limb((.69,.065,1.441),w,.027,.024,.02,flat=((0,0,1),1.15)).ball((.80,.062,1.441),(.052,.042,.0195),.02).ball((.775,.036,1.432),(.034,.02,.018),.016).ball((.80,.095,1.437),(.045,.016,.016),.014)
    for f,r in (('index',.0108),('middle',.0112),('ring',.0105),('pinky',.009),('thumb',.0125)):
        p=[np.array(J[f'{f}_0{k}_l'][0]) for k in (1,2,3)]+[np.array(J[f'{f}_03_l'][1])]; 
        if f!='thumb': c.limb((.79,p[0][1]*.8+.013,1.443),p[0],.0135,r*1.08,.01)
        for k in range(3): c.limb(p[k],p[k+1],r*(1-.06*k),r*(.95-.09*k),.0035).ball(p[k],r*1.08,.004)
        c.ball(p[3]+np.array([.0,0,.004]),r*.8,.003)
    return c.warp(lambda p:noise(p,60,2)*.0006,.02)
def bodyclay(L,h=.0068):
    c=Clay((-.80,-.46,0),(.80,.46,1.6),h); b=L.get('belly',0); fem=L.get('dress',0) and not L.get('robe',0); r=L.get('robe',0)
    # chest, waist, hips
    c.ball((0,.022,1.33),(.155,.108,.165),.06).ball((0,.005,1.13),(.146+.022*b-.012*bool(fem),.108+.03*b,.16),.07).ball((0,.012,.97),(.15,.118,.1),.06).limb((.06,.04,1.47),(.17,.06,1.445),.058,.066,.05)
    if b: c.ball((0,-.075-.03*b,1.1),(.158,.135,.15),.06)
    if fem: c.ball((.062,-.075,1.315),(.066,.058,.062),.04)
    c.limb((0,.02,1.45),(0,.005,1.535),.075,.066,.03)
    # sleeves: wide, gathered at the cuff
    s=1.35 if r else 1.0; c.limb((.18,.063,1.442),(.45,.07,1.44),.07,.058*s,.04).limb((.45,.07,1.44),(.69,.066,1.438-.02*(s-1)),.057*s,.044*s*s,.03)
    c.limb((.70,.066,1.438-.02*(s-1)),(.76,.066,1.438),.033*s*s,.033*s*s,.004,mode='cut')
    # legs and boots
    if not r:
        if not L.get('dress',0): c.limb((.085,.0,.92),(.089,.0,.54),.088,.058,.03)
        c.limb((.089,.0,.54 if not L.get('dress',0) else .40),(.089,.034,.2),.06 if not L.get('dress',0) else .05,.045,.03)
    c.ball((.089,.028,.4),(.05,.058,.1),.04).limb((.089,.034,.3),(.089,.036,.1),.058,.047,.012).limb((.089,.03,.052),(.092,-.12,.043),.05,.043,.03).ball((.092,-.13,.036),(.045,.06,.034),.02).limb((.089,.034,.31),(.089,.036,.285),.064,.063,.006)
    hem=.07 if r else .2 if L.get('dress',0) else L.get('hem',.66); top=1.0; R0=.158+.02*b; R1=R0+(top-hem)*(.17 if r else .24 if L.get('dress',0) else .28); k=9 if r else 13
    def skirt(p):
        a=np.arctan2(p[...,1]*1.15,p[...,0]); t=np.clip((top-p[...,2])/(top-hem),0,1); rad=np.hypot(p[...,0],(p[...,1]-.01)*1.15); f=np.sin(np.abs(a-np.pi/2)*k+np.sin(a*3)*1.3+t*1.2)*.02+np.sin(np.abs(a+1.1)*k*1.9+2)*.007; f=f*t**.7*(top-hem+.35); R=R0+(R1-R0)*t**1.15+f
        d=(rad-R)*.8; th=.013; shell=np.maximum(np.abs(d+th)-th,p[...,2]-top-.02); low=hem-p[...,2]+f*.6; return smax(shell,low,.012).astype(np.float32)
    c.sym and c.apply((0,0,(top+hem)/2),max((top-hem)/2+.05,R1+.05),skirt,.03)
    c.apply((0,.01,1.02),.3,lambda p:np.hypot(np.hypot(p[...,0]/(.147+.024*b),(p[...,1]-.0+.012*b)/(.117+.05*b))-1,(p[...,2]-1.02)/.16).astype(np.float32)*.15-.011,.006) # belt
    c.apply((0,.0,1.5),.17,lambda p:np.hypot(np.hypot(p[...,0]/.098,(p[...,1]-.012)/.088)-1,(p[...,2]-1.515+p[...,1]*-.35)/.09).astype(np.float32)*.09-.02,.01) # collar
    def folds(p):
        x=np.abs(p[:,0]); arm=ss(.2,.27,x)*ss(1.2,1.3,p[:,2]); q=np.c_[p[:,0]*1.0,p[:,1]*.55+p[:,2]*.3,p[:,2]*.55]; body=(1-arm)*ss(.34,.45,p[:,2])
        n=noise(q,13,1); d=(1-np.abs(n)*2.2)*.0075*body*ss(1.6,1.4,p[:,2]); 
        el=np.exp(-((x-.46)/.075)**2)+.8*np.exp(-((x-.65)/.05)**2)+.6*np.exp(-((x-.25)/.06)**2); d+=arm*el*np.sin(x*150+noise(p,14,4)*3.5+p[:,1]*22)*.0055; d+=noise(p,34,2)*.0018; d+=(1-body)*(1-arm)*noise(p*[1,1,.6],24,5)*.004; return -d
    return c.warp(folds,.03)
def clothmat(name,weave=900,wear=.5):
    def b(N):
        c=N('VertexColor',layer_name='col'); k=N('Attribute',2,attribute_name='kind'); tc=N('TexCoord',3); n1=N('TexNoise',Vector=tc,Scale=6,Detail=8,Roughness=.65); n2=N('TexNoise',Vector=tc,Scale=140,Detail=3)
        w1=N('TexWave',Vector=tc,Scale=weave/6.28,Distortion=1.2,Detail=0,bands_direction='X'); w2=N('TexWave',Vector=tc,Scale=weave/6.28,Distortion=1.2,Detail=0,bands_direction='Z'); w=N('Math',operation='ADD',i_0=w1,i_1=w2)
        dirt=N('SeparateXYZ',2,Vector=tc); col=N('Mix',2,data_type='RGBA',blend_type='MULTIPLY',i_0=wear,i_6=c,i_7=ramp(N,n1,[(.32,.35),(.62,1.1)])); mud=N('Math',operation='MULTIPLY',i_0=N('MapRange',Value=N('Math',operation='ADD',i_0=dirt,i_1=N('Math',operation='MULTIPLY',i_0=n1,i_1=-.45)),From_Min=.18,From_Max=-.14),i_1=.85); col=N('Mix',2,data_type='RGBA',i_0=mud,i_6=col,i_7=(.035,.022,.013,1))
        h=N('Math',operation='ADD',i_0=N('Math',operation='MULTIPLY',i_0=w,i_1=N('MapRange',Value=k,From_Min=0,From_Max=.4,To_Min=.5,To_Max=0)),i_1=N('Math',operation='MULTIPLY',i_0=n2,i_1=.8)); bump=N('Bump',Strength=.45,Distance=.0016,Height=h)
        return N('BsdfPrincipled',Base_Color=col,Roughness=N('MapRange',Value=N('Math',operation='ADD',i_0=k,i_1=N('Math',operation='MULTIPLY',i_0=n1,i_1=-.3)),From_Min=-.2,From_Max=.9,To_Min=.95,To_Max=.32),Metallic=N('Math',operation='GREATER_THAN',i_0=k,i_1=.8),Sheen_Weight=N('MapRange',Value=k,From_Min=0,From_Max=.3,To_Min=.35,To_Max=0),Sheen_Roughness=.4,Normal=bump)
    return material(name,b)
def facemat(name):
    def b(N):
        c=N('VertexColor',layer_name='col'); tc=N('TexCoord',3); n1=N('TexNoise',Vector=tc,Scale=38,Detail=7); pore=N('TexVoronoi',Vector=tc,Scale=620); n2=N('TexNoise',Vector=tc,Scale=210,Detail=3)
        col=N('Mix',2,data_type='RGBA',blend_type='MULTIPLY',i_0=.45,i_6=c,i_7=ramp(N,n1,[(.3,(.75,.5,.45)),(.65,(1.05,1.02,1))])); wet=N('Attribute',2,attribute_name='wet')
        return N('BsdfPrincipled',Base_Color=col,Roughness=N('MapRange',Value=wet,To_Min=N('MapRange',Value=n1,From_Min=.3,From_Max=.7,To_Min=.4,To_Max=.58),To_Max=.12),Subsurface_Weight=.28,Subsurface_Radius=(.012,.004,.002),Subsurface_Scale=1.,Specular_IOR_Level=.45,Coat_Weight=wet,Coat_Roughness=.08,Normal=N('Bump',Strength=.35,Distance=.0006,Height=N('Math',operation='ADD',i_0=pore,i_1=n2)))
    return material(name,b)
def humaneye(name,iris):
    def b(N):
        g=N('Attribute',2,attribute_name='iris'); tc=N('TexCoord',3); n=N('TexNoise',Vector=tc,Scale=600); col=ramp(N,g,[(0,(.002,)*3),(.2,(.002,)*3),(.235,tuple(q*1.5 for q in iris)),(.4,iris),(.455,(.02,.015,.012)),(.5,(.72,.66,.6)),(1,(.6,.36,.32))]); col=N('Mix',2,data_type='RGBA',blend_type='MULTIPLY',i_0=.35,i_6=col,i_7=N('MapRange',Value=n,To_Min=.4,To_Max=1.5)); return N('BsdfPrincipled',Base_Color=col,Roughness=.15,Coat_Weight=1,Coat_Roughness=.015,Subsurface_Weight=.05,Subsurface_Scale=.004)
    return material(name,b)
def skeleton(name,col,face=True):
    """The CC0 man's skeleton with extra bones for the face"""
    pre=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath='/home/user/RAT_KINGDOM/public/assets/knight.glb'); new=[o for o in bpy.data.objects if o not in pre]; a=[o for o in new if o.type=='ARMATURE'][0]
    for o in new:
        if o is not a: bpy.data.objects.remove(o,do_unlink=True)
    for c in list(a.users_collection): c.objects.unlink(a)
    col.objects.link(a); a.name=name+'.rig'; a.animation_data_clear()
    J={b.name:(tuple(b.head_local),tuple(b.tail_local)) for b in a.data.bones}; bpy.context.view_layer.objects.active=a; bpy.ops.object.mode_set(mode='EDIT'); eb=a.data.edit_bones
    if not face: bpy.ops.object.mode_set(mode='OBJECT')
    else: _face(a,eb)
    bpy.ops.object.mode_set(mode='OBJECT')
    for b in a.pose.bones: b.rotation_mode='QUATERNION'
    return a,J
def _face(a,eb):
    H=lambda p:HS(np.array(p,float))
    def add(n,h,t,p='Head'): b=eb.new(n); b.head=H(h); b.tail=H(t); b.parent=eb[p]
    add('jaw',(0,-.0,1.665),(0,-.09,1.61)); 
    for s,x in (('l',1),('r',-1)):
        e=E_(F0)*[x,1,1]; add('eye_'+s,e,e+[0,-.05,0]); add('lid_'+s,e,e+[.03,0,0]); add('low_'+s,e,e+[.03,0,0]); add('brow_'+s,(x*.03,-.1,1.735),(x*.03,-.13,1.735)); add('mouth_'+s,(x*.026,-.105,1.642),(x*.026,-.13,1.642))
HK=1.22; HT=[1,(0,0,0),0]
def HS(p):
    if HT[2]: # a slighter jaw
        p=np.asarray(p,float); z=p[...,2:3]; t=ss(1.69,1.59,z)*ss(1.50,1.57,z)*HT[2]; x=p[...,:1]*(1-.30*t*ss(1.67,1.60,z)-.05*t); y=p[...,1:2]+.006*t*(p[...,1:2]<-.03); lz=np.where(z<1.70,np.maximum(1.70-z,0)*.17*ss(1.50,1.60,z),0)*HT[2]; x=x*(1-.2*np.exp(-((z-1.642)/.016)**2-(p[...,1:2]+.11)**2/.03**2)*HT[2]); p=np.concatenate([x,y,z+lz],-1)
    q=HS0(p); r=(q-[0,0,1.54])*HT[0]+[0,0,1.54]+np.array(HT[1])*ss(1.47,1.56,np.asarray(p,float)[...,2:3])
    if HT[0]!=1: # a flatter crown, to fit under the hair and hats the knights already wear
        z=r[...,2:3]; h=np.maximum(z-1.765,0); r=r*[1,1,0]+np.concatenate([0*z,0*z,np.where(z>1.765,1.765+.075*(1-np.exp(-h/.075)),z)],-1); k=1-.10*ss(1.75,1.83,z); r=np.concatenate([r[...,:1]*k,.01+(r[...,1:2]-.01)*k,r[...,2:]],-1); r[...,1]=np.minimum(r[...,1],.105)
    return r
def HS0(p):
    p=np.asarray(p,float); k=1+(HK-1)*ss(1.5,1.6,p[...,2:3]); c=np.array([0,.0,1.54]); return c+(p-c)*k-np.array([0,-.012,.034])*ss(1.5,1.6,p[...,2:3])
def body_weights(P,J,L):
    seg=dict(pelvis=((0,.03,.93),(0,.02,1.03),.13),spine_01=((0,.01,1.07),(0,0,1.17),.13),spine_02=((0,0,1.2),(0,.005,1.31),.13),spine_03=((0,.005,1.34),(0,.02,1.46),.13),neck_01=((0,.01,1.5),(0,0,1.57),.07))
    for s,x in(('l',1),('r',-1)):
        for n,r in (('clavicle',.06),('upperarm',.06),('lowerarm',.05),('hand',.03),('thigh',.085),('calf',.055),('foot',.045),('ball',.04)): a,b=J[f'{n}_{s}']; seg[f'{n}_{s}']=((x*.07,.05,1.45) if n=='clavicle' else a,(x*.16,.06,1.445) if n=='clavicle' else b if n!='hand' else (x*.8,.065,1.441),r)
    W=autoweights(P,seg,4,4)
    for n in W:
        if n.endswith('_l'): W[n]=W[n]*ss(-.05,.03,P[:,0])
        if n.endswith('_r'): W[n]=W[n]*ss(.05,-.03,P[:,0])
        if n[:5] in('thigh','calf_','foot_','ball_'): W[n]=W[n]*(P[:,2]<1.02)
    # skirts: follow both legs, more so lower down and nearer that leg
    if L.get('robe') or L.get('dress') or L.get('hem',.66)<.9:
        hem=.07 if L.get('robe') else .2 if L.get('dress') else L.get('hem',.66); sk=ss(1.0,.93,P[:,2])*np.where(P[:,2]>hem-.03,1,0)*(1 if L.get('robe') else np.clip((np.minimum(np.hypot(P[:,0]-.089,P[:,1]-.01),np.hypot(P[:,0]+.089,P[:,1]-.01))-(.075 if P is None else .078))/.02,0,1))
        if L.get('robe'): sk=sk*ss(.0,.012,np.minimum(np.hypot(P[:,0]-.09,(P[:,1]+.04)*.55),np.hypot(P[:,0]+.09,(P[:,1]+.04)*.55))-np.where(P[:,2]<.33,.068,0))
        t=ss(.98,.35,P[:,2]); lr=ss(-.14,.14,P[:,0]); kn=ss(.6,.3,P[:,2])*.45; t=t*(1.15 if L.get('dress') else 1); S={'pelvis':1-t*.8,'thigh_l':t*.8*lr*(1-kn),'thigh_r':t*.8*(1-lr)*(1-kn),'calf_l':t*.8*lr*kn,'calf_r':t*.8*(1-lr)*kn}
        for n in W: W[n]=W[n]*(1-sk)+S.get(n,0)*sk
    t=sum(W.values()); return {k:w/np.maximum(t,1e-6) for k,w in W.items()}
def key(L,ks): import json,hashlib; return hashlib.md5(json.dumps([(k,L.get(k)) for k in ks],sort_keys=True).encode()).hexdigest()[:8]
def head_weights(Q):
    """Q unscaled head points"""
    P=Q; ax=np.abs(P[:,0]); hd=ss(1.52,1.6,P[:,2]+P[:,1]*-.35); jaw=ss(1.6424,1.6405,P[:,2])*ss(.005,-.05,P[:,1])*ss(.075,.045,ax); jaw=np.maximum(jaw,ss(1.655,1.625,P[:,2])*ss(.02,-.03,P[:,1])*ss(1.545,1.58,P[:,2])*(P[:,2]<1.6424)*.9); br=np.exp(-(((ax-.034)/.022)**2+((P[:,2]-1.738)/.012)**2))*ss(-.06,-.08,P[:,1]); mo=np.exp(-(((ax-.027)/.012)**2+((P[:,2]-1.642)/.011)**2))*ss(-.07,-.09,P[:,1])*.8
    W={'neck_01':(1-hd)*ss(1.49,1.53,P[:,2]),'spine_03':(1-hd)*(1-ss(1.49,1.53,P[:,2])),'jaw':hd*jaw*(1-mo)}
    for s,x in(('l',1),('r',-1)): m=P[:,0]*x>0; W['brow_'+s]=hd*br*m; W['mouth_'+s]=hd*mo*m
    W['Head']=np.clip(1-sum(W.values()),0,1); return W
def person(name,L):
    """Returns (rig, parts, collection). L is a look, as in folk.js."""
    col=bpy.data.collections.new(name); bpy.context.scene.collection.children.link(col); F={**F0,**L.get('face',{})}; arm,J=skeleton(name,col); parts=[]; seed=L.get('seed',1); sick=L.get('sick',0)
    skinc=np.array(lin(L['skin'])); skinm=facemat(name+' skin'); cloth=clothmat(name+' cloth')
    # --- body
    def mk():
        v,f=bodyclay(L).mesh(); return relax(v,f,2),f
    v,f=cached('body'+key(L,['belly','dress','robe','hem']),mk); o=mesh(name+' body',v,f,cloth,col); P=v; ax=np.abs(P[:,0]); r=np.hypot(ax-.089,P[:,1]-.02)
    c0,c1,c2=[np.array(lin(L[k])) for k in('cloth','trim','hose')]; C_=np.tile(c0,(len(P),1)); kind=np.zeros(len(P)); boots=(P[:,2]<.325)&(np.hypot(ax-.09,(P[:,1]+.04)*.5)<.09); leg=(P[:,2]<.9)&~boots&(np.hypot(ax-.088,P[:,1]-.01)<.0925)&(P[:,2]<L.get('hem',.66)+.06 if not (L.get('robe') or L.get('dress')) else P[:,2]<.4)
    C_[leg]=c2; belt=np.abs(P[:,2]-1.02)<.0235; belt&=(ax<.24); C_[belt]=lin('#2a1a10'); kind[belt]=.4; C_[boots]=lin('#2a1b12'); kind[boots]=.42; cuff=(ax>.655)&(P[:,2]>1.3); C_[cuff]=c1; collar=(P[:,2]>1.485)&(ax<.14); cm=ss(1.478,1.488,P[:,2])*ss(.15,.135,ax); C_=C_*(1-cm[:,None])+c1*cm[:,None]
    if L.get('robe') or L.get('dress'): hem=.07 if L.get('robe') else .2; h=(P[:,2]<hem+.05)&~boots&~leg; C_[h]=c1
    if L.get('placket'): m=(ax<.028)&(P[:,1]<0)&(P[:,2]>.05)&(P[:,2]<1.5)&~belt; C_[m]=c1
    if sick: m=ss(.25,.5,noise(P,7,seed)); C_=C_*(1-m[:,None]*.55*sick)+np.array([.05,.004,.003])*m[:,None]*.55*sick
    paint(o,'col',C_); setf(o,'kind',kind); skin(o,arm,body_weights(P,J,L)); parts.append(o)
    if L.get('dress') and not L.get('robe'): # petticoats
        hem=.2; b_=L.get('belly',0); R1=(.158+.02*b_)+.8*.24; vs=[];n,m=16,90
        for i in range(n):
            for j in range(m): q=j/m*6.2832; g=1-i/n; vs.append((np.cos(q)*(R1*.93*g+.012*np.sin(q*23)*g),(np.sin(q)*(R1*.93*g+.012*np.sin(q*23)*g))/1.15+.01,hem+.045+.10*(1-g)**.5+.022*np.sin(q*15+i*.9)*g+.02*np.sin(i*2.1)*g))
        vs=np.array(vs); pc=mesh(name+' petticoat',vs,[(i*m+j,i*m+(j+1)%m,(i+1)*m+(j+1)%m,(i+1)*m+j) for i in range(n-1) for j in range(m)],cloth,col); paint(pc,'col',np.tile(np.array(lin('#8f8676')),(len(vs),1))*(.6+.5*(np.hypot(vs[:,0],vs[:,1])/R1)[:,None])); setf(pc,'kind',0); lr=ss(-.14,.14,vs[:,0]); t=.92; kn=.45; skin(pc,arm,{'pelvis':np.full(len(vs),1-t),'thigh_l':t*lr*(1-kn),'thigh_r':t*(1-lr)*(1-kn),'calf_l':t*lr*kn,'calf_r':t*(1-lr)*kn}); parts.append(pc)
    if L.get('apron'): # a panel laid on the front of the skirt
        n,m=26,18; co=[]
        for i in range(n+1):
            for j in range(m+1): 
                z=1.27-(i/n)*.62; x=(j/m-.5)*(.25+.1*ss(1.2,.75,z)); co.append((x,z))
        from scipy.spatial import cKDTree
        t=cKDTree(P[:,[0,2]][P[:,1]<.0]); pf=P[P[:,1]<0]; vs=[]
        for x,z in co: ids=t.query_ball_point((x,z),.022); y=min(pf[ids,1]) if ids else -.2; vs.append((x,y-.012,z))
        vs=np.array(vs); g=vs[:,1].reshape(n+1,m+1); from scipy.ndimage import gaussian_filter; vs[:,1]=np.minimum(gaussian_filter(g,1.2),g+.004).ravel(); fs=[(i*(m+1)+j,i*(m+1)+j+1,(i+1)*(m+1)+j+1,(i+1)*(m+1)+j) for i in range(n) for j in range(m)]; q=mesh(name+' apron',vs,fs,cloth,col); paint(q,'col',np.tile(lin('#b9ab8a'),(len(vs),1))*(.8+.25*noise(vs,9,2)[:,None])); setf(q,'kind',0); z=q.modifiers.new('s','SOLIDIFY'); z.thickness=.006; z=q.modifiers.new('b','SUBSURF'); z.levels=1; z.render_levels=1; skin(q,arm,body_weights(vs,J,{**L,'robe':1})); parts.append(q)
    # --- hands
    def mh():
        v,f=handclay(J).mesh(); return relax(v,f,2),f
    hv,hf=cached('hand',mh)
    for s,x in(('l',1),('r',-1)):
        v=hv*[x,1,1]; q=mesh(name+' hand',v,hf if x>0 else hf[:,::-1],skinm,col); seg={'lowerarm_'+s:((x*.6,.066,1.441),(x*.72,.065,1.441),.03),'hand_'+s:((x*.755,.065,1.441),(x*.83,.065,1.441),.036)}
        for fi in('index','middle','ring','pinky','thumb'):
            for k in(1,2,3): seg[f'{fi}_0{k}_{s}']=(*J[f'{fi}_0{k}_{s}'],.011)
        W=autoweights(v,seg,6,2); skin(q,arm,W); tip=ss(.93,1.0,np.abs(v[:,0])); paint(q,'col',skinc*(1-.25*tip[:,None])+np.array([.25,.05,.03])*tip[:,None]*.25); setf(q,'wet',0); parts.append(q)
    headparts(name,L,F,arm,col,parts,skinm,cloth)
    return arm,parts,col
def headparts(name,L,F,arm,col,parts,skinm,cloth):
    skinc=np.array(lin(L['skin'])); seed=L.get('seed',1); sick=L.get('sick',0)
    # --- head
    def mf():
        v,f=headclay(F).mesh(); return relax(v,f,2),f
    hdv,hdf=cached('head'+key({'f':F},['f']),mf); P=hdv; o=mesh(name+' head',HS(P),hdf,skinm,col); ax=np.abs(P[:,0]); g=lambda x,y,z,r:np.exp(-((ax-x)**2+(P[:,1]-y)**2+(P[:,2]-z)**2)/r**2)
    C_=np.tile(skinc,(len(P),1)); red=np.clip(.9*g(.05,-.085,1.672,.026)+1.0*g(0,-.135,1.675,.02)+.8*g(.092,.01,1.69,.025),0,1)*L.get('ruddy',.7); C_=C_*(1-red[:,None]*[.1,.5,.5]); lip=np.clip(ss(.0095*F['lips'],.004,np.abs(P[:,2]-1.6425))*ss(.03,.02,ax)*ss(-.098,-.108,P[:,1]),0,1); C_=C_*(1-lip[:,None]*np.array([.22,.6,.55])*(1+.35*L.get('makeup',0))); soc=g(.036,-.1,1.70,.02); C_=C_*(1-soc[:,None]*(.25*(1-L.get('makeup',0))+.3*sick)*np.array([.6,1,.85])); stub=ss(1.655,1.64,P[:,2])*ss(-.03,-.06,P[:,1])*ss(1.56,1.6,P[:,2])*L.get('stubble',0); C_=C_*(1-stub[:,None]*[.5,.42,.35])
    inside=(P[:,1]>-.105)&(np.abs(P[:,2]-1.642)<.008)&(ax<.027)&(P[:,1]<-.06); C_[inside]=[.09,.012,.012]; wet=np.zeros(len(P)); wet[inside]=.6; wet=np.maximum(wet,lip*.35)
    if sick: 
        so=ss(.45,.58,noise(P,42,seed+3))*ss(1.5,1.56,P[:,2]); C_=C_*(1-.35*sick*np.array([.35,.0,.25])); C_=C_*(1-so[:,None]*sick)+np.array([.16,.01,.008])*so[:,None]*sick; wet=np.maximum(wet,so*.7)
    if L.get('freckles'): fr=ss(.62,.75,noise(P,210,8))*(g(.045,-.09,1.685,.03)+g(0,-.13,1.69,.02)); C_=C_*(1-np.clip(fr,0,1)[:,None]*L['freckles']*np.array([.45,.65,.7]))
    if L.get('makeup'): mk_=np.clip(g(.04,-.1,1.72,.013)*1.2,0,1); C_=C_*(1-mk_[:,None]*L['makeup'])+np.array([.03,.015,.02])*mk_[:,None]*L['makeup']
    paint(o,'col',C_); setf(o,'wet',wet); skin(o,arm,head_weights(P)); parts.append(o)
    em=humaneye(name+' eye',lin(L.get('iris','#4a3520'))); lm=skinm
    for s,x in(('l',1),('r',-1)):
        e=E_(F)*[x,1,1]; q=ball('eye',tuple(e),.0162,(x*.05,-1,0),em,col); skin(q,arm,{'eye_'+s:np.ones(len(q.data.vertices))}); parts.append(q)
        for v in q.data.vertices: v.co=HS(E_(F)*[x,1,1])+(np.array(v.co)-SC(np.array(e)))*HK if False else v.co
        for nm,sg,b0 in(('lid_',1,.42),('low_',-1,.36)):
            n,m=8,22; vs=[]
            for i in range(n+1):
                for j in range(m+1): a=j/m*np.pi; b=b0*(np.sin(a)**.6 if nm=='low_' else np.sin(a)**.55)+(i/n)*1.0; rr=.0174+.0012*np.exp(-(i/1.3)**2); vs.append(e+rr*np.array([np.cos(a),-np.sin(a)*np.cos(b),sg*np.sin(a)*np.sin(b)]))
            vs=np.array(vs); fs=[(i*(m+1)+j,i*(m+1)+j+1,(i+1)*(m+1)+j+1,(i+1)*(m+1)+j) for i in range(n) for j in range(m)]; q=mesh(nm,HS(vs),fs,lm,col); ed=np.exp(-(np.repeat(np.arange(n+1),m+1)/1.5)**2)[:,None]; paint(q,'col',skinc*(1-ed*[.35,.6,.6])*(1-.35*sick)); setf(q,'wet',.15); z=q.modifiers.new('s','SOLIDIFY'); z.thickness=.0016; skin(q,arm,{nm+s:np.ones(len(vs))}); parts.append(q)
            if nm=='lid_': # a dark lash line
                p=spline([e+.0184*np.array([np.cos(a),-np.sin(a)*np.cos(.42*np.sin(a)**.55),np.sin(a)*np.sin(.42*np.sin(a)**.55)]) for a in np.linspace(.0,np.pi,9)],16); lz=L.get('lash',.4); tv,tf,_=tube(p,[.0011*lz+.0002+.0008*lz*(i/15 if x<0 else 1-i/15) for i in range(16)],6); q=mesh('lash',HS(tv),tf,lm,col); paint(q,'col',np.tile([.012,.008,.007],(len(tv),1))); setf(q,'wet',0); skin(q,arm,{'lid_'+s:np.ones(len(tv))}); parts.append(q)
    # the ball() helper pushes through the rat's head scale, so put the eyes where they belong
    for q in parts:
        if q.name.startswith('eye'):
            x=1 if 'eye_l' in q.vertex_groups else -1; e=E_(F)*[x,1,1]; c=np.mean([v.co[:] for v in q.data.vertices],0)
            for v in q.data.vertices: v.co=HS(e)+(np.array(v.co)-SC(e))/1.0*HK*HT[0]/KS(e)
    # --- teeth
    tm=material(name+' teeth',lambda N:N('BsdfPrincipled',Base_Color=(*lin('#cdbd92'),1),Roughness=.2,Coat_Weight=.6)); rn=np.random.default_rng(seed)
    for up,bn in((1,'Head'),(-1,'jaw')):
        vs=[];fs=[]
        for i in range(8):
            if rn.random()<.18*(1+F['age']): continue
            a=(i-3.5)/3.5*1.1; cx,cy=np.sin(a)*.0215,-.092-.0125*np.cos(a); w,hh=.0031,.0055+rn.uniform(-.001,.001); cz=1.6425+up*.0052; b=len(vs)
            for dx,dy,dz in [(sx,sy,sz) for sz in(-1,1) for sy in(-1,1) for sx in(-1,1)]: k=1 if dz*up>0 else .85; vs.append((cx+dx*w*k*np.cos(a)-dy*.0018*np.sin(a),cy+dx*w*k*np.sin(a)*.9+dy*.0018,cz+dz*hh*.55))
            fs+=[tuple(b+t for t in q) for q in [(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)]]
        q=mesh('teeth',HS(np.array(vs)),fs,tm,col); z=q.modifiers.new('s','SUBSURF'); z.render_levels=2; skin(q,arm,{bn:np.ones(len(vs))}); parts.append(q)
    # --- hair: brows, beard, head
    hair=np.array(lin(L['hair'])); hm=furmat(name+' hair',None,None,.3); tint=np.tile(hair,(len(P),1))*(1+.3*noise(P,30,2)[:,None]); btint=np.tile(np.array(lin(L.get('browc',L['hair']))),(len(P),1)); n1=noise(P,26,4)
    brow=ss(.0085,.004,np.abs(P[:,2]-(1.7405+.004*np.sin((ax-.012)/.045*3.1))))*np.clip(1-L.get('thinbrow',0)*(np.abs(P[:,2]-1.7425-.0035*np.sin((ax-.012)/.045*3.1))>.0033),0,1)*ss(.01,.018,ax)*ss(.062,.05,ax)*ss(-.06,-.075,P[:,1]); fl=np.zeros_like(P); fl[:,0]=np.sign(P[:,0]); fl[:,2]=.35
    hd=o; parts.append(groom(hd,name+' brows',hm,int(900*L.get('browd',1)),np.full(len(P),.013*L.get('browlen',1)),fl,brow,lift=.35,clump=.3,size=.006,rad=.00035,seed=seed,col=col,colour=btint,mess=.2))
    line=1.775-.055*ss(-.04,-.02,P[:,1])-.085*ss(.0,.03,P[:,1])-L.get('recede',0)*.03*ss(0,-.08,P[:,1]); scalp=ss(line-.004,line+.006,P[:,2])*np.where((ax>.0865)&(P[:,2]<1.73)&(np.abs(P[:,1]-.01)<.03),0,1); st=L.get('style','short')
    if st!='bald':
        if st=='tonsure': scalp=scalp*ss(1.80,1.785,P[:,2])
        ln=np.full(len(P),{'short':.05,'long':.2,'tonsure':.045,'bun':.05}[st]); fl=np.zeros_like(P); fl[:,1]=.55; fl[:,2]=-1.*ss(1.80,1.74,P[:,2])-.15; fl[:,0]=np.sign(P[:,0])*ss(.0,.03,ax)*.7
        if st=='bun': fl[:,2]=.1; fl[:,1]=1; fl[:,0]=0
        parts.append(groom(hd,name+' hair',hm,16000 if st!='long' else 22000,ln*(.8+.4*n1),fl,scalp,lift=.42 if st!='long' else .3,curl=.75,clump=.6,size=.011,rad=.00038,steps=7,seed=seed+1,col=col,colour=tint,mess=.3,gravity=.12 if st=='long' else .01))
    b=L.get('beard',0)
    if b:
        mask=np.clip(ss(1.654,1.64,P[:,2])*ss(-.005,-.035,P[:,1])*ss(1.555,1.58,P[:,2])+ss(.012,.006,np.abs(P[:,2]-1.655))*ss(.034,.026,ax)*ss(-.095,-.105,P[:,1])*1.2+ss(1.70,1.68,P[:,2])*ss(.056,.064,ax)*ss(.01,-.0,P[:,1])*ss(-.06,-.045,P[:,1]),0,1)*(1-lip)*(~inside); fl=np.zeros_like(P); fl[:,2]=-1; fl[:,1]=-.25; fl[:,0]=np.sign(P[:,0])*.35*ss(1.63,1.655,P[:,2]); ln=(b*ss(1.665,1.60,P[:,2])*ss(.08,.0,ax)+.022)*(.85+.3*n1); parts.append(groom(hd,name+' beard',hm,15000,ln,fl,mask,lift=.4,curl=.8,clump=.65,size=.012,rad=.00038,steps=7,seed=seed+2,col=col,colour=tint*L.get('beardtint',1),mess=.25,gravity=b*.15))
    for q in hats(name,L,F,arm,col,cloth): parts.append(q)
def KS(e): return float(1+.2*ss(-.36,-.5,np.asarray(e)[1]))
def hats(name,L,F,arm,col,cloth):
    out=[]; hat=L.get('hat','none'); c0=np.array(lin(L.get('hatc',L.get('cloth','#444444')))); c1=np.array(lin(L.get('trim','#444444')))
    def done(v,f,c,kind,w=None): o=mesh(name+' hat',HS(v),f,cloth,col); paint(o,'col',c if np.ndim(c)==2 else np.tile(c,(len(v),1))); setf(o,'kind',kind); skin(o,arm,w or {'Head':np.ones(len(v))}); out.append(o); return o
    def clay(fn,h=.0035,lo=(-.24,-.2,1.42),hi=(.24,.32,2.05)):
        c=Clay(lo,hi,h); fn(c); v,f=c.mesh(); return relax(v,f,2),f
    wr=lambda a,s=0:(lambda p:noise(p*[1,1,.6],22,3+s)*a+noise(p,60,5)*a*.25)
    if hat in('hood','kerchief'):
        def fn(c):
            c.ball((0,.018,1.745),(.108,.128,.112),.02).ball((0,.03,1.67),(.1,.105,.09),.03)
            if hat=='hood': c.limb((0,.09,1.79),(0,.2,1.70),.07,.02,.05).ball((0,.03,1.54),(.17,.135,.075),.05).ball((0,.055,1.47),(.21,.12,.04),.03)
            else: c.limb((0,.11,1.68),(0,.15,1.63),.03,.022,.02).limb((.01,.15,1.63),(.03,.185,1.56),.016,.012,.01)
            c.ball((0,-.12,1.69),(.074,.145,.108 if hat=='hood' else .09),.012,mode='cut').ball((0,.01,1.72),(.091,.108,.1),.006,mode='cut').limb((0,.0,1.7),(0,.0,1.38),.082,.095,.01,mode='cut')
            if hat=='kerchief': c.ball((0,-.13,1.62),(.1,.12,.09),.01,mode='cut')
            c.warp(lambda p:-(1-np.abs(noise(p*[1.,1,.7],15,2))*2.4)*.006+noise(p,48,5)*.0018,.02)
        v,f=cached('hat_'+hat,lambda:clay(fn)); hd=ss(1.50,1.6,v[:,2]); done(v,f,c0*(.85+.3*noise(v,14,3)[:,None]),0,{'Head':hd,'neck_01':(1-hd)*.35,'spine_03':(1-hd)*.65})
    if hat=='cap':
        def fn(c): c.ball((0,.02,1.79),(.112,.13,.07),.02).ball((.02,.05,1.825),(.09,.1,.045),.04).limb((0,.02,1.775),(0,.021,1.774),.0,.0,.001); c.ball((0,.012,1.70),(.0985,.114,.1),.006,mode='cut'); c.warp(wr(.007),.02)
        v,f=cached('hat_cap',lambda:clay(fn)); done(v,f,np.where((v[:,2]<1.762)[:,None],c1,c0),0)
    if hat=='straw':
        n,m=60,72; pr=spline([(0,1.885),(.05,1.886),(.088,1.872),(.1,1.83),(.106,1.795),(.15,1.785),(.21,1.775),(.245,1.76)],n); vs=[];fs=[]
        for i in range(n):
            for j in range(m): a=j/m*6.2832; r,z=pr[i]; w=.008*np.sin(a*2+1)*(i/n)**4+.012*np.sin(a*3)*(i/n)**5+.0011*np.sin(i*2.1+a*2)+(.002*np.sin(a*36+i*1.9)); vs.append((np.cos(a)*r*.98,.012+np.sin(a)*r*1.05,z+w))
        fs=[(i*m+j,(i+1)*m+j,(i+1)*m+(j+1)%m,i*m+(j+1)%m) for i in range(n-1) for j in range(m)]; vs=np.array(vs); i=np.repeat(np.arange(n),m); c=np.array(lin('#b08d42'))*(.7+.3*(i%2)[:,None])*(.85+.3*noise(vs,40,2)[:,None]); band=(vs[:,2]>1.797)&(vs[:,2]<1.828)&(np.hypot(vs[:,0],vs[:,1])<.115); c[band]=c0; o=done(vs,fs,c,0); z=o.modifiers.new('s','SOLIDIFY'); z.thickness=.004
    if hat=='crown':
        n,m=14,168; vs=[]
        for i in range(n):
            for j in range(m): a=j/m*6.2832; t=i/(n-1); pk=.028+.052*np.abs(np.cos(a*4))**3; r=.1045+.012*t+.0022*np.sin(j*1.3)*0; z=1.785+t*pk+.012; vs.append((np.cos(a)*r*.97,.012+np.sin(a)*r*1.08,z+np.sin(a)*.012))
        fs=[(i*m+j,i*m+(j+1)%m,(i+1)*m+(j+1)%m,(i+1)*m+j) for i in range(n-1) for j in range(m)]; g=np.array(lin('#c8922a')); o=done(np.array(vs),fs,g,1); z=o.modifiers.new('s','SOLIDIFY'); z.thickness=.006; z=o.modifiers.new('b','BEVEL'); z.width=.0012
        for zz,rr in((1.818,.0045),(1.838,.003)): p=[(np.cos(a)*.1065*.97,.012+np.sin(a)*.1065*1.08,zz-.018+np.sin(a)*.012) for a in np.linspace(0,6.2832,97)]; tv,tf,_=tube(p,[rr]*97,8); done(tv,tf,g,1)
        import bmesh; gem=material(name+' gem',lambda N:N('BsdfPrincipled',Base_Color=(.35,.004,.012,1),Roughness=.05,Coat_Weight=1,Subsurface_Weight=.3,Subsurface_Scale=.01))
        for k in range(8):
            a=k/8*6.2832; c=np.array([np.cos(a)*.115*.97,.012+np.sin(a)*.115*1.08,1.87+np.sin(a)*.012]); bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=2,radius=.0085 if k%2 else .0065); me=bpy.data.meshes.new('gem'); bm.to_mesh(me); bm.free(); o=link(bpy.data.objects.new('gem',me),col); 
            for v in me.vertices: v.co=HS(c+np.array(v.co))
            me.materials.append(gem); skin(o,arm,{'Head':np.ones(len(me.vertices))}); out.append(o)
    if L.get('mantle'): # ermine over the shoulders
        def fn(c): c.ball((0,.035,1.47),(.235,.15,.075),.03).ball((.17,.055,1.44),(.09,.1,.06),.03).ball((0,-.09,1.40),(.13,.05,.06),.03); c.limb((0,.0,1.7),(0,.01,1.44),.088,.075,.02,mode='cut'); c.warp(wr(.006),.02)
        v,f=cached('mantle',lambda:clay(fn,.006,(-.36,-.25,1.28),(.36,.3,1.65))); o=mesh(name+' mantle',v,f,cloth,col); paint(o,'col',np.tile(lin('#8f8878'),(len(v),1))); setf(o,'kind',0); x=np.abs(v[:,0]); a=ss(.15,.27,x)*.55; W={'spine_03':1-a,'clavicle_l':a*(v[:,0]>0),'clavicle_r':a*(v[:,0]<0)}; skin(o,arm,W); fl=np.c_[np.sign(v[:,0])*.5,v[:,1]*3,-np.ones(len(v))]; spots=ss(.45,.5,noise(v,26,9))[:,None]; hm=furmat(name+' ermine',None,None,.4); out.append(o); out.append(groom(o,name+' ermine',hm,42000,np.full(len(v),.034),fl,np.ones(len(v)),lift=.55,clump=.5,size=.014,rad=.0005,seed=4,col=col,colour=np.array(lin('#e9e2d2'))*(1-spots)+np.array(lin('#17120f'))*spots,mess=.3))
    return out
def swing(bone,arm,axis,ang):
    """Turns a bone about a world axis (rest space)"""
    b=arm.pose.bones[bone]; m=b.bone.matrix_local.to_3x3(); ax=(m.transposed()@Vector(axis)).normalized(); b.rotation_quaternion=b.rotation_quaternion@Quaternion(ax,ang)
def relaxpose(arm):
    for s,x in(('l',1),('r',-1)):
        swing('upperarm_'+s,arm,(0,1,0),x*1.18); swing('lowerarm_'+s,arm,(0,0,1),-x*.35)
        for f in('index','middle','ring','pinky'):
            for k in(1,2,3):
                if f'{f}_0{k}_{s}' in arm.pose.bones: swing(f'{f}_0{k}_{s}',arm,(0,1,0),x*.3)
SK=['#d9a883','#c58e68','#a8714c','#7c4f33','#e2b794']
LOOKS=dict(
 farmer=dict(cloth='#6b5a2e',trim='#b5a47e',hose='#4c3a28',skin=SK[1],hair='#6b4423',hat='straw',beard=.045,face=dict(nose=1.35,jaw=1.08,ears=1.25,age=.5),ruddy=1,apron=0,hem=.62,seed=3),
 goodwife=dict(cloth='#6e3428',trim='#c4b592',hose='#4c3a28',skin=SK[0],hair='#8a3b1c',hat='kerchief',hatc='#c4b592',dress=1,apron=1,style='bun',face=dict(jaw=.88,chin=.85,brow=.6,lips=1.25,nose=.85,eye=1.12,fat=.35),ruddy=1,seed=5,iris='#3f5a3a'),
 baker=dict(cloth='#8d7f62',trim='#cfc3a2',hose='#4a4034',skin=SK[4],hair='#1f1a17',hat='cap',belly=1,apron=1,face=dict(fat=1,jaw=1.15,nose=1.1,nosew=1.35,cheek=1.3),ruddy=1.2,stubble=.8,seed=7),
 smith=dict(cloth='#3d4a52',trim='#7a5a38',hose='#2e2620',skin=SK[3],hair='#14100e',hat='none',beard=.03,face=dict(jaw=1.2,brow=1.35,nosew=1.4,chin=1.2,lips=1.4),ruddy=.3,hem=.7,seed=9),
 widow=dict(cloth='#2c2e38',trim='#5a5550',hose='#222222',skin=SK[4],hair='#b9b2a4',hat='hood',dress=1,style='short',face=dict(jaw=.85,nose=1.5,hook=1,age=1,cheek=1.3,lips=.6,fat=0,eye=.95),ruddy=.6,seed=11,iris='#58707c'),
 king=dict(cloth='#6b0f22',trim='#b98a2c',hose='#2a1010',skin=SK[4],hair='#cfc8b8',hat='crown',robe=1,belly=1,beard=.13,style='long',mantle=1,placket=1,browlen=1.5,face=dict(fat=.55,nose=1.4,nosew=1.2,age=1,brow=1.2,hook=.5,ears=1.1),ruddy=1.1,seed=13,iris='#4d6a86'))
if __name__=='__main__':
    reset(); names=sys.argv[1].split(','); S=int(sys.argv[2]) if len(sys.argv)>2 else 1
    for i,n in enumerate(names):
        arm,parts,col=person(n,LOOKS[n]); relaxpose(arm); arm.location=((i-(len(names)-1)/2)*.95,0,0)
    bpy.ops.mesh.primitive_plane_add(size=40); bpy.context.object.data.materials.append(material('g',lambda N:N('BsdfPrincipled',Base_Color=(.07,.06,.055,1),Roughness=.7)))
    w=len(names)*.95; world((.06,.08,.13),1.2); light('AREA',(-2.2,-3.2,2.9),(0,0,1.4),240,(1,.8,.6),.9); light('AREA',(2.5,2,2.6),(0,0,1.4),260,(.5,.68,1),.7); light('AREA',(2.2,-3,1.4),(0,0,1.4),45,(.7,.8,1),1.4)
    if len(names)>1: cycles(int(1400),760,24); camera((0,-5.2,1.45),(0,0,1.0),24 if w<5 else 27); still('/tmp/w/film/men.png')
    else: cycles(620,760,24); camera((-.55,-1.6,1.76),(0,-.02,1.70),19); still('/tmp/w/film/man_a.png'); camera((.3,-4.6,1.4),(0,0,.98),27); still('/tmp/w/film/man_b.png')
