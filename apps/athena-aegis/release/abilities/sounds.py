"""SOUND-3D-1: the instruments the Tuner knows and a thing for each style of the Beat maker.

    python release/abilities/sounds.py <new empty folder> [name...]     then: python release/abilities/pieces.py --pack <folder> ui/assets/sounds

A name is the id in tuner-source.mjs or beats-logic.mjs. They are seen 34 to 64 px high, so each has one clear outline.
"""
import sys
import kit
from pieces import PIECES
from toys import P, black, cos, gold, sin, smooth, stand, white
from kit import *

ALL = {}
def sound(make): name = make.__name__.strip("_"); PIECES[f"sound_{name}"] = (make, 2.5, 320); ALL[f"sound_{name}"] = make; return make
def sides(half): return smooth(half + [(-x, z) for x, z in half[-2:0:-1]])
TILT = (-6, 32, 14)

def strung(half, body, top, n, neck=.95, wide=.18, hole=None, effs=False, head=None, pegs=None, deep=.20, size=1.0, steel=False, back=None):
    """Something with a neck: its body hangs from z = .1 down, its neck goes up from there."""
    out, k = sides(half), black(); low = min(z for _, z in half); mid = low + (.1 - low) * .46; tip = .06 + neck; f = -deep / 2
    parts = [shape(out, deep, body, bevel=.05), shape([(x * .90, (z - mid) * .91 + mid) for x, z in out], .03, top, (0, f - .035, 0), bevel=.01)]
    if hole: parts += [disc(hole, .02, black(), (0, f - .055, -.16), bevel=.004), ring(hole * 1.12, .026, gold(), (0, f - .055, -.16))]
    if effs: parts += [line([(s * .20, f - .06, mid + .16), (s * .14, f - .06, mid + .08), (s * .21, f - .06, mid - .08), (s * .16, f - .06, mid - .16)], .026, k) for s in (-1, 1)] + [plate(.15, .30, k, (0, f - .09, low + .22), deep=.05, round_=.04)]
    parts += [plate(wide, neck + .12, back or k, (0, f - .06, .0 + neck / 2), deep=.06, round_=.03), box((.30, .06, .075), P("#ffe2b0") if effs else k, (0, f - .08, mid - .12 if effs else mid - .22), bevel=.02)]
    if effs: parts += [ball(.10, body, (0, f - .04, tip + .17)), rod(.06, (0, f - .03, tip - .1), (0, f - .03, tip + .14), body)]
    else: parts += [plate(wide * 1.35, .34, head or body, (0, f - .04, tip + .15), (-6, 0, 0), deep=.07, round_=.05)]
    rows = (pegs or n + 1) // 2; parts += [rod(.034, (s * wide * .6, f - .04, tip + .05 + .12 * r), (s * (wide * .6 + .13), f - .04, tip + .05 + .12 * r), k if effs else gold(), bevel=.01) for s in (-1, 1) for r in range(rows)]
    shine = P("#eaf2ff", .5) if steel else white(); parts += [rod(.0062, (x, f - .125, mid - .14), (x * .8, f - .11, tip + .04), shine) for x in [(j - (n - 1) / 2) * wide * .76 / max(n - 1, 1) for j in range(n)]]
    stand(parts, size, TILT, (0, 0, -.16 * size))
GUITAR = [(0, .12), (.26, .10), (.36, -.06), (.27, -.26), (.44, -.50), (.44, -.78), (.24, -.96), (0, -.98)]
BOW = [(0, .12), (.22, .11), (.34, -.04), (.23, -.22), (.23, -.34), (.38, -.50), (.42, -.74), (.26, -.94), (0, -.98)]

