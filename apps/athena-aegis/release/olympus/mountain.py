"""OLYMPUS-3D-1: the mountain of the gods behind Athena's home screen, built here from nothing but this code.

    pip install bpy scipy pillow          (bpy is Blender; made with 5.3, Python 3.13; a build tool, not shipped)
    python release/olympus/mountain.py --passes crag:moon,crag:fire,crag:orb,crag:height,crag:dist,crag:fall,rock:moon,rock:fire --size 1800 --spp 40 --fine 1 --out work
    python release/olympus/mountain.py --passes far:moon --size 1440 --spp 48 --fine 1 --out work
    python release/olympus/clouds.py --size 900 --spp 12 --dens .25 --out work
    python release/olympus/pack.py work ui/assets/olympus
    node release/olympus/still.mjs work   (then the two PNGs to WebP, see there)

Three layers: the crag with the great temple, its waterfall and lower halls; a second rock with a round temple; the far
mountains. Each is rendered once for every light (moon, fire, orb, water), so that ui/night.mjs can move the lights
separately, and once for its height and its distance. About half an hour on four cores. For a quick look: --size 480 --spp 12 --fine .5.
"""
import argparse, math, random, sys, time
import bpy, numpy as np
from mathutils import Vector, Matrix
ap=argparse.ArgumentParser(); ap.add_argument("--passes",default="moon"); ap.add_argument("--size",type=int,default=960); ap.add_argument("--spp",type=int,default=24)
ap.add_argument("--out",default="work"); ap.add_argument("--fine",type=float,default=.5); 
A=ap.parse_args(); T0=time.time(); log=lambda *a:print(f"[{time.time()-T0:.0f}s]",*a,flush=True)
random.seed(7); rng=np.random.default_rng(7)
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene

# ---------- noise ----------
def _h(i,j,k):
    n=(i*374761393+j*668265263+k*2147483647)&0xffffffff; n=((n^(n>>13))*1274126177)&0xffffffff; return ((n^(n>>16))&0xffff)/65535.
def noise(p):
    i=np.floor(p).astype(np.int64); f=(p-i).astype(np.float32); u=f*f*f*(f*(f*6-15)+10); x,y,z=i[...,0],i[...,1],i[...,2]; a,b,c=u[...,0],u[...,1],u[...,2]
    def l(s,t,w): return s+(t-s)*w
    v=l(l(l(_h(x,y,z),_h(x+1,y,z),a),l(_h(x,y+1,z),_h(x+1,y+1,z),a),b),l(l(_h(x,y,z+1),_h(x+1,y,z+1),a),l(_h(x,y+1,z+1),_h(x+1,y+1,z+1),a),b),c)
    return v*2-1
def fbm(p,o=5,g=.5):
    s=0;a=1;t=0
    for k in range(o): s=s+a*noise(p*2.03**k+k*17.3); t+=a; a*=g
    return s/t
def ridge(p,o=4,g=.5):
    s=0;a=1;t=0
    for k in range(o): s=s+a*(1-np.abs(noise(p*2.07**k+k*9.1)))**2; t+=a; a*=g
    return s/t
def mesh(name,v,f,mat,smooth=True,uv=None):
    m=bpy.data.meshes.new(name); v=np.asarray(v,np.float32).reshape(-1,3); f=np.asarray(f,np.int32)
    m.vertices.add(len(v)); m.vertices.foreach_set("co",v.ravel()); n=f.shape[1]
    m.loops.add(f.size); m.loops.foreach_set("vertex_index",f.ravel()); m.polygons.add(len(f)); m.polygons.foreach_set("loop_start",np.arange(0,f.size,n,dtype=np.int32))
    if uv is not None: l=m.uv_layers.new(name="uv"); l.data.foreach_set("uv",np.asarray(uv,np.float32)[f.ravel()].ravel())
    m.update(calc_edges=True); m.validate()
    if smooth: m.polygons.foreach_set("use_smooth",np.ones(len(f),bool))
    m.materials.append(mat); o=bpy.data.objects.new(name,m); S.collection.objects.link(o); return o
def grid(h,w,wrap=False):
    i=np.arange(h*w).reshape(h,w); a=i[:-1,:-1];b=i[:-1,1:];c=i[1:,1:];d=i[1:,:-1]; return np.stack([a,d,c,b],-1).reshape(-1,4)

# ---------- materials ----------
class M:
    def __init__(s,name):
        s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.t.nodes.clear(); s.out=s.n("ShaderNodeOutputMaterial")
    def n(s,kind,**k):
        x=s.t.nodes.new(kind)
        for a,b in k.items():
            if a.startswith("_"): x.inputs[a[1:].replace("_"," ")].default_value=b
            else: setattr(x,a,b)
        return x
    def l(s,a,b): s.t.links.new(a,b)
    def ramp(s,src,*stops):
        r=s.n("ShaderNodeValToRGB"); e=r.color_ramp.elements
        while len(e)>1: e.remove(e[-1])
        e[0].position,e[0].color=stops[0][0],(*stops[0][1],1)
        for p,c in stops[1:]: q=e.new(p); q.color=(*c,1)
        s.l(src,r.inputs[0]); return r.outputs[0]
