"""Cole's own knights: same shapes, colours and gear, with rounded edges, real materials and living faces."""
import sys; sys.path.insert(0,'/tmp/w/film')
from boss import *
import man
from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
W_=dict(jaw=.88,chin=.85,brow=.5,lips=1.5,nose=.5,nosew=.78,eye=1.3,cheek=1.,ears=.8,fat=.2,long=.95,plump=1); K={
 'Richiemund':dict(skin='#dba179',hair='#b8330c',browc='#7a1e0a',iris='#4d6a86',beard=.045,style='bald',browlen=1.35,browd=2.2,lash=.2,ruddy=.9,face=dict(jaw=1.12,chin=1.15,brow=1.35,nose=1.05,cheek=1.1,age=.35),tache='#1c0a07',frown=1),
 'Colewyn':dict(skin='#a05a38',hair='#2a120c',iris='#3a2418',beard=.03,style='bald',browlen=1.25,browd=2.4,lash=.2,ruddy=.3,face=dict(jaw=1.12,chin=1.1,brow=1.35,nosew=1.25,lips=1.2,nose=1),tache='#0c0505',frown=1),
 'Blaecwyn':dict(skin='#6f3d26',hair='#1a0c08',iris='#2a160e',beard=.012,style='bald',browlen=1.2,browd=2,lash=.2,ruddy=.2,face=dict(jaw=1.05,chin=1.1,nosew=1.35,lips=1.5,cheek=1.25,nose=.95,brow=1.1),frown=.6,smile=1),
 'Samanthild':dict(skin='#e0aa82',hair='#c98f3c',browc='#7a4a1c',iris='#3f7a5c',style='bald',thinbrow=1,wide=.55,lash=1.6,makeup=.35,freckles=1,browd=1.2,ruddy=.9,face=W_,frown=.5,smile=.5),
 'Gracia':dict(skin='#e2ab88',hair='#7a4422',browc='#4c2812',iris='#5a7c8c',style='bald',thinbrow=1,wide=.55,lash=1.6,makeup=.45,freckles=1,browd=1.2,ruddy=1,face={**W_,'jaw':.84},frown=.5,smile=.5),
 'Hayleigh':dict(skin='#ecc4aa',hair='#22120c',browc='#1a0d08',iris='#6a3a20',style='bald',thinbrow=1,wide=.55,lash=1.8,makeup=.5,browd=1.5,ruddy=.8,face={**W_,'nose':.68,'cheek':1.05},frown=.5,smile=.4),
 'Scotard':None,'Kerrinwald':None}
def comps(v,f):
    key=np.round(v/2e-4).astype(int); _,first,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.ravel(); e=np.array([(inv[a],inv[b]) for p in f for a,b in zip(p,p[1:]+p[:1])]); n=len(first); _,l=connected_components(coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(n,n)),directed=False); return first,inv,l
