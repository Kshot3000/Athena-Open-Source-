"""COURSE-3D-1: a small thing for each course in Lessons that has no picture of its own in the app yet.

    python release/abilities/courses.py <new empty folder> [name...]     then: python release/abilities/pieces.py --pack <folder> ui/assets/courses

Which course gets which thing stands in ui/course-things.mjs. They are seen 50 to 90 px high, so each has one clear outline.
"""
import math, random, sys
import kit
from pieces import PIECES
from toys import P, black, cos, eyes, gold, leafy, sin, smile, smooth, stand, turned, white
from tunes import blue, red
from kit import *

ALL = {}
def course(make): name = make.__name__.strip("_"); PIECES[f"course_{name}"] = (make, 2.3, 240); ALL[f"course_{name}"] = make; return make
def sky(): return P("#7cc4ff", .25)
def deep(): return P("#1d3f8f", .18)
def cream(): return P("#f3e3c0", .16)
def arrow(a, b, m, r=.05, tip=.13):
    a, b = Vector(a), Vector(b); d = (b - a).normalized(); return [rod(r, a, b - d * tip * 1.6, m), rod(tip, b - d * tip * 2, b, m, .01, .01)]
def tile(words, m, letters, size=.82, face=None): return [plate(1.62, 1.62, m, (0, .10, 0), deep=.34, round_=.34, edge=.09), text(words, size, letters, (0, -.13, -.02), deep=.14, face=face, bevel=.02)]
def teeth(r, n, m, at=(0, 0, 0), deep=.26, hole=.28):
    out = []
    for k in range(n):
        a = k * 360 / n; out += [((r + dr) * cos(a + d * 360 / n), (r + dr) * sin(a + d * 360 / n)) for d, dr in ((-.30, 0), (-.20, r * .20), (.20, r * .20), (.30, 0))]
    return shape(out, deep, m, at, bevel=.03, holes=[[(r * hole * cos(a), r * hole * sin(a)) for a in range(0, 360, 12)]])

# ---- Mathematics
@course
def algebra(): stand([box((1.9, .18, .10), gold(), (0, 0, .36), (0, 0, 0), .03), rod(.07, (0, 0, -.72), (0, 0, .40), gold()), rod(.46, (0, 0, -.84), (0, 0, -.70), gold(), .30, .03), box((.46, .46, .46), blue(), (-.66, 0, .64), bevel=.07), text("x", .46, white(), (-.66, -.25, .67), deep=.05), *[ball(.17, red(), (x, 0, z)) for x, z in ((.46, .58), (.80, .58), (.63, .87))], ball(.09, white(), (0, -.10, .36))])
@course
def geometry():
    tri = lambda k: [(-.86 * k - .1 * (1 - k), -.62 * k - .28 * (1 - k)), (.84 * k, -.62 * k - .28 * (1 - k)), (-.86 * k - .1 * (1 - k), .90 * k - .28 * (1 - k))]
    stand([shape(tri(1), .16, sky(), bevel=.05, holes=[tri(.42)]), *[box((.03, .03, .12), white(), (-.6 + k * .24, -.13, -.52)) for k in range(6)], rod(.05, (.10, -.22, .92), (-.22, -.24, -.30), gold(), .02), rod(.05, (.10, -.22, .92), (.66, -.24, -.16), gold(), .02), ball(.13, gold(), (.10, -.22, .94)), line([(-.22, -.24, -.30), (.24, -.25, -.46), (.66, -.24, -.16)], .025, red())])
@course
def calculus():
    f = lambda x: .62 * math.sin(2.5 * x + .5) + .05; p = .0; s = 1.55 * math.cos(2.5 * p + .5); stand([*arrow((-.9, 0, -.84), (-.9, 0, .96), white()), *arrow((-.94, 0, -.80), (.98, 0, -.80), white()), *[box((.15, .12, max(.05, f(x) + .76)), sky(), (x, .06, (f(x) + .76) / 2 - .78), bevel=.02) for x in [-.70 + k * .18 for k in range(9)]], line([(x / 10, -.08, f(x / 10)) for x in range(-8, 10)], .055, gold()), ball(.11, red(), (p, -.12, f(p))), line([(-.48, -.14, f(p) - .48 * s), (.44, -.14, f(p) + .44 * s)], .028, red(), smooth=False)], .96)
@course
def statistics():
    def die(at, turn, m, size, dots): return group([box((size,) * 3, m, bevel=size * .16), *[ball(size * .10, white(), (x * size * .26, -size * .49, z * size * .26), (1, .5, 1)) for x, z in dots[0]], *[ball(size * .10, white(), (x * size * .26, z * size * .26, size * .49), (1, 1, .5)) for x, z in dots[1]], *[ball(size * .10, white(), (size * .49, x * size * .26, z * size * .26), (.5, 1, 1)) for x, z in dots[2]]], at, turn)
    five = [(-1, -1), (1, 1), (-1, 1), (1, -1), (0, 0)]; three = [(-1, -1), (0, 0), (1, 1)]; stand([die((-.38, 0, -.32), (18, 0, -28), blue(), .84, (five, three, [(0, 0)])), die((.48, .1, .34), (24, 22, 24), red(), .72, (three, five[:4], five))], 1.02, (0, 0, 0))
@course
def linear(): stand([*arrow((0, 0, 0), (1.0, -.1, -.24), red(), .055), *arrow((0, 0, 0), (-.06, 0, 1.02), P("#35c27a"), .055), *arrow((0, 0, 0), (-.80, -.5, -.44), blue(), .055), *arrow((0, 0, 0), (.66, -.1, .74), gold(), .07, .16), ball(.13, white())], 1.05, (0, 0, 0), (0, 0, -.16))

