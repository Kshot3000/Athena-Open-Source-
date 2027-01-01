"""TOOLS-3D-1: the workshop for the pictures on Athena's tool cards. Gold, marble and blue glass on one dark stage, one light.

    pip install bpy pillow fonttools brotli     (bpy is Blender, made with 5.3, Python 3.13; a build tool, not shipped)
    python release/abilities/scenes.py <folder> [name...] [--size 960] [--spp 96]

One unit is about the height of a hand. A thing stands on z = 0, its middle near x = 0, between z = 0 and 2, and looks to -y.
"""
import math, random
from pathlib import Path
import bpy
from mathutils import Vector, Matrix

UI = Path(__file__).resolve().parents[2] / "ui"
S, CLEAR = None, False   # CLEAR: only the thing itself, nothing behind it and no floor
GOLD, MARBLE, GLASS, ICE, NAVY, LIGHT, WARM, PEARL = "gold", "marble", "glass", "ice", "navy", "light", "warm", "pearl"
_mats, _fonts = {}, {}


def rgb(code):
    """A color as it is written in CSS, in the light values Blender wants."""
    code = code.lstrip("#"); v = [int(code[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in v) + (1,)


def _principled(name, **values):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]
    for key, value in values.items(): b.inputs[key.replace("_", " ")].default_value = value
    return m, m.node_tree, b


def paint(color, rough=.35, coat=.5, glow=0, metal=0):
    """Enamel of any color."""
    key = ("paint", color, rough, coat, glow, metal)
    if key not in _mats:
        c = rgb(color); _mats[key] = _principled("paint", Base_Color=c, Roughness=rough, Coat_Weight=coat, Coat_Roughness=.08, Emission_Color=c, Emission_Strength=glow, Metallic=metal)[0]
    return _mats[key]


def picture(path, glow=.25, clear=False):
    """A picture laid on a flat thing by its UVs. `clear` keeps what is see-through in it."""
    m, t, b = _principled("picture", Roughness=.3, Coat_Weight=.6, Coat_Roughness=.06); n = t.nodes.new("ShaderNodeTexImage"); n.image = bpy.data.images.load(str(path)); n.extension = "EXTEND"
    t.links.new(n.outputs[0], b.inputs["Base Color"]); t.links.new(n.outputs[0], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = glow
    if clear: t.links.new(n.outputs[1], b.inputs["Alpha"]); b.inputs["Coat Weight"].default_value = 0; b.inputs["Specular IOR Level"].default_value = 0
    return m


def mat(name):
    if not isinstance(name, str): return name
    if name.startswith("#"): return paint(name)
    if name in _mats: return _mats[name]
    if name == GOLD: m, t, b = _principled(name, Base_Color=(1, .60, .20, 1), Metallic=1, Roughness=.26, Emission_Color=(1, .40, .07, 1), Emission_Strength=.13)
    elif name == PEARL: m, t, b = _principled(name, Base_Color=(.80, .88, 1, 1), Roughness=.3, Coat_Weight=.5, Subsurface_Weight=.15)
    elif name == NAVY: m, t, b = _principled(name, Base_Color=(.010, .030, .105, 1), Roughness=.24, Coat_Weight=.8, Coat_Roughness=.06)
    elif name == LIGHT: m, t, b = _principled(name, Base_Color=(.2, .7, 1, 1), Emission_Color=(.06, .46, 1, 1), Emission_Strength=1.9)
    elif name == WARM: m, t, b = _principled(name, Base_Color=(1, .6, .2, 1), Emission_Color=(1, .40, .05, 1), Emission_Strength=1.7)
    elif name == GLASS: m, t, b = _principled(name, Base_Color=(.66, .84, 1, 1), Transmission_Weight=1, Roughness=.04, IOR=1.36, Emission_Color=(.05, .25, .9, 1), Emission_Strength=.07)
    elif name == ICE:   # frosted, with light of its own inside
        m, t, b = _principled(name, Base_Color=(.045, .17, .60, 1), Transmission_Weight=.55, Roughness=.22, IOR=1.3, Coat_Weight=1, Coat_Roughness=.04, Emission_Strength=.42)
        # Lit from above, and brightest at its edges, as thick glass is.
        co = t.nodes.new("ShaderNodeTexCoord"); up = t.nodes.new("ShaderNodeSeparateXYZ"); side = t.nodes.new("ShaderNodeLayerWeight"); side.inputs[0].default_value = .35; add = t.nodes.new("ShaderNodeMath"); add.operation = "MULTIPLY_ADD"; add.inputs[1].default_value = .55
        ramp = t.nodes.new("ShaderNodeValToRGB"); e = ramp.color_ramp.elements; e[0].position, e[0].color = .05, (.006, .035, .19, 1); e[1].position, e[1].color = 1.0, (.10, .46, 1, 1)
        t.links.new(co.outputs["Generated"], up.inputs[0]); t.links.new(up.outputs[2], add.inputs[0]); t.links.new(side.outputs["Facing"], add.inputs[2]); t.links.new(add.outputs[0], ramp.inputs[0]); t.links.new(ramp.outputs[0], b.inputs["Emission Color"])
    elif name == MARBLE:
        m, t, b = _principled(name, Roughness=.28, Subsurface_Weight=.12, Coat_Weight=.35, Coat_Roughness=.1)
        co = t.nodes.new("ShaderNodeTexCoord"); big = t.nodes.new("ShaderNodeTexNoise"); big.inputs["Scale"].default_value = 1.7; big.inputs["Detail"].default_value = 9; big.inputs["Distortion"].default_value = 1.3
        ramp = t.nodes.new("ShaderNodeValToRGB"); e = ramp.color_ramp.elements; e[0].position, e[0].color = .46, (.86, .87, .90, 1); e[1].position, e[1].color = .50, (.30, .36, .48, 1); x = e.new(.545); x.color = (.88, .88, .90, 1)
        t.links.new(co.outputs["Object"], big.inputs["Vector"]); t.links.new(big.outputs[0], ramp.inputs[0]); t.links.new(ramp.outputs[0], b.inputs["Base Color"])
    _mats[name] = m
    return m


# ---------- things ----------
def _put(o, m, at=(0, 0, 0), turn=(0, 0, 0), smooth=True, bevel=0, steps=4):
    if o.name not in S.collection.objects: S.collection.objects.link(o)
    o.location = at; o.rotation_euler = [math.radians(a) for a in turn]
    if m is not None: o.data.materials.clear(); o.data.materials.append(mat(m))
    if bevel:
        b = o.modifiers.new("edge", "BEVEL"); b.width = bevel; b.segments = steps; b.limit_method = "ANGLE"; b.harden_normals = True
    if smooth and o.type == "MESH":
        for p in o.data.polygons: p.use_smooth = True
        if not bevel: bpy.context.view_layer.objects.active = o; w = o.modifiers.new("split", "EDGE_SPLIT"); w.split_angle = math.radians(38)
    return o


def _made(add, **how): add(**how); return bpy.context.object


def box(size, m, at=(0, 0, 0), turn=(0, 0, 0), bevel=.03):
    o = _made(bpy.ops.mesh.primitive_cube_add, size=1); o.scale = size; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return _put(o, m, at, turn, bevel=min(bevel, min(size) * .49))


def plate(w, h, m, at=(0, 0, 0), turn=(0, 0, 0), deep=.06, round_=.12, edge=.014):
    """A flat thing with round corners that faces -y. Its UVs hold a picture."""
    import bmesh
    me = bpy.data.meshes.new("plate"); b = bmesh.new(); r = min(round_, w / 2 - .001, h / 2 - .001); pts = []
    for cx, cz, a in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        pts += [(cx + r * math.cos(math.radians(a + k * 9)), cz + r * math.sin(math.radians(a + k * 9))) for k in range(11)]
    f = b.faces.new([b.verts.new((x, -deep / 2, z)) for x, z in pts]); uv = b.loops.layers.uv.new("uv")
    for l in f.loops: l[uv].uv = (l.vert.co.x / w + .5, l.vert.co.z / h + .5)
    got = bmesh.ops.extrude_face_region(b, geom=[f]); bmesh.ops.translate(b, verts=[v for v in got["geom"] if isinstance(v, bmesh.types.BMVert)], vec=(0, deep, 0))
    bmesh.ops.recalc_face_normals(b, faces=b.faces); b.to_mesh(me); b.free()
    return _put(bpy.data.objects.new("plate", me), m, at, turn, bevel=min(edge, deep * .45), steps=3)


def ball(r, m, at=(0, 0, 0), scale=(1, 1, 1)):
    o = _made(bpy.ops.mesh.primitive_uv_sphere_add, segments=64, ring_count=32, radius=r); o.scale = scale; return _put(o, m, at)


def rod(r, a, b, m, r2=None, bevel=0):
    """A round bar from one place to another, a cone when `r2` is given."""
    a, b = Vector(a), Vector(b); d = b - a
    o = _made(bpy.ops.mesh.primitive_cone_add, vertices=64, radius1=r, radius2=r if r2 is None else r2, depth=d.length); _put(o, m, (a + b) / 2, bevel=bevel); o.rotation_euler = d.to_track_quat("Z", "Y").to_euler(); return o


def disc(r, deep, m, at=(0, 0, 0), turn=(90, 0, 0), bevel=.02):
    """A coin. It faces -y unless it is turned."""
    return _put(_made(bpy.ops.mesh.primitive_cylinder_add, vertices=128, radius=r, depth=deep), m, at, turn, bevel=bevel)


def ring(r, thick, m, at=(0, 0, 0), turn=(90, 0, 0)):
    return _put(_made(bpy.ops.mesh.primitive_torus_add, major_radius=r, minor_radius=thick, major_segments=128, minor_segments=24), m, at, turn)


def lathe(profile, m, at=(0, 0, 0), turn=(0, 0, 0), solid=0):
    """Turned on a wheel: (radius, height) pairs from the bottom to the top."""
    n = 96; v, f = [], []
    for r, z in profile: v += [(r * math.cos(a * 2 * math.pi / n), r * math.sin(a * 2 * math.pi / n), z) for a in range(n)]
    for k in range(len(profile) - 1): f += [(k * n + a, k * n + (a + 1) % n, (k + 1) * n + (a + 1) % n, (k + 1) * n + a) for a in range(n)]
    me = bpy.data.meshes.new("lathe"); me.from_pydata(v, [], f); me.update(); o = bpy.data.objects.new("lathe", me)
    if solid: s = o.modifiers.new("solid", "SOLIDIFY"); s.thickness = solid; s.offset = 0
    return _put(o, m, at, turn)


def line(points, r, m, closed=False, smooth=True, taper=None):
    """A wire through these places."""
    c = bpy.data.curves.new("line", "CURVE"); c.dimensions = "3D"; c.bevel_depth = r; c.bevel_resolution = 6; c.use_fill_caps = True; c.resolution_u = 10
    if smooth:
        s = c.splines.new("BEZIER"); s.bezier_points.add(len(points) - 1)
        for p, q in zip(s.bezier_points, points): p.co = q; p.handle_left_type = p.handle_right_type = "AUTO"
        for k, p in enumerate(s.bezier_points): p.radius = taper[k] if taper else 1
    else:
        s = c.splines.new("POLY"); s.points.add(len(points) - 1)
        for p, q in zip(s.points, points): p.co = (*q, 1)
    s.use_cyclic_u = closed; return _put(bpy.data.objects.new("line", c), m)


def shape(outline, deep, m, at=(0, 0, 0), turn=(90, 0, 0), bevel=.015, holes=()):
    """Cut from a sheet: outlines in x and z, curved or not, as lists of places. It faces -y."""
    c = bpy.data.curves.new("shape", "CURVE"); c.dimensions = "2D"; c.fill_mode = "BOTH"; c.extrude = deep / 2; c.bevel_depth = bevel; c.bevel_resolution = 3
    for o in (outline, *holes):
        s = c.splines.new("POLY"); s.points.add(len(o) - 1); s.use_cyclic_u = True
        for p, q in zip(s.points, o): p.co = (q[0], q[1], 0, 1)
    return _put(bpy.data.objects.new("shape", c), m, at, turn)


def printed(o, wide, high, x=0, z=0):
    """Turns a cut sheet into a thing that carries a picture `wide` x `high` with its middle at x, z (in the sheet's own places)."""
    bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); n = bpy.data.objects.new("printed", me); S.collection.objects.link(n); n.matrix_world = o.matrix_world.copy(); bpy.data.objects.remove(o)
    uv = me.uv_layers[0] if me.uv_layers else me.uv_layers.new(name="uv")
    for l in me.loops: c = me.vertices[l.vertex_index].co; uv.data[l.index].uv = ((c.x - x) / wide + .5, (c.y - z) / high + .5)
    return n


def font(name):
    """The app's own letters: Blender reads only the plain form of a font."""
    if name not in _fonts:
        from fontTools.ttLib import TTFont
        source = next(UI.rglob(name)); f = TTFont(source); f.flavor = None; plain = Path("/tmp") / (source.stem + ".ttf"); f.save(plain); _fonts[name] = bpy.data.fonts.load(str(plain))
    return _fonts[name]


def text(words, size, m, at=(0, 0, 0), turn=(90, 0, 0), deep=.05, face=None, bevel=.008):
    c = bpy.data.curves.new("text", "FONT"); c.body = words; c.size = size; c.extrude = deep / 2; c.bevel_depth = bevel; c.bevel_resolution = 3; c.align_x = c.align_y = "CENTER"
    if face: c.font = font(face)
    return _put(bpy.data.objects.new("text", c), m, at, turn)


def group(things, at=(0, 0, 0), turn=(0, 0, 0), scale=1):
    """Several things moved as one."""
    e = bpy.data.objects.new("group", None); S.collection.objects.link(e)
    for o in things:
        if o.parent is None: o.parent = e
    e.location = at; e.rotation_euler = [math.radians(a) for a in turn]; e.scale = (scale,) * 3; return e


# ---------- the stage ----------
def _lamp(at, to, size, power, color):
    l = bpy.data.lights.new("lamp", "AREA"); l.shape = "ELLIPSE"; l.size, l.size_y = size; l.energy = power; l.color = color; o = bpy.data.objects.new("lamp", l); S.collection.objects.link(o); o.visible_camera = False
    o.location = at; o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat("-Z", "Y").to_euler(); return o


def stage(eye=(0, -8.6, 2.35), look=(0, 0, .92), lens=60, blur=.10, floor=True, glow=1, back=(.018, .085, .36)):
    """A dark polished floor, a blue light far behind, gold from the left, ice from the right."""
    global S; floor = floor and not CLEAR
    bpy.ops.wm.read_factory_settings(use_empty=True); _mats.clear(); _fonts.clear(); S = bpy.context.scene; random.seed(7)
    w = bpy.data.worlds.new("night"); S.world = w; w.use_nodes = True; t = w.node_tree; bg = t.nodes["Background"]; co = t.nodes.new("ShaderNodeTexCoord"); up = t.nodes.new("ShaderNodeSeparateXYZ"); ramp = t.nodes.new("ShaderNodeValToRGB")
    e = ramp.color_ramp.elements; e[0].position, e[0].color = .0, (.003, .008, .028, 1); e[1].position, e[1].color = 1, (.03, .09, .26, 1); x = e.new(.5); x.color = (.007, .024, .085, 1)
    t.links.new(co.outputs["Generated"], up.inputs[0]); t.links.new(up.outputs[2], ramp.inputs[0]); t.links.new(ramp.outputs[0], bg.inputs[0])
    # The light behind: a wide soft disc on a far wall.
    m = bpy.data.materials.new("behind"); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); out = t.nodes.new("ShaderNodeOutputMaterial"); em = t.nodes.new("ShaderNodeEmission"); gr = t.nodes.new("ShaderNodeTexGradient"); gr.gradient_type = "QUADRATIC_SPHERE"
    co = t.nodes.new("ShaderNodeTexCoord"); mp = t.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (1 / 6.5, 1 / 4.4, 1); mix = t.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"; mix.inputs[6].default_value = (.0035, .0105, .040, 1); mix.inputs[7].default_value = (*[c * glow for c in back], 1)
    t.links.new(co.outputs["Object"], mp.inputs[0]); t.links.new(mp.outputs[0], gr.inputs[0]); t.links.new(gr.outputs[0], mix.inputs[0]); t.links.new(mix.outputs[2], em.inputs[0]); t.links.new(em.outputs[0], out.inputs[0])
    wall = _made(bpy.ops.mesh.primitive_plane_add, size=60); _put(wall, None, (0, 9, 2.0), (90, 0, 0), smooth=False); wall.data.materials.append(m); wall.visible_camera = not CLEAR
    if floor:
        m, t, b = _principled("floor", Base_Color=(.006, .018, .060, 1), Roughness=.16, Coat_Weight=.6, Coat_Roughness=.05)
        o = _made(bpy.ops.mesh.primitive_plane_add, size=60); _put(o, None, smooth=False); o.data.materials.append(m)
        # It melts into the night further back, so there is no horizon.
        out = next(n for n in t.nodes if n.type == "OUTPUT_MATERIAL"); co = t.nodes.new("ShaderNodeTexCoord"); far = t.nodes.new("ShaderNodeVectorMath"); far.operation = "LENGTH"; fade = t.nodes.new("ShaderNodeMapRange"); fade.interpolation_type = "SMOOTHSTEP"; fade.inputs["From Min"].default_value = 1.3; fade.inputs["From Max"].default_value = 5.2
        none = t.nodes.new("ShaderNodeBsdfTransparent"); mix = t.nodes.new("ShaderNodeMixShader"); t.links.new(co.outputs["Object"], far.inputs[0]); t.links.new(far.outputs["Value"], fade.inputs[0]); t.links.new(fade.outputs[0], mix.inputs[0]); t.links.new(b.outputs[0], mix.inputs[1]); t.links.new(none.outputs[0], mix.inputs[2]); t.links.new(mix.outputs[0], out.inputs[0])
    # Dust that glitters far behind, out of focus.
    for _ in range(0 if CLEAR else 34):
        r = random.uniform(.008, .022); o = _made(bpy.ops.mesh.primitive_ico_sphere_add, subdivisions=1, radius=r); _put(o, WARM if random.random() < .35 else LIGHT, (random.uniform(-6, 6), random.uniform(3, 7), random.uniform(.1, 5)), smooth=False)
    _lamp((-4.4, -4.2, 4.4), (0, 0, .9), (3.4, 3.4), 560, (1, .84, .64)); _lamp((4.6, 2.2, 3.4), (0, 0, 1), (1.4, 4), 520, (.34, .70, 1)); _lamp((-4.4, 3, 2.2), (0, 0, 1), (1, 3.4), 210, (.30, .55, 1)).visible_glossy = False; _lamp((0, -7, 6), (0, 0, .8), (7, 2.6), 190, (.80, .90, 1)); _lamp((-1.5, -11, 3.2), (0, 0, 1), (9, 6), 210, (1, .90, .76))
    c = bpy.data.cameras.new("eye"); c.lens = lens; o = bpy.data.objects.new("eye", c); S.collection.objects.link(o); o.location = eye; o.rotation_euler = (Vector(look) - Vector(eye)).to_track_quat("-Z", "Y").to_euler(); S.camera = o
    c.dof.use_dof = blur > 0; c.dof.focus_distance = (Vector(look) - Vector(eye)).length - .25; c.dof.aperture_fstop = .28 / max(blur, .001)
    return S


