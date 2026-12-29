# Samples every CC0 clip on the shared skeleton into plain arrays
import sys; sys.path.insert(0,'/tmp/w/film')
from kitb import *; import pickle
reset(); out={}; names=None
for p in('/home/user/RAT_KINGDOM/public/assets/knight.glb','/tmp/w/art/Characters/Web Characters/models/Blaecwyn.glb'):
    pre=set(bpy.data.objects); ac=set(bpy.data.actions); bpy.ops.import_scene.gltf(filepath=p); A=[o for o in bpy.data.objects if o not in pre and o.type=='ARMATURE'][0]
    for t in A.animation_data.nla_tracks: t.mute=True
    names=[b.name for b in A.data.bones]
    for a in [a for a in bpy.data.actions if a not in ac]:
        k=a.name.split('.')[0]
        if k in out: continue
        A.animation_data.action=a
        if hasattr(A.animation_data,'action_slot') and a.slots: A.animation_data.action_slot=a.slots[0]
        n=int(a.frame_range[1])+1; q=np.zeros((n,len(names),4)); l=np.zeros((n,len(names),3))
        for f in range(n):
            bpy.context.scene.frame_set(f)
            for i,b in enumerate(A.pose.bones):
                q[f,i]=b.rotation_quaternion if b.rotation_mode=='QUATERNION' else b.matrix_basis.to_quaternion(); l[f,i]=b.location
        out[k]=dict(names=list(names),q=q,l=l); print(k,n,np.abs(np.diff(q,axis=0)).sum().round(1))
pickle.dump(out,open('/tmp/w/film/cache/clips.pkl','wb'))
