"""MONTHS-3D-1: the twelve pictures of the Wall calendar. One valley with a lake, a cottage and an old tree, built once and
seen through the year: its light, its snow, its leaves and its flowers.

    pip install bpy scipy pillow
    python release/abilities/months.py <folder> [month 1 to 12 ...] [--draft]      (about three minutes a month)
    python release/abilities/months.py --pack <folder> ui/assets/months
"""
import math, os, sys, time
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates, zoom

WIDE, HIGH = 1600, 1000
# light: how high the Sun or Moon stands and where (0 is straight ahead, minus is left), its color and its strength.
Y = lambda **k: k
MONTHS = [
    Y(air=(("#ffffff",), .030, 2600, 1.), open=.45, up=15, way=98, sun=(1, .74, .52), power=3.8, sky=("#5d97d6", "#b5d3ec", "#fbdcc0"), snow=-50, ground=("#e6eef8", "#cfdcec"), woods="#33503f", leaf=None, white=1, ice=1, cloud=.50, cloudy="#ffffff", haze=("#c3d6ea", 11000)),
    Y(up=6, way=-24, sun=(1, .58, .44), power=3.4, sky=("#5f6bb8", "#d793b6", "#ffc59c"), snow=-50, ground=("#eee2ee", "#cfc2dc"), woods="#37465a", leaf=None, white=1, ice=.35, cloud=.58, cloudy="#ffc1b0", haze=("#dcaebf", 8500)),
    Y(up=34, way=-112, sun=(1, .95, .84), power=4.2, sky=("#3f86cf", "#9fcbea", "#dfeef2"), snow=420, ground=("#7fa04b", "#56813a"), woods="#3d6a3c", leaf=("#a9c75a", "#c3d878"), thin=1, flowers=("#ffd23c", "#fff2a0", "#ffffff"), cloud=.52, cloudy="#ffffff", haze=("#bcd6e8", 15000)),
    Y(air=(("#ffd6e2", "#ffb3c9", "#fff2f6"), .045, 420, .25), up=36, way=108, sun=(1, .96, .88), power=4.2, sky=("#4f9be0", "#a9d5f0", "#e9f1f4"), snow=620, ground=("#8cb44e", "#5c9440"), woods="#4b7f45", leaf=("#ffc7d8", "#f59ab9", "#ffeaf0"), flowers=("#ffffff", "#ffb7cf", "#ffe26b"), cloud=.52, cloudy="#ffffff", haze=("#c4dcec", 15000)),
    Y(rich=1.02, up=42, way=-104, sun=(1, .97, .90), power=4.6, sky=("#2f83d6", "#8cc6ee", "#daeef4"), snow=800, ground=("#7ab043", "#468a34"), woods="#3c7a3c", leaf=("#6db53c", "#8ecb52", "#4f9a34"), flowers=("#e5382e", "#ff6a3c", "#ffffff", "#4b6fe0"), cloud=.53, cloudy="#ffffff", haze=("#b7d6ea", 18000)),
    Y(open=.95, fill=3., up=14.5, way=-9, sun=(1, .66, .36), power=4.4, sky=("#3b78cc", "#f0a066", "#ffc04e"), snow=980, ground=("#9aad44", "#5b8a34"), woods="#3c6a38", leaf=("#67a83a", "#89bf4a", "#4a8a33"), flowers=("#8159dd", "#a983ff", "#ffd84c", "#ffffff"), cloud=.57, cloudy="#ffca8c", haze=("#e8b088", 14000)),
    Y(fill=11., up=34, way=104, sun=(.62, .76, 1), power=2.0, sky=("#08143a", "#16306c", "#7b5a7e"), snow=1100, ground=("#4f7a52", "#2f5b41"), woods="#2c5a44", leaf=("#3f7f4a", "#2e6a40", "#59995a"), stars=1, lit=1, glow="fireflies", cloud=0, cloudy="#5d6aa8", haze=("#22376f", 11000)),
    Y(rich=1.04, open=.95, fill=3., up=12, way=-3, sun=(1, .70, .40), power=4.4, sky=("#3f6fc4", "#f59a52", "#ffc455"), snow=1200, ground=("#e6c258", "#c49a3c"), woods="#57702f", leaf=("#6f9a38", "#8fae44", "#557f31"), wheat=1, cloud=.58, cloudy="#ffab6e", haze=("#d8a48c", 14000)),
    Y(up=22, way=-96, sun=(1, .86, .66), power=4.0, sky=("#4f93cb", "#b4d5e2", "#f6e6c4"), snow=1000, ground=("#b6ac4c", "#87893a"), woods="#7b8538", leaf=("#dcae2e", "#b9a437", "#f0cc55"), cloud=.52, cloudy="#fffaf0", haze=("#d3dcd8", 13000)),
    Y(air=(("#e8702c", "#c8402a", "#f7b043"), .085, 110, .18), up=16, way=-92, sun=(1, .76, .50), power=4.2, sky=("#3a7cc8", "#9fc2e0", "#ffe0b0"), snow=760, ground=("#ad8038", "#85602c"), woods="#b0522a", woods2="#d78a2c", leaf=("#e2622a", "#c23a20", "#f5a035"), cloud=.54, cloudy="#ffdcb8", haze=("#b9c4dc", 14000)),
    Y(rich=1.3, up=14, way=-70, sun=(.95, .93, .90), power=1.5, sky=("#7289a3", "#a9b8c6", "#d9d8d4"), snow=380, ground=("#8d8260", "#6a6244"), woods="#56605c", leaf=None, lit=1, cloud=.40, cloudy="#dfe4e8", haze=("#b9c3cb", 900)),
    Y(fill=2., up=34, way=-100, sun=(.66, .80, 1), power=.75, sky=("#040b2a", "#0f2a5c", "#2f6f86"), snow=-50, ground=("#dbe8fa", "#b6cbe8"), woods="#24453f", leaf=None, white=1, stars=1, aurora=1, lit=1, cloud=0, cloudy="#6f86b8", haze=("#1d3f74", 13000)),
]
NAMES = [f"{at + 1:02d}" for at in range(12)]


def pack(source, home):
    from PIL import Image
    os.makedirs(home, exist_ok=True)
    for name in NAMES:
        if not os.path.exists(f"{source}/{name}.png"): continue
        sheet = Image.open(f"{source}/{name}.png").convert("RGB")
        for quality in range(80, 50, -4):   # the finest that stays under 240 KB
            sheet.save(f"{home}/{name}.webp", quality=quality, method=6)
            if os.path.getsize(f"{home}/{name}.webp") < 240_000: break
        print(name, quality, os.path.getsize(f"{home}/{name}.webp"))


