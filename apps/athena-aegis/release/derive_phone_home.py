"""Make the two pictures of the phone's home screen (PHONE-ORB-1).

    python release/derive_phone_home.py <real-esrgan-x4.onnx> <three-globe img folder>

Needs numpy, Pillow and onnxruntime. Both pictures are made from what is
already ours or free to use; nothing is drawn while the app runs.

- olympus-night.webp: the temple on its cliff from Athena's own artwork
  (ui/assets/athena.jpg), made finer with Real-ESRGAN (a build tool, not
  shipped), darkened, under a plain night sky.
- earth-light.webp: two grey maps, one above the other. Above: land and sea.
  Below: the lights of cities at night. The maps are NASA's (Blue Marble, Black
  Marble, topography), from the npm package three-globe, folder example/img.
"""
from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from derive_athena_face import finer

UI = Path(__file__).resolve().parents[1] / "ui"
OUT = UI / "assets" / "olympus"
CUT = (880, 150, 1229, 540)          # the hill in athena.jpg
SIZE = WIDTH, HEIGHT = 1400, 2100
NIGHT = np.array((5, 11, 20), np.float32)
# The outline of the hill and its temples, in dots of athena.jpg.
HILL = [(730, 430), (830, 405), (860, 380), (897, 360), (900, 336), (932, 330), (952, 332), (956, 304), (995, 295),
        (1016, 279), (1062, 272), (1113, 266), (1164, 290), (1164, 340), (1180, 356), (1210, 355), (1245, 360),
        (1330, 370), (1330, 660), (730, 660)]


def rgb(*values: float) -> np.ndarray:
    return np.array(values, np.float32)


def blend(below: np.ndarray, above: np.ndarray, share: np.ndarray) -> np.ndarray:
    return below * (1 - share[..., None]) + above * share[..., None]


def olympus(model: str) -> Image.Image:
    hill = finer(Image.open(UI / "assets" / "athena.jpg").convert("RGB").crop(CUT), model)
    wide, high = hill.size
    outline = Image.new("L", hill.size, 0)
    ImageDraw.Draw(outline).polygon([((x - CUT[0]) * 4, (y - CUT[1]) * 4) for x, y in HILL], fill=255)
    outline = np.asarray(outline.filter(ImageFilter.GaussianBlur(3)), np.float32) / 255

    y, x = np.mgrid[0:HEIGHT, 0:WIDTH].astype(np.float32)
    fall, top, left = y / HEIGHT, HEIGHT - high, WIDTH // 2 - (1060 - CUT[0]) * 4
    low = np.clip(fall / .62, 0, 1) ** 1.8
    sky = blend(np.broadcast_to(NIGHT, (HEIGHT, WIDTH, 3)), rgb(13, 44, 78), low)
    glow = np.exp(-(((x - WIDTH / 2) / 620) ** 2 + ((y - top - 580) / 330) ** 2))
    sky = sky + glow[..., None] * rgb(14, 52, 84)
    # Soft banks of cloud, and stars where there are none.
    chance = np.random.default_rng(4)
    noise = np.zeros((HEIGHT, WIDTH), np.float32)
    for grain, share in ((5, .5), (10, .27), (20, .14), (40, .09)):
        rough = (chance.random((grain + 2, int(grain * .62) + 2)) * 255).astype(np.uint8)
        noise += np.asarray(Image.fromarray(rough).resize(SIZE, Image.BICUBIC), np.float32) / 255 * share
    cloud = np.clip((noise - .47) / .22, 0, 1) ** 1.4 * np.clip((fall - .12) / .3, 0, 1) * np.clip((.8 - fall) / .1, 0, 1)
    sky = blend(sky, rgb(62, 112, 156) * (.45 + .55 * low[..., None]), cloud * .55)
    stars = np.zeros((HEIGHT, WIDTH), np.float32)
    for _ in range(520):
        a, b, light = chance.integers(2, WIDTH - 2), int(chance.random() ** 1.5 * HEIGHT * .6), chance.random() ** 5 * .9 + .12
        stars[b, a] = max(stars[b, a], light)
        if light > .55:
            stars[b - 1:b + 2, a - 1:a + 2] = np.maximum(stars[b - 1:b + 2, a - 1:a + 2], light * .45)
    sky += (stars * (1 - cloud) * (1 - np.clip((fall - .35) / .25, 0, 1)))[..., None] * rgb(190, 225, 255)

    start, end = max(0, left), min(WIDTH, left + wide)
    shown, painted = np.zeros((HEIGHT, WIDTH), np.float32), np.zeros((HEIGHT, WIDTH, 3), np.float32)
    shown[top:, start:end] = outline[:, start - left:end - left]
    painted[top:, start:end] = np.asarray(hill, np.float32)[:, start - left:end - left]
    shown *= (np.clip((x - start) / 150, 0, 1) * np.clip((end - x) / 150, 0, 1)) ** .8
    painted = painted * .60 + painted.mean(2, keepdims=True) * rgb(.02, .07, .13)
    out = blend(sky, painted, shown)
    # Mist at its feet, then the dark that the Ask bar sits on.
    mist = np.exp(-((fall - .9) / .07) ** 2) * (.35 + .65 * noise) * .3
    out = blend(out, rgb(36, 82, 124), mist)
    out = blend(out, np.broadcast_to(NIGHT, out.shape), np.clip((fall - .86) / .13, 0, 1) ** 1.2)
    return Image.fromarray(out.clip(0, 255).astype(np.uint8))


def earth(maps: Path) -> Image.Image:
    size = 1024, 512

    def read(path: Path, mode: str = "L") -> np.ndarray:
        return np.asarray(Image.open(path).convert(mode).resize(size, Image.LANCZOS), np.float32) / 255

    land, day = 1 - read(maps / "earth-water.png"), read(UI / "vendor" / "planets" / "earth.webp")
    height, night = read(maps / "earth-topology.png"), read(maps / "earth-night.jpg", "RGB")
    height /= np.percentile(height, 99.7)
    # The sea stays under .4 and land above .46, so one map holds both.
    ground = land * (.46 + .54 * np.clip(.6 * height + .45 * day, 0, 1)) + (1 - land) * .4 * np.clip(day * 2, 0, 1)
    lights = np.clip((night[..., 0] - .16) * 1.9, 0, 1) ** .8 * land
    return Image.fromarray((np.vstack([ground, lights]).clip(0, 1) * 255).astype(np.uint8)).convert("RGB")


def main() -> None:
    olympus(sys.argv[1]).save(OUT / "olympus-night.webp", quality=82, method=6)
    earth(Path(sys.argv[2])).save(OUT / "earth-light.webp", quality=80, method=6)


if __name__ == "__main__":
    main()
