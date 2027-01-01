"""MUSIC-3D-1: what the Music page shows. Four covers for the music she makes up, and a thing for every piece and sound.

    python release/abilities/songs.py <new empty folder> [name...]          cover_* are scenes, music_* stand alone
    python release/abilities/songs.py --pack <folder> ui/assets/music       covers 640 x 400, things 144 x 144

The sky behind a cover is Athena's own Olympus (ui/assets/olympus), drawn in Blender as well. x goes right, z up, and -y comes towards the eye.
"""
import math, os, sys, tempfile, time
from pathlib import Path

if "--pack" in sys.argv:
    from PIL import Image
    source, home = map(Path, sys.argv[2:4])
    for file in sorted(source.glob("*.png")):
        im = Image.open(file); name = file.stem.removeprefix("music_").replace("_", "-"); to = home / f"{name}.webp"
        if name.startswith("cover-"): im.convert("RGB").resize((640, 400), Image.LANCZOS).save(to, "WEBP", quality=84, method=6)
        else: im = im.convert("RGBA"); im.thumbnail((144, 144), Image.LANCZOS); im.save(to, "WEBP", quality=86, alpha_quality=90, method=6)
        print(to.name, im.size, to.stat().st_size // 1000, "KB")
    sys.exit()

import bpy
import kit
import pieces
from mathutils import Vector
from kit import *
from pieces import _b, _g, _n, _w, _wood, front

SKY = UI / "assets" / "olympus"
ALL = {}
def song(make): ALL[make.__name__] = make; return make
def sin(a): return math.sin(math.radians(a))
def cos(a): return math.cos(math.radians(a))


# ---------- what stands behind ----------
def shine(image, much=1.0):
    """Light of its own and nothing else: a painted sky must not be lit twice."""
    m = bpy.data.materials.new("sky"); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); out = t.nodes.new("ShaderNodeOutputMaterial"); em = t.nodes.new("ShaderNodeEmission"); n = t.nodes.new("ShaderNodeTexImage")
    n.image = image; n.extension = "EXTEND"; em.inputs[1].default_value = much; t.links.new(n.outputs[0], em.inputs[0]); t.links.new(em.outputs[0], out.inputs[0]); return m

def sky(path, box_=None, much=1.0, tint=None, far=17):
    """A picture across the whole view, square to the eye. `box_` is the part that is used, in shares."""
    from PIL import Image, ImageChops
    im = Image.open(path).convert("RGB") if not isinstance(path, Image.Image) else path
    if box_: w, h = im.size; im = im.crop((round(box_[0] * w), round(box_[1] * h), round(box_[2] * w), round(box_[3] * h)))
    if tint: im = ImageChops.multiply(im, Image.new("RGB", im.size, tint))
    im = im.resize((1600, 1000)); kept = Path(tempfile.gettempdir()) / f"songs-sky-{os.getpid()}.png"; im.save(kept); image = bpy.data.images.load(str(kept), check_existing=False); image.pack()
    c = kit.S.camera; wide = far * 36 / c.data.lens * 1.04; o = kit._made(bpy.ops.mesh.primitive_plane_add, size=1); kit._put(o, None, smooth=False); o.data.materials.append(shine(image, much))
    o.scale = (wide, wide * .625, 1); o.rotation_euler = c.rotation_euler; o.location = c.location + c.rotation_euler.to_matrix() @ Vector((0, 0, -far)); o.visible_shadow = False; return o

def night(moon=(.72, .24), r=.075, low=(64, 120, 214), high=(9, 22, 66), stars=150):
    """A clear night with a moon, painted."""
    import numpy as np
    from PIL import Image
    w, h = 1600, 1000; y, x = np.mgrid[:h, :w]; v = (y / h)[..., None] ** 1.5; im = np.array(high) * (1 - v) + np.array(low) * v; d = np.hypot(x - moon[0] * w, y - moon[1] * h) / (r * w)
    im += (np.array((120, 170, 255)) * np.exp(-np.maximum(0, d - 1)[..., None] * .55) * .75); rng = np.random.default_rng(4)
    for _ in range(stars): a, b, s = rng.integers(4, w - 4), rng.integers(4, int(h * .62)), rng.uniform(.3, 1); im[b - 1:b + 2, a - 1:a + 2] += 190 * s
    face = (238 + 14 * np.sin(x / 31) * np.cos(y / 23) - 16 * (np.hypot(x - (moon[0] - .018) * w, y - (moon[1] + .01) * h) < r * w * .28))[..., None] * np.array((1, .985, .93)); edge = np.clip((1 - d) * r * w / 2, 0, 1)[..., None]
    return Image.fromarray((im * (1 - edge) + face * edge).clip(0, 255).astype("uint8"))