# ---- Physics
@course
def mechanics():
    at = [-.46, -.155, .155, .46]; stand([*[line([(-.92, y, -.80), (-.92, y, .72), (.92, y, .72), (.92, y, -.80)], .045, gold(), smooth=False) for y in (-.3, .3)], box((1.96, .76, .10), deep(), (0, 0, -.86), bevel=.03), *[o for x in at[1:] for o in (rod(.010, (x, -.3, .72), (x, 0, -.34), white()), rod(.010, (x, .3, .72), (x, 0, -.34), white()), ball(.155, P("#c9d6ee", .1) if x != .46 else red(), (x, 0, -.40)))], rod(.010, (-.46, -.3, .72), (-.98, 0, -.06), white()), rod(.010, (-.46, .3, .72), (-.98, 0, -.06), white()), ball(.155, red(), (-1.0, 0, -.14))], .92, (-4, 0, 14))
@course
def electricity():
    arc = [(.62 * cos(a), .62 * sin(a) - .10) for a in range(0, 181, 9)]; inn = [(.30 * cos(a), .30 * sin(a) - .10) for a in range(180, -1, -9)]; stand([group([shape(arc + inn, .34, red(), bevel=.05), *[box((.32, .36, .44), red(), (s * .46, 0, -.30), bevel=.05) for s in (-1, 1)], *[box((.33, .37, .26), white(), (s * .46, 0, -.62), bevel=.05) for s in (-1, 1)]], (0, 0, .24)), shape([(.06, .0), (-.20, -.42), (-.02, -.42), (-.10, -.84), (.22, -.30), (.04, -.30), (.16, .0)], .12, paint("#ffd84d", .2, .9, 1.1), (0, -.10, .06), bevel=.02)], 1.05, (-4, 0, 14))
@course
def waves():
    bands = ("#ff5b5b", "#ffa23d", "#ffe04d", "#5fd37a", "#4fb7ff", "#8f6bff"); stand([shape([(-.62, -.54), (.50, -.54), (-.06, .46)], .50, P("#a9d8ff", .22), bevel=.05), line([(-1.02, -.1, -.24), (-.34, -.1, -.02)], .035, paint("#ffffff", .2, .5, 1.3), smooth=False), *[line([(.20, -.1, .02 - k * .035), (1.02, -.1, .24 - k * .15)], .050, paint(c, .25, .6, 1.0), smooth=False) for k, c in enumerate(bands)]], 1.0, (0, 0, 0))
@course
def relativity():
    dip = lambda x, y: -.72 / (1 + 5.5 * (x * x + y * y)); g = [k / 4 - 1 for k in range(9)]; stand([*[line([(x, y / 8, dip(x, y / 8)) for y in range(-8, 9)], .017, sky()) for x in g], *[line([(x / 8, y, dip(x / 8, y)) for x in range(-8, 9)], .017, sky()) for y in g], ball(.27, paint("#ffc94d", .25, .8, .7), (0, 0, -.34)), ball(.10, blue(), (.60, -.36, .06)), ], .84, (34, 0, 20), (0, 0, .20))

# ---- Quantum physics, chemistry
@course
def quantum_tools(): stand([*tile("Ψ", deep(), gold(), 1.05), line([(-.95 + k * .1, -.34, -.62 + .17 * math.exp(-((k - 9.5) / 4.5) ** 2) * math.cos(k * 1.55) * 1.3) for k in range(20)], .035, sky())], 1, (-5, 0, 16))
@course
def quantum_atoms():
    lobe = lambda m, at, turn: group([ball(.40, m, (0, 0, .44), (.62, .62, 1.05)), rod(.14, (0, 0, .02), (0, 0, .2), m, .2)], at, turn); stand([lobe(blue(), (0, 0, 0), (0, 0, 0)), lobe(blue(), (0, 0, 0), (0, 180, 0)), lobe(paint("#ff8a5c", .24, .9, .16), (0, 0, 0), (0, 90, 0)), lobe(paint("#ff8a5c", .24, .9, .16), (0, 0, 0), (0, -90, 0)), ring(.46, .07, gold(), (0, 0, 0), (62, 20, 0)), ball(.13, white(), (0, -.16, 0))], 1.02, (0, 24, 0))
@course
def quantum_computing(): stand([*[ring(.83, .034, sky(), turn=t) for t in ((90, 0, 0), (0, 0, 0), (90, 90, 0))], rod(.022, (0, 0, -.98), (0, 0, .98), white()), *arrow((0, 0, 0), (.46, -.40, .56), gold(), .075, .17), ball(.11, white()), ball(.11, blue(), (0, 0, 1.0)), ball(.11, red(), (0, 0, -1.0))], .96, (-14, 0, 24))
@course
def organic():
    hexa = [(.50 * cos(a), .50 * sin(a)) for a in range(30, 390, 60)]; c, h = P("#3a4562", .12), white(); stand([*[ball(.20, c, (x, 0, z)) for x, z in hexa], *[ball(.125, h, (x * 1.84, 0, z * 1.84)) for x, z in hexa], *[rod(.055, (x, 0, z), (x * 1.84, 0, z * 1.84), sky()) for x, z in hexa], *[rod(.07, (*a[:1], 0, a[1]), (b[0], 0, b[1]), sky()) for a, b in zip(hexa, hexa[1:] + hexa[:1])], ring(.25, .035, gold(), (0, -.04, 0))], 1.02, (-6, 0, 24))
@course
def biochem():
    spin = [(.40 * cos(k * 62), .40 * sin(k * 62), -.92 + k * .098) for k in range(20)]; tone = ("#ff7d5c", "#ffc04d", "#4fb7ff", "#5fd37a", "#a779ff"); stand([line(spin, .11, sky()), *[ball(.145, P(tone[k % 5], .18), (x * 1.28, y * 1.28, z)) for k, (x, y, z) in enumerate(spin)]], .98, (0, 24, 0))

