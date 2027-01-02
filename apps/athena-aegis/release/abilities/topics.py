"""TOPIC-3D-1: what Wikipedia's first page offers, as small scenes of their own.

    python release/abilities/topics.py <folder> [name...] [--size 960] [--spp 96]
    python release/abilities/topics.py --pack <folder> ui/assets/topics

The black hole is not built but counted out: light is followed past it, one ray for every dot, as its pull bends it.
Northern lights are the sky over the calendar's valley in December (months.py 12, kept as <folder>/valley.png).
"""
import math, sys, time
from pathlib import Path
import numpy as np
from scipy.interpolate import make_interp_spline
from scipy.ndimage import gaussian_filter, map_coordinates
from PIL import Image, ImageDraw


def pack(source, home):
    for file in sorted(Path(source).glob("*.png")):
        if file.stem == "valley": w, h = (im := Image.open(file)).size; im = im.crop((round(w * .30), 0, w, round(w * .70 * .625)))
        else: im = Image.open(file)
        name = "northern-lights" if file.stem == "valley" else file.stem; out = Path(home) / f"{name}.webp"; im.convert("RGB").resize((640, 400), Image.LANCZOS).save(out, "WEBP", quality=84, method=6); print(name, out.stat().st_size // 1000, "KB")


if "--pack" in sys.argv: pack(*sys.argv[2:4]); sys.exit()
sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy
import kit
from kit import *
from mathutils import Vector

arg = lambda name, other: int(sys.argv[sys.argv.index(name) + 1]) if name in sys.argv else other
SIZE, SPP, OUT = arg("--size", 960), arg("--spp", 96), Path(sys.argv[1]).resolve(); SCENES = {}
def scene(f): SCENES[f.__name__.replace("_", "-")] = f; return f
def soft(dice, cells, shape): return map_coordinates(dice.standard_normal((int(shape[0] / cells) + 5, int(shape[1] / cells) + 5)), np.meshgrid(np.arange(shape[0]) / cells + 1, np.arange(shape[1]) / cells + 1, indexing="ij"), order=3)


def mesh(name, v, f, m, colors=None, smooth=True):
    v, f = np.asarray(v, np.float32).reshape(-1, 3), np.asarray(f, np.int32); me = bpy.data.meshes.new(name); me.from_pydata(v.tolist(), [], f.tolist()); me.update(); me.polygons.foreach_set("use_smooth", [smooth] * len(f))
    if colors is not None: a = me.color_attributes.new("tone", "FLOAT_COLOR", "POINT"); a.data.foreach_set("color", np.asarray(colors, np.float32).ravel())
    me.materials.append(m); o = bpy.data.objects.new(name, me); kit.S.collection.objects.link(o); return o
def field(xs, ys, z): h, w = z.shape; n = np.arange(w * h).reshape(h, w); return np.stack([xs, ys, z], -1), np.stack([n[:-1, :-1], n[:-1, 1:], n[1:, 1:], n[1:, :-1]], -1).reshape(-1, 4)


def toned(rough=.9, glow=0., bump=None):
    """Takes its color from the mesh; the fourth value of it is how much it glows."""
    m, t, b = kit._principled("toned", Roughness=rough, Specular_IOR_Level=.2); a = t.nodes.new("ShaderNodeVertexColor"); a.layer_name = "tone"; t.links.new(a.outputs[0], b.inputs["Base Color"])
    if glow: k = t.nodes.new("ShaderNodeMath"); k.operation = "MULTIPLY"; k.inputs[1].default_value = glow; t.links.new(a.outputs[1], k.inputs[0]); t.links.new(a.outputs[0], b.inputs["Emission Color"]); t.links.new(k.outputs[0], b.inputs["Emission Strength"])
    if bump:
        x = t.nodes.new("ShaderNodeTexNoise"); x.inputs["Scale"].default_value = bump[0]; x.inputs["Detail"].default_value = 8; c = t.nodes.new("ShaderNodeTexCoord"); q = t.nodes.new("ShaderNodeMapping"); q.inputs["Scale"].default_value = bump[2] if len(bump) > 2 else (1, 1, 1); t.links.new(c.outputs["Object"], q.inputs[0]); t.links.new(q.outputs[0], x.inputs["Vector"])
        y = t.nodes.new("ShaderNodeBump"); y.inputs["Strength"].default_value = .9; y.inputs["Distance"].default_value = bump[1]; t.links.new(x.outputs[0], y.inputs["Height"]); t.links.new(y.outputs[0], b.inputs["Normal"])
    return m


def outside(eye, look, lens, sky, sun=None, power=3., tint=(1, 1, 1), stars=False):
    """Open air: a sky of colors from the ground up, and the Sun."""
    stage(eye, look, lens, blur=0, floor=False); S = kit.S
    for o in list(S.objects):
        if o.type != "CAMERA": bpy.data.objects.remove(o)
    w = S.world; t = w.node_tree; ramp = next(n for n in t.nodes if n.type == "VALTORGB"); e = ramp.color_ramp.elements
    while len(e) > 2: e.remove(e[1])
    for k, (at, color) in enumerate(sky): q = e[0] if k == 0 else e[-1] if k == len(sky) - 1 else e.new(at); q.position = .5 + at / 2; q.color = rgb(color)
    co = next(n for n in t.nodes if n.type == "TEX_COORD"); up = next(n for n in t.nodes if n.type == "SEPXYZ"); half = t.nodes.new("ShaderNodeMath"); half.operation = "MULTIPLY_ADD"; half.inputs[1].default_value = half.inputs[2].default_value = .5; t.links.new(up.outputs[2], half.inputs[0]); t.links.new(half.outputs[0], ramp.inputs[0])
    S.camera.data.clip_end = 9000
    if stars:
        v = t.nodes.new("ShaderNodeTexVoronoi"); v.inputs["Scale"].default_value = 210; t.links.new(co.outputs["Generated"], v.inputs["Vector"]); s = t.nodes.new("ShaderNodeMath"); s.operation = "LESS_THAN"; s.inputs[1].default_value = .075; t.links.new(v.outputs["Distance"], s.inputs[0]); mix = t.nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"; mix.blend_type = "ADD"; mix.inputs[0].default_value = 1; b = t.nodes.new("ShaderNodeMix"); b.data_type = "RGBA"; b.inputs[7].default_value = (.7, .8, 1, 1); b.inputs[6].default_value = (0, 0, 0, 1)
        t.links.new(s.outputs[0], b.inputs[0]); t.links.new(ramp.outputs[0], mix.inputs[6]); t.links.new(b.outputs[2], mix.inputs[7]); t.links.new(mix.outputs[2], t.nodes["Background"].inputs[0])
    if sun: d = bpy.data.lights.new("sun", "SUN"); d.energy = power; d.color = tint; d.angle = .02; o = bpy.data.objects.new("sun", d); o.rotation_euler = (-Vector(sun)).to_track_quat("-Z", "Y").to_euler(); S.collection.objects.link(o)


@scene
def ancient_egypt():
    outside((6, -96, 7.5), (1, 0, 15.5), 44, ((0, "#ffc27a"), (.10, "#f39a6a"), (.26, "#9a6aa0"), (.55, "#2f4a94"), (1, "#14265e")), sun=(-.80, -.52, .34), power=4.6, tint=(1, .72, .42)); dice = np.random.default_rng(5)
    rows_ = np.concatenate([np.linspace(-90, 0, 260), np.linspace(.5, 260, 260)]); ys = np.repeat(rows_[:, None], 520, 1); xs = np.linspace(-1, 1, 520)[None] * (ys + 110) * 1.0
    wave = lambda a, b, k: (1 - np.abs(np.sin(xs / a + ys / b + k + 1.1 * np.sin(ys / (b * 1.7) + xs / (a * 2.6)))))
    z = (2.6 * wave(23, 17, .6) + 1.1 * wave(11, 9, 2)) * np.clip((-ys - 14) / 40, 0, 1) + 3.5 * wave(60, 44, 1) * np.clip((ys - 70) / 90, 0, 1) - 1.1; m = np.clip(.5 + .2 * soft(dice, 30, xs.shape), 0, 1)[..., None]; tone = np.array(rgb("#e7b26e")) * m + np.array(rgb("#cf9350")) * (1 - m)
    v, f = field(xs, ys, z); mesh("sand", v, f, toned(.95, bump=(1.2, .18, (.5, 2.4, 1))), tone.reshape(-1, 4))
    stone = toned(.9, bump=(.9, .25)); yaw = math.radians(33); cy_, sy_ = math.cos(yaw), math.sin(yaw)
    for x, y, wide, high, rows in ((-5, 24, 40, 29, 62), (27, 46, 30, 21, 48), (-40, 66, 32, 23, 48), (17.5, 12, 7, 5, 16)):
        v, f, c = [], [], []; step = high / rows
        for r in range(rows):
            half = wide / 2 * (1 - r / rows); n = max(2, int(half * 2 / (step * 1.5)))
            for side in range(4):
                for k in range(n):   # every block by itself, each a little further in or out
                    a, b = -half + k * 2 * half / n + .02, -half + (k + 1) * 2 * half / n - .02; out = half + (dice.random() - .5) * step * .45; zz = r * step; q = [(a, -out, zz), (b, -out, zz), (b, -out, zz + step * .97), (a, -out, zz + step * .97), (a, -out + step * 1.2, zz + step * .97), (b, -out + step * 1.2, zz + step * .97)]
                    for _ in range(side): q = [(-py, px, pz) for px, py, pz in q]
                    i = len(v); v += [(x + px * cy_ - py * sy_, y + px * sy_ + py * cy_, pz - .5) for px, py, pz in q]; f += [[i, i + 1, i + 2, i + 3], [i + 3, i + 2, i + 5, i + 4]]; c += [np.array(rgb("#ddb073")) * (.86 + .24 * dice.random())] * 6
            if r % 3 == 0: i = len(v); v += [(x + (s * cy_ - t_ * sy_) * (half - step), y + (s * sy_ + t_ * cy_) * (half - step), r * step) for s, t_ in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; f.append([i, i + 1, i + 2, i + 3]); c += [np.array(rgb("#7a5a38"))] * 4
        mesh("pyramid", v, f, stone, c, False)
    leaf, wood = paint("#3c5a2c", .7, 0), paint("#6e4c30", .8, 0)
    for x, y, tall, lean in ((-25, -24, 11, .12), (-28.5, -22, 8.5, -.10), (-22, -19, 7, .22), (26, -30, 9.5, -.14), (29, -27, 7, .1)):
        top = (x + lean * tall, y, tall); line([(x, y, -1.5), (x + lean * tall * .25, y, tall * .4), top], .28, wood)
        for k in range(15):
            a = k / 15 * 6.283 + dice.random() * .3; far = tall * .36; d = np.array([math.cos(a), math.sin(a), 0]); s = np.array([-d[1], d[0], 0]); v, f = [], []; pts = [np.array(top) + d * far * t + np.array([0, 0, far * (.75 * t - (1.25 + .3 * dice.random()) * t * t)]) for t in np.linspace(0, 1, 9)]
            for j, p in enumerate(pts):
                w_ = .55 * math.sin(min(1, j / 8 + .12) * math.pi) ** .6; v += [p - s * w_ - [0, 0, w_ * .7], p, p + s * w_ - [0, 0, w_ * .7]]
            for j in range(8): f += [[j * 3, j * 3 + 1, j * 3 + 4, j * 3 + 3], [j * 3 + 1, j * 3 + 2, j * 3 + 5, j * 3 + 4]]
            mesh("frond", v, f, leaf)


@scene
def chocolate():
    stage(eye=(0, -7.6, 2.3), look=(.16, 0, 1.0)); dark = kit._principled("chocolate", Base_Color=rgb("#4a2413"), Roughness=.28, Coat_Weight=.55, Coat_Roughness=.16, Subsurface_Weight=.08, Subsurface_Radius=(.3, .1, .05))[0]; w = .47
    def square(x, z, m=dark): return [box((w * .99, .17, w * .99), m, (x, 0, z), bevel=.012), shape([(x + sx * (w * .5 - .045) , z + sz * (w * .5 - .045)) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))], .05, m, (0, -.095, 0), bevel=.035), shape([(x + sx * (w * .5 - .115), z + sz * (w * .5 - .115)) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))], .02, m, (0, -.135, 0), bevel=.018)]
    bar = []
    for c in range(4):
        for r in range(4):
            if (c, r) in ((3, 3), (2, 3)): continue
            bar += square((c - 1.5) * w, .28 + r * w)
    dice = np.random.default_rng(4); n = 150; us = np.linspace(-1, 1, n); xs, zs = np.meshgrid(us * 1.03, np.linspace(-.02, .92, 90)); torn = .07 * soft(dice, 7, (1, n))[0] + .05 * soft(dice, 2.5, (1, n))[0]; zs = zs * (1 + torn[None] * (zs > .5) * (zs - .5) * 2); fold = (soft(dice, 9, xs.shape) * .030 + np.abs(soft(dice, 5, xs.shape)) * .030) * np.clip(.2 + zs, 0, 1); ys = -.20 - fold - .10 * np.clip((zs - .74) / .2, 0, 1) ** 2 + .2 * np.clip((np.abs(xs) - .96) / .07, 0, 1)
    v, f = field(xs, ys, zs); leaf = mesh("foil", v, f, mat(GOLD)); th = leaf.modifiers.new("thick", "SOLIDIFY"); th.thickness = .008; bar.append(leaf)
    bar += [plate(2.10, .50, paint("#16397f", .3, .7), (0, -.285, .30), deep=.02, round_=.02), *[box((2.10, .012, .022), GOLD, (0, -.30, .30 + q * .205), bevel=.003) for q in (-1, 1)], disc(.135, .03, GOLD, (0, -.305, .30)), ball(.085, dark, (0, -.325, .30), (.62, .35, 1)), *[line([(q * .30, -.30, .30), (q * .62, -.30, .36), (q * .92, -.30, .30)], .008, GOLD) for q in (-1, 1)]]
    group(bar, (-.30, .2, .03), (-13, 0, 17)); group(square(0, 0), (1.17, -.35, .30), (-24, 22, -24)); group(square(0, 0), (1.42, -.95, .115), (-90, 0, 31))
    for k in range(16): box([.03 + .05 * random.random()] * 3, dark, (random.uniform(.7, 1.9), random.uniform(-1.3, -.5), .03), (random.random() * 90,) * 3, bevel=.008)


