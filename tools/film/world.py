"""Sets, sky, sea, fire, haze and lens for the film. Game space (x right, y up, z towards us) becomes (x,-z,y)."""
import sys; sys.path.insert(0,'/tmp/w/film')
from knight import *; from anim import *; import json,base64
G=lambda x,y,z:np.array([x,-z,y],float)
def _tc(N): return N('TexCoord',3)
def aged(N,col,vec,scale=3.,lo=.45,hi=1.15): return N('Mix',2,data_type='RGBA',blend_type='MULTIPLY',i_0=.85,i_6=col,i_7=ramp(N,N('TexNoise',Vector=vec,Scale=scale,Detail=9,Roughness=.68),[(.3,lo),(.7,hi)]))
def m_wood():
    def b(N):
        g=N('Attribute',1,attribute_name='grain'); c=N('VertexColor',layer_name='col'); r=N('Attribute',2,attribute_name='rnd'); m=N('Mapping',Vector=g,Scale=(1.2,16,16)); n=N('TexNoise',Vector=m,Scale=2.2,Detail=8,Roughness=.7,Distortion=.7); n2=N('TexNoise',Vector=m,Scale=9,Detail=4); w=N('Math',operation='ADD',i_0=N('Math',operation='MULTIPLY',i_0=n,i_1=.7),i_1=N('Math',operation='MULTIPLY',i_0=n2,i_1=.3))
        col=N('Mix',2,data_type='RGBA',blend_type='MULTIPLY',i_0=.9,i_6=N('HueSaturation',Color=c,Saturation=.85,Value=N('MapRange',Value=r,To_Min=.6,To_Max=1.35)),i_7=ramp(N,w,[(.32,(.22,.2,.19)),(.48,(.75,.72,.7)),(.66,(1.25,1.2,1.15))])); col=aged(N,col,_tc(N),1.4,.5,1.1)
        return N('BsdfPrincipled',Base_Color=col,Roughness=ramp(N,w,[(.3,.9),(.7,.5)]),Specular_IOR_Level=.35,Normal=N('Bump',Strength=.7,Distance=.012,Height=w))
    return material('wood',b)
def m_stone():
    def b(N):
        g=N('Attribute',1,attribute_name='grain'); c=N('VertexColor',layer_name='col'); r=N('Attribute',2,attribute_name='rnd'); tc=_tc(N); br=N('TexBrick',1,Vector=g,Scale=1.,Mortar_Size=.018,Brick_Width=.72,Row_Height=.34,Mortar_Smooth=.4); n=N('TexNoise',Vector=tc,Scale=4,Detail=10,Roughness=.7); f=N('TexNoise',Vector=tc,Scale=38,Detail=5)
        cc=N('TexBrick',0,Vector=g,Scale=1.,Mortar_Size=.018,Brick_Width=.72,Row_Height=.34,Color1=(.75,.75,.75,1),Color2=(1.2,1.17,1.12,1),Mortar=(.3,.29,.28,1)); col=aged(N,N('Mix',2,data_type='RGBA',blend_type='MULTIPLY',i_0=.8,i_6=c,i_7=cc),tc,1.7,.4,1.2)
        h=N('Math',operation='ADD',i_0=N('Math',operation='MULTIPLY',i_0=br,i_1=-1.),i_1=N('Math',operation='ADD',i_0=N('Math',operation='MULTIPLY',i_0=n,i_1=.8),i_1=N('Math',operation='MULTIPLY',i_0=f,i_1=.25))); return N('BsdfPrincipled',Base_Color=col,Roughness=.82,Specular_IOR_Level=.3,Normal=N('Bump',Strength=.75,Distance=.03,Height=h))
    return material('stone',b)
def m_plaster():
    def b(N):
        c=N('VertexColor',layer_name='col'); tc=_tc(N); n=N('TexNoise',Vector=tc,Scale=2.2,Detail=10,Roughness=.7); d=N('TexNoise',Vector=N('Mapping',Vector=tc,Scale=(3,3,.5)),Scale=2.6,Detail=6); col=N('Mix',2,data_type='RGBA',blend_type='MULTIPLY',i_0=.8,i_6=N('HueSaturation',Color=c,Saturation=.8,Value=.95),i_7=ramp(N,d,[(.32,(.42,.36,.3)),(.58,(1.05,1.02,1))])); return N('BsdfPrincipled',Base_Color=col,Roughness=.92,Specular_IOR_Level=.2,Normal=N('Bump',Strength=.5,Distance=.02,Height=n))
    return material('plaster',b)
def m_roof():
    def b(N):
        g=N('Attribute',1,attribute_name='grain'); c=N('VertexColor',layer_name='col'); a=dict(Vector=g,Scale=1.,Mortar_Size=.02,Brick_Width=.26,Row_Height=.19,Mortar_Smooth=1.); f=N('TexBrick',1,**a); cc=N('TexBrick',0,Color1=(.6,.6,.62,1),Color2=(1.45,1.35,1.3,1),Mortar=(.15,.15,.15,1),**a); sy=N('SeparateXYZ',1,Vector=g); saw=N('Math',operation='FRACT',i_0=N('Math',operation='DIVIDE',i_0=sy,i_1=.19)); col=aged(N,N('Mix',2,data_type='RGBA',blend_type='MULTIPLY',i_0=.85,i_6=c,i_7=cc),_tc(N),1.1,.45,1.25)
        return N('BsdfPrincipled',Base_Color=col,Roughness=.62,Specular_IOR_Level=.45,Normal=N('Bump',Strength=.9,Distance=.05,Height=N('Math',operation='ADD',i_0=N('Math',operation='MULTIPLY',i_0=saw,i_1=-.9),i_1=N('Math',operation='MULTIPLY',i_0=f,i_1=-.5))))
    return material('roof',b)