# ---- Life and the body
@course
def cells():
    g = P("#62d0a0", .2); random.seed(4); stand([ball(.96, g, (0, .36, 0), (1.04, .5, .86)), ring(.90, .10, P("#2fa57a", .15), (0, -.02, 0), (90, 0, 0)).scale and ball(.80, P("#a6efcd", .22), (0, .05, 0), (1.08, .5, .90)), ball(.33, P("#7b5be0", .2), (-.12, -.34, .08)), ball(.14, P("#f4b8ff", .3), (-.20, -.62, .16)), *[group([ball(.17, P("#ff8a5c", .2), scale=(1.5, .8, .8)), line([(-.17, -.12, .0), (-.08, -.14, .06), (.0, -.14, -.05), (.08, -.14, .06), (.17, -.12, 0)], .018, white())], at, (0, t, 0)) for at, t in (((.46, -.34, .30), 30), ((.40, -.36, -.34), -24), ((-.50, -.30, -.40), 16))], *[ball(.055, gold(), (x, -.36, z)) for x, z in ((.16, -.50), (.14, .50), (-.56, .26), (-.44, .48), (.66, -.02))]], 1, (-4, 0, 10))
@course
def evolution():
    """An ammonite: a spiral that grows."""
    s = P("#e2a35c", .16); pts, n = [], 56
    for k in range(n): a, r = k * 19, .10 * math.exp(k * .0375); pts.append((r * cos(a), r * sin(a), .05 + r * .36))
    body = [ball(t, s if k % 2 else P("#c97f3a", .14), (x, 0, z), (1, .8, 1)) for k, (x, z, t) in enumerate(pts)]; stand(body, 1.12, (0, 0, 18), (.06, 0, -.02))
@course
def plants():
    pot = P("#d9743f", .12); stand([turned([(0, -.94), (.36, -.94), (.42, -.84), (.52, -.34), (.50, -.30)], pot), ring(.52, .075, pot, (0, 0, -.30), (0, 0, 0)), ball(.46, P("#4a2f22", .06), (0, 0, -.32), (1, 1, .22)), line([(0, 0, -.30), (-.03, 0, .10), (.02, 0, .48)], .05, P("#3fae55")), leafy((.02, -.02, .10), (0, 62, 0), .98), leafy((-.02, -.02, .22), (0, -58, 0), .98), leafy((.02, -.02, .42), (0, 14, 0), .86)])
@course
def brain():
    m, d = P("#ff9fb0", .18), P("#e67f95", .14); random.seed(3); folds = []
    for s in (-1, 1):
        for row in range(5):
            z, y0 = .50 - row * .22, .20; w = .80 * math.sqrt(max(.1, 1 - (z / .78) ** 2)); folds.append(line([(s * (.07 + (w - .07) * k / 8), y0 - .62 * math.sqrt(max(0, 1 - (k / 8.6) ** 2)) * math.sqrt(max(.1, 1 - (z / .85) ** 2)), z + .075 * math.sin(k * 1.9 + row * 1.3)) for k in range(9)], .105, m))
    stand([*[ball(.60, d, (s * .32, .18, .06), (.84, 1.05, 1.02)) for s in (-1, 1)], *folds, *[ball(.22, d, (s * .28, .10, -.56), (1.3, 1, .8)) for s in (-1, 1)], rod(.13, (0, .1, -.60), (.02, .1, -.94), m, .09, .03)], 1.04, (-8, 0, 14), (0, 0, .06))

# ---- Space and the Earth
@course
def stars():
    random.seed(9); glow = lambda c, e: paint(c, .3, .4, e); dots = []
    for k in range(210):
        arm, t = k % 2, random.random() ** .8; a = arm * 180 + t * 300 + random.gauss(0, 9); r = .12 + .86 * t; dots.append(ball(.018 + .038 * random.random() * (1.2 - t), glow(random.choice(("#bfe0ff", "#7fb6ff", "#ffffff", "#ffd9a0", "#ff9ed2")), 1.4), (r * cos(a), r * sin(a), random.gauss(0, .025))))
    stand([ball(.22, glow("#ffe6ae", 1.7), scale=(1, 1, .6)), ball(.36, glow("#ffb765", .6), scale=(1, 1, .26)), *dots], 1.06, (40, 0, 0), (0, 0, 0)).rotation_euler = [math.radians(52), math.radians(-18), 0]
@course
def cosmos():
    """Space that grows: rings of light, and galaxies farther apart in each."""
    random.seed(5); stand([ball(.16, paint("#fff3c9", .2, .4, 2.2), (-.94, 0, 0)), *[ring(.10 + .13 * k ** .9, .016 + .004 * k, paint(("#ffd98a", "#ffb56b", "#ff8fa8", "#b18bff", "#6fb0ff", "#58d0ff")[k], .3, .5, .9), (-.76 + .31 * k, 0, 0), (0, 72, 0)) for k in range(6)], *[ball(.030 + .016 * random.random(), paint(random.choice(("#ffffff", "#ffe2a8", "#a9d4ff")), .3, .4, 1.5), (x, random.uniform(-.3, .1), random.uniform(-1, 1) * (.12 + .28 * (x + .8)))) for x in [-.6 + 1.5 * (k / 26) ** .8 for k in range(26)]]], 1.02, (0, -8, 8))
@course
def rockets():
    fin = smooth([(0, 0), (.34, -.34), (.30, -.62), (0, -.40)], 6); stand([group([turned([(0, 1.02), (.14, .86), (.28, .52), (.31, .10), (.27, -.40), (.20, -.52), (0, -.52)], white()), turned([(0, 1.04), (.145, .87), (.235, .66), (0, .655)], red()), ring(.29, .03, gold(), (0, 0, .36), (0, 0, 0)), disc(.13, .08, gold(), (0, -.29, .16)), disc(.095, .10, paint("#57b6ff", .1, 1, .5), (0, -.295, .16)), *[group([shape(fin, .07, red(), bevel=.02)], (x, y, -.06), (0, 0, t)) for x, y, t in ((.24, 0, 0), (-.24, 0, 180), (0, -.24, -90))], rod(.15, (0, 0, -.52), (0, 0, -.64), P("#56627e"), .19), rod(.17, (0, 0, -.64), (0, 0, -1.10), paint("#ff9a2e", .3, .5, 1.5), .01), rod(.09, (0, -.05, -.64), (0, -.05, -.92), paint("#fff0a6", .3, .5, 2), .01)], (0, 0, 0), (0, 32, 0))], .96, (-4, 0, 0))
