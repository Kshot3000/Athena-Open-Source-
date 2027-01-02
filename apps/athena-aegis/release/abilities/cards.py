"""CARDS-3D-1: the eight fronts of the greeting cards, which are also pictures of the jigsaw.

    pip install bpy scipy pillow
    python release/abilities/cards.py <folder> [cake balloons flowers fireworks hearts winter sea stars] [--draft]
    python release/abilities/cards.py --pack <folder> ui/assets/cards
The upper third stays calm: the words stand there.
"""
import math, os, sys, time
import numpy as np

ALL = ("cake", "balloons", "flowers", "fireworks", "hearts", "winter", "sea", "stars"); WIDE, HIGH = 1300, 1838
if "--pack" in sys.argv:
    from PIL import Image
    source, home = sys.argv[2:4]; os.makedirs(home, exist_ok=True)
    for name in ALL:
        if os.path.exists(f"{source}/{name}.png"): Image.open(f"{source}/{name}.png").convert("RGB").save(f"{home}/{name}.webp", quality=80, method=6); print(name, os.path.getsize(f"{home}/{name}.webp"))
    sys.exit()
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Matrix, Vector
from months import Stuff, blend, cottage, dots, fir, grade, put, raw, reset, rgb, sky, soft

DRAFT = "--draft" in sys.argv; OUT = sys.argv[1]; PICK = [a for a in sys.argv[2:] if a in ALL] or ALL; T0 = time.time(); TAU = math.tau
CLEAR = dict(haze=("#000000", 1e9))


# ---------- helpers ----------
def gloss(name, color=None, rough=.35, coat=0., metal=0., through=0., glow=None):
    """`color` None takes the color that stands at each place of the mesh."""
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes["Principled BSDF"]; I = b.inputs
    if color: I["Base Color"].default_value = (*rgb(color), 1)
    else: a = t.nodes.new("ShaderNodeVertexColor"); a.layer_name = "tone"; t.links.new(a.outputs[0], I["Base Color"])
    I["Roughness"].default_value = rough; I["Coat Weight"].default_value = coat; I["Coat Roughness"].default_value = .06; I["Metallic"].default_value = metal
    if through: I["Subsurface Weight"].default_value = through; I["Subsurface Radius"].default_value = (.5, .25, .2); I["Subsurface Scale"].default_value = .12
    if glow:
        I["Emission Strength"].default_value = glow
        if color: I["Emission Color"].default_value = (*rgb(color), 1)
        else: t.links.new(a.outputs[0], I["Emission Color"])
    return m


def grid(n, m, wrap=False):
    k = np.arange(n * m).reshape(n, m); a = k if wrap is False else np.concatenate([k, k[:1]]); return np.stack([a[:-1, :-1], a[1:, :-1], a[1:, 1:], a[:-1, 1:]], -1).reshape(-1, 4)


def turned(line, n=72):
    """A line of (radius, height) turned round the middle."""
    line = np.asarray(line, float); t = np.arange(n) / n * TAU; v = np.stack([np.cos(t)[:, None] * line[:, 0], np.sin(t)[:, None] * line[:, 0], np.repeat(line[None, :, 1], n, 0)], -1).reshape(-1, 3); return v, grid(n, len(line), True)


def ball(n=24): a = np.linspace(-math.pi / 2, math.pi / 2, n // 2 + 1); return turned(np.stack([np.maximum(np.cos(a), 1e-4), np.sin(a)], -1), n)
def many(me, places): [put_at(me, m) for m in places]
def put_at(me, m): o = bpy.data.objects.new(me.name, me); o.matrix_world = m; bpy.context.scene.collection.objects.link(o); return o
def lamp(kind, at, power, color, size=1., to=(0, 0, 0)):
    d = bpy.data.lights.new("lamp", kind); d.energy = power; d.color = color
    if kind == "AREA": d.size = size
    elif kind == "SUN": d.angle = size
    else: d.shadow_soft_size = size
    o = bpy.data.objects.new("lamp", d); o.location = at; o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat("-Z", "Y").to_euler(); bpy.context.scene.collection.objects.link(o); return o
def eye(at, to, lens=50, focus=None, stop=2.8, flat=None):
    d = bpy.data.cameras.new("eye"); o = bpy.data.objects.new("eye", d); S = bpy.context.scene; S.collection.objects.link(o); S.camera = o; o.location = at; o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat("-Z", "Y").to_euler(); d.lens = lens; d.sensor_fit = "HORIZONTAL"; d.clip_end = 20000
    if flat: d.type = "ORTHO"; d.ortho_scale = flat
    if focus: d.dof.use_dof = True; d.dof.focus_distance = focus; d.dof.aperture_fstop = stop
def wall(stops, strength=1., window=True):
    """What stands behind everything: a soft run of colors from the bottom of the picture to its top."""
    w = bpy.data.worlds.new("wall"); bpy.context.scene.world = w; w.use_nodes = True; t = w.node_tree; c = t.nodes.new("ShaderNodeTexCoord"); x = t.nodes.new("ShaderNodeSeparateXYZ"); t.links.new(c.outputs["Window" if window else "Generated"], x.inputs[0]); r = t.nodes.new("ShaderNodeValToRGB"); e = r.color_ramp.elements; e[0].position, e[0].color = stops[0][0], (*rgb(stops[0][1]), 1); e[1].position, e[1].color = stops[-1][0], (*rgb(stops[-1][1]), 1)
    for at, code in stops[1:-1]: q = e.new(at); q.color = (*rgb(code), 1)
    t.links.new(x.outputs[1 if window else 2], r.inputs[0]); t.links.new(r.outputs[0], t.nodes["Background"].inputs[0]); t.nodes["Background"].inputs[1].default_value = strength
def shoot(name, look=None, open_=0., view="AgX - Medium High Contrast", samples=90):
    S = bpy.context.scene; S.render.engine = "CYCLES"; c = S.cycles; c.samples = 20 if DRAFT else samples; c.use_denoising = True; c.denoiser = "OPENIMAGEDENOISE"; c.max_bounces = 6; c.sample_clamp_indirect = 6; c.use_adaptive_sampling = True; c.adaptive_threshold = .04; c.caustics_reflective = c.caustics_refractive = False
    S.render.resolution_x, S.render.resolution_y = (500, 707) if DRAFT else (WIDE, HIGH); S.view_settings.view_transform = "AgX"; S.view_settings.look = view; S.view_settings.exposure = open_; S.render.image_settings.file_format = "PNG"; S.render.filepath = os.path.abspath(f"{OUT}/{name}.png"); bpy.ops.render.render(write_still=True); grade(S.render.filepath, look or {}); print(name, "done", round(time.time() - T0), flush=True)
def puffs(dice, heaps, name="puff", color="#f2f6fc", fine=.07, rough=1., through=.15):
    """Clouds as soft as cotton: heaps of balls melted into one."""
    me = bpy.data.metaballs.new(name); me.resolution = me.render_resolution = fine * (1.6 if DRAFT else 1); me.threshold = .35
    for x, y, z, r in heaps: e = me.elements.new(); e.co = (x, y, z); e.radius = r * 1.5
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); me.materials.append(gloss(name, color, rough, through=through)); return o
def heap(dice, x, y, z, wide, n=14): return [(x + (q := dice.uniform(-1, 1)) * wide, y + dice.uniform(-.3, .3) * wide, z + dice.random() * wide * .42 * (1 - abs(q)), wide * (.20 + .22 * dice.random()) * (1.15 - abs(q) * .6)) for _ in range(n)]