def rock(name,tone=(1,1,1),moss=.8,scale=1.):
    q=M(name); geo=q.n("ShaderNodeNewGeometry"); pos=geo.outputs["Position"]
    st=q.n("ShaderNodeMapping"); st.inputs["Scale"].default_value=(.10*scale,.10*scale,.035*scale); q.l(pos,st.inputs[0])
    a=q.n("ShaderNodeTexNoise",_Scale=1.,_Detail=9.,_Roughness=.62); q.l(st.outputs[0],a.inputs["Vector"])
    big=q.n("ShaderNodeTexNoise",_Scale=.045*scale,_Detail=4.); q.l(pos,big.inputs["Vector"])
    col=q.ramp(a.outputs[0],(.30,tuple(.030*t for t in tone)),(.46,(.15*tone[0],.145*tone[1],.14*tone[2])),(.60,(.30*tone[0],.285*tone[1],.26*tone[2])),(.75,(.44*tone[0],.42*tone[1],.38*tone[2])))
    # strata
    sep=q.n("ShaderNodeSeparateXYZ"); q.l(pos,sep.inputs[0])
    fine=q.n("ShaderNodeTexNoise",_Scale=.9*scale,_Detail=8.,_Roughness=.68); q.l(pos,fine.inputs["Vector"])
    # moss where it is flat
    nz=q.n("ShaderNodeSeparateXYZ"); q.l(geo.outputs["Normal"],nz.inputs[0])
    add=q.n("ShaderNodeMath",operation="MULTIPLY_ADD"); q.l(big.outputs[0],add.inputs[0]); add.inputs[1].default_value=.9; q.l(nz.outputs[2],add.inputs[2])
    mask=q.ramp(add.outputs[0],(.90,(0,0,0)),(1.10,(1,1,1))); lim=q.n("ShaderNodeMath",operation="MULTIPLY"); q.l(mask,lim.inputs[0]); lim.inputs[1].default_value=moss
    green=q.ramp(fine.outputs[0],(.3,(.012,.022,.010)),(.6,(.045,.070,.022)),(.8,(.10,.12,.04)))
    mix=q.n("ShaderNodeMix",data_type="RGBA"); q.l(lim.outputs[0],mix.inputs[0]); q.l(col,mix.inputs[6]); q.l(green,mix.inputs[7])
    b=q.n("ShaderNodeBsdfPrincipled",_Roughness=.88); q.l(mix.outputs[2],b.inputs["Base Color"])
    bump=q.n("ShaderNodeBump",_Strength=.9,_Distance=.8/scale); q.l(fine.outputs[0],bump.inputs["Height"]); 
    b2=q.n("ShaderNodeBump",_Strength=.8,_Distance=2.2/scale); q.l(a.outputs[0],b2.inputs["Height"]); q.l(b2.outputs[0],bump.inputs["Normal"]); q.l(bump.outputs[0],b.inputs["Normal"])
    q.l(b.outputs[0],q.out.inputs[0]); return q.m
def marble():
    q=M("marble"); geo=q.n("ShaderNodeNewGeometry"); pos=geo.outputs["Position"]
    st=q.n("ShaderNodeMapping"); st.inputs["Scale"].default_value=(.8,.8,.16); q.l(pos,st.inputs[0])
    a=q.n("ShaderNodeTexNoise",_Scale=1.,_Detail=7.,_Roughness=.6); q.l(st.outputs[0],a.inputs["Vector"])
    f=q.n("ShaderNodeTexNoise",_Scale=5.,_Detail=6.,_Roughness=.7); q.l(pos,f.inputs["Vector"])
    c=q.ramp(a.outputs[0],(.30,(.36,.33,.29)),(.50,(.66,.63,.58)),(.68,(.82,.80,.76)))
    b=q.n("ShaderNodeBsdfPrincipled",_Roughness=.62); q.l(c,b.inputs["Base Color"])
    bump=q.n("ShaderNodeBump",_Strength=.35,_Distance=.06); q.l(f.outputs[0],bump.inputs["Height"]); q.l(bump.outputs[0],b.inputs["Normal"])
    q.l(b.outputs[0],q.out.inputs[0]); return q.m
def plain(name,c,rough=.8,metal=0.):
    q=M(name); b=q.n("ShaderNodeBsdfPrincipled",_Roughness=rough,_Metallic=metal); b.inputs["Base Color"].default_value=(*c,1); q.l(b.outputs[0],q.out.inputs[0]); return q.m
def leafy(name,a,c):
    q=M(name); o=q.n("ShaderNodeObjectInfo"); r=q.ramp(o.outputs["Random"],(0,a),(1,c)); b=q.n("ShaderNodeBsdfPrincipled",_Roughness=.7); q.l(r,b.inputs["Base Color"])
    t=q.n("ShaderNodeBsdfTranslucent"); q.l(r,t.inputs[0]); m=q.n("ShaderNodeMixShader"); m.inputs[0].default_value=.25; q.l(b.outputs[0],m.inputs[1]); q.l(t.outputs[0],m.inputs[2]); q.l(m.outputs[0],q.out.inputs[0]); return q.m
def glow(name,c,power):
    q=M(name); e=q.n("ShaderNodeEmission"); e.inputs[0].default_value=(*c,1); e.inputs[1].default_value=power; q.l(e.outputs[0],q.out.inputs[0]); return q.m
MARBLE=marble(); ROCK=rock("rock",(.98,1.,1.06),.7); FAR=rock("far",(.62,.70,.80),0,.02)
def snow(m):
    t=m.node_tree; b=[n for n in t.nodes if n.type=="BSDF_PRINCIPLED"][0]; old=b.inputs["Base Color"].links[0].from_socket; g=t.nodes.new("ShaderNodeNewGeometry"); s=t.nodes.new("ShaderNodeSeparateXYZ"); t.links.new(g.outputs["Normal"],s.inputs[0]); p=t.nodes.new("ShaderNodeSeparateXYZ"); t.links.new(g.outputs["Position"],p.inputs[0])
    n=t.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value=.006; n.inputs["Detail"].default_value=9; t.links.new(g.outputs["Position"],n.inputs["Vector"])
    a=t.nodes.new("ShaderNodeMath"); a.operation="MULTIPLY_ADD"; t.links.new(n.outputs[0],a.inputs[0]); a.inputs[1].default_value=.55; t.links.new(s.outputs[2],a.inputs[2])
    h=t.nodes.new("ShaderNodeMath"); h.operation="MULTIPLY_ADD"; t.links.new(p.outputs[2],h.inputs[0]); h.inputs[1].default_value=.00028; t.links.new(a.outputs[0],h.inputs[2])
    r=t.nodes.new("ShaderNodeValToRGB"); r.color_ramp.elements[0].position=.90; r.color_ramp.elements[1].position=1.04; t.links.new(h.outputs[0],r.inputs[0]); x=t.nodes.new("ShaderNodeMix"); x.data_type="RGBA"; t.links.new(r.outputs[0],x.inputs[0]); t.links.new(old,x.inputs[6]); x.inputs[7].default_value=(.80,.86,.94,1); t.links.new(x.outputs[2],b.inputs["Base Color"])