@course
def geology():
    lava = paint("#ff4a08", .3, .8, .25); w = lambda z: .28 + .42 * ((.34 - z) / .78) ** 1.1 + .02; stand([lathe([(1.0, -.84), (.72, -.44), (.46, .02), (.29, .34), (.20, .34), (.16, .24)], P("#5a4f63", .08), solid=.02), lathe([(1.02, -.90), (1.02, -.80), (.96, -.78)], P("#3f9a58", .1), solid=.05), ball(.20, lava, (0, 0, .29), (1, 1, .4)), *[line([(w(z) * cos(t), w(z) * sin(t), z) for z in (.33, .10, -.14, end)], .075, lava, taper=[1, .9, .9, .7]) for t, end in ((-84, -.52), (-38, -.34), (-132, -.30))], *[ball(r, P("#aeb8d0", .14), at) for r, at in ((.19, (.04, 0, .58)), (.24, (-.13, .05, .78)), (.20, (.20, .05, .84)), (.17, (.02, 0, 1.0)))], *[ball(.045, lava, at) for at in ((-.34, -.1, .60), (.40, -.1, .58), (.30, -.2, .42), (-.28, -.2, .46))]], .96, (-6, 0, 10), (0, 0, -.06))

# ---- What people build, coding
@course
def machines(): stand([teeth(.46, 12, gold(), (-.32, 0, .28)), teeth(.30, 8, blue(), (.50, -.02, -.10)), teeth(.25, 7, red(), (-.10, -.02, -.56)), *[disc(r, .34, white(), at, bevel=.03) for r, at in ((.10, (-.32, 0, .28)), (.07, (.50, -.02, -.10)), (.06, (-.10, -.02, -.56)))]], 1.12, (-6, 0, 18))
@course
def python():
    b, y = P("#3f7fd0", .16), P("#ffd24a", .18); coil = [(.56 * cos(a), .30 * sin(a) + .05, -.76 + a * .00052) for a in range(0, 721, 30)]; stand([line(coil, .20, b), line([(.56, .05, -.38), (.42, -.24, -.02), (.0, -.28, .18), (-.16, -.24, .44), (-.06, -.28, .66)], .17, y, taper=[1.15, 1.05, 1, .95, .9]), ball(.27, y, (-.02, -.34, .74), (1.12, 1, .84)), *eyes(.11, .80, -.59, .060), line([(-.02, -.58, .66), (-.02, -.76, .62), (-.07, -.84, .60)], .018, red()), line([(-.02, -.76, .62), (.03, -.84, .60)], .018, red())], 1.02, (-4, 0, 16), (.02, 0, .02))
@course
def javascript(): stand(tile("JS", P("#ffd24a", .2), P("#1d2333", .04), .88, "dm-sans-latin.woff2" if False else None))
@course
def sql(): stand([o for k, m in enumerate((blue(), sky(), blue())) for o in (rod(.68, (0, 0, -.90 + k * .60), (0, 0, -.42 + k * .60), m, bevel=.08), ring(.68, .03, gold(), (0, 0, -.45 + k * .60), (0, 0, 0)), *[ball(.05, paint("#9dffc8", .2, .5, 1.3), (-.30 + d * .17, -.64 + d * .03 * (2 - d), -.66 + k * .60)) for d in range(2)])], .98, (14, 0, 0))
@course
def algorithms():
    at = {"a": (0, .74), "b": (-.52, .10), "c": (.52, .10), "d": (-.82, -.62), "e": (-.22, -.62), "f": (.50, -.62)}; hot = ("a", "c", "f"); stand([*[rod(.045 if p in hot and q in hot else .032, (at[p][0], 0, at[p][1]), (at[q][0], 0, at[q][1]), gold() if p in hot and q in hot else white()) for p, q in ("ab", "ac", "bd", "be", "cf")], *[ball(.22, gold() if k in hot else blue(), (x, -.02, z)) for k, (x, z) in at.items()]], 1.06, (-4, 0, 14))
@course
def rust(): stand([teeth(.66, 16, P("#c4562c", .14), deep=.30, hole=.72), text("R", .78, P("#ffb07a", .2), (0, -.06, -.01), deep=.22, bevel=.03), *[ball(.05, white(), (.56 * cos(a), -.17, .56 * sin(a))) for a in range(18, 378, 72)]], 1.12)
@course
def _c(): h = [(.86 * cos(a), .86 * sin(a)) for a in range(30, 390, 60)]; stand([shape(h, .34, P("#3b6fd6", .16), bevel=.10), text("C", 1.04, white(), (0, -.24, -.02), deep=.14, bevel=.03)], .98)
@course
def ai():
    random.seed(2); rows = ((-.78, (.46, 0, -.46)), (-.06, (.72, .24, -.24, -.72)), (.74, (.26, -.26))); nodes = [[(x, 0, z) for z in zs] for x, zs in rows]; on = {(0, 1), (1, 1), (2, 0)}; stand([*[rod(.016 if not ((i, a) in on and (i + 1, b) in on) else .036, p, q, sky() if not ((i, a) in on and (i + 1, b) in on) else paint("#ffd76a", .2, .6, 1.1)) for i in (0, 1) for a, p in enumerate(nodes[i]) for b, q in enumerate(nodes[i + 1])], *[ball(.155, paint("#ffc94d", .2, .9, .8) if (i, k) in on else blue(), p) for i, row in enumerate(nodes) for k, p in enumerate(row)]], 1.08, (-4, 0, 18))