# ---------- the fronts ----------
def cake():
    dice = np.random.default_rng(4); wall([(0, "#7a2a58"), (.35, "#a53f72"), (.62, "#55204f"), (1, "#260f3c")], .55)
    v, f = turned([(0, -.12), (.5, -.12), (.42, -.06), (.14, .0), (.12, .28), (1.55, .40), (1.62, .47), (1.58, .50), (0, .50)], 120); put(raw("stand", v, f, gloss("china", "#fff3ea", .18, .8)))
    v, f = turned([(1.575, .47), (1.64, .455), (1.655, .48), (1.60, .51)], 120); put(raw("rim", v, f, gloss("gold", "#f0b450", .2, metal=1)))
    cream, rose, pearl = gloss("cream", "#fff0e2", .5, .15, through=.25), gloss("rose", "#f0709e", .22, .8, through=.15), gloss("pearl", "#fff6ee", .28, .6, through=.2); floor = .50; round_ = raw("pearl", *ball(20), pearl)
    sweet = [raw(f"sweet{i}", *turned([(1e-4, -1), (.7, -.93), (1, -.72), (1, .72), (.7, .93), (1e-4, 1)], 10), gloss(f"sweet{i}", c, .3, .5)) for i, c in enumerate(("#ffd35c", "#7fd8ff", "#ffffff", "#ff8fb4", "#b79bff", "#9be7a1"))]
    for R, h in ((1.28, .72), (.90, .66), (.54, .60)):
        v, f = turned([(0, floor), (R, floor), (R, floor + h - .06), (R - .02, floor + h - .02), (R - .06, floor + h), (0, floor + h)], 120); put(raw("tier", v, f, cream))
        n = 360; t = np.arange(n) / n * TAU; runs = int(R * 11); long = np.interp(t, np.linspace(0, TAU, runs * 2 + 1), np.r_[(q := np.where(np.arange(runs * 2) % 2, .07, .20 + .22 * dice.random(runs * 2))), q[0]]); u = np.linspace(0, 1, 26); k = (t * runs / TAU * 2) % 2
        long = .07 + np.array([.10 + .26 * dice.random() for _ in range(runs)])[(t / TAU * runs).astype(int) % runs] * np.abs(np.sin(t / TAU * runs * math.pi)) ** 1.1
        rows = []
        for j in range(30):
            if j < 8: r = np.full(n, (R - .03) * j / 7); z = np.full(n, floor + h + .045)
            elif j < 13: a = (j - 7) / 5 * math.pi / 2; r = np.full(n, R - .03 + .085 * math.sin(a)); z = np.full(n, floor + h - .04 + .085 * math.cos(a))
            else: s = (j - 12) / 17; z = floor + h - .04 - long * s; r = R + .055 * np.sqrt(np.clip(1 - s ** 5, 0, 1)) - .004 + .012 * np.sin(s * math.pi) * (long > .2)
            rows.append(np.stack([np.cos(t) * r, np.sin(t) * r, z], -1))
        put(raw("icing", np.stack(rows, 1).reshape(-1, 3), grid(n, 30, True), rose)); c = int(TAU * R / .115)
        many(round_, [Matrix.Translation((math.cos(a) * (R + .03), math.sin(a) * (R + .03), floor + .055)) @ Matrix.Scale(.062, 4) for a in np.arange(c) / c * TAU])
        for _ in range(int(190 * R)): a = dice.random() * TAU; z = floor + .16 + dice.random() * h * .42; put_at(sweet[dice.integers(6)], Matrix.Translation((math.cos(a) * (R + .006), math.sin(a) * (R + .006), z)) @ Matrix.Rotation(a + math.pi / 2, 4, "Z") @ Matrix.Rotation(dice.random() * TAU, 4, "Y") @ Matrix.Diagonal((.013, .013, .036, 1)))
        if R < 1.2:
            pass
        floor += h
    top = floor + .045; sticks = [(math.cos(a) * .33, math.sin(a) * .33) for a in np.arange(6) / 6 * TAU + .35] + [(0, 0)]; flame = gloss("flame", "#ff7a12", glow=3.4); heart_ = gloss("heart", "#ffd27a", glow=6)
    for i, (x, y) in enumerate(sticks):
        n = 28; zs = np.linspace(0, .52, 40); t = np.arange(n) / n * TAU; r = .035; v = np.stack([x + r * np.cos(t)[:, None] * np.ones(40), y + r * np.sin(t)[:, None] * np.ones(40), np.repeat((top + zs)[None], n, 0)], -1).reshape(-1, 3); stripe = (((t[:, None] / TAU + zs[None] * 4.2) % 1) < .5).reshape(-1, 1); c = np.where(stripe, rgb(("#4fb7ff", "#ffd04f", "#ff6fa0")[i % 3]), (1, .97, .92)); put(raw("candle", v, grid(n, 40, True), gloss("wax", None, .35, .3, through=.3), True, c)); put(raw("cap", *turned([(0, top + .52), (.035, top + .52)], 20), gloss("waxtop", "#fff6ea")), (x, y, 0))
        put(raw("wick", *turned([(.005, top + .52), (.005, top + .575)], 8), gloss("wick", "#2a1a14")), (x, y, 0)); a = np.linspace(0, 1, 18); w = np.sin(a ** .62 * math.pi) * .048 + 1e-4
        put(raw("flame", *turned(np.stack([w, a * .21], -1), 20), flame), (x, y, top + .55)); put(raw("heart", *turned(np.stack([w * .55, a * .12 + .015], -1), 16), heart_), (x, y, top + .55)); lamp("POINT", (x, y, top + .68), 16, (1, .55, .2), .05)
    many(raw("spark", *ball(12), gloss("spark", "#ff9fca", glow=2.6)), [Matrix.Translation((dice.uniform(-7, 7), dice.uniform(7, 15), dice.uniform(-2, 9))) @ Matrix.Scale(.03 + .05 * dice.random(), 4) for _ in range(90)])
    v, f = turned([(0, 0), (40, 0)], 64); put(raw("table", v, f, gloss("table", "#5d2049", .38, .2)), (0, 0, -.13)); lamp("AREA", (-4, -5, 6), 620, (1, .90, .82), 3, (0, 0, 1.5)); lamp("AREA", (5, 1, 4), 360, (.86, .55, 1), 2.5, (0, 0, 1.6)); eye((0, -9.4, 3.1), (0, 0, 2.42), 76, 8.7, .2); shoot("cake", dict(rich=1.12), .2)


