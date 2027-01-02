"""HALLS-3D-1: a hall of Olympus for each group of tools. It stands dim and still behind their pages.

    python release/abilities/halls.py ui/assets/halls [files world create learn play day settings]

With --tall it makes the same halls for a phone held upright (<name>-tall.webp): narrow, high and open above.

Everything stands at the sides and on the floor: the middle is where the page is.
"""
import math, random, sys
from pathlib import Path
import bpy
from mathutils import Vector
import kit
from kit import *
from kit import _lamp, _made, _put

cos, sin, pi = math.cos, math.sin, math.pi


BULK = {}
TALL = False
def many(m, size, at):
    """One of thousands of small blocks. They become one thing for each material (`pour`), or Blender needs minutes to place them."""
    v, f = BULK.setdefault(m, ([], [])); n = len(v); v += [(at[0] + a * size[0] / 2, at[1] + b * size[1] / 2, at[2] + c * size[2] / 2) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)]
    f += [tuple(n + k for k in q) for q in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3))]


def roll(m, r, x0, x1, y, z, sides=14):
    v, f = BULK.setdefault(m, ([], [])); n = len(v); v += [(x, y + r * cos(a * 2 * pi / sides), z + r * sin(a * 2 * pi / sides)) for x in (x0, x1) for a in range(sides)]
    f += [(n + a, n + (a + 1) % sides, n + sides + (a + 1) % sides, n + sides + a) for a in range(sides)] + [tuple(n + a for a in range(sides)), tuple(n + sides + a for a in range(sides))]


def pour():
    for m, (v, f) in BULK.items(): me = bpy.data.meshes.new("many"); me.from_pydata(v, [], f); me.update(); _put(bpy.data.objects.new("many", me), m, smooth=False)
    BULK.clear()


def column(x, y, high=4.6, r=.34):
    flute = [(r * (1 - .10 * abs(sin(10 * a))) * cos(a), r * (1 - .10 * abs(sin(10 * a))) * sin(a)) for a in (k * 2 * pi / 240 for k in range(240))]
    shape(flute, high - .7, MARBLE, (x, y, high / 2), (0, 0, 0), bevel=.004)
    lathe([(0, 0), (r * 1.55, 0), (r * 1.55, .14), (r * 1.40, .16), (r * 1.46, .24), (r * 1.30, .33), (r * 1.06, .36)], MARBLE, (x, y, 0)); ring(r * 1.36, .035, GOLD, (x, y, .17), (0, 0, 0))
    lathe([(r * .98, high - .38), (r * 1.10, high - .33), (r * 1.48, high - .16), (r * 1.5, high - .12)], MARBLE, (x, y, 0)); ring(r * 1.08, .030, GOLD, (x, y, high - .36), (0, 0, 0)); box((r * 3.3, r * 3.3, .14), MARBLE, (x, y, high - .05), bevel=.02)


def brazier(x, y, s=1.0, hot=6):
    lathe([(0, 0), (.20 * s, 0), (.20 * s, .05 * s), (.05 * s, .12 * s), (.045 * s, .78 * s), (.10 * s, .86 * s), (.30 * s, 1.0 * s), (.33 * s, 1.06 * s), (.27 * s, 1.04 * s), (0, .98 * s)], GOLD, (x, y, 0))
    for k in range(7): a = k * 2.4; lathe([(.085 * s, 0), (.10 * s, .08 * s), (.05 * s, .24 * s), (.004, (.42 + .1 * (k % 3)) * s)], paint("#ff9a2e", .6, 0, hot), (x + .13 * s * cos(a), y + .13 * s * sin(a), 1.0 * s))
    l = bpy.data.lights.new("fire", "POINT"); l.energy = 120 * s; l.color = (1, .55, .20); l.shadow_soft_size = .25; o = bpy.data.objects.new("fire", l); kit.S.collection.objects.link(o); o.location = (x, y - .05, 1.55 * s)