def knight(k,hairs=1.):
    pre=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'/tmp/w/art/Characters/Web Characters/models/{k}.glb'); new=[o for o in bpy.data.objects if o not in pre]; col=bpy.data.collections.new(k); bpy.context.scene.collection.children.link(col); arm=[o for o in new if o.type=='ARMATURE'][0]; arm.animation_data_clear(); parts=[]; L=K[k]; cloth=clothmat(k+' cloth',700,.45); man.HT[:]=[1.11,(0,-.03,.012),1 if L.get('thinbrow') else 0] if L else [1,(0,0,0),0]
    for o in new:
        for c in list(o.users_collection): c.objects.unlink(o)
        if o.name.startswith('Icosphere'): bpy.data.objects.remove(o); continue
        col.objects.link(o)
    if L:
        bpy.context.view_layer.objects.active=arm; bpy.ops.object.mode_set(mode='EDIT'); man._face(arm,arm.data.edit_bones); bpy.ops.object.mode_set(mode='OBJECT')
    for b in arm.pose.bones: b.rotation_mode='QUATERNION'
    for o in [o for o in col.objects if o.type=='MESH']:
        m=o.data; v=np.empty(len(m.vertices)*3,np.float32); m.vertices.foreach_get('co',v); v=v.reshape(-1,3); f=[tuple(p.vertices) for p in m.polygons]; mi=np.array([p.material_index for p in m.polygons]); cc=np.empty(len(m.loops)*4,np.float32); m.color_attributes[0].data.foreach_get('color',cc); cc=cc.reshape(-1,4)[:,:3]; ls=[p.loop_start for p in m.polygons]; names=[x.name.split('.')[0] for x in m.materials]
        first,inv,lab=comps(v,f); fl=np.array([lab[inv[p[0]]] for p in f]); gone=set(); hairc=set(); vw=v
        main=o.name.startswith(k) and not o.name.endswith(('Shield','Weapon'))
        if main and L:
            h=o.vertex_groups['Head'].index; w=np.array([sum(g.weight for g in x.groups if g.group==h) for x in m.vertices])[first]; S=np.array(lin(L['skin'])); H_=np.array(lin(L['hair'])); st={}
            for q in np.unique(lab):
                idx=np.nonzero(lab==q)[0]; 
                if w[idx].mean()<.25: continue
                fs=np.nonzero(fl==q)[0]; c=np.median(np.concatenate([cc[ls[i]:ls[i]+len(f[i])] for i in fs]),0); a,b=v[first][idx].min(0),v[first][idx].max(0); st[q]=(c,a,b,len(fs),w[idx].mean())
            skull=max((q for q in st if st[q][4]>.9 and st[q][1][2]<1.6 and st[q][2][2]>1.8 and st[q][1][1]<-.14 and st[q][2][0]-st[q][1][0]<.25),key=lambda q:st[q][3],default=None); SC_=st[skull][0]; nc=lambda c:c/np.linalg.norm(c)
            for q,(c,a,b,n,ww) in st.items():
                mid=(a+b)/2; front=mid[1]<-.105 and b[1]<-.045 and 1.56<mid[2]<1.772 and np.abs(mid[0])<.1; ear=min(abs(a[0]),abs(b[0]))>.085 and b[0]-a[0]<.06 and 1.6<mid[2]<1.74 and np.dot(nc(c),nc(SC_))>.985 and b[2]-a[2]<.13 and ww>.9 and c[0]>.12*0+SC_[0]*.45; jaw=ww>.9 and b[2]<1.69 and a[2]>1.5 and a[1]<-.13
                skinny=q==skull or (ww>.5 and b[2]<1.68 and a[2]>1.45 and mid[1]>-.1 and np.dot(nc(c),nc(SC_))>.985)
                gold=c[0]>.4 and c[1]>.25 and c[2]<.15 and n>4 and np.abs(mid[0])>.07
                if q==skull or skinny or ((front or ear or jaw) and not gold): gone.add(q)
                elif np.dot(nc(c+.02),nc(H_+.02))>.97 and c.max()>H_.max()*.3 and (not gold or n>=16) and b[2]-a[2]>.012 and k!='Blaecwyn': hairc.add(q)
        # weld, soften the painted facets, keep hard edges
        keep=[i for i in range(len(f)) if fl[i] not in gone]; P=v[first]; F_=[];C_=[];M_=[]; acc={}
        for i in keep:
            p=[inv[a] for a in f[i]]
            if len(set(p))<3: continue
            F_.append(p); C_.append(cc[ls[i]:ls[i]+len(p)]); M_.append(i)
        flatc=np.concatenate(C_); flatv=np.concatenate([np.array(p) for p in F_])
        order=np.argsort(flatv,kind='stable'); sv=flatv[order]; bd=np.r_[0,np.nonzero(np.diff(sv))[0]+1,len(sv)]; out=flatc.copy()
        for a,b in zip(bd,bd[1:]):
            ids=order[a:b]; c=flatc[ids]; d=np.abs(c[:,None]-c[None]).max(-1)<.16; out[ids]=(d[...,None]*c[None]).sum(1)/d.sum(1)[:,None]
        used=np.unique(flatv); mp=np.full(len(P),-1); mp[used]=np.arange(len(used)); F2=[tuple(int(mp[a]) for a in p) for p in F_]; nm=bpy.data.meshes.new(o.name+' film'); nm.from_pydata(P[used].tolist(),[],F2); ok=len(nm.loops)==len(out); nm.materials.append(cloth)
        ca=nm.color_attributes.new('col','FLOAT_COLOR','CORNER'); ca.data.foreach_set('color',np.c_[out,np.ones(len(out))].astype(np.float32).ravel())
        lum=out.max(1); sat=(out.max(1)-out.min(1))/np.maximum(out.max(1),1e-3); matn=np.concatenate([[names[mi[i]]]*len(p) for p,i in zip(F_,M_)]); kind=np.zeros(len(out)); steel=matn=='Forged steel'; arms=matn=='Arms'; kind[steel]=1; brown=(sat>.55)&(out[:,0]>out[:,1]*1.7)&(lum<.5); kind[arms]=np.where(brown[arms],.45,1); kind[~steel&~arms&brown&(out[:,0]>out[:,1]*2.0)&(out[:,2]<out[:,0]*.35)&(lum<.4)]=.4; gold=(out[:,0]>.4)&(out[:,1]>.2)&(out[:,2]<out[:,0]*.35)&(out[:,1]<out[:,0]*.75); kind[gold&(steel|arms)]=1; nm.attributes.new('kind','FLOAT','CORNER').data.foreach_set('value',kind.astype(np.float32))
        q=link(bpy.data.objects.new(o.name+' film',nm),col); nm.shade_smooth(); 
        import bmesh; bm=bmesh.new(); bm.from_mesh(nm); cl=bm.edges.layers.float.get('crease_edge') or bm.edges.layers.float.new('crease_edge')
        lz={}
        for q_ in np.unique(lab): i_=np.nonzero(lab==q_)[0]; a_,b_=P[i_].min(0),P[i_].max(0); lz[q_]=main and a_[2]>.3 and b_[2]<1.15 and b_[0]-a_[0]>.22
        plv=np.array([lz[lab[u]] for u in used]); bm.verts.ensure_lookup_table()
        for e in bm.edges:
            if plv[e.verts[0].index]: e[cl]=.62; continue
            if len(e.link_faces)==2: a=e.calc_face_angle(0); e[cl]=0 if a<.95 else min(.8,.45+(a-.95)*.6)
            else: e[cl]=.75
        for vv in bm.verts: pass
        bm.to_mesh(nm); bm.free()
        # weights, or parent bone for the arms
        if main:
            gs={g.index:g.name for g in o.vertex_groups}; W={n:np.zeros(len(used)) for n in gs.values()}
            for j,a in enumerate(first[used]):
                for g in m.vertices[int(a)].groups: W[gs[g.group]][j]=g.weight
            skin(q,arm,{n:w for n,w in W.items() if w.max()>.004})
        else: q.parent=o.parent; q.parent_type=o.parent_type; q.parent_bone=o.parent_bone; q.matrix_local=o.matrix_local.copy(); q.matrix_parent_inverse=o.matrix_parent_inverse.copy()
        sb=q.modifiers.new('sub','SUBSURF'); sb.levels=0; sb.render_levels=2; parts.append(q)
        if hairc and hairs: # strands over the hair he or she already has
            fi=[i for i in keep if fl[i] in hairc]; us=np.unique(np.concatenate([[inv[a] for a in f[i]] for i in fi])); mp=np.full(len(P),-1); mp[us]=np.arange(len(us)); t=bpy.data.meshes.new('t'); t.from_pydata(P[us].tolist(),[],[tuple(int(mp[inv[a]]) for a in f[i]) for i in fi if len({inv[a] for a in f[i]})>2]); import bmesh as B_; b_=B_.new(); b_.from_mesh(t); B_.ops.recalc_face_normals(b_,faces=b_.faces); b_.to_mesh(t); b_.free(); to=link(bpy.data.objects.new('t',t)); s_=to.modifiers.new('s','SUBSURF'); s_.levels=2; tr=to.modifiers.new('t','TRIANGULATE'); dg=bpy.context.evaluated_depsgraph_get(); em=bpy.data.meshes.new_from_object(to.evaluated_get(dg)); bpy.data.objects.remove(to); ho=link(bpy.data.objects.new(k+' hair base',em),col); em.materials.clear(); em.materials.append(material(k+' hair base',lambda N:N('BsdfPrincipled',Base_Color=N('VertexColor',layer_name='col'),Roughness=.7,Specular_IOR_Level=.15))); em.shade_smooth(); hv=np.array([x.co[:] for x in em.vertices]); from scipy.spatial import cKDTree
            src=np.array([[w_ for w_ in (sum(g.weight for g in m.vertices[int(first[a])].groups if gs[g.group]==n) for n in('Head','spine_03','neck_01'))] for a in us]); j=cKDTree(P[us]).query(hv)[1]; hw=src[j]; skin(ho,arm,{n:hw[:,i] for i,n in enumerate(('Head','spine_03','neck_01')) if hw[:,i].max()>0}); vc=np.zeros((len(P),3)); cnt=np.zeros(len(P)); np.add.at(vc,flatv,out); np.add.at(cnt,flatv,1); hc=(vc/np.maximum(cnt,1)[:,None])[us][j]; paint(ho,'col',hc*.45); setf(ho,'kind',.1)
            lowz=hv[:,2].min(); long=lowz<1.52; fw=np.tile([0,.25,-1.] if long else [0,1,-.2],(len(hv),1)).astype(float); fw[:,0]=np.sign(hv[:,0])*.12; up=ss(1.80,1.86,hv[:,2]); fw=fw*(1-up[:,None])+np.array([.25,1,0])*up[:,None]; g_=groom(ho,k+' strands',furmat(k+' hair',None,None,.28),int(48000*hairs),np.full(len(hv),.05 if long else .038),fw,np.ones(len(hv)),lift=.07 if long else .13,curl=.9,clump=.55,size=.009,rad=.00042,steps=6,seed=2,col=col,colour=np.clip(hc,0,1)*.75,mess=.12); parts+=[ho,g_]
        bpy.data.objects.remove(o)
    if L:
        F={**F0,**L['face']}; headparts(k,L,F,arm,col,parts,facemat(k+' skin'),cloth)
        if L.get('tache'): # a proud moustache
            for x in(1,-1):
                pts=spline([(x*.002,-.123,1.657),(x*.018,-.124,1.658),(x*.036,-.106,1.65),(x*.052,-.088,1.652),(x*.06,-.082,1.664)],14); tv,tf,_=tube(pts,[.0075*np.sin(np.pi*(i/13)**.6*.96+.05)+.0012 for i in range(14)],10); tr=[(a,b,c) for a,b,c,d in tf]+[(a,c,d) for a,b,c,d in tf]; mo=mesh('tache',HS(tv),tr,cloth,col); paint(mo,'col',np.tile(np.array(lin(L['tache']))*.6,(len(tv),1))); setf(mo,'kind',.1); w={'Head':np.ones(len(tv))}; skin(mo,arm,w); fl_=np.gradient(pts,axis=0); fl_=np.repeat(fl_/np.linalg.norm(fl_,axis=1)[:,None],10,0); parts+=[mo,groom(mo,k+' tache',furmat(k+' tache hair',None,None,.25),2600,np.full(len(tv),.02),fl_,np.ones(len(tv)),lift=.2,clump=.5,size=.006,rad=.00035,seed=x+3,col=col,colour=np.tile(np.array(lin(L['tache']))*1.6,(len(tv),1)),mess=.12)]
        arm['mood']=(L.get('frown',0),L.get('smile',0),L.get('wide',.15)); express(arm,L.get('frown',0),L.get('smile',0))
    man.HT[:]=[1,(0,0,0),0]
    return arm,parts,col
