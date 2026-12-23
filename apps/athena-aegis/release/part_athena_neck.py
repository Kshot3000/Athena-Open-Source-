"""Makes Athena's depth picture fit to be turned.

Her relief was read off a painting. Her neck came out as a sharp ridge that was
one skin with her chin, so it folded and bent like rubber when she turned. This
keeps the head and the neck apart, as they are on a person:

    red    how near every part of her is, with her jaw in front of her neck
    green  her neck alone: a round column that goes on up behind her jaw
    blue   which part of the painting is neck

Every slope is limited to what her largest turn can show without one part
passing in front of another. statue.mjs draws the two parts one after the other.

    python release/part_athena_neck.py athena-depth.webp ui/assets/goddess/athena-relief.webp

Needs numpy and Pillow. athena-depth.webp is what derive_athena_relief.py
writes; it is not shipped, only the result of this is.
"""
import sys
import numpy as np
from PIL import Image, ImageFilter

RELIEF, TALL = .19 / 255, 1536          # one grey step in her heights; the painting's height in dots
ACROSS, DOWN = 1.7, 4.0                 # steepest slopes, for her turn (about 26 degrees) and her nod
ROUND, HAIR = 36, 62                    # how far the sides of her neck lie behind its front; the hair behind it

old = Image.open(sys.argv[1]).convert("L")
w, h = old.size
grid_y, grid_x = np.mgrid[0:h, 0:w]
x, y = (grid_x + .5) * 1024 / w, (grid_y + .5) * TALL / h      # places on the painting
depth = np.asarray(old, dtype=float)
soft = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))


def raised(d, step, axis):
    """Raise whatever lies too steeply beside something nearer. `step` is a number for every dot."""
    d, step = np.moveaxis(d.copy(), axis, 0), np.moveaxis(step, axis, 0)
    for i in range(1, len(d)): d[i] = np.maximum(d[i], d[i - 1] - step[i])
    for i in range(len(d) - 2, -1, -1): d[i] = np.maximum(d[i], d[i + 1] - step[i])
    return np.moveaxis(d, 0, axis)


blur = lambda d, much: np.asarray(Image.fromarray(np.uint8(np.clip(d + .5, 0, 255))).filter(ImageFilter.GaussianBlur(much)), dtype=float)
dot = 1 / h / RELIEF                     # one dot of this picture, in grey steps, at a slope of one

# The same line as in statue.mjs: under her jaw, between the edges of her neck.
throat = (y > 235.6 - .0115 * (x - 517) ** 2) & (y < 286) & (x > 450) & (x < 586) & (((x > 476.6) & (x < 555)) | (y > 262))

# Her neck: a round column between its two edges, a little further forward at the top, as necks are.
rows = [200, 262, 272, 282, 292, 304]
left, right = np.interp(y, rows, [478, 478, 474, 466, 452, 430]), np.interp(y, rows, [553, 553, 557, 564, 580, 604])
t = np.clip((x - (left + right) / 2) / ((right - left) / 2), -1, 1)
column = np.interp(y, [215, 300], [128, 106]) - ROUND * (1 - np.sqrt(1 - t * t))

# Her head: the hair behind her neck lies just behind it, and may fall away steeply from her jaw.
beside = soft(180, 215, y) * (1 - soft(300, 330, y)) * soft(425, 445, x) * (1 - soft(600, 630, x))
nape = (y > 222) & (y < 262) & (x > 440) & (x < 592) & ((x < 476.6) | (x > 555))
head = np.where(nape, HAIR, np.maximum(depth, HAIR * beside))
low = soft(262, 278, y) * (1 - soft(280, 308, y)) * soft(420, 440, x) * (1 - soft(595, 615, x))
head = head * (1 - low) + column * low
under = throat & (y < 262)
head = np.where(under, 0, head)
head = raised(raised(head, np.where(nape, 9., ACROSS) * dot, 1), np.where(nape | under, 30., DOWN) * dot, 0)
# Just below her jaw the skin keeps the depth of her jaw, so its edge is cut clean where her neck begins.
line = 235.6 - .0115 * (x - 517) ** 2
edge = head[np.clip(((line - 5) * h / TALL).astype(int), 0, h - 1), grid_x]
head = np.where(under, HAIR + (edge - HAIR) * (1 - soft(9, 22, y - line)), head)

# The rays of her crown are straight: each keeps the depth of the place where it leaves the crown.
far = np.maximum(np.hypot((x - 517) / 88, (y - 169) / 122), 1e-6)
root_x, root_y = np.clip((517 + (x - 517) / far) * w / 1024, 0, w - 1).astype(int), np.clip((169 + (y - 169) / far) * h / TALL, 0, h - 1).astype(int)
owl = (1 - soft(434, 440, x)) * soft(176, 184, y)
ray = soft(.95, 1.02, far) * (1 - soft(214, 232, y)) * (1 - owl)
head = blur(head * (1 - ray) + blur(head, 2)[root_y, root_x] * ray, .8)

# Where the two meet, at the foot of her neck, they are the same.
neck = blur(column, .8)
meet = soft(268, 280, y)
neck = neck * (1 - meet) + head * meet
made = np.dstack([head, neck, 255. * throat])
Image.fromarray(np.uint8(np.clip(made + .5, 0, 255))).save(sys.argv[2], lossless=True, exact=True, method=6)
