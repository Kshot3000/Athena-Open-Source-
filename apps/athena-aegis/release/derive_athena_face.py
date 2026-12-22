"""Athena's own face as light, for ui/athena-head.mjs.

Takes her face from her painting (ui/assets/goddess/athena-launch.webp), draws
it four times finer, removes the cracks and patches of marble from her skin,
and writes what a hologram needs: how bright each point is, which way it faces
and how far forward it stands.

    pip install numpy opencv-python-headless onnxruntime pillow
    python release/derive_athena_face.py <realesrgan-x4plus.onnx> <depth-anything-v2-small.onnx>

Real-ESRGAN x4plus (BSD-3-Clause, https://github.com/xinntao/Real-ESRGAN) and
Depth Anything V2 Small (Apache-2.0,
https://github.com/DepthAnything/Depth-Anything-V2) run here only; neither
ships with the app. Out, in ui/assets/goddess/:
  athena-face-light.webp  red brightness, green strands of light, blue gold
  athena-face-form.webp   red and green: which way the surface faces
  athena-face-parts.webp  red where she is, green her skin, blue her open eyes
  athena-face-depth.webp  how far forward, on its own so nothing bleeds into it
"""
import os
import sys

import cv2
import numpy as np
import onnxruntime as ort
from PIL import Image

ART = os.path.join(os.path.dirname(__file__), "..", "ui", "assets", "goddess", "")
FINER, DEPTH = (ort.InferenceSession(path) for path in sys.argv[1:3])


def finer(box, name):
    """A part of a painting, four times finer, on her night blue."""
    art = Image.open(ART + name).convert("RGBA")
    ground = Image.new("RGBA", art.size, (6, 20, 34, 255))
    ground.alpha_composite(art)
    a = np.asarray(ground.convert("RGB").crop(box), np.float32) / 255
    h, w, _ = a.shape
    tile, rim = 128, 12
    step = tile - 2 * rim
    wide = np.pad(a, ((rim, tile), (rim, tile), (0, 0)), mode="reflect")
    out = np.zeros((h * 4, w * 4, 3), np.float32)
    for y in range(0, h, step):
        for x in range(0, w, step):
            part = wide[y:y + tile, x:x + tile].transpose(2, 0, 1)[None]
            drawn = FINER.run(None, {FINER.get_inputs()[0].name: part})[0][0].transpose(1, 2, 0)[rim * 4:-rim * 4, rim * 4:-rim * 4]
            hh, ww = min(step, h - y) * 4, min(step, w - x) * 4
            out[y * 4:y * 4 + hh, x * 4:x * 4 + ww] = drawn[:hh, :ww]
    return ((out.clip(0, 1) * 255).round() / 255)[:, :, ::-1].astype(np.float32)


def far_near(picture, size=770):
    a = cv2.resize(picture[:, :, ::-1], (size, size), interpolation=cv2.INTER_AREA)
    a = ((a - [.485, .456, .406]) / [.229, .224, .225]).astype(np.float32).transpose(2, 0, 1)[None]
    d = DEPTH.run(None, {DEPTH.get_inputs()[0].name: a})[0].squeeze()
    return (d - d.min()) / (d.max() - d.min())


G=lambda a,s:cv2.GaussianBlur(a,(0,0),s)
L,A=finer((360,0,680,320),"athena-launch.webp"),finer((130,0,530,700),"athena-hologram-atlas.webp");H,W=L.shape[:2];CLOSE=L.copy()
yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
# --- her eyes from the larger drawing of the same face
def eye(L,ac,lc,s,rx,ry):
    M=np.float32([[s,0,lc[0]-s*ac[0]],[0,s,lc[1]-s*ac[1]]]);w=cv2.warpAffine(A,M,(W,H),flags=cv2.INTER_AREA)
    d=((xx-lc[0])/rx)**2+((yy-lc[1]+2)/ry)**2;m=np.clip((1.25-d)/.6,0,1)[...,None];m=m*m*(3-2*m)
    a=(L*m).sum((0,1))/m.sum();b=(w*m).sum((0,1))/m.sum();return L*(1-m)+np.clip(w*(a/b),0,1)*m