def balloons():
    dice = np.random.default_rng(11); look = dict(up=32, way=-118, sun=(1, .94, .84), power=3.4, sky=("#3f8fe0", "#8fc8f3", "#e6f3fb"), cloud=0, fill=1.5, haze=("#cfe6f7", 1e9)); S = bpy.context.scene; sun = sky(look, S); lamp("SUN", tuple(sun * 50), 3.6, look["sun"], .02)
    a = np.linspace(0, math.pi, 44); r = np.sin(a) * (1 - .20 * (1 - np.cos(a)) / 2 * (a / math.pi) ** 1.5); z = np.cos(a) * np.where(a < math.pi / 2, 1, 1.20); line = np.stack([np.maximum(r, .03), z], -1)[::-1]; knot = [(.10, -1.34), (.085, -1.32), (.03, -1.22)]; line = np.array([(1e-4, -1.32), *knot, *line[1:-1], (1e-4, 1.)])
    shape = turned(line, 56); skins = [raw(f"skin{i}", *shape, gloss(f"skin{i}", c, .12, .7, through=.2)) for i, c in enumerate(("#ff3b4e", "#ffc22e", "#2f8cff", "#ff74ae", "#35c48a", "#9a63ff", "#ff8a32"))]; hold = Vector((.15, 0, -4.6)); thread = gloss("thread", "#ffffff", .5); spots = []
    for nr, (x, y, z, s) in enumerate([(0, -.3, .9, 1.), (-1.45, .2, .2, .95), (1.5, .1, .35, .97), (-.75, .9, 1.9, .9), (.85, .9, 2.0, .92), (-.65, -.9, -.75, .84), (.8, -.9, -.65, .86), (-2.1, .9, 1.35, .78), (2.2, .8, 1.5, .8), (0, 1.4, 2.95, .8)]):
        p = Vector((x, y, z)); lean = (p - hold).normalized(); put_at(skins[nr % 7], Matrix.Translation(p) @ lean.to_track_quat("Z", "Y").to_matrix().to_4x4() @ Matrix.Scale(s, 4)); foot = p - lean * 1.33 * s; n = 30; path = [foot.lerp(hold, k / n) + Vector((math.sin(k / n * 7 + nr) * .05 * math.sin(k / n * math.pi), 0, 0)) for k in range(n + 1)]; t = np.arange(6) / 6 * TAU; v = np.array([[q.x + .009 * math.cos(b), q.y + .009 * math.sin(b), q.z] for q in path for b in t]); m = np.arange((n + 1) * 6).reshape(n + 1, 6); m = np.concatenate([m, m[:, :1]], 1); put(raw("thread", v, np.stack([m[:-1, :-1], m[:-1, 1:], m[1:, 1:], m[1:, :-1]], -1).reshape(-1, 4), thread))
    heaps = []
    for x, y, z, w in ((-3.4, 4, -3.9, 2.6), (3.6, 5, -3.5, 2.8), (0, 7, -3.4, 3.4), (-1.8, -1.2, -4.9, 1.7), (2., -1.0, -5.0, 1.8), (-7, 14, 1.2, 2.2), (7.5, 16, 3.4, 2.2)): heaps += heap(dice, x, y, z, w, 26)
    puffs(dice, heaps, fine=.11); eye((0, -15, -.6), (0, 0, 1.35), 62); shoot("balloons", dict(rich=1.16), -.35)


