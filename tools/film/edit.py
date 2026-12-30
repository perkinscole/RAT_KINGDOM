"""Cuts the rendered frames into the movie: edit.py FRAMES_DIR TEASER.mp4 OUT.mp4 [movie.js]
Fills in missing in-between frames, fades between shots, adds captions, the title, a light grade, grain and the teaser's own sound."""
import sys,re,os,subprocess,numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageFilter
import cv2
D,A,O=sys.argv[1:4]; W,H=1280,544; FPS=24; END=92.63; BAR=88 # black bars top and bottom, captions in the lower one
SHOTS=[('ships',3.2,10.44,1.6,.25),('orient',10.44,15.65,.35,.25),('hold',15.65,19.2,.35,.5),('dock',19.2,23.66,.35,.25),('crate',23.66,31.1,.35,.12),('curse',31.1,34.7,.12,.25),('bodies',34.7,40.6,.35,1.6),('eyes',40.6,45.9,.1,.25),('pestilence',46.2,49.58,.5,.25),('feast',49.58,52.25,.35,.0),('chase',52.25,55.7,.0,.15),('fall',55.7,60.66,.35,.6),('rumour',60.66,71,1.2,1.4),('ratking',71,76,.7,.4),('king',76,79.1,.6,.0),('court',79.1,81.8,.0,.25),('quest',81.8,85.5,.35,.25),('banish',85.5,90.3,.35,.7)]
LIFT={'quest':1.3,'rumour':1.08}
js=open(sys.argv[4] if len(sys.argv)>4 else os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../public/src/movie.js')).read()
WORDS=[(float(a),b.replace("\\'","'")) for a,b in re.findall(r"\[([\d.]+), '((?:[^'\\]|\\.)*)'\]",js.split('export const WORDS')[1].split('];')[0])]
F1=ImageFont.truetype('/usr/share/fonts/truetype/freefont/FreeSerif.ttf',34); F2=ImageFont.truetype('/usr/share/fonts/truetype/freefont/FreeSerif.ttf',150)
def have(i): p=f'{D}/{i:05d}.jpg'; return p if os.path.exists(p) else None
cache={}
def load(i):
    if i not in cache:
        if len(cache)>6: cache.pop(next(iter(cache)))
        cache[i]=cv2.imread(have(i)).astype(np.float32)
    return cache[i]
def between(a,b,t):
    """Moves both neighbours along the motion between them and mixes the two"""
    A_,B_=load(a),load(b); ga,gb=[cv2.cvtColor(np.clip(x,0,255).astype(np.uint8),cv2.COLOR_BGR2GRAY) for x in(A_,B_)]; dis=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); f=dis.calc(ga,gb,None); g=dis.calc(gb,ga,None); y,x=np.mgrid[0:H,0:W].astype(np.float32)
    p=cv2.remap(A_,x-f[...,0]*t,y-f[...,1]*t,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); q=cv2.remap(B_,x-g[...,0]*(1-t),y-g[...,1]*(1-t),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); return p*(1-t)+q*t
def frame(shot,i):
    n,s,e,_,_=shot; a0,b0=round(s*24),round(e*24)
    if have(i): return load(i)
    a=next((k for k in range(i,a0-1,-1) if have(k)),None); b=next((k for k in range(i,b0+1) if have(k)),None)
    if a is None and b is None: return np.zeros((H,W,3),np.float32)
    if a is None or b is None: return load(a if b is None else b)
    return between(a,b,(i-a)/(b-a))
def text(img,s,font,y,alpha,fill=(232,224,204)):
    m=Image.new('L',(W,H+2*BAR),0); d=ImageDraw.Draw(m); w=d.textlength(s,font=font); d.text(((W-w)/2,y),s,font=font,fill=255); m=np.asarray(m,np.float32)[...,None]/255*alpha; sh=cv2.GaussianBlur(m[...,0],(0,0),5)[...,None]*1.2; img=img*(1-np.clip(sh,0,1)*.7); return img*(1-m)+np.array(fill[::-1],np.float32)*m
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/max(b-a,1e-6),0,1))
rn=np.random.default_rng(1); grain=[cv2.GaussianBlur(rn.normal(0,1,(H,W)).astype(np.float32),(0,0),.7)[...,None]*3.4 for _ in range(12)]
enc=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s',f'{W}x{H+2*BAR}','-r','24','-i','-','-i',A,'-map','0:v','-map','1:a','-c:v','libx264','-preset','slow','-crf','17','-pix_fmt','yuv420p','-c:a','copy','-t',str(END),'-movflags','+faststart',O],stdin=subprocess.PIPE)
for i in range(round(END*FPS)):
    t=i/FPS; img=np.zeros((H,W,3),np.float32); sh=next((s for s in SHOTS if round(s[1]*24)<=i<round(s[2]*24)),None)
    if sh:
        n,s,e,fi,fo=sh; img=frame(sh,i)
        if n in LIFT: img=255*(1-(1-np.clip(img/255,0,1))**LIFT[n])
        k=(ss(0,fi,t-s) if fi else 1)*(1-ss(e-fo,e,t) if fo else 1); img=img*k+grain[i%12]*k
    out=np.zeros((H+2*BAR,W,3),np.float32); out[BAR:BAR+H]=img
    w=[(a,b) for a,b in WORDS if a<=t]
    if w and w[-1][1]: nxt=next((a for a,b in WORDS if a>t),END); out=text(out,w[-1][1],F1,BAR+H-58,float(ss(0,.18,t-w[-1][0])*(1-ss(nxt-.12,nxt,t))))
    if t>90.4: out=text(out,'Rat Kingdom',F2,(H+2*BAR)/2-95,float(ss(90.45,91,t)*(1-ss(92.2,92.6,t))),(213,203,176))
    enc.stdin.write(np.clip(out,0,255).astype(np.uint8).tobytes())
enc.stdin.close(); enc.wait(); print('wrote',O)
