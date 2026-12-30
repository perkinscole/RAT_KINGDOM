"""Shrinks the film's people for the game: gamefolk.py names... -> cache/game/<name>.npz"""
import sys; sys.path.insert(0,'/tmp/w/film')
import man; from man import *
from mathutils.bvhtree import BVHTree
from scipy.spatial import cKDTree
import os
SK=man.SK
K=dict(cloth=1,leather=2,metal=3,hair=4,skin=0,eye=5,glow=6)
_h=man.hats
def hats(name,L,F,arm,col,cloth):
    out=_h(name,L,F,arm,col,cloth); hat=L.get('hat')
    def add(v,f,c,kind): o=mesh(name+' hat',HS(v),f,cloth,col); paint(o,'col',c if np.ndim(c)==2 else np.tile(c,(len(v),1))); setf(o,'kind',kind); skin(o,arm,{'Head':np.ones(len(v))}); out.append(o); return o
    def clay(fn,h=.0035,lo=(-.3,-.24,1.42),hi=(.3,.32,2.2)): c=Clay(lo,hi,h); fn(c); v,f=c.mesh(); return relax(v,f,2),f
    if hat=='chef':
        def fn(c):
            c.limb((0,.02,1.775),(0,.022,1.83),.104,.104,.01); c.ball((0,.03,1.90),(.15,.155,.07),.03).ball((.06,.06,1.93),(.09,.09,.055),.03).ball((-.07,.02,1.92),(.09,.09,.055),.03); c.ball((0,.012,1.70),(.0985,.114,.1),.006,mode='cut')
            c.warp(lambda p:.007*np.sin(np.arctan2(p[:,1]-.02,p[:,0])*17)*ss(1.83,1.87,p[:,2])*ss(1.96,1.90,p[:,2]),.02)
        v,f=clay(fn); add(v,f,np.array(lin(L['trim'])),0)
    if hat=='helm':
        def fn(c):
            c.ball((0,.0,1.72),(.118,.135,.155),.01).limb((0,-.0,1.72),(0,.0,1.56),.118,.124,.03).limb((0,-.135,1.80),(0,-.13,1.60),.014,.012,.012).limb((0,.0,1.86),(0,.12,1.80),.016,.012,.02)
            c.ball((0,-.12,1.725),(.082,.06,.0085),.003,mode='cut')
            for z in(1.655,1.635,1.615): c.ball((.045,-.13,z),(.02,.05,.003),.002,mode='cut')
            c.limb((0,.0,1.70),(0,0,1.40),.1,.108,.004,mode='cut')
        v,f=clay(fn,.0032); add(v,f,np.array([.022,.022,.028]),1)
        for x in(-1,1): p=spline([(x*.10,0,1.80),(x*.20,.0,1.86),(x*.255,-.02,1.98),(x*.225,-.05,2.12)],16); tv,tf,_=tube(p,[.034*(1-i/15.5)**.8+.002 for i in range(16)],10,lambda i:1+.06*(i%2)); add(tv,tf,np.array([.05,.045,.04]),1)
        v=np.array([(-.075,-.112,1.733),(.075,-.112,1.733),(.075,-.112,1.717),(-.075,-.112,1.717)]); add(v,[(0,1,2,3)],np.array([1.,.06,.02]),6)
    if hat=='piper':
        def fn(c):
            c.limb((0,.02,1.80),(.012,.03,1.93),.104,.082,.03).limb((.012,.03,1.93),(.03,.06,2.12),.08,.05,.03).limb((.03,.06,2.12),(.10,.12,2.30),.05,.03,.02).limb((.10,.12,2.30),(.20,.15,2.34),.028,.012,.015)
            c.apply((0,.02,1.80),.42,lambda p:(np.abs(p[...,2]-1.795-.05*np.sin(np.arctan2(p[...,1],p[...,0])*2+.6)*(np.hypot(p[...,0],p[...,1]-.02)/.27)**2)-.006+.02*np.maximum(np.hypot(p[...,0],p[...,1]-.02)-.255,0)*40).astype(np.float32),.012)
            c.ball((0,.012,1.70),(.0985,.114,.1),.006,mode='cut'); c.warp(lambda p:(1-np.abs(noise(p*[1,1,.8],16,4))*2.2)*.008*ss(1.82,1.9,p[:,2])+noise(p,40,3)*.002,.03)
        v,f=clay(fn,.0045,(-.32,-.32,1.6),(.34,.36,2.42)); r=np.hypot(v[:,0],v[:,1]-.02); band=(v[:,2]>1.815)&(v[:,2]<1.862)&(r<.13); add(v,f,np.where(band[:,None],np.array(lin('#a07a2c')),np.array(lin('#5a161e')))*(.8+.4*noise(v,14,3)[:,None]),0)
        q=spline([(.10,.02,1.83),(.17,.05,1.98),(.22,.12,2.16),(.20,.22,2.32)],20); vs=[];fs=[] # one long feather
        for i in range(20):
            w=.034*np.sin(min(1,(i+1.5)/19)*np.pi*.92)**.6
            for j in(-1,0,1): vs.append(q[i]+np.array([j*w*.35,j*w,-abs(j)*w*.5]))
        fs=[(i*3+j,i*3+j+1,i*3+j+4,i*3+j+3) for i in range(19) for j in(0,1)]; o=add(np.array(vs),fs,np.array(lin('#c9bea0')),0); z=o.modifiers.new('s','SOLIDIFY'); z.thickness=.004
    return out