snow(FAR); PAVE=plain("pave",(.42,.40,.37),.8); GOLD=plain("gold",(.95,.66,.24),.28,1.); ROOF=plain("roof",(.46,.42,.38),.7)
CYP=leafy("cypress",(.010,.026,.012),(.030,.055,.020)); BUSH=leafy("bush",(.022,.040,.014),(.075,.095,.030))

# ---------- crag ----------
def crag(name,center,top,rx,ry,base,profile,seed,mat,fine=1.,arc=(math.pi*.92,math.pi*2.16),rough=1.,square=3.,extra=None):
    """A rock swept round: `profile` maps depth below the top (m) to how far it reaches out."""
    n=int(2200*A.fine*fine); hh=top-base; k=int(1500*A.fine*fine)
    th=np.linspace(arc[0],arc[1],n); cap=int(k*.16); z=np.concatenate([np.full(cap,top),np.linspace(top,base,k-cap)]); inn=np.concatenate([np.linspace(0,1,cap)**.7,np.ones(k-cap)])
    TH,Z=np.meshgrid(th,z); I=np.repeat(inn[:,None],n,1)
    c,s=np.cos(TH),np.sin(TH); R=(np.abs(c/rx)**square+np.abs(s/ry)**square)**(-1/square)
    d=np.interp(top-Z,[p[0] for p in profile],[p[1] for p in profile])
    wob=noise(np.stack([c*2.1+seed,s*2.1,Z*.02],-1))+.8*noise(np.stack([c*6.+seed,s*6.,Z*.01],-1))
    d2=np.interp(np.clip(top-Z+wob*7,0,None),[p[0] for p in profile],[p[1] for p in profile]); d=np.where(top-Z<1,d,d*.25+d2*.75)
    if extra is not None: d=d+extra(TH,top-Z)
    x=(R+d)*c; y=(R+d)*s; q=np.stack([x+seed*31,y,Z],-1).astype(np.float32)
    fade=np.clip((top-Z)/3.,0,1)*rough
    dis=13*(ridge(q*np.array([.022,.022,.012],np.float32),3)-.5)+5.5*(ridge(q*np.array([.07,.07,.022],np.float32),4)-.45)+2.0*(ridge(q*np.array([.22,.22,.10],np.float32),4,.55)-.45)+.55*fbm(q*.9,3)
    crack=ridge(q*np.array([.050,.050,.014],np.float32)+3.3,2); dis-=7.0*np.clip(crack-.70,0,1)/.3*(.55+.45*noise(q*.03)); crack=ridge(q*np.array([.16,.16,.045],np.float32)+1.3,2); dis-=2.2*np.clip(crack-.72,0,1)/.28
    lay=Z*.16+x*.012+1.8*noise(q*.03)+.3*noise(q*.2); saw=(lay-np.floor(lay)); dis+=1.7*(np.where(saw<.86,saw/.86,(1-saw)/.14)-.5)*np.clip(.3+1.2*noise(q*.04+7),0,1)
    r=(R+d)+dis*fade; r=r*I
    lift=np.where(I<1,.35*fbm(np.stack([r*c*.12+seed,r*s*.12,Z*0],-1),4)-.2,0)
    v=np.stack([center[0]+r*c,center[1]+r*s,Z+lift],-1)
    o=mesh(name,v,grid(k,n),mat); return o,v,TH,Z,r

TX,TY,TZ=112.,330.,54.   # the temple's ground
main_profile=[(0,0),(2,.5),(17,3),(20,11),(24,14),(48,18),(52,25),(58,29),(88,40)]
def spur(TH,D):  # a shoulder reaching out to the left, from 16 m down
    a=np.angle(np.exp(1j*(TH-math.pi*1.12))); return np.where(np.cos(TH)<0,-.62*np.clip(-np.cos(TH)*1.6,0,1)*np.interp(D,[p[0] for p in main_profile],[p[1] for p in main_profile]),0)+np.exp(-(np.abs(np.angle(np.exp(1j*(TH-math.pi*1.42))))/.24)**4)*np.interp(D,[0,24,28,85],[0,0,13,17])
crag_o,cv,cTH,cZ,cR=crag("crag",(TX,TY),TZ,47,50,-32,main_profile,1.7,ROCK,extra=spur); log("crag",len(cv.reshape(-1,3)))
low_o,lv,lTH,lZ,lR=crag("low",(98,226),7.5,50,17,-32,[(0,0),(3,1),(12,4),(16,9),(40,16)],5.2,ROCK,.8); log("low")

# ---------- building blocks ----------
def box(x,y,z,w,d,h,mat,bev=.0,parent=None,rot=0):
    v=np.array([[a*w/2,b*d/2,c*h] for c in(0,1) for b in(-1,1) for a in(-1,1)]); f=[[0,2,3,1],[4,5,7,6],[0,1,5,4],[2,6,7,3],[0,4,6,2],[1,3,7,5]]
    o=mesh("box",v,f,mat,False); o.location=(x,y,z); o.rotation_euler[2]=rot
    if bev: m=o.modifiers.new("b","BEVEL"); m.width=bev; m.segments=2
    if parent: o.parent=parent
    return o