def express(arm,frown=0,smile=0,fear=0,jaw=0,lids=0,brows=0):
    lids=lids-(1-max(0,min(1,lids)))*(arm.get('mood',(0,0,0))[2])*.5
    """Face: brow in and down, corners up, jaw open, lids closing (0..1)"""
    P=arm.pose.bones
    if 'jaw' not in P: return
    loc=lambda b,d:P[b].bone.matrix_local.to_3x3().transposed()@Vector(d)
    P['jaw'].rotation_quaternion=Quaternion((P['jaw'].bone.matrix_local.to_3x3().transposed()@Vector((1,0,0))).normalized(),jaw*.45)
    for s,x in(('l',1),('r',-1)):
        P['brow_'+s].location=loc('brow_'+s,(-x*.004*frown+x*.0*fear,-.001,-.0065*frown+.008*fear+.007*brows)); P['brow_'+s].rotation_quaternion=Quaternion((P['brow_'+s].bone.matrix_local.to_3x3().transposed()@Vector((0,1,0))).normalized(),x*(-.28*frown+.35*fear))
        P['mouth_'+s].location=loc('mouth_'+s,(x*.004*smile-x*.003*fear,.001*smile,.0055*smile-.006*fear-.0025*frown))
        for b,sg in(('lid_',1),('low_',-1)):
            if b+s in P: P[b+s].rotation_quaternion=Quaternion((P[b+s].bone.matrix_local.to_3x3().transposed()@Vector((1,0,0))).normalized(),sg*(.72*lids if sg>0 else .35*lids)*1.0+sg*(.14*frown-.22*fear if sg>0 else .1*frown+.1*smile))
if __name__=='__main__':
    reset(); names=sys.argv[1].split(',')
    for i,n in enumerate(names):
        arm,parts,col=knight(n); relaxpose(arm); arm.location=((i-(len(names)-1)/2)*.95,0,0)
    bpy.ops.mesh.primitive_plane_add(size=40); bpy.context.object.data.materials.append(material('g',lambda N:N('BsdfPrincipled',Base_Color=(.07,.06,.055,1),Roughness=.6)))
    world((.07,.09,.14),1.2); light('AREA',(-2.6,-3.6,2.9),(0,0,1.4),330,(1,.82,.62),1.2); light('AREA',(2.5,2,2.8),(0,0,1.4),420,(.5,.68,1),.9); light('AREA',(2.6,-3,1.4),(0,0,1.4),70,(.7,.8,1),1.6)
    n=len(names)
    if n>1: cycles(1700,640,20); camera((0,-9,1.35),(0,0,1.02),15.5 if n<9 else 18); still('/tmp/w/film/kn.png')
    else: cycles(620,760,24); camera((-.55,-1.7,1.76),(0,-.02,1.70),20); still('/tmp/w/film/man_a.png'); camera((.3,-4.6,1.4),(0,0,1.0),29); still('/tmp/w/film/man_b.png')