if "--pack" in sys.argv: pack(*sys.argv[2:4]); sys.exit()
import bpy
from mathutils import Vector

DRAFT = "--draft" in sys.argv; OUT = sys.argv[1]; PICK = [int(a) for a in sys.argv[2:] if a.isdigit()] or range(1, 13); T0 = time.time()
rgb = lambda code: tuple((v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4) for v in (int(code[i:i + 2], 16) / 255 for i in (1, 3, 5)))
blend = lambda a, b, k: tuple(x + (y - x) * k for x, y in zip(a, b))


def soft(dice, cells, shape): return map_coordinates(dice.standard_normal((int(shape[0] / cells) + 4, int(shape[1] / cells) + 4)), np.meshgrid(np.arange(shape[0]) / cells + .7, np.arange(shape[1]) / cells + .7, indexing="ij"), order=3)


# ---------- the land ----------
def carve(rise, cell, rounds, dice, steep=1.5):
    """Land that rises and is carved by the rain that runs down it (see release/olympus/range.py)."""
    H, W = rise.shape; edge = np.minimum(1, np.minimum(np.arange(H), np.arange(H)[::-1])[:, None] / 24); high = (soft(dice, 18, (H, W)) * 8 + soft(dice, 7, (H, W)) * 5 + dice.standard_normal((H, W)) * 2 + 20) * edge; flat = np.arange(W * H).reshape(H, W)
    most = (cell * (steep + .5 * soft(dice, 9, (H, W)).clip(-1, 1))).ravel().tolist()
    for _ in range(rounds):
        high = high + rise * edge * 20; padded = np.pad(high, 1, constant_values=-1.); best, to = np.zeros((H, W)), flat.copy()
        for a in (-1, 0, 1):
            for b in (-1, 0, 1):
                if not (a or b): continue
                fall = (high - padded[1 + a:H + 1 + a, 1 + b:W + 1 + b]) / (cell * math.hypot(a, b))
                if a: fall[0 if a < 0 else -1] = 0
                if b: fall[:, 0 if b < 0 else -1] = 0
                better = fall > best; best[better] = fall[better]; to[better] = flat[better] + a * W + b
        order = np.argsort(high, axis=None).tolist(); down = to.ravel().tolist(); rain = [1.] * (W * H)
        for i in reversed(order):
            if down[i] != i: rain[down[i]] += rain[i]
        cut = (.10 * np.array(rain) ** .38).tolist(); h = high.ravel().tolist()
        for i in order:
            j = down[i]
            if j != i: h[i] = min((h[i] + cut[i] * h[j]) / (1 + cut[i]), h[j] + most[i])
        high = np.array(h).reshape(H, W); high[0] = high[-1] = 0
    return high


def mountains():
    kept = os.path.join(OUT, "land.npy")
    if os.path.exists(kept): return np.load(kept)
    dice = np.random.default_rng(12); W, H = 440, 260; x, y = np.meshgrid(np.linspace(-5200, 5200, W), np.linspace(900, 7000, H)); a, b = soft(dice, 46, (H, W)), soft(dice, 46, (H, W))
    bump = lambda px, py, wx, wy, much: much * np.exp(-((x + 420 * a - px) / wx) ** 2 - ((y + 420 * b - py) / wy) ** 2)
    rise = .07 + bump(-700, 4700, 1000, 1000, 1.0) + bump(-2600, 4900, 1300, 1000, .62) + bump(1500, 5200, 1300, 1000, .66) + bump(3400, 5000, 1300, 1100, .7) + bump(-3000, 2300, 1300, 600, .22) + bump(2700, 2300, 1400, 600, .24)
    rise *= np.maximum(.3, 1 + .22 * soft(dice, 24, (H, W)) + .12 * soft(dice, 11, (H, W))); high = carve(rise, 24., 110, dice, .85); high *= .75 + .35 * np.clip(high / 1300, 0, 1.3); high *= min(2.2, .40 / (high / y).max())
    os.makedirs(OUT, exist_ok=True); np.save(kept, high); print("carved", round(time.time() - T0), flush=True); return high


near_edge = lambda x: 40 + 5 * np.sin(x / 23 + .8) + 3 * np.sin(x / 9.5) - 9 * np.clip((x - 6) / 30, 0, 1) - 7 * np.clip((-x - 14) / 30, 0, 1)
far_edge = lambda x: 176 + 11 * np.sin(x / 47 + 2) + 5 * np.sin(x / 17) - 16 * np.exp(-((x + 21) / 16) ** 2)
KNOLL = (17.5, 33.0)


def land(x, y):
    """How high the ground lies over the water near the lake."""
    a, b = near_edge(x), far_edge(x); near = np.clip((a - y) / 26, -1, 1); far = (y - b)
    bank = np.where(near > 0, 2.5 * np.clip(near, 0, None) ** .7 + .35 * np.sin(x / 7 + y / 5) * near, near * 9)
    hill = np.where(far > 0, 1.2 * np.clip(far / 6, 0, 1) + (np.clip(far, 0, None) / 640) ** 1.25 * 62 * (1 + .30 * np.sin(x / 130 + 1) + .22 * np.sin(x / 57 + y / 90) + .55 * np.clip(np.abs(x + 20) / 420, 0, 1.4)) + 5 * np.clip(far / 90, 0, 1) * np.sin(x / 31 + y / 37) * np.sin(y / 43 - x / 60), np.where(far > -12, far * .7, -9))
    mound = 2.0 * np.exp(-((x - KNOLL[0]) / 11) ** 2 - ((y - KNOLL[1] + 3) / 9) ** 2)
    return np.where(y < (a + b) / 2, bank + mound, hill)


# ---------- building blocks ----------
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); return bpy.context.scene


def raw(name, v, f, m, smooth=True, colors=None):
    """A mesh from a list of places and a list of faces with equally many corners; `colors` one for each place."""
    v, f = np.asarray(v, np.float32), np.asarray(f, np.int32); me = bpy.data.meshes.new(name); me.vertices.add(len(v)); me.vertices.foreach_set("co", v.ravel()); me.loops.add(f.size); me.loops.foreach_set("vertex_index", f.ravel())
    me.polygons.add(len(f)); me.polygons.foreach_set("loop_start", np.arange(0, f.size, f.shape[1])); me.update(calc_edges=True); me.polygons.foreach_set("use_smooth", [smooth] * len(f))
    if colors is not None: a = me.color_attributes.new("tone", "FLOAT_COLOR", "POINT"); a.data.foreach_set("color", np.concatenate([np.asarray(colors, np.float32), np.ones((len(v), 1), np.float32)], 1).ravel())
    me.materials.append(m); return me