# ---- People, money, art
@course
def ethics():
    pan = lambda x, z: [lathe([(0, z - .26), (.20, z - .22), (.33, z - .08), (.35, z - .04)], gold(), (x, 0, 0), solid=.03), *[rod(.012, (x + .33 * cos(a), .33 * sin(a), z - .05), (x, 0, z + .52), white()) for a in (30, 150, 270)]]; stand([rod(.44, (0, 0, -.96), (0, 0, -.84), gold(), .34, .03), rod(.055, (0, 0, -.84), (0, 0, .78), gold()), ball(.11, gold(), (0, 0, .84)), rod(.045, (-.68, 0, .66), (.68, 0, .66), gold()), *pan(-.66, .14), *pan(.66, .14), ball(.17, blue(), (-.66, 0, .06)), shape(smooth([(0, -.16), (.17, .03), (.10, .15), (0, .08), (-.10, .15), (-.17, .03)], 6), .12, red(), (.66, -.02, .10), bevel=.04)], .99, (-5, 0, 12))
@course
def economics(): stand([*[rod(.20, (x, 0, -.86), (x, 0, -.86 + h), m, bevel=.05) for x, h, m in ((-.66, .50, sky()), (-.14, .86, blue()), (.38, 1.26, deep()))], *[disc(.235, .07, gold(), (x, 0, -.82 + h), (0, 0, 0)) for x, h in ((-.66, .50), (-.14, .86), (.38, 1.26))], line([(-.86, -.28, .02), (-.34, -.28, .34), (-.02, -.28, .30), (.62, -.28, .86)], .05, red(), smooth=False), *arrow((.50, -.28, .755), (.86, -.28, 1.07), red(), .05, .13)], .98, (-8, 0, 16), (.04, 0, -.08))
@course
def marketing(): stand([group([lathe([(.15, -.44), (.20, -.10), (.36, .34), (.60, .62)], red(), turn=(0, 90, 0), solid=.05), lathe([(.56, .60), (.64, .64), (.60, .68)], white(), turn=(0, 90, 0), solid=.04), rod(.20, (-.64, 0, 0), (-.42, 0, 0), white(), bevel=.05), line([(-.30, 0, -.16), (-.26, 0, -.52), (-.10, 0, -.56), (-.06, 0, -.20)], .06, gold())], (-.16, 0, -.04), (0, -18, 0)), *[line([(.62 + r * cos(a), -.05, .26 + r * sin(a)) for a in range(-34, 62, 12)], .035, gold()) for r in (.26, .44)]], 1, (-4, 0, 6), (-.02, 0, 0))
@course
def drawing(): stand([line([(-.92, 0, -.86), (-.50, 0, -.62), (-.14, 0, -.88), (.30, 0, -.66), (.86, 0, -.84)], .045, blue()), group([rod(.17, (0, 0, -.42), (0, 0, .74), paint("#ffc53d", .2, .9, .2), bevel=.01), *[rod(.03, (.155 * cos(a), .155 * sin(a), -.40), (.155 * cos(a), .155 * sin(a), .74), P("#f0a020", .2)) for a in range(0, 360, 60)], rod(.172, (0, 0, .74), (0, 0, .86), P("#c9d2e4", .2)), rod(.16, (0, 0, .86), (0, 0, 1.04), P("#ff8fa0", .2), bevel=.05), rod(.17, (0, 0, -.42), (0, 0, -.76), cream(), .045), rod(.05, (0, 0, -.74), (0, 0, -.86), black(), .008)], (.08, -.1, .12), (0, 36, 0))], .96, (-4, 0, 0), (-.04, 0, .0))
@course
def photo(): stand([plate(1.80, 1.10, deep(), (0, .05, -.14), deep=.50, round_=.20, edge=.08), plate(.70, .26, deep(), (0, .05, .50), deep=.40, round_=.10, edge=.05), box((1.80, .53, .20), gold(), (0, .05, .22), bevel=.05), rod(.45, (0, -.18, -.18), (0, -.46, -.18), P("#c9d6ee", .14), .43, .03), rod(.36, (0, -.44, -.18), (0, -.50, -.18), black(), .34, .01), ball(.33, paint("#2f7cff", .06, 1, .35), (0, -.36, -.18), (1, .62, 1)), ball(.08, white(), (-.12, -.58, -.04)), disc(.08, .1, white(), (.62, -.20, .22), bevel=.02), rod(.12, (-.60, .05, .36), (-.60, .05, .50), red(), bevel=.03)], 1, (-8, 0, 20))
@course
def design():
    tones = ("#ff5b6e", "#ffa23d", "#ffe04d", "#5fd37a", "#4fb7ff", "#8f6bff"); stand([*[group([plate(.42, 1.26, white(), (0, 0, .58), deep=.05, round_=.07), plate(.36, .84, P(c, .2), (0, -.035, .74), deep=.03, round_=.05)], (0, -.07 * k, -.78), (0, -62 + k * 25, 0)) for k, c in enumerate(tones)], disc(.085, .52, gold(), (0, -.2, -.70), bevel=.03)], .88, (-4, 0, 4), (0, 0, .10))
@course
def guitar():
    w, d = P("#e8963c", .14), P("#6b3a1e", .06); body = smooth([(0, .16), (.34, .12), (.40, -.10), (.30, -.28), (.46, -.52), (.42, -.84), (0, -1.0), (-.42, -.84), (-.46, -.52), (-.30, -.28), (-.40, -.10), (-.34, .12)], 8); stand([group([shape(body, .24, w, bevel=.05), disc(.15, .05, d, (0, -.17, -.20), bevel=.005), ring(.165, .022, gold(), (0, -.18, -.20)), box((.34, .08, .07), d, (0, -.19, -.62), bevel=.02), box((.15, .12, 1.0), d, (0, -.10, .44), bevel=.02), *[box((.15, .03, .018), gold(), (0, -.165, z), bevel=.004) for z in (.12, .28, .44, .60, .76)], box((.24, .11, .34), w, (0, -.08, 1.06), (-6, 0, 0), .04), *[ball(.045, white(), (s * .17, -.08, z)) for s in (-1, 1) for z in (.96, 1.06, 1.16)], *[rod(.007, (x, -.20, -.62), (x * .7, -.17, .92), white()) for x in (-.07, -.035, 0, .035, .07)]], (0, 0, -.02), (0, 24, 0))], .92, (-4, 0, 14))
