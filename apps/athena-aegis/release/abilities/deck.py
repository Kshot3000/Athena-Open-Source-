"""DECK-3D-1: what a set of flash cards is about, on the back of its top card.

    python release/abilities/deck.py <new empty folder> [name...]     then: python release/abilities/pieces.py --pack <folder> ui/assets/deck

A name is the picture's name in ui/flash-things.mjs. They are seen about 90 px high on royal blue, so nothing in them is only dark blue.
"""
import sys
from math import cos, pi, radians, sin
from pieces import PIECES
from toys import P, black, gold, smooth, stand, turned, white
from kit import *

ALL = {}
def deck(make): PIECES[f"deck_{make.__name__}"] = (make, 2.0, 200); ALL[f"deck_{make.__name__}"] = make; return make
def sky(): return paint("#4f9bff", .2, .9, .25)
def ivory(): return paint("#fbf1da", .3, .6, .14)

def _bubble(w, h, m, at, tail):
    k = .22; out = [(-w / 2 + k, -h / 2), (w / 2 - k, -h / 2), (w / 2 - .03, -h / 2 + .06), (w / 2, -h / 2 + k), (w / 2, h / 2 - k), (w / 2 - .03, h / 2 - .06), (w / 2 - k, h / 2), (-w / 2 + k, h / 2), (-w / 2 + .03, h / 2 - .06), (-w / 2, h / 2 - k), (-w / 2, -h / 2 + k), (-w / 2 + .03, -h / 2 + .06)]
    return group([shape(smooth(out, 5), .24, m, bevel=.06), shape([(tail * w * .10, -h / 2 + .06), (tail * w * .36, -h / 2 + .06), (tail * w * .40, -h / 2 - .30)], .20, m, bevel=.04)], at)
@deck
def talk():
    stand([_bubble(1.34, .92, sky(), (-.26, .18, .42), -1), text("A", .62, white(), (-.26, -.04, .42), deep=.08), _bubble(1.30, .88, gold(), (.28, -.26, -.36), 1), *[ball(.10, ivory(), (.28 + x, -.46, -.36)) for x in (-.32, 0, .32)]], .86)
@deck
def times():
    stand([plate(1.56, 1.56, ivory(), deep=.28, round_=.30, edge=.05), group([box((1.02, .16, .24), gold(), bevel=.07)], (0, -.20, 0), (0, 45, 0)), group([box((1.02, .16, .24), gold(), bevel=.07)], (0, -.20, 0), (0, -45, 0))], 1, (-6, 0, 16))
def _lands():
    g = P("#4fb56a", .16); out = []
    for a, b, w, h in ((-40, 30, .36, .30), (-58, 6, .18, .22), (-22, -24, .22, .38), (22, 34, .44, .26), (30, -6, .28, .44), (62, 20, .26, .24), (74, -28, .20, .15)):
        r, u = radians(a), radians(b); out.append(group([ball(1, g, (0, 0, 0), (w, .07, h))], (.66 * sin(r) * cos(u), -.66 * cos(r) * cos(u), .66 * sin(u) + .10), (b * -1, 0, a)))
    return out
@deck
def globe():
    stand([ball(.68, paint("#2f7df0", .12, 1, .25), (0, 0, .10)), *_lands(), ring(.82, .045, gold(), (0, 0, .10), (90, 18, 0)), rod(.05, (.24, 0, .88), (-.24, 0, -.70), gold()), lathe([(0, -.98), (.46, -.98), (.48, -.90), (.16, -.80), (.10, -.64), (0, -.64)], gold())])
@deck
def capitol():
    w = ivory(); g = gold()
    stand([box((1.80, .70, .16), w, (0, 0, -.82), bevel=.03), box((1.60, .60, .12), w, (0, 0, -.70), bevel=.03), *[rod(.065, (x, -.20, -.64), (x, -.20, -.12), w, bevel=.01) for x in (-.66, -.40, -.14, .14, .40, .66)], box((1.46, .34, .54), paint("#b9c8e6", .4, .3, .10), (0, .10, -.38)), box((1.62, .62, .12), w, (0, 0, -.06), bevel=.03),
        shape([(-.50, 0), (.50, 0), (0, .24)], .50, w, (0, -.05, 0), bevel=.02), rod(.46, (0, .05, .0), (0, .05, .26), w, bevel=.03), ring(.46, .04, g, (0, .05, .27), (0, 0, 0)), ball(.44, sky(), (0, .05, .28), (1, 1, 1.06)), rod(.10, (0, .05, .70), (0, .05, .90), g, bevel=.02), ball(.07, g, (0, .05, .95))], .90)