man.hats=hats
def patchwork(parts):
    """A coat sewn from everyone else's clothes"""
    pal=[np.array(lin(q)) for q in('#6e1a22','#8a6a1c','#3c2a44','#6b5218','#24402f','#4a1218','#8b7f66')]; rn=np.random.default_rng(3)
    for o in parts:
        if not o.name.startswith('piper body'): continue
        P=np.empty(len(o.data.vertices)*3,np.float32); o.data.vertices.foreach_get('co',P); P=P.reshape(-1,3); a=np.arctan2(P[:,1],P[:,0]); q=np.c_[a*.32,P[:,2],np.abs(P[:,0])*(P[:,2]>1.25)]; S=np.c_[rn.uniform(-1,1,150),rn.uniform(0,1.6,150),rn.uniform(0,.75,150)]; S[:75,2]=0; d,i=cKDTree(S).query(q,k=2); c=np.array(pal)[i[:,0]%7]; seam=ss(.012,.002,d[:,1]-d[:,0])[:,None]; c=c*(1-seam*.75); c=c*(.8+.45*noise(P,20,4)[:,None]); o.data.color_attributes['col'].data.foreach_set('color',np.c_[c,np.ones(len(c))].astype(np.float32).ravel()); setf(o,'kind',0)
def strandclay(objs,r,h,keep=1.):
    """Turns groomed hair into one solid, combed-looking shape"""
    pts=[];cols=[]
    for o in objs:
        c=o.data; n=len(c.points); P=np.empty(n*3,np.float32); c.attributes['position'].data.foreach_get('vector',P); P=P.reshape(-1,3); off=np.empty(len(c.curves)+1,np.int32); c.curve_offset_data.foreach_get('value',off); sel=np.arange(0,len(c.curves),max(1,int(len(c.curves)/(1500*keep))))
        for i in sel: q=P[off[i]:off[i+1]]; pts.append(np.concatenate([q[:-1]*(1-t)+q[1:]*t for t in(0,.5)]+[q[-1:]]))
    q=np.concatenate(pts); lo=q.min(0)-r*2.5; hi=q.max(0)+r*2.5; g=[np.arange(a,b,h) for a,b in zip(lo,hi)]; G=np.stack(np.meshgrid(*g,indexing='ij'),-1); d=cKDTree(q).query(G.reshape(-1,3),k=10,workers=2)[0].mean(1).reshape(G.shape[:3])-r
    from skimage.measure import marching_cubes; v,f,_,_=marching_cubes(d.astype(np.float32),0.); v=v*h+lo; f=f[:,::-1]; n=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]); vol=np.einsum('ij,ij->i',v[f[:,0]],n).sum(); f=f if vol>0 else f[:,::-1]; return relax(v,f,1),f
