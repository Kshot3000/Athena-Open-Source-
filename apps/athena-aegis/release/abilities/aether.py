"""AETHER-1: the sea of clouds the path of Coding blocks hangs over, seen from above by night, open in the middle.
Real depth without Blender: a block of cloud, lit by a low warm lamp and the cool Moon, looked through from above.

    python release/abilities/aether.py ui/assets/code/aether.webp      (numpy, scipy, Pillow; about 20 s)
"""
import sys

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, zoom

WIDE, DEEP, dice = 448, 56, np.random.default_rng(5)


def noise(cells):
    """Soft noise whose lumps are `cells` points wide, between about -1 and 1."""
    shape = [max(4, int(DEEP / cells * 1.3) + 3), int(WIDE / cells) + 3, int(WIDE / cells) + 3]; big = zoom(dice.standard_normal(shape).astype(np.float32), [cells / 1.3, cells, cells], order=3)
    return big[:DEEP, :WIDE, :WIDE]


lumps = sum(noise(c) * s for c, s in ((96, 1.0), (48, .62), (24, .40), (12, .24), (6, .13), (3, .06)))
y, x = np.mgrid[0:WIDE, 0:WIDE] / (WIDE - 1) * 2 - 1; far = np.sqrt((x / .98) ** 2 + (y / .96) ** 2); up = np.linspace(0, 1, DEEP)[:, None, None]
cover = np.clip((far - .30) / .62, 0, 1) ** 1.1 * 1.42 - .85
thick = np.clip(lumps * .62 + cover[None] - up * 1.25 + .12, 0, 1); thick = np.clip(thick * 3.2, 0, 1) * .30


def reach(dx, dy, dz=1, strength=.5):
    """How much of a far lamp's light comes to each point; it stands dx, dy to the side for each step up."""
    got = np.ones_like(thick); dark = np.zeros((WIDE, WIDE), np.float32)
    for z in range(DEEP - 1, -1, -1):
        got[z] = np.exp(-dark * strength); dark = np.roll(dark + thick[z], (round(dy * ((z % 2) + .5)), round(dx * ((z % 2) + .5))), (0, 1)); dark = gaussian_filter(dark, .6)
    return got


warm, cool, sky = reach(3.4, 1.6, strength=1.15), reach(-1.6, 1.2, strength=.85), np.exp(-gaussian_filter(np.cumsum(thick[::-1], 0)[::-1], (0, 5, 5)) * .55)
color = warm[..., None] * np.array([1.0, .66, .52]) * .23 + cool[..., None] * np.array([.24, .46, 1.0]) * .30 + sky[..., None] * np.array([.07, .15, .46]) * .22 + np.array([.004, .012, .060])
near = np.clip(1 - far, 0, 1); picture = np.stack([.003 + .006 * near, .011 + .034 * near, .055 + .150 * near], -1)
for z in range(DEEP): a = (1 - np.exp(-thick[z] * 1.05))[..., None]; picture = picture * (1 - a) + color[z] * a
picture = np.clip(picture, 0, None); picture = np.where(picture <= .0031308, picture * 12.92, 1.055 * np.power(np.maximum(picture, 1e-6), 1 / 2.4) - .055)
Image.fromarray((np.clip(picture, 0, 1) * 255).astype(np.uint8)).resize((720, 720), Image.LANCZOS).save(sys.argv[1], quality=int(sys.argv[2]) if len(sys.argv) > 2 else 62, method=6)
