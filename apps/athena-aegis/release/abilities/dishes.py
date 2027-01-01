"""DISH-3D-1: the finished dish, in Cooking: on the ideas to begin with, over a recipe, and when it is done.

    python release/abilities/dishes.py <new empty folder> [name...]     then: python release/abilities/pieces.py --pack <folder> ui/assets/dishes

A name is the picture's name in dish-things.mjs. They are seen 40 to 200 px high, from a little above, on a plate or in a bowl with a gold rim.
"""
import math, random, sys
import kit
from pieces import PIECES
from toys import P, black, cone, cos, gold, leafy, sin, smooth, stand, turned, white
from food import blue, glass
from kit import *

ALL = {}
def dish(make): PIECES[f"dish_{make.__name__}"] = (make, 2.5, 520); ALL[f"dish_{make.__name__}"] = make; return make
def served(things, size=1.0, at=(0, 0, 0), tilt=34): stand(things, size, (tilt, 0, 0), at)
def china(r=1.12, m=None):
    """A flat plate with a gold edge; its top is at z = 0."""
    return [lathe([(0, -.16), (r * .55, -.16), (r * .60, -.12), (r * .96, .04), (r, .08), (r * .97, .10), (r * .66, .0), (0, .0)], m or white()), ring(r * .985, .022, gold(), (0, 0, .085), (0, 0, 0))]
def deep(m=None, r=1.0):
    """A deep bowl; what is in it stands at z = 0."""
    return [lathe([(0, -.72), (r * .42, -.72), (r * .44, -.64), (r * .74, -.44), (r * .98, .06), (r, .16), (r * .93, .16), (r * .86, .0), (0, -.06)], m or blue()), ring(r * .965, .032, gold(), (0, 0, .16), (0, 0, 0))]
def filled(m, r=.88, z=.03): return lathe([(0, z), (r, z), (r, z - .05), (0, z - .05)], m)
def around(n, r, start=0): return [(r * cos(start + 360 * k / n), r * sin(start + 360 * k / n), start + 360 * k / n) for k in range(n)]
def strewn(n, r, seed=3):
    """Places on a round dish that do not touch: a sunflower's order."""
    return [(r * math.sqrt((k + .5) / n) * cos(k * 137.5 + seed * 31), r * math.sqrt((k + .5) / n) * sin(k * 137.5 + seed * 31), k * 73 + seed * 17) for k in range(n)]
def basil(x, y, z=.06, turn=0, size=.34): return leafy((x, y, z), (68, 0, turn), size)
def steam(z=.55):
    w = white(); return [line([(x, .2, z), (x + .09, .2, z + .22), (x - .07, .2, z + .44), (x + .04, .2, z + .68)], .034, w, taper=[.3, 1, 1, .2]) for x in (-.30, .02, .34)]
def strands(m, z=.02, r=.78, n=30, thick=.05):
    """Spaghetti, wound up."""
    random.seed(5); out = []
    for k in range(n):
        a, lift, size = k * 47, z + .30 * (k / n) ** 1.3, r * (1.06 - .62 * k / n); out.append(ring(size, thick, m, (.05 * sin(a), .05 * cos(a), lift), (9 * sin(a * 2), 9 * cos(a * 3), a)))
    return out

@dish
def soup():
    r = P("#e0431f", .24); served([*deep(), filled(r), line([(.46 * cos(a) * (1 - a / 1500), .46 * sin(a) * (1 - a / 1500), .05) for a in range(-40, 620, 24)], .034, P("#fff3dc", .3), taper=[.4] + [1] * 26 + [.4]), basil(.02, -.02, .08, 20, .40), basil(-.12, .06, .08, 140, .32)])
@dish
def stew():
    random.seed(2); b = P("#8a4420"); served([*deep(P("#c8323a")), filled(b), *[box((.24, .24, .20), P("#6a2f17"), (x, y, .08), (random.uniform(-20, 20), 20, t), bevel=.06) for x, y, t in strewn(7, .62, 1)], *[disc(.13, .10, P("#ff8a1e"), (x, y, .09), (12, 8, 0), bevel=.03) for x, y, t in strewn(6, .66, 2)], *[ball(.13, P("#f5d98b"), (x, y, .07), (1, 1, .7)) for x, y, t in strewn(6, .70, 4)], *[ball(.055, P("#58b848"), (x, y, .10)) for x, y, t in strewn(11, .72, 5)]])