def lathe(prof,n,flutes=0,depth=0.):
    prof=np.array(prof); a=np.linspace(0,2*math.pi,n,endpoint=False); v=[]
    for r,z,fl in prof:
        rr=r*np.ones(n)
        if flutes and fl: rr=r-depth*np.abs(np.sin(a*flutes/2))**.7*fl
        v.append(np.stack([rr*np.cos(a),rr*np.sin(a),np.full(n,z)],-1))
    v=np.concatenate(v); f=[]; k=len(prof)
    i=np.arange(k*n).reshape(k,n); aa=i[:-1];bb=np.roll(i,-1,1)[:-1];cc=np.roll(i,-1,1)[1:];dd=i[1:]
    return v,np.stack([aa,bb,cc,dd],-1).reshape(-1,4)
def column_mesh(h,r):
    H=h-.95*r; p=[(r*1.0,0,1)]+[(r*(1-.17*t**1.25),H*t,1) for t in np.linspace(.02,1,14)]+[(r*.86,H+.03,0),(r*.88,H+.06,0),(r*1.05,H+.28*r,0),(r*1.24,H+.50*r,0),(r*1.26,H+.55*r,0)]
    v,f=lathe(p,120,20,r*.085); m=mesh("col",v,f,MARBLE,True); a=box(0,0,H+.55*r,r*2.62,r*2.62,.42*r,MARBLE,.03); a.parent=m; return m,a
def empty(x,y,z,rot=0,scale=1):
    o=bpy.data.objects.new("e",None); o.location=(x,y,z); o.rotation_euler[2]=rot; o.scale=(scale,)*3; S.collection.objects.link(o); return o
def dup(o,parent,x,y,z,rot=0):
    c=bpy.data.objects.new(o.name,o.data); c.location=(x,y,z); c.rotation_euler[2]=rot; c.parent=parent; S.collection.objects.link(c); return c
FIRES=[]   # (world position, strength, radius)
def temple(x,y,z,rot,scale,nx,ny,step=4.2,h=10.,r=.88,cella=True,roof=True,broken=0.):
    """The front looks along -Y before it is turned."""
    P=empty(x,y,z,rot,scale); W=(nx-1)*step; L=(ny-1)*step; m,a=column_mesh(h,r); base=1.8
    for i in range(3): box(0,0,i*.6,W+2*r+3.2-i*1.0,L+2*r+3.2-i*1.0,.6,MARBLE,.04,P)
    at=[(i*step-W/2,j*step-L/2) for i in range(nx) for j in range(ny) if i in(0,nx-1) or j in(0,ny-1)]
    at+=[(i*step-W/2,-L/2+step*1.55) for i in range(1,nx-1)] if cella else []
    for px,py in at:
        if broken and random.random()<broken: continue
        dup(m,P,px,py,base,random.random()*6); dup(a,P,px,py,base+h-.95*r+.55*r)
    bpy.data.objects.remove(a); bpy.data.objects.remove(m)
    t=base+h; e=r*1.0
    def ring(z0,hh,out,bev=.03):
        ww,ll=W+2*out,L+2*out; th=1.9*r
        for s in(-1,1): box(0,s*(ll/2-th/2),z0,ww,th,hh,MARBLE,bev,P); box(s*(ww/2-th/2),0,z0,th,ll-2*th,hh,MARBLE,bev,P)
    if roof or not broken: ring(t,1.25,e); ring(t+1.25,.14,e+.10); ring(t+1.39,1.35,e-.02); ring(t+2.74,.30,e+.55); ring(t+3.04,.22,e+.80)
    # triglyphs
    if not broken:
        n=2*(nx-1); 
        for i in range(n+1):
            for s in(-1,1):
                for q in(-1,0,1): box(i*W/n-W/2+q*.27,s*(L/2+e+.02),t+1.42,.19,.14,1.26,MARBLE,.02,P)
        n=2*(ny-1)
        for i in range(n+1):
            for s in(-1,1):
                for q in(-1,0,1): box(s*(W/2+e+.02),i*L/n-L/2+q*.27,t+1.42,.14,.19,1.26,MARBLE,.02,P)
    if roof:
        R=t+3.26; hw=W/2+e+.8; hl=L/2+e+.8; rise=hw*.27
        def prism(w,l0,l1,h0,z0,mat):
            v=[(-w,l0,z0),(w,l0,z0),(0,l0,z0+h0),(-w,l1,z0),(w,l1,z0),(0,l1,z0+h0)]
            o=mesh("p",v,[[0,1,2]],mat,False); o.parent=P; o2=mesh("p",v,[[3,5,4]],mat,False); o2.parent=P
        for s in(-1,1):
            f0=s*(hl-1.1); prism(hw-.5,f0-.01*s,f0,rise*.94,R,MARBLE)
            # raking cornices
            for q in(-1,1):
                ln=math.hypot(hw,rise); b=box(q*hw/2,s*(hl-.45),R+rise/2-.02,ln+.35,1.1,.42,MARBLE,.03,P); b.rotation_euler=(0,q*math.atan2(rise,hw),0)
            # figures in the gable, as simple standing forms
            for i in np.linspace(-.72,.72,9):
                hh=(1-abs(i))*rise*.80; 
                if hh>.35: fv,ff=lathe([(.05,0,0),(.42,.02,0),(.34,hh*.35,0),(.40,hh*.62,0),(.20,hh*.76,0),(.23,hh*.88,0),(.05,hh,0)],14); o=mesh("fig",fv,ff,MARBLE); o.location=(i*hw,s*(hl-.75),R+.05); o.parent=P
            for px,pz in((0,rise+.35),(-hw,.2),(hw,.2)):
                fv,ff=lathe([(.30,0,0),(.42,.25,0),(.18,.55,0),(.48,1.0,0),(.30,1.45,0),(.05,1.9,0)],16); o=mesh("acr",fv,ff,GOLD); o.location=(px,s*(hl-.4),R+pz); o.parent=P
        # tiles
        n=int(hl*2/.62); 
        for q in(-1,1):
            u=np.linspace(-hl,hl,n*6); w=np.linspace(0,1,26); U,V=np.meshgrid(u,w); ribs=.11*np.abs(np.cos(U*math.pi/.62))**6; stepz=.10*(1-((V*25)%1.0001))
            v=np.stack([q*(hw+.15)*(1-V),U,R-.12+(rise+.42)*V+ribs+stepz*.6],-1); f=grid(26,n*6); f=f if q<0 else f[:,::-1]; o=mesh("tiles",v,f,ROOF,False); o.parent=P
    if cella:
        cw,cl=W-2*step*.95,L-2*step*1.75; hh=h+1.2
        for s in(-1,1): box(s*cw/2,0,base,.9,cl,hh,MARBLE,.04,P)
        box(0,cl/2,base,cw,.9,hh,MARBLE,.04,P)
        for s in(-1,1): box(s*(cw/2-cw*.16),-cl/2,base,cw*.32,.9,hh,MARBLE,.04,P)
        box(0,-cl/2,base+hh*.72,cw*.4,.9,hh*.28,MARBLE,.04,P)
        box(0,0,t+.4,W,L,.5,MARBLE,0,P)
        mat=Matrix.Translation((x,y,z))@Matrix.Rotation(rot,4,"Z")@Matrix.Scale(scale,4)
        for j in range(ny-1):
            for s in(-1,1): FIRES.append((mat@Vector((s*(W/2-step*.5),j*step-L/2+step/2,base+1.5)),1.,scale))
        for i in range(nx-1): FIRES.append((mat@Vector((i*step-W/2+step/2,-L/2+step*.75,base+1.5)),1.25,scale))
        FIRES.append((mat@Vector((0,-cl/2+3,base+3)),6.,scale))
    return P