def m_rock():
    def b(N):
        c=N('VertexColor',layer_name='col'); tc=_tc(N); n=N('TexNoise',Vector=tc,Scale=.35,Detail=12,Roughness=.68); v=N('TexVoronoi',Vector=N('Mapping',Vector=tc,Scale=(1,1,.35)),Scale=.5,feature='DISTANCE_TO_EDGE'); col=N('Mix',2,data_type='RGBA',blend_type='MULTIPLY',i_0=.8,i_6=c,i_7=ramp(N,n,[(.35,.35),(.65,1.5)])); return N('BsdfPrincipled',Base_Color=col,Roughness=.8,Normal=N('Bump',Strength=1.,Distance=.5,Height=N('Math',operation='ADD',i_0=n,i_1=N('Math',operation='MULTIPLY',i_0=v,i_1=.4))))
    return material('rock',b)
def m_glow():
    def b(N):
        c=N('VertexColor',layer_name='col'); g=N('Attribute',1,attribute_name='grain'); r=N('Attribute',2,attribute_name='rnd'); n=N('TexNoise',Vector=N('Object info') if False else _tc(N),Scale=1.6,Detail=3); lead=N('TexBrick',1,Vector=g,Scale=1.,Mortar_Size=.012,Brick_Width=.16,Row_Height=.2,offset=0.); col=N('Mix',2,data_type='RGBA',i_0=lead,i_6=c,i_7=(.004,.003,.002,1)); s=N('Math',operation='MULTIPLY',i_0=N('MapRange',Value=n,From_Min=.3,From_Max=.7,To_Min=.45,To_Max=1.5),i_1=N('MapRange',Value=r,To_Min=1.2,To_Max=3.4)); return N('Emission',Color=N('HueSaturation',Color=col,Saturation=1.15),Strength=s)
    return material('glow',b)
def m_gold():
    def b(N):
        c=N('VertexColor',layer_name='col'); n=N('TexNoise',Vector=_tc(N),Scale=14,Detail=7); return N('BsdfPrincipled',Base_Color=c,Metallic=1,Roughness=N('MapRange',Value=n,From_Min=.3,From_Max=.7,To_Min=.2,To_Max=.38),Normal=N('Bump',Strength=.12,Distance=.004,Height=n))
    return material('gold',b)
def m_canvas():
    def b(N):
        c=N('VertexColor',layer_name='col'); tc=_tc(N); g=N('Attribute',1,attribute_name='grain'); n=N('TexNoise',Vector=tc,Scale=1.3,Detail=9,Roughness=.7); seam=N('TexBrick',1,Vector=g,Scale=1.,Mortar_Size=.012,Brick_Width=.62,Row_Height=40.,offset=0.); f=N('TexNoise',Vector=N('Mapping',Vector=g,Scale=(4,.6,1)),Scale=1.6,Detail=4); col=N('Mix',2,data_type='RGBA',blend_type='MULTIPLY',i_0=.75,i_6=c,i_7=ramp(N,n,[(.3,(.5,.45,.4)),(.65,(1.1,1.08,1.05))])); col=N('Mix',2,data_type='RGBA',blend_type='MULTIPLY',i_0=N('Math',operation='MULTIPLY',i_0=seam,i_1=.5),i_6=col,i_7=(.3,.27,.24,1)); bp=N('Bump',Strength=.6,Distance=.12,Height=N('Math',operation='ADD',i_0=f,i_1=N('Math',operation='MULTIPLY',i_0=seam,i_1=.15)))
        return N('MixShader',i_0=.38,i_1=N('BsdfPrincipled',Base_Color=col,Roughness=.9,Sheen_Weight=.2,Normal=bp),i_2=N('BsdfTranslucent',Color=col,Normal=bp))
    return material('canvas',b)
def m_velvet(): 
    def b(N): c=N('VertexColor',layer_name='col'); n=N('TexNoise',Vector=_tc(N),Scale=3,Detail=8); return N('BsdfPrincipled',Base_Color=c,Roughness=.85,Sheen_Weight=.8,Sheen_Roughness=.3,Normal=N('Bump',Strength=.4,Distance=.03,Height=n))
    return material('velvet',b)
def m_black(): return material('black',lambda N:N('BsdfPrincipled',Base_Color=(.004,.003,.004,1),Roughness=.9))
MATS=dict(wood=m_wood,stone=m_stone,plaster=m_plaster,roof=m_roof,rock=m_rock,glow=m_glow,gold=m_gold,canvas=m_canvas,velvet=m_velvet,black=m_black)
def M_(k): return bpy.data.materials.get(k) or MATS[k]()
def dec(s): return np.frombuffer(base64.b64decode(s),np.float32).reshape(-1,3).astype(np.float64)
class Bin:
    def __init__(s): s.v=[];s.f=[];s.c=[];s.g=[];s.r=[];s.n=0
    def add(s,v,f,c,g,r): s.f.append(np.asarray(f)+s.n); s.v.append(v); s.c.append(np.broadcast_to(c,(len(v),3))); s.g.append(g); s.r.append(np.full(len(v),r)); s.n+=len(v)
    def obj(s,name,mat,col=None,bevel=0,smooth=True):
        v=np.concatenate(s.v); f=np.concatenate(s.f); o=mesh(name,v,f,M_(mat),col,smooth); paint(o,'col',np.concatenate(s.c)); o.data.attributes.new('grain','FLOAT_VECTOR','POINT').data.foreach_set('vector',np.concatenate(s.g).astype(np.float32).ravel()); setf(o,'rnd',np.concatenate(s.r))
        if bevel:
            import bmesh; bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.dissolve_limit(bm,angle_limit=.02,verts=bm.verts,edges=bm.edges); bm.to_mesh(o.data); bm.free(); b=o.modifiers.new('bev','BEVEL'); b.width=bevel; b.segments=2; b.limit_method='ANGLE'; b.angle_limit=.7; b.harden_normals=False; b.use_clamp_overlap=True
        return o
