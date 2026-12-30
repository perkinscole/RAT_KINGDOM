"""The bosses, carried over from the game's own sculpting code at a much finer resolution, then given fur and proper surfaces."""
import sys; sys.path.insert(0,'/tmp/w/film')
from man import *; import json
def load(k):
    d='/tmp/w/film/cache/'; J=json.load(open(d+k+'.json')); g=lambda f,t,n:np.fromfile(d+k+'.'+f,t).reshape(-1,n); J.update(pos=g('pos','f4',3),col=g('col','f4',3),mat=g('mat','f4',3),idx=g('idx','u4',3).astype(np.int64),bones=g('bones','u4',4),w=g('w','f4',4),bare=np.fromfile(d+k+'.bare','f4')); return J
B=lambda p:np.stack([p[...,0],-p[...,2],p[...,1]],-1)*.01
def goremat(name):
    def b(N):
        c=N('VertexColor',layer_name='col'); w=N('Attribute',2,attribute_name='wet'); g=N('Attribute',2,attribute_name='glow'); tc=N('TexCoord',3); n1=N('TexNoise',Vector=tc,Scale=26,Detail=8,Roughness=.65); n2=N('TexVoronoi',Vector=tc,Scale=95); n3=N('TexNoise',Vector=tc,Scale=130,Detail=4)
        col=N('Mix',2,data_type='RGBA',blend_type='MULTIPLY',i_0=.7,i_6=c,i_7=ramp(N,n1,[(.3,(.22,.17,.16)),(.5,(.62,.5,.46)),(.68,(.86,.66,.56))])); rough=N('MapRange',Value=N('Math',operation='ADD',i_0=w,i_1=N('Math',operation='MULTIPLY',i_0=n1,i_1=-.35)),From_Min=-.1,From_Max=.75,To_Min=.85,To_Max=.16)
        h=N('Math',operation='ADD',i_0=N('Math',operation='ADD',i_0=n2,i_1=n3),i_1=N('Math',operation='MULTIPLY',i_0=n1,i_1=2.)); return N('BsdfPrincipled',Base_Color=col,Roughness=rough,Subsurface_Weight=N('MapRange',Value=w,To_Min=.1,To_Max=.45),Subsurface_Radius=(.03,.007,.004),Subsurface_Scale=.6,Coat_Weight=N('MapRange',Value=w,From_Min=.4,From_Max=1,To_Max=.9),Coat_Roughness=.12,Emission_Color=c,Emission_Strength=N('Math',operation='MULTIPLY',i_0=g,i_1=1.6),Normal=N('Bump',Strength=.55,Distance=.004,Height=h))
    return material(name,b)
def metalmat(name,col=(.5,.3,.07)):
    def b(N):
        tc=N('TexCoord',3); n=N('TexNoise',Vector=tc,Scale=30,Detail=8); r=ramp(N,n,[(.42,0),(.6,1)]); return N('BsdfPrincipled',Base_Color=N('Mix',2,data_type='RGBA',i_0=r,i_6=(*col,1),i_7=(.07,.025,.01,1)),Metallic=N('MapRange',Value=r,To_Min=1,To_Max=.25),Roughness=N('MapRange',Value=n,From_Min=.3,From_Max=.7,To_Min=.2,To_Max=.65),Normal=N('Bump',Strength=.5,Distance=.003,Height=n))
    return material(name,b)