ROT=math.radians(38)      # front to the right, flank to the left
temple(TX+2,TY-2,TZ+.2,ROT,1.42,6,11); log("temple")
# its platform
box(TX+2,TY-2,TZ-2.2,46,82,2.6,MARBLE,.15,None,ROT)
box(TX+2,TY-2,TZ-.4,49,85,.8,MARBLE,.1,None,ROT)
# ---------- the arcade below, on the right ----------
def arcade(x,y,z,rot,n,span,h,thick,mid=None):
    P=empty(x,y,z,rot); mat=Matrix.Translation((x,y,z))@Matrix.Rotation(rot,4,"Z")
    for i in range(n):
        big=1.35 if i==mid else 1.; cx=(i-(n-1)/2)*span; w=span; r=span*.33; sp=h*.52*big; H=h*big
        a=np.linspace(math.pi,0,40); inner=[(cx-r,0)]+[(cx+r*math.cos(t),sp+r*math.sin(t)) for t in a]+[(cx+r,0)]
        outer=[(cx-w/2,0)]+[(cx-w/2+w*k/39,H) for k in range(40)]+[(cx+w/2,0)]
        # outer goes up the left side, along the top and down the right
        v=[];m_=len(inner)
        for yy in(-thick/2,thick/2):
            v+=[(p[0],yy,p[1]) for p in inner]+[(p[0],yy,p[1]) for p in outer]
        f=[]
        for k in range(m_-1):
            f.append([k,k+1,m_+k+1,m_+k]); o_=2*m_; f.append([o_+k,o_+m_+k,o_+m_+k+1,o_+k+1]); f.append([k,o_+k,o_+k+1,k+1])
        o=mesh("arch",v,f,MARBLE,False); o.parent=P
        for s in(-1,1):
            box(cx-w/2,s*(thick/2+.25),0,span*.16,.7,H,MARBLE,.05,P); box(cx-w/2,s*(thick/2+.35),sp-.4,span*.22,1.,.6,MARBLE,.05,P)
            # rim of the arch
            av=[];
            for t in a: 
                for rr in(r,r*1.17): av.append((cx+rr*math.cos(t),s*(thick/2+.18),sp+rr*math.sin(t)))
            af=[[2*k,2*k+1,2*k+3,2*k+2] for k in range(39)]; o=mesh("rim",av,af,MARBLE,False); o.parent=P
        box(cx,0,H,w+.02+(.8 if i==mid else 0),thick+1.3,.55,MARBLE,.05,P); box(cx,0,H+.55,w+.02+(1.6 if i==mid else 0),thick+2.1,.45,MARBLE,.05,P)
        if i==mid:
            hw=w/2+.8; rise=hw*.42
            for s in(-1,1): o=mesh("g",[(cx-hw,s*(thick/2+.6),H+1),(cx+hw,s*(thick/2+.6),H+1),(cx,s*(thick/2+.6),H+1+rise)],[[0,1,2]],MARBLE,False); o.parent=P
            for q in(-1,1): b=box(cx+q*hw/2,0,H+1+rise/2,math.hypot(hw,rise)+.3,thick+2.2,.5,MARBLE,.05,P); b.rotation_euler=(0,q*math.atan2(rise,hw),0)
        FIRES.append((mat@Vector((cx,0,2.2)),2.2 if i==mid else 1.2,1.6))
arcade(97,220,7.4,math.radians(-8),7,10.2,12.5,5.,3); log("arcade")
# a stair with lamps from the arcade up to the temple's front
def stair(a,b,width,n):
    a,b=Vector(a),Vector(b); d=(b-a); rot=math.atan2(d.y,d.x)
    for i in range(n):
        p=a+d*((i+.5)/n); box(p.x,p.y,p.z-3.,d.xy.length/n+.05,width,3.,MARBLE,.0,None,rot)
        if i%9==0:
            for s in(-1,1): q=p+Vector((-math.sin(rot),math.cos(rot),0))*s*(width/2+.6); box(q.x,q.y,q.z-2,1.1,1.1,3.4,MARBLE,.05,None,rot); FIRES.append((q+Vector((0,0,2.1)),.55,.8))