@scene
def leonardo_da_vinci():
    stage(eye=(0, -7.3, 2.7), look=(0, 0, 1.06), back=(.30, .15, .045)); wood, old = paint("#8a5a30", .55, .15), paint("#5e3b20", .6, .1); dice = np.random.default_rng(2)
    page = Image.new("RGB", (1400, 1000), "#e8cf9c"); d = ImageDraw.Draw(page); spots = (soft(dice, 90, (1000, 1400)) * 9 + soft(dice, 22, (1000, 1400)) * 4)[..., None]; page = Image.fromarray(np.clip(np.asarray(page, np.float32) + spots, 0, 255).astype(np.uint8)); d = ImageDraw.Draw(page); ink = "#6b4220"
    d.ellipse((450, 150, 1150, 850), outline=ink, width=4); d.rectangle((520, 205, 1080, 790), outline=ink, width=3); [d.line([(k, 0), (k, 1000)], fill="#d9bb84", width=1) for k in range(0, 1400, 70)]
    for side in (40, 1190):
        for k in range(26): y = 60 + k * 34; pts = [(side + q * 9, y + 5 * math.sin(q * 1.9 + k) * (.4 + dice.random())) for q in range(int(13 + 6 * dice.random()))]; d.line(pts, fill=ink, width=3)
    page.save(OUT / "page.jpg") if OUT.exists() else None; o = plate(4.7, 3.3, kit.picture(OUT / "page.jpg", .05), (0, .1, .012), (-90, 0, 0), deep=.02, round_=.03)
    lathe([(0, 0), (.92, 0), (.95, .03), (.95, .09), (.90, .11), (0, .11)], wood, (0, 0, .26)); ring(.95, .02, GOLD, (0, 0, .32), (0, 0, 0)); [rod(.045, (.72 * math.cos(a), .72 * math.sin(a), .26), (.84 * math.cos(a), .84 * math.sin(a), .03), old, .035) for a in np.linspace(0, 6.283, 7)[:-1]]
    rod(.055, (0, 0, .35), (0, 0, 2.02), wood, .035); ball(.07, GOLD, (0, 0, 2.05)); rod(.10, (0, 0, .37), (0, 0, .50), old); ring(.10, .018, GOLD, (0, 0, .50), (0, 0, 0))
    # The sail climbs round the mast and grows narrower.
    turns, n, k = 1.72, 220, 16; t = np.linspace(0, 1, n); a = -2.2 + t * turns * 6.283; far = 1.18 * (1 - t) ** .8 + .30; rise = .62 + 1.22 * t; r = np.linspace(.05, 1, k); sag = .05 * np.sin(r * math.pi)[None] * (1 + .5 * np.sin(a * 6)[:, None]); xs, ys, zs = (far[:, None] * r[None]) * np.cos(a)[:, None], (far[:, None] * r[None]) * np.sin(a)[:, None], rise[:, None] - sag + .10 * r[None]
    linen, tt, bb = kit._principled("linen", Base_Color=rgb("#f1e0bd"), Roughness=.8, Subsurface_Weight=.3, Sheen_Weight=.3); v, f = field(xs, ys, zs); mesh("sail", v, f, linen); rim = list(zip(xs[:, -1], ys[:, -1], zs[:, -1])); line([tuple(map(float, p)) for p in rim[::4]], .018, GOLD)
    for q in range(6, n, 15): line([(0, 0, float(rise[q])), *[tuple(float(u[q, j]) for u in (xs, ys)) + (float(zs[q, j]) + .012,) for j in (5, 10, 15)]], .011, wood)
    for q in range(4): c = q / 4 * 6.283 + .5; line([(0, 0, 1.96), (.86 * math.cos(c), .86 * math.sin(c), .38)], .005, old, smooth=False)