@sound
def guitar(): strung(GUITAR, P("#8a4317"), P("#f0a83e"), 6, hole=.15)
@sound
def bass(): strung([(0, .02), (.16, .12), (.40, .34), (.44, .18), (.28, -.08), (.38, -.40), (.44, -.72), (.22, -.90), (0, -.88)], P("#1747c4"), P("#2f74f2"), 4, neck=1.16, wide=.16, head=P("#1747c4"), steel=True, back=P("#5a3018"), size=.94)
@sound
def ukulele(): strung([(x * 1.06, z * .92) for x, z in GUITAR], P("#0f7f8c"), P("#39cfd6"), 4, neck=.66, wide=.19, hole=.14, size=1.12)
@sound
def violin(): strung(BOW, P("#8f3512"), P("#d8662a"), 4, neck=.72, wide=.15, effs=True, size=1.06)
@sound
def viola(): strung(BOW, P("#5f2410"), P("#a8481f"), 4, neck=.78, wide=.15, effs=True, size=1.04)
@sound
def cello():
    strung([(x * 1.16, z * 1.02) for x, z in BOW], P("#a65216"), P("#f09a3c"), 4, neck=.80, wide=.15, effs=True, size=.94); stand([rod(.02, (0, 0, -1.0), (0, 0, -1.34), P("#dfe9f8", .3), bevel=.005)], .94, TILT, (0, 0, -.15))
@sound
def banjo():
    f = -.10; k = P("#5a3018"); stand([disc(.50, .18, k, (0, 0, -.44), bevel=.03), disc(.46, .03, white(), (0, f - .01, -.44), bevel=.01), ring(.49, .045, gold(), (0, f, -.44)), *[ball(.035, gold(), (.52 * sin(a), f, -.44 + .52 * cos(a))) for a in range(0, 360, 30)], plate(.17, 1.16, k, (0, f - .05, .52), deep=.06, round_=.03), plate(.20, .32, k, (0, f - .03, 1.16), deep=.07, round_=.05), *[rod(.032, (s * .09, f - .03, z), (s * .22, f - .03, z), gold()) for s in (-1, 1) for z in (1.08, 1.22)], rod(.03, (-.06, f - .04, .52), (-.18, f - .04, .52), gold()), box((.24, .05, .07), P("#ffe2b0"), (0, f - .06, -.62), bevel=.015), *[rod(.0062, (x, f - .10, -.64), (x * .8, f - .10, 1.04), P("#eaf2ff", .5)) for x in (-.054, -.018, .018, .054)]], .98, TILT, (0, 0, -.14))
@sound
def mandolin(): strung([(0, .14), (.16, .06), (.34, -.16), (.44, -.44), (.36, -.74), (.16, -.90), (0, -.93)], P("#7a2f16"), P("#f4b55a"), 4, neck=.72, wide=.18, hole=.14, pegs=6, size=1.10)
@sound
def any_():
    stand([*[rod(.085, (s * .30, 0, -.06), (s * .30, 0, .96), paint("#dfe9f8", .14, 1, .2, .7), bevel=.03) for s in (-1, 1)], line([(.30 * cos(a), 0, -.06 - .34 * sin(a)) for a in range(0, 181, 12)], .085, paint("#dfe9f8", .14, 1, .2, .7)), rod(.09, (0, 0, -.38), (0, 0, -.98), gold(), bevel=.03), ball(.12, gold(), (0, 0, -1.02)), *[line([(s * (.34 + (.20 + q * .18) * cos(a)), 0, .66 + (.20 + q * .18) * sin(a)) for a in range(-48, 49, 12)], .035, paint("#8fe0ff", .2, .5, 1.1)) for s in (-1, 1) for q in (0, 1)]], 1.0, (-6, 14, 12), (0, 0, .04))

# ---- the styles ----
@sound
def lofi():
    b = P("#f2a65a"); stand([plate(1.90, 1.22, b, deep=.22, round_=.12, edge=.04), plate(1.62, .74, P("#fff3dd", .24), (0, -.13, .12), deep=.03, round_=.07), plate(1.62, .14, P("#e0554a"), (0, -.15, .36), deep=.03, round_=.03), plate(.98, .34, P("#2a3350", .08), (0, -.15, .02), deep=.03, round_=.16), *[q for s in (-1, 1) for q in (disc(.13, .05, white(), (s * .32, -.17, .02), bevel=.01), *[box((.05, .05, .09), P("#2a3350", .08), (s * .32 + .10 * cos(a), -.19, .02 + .10 * sin(a)), (0, 90 - a, 0), bevel=.01) for a in range(0, 360, 60)])], shape([(-.62, -.58), (-.52, -.30), (.52, -.30), (.62, -.58)], .08, P("#d98a3e"), (0, -.10, 0), bevel=.02), *[disc(.045, .03, black(), (x, -.17, -.48), bevel=.005) for x in (-.36, -.12, .12, .36)]], .98, (-8, -8, 18))