def eyeset(e,arm,mat,col,names,king,name):
    c=B(np.array(e['c'],float)); r=e['r']*.01; d=B(np.array(e['look'],float)); d/=np.linalg.norm(d); rig=e['rig']; rig={'headx':'Head','spine_03x':'spine_03'}.get(rig,rig) if king else rig; out=[]
    import bmesh; bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=32,v_segments=20,radius=1); me=bpy.data.meshes.new('eye'); bm.to_mesh(me); bm.free(); me.shade_smooth(); v=np.array([x.co[:] for x in me.vertices]); a=np.arccos(np.clip(v[:,2],-1,1)); R=np.array(Vector((0,0,1)).rotation_difference(Vector(d)).to_matrix()); w=(v*(1+.1*np.exp(-(a/.5)**2))[:,None])@R.T*r+c; me.vertices.foreach_set('co',w.astype(np.float32).ravel()); me.attributes.new('iris','FLOAT','POINT').data.foreach_set('value',(a/1.15).astype(np.float32)); em=bossiris(name,e['iris'],e['blind'],e['glow']); me.materials.append(em); o=link(bpy.data.objects.new('eye',me),col); skin(o,arm,{rig:np.ones(len(w))}); out.append(o)
    if e['r']<2: return out
    ax=np.cross(d,[0,0,1.]); ax/=np.linalg.norm(ax); up=np.cross(ax,d); n,m=8,26
    for sg,b0,tilt in((1,.38,.25*np.sign(c[0])),(-1,.62,0)):
        vs=[]; A=ax*np.cos(tilt)+up*np.sin(tilt); U=up*np.cos(tilt)-ax*np.sin(tilt)
        for i in range(n+1):
            for j in range(m+1): t=j/m*np.pi; b=b0*np.sin(t)**.6+(i/n)*1.1; rr=r*(1.07+.13*np.exp(-(i/1.6)**2)+.03*np.sin(j*1.9)*(i>1)); vs.append(c+rr*(np.cos(t)*A+np.sin(t)*(np.cos(b)*d+sg*np.sin(b)*U)))
        vs=np.array(vs); f=[(i*(m+1)+j,i*(m+1)+j+1,(i+1)*(m+1)+j+1,(i+1)*(m+1)+j) for i in range(n) for j in range(m)]; o=mesh('lid',vs,f,mat,col); i=np.repeat(np.arange(n+1),m+1); k=np.exp(-(i/1.6)**2)[:,None]; paint(o,'col',np.array(lin('#4a2822'))*(1-k)+np.array(lin('#8a2a26'))*k); setf(o,'wet',.3+.4*k[:,0]); setf(o,'glow',0); z=o.modifiers.new('s','SOLIDIFY'); z.thickness=r*.09; skin(o,arm,{rig:np.ones(len(vs))}); out.append(o)
    return out
def bossiris(name,iris,blind,glow):
    k=f'{name} iris {iris} {blind}'
    if k in bpy.data.materials: return bpy.data.materials[k]
    I=np.array(lin(iris))
    def b(N):
        g=N('Attribute',2,attribute_name='iris'); tc=N('TexCoord',3); n=N('TexNoise',Vector=tc,Scale=300,Detail=4); w=N('TexWave',Vector=tc,Scale=14,Distortion=22,Detail=5); vein=ramp(N,w,[(0,(.42,.02,.015)),(.13,(.62,.3,.2)),(.4,(.66,.55,.38))])
        if blind: c=N('Mix',2,data_type='RGBA',i_0=ramp(N,g,[(.3,0),(.65,1)]),i_6=(.45,.52,.5,1),i_7=vein)
        else: c=N('Mix',2,data_type='RGBA',i_0=ramp(N,g,[(.6,0),(.66,1)]),i_6=N('Mix',2,data_type='RGBA',blend_type='MULTIPLY',i_0=.7,i_6=ramp(N,g,[(0,(.001,)*3),(.22,(.001,)*3),(.27,tuple(I*1.5)),(.5,tuple(I*.8)),(.6,(.02,.008,.004))]),i_7=N('MapRange',Value=n,To_Min=.2,To_Max=1.8)),i_7=vein)
        return N('BsdfPrincipled',Base_Color=c,Roughness=.12,Coat_Weight=1,Coat_Roughness=.01,Subsurface_Weight=.1,Subsurface_Scale=.01,Emission_Color=(*I,1),Emission_Strength=0 if blind else N('Math',operation='MULTIPLY',i_0=glow*.5,i_1=ramp(N,g,[(.24,0),(.3,1),(.5,.6),(.6,0)])))
    return material(k,b)