@dish
def chili():
    served([*deep(), filled(P("#8f2413")), *[ball(.10, P("#5b1712"), (x, y, .06), (1.35, .85, .75)) for x, y, t in strewn(20, .76, 1)], *[ball(.07, P("#ffc730"), (x, y, .09), (1, .8, .8)) for x, y, t in strewn(13, .70, 6)], ball(.27, white(), (.04, -.02, .12), (1.1, 1, .6)), *[ring(.06, .022, P("#4fb446"), (x * .55 + .04, y * .55, .25), (20, 10, 0)) for x, y, t in strewn(6, .5, 3)]])
@dish
def curry():
    served([*deep(), ball(1, white(), (-.36, .10, .0), (.50, .66, .30)), *[ball(.045, P("#e6ecf7", .3), (-.36 + x * .6, .10 + y * .8, .26 - .18 * (x * x + y * y)), (1.9, 1, 1)) for x, y, t in strewn(20, .60, 2)], filled(P("#f0a21c"), .88, .02), *[box((.24, .20, .18), P("#ffd18a"), (.34 + x, -.06 + y, .11), (10, 12, t), bevel=.06) for x, y, t in strewn(6, .40, 1)], *[ball(.05, P("#58b848"), (.34 + x, -.06 + y, .12)) for x, y, t in strewn(7, .42, 5)], basil(.02, -.10, .20, 60, .30)])
@dish
def stirfry():
    m = black(); served([lathe([(0, -.50), (.44, -.50), (.80, -.26), (1.04, .10), (1.0, .14), (.76, -.18), (0, -.30)], m), ring(1.02, .03, gold(), (0, 0, .13), (0, 0, 0)), *[ball(.17, P("#3fa83f"), (x, y, .06), (1, 1, .8)) for x, y, t in strewn(6, .66, 1)], *[box((.44, .09, .09), P("#ef3b35"), (x, y, .13), (8, 14, t), bevel=.04) for x, y, t in strewn(7, .62, 2)], *[box((.44, .09, .09), P("#ffc62e"), (x, y, .15), (-10, 8, t), bevel=.04) for x, y, t in strewn(6, .66, 4)], *[box((.26, .20, .14), P("#e0a365"), (x, y, .13), (10, -12, t), bevel=.05) for x, y, t in strewn(8, .68, 5)], *[disc(.10, .06, P("#ff8a1e"), (x, y, .17), (14, 10, 0), bevel=.02) for x, y, t in strewn(6, .58, 7)]], .98)
@dish
def pancakes():
    c, e = P("#d98b35"), P("#f6d08a"); s = [lathe([(0, z), (r - .05, z), (r, z + .05), (r, z + .11), (r - .07, z + .17), (0, z + .17)], k, (dx, dy, 0)) for z, r, dx, dy, k in ((.0, .80, 0, 0, e), (.04, .76, 0, 0, c), (.20, .78, .03, .02, e), (.24, .74, .03, .02, c), (.40, .77, -.03, 0, e), (.44, .73, -.03, 0, c), (.60, .75, .01, .01, e), (.65, .71, .01, .01, c))]
    syrup = paint("#a24a0c", .06, 1, .22); drip = lambda a, low: line([(.50 * cos(a), .50 * sin(a), .83), (.70 * cos(a), .70 * sin(a), .80), (.80 * cos(a), .80 * sin(a), .66), (.80 * cos(a), .80 * sin(a), low)], .07, syrup, taper=[1, 1, .9, 1.1])
    served([*china(), *s, lathe([(0, .85), (.50, .85), (.56, .82), (0, .80)], syrup), *[drip(a, low) for a, low in ((-120, .16), (-92, .38), (-62, .10), (-30, .40), (-152, .44), (30, .5), (210, .5))], box((.30, .30, .14), P("#ffe27a", .3), (0, -.04, .93), (0, 0, 24), bevel=.04), *[ball(.10, P("#3c4fd0"), (x, y, .07)) for x, y in ((-.92, -.16), (.90, -.26), (.74, -.60))], *[cone(.13, (x, y, .03), (x, y, .24), P("#e62f3c"), .04) for x, y in ((-.74, -.56), (.95, .10))]], .92, (0, 0, -.28), 24)
