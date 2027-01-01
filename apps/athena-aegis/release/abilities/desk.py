"""DESK-3D-1: what lies on the desk beside a page in Writer, seen from above.

    python release/abilities/desk.py <new empty folder> [name...]     then: python release/abilities/pieces.py --pack <folder> ui/assets/desk
"""
import math, sys
from pieces import PIECES
from toys import black, gold, smooth, white
from kit import *
from math import cos, pi, sin

ALL = {}
def desk(make): PIECES[f"desk_{make.__name__}"] = (make, 2.0, 420); ALL[f"desk_{make.__name__}"] = make; return make

@desk
def fountain():
    """A fountain pen, lying open."""
    b = white(); g = gold()
    group([rod(.088, (0, 0, .0), (0, 0, .98), b, r2=.060, bevel=.03), rod(.092, (0, 0, -.03), (0, 0, .05), g, bevel=.01), rod(.072, (0, 0, -.38), (0, 0, -.03), paint("#12264f", .16, 1, .08), r2=.088, bevel=.02), rod(.064, (0, 0, .95), (0, 0, 1.05), g, r2=.05, bevel=.02), ring(.071, .010, g, (0, 0, -.38), (0, 0, 0)),
        shape(smooth([(-.050, -.37), (.050, -.37), (.066, -.50), (.014, -.80), (-.014, -.80), (-.066, -.50)], 5), .03, g, (0, -.035, 0), bevel=.01), ball(.014, black(), (0, -.062, -.52)), line([(0, -.056, -.53), (0, -.054, -.78)], .005, black()), *[ring(.089, .006, g, (0, 0, z), (0, 0, 0)) for z in (.10, .125)]], (0, 0, -.11), (0, 22, 0), 1.0)

def _bend(t): return (.06 + .62 * t ** 1.55, 1.34 * t)

@desk
def quill():
    """An inkwell from above with a white feather in it."""
    w = white(); g = gold(); parts = []
    group([disc(.34, .20, white(), (0, 0, 0), bevel=.06), ring(.305, .03, g, (0, -.12, 0)), disc(.21, .12, g, (0, -.10, 0), bevel=.04), disc(.16, .04, paint("#060d24", .04, 1, .02), (0, -.155, 0), bevel=.01)], (-.42, 0, -.58))
    n = 44
    for side in (-1, 1):
        for k in range(n):
            t = .24 + .74 * k / (n - 1); x, z = _bend(t); x2, z2 = _bend(t + .02); a = math.atan2(z2 - z, x2 - x)
            long = (.25 if side < 0 else .17) * sin(pi * ((t - .18) / .86) ** .75) * (1 - .10 * ((k * 7) % 5 == 0)); lean = a + side * -.62
            tip = (x + long * 1.5 * cos(lean), z + long * 1.5 * sin(lean)); mid = (x + long * .8 * cos(lean - side * .16), z + long * .8 * sin(lean - side * .16))
            parts.append(line([(x, -.02, z), (mid[0], -.05, mid[1]), (tip[0], -.02, tip[1])], .021, w, taper=[1, 1.15, .35]))
    spine = [_bend(t) for t in (0, .2, .4, .6, .8, .98)]
    group(parts + [line([(x, -.06, z) for x, z in spine], .020, paint("#e6d3a8", .3, .8, .12), taper=[1.1, 1.1, 1, .8, .6, .3])], (-.48, -.20, -.58), (0, 0, 0), 1.06)

def shadow(file):
    """It lies on leather, so its shadow is in the picture: down and to the right, near and soft."""
    from PIL import Image, ImageFilter
    im = Image.open(file).convert("RGBA"); dark = Image.new("RGBA", im.size, (2, 6, 24, 0)); al = im.getchannel("A"); far = Image.new("L", im.size, 0); far.paste(al, (round(im.width * .018), round(im.width * .03)))
    dark.putalpha(far.filter(ImageFilter.GaussianBlur(im.width * .014)).point(lambda v: int(v * .62))); dark.alpha_composite(im); dark.crop(dark.getchannel("A").getbbox()).save(file)

if __name__ == "__main__":
    from pathlib import Path
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    import pieces
    pieces.render(out, [n if n.startswith("desk_") else f"desk_{n}" for n in sys.argv[2:]] or list(ALL))
    for file in sorted(out.glob("desk_*.png")): shadow(file)