def evald(o,arm):
    for m in o.modifiers:
        if m.type=='ARMATURE': m.show_viewport=False
    dg=bpy.context.evaluated_depsgraph_get(); e=o.evaluated_get(dg); me=e.to_mesh(); me.calc_loop_triangles(); n=len(me.vertices); v=np.empty(n*3,np.float32); me.vertices.foreach_get('co',v); nn=np.empty(n*3,np.float32); me.vertices.foreach_get('normal',nn); f=np.empty(len(me.loop_triangles)*3,np.int32); me.loop_triangles.foreach_get('vertices',f)
    W=[{o.vertex_groups[g.group].name:g.weight for g in x.groups if g.weight>.004} for x in me.vertices]
    def at(k,d,m): 
        a=me.attributes.get(k)
        if a is None or a.domain!='POINT': return np.full((n,m) if m>1 else n,d,np.float32)
        b=np.empty(n*(4 if a.data_type.endswith('COLOR') else 1),np.float32); a.data.foreach_get('color' if a.data_type.endswith('COLOR') else 'value',b); return b.reshape(n,-1)[:,:3] if m>1 else b
    c=at('col',.5,3); k=at('kind',0,1); ir=at('iris',9,1); w=at('wet',0,1); e.to_mesh_clear(); return v.reshape(-1,3).copy(),nn.reshape(-1,3).copy(),f.reshape(-1,3).copy(),W,c.copy(),k.copy(),ir.copy(),w.copy()
def near(v,n,a,b):
    """For each thinned point, the closest original point facing the same way"""
    g=np.zeros_like(a); c=np.cross(a[b[:,1]]-a[b[:,0]],a[b[:,2]]-a[b[:,0]]); [np.add.at(g,b[:,j],c) for j in range(3)]; g/=np.maximum(np.linalg.norm(g,axis=1,keepdims=True),1e-12); k=min(12,len(v)); i=cKDTree(v).query(a,k=k)[1].reshape(len(a),-1); ok=np.einsum('ijk,ik->ij',n[i],g)>.35; j=np.where(ok.any(1),ok.argmax(1),0); r=i[np.arange(len(a)),j]; m=n[r].copy(); m[~ok.any(1)]=g[~ok.any(1)]; return r,m
def thin(v,f,target):
    if len(f)<=target: return v,f
    o=mesh('thin',v,[tuple(map(int,q)) for q in f],None); m=o.modifiers.new('d','DECIMATE'); m.ratio=target/len(f); dg=bpy.context.evaluated_depsgraph_get(); e=o.evaluated_get(dg); me=e.to_mesh(); me.calc_loop_triangles(); a=np.array([q.co[:] for q in me.vertices],np.float32); b=np.array([q.vertices[:] for q in me.loop_triangles],np.int32); e.to_mesh_clear(); bpy.data.objects.remove(o); return a,b