@scene
def octopus():
    stage(eye=(0, -8.4, 2.5), look=(0, 0, 1.0), back=(.03, .30, .55)); skin, t, b = kit._principled("skin", Roughness=.30, Coat_Weight=.6, Coat_Roughness=.12, Subsurface_Weight=.25, Subsurface_Radius=(.4, .12, .08)); x = t.nodes.new("ShaderNodeTexNoise"); x.inputs["Scale"].default_value = 5; x.inputs["Detail"].default_value = 5; r = t.nodes.new("ShaderNodeValToRGB"); e = r.color_ramp.elements; e[0].position, e[0].color = .38, rgb("#c93c2c"); e[1].position, e[1].color = .66, rgb("#ff9a62"); c = t.nodes.new("ShaderNodeTexCoord"); t.links.new(c.outputs["Object"], x.inputs["Vector"]); t.links.new(x.outputs[0], r.inputs[0]); t.links.new(r.outputs[0], b.inputs["Base Color"])
    pale = paint("#ffd9c0", .35, .5)
    def grown(points, n=60): at = np.cumsum([0, *np.hypot(*np.diff(np.array(points), axis=0).T)]); q = make_interp_spline(at, np.array(points), 3)(np.linspace(0, at[-1], n)); return [(max(0, float(a)), float(b)) for a, b in q]
    lathe(grown([(.30, -.22), (.42, -.06), (.47, .14), (.46, .32), (.50, .50), (.64, .78), (.71, 1.04), (.63, 1.30), (.36, 1.49), (0, 1.54)]), skin, (0, .10, .70), (-14, 7, 0)); lathe(grown([(.92, .0), (.72, .07), (.56, .22), (.47, .40), (.40, .60), (.2, .66)]), skin, (0, .05, .38))
    for s in (-1, 1): ball(.19, skin, (s * .36, -.26, 1.00)); ball(.135, paint("#ffdf94", .08, 1), (s * .375, -.345, 1.02)); ball(.085, paint("#07101f", .05, 1), (s * .375, -.445, 1.03), (1.05, .45, .62)); ball(.020, LIGHT, (s * .375 - .035, -.492, 1.062)); ball(.155, skin, (s * .375, -.315, 1.065), (1.04, 1, .86))
    for k, (reach, turn, lift, curl) in enumerate(((1.72, 4, .0, .26), (1.62, 34, .34, .22), (1.25, 62, .0, .24), (.98, 82, .05, .17))):
        for s in (-1, 1):
            pts = []; steps = 14; a0 = math.radians(turn); dx, dy = s * math.cos(a0), -math.sin(a0)
            for j in range(steps):
                q = j / (steps - 1); far = .36 + reach * q ** .95; side = .13 * math.sin(q * 6 + k * 1.3) * q; pts.append((dx * far - dy * side * s, dy * far + dx * side * s, max(.11 - .05 * q, .52 * (1 - q) ** 2.4 + .10 + lift * math.sin(q * math.pi) + .05 * math.sin(q * 8 + k))))
            cx, cy, cz = pts[-1]; way = 1 if k != 3 else .55; pts += [(cx + s * way * curl * math.sin(a), cy - (1 - way) * curl * math.sin(a), cz + curl * (1 - math.cos(a)) * (1 - a / 13)) for a in np.linspace(.4, 5.0, 12)]; n = len(pts); thin = lambda j: .165 * (1 - .84 * (j / (n - 1)) ** .8); line(pts, .165, skin, taper=[thin(j) / .165 for j in range(n)])
            for j in range(2, n - 1):
                for h in (0, .5): u = [pts[j][i] * (1 - h) + pts[j + 1][i] * h for i in range(3)]; w = thin(j + h); ball(w * .38, pale, (u[0], u[1] - w * .84, u[2] + w * (.25 if j > steps else -.15)), (1, .5, 1))
    for _ in range(26): ball(random.uniform(.018, .07), GLASS, (random.choice((-1, 1)) * random.uniform(.5, 2.3), random.uniform(-.8, 1.2), random.uniform(.5, 2.5)))