@dish
def waffles():
    c = P("#d48a33"); grid = lambda z, t: [o for o in (lathe([(0, z), (.84, z), (.88, z + .05), (.84, z + .12), (0, z + .12)], P("#e8ab55")), *[box((1.62 * math.sqrt(1 - (k / .86) ** 2), .06, .08), c, (0, k, z + .14), bevel=.02) for k in (-.60, -.36, -.12, .12, .36, .60)], *[box((.06, 1.62 * math.sqrt(1 - (k / .86) ** 2), .08), c, (k, 0, z + .14), bevel=.02) for k in (-.60, -.36, -.12, .12, .36, .60)], ring(.84, .05, c, (0, 0, z + .12), (0, 0, 0)))]
    served([*china(), *grid(.02, 0), *grid(.24, 20), ball(.30, white(), (0, .02, .50), (1, 1, .74)), ball(.17, white(), (0, .02, .74), (1, 1, .9)), *[cone(.14, (x, y, .40), (x, y, .66), P("#e62f3c"), .04) for x, y in ((-.44, -.20), (.42, -.26), (.10, -.48))]], .96, (0, 0, -.14))
@dish
def pasta():
    served([*china(), *strands(P("#f4c552")), lathe([(0, .50), (.36, .45), (.56, .30), (.50, .24), (0, .36)], P("#d8321e")), *[ball(.13, P("#7a3518"), at) for at in ((-.12, -.08, .48), (.16, .02, .50), (.02, .18, .48))], *[ball(.03, white(), (x, y, .56)) for x, y, t in strewn(9, .24, 3)], basil(.02, -.16, .54, 20, .36), basil(-.10, -.14, .54, 150, .28)], 1, (0, 0, -.06))
@dish
def mac():
    m = P("#ffbf2e"); served([*deep(P("#c8323a")), filled(P("#ffb01f")), *[line([(x - .12 * cos(t), y - .12 * sin(t), .08), (x + .02 * sin(t), y - .02 * cos(t), .20), (x + .12 * cos(t), y + .12 * sin(t), .08)], .068, m) for x, y, t in strewn(34, .78, 2)], *[ball(.025, P("#d9822f"), (x, y, .24)) for x, y, t in strewn(16, .62, 4)]])
@dish
def lasagna():
    def sheet(z, m, d=.07, grow=0): return box((1.30 + grow, 1.0 + grow, d), m, (0, 0, z), bevel=.03)
    y, r, w = P("#f7d98c"), P("#c9301c"), P("#fff4dd"); served([*china(), *[o for k in range(3) for o in (sheet(.05 + k * .21, y), sheet(.12 + k * .21, r, .08, .03), sheet(.19 + k * .21, w, .05, .05))], sheet(.70, P("#ffb93a"), .10, .06), *[ball(.11, P("#c9661d"), (x * .9, y_ * .7, .75), (1.2, 1, .25)) for x, y_, t in strewn(7, .62, 2)], basil(0, 0, .80, 25, .40)], 1, (0, 0, -.16), 26)
@dish
def pizza():
    served([lathe([(0, -.06), (1.06, -.06), (1.12, .02), (1.10, .14), (1.0, .17), (.92, .09), (0, .07)], P("#dd9743")), lathe([(0, .10), (.90, .10), (.93, .07), (0, .06)], P("#ffcb45")), *[disc(.15, .05, P("#cf2a25"), (x, y, .12), (0, 0, 0), bevel=.02) for x, y, t in strewn(11, .76, 1)], *[ball(.13, P("#fff6e0"), (x, y, .11), (1.2, 1, .28)) for x, y, t in strewn(8, .74, 6)], *[basil(x, y, .15, t, .26) for x, y, t in strewn(5, .66, 3)], *[line([(0, 0, .135), (1.0 * cos(a), 1.0 * sin(a), .155)], .012, P("#b9611b")) for a in range(22, 360, 60)]], 1.04, tilt=46)