def sub(J,mask):
    """Pulls out the vertices in mask as their own mesh"""
    ids=np.nonzero(mask)[0]; m=np.full(len(mask),-1); m[ids]=np.arange(len(ids)); f=m[J['idx']]; return ids,f[(f>=0).all(1)]
def weld(v,f,tol=2e-4):
    k=np.round(v/tol).astype(np.int64); _,first,inv=np.unique(k,axis=0,return_index=True,return_inverse=True); inv=inv.ravel(); f=inv[f]; f=f[(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2])]; return first,f
def boss(k,name=None,hairs=150000,furlen=.075,furcol=('#0d0a08','#4d3e33'),lay=(0,-.95,-.12),fine=1.):
    name=name or k; J=load(k); col=bpy.data.collections.new(name); bpy.context.scene.collection.children.link(col); names=J['names']; king=k=='ratking'; V_=B(J['pos']); n0=len(J['bare'])
    if king:
        arm,Jt=skeleton(name,col,False); bpy.context.view_layer.objects.active=arm; bpy.ops.object.mode_set(mode='EDIT'); eb=arm.data.edit_bones; q=lambda x,y,z:(x*.01,-z*.01,y*.01)
        for n,a,b,p in(('tail1',(0,88,-16),(2,34,-52),'pelvis'),('tail2',(2,30,-56),(2,6,-108),'tail1'),('tail3',(2,6,-110),(4,7,-182),'tail2'),('cape',(0,152,-16),(0,40,-46),'spine_03'),('jaw',(0,155,6),(0,143,44),'Head'),('belly',(0,112,4),(0,104,34),'spine_01')): e=eb.new(n); e.head=q(*a); e.tail=q(*b); e.parent=eb[p]
        bpy.ops.object.mode_set(mode='OBJECT')
    else:
        q=lambda p:(p[0]*.01,-p[2]*.01,p[1]*.01); L={names[l[0]]:l for l in J['limbs']}; bs=[]; par={'spine_02x':'rootx','spine_03x':'spine_02x','neckx':'spine_03x','headx':'neckx'}
        for s in'lr': par.update({'c_thigh_b'+s:'rootx','thigh_stretch'+s:'c_thigh_b'+s,'leg_stretch'+s:'thigh_stretch'+s,'foot'+s:'leg_stretch'+s,'c_thigh_b_dupli_001'+s:'spine_03x','thigh_stretch_dupli_001'+s:'c_thigh_b_dupli_001'+s,'foot_dupli_001'+s:'thigh_stretch_dupli_001'+s})
        for i in range(6): par[f'c_tail_0{i}x']='rootx' if i==0 else f'c_tail_0{i-1}x'
        for n,l in L.items(): bs.append((n,par.get(n),q(l[1]),q(l[2])))
        bs+=[('jaw','headx',q((0,50,58)),q((0,40,95))),('belly','spine_02x',q((0,56,-6)),q((0,36,-6)))]; arm=armature(name+'.rig',bs,col)
    for b in arm.pose.bones: b.rotation_mode='QUATERNION'
    def weights(ids):
        W={}
        for j in range(4):
            for b in np.unique(J['bones'][ids,j]): W.setdefault(names[b],np.zeros(len(ids))); m=J['bones'][ids,j]==b; W[names[b]][m]+=J['w'][ids,j][m]
        return {n:w for n,w in W.items() if w.max()>.004}
    parts=[]; gore=goremat(name+' gore'); tags=J['tags']+[['end',len(V_)]]; zone=np.empty(len(V_),object)
    for (t,a),(_,b) in zip(tags,tags[1:]): zone[a:b]=t
    # flesh, with extra wrinkles
    v=V_[:n0]; ids,f=sub(J,np.arange(len(V_))<n0); vv=relax(v,f,2); o=mesh(name+' flesh',vv,f,gore,col); N=np.empty(n0*3,np.float32); o.data.vertices.foreach_get('normal',N); N=N.reshape(-1,3); vv=vv+N*((np.abs(noise(vv*[1,1,1.8],34,2))-.3)*.0035+noise(vv,80,3)*.0012)[:,None]; o.data.vertices.foreach_set('co',vv.astype(np.float32).ravel()); o.data.update()
    bare=np.clip(J['bare'],0,1); fur0=(1-ss(.25,.7,bare)); c=J['col'][:n0]; dk=np.array(lin('#1c1512')); c=c*(1-fur0[:,None]*.6)+dk*fur0[:,None]*.6; paint(o,'col',c); setf(o,'wet',J['mat'][:n0,0]*(1-fur0*.8)+.12*(1-fur0)); setf(o,'glow',J['mat'][:n0,1]*0); skin(o,arm,weights(ids)); parts.append(o)
    hz=.105*0+(-.01*52 if False else 0); head=ss(-.35,-.62,v[:,1]) if not king else ss(1.52,1.6,v[:,2])*ss(.0,-.25,v[:,1]); feet=ss(.12,.05,v[:,2]); hand=ss(.72,.78,np.abs(v[:,0])) if king else 0; ln=furlen*(1-.72*head)*(1-.6*feet)*(1-.8*hand)*(.7+.55*noise(v,9,5)); dens=fur0*(1-feet)*(1-hand); flow=np.tile(np.array([lay[0],-lay[2],lay[1]],float),(n0,1)); flow[:,1]+=head*1.2; 
    if king: a=ss(.2,.3,np.abs(v[:,0]))*ss(1.2,1.3,v[:,2]); flow=flow*(1-a[:,None])+a[:,None]*np.c_[np.sign(v[:,0]),np.zeros(n0)+.2,np.full(n0,-.5)]
    m=np.clip(.4+.6*noise(v,8,8),0,1)[:,None]; a,b=np.array(lin(furcol[0])),np.array(lin(furcol[1])); fm=furmat(name+' fur',None,None,.3,.3); tint=a*(1-m)+b*m
    if hairs: parts+= [groom(o,name+' under',fm,int(hairs*.7),ln*.7,flow,dens,lift=.5,curl=.6,clump=.6,size=.02,rad=.0006*fine,seed=1,col=col,colour=tint*.8,mess=.35),groom(o,name+' guard',fm,int(hairs*.3),ln*1.35,flow,dens,lift=.42,curl=.7,clump=.85,size=.034,rad=.0009*fine,seed=2,col=col,colour=tint*1.2,mess=.25)]
    # everything stuck on
    for z,mt in(('parts',gore),('metal',metalmat(name+' metal')),('sceptre',gore),('cape',None)):
        mask=zone==z; 
        if not mask.any(): continue
        ids,f=sub(J,mask); first,f=weld(V_[ids],f); ids=ids[first]; vv=V_[ids]; o=mesh(name+' '+z,vv,f,mt or clothmat(name+' cape',500,.7),col); cc=J['col'][ids]
        if z=='eye':
            lum=cc.max(1); 
        if z=='cape':
            bm=o.modifiers.new('b','SUBSURF'); bm.levels=1; bm.render_levels=2; t=bpy.data.textures.new('folds','CLOUDS'); t.noise_scale=.09; d=o.modifiers.new('d','DISPLACE'); d.texture=t; d.strength=.035; d.mid_level=.5; bm=o.modifiers.new('s','SOLIDIFY'); bm.thickness=.006; setf(o,'kind',.05)
        paint(o,'col',cc); setf(o,'wet',J['mat'][ids,0]); setf(o,'glow',J['mat'][ids,1]*(1 if z!='eye' else .7)); skin(o,arm,weights(ids)); parts.append(o)
        if z=='parts' and hairs: # the small relatives have fur too
            t=np.array(lin('#4d3d34')); d=ss(.02,.008,np.abs(cc-t).sum(1)); 
            if d.sum()>50: nn=np.empty(len(vv)*3,np.float32); o.data.vertices.foreach_get('normal',nn); nn=nn.reshape(-1,3); parts.append(groom(o,name+' small fur',fm,int(hairs*.2),np.full(len(vv),.016),np.tile([0,.3,-1.],(len(vv),1)),d,lift=.5,clump=.5,size=.01,rad=.00045*fine,seed=3,col=col,colour=np.tile(np.array(lin('#4a3a30')),(len(vv),1)),mess=.4))
    for i,e in enumerate(J['eyes'] or []): parts+=eyeset(e,arm,gore,col,names,king,name)
    if king and hairs: # ermine
        def mk():
            c=Clay((-.42,-.3,1.25),(.42,.36,1.72),.007); c.ball((0,.1,1.55),(.27,.2,.085),.04).ball((.24,.07,1.52),(.115,.12,.085),.04).ball((.17,-.06,1.47),(.09,.1,.07),.04); c.limb((0,-.12,1.72),(0,-.03,1.42),.17,.13,.03,mode='cut'); c.warp(lambda p:noise(p,16,2)*.008,.02); v,f=c.mesh(); return relax(v,f,2),f
        v,f=cached('kingcollar',mk); o=mesh(name+' collar',v,f,gore,col); paint(o,'col',np.tile(lin('#5e5443'),(len(v),1))); setf(o,'wet',.05); setf(o,'glow',0); a=ss(.17,.3,np.abs(v[:,0]))*.6; skin(o,arm,{'spine_03':1-a,'clavicle_l':a*(v[:,0]>0),'clavicle_r':a*(v[:,0]<0)}); sp=ss(.42,.48,noise(v,22,9))[:,None]; bl=ss(.2,.5,noise(v,9,4))[:,None]*.75; tc=(np.array(lin('#d9cfb8'))*(1-sp)+np.array(lin('#17120f'))*sp)*(1-bl)+np.array(lin('#5e100c'))*bl; parts+=[o,groom(o,name+' ermine',furmat(name+' ermine',None,None,.4),45000,np.full(len(v),.055),np.c_[np.sign(v[:,0])*.6,v[:,1]*3,-np.ones(len(v))],np.ones(len(v)),lift=.5,clump=.75,size=.022,rad=.0007*fine,seed=4,col=col,colour=tc,mess=.35)]
    return arm,parts,col