def frame_of(v):
    """Coordinates along a piece's own long, middle and short sides"""
    c=v.mean(0); q=v-c; 
    if len(v)<4: return q
    w,E=np.linalg.eigh(q.T@q+np.diag([1e-9,2e-9,3e-9])); g=q@E[:,::-1]; return g
def loadset(name,skip=(),jitter=1.,dead=True):
    D=json.load(open(f'/tmp/w/film/sets/{name}.json')); rng=np.random.default_rng(4); out={}
    for m in D['meshes']:
        t=m['tag']
        if t=='water' or m.get('map') or m.get('trans',1)<1 or t in skip or (t=='dead'): continue
        P=dec(m['pos']); P=np.stack([P[:,0],-P[:,2],P[:,1]],1); C_=dec(m['col']) if m['col'] else np.tile(m['color'],(len(P),1)); parts=m['parts'] or [['X',len(P)]]; a=0
        for typ,n in parts:
            v=P[a:a+n]; c=np.median(C_[a:a+n],0); a+=n
            if m['basic'] and typ=='ConeGeometry': continue # painted flames: replaced by real ones
            q=np.round(v/1e-4).astype(np.int64); _,first,inv=np.unique(q,axis=0,return_index=True,return_inverse=True); f=inv.ravel().reshape(-1,3); f=f[(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2])]; v=v[first]; sz=np.sort(np.ptp(v,axis=0)); lum=c.max(); g=frame_of(v); r=rng.random()
            wall=typ=='BoxGeometry' and sz[1]>1.5 and lum>.12 and c[0]>c[2]*1.12; brown=c[0]>c[2]*1.7 and lum<.35 and not wall
            if t=='tall': k='black'
            elif m['basic']: k='glow'
            elif m['metal']>.5: k='gold'
            elif typ=='Gable': k='roof'; nrm=None
            elif typ=='Mound': k='rock'
            elif typ=='PlaneGeometry' or (m['side']==2 and typ!='BoxGeometry'): k='canvas'
            elif c[0]>.12 and c[1]<c[0]*.15 and c[2]<c[0]*.25: k='velvet'
            elif brown: k='wood'
            elif wall: k='plaster'
            elif typ=='ConeGeometry' and sz[2]>1.5: k='roof'
            else: k='stone'
            if typ=='Hull': k='wood'
            if k=='roof':
                ang=np.arctan2(v[:,1]-v[:,1].mean(),v[:,0]-v[:,0].mean())
                if typ=='Gable':
                    e=v.max(0)-v.min(0); top=v[v[:,2]>v[:,2].max()-1e-3]; ax=(top.max(0)-top.min(0)); ax=ax/np.linalg.norm(ax); u=v@ax; ac=np.cross(ax,[0,0,1.]); g=np.stack([u,(v-v.mean(0))[:,2]*1.25,(v@ac)],1)
                else: R_=np.ptp(v[:,0])/2; g=np.stack([ang*R_*.6,(v[:,2]-v[:,2].min())*1.05,0*ang],1)
            if k=='stone' and typ=='CylinderGeometry' and sz[2]>2: ang=np.arctan2(v[:,1]-v[:,1].mean(),v[:,0]-v[:,0].mean()); g=np.stack([ang*sz[0]/2,v[:,2],0*ang],1)
            elif k=='stone' and typ=='BoxGeometry' and np.ptp(v[:,2])>1.5: g=np.stack([v[:,0]+v[:,1],v[:,2],0*r+v[:,0]*0],1)
            elif k=='stone': g=v.copy()
            if k in('wood','stone') and typ=='BoxGeometry' and jitter and t=='set': c0=v.mean(0); w=rotv(rng.normal(size=3),np.array(rng.normal(0,.006*jitter))); v=(v-c0)@w.T+c0+rng.normal(0,.004*jitter,3); 
            if k=='wood': g=g+rng.uniform(-9,9,3)
            key=(t,k,'h' if typ in('Hull','PlaneGeometry','Mound','SphereGeometry','LatheGeometry') else ''); out.setdefault(key,Bin()).add(v,f,c*(1 if k!='wood' else .9),g,r)
    O={}
    for (t,k,h),b in out.items():
        big={'sea':.03,'burn':.03,'hill':.03}.get(name,.014); o=b.obj(f'{t} {k}{h}',k,None,0 if h or k in('glow','canvas') else big if k!='gold' else .012,smooth=(k!='glow'))
        if k=='wood' and h: s=o.modifiers.new('s','SOLIDIFY'); s.thickness=.09; s.offset=0
        if k=='rock':
            s=o.modifiers.new('s','SUBSURF'); s.levels=s.render_levels=2; s.subdivision_type='SIMPLE'
            for sc,am in((7,5.),(2.2,1.6),(.7,.45)): tx=bpy.data.textures.new('r','CLOUDS'); tx.noise_scale=sc; tx.noise_depth=2; d=o.modifiers.new('d','DISPLACE'); d.texture=tx; d.strength=am*(1 if name!='orient' else .7); d.mid_level=.5; d.texture_coords='GLOBAL'
        O.setdefault(t,[]).append(o)
    for t in O:
        if t.startswith('ship') or t in('box','lid','tower','lamp','tall'):
            e=link(bpy.data.objects.new(t,None)); 
            for o in O[t]: o.parent=e
            O[t]=e
    return O,D