@dish
def salad():
    random.seed(4); g, h = P("#58bd48"), P("#8fdc5c"); served([*deep(white()), *[ball(.26, g if k % 2 else h, (x, y, .08 + .05 * (k % 3)), (1, .8, .30)) for k, (x, y, t) in enumerate(strewn(16, .74, 1))], *[ball(.13, P("#ec3b32"), (x, y, .24)) for x, y, t in strewn(6, .62, 2)], *[disc(.15, .05, P("#c9efa0"), (x, y, .24), (18, 12, 0), bevel=.02) for x, y, t in strewn(6, .64, 5)], *[box((.13, .13, .13), white(), (x, y, .28), (10, 20, t), bevel=.02) for x, y, t in strewn(6, .46, 7)], *[ring(.13, .024, P("#b46ad0"), (x, y, .27), (16, -12, 0)) for x, y, t in strewn(4, .56, 9)], *[ball(.07, P("#3b2a4a"), (x, y, .28)) for x, y, t in strewn(5, .52, 11)]])
@dish
def burger():
    f = P("#ffcd46"); stand([group([lathe([(0, -.70), (.70, -.70), (.80, -.60), (.80, -.44), (.74, -.40), (0, -.40)], P("#e8a04c")), lathe([(0, -.40), (.84, -.40), (.90, -.30), (.84, -.18), (0, -.18)], P("#6b3a20")), plate(1.34, 1.34, P("#ffc72e"), (0, 0, -.15), (90, 0, 45), deep=.05, round_=.03), lathe([(0, -.12), (.80, -.12), (.84, -.05), (.80, .02), (0, .02)], P("#ec3f38")), *[ball(.16, P("#57c04f"), (.80 * cos(a), .80 * sin(a), .05 + .02 * (k % 2)), (1, 1, .42)) for k, a in enumerate(range(0, 360, 20))], lathe([(0, .08), (.84, .08), (.88, .18), (.78, .42), (.50, .62), (0, .70)], P("#e8a04c")), *[ball(.035, P("#fff3d6"), (r * sin(a), -r * cos(a), z), (1, 1, .7)) for r, z, a in ((.60, .565, -40), (.60, .565, 10), (.62, .55, 55), (.34, .675, -20), (.30, .68, 40))]], (-.24, .05, .58), scale=.84), *china(1.2), *[box((.09, .09, .62), f, (.72 + x, -.16 + y, .20 + z), (a, b, 0), bevel=.02) for x, y, z, a, b in ((-.16, -.22, .02, 78, 60), (.12, .16, .10, 66, -70), (.20, -.10, .18, 72, 24), (-.06, -.10, .0, 60, 20), (.06, -.04, .08, 70, -30), (.14, .06, .04, 50, 40), (.0, .10, .16, 74, 10), (.10, -.16, .12, 80, 50), (-.10, .02, .14, 64, -50), (.04, -.20, .02, 86, -10))]], .92, (20, 0, 0), (0, 0, -.28))
@dish
def sandwich():
    w, c = P("#fff0cf"), P("#d9964a")
    def half(at, turn):
        tri = [(-.62, -.34), (.62, -.34), (0, .46)]; sl = lambda z, d, m, k=1.0: shape([(x * k, y * k) for x, y in tri], d, m, (0, 0, z), (0, 0, 0), bevel=.03); return group([sl(.0, .13, c), sl(.01, .11, w, .96), sl(.13, .06, P("#57c04f"), 1.09), sl(.20, .07, P("#ee4438"), 1.0), sl(.27, .05, P("#ffc72e"), 1.05), sl(.33, .07, P("#ff9db0"), 1.03), sl(.42, .13, c), sl(.46, .11, w, .95)], at, turn)
    served([*china(1.16), half((-.34, -.10, .10), (0, 0, 52)), half((.40, .16, .10), (0, 0, -128)), *[ball(.10, P("#3f9b3c"), (x, y, .08), (1.5, .8, .8)) for x, y in ((.30, -.66), (.50, -.58))]], 1, (0, 0, -.12))