@deck
def hat():
    b = paint("#2b3f78", .25, .9, .16); stand([lathe([(0, -.62), (.94, -.62), (.98, -.56), (.90, -.50), (.52, -.50), (.50, -.30), (.52, .30), (.60, .74), (.56, .80), (0, .80)], b), lathe([(.52, -.49), (.55, -.47), (.545, -.20), (.50, -.18)], gold()), *[group([shape([(r * sin(i * pi / 5), r * cos(i * pi / 5)) for i in range(10) for r in [(.24 if i % 2 == 0 else .10)]], .06, white(), bevel=.01)], (0, -.56, .18), (4, 0, 0))]], 1, (-10, -8, 12))
@deck
def saturn():
    stand([ball(.56, paint("#e8b25c", .3, .8, .22)), ring(.462, .03, P("#c98638", .16), (0, 0, .33), (0, 0, 0)), ring(.572, .028, P("#fbe0a8", .2), (0, 0, .02), (0, 0, 0)), ring(.482, .03, P("#c98638", .16), (0, 0, -.30), (0, 0, 0)), *[lathe([(a, -.014), (b, -.014), (b, .014), (a, .014), (a, -.014)], m) for a, b, m in ((.70, .84, ivory()), (.87, 1.02, gold()))]], 1, (20, -22, 0))
@deck
def flask():
    g = paint("#39d9a6", .08, 1, .55); stand([turned([(0, -.90), (.66, -.90), (.76, -.78), (.50, -.22), (.44, -.14)], g), lathe([(0, -.16), (.45, -.16), (.45, -.13), (0, -.13)], paint("#8ff5d2", .1, 1, .7)), lathe([(.44, -.14), (.20, .36), (.18, .60), (.27, .68), (.27, .74), (.17, .74)], paint("#dbeaff", .06, 1, .2)), ring(.24, .05, gold(), (0, 0, .46), (0, 0, 0)), *[ball(r, paint("#c9fff0", .1, 1, .8), at) for r, at in ((.12, (-.18, -.60, -.50)), (.08, (.14, -.58, -.38)), (.07, (.22, -.64, -.64)))], ball(.08, gold(), (.20, 0, .92))], .92)
@deck
def bone():
    w = ivory(); stand([rod(.17, (0, 0, -.60), (0, 0, .60), w, bevel=.02), *[ball(.27, w, (s * .20, 0, z * .68)) for s in (-1, 1) for z in (-1, 1)]], 1, (0, 38, 10))
@deck
def key():
    g = gold(); stand([plate(1.90, 1.16, paint("#2f6ee0", .2, .9, .2), deep=.26, round_=.26, edge=.06), *[ball(.17, g, (x, -.18, .24), (1, .6, 1)) for x in (-.60,)], box((.94, .18, .28), g, (.18, -.18, .24), bevel=.08), box((.94, .18, .28), ivory(), (-.18, -.18, -.24), bevel=.08), ball(.17, ivory(), (.60, -.18, -.24), (1, .6, 1))], .96, (-10, -8, 14))
@deck
def omega(): stand([text("Ω", 2.0, gold(), deep=.34, bevel=.03)], 1, (-4, 0, 18))
@deck
def roman(): stand([plate(1.80, 1.10, ivory(), deep=.26, round_=.10, edge=.05), text("XII", .96, gold(), (0, -.20, 0), deep=.14, bevel=.015), rod(.06, (-.92, -.02, .60), (.92, -.02, .60), gold()), rod(.06, (-.92, -.02, -.60), (.92, -.02, -.60), gold())], 1, (-6, 0, 16))
@deck
def temple():
    w = ivory(); g = gold()
    stand([box((1.84, .80, .12), w, (0, 0, -.82), bevel=.02), box((1.66, .70, .12), w, (0, 0, -.70), bevel=.02), *[rod(.10, (x, -.20, -.64), (x, -.20, .24), w, r2=.085, bevel=.01) for x in (-.66, -.22, .22, .66)], box((1.50, .30, .84), paint("#3f6fd0", .4, .3, .14), (0, .14, -.20)), box((1.70, .66, .14), w, (0, 0, .30), bevel=.02), box((1.74, .70, .05), g, (0, 0, .39), bevel=.01), shape([(-.90, 0), (.90, 0), (0, .46)], .62, w, (0, 0, .42), bevel=.02), disc(.10, .05, g, (0, -.35, .57))], .92)