stair((104,246,8),(TX+22,TY-52,TZ-20),6,54); log("stair")

# ---------- trees ----------
def leaves(name,n,shape,size,mat):
    v=[];f=[]
    for i in range(n):
        c=np.array(shape()); a=rng.normal(size=3); a/=np.linalg.norm(a); b=np.cross(a,rng.normal(size=3)); b/=np.linalg.norm(b); s=size*(.6+.8*rng.random()); k=len(v)
        v+=[c-a*s-b*s*.5,c+a*s-b*s*.5,c+a*s+b*s*.5,c-a*s+b*s*.5]; f.append([k,k+1,k+2,k+3])
    o=mesh(name,v,f,mat,False); S.collection.objects.unlink(o); return o
def cyp():
    t=rng.random()**.8; w=.95*math.sin(min(1,(1-t)*1.25)*math.pi/2)**.8*(1 if t>.06 else .5); a=rng.random()*6.283; r=w*(.72+.32*rng.random()); return(r*math.cos(a),r*math.sin(a),t*9)
def bsh(cs):
    def g():
        c=cs[rng.integers(len(cs))]; d=rng.normal(size=3); d/=np.linalg.norm(d); r=c[3]*(.75+.3*rng.random()); return(c[0]+d[0]*r,c[1]+d[1]*r,max(-.2,c[2]+d[2]*r*.8))
    return g
C=[leaves("cy",2600,cyp,.17,CYP) for _ in range(3)]
B=[leaves("bu",1700,bsh([(rng.normal()*1.1,rng.normal()*1.1,1.0+rng.random()*1.1,.8+.6*rng.random()) for _ in range(6)]),.17,BUSH) for _ in range(4)]
def scatter(v,count,lo,hi,seed,keep=lambda p:True,cypress=.25,size=(.7,1.7)):
    g=np.random.default_rng(seed); h,w=v.shape[:2]; du=v[1:-1,2:]-v[1:-1,:-2]; dv=v[2:,1:-1]-v[:-2,1:-1]; n=np.cross(dv,du); n/=np.linalg.norm(n,axis=-1,keepdims=True)+1e-9; n*=np.sign(n[...,2:3]+1e-9)
    p=v[1:-1,1:-1]; clump=fbm(p*.045+seed,3); area=np.linalg.norm(np.cross(du,dv),axis=-1); ok=(n[...,2]>.45)&(p[...,2]>lo)&(p[...,2]<hi)&(clump>-.12); ids=np.argwhere(ok); wgt=area[ok]*(.2+np.clip(clump[ok]+.2,0,1)); pick=ids[g.choice(len(ids),min(count,len(ids)),replace=False,p=wgt/wgt.sum())]; k=0
    for i,j in pick:
        q=p[i,j]
        if not keep(q): continue
        src=C[g.integers(3)] if g.random()<cypress and not(TZ-6<q[2] and q[1]<TY) else B[g.integers(4)]; o=bpy.data.objects.new("t",src.data); o.location=q-np.array([0,0,.3]); s=size[0]+(size[1]-size[0])*g.random(); o.scale=(s,s,s*(.85+.4*g.random())); o.rotation_euler[2]=g.random()*6; S.collection.objects.link(o); k+=1
    log("trees",k)
def inside(q,x,y,rot,w,l):
    dx,dy=q[0]-x,q[1]-y; c,s=math.cos(-rot),math.sin(-rot); return abs(dx*c-dy*s)<w/2 and abs(dx*s+dy*c)<l/2
g_=np.random.default_rng(11)
def ang(q): return math.atan2(q[1]-TY,q[0]-TX)%(2*math.pi)
def free(q):
    if q[2]>TZ-5 and q[1]<TY and g_.random()<.88: return False
    if inside(q,TX+2,TY-2,ROT,54,90) : return False
    if abs(ang(q)-math.pi*1.30)<.16 and q[2]<TZ-9: return False
    if abs(ang(q)-math.pi*1.56)<.09 and q[2]<TZ-12: return False
    return True
N=1 if A.fine>=.9 else .8
scatter(cv,int(1900*N),-6,TZ+1,3,free); scatter(lv,int(420*N),-6,9,4,lambda q:not(abs(q[1]-220+(q[0]-97)*.14)<6),.22,(.7,1.4))