@dish
def tacos():
    def taco(x):
        shell = shape([(.58 * cos(a), .58 * sin(a)) for a in range(0, 181, 9)], .05, P("#f2b441"), (x - .12, 0, .04), (90, 0, 90), bevel=.015), shape([(.58 * cos(a), .58 * sin(a)) for a in range(0, 181, 9)], .05, P("#f2b441"), (x + .12, 0, .04), (90, 0, 90), bevel=.015)
        fill = [ball(.11, P("#7a3f1c"), (x, .50 * cos(a), .04 + .50 * sin(a)), (.9, 1, 1)) for a in range(25, 160, 18)] + [ball(.10, P("#58bd48"), (x + .05 * (k % 2 * 2 - 1), .57 * cos(a), .06 + .57 * sin(a)), (.8, 1.2, .8)) for k, a in enumerate(range(20, 165, 16))] + [ball(.07, P("#ec3b32"), (x, .62 * cos(a), .10 + .60 * sin(a))) for a in range(34, 150, 28)]
        return [*shell, *fill]
    served([*china(1.16), group([o for x in (-.56, 0, .56) for o in taco(x)], (0, 0, 0), (0, 0, 20))], 1, (0, 0, -.18), 26)
@dish
def roast():
    m, d = P("#cf7a2a"), P("#a9541a"); served([*china(1.2), ball(1, m, (0, .06, .38), (.74, .52, .44)), ball(1, m, (.0, -.10, .44), (.52, .44, .40)), *[group([ball(.27, m, (0, 0, 0), (1, 1, 1.25)), cone(.20, (0, 0, .10), (0, 0, .52), m, .08), rod(.055, (0, 0, .48), (0, 0, .72), white(), bevel=.02), ball(.09, white(), (.04, 0, .74)), ball(.09, white(), (-.05, 0, .74))], (s * .54, -.28, .30), (34, s * 42, 0)) for s in (-1, 1)], *[ball(.17, P("#f4cf74"), at, (1, .9, .8)) for at in ((-.88, -.14, .12), (.90, -.10, .12), (-.70, -.56, .10), (.40, -.80, .10))], *[cone(.10, (x, y, .08), (x + .30, y - .06, .07), P("#ff8a1e"), .03) for x, y in ((-.42, -.78), (.62, -.58))], basil(-.10, -.80, .10, 30, .36), basil(.82, -.36, .10, 120, .30)], .94, (0, 0, -.16), 26)
@dish
def steak():
    out = smooth([(-.74, .06), (-.52, .46), (-.06, .52), (.38, .42), (.74, .26), (.66, -.16), (.26, -.34), (-.12, -.52), (-.56, -.34)], 7); served([*china(1.2), shape(out, .26, P("#6b2f1a"), (-.16, .10, .12), (0, 0, 14), bevel=.08), *[line([(-.16 + x - .22, .10 - .30 + y, .275), (-.16 + x + .22, .10 + .22 + y, .275)], .026, P("#351408")) for x, y in ((-.40, 0), (-.14, .02), (.12, .04), (.38, .06))], box((.22, .22, .10), P("#ffe27a", .3), (-.14, .12, .33), (0, 0, 20), bevel=.03), *[rod(.035, (.62 + .11 * k, -.56, .07), (.34 + .11 * k, .10 - .30, .09), P("#4fae3f")) for k in range(5)], *[ball(.15, P("#f4cf74"), at, (1, 1, .8)) for at in ((-.72, -.50, .10), (-.44, -.70, .10), (-.18, -.62, .10))]], .98)
@dish
def fish():
    f = P("#ff9166"); out = smooth([(-.80, -.02), (-.60, .26), (-.10, .32), (.42, .26), (.80, .10), (.78, -.14), (.36, -.26), (-.20, -.28), (-.62, -.22)], 7); served([*china(1.2), shape(out, .24, f, (0, .18, .12), (0, 0, 8), bevel=.08), *[line([(x, .18 - .24 + x * .12, .25), (x + .10, .18 + x * .12, .27), (x, .18 + .24 + x * .12, .25)], .018, P("#ffd9c4")) for x in (-.48, -.22, .04, .30, .54)], *[disc(.20, .05, P("#ffe14a"), at, (14, 6, 0), bevel=.02) for at in ((-.10, .16, .30), (.22, .22, .30))], *[ball(.14, P("#3fa83f"), (x, y, .12)) for x, y in ((-.62, -.44), (-.44, -.60), (-.70, -.62), (-.52, -.46))], ball(1, white(), (.42, -.54, .06), (.34, .26, .20)), basil(.06, .0, .30, 20, .30)], 1)
