"""RANGE-2: the snow mountains far behind Olympus. How to run it: mountain.py.

Water carves them: the land rises, rain runs down it cell by cell and cuts where much of it comes together, until ridges,
gullies and side valleys stand as they do in the Alps. Then snow lies where it is not too steep.
"""
import argparse, math, os, time
import bpy, numpy as np
from mathutils import Vector
from scipy.ndimage import gaussian_filter, map_coordinates, zoom
ap = argparse.ArgumentParser(); ap.add_argument("--size", type=int, default=1440); ap.add_argument("--spp", type=int, default=24); ap.add_argument("--out", default="work"); ap.add_argument("--rounds", type=int, default=130); ap.add_argument("--fine", type=int, default=4); ap.add_argument("--seed", type=int, default=5)
A = ap.parse_args(); T0 = time.time(); dice = np.random.default_rng(A.seed)
X0, X1, Y0, Y1, CELL = -7000, 7000, 2600, 11600, 24.
W, H = int((X1 - X0) / CELL), int((Y1 - Y0) / CELL); x, y = np.meshgrid(np.linspace(X0, X1, W), np.linspace(Y0, Y1, H))


def soft(cells, shape=(H, W)): return map_coordinates(dice.standard_normal((shape[0] // cells + 4, shape[1] // cells + 4)), np.meshgrid(np.arange(shape[0]) / cells + .7, np.arange(shape[1]) / cells + .7, indexing="ij"), order=3)


bump = lambda px, py, wx, wy, much: much * np.exp(-((x + 700 * soft_a - px) / wx) ** 2 - ((y + 700 * soft_b - py) / wy) ** 2)
soft_a, soft_b = soft(50), soft(50)
# Where the land rises: the great mass on the left, one peak above all, and low hills behind the temple.
rise = .10 + bump(-2300, 7900, 2100, 1500, .75) + bump(-1500, 7900, 1100, 1200, .85) + bump(-4700, 8700, 2000, 1500, .50) + bump(1700, 9800, 2600, 1300, .34) + bump(5200, 9600, 2000, 1500, .36) + bump(-3000, 4700, 2600, 800, .20) + bump(2600, 5200, 2600, 900, .10)
rise *= 1 + .22 * soft(26) + .12 * soft(12); rise = np.maximum(rise, .02); edge = np.minimum(1, np.minimum(y - Y0, Y1 - y) / 900); rise *= edge
high = (soft(20) * 8 + soft(7) * 5 + dice.standard_normal((H, W)) * 2 + 20) * edge; flat = np.arange(W * H); most = (CELL * (1.55 + .55 * soft(9).clip(-1, 1))).ravel().tolist()
way = [(-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)]
for turn in range(A.rounds):
    high += rise * 20.; padded = np.pad(high, 1, constant_values=-1.); best, to = np.zeros((H, W)), flat.reshape(H, W).copy()
    for a, b in way:
        fall = (high - padded[1 + a:H + 1 + a, 1 + b:W + 1 + b]) / (CELL * math.hypot(a, b)); inside = np.ones((H, W), bool)
        if a: inside[0 if a < 0 else -1] = False
        if b: inside[:, 0 if b < 0 else -1] = False
        better = (fall > best) & inside; best[better] = fall[better]; to[better] = flat.reshape(H, W)[better] + a * W + b
    order = np.argsort(high, axis=None); down = to.ravel(); rain = [1.] * (W * H); d_ = down.tolist()
    for i in order[::-1].tolist():
        j = d_[i]
        if j != i: rain[j] += rain[i]
    cut = (.10 * np.array(rain) ** .38).tolist(); h_ = high.ravel().tolist()
    for i in order.tolist():
        j = d_[i]
        if j != i: f = cut[i]; h_[i] = min((h_[i] + f * h_[j]) / (1 + f), h_[j] + most[i])   # and no slope is steeper than stone can stand
    high = np.array(h_).reshape(H, W); high[0] = high[-1] = 0
high *= (.75 + .35 * np.clip(high / 1500, 0, 1.3)) * (1 + bump(-1600, 7900, 2400, 2400, .40)); high *= min(2.2, .222 / (high / y).max())   # the peaks stand out more than the hills, the highest just under the stars
print("carved", round(time.time() - T0), high.max(), flush=True)
k = A.fine; big = zoom(high, k, order=3); h, w = big.shape
def ridged(cells): return (1 - np.abs(soft(cells, (h, w)))) 
gy, gx = np.gradient(gaussian_filter(big, k), CELL / k); steep = np.hypot(gx, gy)
big += np.clip(steep, .05, 1.7) * sum((ridged(max(2, round(c * k))) - .5) * m for c, m in ((6, 34), (3, 20), (1.5, 11), (.75, 6)))
xs, ys = np.meshgrid(np.linspace(X0, X1, w), np.linspace(Y0, Y1, h)); me = bpy.data.meshes.new("range"); n = np.arange(w * h).reshape(h, w)
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; me = bpy.data.meshes.new("range")
me.vertices.add(w * h); me.vertices.foreach_set("co", np.stack([xs, ys, big - 60], -1).astype(np.float32).ravel()); quads = np.stack([n[:-1, :-1], n[:-1, 1:], n[1:, 1:], n[1:, :-1]], -1).reshape(-1, 4)
me.loops.add(quads.size); me.loops.foreach_set("vertex_index", quads.ravel()); me.polygons.add(len(quads)); me.polygons.foreach_set("loop_start", np.arange(0, quads.size, 4)); me.update(calc_edges=True); me.polygons.foreach_set("use_smooth", [True] * len(quads))
o = bpy.data.objects.new("range", me); S.collection.objects.link(o)
gy, gx = np.gradient(gaussian_filter(big, k * .6), CELL / k); hollow = np.clip((gaussian_filter(big, 2.2 * k) - big) / 30, -.09, .30); lies = 1 / np.sqrt(1 + gx * gx + gy * gy) + hollow + .07 * soft(2 * k, (h, w)) + np.clip((big - 500) / 5000, -.03, .26)
tone = me.attributes.new("snow", "FLOAT", "POINT"); tone.data.foreach_set("value", np.clip((lies - .50) / .05, 0, 1).astype(np.float32).ravel())
m = bpy.data.materials.new("range"); m.use_nodes = True; t = m.node_tree; p = t.nodes["Principled BSDF"]; a = t.nodes.new("ShaderNodeAttribute"); a.attribute_name = "snow"; c = t.nodes.new("ShaderNodeMix"); c.data_type = "RGBA"; c.inputs[6].default_value = (.040, .047, .062, 1); c.inputs[7].default_value = (.74, .80, .88, 1)
t.links.new(a.outputs["Fac"], c.inputs[0]); t.links.new(c.outputs[2], p.inputs["Base Color"]); p.inputs["Roughness"].default_value = .8
# Cracks and ledges finer than the land's own dots, deep in stone and faint in snow.
place, far_, grain = t.nodes.new("ShaderNodeNewGeometry"), t.nodes.new("ShaderNodeMapping"), t.nodes.new("ShaderNodeTexNoise"); far_.inputs["Scale"].default_value = (.011, .011, .006); grain.inputs["Detail"].default_value = 9; grain.inputs["Roughness"].default_value = .68; grain.inputs["Scale"].default_value = 1.
rough, deep = t.nodes.new("ShaderNodeBump"), t.nodes.new("ShaderNodeMapRange"); rough.inputs["Distance"].default_value = 60; deep.inputs["To Min"].default_value, deep.inputs["To Max"].default_value = 1, .16
t.links.new(place.outputs["Position"], far_.inputs[0]); t.links.new(far_.outputs[0], grain.inputs["Vector"]); t.links.new(grain.outputs[0], rough.inputs["Height"]); t.links.new(a.outputs["Fac"], deep.inputs["Value"]); t.links.new(deep.outputs[0], rough.inputs["Strength"]); t.links.new(rough.outputs[0], p.inputs["Normal"])
me.materials.append(m)
S.render.engine = "CYCLES"; c = S.cycles; c.samples = A.spp; c.use_denoising = True; c.denoiser = "OPENIMAGEDENOISE"; c.max_bounces = 3; c.use_adaptive_sampling = True
world = bpy.data.worlds.new("w"); S.world = world; world.use_nodes = True; world.node_tree.nodes["Background"].inputs[0].default_value = (.16, .32, .62, 1); world.node_tree.nodes["Background"].inputs[1].default_value = .10
for where, much, color in (((-520, 190, 300), 3.6, (.66, .83, 1.)), ((520, 560, 330), .5, (.50, .74, 1.))):
    d = bpy.data.lights.new("l", "SUN"); d.energy = much; d.color = color; d.angle = .01; q = bpy.data.objects.new("l", d); q.rotation_euler = (Vector((60, 330, 0)) - Vector(where)).to_track_quat("-Z", "Y").to_euler(); S.collection.objects.link(q)
cd = bpy.data.cameras.new("c"); cam = bpy.data.objects.new("c", cd); S.collection.objects.link(cam); S.camera = cam; cam.location = (0, 0, 28); cam.rotation_euler = (math.pi / 2, 0, 0); cd.clip_end = 30000; cd.sensor_width = 36; cd.lens = 35.6; cd.shift_y = .11
S.render.film_transparent = True; S.render.resolution_y = A.size; S.render.resolution_x = A.size * 2; S.render.use_border = S.render.use_crop_to_border = True
S.render.border_min_x, S.render.border_max_x, S.render.border_min_y, S.render.border_max_y = 0, 1, .20, .88
S.view_settings.view_transform = "Raw"; S.render.image_settings.file_format = "OPEN_EXR"; S.render.image_settings.color_depth = "16"; S.render.image_settings.color_mode = "RGBA"
S.render.filepath = f"{A.out}/far-moon.exr"; bpy.ops.render.render(write_still=True); print("done", round(time.time() - T0), flush=True)