def shoot(path, size=960, spp=96, tall=.625, after=None):
    r = S.render; r.engine = "CYCLES"; r.resolution_x = size; r.resolution_y = round(size * tall); r.filepath = str(path); r.image_settings.file_format = "PNG"
    c = S.cycles; c.device = "CPU"; c.samples = spp; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.use_denoising = True; c.denoiser = "OPENIMAGEDENOISE"; c.max_bounces = 10; c.transmission_bounces = 8; c.caustics_refractive = False; c.caustics_reflective = False; c.sample_clamp_indirect = 4
    S.view_settings.view_transform = "Khronos PBR Neutral"; S.view_settings.exposure = .15
    r.film_transparent = CLEAR; c.film_transparent_glass = CLEAR; r.image_settings.color_mode = "RGBA" if CLEAR else "RGB"
    bpy.ops.render.render(write_still=True); (after or (cut if CLEAR else finish))(path)


def finish(path):
    """What a lens does with bright light: it spreads a little. Then it is dark at the edges."""
    from PIL import Image, ImageChops, ImageFilter
    im = Image.open(path).convert("RGB"); w, h = im.size; hot = im.point(lambda v: max(0, v - 150) * 2)
    for wide, much in ((w // 110, .42), (w // 34, .36), (w // 12, .26)): im = ImageChops.screen(im, hot.filter(ImageFilter.GaussianBlur(wide)).point(lambda v, k=much: int(v * k)))
    edge = Image.radial_gradient("L").resize((w, h)).point(lambda v: 255 - max(0, v - 120) * 88 // 135); Image.composite(im, Image.new("RGB", (w, h), (2, 5, 16)), edge).save(path)


def cut(path):
    """The thing alone: a little light round it that fades into nothing, cut to its edges."""
    from PIL import Image, ImageChops, ImageFilter
    im = Image.open(path).convert("RGBA"); w, h = im.size; flat = Image.new("RGB", im.size); flat.paste(im.convert("RGB"), mask=im.getchannel("A")); hot = flat.point(lambda v: max(0, v - 120) * 2); glow = Image.new("RGB", im.size)
    for wide, much in ((w // 90, .5), (w // 30, .42)): glow = ImageChops.screen(glow, hot.filter(ImageFilter.GaussianBlur(wide)).point(lambda v, k=much: int(v * k)))
    a = im.getchannel("A"); halo = glow.convert("HSV").getchannel("V"); base = Image.new("RGBA", im.size); full = Image.composite(glow.point(lambda v: v), glow, halo); tint = Image.merge("RGB", [ImageChops.add(c, Image.new("L", im.size, 0)) for c in full.split()])
    # The glow is stored at full strength, and its strength is how much of it shows.
    import numpy as np
    g = np.asarray(tint, np.float32); v = np.maximum(g.max(2, keepdims=True), 1); base = Image.fromarray(np.concatenate([g * 255 / v, v * .8], 2).clip(0, 255).astype("uint8"), "RGBA"); base.alpha_composite(Image.merge("RGBA", (*ImageChops.screen(im.convert("RGB"), glow).split(), a)))
    box_ = base.getchannel("A").point(lambda v: 255 if v > 6 else 0).getbbox(); base.crop(box_).save(path)