def put(me, at=(0, 0, 0), turn=0, size=1): o = bpy.data.objects.new(me.name, me); o.location = at; o.rotation_euler = (0, 0, turn); o.scale = (size,) * 3 if not isinstance(size, tuple) else size; bpy.context.scene.collection.objects.link(o); return o
def sheet(xs, ys, z): h, w = z.shape; n = np.arange(w * h).reshape(h, w); return np.stack([xs, ys, z], -1).reshape(-1, 3), np.stack([n[:-1, :-1], n[:-1, 1:], n[1:, 1:], n[1:, :-1]], -1).reshape(-1, 4)


class Stuff:
    """A material whose color fades into the air with distance."""
    def __init__(s, name, look, rough=.85): s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.b = s.t.nodes["Principled BSDF"]; s.b.inputs["Roughness"].default_value = rough; s.b.inputs["Specular IOR Level"].default_value = .25; s.look = look
    def n(s, kind, **v):
        x = s.t.nodes.new(kind)
        for k, a in v.items():
            if k[0] == "_": x.inputs[k[1:].replace("_", " ")].default_value = a
            else: setattr(x, k, a)
        return x
    def l(s, a, b): s.t.links.new(a, b)
    def tone(s): a = s.n("ShaderNodeVertexColor", layer_name="tone"); s.l(a.outputs[0], s.b.inputs["Base Color"]); return s
    def bumpy(s, scale, deep, much=1.):
        """Fine relief that the mesh is too coarse for."""
        x = s.n("ShaderNodeTexNoise", _Scale=scale, _Detail=9., _Roughness=.66); s.l(s.n("ShaderNodeTexCoord").outputs["Object"], x.inputs["Vector"]); b = s.n("ShaderNodeBump", _Strength=much, _Distance=deep); s.l(x.outputs[0], b.inputs["Height"]); s.l(b.outputs[0], s.b.inputs["Normal"]); return s
    def thin(s, color=None):
        """Light shines through, as through leaves and grass."""
        t = s.n("ShaderNodeBsdfTranslucent"); a = s.n("ShaderNodeVertexColor", layer_name="tone"); s.l(a.outputs[0], t.inputs[0]); mix = s.n("ShaderNodeMixShader", _Fac=.42); s.l(s.b.outputs[0], mix.inputs[1]); s.l(t.outputs[0], mix.inputs[2]); return s.done(mix.outputs[0])
    def done(s, out=None):
        color, far = s.look["haze"]; d = s.n("ShaderNodeCameraData"); e = s.n("ShaderNodeEmission"); e.inputs[0].default_value = (*rgb(color), 1); e.inputs[1].default_value = s.look.get("airy", 1.)
        k = s.n("ShaderNodeMath", operation="DIVIDE"); s.l(d.outputs["View Distance"], k.inputs[0]); k.inputs[1].default_value = -far; p = s.n("ShaderNodeMath", operation="EXPONENT"); s.l(k.outputs[0], p.inputs[0]); q = s.n("ShaderNodeMath", operation="SUBTRACT"); q.inputs[0].default_value = 1; s.l(p.outputs[0], q.inputs[1])
        mix = s.n("ShaderNodeMixShader"); s.l(q.outputs[0], mix.inputs[0]); s.l(out or s.b.outputs[0], mix.inputs[1]); s.l(e.outputs[0], mix.inputs[2]); s.l(mix.outputs[0], s.t.nodes["Material Output"].inputs[0]); return s.m


# ---------- what grows ----------
def fir(dice, white, rings=22, fans=11):
    """A fir of drooping fans of needles; snow lies on them when `white`."""
    v, f, c = [], [], []; green, snowy = np.array(rgb("#24402f")), np.array((.80, .86, .95))
    for ring in range(rings):
        z = .10 + ring / rings * .88; r = (1 - z) ** .85 * .30 * (.85 + .3 * dice.random()); many = fans if ring < rings * .64 else fans * 2 // 3; turn = dice.random() * 6.28
        for k in range(many):
            a = turn + k / many * 6.283 + dice.normal() * .12; w = r * 3.96 / fans; q = r * (.8 + .4 * dice.random()); d = np.array([math.cos(a), math.sin(a), 0]); s = np.array([-math.sin(a), math.cos(a), 0]); i = len(v)
            v += [np.array([0, 0, z + .05]), d * q * .6 - s * w + [0, 0, z - .01], d * q + [0, 0, z - .06], d * q * .6 + s * w + [0, 0, z - .01]]; f.append([i, i + 1, i + 2, i + 3]); tone = green * (.7 + .7 * dice.random()); much = white * (.55 + .45 * dice.random()); c += [tone * (1 - much) + snowy * much] * 2 + [tone * (1 - much * .4) + snowy * much * .4] + [tone * (1 - much) + snowy * much]
    return v, f, c


def crown(dice, colors, n=900 if DRAFT else 6000):
    """A round leafy tree seen from far away."""
    v, f, c = [], [], []; balls = [(dice.normal() * .13, dice.normal() * .13, .48 + .34 * dice.random(), .17 + .10 * dice.random()) for _ in range(8)]
    for _ in range(n):
        x, y, z, r = balls[dice.integers(8)]; d = dice.normal(size=3); d /= np.linalg.norm(d); p = np.array([x, y, z]) + d * r * (.75 + .3 * dice.random()); a = np.cross(d, dice.normal(size=3)); a /= np.linalg.norm(a); b = np.cross(d, a) + d * dice.normal() * .5; s = .028 if DRAFT else .0115; i = len(v)
        v += [p - a * s - b * s, p + a * s - b * s, p + a * s + b * s, p - a * s + b * s]; f.append([i, i + 1, i + 2, i + 3]); c += [np.array(colors[dice.integers(len(colors))]) * (.45 + .7 * dice.random() + .35 * d[2])] * 4
    return v, f, c


