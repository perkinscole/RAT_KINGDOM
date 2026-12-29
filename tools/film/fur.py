"""Hand-groomed fur: every strand is placed, combed and clumped here, then stuck to the moving skin."""
from kitb import *; from sdf import noise,ss
_tree=None
def deform_tree():
    global _tree
    if _tree and _tree.name in bpy.data.node_groups: return _tree
    t=bpy.data.node_groups.new('stick','GeometryNodeTree'); t.interface.new_socket('Geometry',in_out='INPUT',socket_type='NodeSocketGeometry'); t.interface.new_socket('Geometry',in_out='OUTPUT',socket_type='NodeSocketGeometry')
    a=t.nodes.new('NodeGroupInput'); d=t.nodes.new('GeometryNodeDeformCurvesOnSurface'); b=t.nodes.new('NodeGroupOutput'); t.links.new(a.outputs[0],d.inputs[0]); t.links.new(d.outputs[0],b.inputs[0]); _tree=t; return t
def triuv(o):
    """Gives each triangle its own patch of the map, so a strand can find its way back to its root."""
    me=o.data
    if 'root' in me.uv_layers: return
    n=len(me.polygons); g=int(np.ceil(np.sqrt(n/2))); i=np.arange(n); cell=i//2; x=(cell%g)/g; y=(cell//g)/g; s=1/g; hi=i%2; e=.04*s
    uv=np.zeros((n,3,2),np.float32); A=np.array([[0.06,.04],[.90,.04],[.06,.88]])*s; B=np.array([[.94,.96],[.10,.96],[.94,.12]])*s
    uv[hi==0]=np.stack([x,y],1)[hi==0][:,None]+A; uv[hi==1]=np.stack([x,y],1)[hi==1][:,None]+B; l=me.uv_layers.new(name='root'); l.data.foreach_set('uv',uv.ravel())
def groom(o,name,mat,count,length,flow,dens,lift=.35,curl=.5,clump=.5,size=.014,rad=.00045,tip=.15,steps=5,seed=1,col=None,mess=.25,gravity=.0,colour=None):
    """length, dens: per vertex. flow: per vertex comb direction."""
    rng=np.random.default_rng(seed); me=o.data; nv=len(me.vertices); P=np.empty(nv*3,np.float32); me.vertices.foreach_get('co',P); P=P.reshape(-1,3); N=np.empty(nv*3,np.float32); me.vertices.foreach_get('normal',N); N=N.reshape(-1,3); F=np.empty(len(me.polygons)*3,np.int32); me.polygons.foreach_get('vertices',F); F=F.reshape(-1,3); triuv(o); uv=np.empty(len(F)*6,np.float32); me.uv_layers['root'].data.foreach_get('uv',uv); uv=uv.reshape(-1,3,2)
    ar=np.linalg.norm(np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]),axis=1)*dens[F].mean(1); t=rng.choice(len(F),count,p=ar/ar.sum()); b=rng.random((count,2)); fl=b.sum(1)>1; b[fl]=1-b[fl]; B=np.c_[1-b.sum(1),b]
    q=lambda a:(a[F[t]]*(B if a.ndim==1 else B[...,None])).sum(1)
    R=q(P); n=q(N); n/=np.linalg.norm(n,axis=1)[:,None]; L=q(length)*rng.uniform(.65,1.15,count); f=q(flow); f=f-n*(f*n).sum(1)[:,None]; f+=rng.normal(0,mess,(count,3)); f=f-n*(f*n).sum(1)[:,None]; f/=np.linalg.norm(f,axis=1)[:,None]+1e-6
    s=np.linspace(0,1,steps); li=lift*(rng.uniform(.6,1.4,count) if np.ndim(lift)==0 else 1); li=li if np.ndim(li) else np.full(count,li)
    X=np.empty((count,steps,3),np.float32)
    for i,u in enumerate(s): X[:,i]=R+L[:,None]*(n*(li*(u-curl*u*u*.75))[:,None]+f*(u*(1-.25*li))[:,None]+np.array([0,0,-gravity*u*u]))-n*.0012*(1-u)
    if clump>0: # strands lean into the nearest leader, more so at the tip
        from scipy.spatial import cKDTree
        k=max(8,int(ar.sum()/2/size**2)); li2=rng.choice(count,min(k,count),replace=False); j=li2[cKDTree(R[li2]).query(R)[1]]; w=(clump*rng.uniform(.4,1,count))[:,None,None]*(s**1.3)[None,:,None]; off=R-R[j]; X=X*(1-w)+(X[j]+off[:,None]*(1-.82*s[None,:,None]))*w
    X+=noise(X.reshape(-1,3),60,seed).reshape(count,steps)[...,None]*f[:,None,::-1]*.0025*s[None,:,None]*(L/.03)[:,None,None]
    hc=bpy.data.hair_curves.new(name); hc.add_curves([steps]*count); hc.points.foreach_set('position',X.ravel()); r=(rad*rng.uniform(.7,1.3,count)[:,None]*(1-(1-tip)*s[None]**1.6)).astype(np.float32); (hc.attributes.get('radius') or hc.attributes.new('radius','FLOAT','POINT')).data.foreach_set('value',r.ravel())
    a=hc.attributes.new('surface_uv_coordinate','FLOAT2','CURVE'); a.data.foreach_set('vector',(uv[t]*B[...,None]).sum(1).astype(np.float32).ravel())
    if colour is not None: a=hc.attributes.new('tint','FLOAT_COLOR','CURVE'); a.data.foreach_set('color',np.c_[q(colour),np.ones(count)].astype(np.float32).ravel())
    hc.materials.append(mat); h=link(bpy.data.objects.new(name,hc),col); hc.surface=o; hc.surface_uv_map='root'; o.add_rest_position_attribute=True; h.parent=o; m=h.modifiers.new('stick','NODES'); m.node_group=deform_tree(); return h