def clear_wall():
    """The far wall of the stage would stand in front of a painted sky."""
    for o in [o for o in kit.S.objects if o.type == "MESH" and o.location.y > 8.5]: bpy.data.objects.remove(o)

def steps(w=5.4, deep=3.0, y=.4): return [box((w, deep, .16), MARBLE, (0, y, -.08), bevel=.03), box((w + .5, deep + .5, .16), MARBLE, (0, y, -.24), bevel=.03)]


# ---------- instruments ----------
def harp(at=(0, 0, 0), turn=(0, 0, 0), size=1):
    g = GOLD; wood = _wood("#5a2a12", "#a8602c", 5); out = [box((1.34, .46, .12), g, (.02, 0, .06), bevel=.04), lathe([(0, .10), (.15, .10), (.16, .16), (.10, .24), (.075, .32), (.075, 1.80), (.10, 1.88), (.17, 1.98), (.17, 2.04), (0, 2.06)], g, (-.56, 0, 0)), ball(.085, g, (-.56, 0, 2.12))]
    neck = [(-.56, 0, 1.98), (-.34, 0, 2.06), (-.10, 0, 1.92), (.12, 0, 1.70), (.36, 0, 1.64), (.60, 0, 1.72), (.72, 0, 1.64)]; out += [line(neck, .085, g, taper=[1.1, 1, .85, .8, .85, 1, .8]), ball(.10, g, (.72, 0, 1.64))]
    out += [rod(.19, (-.34, 0, .16), (.70, 0, 1.56), wood, r2=.085), line([(-.30, -.17, .26), (.64, -.09, 1.56)], .018, g, smooth=False)]
    def high(x):
        for (a, _, c), (b, _, d) in zip(neck, neck[1:]):
            if a <= x <= b: return c + (d - c) * (x - a) / (b - a)
    for k in range(13): x = -.40 + k * .083; out.append(rod(.0075, (x, -.03, .16 + (x + .34) * 1.346 + .08), (x, -.03, high(x)), paint("#fff1c8", .3, .3, .9) if k % 4 else paint("#8fd0ff", .3, .3, 1.1)))
    return group(out, at, turn, size)

OUTLINE = [(-.76, -.62), (.76, -.62), (.76, .02), (.72, .34), (.50, .58), (.32, .86), (.14, 1.20), (-.16, 1.40), (-.50, 1.38), (-.72, 1.16), (-.76, .86)]
def grand(at=(0, 0, 0), turn=(0, 0, 0), size=1, body=None):
    """A concert piano with its lid open."""
    m = body or paint("#15429f", .10, 1, .10); flat = lambda o, deep, m, at, bevel=.02, t=(0, 0, 0): shape(o, deep, m, at, t, bevel=bevel); inner = [(x * .90 + .0, y * .90 + .05) for x, y in OUTLINE]
    out = [flat(OUTLINE, .30, m, (0, 0, .86)), flat(inner, .02, GOLD, (0, 0, 1.02), bevel=.004), *[line([(x, -.16, 1.045), (x - .16 * (x + .76), 1.12 - max(0, x + .1) * .95, 1.045)], .006, paint("#fff1c8", .3, .4, .7), smooth=False) for x in [-.58 + k * .092 for k in range(13)]]]
    out += [box((1.52, .34, .10), m, (0, -.74, .80), bevel=.03), box((1.30, .25, .05), paint("#f4f8ff", .2, .8, .30), (0, -.765, .87), bevel=.01), *[box((.004, .25, .052), _n(), (-.65 + k * 1.30 / 22, -.765, .871), bevel=0) for k in range(1, 22)], *[box((.030, .15, .05), paint("#0a1024", .12, 1, .02), (-.65 + k * 1.30 / 22, -.715, .905), bevel=.008) for k in range(1, 22) if k % 7 not in (3, 0)]]
    out += [box((.11, .36, .17), m, (s * .705, -.755, .885), bevel=.03) for s in (-1, 1)]; out += [box((1.30, .05, .20), m, (0, -.60, .98), bevel=.02), box((.74, .03, .34), m, (0, -.44, 1.20), (-14, 0, 0), bevel=.03)]
    lid = flat([(x + .76, y) for x, y in OUTLINE if y > -.3] + [(0, -.20)] if False else [(0, -.30), (1.52, -.30)] + [(x + .76, y) for x, y in OUTLINE[2:]], .035, m, (0, 0, 0), bevel=.012); out.append(group([lid], (-.76, 0, 1.04), (0, -38, 0))); out.append(rod(.016, (.58, .22, 1.03), (.42, .22, 1.94), GOLD))
    for x, y in ((-.62, -.50), (.62, -.50), (-.34, 1.10)): out += [lathe([(0, 0), (.05, 0), (.05, .06), (.035, .10), (.06, .40), (.10, .70), (.10, .74), (0, .74)], m, (x, y, 0)), ring(.062, .014, GOLD, (x, y, .11), (0, 0, 0)), ball(.045, GOLD, (x, y, .03))]
    out += [box((.24, .10, .05), m, (0, -.44, .10), bevel=.02), rod(.02, (-.08, -.40, .12), (-.08, -.40, .74), GOLD), rod(.02, (.08, -.40, .12), (.08, -.40, .74), GOLD), *[box((.035, .14, .015), GOLD, (x, -.54, .09), bevel=.005) for x in (-.07, 0, .07)]]
    return group(out, at, turn, size)

