#!/usr/bin/env python3
"""Make the sharp planet pictures in ui/vendor/planets/4k.

Usage: python3 scripts/build-planets.py <scratch folder> [body ...]
Needs: pip install numpy pillow scipy

Fine detail comes from the global mosaics of the U.S. Geological Survey's
Astrogeology Science Center (public domain), read row by row from its open data
bucket. Colour and broad light and shade stay those of the small pictures in
ui/vendor/planets, so a body does not change its look when the sharp one loads.
The mosaics are uncompressed TIFF files with one row to a strip, some of them
6 GB large, so only the rows that are needed are fetched.
"""
import concurrent.futures as pool
import pathlib
import struct
import sys
import urllib.request

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

BUCKET = "https://asc-pds-services.s3.us-west-2.amazonaws.com/mosaic/"
PLANETS = pathlib.Path(__file__).resolve().parent.parent / "ui/vendor/planets"
WIDE, TALL, ROWS_EACH = 4096, 2048, 2
# file, and whether it starts half way round from the small picture
BODIES = {
    "moon": ("LRO_WAC_Mosaic_Global_303ppd.tif", False),
    "mars": ("Mars_Viking_MDIM21_Mosaic_global_232m.tif", False),
    "mercury": ("Mercury_MESSENGER_MDIS_Basemap_MD3Color_Mosaic_Global_665m.tif", False),
    "venus": ("Venus_Magellan_C3-MDIR_Colorized_Global_Mosaic_4641m.tif", False),
    "io": ("Io_GalileoSSI-Voyager_Global_Mosaic_ClrMerge_1km.tif", False),
    "europa": ("Europa_Voyager_GalileoSSI_global_mosaic_500m.tif", True),
    "ganymede": ("Ganymede_Voyager_GalileoSSI_Global_ClrMosaic_1435m.tif", True),
    "callisto": ("Callisto_Voyager_GalileoSSI_global_mosaic_1km.tif", True),
    "pluto": ("Pluto_NewHorizons_Global_Mosaic_300m_Jul2017_8bit.tif", True),
}


def fetch(url, start, size):
    for tries in range(5):
        try:
            ask = urllib.request.Request(url, headers={"Range": f"bytes={start}-{start + size - 1}"})
            return urllib.request.urlopen(ask, timeout=60).read()
        except OSError:
            if tries == 4:
                raise


def layout(url):
    """Width, height, bands kept together, bands kept apart, and where each strip starts."""
    head = fetch(url, 0, 16)
    order = "<" if head[:2] == b"II" else ">"
    big = struct.unpack(order + "H", head[2:4])[0] == 43
    if big:
        at = struct.unpack(order + "Q", head[8:16])[0]
        count, first, step, value = struct.unpack(order + "Q", fetch(url, at, 8))[0], at + 8, 20, 8
    else:
        at = struct.unpack(order + "I", head[4:8])[0]
        count, first, step, value = struct.unpack(order + "H", fetch(url, at, 2))[0], at + 2, 12, 4
    table, tags = fetch(url, first, count * step), {}
    size = {1: 1, 3: 2, 4: 4, 16: 8}
    letter = {1: "B", 3: "H", 4: "I", 16: "Q"}
    for i in range(count):
        entry = table[i * step:(i + 1) * step]
        tag, kind = struct.unpack(order + "HH", entry[:4])
        if kind not in size:
            continue
        many = struct.unpack(order + ("Q" if big else "I"), entry[4:4 + value])[0]
        raw = entry[4 + value:]
        if many * size[kind] > value:
            raw = fetch(url, struct.unpack(order + ("Q" if big else "I"), raw[:value])[0], many * size[kind])
        tags[tag] = np.frombuffer(raw[:many * size[kind]], dtype=order + letter[kind]) if kind != 1 else np.frombuffer(raw[:many], np.uint8)
    if int(tags.get(259, [1])[0]) != 1 or int(tags[278][0]) != 1:
        raise SystemExit(f"{url}: not one uncompressed row to a strip")
    bands, apart = int(tags.get(277, [1])[0]), int(tags.get(284, [1])[0]) == 2
    return int(tags[256][0]), int(tags[257][0]), bands, apart, tags[273].astype(np.int64)


def mosaic(name):
    """Brightness of a mosaic, averaged down to the size that is drawn."""
    url = BUCKET + name
    wide, tall, bands, apart, strips = layout(url)
    edges = np.linspace(0, wide, WIDE + 1).astype(int)
    total = np.zeros((TALL, WIDE), np.float32)
    jobs = [(row, int((row + (k + 0.5) / ROWS_EACH) * tall / TALL), band) for row in range(TALL) for k in range(ROWS_EACH) for band in range(bands if apart else 1)]

    def one(job):
        row, line, band = job
        together = 1 if apart else bands
        data = np.frombuffer(fetch(url, int(strips[band * tall + line]), wide * together), np.uint8)
        data = data.reshape(wide, together).mean(1)
        run = np.concatenate([[0], np.cumsum(data, dtype=np.float64)])
        return row, (run[edges[1:]] - run[edges[:-1]]) / np.diff(edges)

    with pool.ThreadPoolExecutor(24) as team:
        for row, line in team.map(one, jobs):
            total[row] += line
    return total * TALL / len(jobs)


def blur(image, much):
    if image.ndim == 3:
        return np.stack([blur(image[..., i], much) for i in range(image.shape[2])], 2)
    return gaussian_filter(image, much, mode=("nearest", "wrap"))


def fuse(body, light):
    """Colour of the small picture, fine detail of the mosaic."""
    small = np.asarray(Image.open(PLANETS / f"{body}.webp").convert("RGB").resize((WIDE, TALL), Image.BICUBIC)).astype(np.float32)
    if BODIES[body][1]:
        light = np.roll(light, WIDE // 2, 1)
    there = (blur((light > 2).astype(np.float32), 3) > 0.999).astype(np.float32)
    share = np.minimum(there, blur(there, 10) ** 2)
    if body == "pluto":  # only the side New Horizons flew past is sharp
        x, y = np.arange(WIDE), np.arange(TALL)
        near = np.clip((x - 700) / 260, 0, 1) * np.clip((3250 - x) / 300, 0, 1)
        share = share * np.roll(near, WIDE // 2)[None, :] * np.clip((1210 - y) / 60, 0, 1)[:, None]
    broad = blur(light * there, 14) / (blur(there, 14) + 1e-3)
    detail = np.clip((light + 3) / (broad + 3), 0.25, 2.6)
    share = share[..., None]
    return np.clip(small * (1 - share) + blur(small, 5) * detail[..., None] * share, 0, 255).astype(np.uint8)


def main():
    scratch = pathlib.Path(sys.argv[1])
    scratch.mkdir(parents=True, exist_ok=True)
    (PLANETS / "4k").mkdir(exist_ok=True)
    for body in sys.argv[2:] or BODIES:
        kept = scratch / f"{body}.npy"
        if not kept.exists():
            np.save(kept, mosaic(BODIES[body][0]))
        Image.fromarray(fuse(body, np.load(kept))).save(PLANETS / "4k" / f"{body}.webp", quality=76, method=5)
        print(body, (PLANETS / "4k" / f"{body}.webp").stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