def cobbles(size=(60,140),at=(0,45),tone=(1,1,1),wet=.5,scale=2.1,name='cobbles'):
    bpy.ops.mesh.primitive_plane_add(size=1,location=(at[0],at[1],0)); o=bpy.context.object; o.scale=(*size,1)
    def b(N):
        geo=N('NewGeometry',0); wp=N('Mapping',Vector=geo,Scale=(1,1.15,1)); wz=N('TexNoise',1,Vector=wp,Scale=1.2,Detail=2); wv=N('VectorMath',operation='ADD',i_0=wp,i_1=N('VectorMath',operation='SCALE',i_0=wz,Scale=.35)); e=N('TexVoronoi',Vector=wv,Scale=scale,feature='DISTANCE_TO_EDGE',Randomness=.75); cid=N('TexVoronoi',1,Vector=wv,Scale=scale,Randomness=.75); n=N('TexNoise',Vector=geo,Scale=16,Detail=9,Roughness=.65); big=N('TexNoise',Vector=geo,Scale=.35,Detail=4); h=ramp(N,e,[(0,0),(.06,.35),(.16,.82),(.4,1)]); pud=ramp(N,N('Math',operation='ADD',i_0=big,i_1=N('Math',operation='MULTIPLY',i_0=h,i_1=.05)),[(.62-wet*.16,1),(.66-wet*.12,0)])
        base=N('Mix',2,data_type='RGBA',blend_type='MULTIPLY',i_0=.7,i_6=ramp(N,n,[(.25,tuple(.055*q for q in tone)),(.75,tuple(.17*q for q in tone))]),i_7=N('MapRange',Value=N('SeparateColor',Color=cid),To_Min=.5,To_Max=1.5)); col=N('Mix',2,data_type='RGBA',i_0=h,i_6=(.012,.009,.007,1),i_7=base); bl=N('VertexColor',layer_name='blood') if False else None
        blood=N('Attribute',2,attribute_name='blood'); 
        hh=N('Math',operation='MULTIPLY',i_0=N('Math',operation='ADD',i_0=h,i_1=N('Math',operation='MULTIPLY',i_0=n,i_1=.3)),i_1=N('MapRange',Value=pud,To_Min=1,To_Max=.12)); return N('BsdfPrincipled',Base_Color=N('Mix',2,data_type='RGBA',blend_type='MULTIPLY',i_0=N('Math',operation='MULTIPLY',i_0=pud,i_1=.6),i_6=col,i_7=(.35,.33,.32,1)),Roughness=N('MapRange',Value=pud,To_Min=N('MapRange',Value=n,From_Min=.3,From_Max=.7,To_Min=.38,To_Max=.75),To_Max=.045),Specular_IOR_Level=.5,Normal=N('Bump',Strength=1.,Distance=.055,Height=hh))
    o.data.materials.append(material(name,b)); return o
def pool(x,y,r,seed=0,z=.012,grow=None):
    """A pool of blood, thick at the edge"""
    n=96; rng=np.random.default_rng(seed); a=np.linspace(0,6.2832,n,endpoint=False); R=r*(1+sum(rng.uniform(.03,.13)/k**.5*np.sin(a*k+rng.uniform(0,6)) for k in range(2,11))); vs=[(0,0,.006)]; f=[]
    for j,(q,h) in enumerate(((.5,.006),(.9,.007),(.98,.005),(1.,0))): vs+=[(np.cos(t)*w*q,np.sin(t)*w*q,h) for t,w in zip(a,R)]
    f=[(0,1+i,1+(i+1)%n) for i in range(n)]+[(1+j*n+i,1+(j+1)*n+i,1+(j+1)*n+(i+1)%n,1+j*n+(i+1)%n) for j in range(3) for i in range(n)]
    m=bpy.data.materials.get('blood') or material('blood',lambda N:N('BsdfPrincipled',Base_Color=(.11,.002,.002,1),Roughness=.06,Coat_Weight=1,Specular_IOR_Level=.7,Normal=N('Bump',Strength=.08,Distance=.02,Height=N('TexNoise',Vector=N('NewGeometry',0),Scale=7,Detail=3)))); o=mesh('pool',np.array(vs),f,m); o.location=(x,y,z); return o
def sea(size=62,rep=3,at=(0,0),height=.55,chop=1.1,seed=1,deep=(.004,.011,.016),F=1,t0=0,speed=1.):
    bpy.ops.mesh.primitive_plane_add(location=(at[0],at[1],0)); o=bpy.context.object; m=o.modifiers.new('o','OCEAN'); m.geometry_mode='GENERATE'; m.repeat_x=m.repeat_y=rep; m.resolution=m.viewport_resolution=15; m.spatial_size=size; m.size=1; m.wave_scale=height; m.choppiness=chop; m.wind_velocity=8; m.wave_scale_min=.02; m.random_seed=seed; m.use_foam=True; m.foam_layer_name='foam'; m.foam_coverage=.05
    m.time=t0*speed; m.keyframe_insert('time',frame=0); m.time=(t0+F/FPS)*speed; m.keyframe_insert('time',frame=F); 
    for l in o.animation_data.action.layers: 
        for st in l.strips:
            for cb in st.channelbags:
                for fc in cb.fcurves:
                    for k in fc.keyframe_points: k.interpolation='LINEAR'
    def b(N):
        g=N('NewGeometry',0); n=N('TexNoise',Vector=g,Scale=2.6,Detail=8,Roughness=.6); fo=N('VertexColor',layer_name='foam'); f=N('Math',operation='MULTIPLY',i_0=ramp(N,fo,[(.25,0),(.8,1)]),i_1=ramp(N,N('TexNoise',Vector=g,Scale=5,Detail=8),[(.42,0),(.62,1)])); return N('BsdfPrincipled',Base_Color=N('Mix',2,data_type='RGBA',i_0=f,i_6=(*deep,1),i_7=(.4,.44,.46,1)),Roughness=N('MapRange',Value=f,To_Min=.07,To_Max=.6),IOR=1.33,Normal=N('Bump',Strength=.35,Distance=.08,Height=n))
    o.data.materials.clear(); o.data.materials.append(material('sea',b)); o.location=(at[0]-size*(rep-1)/2*0,at[1],-.05)
    bpy.ops.mesh.primitive_plane_add(size=900,location=(0,0,-1.6-height)); bpy.context.object.data.materials.append(material('deep',lambda N:N('BsdfPrincipled',Base_Color=(*deep,1),Roughness=.15))); return o