def petals(layers, dice, tone):
    """A flower that looks up. layers: (how many, length, width, how far it stands up in degrees, how much its edge rolls)"""
    V, F, C = [], [], []; n, m = 11, 7; deep, pale = (np.array(rgb(c)) for c in tone); u, w = np.meshgrid(np.linspace(0, 1, n), np.linspace(-1, 1, m), indexing="ij")
    for lay, (many_, long, wide, up, roll) in enumerate(layers):
        for k in range(many_):
            l, b = long * dice.uniform(.9, 1.08), wide * dice.uniform(.9, 1.1); body = (u + .10) ** .62 * np.sqrt(np.clip(1.02 - u ** 5, 0, 1)) if wide / long > .2 else np.sin(np.pi * np.clip(u * .88 + .06, 0, 1) ** .75) ** .8; x = l * (u - .10 * w ** 2 * u ** 3); y = w * b * body; z = .30 * b * w ** 2 * body + roll * l * u ** 2.4 * -1 + .03 * l * np.sin(w * 5 + k) * u ** 3; a = math.radians(up + dice.normal() * 4); x, z = x * math.cos(a) - z * math.sin(a), x * math.sin(a) + z * math.cos(a); t = k / many_ * TAU + lay * .7 + dice.normal() * .06; V.append(np.stack([x * math.cos(t) - y * math.sin(t), x * math.sin(t) + y * math.cos(t), z + lay * .004], -1).reshape(-1, 3)); F.append(grid(n, m) + len(F) * n * m); mix = np.clip(u ** 1.1 + .15 * dice.normal(), 0, 1)[..., None]; C.append((deep * (1 - mix) + pale * mix).reshape(-1, 3))
    return np.concatenate(V), np.concatenate(F), np.concatenate(C)


def flowers():
    dice = np.random.default_rng(21); wall([(0, "#fff4e4"), (1, "#fffaf2")], .9); soft_ = gloss("petal", None, .55, .05, through=.35); kinds = []
    peony = [(5, .34, .20, 84, .0), (6, .42, .24, 72, .05), (7, .52, .29, 58, .12), (8, .64, .33, 42, .2), (9, .76, .36, 25, .25), (9, .86, .38, 11, .2)]; daisy = [(17, .80, .115, 10, .08), (17, .74, .11, 18, .1)]; five = [(5, .62, .36, 24, .12), (5, .30, .16, 50, .0)]
    for layers, tone, middle in [(peony, ("#d8326a", "#ff9fbb"), 0), (peony, ("#f0728a", "#ffe0e2"), 0), (peony, ("#f2803c", "#ffd9b0"), 0), (peony, ("#f6c9b0", "#fffaf2"), 0), (peony, ("#a63a86", "#eaa6dc"), 0), (daisy, ("#fff3c8", "#ffffff"), .2), (five, ("#3f5fd0", "#a8c2ff"), .09), (daisy, ("#e8477e", "#ffb0cb"), .19)]:
        v, f, c = petals(layers, dice, tone); me = raw("bloom", v, f, soft_, True, c); parts = [me]
        if middle: q = np.arange(260); r = middle * np.sqrt(q / 260); a = q * 2.39996; cv, cf, cc = dots(dice, r * np.cos(a), r * np.sin(a), .05 + .09 * (1 - (r / middle) ** 2), .018, np.array([rgb("#f3a51c"), rgb("#ffd34a")])[dice.integers(0, 2, 260)], 1.); parts.append(raw("middle", cv, cf, gloss("middle", None, .6), True, cc))
        kinds.append(parts)
    lv = []
    for tone in (("#1f5f3a", "#6fb567"), ("#2f7a52", "#9ccf86"), ("#56753a", "#b7cf7c")): v, f, c = petals([(1, 1., .30, 6, .12)], dice, tone); lv.append(raw("leaf", v, f, gloss("leaf", None, .45, .1, through=.2), True, c))
    spots = []
    def bunch(cx, cy, rx, ry, count, big, out):
        tries = 0; mine = 0
        while mine < count and tries < 9000:
            tries += 1; x, y = cx + dice.uniform(-1, 1) * rx, cy + dice.uniform(-1, 1) * ry; near = 1 - out(x, y)
            if near < 0: continue
            s = big * (.55 + .62 * near) * dice.uniform(.8, 1.1)
            if any(math.hypot(x - a, y - b) < (s + q) * .50 for a, b, q in spots): continue
            spots.append((x, y, s)); mine += 1; kind = dice.integers(5) if s > .62 * big and dice.random() < .8 else 5 + dice.integers(3); way = Matrix.Translation((x, y, .22 + .5 * near * big + .1 * dice.random())) @ Matrix.Rotation(dice.normal() * .26, 4, "X") @ Matrix.Rotation(dice.normal() * .26, 4, "Y") @ Matrix.Rotation(dice.random() * TAU, 4, "Z") @ Matrix.Scale(s, 4)
            for part in kinds[kind]: put_at(part, way)
            for _ in range(3): a = dice.random() * TAU; put_at(lv[dice.integers(3)], Matrix.Translation((x, y, .10 + .25 * near * dice.random())) @ Matrix.Rotation(a, 4, "Z") @ Matrix.Rotation(-.12, 4, "Y") @ Matrix.Scale(s * 1.5, 4))
    edge = lambda x, y: (y + 7.1 - 3.0 - .9 * (abs(x) / 5) ** 2 * 2.6) / 3.2 + .0
    bunch(0, -5.2, 5.6, 2.6, 110, 1.25, lambda x, y: max(0, (y + 4.9 - 1.9 * (abs(x) / 5) ** 2) / 1.9)); bunch(5, 7., 2.4, 2.2, 9, .95, lambda x, y: math.hypot(x - 5.2, y - 7.2) / 2.5); bunch(-4.8, 6.9, 2., 1.9, 7, .9, lambda x, y: math.hypot(x + 5., y - 7.) / 2.1)
    put(raw("paper", [(-30, -30, 0), (30, -30, 0), (30, 30, 0), (-30, 30, 0)], [[0, 1, 2, 3]], gloss("paper", "#fff6e8", .9))); lamp("AREA", (-7, 8, 13), 1500, (1, .95, .88), 4, (0, -1, 0)); lamp("AREA", (9, -6, 10), 350, (1, .86, .9), 6, (0, -3, 0)); eye((0, 0, 30), (0, 0, 0), flat=10); shoot("flowers", dict(rich=1.12, white_at=.88), -.15)