@sound
def hiphop():
    b = P("#24407e"); m = P("#dfe9f8", .24); cone_ = lambda x: [disc(.36, .05, m, (x, -.19, -.20), bevel=.02), disc(.29, .05, black(), (x, -.22, -.20), bevel=.02), ring(.19, .03, P("#3a86ff", .3), (x, -.25, -.20)), ball(.11, gold(), (x, -.24, -.20), (1, .5, 1))]
    stand([plate(2.0, 1.02, b, (0, 0, -.08), deep=.34, round_=.12, edge=.05), *cone_(-.60), *cone_(.60), plate(.46, .30, P("#8fe0ff", .5), (0, -.19, -.14), deep=.03, round_=.05), *[disc(.05, .06, gold(), (x, -.20, -.42), bevel=.01) for x in (-.14, 0, .14)], plate(1.70, .13, m, (0, -.19, .30), deep=.03, round_=.05), *[box((.05, .04, .09), P("#e0554a", .4), (-.66 + k * .12, -.215, .30), bevel=.01) for k in range(7)], line([(-.78, 0, .42), (-.78, 0, .68), (-.66, 0, .76), (.66, 0, .76), (.78, 0, .68), (.78, 0, .42)], .055, m)], .96, (-8, -6, 18), (0, 0, -.06))
@sound
def trap():
    tone = ("#ff5b6e", "#ffc247", "#39cfd6", "#8c6cff"); lit = {(0, 3), (1, 1), (2, 2), (3, 0), (3, 3)}
    stand([plate(1.72, 1.72, P("#1b2748"), deep=.24, round_=.14, edge=.05), *[plate(.33, .33, P(tone[(x + y) % 4], .9 if (x, y) in lit else .16) if (x, y) in lit else P("#4a5f9a", .12), ((x - 1.5) * .385, -.17, (y - 1.5) * .385), deep=.12, round_=.06, edge=.03) for x in range(4) for y in range(4)]], 1.0, (-30, -6, 20))
@sound
def house():
    k = black(); stand([plate(1.96, 1.44, P("#dfe6f4", .2), deep=.18, round_=.12, edge=.05), disc(.60, .08, k, (-.26, -.13, 0), bevel=.01), *[ring(r, .008, P("#5a6a90", .2), (-.26, -.175, 0)) for r in (.34, .42, .50)], disc(.22, .03, P("#ff5b6e"), (-.26, -.18, 0), bevel=.01), ball(.04, gold(), (-.26, -.20, 0)), disc(.12, .12, gold(), (.72, -.14, .48), bevel=.02), line([(.72, -.22, .48), (.70, -.22, -.08), (.50, -.22, -.34), (.20, -.21, -.26)], .038, gold()), plate(.14, .22, k, (.16, -.20, -.25), (0, 62, 0), deep=.06, round_=.02), plate(.09, .46, k, (.76, -.11, -.36), deep=.03, round_=.03), box((.18, .08, .08), P("#3a86ff"), (.76, -.13, -.30), bevel=.02)], .96, (-30, -4, 18))
@sound
def disco():
    import math, random; random.seed(4); cells = []; tones = [P(c, g) for c, g in (("#dff2ff", .55), ("#8fc8ff", .35), ("#4f86f0", .22), ("#ff9ad0", .45), ("#ffdf8a", .5), ("#b9a4ff", .4))]
    for j in range(-5, 6):
        up = j * 16; n = max(4, round(20 * cos(up)))
        for k in range(n):
            a = 360 * k / n + j * 5; r = .78; cells.append(box((2 * math.pi * r * cos(up) / n * .90, .05, .20), random.choice(tones[:3] * 3 + tones[3:]), (r * cos(up) * sin(a), -r * cos(up) * cos(a), r * sin(up)), (up * -1, 0, a), bevel=.008))
    stand([ball(.76, P("#274a92", .1)), *cells, lathe([(0, .76), (.14, .76), (.14, .88), (.05, .90), (.05, .96), (0, .96)], gold()), rod(.018, (0, 0, .94), (0, 0, 1.24), gold())], .96, (-8, 0, 14), (0, 0, -.14))