def sky(low,high,cloud=(.3,.34,.42),moon=None,mr=.05,mcol=(1,.95,.82),halo=.5,strength=1.,seed=0,cover=.5,lit=(.7,.75,.85),drift=0.,mpow=14):
    """low, high: colours at the horizon and overhead. moon: a direction."""
    S=bpy.context.scene; w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; t=w.node_tree; t.nodes.clear(); N=Nodes(t); d=N('TexCoord',0); d=N('VectorMath',operation='NORMALIZE',i_0=d); z=N('SeparateXYZ',2,Vector=d)
    grad=N('Mix',2,data_type='RGBA',i_0=ramp(N,z,[(0,0),(.12,.35),(.6,1)]),i_6=(*low,1),i_7=(*high,1)); zz=N('Math',operation='ADD',i_0=N('Math',operation='MAXIMUM',i_0=z,i_1=0.),i_1=.16); pr=N('VectorMath',operation='DIVIDE',i_0=d,i_1=N('CombineXYZ',X=zz,Y=zz,Z=1.)); pr=N('VectorMath',operation='ADD',i_0=N('Mapping',Vector=pr,Scale=(1,1.7,0)),i_1=(seed*3.1+drift,seed*1.7,seed))
    c1=N('TexNoise',Vector=pr,Scale=.62,Detail=11,Roughness=.58,Distortion=.25); cl=ramp(N,c1,[(.5-cover*.18,0),(.68-cover*.12,1)]); thick=ramp(N,c1,[(.48,0),(.78,1)])
    if moon is not None:
        md=np.array(moon,float); md/=np.linalg.norm(md); dt=N('VectorMath',1,operation='DOT_PRODUCT',i_0=d,i_1=tuple(md)); ang=N('Math',operation='ARCCOSINE',i_0=N('Math',operation='MINIMUM',i_0=dt,i_1=.999999)); near=N('Math',operation='POWER',i_0=N('Math',operation='MAXIMUM',i_0=dt,i_1=0.),i_1=float(mpow)); wide=N('Math',operation='POWER',i_0=N('Math',operation='MAXIMUM',i_0=dt,i_1=0.),i_1=130.); disc=N('MapRange',Value=ang,From_Min=mr,From_Max=mr*1.02,To_Min=1,To_Max=0)
        mare=ramp(N,N('TexNoise',Vector=d,Scale=1.6/mr*.55,Detail=7,Roughness=.55),[(.36,.45),(.6,1.05)]); limb=N('MapRange',Value=ang,From_Min=mr*.2,From_Max=mr,To_Min=1.,To_Max=.72)
        rim=N('Math',operation='MULTIPLY',i_0=N('Math',operation='SUBTRACT',i_0=1.25,i_1=thick),i_1=N('Math',operation='ADD',i_0=N('Math',operation='MULTIPLY',i_0=near,i_1=1.1),i_1=N('Math',operation='MULTIPLY',i_0=wide,i_1=2.4)))
        cc=N('Mix',2,data_type='RGBA',blend_type='ADD',i_0=1.,i_6=(*cloud,1),i_7=N('VectorMath',operation='SCALE',i_0=lit,Scale=rim)); sk=N('Mix',2,data_type='RGBA',blend_type='ADD',i_0=1.,i_6=grad,i_7=N('VectorMath',operation='SCALE',i_0=tuple(np.array(mcol)*halo),Scale=N('Math',operation='ADD',i_0=N('Math',operation='MULTIPLY',i_0=wide,i_1=.9),i_1=N('Math',operation='MULTIPLY',i_0=near,i_1=.25))))
        sk=N('Mix',2,data_type='RGBA',i_0=N('Math',operation='MULTIPLY',i_0=cl,i_1=.92),i_6=sk,i_7=cc); mm=N('VectorMath',operation='SCALE',i_0=N('Mix',2,data_type='RGBA',blend_type='MULTIPLY',i_0=1.,i_6=(*mcol,1),i_7=mare),Scale=N('Math',operation='MULTIPLY',i_0=limb,i_1=5.)); veil=N('Math',operation='MULTIPLY',i_0=disc,i_1=N('Math',operation='SUBTRACT',i_0=1.,i_1=N('Math',operation='MULTIPLY',i_0=thick,i_1=.8))); sk=N('Mix',2,data_type='RGBA',i_0=veil,i_6=sk,i_7=mm)
    else: sk=N('Mix',2,data_type='RGBA',i_0=N('Math',operation='MULTIPLY',i_0=cl,i_1=.85),i_6=grad,i_7=N('Mix',2,data_type='RGBA',i_0=thick,i_6=(*lit,1),i_7=(*cloud,1)))
    b=N('Background',Color=sk,Strength=strength); o=t.nodes.new('ShaderNodeOutputWorld'); t.links.new(b,o.inputs[0]); w.cycles.sampling_method='MANUAL'; w.cycles.sample_map_resolution=512; return w