@course
def firstaid(): stand([plate(1.72, 1.16, white(), (0, 0, -.16), deep=.56, round_=.22, edge=.09), line([(-.30, 0, .44), (-.28, 0, .70), (.28, 0, .70), (.30, 0, .44)], .075, P("#c9d6ee", .14)), disc(.42, .06, P("#1f9d62", .2), (0, -.31, -.16), bevel=.02), box((.15, .07, .50), white(), (0, -.35, -.16), bevel=.03), box((.50, .07, .15), white(), (0, -.35, -.16), bevel=.03), *[box((.16, .06, .14), gold(), (x, -.30, .30), bevel=.03) for x in (-.52, .52)]], 1, (-8, 0, 20))

@course
def investing():
    coin = lambda x, y, z: [disc(.34, .11, gold(), (x, y, z), (0, 0, 0), .03), ring(.27, .018, P("#fff0b8", .3), (x, y, z + .056), (0, 0, 0))]; stand([*[o for k in range(5) for o in coin(-.02 + .03 * (k % 2), 0, -.86 + k * .125)], *[o for k in range(2) for o in coin(.66, -.16, -.86 + k * .125)], *coin(-.66, -.12, -.86), line([(0, 0, -.30), (-.03, 0, .10), (.03, 0, .42)], .05, P("#3fae55")), leafy((.02, -.02, .08), (0, 60, 0), .92), leafy((-.02, -.02, .22), (0, -58, 0), .92), leafy((.03, -.02, .38), (0, 12, 0), .86)], 1, (-12, 0, 10))
@course
def arthistory():
    """A painting of the sea in the evening, in a gold frame."""
    frame = lambda w, h: [(-w, -h), (w, -h), (w, h), (-w, h)]; wave = lambda z, a, p: [(-.70, -.56), *[(-.70 + k * .07, z + a * math.sin(k * .9 + p)) for k in range(21)], (.70, -.56)]
    stand([shape(frame(.98, .84), .20, gold(), bevel=.05, holes=[frame(.72, .58)]), shape(frame(.80, .66), .05, P("#d99a2b"), (0, -.10, 0), bevel=.02, holes=[frame(.69, .55)]), plate(1.46, 1.18, P("#ff9f6b", .3), (0, .06, 0), deep=.04, round_=.02), shape([(-.72, .20), (.72, .20), (.72, .58), (-.72, .58)], .01, P("#6f6bd6", .3), (0, .035, 0), bevel=.001), disc(.17, .02, P("#fff0b0", .7), (.20, .03, .06), bevel=.004), *[shape(wave(z, .035, p), .02, P(c, .25), (0, y, 0), bevel=.004) for z, p, c, y in ((-.02, 0, "#4f7fd6", .01), (-.18, 1.4, "#2f5fc0", -.02), (-.34, 3, "#1d3f8f", -.05))], shape([(-.44, -.08), (-.08, -.08), (-.14, -.18), (-.38, -.18)], .02, P("#7a3f22"), (0, -.035, 0), bevel=.004), shape([(-.27, -.06), (-.27, .34), (-.02, -.04)], .02, white(), (0, -.035, 0), bevel=.004)], 1, (-4, 0, 16))

# ---- Languages: one thing of a country where it is spoken
@course
def es():
    tones = (red(), P("#ffb92e", .2)); wing = lambda a: [(.30 * sin(a - 7), .30 * cos(a - 7)), (1.50 * sin(a - 8), 1.50 * cos(a - 8)), (1.58 * sin(a), 1.58 * cos(a)), (1.50 * sin(a + 8), 1.50 * cos(a + 8)), (.30 * sin(a + 7), .30 * cos(a + 7))]; stand([*[shape(wing(a), .03, tones[k % 2], (0, .02 * (k % 2), 0), bevel=.01) for k, a in enumerate(range(-75, 76, 15))], *[rod(.018, (0, -.04, 0), (1.30 * sin(a), -.04, 1.30 * cos(a)), P("#7a3f1c")) for a in range(-75, 76, 15)], disc(.09, .14, gold(), (0, -.05, .02))], .63, (-6, 0, 0), (0, 0, -.48))
@course
def fr():
    m = P("#c58a4a", .16); half = [(.58, -.98), (.34, -.50), (.20, -.02), (.10, .44), (.045, .86)]; stand([*[line([(sx * r, sy * r, z) for r, z in half], .050, m, taper=[1.7, 1.4, 1.1, .9, .6]) for sx in (-1, 1) for sy in (-1, 1)], *[line([(sx * a, sy * a, z), (-sy * b, sx * b, z2)], .018, m, smooth=False) for (a, z), (b, z2) in zip(half[:-1], half[1:]) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))], *[line([(-sy * a, sx * a, z), (sx * b, sy * b, z2)], .018, m, smooth=False) for (a, z), (b, z2) in zip(half[:-1], half[1:]) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))], box((.86, .86, .09), gold(), (0, 0, -.50), bevel=.02), box((.50, .50, .07), gold(), (0, 0, -.02), bevel=.02), box((.20, .20, .10), gold(), (0, 0, .84), bevel=.02), rod(.03, (0, 0, .86), (0, 0, 1.08), m, .01), *[line([(.46 * cos(a), y, -.98 + .36 * sin(a)) for a in range(0, 181, 15)], .035, m) for y in (-.52,)]], .98, (-8, 0, 28), (0, 0, -.03))