def old_tree(dice):
    """Its branches as tapering pipes, and the ends where leaves grow. The same one every month."""
    v, f, tips, along = [], [], [], []
    def pipe(line, r0, r1):
        base = len(v); n = 9
        for k, p in enumerate(line):
            d = line[min(k + 1, len(line) - 1)] - line[max(k - 1, 0)]; d = d / np.linalg.norm(d); a = np.cross(d, [.3, .5, .81]); a /= np.linalg.norm(a); b = np.cross(d, a); r = r0 + (r1 - r0) * k / (len(line) - 1)
            for q in range(n): t = q / n * 6.283; v.append(p + (a * math.cos(t) + b * math.sin(t)) * r)
        for k in range(len(line) - 1):
            for q in range(n): f.append([base + k * n + q, base + k * n + (q + 1) % n, base + (k + 1) * n + (q + 1) % n, base + (k + 1) * n + q])
    def grow(p, d, long, r, step):
        line = [p]; here = d
        for k in range(5): here = here + dice.normal(size=3) * .11 + np.array([0, 0, .035 if step else 0]); here = here / np.linalg.norm(here); line.append(line[-1] + here * long / 5)
        pipe(line, r, r * .66); along.extend(line[1:])
        if step >= 7 or r < .012: tips.append((line[-1], here)); return
        if step > 3: tips.append((line[-1], here))
        many = 4 if step == 0 else 2 if dice.random() > .35 else 3; turn = dice.random() * 6.28; side = np.cross(here, [.2, .1, .97]); side /= np.linalg.norm(side) + 1e-6; other = np.cross(here, side)
        for k in range(many): a = turn + k / many * 6.283; lean = (.62 if step == 0 else .50) + .25 * dice.random(); e = here * math.cos(lean) + (side * math.cos(a) + other * math.sin(a)) * math.sin(lean); e[2] = max(e[2], -.12); grow(line[-1], e / np.linalg.norm(e), long * (.74 + .14 * dice.random()), r * (.66 if many > 2 else .72), step + 1)
    grow(np.array([0, 0, -.4]), np.array([-.05, 0, 1.]), 3.0, .46, 0)
    for k in range(7): a = k / 7 * 6.283 + .3; d = np.array([math.cos(a), math.sin(a), 0]); pipe([np.array([0, 0, .75]) + d * .28, d * .55 + [0, 0, .25], d * 1.0 + [0, 0, .02], d * 1.5 + [0, 0, -.22]], .20, .05)
    return v, f, tips, along


def leaves(dice, tips, colors, each, size, spread):
    P = np.array([t[0] for t in tips]); n = len(P) * each; p = np.repeat(P, each, 0) + dice.normal(size=(n, 3)) * spread; d = dice.normal(size=(n, 3)); d[:, 2] += .7; d /= np.linalg.norm(d, axis=1, keepdims=True); a = np.cross(d, dice.normal(size=(n, 3))); a /= np.linalg.norm(a, axis=1, keepdims=True); b = np.cross(d, a); s = size * (.6 + .8 * dice.random((n, 1)))
    v = np.stack([p - a * s, p - b * s * .55, p + a * s, p + b * s * .55], 1).reshape(-1, 3); tone = np.array(colors)[dice.integers(0, len(colors), n)] * (.7 + .5 * dice.random((n, 1))); return v, np.arange(n * 4).reshape(n, 4), np.repeat(tone, 4, 0)


def grass(dice, look, count):
    """Blades on the near bank, tall and bent, or ears of wheat."""
    wheat = look.get("wheat"); x = dice.uniform(-46, 52, count * 3); y = 9 + dice.random(count * 3) ** 1.7 * 44; ok = (y < near_edge(x) - .25) & (np.abs(x) < y * .70 + 3); x, y = x[ok][:count], y[ok][:count]; n = len(x); z = land(x, y); tall = (.95 if wheat else .40) * (.55 + .8 * dice.random(n)) * (1 - .5 * (np.hypot(x - KNOLL[0], y - KNOLL[1]) < 2.2))
    if look.get("white"): tall *= np.where(dice.random(n) < .035, 1.15, 0)
    a = dice.random(n) * 6.283; w = .011 + .010 * y / 30; lean = tall * (.25 + .5 * dice.random(n)); dx, dy = np.cos(a) * lean + .12 * tall, np.sin(a) * lean; sx, sy = -np.sin(a) * w, np.cos(a) * w; keep = tall > .01; i_ = np.nonzero(keep)[0]; x, y, z, tall, dx, dy, sx, sy = (q[i_] for q in (x, y, z, tall, dx, dy, sx, sy)); n = len(x)
    v = np.stack([np.stack([x - sx, y - sy, z - .03], -1), np.stack([x + sx, y + sy, z - .03], -1), np.stack([x + dx * .4 + sx * .7, y + dy * .4 + sy * .7, z + tall * .62], -1), np.stack([x + dx * .4 - sx * .7, y + dy * .4 - sy * .7, z + tall * .62], -1), np.stack([x + dx, y + dy, z + tall], -1)], 1).reshape(-1, 3); k = np.arange(n)[:, None] * 5; f = np.concatenate([k + [0, 1, 2], k + [0, 2, 3], k + [3, 2, 4]])
    light, deep = (np.array(rgb(c)) for c in look["ground"]); mix = dice.random((n, 1)); tone = (light * mix + deep * (1 - mix)) * (.75 + .5 * dice.random((n, 1)))
    if look.get("white"): tone = np.array(rgb("#8a765c")) * (.6 + .6 * mix)
    c = np.repeat(tone, 5, 0) * np.tile(np.array([.55, .55, .95, .95, 1.25])[:, None], (n, 1)); return v, f, c, (x + dx, y + dy, z + tall, tall)


def dots(dice, x, y, z, size, tones, flat=.6):
    """Small round heads: flowers, ears, berries, fireflies."""
    n = len(x); k = 6; t = np.arange(k) / k * 6.283; tilt = dice.normal(size=(n, 2)) * .35; r = size * (.7 + .6 * dice.random(n)); px = np.cos(t)[None] * r[:, None]; py = np.sin(t)[None] * r[:, None]; top = np.stack([x, y, z + r * flat], -1); ring = np.stack([x[:, None] + px, y[:, None] + py, z[:, None] + px * tilt[:, :1] + py * tilt[:, 1:]], -1); under = np.stack([x, y, z - r * flat * .8], -1)
    v = np.concatenate([top[:, None], ring, under[:, None]], 1).reshape(-1, 3); q = np.arange(n)[:, None, None] * (k + 2); j = np.arange(k); f = np.concatenate([(q + np.stack([0 * j, 1 + j, 1 + (j + 1) % k], -1)[None]).reshape(-1, 3), (q + np.stack([0 * j + k + 1, 1 + (j + 1) % k, 1 + j], -1)[None]).reshape(-1, 3)]); return v, f, np.repeat(np.asarray(tones), k + 2, 0)


