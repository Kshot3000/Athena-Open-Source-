"""EXACT-CARD-1: what stands beside an answer the app worked out itself: her coin, dice, an abacus, a clock.

    python release/abilities/exact.py <new empty folder> [name...]     then: python release/abilities/pieces.py --pack <folder> ui/assets/exact

A name is the picture's name in ui/exact-answer.mjs. They are seen 30 to 70 px high on royal blue. `clock` and `leaf` look straight at us
and are empty: the page puts the hands and the date on them (exact-answer.mjs), so they always show what she says.
"""
import sys
from pieces import PIECES
from toys import P, cos, gold, sin, smooth, stand
from kit import *

ALL = {}
def exact(make): PIECES[f"exact_{make.__name__}"] = (make, 2.0, 200); ALL[f"exact_{make.__name__}"] = make; return make
def ivory(): return paint("#fbf1da", .26, .8, .16)
def blue(): return paint("#2465dc", .2, .9, .22)
def navy(): return paint("#14306e", .2, .9, .10)

# ---- Her coin: a helmet for heads, and the owl that stood on the coins of Athens for tails.
def _coin(relief, turn):
    g = gold(); stand([disc(.94, .18, g, bevel=.05), disc(.78, .05, navy(), (0, -.095, 0), bevel=.01), ring(.80, .030, g, (0, -.11, 0)), *[ball(.030, g, (.868 * sin(a), -.10, .868 * cos(a))) for a in range(0, 360, 12)], *relief], 1, turn)
@exact
def heads():
    g, pale = gold(), paint("#ffe6a8", .24, .8, .30, .4)
    helmet = smooth([(-.02, .42), (.20, .35), (.33, .16), (.39, -.06), (.45, -.24), (.33, -.25), (.31, -.40), (.25, -.60), (.05, -.55), (-.09, -.33), (-.34, -.45), (-.45, -.38), (-.37, -.12), (-.40, .16), (-.25, .36)], 6)
    eye = smooth([(.06, -.02), (.18, .06), (.31, .01), (.25, -.08), (.13, -.09)], 5)
    out, into = [(-.06 + .66 * cos(a), .0 + .66 * sin(a)) for a in range(38, 212, 6)], [(-.05 + .47 * cos(a), .01 + .46 * sin(a)) for a in range(208, 36, -6)]
    _coin([shape(helmet, .12, g, (0, -.15, -.04), bevel=.035, holes=[eye[::-1]]), shape(out + into, .10, pale, (0, -.13, -.04), bevel=.03), line([(.36, -.235, -.02), (.22, -.24, .12), (.02, -.24, .10), (-.14, -.235, -.02)], .018, pale)], (-4, 0, 10))
@exact
def tails():
    g, pale, dark = gold(), paint("#ffe6a8", .24, .8, .30, .4), navy()
    body = smooth([(0, -.58), (.22, -.46), (.34, -.16), (.34, .18), (.42, .46), (.20, .42), (0, .46), (-.20, .42), (-.42, .46), (-.34, .18), (-.34, -.16), (-.22, -.46)], 6)
    _coin([shape(body, .12, g, (0, -.15, 0), bevel=.04), *[o for s in (-1, 1) for o in (disc(.155, .05, pale, (s * .165, -.235, .20), bevel=.015), disc(.085, .05, dark, (s * .165, -.262, .20), bevel=.015), ball(.028, pale, (s * .165 + .025, -.295, .225)))],
        shape([(-.05, .10), (.05, .10), (0, -.03)], .07, pale, (0, -.26, 0), bevel=.012), *[ball(.034, pale, (x, -.235, z), (1, .6, 1.4)) for x, z in ((-.13, -.10), (0, -.10), (.13, -.10), (-.065, -.20), (.065, -.20), (-.13, -.30), (0, -.30), (.13, -.30), (0, -.40))],
        *[line([(s * .10, -.20, -.56), (s * .10, -.22, -.64)], .030, pale) for s in (-1, 1)], line([(-.60, -.13, .34), (-.50, -.14, .48), (-.34, -.13, .58)], .016, pale), *[ball(.055, pale, at, (1, .5, .55)) for at in ((-.62, -.14, .42), (-.50, -.15, .56), (-.44, -.15, .42))]], (-4, 0, 10))

# ---- Dice
SPOTS = {1: [(0, 0)], 2: [(-1, 1), (1, -1)], 3: [(-1, 1), (0, 0), (1, -1)], 4: [(-1, 1), (1, 1), (-1, -1), (1, -1)], 5: [(-1, 1), (1, 1), (0, 0), (-1, -1), (1, -1)], 6: [(-1, 1), (1, 1), (-1, 0), (1, 0), (-1, -1), (1, -1)]}
def _die(n):
    stand([box((1.40, 1.40, 1.40), ivory(), bevel=.24), *[ball(.21 if n == 1 else .155, gold() if n == 1 else blue(), (x * .36, -.685, z * .36), (1, .30, 1)) for x, z in SPOTS[n]]], 1, (-9, 0, 13))