_fl=[None]
def m_flame():
    def b(N):
        uv=N('TexCoord',0); oi=N('ObjectInfo',5); sh=N('CombineXYZ',X=N('Math',operation='MULTIPLY',i_0=oi,i_1=17.),Y=0.,Z=0.); tm=N.t.nodes.new('ShaderNodeValue'); fc=tm.outputs[0].driver_add('default_value'); fc.driver.expression='frame/24'; tm=tm.outputs[0]; mp=N('CombineXYZ',X=0.,Y=0.,Z=N('Math',operation='MULTIPLY',i_0=tm,i_1=-1.5)); q=N('VectorMath',operation='ADD',i_0=N('VectorMath',operation='ADD',i_0=uv,i_1=mp),i_1=sh); n=N('TexNoise',1,Vector=N('Mapping',Vector=q,Scale=(2.6,1,1.5)),Scale=1.8,Detail=4,Roughness=.55,noise_dimensions='4D',W=N('Math',operation='MULTIPLY',i_0=tm,i_1=.9)); off=N('VectorMath',operation='SUBTRACT',i_0=n,i_1=(.5,.5,.5)); p=N('SeparateXYZ',0,Vector=uv).node; X,Z=p.outputs[0],p.outputs[2]; o=N('SeparateXYZ',0,Vector=off).node; A=lambda op,a,b=0.:N('Math',operation=op,i_0=a,i_1=b)
        zz=A('ADD',Z,A('MULTIPLY',A('MULTIPLY',o.outputs[2],Z),.9)); xx=A('ADD',A('SUBTRACT',X,.5),A('MULTIPLY',A('MULTIPLY',o.outputs[0],zz),1.15)); wid=A('MULTIPLY',A('POWER',A('MAXIMUM',A('SUBTRACT',1.,zz),0.001),.75),A('MINIMUM',A('ADD',A('MULTIPLY',zz,3.2),.35),1.)); d=A('DIVIDE',A('ABSOLUTE',xx),A('MULTIPLY',wid,.30)); core=A('SUBTRACT',1.,d); br=A('MULTIPLY',ramp(N,core,[(0,0),(.25,.35),(.75,1)]),A('MINIMUM',A('MULTIPLY',Z,14.),1.)); heat=A('SUBTRACT',A('ADD',core,.35),A('MULTIPLY',Z,.55)); col=ramp(N,heat,[(0,(.5,.03,.004)),(.35,(1.,.16,.015)),(.7,(1.,.42,.08)),(1,(1.,.78,.36))]); lp=N.t.nodes.new('ShaderNodeLightPath').outputs['Is Camera Ray']; return N('MixShader',i_0=A('MULTIPLY',br,.92),i_1=N('BsdfTransparent'),i_2=N('Emission',Color=col,Strength=N('MapRange',Value=lp,To_Min=1.,To_Max=9.)))
    return material('flame',b)
def flame(x,y,z,h=1.,w=.75,cam=None,power=60,color=(1,.42,.12),n=2,shadow=.18,seed=0,F=1,fall=None):
    out=[]
    for i in range(n):
        o=mesh('flame',np.array([(-w/2,0,0),(w/2,0,0),(w/2,0,h),(-w/2,0,h)])*(1-.2*i),[(0,1,2,3)],bpy.data.materials.get('flame') or m_flame()); o.location=(x+(i-.5)*w*.12*(n>1),y+i*.05,z); o.visible_shadow=False; o.visible_diffuse=False; o.visible_glossy=True
        if cam is not None: c=o.constraints.new('LOCKED_TRACK'); c.target=cam; c.track_axis='TRACK_NEGATIVE_Y'; c.lock_axis='LOCK_Z'
        out.append(o)
    if power:
        l=light('POINT',(x,y-.02,z+h*.42),(x,y,0),power,color,shadow); d=l.data; t=np.arange(F+1)/FPS; e=power*(1+.16*wob(t,seed,7)+.12*wob(t,seed+3,13)); a=bpy.data.actions.new('flick'); d.animation_data_create(); d.animation_data.action=a; c=a.fcurve_ensure_for_datablock(d,'energy'); c.keyframe_points.add(len(t)); c.keyframe_points.foreach_set('co',np.stack([np.arange(F+1.),e],1).astype(np.float32).ravel()); c.update(); out.append(l)
    return out
def embers(n,lo,hi,F,t0=0,size=.012,speed=1.2,seed=0,wind=.5,power=16):
    """Sparks: each a tiny glowing mote with its own drift"""
    rng=np.random.default_rng(seed); lo=np.array(lo,float); hi=np.array(hi,float); m=bpy.data.materials.get('ember') or material('ember',lambda N:N('Emission',Color=(1,.28,.05,1),Strength=float(power))); v=np.array([(1,0,0),(-1,0,0),(0,1,0),(0,-1,0),(0,0,1.5),(0,0,-1.5)])*size; f=[(0,2,4),(2,1,4),(1,3,4),(3,0,4),(2,0,5),(1,2,5),(3,1,5),(0,3,5)]; me=bpy.data.meshes.new('ember'); me.from_pydata(v.tolist(),[],f); me.materials.append(m); t=np.arange(F+1)/FPS+t0
    for i in range(n):
        o=link(bpy.data.objects.new('ember',me)); p0=rng.uniform(lo,hi); sp=speed*rng.uniform(.4,1.5); H=hi[2]-lo[2]; z=lo[2]+np.mod(p0[2]-lo[2]+sp*t,H); w=np.floor((p0[2]-lo[2]+sp*t)/H); x=p0[0]+.5*wob(t+i,i,.8)+wind*(z-lo[2])*.25; y=p0[1]+.4*wob(t+i*2,i+50,.7); s=rng.uniform(.4,1.5)*(1-ss(.6,1,(z-lo[2])/H))*(.7+.3*wob(t,i+9,6)); a=bpy.data.actions.new('e'); o.animation_data_create(); o.animation_data.action=a; o.visible_shadow=False; o.visible_diffuse=False
        for k,val in enumerate((x,y,z)): c=a.fcurve_ensure_for_datablock(o,'location',index=k); c.keyframe_points.add(F+1); c.keyframe_points.foreach_set('co',np.stack([np.arange(F+1.),val],1).astype(np.float32).ravel()); c.keyframe_points.foreach_set('interpolation',np.ones(F+1,np.int32)); c.update()
        for k in range(3): c=a.fcurve_ensure_for_datablock(o,'scale',index=k); c.keyframe_points.add(F+1); c.keyframe_points.foreach_set('co',np.stack([np.arange(F+1.),np.maximum(s,0)],1).astype(np.float32).ravel()); c.update()