def cottage(look, at, stage=True):
    S = lambda c, r=.8: (lambda s: (setattr(s.b.inputs["Base Color"], "default_value", (*rgb(c), 1)), s.done())[1])(Stuff("wall", look, r))
    wall, wood, roof, stone, pane = S("#efe0c4"), S("#5b3b28"), S("#f4f8ff" if look.get("white") else "#8e4430"), S("#9a8f86"), Stuff("pane", look, .2)
    pane.b.inputs["Base Color"].default_value = (.05, .07, .10, 1); lit = look.get("lit"); pane.b.inputs["Emission Color"].default_value = (1, .60, .22, 1); pane.b.inputs["Emission Strength"].default_value = (1.7 if look.get("stars") else 1.6) if lit else 0; pane = pane.done(pane.b.outputs[0])
    x, y, z = at; turn = .32; co, si = math.cos(turn) * 1.5, math.sin(turn) * 1.5; place = lambda p: (x + p[0] * co - p[1] * si, y + p[0] * si + p[1] * co, z + p[2] * 1.5)
    def box(cx, cy, cz, w, d, h, m): v = [place((cx + a * w / 2, cy + b * d / 2, cz + c * h / 2)) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)]; put(raw("box", v, [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]], m, False))
    box(0, 0, 1.6, 8.4, 5.6, 4.2, wall); box(0, 0, -.3, 8.9, 6.1, 1.0, stone)
    for s in (-1, 1): put(raw("roof", [place(p) for p in ((-4.9, s * 3.5, 3.35), (4.9, s * 3.5, 3.35), (4.9, 0, 6.5), (-4.9, 0, 6.5), (-4.9, s * 3.5, 3.72), (4.9, s * 3.5, 3.72), (4.9, 0, 6.95), (-4.9, 0, 6.95))], [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [3, 0, 4, 7]], roof, False))
    for s in (-1, 1): put(raw("gable", [place(p) for p in ((s * 4.2, -2.8, 3.6), (s * 4.2, 2.8, 3.6), (s * 4.2, 0, 6.4))], [[0, 1, 2]], wall, False))
    for k in (-2.7, 2.5): box(k, -2.83, 1.9, 1.5, .1, 1.5, pane); [box(k, -2.9, 1.9 + q, 1.75, .12, .14, wood) for q in (-.8, 0, .8)]; [box(k + q, -2.9, 1.9, .14, .12, 1.7, wood) for q in (-.8, .8)]
    box(0, -2.86, 1.25, 1.35, .14, 2.7, wood); box(2.6, .9, 6.9, 1.0, 1.0, 2.6, stone)   # a door and a chimney
    if stage: box(-1.5, -12.5, -.55, 1.5, 15, .16, wood)
    for k in (-18.5, -14, -9) if stage else (): [box(-1.5 + s * .75, k, -1.1, .18, .18, 1.6, wood) for s in (-1, 1)]
    if lit:
        d = bpy.data.lights.new("lamp", "POINT"); d.energy = 800 if look.get("stars") else 500; d.color = (1, .62, .28); d.shadow_soft_size = .6; q = bpy.data.objects.new("lamp", d); q.location = place((0, -5.2, 2.6)); bpy.context.scene.collection.objects.link(q)