def smooth(p): return pieces.smooth_(p)
def guitar(at=(0, 0, 0), turn=(0, 0, 0), size=1):
    """Its foot is at 0, its head at 2.2."""
    half = [(0, .02), (.30, .04), (.47, .24), (.44, .50), (.30, .68), (.33, .88), (.28, 1.04), (.10, 1.12)]; o = smooth(half + [(-x, z) for x, z in half[:0:-1]]); top = _wood("#c9822f", "#ffc874", 6); dark = _wood("#4a2210", "#7c3f1c", 5)
    out = [shape(o, .20, dark, bevel=.02), shape([(x * .95, (z - .57) * .95 + .57) for x, z in o], .02, top, (0, -.125, 0), bevel=.004), ring(.145, .018, GOLD, (0, -.14, .72)), disc(.13, .012, paint("#1a0d08", .6, .1), (0, -.138, .72), bevel=.002), box((.34, .03, .06), dark, (0, -.15, .32), bevel=.01)]
    out += [box((.105, .06, .98), paint("#2a150c", .3, .7), (0, -.13, 1.37), bevel=.012), *[box((.105, .012, .010), GOLD, (0, -.165, .98 + k * .085 - k * k * .0012), bevel=.002) for k in range(10)], box((.17, .06, .32), dark, (0, -.11, 1.98), (-8, 0, 0), bevel=.03), *[rod(.022, (s * .07, -.10, z), (s * .15, -.10, z), GOLD) for s in (-1, 1) for z in (1.90, 1.98, 2.06)]]
    out += [rod(.0045, (x, -.178, .32), (x * .72, -.172, 1.86), paint("#ffffff", .2, .5, .6)) for x in (-.040, -.024, -.008, .008, .024, .040)]; return group(out, at, turn, size)

def flute(at=(0, 0, 0), turn=(0, 0, 0), size=1):
    s = paint("#dfe9f8", .12, 1, .16, .75); g = GOLD; out = [rod(.075, (-1.1, 0, 0), (1.1, 0, 0), s, bevel=.01), *[ring(.078, .016, g, (x, 0, 0), (0, 90, 0)) for x in (-1.08, -.50, .74, 1.08)], lathe([(0, 0), (.12, 0), (.12, .03), (.05, .05), (0, .05)], s, (-.80, -.02, .05)), disc(.035, .02, _n(), (-.80, -.02, .105), (0, 0, 0))]
    out += [disc(.072, .05, g if k % 3 == 0 else s, (-.30 + k * .165, -.03, .085), (20, 0, 0), bevel=.014) for k in range(7)] + [rod(.014, (-.38, -.02, .075), (.80, -.02, .075), g)]; return group(out, at, turn, size)