def smoke(at,size,cam,F,t0=0,n=5,col=(.03,.026,.026),under=(.5,.12,.02),dens=.55,rise=1.2,seed=0):
    """Soft rolling smoke on cards that face the camera"""
    def b(N):
        uv=N('TexCoord',0); r=N('ObjectInfo',5); tm=N.t.nodes.new('ShaderNodeValue'); fc=tm.outputs[0].driver_add('default_value'); fc.driver.expression='frame/24'; tm=tm.outputs[0]; q=N('VectorMath',operation='ADD',i_0=uv,i_1=N('CombineXYZ',X=N('Math',operation='MULTIPLY',i_0=r,i_1=31.),Y=0.,Z=N('Math',operation='MULTIPLY',i_0=tm,i_1=-.07*rise))); n1=N('TexNoise',Vector=q,Scale=2.6,Detail=9,Roughness=.56,Distortion=.5,noise_dimensions='4D',W=N('Math',operation='MULTIPLY',i_0=tm,i_1=.10)); dd=N('VectorMath',1,operation='LENGTH',i_0=N('VectorMath',operation='MULTIPLY',i_0=N('VectorMath',operation='SUBTRACT',i_0=uv,i_1=(.5,.5,.5)),i_1=(1,0,1))); fall=ramp(N,dd,[(.12,1),(.48,0)]); a=N('Math',operation='MULTIPLY',i_0=N('Math',operation='MULTIPLY',i_0=ramp(N,n1,[(.38,0),(.68,1)]),i_1=fall),i_1=dens); z=N('SeparateXYZ',2,Vector=uv); c=N('Mix',2,data_type='RGBA',i_0=N('Math',operation='MULTIPLY',i_0=ramp(N,z,[(.1,1),(.7,0)]),i_1=ramp(N,n1,[(.4,1),(.7,.2)])),i_6=(*col,1),i_7=(*under,1)); return N('MixShader',i_0=a,i_1=N('BsdfTransparent'),i_2=N('Emission',Color=c,Strength=1.))
    m=material('smoke',b); rng=np.random.default_rng(seed)
    for p in at:
        for i in range(n):
            s=size*rng.uniform(.7,1.4); o=mesh('smoke',np.array([(-.5,0,-.5),(.5,0,-.5),(.5,0,.5),(-.5,0,.5)])*s*[1,1,1.3],[(0,1,2,3)],m); o.location=(p[0]+rng.uniform(-.3,.3)*size,p[1]+rng.uniform(-.2,.2)*size,p[2]+size*.35*i+rng.uniform(0,.3)*size); o.visible_shadow=False; o.visible_diffuse=False; c=o.constraints.new('LOCKED_TRACK'); c.target=cam; c.track_axis='TRACK_NEGATIVE_Y'; c.lock_axis='LOCK_Z'
def fogbox(density=.004,color=(.8,.85,1),lo=(-20,-20,-1),hi=(20,60,14),aniso=.4):
    m=material('fog',lambda N:N('VolumePrincipled',Density=density,Color=(*color,1),Anisotropy=aniso)); t=m.node_tree; o=[n for n in t.nodes if n.type=='OUTPUT_MATERIAL'][0]; l=o.inputs['Surface'].links[0]; s=l.from_socket; t.links.remove(l); t.links.new(s,o.inputs['Volume']); lo=np.array(lo,float); hi=np.array(hi,float); bpy.ops.mesh.primitive_cube_add(size=1,location=(lo+hi)/2); b=bpy.context.object; b.scale=hi-lo; b.data.materials.append(m); bpy.context.scene.cycles.volume_step_rate=3; return b
def lens(haze=(.1,.13,.18),near=20,far=140,most=.85,bloom=.35,vig=.35,grade=((1,1,1),(1,1,1)),sat=1.,exposure=0.,thresh=1.3):
    """Haze by distance, bloom, vignette and grade, all in the camera"""
    S=bpy.context.scene; S.view_layers[0].use_pass_z=False; g=bpy.data.node_groups.new('lens','CompositorNodeTree'); g.interface.new_socket('Image',in_out='OUTPUT',socket_type='NodeSocketColor'); S.compositing_node_group=g; S.render.use_compositing=True; S.render.compositor_device='CPU'; n=g.nodes.new; L=g.links.new; rl=n('CompositorNodeRLayers')
    def math(op,a,b=0.):
        m=n('ShaderNodeMath'); m.operation=op
        for k,v in enumerate((a,b)):
            if isinstance(v,(int,float)): m.inputs[k].default_value=v
            else: L(v,m.inputs[k])
        return m.outputs[0]
    def mix(bt,f,a,b):
        m=n('ShaderNodeMix'); m.data_type='RGBA'; m.blend_type=bt; m.clamp_factor=True
        for k,v in((0,f),(6,a),(7,b)):
            if isinstance(v,(int,float)): m.inputs[k].default_value=v
            elif isinstance(v,tuple): m.inputs[k].default_value=(*v,1) if len(v)==3 else v
            else: L(v,m.inputs[k])
        return m.outputs[2]
    im=rl.outputs['Image']
    if most:
        for m in bpy.data.materials:
            if m.name.split('.')[0] in('ember',) or not m.use_nodes: continue
            t=m.node_tree
            for out in [q for q in t.nodes if q.type=='OUTPUT_MATERIAL']:
                if not out.inputs['Surface'].links: continue
                src=out.inputs['Surface'].links[0].from_socket
                if src.node.type=='EMISSION' or m.name.startswith(('flame','smoke','lit eye','glow','fog')): 
                    if not m.name.startswith('glow'): continue
                else: m.cycles.emission_sampling='NONE'
                nn=t.nodes.new; l=t.links.new; cd=nn('ShaderNodeCameraData'); lp=nn('ShaderNodeLightPath'); e=nn('ShaderNodeEmission'); e.inputs[0].default_value=(*haze,1); e.inputs[1].default_value=1.
                def mt(op,x,y=None,c=None):
                    q=nn('ShaderNodeMath'); q.operation=op
                    for i,v in enumerate((x,y,c)):
                        if v is None: continue
                        if isinstance(v,(int,float)): q.inputs[i].default_value=v
                        else: l(v,q.inputs[i])
                    return q.outputs[0]
                f=mt('MULTIPLY',mt('SUBTRACT',1.,mt('EXPONENT',mt('MULTIPLY',mt('MAXIMUM',mt('SUBTRACT',cd.outputs['View Distance'],float(near)),0.),-2.2/(far-near)))),mt('MULTIPLY',lp.outputs['Is Camera Ray'],float(most)))
                mx=nn('ShaderNodeMixShader'); l(f,mx.inputs[0]); l(src,mx.inputs[1]); l(e.outputs[0],mx.inputs[2]); l(mx.outputs[0],out.inputs['Surface'])
    if bloom:
        gl=n('CompositorNodeGlare'); L(im,gl.inputs['Image'])
        for k,v in(('Type','Bloom'),('Quality','Medium'),('Threshold',thresh),('Smoothness',.3),('Strength',bloom),('Size',.65),('Maximum',12.)):
            if k in gl.inputs:
                try: gl.inputs[k].default_value=v
                except Exception as e: print('glare',k,e)
        im=gl.outputs['Image']
    if vig:
        e=n('CompositorNodeEllipseMask'); 
        try: e.inputs['Size'].default_value=(.98,.98)
        except Exception as x: print('ell',x)
        bl=n('CompositorNodeBlur'); L(e.outputs[0],bl.inputs['Image'])
        try: bl.inputs['Size'].default_value=(330,170)
        except Exception as x: print('blur',x)
        im=mix('MULTIPLY',float(vig),im,bl.outputs[0])
    lo,hi=grade
    if lo!=(1,1,1) or hi!=(1,1,1):
        bw=n('CompositorNodeRGBToBW'); L(im,bw.inputs[0]); im=mix('MULTIPLY',1.,im,mix('MIX',math('MULTIPLY',bw.outputs[0],1.6),tuple(lo),tuple(hi)))
    if sat!=1: h=n('CompositorNodeHueSat'); L(im,h.inputs['Image']); h.inputs['Saturation'].default_value=sat; im=h.outputs[0]
    o=n('NodeGroupOutput'); L(im,o.inputs[0]); S.view_settings.exposure=exposure
