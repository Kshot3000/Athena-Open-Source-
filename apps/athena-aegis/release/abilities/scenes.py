"""TOOLS-3D-1: one small scene for each tool card (see kit.py). Writes <name>.png."""
import argparse, math, os, sys, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import kit
from kit import *

SCENES, PRINTS = {}, Path("/tmp/prints")   # PRINTS: made by prints.mjs
def scene(f): SCENES[f.__name__.replace("_", "-")] = f; return f


@scene
def law():
    stage()
    lathe([(0, 0), (.62, 0), (.62, .07), (.50, .12), (.46, .20), (.20, .27), (.10, .34), (.075, .6), (.065, 1.35), (.10, 1.42), (.10, 1.48), (.05, 1.56), (.05, 1.75), (0, 1.78)], GOLD)
    ball(.10, GOLD, (0, 0, 1.84)); tip = 5
    def arm(s): a = math.radians(tip); return (s * 1.15 * math.cos(a), 0, 1.66 - s * 1.15 * math.sin(a))
    L, R = arm(-1), arm(1); line([L, (-.55, 0, 1.74), (0, 0, 1.68), (.55, 0, 1.66), R], .038, GOLD)
    for (x, y, z), m, inside in ((L, GLASS, LIGHT), (R, GLASS, WARM)):
        ball(.055, GOLD, (x, y, z)); low = z - .86
        for a in (20, 140, 260): line([(x, y, z), (x + .44 * math.cos(math.radians(a)), y + .44 * math.sin(math.radians(a)), low)], .008, GOLD, smooth=False)
        lathe([(0, low - .20), (.20, low - .18), (.36, low - .10), (.45, low)], m, (x, y, 0), solid=.03); ring(.45, .018, GOLD, (x, y, low), (0, 0, 0)); ball(.13, inside, (x, y, low - .03))


@scene
def cook():
    stage(look=(0, 0, .95))
    lathe([(0, .30), (.74, .30), (.84, .36), (.86, .5), (.86, 1.02), (.90, 1.05)], GLASS, solid=.045); ring(.885, .03, GOLD, (0, 0, 1.05), (0, 0, 0)); ring(.80, .03, GOLD, (0, 0, .33), (0, 0, 0))
    lathe([(0, .36), (.76, .36), (.80, .42), (.80, .84), (0, .84)], paint("#ffa21f", .15, .6, 1.0))
    for s in (-1, 1): line([(s * .87, 0, .92), (s * 1.10, 0, .95), (s * 1.14, 0, .84), (s * 1.08, 0, .74), (s * .87, 0, .76)], .035, GOLD)
    for x, y, r in ((-.4, -.3, .06), (.1, -.5, .05), (.45, -.2, .07), (-.1, .1, .08), (.25, .35, .05), (-.5, .2, .05)): ball(r, paint("#ffd58a", .1, 1, .6), (x, y, .85))
    for k in range(22):
        a = k * 2 * math.pi / 22; lathe([(0, 0), (.055, .03), (.06, .09), (.03, .18), (0, .27)], LIGHT if k % 2 else WARM, (.58 * math.cos(a), .58 * math.sin(a), .02))
    for k, x in enumerate((-.32, 0, .32)): line([(x, 0, 1.15), (x + .09, 0, 1.33), (x - .07, 0, 1.55), (x + .06, 0, 1.78), (x, 0, 1.96 + .1 * (k == 1))], .034, paint("#bfe4ff", .6, 0, .9), taper=[.3, 1, 1, .7, .05])


@scene
def served():
    """Cooking's last page: a glass cover over a light, because nobody knows what the dish looks like."""
    def star(r, deep):
        sign = lambda c: math.copysign(abs(c) ** 3, c)
        return shape([(r * sign(math.cos(a)), r * 1.15 * sign(math.sin(a))) for a in (k * math.pi / 32 for k in range(64))], deep, WARM, bevel=.008)
    stage(eye=(0, -8.6, 2.3), look=(0, 0, .92))
    lathe([(0, .0), (.62, .0), (.70, .05), (1.30, .13), (1.42, .20), (1.40, .24), (1.28, .20), (0, .17)], MARBLE); ring(1.41, .025, GOLD, (0, 0, .225), (0, 0, 0))
    lathe([(1.08 * math.cos(a), .20 + 1.20 * math.sin(a)) for a in (k * math.pi / 2 / 16 for k in range(17))], GLASS, solid=.03); ring(1.08, .03, GOLD, (0, 0, .22), (0, 0, 0))
    lathe([(.10, 1.39), (.05, 1.44), (.05, 1.50)], GOLD); ball(.12, GOLD, (0, 0, 1.60))
    group([star(.42, .09)], (0, 0, .76))
    for x, y, z, r in ((-.58, -.1, .62, .17), (.60, -.1, .70, .15), (-.36, -.3, .42, .10), (.38, .1, 1.06, .10), (.34, -.3, .40, .09)): group([star(r, .03)], (x, y, z))


@scene
def sudoku():
    stage(eye=(0, -8.3, 4.9), look=(0, 0, .96)); known = {(0, 2): "5", (2, 2): "8", (2, 1): "2", (1, 0): "4", (0, 0): "9", (1, 1): "7"}; parts = []
    parts.append(plate(2.02, 2.02, NAVY, (0, .09, 0), deep=.14, round_=.16)); parts.append(ring(0.001, .001, GOLD))
    for x in range(3):
        for z in range(3):
            mid = (x, z) == (1, 1); at = ((x - 1) * .64, -.05 - .10 * mid, (z - 1) * .64); parts.append(plate(.59, .59, GOLD if mid else ICE, at, deep=.16, round_=.09, edge=.025))
            if (x, z) in known: parts.append(text(known[(x, z)], .44, NAVY if mid else PEARL, (at[0], at[1] - .10, at[2] - .01), deep=.05))
    group(parts, (0, 0, 1.0), (-18, 0, 15))


def page(w=1.25, h=1.7, rows=7, m=ICE, gold=(), head=None, at=(0, 0, 0), turn=(0, 0, 0), ink=PEARL, short=(.55, .9, .8, 1, .7, .95, .6, .85, .5), top=0):
    """A sheet with lines on it, and no word in them."""
    parts = [plate(w, h, m, deep=.055, round_=.10)]; step = (h - .34 - top) / max(1, rows)
    for k in range(rows):
        wide = (w - .32) * short[k % len(short)]; on = k in gold
        parts.append(plate(wide, min(.062, step * .42), GOLD if on else ink, (-(w - .32) / 2 + wide / 2, -.038, h / 2 - top - .22 - k * step), deep=.03, round_=.03, edge=.008))
    return group(parts + (head or []), at, turn)


def tick(r, at, turn=(0, 0, 0), face=GOLD, mark=NAVY):
    return group([disc(r, r * .22, face), ring(r * .98, r * .07, face, (0, -r * .1, 0)), line([(-.45 * r, -r * .15, .02 * r), (-.12 * r, -r * .15, -.32 * r), (.48 * r, -r * .15, .36 * r)], r * .085, mark, smooth=False)], at, turn)


def pen(at, turn, scale=1, body=GOLD):
    return group([rod(.085, (0, 0, .36), (0, 0, 1.62), body), rod(.012, (0, 0, 0), (0, 0, .36), PEARL, r2=.085), rod(.004, (0, 0, -.03), (0, 0, .09), NAVY, r2=.03), rod(.092, (0, 0, 1.5), (0, 0, 1.58), MARBLE), rod(.085, (0, 0, 1.62), (0, 0, 1.78), paint("#3f8cff"), r2=.07)], at, turn, scale)


@scene
def files():
    """A drawer pulled out, and what is in it stands in order (OWN-THING-1)."""
    stage(eye=(0, -8.0, 4.4), look=(0, 0, .80)); body, tabs = paint("#1f55d6", .25), (GOLD, paint("#2fb7a0"), paint("#e2744a"), ICE, GOLD, paint("#8f6bff"))
    parts = [plate(2.3, .98, body, (0, -.86, .52), deep=.12, round_=.10, edge=.03), box((.06, 1.66, .80), NAVY, (-1.08, .0, .46)), box((.06, 1.66, .80), NAVY, (1.08, .0, .46)), box((2.2, 1.66, .06), NAVY, (0, 0, .08)), plate(.74, .24, GOLD, (0, -.94, .74), deep=.05, round_=.05), plate(.64, .15, PEARL, (0, -.975, .74), deep=.03, round_=.03), line([(-.34, -.94, .34), (-.30, -1.10, .30), (.30, -1.10, .30), (.34, -.94, .34)], .045, GOLD)]
    for k, m in enumerate(tabs):
        y = -.62 + k * .25; x = -.72 + (k % 3) * .72; z = .78 + .035 * k; parts += [plate(1.98, .94, PEARL if k % 2 else ICE, (0, y, z), (-7, 0, 0), deep=.05, round_=.07), plate(.50, .26, m, (x, y + .05, z + .56), (-7, 0, 0), deep=.05, round_=.07)]
    lifted = page(1.34, .98, 4, PEARL, gold=(1,), ink=paint("#5b86cf"), at=(.28, .42, 1.52), turn=(-7, 7, 0)); group(parts + [lifted], (0, .10, .02), (0, 0, 20), .92)


@scene
def folders():
    stage(eye=(0, -8.4, 3.0), look=(0, 0, .86)); page(1.3, 1.3, 4, PEARL, ink=paint("#4b7fd8"), at=(-.30, .16, 1.22), turn=(0, -7, 4)); page(1.3, 1.3, 4, PEARL, gold=(1,), ink=paint("#4b7fd8"), at=(.34, .08, 1.14), turn=(0, 8, -3))
    w, h = 2.2, 1.25; back = [(-w / 2, 0), (w / 2, 0), (w / 2, h + .1), (.1, h + .1), (-.1, h + .28), (-w / 2, h + .28)]; shape(back, .06, ICE, (0, .36, .03), bevel=.04)
    group([plate(w + .08, h, ICE, (0, 0, h / 2), deep=.07, round_=.12), plate(.62, .17, GOLD, (-.64, -.05, h - .26), deep=.04, round_=.05)], (0, -.14, .03), (14, 0, 0))


@scene
def pdf():
    """A stack of white pages in a clip, signed (OWN-THING-1)."""
    stage(eye=(0, -9.6, 3.6), look=(0, 0, 1.04)); ink, red = paint("#5b86cf"), paint("#e04848", .25, .8); parts = [plate(1.62, 1.96, PEARL, (.018 * (k % 2), .05 * k, .012 * (k % 3)), (0, [0, -2, 1.5, -1, 2.5, -2.5][k], 0), deep=.035, round_=.05) for k in range(1, 6)]
    parts += [page(1.62, 1.96, 5, PEARL, ink=ink, top=.52, short=(1, .92, 1, .6, 0.01)), plate(.60, .24, red, (-.42, -.05, .70), deep=.05, round_=.06), plate(.38, .05, PEARL, (-.42, -.085, .70), deep=.03, round_=.02)]
    parts += [line([(-.58, -.06, -.74), (-.46, -.06, -.50), (-.40, -.06, -.76), (-.26, -.06, -.58), (-.18, -.06, -.74), (-.06, -.06, -.60), (.02, -.06, -.72), (.34, -.06, -.62)], .026, GOLD)]
    parts += [box((.66, .44, .20), NAVY, (.28, .12, .98), bevel=.05), line([(.10, -.10, 1.02), (.10, -.13, 1.20), (.18, -.10, 1.34), (.38, -.10, 1.34), (.46, -.13, 1.20), (.46, -.10, 1.02)], .030, GOLD)]
    group(parts, (-.16, .0, 1.06), (-10, 0, 9), .94); pen((.14, -.56, .52), (16, 42, 0), .98)


@scene
def writer():
    """A typewriter with a page in it (OWN-THING-1)."""
    stage(eye=(0, -9.0, 4.5), look=(0, 0, 1.0)); body = paint("#1f5be0", .22, .9); side = [(-.98, .06), (-.98, .22), (-.16, .56), (-.06, .86), (.18, 1.0), (.62, 1.0), (.82, .80), (.82, .06)]
    parts = [shape(side, 2.16, body, (0, 0, 0), (90, 0, 90), bevel=.05), box((2.34, 1.9, .07), NAVY, (0, -.07, .04), bevel=.03)]
    for r_ in range(4):
        y = -.84 + r_ * .185; z = .22 + (y + .98) * .415 + .07; n = 9 if r_ else 1
        if not r_: parts.append(box((1.06, .13, .07), GOLD, (0, y, z), (22, 0, 0), bevel=.03)); continue
        for c in range(n): x = (c - 4) * .205 + (.05 if r_ % 2 else -.03); parts += [disc(.082, .05, GOLD, (x, y, z), (22, 0, 0), bevel=.012), disc(.066, .05, PEARL if (r_, c) != (2, 4) else LIGHT, (x, y - .008, z + .014), (22, 0, 0), bevel=.012)]
    parts += [rod(.15, (-1.16, .34, 1.08), (1.16, .34, 1.08), NAVY, bevel=.02), rod(.11, (-1.32, .34, 1.08), (-1.16, .34, 1.08), GOLD, bevel=.02), rod(.11, (1.16, .34, 1.08), (1.32, .34, 1.08), GOLD, bevel=.02), line([(-1.18, .20, 1.20), (-1.40, -.02, 1.36)], .028, GOLD), rod(.024, (-.98, .17, 1.19), (.98, .17, 1.19), GOLD), plate(.62, .10, GOLD, (0, -.10, .74), (-16, 0, 0), deep=.03, round_=.04)]
    parts.append(page(1.42, 1.24, 5, PEARL, gold=(0,), ink=paint("#5b86cf"), short=(.5, 1, .9, 1, .45), at=(0, .44, 1.72), turn=(-9, 0, 0))); group(parts, (0, 0, .03), (0, 0, 15), .90)


@scene
def scan():
    stage(); page(.95, 1.25, 6, PEARL, ink=paint("#5b86cf"), at=(-1.15, .35, .72), turn=(0, -18, 12)); page(1.3, 1.74, 7, PEARL, ink=paint("#5b86cf"), at=(.35, 0, 1.02))
    plate(1.94, .035, WARM, (.35, -.12, 1.0), deep=.03, round_=.015); plate(1.7, .55, paint("#ffae3d", .4, 0, .9), (.35, .10, .74), deep=.01) if False else None
    for sx in (-1, 1):
        for sz in (-1, 1): x, z = .35 + sx * .90, 1.03 + sz * .98; line([(x, -.1, z - sz * .28), (x, -.1, z), (x - sx * .28, -.1, z)], .028, GOLD, smooth=False)


@scene
def sheet(back=1):
    stage(eye=(0, -7.9 * back, 3.8 * back), look=(0, 0, .82 + .2 * (back - 1))); parts = [plate(2.5, 1.72, NAVY, deep=.08, round_=.12)]
    for c in range(5):
        for r_ in range(6): top, sum_ = r_ == 0, c == 4; parts.append(plate(.44, .235, GOLD if sum_ and r_ == 5 else paint("#2f6fe0", .3) if top else ICE if sum_ else PEARL, ((c - 2) * .475, -.06, (2.5 - r_) * .268), deep=.05, round_=.04, edge=.012))
    group(parts, (-.12, 0, .96), (-16, 0, 12)); text("\u03a3", .95, GOLD, (1.28, -.45, .50), (90, 0, -14), deep=.16, bevel=.02)


@scene
def mail():
    stage(eye=(0, -8.4, 2.9), look=(0, 0, .9)); w, h = 2.3, 1.42; page(1.86, 1.5, 5, PEARL, gold=(1,), ink=paint("#4b7fd8"), at=(0, .10, 1.24))
    plate(w, h, ICE, (0, .24, h / 2 + .02), deep=.05, round_=.1); mid = .60
    shape([(-w / 2, 0), (0, mid), (w / 2, 0)], .05, ICE, (0, -.14, .03), bevel=.02); shape([(-w / 2, .02), (-.05, mid - .02), (-w / 2, h)], .04, paint("#2d6be6", .25), (0, -.06, .03), bevel=.02); shape([(w / 2, .02), (.05, mid - .02), (w / 2, h)], .04, paint("#2d6be6", .25), (0, -.06, .03), bevel=.02)
    line([(-w / 2, -.19, .05), (0, -.19, mid + .03), (w / 2, -.19, .05)], .016, GOLD, smooth=False); ball(.17, WARM, (w / 2 - .02, -.12, h + .02))


@scene
def calendar():
    stage(eye=(0, -7.8, 3.5), look=(0, 0, 1.0)); parts = [plate(2.3, 1.95, PEARL, deep=.1, round_=.14), plate(2.3, .42, paint("#2c6ae8", .22), (0, -.035, .765), deep=.09, round_=.12)]
    for c in range(6):
        for r_ in range(4): on = (c, r_) == (3, 1); parts.append(plate(.25, .22, GOLD if on else paint("#3e7ff0", .3) if (c, r_) in ((1, 2), (4, 3), (0, 1), (5, 0)) else paint("#b9cdf0", .4), ((c - 2.5) * .345, -.07 - .05 * on, .36 - r_ * .32), deep=.05 + .06 * on, round_=.05, edge=.012))
    for x in (-.7, -.23, .23, .7): parts.append(ring(.10, .025, GOLD, (x, -.02, .98), (0, 90, 0)))
    group(parts, (0, 0, 1.0), (-14, 0, -14))


@scene
def lists():
    stage(); parts = [plate(1.5, 1.94, ICE, deep=.09, round_=.13), plate(.62, .16, GOLD, (0, -.06, .95), deep=.1, round_=.06)]
    for k in range(5):
        z = .60 - k * .33; done = k < 3; parts.append(plate(.22, .22, GOLD if done else NAVY, (-.50, -.06, z), deep=.06, round_=.05)); parts.append(plate((.78, .6, .7, .5, .66)[k], .07, paint("#8fb0e8") if done else PEARL, (-.24 + (.78, .6, .7, .5, .66)[k] / 2, -.055, z), deep=.03, round_=.03, edge=.008))
        if done: parts.append(line([(-.56, -.105, z + .0), (-.515, -.105, z - .05), (-.43, -.105, z + .06)], .016, NAVY, smooth=False))
    group(parts, (0, 0, 1.0), (-5, 0, 17))


@scene
def reminders():
    stage(eye=(0, -9.5, 2.6), look=(0, 0, 1.06)); parts = [disc(.98, .16, MARBLE, bevel=.03), ring(.98, .075, GOLD, (0, -.03, 0))]
    for k in range(12): a = math.radians(k * 30); big = k % 3 == 0; parts.append(plate(.05 if big else .028, .17 if big else .09, GOLD if big else NAVY, (.78 * math.sin(a), -.1, .78 * math.cos(a)), (0, math.degrees(a), 0), deep=.03, round_=.012, edge=.006))
    parts += [line([(0, -.13, 0), (0, -.13, .60)], .030, NAVY, smooth=False), line([(0, -.15, 0), (.40, -.15, -.18)], .036, NAVY, smooth=False), ball(.075, GOLD, (0, -.15, 0))]
    parts.append(line([(.98 * 1.16 * math.sin(a), -.03, .98 * 1.16 * math.cos(a)) for a in [k * math.radians(114) / 24 for k in range(25)]], .03, WARM)); parts.append(ball(.075, WARM, (1.137 * math.sin(math.radians(114)), -.03, 1.137 * math.cos(math.radians(114)))))
    group(parts, (0, 0, 1.06), (0, 0, 14))


@scene
def kids():
    stage(eye=(0, -7.8, 3.1), look=(0, 0, .74))
    for word, x, y, z, turn, m, ink in (("A", -.86, 0, .44, 14, GLASS, GOLD), ("3", .80, .05, .44, -20, GOLD, NAVY), ("B", -.04, .12, 1.30, 7, ICE, PEARL), ("C", 0, -.28, .44, -4, MARBLE, paint("#2c6ae8"))):
        m = paint("#2e74f2", .2) if m == GLASS else m; group([box((.84, .84, .84), m, bevel=.09), text(word, .66, ink, (0, -.43, 0), deep=.05)], (x, y - .0, z), (0, 0, turn))


@scene
def crossword():
    stage(eye=(0, -7.2, 4.4), look=(0, 0, .5)); cells = [(x - 2, 0, c) for x, c in enumerate("ATHENA")] + [(1, 1, "Z"), (1, -1, "U"), (1, -2, "S")]
    group([group([box((.50, .50, .30), GOLD if (x, z) == (1, 0) else ICE if z == 0 else MARBLE, bevel=.05), text(c, .34, NAVY if (x, z) == (1, 0) or z else PEARL, (0, -.01, .165), (0, 0, 0), deep=.03)], (x * .54, z * .54, 0)) for x, z, c in cells], (-.24, .12, .42), (24, -4, 8), 1.08)


def leaf(me, m): return kit._put(bpy.data.objects.new("leaf", me), m)


def person(at=(0, 0, 0), scale=1, m=ICE, ring_=None):
    """A head and shoulders, like a piece of a board game."""
    parts = [ball(.20, m, (0, 0, .62)), lathe([(0, 0), (.33, 0), (.345, .05), (.31, .16), (.20, .33), (.10, .42), (0, .44)], m)]
    if ring_: parts.append(ring(.36, .022, ring_, (0, 0, .03), (0, 0, 0)))
    return group(parts, at, scale=scale)


def bubble(w, h, m, at, turn=(0, 0, 0), tail=-1, lines=3, ink=PEARL):
    parts = [plate(w, h, m, deep=.16, round_=.2, edge=.04), shape([(tail * w * .34, -h / 2 + .06), (tail * w * .14, -h / 2 + .06), (tail * w * .36, -h / 2 - .24)], .10, m, bevel=.03)]
    for k in range(lines): wide = (w - .44) * (1, .85, .6)[k % 3]; parts.append(plate(wide, .07, ink, (-(w - .44) / 2 + wide / 2, -.10, (lines / 2 - .5 - k) * .2), deep=.04, round_=.035, edge=.01))
    return group(parts, at, turn)


def wave(n, wide, high, at=(0, 0, 0), gold=None, r=.035, seed=3):
    """The bars of a voice."""
    random.seed(seed); out = []
    for k in range(n):
        u = (k - (n - 1) / 2) / ((n - 1) / 2); h = high * (.16 + .84 * random.uniform(.35, 1)) * math.exp(-2.2 * u * u); x = u * wide / 2; out.append(plate(r * 2, max(h, r * 2.1), WARM if gold and gold(u) else LIGHT, (x, 0, 0), deep=r * 2, round_=r, edge=.01))
    return group(out, at)


@scene
def translate():
    stage(); bubble(1.55, .92, ICE, (-.48, .12, 1.42), (0, 0, 10), -1, 2); bubble(1.55, .92, GOLD, (.50, -.20, .62), (0, 0, -8), 1, 2, NAVY)
    for c, s in (((.86, 0, 1.42), 1), ((-.86, -.1, .62), -1)): line([(c[0] + s * .05, c[1], c[2] + s * .26), (c[0] + s * .36, c[1], c[2] + s * .16), (c[0] + s * .44, c[1], c[2] - s * .14)], .03, LIGHT if s > 0 else WARM); rod(.085, (c[0] + s * .44, c[1], c[2] - s * .12), (c[0] + s * .42, c[1], c[2] - s * .32), LIGHT if s > 0 else WARM, r2=.002)


@scene
def family():
    stage(eye=(0, -9.4, 4.2), look=(0, 0, 1.06))
    spots = {"a": (-1.25, .5, 1.42), "b": (-.45, .5, 1.42), "c": (.45, .5, 1.42), "d": (1.25, .5, 1.42), "e": (-.85, .1, .72), "f": (.85, .1, .72), "g": (0, -.35, .04)}
    for k, (x, y, z) in spots.items():
        m = GOLD if k == "g" else ICE if k in "ef" else MARBLE; person((x, y, z + .05), .74 if k != "g" else .95, m); disc(.31 if k != "g" else .42, .05, NAVY if k != "g" else MARBLE, (x, y, z + .02), (0, 0, 0)); ring(.31 if k != "g" else .42, .014, GOLD, (x, y, z + .035), (0, 0, 0))
    for a, b, c in (("a", "b", "e"), ("c", "d", "f"), ("e", "f", "g")):
        A_, B_, C_ = (Vector(spots[i]) for i in (a, b, c)); m = (A_ + B_) / 2; line([A_ + Vector((.3, 0, .02)), B_ - Vector((.3, 0, -.02))], .016, WARM, smooth=False); line([m + Vector((0, 0, .02)), (m.x, m.y - .02, C_.z + .78 * (.95 if c == "g" else .74) + .12)], .016, WARM, smooth=False)


@scene
def words():
    stage(eye=(0, -8.2, 3.2), look=(0, 0, .92)); mid = (0, -.1, .95); ball(.40, GOLD, mid)
    for k, (x, y, z, r_, m) in enumerate(((-1.25, .1, 1.55, .24, ICE), (1.20, .3, 1.60, .25, MARBLE), (-1.35, -.1, .55, .22, MARBLE), (1.35, -.2, .62, .24, ICE), (.28, .5, 1.88, .19, ICE), (-.30, -.6, .24, .20, ICE), (-1.95, .5, 1.08, .13, LIGHT), (1.98, .4, 1.1, .13, LIGHT), (.82, -.6, .20, .12, WARM))):
        ball(r_, m, (x, y, z)); a, b = Vector(mid), Vector((x, y, z)); d = (b - a).normalized(); rod(.016, a + d * .38, b - d * r_ * .96, PEARL)


@scene
def books():
    stage(eye=(0, -7.6, 4.0), look=(0, 0, .62)); cover = []
    for s in (-1, 1):
        n = 20; prof = [(s * k / n * 1.22, .34 * math.sin(math.pi * (k / n) ** .62) * .72 + .10 - .05 * k / n) for k in range(n + 1)]; v = [(x, y, z) for x, z in prof for y in (-.80, .80)]
        for lift, m in ((0, PEARL), (.02, PEARL)):
            me = bpy.data.meshes.new("leaf"); low = [(x, y, .05) for x, _ in prof for y in (-.80, .80)]; vv = [(x, y, z + lift) for x, y, z in v] + low; f = [(2 * k, 2 * k + 2, 2 * k + 3, 2 * k + 1)[::s] for k in range(n)] + [(2 * k, 2 * (n + 1) + 2 * k, 2 * (n + 1) + 2 * k + 2, 2 * k + 2)[::s] for k in range(n)] + [(2 * n, 2 * (n + 1) + 2 * n, 2 * (n + 1) + 2 * n + 1, 2 * n + 1)[::s]]
            me.from_pydata(vv, [], f); me.update(); cover.append(leaf(me, m))
        for r_ in range(7):
            y = .58 - r_ * .19; a, b = (.14, .92 if r_ % 3 != 2 else .66); pts = []
            for q in range(9):
                u = a + (b - a) * q / 8; i = u * n; k = min(n - 1, int(i)); z = prof[k][1] + (prof[k + 1][1] - prof[k][1]) * (i - k); pts.append((s * u * 1.22, y, z + .03))
            cover.append(line(pts, .020, WARM if (s, r_) == (-1, 2) else paint("#4b7fd8")))
        cover.append(box((1.34, 1.76, .05), paint("#1f55d6", .25), (s * .68, 0, .02), bevel=.02))
    cover.append(line([(.03, -.80, .16), (.05, -.98, .10), (.04, -1.16, .02)], .035, GOLD)); group(cover, (0, 0, .42), (16, 0, 0), 1.12); [ball(random.uniform(.012, .03), WARM, (random.uniform(-.8, .8), random.uniform(-.3, .3), 1.05 + random.random() * .95)) for _ in range(26)]