def trumpet(at=(0, 0, 0), turn=(0, 0, 0), size=1):
    g = _g(); out = [line([(-.95, 0, .12), (.30, 0, .12)], .046, g, smooth=False), group([lathe([(.046, 0), (.055, .26), (.09, .46), (.17, .62), (.36, .74), (.38, .74), (.36, .72), (.15, .60)], g)], (.28, 0, .12), (0, 90, 0)), ring(.365, .022, g, (1.01, 0, .12), (0, 90, 0))]
    out += [line([(.30, 0, .12), (-.44, 0, .12)], .046, g, smooth=False), line([(.28, .02, -.20), (.44, .02, -.14), (.50, .02, -.04), (.44, .02, .06), (.28, .02, .12)], .042, g), line([(.28, .02, -.20), (-.38, .02, -.20)], .042, g, smooth=False), line([(-.38, .02, -.20), (-.54, .02, -.14), (-.60, .02, -.04), (-.54, .02, .06), (-.40, .02, .12)], .042, g), lathe([(.05, 0), (.10, .10), (.105, .12), (.07, .11)], g, (-.94, 0, .12), (0, -90, 0))]
    for k in range(3): x = -.20 + k * .17; out += [rod(.066, (x, -.02, -.32), (x, -.02, .24), g), ring(.068, .012, _w(), (x, -.02, .22), (0, 0, 0)), rod(.02, (x, -.02, .24), (x, -.02, .36), g), disc(.052, .03, _w(), (x, -.02, .37), (0, 0, 0), bevel=.01)]
    return group(out, at, turn, size)

def rose(at=(0, 0, 0), turn=(0, 0, 0), size=1):
    r = paint("#e8324a", .34, .6, .22); leaf = paint("#2f9e5c", .4, .6, .14); out = [ball(.17, r, (0, 0, .02), (1, 1, 1.1))]
    for ringed, (n, far, up, s) in enumerate(((3, .09, .06, .17), (5, .17, .0, .20), (6, .25, -.07, .22))):
        for k in range(n): a = k * 360 / n + ringed * 31; out.append(ball(s, r, (far * cos(a), far * sin(a), up), (.75, .75, .92)))
    out += [line([(0, 0, -.16), (.03, 0, -.60), (-.04, 0, -1.2)], .034, leaf), *[group([ball(.20, leaf, (0, 0, 0), (.5, .16, 1.1))], (s * .17, 0, z), (0, s * 52, 0)) for s, z in ((1, -.55), (-1, -.78))]]; return group(out, at, turn, size)

def sea(y0=-3.4, y1=9, wide=9, calm=.10, color="#1560c8"):
    """Real waves, lower and lower towards the sky."""
    nx, ny = 150, 190; v, f = [], []
    for j in range(ny):
        y = y0 + (y1 - y0) * j / (ny - 1)
        for i in range(nx): x = -wide + 2 * wide * i / (nx - 1); v.append((x, y, calm * (math.sin(y * 2.6 + x * .5 + math.sin(x * .9)) * .55 + math.sin(y * 5.3 - x * 1.3) * .22 + math.sin(x * 3.1 + y * 3.7) * .14 + math.sin(x * 7.3 - y * 8.1) * .07)))
    f = [(a, a + 1, a + nx + 1, a + nx) for j in range(ny - 1) for a in range(j * nx, j * nx + nx - 1)]; me = bpy.data.meshes.new("sea"); me.from_pydata(v, [], f); me.update(); me.polygons.foreach_set("use_smooth", [True] * len(me.polygons)); return kit._put(bpy.data.objects.new("sea", me), paint(color, .07, 1, .05))


# ---------- the covers ----------
@song
def cover_sea():
    stage(eye=(0, -8.8, 2.1), look=(0, 0, 1.0), lens=56, floor=False, blur=.06); clear_wall(); sky(night((.70, .27)), much=1.15); sea(calm=.13)
    group([*steps(2.9, 1.5, .2)], (-.72, .1, .20)); harp((-.78, .1, .20), (0, 0, 14), 1.02); kit._lamp((3.0, 6.5, 4.2), (0, 0, .6), (1.2, 1.2), 900, (.62, .80, 1))

def terrace(r, color, at=(0, 0, 0)):
    """A round polished floor with a gold edge, on a step of marble."""
    x, y, z = at; disc(r, .10, paint(color, .07, 1, .02), (x, y, z - .05), (0, 0, 0), bevel=.02); ring(r + .01, .035, GOLD, (x, y, z - .03), (0, 0, 0)); disc(r + .34, .16, MARBLE, (x, y, z - .19), (0, 0, 0), bevel=.03); disc(r + .68, .16, MARBLE, (x, y, z - .35), (0, 0, 0), bevel=.03)

