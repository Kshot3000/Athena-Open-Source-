"""MOON-REAL-1: the Moon over the halls is the real one, with its seas, not a white disc.

On a phone the halls lie darkened behind the cards, and there the plain disc was a grey dot beside the title.
`near_side(wide)` is the side that faces the Earth, as a picture wide x wide; halls.py hangs it in the sky. On its own this
puts it into halls that were rendered before:  python moons.py <folder of halls> [names...]
Wherever something stands in front of the disc it stays in front.
"""
import io
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

MAP = Path(__file__).resolve().parents[2] / "ui/vendor/planets/moon.webp"


def near_side(wide, tilt=-.35):
    """How light each dot of the disc is, .30 to 1, turned a little as it stands in the evening."""
    chart = np.asarray(Image.open(MAP).convert("L"), np.float32) / 255; h, w = chart.shape
    y, x = np.mgrid[0:wide, 0:wide].astype(np.float32); x = (x + .5) / wide * 2 - 1; y = 1 - (y + .5) / wide * 2
    x, y = x * np.cos(tilt) - y * np.sin(tilt), x * np.sin(tilt) + y * np.cos(tilt); z = np.sqrt(np.clip(1 - x * x - y * y, 0, 1))
    lon, lat = np.arctan2(x, np.maximum(z, 1e-4)), np.arcsin(np.clip(y, -1, 1))
    face = ndimage.map_coordinates(chart, [(.5 - lat / np.pi) * h - .5, (.5 + lon / (2 * np.pi)) * w - .5], order=1, mode="wrap")
    low, high = np.percentile(face[z > .2], (3, 97)); face = np.clip((face - low) / (high - low), 0, 1)
    return (.48 + .52 * face ** .75) * (.80 + .20 * z)


def disc(light):
    """Where the white disc is: left, top, wide, high, and the last row in which it is seen. None without one."""
    best = None; upper = light[: int(len(light) * .42)]
    for cut in (190, 198, 205, 212, 218, 224, 230):
        spots, many = ndimage.label(upper > cut)
        for nr, (rows, cols) in enumerate(ndimage.find_objects(spots), 1):
            top, bottom, left, right = rows.start, rows.stop, cols.start, cols.stop; w, h = right - left, bottom - top
            if not 30 < w < 120 or h < 12 or h > w * 1.3 or not .25 < (left + right) / 2 / light.shape[1] < .85: continue
            # Behind a beam only its upper part is seen: how wide the whole is follows from the part.
            wide = w if h > w / 2 else (w * w / 4 + h * h) / h; high = h if h > w * .9 else wide
            y, x = np.mgrid[top:bottom, left:right] + .5
            full = np.hypot((x - (left + right) / 2) / wide, (y - top - high / 2) / high) < .5
            fits = (full == (spots[rows, cols] == nr)).mean()
            if fits > .9 and (best is None or fits > best[0]): best = (fits, (left + right) / 2 - wide / 2 - 1, top - 1, wide + 2, high + 2, bottom)
    return best and best[1:]


def hang(picture):
    """The same picture with the real Moon where its white disc was, or None where there is none."""
    dots = np.asarray(picture.convert("RGB"), np.float32); light = dots.min(axis=2); place = disc(light)
    if not place: return None
    left, top, wide, high, last = place; face = ndimage.gaussian_filter(near_side(256), 256 / wide * .32); out = dots.copy()
    beam = last < top + high - 3
    for row in range(max(0, int(top)), min(len(dots), int(top + high) + 1)):
        if beam and row >= last: break
        for col in range(int(left), int(left + wide) + 1):
            x, y = (col + .5 - left) / wide, (row + .5 - top) / high
            if np.hypot(x - .5, y - .5) >= .5: continue
            here = min(1, max(0, (light[row, col] - 120) / 90)); light_here = face[min(255, int(y * 256)), min(255, int(x * 256))]
            out[row, col] = dots[row, col] * (1 - here) + np.array([255, 251, 240]) * light_here * here
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)), tuple(round(n) for n in place)


if __name__ == "__main__":
    home = Path(sys.argv[1])
    for file in sorted(home.glob("*.webp")):
        if sys.argv[2:] and file.stem not in sys.argv[2:]: continue
        was = file.stat().st_size; made = hang(Image.open(file))
        if not made: print(file.name, "no Moon"); continue
        for quality in range(86, 60, -2):
            out = io.BytesIO(); made[0].save(out, "WEBP", quality=quality, method=6)
            if out.tell() <= was * 1.06: break
        file.write_bytes(out.getvalue()); print(file.name, made[1], was, "->", out.tell(), "quality", quality)