L=eye(L,(558,1558),(524,611),.445,62,30);L=eye(L,(992,1556),(718,611),.445,62,30)
face=np.zeros((H,W),np.uint8);P=[(620,392),(560,425),(505,465),(468,520),(436,580),(422,620),(414,700),(424,760),(446,830),(476,884),(530,920),(590,932),(620,935),(660,930),(710,910),(772,872),(804,820),(819,740),(825,650),(818,590),(790,540),(760,490),(700,440),(660,415)]
cv2.fillPoly(face,[np.array(P)],255);face=face>0
B,Gc,R=L[...,0],L[...,1],L[...,2];lum=.3*R+.55*Gc+.15*B
cy=np.clip((B-R-.03)/.12,0,1)
keep=np.zeros((H,W),bool)
for cx,cyy,rx,ry in [(526,605,64,36),(718,605,64,36),(622,808,74,38),(622,722,50,32)]:keep|=((xx-cx)/rx)**2+((yy-cyy)/ry)**2<1
# lines: warm or cool against the skin around them, and thin bright or dark streaks
warm=R-B;loc=warm-cv2.medianBlur((warm.clip(-1,1)*127+128).astype(np.uint8),61).astype(np.float32)/127+128/127
hp=np.abs(lum-cv2.medianBlur((lum*255).astype(np.uint8),21).astype(np.float32)/255)
brow=(((xx-553)/52)**2+((yy-570)/20)**2<1)|(((xx-690)/52)**2+((yy-570)/20)**2<1)
bad=face&~keep&(((np.abs(loc)>.045)&~brow)|(cy>.12)|((hp>.035)&~brow))
bad=cv2.dilate(bad.astype(np.uint8),np.ones((9,9)));bad[~face]=0;bad[keep]=0
extra=[[(645,555),(668,548),(676,572),(655,585)],[(455,585),(500,555),(512,566),(460,592)],[(735,510),(760,510),(800,565),(790,592),(735,565)],[(590,585),(640,500),(700,480),(720,500),(620,585)]]
for e in extra:cv2.fillPoly(bad,[np.array(e)],1)
l8=(lum*255).clip(0,255).astype(np.uint8);l8=np.where(face,l8,0).astype(np.uint8)
hole=bad
# ---- second pass: fill the sides from good skin only
good=(face&(hole==0)&~keep).astype(np.float32);good=cv2.erode(good,np.ones((5,5)))
fill=np.zeros((H,W),np.float32);have=np.zeros((H,W),np.float32)
for s in (6,14,30,60,120):
    w=G(good,s);v=G(lum*good,s)/np.maximum(w,1e-6);k=np.clip(w*4,0,1)*(1-have);fill+=v*k;have+=k
fill/=np.maximum(have,1e-6)
hw=G((((hole>0)|(~face))&~keep).astype(np.float32),5);hw=np.clip(hw*1.6,0,1);hw[keep]=G(((hole>0)&~keep).astype(np.float32),5)[keep]*.8
calm=G(lum*good,34)/np.maximum(G(good,34),1e-4);far=np.clip(G(good,34)*8,0,1);calm=calm*far+.62*(1-far)
K=np.clip(G(keep.astype(np.float32),8)*1.7-.45,0,1);K[(hole>0)&~keep]*=.55
near=lum*(1-np.clip(G(((hole>0)&~keep).astype(np.float32),2),0,1))+calm*np.clip(G(((hole>0)&~keep).astype(np.float32),2),0,1)
skin=calm*(1-K)+near*K
# her brows in one clean line each, where the painting has them
def brow_line(pts,flip):
    t=np.linspace(0,1,160);a,b,c,e=[np.float32(p) for p in pts];q=((1-t)**3)[:,None]*a+(3*t*(1-t)**2)[:,None]*b+(3*t*t*(1-t))[:,None]*c+(t**3)[:,None]*e
    m=np.zeros((H,W),np.float32);rng=np.random.default_rng(3)
    for (x,y),u in zip(q,t):
        w=8.2*(1-u)**.7*min(1,.7+u*3)+.8;cv2.circle(m,(int(round(x*8)),int(round(y*8))),int(w*8),float(.9-.25*u),-1,cv2.LINE_AA,3)
    m=G(m,4.2);hair=np.zeros((H,W),np.float32)
    for _ in range(150):
        u=rng.random()**.9;i=int(u*159);x,y=q[i];w=6*(1-u)**.55+1;o=rng.uniform(-w,w);an=np.deg2rad(rng.uniform(18,50)*(1-u*.7));l=rng.uniform(9,16)
        p0=(x,y+o);p1=(x+flip*l*np.cos(an),y+o-l*np.sin(an)*(1 if o>-w*.3 else .2));cv2.line(hair,*[(int(p[0]*8),int(p[1]*8)) for p in (p0,p1)],1.,1,cv2.LINE_AA,3)
    return np.clip(m*(.62+.5*G(hair,.8)),0,1)