@song
def cover_night():
    stage(eye=(0, -8.8, 2.35), look=(0, 0, .98), lens=60, floor=False, blur=.05); clear_wall(); sky(SKY / "olympus-still.webp", (.44, .16, 1, .86), much=2.5); terrace(1.72, "#0c2a6e", (-.55, .35, 0))
    grand((-.52, .15, 0), (0, 0, -24), 1.10); kit._lamp((-3, -5, 5), (-.4, 0, .9), (2, 2), 320, (1, .9, .75))

@song
def cover_morning():
    from PIL import Image
    import numpy as np
    w, h = 1080, 675; im = np.asarray(Image.open(SKY / "phone-sunset.webp").convert("RGB").crop((0, 1420, 1080, 2095)), np.float32) * 1.25; y, x = np.mgrid[:h, :w]; d = np.hypot(x - .60 * w, y - .41 * h) / h; up = 1 - np.clip((im.max(2) - 150) / 60, 0, 1) * (y > .40 * h)
    # The sun comes up beside the temple: a gold disc, and its light over the whole sky.
    im += (np.array((255, 176, 84)) * np.exp(-d * 3.1)[..., None] + np.array((90, 44, 40)) * (1 - y / h)[..., None]) * np.clip(1.5 - y / h * 1.6, 0, 1)[..., None]; im = np.where((d < .085)[..., None] & (y < .44 * h)[..., None], np.array((255, 244, 206)), im)
    stage(eye=(0, -8.8, 2.1), look=(0, 0, 1.06), lens=58, floor=False, blur=.05); clear_wall(); sky(Image.fromarray(im.clip(0, 255).astype("uint8")), much=1.35); terrace(1.5, "#7a4a2c", (-.80, .30, 0))
    guitar((-1.10, .12, .04), (-9, 13, 10), 1.02); box((.9, .5, .46), MARBLE, (-1.04, .62, .23), bevel=.04); kit._lamp((3.0, 4.5, 2.4), (-.6, 0, 1), (1.4, 1.4), 1100, (1, .66, .32)); leaf = paint("#3fae6a", .4, .6, .12)
    flower = lambda x, y, c, s: group([line([(0, 0, 0), (.03, 0, .22), (0, 0, .44)], .020, leaf), *[group([ball(.13, leaf, (0, 0, .10), (.34, .14, 1))], (0, 0, .02), (0, t, 0)) for t in (-38, 34)], *[ball(.095, paint(c, .35, .7, .22), (.13 * sin(a), 0, .48 + .13 * cos(a)), (1, .5, 1)) for a in range(0, 360, 60)], ball(.075, GOLD, (0, -.05, .48))], (x, y, 0), (-12, 0, 0), s)
    flower(-.42, -.50, "#ffffff", .84); flower(-.16, -.22, "#ff9fc0", 1.02); flower(.08, -.52, "#fff0b0", .74)

@song
def cover_focus():
    """A keyboard that runs away into the night, and her orb over it."""
    stage(eye=(0, -7.6, 2.5), look=(0, 0, .74), lens=52, floor=False, blur=.16); clear_wall(); sky(SKY / "galaxy-still.webp", (.10, .12, .90, 1), much=1.25)
    white, black = paint("#eef5ff", .16, 1, .20), paint("#0a1226", .10, 1, .03); way = lambda u: (-2.9 + 5.2 * u + .9 * math.sin(u * 3.0), -2.6 + 7.4 * u ** 1.25, .30 + .18 * math.sin(u * 5))
    for k in range(44):
        u = k / 44; a, b = Vector(way(u)), Vector(way(u + 1 / 44)); d = b - a; t = math.degrees(math.atan2(d.y, d.x)); wide = d.length * .95; group([box((wide, 1.06, .14), white, bevel=.025)], a, (0, 0, t))
        if k % 7 not in (2, 6): group([box((wide * .56, .62, .14), black, (d.length * .5, .24, .11), bevel=.03)], a, (0, 0, t))
    from PIL import Image
    im = Image.open(SKY / "orb-still.webp").convert("RGBA"); image = bpy.data.images.load(str(SKY / "orb-still.webp")); m = shine(image, 1.5); t = m.node_tree; n = next(x for x in t.nodes if x.type == "TEX_IMAGE"); em = next(x for x in t.nodes if x.type == "EMISSION"); out = next(x for x in t.nodes if x.type == "OUTPUT_MATERIAL"); none = t.nodes.new("ShaderNodeBsdfTransparent"); mix = t.nodes.new("ShaderNodeMixShader")
    t.links.new(n.outputs[1], mix.inputs[0]); t.links.new(none.outputs[0], mix.inputs[1]); t.links.new(em.outputs[0], mix.inputs[2]); t.links.new(mix.outputs[0], out.inputs[0]); o = kit._made(bpy.ops.mesh.primitive_plane_add, size=2.8); kit._put(o, None, smooth=False); o.data.materials.append(m); o.location = (-.62, 1.6, 1.46); o.rotation_euler = kit.S.camera.rotation_euler; kit._lamp((-.55, .9, 1.7), (-.2, -.6, .3), (.8, .8), 120, (.45, .78, 1))