@dish
def eggs():
    b = P("#c64a38"); w = lambda at: [lathe([(0, .07), (.26, .07), (.38, .03), (.36, .0), (0, .0)], white(), at), ball(.17, P("#ffb400", .3), (at[0], at[1], .10), (1, 1, .72))]; served([*china(1.2), *w((-.34, .24, 0)), *w((.30, .32, 0)), *[line([(x, -.62 + .16 * k, .07), (x + .28, -.54 + .16 * k, .15), (x + .56, -.64 + .16 * k, .07), (x + .84, -.56 + .16 * k, .13)], .065, b) for k, x in ((0, -.62), (1, -.54))], shape(smooth([(-.30, -.28), (.30, -.28), (.32, .12), (.0, .32), (-.32, .12)], 5), .10, P("#d9964a"), (.74, -.26, .10), (0, 0, -24), bevel=.03)], 1, tilt=42)
@dish
def porridge():
    served([*deep(), filled(P("#ecd3a2"), .88, .04), *[ball(.11, P("#f6e2ba"), (x, y, .05), (1.3, 1, .4)) for x, y, t in strewn(18, .76, 2)], *[ball(.10, P("#3c4fd0"), (x - .30, y + .06, .13)) for x, y, t in strewn(7, .28, 1)], *[disc(.15, .06, P("#ffeaa0"), (.20 + .18 * k, .34 - .20 * k, .12), (16, 8, 0), bevel=.02) for k in range(4)], *[cone(.13, (x, y, .08), (x + .04, y - .05, .28), P("#e62f3c"), .04) for x, y in ((.02, -.40), (.26, -.48), (-.22, -.52))], line([(-.10, .0, .12), (.10, -.10, .13), (-.06, -.20, .13), (.14, -.26, .13)], .03, paint("#d98a12", .06, 1, .3))])
@dish
def cake():
    c, w = P("#7a3f22"), P("#fff0e0", .24); served([*china(1.12), *[lathe([(0, z), (.76, z), (.76, z + d), (0, z + d)], m) for z, d, m in ((.02, .24, c), (.26, .08, w), (.34, .24, c))], lathe([(0, .58), (.80, .58), (.84, .66), (.78, .74), (0, .74)], P("#ff9fb8", .2)), *[line([(.80 * cos(a), .80 * sin(a), .66), (.82 * cos(a), .82 * sin(a), .66 - l)], .065, P("#ff9fb8", .2)) for a, l in zip(range(0, 360, 20), (.14, .26, .18, .30, .12, .24) * 3)], *[ball(.10, w, (.60 * cos(a), .60 * sin(a), .78), (1, 1, .8)) for a in range(0, 360, 36)], *[ball(.085, P("#d5202f"), (.60 * cos(a), .60 * sin(a), .88)) for a in range(0, 360, 36)], ball(.14, P("#d5202f"), (0, 0, .82))], .96, (0, 0, -.28), 24)
@dish
def cookies():
    c = P("#d79a4e"); one = lambda at, turn=(0, 0, 0): group([lathe([(0, -.05), (.34, -.05), (.40, .0), (.34, .07), (0, .10)], c), *[ball(.055, P("#3e1d10"), (x, y, .085), (1, 1, .7)) for x, y, t in strewn(8, .28, at[0] * 7)]], at, turn); served([*china(1.16), one((-.46, .26, .08)), one((.42, .34, .08)), one((-.10, -.42, .08)), one((.60, -.30, .08)), one((-.66, -.30, .09)), one((.0, .10, .22), (8, 0, 30)), one((.22, -.14, .36), (4, 10, 80))], 1)
@dish
def pie():
    c, d = P("#e2a04c"), P("#c77f2f"); served([lathe([(0, -.30), (.74, -.30), (.98, .02), (1.02, .06), (.96, .08), (.0, .02)], paint("#cfdcf0", .2, .9, .16, .5)), lathe([(0, .10), (.86, .07), (.90, .0), (0, .0)], P("#b3202b", .24)), *[box((1.66 * math.sqrt(1 - (k / .92) ** 2), .15, .06), c, (0, k, .13), bevel=.02) for k in (-.60, -.30, 0, .30, .60)], *[box((.15, 1.66 * math.sqrt(1 - (k / .92) ** 2), .06), d, (k, 0, .17), bevel=.02) for k in (-.60, -.30, 0, .30, .60)], *[ball(.135, c, (x, y, .11), (1, 1, .7)) for x, y, t in around(24, .92)]], 1.02, tilt=42)