# ---------- water ----------
def water(name,v,TH,Z,r,cx,cy,mid,wide,lip,bottom,power=5.):
    q=M(name); uv=q.n("ShaderNodeUVMap",uv_map="uv"); mp=q.n("ShaderNodeMapping"); mp.inputs["Scale"].default_value=(44*wide/.105,.55,1); q.l(uv.outputs[0],mp.inputs[0])
    n=q.n("ShaderNodeTexNoise",_Scale=1.,_Detail=5.,_Roughness=.6,_Distortion=.25); q.l(mp.outputs[0],n.inputs["Vector"])
    a=q.ramp(n.outputs[0],(.36,(.0,.0,.0)),(.50,(.45,.45,.45)),(.66,(1,1,1))); col=q.ramp(n.outputs[0],(.40,(.02,.20,.62)),(.58,(.10,.55,1.)),(.72,(.62,.92,1.)))
    e=q.n("ShaderNodeEmission"); q.l(col,e.inputs[0]); 
    pw=q.n("ShaderNodeMath",operation="MULTIPLY"); q.l(a,pw.inputs[0]); pw.inputs[1].default_value=power; q.l(pw.outputs[0],e.inputs[1])
    tr=q.n("ShaderNodeBsdfTransparent"); mx=q.n("ShaderNodeMixShader"); 
    sx=q.n("ShaderNodeSeparateXYZ"); q.l(uv.outputs[0],sx.inputs[0]); side=q.n("ShaderNodeMath",operation="PINGPONG"); q.l(sx.outputs[0],side.inputs[0]); side.inputs[1].default_value=.5
    edge=q.ramp(side.outputs[0],(.0,(0,0,0)),(.10,(1,1,1))); k=q.n("ShaderNodeMath",operation="MULTIPLY"); q.l(a,k.inputs[0]); q.l(edge,k.inputs[1])
    q.l(k.outputs[0],mx.inputs[0]); q.l(tr.outputs[0],mx.inputs[1]); q.l(e.outputs[0],mx.inputs[2]); q.l(mx.outputs[0],q.out.inputs[0])
    th=TH[0]; j=np.where(np.abs(np.angle(np.exp(1j*(th-mid))))<wide)[0][::2]; zz=Z[:,0]; i0=np.argmax(zz<=lip); i1=np.argmax(zz<=bottom); ii=np.arange(i0-3,i1,2)
    rr=r[np.ix_(ii,j)]; from scipy.ndimage import gaussian_filter; rr=gaussian_filter(rr,(6,10))
    fall=lip-zz[ii]; run=np.maximum.accumulate(rr,0); run=np.maximum(run,rr[0]+1.4*np.sqrt(np.clip(fall,0,None))[:,None]); run=gaussian_filter(run,(14*A.fine*2,8))+1.0
    T=th[j]; v2=np.stack([cx+run*np.cos(T),cy+run*np.sin(T),np.repeat(zz[ii][:,None],len(j),1)],-1); U=np.stack(np.meshgrid(np.linspace(0,1,len(j)),fall/60),-1).reshape(-1,2)
    o=mesh(name,v2,grid(len(ii),len(j)),q.m,True,U); return o
W1=water("fall1",cv,cTH,cZ,cR,TX,TY,math.pi*1.30,.125,TZ-21.5,-8,4.)
W2=water("fall2",cv,cTH,cZ,cR,TX,TY,math.pi*1.56,.045,TZ-22,-8,3.5)
W3=water("fall3",lv,lTH,lZ,lR,98,226,math.pi*1.36,.07,6.0,-10,4.); log("water")
WATER=[W1,W2,W3]

# ---------- far mountains ----------
def range_(name,y0,y1,x0,x1,peak,seed,mat,n=900):
    n=int(n*max(.6,A.fine*1.5)); x=np.linspace(x0,x1,n*2); y=np.linspace(y0,y1,n); X,Y=np.meshgrid(x,y); sc=1/(x1-x0)*7; p=np.stack([X*sc+seed,Y*sc,X*0],-1).astype(np.float32)
    p=p+.35*np.stack([noise(p*1.1+5),noise(p*1.1+11),p[...,0]*0],-1); h=ridge(p,9,.47)**1.35; big=1.15*np.tanh(np.clip(fbm(p*.32+3,3)*1.7+.55,.08,9)/1.05); e=np.clip((Y-y0)/(y1-y0),0,1); h=h*big*np.sin(e*math.pi)**.7*peak-peak*.12
    from scipy.ndimage import gaussian_filter
    h=gaussian_filter(h,1.1); return mesh(name,np.stack([X,Y,h],-1),grid(n,n*2)[:,::-1],mat),(X,Y,h)
r1,g1=range_("range1",1700,4200,-3600,3000,560,2.2,FAR); r2,g2=range_("range2",6000,12000,-10500,9500,2500,8.8,FAR); log("ranges")
# a second holy rock on the left, half way to the mountains, with a round temple
fo,fv_,fTH,fZ,fR=crag("rock2",(-78,1100),62,34,30,-32,[(0,0),(3,2),(26,8),(30,17),(60,26),(98,44)],9.4,ROCK,.6,rough=1.7)
scatter(fv_,260,-6,62,9,lambda q:math.hypot(q[0]+78,q[1]-1100)>22,.35,(1.4,2.8))
def tholos(x,y,z,s):
    P=empty(x,y,z,0,s); m,a=column_mesh(8.,.62)
    for i in range(3): v,f=lathe([(9.6-i*.8,i*.5,0),(9.6-i*.8,i*.5+.5,0),(0.1,i*.5+.5,0)],64); mesh("st",v,f,MARBLE,False).parent=P
    for i in range(14): t=i/14*2*math.pi; dup(m,P,7*math.cos(t),7*math.sin(t),1.5); dup(a,P,7*math.cos(t),7*math.sin(t),1.5+8-.4*.62,t)
    bpy.data.objects.remove(a); bpy.data.objects.remove(m)
    v,f=lathe([(6.2,9.5,0),(7.8,9.5,0),(7.8,11.2,0),(8.5,11.4,0),(8.5,11.8,0),(7.4,12.4,0),(6.6,13.6,0),(5,15.2,0),(3,16.3,0),(1,16.9,0),(.4,17.4,0),(.5,18.4,0),(.05,19.4,0)],64); mesh("dome",v,f,MARBLE).parent=P
    v,f=lathe([(4.4,1.5,0),(4.4,9.6,0)],48); mesh("in",v,f,MARBLE).parent=P
    for i in range(7): t=i/7*2*math.pi+.2; FIRES.append((Vector((x+5.8*s*math.cos(t),y+5.8*s*math.sin(t),z+3*s)),1.3,1.6))
tholos(-78,1100,62,2.1)
# ---------- light ----------
S.render.engine="CYCLES"; c=S.cycles; c.samples=A.spp; c.use_denoising=True; c.denoiser="OPENIMAGEDENOISE"; c.max_bounces=5; c.diffuse_bounces=3; c.transparent_max_bounces=12; c.use_adaptive_sampling=True; c.adaptive_threshold=.02; c.sample_clamp_indirect=6; c.caustics_reflective=c.caustics_refractive=False
S.render.threads_mode="AUTO"; S.render.use_persistent_data=True
w=bpy.data.worlds.new("w"); S.world=w; w.use_nodes=True; bg=w.node_tree.nodes["Background"]
def light(kind,name,loc,energy,color,**k):
    d=bpy.data.lights.new(name,kind); d.energy=energy; d.color=color
    for a,b in k.items(): setattr(d,a,b)
    o=bpy.data.objects.new(name,d); o.location=loc; S.collection.objects.link(o); return o