@scene
def wiki():
    """A row of old volumes, and the world on top of them (OWN-THING-1)."""
    stage(eye=(0, -9.9, 3.3), look=(0, 0, 1.12)); skins = ("#1f4fc4", "#8c2f3c", "#1f6f63", "#1f4fc4", "#8c2f3c", "#b06a2c", "#1f4fc4"); x = -1.30
    for k, c in enumerate(skins):
        w, h = (.34, .30, .38, .32, .36, .30, .34)[k], (1.12, 1.04, 1.18, 1.08, 1.14, 1.02, 1.16)[k]; lean = 0 if k < 6 else 13; b = [box((w, .86, h), paint(c, .35, .5), (0, 0, h / 2), bevel=.05), box((w - .09, .84, h - .05), PEARL, (0, .05, h / 2 + .045), bevel=.01)]
        for z, t in ((.13, .035), (.20, .018), (h - .14, .035), (h - .21, .018)): b.append(box((w + .012, .05, t), GOLD, (0, -.42, z), bevel=.008))
        b.append(plate(w * .58, .20, GOLD, (0, -.435, h * .60), deep=.03, round_=.03)); group(b, (x + w / 2 + (.10 if lean else 0), .0, .02), (0, -lean, 0)); x += w + .015
    import numpy as np; from PIL import Image   # A globe for a desk: the seas in one light blue, the land in gold.
    px = np.asarray(Image.open(Path(kit.UI) / "vendor/planets/earth.webp").convert("RGB")).astype(float); land = np.clip((px[..., 0] + px[..., 1] - 1.05 * px[..., 2] - 30) / 30, 0, 1)[..., None]; flat = (47, 126, 232) * (1 - land) + np.array((240, 196, 104)) * land; Image.fromarray(flat.astype("uint8")).save("/tmp/desk-globe.png")
    me = ball(.43, picture("/tmp/desk-globe.png", .3), (-.22, -.02, 1.84)); me.rotation_euler = (.25, .2, -1.4); ring(.52, .022, GOLD, (-.22, -.02, 1.84), (90, 0, 0)); rod(.03, (-.22, -.02, 1.24), (-.22, -.02, 1.36), GOLD); lathe([(.001, 1.16), (.26, 1.16), (.24, 1.20), (.07, 1.25), (.04, 1.30), (.001, 1.30)], GOLD, (-.22, -.02, 0))


@scene
def flash():
    stage(eye=(0, -7.8, 2.9), look=(0, 0, .9)); plate(1.95, 1.3, MARBLE, (-.30, .5, .98), (0, -12, 10), .05, .16); plate(1.95, 1.3, ICE, (-.14, .25, .96), (0, -6, 8), .05, .16)
    group([plate(2.05, 1.36, paint("#1d55dd", .22), deep=.09, round_=.17, edge=.025), text("7 \u00d7 8", .58, PEARL, (0, -.07, .10), deep=.05), plate(.72, .07, WARM, (0, -.065, -.32), deep=.04, round_=.035), line([(x * .94, -.05, z * .60) for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))], .012, GOLD, closed=True, smooth=False)], (.12, -.18, .92), (0, 3, -6))


@scene
def guess():
    stage(eye=(0, -7.9, 4.5), look=(0, 0, .90)); rows = ("....o", ".o.g.", "ggggg"); out = []
    for r_, row in enumerate(rows):
        for c, x in enumerate(row): out.append(ball(.215, {".": NAVY, "o": paint("#2f7bff", .15, 1, .35), "g": GOLD}[x], ((c - 2) * .54, 0, (1 - r_) * .54)))
    out += [plate(2.94, 1.86, paint("#0d2c78", .25, .8), (0, .16, 0), deep=.1, round_=.2, edge=.03), line([(x * 1.38, .09, z * .84) for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))], .012, GOLD, closed=True, smooth=False)]; group(out, (0, 0, .95), (-20, 0, 12))


@scene
def solitaire():
    stage(eye=(0, -7.8, 2.8), look=(0, 0, .92)); red, black = paint("#e0283c", .25, .8, .1), paint("#101a38", .3)
    heart = [(.5 * 16 * math.sin(a) ** 3 / 16, .5 * (13 * math.cos(a) - 5 * math.cos(2 * a) - 2 * math.cos(3 * a) - math.cos(4 * a)) / 16) for a in [k * 2 * math.pi / 60 for k in range(60)]]
    def spade(s): return [(x * s, -z * s + .08 * s) for x, z in heart]
    for k, (word, x, y, turn) in enumerate((("K", -.72, .30, -15), ("Q", -.06, .08, -2), ("A", .62, -.16, 12))):
        m = black if word == "K" else red; parts = [plate(1.14, 1.62, PEARL, deep=.045, round_=.13), text(word, .30, m, (-.38, -.035, .58), deep=.02), text(word, .30, m, (.38, -.035, -.58), (90, 180, 0), deep=.02)]
        size = .78 if word == "A" else .55; parts.append(shape([(a * size, b * size) for a, b in (heart if m == red else spade(1))], .03, m, (0, -.035, 0), bevel=.008)); 
        if m == black: parts.append(shape([(-.10, -.34), (.10, -.34), (.02, -.05), (-.02, -.05)], .03, m, (0, -.035, .05), bevel=.008))
        parts.append(line([(a * .535, -.024, b * .775) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], .008, GOLD, closed=True, smooth=False)); group(parts, (x, y, .98 - abs(turn) * .004), (0, turn, 0))


@scene
def scores():
    stage(eye=(0, -8.9, 3.2), look=(0, 0, 1.02))
    for x, h, m, n in ((-.98, .62, MARBLE, "2"), (0, .98, MARBLE, "1"), (.98, .40, MARBLE, "3")): box((.94, .84, h), m, (x, 0, h / 2), bevel=.035); box((.98, .88, .05), GOLD, (x, 0, h + .01), bevel=.015); text(n, .38 if h > .5 else .28, GOLD, (x, -.44, h / 2 - .02), deep=.05)
    lathe([(0, 0), (.24, 0), (.24, .05), (.09, .10), (.055, .18), (.05, .30), (.13, .38), (.27, .52), (.34, .72), (.36, .92), (.335, .92), (.31, .74), (.24, .56), (.10, .44), (0, .42)], GOLD, (0, 0, 1.03))
    for s in (-1, 1): line([(s * .34, 0, 1.03 + .86), (s * .54, 0, 1.03 + .84), (s * .53, 0, 1.03 + .62), (s * .28, 0, 1.03 + .53)], .030, GOLD)
    ball(.25, ICE, (-.98, 0, .90)); ball(.22, ICE, (.98, 0, .65))


@scene
def wheel():
    stage(eye=(0, -9.5, 2.9), look=(0, 0, 1.16)); colors = ["#1b4fd0", MARBLE, "#0c2a78", GOLD, "#2f7bff", MARBLE, "#0c2a78", "#2f7bff"]; out = []
    for k, m in enumerate(colors):
        a, b = math.radians(k * 45 + 90 - 22.5), math.radians(k * 45 + 90 + 22.5); out.append(shape([(0, 0)] + [(.90 * math.cos(a + (b - a) * q / 14), .90 * math.sin(a + (b - a) * q / 14)) for q in range(15)], .08, m, bevel=.012))
    out += [ring(.93, .06, GOLD), disc(.15, .16, GOLD, (0, -.05, 0)), ball(.085, WARM, (0, -.14, 0))] + [ball(.034, PEARL, (.93 * math.cos(math.radians(k * 22.5)), -.06, .93 * math.sin(math.radians(k * 22.5)))) for k in range(16)]
    group(out, (0, 0, 1.06), (0, 11, 18)); shape([(-.11, 0), (.11, 0), (0, -.26)], .08, WARM, (0, -.14, 2.17), bevel=.02)


@scene
def home():
    stage(eye=(1.2, -9.4, 3.5), look=(0, 0, 1.06)); box((1.7, 1.3, 1.0), MARBLE, (0, 0, .55), bevel=.03); disc(1.55, .05, paint("#12379c", .3), (0, 0, .025), (0, 0, 0)); ring(1.55, .02, GOLD, (0, 0, .05), (0, 0, 0))
    shape([(-1.06, 0), (1.06, 0), (0, .80)], 1.5, ICE, (0, 0, 1.06), bevel=.03); line([(-1.1, -.80, 1.05), (0, -.80, 1.89), (1.1, -.80, 1.05)], .035, GOLD, smooth=False); box((.20, .2, .5), MARBLE, (.55, .25, 1.72), bevel=.02)
    for x in (-.5, .5): plate(.36, .36, WARM, (x, -.66, .68), deep=.04, round_=.05); [rod(.012, a, b, GOLD) for a, b in (((x, -.69, .5), (x, -.69, .86)), ((x - .18, -.69, .68), (x + .18, -.69, .68)))]
    plate(.34, .62, paint("#1f55d6", .3), (0, -.66, .37), deep=.05, round_=.06); ball(.03, GOLD, (.11, -.70, .36))
    for k, r_ in enumerate((.16, .29, .42)): line([(r_ * math.sin(a), -.84, 2.0 + r_ * math.cos(a)) for a in [math.radians(-48 + q * 8) for q in range(13)]], .020, LIGHT)
    ball(.045, LIGHT, (0, -.84, 2.02)); [ball(.11, paint("#1e63ff", .4, .6, .1), (x, y, .13)) for x, y in ((-1.1, -.5), (-1.22, -.15), (1.12, -.45), (1.25, 0))]


@scene
def now():
    stage(eye=(0, -9.3, 2.5), look=(0, 0, 1.06)); ball(.56, WARM, (-.42, .45, 1.38))
    for k in range(12): a = math.radians(k * 30); rod(.030, (-.42 + .72 * math.cos(a), .45, 1.38 + .72 * math.sin(a)), (-.42 + .90 * math.cos(a), .45, 1.38 + .90 * math.sin(a)), GOLD)
    m = paint("#dcecff", .55, .2, .12); [ball(r_, m, (x, -.1, z)) for x, z, r_ in ((-.72, .72, .34), (-.28, .92, .46), (.24, .78, .38), (-.10, .58, .34), (.52, .62, .24))]
    group([plate(1.25, .84, ICE, deep=.08, round_=.12), line([(-.45, -.07, -.18), (-.18, -.07, .02), (.02, -.07, -.08), (.24, -.07, .18), (.45, -.07, .24)], .026, GOLD, smooth=False), ball(.06, WARM, (.45, -.07, .24))], (.98, -.55, .50), (0, 0, -12))


@scene
def sports():
    stage(); o = "#e2702c"; group([ball(.78, paint(o, .5, .2, .06)), ring(.785, .018, NAVY, turn=(0, 0, 0)), ring(.785, .018, NAVY, turn=(0, 90, 0)), line([(.786 * math.sin(a) * math.cos(.62 + .5 * math.cos(a) ** 2), -.786 * math.sin(a) * math.sin(.62 + .5 * math.cos(a) ** 2), .786 * math.cos(a)) for a in [k * math.pi / 30 for k in range(31)]], .018, NAVY), line([(-.786 * math.sin(a) * math.cos(.62 + .5 * math.cos(a) ** 2), -.786 * math.sin(a) * math.sin(.62 + .5 * math.cos(a) ** 2), .786 * math.cos(a)) for a in [k * math.pi / 30 for k in range(31)]], .018, NAVY)], (.28, -.1, .80), (12, 24, 20))
    for k in range(11): u = k / 11; ball(.022 + .032 * u, WARM, (-1.75 + 1.35 * u, .2 - .1 * u, .25 + 2.75 * u - 1.35 * u * u - .15 * u))
    lathe([(0, 0), (.24, 0), (.24, .05), (.09, .10), (.055, .18), (.05, .30), (.13, .38), (.27, .52), (.34, .72), (.36, .92), (.335, .92), (.31, .74), (.24, .56), (.10, .44), (0, .42)], GOLD, (1.42, .55, 0)); [line([(1.42 + s * .34, .55, .86), (1.42 + s * .54, .55, .84), (1.42 + s * .53, .55, .62), (1.42 + s * .28, .55, .53)], .030, GOLD) for s in (-1, 1)]


@scene
def markets():
    stage(eye=(.6, -8.2, 2.6), look=(0, 0, .90)); box((2.9, .9, .10), MARBLE, (0, 0, .05), bevel=.02); ys = [.42, .34, .58, .50, .74, .92, .84, 1.12, 1.30, 1.62]
    for k, h in enumerate(ys):
        x = -1.22 + k * .271; up = k == 0 or h > ys[k - 1]; box((.155, .155, .30), LIGHT if False else (paint("#2f86ff", .15, 1, .35) if up else paint("#0c2f8f", .2, 1, .05)), (x, 0, h), bevel=.02); rod(.012, (x, 0, h - .27), (x, 0, h + .27), PEARL)
    line([(-1.22 + k * .271, -.20, h * .86 - .10) for k, h in enumerate(ys)], .030, GOLD); ball(.075, WARM, (-1.22 + 9 * .271, -.20, 1.62 * .86 - .10)); [rod(.006, (-1.42, .35, z), (1.42, .35, z), LIGHT) for z in (.45, .9, 1.35, 1.8)]


@scene
def bills():
    stage(eye=(.8, -8.2, 2.9), look=(0, 0, .86)); box((2.9, .9, .08), MARBLE, (0, 0, .04), bevel=.02)
    for k, h in enumerate((.55, .82, .68, 1.28, .92, .74, .60)): x = (k - 3) * .385; on = k == 3; n = round(h / .075); [disc(.155, .062, GOLD if on else ICE, (x + random.uniform(-.008, .008), random.uniform(-.01, .01), .08 + .075 * (q + .5)), (0, 0, 0), bevel=.016) for q in range(n)]
    tick(.24, (0, -.02, 1.62))


@scene
def habits():
    stage(eye=(0, -8.2, 2.8), look=(0, 0, .90)); pts = [(-1.45, .1, .36), (-.98, .15, .66), (-.55, .1, .50), (-.08, .05, .88), (.42, 0, .74), (.86, -.05, 1.10)]; line(pts + [(1.35, -.15, 1.42)], .020, LIGHT)
    for k, p_ in enumerate(pts): tick(.20 + k * .008, p_, face=ICE, mark=PEARL); rod(.012, (p_[0], p_[1], 0), (p_[0], p_[1], p_[2] - .22), PEARL); disc(.10, .03, MARBLE, (p_[0], p_[1], .015), (0, 0, 0))
    tick(.40, (1.35, -.15, 1.45)); rod(.018, (1.35, -.15, 0), (1.35, -.15, 1.03), GOLD); disc(.17, .04, MARBLE, (1.35, -.15, .02), (0, 0, 0))


@scene
def track():
    stage(eye=(0, -8.2, 2.8), look=(0, 0, .9)); page(1.2, 1.6, 6, at=(-.95, .4, .88), turn=(0, -7, 16)); parts = [plate(1.75, 1.5, NAVY, deep=.09, round_=.13, edge=.025), line([(x * .83, -.05, z * .70) for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))], .010, GOLD, closed=True, smooth=False)]
    for k, h in enumerate((.35, .55, .46, .78, .66, 1.08)): parts.append(box((.17, .17, h), GOLD if k == 5 else ICE, (-.62 + k * .248, -.13, -.56 + h / 2), bevel=.03))
    group(parts, (.45, -.1, .84), (0, 0, -10))


@scene
def invoice():
    stage(); page(at=(-.72, .5, .96), turn=(0, -9, 14)); page(1.45, 1.9, 5, PEARL, ink=paint("#5b86cf"), top=.42, head=[plate(1.15, .24, paint("#1f55d6", .25), (0, -.045, .70), deep=.05, round_=.05), plate(.52, .17, GOLD, (.32, -.045, -.76), deep=.05, round_=.05)], short=(.5, 1, 1, 1, .6), at=(.15, 0, 1.04)); tick(.27, (1.02, -.28, .36))
    for k in range(4): disc(.17, .05, GOLD, (-1.22 + .015 * (k % 2), -.55, .03 + .056 * k), (0, 0, 0), bevel=.014)
    disc(.17, .05, GOLD, (-.88, -.72, .19), (72, 0, 24), bevel=.014)


@scene
def resume():
    """A clipboard in leather, and somebody's page on it (OWN-THING-1)."""
    stage(eye=(0, -9.0, 2.8), look=(0, 0, 1.02)); hide, ink = paint("#8a4f2b", .45, .4), paint("#5b86cf"); face = [plate(.50, .56, paint("#1f5be0", .25), (-.44, -.05, .52), deep=.05, round_=.08), ball(.115, PEARL, (-.44, -.10, .59), (1, .5, 1)), ball(.19, PEARL, (-.44, -.085, .33), (1, .3, .52))]
    head = face + [plate(.70, .10, GOLD, (.26, -.05, .66), deep=.04, round_=.04), plate(.52, .055, ink, (.17, -.045, .50), deep=.03, round_=.025), plate(.62, .055, ink, (.22, -.045, .38), deep=.03, round_=.025)]
    parts = [plate(1.74, 2.08, hide, (0, .05, -.02), deep=.09, round_=.12, edge=.03), page(1.48, 1.78, 5, PEARL, ink=ink, top=.72, head=head, gold=(2,), short=(1, .85, .45, .95, .7), at=(0, -.03, -.08)), box((.74, .13, .17), GOLD, (0, -.10, .92), bevel=.05), line([(-.20, -.10, .98), (-.15, -.10, 1.15), (.15, -.10, 1.15), (.20, -.10, .98)], .035, GOLD)]
    group(parts, (-.18, .05, 1.08), (-9, 0, 10), .95); tick(.27, (.98, -.42, .36))


@scene
def password():
    stage(eye=(0, -8.0, 2.7), look=(0, 0, .86)); box((1.25, .46, 1.0), ICE, (0, .1, .56), bevel=.13); line([(-.38, .1, 1.02), (-.38, .1, 1.36), (-.27, .1, 1.62), (0, .1, 1.74), (.27, .1, 1.62), (.38, .1, 1.36), (.38, .1, 1.02)], .085, GOLD)
    disc(.15, .05, GOLD, (0, -.14, .66)); disc(.06, .05, NAVY, (0, -.165, .68)); plate(.055, .20, NAVY, (0, -.165, .58), deep=.05, round_=.01)
    k = [ring(.20, .05, GOLD, (-.52, 0, 0)), rod(.042, (-.32, 0, 0), (.58, 0, 0), GOLD), box((.06, .05, .20), GOLD, (.52, 0, -.12), bevel=.01), box((.06, .05, .15), GOLD, (.38, 0, -.10), bevel=.01)]; group(k, (.92, -.62, .30), (0, 22, 14))
    for q in range(4): ball(.085, LIGHT if q < 3 else NAVY, (-1.50 + q * .235, -.55, .10))


@scene
def qr():
    from PIL import Image
    stage(eye=(0, -8.0, 2.9), look=(0, 0, .92)); n = 15; out = [plate(1.9, 1.9, PEARL, deep=.07, round_=.15)]; random.seed(11); st = 1.62 / n
    def find(x, y): return any(ax <= x < ax + 5 and ay <= y < ay + 5 for ax, ay in ((0, 0), (n - 5, 0), (0, n - 5)))
    for x in range(n):
        for y in range(n):
            if not find(x, y) and random.random() < .47: out.append(box((st * .92, .05, st * .92), paint("#0d2f93", .25, .8), ((x - 7) * st, -.055, (7 - y) * st), bevel=.012))
    for ax, ay in ((0, 0), (n - 5, 0), (0, n - 5)):
        cx, cz = (ax + 2 - 7) * st, (7 - ay - 2) * st; out += [plate(st * 5, st * 5, GOLD, (cx, -.05, cz), deep=.05, round_=.09), plate(st * 3.4, st * 3.4, PEARL, (cx, -.075, cz), deep=.05, round_=.05), plate(st * 2, st * 2, GOLD, (cx, -.10, cz), deep=.05, round_=.04)]
    group(out, (-.30, .15, .98), (0, 0, 15)); group([plate(.86, 1.62, NAVY, deep=.11, round_=.15, edge=.03), plate(.76, 1.50, paint("#1d55dd", .2, .8, .12), (0, -.05, 0), deep=.03, round_=.11), tick(.22, (0, -.10, 0))], (1.10, -.45, .82), (-4, 5, -16))


def photo(name, w, h, edge=.06, glow=.25):
    """A print with a white border."""
    return [plate(w, h, PEARL, deep=.05, round_=.05), plate(w - 2 * edge, h - 2 * edge, picture(PRINTS / f"{name}.png", glow), (0, -.032, 0), deep=.02, round_=.03)]


def bare(name, w, h, round_=.05, glow=.2): return [plate(w, h, PEARL, deep=.045, round_=round_), plate(w - .004, h - .004, picture(PRINTS / f"{name}.png", glow), (0, -.026, 0), deep=.012, round_=round_, edge=.004)]


def frame(x, z, w, h, y=-.28, m=GOLD):
    for sx in (-1, 1):
        for sz in (-1, 1): a, b = x + sx * w / 2, z + sz * h / 2; line([(a, y, b - sz * .26), (a, y, b), (a - sx * .26, y, b)], .026, m, smooth=False)


def film(names, at, turn=(0, 0, 0)):
    """A strip of film that swings through the air."""
    n, w = len(names), .98; out = []
    for k, name in enumerate(names):
        x = (k - (n - 1) / 2) * w; out += [plate(w + .02, .98, NAVY, (x, 0, 0), deep=.035, round_=.01, edge=.005), plate(.86, .64, picture(PRINTS / f"{name}.png", .4), (x, -.025, 0), deep=.015, round_=.05)]
        for q in range(6): out += [plate(.085, .085, PEARL, (x - w / 2 + (q + .5) * w / 6, -.022, z), deep=.01, round_=.02, edge=.003) for z in (-.41, .41)]
    return group(out, at, turn)


@scene
def photos():
    stage(); group(photo("photo-winter", 1.45, 1.12), (-.98, .5, .80), (0, -7, 20)); group(photo("photo-fireworks", 1.45, 1.12), (.98, .55, .80), (0, 7, -20)); group(photo("photo-sea", 1.95, 1.46, .07), (0, -.15, .92), (-3, 0, 0)); frame(0, .92, 2.2, 1.68)


@scene
def cards():
    stage(); w, h = 1.15, 1.49; group(bare("card-hearts", w, h), (-.84, .30, .84), (0, -13, 12)); group(bare("card-winter", w, h), (.84, .34, .84), (0, 13, -12)); group(bare("card-cake", w * 1.14, h * 1.14), (0, -.10, .90))
    [ball(.045, WARM if k % 2 else GOLD, (random.uniform(-1.7, 1.7), random.uniform(-.9, -.4), .045)) for k in range(9)]


@scene
def wallcal():
    stage()
    for name, x, y, turn, lean, k in (("month-0", -.96, .45, 16, -7, .9), ("month-9", .96, .45, -16, 7, .9), ("month-3", 0, -.1, 0, 0, 1.06)): w = 1.34; h = w * 932 / 720; group(bare(name, w, h, .03, .02) + [ring(.055, .014, GOLD, (q * .16 - .56, -.01, h / 2 + .005), (0, 90, 0)) for q in range(8)], (x, y, h / 2 * k + .04), (0, lean, turn), k)


@scene
def poster():
    stage()
    for name, x, y, turn, lean, k in (("poster-party", -.90, .40, 16, -8, .95), ("poster-help", .90, .44, -16, 8, .95), ("poster-sale", 0, -.10, 0, 0, 1.1)): w = 1.30; h = w * 828 / 640; group(bare(name, w, h, .03) + [ball(.05, GOLD, (0, -.05, h / 2 - .09))], (x, y, h / 2 * k + .05), (0, lean, turn), k)


@scene
def collage():
    stage(); group([plate(2.62, 1.80, MARBLE, (0, .05, 0), deep=.09, round_=.06, edge=.02), *bare("collage", 2.5, 1.667, .05), line([(x * 1.29, -.03, z * .88) for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))], .018, GOLD, closed=True, smooth=False)], (0, 0, .98), (-4, -2, 10))


@scene
def jigsaw():
    stage(eye=(0, -7.9, 3.0), look=(0, 0, .96)); cols, rows, w, h = 4, 3, .62, .60; random.seed(4)
    side = {(c, r_, d): random.choice((-1, 1)) for c in range(cols + 1) for r_ in range(rows + 1) for d in "vh"}
    knob = [(0, 0), (.36, 0), (.40, .035), (.36, .10), (.37, .17), (.43, .215), (.5, .228), (.57, .215), (.63, .17), (.64, .10), (.60, .035), (.64, 0), (1, 0)]
    def edge(a, b, k):
        ax, az = a; dx, dz = b[0] - a[0], b[1] - a[1]; return [(ax + dx * u - dz * v * k, az + dz * u + dx * v * k) for u, v in (knob[:-1] if k else [(0, 0)])]
    sea = picture(PRINTS / "photo-sea.png", .35); away = {(3, 2): (.30, .24, -18), (3, 0): (.42, -.10, 22), (0, 0): (-.50, -.10, -24)}; out = []
    for c in range(cols):
        for r_ in range(rows):
            x0, z0 = (c - cols / 2) * w, (r_ - rows / 2) * h; A_, B_, C_, D_ = (x0, z0), (x0 + w, z0), (x0 + w, z0 + h), (x0, z0 + h)
            pts = edge(A_, B_, side[c, r_, "h"] if r_ else 0) + edge(B_, C_, -side[c + 1, r_, "v"] if c < cols - 1 else 0) + edge(C_, D_, -side[c, r_ + 1, "h"] if r_ < rows - 1 else 0) + edge(D_, A_, side[c, r_, "v"] if c else 0)
            o = printed(shape(pts, .09, sea, bevel=.012), cols * w, rows * h); mx, mz = x0 + w / 2, z0 + h / 2; dx, dz, t_ = away.get((c, r_), (0, 0, 0)); e = group([group([o], (-mx, 0, -mz))], (mx + dx, -.16 if t_ else 0, mz + dz), (0, t_, 0)); out.append(e)
    group(out, (0, 0, .98), (-8, 0, 8), .88)


@scene
def movie():
    stage(); film(["photo-sea", "photo-balloons", "photo-winter", "photo-flowers"], (0, .25, 1.18), (0, -5, 7)); disc(.44, .12, GOLD, (0, -.35, .92), bevel=.03); shape([(-.13, -.20), (-.13, .20), (.22, 0)], .06, PEARL, (0, -.44, .92), bevel=.025); wave(30, 2.6, .42, (0, -.5, .28), gold=lambda u: abs(u) < .25, r=.022)


