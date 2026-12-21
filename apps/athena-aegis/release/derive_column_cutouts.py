#!/usr/bin/env python3
"""Cut the stage columns free of their painted backdrop (APP-GUI-RICHNESS-1).

The approved column crops (assets/goddess/column-left.webp,
column-right.webp) are opaque rectangles: each carries a strip of
its own night sky, darker than the derived stage backdrop
(sanctuary-stage.webp). Seated over the backdrop they framed a
visible lighter rectangle in the middle of the stage, where the
canonical GO-TO reference (council/reviews/design_face/
go-to-gui-reference.png) runs one continuous sky and sea edge to
edge.

This script keys the sky out of the SAME approved pixels: per
row it estimates the backdrop colour from the strip's open side,
walks in from that side until it meets the marble (a run of
pixels clearly unlike the sky, so lone stars never count), and
keeps everything from there to the column's outer edge. The edge
profile is median-smoothed down the shaft and feathered, so the
marble silhouette stays crisp without stair-steps. No marble
pixel is repainted; only an alpha channel is added.

Run:  python3 release/derive_column_cutouts.py
Out:  ui/assets/goddess/column-left-cut.webp, column-right-cut.webp
"""
from pathlib import Path
from statistics import median

from PIL import Image, ImageFilter

GODDESS = Path(__file__).resolve().parent.parent / "ui" / "assets" / "goddess"
THRESH = 30      # colour distance that reads as marble, not sky
RUN = 4          # consecutive marble pixels needed (stars are 1-3px)
SMOOTH = 21      # rows in the median window for the edge profile (drops star glints)


def dist(a, b):
    return max(abs(a[0] - b[0]), abs(a[1] - b[1]), abs(a[2] - b[2]))


def edge_profile(im, open_side):
    """Per row: index of the marble edge, scanning in from open_side.
    Returns the count of column pixels measured from the outer edge
    (0 = the row is all sky)."""
    w, h = im.size
    px = im.load()
    xs = range(w - 1, -1, -1) if open_side == "right" else range(w)
    prof = []
    for y in range(h):
        ref_xs = list(xs)[:24]
        ref = tuple(int(median(px[x, y][c] for x in ref_xs)) for c in range(3))
        run, found = 0, None
        for i, x in enumerate(xs):
            if dist(px[x, y], ref) > THRESH:
                run += 1
                if run >= RUN:
                    found = i - RUN + 1
                    break
            else:
                run = 0
        prof.append(0 if found is None else w - found)
    half = SMOOTH // 2
    return [int(median(prof[max(0, y - half):y + half + 1])) for y in range(h)]


def cut(name, open_side):
    src = GODDESS / f"{name}.webp"
    im = Image.open(src).convert("RGB")
    w, h = im.size
    prof = edge_profile(im, open_side)
    alpha = Image.new("L", (w, h), 0)
    a = alpha.load()
    for y, n in enumerate(prof):
        span = range(0, n) if open_side == "right" else range(w - n, w)
        for x in span:
            a[x, y] = 255
    # Feather: a light blur, then pull the interior back to opaque so
    # only the silhouette's outer pixel or two go soft.
    alpha = alpha.filter(ImageFilter.GaussianBlur(1.1))
    alpha = alpha.point(lambda v: 255 if v > 200 else int(v * 255 / 200))
    out = im.convert("RGBA")
    out.putalpha(alpha)
    dst = GODDESS / f"{name}-cut.webp"
    out.save(dst, "WEBP", quality=90, method=6)
    print(f"wrote {dst} ({dst.stat().st_size} bytes)")


if __name__ == "__main__":
    cut("column-left", open_side="right")
    cut("column-right", open_side="left")