def fireworks():
    dice = np.random.default_rng(9); wall([(0, "#1a2a66"), (.30, "#3a3a8c"), (.42, "#4a3f8f"), (.7, "#131c56"), (1, "#0a1140")], .9); V, F, C = [], [], []; at = 0
    def burst(x, y, z, size, tones, n, drop=.25, core=True):
        nonlocal at
        k = np.arange(n) + .5; p = np.arccos(1 - 2 * k / n); t = math.pi * (1 + 5 ** .5) * k; d = np.stack([np.cos(t) * np.sin(p), np.sin(t) * np.sin(p), np.cos(p)], -1) * dice.uniform(.86, 1.05, (n, 1)); steps = 16
        for i in range(n):
            tone = np.array(rgb(tones[i % len(tones)])); s = np.linspace(.16, 1, steps); line = np.array([x, y, z]) + d[i] * size * s[:, None] ** .8 + np.array([0, 0, -1]) * (drop * size * s[:, None] ** 2.4); side = np.cross(d[i], [0, 1, 0]); side /= np.linalg.norm(side) + 1e-6; w = (.10 + .9 * s ** 2) * .018 * size ** .5; up = np.cross(side, d[i]); ring = [side, -.5 * side + .87 * up, -.5 * side - .87 * up]; v = np.stack([line + r * w[:, None] for r in ring], 1).reshape(-1, 3); V.append(v); F.append(grid(3, steps, True).reshape(-1, 4) * 0 + np.stack([np.arange(steps - 1)[:, None] * 3 + [0, 1, 2], np.arange(steps - 1)[:, None] * 3 + [1, 2, 0], np.arange(steps - 1)[:, None] * 3 + [4, 5, 3], np.arange(steps - 1)[:, None] * 3 + [3, 4, 5]], -1).reshape(-1, 4) + at); at += steps * 3; C.append(np.repeat((tone * (1 - s[:, None] ** 3 * .25) + s[:, None] ** 6 * .6) * (.05 + .95 * s[:, None] ** 1.6) * dice.uniform(.5, 1.2), 3, 0))
    for b in ((-.6, 30, 13.2, 5.2, ("#ffb52e", "#ffd97a"), 210), (5.6, 34, 17.6, 3.7, ("#ff4f8e", "#ffb0d2"), 150), (-6.4, 36, 18.6, 3.6, ("#48b8ff", "#b6ecff"), 150), (6.1, 28, 10.2, 2.9, ("#4de0a0", "#c9ffe2"), 120), (-6.2, 30, 9.8, 2.6, ("#b06bff", "#e6ccff"), 110), (1.9, 40, 21.5, 2.4, ("#ff7a3c", "#ffe0a8"), 90)): burst(*b)
    for x, z, h in ((-.6, 13.2, 8), (5.6, 17.6, 12), (-6.4, 18.6, 12)): pass
    m = gloss("spark", None, glow=4.5); m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0, 0, 0, 1); [m.node_tree.links.remove(l) for l in list(m.node_tree.links) if l.to_socket.name == "Base Color"]; put(raw("bursts", np.concatenate(V), np.concatenate(F), m, False, np.concatenate(C)))
    # A town by the water, its windows lit.
    dark, warm = gloss("town", "#141b4a", .8), [gloss(f"window{i}", c, glow=3.2) for i, c in enumerate(("#ffc56b", "#ffe2a6", "#9fd0ff"))]; V, F, wins = [], [], [[], [], []]; x = -17.
    while x < 17:
        w = dice.uniform(.5, 1.3); h = dice.uniform(.6, 2.0) + 2.6 * math.exp(-((x - 3) / 4.5) ** 2) * dice.random() + 1.2 * math.exp(-((x + 7) / 3) ** 2) * dice.random(); y = 44 + dice.uniform(0, 3); i = len(V); V += [(x, y, -.2), (x + w, y, -.2), (x + w, y, h), (x, y, h), (x, y + 1, h), (x + w, y + 1, h)]; F += [[i, i + 1, i + 2, i + 3], [i + 3, i + 2, i + 5, i + 4]]
        for zz in np.arange(.25, h - .15, .22):
            for xx in np.arange(x + .1, x + w - .1, .2):
                if dice.random() < .38: wins[dice.choice(3, p=(.5, .35, .15))].append((xx, y - .02, zz))
        x += w + dice.uniform(-.1, .12)
    put(raw("town", V, F, dark, False))
    for i, spots in enumerate(wins): p = np.array(spots); k = np.arange(len(p))[:, None] * 4; put(raw("windows", np.stack([p, p + [.09, 0, 0], p + [.09, 0, .11], p + [0, 0, .11]], 1).reshape(-1, 3), k + [0, 1, 2, 3], warm[i], False))
    s = Stuff("water", CLEAR, .07); s.b.inputs["Base Color"].default_value = (.008, .016, .06, 1); s.b.inputs["Specular IOR Level"].default_value = .9; co = s.n("ShaderNodeTexCoord").outputs["Object"]; mp = s.n("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (.9, .5, 1); s.l(co, mp.inputs[0]); wave = s.n("ShaderNodeTexNoise", _Scale=1.4, _Detail=4.); s.l(mp.outputs[0], wave.inputs["Vector"]); b = s.n("ShaderNodeBump", _Strength=.16, _Distance=.4); s.l(wave.outputs[0], b.inputs["Height"]); s.l(b.outputs[0], s.b.inputs["Normal"]); put(raw("water", [(-60, 2, 0), (60, 2, 0), (60, 48, 0), (-60, 48, 0)], [[0, 1, 2, 3]], s.done()))
    eye((0, -2, 2.6), (0, 30, 13.0), 50); shoot("fireworks", dict(stars=1, rich=1.25), .2, "AgX - Punchy")


def heart_shape(n=64, m=14):
    t = np.arange(n) / n * TAU; x = 16 * np.sin(t) ** 3 / 17; y = (13 * np.cos(t) - 5 * np.cos(2 * t) - 2 * np.cos(3 * t) - np.cos(4 * t)) / 17 + .12; u = np.linspace(0, 1, m); r = np.sin(u * math.pi / 2); h = np.cos(u * math.pi / 2) ** .9; V = []; top = np.stack([np.outer(x, r), np.outer(y, r), np.repeat(h[None] * .42, n, 0)], -1); low = top[:, ::-1] * [1, 1, -1]; v = np.concatenate([top, low], 1); return v.reshape(-1, 3), grid(n, 2 * m, True)[:, ::-1]


def hearts():
    dice = np.random.default_rng(7); wall([(0, "#ffd9e0"), (1, "#ffe9ec")], .7); shape = heart_shape(); tones = [("#e0123c", .12, 0), ("#ff4f78", .14, 0), ("#ff9db4", .16, 0), ("#fff1f0", .2, 0), ("#b00c34", .1, 0), ("#ffc46a", .18, 1)]; kinds = [raw(f"h{i}", *shape, gloss(f"h{i}", c, r, 1. if not me else 0, me, .15 if not me else 0)) for i, (c, r, me) in enumerate(tones)]
    size = 4.15; inside = lambda x, y: (lambda X, Y: (X * X + Y * Y - 1) ** 3 - X * X * Y ** 3)(x / size * 1.17, (y + 1.85) / size * 1.17 + .08); spots = []; s0 = .50
    for s, tries in ((.62, 900), (.46, 2600), (.32, 5000), (.22, 7000)):
        for _ in range(tries):
            x, y = dice.uniform(-5, 5), dice.uniform(-7, 4)
            if inside(x, y) > -.02 or any(math.hypot(x - a, y - b) < (s + q) * .70 for a, b, q in spots): continue
            spots.append((x, y, s)); put_at(kinds[dice.choice(6, p=(.30, .22, .17, .11, .12, .08))], Matrix.Translation((x, y, .3 + .22 * dice.random())) @ Matrix.Rotation(dice.normal() * .22, 4, "X") @ Matrix.Rotation(dice.normal() * .22, 4, "Y") @ Matrix.Rotation(dice.normal() * .45, 4, "Z") @ Matrix.Scale(s, 4))
    for _ in range(34):
        x, y = dice.uniform(-5, 5), dice.uniform(-7, 7); s = dice.uniform(.10, .24)
        if (y > 1.8 and abs(x) < 3.9) or inside(x, y) < .8 or any(math.hypot(x - a, y - b) < (s + q) for a, b, q in spots): continue
        spots.append((x, y, s)); put_at(kinds[dice.choice(6)], Matrix.Translation((x, y, s * .45)) @ Matrix.Rotation(dice.normal() * .5, 4, "Z") @ Matrix.Scale(s, 4))
    s = Stuff("satin", CLEAR, .42); s.b.inputs["Base Color"].default_value = (*rgb("#d4305c"), 1); s.b.inputs["Sheen Weight"].default_value = .5; put(raw("satin", [(-30, -30, 0), (30, -30, 0), (30, 30, 0), (-30, 30, 0)], [[0, 1, 2, 3]], s.bumpy(.35, .5, .35).done())); lamp("AREA", (-7, 9, 12), 1500, (1, .94, .9), 3, (0, -1, 0)); lamp("AREA", (9, -4, 9), 420, (1, .7, .8), 5, (0, -2, 0)); eye((0, 0, 30), (0, 0, 0), flat=10); shoot("hearts", dict(rich=1.08), -.1)


def winter():
    dice = np.random.default_rng(3); look = dict(up=30, way=-58, sun=(.66, .80, 1), power=1.1, sky=("#0a1a52", "#21488c", "#6fa4cc"), cloud=0, stars=1, lit=1, white=1, fill=3.6, haze=("#2c5488", 900)); S = bpy.context.scene; sun = sky(look, S); lamp("SUN", tuple(sun * 50), 2.6, look["sun"], .02)
    far = lambda x, y: .9 * np.sin(x / 9 + 1) + .5 * np.sin(x / 4.1 + y / 6) + np.clip((y - 40) / 90, 0, None) ** 1.3 * 34 * (1 + .3 * np.sin(x / 26)) ; xs, ys = np.meshgrid(np.linspace(-1, 1, 320), np.r_[np.linspace(2, 50, 200), np.linspace(50.5, 260, 130)]); xs = xs * (ys * .9 + 12); z = far(xs, ys) + .12 * soft(dice, 8, xs.shape); n = len(ys); k = np.arange(xs.size).reshape(xs.shape); s = Stuff("snow", look, .7).bumpy(1.2, .05, .7); s.b.inputs["Base Color"].default_value = (.86, .90, .97, 1); s.b.inputs["Subsurface Weight"].default_value = .1; put(raw("snow", np.stack([xs, ys, z], -1).reshape(-1, 3), np.stack([k[:-1, :-1], k[:-1, 1:], k[1:, 1:], k[1:, :-1]], -1).reshape(-1, 4), s.done()))
    firs, near = ([raw("fir", *(t := fir(np.random.default_rng(q), 1, *fine))[:2], Stuff("fir", look).tone().done(), False, t[2]) for q in range(3)] for fine in ((22, 11), (60, 26)))
    for _ in range(1500):
        y = 44 + dice.random() ** 1.3 * 190; x = dice.uniform(-1, 1) * (y * .6 + 8)
        if math.hypot(x - 1, y - 62) < 13 or (abs(x) < 12 and y < 70): continue
        w = dice.uniform(7, 13); put(firs[dice.integers(3)], (x, y, float(far(x, y)) - .4), dice.random() * 6, (w, w, w * 1.25))
    for x, y, w in ((-11.5, 34, 15), (12.6, 36, 17), (-17, 46, 17), (18, 52, 16), (-11.2, 52, 12), (14.5, 60, 15), (-13, 62, 15)): put(near[int(w) % 3], (x, y, float(far(x, y)) - .5), x, (w, w, w * 1.2))
    cottage({**look, "stars": 1}, (1.5, 62., float(far(1.5, 62.)) + .9), False)
    fy = 4 + dice.random(1500) ** .7 * 50; v, f, c = dots(dice, dice.uniform(-.4, .4, 1500) * fy, fy, 3 + dice.uniform(-.25, .7, 1500) * fy, .028, np.ones((1500, 3)), 1.); put(raw("flakes", v, f, gloss("flakes", "#ffffff", .8, glow=.5))); eye((0, 0, 5.0), (0, 60, 17), 44); shoot("winter", dict(stars=1, rich=1.12), .75, "AgX - Punchy")


def sea():
    look = dict(up=6.5, way=-5, sun=(1, .62, .34), power=3.5, sky=("#4a5fb0", "#f08a6a", "#ffcf66"), cloud=.53, cloudy="#ffb486", fill=1.4, haze=("#f0a070", 5000)); S = bpy.context.scene; sun = sky(look, S); lamp("SUN", tuple(sun * 50), 3.2, look["sun"], .03); dice = np.random.default_rng(5)
    s = Stuff("sea", look, .09); s.b.inputs["Base Color"].default_value = (.03, .05, .12, 1); s.b.inputs["Specular IOR Level"].default_value = .8; n = 420; near = np.geomspace(6, 3000, n); xs = np.linspace(-.55, .55, 360)[None] * near[:, None]; ys = np.repeat(near[:, None], 360, 1); z = sum(h * np.sin((xs * math.cos(a) + ys * math.sin(a)) * TAU / l + p) * np.clip(1.2 - ys / (l * 60), 0, 1) for h, l, a, p in ((.16, 9, 1.3, 0), (.10, 5.3, 1.9, 2), (.06, 3.1, 1.0, 4), (.03, 1.7, 2.3, 1), (.02, 1.1, 1.6, 5))); k = np.arange(xs.size).reshape(xs.shape); co = s.n("ShaderNodeTexCoord").outputs["Object"]; mp = s.n("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (.8, 1.7, 1); s.l(co, mp.inputs[0]); wave = s.n("ShaderNodeTexNoise", _Scale=.9, _Detail=6., _Roughness=.6); s.l(mp.outputs[0], wave.inputs["Vector"]); b = s.n("ShaderNodeBump", _Strength=.5, _Distance=.25); s.l(wave.outputs[0], b.inputs["Height"]); s.l(b.outputs[0], s.b.inputs["Normal"]); put(raw("sea", np.stack([xs, ys, z], -1).reshape(-1, 3), np.stack([k[:-1, :-1], k[:-1, 1:], k[1:, 1:], k[1:, :-1]], -1).reshape(-1, 4), s.done()))
    for x0, y, w, h, q in ((-420, 1500, 420, 95, 1), (520, 1900, 520, 130, 2), (-150, 2600, 700, 90, 3)):
        r = np.random.default_rng(q); t = np.linspace(-1, 1, 200); line = h * np.clip(1 - t ** 2, 0, 1) ** .8 * (1 + .3 * soft(r, 22, (200, 1))[:, 0] + .1 * soft(r, 7, (200, 1))[:, 0]); v = np.concatenate([np.stack([x0 + t * w, np.full(200, y), np.full(200, -2.)], -1), np.stack([x0 + t * w, np.full(200, y), line], -1)]); i = np.arange(199); m = Stuff("isle", look); m.b.inputs["Base Color"].default_value = (*rgb("#5a3f68"), 1); put(raw("isle", v, np.stack([i, i + 1, i + 201, i + 200], -1), m.done()))
    # A boat under sail, a little heeled.
    hull, sail, wood = gloss("hull", "#f4ead8", .3, .6), gloss("sail", None, .8, through=.2), gloss("mast", "#6b4026", .5); tilt = Matrix.Translation((5.2, 44, .1)) @ Matrix.Rotation(-.5, 4, "Z") @ Matrix.Rotation(.10, 4, "X"); n, m = 30, 11; t = np.linspace(-1, 1, n); wide = .95 * (1 - np.abs(np.clip(t, -.75, 1)) ** 2.4) ** .7 + .02; a = np.linspace(0, math.pi, m); v = np.stack([np.repeat((t * 3.4)[:, None], m, 1), np.cos(a)[None] * wide[:, None], .75 + .25 * t[:, None] ** 2 - np.sin(a)[None] ** .8 * 1.1 * (1 - .5 * np.abs(t[:, None]) ** 3)], -1); put_at(raw("hull", v.reshape(-1, 3), grid(n, m), hull), tilt); put_at(raw("deck", np.stack([np.repeat((t * 3.3)[:, None], 2, 1), np.array([[-.9, .9]]) * wide[:, None], np.repeat((.62 + .25 * t ** 2)[:, None], 2, 1)], -1).reshape(-1, 3), grid(n, 2), wood), tilt); put_at(raw("mast", *turned([(.05, .5), (.03, 9.6)], 12), wood), tilt @ Matrix.Translation((.4, 0, 0)))
    for foot, tack, head in (((-3.1, 0, 1.3), (.3, 0, 1.3), (.35, 0, 9.3)), ((3.5, 0, 1.1), (.65, 0, 1.4), (.5, 0, 8.4))):
        A, B, H_ = map(np.array, (foot, tack, head)); q = 14; u, w = np.meshgrid(np.linspace(0, 1, q), np.linspace(0, 1, q), indexing="ij"); p = (A * (1 - w[..., None]) + B * w[..., None]) * (1 - u[..., None]) + H_ * u[..., None]; p[..., 1] += .75 * np.sin(np.pi * w) * (1 - u) ** .8 * np.sin(np.pi * np.clip(u + .12, 0, 1)) ; sh = np.repeat((.82 + .18 * (np.sin(u * 30) > -.96))[..., None], 3, 2) * np.array([1, .95, .86]); put_at(raw("sail", p.reshape(-1, 3), grid(q, q), sail, True, sh.reshape(-1, 3)), tilt)
    eye((0, 0, 4.2), (0, 60, 10.5), 42); shoot("sea", dict(rich=1.2), .15)


def stars():
    dice = np.random.default_rng(14); wall([(0, "#3c62b8"), (.35, "#22438f"), (.7, "#0e2260"), (1, "#060f38")], .6)
    s = Stuff("moon", CLEAR, .95); co = s.n("ShaderNodeTexCoord").outputs["Object"]; sea_ = s.n("ShaderNodeTexNoise", _Scale=1.3, _Detail=6., _Roughness=.6); s.l(co, sea_.inputs["Vector"]); r = s.n("ShaderNodeValToRGB"); e = r.color_ramp.elements; e[0].position, e[0].color = .40, (*rgb("#c9a877"), 1); e[1].position, e[1].color = .60, (*rgb("#fff3d6"), 1); s.l(sea_.outputs[0], r.inputs[0]); s.l(r.outputs[0], s.b.inputs["Base Color"]); s.l(r.outputs[0], s.b.inputs["Emission Color"]); s.b.inputs["Emission Strength"].default_value = .38; pits = None
    for scale, deep in ((2.2, .22), (4.5, .12), (9., .06)):
        q = s.n("ShaderNodeTexVoronoi", feature="SMOOTH_F1", _Scale=scale, _Smoothness=.25); s.l(co, q.inputs["Vector"]); m = s.n("ShaderNodeMapRange", interpolation_type="SMOOTHSTEP"); s.l(q.outputs["Distance"], m.inputs[0]); m.inputs[1].default_value, m.inputs[2].default_value = .16, .34; b = s.n("ShaderNodeBump", _Strength=.7, _Distance=deep); s.l(m.outputs[0], b.inputs["Height"])
        if pits: s.l(pits, b.inputs["Normal"])
        pits = b.outputs[0]
    s.l(pits, s.b.inputs["Normal"]); put(raw("moon", *ball(128), s.done()), (.1, 1.5, -.6), .8, 2.15)
    p = np.arange(10) / 10 * TAU + math.pi / 2; r_ = np.where(np.arange(10) % 2, .46, 1.); ring = np.stack([np.cos(p) * r_, 0 * p, np.sin(p) * r_], -1); V = [(0, -.34, 0), (0, .34, 0), *ring]; F = [[0, 2 + i, 2 + (i + 1) % 10] for i in range(10)] + [[1, 2 + (i + 1) % 10, 2 + i] for i in range(10)]; gold = [raw("star", V, F, gloss("gold", "#ffc650", .22, metal=1, glow=.12), False), raw("star2", V, F, gloss("silver", "#dfeaff", .2, metal=1, glow=.10), False)]
    for g in gold:
        pass
    thread = gloss("thread", "#cfdcff", .4)
    for i, (x, y, z, w) in enumerate([(-3.5, .2, .9, .50), (3.55, -.1, 1.5, .55), (-2.5, -1.2, -2.7, .42), (2.9, -1.0, -2.3, .50), (-4.1, 1.5, -1.6, .30), (4.2, 1.2, -.6, .32), (-1.3, -1.4, 2.35, .30), (1.7, -1.2, 2.6, .36)]):
        put_at(gold[i % 3 == 2], Matrix.Translation((x, y, z)) @ Matrix.Rotation(dice.normal() * .35, 4, "Z") @ Matrix.Rotation(dice.normal() * .10, 4, "Y") @ Matrix.Scale(w, 4)); put(raw("thread", *turned([(.006, 0), (.006, 12)], 6), thread), (x, y, z + w * .97))
    bead = raw("bead", *ball(10), gloss("bead", "#fff2cf", glow=8)); many(bead, [Matrix.Translation((dice.uniform(-7, 7), dice.uniform(4, 9), dice.uniform(-7, 11))) @ Matrix.Scale(.010 + .028 * dice.random() ** 3, 4) for _ in range(420)]); heaps = []
    for x, y, z, w in ((-3.6, 0, -5.3, 2.5), (3.4, .4, -5.2, 2.7), (0, 1.6, -4.7, 2.8), (-1.6, -2.2, -6.3, 2.2), (2.1, -2.4, -6.4, 2.2), (-5.4, 3, -3.6, 1.9), (5.6, 3, -3.4, 1.9), (0, -3, -7, 3)): heaps += heap(dice, x, y, z, w, 26)
    puffs(dice, heaps, color="#c9d8fb", fine=.10); lamp("AREA", (-6, -9, 8), 620, (1, .92, .78), 3, (0, 0, -1)); lamp("POINT", (.1, -1.6, -2.9), 34, (1, .82, .5), .8); lamp("AREA", (8, 2, -2), 420, (.5, .65, 1), 4, (0, 0, -3)); eye((0, -19, .4), (0, 0, .15), 66); shoot("stars", dict(stars=1, rich=1.15), .1)


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    for name in PICK: reset(); globals()[name]()
