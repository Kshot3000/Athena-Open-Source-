#!/usr/bin/env python3
"""WORLD-SKY-1: makes ui/vendor/earth/stars-*.webp, the six sides of the sky
behind the Earth in the World view.

Every star a person can see without a telescope stands where it really is,
as bright as it looks and in its own colour (5,044 of them, ui/vendor/sky/star-data.mjs),
over the band of the Milky Way as the Gaia spacecraft counted it
(ui/vendor/sky/milky-way.webp, scripts/build-milky-way.py). Nothing is fetched.

The sides are laid out as the globe's engine wants them: x toward right
ascension 0, z toward the north pole of the sky, each picture upside down.

Usage: python3 scripts/build-world-sky.py [folder for a look at the whole sky]
Needs numpy and pillow.
"""
import pathlib
import re
import sys

import numpy as np
from PIL import Image

HERE = pathlib.Path(__file__).resolve().parent.parent / "ui/vendor"
# A PC gets the large sides: on a wide screen a star must still be a point. A phone gets the small ones.
SIZES = {"": 2048, "small-": 1024}
# The engine's sides: for a direction (x, y, z), across, down and toward the side.
SIDES = {
    "px": lambda x, y, z: (-z, -y, x), "mx": lambda x, y, z: (z, -y, -x),
    "py": lambda x, y, z: (x, z, y), "my": lambda x, y, z: (x, -z, -y),
    "pz": lambda x, y, z: (x, -y, z), "mz": lambda x, y, z: (-x, -y, -z),
}
# The way back: a spot on a side (across, down, both -1 to 1) to a direction.
BACK = {
    "px": lambda s, t: (1 + 0 * s, -t, -s), "mx": lambda s, t: (-1 + 0 * s, -t, s),
    "py": lambda s, t: (s, 1 + 0 * s, t), "my": lambda s, t: (s, -1 + 0 * s, -t),
    "pz": lambda s, t: (s, -t, 1 + 0 * s), "mz": lambda s, t: (-s, -t, -1 + 0 * s),
}


def stars():
    text = (HERE / "sky/star-data.mjs").read_text()
    rows = np.array([float(n) for n in re.search(r"export const STARS=\[([^\]]+)\]", text).group(1).split(",")]).reshape(-1, 4)
    ra, dec = np.radians(rows[:, 0]), np.radians(rows[:, 1])
    return np.stack([np.cos(dec) * np.cos(ra), np.cos(dec) * np.sin(ra), np.sin(dec)], 1), rows[:, 2], rows[:, 3]


def colour(bv):
    """A star's colour from its B-V index: blue-white at -0.3, white near 0.3, orange at 1.5."""
    t = 4600 * (1 / (0.92 * np.clip(bv, -0.4, 2.0) + 1.7) + 1 / (0.92 * np.clip(bv, -0.4, 2.0) + 0.62)) / 100
    red = np.where(t <= 66, 255, 329.7 * np.maximum(t - 60, 1) ** -0.1332)
    green = np.where(t <= 66, 99.47 * np.log(t) - 161.1, 288.1 * np.maximum(t - 60, 1) ** -0.0755)
    blue = np.where(t >= 66, 255, np.where(t <= 19, 0, 138.5 * np.log(np.maximum(t - 10, 1)) - 305))
    rgb = np.clip(np.stack([red, green, blue], 1), 0, 255) / 255
    # Kept gentle: the eye sees star colours as tints, not as paint.
    return 0.45 + 0.55 * rgb / rgb.max(1, keepdims=True)