@course
def it():
    w = P("#f4ead6", .16); out = [rod(.44, (0, 0, -.98), (0, 0, -.72), w, bevel=.02)]
    for k in range(6): z = -.70 + k * .25; out += [rod(.30, (0, 0, z), (0, 0, z + .25), P("#b9a98c", .06)), ring(.40, .035, w, (0, 0, z), (0, 0, 0)), *[rod(.026, (.39 * cos(a), .39 * sin(a), z), (.39 * cos(a), .39 * sin(a), z + .22), w) for a in range(0, 360, 24)]]
    stand([*out, ring(.42, .045, w, (0, 0, .80), (0, 0, 0)), rod(.29, (0, 0, .80), (0, 0, 1.02), w, bevel=.02), rod(.31, (0, 0, 1.0), (0, 0, 1.06), w, bevel=.02)], .92, (-10, 9, 0), (-.06, 0, -.02))
@course
def pt():
    y, w = P("#ffc62e", .2), P("#fff6e0", .2); glass = paint("#7fc9ff", .08, 1, .4); stand([plate(1.00, .76, w, (0, 0, .28), deep=.90, round_=.12, edge=.05), plate(1.04, .70, y, (0, 0, -.38), deep=.96, round_=.12, edge=.05), *[plate(.27, .42, glass, (x, -.47, .30), deep=.03, round_=.05) for x in (-.33, 0, .33)], *[plate(.24, .42, glass, (.515, y_, .30), (0, 0, 90), .03, .05) for y_ in (-.28, 0, .28)], box((1.10, 1.0, .09), P("#8a3b2a", .1), (0, 0, .70), bevel=.03), disc(.13, .08, paint("#fff3c0", .2, .6, 1.4), (0, -.50, -.28)), ring(.14, .025, gold(), (0, -.53, -.28)), box((1.04, 1.04, .08), P("#3a4562"), (0, 0, -.74), bevel=.02), *[disc(.16, .08, black(), (.50, y_, -.80), (90, 0, 90)) for y_ in (-.28, .28)], *[disc(.16, .10, black(), (x, -.46, -.82)) for x in (-.34, .34)], line([(0, .1, .74), (.02, .3, 1.02)], .022, P("#3a4562")), rod(.018, (-.26, .3, 1.02), (.30, .3, 1.02), P("#3a4562"))], .98, (-6, 0, -30), (0, 0, -.04))
@course
def de():
    s = cream(); cols = [-.80 + .32 * k for k in range(6)]; stand([box((2.04, .66, .10), s, (0, 0, -.86), bevel=.02), *[o for x in cols for o in (rod(.075, (x, 0, -.80), (x, 0, .06), s, .065), box((.20, .5, .06), s, (x, 0, -.79), bevel=.01), box((.19, .5, .05), s, (x, 0, .08), bevel=.01))], box((1.98, .60, .15), s, (0, 0, .18), bevel=.02), box((1.98, .56, .05), gold(), (0, 0, .29), bevel=.01), box((1.16, .54, .24), s, (0, 0, .42), bevel=.02), box((.90, .5, .08), s, (0, 0, .58), bevel=.02), *[ball(.085, P("#4fae8f", .16), (x, -.1, .72), (1.5, .8, 1)) for x in (-.27, -.09, .09, .27)], *[rod(.03, (x - .09, -.1, .72), (x - .14, -.1, .88), P("#4fae8f", .16)) for x in (-.27, -.09, .09, .27)], rod(.05, (.0, .1, .62), (0, .1, .98), P("#4fae8f", .16), .03), ball(.055, gold(), (0, .1, 1.02))], .94, (-8, 0, 16), (0, 0, -.06))
@course
def nl():
    b = P("#c9573b", .1); arm = lambda a: group([box((.05, .05, .98), P("#8a5a30", .1), (0, 0, .50), bevel=.01), plate(.24, .72, white(), (.14, 0, .58), deep=.03, round_=.02), *[box((.24, .05, .018), P("#8a5a30"), (.14, -.02, .30 + k * .14), bevel=.004) for k in range(5)]], (0, -.46, .30), (0, a, 0)); stand([rod(.50, (0, 0, -.96), (0, 0, .28), b, .29, .02), ring(.43, .05, white(), (0, 0, -.40), (0, 0, 0)), turned([(.32, .26), (.33, .34), (.24, .54), (0, .66)], P("#33415f", .1)), box((.24, .08, .36), P("#2b62b8", .14), (0, -.47, -.76), bevel=.03), *[box((.13, .08, .15), paint("#ffe29a", .2, .6, .9), (x, -.40, z), bevel=.02) for x, z in ((.0, -.14),)], *[arm(a) for a in (18, 108, 198, 288)], ball(.08, gold(), (0, -.52, .30))], .92, (-4, 0, 16), (0, 0, -.06))
@course
def ja():
    pink = P("#ffb3cf", .24); random.seed(6); stand([lathe([(1.0, -.70), (.66, -.30), (.38, .16), (.22, .44), (.15, .44), (.10, .38)], P("#4f74c8", .14), solid=.02), lathe([(.455, .045), (.38, .165), (.22, .455), (.15, .46), (.10, .40)], white(), solid=.035), *[group([rod(.05, (0, 0, -.12), (0, 0, .10), white(), .01)], (.44 * cos(a), .44 * sin(a), .0), (0, 0, 0)) for a in range(0, 360, 24)], disc(.30, .05, P("#f0323c", .2), (.52, .5, .62)), line([(-1.0, -.6, .96), (-.62, -.6, .80), (-.18, -.6, .86)], .035, P("#6b4630"), taper=[1.2, 1, .5]), *[ball(.085, pink, (x + .07 * cos(a), -.66, z + .07 * sin(a)), (1, .5, 1)) for x, z in ((-.84, .92), (-.56, .74), (-.32, .90), (-.14, .80)) for a in range(18, 378, 72)], *[ball(.035, gold(), (x, -.72, z)) for x, z in ((-.84, .92), (-.56, .74), (-.32, .90), (-.14, .80))], rod(1.02, (0, 0, -.78), (0, 0, -.70), P("#3f9a68", .12), bevel=.03)], .94, (-6, 0, 0), (0, 0, -.04))