@dish
def bread():
    c, w = P("#cf8a3a"), P("#ffeac4")
    def slice_(at, turn): o = smooth([(-.34, -.30), (.34, -.30), (.38, .12), (.22, .34), (-.22, .34), (-.38, .12)], 5); return group([shape(o, .12, c, bevel=.03), shape([(x * .84, z * .84) for x, z in o], .06, w, (0, -.05, 0), bevel=.02)], at, turn)
    served([box((2.10, 1.20, .12), P("#8a5a2c"), (0, 0, -.06), bevel=.05), ball(1, c, (-.34, .20, .28), (.66, .40, .38)), *[line([(-.34 + x - .10, -.12, .46), (-.34 + x + .06, .14, .66), (-.34 + x + .16, .42, .52)], .04, P("#f7dca6")) for x in (-.32, -.08, .16)], slice_((.52, .10, .36), (-16, 0, -14)), slice_((.66, -.16, .30), (-34, 0, -14))], 1, (0, 0, -.10), 28)
@dish
def muffins():
    def one(x, y, top, s=1): return group([lathe([(0, -.36), (.30, -.36), (.42, .06), (0, .06)], P("#2f6fe6")), *[line([(.30 * cos(a), .30 * sin(a), -.35), (.425 * cos(a), .425 * sin(a), .05)], .022, P("#8fc4ff")) for a in range(0, 360, 24)], ball(.48, P("#dfa04a"), (0, 0, .12), (1, 1, .66)), *[ball(.065, top, (.34 * cos(a), .34 * sin(a), .30 + .05 * (k % 2))) for k, a in enumerate(range(10, 360, 52))], ball(.065, top, (.05, -.08, .44))], (x, y, .38 * s), scale=s)
    b = P("#3c3fc0"); served([*china(1.2), one(-.48, .12, b), one(.48, .18, b), one(.02, -.46, b)], .96, (0, 0, -.18), 22)
@dish
def sushi():
    def maki(x, y, m): return [rod(.24, (x, y, .02), (x, y, .36), P("#17352c")), rod(.205, (x, y, .03), (x, y, .375), white(), bevel=.02), rod(.10, (x, y, .1), (x, y, .39), m, bevel=.02)]
    def nigiri(x, y, m): return [ball(1, white(), (x, y, .14), (.34, .20, .17)), ball(1, m, (x, y - .01, .28), (.40, .20, .085)), *[line([(x + k - .04, y - .16, .32), (x + k + .05, y + .12, .35)], .014, P("#ffe3d4")) for k in (-.20, -.02, .16)]]
    served([box((2.16, 1.30, .10), P("#26304a", .1), (0, 0, -.05), bevel=.05), *maki(-.74, .24, P("#ff7a4d")), *maki(-.22, .30, P("#58bd48")), *maki(-.78, -.30, P("#58bd48")), *maki(-.26, -.24, P("#ff7a4d")), *nigiri(.52, .30, P("#ff8a5c")), *nigiri(.54, -.22, P("#e8404a")), ball(.10, P("#7ccf5a"), (.96, -.48, .08))], 1, (0, 0, -.06), 32)
@dish
def drink():
    stand([lathe([(0, -1.0), (.36, -1.0), (.40, -.94), (.54, .60), (.50, .60), (.0, .56)], P("#ff5b86", .22)), ring(.535, .03, glass("#eaf4ff", .3), (0, 0, .62), (0, 0, 0)), lathe([(0, .56), (.49, .56), (.40, .72), (0, .80)], white()), *[ball(.10, P("#3c4fd0"), at) for at in ((-.18, -.22, .76), (.06, -.30, .74))], cone(.15, (.24, -.14, .72), (.28, -.18, 1.0), P("#e62f3c"), .05), rod(.045, (-.08, .05, .5), (-.42, .10, 1.24), blue()), disc(.22, .05, P("#ffb52e"), (.54, -.02, .60), (80, 0, 30), bevel=.02)], .92, (16, 0, 0), (0, 0, -.10))

if __name__ == "__main__":
    from pathlib import Path
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    import pieces
    pieces.render(out, [n if n.startswith("dish_") else f"dish_{n}" for n in sys.argv[2:]] or list(ALL))
