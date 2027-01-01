"""Turn the renders into the pictures ui/night.mjs loads: python release/olympus/pack.py <renders> <folder> [quality]"""
import os, sys
os.environ["OPENCV_IO_ENABLE_OPENEXR"]="1"
import bpy, numpy as np
from PIL import Image
from scipy.ndimage import binary_fill_holes, gaussian_filter
src,out=sys.argv[1:3]; q=int(sys.argv[3]) if len(sys.argv)>3 else 82
def g(name):
    i=bpy.data.images.load(os.path.abspath(f"{src}/{name}.exr")); w,h=i.size; a=np.empty(w*h*4,np.float32); i.pixels.foreach_get(a); return a.reshape(h,w,4)[::-1].copy()
def straight(a):
    rgb,al=a[...,:3],a[...,3:]; k=np.clip(al,0,1); c=rgb.copy()
    for s in(1.2,4,14,50):   # its own colours go on past its edge, so no dark line stands round it
        w=gaussian_filter(k[...,0],s)[...,None]; b=np.stack([gaussian_filter(rgb[...,i],s) for i in range(3)],-1)/np.maximum(w,1e-4)
        if s==1.2: c=np.where(k>.02,rgb/np.maximum(k,.02),0); have=(k>.5).astype(np.float32)
        c=np.where(have>0,c,np.where(w>.02,b,c)); have=np.maximum(have,(w>.02).astype(np.float32))
    return c,k
code=lambda v:(np.sqrt(np.clip(v,0,1))*255+.5).astype(np.uint8)
def save(name,a,gain):   # square roots of light, which night.mjs takes back
    c,k=straight(a); im=Image.fromarray(np.dstack([code(c*gain),(k[...,0]*255+.5).astype(np.uint8)])); im.save(f"{out}/{name}.webp",quality=q,method=6,exact=True,alpha_quality=90); print(name,im.size)
save("olympus-sea",g("sea-moon"),.55)
m=g("crag-moon"); save("olympus-crag",m,2.2); f=g("far-moon"); save("olympus-far",f,2.6); r=g("rock-moon"); rf=g("rock-fire"); r[...,:3]+=rf[...,:3]*.10; save("olympus-rock",r,2.4)
lum=lambda a:a[...,:3]@np.array([.3,.5,.2],np.float32)
h,w=m.shape[:2]; W,H=int(w*.6)//2*2,int(h*.6)//2*2
def small(v): return np.asarray(Image.fromarray(v.astype(np.float32)).resize((W,H),Image.LANCZOS))
def spread(v,k):   # height and distance go on past the edge of the rock
    v=np.where(k>.5,v/np.maximum(k,.5),0); o=v.copy(); have=k>.5
    for s in(2,8,30,120):
        wt=gaussian_filter((k>.5).astype(np.float32),s); b=gaussian_filter(np.where(k>.5,v,0),s)/np.maximum(wt,1e-4); o=np.where(have,o,np.where(wt>.01,b,o)); have=have|(wt>.01)
    return o
hh,dd,wat=g("crag-height"),g("crag-dist"),g("crag-fall"); fire,orb=lum(g("crag-fire")),lum(g("crag-orb")); bed=small(wat[...,3]).clip(0,1)
bed=np.maximum(bed,gaussian_filter((binary_fill_holes(bed>.4)&(bed<.6)).astype(np.float32),1.))   # it runs over the stones in its way
byte=lambda v:(np.clip(v,0,1)*255+.5).astype(np.uint8)
# above: what fire lights, what the orb lights, where water falls, the spray round it. Below: height, distance, how far across the water, how far down
cells=[code(small(fire)*.35),code(small(orb)*.30),byte(bed),byte(gaussian_filter(bed,H*.012)*.6+gaussian_filter(bed,H*.035)*.8),
       *(byte(small(spread(a[...,n],a[...,3]))) for a,n in((hh,0),(dd,0),(wat,0),(wat,1)))]
Image.fromarray(np.vstack([np.hstack(cells[:4]),np.hstack(cells[4:])])).save(f"{out}/olympus-lights.webp",quality=max(q,88),method=6); print(W*4,H*2)