@deck
def dna():
    a, b = gold(), sky(); n = 60; one = lambda s: [(s * .42 * sin(i / n * 2.3 * pi), .42 * s * cos(i / n * 2.3 * pi), -.94 + 1.88 * i / n) for i in range(n + 1)]
    p, q = one(1), one(-1); stand([line(p, .10, a), line(q, .10, b), *[rod(.045, p[i], q[i], ivory()) for i in range(4, n, 7)]], 1, (0, 18, 24))
@deck
def peak():
    m = P("#5f7fc4", .12); w = white()
    stand([lathe([(0, -.74), (.86, -.74), (.40, .18), (.06, .80), (0, .82)], m, solid=0), lathe([(.33, .32), (.345, .28), (.09, .81), (0, .88)], w), group([lathe([(0, -.74), (.58, -.74), (.24, -.06), (.03, .26), (0, .28)], P("#7f9fe0", .12)), lathe([(.17, .04), (.185, .01), (.06, .25), (0, .32)], w)], (.56, -.34, 0)), disc(1.0, .10, P("#4fb56a", .14), (.08, 0, -.78), (0, 0, 0))], .86)
@deck
def gavel():
    w = P("#a8622c", .16); g = gold(); head = group([rod(.28, (-.48, 0, 0), (.48, 0, 0), w, bevel=.05), *[rod(.31, (x - .06, 0, 0), (x + .06, 0, 0), g, bevel=.02) for x in (-.38, .38)], rod(.07, (0, 0, -.10), (0, 0, -1.26), w, bevel=.02), ball(.11, g, (0, 0, -1.28))], (-.16, 0, .42), (0, -42, 0))
    stand([head, lathe([(0, -.90), (.52, -.90), (.54, -.82), (.46, -.70), (0, -.70)], w, (-.42, -.10, 0)), ring(.50, .04, g, (-.42, -.10, -.78), (0, 0, 0))], .84)
@deck
def book():
    c = paint("#2f6ee0", .2, .9, .2); w = ivory(); half = lambda s: [group([box((.92, .07, 1.26), c, (s * .47, .08, 0), bevel=.03), box((.84, .14, 1.14), w, (s * .43, -.02, 0), bevel=.04), *[box((.56, .02, .045), P("#b9985a", .06), (s * .44, -.10, z), bevel=.008) for z in (.32, .16, 0, -.16, -.32)]], (0, 0, 0), (0, 0, s * 16))]
    stand([*half(-1), *half(1), shape([(-.06, 0), (.06, 0), (.06, -.44), (0, -.36), (-.06, -.44)], .03, P("#e0303c"), (.05, -.12, -.44), bevel=.005)], 1, (-14, 0, 0))
@deck
def mind():
    p = P("#f29ab0", .18); stand([*[ball(r, p, at, sc) for s in (-1, 1) for r, at, sc in ((.44, (s * .32, 0, .26), (.86, 1.1, .9)), (.36, (s * .38, .16, -.14), (.9, 1.1, .8)), (.28, (s * .40, -.28, .10), (1, 1, .9)), (.26, (s * .22, -.36, .40), (1, 1, 1)), (.22, (s * .20, -.44, .04), (1, 1, 1)), (.20, (s * .44, -.30, -.18), (1, 1, 1)))], ball(.22, p, (0, .30, -.42), (1.2, 1, .8))], 1.16, (14, 0, 30))
@deck
def palette():
    stand([shape(smooth([(-.90, 0), (-.66, .52), (0, .70), (.66, .50), (.90, .02), (.62, -.20), (.34, -.18), (.24, -.44), (-.16, -.66), (-.66, -.46)], 5), .16, P("#d79a52", .14), bevel=.05), *[ball(.15, P(c, .2), (x, -.16, z), (1, .6, 1)) for c, x, z in (("#e0303c", -.56, .10), ("#ffd23c", -.28, .40), ("#39b56a", .12, .48), ("#2f7df0", .50, .24), ("#a77bf0", -.46, -.24))], group([rod(.05, (0, 0, -.70), (0, 0, .40), P("#7d3f18")), rod(.075, (0, 0, .36), (0, 0, .58), gold()), ball(.09, P("#e0303c", .2), (0, 0, .70), (1, 1, 1.9))], (.20, -.30, .0), (0, 34, 0))])

if __name__ == "__main__":
    from pathlib import Path
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    import pieces
    pieces.render(out, [n if n.startswith("deck_") else f"deck_{n}" for n in sys.argv[2:]] or list(ALL))