@scene
def samurai():
    stage(eye=(0, -7.9, 2.2), look=(0, 0, 1.04)); steel, gold, red, navy = paint("#1b2c55", .22, .9, .02, .5), GOLD, paint("#b3211f", .3, .7), NAVY
    disc(1.16, .05, paint("#d5281f", .45, .3, .35), (0, 1.1, 1.18)); ring(1.17, .022, gold, (0, 1.06, 1.18))
    dome = [(.66 * math.cos(a), .58 * math.sin(a)) for a in np.linspace(0, math.pi / 2, 16)]; lathe(dome + [(0, .58)], steel, (0, 0, 1.28))
    for k in range(18):
        a = k / 18 * 6.283; line([((r + .008) * math.cos(a), (r + .008) * math.sin(a), 1.285 + z) for r, z in dome[:-1]], .012, gold)
    lathe([(.0, .0), (.10, 0), (.12, .03), (.07, .06), (.05, .10), (0, .11)], gold, (0, 0, 1.85)); ring(.665, .032, gold, (0, 0, 1.285), (0, 0, 0))
    def skirt(r0, r1, z0, z1, m, half=2.5, thick=.03):
        n = 90; v, f = [], []; a = np.linspace(-half, half, n)
        for q in a: v += [(r0 * math.sin(q), r0 * math.cos(q), z0), ((r0 * .45 + r1 * .55) * math.sin(q), (r0 * .45 + r1 * .55) * math.cos(q), z0 * .42 + z1 * .58), (r1 * math.sin(q), r1 * math.cos(q), z1)]
        for j in range(n - 1): f += [[j * 3, j * 3 + 1, j * 3 + 4, j * 3 + 3], [j * 3 + 1, j * 3 + 2, j * 3 + 5, j * 3 + 4]]
        o = mesh("skirt", v, f, mat(m)); s = o.modifiers.new("thick", "SOLIDIFY"); s.thickness = thick; line([(r1 * math.sin(q), r1 * math.cos(q), z1) for q in a], .016, gold)
        for q in a[3::5]: line([((w_ + .004) * math.sin(q), (w_ + .004) * math.cos(q), h_) for w_, h_ in ((r0 * .8 + (r0 * .45 + r1 * .55) * .2, z0 * .884 + z1 * .116), (r0 * .45 + r1 * .55, z0 * .42 + z1 * .58), (r1 * .9 + (r0 * .45 + r1 * .55) * .1, z1 * .958 + z0 * .042))], .013, red, smooth=False)
    for k in range(5): skirt(.68 + k * .10, .82 + k * .11, 1.27 - k * .125, 1.10 - k * .125, steel if k % 2 == 0 else navy)
    # The brim over the eyes.
    n = 50; a = np.linspace(-1.12, 1.12, n); v = [p for q in a for p in ((.64 * math.sin(q), -.64 * math.cos(q), 1.30), (.90 * math.sin(q), -.92 * math.cos(q), 1.20))]; o = mesh("brim", v, [[j * 2, j * 2 + 1, j * 2 + 3, j * 2 + 2] for j in range(n - 1)], mat(navy)); o.modifiers.new("thick", "SOLIDIFY").thickness = .03; line([(.90 * math.sin(q), -.92 * math.cos(q), 1.20) for q in a], .020, gold)
    for s in (-1, 1):   # the two ears beside it, and the great horns
        horn = [(s * (.10 + .86 * math.sin(t * 1.55)), 1.50 + 1.02 * (1 - math.cos(t * 1.55)) * 1.05 - .06 * t) for t in np.linspace(0, 1, 18)]; inner = [(s * (.10 + .80 * math.sin(t * 1.5)) - s * .0, 1.50 + .17 * (1 - t) ** .7 + 1.02 * (1 - math.cos(t * 1.53)) * 1.06) for t in np.linspace(0, 1, 18)]; pts = horn + inner[::-1]; area = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(pts, pts[1:] + pts[:1])); shape(pts if area > 0 else pts[::-1], .03, gold, (0, -.78, -.06), bevel=.014)
    disc(.155, .05, gold, (0, -.82, 1.50)); disc(.115, .03, red, (0, -.855, 1.50))
    # The face: dark above, the red mask below.
    ball(.50, paint("#04070f", .5, .1), (0, .02, 1.02), (1, .95, 1.1)); lacquer = paint("#8f1517", .25, .8); ball(.48, lacquer, (0, -.09, .80), (.98, .98, .80)); lathe([(0, .20), (.045, .15), (.085, .03), (.07, -.02), (0, -.035)], lacquer, (0, -.555, .85), (-10, 0, 0)); ball(.24, lacquer, (0, -.30, .53), (1.25, .95, .62))
    for s in (-1, 1):
        ball(.05, WARM, (s * .175, -.465, 1.085), (1.7, .5, .5)); ball(.17, lacquer, (s * .26, -.41, .86), (1, .8, .85)); line([(s * .45, -.34, 1.00), (s * .28, -.545, .985), (s * .10, -.575, 1.01), (0, -.57, 1.05)], .018, gold)
        for q in range(3): line([(s * (.10 + .03 * q), -.60, .80 - .010 * q), (s * (.25 + .03 * q), -.61 + .02 * q, .775 - .012 * q), (s * (.40 + .03 * q), -.52 + .03 * q, .69 - .03 * q), (s * (.47 + .03 * q), -.43 + .03 * q, .68 - .05 * q)], .020, PEARL, taper=[1, 1, .7, .15])
        line([(s * .02, -.575, .655), (s * .12, -.56, .645), (s * .20, -.52, .60)], .030, paint("#05070c", .5, 0), taper=[1, .9, .3])
    line([(-.30, -.38, .50), (0, -.52, .43), (.30, -.38, .50)], .03, gold); box((1.3, .7, .16), MARBLE, (0, .1, .08), bevel=.03); rod(.16, (0, .05, .14), (0, .05, .6), NAVY)