def milky(name, band, size):
    """The Milky Way on one side, from the map of the whole sky (left edge: right ascension 0)."""
    tall, wide = band.shape[:2]
    spot = (np.arange(size) + 0.5) / size * 2 - 1
    s, t = np.meshgrid(spot, spot)
    x, y, z = BACK[name](s, t)
    far = np.sqrt(x * x + y * y + z * z)
    col = (np.arctan2(y, x) % (2 * np.pi)) / (2 * np.pi) * wide - 0.5
    row = (0.5 - np.arcsin(z / far) / np.pi) * tall - 0.5
    c0, r0 = np.floor(col).astype(int), np.clip(np.floor(row).astype(int), 0, tall - 2)
    fc, fr = (col - c0)[..., None], np.clip(row - r0, 0, 1)[..., None]
    a, b = band[r0, c0 % wide], band[r0, (c0 + 1) % wide]
    c, d = band[r0 + 1, c0 % wide], band[r0 + 1, (c0 + 1) % wide]
    found = (a * (1 - fc) + b * fc) * (1 - fr) + (c * (1 - fc) + d * fc) * fr
    # Faint where the stars are few, and it never hides the Earth's own light.
    # The tints are the ones of `spaceTint` in ui/stage-kit.mjs: blue at the edges, gold at the heart.
    light = found.mean(2, keepdims=True)
    ease = lambda a, b: (lambda n: n * n * (3 - 2 * n))(np.clip((light - a) / (b - a), 0, 1))
    tint = np.array([0.46, 0.80, 1.70]) * (1 - ease(0.05, 0.24)) + np.array([1.16, 0.86, 1.10]) * ease(0.05, 0.24)
    tint = tint * (1 - ease(0.20, 0.62)) + np.array([1.36, 0.98, 0.60]) * ease(0.20, 0.62)
    return (found * (0.34 + 0.42 * np.exp(-light * 9) + 1.7 * light) * tint + np.array([0.0047, 0.0118, 0.0353])) * 0.22


def side(name, band, where, mag, tint, size):
    out, grain = milky(name, band, size), size / 1024
    s, t, toward = SIDES[name](where[:, 0], where[:, 1], where[:, 2])
    seen = toward > 0
    s, t = np.where(seen, s / np.where(seen, toward, 1), 9), np.where(seen, t / np.where(seen, toward, 1), 9)
    # A little over the edge, so a star on a seam is whole on both sides.
    for i in np.nonzero((np.abs(s) < 1.03) & (np.abs(t) < 1.03))[0]:
        px, py = (s[i] + 1) / 2 * size - 0.5, (t[i] + 1) / 2 * size - 0.5
        light = 10 ** (-0.4 * mag[i])  # 1 for a star of magnitude 0
        # The eye squeezes brightness: five magnitudes are a hundred times the light and look like ten.
        peak, core, wide = min(2.5, 1.9 * light ** 0.58), (0.36 + 0.22 * min(2.0, light) ** 0.5) * grain, (1.2 + 1.3 * min(3.0, light) ** 0.5) * grain
        reach = int(np.ceil(wide * 3))
        x0, x1, y0, y1 = max(0, int(px) - reach), min(size, int(px) + reach + 2), max(0, int(py) - reach), min(size, int(py) + reach + 2)
        if x0 >= x1 or y0 >= y1:
            continue
        gx, gy = np.meshgrid(np.arange(x0, x1) - px, np.arange(y0, y1) - py)
        r2 = gx * gx + gy * gy
        # A sharp point, and around the bright ones a soft glow.
        spot = peak * np.exp(-r2 / (2 * core * core)) + min(0.10, 0.03 * light ** 0.8) * np.exp(-r2 / (2 * wide * wide))
        out[y0:y1, x0:x1] += spot[..., None] * tint[i]
    out = 1 - np.exp(-out * 1.15)  # bright stars round off, nothing cuts hard at white
    return Image.fromarray((np.clip(out, 0, 1) ** (1 / 2.2) * 255 + 0.5).astype(np.uint8)[::-1])


def main(look):
    band = (np.asarray(Image.open(HERE / "sky/milky-way.webp").convert("RGB"), np.float64) / 255) ** 2.2
    where, mag, bv = stars()
    tint = colour(bv)
    for prefix, size in SIZES.items():
        made = {}
        for name in SIDES:
            made[name] = side(name, band, where, mag, tint, size)
            made[name].save(HERE / f"earth/stars-{prefix}{name}.webp", quality=88, method=6)
            print(prefix + name, (HERE / f"earth/stars-{prefix}{name}.webp").stat().st_size)
        if look:
            cross = Image.new("RGB", (size * 4, size * 3))
            for name, (col, row) in {"mx": (0, 1), "pz": (1, 1), "px": (2, 1), "mz": (3, 1), "py": (1, 0), "my": (1, 2)}.items():
                cross.paste(made[name], (col * size, row * size))
            cross.save(pathlib.Path(look) / f"world-sky-{size}.png")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "")