@course
def zh():
    r = paint("#ef2f35", .28, .8, .5); stand([line([(0, 0, .62), (0, 0, 1.06)], .022, gold()), rod(.26, (0, 0, .56), (0, 0, .68), gold(), bevel=.03), ball(.72, r, (0, 0, .06), (1, 1, .76)), *[group([ring(.725, .014, P("#ffb62e", .4), (0, 0, 0), (90, 0, 0))], (0, 0, .06), (0, 0, a)) for a in range(0, 180, 20)], rod(.26, (0, 0, -.56), (0, 0, -.44), gold(), bevel=.03), *[line([(x, y, -.56), (x * 1.1, y, -1.02)], .018, P("#ffb62e", .3)) for x in (-.14, -.07, 0, .07, .14) for y in (-.06, .06)]], 1, (-6, 0, 10)); [setattr(o, "scale", (1, 1, .76)) for o in kit.S.objects if o.name.startswith("group") and abs(o.location.z - .06) < .001]
@course
def ko(): w = P("#a9dcc6", .2); b = P("#2c5f9e", .14); stand([turned([(0, -.94), (.28, -.94), (.32, -.86), (.52, -.42), (.68, .10), (.62, .50), (.34, .72), (.18, .78), (.18, .88), (.26, .96), (.24, .98), (.14, .92)], w), ring(.345, .022, b, (0, 0, -.78), (0, 0, 0)), ring(.34, .022, b, (0, 0, .715), (0, 0, 0)), *[o for x, z, s in ((-.10, .18, 1), (.30, -.18, .7)) for o in (*[ball(.085 * s, b, (x + .12 * s * cos(a), -.66 + .24 * abs(x) + .1 * (z < 0), z + .12 * s * sin(a)), (1, .4, 1)) for a in range(18, 378, 72)], ball(.06 * s, gold(), (x, -.69 + .24 * abs(x) + .1 * (z < 0), z), (1, .5, 1)))], line([(-.40, -.52, -.12), (-.10, -.66, -.02), (.16, -.64, -.22)], .020, b)], 1, (-8, 0, 0))
@course
def ru():
    r, y = P("#e5323f", .18), P("#ffc53d", .2); stand([turned([(0, -.96), (.42, -.96), (.50, -.86), (.56, -.44), (.46, -.02), (.36, .16), (.40, .44), (.32, .74), (.14, .90), (0, .92)], r), ring(.53, .035, y, (0, 0, -.74), (0, 0, 0)), ball(.27, P("#ffdcc0", .16), (0, -.17, .46), (1, .84, 1.02)), *eyes(.10, .50, -.385, .042), *smile(0, .39, -.40, .07, .035, P("#d93848")), *[ball(.055, P("#ff9aa5", .2), (s * .16, -.34, .40), (1, .5, .8)) for s in (-1, 1)], line([(-.20, -.29, .63), (-.07, -.37, .66), (0, -.38, .70), (.07, -.37, .66), (.20, -.29, .63)], .045, P("#7a4322")), *[ball(.10, y, (.13 * cos(a), -.52, -.34 + .13 * sin(a)), (1, .4, 1)) for a in range(18, 378, 72)], ball(.085, P("#2f6ee0", .2), (0, -.56, -.34), (1, .5, 1)), *[leafy((s * .16, -.46, -.42), (0, s * 74, 0), .36, "#37b06a") for s in (-1, 1)], ball(.075, y, (0, -.37, .10), (1, .6, 1))], 1.02)
@course
def ar():
    g = gold(); stand([turned([(0, -.90), (.34, -.90), (.38, -.84), (.44, -.56), (.36, -.24), (.19, .02), (.16, .16), (.26, .30), (.25, .36)], g), turned([(.26, .36), (.20, .48), (.07, .62), (.05, .70), (0, .72)], g), ball(.075, red(), (0, 0, .80)), line([(.30, 0, .24), (.72, 0, .18), (.70, 0, -.34), (.40, 0, -.50)], .055, P("#2c5f9e", .14)), shape(smooth([(-.16, .06), (-.30, .14), (-.82, .42), (-.88, .34), (-.46, .0), (-.28, -.20)], 8), .14, g, bevel=.05), ring(.40, .024, P("#2c5f9e", .14), (0, 0, -.40), (0, 0, 0)), ring(.175, .024, P("#2c5f9e", .14), (0, 0, .09), (0, 0, 0)), *[ball(.04, white(), (.43 * cos(a), .43 * sin(a), -.58)) for a in range(-165, -10, 22)]], 1, (-8, 0, 14), (.06, 0, .04))
@course
def hi():
    s = P("#e9b178", .14); arch = [(.30 * cos(a), .30 * sin(a) + .02) for a in range(0, 181, 9)]; hole = [(.30, -.86), *arch, (-.30, -.86)]; stand([shape([(-.66, -.88), (.66, -.88), (.66, .52), (-.66, .52)], .52, s, bevel=.03, holes=[hole]), box((1.50, .74, .10), s, (0, 0, -.90), bevel=.02), box((1.48, .70, .10), P("#c9824a", .12), (0, 0, .54), bevel=.02), box((1.20, .58, .16), s, (0, 0, .66), bevel=.02), box((.86, .48, .12), s, (0, 0, .80), bevel=.02), lathe([(.30, .86), (.26, .92), (.10, .96)], P("#c9824a", .12), solid=.03), line([(x, -.33, z) for x, z in [(.36, -.86), *[(.36 * cos(a), .36 * sin(a) + .02) for a in range(0, 181, 12)], (-.36, -.86)]], .025, P("#c9824a", .12)), *[box((.20, .05, .34), P("#c9824a", .12), (x, -.30, -.30), bevel=.02) for x in (-.51, .51)], box((.9, .04, .05), P("#c9824a", .12), (0, -.31, .42), bevel=.01)], .98, (-6, 0, 20), (0, 0, -.02))

if __name__ == "__main__":
    from pathlib import Path
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    import pieces
    pieces.render(out, [n if n.startswith("course_") else f"course_{n}" for n in sys.argv[2:]] or list(ALL))