@scene
def volcano():
    outside((0, -64, 6.0), (0, 0, 11.4), 44, ((0, "#5a2f4c"), (.08, "#3a2a58"), (.24, "#182a5e"), (.6, "#0b1638"), (1, "#060c22")), sun=(.7, -.5, .5), power=.55, tint=(.55, .72, 1), stars=True); dice = np.random.default_rng(11); n = 620
    xs, ys = np.meshgrid(np.linspace(-62, 62, n), np.linspace(-34, 60, n)); far = np.hypot(xs, ys * 1.02); turn = np.arctan2(ys, xs); ribs = sum(a * np.abs(np.sin(turn * k + p + .5 * np.sin(far / 4 + p))) for k, a, p in ((7, 1.0, .4), (13, .6, 1.7), (29, .25, .3))); high = 21.5 * np.exp(-far / 10.) * 1.14 - 2.9; high += (ribs - .9) * np.clip(far / 9, 0, 1) * np.exp(-far / 22) * 1.5 + .35 * soft(dice, 9, xs.shape) + .16 * soft(dice, 3.5, xs.shape); cup = np.clip((3.2 - far) / 2.2, 0, 1); high -= cup * 4.2; high = np.maximum(high, -2.5)
    tone = np.ones((n, n, 4)) * np.array(rgb("#3a3540")); tone[..., 3] = 0; tone[..., :3] *= (.7 + .5 * np.clip(soft(dice, 5, xs.shape), -1, 1)[..., None] * .5); hot, deep = np.array(rgb("#ff9a22")[:3]), np.array(rgb("#e8480a")[:3]); near = np.zeros((n, n))
    for start, bend, wide, long in ((-1.62, .16, .62, 27), (-2.35, -.25, .40, 21), (-.92, .28, .40, 23), (-1.15, -.3, .26, 15), (-1.95, .35, .28, 17)):
        mid = start + bend * np.sin(far / 4.3) * .5 + bend * np.sin(far / 9.) * .6; off = np.abs(np.angle(np.exp(1j * (turn - mid)))) * far; w = wide * (.75 + .25 * np.sin(far * 1.3)) * (1 + far / 26); near = np.maximum(near, np.clip(1.25 - off / w, 0, 1) * np.clip((long - far) / 5, 0, 1) * (far > 2.0)); high -= .5 * np.exp(-(off / (w * 1.3)) ** 2) * (far < long)
    near = np.maximum(near, cup * 1.0); k = np.clip(near * 1.5, 0, 1)[..., None]; heat = np.clip(near * 1.6 - .5, 0, 1)[..., None]; tone[..., :3] = tone[..., :3] * (1 - k) + (deep * (1 - heat) + hot * heat) * k; tone[..., 3] = near ** 1.2
    v, f = field(xs, ys, high); mesh("mountain", v, f, toned(.85, glow=2.1, bump=(1.4, .30)), tone.reshape(-1, 4)); sea, t, b = kit._principled("sea", Base_Color=(.004, .012, .035, 1), Roughness=.10); x = t.nodes.new("ShaderNodeTexNoise"); x.inputs["Scale"].default_value = .9; x.inputs["Detail"].default_value = 4; c = t.nodes.new("ShaderNodeTexCoord"); q = t.nodes.new("ShaderNodeMapping"); q.inputs["Scale"].default_value = (.5, 1.6, 1); y = t.nodes.new("ShaderNodeBump"); y.inputs["Distance"].default_value = .25; t.links.new(c.outputs["Object"], q.inputs[0]); t.links.new(q.outputs[0], x.inputs["Vector"]); t.links.new(x.outputs[0], y.inputs["Height"]); t.links.new(y.outputs[0], b.inputs["Normal"]); mesh("sea", [(-900, -80, -.6), (900, -80, -.6), (900, 1500, -.6), (-900, 1500, -.6)], [[0, 1, 2, 3]], sea)
    sparks = [paint("#ffb43a", .5, 0, 7), paint("#ff6a14", .5, 0, 6), paint("#ffe08a", .5, 0, 9)]
    for _ in range(620):   # what it throws into the air, drawn long by its speed
        a = dice.random() * 6.283; up = dice.uniform(7, 14.5); out = abs(dice.normal()) * 2.3; when = 1.25 * dice.random() ** 1.5 + .03; pos = lambda q: Vector((math.cos(a) * out * q, math.sin(a) * out * q * .6, 18.4 + up * q - 5.2 * q * q)); p, q = pos(when), pos(when + .045); r = dice.uniform(.03, .085); rod(r, p, q, sparks[dice.integers(3)], r * .5)
    for k in range(14): z = 16.6 + k * .42; ball(.44 * (1 - k / 15) + .08, sparks[2 if k < 4 else 0], (.16 * math.sin(k * 2.1), 0, z), (1, 1, 1.5))
    l = bpy.data.lights.new("fire", "POINT"); l.energy = 16000; l.color = (1, .38, .10); l.shadow_soft_size = 2; o = bpy.data.objects.new("fire", l); o.location = (0, -2, 23); kit.S.collection.objects.link(o)
    smoke = bpy.data.materials.new("smoke"); smoke.use_nodes = True; t = smoke.node_tree; out = t.nodes["Material Output"]; t.nodes.remove(t.nodes["Principled BSDF"]); vol = t.nodes.new("ShaderNodeVolumePrincipled"); vol.inputs["Color"].default_value = (.62, .55, .60, 1); vol.inputs["Anisotropy"].default_value = .2; x = t.nodes.new("ShaderNodeTexNoise"); x.inputs["Scale"].default_value = .24; x.inputs["Detail"].default_value = 7; x.inputs["Roughness"].default_value = .62; x.inputs["Distortion"].default_value = .5
    c = t.nodes.new("ShaderNodeNewGeometry"); t.links.new(c.outputs["Position"], x.inputs["Vector"]); sep = t.nodes.new("ShaderNodeSeparateXYZ"); t.links.new(c.outputs["Position"], sep.inputs[0])
    def ma(op, a, b_=None, clamp=False):
        m = t.nodes.new("ShaderNodeMath"); m.operation = op; m.use_clamp = clamp
        for i, u in enumerate((a, b_)):
            if u is None: continue
            if isinstance(u, (int, float)): m.inputs[i].default_value = u
            else: t.links.new(u, m.inputs[i])
        return m.outputs[0]
    rise = ma("SUBTRACT", sep.outputs[2], 19.); drift = ma("SUBTRACT", sep.outputs[0], ma("MULTIPLY", ma("POWER", ma("MAXIMUM", rise, 0.), 1.5), .16)); off = ma("SQRT", ma("ADD", ma("MULTIPLY", drift, drift), ma("MULTIPLY", sep.outputs[1], sep.outputs[1]))); wide = ma("ADD", 1.2, ma("MULTIPLY", rise, .55)); body = ma("SUBTRACT", 1., ma("DIVIDE", off, wide)); dense = ma("MAXIMUM", ma("SUBTRACT", ma("ADD", ma("MULTIPLY", body, .55), x.outputs[0]), .62), 0.); t.links.new(ma("MULTIPLY", ma("MULTIPLY", dense, 9.), ma("MULTIPLY", rise, .5, True)), vol.inputs["Density"]); t.links.new(vol.outputs[0], out.inputs["Volume"])
    o = kit._made(bpy.ops.mesh.primitive_cube_add, size=1); o.scale = (44, 20, 22); o.location = (9, 0, 29.5); o.data.materials.append(smoke); kit.S.cycles.volume_step_rate = 2 if hasattr(kit.S.cycles, "volume_step_rate") else 0