brows=np.maximum(brow_line([(600,571),(566,557),(512,549),(458,581)],-1),brow_line([(652,571),(686,557),(740,549),(796,581)],1))
skin=skin*(1-.50*brows)
face_in=cv2.erode(face.astype(np.uint8),np.ones((7,7))).astype(np.float32);ff=G(face_in,5)
tone=lum*(1-ff)+skin*ff
# eyes: opening, and the white without the painted iris
def opening(ox,oy,ix,iy,up,lo):
    u=(xx-ox)/(ix-ox)*2-1;line=oy+(iy-oy)*(u+1)/2;k=np.clip(1-np.abs(u)**2.1,0,1)
    return np.clip((yy-(line-up*k))/2+.5,0,1)*np.clip(((line+lo*k)-yy)/2+.5,0,1)*(np.abs(u)<1),u,(yy-(line-up*k))
op=np.zeros((H,W),np.float32)
for e in [(487,609,573,624,23,9),(757,609,671,624,23,9)]:
    m,u,dy=opening(*e);wht=.80-.30*np.abs(u)**2.5-.40*np.exp(-np.clip(dy,0,99)/7)
    # keep the lids, take the iris out
    tone=tone*(1-m)+wht*m;op=np.maximum(op,m)
# lines of light: hair strands, the edge of the jaw, circuits at the temples
hi=lambda s:np.clip(lum-G(lum,s),0,1)
hf=G((~face&(yy<940)).astype(np.float32),3)
lines=np.clip(hi(5)*5.5,0,1)*hf
# depth and facing
d=cv2.resize(far_near(CLOSE),(W,H),interpolation=cv2.INTER_CUBIC).astype(np.float32)
al=np.asarray(Image.open(ART+"athena-launch.webp").getchannel("A").crop((360,0,680,320)).resize((W,H),Image.BICUBIC),np.float32)/255
bg=(np.abs(L-np.array([34,20,6],np.float32)/255).sum(-1));cover=np.clip((G(bg,1)-.12)/.18,0,1)*np.clip(al*1.6-.3,0,1)
det=G(tone,2)-G(tone,16);dd=G(d,2.2)
gx=cv2.Sobel(dd,cv2.CV_32F,1,0,ksize=5)/128;gy=cv2.Sobel(dd,cv2.CV_32F,0,1,ksize=5)/128
hx=cv2.Sobel(det,cv2.CV_32F,1,0,ksize=5)/128;hy=cv2.Sobel(det,cv2.CV_32F,0,1,ksize=5)/128
k=300.;hk=10*(1-.6*ff);nx=-(gx*k+hx*hk);ny=gy*k+hy*hk;nz=1/np.sqrt(1+nx*nx+ny*ny);nx*=nz;ny*=nz
metal=np.clip((R-B-.08)/.22,0,1);metal=G(cv2.morphologyEx(metal,cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(17,17))),1.2)*(1-ff);metal*=np.where((yy>640)&(xx>300)&(xx<900),0,1)
out=ART
S=lambda ch,n,name,q:Image.fromarray((np.stack([cv2.resize(c.astype(np.float32),(n,n),interpolation=cv2.INTER_AREA) for c in ch],-1).clip(0,1)*255).round().astype(np.uint8)).save(out+name,quality=q,method=6)
S([tone,lines,metal],1280,"athena-face-light.webp",93)
dm=np.where(cover>.4,d,np.nan);v=np.nan_to_num(dm);w=(cover>.4).astype(np.float32)
v[(xx<250)&(yy>760)]=0;w[(xx<250)&(yy>760)]=0
dm=G(v*w,17)/np.maximum(G(w,17),1e-3);wide=G(v*w,60)/np.maximum(G(w,60),1e-3);dm=np.where(G(w,17)>.05,dm,wide)
mw=np.clip(G((metal>.25).astype(np.float32),14)*3,0,1);dm=dm*(1-mw)+(G(dm,45))*mw
S([nx*.5+.5,ny*.5+.5,nx*0+.5],640,"athena-face-form.webp",95)
Image.fromarray((cv2.resize(G(dm.astype(np.float32),6),(320,320),interpolation=cv2.INTER_AREA).clip(0,1)*255).round().astype(np.uint8)).save(out+"athena-face-depth.webp",quality=96,method=6)
S([cover,ff,op],1280,"athena-face-parts.webp",90)