def mic(at, scale=1, turn=(0, 0, 0)):
    p = [rod(.20, (0, 0, .95), (0, 0, 1.28), NAVY), ball(.20, GOLD, (0, 0, 1.28)), ball(.20, NAVY, (0, 0, .95)), ring(.205, .025, GOLD, (0, 0, 1.10), (0, 0, 0))] + [ring(.20 * math.cos(math.radians(a)) + .004, .010, NAVY, (0, 0, 1.28 + .20 * math.sin(math.radians(a))), (0, 0, 0)) for a in (12, 28, 44, 60)] + [line([(.20 * math.cos(b) * math.sin(a) * 1.01, .20 * math.sin(b) * math.sin(a) * 1.01, 1.28 + .202 * math.cos(a)) for a in [q * math.pi / 2 / 8 for q in range(9)]], .008, NAVY) for b in [k * math.pi / 6 for k in range(12)]]
    p += [line([(.33 * math.cos(a), 0, 1.0 + .33 * math.sin(a)) for a in [math.radians(180 + 18 * q) for q in range(11)]], .028, GOLD), rod(.030, (0, 0, .67), (0, 0, .12), GOLD), lathe([(0, 0), (.36, 0), (.36, .05), (.28, .09), (.06, .12), (0, .13)], MARBLE)]; return group(p, at, turn, scale)


@scene
def recorder():
    stage(); wave(36, 3.5, 1.35, (0, .35, .95), gold=lambda u: u > .05, r=.030); mic((0, -.15, 0), 1.22)


@scene
def dictate():
    stage(); page(1.6, 1.8, 6, gold=(4,), at=(-.42, .2, 1.0), turn=(0, 0, 10)); mic((.92, -.30, 0), 1.05); wave(9, .7, .34, (-.45, -.35, .26), r=.022)


@scene
def meeting():
    stage(); wave(30, 3.0, .95, (0, .5, 1.42), gold=lambda u: u > 0, r=.030); bubble(1.3, .70, ICE, (-.72, -.05, .66), (0, 0, 10), -1, 2); bubble(1.3, .70, GOLD, (.74, -.25, .58), (0, 0, -10), 1, 2, NAVY)


def screen(w, h, inside, at, turn=(0, 0, 0), stand=True, bar=False):
    """A monitor. `inside` stands on its glass."""
    p = [plate(w, h, NAVY, deep=.09, round_=.11, edge=.03), plate(w - .10, h - .10, paint("#0f3bb0", .2, .8, .10), (0, -.04, 0), deep=.03, round_=.08), *inside]
    if bar: p += [plate(w - .10, .15, paint("#0b2566", .25, .8), (0, -.055, h / 2 - .125), deep=.03, round_=.05)] + [ball(.028, c, (-w / 2 + .16 + k * .09, -.08, h / 2 - .125), (1, .4, 1)) for k, c in enumerate((WARM, LIGHT, PEARL))]
    if stand: p += [box((.14, .08, .34), GOLD, (0, .06, -h / 2 - .12), bevel=.02), disc(.38, .05, MARBLE, (0, .03, -h / 2 - .28), (0, 0, 0))]
    return group(p, at, turn)


def tile(w, h, at, m=ICE, ink=PEARL, rows=2): return [plate(w, h, m, at, deep=.05, round_=.06)] + [plate((w - .14) * (1, .6)[k % 2], .035, ink, (at[0] - (w - .14) * (0, .2)[k % 2], at[1] - .035, at[2] - h * .12 - k * .09), deep=.02, round_=.015, edge=.005) for k in range(rows)]


def pointer(at, scale=1, m=PEARL): return group([shape([(0, 0), (0, -.58), (.135, -.45), (.225, -.66), (.315, -.62), (.225, -.415), (.41, -.40)], .07, m, bevel=.02)], at, (0, 0, -6), scale)