if __name__=='__main__':
    reset(); k=sys.argv[1]; lay=(0,-.95,-.12) if k=='ratking' else (0,-.15,-.75); arm,parts,col=boss(k,lay=lay)
    bpy.ops.mesh.primitive_plane_add(size=60); bpy.context.object.data.materials.append(material('g',lambda N:N('BsdfPrincipled',Base_Color=(.05,.045,.045,1),Roughness=.5)))
    world((.05,.065,.11),1.1); light('AREA',(-2.4,-3.,2.9),(0,0,1.2),260,(1,.76,.52),.9); light('AREA',(2.6,2.2,2.8),(0,0,1.2),420,(.45,.62,1),.7); light('AREA',(2.4,-3,1.),(0,0,1.),40,(1,.35,.25),1.4)
    if k=='ratking':
        relaxpose(arm); swing('upperarm_r',arm,(1,0,0),.3); arm.pose.bones['jaw'].rotation_quaternion=Quaternion((1,0,0),0)
        cycles(700,900,24); camera((-1.0,-4.4,1.35),(0,-.05,1.0),30); still('/tmp/w/film/boss_a.png'); camera((-.95,-2.0,1.72),(0,-.25,1.52),24); still('/tmp/w/film/boss_b.png')
    else: cycles(900,700,24); camera((-2.6,-3.3,1.25),(0,.25,.5),28); still('/tmp/w/film/boss_a.png'); camera((-.9,-2.6,.95),(0,-.6,.62),20); still('/tmp/w/film/boss_b.png')
