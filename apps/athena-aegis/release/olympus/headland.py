"""SKY-HEADLAND-1: the headland with a temple that lies in the sea of the Night sky (ui/sky-land.mjs).

    python release/olympus/headland.py --size 2048 --spp 64 --fine 1 --out work      (bpy, scipy, pillow; about 2 minutes on four cores)

Built with the stone, the columns and the trees of mountain.py. Seen from the sea, 363 m off and 17 m up, so a height in the
picture is the same height over the horizon there. Two pictures in one WebP: above by even daylight (with what is sky cut
out), below by its own lamps alone. The colors are square roots of light, which the page takes back.
"""
import os, re
code = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "mountain.py")).read()
part = lambda a, b: code[code.index(a):code.index(b)]
exec(part("import argparse", "TX,TY,TZ="))
ROCK = rock('rock', (1.35, 1.27, 1.14), .62)
exec(part("# ---------- building blocks", "ROT=math.radians(38)")); exec(part("def leaves(name", "def scatter("))
FAR_OFF, EYE, WIDE, LOW, HIGH = 363., 17., .30, -.062, .070

TOP = 10.5
slope = [(0, 0), (2, 2), (5, 9), (8, 14), (11, 22), (16, 30), (22, 36)]
def capes(TH, D):   # it runs out long to the left and ends short on the right
    k = np.interp(D, [0, 3, 12, 22], [0, .35, 1, 1.1]); near = lambda a, w: np.exp(-(np.abs(np.angle(np.exp(1j * (TH - a)))) / w) ** 2)
    return k * (34 * near(math.pi * 1.02, .30) + 10 * near(math.pi * 1.97, .22) + 7 * near(math.pi * 1.36, .20) - 6 * near(math.pi * 1.52, .12))
land, lv, _, _, _ = crag("land", (-6, 8), TOP, 46, 27, -11, slope, 4.1, ROCK, .9, rough=.50, extra=capes); log("land")
skerry, kv, _, _, _ = crag("skerry", (-88, -6), 1.6, 5, 4, -8, [(0, 0), (1.5, 3), (4, 8), (9, 13)], 7.7, ROCK, .35, rough=.35)
TURN = math.radians(-31)
temple(2, 9, TOP + .5, TURN, .98, 6, 9); box(2, 9, TOP - 1.6, 30, 43, 2.2, MARBLE, .12, None, TURN)
from scipy.spatial import cKDTree
ground, flat_ = cKDTree(lv.reshape(-1, 3)[:, :2]), lv.reshape(-1, 3)[:, 2]
start, end, steps, before = np.array([-33., -43.]), np.array([-11., -14.]), 30, -1.   # a stair that follows the rock up to the temple
for i in range(steps):
    q = start + (end - start) * (i + .5) / steps; side = np.array([-.797, .604]) * 2.2
    here = max(flat_[ground.query([q + side * k for k in (-1, 0, 1)], 6)[1]].max() + .35, before, .3); before = here if i else .5
    box(q[0], q[1], here - 4, 1.45, 5, 4, MARBLE, .03, None, math.atan2(29, 22))
    if i % 8 == 3:
        for k in (-1, 1): l = q + side * k * 1.35; box(l[0], l[1], here - 3, .9, .9, 4.0, MARBLE, .05, None, .92); FIRES.append((Vector((l[0], l[1], here + 1.9)), .5, .8))
for s in (-1, 1): box(-34.5 + s * 3.4, -45 - s * 2.6, -3, 1.6, 1.6, 4.4, MARBLE, .06, None, .87); FIRES.append((Vector((-34.5 + s * 3.4, -45 - s * 2.6, 2.6)), .8, 1.1))
# a broken row of columns on the long cape
m, a = column_mesh(7., .62); P = empty(-50, 2, TOP - 3.2, .1)
for i, h in enumerate((1, 1, .55, 1, .3)): c = dup(m, P, i * 3.4 - 7, 0, 0, i); c.scale = (1, 1, h); h == 1 and dup(a, P, i * 3.4 - 7, 0, 7 - .4 * .62)
bpy.data.objects.remove(a); bpy.data.objects.remove(m); log("built")

g = np.random.default_rng(5); up = lv[1:-1, 1:-1]; du, dv = lv[1:-1, 2:] - lv[1:-1, :-2], lv[2:, 1:-1] - lv[:-2, 1:-1]; n = np.cross(dv, du); n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-9; flat = np.abs(n[..., 2])
spots = np.argwhere((flat > .55) & (up[..., 2] > 2.2)); k = 0
def taken(q):
    dx, dy = q[0] - 2, q[1] - 9; c, s = math.cos(-TURN), math.sin(-TURN); across, along = dx * c - dy * s, dx * s + dy * c
    on_stair = abs((q[0] + 19) * .765 - (q[1] + 23) * .644) < 4.6 and q[1] < -8
    return (abs(across) < 17 and -25 < along < 23) or on_stair or (abs(across) < 13 and along < -20)
