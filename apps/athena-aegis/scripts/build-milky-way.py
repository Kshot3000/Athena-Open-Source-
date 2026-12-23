#!/usr/bin/env python3
"""MILKY-1: makes ui/vendor/sky/milky-way.webp, the band of the Milky Way as it
really lies in the sky, from how many stars the Gaia spacecraft counted in each
direction (1.8 billion of them, ESA Gaia DR3).

The counts come from the public copy of the Space Telescope Science Institute.
Where the stars are, where dust hides them and both Magellanic Clouds are
measured. The colours are ours: warmer toward the middle of the galaxy and
where dust stands before the stars.

Usage: python3 scripts/build-milky-way.py <folder for downloads>
Needs numpy, pillow, scipy and astropy-healpix.
"""
import pathlib
import sys
import urllib.request

import numpy as np
from astropy_healpix import HEALPix
from PIL import Image
from scipy.ndimage import gaussian_filter

SOURCE = "https://stpubdata.s3.us-east-1.amazonaws.com/gaia/gaia_dr3/public/hats/gaia/point_map.fits"
OUT = pathlib.Path(__file__).resolve().parent.parent / "ui/vendor/sky/milky-way.webp"
WIDE, TALL, NSIDE = 2048, 1024, 256
# The copy holds the stars of one small region in Auriga three times over: 1,022,076
# rows more than the 1,811,709,771 of Gaia DR3, all of them in these order-6 pixels.
AGAIN, REAL = slice(1843 * 16, 1859 * 16), 1_811_709_771


def counts(folder):
    file = pathlib.Path(folder) / "point_map.fits"
    if not file.exists():
        urllib.request.urlretrieve(SOURCE, file)
    data = file.read_bytes()
    size = 12 * NSIDE**2 * 8
    start = next(at for at in range(2880, len(data), 2880) if data[at - 2880:at].rstrip(b" ").endswith(b"END") and at >= 5760)
    if len(data) < start + size:
        sys.exit("The file is cut short.")
    found = np.frombuffer(data, ">i8", 12 * NSIDE**2, start).astype(np.float64)
    extra, there = found.sum() - REAL, found[AGAIN].sum()
    found[AGAIN] *= max(0.3, 1 - extra / there)
    return found


def smooth(flat, degrees):
    """A blur that is as wide near the poles as at the equator, and joins at the edges."""
    out, step = np.empty_like(flat), 180 / TALL
    down = gaussian_filter(flat, (degrees / step, 0), mode="nearest")
    for row in range(TALL):
        lat = np.radians(90 - (row + 0.5) * step)
        out[row] = gaussian_filter(down[row], min(WIDE / 6, degrees / step / max(np.cos(lat), 0.02)), mode="wrap")
    return out


def main(folder):
    sky = HEALPix(nside=NSIDE, order="nested")
    # Left edge: right ascension 0. It grows to the right. North is up.
    ra = np.radians((np.arange(WIDE) + 0.5) * 360 / WIDE)
    dec = np.radians(90 - (np.arange(TALL) + 0.5) * 180 / TALL)
    lon, lat = np.meshgrid(ra, dec)
    from astropy import units as u
    flat = sky.interpolate_bilinear_lonlat(lon.ravel() * u.rad, lat.ravel() * u.rad, counts(folder)).reshape(TALL, WIDE)
    # Few stars mean a grainy count: there a wider look is truer than a sharp one.
    trust = np.clip((np.log10(np.maximum(flat, 1)) - 2.9) / 0.7, 0, 1)
    flat = flat * trust + smooth(flat, 1.6) * (1 - trust)
    level = np.log10(np.maximum(flat, 1))
    print("stars in a patch of 0.05 square degrees:", [int(v) for v in np.percentile(flat, [1, 25, 50, 75, 95, 99.9])])
    light = np.clip((level - 2.75) / (4.85 - 2.75), 0, 1) ** 2.3
    # Toward the middle of the galaxy (17h 45.7m, -29.0 degrees).
    mid = np.arccos(np.clip(np.sin(lat) * np.sin(np.radians(-29.0)) + np.cos(lat) * np.cos(np.radians(-29.0)) * np.cos(lon - np.radians(266.4)), -1, 1))
    warm = np.exp(-(np.degrees(mid) / 38) ** 2)
    dust = np.clip(smooth(level, 2.2) - level, 0, 0.35) / 0.35 * np.clip(light * 6, 0, 1)
    red = np.clip(warm * 0.75 + dust * 0.6, 0, 1)[..., None]
    tint = np.array([0.66, 0.78, 1.0]) * (1 - red) + np.array([1.0, 0.80, 0.56]) * red
    picture = np.clip(light[..., None] * tint, 0, 1) ** (1 / 2.2)
    grain = np.random.default_rng(3).random(picture.shape) - 0.5
    Image.fromarray(np.clip(picture * 255 + grain + 0.5, 0, 255).astype(np.uint8)).save(OUT, quality=93, method=6)
    print(OUT.name, OUT.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else sys.exit(__doc__))