# ---------- one month ----------
def sky(look, S):
    w = bpy.data.worlds.new("sky"); S.world = w; w.use_nodes = True; t = w.node_tree; n, l = t.nodes, t.links; out = n["World Output"]; bg = n["Background"]
    def node(kind, **v):
        x = n.new(kind)
        for k, a in v.items():
            if k[0] == "_": x.inputs[k[1:].replace("_", " ")].default_value = a
            else: setattr(x, k, a)
        return x
    def ma(op, a, b=None, c=None, clamp=False):
        x = node("ShaderNodeMath", operation=op, use_clamp=clamp)
        for i, v in enumerate((a, b, c)):
            if v is None: continue
            if isinstance(v, (int, float)): x.inputs[i].default_value = v
            else: l.new(v, x.inputs[i])
        return x.outputs[0]
    def mix(k, a, b, way="MIX"):
        x = node("ShaderNodeMix", data_type="RGBA", blend_type=way)
        for i, v in ((0, k), (6, a), (7, b)):
            if isinstance(v, tuple): x.inputs[i].default_value = (*v, 1)
            elif isinstance(v, (int, float)): x.inputs[i].default_value = v
            else: l.new(v, x.inputs[i])
        return x.outputs[2]
    d = node("ShaderNodeTexCoord").outputs["Generated"]; xyz = node("ShaderNodeSeparateXYZ"); l.new(d, xyz.inputs[0]); up = ma("ABSOLUTE", xyz.outputs[2]); top, mid, low = (rgb(c) for c in look["sky"])
    ramp = node("ShaderNodeValToRGB"); e = ramp.color_ramp.elements; e[0].position, e[0].color = 0, (*low, 1); e[1].position, e[1].color = .46, (*top, 1); q = e.new(.15); q.color = (*mid, 1); l.new(up, ramp.inputs[0]); color = ramp.outputs[0]
    a, h = math.radians(look["way"]), math.radians(look["up"]); sun = Vector((math.sin(a) * math.cos(h), math.cos(a) * math.cos(h), math.sin(h))); dot = node("ShaderNodeVectorMath", operation="DOT_PRODUCT"); l.new(d, dot.inputs[0]); dot.inputs[1].default_value = sun; near = ma("MAXIMUM", dot.outputs["Value"], 0.); night = look.get("stars")
    if not night: color = mix(ma("MULTIPLY", ma("POWER", near, 9.), .55), color, tuple(c * 1.25 for c in look["sun"])); color = mix(ma("MULTIPLY", ma("POWER", near, 220.), .9), color, tuple(c * 3 for c in look["sun"]))
    if night:
        cells = node("ShaderNodeTexVoronoi", feature="F1", _Scale=210.); l.new(d, cells.inputs["Vector"]); big = ma("MULTIPLY", cells.outputs["Color"], 1.); star = ma("POWER", ma("SUBTRACT", 1., ma("MULTIPLY", cells.outputs["Distance"], 5.2), clamp=True), 3.); star = ma("MULTIPLY", star, ma("POWER", big, 3.)); color = mix(1., color, mix(ma("MULTIPLY", star, 1.), (0, 0, 0), (2.4, 2.8, 3.6)), "ADD")
    flat = node("ShaderNodeCombineXYZ"); deep = ma("ADD", up, .10); l.new(ma("DIVIDE", xyz.outputs[0], deep), flat.inputs[0]); l.new(ma("DIVIDE", xyz.outputs[1], deep), flat.inputs[1])
    if look["cloud"]:
        def heap(shift): q = node("ShaderNodeVectorMath", operation="ADD"); l.new(flat.outputs[0], q.inputs[0]); q.inputs[1].default_value = shift; x = node("ShaderNodeTexNoise", _Scale=.85, _Detail=9., _Roughness=.56, _Distortion=.25); l.new(q.outputs[0], x.inputs["Vector"]); return x.outputs[0]
        here, lee = heap((3.1, 1.7, 0)), heap((3.1 + sun.x * .22, 1.7 + sun.y * .22, .05)); thick = ma("MULTIPLY", ma("SUBTRACT", here, look["cloud"] - .02), 9., clamp=True); thick = ma("MULTIPLY", thick, ma("MULTIPLY", up, 9., clamp=True)); lightside = ma("ADD", ma("MULTIPLY", ma("SUBTRACT", here, lee), 5.), .62, clamp=True)
        bright = tuple(c * 1.15 for c in rgb(look["cloudy"])); color = mix(ma("MULTIPLY", thick, .92), color, mix(lightside, blend(rgb(look["cloudy"]), mid, .62), bright))
    if look.get("aurora"):
        for (shift, tint, high) in ((0., (.10, .95, .50), .40), (1.9, (.12, .55, .95), .54), (4.1, (.45, .22, .85), .66)):
            wave = node("ShaderNodeTexNoise", _Scale=1.7, _Detail=2., noise_dimensions="1D"); l.new(ma("ADD", xyz.outputs[0], shift), wave.inputs["W"]); base = ma("ADD", ma("MULTIPLY", ma("SUBTRACT", wave.outputs[0], .5), .28), high - .12); over = ma("SUBTRACT", up, base); rays = node("ShaderNodeTexNoise", _Scale=26., _Detail=3., noise_dimensions="1D"); l.new(ma("ADD", xyz.outputs[0], shift * 2), rays.inputs["W"])
            fall = ma("MULTIPLY", ma("EXPONENT", ma("MULTIPLY", ma("MAXIMUM", over, 0.), -9.)), ma("MULTIPLY", ma("ADD", over, .025), 40., clamp=True)); color = mix(1., color, mix(ma("MULTIPLY", fall, ma("MULTIPLY", rays.outputs[0], .55)), (0, 0, 0), tint), "ADD")
    path = node("ShaderNodeLightPath"); l.new(color, bg.inputs[0]); l.new(ma("ADD", look.get("fill", 1.7), ma("MULTIPLY", path.outputs["Is Camera Ray"], 1 - look.get("fill", 1.7))), bg.inputs[1]); return sun   # what lies in the shade gets more of the sky than the eye sees


def grade(path, look):
    """Clean whites, a little more color, and light that blooms round lamps and the Sun."""
    from PIL import Image
    a = np.asarray(Image.open(path).convert("RGB"), np.float32) / 255; a = np.clip(a / look.get("white_at", .84), 0, 1.15); a = a + .12 * (a - .5) * (1 - np.abs(2 * np.clip(a, 0, 1) - 1)) * 2; grey = a @ np.array([.3, .59, .11], np.float32); a = grey[..., None] + (a - grey[..., None]) * look.get("rich", 1.2)
    k = a.shape[1] / 1600; lamp = np.clip(a - (.80 if look.get("stars") else .96), 0, 1); a = a + sum(gaussian_filter(lamp, (q * k, q * k, 0)) * m for q, m in ((5, 1.2), (18, 1.4), (60, .8))) * (1 if look.get("stars") else .25); Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(path)


def boat(look, at, turn):
    """A rowing boat drawn up on the near shore."""
    s = Stuff("boat", look, .5); s.b.inputs["Base Color"].default_value = (*rgb("#2f6fa8"), 1); i = Stuff("inside", look, .7); i.b.inputs["Base Color"].default_value = (*rgb("#b98a58"), 1); m, w = s.done(), i.done(); n, k = 24, 9; co, si = math.cos(turn), math.sin(turn)
    def hull(shrink, lift):
        v = []
        for a in range(n + 1):
            t = a / n * 2 - 1; wide = .78 * (1 - abs(t) ** 2.6) ** .6 * shrink + .01; top = .55 + .28 * t * t
            for b in range(k): q = math.pi * b / (k - 1); px, py, pz = t * 2.1 * shrink, math.cos(q) * wide, top - max(0., math.sin(q)) ** .7 * (top - .05 - lift); v.append((at[0] + px * co - py * si, at[1] + px * si + py * co, at[2] + pz - .12))
        return v, [[a * k + b, a * k + b + 1, (a + 1) * k + b + 1, (a + 1) * k + b] for a in range(n) for b in range(k - 1)]
    put(raw("hull", *hull(1, 0), m)); put(raw("inner", *hull(.94, .07), w))
    for t in (-.9, .1, 1.0): put(raw("seat", [(at[0] + (t + x) * co - y * si, at[1] + (t + x) * si + y * co, at[2] + .33) for x, y in ((-.14, -.66), (.14, -.66), (.14, .66), (-.14, .66))], [[0, 1, 2, 3]], w, False))