for i, j in spots[g.permutation(len(spots))[:5200]]:
    q = up[i, j]
    if taken(q) or k > 330: continue
    tall = g.random() < .22 and q[2] > 5; o = bpy.data.objects.new("t", (C[g.integers(3)] if tall else B[g.integers(4)]).data); s = (.62 + .55 * g.random()) if tall else (.35 + .55 * g.random())
    o.location = q - np.array([0, 0, .25]); o.scale = (s * .9, s * .9, s * (.9 + .3 * g.random())); o.rotation_euler = (0, 0, g.random() * 6.28); S.collection.objects.link(o); k += 1
log("trees", k)

S.render.engine = "CYCLES"; c = S.cycles; c.samples = A.spp; c.use_denoising = True; c.denoiser = "OPENIMAGEDENOISE"; c.max_bounces = 5; c.diffuse_bounces = 3; c.use_adaptive_sampling = True; c.adaptive_threshold = .02; c.sample_clamp_indirect = 6; S.render.use_persistent_data = True
w = bpy.data.worlds.new("w"); S.world = w; w.use_nodes = True; bg = w.node_tree.nodes["Background"]
def light(kind, name, loc, energy, color, **k):
    d = bpy.data.lights.new(name, kind); d.energy = energy; d.color = color
    for a, b in k.items(): setattr(d, a, b)
    o = bpy.data.objects.new(name, d); o.location = loc; S.collection.objects.link(o); return o
sun = light("SUN", "sun", (-300, -240, 210), 2.6, (1, .97, .92), angle=.03); sun.rotation_euler = (-sun.location).to_track_quat("-Z", "Y").to_euler()
fires = [light("POINT", "fire", p, s * 1500 * k * k, (1., .52, .17), shadow_soft_size=.35 * k) for p, s, k in FIRES]
fv, ff = lathe([(.05, 0, 0), (.30, .12, 0), (.34, .35, 0), (.20, .75, 0), (.03, 1.15, 0)], 12); fm = mesh("flame", fv, ff, glow("flame", (1., .50, .14), 16)); flames = []
for (p, s, k) in FIRES: o = bpy.data.objects.new("fl", fm.data); o.location = p - Vector((0, 0, 1.35 * k)); o.scale = (k,) * 3; o.visible_diffuse = False; S.collection.objects.link(o); flames.append(o)
bpy.data.objects.remove(fm)
cd = bpy.data.cameras.new("cam"); cam = bpy.data.objects.new("cam", cd); S.collection.objects.link(cam); S.camera = cam; cam.location = (0, -FAR_OFF, EYE); cam.rotation_euler = (math.pi / 2, 0, 0); cd.clip_end = 3000; cd.sensor_width = 36
cd.lens = 18 / WIDE; cd.shift_y = (LOW + HIGH) / 2 / (2 * WIDE); W_ = A.size; H_ = round(W_ * (HIGH - LOW) / (2 * WIDE)); S.render.resolution_x, S.render.resolution_y = W_, H_
sea = box(0, 0, -30, 2000, 1400, 30, plain("sea", (.02, .03, .04), .3)); sea.is_holdout = True
S.render.film_transparent = True; S.view_settings.view_transform = "Raw"; S.render.image_settings.file_format = "OPEN_EXR"; S.render.image_settings.color_depth = "16"; S.render.image_settings.color_mode = "RGBA"
def take(name, day):
    sun.hide_render = not day; bg.inputs[0].default_value = (.50, .66, 1, 1); bg.inputs[1].default_value = .55 if day else 0.
    for o in fires + flames: o.hide_render = day
    S.render.filepath = f"{A.out}/headland-{name}.exr"; bpy.ops.render.render(write_still=True); log(name)
    i = bpy.data.images.load(os.path.abspath(S.render.filepath)); p = np.empty(W_ * H_ * 4, np.float32); i.pixels.foreach_get(p); return p.reshape(H_, W_, 4)[::-1].copy()
day, fire = take("day", True), take("fire", False)

from PIL import Image
from scipy.ndimage import gaussian_filter
cover = np.clip(day[..., 3:], 0, 1)
def straight(a):   # its colors go on past its edge, so no dark line stands round it
    out = np.where(cover > .5, a[..., :3] / np.maximum(cover, .02), 0); have = cover > .5
    for s in (1.2, 5, 20, 80):
        k = gaussian_filter((cover[..., 0] > .5).astype(np.float32), s)[..., None]; b = np.stack([gaussian_filter(np.where(cover[..., 0] > .5, a[..., i] / np.maximum(cover[..., 0], .02), 0), s) for i in range(3)], -1) / np.maximum(k, 1e-4)
        out = np.where(have, out, np.where(k > .02, b, out)); have = have | (k > .02)
    return out
coded = lambda a, gain: (np.sqrt(np.clip(straight(a) * gain, 0, 1)) * 255 + .5).astype(np.uint8)
full = np.full((H_, W_, 1), 255, np.uint8)
both = np.vstack([np.dstack([coded(day, .85), (cover * 255 + .5).astype(np.uint8)]), np.dstack([coded(fire, .30), full])])
Image.fromarray(both).save(f"{A.out}/headland.webp", quality=84, method=6, exact=True, alpha_quality=92); print(both.shape, os.path.getsize(f"{A.out}/headland.webp"))