def black_hole(path):
    """Light is followed backwards from the eye. Everything is measured in radii of the hole's edge."""
    h_, w_ = round(SIZE * .625) * 2, SIZE * 2; dice = np.random.default_rng(3); tilt, far = math.radians(7.5), 21.; eye = np.array([0, -far * math.cos(tilt), far * math.sin(tilt)], np.float32); ahead = -eye / np.linalg.norm(eye); right = np.array([1, 0, 0], np.float32); roll = math.radians(-9); up = np.cross(right, ahead); right, up = right * math.cos(roll) + up * math.sin(roll), up * math.cos(roll) - right * math.sin(roll)
    px, py = np.meshgrid((np.arange(w_) + .5) / w_ - .5, (.5 - (np.arange(h_) + .5) / h_) * .625); d = ahead + right * px[..., None] * 1.22 + up * py[..., None] * 1.22; v = (d / np.linalg.norm(d, axis=-1, keepdims=True)).reshape(-1, 3).astype(np.float32); x = np.repeat(eye[None], len(v), 0).astype(np.float32); spin = (np.cross(x, v) ** 2).sum(1, keepdims=True); light = np.zeros((len(v), 3), np.float32); clear = np.ones((len(v), 1), np.float32); alive = np.arange(len(v)); gone = np.zeros((len(v), 3), np.float32); free = np.zeros(len(v), bool)
    lanes = gaussian_filter(dice.standard_normal((360, 2048)), (1.3, 46), mode=("nearest", "wrap")); lanes /= lanes.std(); fine = gaussian_filter(dice.standard_normal((360, 2048)), (1.1, 26), mode=("nearest", "wrap")); fine /= fine.std(); disk = np.clip(.62 + .30 * lanes + .16 * fine, .04, 2)
    for _ in range(900):
        if not len(alive): break
        p, u, s = x[alive], v[alive], spin[alive]; r = np.linalg.norm(p, axis=1, keepdims=True); step = np.clip(r * .055, .02, 1.0); pull = lambda q: -1.5 * s * q / ((q ** 2).sum(1, keepdims=True) ** 2.5); u1 = u + pull(p) * step / 2; p1 = p + u1 * step; u1 = u1 + pull(p1) * step / 2
        cross = np.nonzero(p[:, 2] * p1[:, 2] < 0)[0]
        if len(cross):
            k = (p[cross, 2] / (p[cross, 2] - p1[cross, 2]))[:, None]; q = p[cross] + (p1[cross] - p[cross]) * k; rr = np.linalg.norm(q, axis=1); ok = (rr > 2.6) & (rr < 11.5); c, q, rr = cross[ok], q[ok], rr[ok]
            if len(c):
                t = (rr - 2.6) / 8.9; turn = np.arctan2(q[:, 1], q[:, 0]) / 6.2832 + 1.1 / rr; bright = map_coordinates(disk, [t * 359, turn * 2048], order=1, mode="grid-wrap") * np.clip(t / .05, 0, 1) * np.clip((1 - t) / .55, 0, 1) ** 1.5; speed = np.sqrt(.5 / rr) * .9; going = np.stack([-q[:, 1], q[:, 0]], 1) / rr[:, None]; toward = -(going * u1[c, :2] / np.linalg.norm(u1[c], axis=1, keepdims=True)).sum(1) * speed; boost = (1 / (1 - toward)) ** 3.0; glow = bright * boost * (3.1 / rr) ** 1.5 * 2.9
                warm = np.clip(1.15 - t * 1.35 + .35 * (boost - 1), 0, 1.3)[:, None]; color = np.array([1, .30, .06]) * (1 - np.clip(warm, 0, 1)) + np.array([1, .72, .36]) * np.clip(warm, 0, 1) + np.array([0, .12, .35]) * np.clip(warm - .85, 0, 1); i = alive[c]; light[i] += clear[i] * color * glow[:, None]; clear[i] *= 1 - np.clip(bright * 1.3, 0, .92)[:, None]
        x[alive], v[alive] = p1, u1; r1 = np.linalg.norm(p1, axis=1); fell, away = r1 < 1.02, (r1 > 24) & ((p1 * u1).sum(1) > 0); i = alive[away]; free[i] = True; gone[i] = u1[away]; alive = alive[~(fell | away)]
    # What is behind it: stars and a little blue cloud, seen where the bent light comes from.
    g = gone / np.maximum(np.linalg.norm(gone, axis=1, keepdims=True), 1e-6); a = np.arctan2(g[:, 0], g[:, 1]) / 6.2832 + .5; b = np.arccos(np.clip(g[:, 2], -1, 1)) / math.pi; SH, SW = 3000, 6000; back = np.zeros((SH, SW, 3), np.float32); cloud = gaussian_filter(dice.standard_normal((300, 600)), 16, mode="wrap") * 1.6 + gaussian_filter(dice.standard_normal((300, 600)), 6, mode="wrap") * .3; cloud = .75 + .28 * np.tanh(cloud / cloud.std()); m = 26000; sy, sx, big = dice.integers(2, SH - 2, m), dice.integers(2, SW - 2, m), dice.random(m) ** 9
    for dy, dx, k in ((0, 0, 1), (0, 1, .45), (1, 0, .45), (0, -1, .45), (-1, 0, .45)): back[sy + dy, sx + dx] += ((.10 + 2.6 * big) * k)[:, None] * np.stack([.8 + .3 * dice.random(m), .9 + 0 * big, 1.05 - .2 * dice.random(m)], 1)
    behind = back[np.clip((b * SH).astype(int), 0, SH - 1), (a * SW).astype(int) % SW] + np.array([.0035, .011, .042]) * map_coordinates(cloud, [b * 299, a * 600], order=1, mode="grid-wrap")[:, None]; light += clear * behind * free[:, None]
    im = light.reshape(h_, w_, 3); k = w_ / 960; im = im + sum(gaussian_filter(np.clip(im - .5, 0, 4), (q * k, q * k, 0)) * m for q, m in ((3, .16), (12, .13), (45, .10))); im = 1 - np.exp(-im * 1.25); im = im.reshape(h_ // 2, 2, w_ // 2, 2, 3).mean((1, 3)); im = np.where(im < .0031, im * 12.92, 1.055 * np.maximum(im, 1e-6) ** (1 / 2.4) - .055); Image.fromarray((np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)).save(path)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True); names = [a for k, a in enumerate(sys.argv[2:], 2) if not a.startswith("--") and not sys.argv[k - 1].startswith("--")]
    for name in names or ["black-hole", *SCENES]:
        t = time.time()
        if name == "black-hole": black_hole(OUT / f"{name}.png")
        else: SCENES[name](); shoot(OUT / f"{name}.png", SIZE, SPP)
        print(f"{name} {time.time() - t:.0f}s", flush=True)
