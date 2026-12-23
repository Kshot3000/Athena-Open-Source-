"""Say how the picture of Olympus is built, so the app can bring it to life.

    python release/derive_olympus_depth.py

Reads ui/assets/olympus/olympus-night.webp and writes olympus-depth.webp next
to it, a small picture whose colours are not for looking at:

- red: how near each part is, from the sky (0) to the arches in front (1)
- green: water that runs
- blue: firelight that flickers
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

from derive_phone_home import CUT, HEIGHT, HILL, WIDTH

OUT = Path(__file__).resolve().parents[1] / "ui" / "assets" / "olympus"
HIGH = (CUT[3] - CUT[1]) * 4
TOP, LEFT = HEIGHT - HIGH, WIDTH // 2 - (1060 - CUT[0]) * 4
ARCHES = [(690, 1890), (840, 1830), (965, 1800), (970, 1770), (1090, 1710), (1210, 1735), (1290, 1770), (1400, 1760), (1400, 2100), (690, 2100)]


def shape(points: list[tuple[int, int]], soft: float) -> np.ndarray:
    mask = Image.new("L", (WIDTH, HEIGHT), 0)
    ImageDraw.Draw(mask).polygon(points, fill=255)
    return np.asarray(mask.filter(ImageFilter.GaussianBlur(soft)), np.float32) / 255


def main() -> None:
    picture = np.asarray(Image.open(OUT / "olympus-night.webp").convert("RGB"), np.float32) / 255
    red, green, blue = picture[..., 0], picture[..., 1], picture[..., 2]
    fall = np.mgrid[0:HEIGHT, 0:WIDTH][0] / HEIGHT
    hill = shape([(LEFT + (x - CUT[0]) * 4, TOP + (y - CUT[1]) * 4) for x, y in HILL], 14)
    arches = shape(ARCHES, 18)
    near = hill * np.clip(.30 + (fall - .48) * .75, 0, .62)
    near = near * (1 - arches) + arches
    on_hill = hill > .5
    water = np.clip((blue - red - .28) / .25, 0, 1) * np.clip((green - .25) / .2, 0, 1) * on_hill * (fall > .6)
    fire = np.clip((red - blue - .06) / .22, 0, 1) * np.clip((red - .3) / .3, 0, 1) * on_hill
    soft = [Image.fromarray((part.clip(0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(blur)) for part, blur in ((near, 4), (water, 5), (fire, 7))]
    Image.merge("RGB", soft).resize((WIDTH // 2, HEIGHT // 2), Image.LANCZOS).save(OUT / "olympus-depth.webp", quality=80, method=6)


if __name__ == "__main__":
    main()
