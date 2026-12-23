#!/usr/bin/env python3
"""Make ui/vendor/planets/moon-relief.webp: how steep the Moon's ground is.

Usage: python3 scripts/build-moon-relief.py <scratch folder>
Needs: pip install numpy pillow rasterio, and 2.2 GB of free space

Heights come from the laser altimeter of NASA's Lunar Reconnaissance Orbiter
(LOLA, 128 pixels a degree, public domain) in the open data bucket of the U.S.
Geological Survey. The upper half of the picture is how much the ground rises
toward the east, the lower half toward the north, both as rise over run:
grey 128 is level, and 0 and 255 are STEEPEST downward and upward. Light from
the side then falls into the craters as it does on the real Moon. Longitude 0
is in the middle, as in moon.webp.
"""
import pathlib
import sys
import urllib.request

import numpy as np
import rasterio
from PIL import Image
from rasterio.enums import Resampling

SOURCE = "https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/Lunar_LRO_LOLA_DEM_Global_128ppd_v04.cub"
OUT = pathlib.Path(__file__).resolve().parent.parent / "ui/vendor/planets/moon-relief.webp"
WIDE, TALL, STEEPEST, RADIUS = 3072, 1536, 0.5, 1737400.0


def main():
    file = pathlib.Path(sys.argv[1]) / "lola.cub"
    if not file.exists():
        urllib.request.urlretrieve(SOURCE, file)
    with rasterio.open(file) as data:
        height = data.read(1, out_shape=(TALL, WIDE), resampling=Resampling.average).astype(np.float64) * data.scales[0]
    height = np.roll(height, WIDE // 2, axis=1)  # the file starts at longitude 0
    step = np.pi * RADIUS / TALL
    lat = (0.5 - (np.arange(TALL) + 0.5) / TALL) * np.pi
    east = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) / (2 * step * np.maximum(np.cos(lat), 0.05)[:, None])
    north = np.zeros_like(height)
    north[1:-1] = (height[:-2] - height[2:]) / (2 * step)
    slopes = np.concatenate([east, north])
    print(f"height {height.min():.0f} to {height.max():.0f} m, slope 99.9% under {np.percentile(np.abs(slopes), 99.9):.2f}")
    grey = np.clip(np.round(128 + slopes / STEEPEST * 127), 0, 255).astype(np.uint8)
    Image.fromarray(grey, "L").save(OUT, quality=int(sys.argv[2]) if len(sys.argv) > 2 else 62, method=6)
    print(OUT.name, OUT.stat().st_size)


if __name__ == "__main__":
    main()