def shrink(name,L,scale=1.):
    reset(); import fur; fur._tree=None; arm,parts,col=person(name,L); L.get('dress_up') and globals()[L['dress_up']](parts); out=[]; hair=[]; hid=None
    budget=dict(body=4600,head=2500,hand=420,hat=1500,mantle=700,apron=260,petticoat=500,teeth=120,gem=60,lash=30,lid=90,low=60,eye=260)
    for o in parts:
        if o.type!='MESH': hair.append(o); continue
        nm=o.name.split('.')[0]; tag=next((t for t in budget if nm.endswith(t) or nm.startswith(t)),'hat')
        if tag=='lid' and 'lid_' not in nm: tag='lid'
        v,n,f,W,c,k,ir,wet=evald(o,arm); a,b=thin(v,f,int(budget[tag]*scale)); 
        if len(a)==0: continue
        i,nn_=near(v,n,a,b); kd=np.full(len(a),1.)
        if tag in('head','hand','lid','low','lash'): kd[:]=0
        elif tag=='teeth': kd[:]=3.5; c=np.tile(np.array(lin('#cdbd92'),np.float32),(len(v),1))
        elif tag=='gem': kd[:]=5; c=np.tile(np.array([.35,.004,.012],np.float32),(len(v),1))
        elif tag=='eye':
            kd[:]=5; z=ir[i]; ic=np.array(lin(L.get('iris','#4a3520'))); cc=np.where((z<.30)[:,None],[.004,.004,.004],np.where((z<.62)[:,None],ic*1.4,[.62,.55,.47])); cc=cc*(0 if L.get('holes') else 1)+.0005; 
        else: kk=k[i]; kd=np.where(kk>5,6,np.where(kk>.8,3,np.where(kk>.3,2,1))).astype(float)
        C=cc if tag=='eye' else c[i]
        out.append(dict(v=a,n=nn_,f=b,W=[W[j] for j in i],c=C,k=kd,wet=wet[i],tag=tag))
    # hair becomes solid shapes
    by={}
    for o in hair: by.setdefault(o.name.split('.')[0].split()[-1],[]).append(o)
    base=np.array(lin(L['hair']))
    for k,os_ in by.items():
        if k=='brows': v,f=strandclay(os_,.0036,.0016,.5); t=300; col_=np.array(lin(L.get('browc',L['hair'])))
        elif k=='ermine': continue
        else: long=L.get('style')=='long'; v,f=strandclay(os_,.0098,.0042,1.); t=1200 if k=='hair' else 900; col_=base
        v,f=np.asarray(v,np.float32),f; o=mesh('h',v,[tuple(map(int,q)) for q in f],None); n=np.empty(len(v)*3,np.float32); o.data.vertices.foreach_get('normal',n); n=n.reshape(-1,3); a,b=thin(v,f,t); i,nn_=near(v,n,a,b); hd=[p for p in out if p['tag']=='head'][0]; j=cKDTree(hd['v']).query(a)[1]
        c=col_[None]*(.75+.5*noise(a,34,3)[:,None]*1.+.0); W=[hd['W'][q] for q in j] if k!='hair' else [{'Head':1.} if p[2]>1.60 else {'Head':.45,'neck_01':.25,'spine_03':.3} for p in a]
        out.append(dict(v=a,n=nn_,f=b,W=W,c=np.clip(c,0,1),k=np.full(len(a),4.),wet=np.zeros(len(a)),tag=k))
    V=np.concatenate([p['v'] for p in out]); N=np.concatenate([p['n'] for p in out]); C=np.concatenate([p['c'] for p in out]); KD=np.concatenate([p['k'] for p in out]); WT=np.concatenate([p['wet'] for p in out]); W=sum([p['W'] for p in out],[]); off=0; F_=[]
    for p in out: F_.append(p['f']+off); off+=len(p['v'])
    F_=np.concatenate(F_)
    # which cloth is which, so the game can re-dye it
    d0=np.array(lin(L['cloth'])); d1=np.array(lin(L['trim'])); cl=KD==1; r=lambda d:np.linalg.norm(C/np.maximum(C.sum(1,keepdims=True),1e-5)-d/d.sum(),axis=1)+.15*np.abs(C.sum(1)/d.sum()-1); dye=np.where(cl&(r(d0)<np.minimum(.22,r(d1))),1,np.where(cl&(r(d1)<.22),2,0))
    # shade the creases
    tree=BVHTree.FromPolygons([tuple(map(float,q)) for q in V],[tuple(map(int,q)) for q in F_]); rn=np.random.default_rng(1); R_=rn.normal(size=(40,3)); R_/=np.linalg.norm(R_,axis=1,keepdims=True); ao=np.zeros(len(V))
    for i in range(len(V)):
        n=N[i]; h=0; o=Vector(V[i]+n*.006)
        for d in R_:
            d=d+n*1.02; l=np.linalg.norm(d); hit=tree.ray_cast(o,Vector(d/l),.22); h+=0 if hit[0] is None else 1-hit[3]/.22
        ao[i]=1-h/len(R_)
    J=[]; I=np.zeros((len(V),4),np.int32); WW=np.zeros((len(V),4),np.float32)
    for i,w in enumerate(W):
        q=sorted(w.items(),key=lambda z:-z[1])[:4]; s=sum(z[1] for z in q) or 1
        if not q: q=[('Head',1.)]; s=1
        for j,(b,x) in enumerate(q):
            if b not in J: J.append(b)
            I[i,j]=J.index(b); WW[i,j]=x/s
    piv={b.name:list(b.head_local) for b in arm.data.bones if b.name in J}
    os.makedirs('/tmp/w/film/cache/game',exist_ok=True); np.savez_compressed(f'/tmp/w/film/cache/game/{name}.npz',v=V,n=N,f=F_,c=C,k=KD,wet=WT,dye=dye,ao=ao,I=I,W=WW,J=np.array(J),piv=np.array([piv[j] for j in J]))
    print('GAME',name,len(V),len(F_),{p['tag']:len(p['f']) for p in out},flush=True)