def shoot(path3,F,fps=FPS):
    """Camera move. path3(u,t) -> x,y,z, lookx,y,z, fov, focus distance or None (game space)"""
    S=bpy.context.scene; c=bpy.data.cameras.new('cam'); o=link(bpy.data.objects.new('cam',c)); S.camera=o; c.sensor_fit='VERTICAL'; c.clip_end=600; c.clip_start=.03; a=bpy.data.actions.new('cam'); o.animation_data_create(); o.animation_data.action=a; b=bpy.data.actions.new('camd'); c.animation_data_create(); c.animation_data.action=b; K={}
    fr=np.arange(F+1); prev=None
    for f in fr:
        t=f/fps; u=min(1,f/max(F-1,1)); q=path3(u,t); p=Vector(G(*q[:3])); l=Vector(G(*q[3:6])); e=(l-p).to_track_quat('-Z','Y').to_euler('XYZ',prev) if prev else (l-p).to_track_quat('-Z','Y').to_euler(); prev=e; K.setdefault('l',[]).append(p[:]); K.setdefault('r',[]).append(e[:]); K.setdefault('f',[]).append((math.radians(q[6]),q[7] if len(q)>7 and q[7] else (l-p).length))
    def put(A,db,path,i,v): fc=A.fcurve_ensure_for_datablock(db,path,index=i); fc.keyframe_points.add(len(v)); fc.keyframe_points.foreach_set('co',np.stack([fr,v],1).astype(np.float32).ravel()); fc.keyframe_points.foreach_set('interpolation',np.ones(len(v),np.int32)); fc.update()
    for i in range(3): put(a,o,'location',i,np.array(K['l'])[:,i]); put(a,o,'rotation_euler',i,np.array(K['r'])[:,i])
    f_=np.array(K['f']); lensmm=c.sensor_height/2/np.tan(f_[:,0]/2); put(b,c,'lens',0,lensmm); put(b,c,'dof.focus_distance',0,f_[:,1]); return o
def dof(f): c=bpy.context.scene.camera.data; c.dof.use_dof=True; c.dof.aperture_fstop=f
def keys(o,path,vals,index=None):
    """vals: (F,) or (F,3)"""
    v=np.asarray(vals,float); a=(o.animation_data and o.animation_data.action) or bpy.data.actions.new(o.name); o.animation_data_create(); o.animation_data.action=a; v=v if v.ndim==2 else v[:,None]
    for i in range(v.shape[1]): fc=a.fcurve_ensure_for_datablock(o,path,index=i if index is None else index); fc.keyframe_points.add(len(v)); fc.keyframe_points.foreach_set('co',np.stack([np.arange(len(v)),v[:,i]],1).astype(np.float32).ravel()); fc.keyframe_points.foreach_set('interpolation',np.ones(len(v),np.int32)); fc.update()
def sail(e,home,T0,F,speed=0,i=0,amp=1.):
    """Ships ride the swell"""
    t=T0+np.arange(F+1)/FPS; x,z,ry=home; tt=t-T0; p=np.stack([x+np.sin(ry)*tt*speed,-(z+np.cos(ry)*tt*speed),np.sin(t*.8+i*2)*.22*amp-.15],1); keys(e,'location',p); e.rotation_mode='XYZ'; r=np.stack([np.sin(t*.7+i)*-.03*amp,np.sin(t*.9+i*1.7)*.04*amp,np.full(len(t),ry)],1); keys(e,'rotation_euler',r)
def instance(col,name='i'): e=link(bpy.data.objects.new(name,None)); e.instance_type='COLLECTION'; e.instance_collection=col; return e
def hidecol(col): bpy.context.scene.collection.children.unlink(col)
