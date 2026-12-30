"""Shared Blender helpers."""
import bpy,math,numpy as np,warnings
from mathutils import Vector,Matrix,Quaternion,Euler
warnings.filterwarnings('ignore')
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def link(o,col=None): (col or bpy.context.scene.collection).objects.link(o); return o
def mesh(name,v,f,mat=None,col=None,smooth=True):
    m=bpy.data.meshes.new(name); m.from_pydata([tuple(map(float,q)) for q in v] if len(v)<200 else np.asarray(v,dtype=float).tolist(),[],np.asarray(f).tolist() if not isinstance(f,list) else f); m.update()
    if smooth: m.shade_smooth()
    if mat:
        for x in (mat if isinstance(mat,list) else [mat]): m.materials.append(x)
    return link(bpy.data.objects.new(name,m),col)
def paint(o,name,arr):
    a=np.asarray(arr,dtype=np.float32)
    if a.ndim==1: a=np.stack([a]*3,1)
    a=np.c_[a,np.ones(len(a),np.float32)]; at=o.data.color_attributes.new(name,'FLOAT_COLOR','POINT'); at.data.foreach_set('color',a.astype(np.float32).ravel())
def lin(h): h=h.lstrip('#'); return tuple((lambda c:c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4)(int(h[i:i+2],16)/255) for i in (0,2,4))
class Nodes:
    """Terse node trees: n('ShaderNodeX', input=value or socket)"""
    def __init__(s,tree): s.t=tree
    def __call__(s,kind,_out=0,**kw):
        n=s.t.nodes.new('ShaderNode'+kind)
        for k,v in kw.items():
            if hasattr(n,k) and k not in n.inputs and not k.startswith('i_'): setattr(n,k,v); continue
            key=int(k[2:]) if k.startswith('i_') and k[2:].isdigit() else k.replace('_',' ')
            sock=n.inputs[key]
            if isinstance(v,bpy.types.NodeSocket): s.t.links.new(v,sock)
            else:
                if sock.type=='RGBA' and not np.isscalar(v) and len(v)==3: v=(*v,1)
                sock.default_value=v
        return n.outputs[_out] if n.outputs else n
def material(name,build):
    m=bpy.data.materials.new(name); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); N=Nodes(t); out=t.nodes.new('ShaderNodeOutputMaterial'); r=build(N); r=r if isinstance(r,tuple) else (r,)
    t.links.new(r[0],out.inputs['Surface'])
    if len(r)>1 and r[1] is not None: t.links.new(r[1],out.inputs['Displacement'])
    return m
def ramp(N,fac,stops):
    n=N.t.nodes.new('ShaderNodeValToRGB'); N.t.links.new(fac,n.inputs[0]); e=n.color_ramp.elements
    while len(e)<len(stops): e.new(.5)
    for q,(p,c) in zip(e,stops): q.position=p; q.color=(*(c if np.ndim(c) else (c,)*3),1)
    return n.outputs[0]
def armature(name,bones,col=None):
    """bones: name,parent,head,tail"""
    a=bpy.data.armatures.new(name); o=link(bpy.data.objects.new(name,a),col); bpy.context.view_layer.objects.active=o; bpy.ops.object.mode_set(mode='EDIT')
    for n,p,h,t in bones:
        b=a.edit_bones.new(n); b.head=h; b.tail=t; b.use_connect=False
        if p: b.parent=a.edit_bones[p]
        b.roll=0
    bpy.ops.object.mode_set(mode='OBJECT')
    for b in o.pose.bones: b.rotation_mode='QUATERNION'
    return o
def capd(p,a,b):
    a=np.array(a);b=np.array(b);d=b-a;t=np.clip(((p-a)@d)/(d@d+1e-9),0,1);return np.linalg.norm(p-a-t[:,None]*d,axis=1)
def skin(o,arm,W):
    """W: name -> weight array"""
    n=len(o.data.vertices)
    for k,w in W.items():
        g=o.vertex_groups.new(name=k); idx=np.nonzero(w>.004)[0]; q=np.round(w[idx],2)
        for val in np.unique(q): g.add(idx[q==val].tolist(),float(val),'REPLACE')
    m=o.modifiers.new('arm','ARMATURE'); m.object=arm; o.parent=arm
def autoweights(P,segs,power=4,keep=3):
    """segs: name -> (a,b,radius)"""
    names=list(segs); D=np.stack([1/np.maximum(capd(P,*segs[n][:2])/segs[n][2],.12)**power for n in names],1); th=np.sort(D,1)[:,-keep][:,None]; D[D<th]=0; D/=D.sum(1,keepdims=True); return {n:D[:,i] for i,n in enumerate(names)}
def light(kind,loc,to,energy,color=(1,1,1),size=1.0,**k):
    l=bpy.data.lights.new('L',kind); l.energy=energy; l.color=color
    if kind=='AREA': l.size=size
    elif kind=='SUN': l.angle=size
    else: l.shadow_soft_size=size
    for a,b in k.items(): setattr(l,a,b)
    o=link(bpy.data.objects.new('L',l)); o.location=loc; o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); return o
def camera(loc,to,fov=35,f=None,focus=None):
    c=bpy.data.cameras.new('cam'); o=link(bpy.data.objects.new('cam',c)); c.angle_y=math.radians(fov); c.sensor_fit='VERTICAL'; c.angle=math.radians(fov); o.location=loc; o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    if f: c.dof.use_dof=True; c.dof.aperture_fstop=f; c.dof.focus_distance=focus or (Vector(to)-Vector(loc)).length
    c.clip_end=500; bpy.context.scene.camera=o; return o
def world(color,strength=1):
    S=bpy.context.scene; w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; b=w.node_tree.nodes['Background']; b.inputs[0].default_value=(*color,1); b.inputs[1].default_value=strength
def cycles(w=1280,h=544,spp=16,**k):
    S=bpy.context.scene; S.render.engine='CYCLES'; C=S.cycles; C.samples=spp; C.use_denoising=True; C.denoiser='OPENIMAGEDENOISE'; C.max_bounces=5; C.diffuse_bounces=2; C.glossy_bounces=3; C.transmission_bounces=3; C.transparent_max_bounces=8; C.caustics_reflective=C.caustics_refractive=False; C.use_adaptive_sampling=True; C.adaptive_threshold=.06; C.sample_clamp_indirect=3; C.blur_glossy=.8
    S.render.resolution_x=w; S.render.resolution_y=h; S.render.resolution_percentage=100; S.render.image_settings.file_format='PNG'; S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'
    for a,b in k.items(): setattr(C,a,b)
def still(path): S=bpy.context.scene; S.render.filepath=path; bpy.ops.render.render(write_still=True)