@sound
def rock():
    strung([(0, .02), (.14, .04), (.38, .36), (.46, .26), (.30, -.10), (.40, -.42), (.58, -.86), (.44, -.94), (.10, -.62), (0, -.60)], P("#b3122d"), P("#f2314e"), 6, neck=1.10, wide=.17, head=P("#b3122d"), steel=True, back=P("#5a3018"), size=.90)
    stand([box((.28, .06, .07), P("#dfe9f8", .24), (0, -.19, z), bevel=.015) for z in (-.08, -.26)], .90, TILT, (0, 0, -.144))
@sound
def reggaeton():
    drum = lambda x, h, r, c: group([lathe([(0, -.9), (r * .66, -.9), (r * .80, -.6), (r * 1.06, -.1), (r, h), (0, h)], P(c)), lathe([(0, h), (r * .96, h), (r * .92, h + .05), (0, h + .06)], P("#fff0d4", .24)), ring(r * 1.01, .045, gold(), (0, 0, h), (0, 0, 0)), ring(r * .80, .03, gold(), (0, 0, -.60), (0, 0, 0)), *[rod(.022, (r * 1.05 * sin(a), -r * 1.05 * cos(a), h), (r * 1.08 * sin(a), -r * 1.08 * cos(a), h - .34), gold()) for a in range(0, 360, 60)]], (x, 0, 0))
    stand([drum(-.46, .56, .42, "#ff7a3c"), drum(.48, .36, .46, "#1fa5a0")], .98, (22, 0, 0), (0, 0, .04))
@sound
def funk():
    g = gold(); path = [(-.44, 0, .92), (-.26, 0, .96), (-.12, 0, .84), (-.02, 0, .50), (.02, 0, .0), (.06, 0, -.50), (.20, 0, -.82), (.46, 0, -.84), (.62, 0, -.60), (.66, 0, -.20)]
    stand([line(path, .15, g, taper=[.26, .28, .32, .46, .62, .80, .95, 1.05, 1.15, 1.25]), lathe([(.18, -.24), (.22, -.06), (.32, .12), (.44, .20), (.42, .22), (.28, .12), (.16, -.1)], g, (.665, 0, .0), (0, 6, 0)), ball(.05, black(), (-.50, 0, .90), (1.9, .8, .8)), *[q for k in range(6) for q in (disc(.085, .05, P("#fff3dd", .24), (-.01 + k * .018, -.15 - k * .012, .42 - k * .17), bevel=.015), ring(.085, .016, g, (-.01 + k * .018, -.17 - k * .012, .42 - k * .17)))]], .98, (-8, 4, 14), (-.06, 0, 0))
@sound
def drumbass():
    k = black(); cone_ = lambda z, r: [ring(r, .05, gold(), (0, -.27, z)), disc(r * .95, .04, k, (0, -.25, z), bevel=.01), ring(r * .62, .05, P("#3a4a78", .12), (0, -.27, z)), ball(r * .34, P("#59c4ff", .9), (0, -.27, z), (1, .5, 1))]
    stand([box((1.24, .50, 1.92), P("#2a2f86"), bevel=.09), *cone_(-.36, .46), *cone_(.48, .27), *[ball(.035, gold(), (sx * .52, -.25, sz * .86)) for sx in (-1, 1) for sz in (-1, 1)], *[line([(s * (.64 + (.16 + q * .17) * cos(a)), -.1, -.1 + (.34 + q * .22) * sin(a)) for a in range(-52, 53, 13)], .035, paint("#8fe0ff", .2, .5, 1.1)) for s in (-1, 1) for q in (0, 1)]], .94, (-7, 0, 16))
@sound
def empty():
    b = P("#3b5ca8", .1); stand([plate(1.60, 1.60, P("#1b2748"), deep=.20, round_=.16, edge=.05), *[plate(.66, .66, b, (sx * .36, -.15, sz * .36), deep=.10, round_=.10, edge=.03) for sx in (-1, 1) for sz in (-1, 1) if (sx, sz) != (1, 1)], plate(.66, .66, gold(), (.36, -.17, .36), deep=.14, round_=.10, edge=.03), *[box(s, P("#3a2606", .05), (.36, -.27, .36), bevel=.02) for s in ((.34, .05, .09), (.09, .05, .34))]], 1.0, (-26, -6, 20))

if __name__ == "__main__":
    from pathlib import Path
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    import pieces
    pieces.render(out, [n if n.startswith("sound_") else f"sound_{n}" for n in sys.argv[2:]] or list(ALL))
