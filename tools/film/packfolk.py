"""cache/game/*.npz -> public/assets/people.bin + people.json"""
import numpy as np,json,sys,os
sys.path.insert(0,'/tmp/w/film'); D='/tmp/w/film/cache/game/'; out=open(sys.argv[1]+'/people.bin','wb'); js={}
import ast,re
ORDER='farmer goodwife baker smith widow lass gaffer matron elder monk constable flower gord porter cook king mal barry piper'.split()
S=3.2/32767
def lin2s(c): return np.clip(np.where(c<.0031308,c*12.92,1.055*np.maximum(c,1e-9)**(1/2.4)-.055),0,1)
base=json.load(open(D+'base.json'))
for n in ORDER:
    z=np.load(D+n+'.npz'); V=np.ascontiguousarray(z['v'][:,[0,2,1]]*[1,1,-1]); N=np.ascontiguousarray(z['n'][:,[0,2,1]]*[1,1,-1]); m=len(V); at=out.tell()
    a=np.zeros((m,28),np.uint8); a[:,0:6]=np.ascontiguousarray(np.round(V/S).astype('<i2')).view(np.uint8).reshape(m,6); a[:,8:11]=np.round(np.clip(N,-1,1)*127).astype(np.int8).view(np.uint8); a[:,12:15]=np.round(lin2s(z['c'])*255); a[:,15]=np.round(np.clip(z['ao'],0,1)*255); a[:,16]=np.round(z['k']*20); a[:,17]=np.round(np.clip(z['wet'],0,1)*255); a[:,18]=z['dye']*20; a[:,20:24]=z['I']; w=np.round(z['W']*255).astype(int); w[:,0]+=255-w.sum(1); a[:,24:28]=w
    out.write(a.tobytes()); f=z['f'].astype('<u2').tobytes(); out.write(f); out.write(b'\0'*(-out.tell()%4)); P=z['piv'][:,[0,2,1]]*[1,1,-1]
    js[n]=dict(at=at,verts=m,tris=len(z['f']),bones=[str(q) for q in z['J']],pivots=[[round(float(t),5) for t in p] for p in P],**base[n])
json.dump(js,open(sys.argv[1]+'/people.json','w'),separators=(',',':')); print(out.tell(),sum(v['tris'] for v in js.values()))