def month(nr):
    look = dict(MONTHS[nr - 1]); S = reset(); dice = np.random.default_rng(40 + nr); white = look.get("white", 0); night = look.get("stars"); sun = sky(look, S)
    d = bpy.data.lights.new("sun", "SUN"); d.energy = look["power"]; d.color = look["sun"]; d.angle = .012 if not look["haze"][1] < 1000 else .3; o = bpy.data.objects.new("sun", d); o.rotation_euler = (-sun).to_track_quat("-Z", "Y").to_euler(); S.collection.objects.link(o)
    # The mountains: woods below, stone above, snow from this month's line on.
    high = mountains(); k = 2 if DRAFT else 4; big = zoom(high, k, order=3); h, w = big.shape; cell = 24 / k; xs, ys = np.meshgrid(np.linspace(-5200, 5200, w), np.linspace(900, 7000, h)); gy, gx = np.gradient(gaussian_filter(big, k * .8), cell); steep = np.hypot(gx, gy); rock = np.random.default_rng(3)
    big = big + np.clip(steep, .03, 1.7) * sum((1 - np.abs(soft(rock, c * k, (h, w))) - .5) * m for c, m in ((6, 34), (3, 22), (1.5, 13), (.8, 7), (.4, 3))) - 30
    gy, gx = np.gradient(gaussian_filter(big, k * .5), cell); flat = 1 / np.sqrt(1 + gx ** 2 + gy ** 2); wob = soft(rock, 5 * k, (h, w)) * 90 + soft(rock, 2 * k, (h, w)) * 50; hollow = np.clip((gaussian_filter(big, 2.2 * k) - big) / 30, -.1, .3)
    snowy = np.clip((big + wob - look["snow"]) / 170, 0, 1) * np.clip((flat + hollow + .05 * soft(rock, 2 * k, (h, w)) - .50) / .07, 0, 1); green = np.clip((560 - big - wob) / 160, 0, 1) * np.clip((flat - .62) / .12, 0, 1)
    stone = np.array(rgb("#6a6a70")) * (.75 + .25 * np.clip(wob / 90, -1, 1))[..., None]; woods = np.array(rgb(look["woods"])); tone = stone * (1 - green[..., None]) + woods * .8 * green[..., None]; tone = tone * (1 - snowy[..., None]) + np.array((.86, .90, .96)) * snowy[..., None]
    v, f = sheet(xs, ys, big); put(raw("mountains", v, f, Stuff("mountains", look).tone().bumpy(.022, 26, 1.).done(), colors=tone.reshape(-1, 3)))
    # The ground round the lake.
    line = np.concatenate([np.linspace(1, 60, 240), np.linspace(60.5, 330, 200), np.linspace(333, 1500, 160)]); across = np.linspace(-1, 1, 420); xs = across[None] * (line[:, None] * 1.05 + 26); ys = np.repeat(line[:, None], 420, 1); z = land(xs, ys) + np.where(ys < 60, .10, .45) * soft(rock, 5, xs.shape) * (land(xs, ys) > .2)
    light, deep = (np.array(rgb(c)) for c in look["ground"]); m = np.clip(.5 + .35 * soft(rock, 14, xs.shape) + .2 * soft(rock, 4, xs.shape), 0, 1)[..., None]; tone = light * m + deep * (1 - m); sand = np.clip(1 - np.abs(z - .1) / .35, 0, 1)[..., None] * (1 - .8 * white); tone = tone * (1 - sand) + np.array(rgb("#8f8266")) * sand
    if not white: tone *= np.where(ys < 60, .55, .9)[..., None]
    v, f = sheet(xs, ys, z); put(raw("ground", v, f, Stuff("ground", look).tone().bumpy(.5, .35 if not white else .05, .8).done(), colors=tone.reshape(-1, 3)))
    # Water, or ice with snow blown over it.
    s = Stuff("lake", look, .035); s.b.inputs["Base Color"].default_value = (.010, .035, .045, 1); s.b.inputs["Specular IOR Level"].default_value = .9; co = s.n("ShaderNodeTexCoord").outputs["Object"]; mp = s.n("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (.55, .16, 1); s.l(co, mp.inputs[0]); wave = s.n("ShaderNodeTexNoise", _Scale=1., _Detail=4., _Roughness=.55); s.l(mp.outputs[0], wave.inputs["Vector"]); b = s.n("ShaderNodeBump", _Strength=.10, _Distance=.5); s.l(wave.outputs[0], b.inputs["Height"]); s.l(b.outputs[0], s.b.inputs["Normal"])
    if look.get("ice"):
        drift = s.n("ShaderNodeTexNoise", _Scale=.045, _Detail=7., _Roughness=.62); s.l(co, drift.inputs["Vector"]); r = s.n("ShaderNodeMapRange"); s.l(drift.outputs[0], r.inputs[0]); r.inputs[1].default_value, r.inputs[2].default_value = .62 - .22 * look["ice"], .72 - .16 * look["ice"]; c = s.n("ShaderNodeMix", data_type="RGBA"); s.l(r.outputs[0], c.inputs[0]); c.inputs[6].default_value = (.06, .13, .20, 1); c.inputs[7].default_value = (.84, .89, .96, 1); s.l(c.outputs[2], s.b.inputs["Base Color"]); q = s.n("ShaderNodeMapRange"); s.l(r.outputs[0], q.inputs[0]); q.inputs[3].default_value, q.inputs[4].default_value = .10, .8; s.l(q.outputs[0], s.b.inputs["Roughness"]); b.inputs[0].default_value = .03
    put(raw("lake", [(-900, 8, 0), (900, 8, 0), (900, 420, 0), (-900, 420, 0)], [[0, 1, 2, 3]], s.done()))
    # Woods on the far side.
    firs = [raw("fir", *fir(np.random.default_rng(q), white)[:2], Stuff("fir", look).tone().done(), False, fir(np.random.default_rng(q), white)[2]) for q in range(3)]; tones = [rgb(look["woods"]), rgb(look.get("woods2", look["woods"])), blend(rgb(look["woods"]), rgb(look["ground"][0]), .4)]; bare = look["leaf"] is None; round_ = [raw("crown", *crown(np.random.default_rng(q + 9), tones)[:2], Stuff("crown", look).tone().done(), False, crown(np.random.default_rng(q + 9), tones)[2]) for q in range(3)]
    wood = np.random.default_rng(8); home = (-21., float(far_edge(np.array(-21.))) + 9)
    for _ in range(5000 if DRAFT else 14000):
        y = 168 + wood.random() ** 1.3 * 1500; x = wood.uniform(-1, 1) * (y * .72 + 30); back = y - float(far_edge(np.array(x)))
        if back < 5 or math.hypot(x - home[0], (y - home[1]) * .6) < 15 or (abs(x - home[0] - 4) < 24 and back < 34 and y < home[1] + 4) or math.sin(x / 31 + 2) * math.sin(y / 47) > .72: continue
        if wood.random() < (.97 if bare else .58): put(firs[wood.integers(3)], (x, y, float(land(np.array(x), np.array(y))) - .3), wood.random() * 6.28, (wide := 12 + 12 * wood.random(), wide, wide))
        else: size = 10 + 8 * wood.random(); put(round_[wood.integers(3)], (x, y, float(land(np.array(x), np.array(y))) - 1.6), wood.random() * 6.28, size)
    cottage(look, (home[0], home[1], float(land(np.array(home[0]), np.array(home[1]))) + .5))
    # The old tree.
    v, f, tips, along = old_tree(np.random.default_rng(23)); at = (KNOLL[0], KNOLL[1], float(land(np.array(KNOLL[0]), np.array(KNOLL[1]))) + .05); bark = Stuff("bark", look, .9); up = bark.n("ShaderNodeNewGeometry"); z_ = bark.n("ShaderNodeSeparateXYZ"); bark.l(up.outputs["Normal"], z_.inputs[0]); r = bark.n("ShaderNodeMapRange"); bark.l(z_.outputs[2], r.inputs[0]); r.inputs[1].default_value, r.inputs[2].default_value = (.15, .45) if white else (2, 3); c = bark.n("ShaderNodeMix", data_type="RGBA"); bark.l(r.outputs[0], c.inputs[0]); c.inputs[6].default_value = (*rgb("#4a382d"), 1); c.inputs[7].default_value = (.88, .92, .98, 1); bark.l(c.outputs[2], bark.b.inputs["Base Color"]); rough = bark.n("ShaderNodeTexNoise", _Scale=9., _Detail=6.); b = bark.n("ShaderNodeBump", _Strength=.7, _Distance=.05); bark.l(rough.outputs[0], b.inputs["Height"]); bark.l(b.outputs[0], bark.b.inputs["Normal"]); put(raw("tree", v, f, bark.done()), at, .6, 1.02)
    if look["leaf"]: v, f, c = leaves(np.random.default_rng(31), tips, [rgb(q) for q in look["leaf"]], (10 if look.get("thin") else 80) // (2 if DRAFT else 1), (.075 if look.get("thin") else .066) if not DRAFT else .12, .34); put(raw("leaves", v, f, Stuff("leaves", look).tone().thin(), False, c), at, .6, 1.02)
    # The near bank.
    v, f, c, (x, y, z, tall) = grass(np.random.default_rng(5), look, 60000 if DRAFT else 230000); put(raw("grass", v, f, Stuff("grass", look).tone().thin(), False, c))
    def heads(pick, size, colors, lift=0., flat_=.6, glow=0):
        n = int(pick.sum()); tones = np.array([rgb(q) for q in colors])[dice.integers(0, len(colors), n)]; v, f, c = dots(dice, x[pick], y[pick], z[pick] + lift, size, tones, flat_); put(raw("heads", v, f, Stuff("heads", look).tone().thin(), True, c))
    if look.get("wheat"): heads(dice.random(len(x)) < .9, .0125, ("#f6d672", "#e2b450", "#ffeaa0"), -.04, 7.)
    if look.get("flowers"): drift = np.sin(x / 3.1 + 1) * np.sin(y / 2.3) + .5 * np.sin(x / 1.3); heads(dice.random(len(x)) < np.clip(.012 + .03 * drift, .004, .06) * (3 if DRAFT else 1), .052, look["flowers"], .02, .26)
    if look["leaf"] and nr in (9, 10, 4): n = 2600; fx, fy = KNOLL[0] + dice.normal(size=n) * 7, KNOLL[1] + dice.normal(size=n) * 5 - 1; ok = fy < near_edge(fx) - .3; fx, fy = fx[ok], fy[ok]; tones = np.array([rgb(q) for q in look["leaf"]])[dice.integers(0, len(look["leaf"]), len(fx))]; v, f, c = dots(dice, fx, fy, land(fx, fy) + .17, .075, tones, .15); put(raw("fallen", v, f, Stuff("fallen", look).tone().done(), False, c))
    if look.get("glow"):
        n = 170; fx, fy = dice.uniform(-22, 26, n), 9 + dice.random(n) * 34; fz = np.maximum(land(fx, fy), 0) + .4 + dice.random(n) ** 1.6 * 3.2; v, f, c = dots(dice, fx, fy, fz, .022, np.ones((n, 3)), 1.); m = bpy.data.materials.new("glow"); m.use_nodes = True; p = m.node_tree.nodes["Principled BSDF"]; p.inputs["Emission Color"].default_value = (.95, 1, .30, 1); p.inputs["Emission Strength"].default_value = 9; put(raw("fireflies", v, f, m, True))
    if not look.get("ice"): bx = -14.; boat(look, (bx, float(near_edge(np.array(bx))) + 17, .05), .35)
    if look.get("air"):
        colors, size, n, flat_ = look["air"]; fy = 5 + dice.random(n) ** .6 * 45; fx, fz = dice.uniform(-.62, .62, n) * fy + 1.5, 6.2 + dice.uniform(-.30, .42, n) * fy; ok = fz > land(fx, fy) + .3; fx, fy, fz = fx[ok], fy[ok], fz[ok]; tones = np.array([rgb(q) for q in colors])[dice.integers(0, len(colors), len(fx))]; v, f, c = dots(dice, fx, fy, fz, size, tones, flat_); put(raw("air", v, f, Stuff("air", look).tone().thin(), True, c))
    cd = bpy.data.cameras.new("eye"); cam = bpy.data.objects.new("eye", cd); S.collection.objects.link(cam); S.camera = cam; cam.location = (1.5, 0, 6.2); cam.rotation_euler = (math.radians(90.5), 0, math.radians(0)); cd.lens = 31; cd.sensor_width = 36; cd.clip_end = 20000; cd.shift_y = .05
    S.render.engine = "CYCLES"; c = S.cycles; c.samples = 16 if DRAFT else 36; c.use_denoising = True; c.denoiser = "OPENIMAGEDENOISE"; c.max_bounces = 5; c.transparent_max_bounces = 8; c.use_adaptive_sampling = True; c.adaptive_threshold = .05; c.sample_clamp_indirect = 5; c.caustics_reflective = c.caustics_refractive = False
    S.render.resolution_x, S.render.resolution_y = (800, 500) if DRAFT else (WIDE, HIGH); S.view_settings.view_transform = "AgX"; S.view_settings.look = "AgX - Punchy"; S.view_settings.exposure = look.get("open", .8 if not night else .9); S.render.image_settings.file_format = "PNG"; S.render.filepath = os.path.abspath(f"{OUT}/{NAMES[nr - 1]}.png"); bpy.ops.render.render(write_still=True); grade(S.render.filepath, look); print(nr, "done", round(time.time() - T0), flush=True)


if __name__ == "__main__":
    for nr in PICK: month(nr)