def sky(low, mid, top, stars=260, moon=None):
    """What lies behind the last columns, as a far wall with its own light."""
    from PIL import Image, ImageDraw, ImageFilter
    w, h = 1600, 1600 if TALL else 800; im = Image.new("RGB", (w, h)); d = ImageDraw.Draw(im); n = random.Random(5)
    for y in range(h):
        t = 1 - y / h; a, b, k = (low, mid, t * 2) if t < .5 else (mid, top, t * 2 - 1); d.line([(0, y), (w, y)], fill=tuple(int(p + (q - p) * k) for p, q in zip(a, b)))
    for _ in range(stars): x, y, v = n.randint(0, w), n.randint(0, int(h * .8)), n.randint(120, 255); d.ellipse([x, y, x + 1 + v // 200, y + 1 + v // 200], fill=(v, v, 255))
    if moon: x, y, r = moon; x, y = (800 + (x - 800) // 4, 470) if TALL else (x, y); g = Image.new("RGB", (w, h)); ImageDraw.Draw(g).ellipse([x - r * 3, y - r * 3, x + r * 3, y + r * 3], fill=(70, 90, 140)); g = g.filter(ImageFilter.GaussianBlur(r * 1.4)); from PIL import ImageChops; im = ImageChops.add(im, g); ImageDraw.Draw(im).ellipse([x - r, y - r, x + r, y + r], fill=(244, 246, 255))  # moons.py hangs the real Moon here
    import os; file = f"/tmp/halls-sky-{os.getpid()}.png"; im.save(file); m = bpy.data.materials.new("sky"); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); out = t.nodes.new("ShaderNodeOutputMaterial"); e = t.nodes.new("ShaderNodeEmission"); p = t.nodes.new("ShaderNodeTexImage"); p.image = bpy.data.images.load(file, check_existing=False); t.links.new(p.outputs[0], e.inputs[0]); t.links.new(e.outputs[0], out.inputs[0])
    o = _made(bpy.ops.mesh.primitive_plane_add, size=1); o.scale = (44, 44 if TALL else 22, 1); _put(o, None, (0, 24, 15 if TALL else 8.5), (90, 0, 0), smooth=False); o.data.materials.append(m); return o


def hall(back=True, rows=(0, 2.9, 5.8, 8.7), wide=4.3, high=5.0, round_=False):
    # On a phone the beam over the last columns crossed the page right behind its headline, so there it is left out.
    if TALL: back, wide, high = False, 2.35, 8.6
    stage(eye=(0, -7.4, 1.75), look=(0, 3, 2.9 if TALL else 1.95), lens=25, blur=0, floor=False, glow=.9)
    # Behind words the veins of the marble have to be fewer and paler than on a small thing.
    vein = mat(MARBLE).node_tree.nodes; next(n for n in vein if n.type == "TEX_NOISE").inputs["Scale"].default_value = .8; next(n for n in vein if n.type == "VALTORGB").color_ramp.elements[1].color = (.58, .63, .74, 1)
    for o in [o for o in kit.S.collection.objects if o.type == "LIGHT" or o.name.startswith("Ico") or o.location.y == 9]: bpy.data.objects.remove(o)
    # Dark polished slabs with thin gold between them.
    slab = paint("#0a1c46", .12, .9); gold = GOLD
    for i in range(-5, 6):
        for j in range(-3, 9): box((1.56, 1.56, .1), slab, (i * 1.6, j * 1.6 - .2, -.05), bevel=.012)
    box((20, 24, .06), gold, (0, 4, -.075), bevel=0)
    if round_: return
    box((.9, 20, .012), paint("#0b2564", .85, 0), (0, 2.5, .006), bevel=.004); [box((.05, 20, .016), gold, (s * .47, 2.5, .008), bevel=.004) for s in (-1, 1)]
    for s in (-1, 1):
        for y in rows: column(s * wide, y, high)
        box((.95, rows[-1] + 1.4, .34), MARBLE, (s * wide, rows[-1] / 2, high + .18)); box((1.05, rows[-1] + 1.5, .07), gold, (s * wide, rows[-1] / 2, high + .39), bevel=.01); box((1.25, rows[-1] + 1.7, .26), MARBLE, (s * wide, rows[-1] / 2, high + .56))
    if back: box((2 * wide + 1.3, .9, .34), MARBLE, (0, rows[-1], high + .18)); box((2 * wide + 1.4, 1, .07), gold, (0, rows[-1], high + .39), bevel=.01); box((2 * wide + 1.6, 1.2, .8), MARBLE, (0, rows[-1], high + .84))
    for s in (-1, 1): [brazier(s * (wide - (.9 if TALL else 1.4)), y, .8 if TALL else 1.05) for y in (1.5, 7.2)]
    _lamp((-3.5, -6, 6.5), (0, 3, .8), (5, 4), 420, (.62, .76, 1)); _lamp((4, -6, 6), (1, 3, 1), (4, 4), 330, (.45, .66, 1)); _lamp((0, 11, 6), (0, 2, 0), (8, 3), 520, (.35, .58, 1))
    for o in kit.S.collection.objects: o["hall"] = 1


def shelves(fill, wide=5.35, rows=5):
    """Walls of shelves behind the columns on both sides."""
    if TALL: wide, rows = 3.1, 9
    wood = paint("#0e2250", .3, .6)
    for s in (-1, 1):
        box((.12, 11, rows * .98), wood, (s * (wide + .55), 4.2, rows * .49))
        for z in range(rows + 1): box((.62, 11, .07), wood, (s * (wide + .22), 4.2, .12 + z * .92)); box((.03, 11, .05), GOLD, (s * (wide - .1), 4.2, .12 + z * .92), bevel=.008)
        for y in range(8): box((.62, .07, rows * .94), wood, (s * (wide + .22), -1.2 + y * 1.52, rows * .48))
        for z in range(rows):
            for y in range(7): fill(s, s * (wide + .12), -1.2 + y * 1.52 + .08, .16 + z * .92, random)
    pour()
    for o in kit.S.collection.objects: o["hall"] = 1


def scrolls(s, x, y, z, n):
    for row in range(3):
        for k in range(6 - row):
            if n.random() < .12: continue
            r = .098; yy = y + .12 + (k + row * .5) * .215; zz = z + r + row * .18; deep = .34 + n.random() * .08
            roll(paint(n.choice(("#f3e4c2", "#ecd8ae", "#f8efd8")), .6, .1), r, x + s * .25, x - s * deep * .5, yy, zz); roll(GOLD if n.random() < .6 else paint("#1f5fe0"), .034, x - s * deep * .5, x - s * (deep * .5 + .05), yy, zz)


def books(s, x, y, z, n):
    at = y + .03
    while at < y + 1.33:
        t = .07 + n.random() * .09; h = .52 + n.random() * .26
        if n.random() < .07: at += .16; continue
        c = n.choice(("#1b4fc0", "#153a8c", "#7a1f35", "#1e6a5a", "#f0e6cf", "#8a5a1e", "#2a2f6e")); many(paint(c, .4, .3), (.44, t, h), (x, at + t / 2, z + h / 2))
        for q in (.16, .80): many(GOLD, (.45, t * .98, .02), (x - s * .004, at + t / 2, z + h * q))
        at += t + .008


def files(): library(); shelves(scrolls); sky((16, 40, 96), (8, 22, 62), (3, 9, 30), moon=(800, 300, 34)); table(-2.55, 3.9); [rod(.07, (-2.9 + k * .22, 3.7, 1.03 + .02 * k), (-2.6 + k * .2, 4.2, 1.03 + .02 * k), paint("#f3e4c2", .6, .1)) for k in range(3)]; urn(2.6, 4.3)
def learn(): library(); shelves(books); sky((16, 40, 96), (8, 22, 62), (3, 9, 30), moon=(800, 300, 34)); table(2.6, 3.9); stack(2.45, 3.8); globe(-2.6, 4.2, 1.0)


def library(): hall(rows=(0, 6.2)) if TALL else hall()


def table(x, y):
    box((1.5, .8, .10), MARBLE, (x, y, .92)); box((1.56, .86, .03), GOLD, (x, y, .86), bevel=.006); [lathe([(.14, 0), (.14, .05), (.07, .12), (.06, .70), (.13, .85)], MARBLE, (x + a * .55, y, 0)) for a in (-1, 1)]


def stack(x, y): [box((.62 - k * .05, .44, .09), paint(c, .4, .3), (x + .02 * k, y, 1.02 + k * .095), (0, 0, 8 * k - 8), bevel=.012) for k, c in enumerate(("#1b4fc0", "#7a1f35", "#f0e6cf", "#1e6a5a"))]


def urn(x, y, s=1.0): lathe([(0, 0), (.24 * s, 0), (.24 * s, .05 * s), (.10 * s, .12 * s), (.34 * s, .55 * s), (.42 * s, .85 * s), (.34 * s, 1.10 * s), (.15 * s, 1.24 * s), (.15 * s, 1.40 * s), (.24 * s, 1.48 * s)], paint("#12357e", .2, .9), (x, y, 0), solid=.02); [ring(r * s, .016, GOLD, (x, y, z * s), (0, 0, 0)) for r, z in ((.425, .85), (.30, .42), (.155, 1.25), (.245, 1.48), (.35, 1.09))]


def globe(x, y, r=1.0, tilt=23):
    """An armillary sphere: a world inside golden rings."""
    c = (x, y, 1.02 + r * .55); lathe([(0, 0), (.40, 0), (.40, .07), (.16, .16), (.08, .30), (.07, .46), (.13, .56)], GOLD, (x, y, 0)); ball(r * .40, paint("#1d62e8", .15, 1, .25), c)
    for a, t in ((0, 0), (62, 20), (118, -24), (90, 90)): ring(r * .82, .022, GOLD, c, (a, t, 0))
    ring(r * .66, .05, GOLD, c, (tilt, 10, 0)); rod(.014, (c[0] - .42 * r, y, c[2] - .86 * r), (c[0] + .42 * r, y, c[2] + .86 * r), GOLD)


def world(): hall(rows=(0, 2.9, 5.8)); sky((30, 74, 150), (10, 30, 84), (3, 9, 30), 420, moon=(1120, 250, 40)); globe(-2.6, 3.9, 1.45); globe(2.6, 4.1, .8); sea()


def sea():
    w = _made(bpy.ops.mesh.primitive_grid_add, size=1, x_subdivisions=220, y_subdivisions=140); w.scale = (46, 17, 1); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    for v in w.data.vertices: v.co.z = .05 * sin(v.co.x * 2.1 + v.co.y * 1.3) + .04 * sin(v.co.x * -1.1 + v.co.y * 3.7) + .02 * sin(v.co.x * 5 + v.co.y * 4)
    _put(w, paint("#0b2c6e", .08, 1), (0, 16.4, -.5))


def create():
    hall(); sky((20, 48, 108), (9, 25, 68), (3, 9, 30), moon=(800, 300, 34))
    wood = paint("#a8713a", .45, .4)
    for a, b in (((-3.25, 3.6, 0), (-2.72, 3.9, 2.5)), ((-1.95, 3.6, 0), (-2.48, 3.9, 2.5)), ((-2.6, 4.9, 0), (-2.6, 3.95, 2.4))): rod(.045, a, b, wood)
    box((1.3, .12, .07), wood, (-2.6, 3.62, .92)); plate(1.25, 1.0, PEARL, (-2.6, 3.62, 1.48), (-8, 0, 0), deep=.05, round_=.02)
    line([(-3.05, 3.55, 1.25), (-2.85, 3.56, 1.65), (-2.62, 3.56, 1.35), (-2.38, 3.56, 1.72), (-2.15, 3.55, 1.4)], .03, paint("#1d62e8", .3, .8, .2))
    box((1.05, 1.0, .7), MARBLE, (2.7, 4.0, .35)); box((.72, .68, .62), MARBLE, (2.66, 4.0, 1.01), (0, 0, 14)); ball(.36, MARBLE, (2.68, 4.0, 1.67)); [rod(.03, (2.1, 3.3, .02), (2.32 + k * .2, 3.42, 1.25), GOLD) for k in (0, 1)]
    for k, c in enumerate(("#1d62e8", "#f1b93c", "#e2483d")): lathe([(0, 0), (.13, 0), (.15, .24), (.15, .26)], MARBLE, (-1.75 + .36 * k, 2.6 + .12 * k, 0)); disc(.135, .02, paint(c, .2, .9, .1), (-1.75 + .36 * k, 2.6 + .12 * k, .25), (0, 0, 0))


def play():
    hall(); sky((20, 48, 108), (9, 25, 68), (3, 9, 30), moon=(800, 300, 34))
    for s in (-1, 1):
        for y, c in ((1.45, "#163f9c"), (4.35, "#7a1f35"), (7.2, "#163f9c")): rod(.03, (s * 3.9, y - .62, 4.1), (s * 3.9, y + .62, 4.1), GOLD); box((.03, 1.1, 2.3), paint(c, .6, .2), (s * 3.9, y, 2.9), bevel=.01); box((.036, 1.1, .08), GOLD, (s * 3.9, y, 1.80), bevel=.006); disc(.24, .05, GOLD, (s * 3.87, y, 3.0), (0, 90, 0))
    king = [(0, 0), (.44, 0), (.44, .10), (.36, .16), (.38, .24), (.22, .36), (.15, .95), (.14, 1.35), (.26, 1.44), (.17, 1.50), (.25, 1.85), (.18, 1.92), (0, 1.98)]
    lathe(king, paint("#1d57d6", .14, 1), (-2.6, 3.9, 0)); [ring(r, .025, GOLD, (-2.6, 3.9, z), (0, 0, 0)) for r, z in ((.44, .08), (.37, .22), (.25, 1.44), (.25, 1.84))]; ball(.09, GOLD, (-2.6, 3.9, 2.05))
    lathe([(0, 0), (.40, 0), (.40, .24), (0, .24)], MARBLE, (2.6, 4.0, 0)); lathe([(.24, .24), (.24, .30), (.08, .42), (.07, .66), (.16, .78), (.40, 1.10), (.46, 1.55), (.43, 1.55), (.36, 1.12), (0, .84)], GOLD, (2.6, 4.0, 0))
    for s in (-1, 1): line([(2.6 + s * .42, 4, 1.42), (2.6 + s * .70, 4, 1.38), (2.6 + s * .62, 4, 1.02), (2.6 + s * .30, 4, .92)], .035, GOLD)


def day():
    hall(rows=(0, 2.9, 5.8)); sky((255, 176, 104), (120, 104, 168), (20, 42, 104), 60); sea()
    lathe([(0, 0), (.46, 0), (.46, .10), (.22, .20), (.20, .90), (.42, 1.0), (.42, 1.06), (0, 1.06)], MARBLE, (2.6, 4.0, 0)); disc(.52, .07, GOLD, (2.6, 4.0, 1.13), (0, 0, 0)); shape([(-.36, 0), (.30, 0), (-.30, .52)], .04, GOLD, (2.6, 4.0, 1.17))
    for x, y in ((-2.7, 4.0), (3.3, 2.2), (-3.3, 2.2)):
        lathe([(0, 0), (.24, 0), (.34, .52), (.37, .56), (.30, .55), (0, .48)], paint("#12357e", .2, .9), (x, y, 0)); ring(.355, .02, GOLD, (x, y, .55), (0, 0, 0)); rod(.045, (x, y, .5), (x, y, 1.15), paint("#7a5230", .7, .1)); n = random.Random(int(y * 10))
        for _ in range(150): a, b, q = n.random() * 2 * pi, n.random() * pi, .46 * n.random() ** .33; ball(.055, paint(n.choice(("#4f8f55", "#3f7a4a", "#6aa864")), .6, .2), (x + q * sin(b) * cos(a), y + q * sin(b) * sin(a), 1.5 + q * 1.1 * cos(b)), (1, .5, 1.5))


def wheel(r, teeth, m, at, side=0, spokes=5, deep=.12, phase=0):
    """A cogwheel with spokes. `side` -1 or 1: on the wall on that side; 0: facing the eye. Its rim is at r, its teeth stand out of it."""
    t = .17 if r > .5 else .22; edge = []
    for k in range(teeth):
        for off, q in ((-.27, 1 - t * .5), (-.17, 1 + t * .5), (.17, 1 + t * .5), (.27, 1 - t * .5)): a = (k + off) * 2 * pi / teeth + phase; edge.append((r * q * cos(a), r * q * sin(a)))
    holes = []
    for k in range(spokes):
        a0, a1 = (k + .16) * 2 * pi / spokes + phase, (k + .84) * 2 * pi / spokes + phase; b0, b1 = (k + .30) * 2 * pi / spokes + phase, (k + .70) * 2 * pi / spokes + phase
        holes.append([(r * .74 * cos(a0 + (a1 - a0) * q / 8), r * .74 * sin(a0 + (a1 - a0) * q / 8)) for q in range(9)] + [(r * .30 * cos(b1 + (b0 - b1) * q / 4), r * .30 * sin(b1 + (b0 - b1) * q / 4)) for q in range(5)])
    turn = (90, 0, 90) if side else (90, 0, 0); shape(edge, deep, m, at, turn, bevel=.012, holes=holes)
    x, y, z = at; rod(r * .11, (x - .12, y, z) if side else (x, y - .12, z), (x + .12, y, z) if side else (x, y + .12, z), paint("#1d62e8", .15, 1, .25) if m is GOLD else GOLD)


def settings():
    """Where things are set: a great clockwork on both walls, and a workbench."""
    hall(rows=(0, 6.2) if TALL else (0, 2.9, 5.8, 8.7)); sky((16, 40, 96), (8, 22, 62), (3, 9, 30), moon=(800, 300, 34))
    wide = 3.15 if TALL else 5.5; steel = paint("#2b62c8", .22, .9); pale = MARBLE; high = 9 if TALL else 4.9
    for s in (-1, 1):
        box((.12, 11, high), paint("#0e2250", .9, 0), (s * (wide + .45), 4.2, high / 2)); [box((.05, 11, .05), GOLD, (s * (wide + .36), 4.2, z), bevel=.008) for z in (.1, high - .05)]
        for y, z, r, n, m in ((-.1, 3.1, .95, 20, GOLD), (1.35, 1.9, .78, 16, steel), (2.75, 3.3, 1.12, 24, GOLD), (4.45, 2.1, .98, 20, steel), (4.5, 4.15, .6, 12, GOLD), (6.2, 3.3, 1.0, 20, GOLD), (7.6, 1.9, .8, 16, steel), (.2, 1.05, .55, 12, pale), (3.0, 1.1, .62, 14, pale), (6.1, 1.25, .5, 12, GOLD)) + (((.4, 5.6, 1.1, 24, steel), (2.9, 6.1, 1.0, 20, GOLD), (5.3, 6.0, 1.1, 24, steel)) if TALL else ()):
            wheel(r, n, m, (s * (wide + .18 - (.1 if m is GOLD else 0)), y, z), s, 6 if r > .9 else 5, phase=.1 * y)
    for o in kit.S.collection.objects: o["hall"] = 1
    table(-2.6, 3.9); wheel(.30, 12, GOLD, (-2.95, 3.75, 1.30)); wheel(.19, 9, steel, (-2.50, 3.78, 1.19)); rod(.03, (-2.25, 3.55, 1.0), (-2.05, 4.0, 1.0), GOLD); ball(.07, paint("#1d62e8", .15, 1, .25), (-2.04, 4.02, 1.02))
    lathe([(0, 0), (.46, 0), (.46, .10), (.20, .20), (.12, .34), (.10, .52), (.18, .60)], MARBLE, (2.65, 4.0, 0)); ring(.89, .05, GOLD, (2.65, 4.0, 1.5)); wheel(.66, 18, GOLD, (2.65, 4.0, 1.5), 0, 6); wheel(.27, 10, steel, (2.65, 3.86, 1.5), 0, 5)


def nearer():
    """In a narrow hall what stands at the sides stands nearer to the middle."""
    bpy.context.view_layer.update()
    for o in kit.S.collection.objects:
        if o.parent or o.get("hall") or o.type not in ("MESH", "CURVE", "EMPTY", "FONT"): continue
        x = sum((o.matrix_world @ __import__("mathutils").Vector(c)).x for c in o.bound_box) / 8 if o.type != "EMPTY" else o.location.x
        if 1.2 < abs(x) < 4.2: o.location.x -= math.copysign(1.95 if abs(x) > 3.75 else 1.15, x)


def concert():
    """The stage of the Instruments: a half circle of columns, open to the moon over the sea. One looks down on it a little, as on a keyboard."""
    hall(round_=True); cam = kit.S.camera; cam.location = (0, -8.6, 4.0); cam.rotation_euler = ((Vector((0, 4, 1.9)) - Vector((0, -8.6, 4.0))).to_track_quat("-Z", "Y")).to_euler(); cam.data.lens = 24
    mid, high = 2.2, 7.2; far = 4.7 if TALL else 7.4
    at = lambda a, q=far: (q * sin(a * pi / 180), mid + q * cos(a * pi / 180))
    spots = (-78, -52, -26, 26, 52, 78) if TALL else (-98, -76, -54, -32, 32, 54, 76, 98)
    for a in spots: column(*at(a), high, .42)
    for s in (-1, 1):
        for a in range(32, 104, 4):
            x, y = at(s * (a if not TALL else a * .84)); turn = (0, 0, -s * (a if not TALL else a * .84))
            box((.62, .95, .38), MARBLE, (x, y, high + .2), turn); box((.64, 1.05, .07), GOLD, (x, y, high + .42), turn, bevel=.01); box((.66, 1.25, .30), MARBLE, (x, y, high + .62), turn)
    for q, z, t in ((far + 1.0, .02, .05), (far - 1.3, .012, .03)): ring(q, t, GOLD, (0, mid, z), (0, 0, 0))
    for a in ((-62, 62) if TALL else (-87, -43, 43, 87)): brazier(*at(a, far - .9), 1.15, 1.5)
    for a in ((-40, 40) if TALL else (-65, 65)):
        x, y = at(a, far - .7); s = math.copysign(1, a); box((.9, .9, .5), MARBLE, (x, y, .25)); box((.94, .94, .05), GOLD, (x, y, .5), bevel=.01)
        line([(x - .30, y, .58), (x - .52, y, 1.15), (x - .42, y, 1.75), (x - .30, y, 1.95)], .055, GOLD); line([(x + .30, y, .58), (x + .52, y, 1.15), (x + .42, y, 1.75), (x + .30, y, 1.95)], .055, GOLD); rod(.045, (x - .44, y, 1.72), (x + .44, y, 1.72), GOLD); ball(.34, GOLD, (x, y, .74), (1.15, .5, .6))
        for k in range(5): rod(.011, (x - .2 + k * .1, y - .03, .8), (x - .24 + k * .12, y - .03, 1.72), PEARL)
    wall = sky((34, 78, 158), (12, 34, 92), (3, 9, 30), 520, moon=(800, 575, 24)); wall.scale = (62, 68 if TALL else 31, 1); wall.location.z = -6 if TALL else 12; sea()
    for o in kit.S.collection.objects: o["hall"] = 1
    _lamp((-4.5, -7, 8), (0, 4, 2), (6, 4), 520, (.62, .76, 1)); _lamp((4.5, -7, 8), (1, 4, 2), (5, 4), 420, (.45, .66, 1)); _lamp((0, 13, 7), (0, 2, 0), (9, 3), 700, (.35, .58, 1)).visible_glossy = False


def kids():
    """KIDS-ROOM-1: the playroom of Olympus at bedtime: a soft round rug, flags between the columns, toys along both walls, a rainbow over the clouds."""
    import toys; kit.CLEAR = False
    hall(rows=(0, 5.8) if TALL else (0, 2.9, 5.8, 8.7)); sky((255, 176, 150), (122, 104, 186), (22, 44, 112), 320, moon=(980, 250, 40))
    for o in list(kit.S.collection.objects): o["hall"] = 1
    def toy(make, at, size, turn=(0, 0, 0)):
        was = set(kit.S.collection.objects); make(); new = [o for o in kit.S.collection.objects if o not in was]; return group(new, at, turn, size)
    def brick(c, x, y, z=0, s=.44, turn=0): box((s, s, s), P(c), (x, y, z + s / 2), (0, 0, turn), bevel=.05); box((s * .62, .02, s * .62), paint("#fff6e6", .4, .4), (x + s * .51 * sin(turn * pi / 180), y - s * .51 * cos(turn * pi / 180), z + s / 2), (0, 0, turn), bevel=.008)
    P = lambda c: paint(c, .3, .7, .10)
    for k, c in enumerate(("#f2f5ff", "#3f8cff", "#ffce4a", "#ff7f73", "#7fd37f", "#b78bff", "#f2f5ff")): r = (2.45 if TALL else 3.3) - k * .40; lathe([(0, 0), (r, 0), (r, .05 + k * .006), (r - .05, .075 + k * .006), (0, .075 + k * .006)], paint(c, .95, 0, .04), (0, 2.6, 0))["hall"] = 1
    inner, high = (2.0, 7.0) if TALL else (3.9, 4.25)
    for y in ((1.2, 6.0) if TALL else (1.45, 4.35, 7.2)):   # flags on a string from column to column
        for k in range(13):
            t = (k + .5) / 13; x, z = inner * (2 * t - 1), high - 1.0 * (1 - (2 * t - 1) ** 2); c = ("#ff7f73", "#ffce4a", "#7fd37f", "#5aa9ff", "#b78bff", "#ff9ccf")[k % 6]
            shape([(-.15, 0), (.15, 0), (0, -.36)], .02, P(c), (x, y, z), (90, 0, 0), bevel=.004)["hall"] = 1
        line([(inner * (2 * t / 12 - 1), y, high - 1.0 * (1 - (2 * t / 12 - 1) ** 2)) for t in range(13)], .014, GOLD)["hall"] = 1
    toy(toys.rainbow, (0, 20, 3.6) if TALL else (0, 21, 2.6), 4.2 if TALL else 5.6)["hall"] = 1
    bpy.context.view_layer.update()
    for o in kit.S.collection.objects:   # the clouds at its feet have light of their own, so far from every lamp
        if o.type == "MESH" and o.parent and o.active_material and o.matrix_world.translation.y > 15 and max(o.active_material.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value[:3]) > .8 and min(o.active_material.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value[:3]) > .7: o.data.materials[0] = paint("#e9ddf6", .8, 0, .55)
    if TALL: spots, ball, car = ((-1.95, .4), (1.2, 4.6)), (1.55, .7), (.75, -1.0)
    else: spots, ball, car = ((-3.0, .2), (3.05, 4.9)), (3.15, .5), (2.3, -.7)
    for (x, y), cs in zip(spots, (("#ff7f73", "#5aa9ff", "#ffce4a"), ("#7fd37f", "#b78bff", "#ff9ccf"))): brick(cs[0], x, y, 0, .58, 14); brick(cs[1], x + .66, y + .12, 0, .58, -10); brick(cs[2], x + .33, y + .06, .58, .58, 8)
    toy(toys.ball_, (*ball, .62), .66); toy(toys.car, (*car, .40), .52, (0, 0, -24)); toy(toys.train, (-.7 if TALL else -2.1, 3.4 if TALL else 2.9, .74), .80, (0, 0, 14))
    toy(toys.balloon, (-1.35, 4.4, 4.6) if TALL else (-3.0, 4.4, 3.0), .9); toy(toys.kite, (1.3, 5.0, 5.0) if TALL else (2.9, 5.0, 3.1), .9, (0, 14, 0))
    for o in kit.S.collection.objects: o["hall"] = 1
    _lamp((0, 1.5, 7.5 if TALL else 4.9), (0, 3, 0), (4, 4), 110, (1, .80, .58)); _lamp((-5, -6, 6), (0, 3, 1.5), (4, 4), 380, (1, .86, .76)); _lamp((5, -6, 6), (0, 3, 1.5), (4, 4), 320, (.70, .78, 1))


HALLS = {f.__name__: f for f in (files, world, create, learn, play, day, settings, concert, kids)}
if __name__ == "__main__":
    from PIL import Image
    sys.path.insert(0, str(Path(__file__).resolve().parent)); from moons import hang
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True); small = "--draft" in sys.argv
    TALL = "--tall" in sys.argv
    for name in [a for a in sys.argv[2:] if a in HALLS] or HALLS:
        HALLS[name](); to = f"{name}-tall" if TALL else name; png = f"/tmp/hall-{to}.png"
        if TALL: nearer()
        shoot(png, *((300, 24) if small else (640, 32)) if TALL else ((640, 24) if small else (1400, 36)), 2.1 if TALL else .60)
        hall = Image.open(png).convert("RGB"); moonlit = hang(hall); hall = moonlit[0] if moonlit else hall
        hall.save(out / f"{to}.webp", quality=74, method=6); print(to, (out / f"{to}.webp").stat().st_size)