for n in SPOTS:
    def make(n=n): _die(n)
    make.__name__ = f"die{n}"; exact(make)

# ---- Sums and measures
@exact
def abacus():
    g = gold(); m = [blue(), ivory(), paint("#4f9bff", .2, .9, .25)]
    stand([*[rod(.085, (x, 0, -.86), (x, 0, .86), g, bevel=.03) for x in (-.84, .84)], *[rod(.085, (-.90, 0, z), (.90, 0, z), g, bevel=.03) for z in (-.70, .70)], *[rod(.022, (-.84, 0, z), (.84, 0, z), g) for z in (-.38, 0, .38)],
        *[ball(.165, m[k], (x, 0, z), (.72, 1, 1)) for k, (z, xs) in enumerate(((.38, (-.66, -.42, -.18, .42, .66)), (0, (-.66, .18, .42, .66)), (-.38, (-.66, -.42, .42, .66)))) for x in xs]], 1, (-6, 0, 16))
@exact
def clock():
    k = P("#27334f"); group([disc(.92, .22, blue(), bevel=.06), disc(.75, .08, ivory(), (0, -.11, 0), bevel=.02), ring(.79, .050, gold(), (0, -.12, 0)), *[rod(.022 if a % 90 else .038, ((.60 if a % 90 else .55) * sin(a), -.155, (.60 if a % 90 else .55) * cos(a)), (.66 * sin(a), -.155, .66 * cos(a)), k) for a in range(0, 360, 30)]])
@exact
def leaf():
    group([plate(1.56, 1.66, blue(), (0, .07, -.06), deep=.16, round_=.14, edge=.04), plate(1.52, 1.56, ivory(), (0, -.02, -.07), deep=.10, round_=.12, edge=.02), shape([(-.76, .26), (.76, .26), (.76, .58), (.68, .70), (-.68, .70), (-.76, .58)], .14, blue(), (0, -.03, 0), bevel=.02), *[rod(.050, (x, -.10, .56), (x, -.10, .88), gold(), bevel=.02) for x in (-.40, .40)]])
@exact
def ruler():
    k = P("#27334f"); stand([group([plate(2.02, .74, ivory(), deep=.12, round_=.05, edge=.03), *[box((.03, .03, .30 if i % 4 == 0 else .18), k, (-.84 + .14 * i, -.075, .32 - (.15 if i % 4 == 0 else .09)), bevel=.005) for i in range(13)], *[box((.10, .15, .76), gold(), (x, 0, 0), bevel=.03) for x in (-1.0, 1.0)]], (0, 0, 0), (0, -38, 0))], .90, (-6, 0, 12))
@exact
def jug():
    glass, water = paint("#e6f2ff", .08, 1, .26), paint("#2f8bff", .08, 1, .40)
    stand([lathe([(0, -.80), (.44, -.80), (.50, -.74), (.56, .02), (0, .02)], water), lathe([(.56, .02), (.62, .62), (.66, .68), (.60, .70), (.54, .60), (.50, .03)], glass), ring(.635, .035, gold(), (0, 0, .69), (0, 0, 0)), line([(.55, 0, .42), (.88, 0, .36), (.90, 0, -.10), (.52, 0, -.34)], .070, glass), *[box((w, .04, .045), ivory(), (-.10, y, z), bevel=.01) for w, y, z in ((.34, -.50, -.52), (.22, -.52, -.34), (.34, -.545, -.16), (.22, -.585, .22), (.34, -.61, .42))]], .98, (8, 0, 14), (-.08, 0, .02))
@exact
def gauge():
    k = P("#27334f"); stand([disc(.90, .22, blue(), bevel=.06), disc(.74, .08, ivory(), (0, -.11, 0), bevel=.02), ring(.78, .050, gold(), (0, -.12, 0)), *[rod(.030, (.52 * sin(a), -.16, .52 * cos(a)), (.63 * sin(a), -.16, .63 * cos(a)), P("#e0303c") if a > 80 else k) for a in range(-120, 121, 30)], rod(.050, (0, -.18, 0), (.52 * sin(48), -.18, .52 * cos(48)), P("#e0303c"), .018, .01), ball(.095, gold(), (0, -.19, 0), (1, .6, 1))], 1, (-6, 0, 12))

if __name__ == "__main__":
    from pathlib import Path
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    import pieces
    pieces.render(out, [n if n.startswith("exact_") else f"exact_{n}" for n in sys.argv[2:]] or list(ALL))