# ---------- the things ----------
def alone(wide=2.0): kit.CLEAR = True; front(wide, False)
@song
def music_piano(): group([grand(body=paint("#eef4ff", .12, 1, .16))], (.04, 0, -.96), (22, 0, -26), .86)
@song
def music_harp(): harp((-.06, 0, -1.0), (0, 0, 16), .92)
@song
def music_fan():
    """The fan of the Smart home page, with its blades in it."""
    pieces.house_fan(); pieces.house_blades()
@song
def music_flute(): group([flute()], (0, 0, 0), (0, -42, 0)).scale = (1.02, 1.75, 1.75)
@song
def music_trumpet(): trumpet((-.02, 0, -.02), (-4, -24, -14), .94)
@song
def music_rose():
    """A rose on the keys, for Elise."""
    group([*[box((.245, .66, .12), _w(), (-.75 + k * .25, 0, 0), bevel=.03) for k in range(7)], *[box((.14, .40, .12), _n(), (-.625 + k * .25, .13, .11), bevel=.03) for k in (0, 1, 3, 4, 5)]], (0, .1, -.52), (38, 0, 0), 1.06); rose((.30, -.5, .36), (18, 52, 0), .98)
@song
def music_wave():
    """A wave that is about to break."""
    b, l, w = paint("#1f6ce6", .10, 1, .22), paint("#56c4ff", .10, 1, .40), _w()
    def crest(r, m, y, s=1): return [line([(-.96, y, -.58), (-.70, y, -.50), (-.46, y, -.22), (-.28, y, .18), (.02, y, .46), (.36, y, .48), (.58, y, .28), (.60, y, .04), (.44, y, -.06), (.32, y, .04)], r, m, taper=[1.5, 1.6, 1.7, 1.6, 1.35, 1.1, .9, .7, .5, .3])]
    group([*crest(.20, b, .1), *[o for o in crest(.07, l, -.20)], *[line([(x0, -.24, -.70 + .05 * k), (x0 + .5, -.24, -.60 + .05 * k), (x0 + 1.0, -.24, -.70 + .05 * k), (x0 + 1.5, -.24, -.62)], .12, b if k else l) for k, x0 in ((0, -.74), (1, -.60))], *[ball(r, w, (x, -.22, z)) for x, z, r in ((.66, .34, .13), (.70, .12, .10), (.50, -.12, .09), (.44, .56, .13), (.18, .62, .10), (.72, -.10, .06), (.84, .24, .06))]], (-.02, 0, .04), (0, 0, 0), .98)
@song
def music_phones():
    """Headphones."""
    b, g = _b(), _g(); arc = [(.68 * cos(a), 0, .10 + .72 * sin(a)) for a in range(0, 181, 12)]; group([line(arc, .085, b), line([(x * .90, -.05, z * .90 + .01) for x, y, z in arc[2:-2]], .045, _w()), *[o for s in (-1, 1) for o in (rod(.05, (s * .68, 0, .14), (s * .68, 0, -.12), g), group([disc(.34, .26, b, turn=(0, 90, 0), bevel=.08), disc(.25, .30, g, (s * .02, 0, 0), (0, 90, 0), bevel=.04), disc(.32, .16, _w(), (-s * .17, 0, 0), (0, 90, 0), bevel=.07)], (s * .66, 0, -.34), (0, 0, -s * 6)))]], (0, 0, -.04), (-6, 0, 24), 1.05)


if __name__ == "__main__":
    folder = Path(sys.argv[1]).resolve(); folder.mkdir(parents=True, exist_ok=True)
    for name in sys.argv[2:] or ALL:
        t = time.time(); large = name.startswith("cover"); kit.CLEAR = not large
        if not large: alone(2.1)
        ALL[name](); shoot(folder / f"{name}.png", 960 if large else 288, 72 if large else 48, .625 if large else 1, None if large else lambda path: None); print(f"{name} {time.time() - t:.0f}s", flush=True)
