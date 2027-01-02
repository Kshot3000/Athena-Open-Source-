"""The sea of clouds under Olympus, a real volume lit by the Moon. How to run it: mountain.py."""
import argparse, math, time, bpy
from mathutils import Vector
ap=argparse.ArgumentParser(); ap.add_argument("--passes",default="moon"); ap.add_argument("--size",type=int,default=480); ap.add_argument("--spp",type=int,default=24); ap.add_argument("--out",default="work"); ap.add_argument("--dens",type=float,default=.10)
A=ap.parse_args(); T0=time.time()
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
bpy.ops.mesh.primitive_cube_add(size=1); box=bpy.context.object; box.dimensions=(5200,4700,92); box.location=(0,2400,-26)
bpy.ops.object.transform_apply(scale=True,location=True)
m=bpy.data.materials.new("sea"); m.use_nodes=True; t=m.node_tree; t.nodes.clear()
def n(k,**a):
    x=t.nodes.new(k)
    for q,v in a.items():
        if q[0]=="_": x.inputs[q[1:].replace("_"," ")].default_value=v
        else: setattr(x,q,v)
    return x
L=t.links.new
def math_(op,a,b=None,c=None,clamp=False):
    x=n("ShaderNodeMath",operation=op); x.use_clamp=clamp
    for i,v in enumerate((a,b,c)):
        if v is None: continue
        if isinstance(v,(int,float)): x.inputs[i].default_value=v
        else: L(v,x.inputs[i])
    return x.outputs[0]
pos=n("ShaderNodeNewGeometry").outputs["Position"]; sp=n("ShaderNodeSeparateXYZ"); L(pos,sp.inputs[0]); z=sp.outputs[2]
flat=n("ShaderNodeMapping"); flat.inputs["Scale"].default_value=(1,1,0); L(pos,flat.inputs[0]); flat=flat.outputs[0]
def tex(v,scale,detail,rough=.5,off=0.):
    x=n("ShaderNodeTexNoise",_Scale=scale,_Detail=detail,_Roughness=rough); q=n("ShaderNodeMapping"); q.inputs["Location"].default_value=(off,off*.7,off*.3); L(v,q.inputs[0]); L(q.outputs[0],x.inputs["Vector"]); return x.outputs[0]
def cells(v,scale,off=0.,smooth=.35):
    x=n("ShaderNodeTexVoronoi",feature="SMOOTH_F1"); x.inputs["Scale"].default_value=scale; x.inputs["Smoothness"].default_value=smooth; q=n("ShaderNodeMapping"); q.inputs["Location"].default_value=(off,off*.7,0); L(v,q.inputs[0]); L(q.outputs[0],x.inputs["Vector"]); return x.outputs[0]
# broad swells, heaps on them, and curls all over
wob=n("ShaderNodeVectorMath",operation="ADD"); w1=n("ShaderNodeTexNoise",_Scale=.010,_Detail=3.); L(flat,w1.inputs["Vector"]); ws=n("ShaderNodeVectorMath",operation="SCALE"); L(w1.outputs[1],ws.inputs[0]); ws.inputs["Scale"].default_value=60.; L(flat,wob.inputs[0]); L(ws.outputs[0],wob.inputs[1]); f2=wob.outputs[0]
big=tex(flat,.0021,2.,.5,40.); a=cells(f2,.0085,10.); b=cells(f2,.021,70.)
H=math_("ADD",math_("MULTIPLY",math_("SUBTRACT",big,.5),150.),math_("ADD",math_("MULTIPLY",math_("SUBTRACT",.62,a),62.),math_("MULTIPLY",math_("SUBTRACT",.5,b),17.)))
H=math_("ADD",H,-30.)
heap=math_("SUBTRACT",.42,cells(pos,.050,30.,.18)); knob=math_("SUBTRACT",.42,cells(pos,.125,11.,.15))
curl=math_("ADD",math_("ADD",math_("MULTIPLY",heap,19.),math_("MULTIPLY",knob,7.5)),math_("MULTIPLY",math_("SUBTRACT",tex(pos,.11,6.,.6,5.),.5),15.))
gap=math_("ADD",math_("SUBTRACT",H,z),curl)
dens=math_("MULTIPLY",math_("MULTIPLY",gap,1/3.5,clamp=True),A.dens)
v=n("ShaderNodeVolumePrincipled"); v.inputs["Color"].default_value=(.93,.95,1,1); v.inputs["Anisotropy"].default_value=.35; L(dens,v.inputs["Density"])
o=n("ShaderNodeOutputMaterial"); L(v.outputs[0],o.inputs["Volume"]); box.data.materials.clear(); box.data.materials.append(m)
S.render.engine="CYCLES"; c=S.cycles; c.samples=A.spp; c.use_denoising=True; c.denoiser="OPENIMAGEDENOISE"; c.volume_bounces=2; c.max_bounces=6; c.volume_step_rate=1.6; c.volume_max_steps=512; c.sample_clamp_indirect=4; c.use_adaptive_sampling=True; c.adaptive_threshold=.04
w=bpy.data.worlds.new("w"); S.world=w; w.use_nodes=True; bg=w.node_tree.nodes["Background"]; bg.inputs[0].default_value=(.16,.32,.62,1)
def light(kind,loc,e,color,to,**k):
    d=bpy.data.lights.new("l",kind); d.energy=e; d.color=color
    for q,x in k.items(): setattr(d,q,x)
    q=bpy.data.objects.new("l",d); q.location=loc; q.rotation_euler=(Vector(to)-q.location).to_track_quat("-Z","Y").to_euler(); S.collection.objects.link(q); return q
moon=light("SUN",(-520,560,190),8.,(.66,.83,1.),(60,330,0),angle=.02)
orb=light("POINT",(0,400,118),4.5e6,(1,1,1),(0,400,0),shadow_soft_size=30)
cd=bpy.data.cameras.new("c"); cam=bpy.data.objects.new("c",cd); S.collection.objects.link(cam); S.camera=cam; cam.location=(0,0,28); cam.rotation_euler=(math.pi/2,0,0); cd.clip_end=30000; cd.sensor_width=36; cd.lens=35.6; cd.shift_y=.11
S.render.film_transparent=True; S.render.resolution_y=A.size; S.render.resolution_x=A.size*2; S.render.use_border=S.render.use_crop_to_border=True
S.render.border_min_x,S.render.border_max_x,S.render.border_min_y,S.render.border_max_y=0,1,0,.36
S.view_settings.view_transform="Raw"; S.render.image_settings.file_format="OPEN_EXR"; S.render.image_settings.color_depth="16"; S.render.image_settings.color_mode="RGBA"
for p in A.passes.split(","):
    moon.hide_render=p!="moon"; orb.hide_render=p!="orb"; bg.inputs[1].default_value=.11 if p=="moon" else 0.
    S.render.filepath=f"{A.out}/sea-{p}.exr"; bpy.ops.render.render(write_still=True); print("done",p,round(time.time()-T0),flush=True)