@scene
def pc():
    stage(); icons = [x for k in range(6) for x in tile(.30, .27, (-.78 + (k % 3) * .38, -.08, .18 - (k // 3) * .36), GOLD if k == 4 else ICE, rows=0)]
    screen(2.35, 1.5, icons + [plate(.86, .86, PEARL, (.62, -.14, .02), deep=.05, round_=.07), *[plate((.6, .5, .62, .4)[k], .05, GOLD if k == 1 else paint("#4b7fd8"), (.62 - .31 + (.6, .5, .62, .4)[k] / 2, -.175, .27 - k * .15), deep=.02, round_=.02, edge=.006) for k in range(4)]], (0, .1, 1.14), (0, 0, 8)); pointer((.20, -.55, .82), .9, GOLD)


@scene
def sites():
    stage(); cards_ = [x for k in range(6) for x in tile(.60, .44, (-.68 + (k % 3) * .68, -.09 - .06 * (k == 1), .18 - (k // 3) * .54), GOLD if k == 1 else ICE, NAVY if k == 1 else PEARL)]; screen(2.35, 1.56, cards_, (0, .1, .98), (0, 0, -10), stand=False, bar=True); pointer((.16, -.48, 1.10), .95)


@scene
def watch():
    stage(); screen(1.9, 1.5, [plate((1.5, 1.2, 1.4, 1.0, 1.3)[k] * .8, .06, GOLD if k == 2 else PEARL, (-.72 + (1.5, 1.2, 1.4, 1.0, 1.3)[k] * .4, -.07, .34 - k * .21), deep=.02, round_=.03, edge=.008) for k in range(5)], (-.52, .3, .98), (0, 0, 12), stand=False, bar=True)
    eye_ = [(.80 * math.cos(a), .43 * math.sin(a) * abs(math.sin(a)) ** .35) for a in [k * 2 * math.pi / 64 for k in range(64)]]; group([shape(eye_, .10, PEARL, bevel=.03), line([(x * 1.03, -.05, z * 1.04) for x, z in eye_], .035, GOLD, closed=True), ball(.37, ICE, (0, -.02, 0), (1, .55, 1)), ring(.25, .03, WARM, (0, -.19, 0)), ball(.16, NAVY, (0, -.14, 0), (1, .7, 1)), ball(.04, PEARL, (-.07, -.26, .08))], (.72, -.35, .80), (0, 0, -12), 1.02)


@scene
def near():
    stage(); screen(1.75, 1.15, [x for k in range(6) for x in tile(.40, .32, (-.50 + (k % 3) * .50, -.08, .22 - (k // 3) * .44), GOLD if k == 4 else ICE, rows=0)], (.92, .25, .98), (0, 0, -14)); group([plate(.74, 1.40, NAVY, deep=.10, round_=.14, edge=.03), plate(.64, 1.28, paint("#0f3bb0", .2, .8, .10), (0, -.05, 0), deep=.03, round_=.10)] + [x for k in range(6) for x in tile(.24, .24, (-.14 + (k % 2) * .28, -.085, .34 - (k // 2) * .32), GOLD if k == 1 else ICE, rows=0)], (-1.35, -.1, .74), (-4, 0, 16))
    for name, x, y, z, turn, k in (("photo-winter", -.72, -.30, 1.42, 16, .62), ("photo-sea", -.06, -.35, 1.66, 2, .78), ("photo-flowers", .66, -.20, 1.34, -12, .66)): group(photo(name, 1.0, .78, .05, .35), (x, y, z), (0, turn * .5, -turn * .4), k)
    line([(-1.25, -.05, 1.0), (-.75, -.05, 1.42), (0, -.05, 1.66), (.70, -.05, 1.32), (.95, .05, 1.05)], .016, WARM)


@scene
def jobs():
    stage(); page(1.25, 1.66, 6, gold=(2,), at=(.95, 0, .92), turn=(0, 0, -10))
    def gear(r, teeth, m, at, turn=0):
        o = []; n = teeth * 4
        for k in range(n): a = (k + .5) * 2 * math.pi / n; q = r * (1.16 if k % 4 in (1, 2) else .94); o.append((q * math.cos(a), q * math.sin(a)))
        hole = [(r * .36 * math.cos(-a), r * .36 * math.sin(-a)) for a in [k * 2 * math.pi / 40 for k in range(40)]]; return group([shape(o, .16, m, bevel=.025, holes=(hole,)), ring(r * .40, .03, WARM if m == GOLD else LIGHT, (0, -.10, 0)), ring(r * .70, .012, PEARL, (0, -.11, 0))], at, (0, turn, 0))
    gear(.52, 12, GOLD, (-.72, 0, 1.22)); gear(.36, 9, ICE, (-1.52, .05, .72), 12); gear(.34, 9, MARBLE, (-.42, -.1, .42), 6); [ball(.035, WARM, (.02 + k * .09, -.25, 1.08 + .05 * math.sin(k))) for k in range(4)]


@scene
def anywhere():
    stage(eye=(0, -7.0, 4.4), look=(0, 0, .58)); group([plate(2.5, .62, PEARL, deep=.10, round_=.28, edge=.03), ball(.17, paint("#1e63ff", .12, 1, .5), (-.98, -.10, 0)), ring(.19, .02, LIGHT, (-.98, -.10, 0)), plate(1.1, .075, paint("#4b7fd8"), (-.12, -.07, 0), deep=.03, round_=.035), plate(.42, .34, GOLD, (.94, -.07, 0), deep=.05, round_=.16)], (0, .45, 1.14), (-22, 0, 0), 1.1)
    def key(x, w, m, mark, ink): return [group([box((w, .62, .34), m, bevel=.10), box((w - .12, .50, .05), m, (0, .0, .17), bevel=.025), *mark(ink)], (x, -.35, .22), (0, 0, 0))]
    a = lambda ink: [line([(-.17, -.10, .205), (-.06, -.10, .205), (.06, .11, .205), (.18, .11, .205)], .020, ink, smooth=False), line([(.06, -.10, .205), (.18, -.10, .205)], .020, ink, smooth=False)]; b = lambda ink: [line([(-.13, 0, .205), (0, .14, .205), (.13, 0, .205), (.06, 0, .205), (.06, -.13, .205), (-.06, -.13, .205), (-.06, 0, .205)], .018, ink, closed=True, smooth=False)]; c = lambda ink: [line([(-.36, .05, .205), (-.36, -.07, .205), (.36, -.07, .205), (.36, .05, .205)], .020, ink, smooth=False)]
    key(-1.25, .74, ICE, a, PEARL); key(-.44, .74, MARBLE, b, NAVY); key(.74, 1.46, GOLD, c, NAVY)


@scene
def prompter():
    stage(); screen(2.45, 1.5, [plate((1.5, 1.75, 1.9, 1.7, 1.3)[k], .11 if k != 2 else .17, GOLD if k == 2 else paint("#3c6fd6") if k in (0, 4) else PEARL, (.06, -.08, .52 - k * .26), deep=.03 if k != 2 else .07, round_=.05) for k in range(5)] + [shape([(-1.06, -.10), (-1.06, .10), (-.92, 0)], .06, WARM, (0, -.10, 0), bevel=.015)], (0, .1, 1.14), (0, 0, -8))


@scene
def workshop():
    stage(); screen(2.0, 1.5, [plate(1.5, .24, PEARL, (0, -.07, .32), deep=.04, round_=.06)] + [plate(.33, .22, GOLD if k == 1 else ICE, (-.585 + k * .39, -.075, -.02), deep=.06, round_=.06) for k in range(4)] + [plate(1.5, .30, paint("#0b2566", .25, .8), (0, -.07, -.40), deep=.04, round_=.07), plate(.62, .10, WARM, (-.36, -.10, -.40), deep=.03, round_=.045)], (-.30, .15, .98), (0, 0, 10), stand=False, bar=True)
    w = [rod(.075, (0, 0, 0), (0, 0, 1.15), GOLD), shape([(.27 * math.cos(a), .27 * math.sin(a)) for a in [math.radians(118 + k * 304 / 30) for k in range(31)]] + [(.10, .10), (-.10, .10)][::1], .12, GOLD, (0, 0, 1.34), bevel=.025), ring(.13, .055, GOLD, (0, 0, -.08))]; group(w, (1.28, -.35, .30), (0, -24, 0), .98)
    n = 6; group([shape([(.17 * math.cos(k * math.pi / 3), .17 * math.sin(k * math.pi / 3)) for k in range(n)], .11, ICE, bevel=.02, holes=([(.08 * math.cos(-a), .08 * math.sin(-a)) for a in [k * math.pi / 12 for k in range(24)]],))], (.72, -.72, .18), (20, 0, 12))


@scene
def studio():
    stage(); pie = []; 
    for k, (a, b, m) in enumerate(((90, 210, GOLD), (210, 330, ICE), (330, 450, MARBLE))): pie.append(shape([(0, 0)] + [(.34 * math.cos(math.radians(a + (b - a) * q / 20)), .34 * math.sin(math.radians(a + (b - a) * q / 20))) for q in range(21)], .09, m, (-.68 + .03 * math.cos(math.radians((a + b) / 2)), -.10, -.10 + .03 * math.sin(math.radians((a + b) / 2))), bevel=.012))
    bars = [box((.16, .12, h), GOLD if k == 3 else ICE, (.16 + k * .24, -.12, -.46 + h / 2), bevel=.025) for k, h in enumerate((.30, .44, .38, .68))]
    screen(2.5, 1.52, [plate(1.2, .12, PEARL, (-.46, -.07, .50), deep=.04, round_=.05), plate(.7, .06, WARM, (-.71, -.07, .33), deep=.03, round_=.03), *pie, *bars], (0, .15, 1.12), (0, 0, 8)); pen((1.30, -.55, .22), (8, 32, 0), .9)


@scene
def programs():
    stage(eye=(0, -7.9, 3.0), look=(0, 0, .86)); o = [(1.0 * math.cos(a) * (1 + .08 * math.sin(2 * a)), .74 * math.sin(a) * (1 - .10 * math.cos(a))) for a in [k * 2 * math.pi / 72 for k in range(72)]]; hole = [(.16 * math.cos(-a) + .42, .13 * math.sin(-a) - .30) for a in [k * 2 * math.pi / 40 for k in range(40)]]
    blobs = [ball(.155, paint(c, .12, 1, .12), (x, -.08, z), (1, .42, 1)) for c, x, z in (("#f0b13c", -.66, .06), ("#e2483c", -.42, .40), ("#ff7fb0", -.02, .52), ("#3fa0ff", .40, .42), ("#39c98a", .68, .10), ("#f2f6ff", -.50, -.32))]; group([shape(o, .10, MARBLE, bevel=.03, holes=(hole,)), line([(x * 1.015, 0, z * 1.015) for x, z in o], .022, GOLD, closed=True), *blobs], (-.22, .1, .96), (-10, -6, 8), 1.06)
    group([rod(.05, (0, 0, .55), (0, 0, 1.75), paint("#1f55d6", .2, 1), r2=.032), rod(.062, (0, 0, .34), (0, 0, .58), GOLD, r2=.054), lathe([(0, 0), (.02, .02), (.065, .14), (.075, .24), (.06, .36)], paint("#ff8a2e", .4, .4, .15))], (.62, -.50, .42), (6, 32, 0), 1.0); line([(-.15, -.62, .05), (.10, -.70, .05), (.34, -.56, .05), (.60, -.56, .10)], .045, paint("#ff8a2e", .2, 1, .2), taper=[.2, 1, 1, .6])


@scene
def beats():
    stage(eye=(0, -7.2, 4.4), look=(0, 0, .66)); rows = ("x..x..x.", ".o...o..", "..gg..g.", "x.o.x.oo"); out = [plate(2.9, 1.72, NAVY, (0, .07, 0), deep=.14, round_=.14, edge=.035), line([(x * 1.37, -.005, z * .79) for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))], .010, GOLD, closed=True, smooth=False)]
    for r_, row in enumerate(rows):
        for c, x in enumerate(row): out.append(plate(.27, .27, {".": paint("#12358f", .3, .8), "x": LIGHT, "o": WARM, "g": GOLD}[x], ((c - 3.5) * .325, -.05, (1.5 - r_) * .355), deep=.10, round_=.06, edge=.02))
    group(out, (0, 0, .56), (-52, 0, 0), .96); wave(34, 2.8, .50, (0, .5, 1.36), r=.022)


@scene
def practice():
    stage(eye=(0, -8.8, 3.4), look=(0, 0, 1.0)); group([disc(.95, .05, paint("#070d22", .18, 1), bevel=.012), *[ring(r_, .006, paint("#20386e", .2), (0, -.027, 0)) for r_ in (.50, .58, .66, .74, .82, .89)], disc(.32, .06, GOLD, (0, -.01, 0)), disc(.06, .08, NAVY, (0, -.01, 0))], (-.30, .2, 1.0), (-8, 0, 12)); a = [math.radians(205 - k * 7) for k in range(22)]
    line([(-.30 + 1.12 * math.cos(q), .08, 1.0 + 1.12 * math.sin(q)) for q in a], .035, WARM); q = a[-1]; rod(.10, (-.30 + 1.12 * math.cos(q), .08, 1.0 + 1.12 * math.sin(q)), (-.30 + 1.12 * math.cos(q - .2), .08, 1.0 + 1.12 * math.sin(q - .2)), WARM, r2=.002)
    wave(18, 1.7, .9, (.95, -.5, .50), gold=lambda u: abs(u) < .32, r=.030)


def note(at, m=GOLD, two=False, scale=1, turn=0):
    p = [group([ball(.15, m, scale=(1.15, .7, .82))], (x, 0, 0), (0, 22, 0)) for x in ((0, .62) if two else (0,))] + [rod(.026, (x + .14, 0, .03), (x + .14, 0, .82 + .08 * bool(x)), m) for x in ((0, .62) if two else (0,))]
    p.append(shape([(.12, .70), (.785, .78), (.785, .92), (.12, .84)], .05, m, bevel=.012) if two else line([(.14, 0, .80), (.24, 0, .62), (.36, 0, .52), (.34, 0, .30)], .035, m, taper=[1, 1, .7, .1])); return group(p, at, (0, turn, 0), scale)


@scene
def songbook():
    stage(eye=(0, -8.0, 2.9), look=(0, 0, .92))
    for k in range(5): line([(x, .10 * math.sin(x * 1.4), .52 + k * .20 + .22 * math.sin(x * 1.25 + .4)) for x in [-2.1 + q * .21 for q in range(21)]], .013, LIGHT)
    f = lambda x, k: (x, .10 * math.sin(x * 1.4) - .06, .52 + k * .20 + .22 * math.sin(x * 1.25 + .4)); note(f(-1.55, 1), PEARL, scale=.92); note(f(-.85, 2), ICE, True, .92, 2); note(f(.25, 1), GOLD, False, 1.12); note(f(1.0, 2), PEARL, True, .9, 4)


@scene
def tuner():
    stage(); out = []
    for k in range(-10, 11): a = math.radians(k * 7.2); big = k % 5 == 0; r0, r1 = 1.18, 1.18 + (.20 if big else .11); out.append(rod(.020 if big else .012, (r0 * math.sin(a), 0, r0 * math.cos(a)), (r1 * math.sin(a), 0, r1 * math.cos(a)), WARM if k == 0 else GOLD if big else PEARL))
    out += [line([(1.10 * math.sin(a), 0, 1.10 * math.cos(a)) for a in [math.radians(-74 + k * 7.4) for k in range(21)]], .020, LIGHT), rod(.030, (0, -.10, 0), (0, -.10, 1.12), WARM, r2=.006), ball(.10, GOLD, (0, -.10, 0))]; group(out, (0, .25, .66), scale=1.0)
    group([disc(.40, .10, MARBLE), ring(.40, .035, GOLD, (0, -.03, 0)), text("A", .50, GOLD, (0, -.07, -.01), deep=.07)], (0, -.22, .48)); [group([line([(-.09, 0, .95), (-.09, 0, .45), (-.06, 0, .36), (0, 0, .32), (.06, 0, .36), (.09, 0, .45), (.09, 0, .95)], .032, PEARL), rod(.032, (0, 0, .32), (0, 0, 0), PEARL), ball(.05, GOLD)], (s * 1.22, -.3, .06), (0, s * 10, 0)) for s in (-1, 1)]


@scene
def metronome():
    stage(); import bmesh
    def block(w0, d0, w1, d1, h, m, at, bevel=.04):
        me = bpy.data.meshes.new("block"); v = [(sx * w / 2, sy * d / 2, z) for w, d, z in ((w0, d0, 0), (w1, d1, h)) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; me.from_pydata(v, [], [(3, 2, 1, 0), (4, 5, 6, 7)] + [(k, (k + 1) % 4, 4 + (k + 1) % 4, 4 + k) for k in range(4)]); me.update(); return kit._put(bpy.data.objects.new("block", me), m, at, bevel=bevel)
    block(1.32, .86, .52, .44, 1.66, MARBLE, (0, .1, .12)); block(1.46, 1.0, 1.42, .96, .12, GOLD, (0, .1, 0), .02); box((.56, .48, .08), GOLD, (0, .1, 1.81), bevel=.02); ball(.07, GOLD, (0, .1, 1.90)); group([plate(.30, 1.20, NAVY, (0, 0, .60), deep=.05, round_=.05)] + [plate(.16 if k % 2 else .22, .018, GOLD, (0, -.03, .18 + k * .125), deep=.02, round_=.005, edge=.003) for k in range(8)], (0, -.335, .28), (-7.2, 0, 0))
    group([rod(.020, (0, 0, 0), (0, 0, 1.58), GOLD), shape([(-.13, -.10), (.13, -.10), (.17, .10), (-.17, .10)], .10, WARM, (0, 0, 1.02), bevel=.015)], (0, -.44, .38), (-7, 20, 0))
    for k, a in enumerate((-34, -20, -6, 8)): pass
    line([(1.42 * math.sin(a), -.2, .38 + 1.42 * math.cos(a)) for a in [math.radians(-38 + k * 4) for k in range(20)]], .012, LIGHT)


@scene
def coding():
    stage(eye=(0, -7.9, 2.9), look=(0, 0, .88))
    def part(w, h, m, x, z, rows=1): o = [(0, 0), (.16, 0), (.20, -.055), (.34, -.055), (.38, 0), (w, 0), (w, h), (.38, h), (.34, h - .055), (.20, h - .055), (.16, h), (0, h)]; return [shape(o, .30, m, (x, 0, z), bevel=.035)] + [plate(w * .42, .07, PEARL, (x + w * .40, -.20, z + h / 2), deep=.03, round_=.03)]
    g, o, b, t = paint("#2fae66", .25, .8, .06), paint("#f08a24", .25, .8, .06), paint("#2f74f0", .25, .8, .08), paint("#16a6b4", .25, .8, .06)
    group(part(1.15, .34, g, 0, 1.50) + part(1.55, .34, o, 0, 1.13) + part(1.25, .33, b, .24, .77) + part(1.25, .33, t, .24, .41) + part(1.55, .34, o, 0, .05) + [box((.24, .34, .80), o, (.12, 0, .75), bevel=.035)], (-1.45, .1, .02), (0, 0, 12))
    for k, (x, y, z) in enumerate(((.42, -.55, .12), (.92, -.45, .12), (1.42, -.35, .12), (1.42, .15, .32), (1.42, .15, .12))): box((.46, .46, .20), ICE if k < 3 else MARBLE, (x, y, z), bevel=.04)
    group([ball(.19, GOLD, (0, 0, .28)), lathe([(0, 0), (.16, 0), (.18, .06), (.12, .16), (0, .2)], GOLD), ball(.045, NAVY, (-.07, -.17, .31)), ball(.045, NAVY, (.07, -.17, .31)), rod(.010, (0, 0, .46), (0, 0, .58), GOLD), ball(.035, WARM, (0, 0, .60))], (.92, -.45, .22)); shape([(.13 * (1 if k % 2 else .45) * math.cos(k * math.pi / 5 + math.pi / 10), .13 * (1 if k % 2 else .45) * math.sin(k * math.pi / 5 + math.pi / 10)) for k in range(10)], .05, WARM, (1.42, .15, .72), bevel=.01)


@scene
def lessons():
    stage(eye=(0, -7.8, 3.2), look=(0, 0, .86)); import numpy as np
    n, m_ = 128, 40; v, f = [], []
    for k in range(m_ + 1):
        u = k / m_; r_ = 1.28 - 1.08 * u ** .62; z = 1.22 * u ** 1.25
        for a in range(n): q = a * 2 * math.pi / n; rough = 1 + (.10 * math.sin(q * 7 + 2 * math.sin(3 * q)) + .05 * math.sin(q * 17 + u * 5)) * (1 - u * .6); v.append((r_ * rough * math.cos(q), r_ * rough * math.sin(q), z + .02 * math.sin(q * 11 + k)))
    f = [(k * n + a, k * n + (a + 1) % n, (k + 1) * n + (a + 1) % n, (k + 1) * n + a) for k in range(m_) for a in range(n)]; me = bpy.data.meshes.new("hill"); me.from_pydata(v, [], f); me.update(); leaf(me, paint("#20304f", .75, .1)); disc(.21, .02, WARM, (0, 0, 1.18), (0, 0, 0)); disc(1.55, .05, MARBLE, (0, 0, .0), (0, 0, 0)); ring(1.55, .02, GOLD, (0, 0, .03), (0, 0, 0))
    for a0, far in ((-95, .9), (-62, .62), (-128, .55), (-30, .4)):
        pts = []
        for k in range(12): u = 1 - far * k / 11; r_ = 1.28 - 1.08 * max(u, 0) ** .62; q = math.radians(a0 + 9 * math.sin(k * .9)); rough = 1 + (.10 * math.sin(q * 7 + 2 * math.sin(3 * q)) + .05 * math.sin(q * 17 + u * 5)) * (1 - u * .6); pts.append((r_ * rough * math.cos(q) * 1.02, r_ * rough * math.sin(q) * 1.02, 1.22 * u ** 1.25 - .002))
        line(pts, .036, paint("#ff8420", .3, 0, .75), taper=[1.3] + [1] * 8 + [.9, .7, .4])
    for k in range(70): u = random.random(); a = random.uniform(-.55, .55) * (1 + u); ball(random.uniform(.014, .045) * (1.3 - u), WARM if random.random() < .5 else paint("#ff8420", .3, 0, .9), (math.sin(a) * u * .95, random.uniform(-.2, .2), 1.22 + u * .86 * math.cos(a)))


@scene
def hands():
    """HAND-3D-1: a real hand, MakeHuman's (CC0). Needs MAKEHUMAN=<its makehuman/data folder>."""
    import hands as marble; marble.card()


HEM = None
def _athletes():
    """White marble with veins, blue shorts with a gold hem, short curls with a golden band, and gold leaf on the muscles at work, as ui/athlete.mjs paints him."""
    if "athlete" in kit._mats: return kit._mats["athlete"]
    m, t, b = kit._principled("athlete", Roughness=.34, Coat_Weight=.3, Coat_Roughness=.2); N, L = t.nodes, t.links
    def n(kind, **kw):
        o = N.new("ShaderNode" + kind); [setattr(o, k, v) for k, v in kw.items()]; return o
    def sum_(op, a, b_, clamp=False):
        o = n("Math", operation=op, use_clamp=clamp)
        for q, v in zip(o.inputs, (a, b_)): L.new(v, q) if hasattr(v, "node") else setattr(q, "default_value", v)
        return o.outputs[0]
    def step(a, b_, x): o = n("MapRange", interpolation_type="SMOOTHSTEP"); L.new(x, o.inputs[0]); o.inputs[1].default_value, o.inputs[2].default_value = a, b_; return o.outputs[0]
    def mix(f, a, b_):
        o = n("Mix", data_type="RGBA"); L.new(f, o.inputs[0])
        for q, v in ((o.inputs[6], a), (o.inputs[7], b_)): L.new(v, q) if hasattr(v, "node") else setattr(q, "default_value", v)
        return o.outputs[2]
    rest = n("Attribute", attribute_name="rest").outputs["Vector"]; gold = n("Attribute", attribute_name="gold").outputs["Fac"]; hair = n("Attribute", attribute_name="hair").outputs["Fac"]; cut = n("SeparateXYZ"); L.new(rest, cut.inputs[0]); x, y, z = cut.outputs
    def noise(scale, more=3): o = n("TexNoise"); o.inputs["Scale"].default_value = scale; o.inputs["Detail"].default_value = more; L.new(rest, o.inputs["Vector"]); return o.outputs[0]
    low, high = HEM; inside = sum_("LESS_THAN", sum_("ABSOLUTE", z, 0), .27); short = sum_("MULTIPLY", sum_("MULTIPLY", step(low - .002, low + .002, y), sum_("SUBTRACT", 1, step(high - .002, high + .002, y))), inside)
    near = sum_("MINIMUM", sum_("ABSOLUTE", sum_("SUBTRACT", y, low), 0), sum_("ABSOLUTE", sum_("SUBTRACT", y, high - .006), 0)); edge = sum_("MULTIPLY", short, sum_("SUBTRACT", 1, step(.007, .010, near)))
    lock = n("TexVoronoi"); lock.inputs["Scale"].default_value = 46; L.new(rest, lock.inputs["Vector"]); curl = step(.2, .8, hair); band = sum_("MULTIPLY", curl, sum_("SUBTRACT", 1, step(.0085, .0105, sum_("ABSOLUTE", sum_("SUBTRACT", sum_("SUBTRACT", y, 1.686), sum_("MULTIPLY", sum_("SUBTRACT", x, .03), .25)), 0))))
    leaf_ = sum_("MAXIMUM", sum_("MAXIMUM", step(.34, .58, sum_("ADD", gold, sum_("MULTIPLY", sum_("SUBTRACT", noise(46), .5), .16))), edge), band)
    vein = sum_("SUBTRACT", 1, step(.0, .05, sum_("ABSOLUTE", sum_("SUBTRACT", noise(4, 6), .5), 0))); stone = mix(sum_("MULTIPLY", vein, .55), (.56, .58, .64, 1), (.24, .29, .42, 1)); stone = mix(step(.36, .86, n("Attribute", attribute_name="hollow").outputs["Fac"]), stone, (.12, .14, .22, 1)); stone = mix(sum_("MULTIPLY", curl, step(.35, .8, lock.outputs[0])), stone, (.06, .08, .15, 1)); cloth = mix(short, stone, (.012, .055, .30, 1))
    L.new(mix(leaf_, cloth, (1, .56, .16, 1)), b.inputs["Base Color"]); L.new(leaf_, b.inputs["Metallic"]); glow = n("Mix", data_type="FLOAT"); L.new(leaf_, glow.inputs[0]); glow.inputs[2].default_value, glow.inputs[3].default_value = 0, .12; b.inputs["Emission Color"].default_value = (1, .40, .07, 1); L.new(glow.outputs[0], b.inputs["Emission Strength"])
    bump = n("Bump"); bump.inputs["Distance"].default_value = .03; L.new(sum_("MULTIPLY", curl, sum_("SUBTRACT", 1, band)), bump.inputs["Strength"]); L.new(sum_("SUBTRACT", 1, lock.outputs[0]), bump.inputs["Height"]); L.new(bump.outputs[0], b.inputs["Normal"])
    kit._mats["athlete"] = m; return m


def athlete(move, seconds, uses, at=(0, 0, 0), scale=1, turn=0):
    """ATHLETE-1: the athlete of Workouts `seconds` into a move. At `turn` 0 he looks to the right; `uses` are the muscles in gold."""
    import json, subprocess
    d = json.loads(subprocess.run(["node", str(Path(__file__).with_name("athlete-pose.mjs")), move, str(seconds), uses], capture_output=True, check=True, text=True).stdout); v = lambda q: [(q[i], -q[i + 2], q[i + 1]) for i in range(0, len(q), 3)]
    me = bpy.data.meshes.new("athlete"); me.from_pydata(v(d["spots"]), [], [tuple(d["faces"][i:i + 3]) for i in range(0, len(d["faces"]), 3)]); me.update(); me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.attributes.new("rest", "FLOAT_VECTOR", "POINT").data.foreach_set("vector", d["rest"]); [me.attributes.new(k, "FLOAT", "POINT").data.foreach_set("value", d[k]) for k in ("gold", "hair", "hollow")]
    globals()["HEM"] = d["hem"]; o = bpy.data.objects.new("athlete", me); kit.S.collection.objects.link(o); me.materials.append(_athletes()); return group([o], at, (0, 0, turn), scale)


@scene
def workout():
    stage(); disc(1.75, .05, NAVY, (0, .1, .0), (0, 0, 0)); ring(1.75, .022, GOLD, (0, .1, .03), (0, 0, 0)); athlete("jacks", .42, "shoulders arms", (0, .35, .02), 1.0, -84); athlete("squat", 1.15, "legs hips", (-1.10, -.30, .02), .92, -28); athlete("lunge", 1.05, "legs", (1.14, -.30, .02), .92, -152)


@scene
def reps():
    stage(); disc(.85, .05, NAVY, (-.62, .1, .0), (0, 0, 0)); ring(.85, .022, GOLD, (-.62, .1, .03), (0, 0, 0)); athlete("squat", 1.15, "legs hips", (-.60, .1, .02), 1.22, -34); frame(-.62, .96, 1.9, 1.78, y=-.5); text("12", .98, GOLD, (1.18, -.1, .92), (90, 0, -12), deep=.16, bevel=.02); [ring(.10, .020, WARM if k < 2 else paint("#1f55d6"), (.88 + k * .30, -.2, .30)) for k in range(3)]


@scene
def room():
    stage(glow=1.2)
    for k in range(-9, 10): rod(.0035, (k * .36, -2.2, .004), (k * .36, 2.6, .004), paint("#2a7bff", .4, 0, .7)); rod(.0035, (-3.3, k * .28 + .2, .004), (3.3, k * .28 + .2, .004), paint("#2a7bff", .4, 0, .7))
    from PIL import Image, ImageChops, ImageFilter
    im = Image.open(UI / "assets/start/room.webp").convert("RGBA"); w, h = im.size; cut = im.crop((int(w * .36), 0, int(w * .65), int(h * .74))); soft = Image.new("L", cut.size, 0); soft.paste(255, (int(cut.width * .17), int(cut.height * .05), int(cut.width * .83), cut.height)); cut.putalpha(ImageChops.multiply(cut.getchannel("A"), soft.filter(ImageFilter.GaussianBlur(cut.width * .06)))); cut.save("/tmp/her.png")
    tall = 2.04; plate(tall * cut.width / cut.height, tall, picture("/tmp/her.png", .62, True), (0, 0, tall / 2 + .02), deep=.002, round_=.01, edge=.0003)
    ring(.52, .018, LIGHT, (0, 0, .03), (0, 0, 0)); ring(.66, .010, GOLD, (0, 0, .03), (0, 0, 0)); frame(0, 1.02, 1.75, 1.95, y=-.3)


@scene
def roomplan():
    stage(eye=(2.6, -7.0, 5.2), look=(0, 0, .42), lens=60); wood, cloth, rug = paint("#9a6236", .4, .4), paint("#2f6fd8", .7, 0, .04), paint("#b5452f", .8, 0); p = [box((2.7, 2.3, .08), wood, (0, 0, .04), bevel=.02), box((2.7, .08, 1.15), PEARL, (0, 1.15, .6), bevel=.015), box((.08, 2.3, 1.15), PEARL, (-1.35, 0, .6), bevel=.015)] + [box((2.66, .008, .004), paint("#6d4323"), (0, -1.0 + k * .25, .083), bevel=0) for k in range(9)]
    p += [box((1.3, .9, .02), rug, (.1, .05, .09), bevel=.008), box((1.35, .50, .22), cloth, (.1, .80, .24), bevel=.07), box((1.35, .16, .42), cloth, (.1, .99, .40), bevel=.06), box((.16, .5, .32), cloth, (-.52, .80, .30), bevel=.06), box((.16, .5, .32), cloth, (.72, .80, .30), bevel=.06), *[box((.30, .12, .24), c, (x, .84, .44), (-14, 0, 0), bevel=.05) for x, c in ((-.28, GOLD), (.46, PEARL))]]
    p += [box((.70, .38, .05), MARBLE, (.1, .05, .32), bevel=.015), *[rod(.015, (.1 + x, .05 + y, .09), (.1 + x, .05 + y, .30), GOLD) for x in (-.3, .3) for y in (-.14, .14)], box((.45, .45, .20), paint("#d9a13a", .7, 0), (-.85, .05, .22), bevel=.07), box((.12, .45, .40), paint("#d9a13a", .7, 0), (-1.05, .05, .36), bevel=.05), rod(.012, (1.08, .92, .08), (1.08, .92, .86), GOLD), lathe([(.16, .80), (.09, 1.02)], WARM, (1.08, .92, 0), solid=.008), disc(.11, .02, GOLD, (1.08, .92, .09), (0, 0, 0))]
    p += [box((.22, .62, .80), wood, (-1.2, -.68, .48), bevel=.015)] + [box((.14, .05, .17), c, (-1.10, -.90 + k * .065, .30 + .25 * r_), bevel=.006) for r_ in range(3) for k, c in enumerate([ICE, GOLD, rug, PEARL, cloth, GOLD, ICE])] + [lathe([(0, 0), (.09, 0), (.12, .18), (.10, .18), (0, .16)], MARBLE, (-1.12, .90, .08))] + [line([(-1.12, .90, .25), (-1.12 + .12 * math.cos(a), .90 + .12 * math.sin(a), .48), (-1.12 + .24 * math.cos(a), .90 + .2 * math.sin(a), .56)], .022, paint("#2f9e5a", .5), taper=[.5, 1, .1]) for a in [k * math.pi / 4 for k in range(8)]]
    group(p, (0, 0, .02)); line([(1.35, -1.28, .05), (-1.35, -1.28, .05)], .012, GOLD); [rod(.010, (x, -1.36, .05), (x, -1.20, .05), GOLD) for x in (-1.35, 1.35)]


# ---------- pages that have a first page but no card of their own, and what Studio makes ----------
@scene
def addons():
    stage(); [plate(.84, .84, m, (x, 0, z), deep=.26, round_=.17, edge=.05) for m, x, z in ((ICE, -.47, .47), (MARBLE, -.47, 1.41), (ICE, .47, 1.41))]
    k = [(0, 0), (.36, 0), (.40, .035), (.36, .10), (.37, .17), (.43, .215), (.5, .228), (.57, .215), (.63, .17), (.64, .10), (.60, .035), (.64, 0)]; w = .74
    def edge(a, b, q): dx, dz = b[0] - a[0], b[1] - a[1]; return [(a[0] + dx * u - dz * v * q, a[1] + dz * u + dx * v * q) for u, v in (k if q else [(0, 0)])]
    c = [(-w / 2, -w / 2), (w / 2, -w / 2), (w / 2, w / 2), (-w / 2, w / 2)]; group([shape(edge(c[0], c[1], 0) + edge(c[1], c[2], -1) + edge(c[2], c[3], -1) + edge(c[3], c[0], 1), .24, GOLD, bevel=.035)], (.60, -.14, .50), (0, 12, 0), 1.02)


@scene
def links():
    stage(eye=(0, -8.2, 2.8), look=(0, 0, .98)); ball(.40, paint("#1e63ff", .1, 1, .4), (0, 0, 1)); ring(.52, .018, GOLD, (0, 0, 1), (72, 10, 0))
    for q, a in enumerate(range(20, 380, 60)):
        x, z = 1.52 * math.cos(math.radians(a)), 1 + .84 * math.sin(math.radians(a)); m = (ICE, MARBLE, GOLD)[q % 3]; plate(.42, .42, m, (x, 0, z), deep=.16, round_=.10, edge=.04); [ball(.022, WARM if m == GOLD else LIGHT, (x * u, 0, 1 + (z - 1) * u)) for u in [.40 + .065 * e for e in range(6)]]


@scene
def offline():
    stage(); m = paint("#dcecff", .55, .2, .10); [ball(r_, m, (x, .1, z)) for x, z, r_ in ((-.82, .62, .44), (-.34, 1.02, .58), (.34, .96, .52), (.86, .62, .42), (0, .58, .52), (-.4, .5, .42), (.45, .5, .42))]; group([disc(.44, .12, GOLD, bevel=.03), line([(-.20, -.09, .0), (-.05, -.09, -.15), (.22, -.09, .17)], .045, NAVY, smooth=False)], (.30, -.62, .48))


@scene
def quiet():
    """The cloud of `offline`, whose tick says that these work without it. Here nothing came, and she waits."""
    stage(); m = paint("#dcecff", .55, .2, .10); [ball(r_, m, (x, .1, z)) for x, z, r_ in ((-.82, .62, .44), (-.34, 1.02, .58), (.34, .96, .52), (.86, .62, .42), (0, .58, .52), (-.4, .5, .42), (.45, .5, .42))]; group([disc(.44, .12, GOLD, bevel=.03), *[ball(.072, NAVY, (x, -.09, 0)) for x in (-.21, 0, .21)]], (.30, -.62, .48))


@scene
def cut():
    """No internet: the cloud's cord is pulled out. The tick of `offline` on such a page read as "all is well"."""
    stage(); m, cord = paint("#dcecff", .55, .2, .10), paint("#2a6bff", .35, .2, .25)
    for x, z, r_ in ((-.66, 1.20, .33), (-.27, 1.52, .44), (.27, 1.47, .40), (.68, 1.20, .32), (0, 1.17, .40), (-.32, 1.11, .32), (.36, 1.11, .32)): ball(r_, m, (x, .1, z))
    line([(-.62, .05, 1.02), (-.98, -.02, .80), (-1.06, -.08, .50), (-.86, -.12, .34), (-.56, -.14, .34)], .045, cord)
    line([(.64, -.14, .34), (.96, -.12, .34), (1.20, -.06, .24), (1.46, .02, .10), (1.9, .1, .07)], .045, cord)
    turn = lambda profile, metal, at, way: lathe(profile, metal, at, (0, way, 0))
    turn([(0, 0), (.07, 0), (.10, .05), (.20, .14), (.215, .20), (.215, .34), (.19, .37), (0, .37)], GOLD, (-.60, -.14, .34), 90)
    for z in (.26, .42): rod(.030, (-.24, -.14, z), (-.04, -.14, z), PEARL)
    turn([(0, 0), (.07, 0), (.10, .05), (.20, .14), (.225, .20), (.225, .40), (.20, .43), (.15, .43), (.15, .36), (0, .36)], ICE, (.68, -.14, .34), -90)


@scene
def map():
    stage(eye=(0, -7.6, 4.2), look=(0, 0, .62)); p = [box((2.7, 1.9, .10), paint("#12389c", .3, .8, .04), (0, 0, .05), bevel=.04)]; random.seed(6)
    for x in range(8):
        for y in range(6):
            if (x, y) in ((4, 2), (4, 3), (3, 2)) or random.random() < .12: continue
            g = (x, y) in ((6, 4), (1, 1), (6, 0)); h = .03 if g else random.uniform(.06, .34); p.append(box((.24, .22, h), paint("#2f9e5a", .6) if g else ICE if random.random() < .7 else MARBLE, (-1.17 + x * .334, -.76 + y * .304, .10 + h / 2), bevel=.02))
    p.append(line([(-1.34, -.60, .125), (-.50, -.60, .125), (-.16, -.60, .125), (-.16, -.16, .125), (.15, .05, .125)], .030, WARM, smooth=False)); group(p, (0, 0, .02), (0, 0, 14))
    lathe([(0, 0), (.06, .12), (.20, .40), (.31, .66), (.335, .80), (.30, .96), (.20, 1.08), (.08, 1.14), (0, 1.15)], GOLD, (.13, .05, .16)); disc(.15, .10, NAVY, (.13, -.25, .96), (80, 0, 0))


@scene
def make_document():
    stage(eye=(0, -10.6, 2.7), look=(0, 0, .98)); page(at=(-.86, .5, .96), turn=(0, -8, 16)); page(at=(.86, .5, .96), turn=(0, 8, -16)); page(1.45, 1.9, 5, PEARL, ink=paint("#5b86cf"), top=.86, head=[plate(.9, .11, paint("#12389c"), (-.10, -.04, .76), deep=.04, round_=.04), plate(.5, .05, GOLD, (-.30, -.04, .60), deep=.03, round_=.02), plate(1.17, .50, picture(PRINTS / "photo-sea.png", .3), (0, -.04, .26), deep=.03, round_=.04)], at=(0, -.05, 1.04))


@scene
def make_slides():
    stage(eye=(0, -10.6, 2.7), look=(0, 0, .98)); group([plate(1.7, 1.1, ICE, deep=.06, round_=.10)], (-.95, .6, .95), (0, -5, 18)); group([plate(1.7, 1.1, ICE, deep=.06, round_=.10)], (.95, .6, .95), (0, 5, -18))
    group([plate(2.2, 1.36, paint("#0f2f9c", .2, .8, .08), deep=.09, round_=.11, edge=.025), *[plate(w, h, m, (-.92 + w / 2, -.07, z), deep=.04, round_=min(.05, h / 2)) for w, h, z, m in ((.86, .11, .40, PEARL), (.62, .11, .24, PEARL), (.34, .05, .08, WARM), (.74, .05, -.10, paint("#8fb0e8")), (.60, .05, -.22, paint("#8fb0e8")), (.68, .05, -.34, paint("#8fb0e8")))], ball(.15, WARM, (.55, -.10, 0)), ring(.30, .012, PEARL, (.55, -.08, 0), (74, 0, 0)), ring(.46, .012, PEARL, (.55, -.08, 0), (82, 24, 0)), ball(.055, ICE, (.83, -.14, .05)), ball(.07, GOLD, (.17, -.12, -.16))], (0, -.1, .92))


@scene
def make_sheet():
    sheet(1.34); parts = [plate(1.25, .92, NAVY, deep=.08, round_=.10, edge=.02)] + [box((.14, .12, h), GOLD if k == 4 else ICE, (-.44 + k * .22, -.10, -.34 + h / 2), bevel=.025) for k, h in enumerate((.24, .36, .30, .50, .68))]; [bpy.data.objects.remove(o) for o in list(kit.S.objects) if o.type == "FONT"]; group(parts, (.95, -.62, .56), (0, 0, -8))


@scene
def make_picture():
    stage(eye=(0, -10.6, 2.7), look=(0, 0, .98)); lamp_ = [plate(2.2, 1.62, GOLD, (0, .06, 0), deep=.12, round_=.05, edge=.03), plate(2.02, 1.44, paint("#0b2566", .3, .6, .10), deep=.10, round_=.03), ball(.16, PEARL, (-.62, -.03, .44), (1, .3, 1)), shape([(-1.0, -.10), (-.5, .16), (-.1, -.06), (.35, .22), (1.0, -.12), (1.0, -.3), (-1.0, -.3)], .05, paint("#1f55d6", .3, .6, .08), (0, -.06, -.05), bevel=.01)]
    lamp_ += [line([(x, -.10 - .03 * k, -.30 - k * .13 + .035 * math.sin(x * 9 + k * 2)) for x in [-.98 + q * .098 for q in range(21)]], .022, LIGHT if k % 2 else paint("#2f74f0", .2, 1, .3)) for k in range(4)] + [lathe([(0, 0), (.19, 0), (.12, .74), (.15, .76), (.15, .80), (0, .80)], PEARL, (.52, -.14, -.34)), *[lathe([(.19 - .07 * (z / .74) + .006, z), (.19 - .07 * ((z + .15) / .74) + .006, z + .15)], paint("#e0402e", .3), (.52, -.14, -.34)) for z in (.12, .42)], ball(.085, WARM, (.52, -.14, .52)), lathe([(.13, 0), (0, .15)], paint("#e0402e", .3), (.52, -.14, .62)), ball(.34, paint("#101a38", .6), (.50, -.10, -.56), (1.5, .4, .7))]
    lamp_ += [shape([(0, .03), (-1.42, .30), (-1.42, -.10), (0, -.03)], .01, paint("#ffd98a", .5, 0, .55), (.44, -.08, .52), bevel=0)]; group(lamp_, (0, 0, .98), (-3, 0, 9))


@scene
def make_video():
    stage(eye=(0, -10.6, 2.7), look=(0, 0, .98)); film(["photo-sea", "photo-balloons", "photo-winter", "photo-fireworks"], (0, .25, 1.04), (0, -7, 8)); disc(.50, .14, GOLD, (0, -.40, 1.0), bevel=.035); shape([(-.15, -.23), (-.15, .23), (.25, 0)], .07, PEARL, (0, -.50, 1.0), bevel=.028)


@scene
def make_scene():
    stage(eye=(0, -13.4, 3.2), look=(0, 0, 1.12)); red = paint("#e0402e", .25, .8, .05); rocket = [lathe([(.16, 0), (.27, .12), (.33, .45), (.33, .80), (.27, 1.15), (.20, 1.34)], MARBLE), lathe([(.205, 1.33), (.13, 1.52), (0, 1.74)], GOLD), ring(.335, .018, GOLD, (0, 0, .30), (0, 0, 0)), disc(.14, .06, GOLD, (0, -.32, .86)), disc(.10, .07, paint("#1e63ff", .1, 1, .4), (0, -.33, .86)), lathe([(.13, -.10), (.17, 0)], NAVY), lathe([(0, -.62), (.06, -.42), (.13, -.20), (.11, -.10), (0, -.08)], WARM)]
    for a in (0, 120, 240): rocket.append(group([shape([(.28, .42), (.58, .02), (.58, -.16), (.26, .06)], .06, red, bevel=.02)], turn=(0, 0, a - 30)))
    group(rocket, (-.62, .1, .62), (0, 12, 0)); [ball(r_, paint("#dcecff", .6, 0, .1), (x, y, r_ * .7)) for x, y, r_ in ((-1.05, .1, .20), (-.78, -.15, .16), (-.48, .0, .18), (-1.32, 0, .12), (-.22, -.1, .11))]
    b = [box((.44, .32, .42), ICE, (0, 0, .50), bevel=.08), box((.54, .40, .40), ICE, (0, 0, .96), bevel=.10), plate(.42, .24, NAVY, (0, -.20, .96), deep=.03, round_=.08), ball(.05, LIGHT, (-.10, -.22, .97), (1, .5, 1.2)), ball(.05, LIGHT, (.10, -.22, .97), (1, .5, 1.2)), rod(.014, (0, 0, 1.14), (0, 0, 1.30), GOLD), ball(.045, WARM, (0, 0, 1.33)), disc(.07, .04, WARM, (0, -.17, .54)), ring(.10, .03, GOLD, (0, 0, .74), (0, 0, 0))]
    for q in (-1, 1): b += [rod(.05, (q * .26, 0, .62), (q * .40, -.05, .40 if q < 0 else .86), GOLD), ball(.075, MARBLE, (q * .41, -.05, .37 if q < 0 else .90)), rod(.055, (q * .11, 0, .30), (q * .11, 0, .10), GOLD), box((.17, .26, .10), MARBLE, (q * .11, -.03, .06), bevel=.04)]
    group(b, (.62, -.25, 0), (0, 0, -10), 1.05)


# TRACK-3D-1: one thing for each of the nine that Keep track writes down. Drawn with --clear, kept in ui/assets/track.
def _arc(r, a, b, n=40, x=0, z=0): return [(x + r * math.cos(math.radians(a + (b - a) * k / n)), z + r * math.sin(math.radians(a + (b - a) * k / n))) for k in range(n + 1)]


@scene
def track_money():
    stage()
    for k in range(4): disc(.62, .17, GOLD, (-.42 + (.03, -.04, .02, 0)[k], .25, .09 + k * .18), (0, 0, 0), bevel=.035)
    coin = [disc(.74, .15, GOLD, bevel=.04), ring(.60, .030, GOLD, (0, -.078, 0))]
    coin.append(shape([(r * math.sin(math.radians(k * 36)), r * math.cos(math.radians(k * 36))) for k in range(10) for r in ((.40, .17)[k % 2],)], .07, NAVY, (0, -.08, -.02)))
    group(coin, (.52, -.42, .74), (-7, 0, -16))


@scene
def track_water():
    stage(eye=(0, -8.4, 3.1), look=(0, 0, .9))
    lathe([(0, .05), (.52, .05), (.56, .10), (.70, 1.72), (.73, 1.75)], GLASS, solid=.05); lathe([(0, .11), (.50, .11), (.53, .16), (.625, 1.20), (.60, 1.235), (0, 1.235)], paint("#1f86ff", .05, 1, .55)); ring(.72, .022, GOLD, (0, 0, 1.75), (0, 0, 0)); ring(.53, .03, GOLD, (0, 0, .06), (0, 0, 0))
    for x, y, r, lean in ((-.20, -.22, 20, 24), (.20, .02, -28, -18)): box((.34, .34, .34), paint("#cfe8ff", .08, 1, .35), (x, y, 1.22), (lean, 14, r), bevel=.06)


@scene
def track_weight():
    stage(eye=(0, -8.2, 3.6), look=(0, 0, .8)); things = [plate(1.9, 1.75, NAVY, deep=.22, round_=.34, edge=.06), plate(1.66, 1.51, ICE, (0, -.12, 0), deep=.05, round_=.26, edge=.02)]
    things += [disc(.50, .08, PEARL, (0, -.15, .26), bevel=.02), ring(.51, .045, GOLD, (0, -.17, .26))]
    for a in range(-60, 241, 30): c, n = math.cos(math.radians(a)), math.sin(math.radians(a)); things.append(line([(c * .34, -.20, .26 + n * .34), (c * .42, -.20, .26 + n * .42)], .013, NAVY, smooth=False))
    things += [line([(0, -.21, .26), (.20, -.21, .26 + .27)], .024, paint("#d8342b", .3, .6, .25), smooth=False), disc(.06, .06, GOLD, (0, -.21, .26))]; group(things, (0, 0, .92), (-34, 0, 0))


@scene
def track_pressure():
    stage(); heart = [(.078 * 16 * math.sin(t) ** 3, .078 * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) + .1) for t in (k * 2 * math.pi / 120 for k in range(120))]
    for _ in range(6): heart = [((heart[k - 1][0] + heart[k][0] + heart[(k + 1) % 120][0]) / 3, (heart[k - 1][1] + heart[k][1] + heart[(k + 1) % 120][1]) / 3) for k in range(120)]   # no sharp point, or its round edge becomes a thorn
    beat = [(-1.02, 0), (-.50, 0), (-.34, .20), (-.16, -.34), (.06, .58), (.24, -.22), (.36, 0), (1.02, 0)]
    group([shape([(x * .80, z * .80) for x, z in heart], .22, paint("#c8202f", .2, 1, .18), bevel=.085), line([(x * .86, -.25, z * .86 + .04) for x, z in beat], .040, GOLD, smooth=False)], (0, 0, 1.0), (0, 0, -8))


@scene
def track_sugar():
    stage(); drop = [(0, 0)] + [(.60 * math.sin(math.radians(a)), .60 - .60 * math.cos(math.radians(a))) for a in range(6, 115, 6)] + [(.44, 1.06), (.30, 1.32), (.17, 1.56), (.07, 1.76), (0, 1.90)]
    lathe(drop, paint("#c8202f", .12, 1, .22), (-.12, 0, .05)); ring(.74, .035, GOLD, (-.12, 0, .07), (0, 0, 0))
    for x, y, z, r in ((.74, -.35, .14, 24), (.98, .05, .14, -12), (.84, -.18, .42, 8)): box((.27, .27, .27), PEARL, (x, y, z), (0, 0, r), bevel=.04)


@scene
def track_medicine():
    stage(); half = [(0, 0)] + [(.34 * math.sin(math.radians(a)), .34 - .34 * math.cos(math.radians(a))) for a in range(6, 91, 6)] + [(.34, .92)]
    a = lathe(half, paint("#1f6dff", .12, 1, .25)); b = lathe([(r + .012, z) for r, z in half], PEARL, turn=(180, 0, 0)); b.location = (0, 0, 1.78); ring_ = ring(.35, .018, GOLD, (0, 0, .88), (0, 0, 0))
    group([a, b, ring_], (-.95, .05, .44), (0, 62, 0), 1.06)
    for x, y, r in ((.50, -.62, 14), (-.22, -.80, -20)): group([disc(.27, .13, GOLD if x > 0 else PEARL, turn=(0, 0, 0), bevel=.045), box((.40, .022, .02), NAVY, (0, 0, .066), bevel=.006)], (x, y, .07), (0, 0, r))


@scene
def track_sleep():
    stage(); outer = _arc(.86, 62, 298, 60); inner = _arc(.70, 281, 79, 60, .38, 0); group([shape(outer + inner, .15, GOLD, bevel=.06)], (.12, .15, 1.16), (0, -14, 0))
    for x, y, z, r in ((-.86, -.25, .30, .32), (-.42, -.35, .42, .44), (.10, -.38, .38, .40), (.56, -.28, .34, .36), (.94, -.2, .24, .25), (-.1, -.5, .22, .26), (.38, -.5, .2, .24), (-.62, -.48, .2, .24)): ball(r, paint("#dbe9ff", .7, .1, .10), (x, y, z), (1, .8, .86))


@scene
def track_exercise():
    stage(); things = [rod(.085, (-.62, 0, 0), (.62, 0, 0), GOLD), rod(.10, (-.98, 0, 0), (.98, 0, 0), GOLD, bevel=.02)]
    for s in (-1, 1):
        for x, r, w, m in ((.50, .58, .20, ICE), (.72, .44, .18, NAVY)): things.append(disc(r, w, m, (s * x, 0, 0), (0, 90, 0), bevel=.05))
        things.append(ring(.50, .022, GOLD, (s * .395, 0, 0), (0, 90, 0)))
    group(things, (0, 0, .78), (0, -18, 32), 1.12)


@scene
def track_journal():
    stage(eye=(0, -8.4, 3.0), look=(0, 0, .9)); book = [plate(1.36, 1.72, paint("#14439a", .35, .7, .12), (0, .13, 0), deep=.06, round_=.08), plate(1.28, 1.62, PEARL, (.02, 0, 0), deep=.20, round_=.03, edge=.01), plate(1.36, 1.72, paint("#14439a", .35, .7, .12), (0, -.13, 0), deep=.07, round_=.08, edge=.02)]
    book += [line([(x * .53, -.172, z * .71) for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))], .012, GOLD, closed=True, smooth=False), rod(.17, (-.68, 0, -.85), (-.68, 0, .85), paint("#0f3278", .35, .7, .1)), plate(.13, .5, paint("#c8202f", .5, .2, .1), (.36, .0, -.95), deep=.02, round_=.01)]
    group(book, (-.18, .1, .98), (-12, 0, 20)); pen((.34, -.62, .16), (0, 30, 0), .92)


@scene
def podium():
    """What the figure in Workouts and the Rep counter stands on (WORKOUT-3D-1). Its top is an ellipse .16 as high as wide, as that page draws its ring; pack.py keeps it in ui/assets/play."""
    stage(eye=(0, -12, 2.30), look=(0, 0, .12), lens=126, blur=0)
    lathe([(0, .0), (1.60, .0), (1.60, .17), (0, .17)], paint("#123f92", .2, .9, .12)); ring(1.60, .022, GOLD, (0, 0, .02), (0, 0, 0)); ring(1.585, .020, GOLD, (0, 0, .17), (0, 0, 0))
    lathe([(0, .17), (1.46, .17), (1.47, .19), (1.47, .33), (1.455, .345), (0, .345)], MARBLE); ring(1.462, .016, GOLD, (0, 0, .342), (0, 0, 0))


# SHELVES-3D-1: one thing for each shelf a shopping list names, small in Lists. Drawn with --clear, kept in ui/assets/shelves.
def _half(r, n=6): return [(r * math.sin(math.radians(a)), r - r * math.cos(math.radians(a))) for a in range(0, 181, n)]


@scene
def shelf_produce():
    stage(); red = paint("#d22a26", .18, 1, .16); leaf_ = paint("#3aa655", .4, .5, .12)
    lathe([(0, .16), (.10, .08), (.26, .02), (.44, .06), (.60, .28), (.70, .62), (.70, .90), (.60, 1.14), (.42, 1.27), (.22, 1.26), (.08, 1.16), (0, 1.12)], red, (-.28, 0, 0)); line([(-.28, 0, 1.14), (-.26, 0, 1.36), (-.16, 0, 1.56)], .038, paint("#6b4322", .6, .2))
    o = shape([(0, 0), (.12, .15), (.32, .20), (.56, .10), (.40, -.06), (.18, -.10)], .03, leaf_, (-.24, -.02, 1.36), (80, -14, 0), bevel=.02)
    carrot = [lathe([(0, 0), (.05, .03), (.13, .40), (.20, .86), (.235, 1.14), (.19, 1.26), (0, 1.29)], paint("#ff8a1e", .32, .6, .16))]
    for z, r in ((.52, .158), (.80, .196), (1.02, .224)): carrot.append(ring(r, .010, paint("#c75c0c", .5, .2), (0, 0, z), (0, 0, 0)))
    for a, h in ((-26, .46), (0, .56), (24, .44)): carrot.append(line([(0, 0, 1.24), (.10 * math.sin(math.radians(a)) * 2, 0, 1.24 + h * .6), (math.sin(math.radians(a)) * .5, 0, 1.24 + h)], .06, leaf_, taper=[.5, 1, .5]))
    group(carrot, (-.02, -.72, .24), (74, 0, 62), 1.0)


@scene
def shelf_bakery():
    stage(eye=(0, -8.4, 3.4), look=(0, 0, .6)); crust = paint("#c9772a", .5, .35, .12); loaf = [ball(1, crust, (0, 0, .40), (1.18, .56, .50))]
    for x in (-.66, -.22, .22, .66):
        y = lambda t: -.56 * math.sqrt(max(0, 1 - ((x + t * .16) / 1.18) ** 2)) * math.cos(math.radians(62 + t * 30)); z = lambda t: .40 + .50 * math.sqrt(max(0, 1 - ((x + t * .16) / 1.18) ** 2)) * math.sin(math.radians(62 + t * 30))
        loaf.append(line([(x + t * .16, y(t), z(t)) for t in (-1, -.5, 0, .5, 1)], .062, paint("#ffe2ab", .7, .1, .18), taper=[.3, .9, 1, .9, .3]))
    group(loaf, (0, .1, .12), (0, -6, -22), 1.05)


@scene
def shelf_meat():
    stage(); out = [(-.95, .05), (-.86, .48), (-.52, .76), (-.05, .78), (.34, .62), (.66, .66), (.96, .42), (1.0, .05), (.78, -.30), (.38, -.42), (.06, -.66), (-.42, -.74), (-.80, -.46)]
    for _ in range(3): out = [p for k in range(len(out)) for a, b in ((out[k], out[(k + 1) % len(out)]),) for p in ((a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25), (a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75))]
    red, fat = paint("#c62f33", .28, .8, .12), paint("#ffe6d2", .4, .6, .12); steak = [shape(out, .26, fat, bevel=.07), shape([(x * .88, z * .86) for x, z in out], .10, red, (0, -.19, 0), bevel=.03)]
    steak += [disc(.20, .10, fat, (-.42, -.25, .10), bevel=.04), disc(.11, .06, paint("#f6c9a8", .5, .3, .1), (-.42, -.31, .10), bevel=.02)]
    for w in ([(-.05, .46), (.12, .26), (.10, .02), (.26, -.14)], [(.42, .40), (.50, .18), (.68, .06)], [(-.28, -.34), (-.06, -.28), (.10, -.38)]): steak.append(line([(x, -.27, z) for x, z in w], .022, fat, taper=[.3] + [1] * (len(w) - 2) + [.3]))
    group(steak, (0, 0, .98), (-16, 0, 12), 1.02)


@scene
def shelf_dairy():
    stage(); lathe([(0, .02), (.36, .02), (.42, .08), (.42, .96), (.36, 1.18), (.22, 1.40), (.19, 1.50), (.19, 1.66), (.215, 1.70)], paint("#f4f8ff", .12, 1, .16), (-.48, .1, 0)); lathe([(0, 1.66), (.235, 1.66), (.245, 1.70), (.245, 1.82), (.21, 1.86), (0, 1.86)], GOLD, (-.48, .1, 0))
    lathe([(.424, .34), (.43, .36), (.43, .76), (.424, .78)], paint("#1f5fd6", .25, .8, .15), (-.48, .1, 0))
    cheese = paint("#ffc23a", .35, .6, .16); wedge = [shape([(-.62, 0), (.62, 0), (.62, .56), (-.62, .10)], .52, cheese, (0, 0, 0), bevel=.04)]
    for x, z, r in ((.34, .28, .095), (-.02, .16, .06), (.10, .30, .045), (.50, .12, .05)): wedge.append(ball(r, paint("#c9820f", .6, .2, .05), (x, -.285, z), (1, .35, 1)))
    group(wedge, (.52, -.42, .06), (0, 0, 20), 1.02)


@scene
def shelf_cupboard():
    stage(); lathe([(.63, 1.10), (.63, 1.24), (.56, 1.38), (.50, 1.42), (.50, 1.50)], GLASS, solid=.03)
    lathe([(0, .03), (.56, .03), (.635, .10), (.635, 1.12), (0, 1.13)], paint("#f2a21c", .06, 1, .34)); lathe([(0, 1.48), (.57, 1.48), (.59, 1.51), (.59, 1.68), (.56, 1.72), (0, 1.72)], GOLD); ring(.59, .014, NAVY, (0, 0, 1.60), (0, 0, 0))
    lathe([(.642, .36), (.652, .38), (.652, .94), (.642, .96)], PEARL); ring(.653, .012, GOLD, (0, 0, .42), (0, 0, 0)); ring(.653, .012, GOLD, (0, 0, .90), (0, 0, 0))
    for a, z in ((-96, .66), (-84, .76), (-84, .56), (-108, .76), (-108, .56)): ball(.055, paint("#f2a21c", .3, .6, .2), (.66 * math.cos(math.radians(a)), .66 * math.sin(math.radians(a)), z), (1, .5, 1))


@scene
def shelf_frozen():
    stage(); wafer = paint("#dc9440", .5, .3, .12); cone = [rod(.05, (0, 0, 0), (0, 0, 1.06), wafer, .46), ring(.46, .045, wafer, (0, 0, 1.06), (0, 0, 0))]
    for s in (-1, 1):
        for k in range(8): a = k * math.pi / 4; cone.append(line([((.06 + .41 * t) * math.cos(a + s * t * 1.3), (.06 + .41 * t) * math.sin(a + s * t * 1.3), 1.06 * t) for t in (0, .2, .4, .6, .8, 1)], .016, paint("#a9631f", .6, .2), smooth=False))
    cone += [ball(.47, paint("#fff3dc", .45, .5, .14), (0, 0, 1.28)), ball(.40, paint("#ff8fae", .4, .6, .16), (.02, 0, 1.76)), ball(.10, paint("#d81e2c", .12, 1, .2), (.06, 0, 2.17)), line([(.06, 0, 2.25), (.12, 0, 2.38), (.22, 0, 2.46)], .016, paint("#3aa655"))]
    for k in range(9): a = k * 2 * math.pi / 9; cone.append(ball(.10, paint("#fff3dc", .45, .5, .14), (.42 * math.cos(a), .42 * math.sin(a), 1.10), (1, 1, .9 + .5 * (k % 2))))
    group(cone, (-.18, 0, .06), (0, 12, 0), .80)


@scene
def shelf_snacks():
    stage(); donut = [ring(.62, .32, paint("#d58a3e", .5, .3, .12))]; n = 64
    ice = bpy.data.objects.get; top = ring(.62, .335, paint("#ff6f9c", .18, 1, .16), (0, -.045, 0)); top.scale = (1.0, 1.0, .92); donut.append(top)
    r = random.Random(7); tones = ("#ffffff", "#ffd34d", "#5fd0ff", "#7be08a", "#8a5bff")
    for k in range(34):
        a, b = r.uniform(0, 360), r.uniform(-46, 46); R = .62 + .345 * math.sin(math.radians(b)); x, z = R * math.cos(math.radians(a)), R * math.sin(math.radians(a)); y = -.045 - .322 * math.cos(math.radians(b)); t = math.radians(r.uniform(0, 180))
        donut.append(line([(x - .05 * math.cos(t), y, z - .05 * math.sin(t)), (x + .05 * math.cos(t), y, z + .05 * math.sin(t))], .020, paint(tones[k % 5], .3, .6, .2), smooth=False))
    group(donut, (0, 0, .98), (-22, 0, 16), 1.0)


@scene
def shelf_drinks():
    stage(); juice = paint("#ff8c1a", .1, 1, .42); lathe([(0, .02), (.36, .02), (.42, .08), (.42, .92), (.34, 1.20), (.18, 1.44), (.155, 1.56), (.155, 1.72)], juice, (-.42, .12, 0)); lathe([(0, 1.70), (.20, 1.70), (.205, 1.73), (.205, 1.88), (.18, 1.91), (0, 1.91)], GOLD, (-.42, .12, 0))
    lathe([(.424, .32), (.432, .34), (.432, .78), (.424, .80)], PEARL, (-.42, .12, 0)); disc(.14, .03, juice, (-.42, -.318, .56), bevel=.01)
    lathe([(.388, .72), (.415, .98), (.425, 1.0)], GLASS, (.52, -.38, 0), solid=.035); lathe([(0, .03), (.29, .03), (.325, .06), (.387, .72), (0, .72)], juice, (.52, -.38, 0)); line([(.54, -.34, .68), (.74, -.30, 1.42)], .038, paint("#2f7bff", .2, .9, .2), smooth=False)
    slice_ = [disc(.27, .07, paint("#ffb347", .25, .8, .2), bevel=.02), disc(.22, .08, paint("#ffdf9a", .4, .5, .2), bevel=.01)] + [line([(0, -.05, 0), (.21 * math.cos(k * math.pi / 3), -.05, .21 * math.sin(k * math.pi / 3))], .012, paint("#ff9a1f"), smooth=False) for k in range(6)]; group(slice_, (.20, -.42, 1.02), (0, 0, 30))


@scene
def shelf_household():
    stage(); glass = [(0, 2.0)] + [(.66 * math.sin(math.radians(a)), 1.34 + .66 * math.cos(math.radians(a))) for a in range(6, 116, 6)] + [(.46, .86), (.33, .66), (.28, .52), (.28, .46)]; bulb = [lathe(glass, paint("#ffd777", .05, 1, .50))]
    bulb += [lathe([(.28, .46), (.31, .46), (.31, .14), (.20, .04), (0, .02)], GOLD)] + [ring(.315, .035, GOLD, (0, 0, z), (0, 0, 0)) for z in (.20, .30, .40)] + [ball(.10, NAVY, (0, 0, .03), (1, 1, .6))]
    group(bulb, (.05, 0, .12), (0, 20, 0), .96)


@scene
def shelf_health():
    stage(); bottle = [lathe([(0, .02), (.50, .02), (.56, .08), (.56, .94), (.50, 1.06), (.22, 1.14), (.20, 1.22)], paint("#3c8dff", .12, 1, .28)), lathe([(.563, .28), (.572, .30), (.572, .74), (.563, .76)], PEARL), lathe([(0, 1.20), (.235, 1.20), (.24, 1.22), (.24, 1.36), (.20, 1.39), (0, 1.39)], GOLD), rod(.05, (0, 0, 1.36), (0, 0, 1.62), GOLD), plate(.34, .12, GOLD, (0, 0, 1.66), deep=.24, round_=.05), rod(.055, (-.10, 0, 1.68), (-.50, 0, 1.62), GOLD)]
    group(bottle, (-.10, .1, 0), (0, 0, 18))
    for x, y, z, r in ((.78, -.30, .24, .24), (.52, -.66, .14, .14), (1.06, -.14, .12, .12), (.86, -.2, .62, .11), (-.78, -.35, .15, .15)): ball(r, paint("#dff0ff", .05, 1, .30), (x, y, z))


@scene
def shelf_baby():
    stage(); milk = [lathe([(0, .02), (.40, .02), (.45, .08), (.45, .98), (.40, 1.10)], paint("#eef6ff", .12, 1, .20)), lathe([(0, 1.08), (.45, 1.08), (.47, 1.11), (.47, 1.26), (.42, 1.30), (0, 1.30)], paint("#3c8dff", .2, .9, .2)), lathe([(.34, 1.29), (.30, 1.38), (.15, 1.47), (.12, 1.58), (.10, 1.68), (0, 1.71)], paint("#ffc98a", .35, .5, .2))]
    for z in (.30, .48, .66, .84): milk.append(line([(.455 * math.cos(math.radians(a)), .455 * math.sin(math.radians(a)), z) for a in range(-104, -66 if z in (.48, .84) else -80, 6)], .014, GOLD, smooth=False))
    group(milk, (-.44, .1, 0), (0, 0, 0), 1.04); ivory = paint("#fff0d4", .4, .6, .14); bone = [rod(.13, (-.34, 0, 0), (.34, 0, 0), ivory)] + [ball(.19, ivory, (s * .42, 0, q * .15)) for s in (-1, 1) for q in (-1, 1)]; group(bone, (.56, -.52, .40), (20, -28, 14), .98)


@scene
def shelf_other():
    stage(eye=(0, -8.6, 3.0), look=(0, 0, .82)); n = 20; weave = paint("#c98a3c", .5, .3, .12)
    for k in range(6): z = .10 + k * .13; line([((.74 + k * .045) * math.cos(a) * 1.14, (.74 + k * .045) * math.sin(a) * .80, z) for a in (j * 2 * math.pi / 48 for j in range(48))], .062, weave, closed=True)
    for j in range(n): a = j * 2 * math.pi / n; line([(.74 * math.cos(a) * 1.14, .74 * math.sin(a) * .80, .06), (1.02 * math.cos(a) * 1.14, 1.02 * math.sin(a) * .80, .84)], .032, paint("#8f5a1f", .6, .2), smooth=False)
    line([(1.02 * math.cos(a) * 1.14, 1.02 * math.sin(a) * .80, .86) for a in (j * 2 * math.pi / 48 for j in range(48))], .060, GOLD, closed=True); line([(-1.10, 0, .84), (-.92, 0, 1.44), (0, 0, 1.80), (.92, 0, 1.44), (1.10, 0, .84)], .055, GOLD)
    for x, y, r, c in ((-.48, -.10, .34, "#d22a26"), (.06, -.22, .32, "#ffc23a"), (.56, -.06, .33, "#3aa655"), (.02, .30, .36, "#3c8dff")): ball(r, paint(c, .18, 1, .16), (x, y, .86))


# What the Reminders window shows: a bell for "none yet", and a thing for two of its three ideas (the pills are Keep track's).
@scene
def remind_bell():
    stage(); bell = [lathe([(.05, 1.52), (.20, 1.48), (.36, 1.34), (.44, 1.10), (.48, .78), (.56, .52), (.74, .34), (.78, .26), (.76, .20), (.70, .20)], GOLD, solid=.05), ring(.755, .035, GOLD, (0, 0, .23), (0, 0, 0)), ring(.475, .022, NAVY, (0, 0, .80), (0, 0, 0)), ring(.56, .022, NAVY, (0, 0, .54), (0, 0, 0)), ball(.17, paint("#1f5fd6", .15, 1, .3), (0, 0, .13)), ball(.07, GOLD, (0, 0, 1.56)), ring(.13, .038, GOLD, (0, 0, 1.70))]
    group(bell, (-.08, 0, .16), (0, -14, 0), 1.0)
    for s, q in ((-1, 1), (1, 1)):
        for k, r in enumerate((1.12, 1.38)): line([(s * r * math.cos(math.radians(a)) - .05, 0, 1.0 + r * math.sin(math.radians(a)) * .9) for a in range(-16, 29, 4)], .026, LIGHT if k else WARM, taper=[.2] + [1] * 10 + [.2])


@scene
def remind_break():
    stage(eye=(0, -8.4, 3.2), look=(0, 0, .85)); blue = paint("#1c4fb4", .14, 1, .16); lathe([(0, .10), (.34, .10), (.46, .16), (.60, .46), (.66, .86), (.68, 1.0), (.64, 1.0), (.60, .86)], blue, solid=.02); ring(.665, .026, GOLD, (0, 0, 1.0), (0, 0, 0)); disc(.63, .02, paint("#5b2f14", .15, .9, .10), (0, 0, .90), (0, 0, 0), bevel=0)
    line([(.60, 0, .86), (.90, 0, .88), (1.02, 0, .66), (.88, 0, .44), (.56, 0, .40)], .065, blue); lathe([(0, .02), (.50, .02), (.96, .10), (1.0, .14), (.94, .14), (.50, .07), (0, .07)], MARBLE); ring(.985, .024, GOLD, (0, 0, .135), (0, 0, 0))
    for k, x in enumerate((-.28, .02, .32)): line([(x, 0, 1.08), (x + .10, 0, 1.28), (x - .08, 0, 1.50), (x + .07, 0, 1.72), (x, 0, 1.90 + .12 * (k == 1))], .040, paint("#cfe6ff", .6, 0, .8), taper=[.3, 1, 1, .7, .05])


@scene
def remind_call():
    stage(); blue = paint("#1c4fb4", .14, 1, .18); arc = [(.86 * math.cos(math.radians(a)), 0, .86 * math.sin(math.radians(a))) for a in range(28, 153, 8)]; phone = [line(arc, .15, blue)]
    for s in (-1, 1): phone += [group([lathe([(0, 0), (.30, 0), (.34, .05), (.33, .14), (.22, .26), (0, .30)], blue), ring(.335, .024, GOLD, (0, 0, .06), (0, 0, 0)), disc(.25, .03, NAVY, (0, 0, 0), (0, 0, 0))], (s * .80, 0, .18), (0, s * 14, 0))]
    group(phone, (-.06, 0, .52), (0, -38, 0), 1.16)
    for k, r in enumerate((.34, .58, .82)): line([(.42 + r * math.cos(math.radians(a)), -.1, .62 + r * math.sin(math.radians(a))) for a in range(-62, 3, 6)], .034, WARM if k < 2 else GOLD, taper=[.3] + [1] * 9 + [.3])


# What Athena's memory shows: her owl, and a thing for each of the three ideas. Kept beside the shelves.
@scene
def memory_owl():
    stage(eye=(0, -8.8, 1.9), look=(0, 0, .98)); blue = paint("#1c55c4", .16, 1, .20); deep = paint("#123a8c", .22, .9, .14); pale = paint("#cfe2ff", .35, .7, .16)
    things = [ball(1, blue, (0, 0, .74), (.60, .52, .72)), ball(1, blue, (0, -.02, 1.42), (.56, .47, .44)), ball(1, pale, (0, -.20, .68), (.43, .36, .54))]
    for row, (z, n) in enumerate(((.98, 3), (.82, 4), (.66, 5), (.50, 4), (.34, 3))):
        for k in range(n):
            a = math.radians((k - (n - 1) / 2) * 19); w = math.sqrt(max(0, 1 - ((z - .68) / .54) ** 2)); x, y = .43 * w * math.sin(a) * 1.05, -.20 - .365 * w * math.cos(a)
            things.append(line([(x - .055, y, z + .045), (x, y - .012, z - .015), (x + .055, y, z + .045)], .016, GOLD))
    for s in (-1, 1):
        things += [disc(.235, .05, pale, (s * .215, -.44, 1.46), (90, 0, s * 10), bevel=.02), ring(.235, .030, GOLD, (s * .215, -.465, 1.46), (90, 0, s * 10)), ball(.155, paint("#ffb52e", .10, 1, .55), (s * .215, -.46, 1.46), (1, .45, 1)), ball(.092, NAVY, (s * .205, -.52, 1.46), (1, .4, 1)), ball(.030, paint("#ffffff", .1, 1, .9), (s * .205 - .035, -.556, 1.50))]
        things.append(line([(s * .10, -.44, 1.66), (s * .30, -.36, 1.80), (s * .47, -.16, 1.98)], .070, GOLD, taper=[.35, 1, .25]))
        things.append(group([ball(1, deep, (0, 0, 0), (.16, .40, .56))] + [line([(s * .13, -.22 + k * .15, .06 - k * .05), (s * .16, -.20 + k * .15, -.20 - k * .06), (s * .10, -.10 + k * .13, -.44 - k * .04)], .022, GOLD, taper=[.4, 1, .4]) for k in range(3)], (s * .56, .02, .80), (0, s * -12, 0)))
        for k in (-1, 0, 1): things.append(line([(s * .22 + k * .07, -.36, .10), (s * .22 + k * .09, -.52, .12), (s * .22 + k * .10, -.60, .03)], .040, GOLD, taper=[.8, 1, .4]))
    things.append(lathe([(0, 0), (.055, .05), (.085, .16), (0, .20)], GOLD, (0, -.52, 1.26), (14, 0, 0)))
    group(things, (0, 0, .20)); group([plate(1.10, .80, paint("#14439a", .35, .7, .12), deep=.05, round_=.05), plate(1.02, .74, PEARL, (.02, 0, .0), deep=.13, round_=.03, edge=.01), plate(1.10, .80, paint("#14439a", .35, .7, .12), (0, -.09, 0), deep=.05, round_=.05)], (0, -.02, .11), (-90, 0, 6), 1.32)


@scene
def memory_name():
    stage(); card = [plate(1.72, 1.16, paint("#1c55c4", .2, 1, .16), deep=.12, round_=.18, edge=.03), plate(1.56, .70, PEARL, (0, -.07, -.13), deep=.05, round_=.10), plate(.34, .09, NAVY, (0, -.07, .44), deep=.04, round_=.045), line([(-.58, -.11, -.16), (-.44, -.11, .06), (-.34, -.11, -.24), (-.20, -.11, .02), (-.08, -.11, -.20), (.06, -.11, -.04), (.20, -.11, -.18), (.56, -.11, -.10)], .034, NAVY)]
    card += [line([(-.10, -.03, .48), (-.34, .02, .86), (-.30, .1, 1.24)], .030, GOLD), line([(.10, -.03, .48), (.34, .02, .86), (.30, .1, 1.24)], .030, GOLD)]; group(card, (0, 0, .72), (-6, 0, 12), 1.06)


@scene
def memory_answers():
    stage()
    def talk(w, h, m, s): return [plate(w, h, m, deep=.16, round_=h * .46, edge=.04), shape([(s * w * .26, -h * .36), (s * w * .44, -h * .84), (s * w * .06, -h * .44)], .12, m, bevel=.03)]
    group(talk(1.42, .78, paint("#1c55c4", .16, 1, .2), -1) + [plate(.84 - .24 * k, .075, PEARL, (-.10 - .12 * k, -.10, .12 - .22 * k), deep=.03, round_=.037, edge=.01) for k in range(2)], (-.30, .15, 1.40), (0, 0, 8))
    group(talk(1.16, .66, GOLD, 1) + [ball(.07, NAVY, (x, -.10, 0), (1, .5, 1)) for x in (-.26, 0, .26)], (.44, -.35, .62), (0, 0, -8))


@scene
def memory_place():
    stage(); key = [ring(.40, .095, GOLD, (-.62, 0, 0)), rod(.085, (-.24, 0, 0), (1.02, 0, 0), GOLD, bevel=.02), ring(.10, .035, GOLD, (-.20, 0, 0), (0, 90, 0)), ball(.20, paint("#1f86ff", .05, 1, .35), (-.62, 0, 0), (1, .6, 1))]
    key += [box((.13, .10, .34), GOLD, (.92, 0, -.20), bevel=.025), box((.13, .10, .25), GOLD, (.68, 0, -.16), bevel=.025)]; group(key, (-.10, 0, .98), (0, -34, 0), 1.12)


# LOCK-3D-1: the lock beside a new password, stronger with each step, and the shield of the Privacy page. Kept beside the shelves.
def _lock(body, arch, face, key, open_=False, studs=False, wide=1.34, thick=.115):
    x = wide * .29; a = [(x * math.cos(math.radians(d)), 0, 1.50 + x * 1.06 * math.sin(math.radians(d))) for d in range(0, 181, 15)]
    bow = line([(x, 0, 1.0 if not open_ else 1.42), *a, (-x, 0, 1.0)], thick, arch)
    if open_: group([bow], (-x, 0, 0), (0, 0, 0)); bow.location.x += x; group([bow], (0, 0, .16))
    parts = [bow, box((wide, .56, 1.06), body, (0, 0, .60), bevel=.17), disc(.30, .05, face, (0, -.29, .62), bevel=.015), ring(.30, .030, arch, (0, -.31, .62)), disc(.088, .05, key, (0, -.33, .69), bevel=.01), shape([(-.045, .04), (.045, .04), (.085, -.20), (-.085, -.20)], .04, key, (0, -.335, .62), bevel=.005)]
    if studs: parts += [ball(.055, arch, (q * wide * .405, -.275, z), (1, .6, 1)) for q in (-1, 1) for z in (.24, .97)]
    return parts


IRON, STEEL = "#6d7c96", "#b9c6da"
def _bright(): return paint("#ffc04d", .27, .9, .27, .70)   # gold that is seen flat from the front

# LETTERS-3D-1: one thing for each of the eight letters in Law.
@scene
def letter_deposit():
    stage(); bow = [ring(.46, .10, GOLD, (0, 0, 1.45)), ball(.10, GOLD, (0, 0, .93)), rod(.085, (0, 0, .98), (0, 0, -.62), GOLD), ring(.12, .04, GOLD, (0, 0, .80), (0, 0, 0))]
    bow += [box((.34, .11, .15), GOLD, (.20, 0, -.50), bevel=.02), box((.25, .11, .13), GOLD, (.16, 0, -.24), bevel=.02)]
    home = [shape([(-.40, -.36), (.40, -.36), (.40, .16), (.52, .16), (0, .62), (-.52, .16), (-.40, .16)], .13, paint("#1f6dff", .2, 1, .22), bevel=.03), box((.20, .06, .34), GOLD, (0, -.08, -.17), bevel=.015)]
    group(bow, (-.22, 0, .72), (0, 24, -12), .92); group(home, (.62, -.45, .50), (0, 0, -10), 1.05)


@scene
def letter_repairs():
    stage(); steel = paint("#c9d6e6", .22, .6, .06, 1)
    jaw = [(.40 * math.cos(math.radians(a)), .40 * math.sin(math.radians(a))) for a in range(128, 413, 8)] + [(.17, .34), (.17, .02), (-.17, .02), (-.17, .34)]
    group([shape(jaw, .18, steel, bevel=.03), plate(.24, 1.50, steel, (0, 0, -.98), deep=.14, round_=.08, edge=.03), plate(.12, 1.0, NAVY, (0, -.065, -1.0), deep=.05, round_=.05), ring(.20, .09, steel, (0, 0, -1.78))], (.10, 0, 1.62), (0, 32, 0), .92)
    group([disc(.34, .20, GOLD, bevel=.04), box((.44, .05, .07), NAVY, (0, -.09, 0), bevel=.01), rod(.13, (0, .05, 0), (0, .80, 0), GOLD)], (-.62, -.50, .36), (-6, 0, 28))


@scene
def letter_proof():
    stage(); sheet = [plate(1.20, 1.55, PEARL, deep=.05, round_=.05)]
    for k in range(6): sheet.append(box((.84 if k != 5 else .5, .012, .045), paint("#31508c", .5, .2), (0 if k != 5 else -.17, -.032, .52 - k * .20), bevel=.005))
    group(sheet, (-.28, .28, .84), (-8, 0, 14))
    group([disc(.44, .05, GLASS, bevel=.02), ring(.47, .065, GOLD), rod(.075, (0, 0, -.50), (0, 0, -1.05), GOLD, bevel=.03), rod(.10, (0, 0, -.72), (0, 0, -1.28), NAVY, bevel=.04)], (.34, -.46, 1.12), (0, -34, 0))


@scene
def letter_stop():
    stage(); eight = lambda r: [(r * math.cos(math.radians(22.5 + k * 45)), r * math.sin(math.radians(22.5 + k * 45))) for k in range(8)]
    rod(.055, (0, .12, 0), (0, .12, 1.5), GOLD); lathe([(0, 0), (.42, 0), (.42, .06), (.16, .13), (.07, .22), (0, .22)], GOLD, (0, .12, 0))
    group([shape(eight(.82), .12, PEARL, bevel=.03), shape(eight(.74), .08, paint("#d3222f", .2, 1, .25), (0, -.06, 0), bevel=.02), text("STOP", .46, PEARL, (0, -.12, 0), deep=.05)], (0, 0, 1.28), (0, 0, -12))


@scene
def letter_wages():
    stage(eye=(0, -8.4, 3.0), look=(0, 0, .82))
    for x, y, n in ((-.66, .1, 4), (.06, .28, 7), (.74, .05, 5)):
        for k in range(n): disc(.40, .15, GOLD, (x + (.02, -.025, .01)[k % 3], y, .08 + k * .158), (0, 0, 0), bevel=.03)
    star = [(r * math.sin(math.radians(k * 36)), r * math.cos(math.radians(k * 36))) for k in range(10) for r in ((.22, .095)[k % 2],)]
    coin = [disc(.40, .11, GOLD, bevel=.03), ring(.32, .022, GOLD, (0, -.058, 0)), shape(star, .05, NAVY, (0, -.06, -.01))]
    group(coin, (.30, -.66, .41), (-10, 0, -18))


@scene
def letter_refund():
    stage(); blue = paint("#1f6dff", .28, .9, .18)
    group([plate(1.18, 1.24, blue, deep=.60, round_=.06, edge=.03), box((1.20, .62, .07), GOLD, (0, 0, .46), bevel=.01), line([(-.28, -.33, .50), (-.27, -.35, .95), (0, -.36, 1.10), (.27, -.35, .95), (.28, -.33, .50)], .032, GOLD), line([(-.28, .33, .50), (-.27, .35, .95), (0, .36, 1.10), (.27, .35, .95), (.28, .33, .50)], .032, GOLD)], (-.16, .12, .64), (0, 0, 18))
    arc = [(.34 * math.cos(math.radians(a)), .34 * math.sin(math.radians(a))) for a in range(150, -121, -10)]
    group([disc(.52, .12, PEARL, bevel=.03), ring(.52, .03, GOLD, (0, -.03, 0)), line([(x * .86, -.09, z * .86) for x, z in arc], .045, NAVY), shape([(-.16, 0), (.10, .17), (.10, -.17)], .07, NAVY, (-.12, -.09, -.27), bevel=.01)], (.66, -.56, .54), (-6, 0, -14))


@scene
def letter_credit():
    stage(); card = [plate(1.86, 1.16, paint("#1b57d6", .16, 1, .2), deep=.07, round_=.13, edge=.02), box((1.86, .02, .22), NAVY, (0, -.036, .30), bevel=.004), plate(.30, .24, GOLD, (-.62, -.045, -.06), deep=.04, round_=.04)]
    for k in range(4): card.append(box((.27, .03, .055), PEARL, (-.57 + k * .38, -.045, -.36), bevel=.008))
    group(card, (-.10, .1, .86), (-10, -8, 14))
    group([disc(.40, .13, paint("#1f9d68", .2, 1, .3), bevel=.035), ring(.40, .03, GOLD, (0, -.03, 0)), line([(-.17, -.09, .01), (-.05, -.09, -.12), (.18, -.09, .15)], .048, PEARL, smooth=False)], (.74, -.50, .42), (-6, 0, -12))


@scene
def letter_demand():
    stage(); wood = paint("#7a3c1c", .28, .9, .10)
    lathe([(0, 0), (.72, 0), (.74, .05), (.74, .15), (.66, .20), (.60, .26), (0, .26)], wood, (-.22, -.10, 0)); ring(.735, .022, GOLD, (-.22, -.10, .10), (0, 0, 0))
    head = [rod(.30, (-.44, 0, 0), (.44, 0, 0), wood, bevel=.04), ring(.305, .03, GOLD, (-.28, 0, 0), (0, 90, 0)), ring(.305, .03, GOLD, (.28, 0, 0), (0, 90, 0)), rod(.35, (-.56, 0, 0), (-.42, 0, 0), wood, bevel=.03), rod(.35, (.42, 0, 0), (.56, 0, 0), wood, bevel=.03), rod(.065, (0, 0, .2), (0, 0, 1.62), wood), ball(.10, GOLD, (0, 0, 1.66))]
    group(head, (-.20, -.1, .78), (0, 62, 14), .94)


# NOTES-3D-1: what Athena picks out of a meeting, and the microphone that is open. They stand before a heading, as large as a thumb.
@scene
def meet_decision():
    stage(eye=(0, -8.4, 3.0), look=(0, 0, .9)); wood = paint("#1c4fb4", .14, 1, .16)   # a stamp: this is settled
    stamp = [lathe([(0, .44), (.20, .44), (.165, .54), (.14, .68), (.135, .84), (.16, .98), (.22, 1.12), (.29, 1.25), (.345, 1.39), (.36, 1.52), (.335, 1.64), (.27, 1.74), (.17, 1.80), (.08, 1.825), (0, 1.83)], wood), ring(.185, .035, GOLD, (0, 0, .47), (0, 0, 0)), plate(1.50, .36, GOLD, (0, 0, .30), deep=.86, round_=.08, edge=.04), plate(1.40, .12, paint("#a3262f", .4, .3, .2), (0, 0, .07), deep=.76, round_=.03)]
    group(stamp, (0, 0, .04), (0, -10, 20))


@scene
def meet_todo():
    stage(); group([plate(1.56, 1.56, GOLD, deep=.20, round_=.34, edge=.06), plate(1.34, 1.34, paint("#1b57d6", .16, 1, .2), (0, -.08, 0), deep=.14, round_=.26, edge=.04), line([(-.40, -.24, .02), (-.10, -.24, -.30), (.66, -.24, .62)], .125, PEARL, smooth=False)], (-.06, 0, .94), (-6, 0, 14))


@scene
def meet_question():
    stage(); group([line([(-.44, 0, .42), (-.40, 0, .68), (-.18, 0, .88), (.12, 0, .90), (.38, 0, .72), (.44, 0, .44), (.30, 0, .18), (.08, 0, -.02), (.0, 0, -.22), (0, 0, -.38)], .165, paint("#2b7bff", .12, 1, .30)), ball(.165, paint("#2b7bff", .12, 1, .30), (-.44, 0, .42)), ball(.165, paint("#2b7bff", .12, 1, .30), (0, 0, -.38)), ball(.20, GOLD, (0, 0, -.80))], (0, 0, 1.02), (0, 0, 16))


@scene
def meet_point():
    stage(eye=(0, -8.4, 2.9), look=(0, 0, .9)); red = paint("#d3222f", .14, 1, .22)   # a pin: keep this in sight
    group([rod(.045, (0, 0, -.95), (0, 0, -.10), PEARL, r2=.05), lathe([(0, -.16), (.50, -.16), (.535, -.12), (.54, -.07), (.51, -.02), (.42, .02), (.32, .07), (.255, .15), (.225, .27), (.225, .42), (.26, .54), (.34, .63), (.42, .69), (.445, .75), (.43, .81), (.38, .84), (0, .85)], red), ring(.52, .030, GOLD, (0, 0, -.08), (0, 0, 0))], (.10, 0, .96), (0, 32, 0))


@scene
def meet_mic():
    stage(); group([ball(.56, paint("#c9d6ea", .30, .6, .06, .7), (0, 0, .46), (1, 1, 1.05))] + [ring(.56 * math.cos(math.radians(a)) + .012, .014, NAVY, (0, 0, .46 + .588 * math.sin(math.radians(a))), (0, 0, 0)) for a in (-50, -32, -14, 14, 32, 50)] + [ring(.57, .065, GOLD, (0, 0, .46), (0, 0, 0)), lathe([(.30, -.06), (.36, -.14), (.30, -.50), (.20, -1.05), (.17, -1.12), (0, -1.12)], paint("#1c4fb4", .14, 1, .16)), ring(.335, .05, GOLD, (0, 0, -.10), (0, 0, 0)), ball(.075, LIGHT, (0, -.30, -.42))], (.10, 0, 1.05), (0, 24, 0))


# TAPE-3D-1: what can be done with a recording, each as large as a thumb on its button.
@scene
def tape_clean():
    stage(); blue = paint("#1c55c4", .14, 1, .22)   # a brush that sweeps the noise out
    brush = [lathe([(0, .30), (.13, .32), (.15, .46), (.10, .80), (.12, 1.15), (.09, 1.28), (0, 1.32)], blue), lathe([(0, .0), (.40, .0), (.43, .10), (.38, .22), (.20, .32), (0, .33)], GOLD)]
    for k in range(9): x = -.34 + k * .085; brush.append(rod(.052, (x, 0, .02), (x * 1.75, 0, -.52 - .03 * (k % 2)), PEARL, r2=.060, bevel=.01))
    group(brush, (.14, 0, .74), (0, 32, 0), 1.10); [ball(r, LIGHT, at) for r, at in ((.085, (-.98, -.1, .34)), (.055, (-1.06, -.1, .68)), (.045, (-.78, -.1, .14)))]


@scene
def tape_cut():
    stage(); steel = paint("#e3edfb", .18, .8, .14, .5)   # scissors
    half = lambda s: group([shape([(-.10, -.02), (.10, -.02), (.075, .70), (0, 1.02), (-.085, .62)], .07, steel, bevel=.02), line([(0, 0, 0), (s * .05, 0, -.22), (s * .18, 0, -.42)], .075, paint("#1c55c4", .14, 1, .22)), ring(.25, .075, paint("#1c55c4", .14, 1, .22), (s * .30, 0, -.66))], (0, -.045 * s, 0), (0, -s * 24, 0))
    group([half(-1), half(1), disc(.085, .24, GOLD, bevel=.03)], (-.06, 0, .94), (0, 22, 0), 1.04)


@scene
def tape_back():
    stage(); a = [(.62 * math.sin(math.radians(t)), 0, .62 * math.cos(math.radians(t))) for t in range(-52, 226, 12)]   # an arrow that turns back
    group([line(a, .135, _bright()), shape([(-.36, 0), (.36, 0), (0, .50)], .22, _bright(), (a[0][0] - .06, 0, a[0][2] - .02), (90, 0, 0), bevel=.05)], (.04, 0, .92), (-4, 0, 14), 1.06)


def _sheet(lines=4, at=(0, 0, 0)):
    return [plate(1.06, 1.38, PEARL, at, deep=.08, round_=.07, edge=.02)] + [box((w, .03, .080), paint("#1b57d6", .3, .7, .2), (at[0] + (w - .74) / 2, at[1] - .055, at[2] + .44 - k * .25), bevel=.012) for k, w in enumerate((.74, .74, .60, .74, .40)[:lines])]

@scene
def tape_copy():
    stage(); group([plate(1.06, 1.38, paint("#2b7bff", .2, 1, .25), (.30, .16, .20), deep=.08, round_=.07, edge=.02)] + _sheet(4, (-.14, -.06, -.08)), (-.04, 0, .92), (0, 0, 14), 1.0)


@scene
def tape_words():
    stage(); arrow = [(-.13, .42), (.13, .42), (.13, .02), (.34, .02), (0, -.40), (-.34, .02), (-.13, .02)]
    group(_sheet(5, (-.16, 0, .06)) + [shape(arrow, .16, _bright(), (.44, -.20, -.34), bevel=.045)], (-.04, 0, .90), (0, 0, 14), 1.04)


@scene
def tape_sound():
    stage(); arrow = [(-.13, .42), (.13, .42), (.13, .02), (.34, .02), (0, -.40), (-.34, .02), (-.13, .02)]; wave = (.26, .58, .96, .66, 1.16, .74, .40)
    group([rod(.062, (-.80 + k * .22, 0, -h / 2), (-.80 + k * .22, 0, h / 2), LIGHT, bevel=.05) for k, h in enumerate(wave)] + [shape(arrow, .16, _bright(), (.72, -.20, -.30), bevel=.045)], (.06, 0, .92), (0, 0, 10), 1.06)


@scene
def tape_bin():
    stage(eye=(0, -8.4, 2.9), look=(0, 0, .85)); blue = paint("#1c55c4", .14, 1, .20); r = lambda z: .44 + .13 * z / 1.1
    group([lathe([(0, 0), (.42, 0), (.44, .04), (.57, 1.10), (.53, 1.10), (.40, .06), (0, .06)], blue), ring(.575, .040, GOLD, (0, 0, 1.10), (0, 0, 0)), ring(.45, .030, GOLD, (0, 0, .05), (0, 0, 0))] + [rod(.022, (r(.14) * math.sin(math.radians(a)), -r(.14) * math.cos(math.radians(a)), .14), (r(1.0) * math.sin(math.radians(a)), -r(1.0) * math.cos(math.radians(a)), 1.0), GOLD) for a in range(-75, 90, 25)]
          + [lathe([(.64, 1.20), (.65, 1.26), (.50, 1.36), (.12, 1.42), (0, 1.42)], blue), ring(.64, .034, GOLD, (0, 0, 1.22), (0, 0, 0)), line([(-.16, 0, 1.40), (-.14, 0, 1.56), (.14, 0, 1.56), (.16, 0, 1.40)], .045, GOLD)], (0, 0, .06), (0, -4, 0), 1.06)


# DESK-3D-1: how an invoice stands, in front of its page in the list.
@scene
def bill_open():
    stage(eye=(0, -8.4, 2.9), look=(0, 0, .8)); w, h = 1.9, 1.22   # a closed envelope, on its way
    group([plate(w, h, PEARL, deep=.12, round_=.06, edge=.02), line([(-w / 2 + .05, -.075, h / 2 - .05), (0, -.075, -.10), (w / 2 - .05, -.075, h / 2 - .05)], .020, GOLD, smooth=False), disc(.24, .10, paint("#1f6dff", .18, 1, .25), (0, -.10, -.08), bevel=.04), ring(.16, .022, GOLD, (0, -.16, -.08))], (0, 0, .80), (-10, 8, 14))


@scene
def bill_late():
    stage(eye=(0, -8.4, 2.6), look=(0, 0, .85)); red = paint("#d3222f", .2, 1, .25)   # an alarm clock that rings
    face = [disc(.66, .34, red, bevel=.06), disc(.53, .04, PEARL, (0, -.18, 0), bevel=.01), ring(.56, .05, GOLD, (0, -.18, 0)), rod(.032, (0, -.22, 0), (0, -.22, .36), NAVY), rod(.032, (0, -.22, 0), (.24, -.22, -.10), NAVY), ball(.06, GOLD, (0, -.22, 0), (1, .5, 1))]
    for x in (-1, 1): face += [ball(.27, GOLD, (x * .44, 0, .66), (1, .8, .72)), rod(.06, (x * .36, 0, -.52), (x * .54, 0, -.80), GOLD)]
    face += [rod(.035, (0, 0, .66), (0, 0, .92), GOLD), ball(.08, GOLD, (0, 0, .95))]; group(face, (0, 0, .84), (-4, 0, 16))


@scene
def bill_paid():
    stage(eye=(0, -8.4, 2.9), look=(0, 0, .8)); green = paint("#1f9d68", .2, 1, .3)   # a seal with a tick, its ribbons under it
    edge = [(r * math.sin(math.radians(k * 11.25)), r * math.cos(math.radians(k * 11.25))) for k in range(32) for r in ((.74, .66)[k % 2],)]
    group([plate(.30, .74, paint("#1f6dff", .28, .9, .18), (-.24, .07, -.74), (0, 14, 0), deep=.05, round_=.02), plate(.30, .74, paint("#1f6dff", .28, .9, .18), (.24, .07, -.74), (0, -14, 0), deep=.05, round_=.02), shape(edge, .16, GOLD, bevel=.03), disc(.54, .08, green, (0, -.10, 0), bevel=.03), ring(.55, .03, GOLD, (0, -.13, 0)), line([(-.24, -.17, .01), (-.07, -.17, -.17), (.25, -.17, .20)], .066, PEARL, smooth=False)], (0, 0, 1.08), (-8, 0, -12))


@scene
def bill_estimate():
    stage(eye=(0, -8.4, 2.9), look=(0, 0, .8))   # a ruler and a pencil: not for certain yet
    rule = [plate(2.1, .40, GOLD, deep=.08, round_=.04)] + [box((.022, .02, .20 if k % 2 == 0 else .12), NAVY, (-.90 + k * .2, -.045, .10 if k % 2 == 0 else .14), bevel=.003) for k in range(10)]
    group(rule, (0, .16, .74), (0, -38, 8)); blue = paint("#1f6dff", .24, 1, .2)
    group([rod(.13, (0, 0, -.62), (0, 0, .72), blue, bevel=.01), rod(.135, (0, 0, .72), (0, 0, .84), GOLD), rod(.125, (0, 0, .84), (0, 0, 1.02), paint("#ff8f8f", .4, .4, .1), bevel=.04), rod(.13, (0, 0, -.62), (0, 0, -.92), paint("#f2cf9a", .5, .2, .06), r2=.035), rod(.036, (0, 0, -.91), (0, 0, -1.0), NAVY, r2=.008)], (.08, -.34, .88), (0, 42, 0), .98)


@scene
def lock_weak(): stage(eye=(0, -8.6, 2.2), look=(0, 0, 1.0)); group(_lock(paint(IRON, .45, .3, .06), paint(STEEL, .3, .5, .05, 1), paint("#48566f", .4, .4, .05), NAVY, open_=True), (0, 0, 0), (0, 0, 16), .96)


@scene
def lock_fair(): stage(eye=(0, -8.6, 2.2), look=(0, 0, 1.0)); group(_lock(paint("#b06a35", .32, .7, .10, .5), paint(STEEL, .25, .5, .05, 1), paint("#7a431c", .4, .5, .08), NAVY), (0, 0, 0), (0, 0, 16))


@scene
def lock_strong(): stage(eye=(0, -8.6, 2.2), look=(0, 0, 1.0)); group(_lock(paint("#1c55c4", .14, 1, .22), GOLD, paint("#123a8c", .2, 1, .15), GOLD, studs=True, thick=.13), (0, 0, 0), (0, 0, 16), 1.02)


@scene
def lock_best():
    stage(eye=(0, -8.6, 2.2), look=(0, 0, 1.0)); parts = _lock(_bright(), paint("#1c55c4", .14, 1, .25), paint("#1c55c4", .14, 1, .3), _bright(), studs=True, thick=.15)
    for s in (-1, 1):   # a laurel on each side of the keyhole
        for k in range(5): a = math.radians(-58 + k * 29); parts.append(group([ball(1, paint("#1c55c4", .2, 1, .25), (0, 0, 0), (.040, .03, .085))], (s * .44 * math.cos(a), -.30, .62 + .40 * math.sin(a)), (0, s * (20 - k * 22), 0)))
    group(parts, (0, 0, 0), (0, 0, 16), 1.04)


def _shield(r=1.0):
    half = [(0, 1.0), (.30, .93), (.60, .80), (.82, .74), (.84, .40), (.82, .02), (.72, -.34), (.52, -.66), (.26, -.90), (0, -1.06)]
    out = half + [(-x, z) for x, z in half[-2:0:-1]]
    for _ in range(2): out = [p for k in range(len(out)) for a, b in ((out[k], out[(k + 1) % len(out)]),) for p in ((a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25), (a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75))]
    return [(x * r, z * r) for x, z in out]


@scene
def lock_shield():
    stage(); mark = [(-.36, .02), (-.10, -.26), (.40, .34)]
    group([shape(_shield(1.0), .20, _bright(), bevel=.05), shape(_shield(.86), .12, paint("#1c55c4", .12, 1, .22), (0, -.12, 0), bevel=.03), line([(x, -.24, z) for x, z in mark], .085, _bright(), smooth=False), *[ball(.085, _bright(), (x, -.24, z)) for x, z in mark]], (0, 0, 1.10), (-4, 0, 16), .98)


@scene
def lock_offline():
    stage(); small = group(_lock(_bright(), GOLD, paint("#123a8c", .2, 1, .15), GOLD, thick=.13), (0, -.26, -.52), (0, 0, 0), .56)
    group([shape(_shield(1.0), .20, _bright(), bevel=.05), shape(_shield(.86), .12, paint("#1c55c4", .12, 1, .22), (0, -.12, 0), bevel=.03), small], (0, 0, 1.10), (-4, 0, 16), .98)


# For Always ready: a screen with its window closed, and her orb by the clock.
@scene
def stay_clock():
    stage(eye=(0, -8.6, 2.0), look=(0, 0, 1.0)); desk = [plate(2.9, 1.86, GOLD, deep=.14, round_=.16, edge=.03), plate(2.74, 1.70, paint("#0d2f78", .18, 1, .10), (0, -.06, 0), deep=.08, round_=.11), plate(2.74, .40, paint("#2465dc", .22, .8, .22), (0, -.10, -.65), deep=.06, round_=.10)]
    for k, m in enumerate((PEARL, ICE, GOLD)): desk.append(plate(.20, .20, m, (-1.10 + k * .30, -.15, -.65), deep=.05, round_=.05))
    clock = [disc(.36, .12, PEARL, bevel=.03), ring(.36, .045, GOLD, (0, -.03, 0)), line([(0, -.08, 0), (0, -.08, .22)], .028, NAVY, smooth=False), line([(0, -.08, 0), (.15, -.08, -.07)], .028, NAVY, smooth=False)]
    desk.append(group(clock, (1.02, -.22, -.60)))
    desk += [ball(.30, paint("#39b8ff", .05, 1, 1.1), (.24, -.34, -.56)), ring(.40, .020, LIGHT, (.24, -.34, -.56)), ring(.50, .010, LIGHT, (.24, -.34, -.56))]
    group(desk, (0, 0, 1.12), (-6, 0, 12)); lathe([(0, 0), (.62, 0), (.62, .05), (.16, .12), (.12, .30), (0, .30)], GOLD, (.02, .18, 0))


# SIGNS-3D-1: one small thing for each row of Settings. It is seen about as large as a fingertip, so: one or two thick forms, blue and gold.
def _near(): stage(eye=(0, -8.6, 2.0), look=(0, 0, 1.0), blur=0)
def _blue(): return paint("#2465dc", .16, 1, .30)
def _deep(): return paint("#123a8c", .2, 1, .16)
def _white(): return paint("#dfeaff", .3, .8, .30)
def _arcs(rs, a, b, x=0, z=0, y=0, m=None, thick=.085): return [line([(x + r * math.cos(math.radians(a + (b - a) * k / 8)), y, z + r * math.sin(math.radians(a + (b - a) * k / 8))) for k in range(9)], thick, m or _bright()) for r in rs]


@scene
def set_profiles():
    _near()
    def one(m, at, size): group([ball(.36, m, (0, 0, .56)), lathe([(0, .30), (.24, .27), (.46, .12), (.56, -.14), (.58, -.46), (0, -.46)], m, (0, 0, 0))], at, (0, 0, 0), size)
    one(_blue(), (.42, .35, 1.16), 1.05); one(_bright(), (-.32, -.35, .80), 1.16)


@scene
def set_backup():
    _near(); group([box((1.72, .9, 1.62), _blue(), (0, 0, 0), bevel=.16), plate(1.36, 1.26, _deep(), (0, -.47, 0), deep=.08, round_=.14), ring(.42, .075, _bright(), (0, -.56, 0)), disc(.20, .12, _bright(), (0, -.58, 0))] + [rod(.050, (0, -.58, 0), (.60 * math.cos(a), -.58, .60 * math.sin(a)), _bright()) for a in (math.radians(d) for d in (30, 150, 270))] + [box((.28, .5, .16), _bright(), (x, 0, -.86), bevel=.04) for x in (-.58, .58)], (0, 0, 1.0), (0, 0, 20))


@scene
def set_models():
    _near(); c = [(x, y, z) for x in (-.62, .62) for y in (-.62, .62) for z in (-.62, .62)]
    bars = [line([a, b], .072, _bright(), smooth=False) for k, a in enumerate(c) for b in c[k + 1:] if sum(p != q for p, q in zip(a, b)) == 1]; group(bars + [ball(.10, _bright(), a) for a in c] + [ball(.47, paint("#2f7dff", .08, 1, .55), (0, 0, 0))], (0, 0, 1.0), (0, 0, 34), 1.06)


@scene
def set_voice():
    _near(); group([shape([(-.30, .26), (.34, .80), (.34, -.80), (-.30, -.26)], .34, _blue(), bevel=.07), box((.42, .44, .56), _bright(), (-.52, 0, 0), bevel=.08)], (-.34, 0, 1.0), (0, 0, 10)); _arcs((.36, .72), -48, 48, .28, 1.0, -.1, thick=.095)


@scene
def set_pace():
    _near(); dots = [ball(.062, _deep(), (.62 * math.cos(math.radians(a)), -.16, .62 * math.sin(math.radians(a)))) for a in range(-30, 211, 40)]
    group([disc(.86, .22, _white(), (0, 0, 0), bevel=.03), ring(.88, .13, _blue(), (0, -.02, 0)), line([(-.16, -.20, -.15), (.40, -.20, .40)], .085, _bright(), smooth=False, taper=[1, .5]), disc(.17, .12, _bright(), (0, -.20, 0))] + dots, (0, 0, 1.0), (0, 0, 14))


@scene
def set_voices():
    _near()
    for k, h in enumerate((.34, .74, 1.02, .58, .26)): x = (k - 2) * .42; line([(x, 0, 1.0 - h * .86), (x, 0, 1.0 + h * .86)], .135, _bright() if k == 2 else _blue(), smooth=False); [ball(.135, _bright() if k == 2 else _blue(), (x, 0, 1.0 + s * h * .86)) for s in (-1, 1)]


@scene
def set_wake():
    _near(); gold = _bright(); group([line([(0, 0, .02), (0, 0, .52)], .36, _blue(), smooth=False), ball(.36, _blue(), (0, 0, .52)), ball(.36, _blue(), (0, 0, .02)), ring(.365, .05, gold, (0, 0, .12), (0, 0, 0)), *_arcs((.62,), 180, 360, 0, .02, 0, gold, .075), rod(.075, (0, 0, -.60), (0, 0, -.92), gold), lathe([(0, 0), (.44, 0), (.46, .06), (.40, .13), (0, .15)], gold, (0, 0, -1.0))], (0, 0, 1.06), (0, 0, 0))


@scene
def set_language():
    _near(); rings = [ring(.90, .050, _bright(), (0, 0, 0), t) for t in ((90, 0, 20), (90, 0, 80), (90, 0, 140), (0, 0, 0))]; rings += [ring(.74, .045, _bright(), (0, 0, z), (0, 0, 0)) for z in (-.50, .50)]; group([ball(.88, _blue(), (0, 0, 0))] + rings, (0, 0, 1.0), (8, -18, 0))


@scene
def set_stay():
    _near(); group([disc(.94, .24, _blue(), bevel=.06), ring(.92, .085, _bright(), (0, -.05, 0)), *_arcs((.47,), 125, 415, 0, -.04, -.20, _bright(), .095), line([(0, -.20, .14), (0, -.20, .62)], .095, _bright(), smooth=False)], (0, 0, 1.0), (0, 0, 14))


@scene
def set_updates():
    _near(); parts = [ball(.36, _blue(), (0, 0, 0))]
    for s in (0, 180):
        a = math.radians(s + 150); p = (.78 * math.cos(a), .78 * math.sin(a)); d = (-math.sin(a), math.cos(a)); n = (math.cos(a), math.sin(a)); parts += _arcs((.78,), s + 20, s + 146, 0, 0, 0, _bright(), .105); parts.append(shape([(p[0] + n[0] * .32, p[1] + n[1] * .32), (p[0] + d[0] * .50, p[1] + d[1] * .50), (p[0] - n[0] * .32, p[1] - n[1] * .32)], .14, _bright(), bevel=.04))
    group(parts, (0, 0, 1.0), (0, 0, 10))


@scene
def set_readiness():
    _near(); group([plate(1.86, 1.50, _blue(), deep=.22, round_=.26, edge=.05), plate(1.62, 1.26, _deep(), (0, -.10, 0), deep=.06, round_=.18), line([(-.70, -.20, -.04), (-.36, -.20, -.04), (-.16, -.20, .42), (.12, -.20, -.44), (.32, -.20, -.04), (.70, -.20, -.04)], .085, _bright(), smooth=False)], (0, 0, 1.0), (0, 0, 14))


@scene
def set_about():
    _near(); group([disc(.94, .24, _blue(), bevel=.06), ring(.92, .085, _bright(), (0, -.05, 0)), ball(.145, _white(), (0, -.20, .44)), line([(0, -.20, .08), (0, -.20, -.48)], .125, _white(), smooth=False), ball(.125, _white(), (0, -.20, .08)), ball(.125, _white(), (0, -.20, -.48))], (0, 0, 1.0), (0, 0, 14))


@scene
def set_license():
    _near(); group([plate(1.36, 1.84, _white(), deep=.12, round_=.14, edge=.03)] + [plate((.90, .90, .46)[k], .12, _blue(), ((0, 0, -.22)[k], -.09, .56 - k * .32), deep=.05, round_=.06, edge=.01) for k in range(3)] + [shape([(.10, -.20), (.34, -.20), (.34, -.86), (.22, -.70), (.10, -.86)], .07, _blue(), (.12, -.14, -.28), bevel=.02), disc(.34, .14, _bright(), (.34, -.20, -.46), bevel=.04), ring(.20, .035, _deep(), (.34, -.28, -.46))], (0, 0, 1.0), (0, 0, 14))


@scene
def set_access():
    _near(); g = _bright(); group([disc(.94, .20, _blue(), bevel=.06), ball(.165, g, (0, -.22, .52)), line([(-.52, -.20, .20), (0, -.22, .14), (.52, -.20, .20)], .090, g), line([(0, -.22, .14), (0, -.22, -.14)], .14, g, smooth=False), line([(0, -.20, -.10), (-.14, -.20, -.36), (-.24, -.20, -.62)], .090, g), line([(0, -.20, -.10), (.14, -.20, -.36), (.24, -.20, -.62)], .090, g)] + [ball(.09, g, p) for p in ((-.52, -.20, .20), (.52, -.20, .20), (-.24, -.20, -.62), (.24, -.20, -.62))], (0, 0, 1.0), (0, 0, 12))


@scene
def set_graphics():
    _near(); group([plate(1.96, 1.34, _bright(), deep=.16, round_=.16, edge=.04), plate(1.72, 1.10, _deep(), (0, -.08, 0), deep=.06, round_=.08), ball(.19, _bright(), (.42, -.14, .24), (1, .4, 1)), shape([(-.80, -.50), (-.30, .26), (.02, -.14), (.24, .08), (.80, -.50)], .06, paint("#4b93ff", .2, 1, .45), (0, -.14, 0), bevel=.02), rod(.10, (0, .02, -.64), (0, .02, -.90), _blue()), box((.86, .40, .11), _blue(), (0, 0, -.94), bevel=.05)], (0, 0, 1.10), (0, 0, 14))


@scene
def set_skies():
    _near(); ball(.56, paint("#ffb52e", .3, .8, .62), (.34, .5, 1.36)); w = _white()
    for x, z, r in ((-.52, .66, .40), (-.06, .84, .54), (.48, .68, .42), (0, .58, .40), (-.30, .56, .34), (.26, .56, .34)): ball(r, w, (x, -.2, z), (1, .8, 1))


@scene
def set_motion():
    _near(); ball(.50, _bright(), (.46, -.1, 1.0))
    for z, a, b in ((1.40, -.72, .04), (1.0, -1.0, -.20), (.60, -.58, .04)): line([(a, 0, z), (b, 0, z)], .105, _blue(), smooth=False, taper=[.45, 1]); ball(.105, _blue(), (b, 0, z))


@scene
def set_sounds():
    _near(); g, b = _bright(), _blue(); group([ball(.30, b, (-.56, 0, -.66), (1.18, .8, .9)), ball(.30, b, (.50, 0, -.48), (1.18, .8, .9)), line([(-.28, 0, -.60), (-.28, 0, .62)], .085, g, smooth=False), line([(.78, 0, -.42), (.78, 0, .80)], .085, g, smooth=False), shape([(-.36, .40), (.86, .58), (.86, .92), (-.36, .74)], .18, g, bevel=.03)], (-.10, 0, 1.0), (0, 0, 10))


@scene
def set_hum():
    _near(); ball(.34, _bright(), (0, -.1, 1.0)); [_arcs((.60, .90), a - 52, a + 52, 0, 1.0, 0, _blue(), .095) for a in (0, 180)]


@scene
def set_float():
    _near(); group([plate(1.90, 1.36, _blue(), deep=.14, round_=.16, edge=.04), plate(1.66, .92, _deep(), (0, -.08, -.10), deep=.05, round_=.08), *[ball(.055, _white(), (-.72 + k * .18, -.09, .50)) for k in range(3)]], (-.12, .1, 1.10), (0, 0, 14)); ring(.46, .060, _bright(), (.50, -.62, .62)); ball(.42, paint("#2f7dff", .08, 1, .55), (.50, -.62, .62))


@scene
def set_skills():
    _near(); p = [((1.0 if k % 2 == 0 else .50) * math.sin(math.radians(k * 36)), (1.0 if k % 2 == 0 else .50) * math.cos(math.radians(k * 36))) for k in range(10)]; group([shape(p, .30, _bright(), bevel=.10), shape([(x * .52, z * .52) for x, z in p], .10, _blue(), (0, -.24, 0), bevel=.03)], (0, 0, .96), (0, 0, 14), .96)


@scene
def set_links():
    _near(); a = [(0, 0, .70), (-.70, 0, -.52), (.70, 0, -.52)]; group([line([a[k], a[(k + 1) % 3]], .080, _bright(), smooth=False) for k in range(3)] + [ball(.33, _bright() if not k else _blue(), p) for k, p in enumerate(a)], (0, 0, .96), (0, 0, 10))


@scene
def set_addons():
    _near(); n, h = .205, .70; out = [(-h, -h), (h, -h)]
    def knob(cx, cz, a, b): return [(cx + n * 1.22 * math.cos(math.radians(a + (b - a) * k / 16)), cz + n * 1.22 * math.sin(math.radians(a + (b - a) * k / 16))) for k in range(17)]
    out = [(-h, -h)] + knob(0, -h + .15, 217, -37)[:0] + [(-.15, -h)] + knob(0, -h + .20, 233, -53) + [(.15, -h), (h, -h), (h, -.15)] + knob(h + .20, 0, 217, 503) + [(h, .15), (h, h), (.15, h)] + knob(0, h + .20, -53, 233) + [(-.15, h), (-h, h)]
    group([shape(out, .30, _blue(), bevel=.05), ring(.25, .07, _bright(), (0, -.20, 0))], (-.10, 0, .90), (0, 0, 14), .98)


# The rest of the signs: what a list, a permission or a first page names. Tools without one here show the thing of their card.
def _round(half, n=3):   # a turned outline without corners
    for _ in range(n): half = [half[0]] + [p for a, b in zip(half, half[1:]) for p in ((a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25), (a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75))][1:-1] + [half[-1]]
    return half
def _bar(a, b, r, m): return [line([a, b], r, m, smooth=False), ball(r, m, a), ball(r, m, b)]


@scene
def set_read():
    _near(); parts = []
    for s in (-1, 1): parts += [group([plate(1.00, 1.34, _blue(), (s * .50, .06, 0), deep=.10, round_=.08), plate(.92, 1.24, _white(), (s * .47, -.05, .02), deep=.12, round_=.06)] + [plate(.58 if k < 2 else .36, .09, _blue(), (s * .47 - (.11 if k == 2 else 0), -.13, .34 - k * .28), deep=.04, round_=.045, edge=.01) for k in range(3)], (0, 0, 0), (0, 0, s * 20))]
    group(parts + _bar((0, -.06, -.66), (0, -.06, .66), .055, _bright()), (0, 0, 1.0), (-14, 0, 0), .98)


@scene
def set_write():
    _near(); group([rod(.20, (0, 0, -.42), (0, 0, .66), _blue(), bevel=.02), rod(.205, (0, 0, .62), (0, 0, .76), _bright()), rod(.20, (0, 0, .74), (0, 0, .96), paint("#ff8f7a", .5, .4, .2), bevel=.06), rod(.055, (0, 0, -.86), (0, 0, -.42), _white(), .20), rod(.008, (0, 0, -1.02), (0, 0, -.86), _deep(), .058)], (.06, 0, 1.06), (0, 40, 0), 1.06)


@scene
def set_search():
    _near(); group([ring(.56, .125, _bright(), (-.20, 0, .24)), disc(.52, .06, paint("#4b93ff", .08, 1, .30), (-.20, .02, .24)), *_arcs((.34,), 110, 175, -.20, .24, -.10, _white(), .045), *_bar((.27, 0, -.25), (.78, 0, -.78), .155, _blue())], (0, 0, 1.0), (0, 0, 10))


@scene
def set_list():
    _near()
    for k, z in enumerate((1.62, 1.0, .38)): ball(.20, _bright() if k == 0 else _blue(), (-.72, 0, z)); _bar((-.28, 0, z), ((.84, .84, .50)[k], 0, z), .115, _white())


@scene
def set_checker():
    _near(); p = [(-.66, 0, .02), (-.20, 0, -.46), (.72, 0, .54)]; group([line(p, .20, _bright(), smooth=False)] + [ball(.20, _bright(), q) for q in p], (0, 0, 1.0), (0, 0, 10))


@scene
def set_settings():
    _near(); out = []
    for k in range(8): a = k * 45; out += [(r * math.cos(math.radians(a + d)), r * math.sin(math.radians(a + d))) for r, d in ((.70, -15), (.96, -9), (.96, 9), (.70, 15))]
    group([shape(out, .26, _blue(), bevel=.06), ring(.36, .10, _bright(), (0, -.16, 0)), disc(.33, .10, _deep(), (0, -.14, 0))], (0, 0, 1.0), (0, 0, 16))


@scene
def set_explore():
    _near(); group([disc(.90, .22, _white(), bevel=.03), ring(.90, .13, _blue(), (0, -.02, 0)), shape([(.50, .50), (.13, -.13), (-.13, .13)], .10, _bright(), (0, -.18, 0), bevel=.02), shape([(-.50, -.50), (-.13, .13), (.13, -.13)], .10, _deep(), (0, -.18, 0), bevel=.02), ball(.09, _white(), (0, -.26, 0))], (0, 0, 1.0), (0, 0, 14))


@scene
def set_sky():
    _near(); gold = _bright(); group([group([rod(.27, (-.80, 0, 0), (.30, 0, 0), _blue(), .33, bevel=.03), ring(.335, .06, gold, (.30, 0, 0), (0, 90, 0)), rod(.18, (-1.06, 0, 0), (-.80, 0, 0), gold, bevel=.02)], (.10, 0, .30), (0, -32, 0))] + [line([(0, 0, .10), (x, y, -.94)], .060, gold, smooth=False) for x, y in ((-.46, -.1), (.46, -.1), (0, .4))] + [ball(.15, gold, (0, 0, .12))], (0, 0, 1.0), (0, 0, 14))


@scene
def set_solar():
    _near(); group([ball(.56, _blue(), (0, 0, 0)), ring(.93, .085, _bright(), (0, 0, 0), (0, 0, 0))], (0, 0, 1.0), (24, -18, 0), 1.0)


@scene
def set_world():
    _near(); group([ball(.72, _blue(), (0, 0, 0))] + [ball(1, paint("#3fbf8a", .35, .6, .22), (.69 * math.cos(math.radians(e)) * math.sin(math.radians(a)), -.69 * math.cos(math.radians(e)) * math.cos(math.radians(a)), .69 * math.sin(math.radians(e))), (u, .07, v)) for a, e, u, v in ((-26, 22, .26, .22), (-8, -28, .18, .24), (34, 24, .28, .17), (40, -12, .14, .20))] + [*_arcs((.92,), -70, 110, 0, 0, 0, _bright(), .075), rod(.075, (.10, 0, -.90), (.10, 0, -1.10), _bright()), box((.80, .44, .11), _bright(), (.10, 0, -1.14), bevel=.05)], (-.06, 0, 1.12), (0, 0, 0), .92)


@scene
def set_chess():
    _near(); g = _bright(); lathe([(0, 0), (.62, 0), (.64, .10), (.56, .20), (.42, .28), (.36, .36), (.24, .62), (.20, 1.06), (.36, 1.14), (.36, 1.22), (.20, 1.26), (0, 1.26)], _blue()); ring(.60, .055, g, (0, 0, .15), (0, 0, 0)); ring(.345, .050, g, (0, 0, 1.18), (0, 0, 0)); ball(.37, _blue(), (0, 0, 1.56))


@scene
def set_graphs():
    _near(); g = _bright(); group(_bar((-.82, 0, -.80), (-.82, 0, .86), .085, _blue()) + _bar((-.82, 0, -.80), (.90, 0, -.80), .085, _blue()) + [line([(-.66 + k * .18, -.05, -.10 + .56 * math.sin(k * .80 - .6)) for k in range(9)], .10, g), ball(.15, _white(), (-.66 + 5 * .18 - .33, -.12, .47))], (0, 0, 1.0), (0, 0, 10))


@scene
def set_draw():
    _near(); group([plate(1.80, 1.34, _blue(), deep=.14, round_=.16, edge=.04), plate(1.58, 1.12, _white(), (0, -.07, 0), deep=.06, round_=.09), line([(-.54, -.14, -.22), (-.30, -.14, .24), (-.06, -.14, -.18), (.20, -.14, .20), (.48, -.14, -.10)], .070, _bright())] + _bar((-.50, .04, -.66), (-.66, .10, -1.02), .065, _bright()) + _bar((.50, .04, -.66), (.66, .10, -1.02), .065, _bright()), (0, 0, 1.20), (0, 0, 14), .96)


@scene
def set_physics():
    _near(); g, b = _bright(), _blue(); _bar((-.92, 0, 1.86), (.92, 0, 1.86), .085, b)
    for k, x in enumerate((-.33, 0, .33)): line([(x, 0, 1.84), (x, 0, .62)], .026, _white(), smooth=False); ball(.20, g, (x, -.02, .56))
    line([(.60, 0, 1.84), (1.06, 0, .78)], .026, _white(), smooth=False); ball(.20, g, (1.09, -.02, .72))


@scene
def set_molecules():
    _near(); o = (0, 0, 0); h = ((-.72, 0, -.50), (.72, 0, -.50)); group([ball(.50, _blue(), o)] + [ball(.31, _white(), p) for p in h] + [line([o, p], .11, _bright(), smooth=False) for p in h], (0, 0, 1.24), (0, 0, 12), 1.05)


@scene
def set_atom():
    _near(); group([ball(.27, _bright(), (0, 0, 0))] + [group([group([ring(.94, .060, _blue(), (0, 0, 0), (0, 0, 0)), ball(.14, _white(), (.94 * math.cos(math.radians(d)), .94 * math.sin(math.radians(d)), 0))], (0, 0, 0), (22, 0, 0))], (0, 0, 0), (0, t, 0)) for t, d in ((0, 215), (60, 330), (-60, 330))], (0, 0, 1.0))


@scene
def set_price():
    _near(); hole = [(.15 * math.cos(math.radians(d)), .60 + .15 * math.sin(math.radians(d))) for d in range(0, 360, 15)]
    group([shape([(-.60, -.96), (.60, -.96), (.60, .44), (.24, .96), (-.24, .96), (-.60, .44)], .20, _bright(), bevel=.07, holes=[hole]), ring(.19, .05, _blue(), (0, -.15, .60)), line([(0, -.1, .60), (.10, -.3, 1.02), (.44, -.1, 1.20), (.66, .1, .96)], .045, _white())] + _bar((-.28, -.18, .08), (.28, -.18, .08), .07, _deep()) + _bar((-.28, -.18, -.28), (.28, -.18, -.28), .07, _deep()) + _bar((-.28, -.18, -.62), (.02, -.18, -.62), .07, _deep()), (-.04, 0, .98), (0, -28, 8), .92)


@scene
def set_stock():
    _near(); group([box((1.50, 1.30, 1.16), _blue(), (0, 0, 0), bevel=.08), box((.30, 1.34, 1.20), _bright(), (0, 0, 0), bevel=.03), plate(.46, .28, _white(), (.44, -.68, -.32), deep=.04, round_=.04)], (0, 0, .96), (14, 0, 32), 1.02)


@scene
def set_instruments():
    _near(); group([box((2.0, .5, 1.50), _blue(), (0, .10, 0), bevel=.10)] + [box((.40, .30, 1.10), _white(), ((k - 1.5) * .435, -.20, -.14), bevel=.05) for k in range(4)] + [box((.23, .26, .64), _deep(), (x, -.36, .12), bevel=.05) for x in (-.435, 0, .435)] + _bar((-.84, -.20, .58), (.84, -.20, .58), .050, _bright()), (0, 0, 1.0), (0, 0, 12), .94)


@scene
def set_water():
    _near(); half = [(0, 1.0), (.14, .70), (.38, .30), (.58, -.06), (.64, -.36), (.52, -.70), (.28, -.90), (0, -.96)]; lathe([(x, z + 1.0) for x, z in reversed(_round(half))], paint("#2f86ff", .06, 1, .34)); _arcs((.40,), 190, 258, 0, .66, -.52, _white(), .050)


@scene
def set_places():
    _near(); half = [(0, -1.0), (.20, -.62), (.48, -.18), (.64, .20), (.62, .52), (.44, .80), (0, .96)]; lathe([(x, z + 1.04) for x, z in _round(half)], _bright()); ball(.26, _blue(), (0, -.52, 1.44), (1, .6, 1)); ring(.44, .045, _blue(), (0, 0, .07), (0, 0, 0))


@scene
def set_body():
    _near(); half = [(0, -.90), (.30, -.62), (.62, -.28), (.86, .08), (.90, .44), (.72, .72), (.44, .80), (.18, .68), (0, .46)]; out = half + [(-x, z) for x, z in half[-2:0:-1]]
    for _ in range(2): out = [p for k in range(len(out)) for a, b in ((out[k], out[(k + 1) % len(out)]),) for p in ((a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25), (a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75))]
    group([shape(out, .24, _blue(), bevel=.12), line([(-.66, -.27, .06), (-.30, -.27, .06), (-.12, -.27, .40), (.10, -.27, -.34), (.28, -.27, .06), (.66, -.27, .06)], .065, _bright(), smooth=False)], (0, 0, 1.0), (0, 0, 12))


@scene
def set_reasoning():
    _near(); g = _bright(); ball(.66, paint("#ffc24d", .12, 1, .55), (0, 0, 1.28)); lathe([(.36, .62), (.42, .74), (.50, .86)], paint("#ffc24d", .12, 1, .45)); [ring(.33, .070, _blue(), (0, 0, z), (0, 0, 0)) for z in (.54, .40, .26)]; ball(.22, _blue(), (0, 0, .14), (1, 1, .6)); line([(-.20, -.62, 1.10), (-.10, -.66, 1.34), (0, -.67, 1.16), (.10, -.66, 1.34), (.20, -.62, 1.10)], .035, _white())


@scene
def set_pulse():
    _near(); g, b = _bright(), _blue(); group([plate(1.80, 1.60, b, (0, 0, -.06), deep=.20, round_=.20, edge=.05), plate(1.60, 1.02, _white(), (0, -.10, -.24), deep=.06, round_=.10), *[line([(x, -.06, .62), (x, -.06, .98)], .085, g, smooth=False) for x in (-.46, .46)]] + [box((.24, .10, h), _bright() if k == 2 else _blue(), (-.42 + k * .42, -.17, -.66 + h / 2), bevel=.03) for k, h in enumerate((.34, .56, .78))], (0, 0, 1.0), (0, 0, 14))


@scene
def set_hands(): import hands as marble; marble.card(.52)


@scene
def set_workout(): stage(); athlete("jacks", .42, "shoulders arms", (0, .1, 0), 1.0, -84)


@scene
def set_reps(): stage(); athlete("squat", 1.15, "legs hips", (-.05, .1, .02), 1.22, -34); frame(-.02, .96, 1.62, 1.72, y=-.5)


@scene
def set_crossword():
    """The same as a sign: as small as a line of words, the long one reads as a satellite. OWL, OAK, KEY, LAY."""
    stage(eye=(0, -8.3, 4.9), look=(0, 0, .96)); parts = [plate(2.02, 2.02, NAVY, (0, .09, 0), deep=.14, round_=.16)]
    for z, row in enumerate(("OWL", "A A", "KEY")):
        for x, c in enumerate(row):
            if c == " ": continue
            gold = z == 0; at = ((x - 1) * .64, -.05 - .08 * gold, (1 - z) * .64); parts.append(plate(.59, .59, GOLD if gold else ICE, at, deep=.16, round_=.09, edge=.025)); parts.append(text(c, .46, NAVY if gold else PEARL, (at[0], at[1] - .10, at[2] - .01), deep=.05))
    group(parts, (0, 0, 1.0), (-18, 0, 15))


# ---------- SHOP-THINGS-1: what the Workshop built, in its list ----------
@scene
def set_shopapp():
    """An app: a phone with three keys and a gold one."""
    _near(); g = _bright(); things = [plate(1.24, 2.04, _blue(), deep=.20, round_=.24, edge=.06), plate(1.02, 1.62, NAVY, (0, -.10, .04), deep=.05, round_=.10), plate(.82, .36, _white(), (0, -.15, .58), deep=.05, round_=.08)]
    for x in (-.22, .22):
        for z in (.16, -.20): things.append(plate(.36, .28, ICE, (x, -.15, z), deep=.07, round_=.08, edge=.03))
    things.append(plate(.82, .28, g, (0, -.16, -.56), deep=.10, round_=.12, edge=.04)); group(things, (0, 0, 1.06), (0, 0, 16))


@scene
def set_shopscript():
    """A script: what it printed, coming out of its slot."""
    _near(); g = _bright(); saw = [(-.62, .70), (.62, .70)] + [(.62 - k * .155, -.86 - (.14 if k % 2 else 0)) for k in range(9)]
    things = [shape(saw, .05, _white(), (0, -.06, 0)), plate(1.84, .46, _blue(), (0, .04, .78), deep=.42, round_=.18, edge=.07), plate(1.44, .10, NAVY, (0, -.19, .64), deep=.05, round_=.04), ball(.07, g, (.70, -.20, .84))]
    things += [plate(w, .10, paint("#2f6fe0", .3, .6, .1) if k != 1 else g, (-.44 + w / 2, -.12, .34 - k * .26), deep=.05, round_=.05) for k, w in enumerate((.88, .60, .78, .46))]
    group(things, (0, 0, 1.06), (0, 0, 14))


@scene
def set_shopreport():
    """A finished long job: its report, with a gold seal."""
    _near(); g = _bright(); things = [plate(1.34, 1.84, _blue(), (.14, .10, .06), deep=.10, round_=.10), plate(1.34, 1.84, _white(), deep=.10, round_=.10)]
    things += [plate(w, .11, g if k == 0 else paint("#2f6fe0", .3, .6, .1), (-.48 + w / 2, -.08, .62 - k * .26), deep=.05, round_=.05) for k, w in enumerate((.66, .96, .84, .96, .44))]
    things += [disc(.36, .16, g, (.50, -.14, -.66), bevel=.05), line([(.34, -.25, -.66), (.46, -.25, -.79), (.68, -.25, -.52)], .050, NAVY, smooth=False)]
    group(things, (0, 0, 1.06), (0, 0, 14))


# ---------- CARD-NIGHT-1: cards that once showed a picture of the page itself, too dark or too small to read ----------
def grains(places, size, m):
    """Many small grains as one thing, each a little octahedron of its own size and turn."""
    v, f = [], []
    for x, y, z in places:
        r, n = size * random.uniform(.55, 1.25), len(v); a = random.uniform(0, 1.57); c, s = r * math.cos(a), r * math.sin(a)
        v += [(x + c, y + s, z), (x - s, y + c, z), (x - c, y - s, z), (x + s, y - c, z), (x, y, z + r), (x, y, z - r)]
        f += [(n + k, n + (k + 1) % 4, n + 4) for k in range(4)] + [(n + (k + 1) % 4, n + k, n + 5) for k in range(4)]
    me = bpy.data.meshes.new("grains"); me.from_pydata(v, [], f); me.update(); return kit._put(bpy.data.objects.new("grains", me), m, smooth=False)


@scene
def card_map():
    """A town at night from above, its windows lit, and the way to the gold pin."""
    stage(eye=(0, -6.95, 4.05), look=(0, .05, .56)); wide, deep = 3.5, 2.5; p = [box((wide, deep, .10), paint("#0d2a78", .3, .8, .05), (0, 0, .05), bevel=.05)]
    road = lambda a, m=paint("#ffb648", .5, 0, 1.0), r=.014: p.append(line([(x, y, .108) for x, y in a], r, m, smooth=False)); cols, rows = 9, 7; lit = [[], []]
    X = lambda x: (x - (cols - 1) / 2) * wide / cols; Y = lambda y: (y - (rows - 1) / 2) * deep / rows
    for x in range(1, cols): road([(X(x - .5), -deep / 2 + .03 + (2 * deep / rows if x == 7 else 0)), (X(x - .5), deep / 2 - .03)])
    for y in range(1, rows): road([(-wide / 2 + .03, Y(y - .5)), (X(7.5 if y > 1 else 6.5), Y(y - .5))])
    park = {(4, 3), (5, 3), (4, 2), (7, 5), (1, 1)}; water = {(8, k) for k in range(rows)} | {(7, 0), (7, 1)}
    for x in range(cols):
        for y in range(rows):
            if (x, y) in water: continue
            if (x, y) in park: p.append(box((.33, .30, .03), paint("#1f8f57", .6, .2, .10), (X(x), Y(y), .11), bevel=.012)); [p.append(ball(.045, paint("#37b36c", .6, .1, .10), (X(x) + random.uniform(-.12, .12), Y(y) + random.uniform(-.11, .11), .16))) for _ in range(4)] if (x, y) != (4, 3) else None; continue
            for dx in (-.08, .08):
                w, d = .135, random.uniform(.20, .28); tall = random.uniform(.10, .30) + (.42 if random.random() < .22 else 0) * (1 if y > 1 else .3); cx, cy = X(x) + dx, Y(y); m = random.choice(("#2c62d8", "#1d4fbf", "#4379e6", "#c9d6ee")); p.append(box((w, d, tall), paint(m, .3, .7, .03), (cx, cy, .10 + tall / 2), bevel=.008))
                for k in range(int(tall / .055)):
                    z = .135 + k * .055
                    for j in range(3): random.random() < .62 and lit[random.random() < .25].append(((cx + (j - 1) * .036, cy - d / 2 - .001, z), 0))
                    for j in range(4): random.random() < .55 and lit[0].append(((cx + (w / 2 + .001) * (1 if cx < 0 else -1), cy + (j - 1.5) * d / 4.6, z), 1))
    sea = paint("#0b63e0", .10, 1, .32); p += [box((wide / cols - .02, deep - .04, .012), sea, (X(8), 0, .106), bevel=.004), box((wide / cols, 2 * deep / rows - .03, .012), sea, (X(7) + .01, Y(.5) + .005, .106), bevel=.004)]
    p += [shape([(-.07, 0), (.07, 0), (.045, -.035), (-.045, -.035)], .05, PEARL, (X(8), Y(k), .155), bevel=.004) for k in (1.2, 4.4)] + [shape([(-.01, 0), (.055, 0), (-.01, .13)], .006, PEARL, (X(8), Y(k), .165), bevel=.002) for k in (1.2, 4.4)]
    for m, those in zip((paint("#ffb347", .5, 0, 2.6), paint("#9fd4ff", .5, 0, 2.2)), lit):
        v, f = [], []
        for (x, y, z), side in those:
            n = len(v); a, b = (0, .012) if side else (.012, 0); v += [(x - a, y - b, z - .014), (x + a, y + b, z - .014), (x + a, y + b, z + .014), (x - a, y - b, z + .014)]; f.append((n, n + 1, n + 2, n + 3))
        me = bpy.data.meshes.new("windows"); me.from_pydata(v, [], f); me.update(); p.append(kit._put(bpy.data.objects.new("windows", me), m, smooth=False))
    way = [(X(.5), -deep / 2 + .04), (X(.5), Y(1.5)), (X(2.5), Y(1.5)), (X(2.5), Y(2.5)), (X(3.5), Y(2.5)), (X(3.5), Y(3)), (X(4), Y(3))]; road(way, WARM, .034); pin = [lathe([(0, 0), (.06, .12), (.20, .40), (.31, .66), (.335, .80), (.30, .96), (.20, 1.08), (.08, 1.14), (0, 1.15)], GOLD, (X(4), Y(3), .14)), disc(.15, .10, NAVY, (X(4), Y(3) - .30, .94), (80, 0, 0))]
    pin[0].modifiers.clear(); pin[0].modifiers.new("round", "SUBSURF").render_levels = 2
    group(p + pin, (0, 0, .02), (0, 0, 13))


@scene
def card_places():
    """A lighthouse that is solid on one side and still the grains of its scan on the other."""
    import bmesh, numpy as np
    from mathutils import noise
    stage(eye=(0, -8.7, 2.5), look=(.10, 0, 1.06)); things = []; stone, leaf = paint("#8fa0c4", .8, .1), paint("#3cb56c", .7, .1, .04); bright = {stone: paint("#7fb4ff", .5, 0, .55), leaf: paint("#45c97c", .5, 0, .12)}
    def rock(r, tall, at, m, seed):
        o = ball(1, m); [setattr(v, "co", v.co * (1 + .30 * noise.noise(v.co * 1.7 + Vector((seed, 0, 0))) + .11 * noise.noise(v.co * 5 + Vector((seed, 3, 0))))) for v in o.data.vertices]; o.scale = (r, r * .8, tall); o.location = at; return o
    things += [rock(1.25, .40, (0, .05, .10), stone, 1), rock(.55, .34, (.72, -.18, .26), stone, 5), rock(.50, .30, (-.78, -.05, .24), stone, 9), rock(1.02, .22, (-.05, .05, .36), leaf, 3)]
    body = lambda z: .36 - .13 * z / 1.25
    for k in range(5): a, b = k * .25, (k + 1) * .25; things.append(lathe([(body(a), .46 + a), (body(b), .46 + b)], "#2c62d8" if k % 2 else "#f2f5ff", (-.02, 0, 0)))
    things += [lathe([(0, 1.71), (.33, 1.71), (.33, 1.76), (0, 1.76)], GOLD, (-.02, 0, 0)), ring(.32, .014, GOLD, (-.02, 0, 1.86), (0, 0, 0)), lathe([(.17, 1.76), (.17, 2.00)], paint("#ffd27a", .2, .5, 2.2), (-.02, 0, 0)), lathe([(.24, 2.00), (.20, 2.06), (.03, 2.24), (0, 2.25)], GOLD, (-.02, 0, 0)), *[rod(.011, (-.02 + .32 * math.cos(a), .32 * math.sin(a), 1.76), (-.02 + .32 * math.cos(a), .32 * math.sin(a), 1.86), GOLD) for a in (n * math.pi / 5 for n in range(10))]]
    things += [box((.44, .34, .26), "#f2f5ff", (-.66, -.12, .62)), shape([(-.28, 0), (.28, 0), (0, .22)], .40, "#ff8a3c", (-.66, -.12, .75)), box((.07, .02, .09), paint("#ffc35c", .4, 0, 2), (-.56, -.295, .63), bevel=.002), box((.07, .02, .09), paint("#ffc35c", .4, 0, 2), (-.74, -.295, .63), bevel=.002), box((.10, .03, .20), NAVY, (-.02, -.36, .58), bevel=.004)]
    for x, y, r in ((-1.0, .1, .12), (.52, -.34, .11), (.78, .0, .13), (.30, .42, .12), (-.34, -.42, .09)): things.append(ball(r, leaf, (x, y, .56), (1, 1, 1.3)))
    bpy.context.view_layer.update(); look = bpy.context.evaluated_depsgraph_get(); rng = np.random.default_rng(4); cut, lean = Vector((.10, 0, 1.0)), Vector((1, 0, .28)).normalized()
    for o in things:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(look)); me.transform(o.matrix_world); m = o.data.materials[0]; bpy.data.objects.remove(o); me.calc_loop_triangles()
        v = np.array([tuple(q.co) for q in me.vertices]); t = np.array([tuple(q.vertices) for q in me.loop_triangles]); A, B, C = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]; area = np.linalg.norm(np.cross(B - A, C - A), axis=1) / 2; many = int(area.sum() * 5200)
        pick = rng.choice(len(t), many, p=area / area.sum()); u, w = rng.random((2, many, 1)); over = (u + w) > 1; u, w = np.where(over, 1 - u, u), np.where(over, 1 - w, w); at = A[pick] + u * (B - A)[pick] + w * (C - A)[pick]
        far = (at - np.array(cut)) @ np.array(lean); stay = (far > -.02) & (rng.random(many) > far * .62); at, far = at[stay], far[stay]; at += rng.normal(0, 1, at.shape) * (.004 + .075 * far[:, None] ** 2) + np.outer(far ** 2, (.16, 0, .10))
        if len(at): grains(at.tolist(), .0115, bright.get(m, m))
        b = bmesh.new(); b.from_mesh(me); bmesh.ops.bisect_plane(b, geom=b.verts[:] + b.edges[:] + b.faces[:], plane_co=cut, plane_no=lean, clear_outer=True); b.to_mesh(me); b.free()
        if len(me.polygons): n = bpy.data.objects.new("solid", me); kit.S.collection.objects.link(n); me.materials.clear(); me.materials.append(m)


@scene
def card_pulse():
    """Thirty days as rings that lead back into the dark, and what was said on them."""
    stage(eye=(0, -8.9, 1.27), look=(0, 0, 1.14), blur=.03)
    for k in range(30):
        t = k / 29; r = 1.06 - .10 * t; y = -1.2 + 8.6 * t ** 1.25; x, z = .95 * t ** 1.6, 1.14 + .42 * t ** 1.6; c = "#ffb648" if k % 7 == 0 else "#2f8dff"; ring(r, .016 if k % 7 == 0 else .0085, paint(c, .4, 0, 1.25 * (1 - .75 * t)), (x, y, z))
    for a, d, w, h, m, n in ((158, 1, .62, .40, ICE, 2), (28, 2.2, .66, .42, PEARL, 3), (214, 3.0, .60, .38, GOLD, 2), (322, .6, .60, .38, ICE, 2), (96, 4.0, .62, .40, PEARL, 2), (265, 5.2, .60, .38, ICE, 2)):
        t = ((d + .3) / 8.6) ** .8; x, z = .95 * t ** 1.6 + .80 * math.cos(math.radians(a)), 1.14 + .42 * t ** 1.6 + .74 * math.sin(math.radians(a)); ink = PEARL if m == ICE else NAVY
        group([plate(w, h, m, deep=.05, round_=.07), *[plate(w * (.72 if j < n - 1 else .42), .042, ink, (-.0 if j < n - 1 else -w * .15, -.04, h * .22 - j * .10), deep=.02, round_=.02) for j in range(n)]], (x, d - .9, z), (0, 0, -math.cos(math.radians(a)) * 24))
    ball(.20, paint("#ffd58a", .4, 0, 3), (.95, 8.0, 1.56))


@scene
def card_water():
    """A bowl of light: one drop has fallen, and its rings run to the gold rim."""
    stage(eye=(0, -7.6, 3.5), look=(0, 0, .80)); n, R = 260, 1.52; v, f = [], []
    smooth = lambda o: o.modifiers.clear()
    high = lambda r: .070 * math.cos(r * 21) * math.exp(-r * 1.15) * min(1, (r * 3.2) ** 2 + .15)
    for i in range(n):
        for j in range(160): r, a = R * i / (n - 1), j * math.pi / 80; v.append((r * math.cos(a), r * math.sin(a), .66 + high(r) + .006 * math.sin(3 * a + r * 9)))
    for i in range(n - 1): f += [(i * 160 + j, i * 160 + (j + 1) % 160, (i + 1) * 160 + (j + 1) % 160, (i + 1) * 160 + j) for j in range(160)]
    me = bpy.data.meshes.new("water"); me.from_pydata(v, [], f); me.update(); kit._put(bpy.data.objects.new("water", me), kit._principled("water", Base_Color=(.004, .07, .32, 1), Roughness=.04, Coat_Weight=1, Coat_Roughness=.02, Emission_Color=(.0, .11, .60, 1), Emission_Strength=.22)[0]).modifiers.clear()
    lathe([(0, 0), (.50, 0), (.54, .05), (.50, .11), (.62, .16), (1.10, .30), (1.48, .52), (1.62, .74), (1.60, .80), (1.52, .76)], MARBLE); ring(1.59, .035, GOLD, (0, 0, .79), (0, 0, 0)); ring(.52, .028, GOLD, (0, 0, .11), (0, 0, 0))
    drop = kit._principled("drop", Base_Color=(.35, .75, 1, 1), Roughness=.03, Coat_Weight=1, Emission_Color=(.05, .45, 1, 1), Emission_Strength=.75)[0]
    smooth(lathe([(.165 * math.sin(a) * math.sin(a / 2) ** 1.3 * 1.25, .27 * (1 + math.cos(a))) for a in (k * math.pi / 40 for k in range(40, -1, -1))], drop, (0, 0, 1.40))); ball(.055, drop, (.02, 0, 1.16)); smooth(lathe([(.03 + .30 * math.exp(-k / 5.5) + .022 * math.exp(-(k - 22) ** 2 / 18), .64 + k * .0125) for k in range(25)] + [(.030, .952), (.016, .962), (0, .965)], drop))


# ---------- PROGRAM-3D-1: what each of the creative programs is for (wide cards: only the middle two thirds of the height show) ----------
def _paint(color, glow=.16): return paint(color, .14, 1, glow)


@scene
def program_krita():
    """A canvas with thick, wet paint: a sun over two hills, and the brush that made them."""
    stage(eye=(0, -7.0, 3.2), look=(0, 0, .86)); on = [plate(3.5, 1.72, PEARL, deep=.10, round_=.04), plate(3.62, 1.84, GOLD, (0, .07, 0), deep=.08, round_=.05)]
    for k, color in enumerate(("#123f9c", "#1d5fd0", "#3f8cf0", "#8cc0ff", "#ffc9a0", "#ff9a62")):   # the sky, stroke by stroke
        z = .74 - k * .19; on.append(line([(-1.62 + .05 * (k % 2), -.07, z), (-.8, -.08, z + .03), (.1, -.07, z - .03), (.9, -.08, z + .02), (1.62 - .06 * (k % 3), -.07, z)], .115, _paint(color), taper=[.8, 1, .95, 1, .55]))
    on += [disc(.30, .10, _paint("#fff0b0", .7), (.62, -.16, .12), bevel=.04)]
    on.append(plate(3.2, .62, _paint("#1a7a6c", .1), (0, -.07, -.52), deep=.06, round_=.05))
    for color, z, high, off in (("#2b8f7a", -.36, .22, 0), ("#14665f", -.52, .18, 1.6), ("#0c3f52", -.70, .10, 2.9)): on.append(line([(-1.62 + q * .36, -.15 - .03 * off, z + high * math.sin(q * .8 + off)) for q in range(10)], .15, _paint(color, .1), taper=[.7] + [1] * 8 + [.7]))
    on.append(line([(-.2, -.30, -.70), (.25, -.33, -.50), (.62, -.33, -.62), (.95, -.34, -.40)], .07, _paint("#ffd76a", .4), taper=[.3, 1, 1, .9])); group(on, (0, .1, .90), (-24, 0, 0), .86)
    group([rod(.055, (0, 0, .55), (0, 0, 1.9), paint("#1f55d6", .2, 1), r2=.032), rod(.068, (0, 0, .32), (0, 0, .58), GOLD, r2=.058), lathe([(0, 0), (.02, .02), (.07, .14), (.08, .24), (.064, .34)], _paint("#ffd76a", .4))], (.84, -.66, .64), (4, 38, 0), .9)


@scene
def program_gimp():
    """One picture, its layers floating over each other."""
    stage(eye=(0, -7.6, 2.9), look=(0, 0, .92)); w, h = 1.72, 1.24
    for k, (name, x, y) in enumerate((("photo-winter", -1.02, .62), ("photo-sea", 0, .10), ("photo-flowers", 1.02, -.42))): group(photo(name, w, h, .05, .45) + [ball(.045, GOLD, (sx * w / 2, -.05, sz * h / 2)) for sx in (-1, 1) for sz in (-1, 1)], (x, y, .94), (0, 0, 34))
    for z in (.32, 1.56): line([(-1.72, .16, z), (-.70, -.36, z), (.32, -.88, z)], .010, GOLD, smooth=False)


@scene
def program_inkscape():
    """A curve that is held by its points, and the nib that draws it."""
    stage(); m = _paint("#2f7bff", .5); dots = [(-1.66, .55), (-.86, 1.42), (-.10, .62), (.62, .52)]; line([(x, 0, z) for x, z in dots] + [(1.12, 0, 1.08)], .075, m)
    for (x, z), (dx, dz) in zip(dots[1:3], ((.58, .0), (.46, -.34))):
        line([(x - dx, -.08, z - dz), (x + dx, -.08, z + dz)], .014, GOLD, smooth=False); [ball(.062, GOLD, (x + s * dx, -.08, z + s * dz)) for s in (-1, 1)]
    for x, z in dots: group([plate(.20, .20, PEARL, deep=.12, round_=.02)], (x, -.08, z))
    nib = [(0, 0), (-.25, .52), (-.17, .92), (.17, .92), (.25, .52)]; hole = [(.062 * math.cos(-a), .48 + .062 * math.sin(-a)) for a in [k * 2 * math.pi / 24 for k in range(24)]]
    group([shape(nib, .09, GOLD, bevel=.025, holes=(hole,)), line([(0, -.07, .05), (0, -.07, .42)], .010, NAVY, smooth=False), plate(.40, .20, NAVY, (0, 0, .99), deep=.20, round_=.06), rod(.155, (0, 0, 1.06), (0, 0, 1.9), paint("#1f55d6", .2, 1), r2=.12)], (1.12, -.14, 1.02), (0, 42, 0), .92)
    for sx, color, z in ((-1.66, "#ffb52e", 1.30), (.40, "#ff6f91", 1.42)): group([shape([(.20 * (1 if q % 2 else .46) * math.sin(q * math.pi / 5), .20 * (1 if q % 2 else .46) * math.cos(q * math.pi / 5)) for q in range(10)], .09, _paint(color, .3), bevel=.02)], (sx, .3, z), (0, 0, 10 * sx))


@scene
def program_kdenlive():
    """Three tracks of a film on top of each other, and where it stands."""
    stage(eye=(-.6, -7.2, 3.0), look=(0, 0, .88)); on = []
    film_ = film(["photo-sea", "photo-balloons", "photo-winter", "photo-fireworks"], (0, 0, .62)); film_.scale = (.92, .92, .92); on.append(film_)
    for z, clips in ((-.12, ((-1.28, 1.02, "#ffb52e"), (-.02, 1.34, "#3f8cf0"), (1.24, .98, "#39c9a0"))),):
        for x, w, color in clips: on += [plate(w, .34, paint(color, .2, .9, .18), (x, 0, z), deep=.16, round_=.07, edge=.03), plate(w * .5, .05, PEARL, (x - w * .14, -.10, z), deep=.03, round_=.02)]
    on += [plate(3.74, .42, NAVY, (0, .02, -.58), deep=.12, round_=.07), wave(54, 3.5, .42, (0, -.07, -.58), r=.018)]
    on += [line([(.52, -.24, 1.12), (.52, -.24, -.86)], .024, GOLD, smooth=False), shape([(-.13, .12), (.13, .12), (.13, -.02), (0, -.15), (-.13, -.02)], .10, GOLD, (.52, -.24, 1.16), bevel=.02)]; group(on, (0, .1, .90), (-8, 0, 13), .80)


@scene
def program_audacity():
    """A sound between the cups of a pair of headphones, one part of it chosen."""
    stage(); wave(40, 3.7, 1.25, (0, .1, .80), gold=lambda u: .05 < u < .42, r=.030); cup = lambda s: group([disc(.36, .17, NAVY, bevel=.07), disc(.25, .05, ICE, (0, -.11, 0), bevel=.02), ring(.30, .030, GOLD, (0, -.09, 0))], (s * 1.34, -.25, .72), (0, 0, s * 52)); cup(-1); cup(1)
    line([(1.36 * math.cos(a), -.10 + .18 * math.sin(a), .92 + .86 * math.sin(a)) for a in [math.pi * k / 16 for k in range(17)]], .060, paint("#1f55d6", .2, 1))


@scene
def program_opentoonz():
    """A ball that bounces through five drawings."""
    stage(eye=(0, -7.8, 2.7), look=(0, 0, .90))
    for k in range(5):
        x = (k - 2) * .80; flat = k in (0, 4); z = -.30 + .62 * math.sin(math.pi * k / 4) - (.06 if flat else 0); s = (1.22, .62, .80) if flat else (.94, .62, 1.06)
        on = [plate(.86, 1.34, PEARL, deep=.03, round_=.06), line([(-.34, -.035, -.52), (.34, -.035, -.52)], .014, paint("#2c6ae8"), smooth=False), ball(.235, paint("#ff8a2e", .2, 1, .25), (0, -.10, z), s)] + [ball(.052, NAVY, (q * .085, -.245, z + .05), (.8, .5, 1.25)) for q in (-1, 1)] + [line([(-.07, -.25, z - .06), (0, -.262, z - .10), (.07, -.25, z - .06)], .013, NAVY)]
        on += [ball(.036, NAVY, (q * .22, -.02, .59), (1, .4, 1)) for q in (-1, 0, 1)]; group(on, (x, .32 + .12 * abs(k - 2), .86), (0, 0, 26))


if __name__ == "__main__":
    ap = argparse.ArgumentParser(); ap.add_argument("folder"); ap.add_argument("names", nargs="*"); ap.add_argument("--prints", default=str(PRINTS)); ap.add_argument("--clear", action="store_true"); ap.add_argument("--size", type=int, default=960); ap.add_argument("--spp", type=int, default=96); A = ap.parse_args(); PRINTS = Path(A.prints).resolve(); kit.CLEAR = A.clear
    for name in A.names or SCENES:
        if name == "hands" and not os.environ.get("MAKEHUMAN"): print("hands stays as it is: set MAKEHUMAN, see hands.py"); continue
        t = time.time(); SCENES[name](); shoot(Path(A.folder).resolve() / f"{name}.png", A.size, A.spp); print(f"{name} {time.time() - t:.0f}s", flush=True)