def aim(o,to): o.rotation_euler=(Vector(to)-o.location).to_track_quat("-Z","Y").to_euler()
moon=light("SUN","moon",(-520,250,330),1.5,(.66,.83,1.),angle=.02); aim(moon,(60,330,0))
rim=light("SUN","rim",(520,560,330),1.0,(.50,.74,1.),angle=.03); aim(rim,(60,330,0))
orb=light("AREA","orb",(-6,150,88),2.2e6,(1,1,1),shape="DISK",size=46); aim(orb,(TX,TY,20))
fires=[light("POINT","fire",p,s*1500*k*k,(1.,.52,.17),shadow_soft_size=.35*k) for p,s,k in FIRES]
flame=glow("flame",(1.,.50,.14),16); fv,ff=lathe([(.05,0,0),(.30,.12,0),(.34,.35,0),(.20,.75,0),(.03,1.15,0)],12)
fm=mesh("flame",fv,ff,flame); flames=[]
for (p,s,k) in FIRES: o=bpy.data.objects.new("fl",fm.data); o.location=p-Vector((0,0,1.35*k)); o.scale=(k*1.0,)*3; o.visible_diffuse=False; S.collection.objects.link(o); flames.append(o)
bpy.data.objects.remove(fm)
# ---------- camera ----------
cd=bpy.data.cameras.new("cam"); cam=bpy.data.objects.new("cam",cd); S.collection.objects.link(cam); S.camera=cam; cam.location=(0,0,28); cam.rotation_euler=(math.pi/2,0,0); cd.clip_end=30000; cd.sensor_width=36
cd.lens=35.6; cd.shift_y=.11; ratio=2.

ROCK2=[o for o in S.objects if o.location.y>600 or (o.parent and o.parent.location.y>600)]+[fo]; RANGE=[r1,r2]
TREES2=[o for o in S.objects if o.name.startswith("t") and o.location.y>600]
FAR_=set(ROCK2+TREES2+RANGE); NEAR=[o for o in S.objects if o not in FAR_ and o.type=="MESH"]
def layer(which):
    for o in S.objects:
        if o.type!="MESH": continue
        k="far" if o in RANGE else "rock" if o in FAR_ else "crag"; o.hide_render=k!=which
S.render.film_transparent=True; S.view_settings.view_transform="Raw"; S.render.image_settings.file_format="OPEN_EXR"; S.render.image_settings.color_depth="16"; S.render.image_settings.color_mode="RGBA"
def show(which,p):
    layer(which); k=p.split("+")
    for o in(moon,rim): o.hide_render="moon" not in k
    bg.inputs[0].default_value=(.16,.32,.62,1); bg.inputs[1].default_value=.055 if "moon" in k else 0.
    orb.hide_render="orb" not in k
    for o in fires+flames:
        far=o.location.y>600; o.hide_render="fire" not in k or far!=(which=="rock") or which=="far"
    for o in WATER: o.hide_render=not {"water","fall"}&set(k) or which!="crag"
    for o in NEAR: o.is_holdout=p=="fall" and o not in WATER
    v=S.view_layers[0]; v.material_override=None; c.samples=A.spp; c.use_denoising=True
    if p in("height","dist"):
        q=M(p); g=q.n("ShaderNodeNewGeometry"); x=q.n("ShaderNodeSeparateXYZ"); q.l(g.outputs["Position"],x.inputs[0]); m=q.n("ShaderNodeMath",operation="MULTIPLY_ADD"); q.l(x.outputs[2 if p=="height" else 1],m.inputs[0]); m.inputs[1].default_value,m.inputs[2].default_value=(1/60,.25) if p=="height" else (1/250,-.6)
        e=q.n("ShaderNodeEmission"); q.l(m.outputs[0],e.inputs[0]); q.l(e.outputs[0],q.out.inputs[0]); v.material_override=q.m; c.samples=8; c.use_denoising=False
    if p=="fall":   # where water falls: how far across its bed, how far down
        q=M(p); g=q.n("ShaderNodeUVMap",uv_map="uv"); e=q.n("ShaderNodeEmission"); x=q.n("ShaderNodeSeparateXYZ"); y=q.n("ShaderNodeCombineXYZ",_Z=1.); q.l(g.outputs[0],x.inputs[0]); q.l(x.outputs[0],y.inputs[0]); q.l(x.outputs[1],y.inputs[1]); q.l(y.outputs[0],e.inputs[0]); q.l(e.outputs[0],q.out.inputs[0]); c.samples=8; c.use_denoising=False
        for o in WATER: o.data.materials.clear(); o.data.materials.append(q.m)
# where each layer lies in the whole picture, in heights: left, top, right, bottom
WHERE={"crag":(1.10,.28,2.,1.),"rock":(.64,.50,1.08,.82),"far":(0.,.12,2.,.80)}
H=A.size
S.render.resolution_y=H; S.render.resolution_x=round(H*ratio); S.render.use_border=S.render.use_crop_to_border=True
for job in A.passes.split(","):
    which,p=job.split(":"); a=WHERE[which]; S.render.border_min_x,S.render.border_max_x,S.render.border_min_y,S.render.border_max_y=a[0]/ratio,a[2]/ratio,1-a[3],1-a[1]
    show(which,p); S.render.filepath=f"{A.out}/{which}-{p}.exr"; log("render",job); bpy.ops.render.render(write_still=True); log("done",job)