Y=SK
GAME={**{k:LOOKS[k] for k in('farmer','goodwife','baker','smith','widow')},
 'lass':dict(cloth='#3f5a73',trim='#d8cdb2',hose='#3a3028',skin=Y[1],hair='#6b4423',hat='none',dress=1,style='long',face=dict(jaw=.86,chin=.85,brow=.55,lips=1.3,nose=.75,eye=1.15,plump=1),thinbrow=1,lash=1.2,makeup=.2,ruddy=.8,seed=23,iris='#5a4326'),
 'gaffer':dict(cloth='#4f5e58',trim='#a89a7c',hose='#463a2e',skin=Y[4],hair='#c9c2b2',hat='none',beard=.12,style='tonsure',face=dict(nose=1.6,hook=.6,ears=1.4,age=1,brow=1.2),ruddy=1.1,browlen=1.6,hem=.6,seed=25),
 'matron':dict(cloth='#6a4666',trim='#e2d6ba',hose='#3a3028',skin=Y[3],hair='#1f1a17',hat='cap',hatc='#d8cdb2',dress=1,belly=1,apron=1,style='bun',face=dict(fat=.8,jaw=.95,nosew=1.3,lips=1.35,brow=.6,cheek=1.2),ruddy=.5,seed=27),
 'elder':dict(cloth='#54264a',trim='#c79a3a',hose='#222222',skin=Y[4],hair='#d8d4c8',hat='hood',robe=1,beard=.19,style='short',browlen=1.7,face=dict(nose=1.45,hook=.6,age=1,cheek=1.3,brow=1.1),seed=31,iris='#58707c'),
 'monk':dict(cloth='#4d3a28',trim='#b9a97e',hose='#222222',skin=Y[0],hair='#6b4423',hat='none',robe=1,belly=1,style='tonsure',face=dict(fat=1,jaw=1.12,nose=1.05,nosew=1.4,ears=1.2),ruddy=1.5,stubble=.5,seed=33),
 'constable':dict(cloth='#2f4668',trim='#c79a3a',hose='#2a2622',skin=Y[3],hair='#1f1a17',hat='cap',hatc='#2f4668',style='bun',face=dict(jaw=.95,chin=1.05,brow=.8,lips=1.25,nose=.95,cheek=1.2),thinbrow=.6,lash=1,ruddy=.3,hem=.64,seed=35),
 'flower':dict(cloth='#3d4a2a',trim='#c79a3a',hose='#222222',skin=Y[0],hair='#e8e4da',hat='hood',robe=1,style='long',face=dict(jaw=.85,nose=1.3,age=1,cheek=1.3,lips=.8,eye=1.05),seed=37,iris='#3f6a3a'),
 'gord':dict(cloth='#c9a13a',trim='#e8dcc0',hose='#5b4a38',skin=Y[0],hair='#8a3b1c',hat='kerchief',hatc='#e8dcc0',belly=1,apron=1,beard=.07,face=dict(fat=.9,jaw=1.15,nose=1.3,nosew=1.4,cheek=1.3),ruddy=1.5,seed=39),
 'porter':dict(cloth='#5a5e68',trim='#a07a2c',hose='#3a3028',skin=Y[1],hair='#8d8a84',hat='cap',hatc='#5a5e68',beard=.08,face=dict(jaw=1.1,nose=1.4,brow=1.3,age=.8),ruddy=1,seed=41),
 'cook':dict(cloth='#d8cdb2',trim='#e8e2d0',hose='#4a4034',skin=Y[2],hair='#1f1a17',hat='chef',belly=1,apron=1,beard=.04,face=dict(fat=1,jaw=1.15,nosew=1.4,lips=1.3),ruddy=.7,seed=43),
 'king':dict(LOOKS['king'],cloth='#7a1430',trim='#d6a02c',beard=.15),
 'mal':dict(cloth='#121218',trim='#3a3a48',hose='#0c0c10',skin='#15151b',hair='#0a0a0e',hat='helm',robe=1,style='bald',seed=45),
 'piper':dict(cloth='#6e1a22',trim='#8a6a1c',hose='#1a1014',skin='#c9bda2',hair='#0c0a0c',hat='piper',robe=1,style='long',face=dict(nose=.55,nosew=.7,jaw=.78,chin=.8,cheek=1.5,lips=.45,eye=1.5,ears=.6,long=1.12),iris='#000000',ruddy=0,browlen=.1,seed=51,dress_up='patchwork',holes=1),
 'barry':dict(cloth='#a0623a',trim='#4a2f1c',hose='#4a3a2c',skin=Y[2],hair='#1f1a17',hat='cap',hatc='#4a2f1c',apron=1,beard=.05,face=dict(jaw=1.15,nose=1.15,nosew=1.2,brow=1.2,ears=1.2),ruddy=.8,seed=47)}
if __name__=='__main__':
    for n in(sys.argv[1:] or GAME): t=__import__('time').time(); shrink(n,GAME[n]); print(round(__import__('time').time()-t,1),flush=True)
    import json; json.dump({k:dict(cloth=v['cloth'],trim=v['trim'],skin=v['skin'],hair=v['hair']) for k,v in GAME.items()},open('/tmp/w/film/cache/game/base.json','w'))
