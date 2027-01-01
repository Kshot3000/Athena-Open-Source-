"""ARENA-3D-1: the ground each game is played on, at night under its floodlights. It stands behind the two teams in Right now and in Sports and odds.

    python release/abilities/arena.py ui/assets/arena [football basketball baseball hockey soccer]

The lines are drawn from above in their real measures (feet, the baseball field simplified), laid on the ground and looked at from the stands. Nobody's mark, name or colors are in it.
"""
import math, random, sys, time
from pathlib import Path
import bpy
from mathutils import Vector
from PIL import Image, ImageChops, ImageDraw, ImageFilter

TMP = Path("/tmp/arena"); TMP.mkdir(exist_ok=True)
W, H = 1400, 480


def ground(long, wide, color, px=6, margin=16):
    """A picture of a field from above, its middle at 0, 0. Gives the picture, a pen that takes feet, and the size in feet."""
    size = (round((long + 2 * margin) * px), round((wide + 2 * margin) * px)); im = Image.new("RGB", size, color); d = ImageDraw.Draw(im)
    at = lambda x, y: ((x + long / 2 + margin) * px, (wide / 2 + margin - y) * px)
    def run(points, much, tone="#f4f8ff"): d.line([at(*p) for p in points], fill=tone, width=max(1, round(much * px)), joint="curve")
    def round_(x, y, r, much, a=0, b=360, tone="#f4f8ff"): run([(x + r * math.cos(math.radians(a + (b - a) * k / 90)), y + r * math.sin(math.radians(a + (b - a) * k / 90))) for k in range(91)], much, tone)
    def area(points, tone): d.polygon([at(*p) for p in points], fill=tone)
    def rect(x, y, w, h, much, tone="#f4f8ff"): run([(x - w / 2, y - h / 2), (x + w / 2, y - h / 2), (x + w / 2, y + h / 2), (x - w / 2, y + h / 2), (x - w / 2, y - h / 2)], much, tone)
    return im, run, round_, area, rect, (long + 2 * margin, wide + 2 * margin)


def football():
    im, run, round_, area, rect, size = ground(360, 160, "#17632c")
    for k in range(-10, 10): k % 2 or area([(k * 15, -80), (k * 15 + 15, -80), (k * 15 + 15, 80), (k * 15, 80)], "#1d7536")
    for s in (-1, 1): area([(s * 150, -80), (s * 180, -80), (s * 180, 80), (s * 150, 80)], "#123f8f")
    for k in range(-10, 11): run([(k * 15, -80), (k * 15, 80)], .9 if k % 2 else 1.3)
    for k in range(-49, 50):
        for y in (-77, -10, 10, 77): run([(k * 3, y - 1.4), (k * 3, y + 1.4)], .5)
    rect(0, 0, 360, 160, 3); return im, size


def soccer():
    im, run, round_, area, rect, size = ground(345, 225, "#17632c")
    for k in range(-8, 8, 2): area([(k * 21.5, -113), (k * 21.5 + 21.5, -113), (k * 21.5 + 21.5, 113), (k * 21.5, 113)], "#1f7a39")
    rect(0, 0, 345, 225, 1.3); run([(0, -112), (0, 112)], 1.3); round_(0, 0, 30, 1.3); round_(0, 0, .6, 1.6)
    for s in (-1, 1): rect(s * (172.5 - 27), 0, 54, 132, 1.3); rect(s * (172.5 - 9), 0, 18, 60, 1.3); round_(s * 136.5, 0, 30, 1.3, *((127, 233) if s > 0 else (-53, 53))); round_(s * 136.5, 0, .5, 1.4)
    return im, size


def basketball():
    im, run, round_, area, rect, size = ground(94, 50, "#0d2a63", 14, 10); n = random.Random(4)
    for row in range(50):
        x = -47.0 - n.random() * 6
        while x < 47: w = 5 + n.random() * 5; t = n.randint(-10, 10); area([(max(x, -47), row - 25), (min(x + w, 47), row - 25), (min(x + w, 47), row - 24), (max(x, -47), row - 24)], (196 + t, 132 + t, 70 + t)); x += w
    for s in (-1, 1): area([(s * 47, -8), (s * 28, -8), (s * 28, 8), (s * 47, 8)], "#1a4fa8"); rect(s * 37.5, 0, 19, 16, .32); round_(s * 28, 0, 6, .32); round_(s * 41.75, 0, 23.75, .32, *((112, 248) if s > 0 else (-68, 68))); [run([(s * 47, y), (s * 33, y)], .32) for y in (-22, 22)]
    round_(0, 0, 6, .32); round_(0, 0, 2, .32); run([(0, -25), (0, 25)], .32); rect(0, 0, 94, 50, .5); return im, size


def hockey():
    im, run, round_, area, rect, size = ground(200, 85, "#0a1a3c", 8, 14); c = []
    for cx, cy, a in ((72, 14.5, 0), (-72, 14.5, 90), (-72, -14.5, 180), (72, -14.5, 270)): c += [(cx + 28 * math.cos(math.radians(a + k * 6)), cy + 28 * math.sin(math.radians(a + k * 6))) for k in range(16)]
    area(c, "#9db9d8"); red, blue = "#c8202f", "#1d4fd0"
    run([(0, -42), (0, 42)], 1.1, red); [run([(s * 25, -42), (s * 25, 42)], 1.1, blue) for s in (-1, 1)]; [run([(s * 89, -36.5), (s * 89, 36.5)], .4, red) for s in (-1, 1)]; round_(0, 0, 15, .4, tone=blue)
    for s in (-1, 1):
        for y in (-22, 22): round_(s * 69, y, 15, .4, tone=red); round_(s * 69, y, .6, 1.2, tone=red)
        area([(s * 89, -4)] + [(s * 89 - s * 6 * math.cos(math.radians(a)), 6 * math.sin(math.radians(a))) for a in range(-90, 91, 10)] + [(s * 89, 4)], "#8fc4f2")
    run(c + c[:1], 1.3, "#f4f8ff"); return im, size


def baseball():
    """Seen from behind home plate, which lies at 0, -150."""
    im, run, round_, area, rect, size = ground(520, 420, "#0c3a1c", 4, 20); home = -150
    fan = lambda r, tone, a=45, b=135: area([(0, home)] + [(r * math.cos(math.radians(a + (b - a) * k / 40)), home + r * math.sin(math.radians(a + (b - a) * k / 40))) for k in range(41)], tone)
    fan(345, "#8a5a33"); fan(330, "#17632c")
    for k in range(0, 9, 2): fan(330, "#1f7a39", 45 + k * 10, 55 + k * 10)
    area([(95 * math.cos(math.radians(a)), home + 60.5 + 95 * math.sin(math.radians(a))) for a in range(-52, 233, 5)], "#a06a3c")
    area([(0, home + 8), (55, home + 63), (0, home + 118), (-55, home + 63)], "#1f7a39"); round_(0, home + 60.5, 4.5, 9, tone="#a06a3c"); round_(0, home, 7, 14, tone="#a06a3c")
    for s in (-1, 1): run([(s * 3, home + 3), (s * 232, home + 232)], 1.6)
    for x, y in ((63.6, 63.6), (0, 127.3), (-63.6, 63.6), (0, 0)): area([(x - 2.4, home + y), (x, home + y + 2.4), (x + 2.4, home + y), (x, home + y - 2.4)], "#ffffff")
    return im, size


GROUNDS = {"football": football, "basketball": basketball, "baseball": baseball, "hockey": hockey, "soccer": soccer}


def crowd():
    """Seats in the dark: rows of small dim colors, and here and there the light of a phone."""
    n = random.Random(11); im = Image.new("RGB", (3000, 300), (4, 10, 28)); d = ImageDraw.Draw(im)
    for row in range(0, 300, 6):
        for x in range(0, 3000, 5):
            if n.random() < .82: v = .30 + n.random() * .5; c = n.choice(((58, 92, 170), (70, 110, 190), (120, 130, 160), (150, 110, 70), (40, 64, 128), (130, 60, 70))); d.ellipse([x, row, x + 3, row + 4], fill=tuple(int(q * v) for q in c))
    for _ in range(90): x, y = n.randint(0, 2990), n.randint(0, 290); d.ellipse([x, y, x + 3, y + 3], fill=(235, 244, 255))
    im.filter(ImageFilter.GaussianBlur(.9)).save(TMP / "crowd.png"); return TMP / "crowd.png"


def skin(path, rough, glow, coat=0, name="skin"):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; b = t.nodes["Principled BSDF"]; n = t.nodes.new("ShaderNodeTexImage"); n.image = bpy.data.images.load(str(path), check_existing=False)
    t.links.new(n.outputs[0], b.inputs["Base Color"]); t.links.new(n.outputs[0], b.inputs["Emission Color"]); b.inputs["Emission Strength"].default_value = glow; b.inputs["Roughness"].default_value = rough; b.inputs["Coat Weight"].default_value = coat; b.inputs["Coat Roughness"].default_value = .05; return m


def plain(color, glow=0, rough=.5, metal=0):
    m = bpy.data.materials.new("plain"); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (*color, 1); b.inputs["Emission Color"].default_value = (*color, 1); b.inputs["Emission Strength"].default_value = glow; b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal; return m


def mesh(v, f, m, uv=None):
    me = bpy.data.meshes.new("m"); me.from_pydata(v, [], f); me.update()
    if uv: u = me.uv_layers.new(); [setattr(u.data[l.index], "uv", uv[l.vertex_index]) for l in me.loops]
    o = bpy.data.objects.new("m", me); me.materials.append(m); bpy.context.scene.collection.objects.link(o); return o


def pole(a, b, r, m):
    a, b = Vector(a), Vector(b); bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=(b - a).length, location=(a + b) / 2); o = bpy.context.object; o.rotation_euler = (b - a).to_track_quat("Z", "Y").to_euler(); o.data.materials.append(m); return o


def arena(name, out):
    t0 = time.time(); im, (long, wide) = GROUNDS[name](); im.save(TMP / f"{name}.png"); k = 100 / long; inside = name in ("basketball", "hockey")   # every ground is 100 wide here
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene; w = bpy.data.worlds.new("night"); s.world = w; w.use_nodes = True; w.node_tree.nodes["Background"].inputs[0].default_value = (.004, .012, .045, 1)
    a, b = 50, wide * k / 2; mesh([(-a, -b, 0), (a, -b, 0), (a, b, 0), (-a, b, 0)], [(0, 1, 2, 3)], skin(TMP / f"{name}.png", .22 if inside else .85, .03, .6 if inside else 0), [(0, 0), (1, 0), (1, 1), (0, 1)])
    mesh([(-400, -400, -.1), (400, -400, -.1), (400, 400, -.1), (-400, 400, -.1)], [(0, 1, 2, 3)], plain((.006, .016, .045), rough=.9))
    # The stands: a bowl of two tiers that is open towards us, with a bright edge between them.
    seats = skin(crowd(), .9, .55); rx, ry, n = a + 7, b + 6, 120; tiers = [((0, 1.5), (14, 9.5)), ((16, 11.5), (32, 24))]
    for low, high in tiers:
        v, uv, along = [], [], 0
        for i in range(n + 1):
            t = math.radians(-35 + 250 * i / n); c, q = [math.copysign(abs(e) ** .62, e) for e in (math.cos(t), math.sin(t))]; row = [((rx + far) * c, (ry + far) * q, up) for far, up in (low, high)]
            if v: along += math.dist(row[0], v[-2])
            v += row; uv += [(along / 150, 0), (along / 150, 1)]
        f = [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n)]; mesh(v, f, seats, uv)
        edge = plain((.25, .55, 1), 1.5 if low[0] else .5); mesh([(x, y, z + (1.1 if j else 0)) for (x, y, z) in v[::2] for j in (0, 1)], f, edge if low[0] else plain((.02, .05, .16), .4))
    # The lights, high in both corners and over the far side.
    lamp, steel = plain((1, .97, .9), 24), plain((.05, .08, .16), rough=.4, metal=.6)
    spots = [(-58, b + 42, 33), (58, b + 42, 33)] + ([(-20, b + 42, 34), (20, b + 42, 34)] if inside else [])
    for x, y, z in spots:
        inside or pole((x, y, 0), (x, y, z), .7, steel)
        for i in range(6):
            for j in range(3 if not inside else 1): bpy.ops.mesh.primitive_uv_sphere_add(radius=.78, location=(x + (i - 2.5) * 2.1, y - .6, z + j * 2.0), segments=16, ring_count=8); bpy.context.object.data.materials.append(lamp)
    for x, y, power in ((-50, 40, 3.6e4), (50, 40, 3.6e4), (0, -30, 2.6e4)):
        l = bpy.data.lights.new("l", "AREA"); l.energy = power; l.size = 14; l.color = (.92, .96, 1); o = bpy.data.objects.new("l", l); s.collection.objects.link(o); o.location = (x, y, 52); o.rotation_euler = (Vector((0, 0, 0)) - o.location).to_track_quat("-Z", "Y").to_euler()
    gold, white, red = plain((1, .68, .08), .35, .35), plain((.9, .94, 1), .25, .4), plain((.95, .16, .05), .5, .4)
    for x in (-1, 1):
        if name == "football": e = x * 180 * k; pole((e, 0, 0), (e, 0, 3.4), .3, gold); pole((e, -3.4, 3.4), (e, 3.4, 3.4), .24, gold); [pole((e, y, 3.4), (e, y, 13), .2, gold) for y in (-3.4, 3.4)]
        if name == "soccer": e = x * 172.5 * k; [pole((e, y, 0), (e, y, 2.6), .16, white) for y in (-3.5, 3.5)]; pole((e, -3.5, 2.6), (e, 3.5, 2.6), .16, white)
        if name == "hockey": e = x * 89 * k; [pole((e, y, 0), (e, y, 2), .16, red) for y in (-1.5, 1.5)]; pole((e, -1.5, 2), (e, 1.5, 2), .16, red)
        if name == "basketball": e = x * 43 * k; pole((e + x * 7, 0, 0), (e + x * 7, 0, 9), .5, steel); pole((e + x * 7, 0, 9), (e, 0, 10.5), .35, steel); mesh([(e, -2.9, 9), (e, 2.9, 9), (e, 2.9, 12.6), (e, -2.9, 12.6)], [(0, 1, 2, 3)], white); bpy.ops.mesh.primitive_torus_add(major_radius=.85, minor_radius=.11, location=(e - x * 1.1, 0, 9.4)); bpy.context.object.data.materials.append(red)
    # From the middle of our side, as on television.
    c = bpy.data.cameras.new("eye"); o = bpy.data.objects.new("eye", c); s.collection.objects.link(o); s.camera = o
    eye, look, c.lens = ((0, -b - 14, 20), (0, b + 6, 11), 17) if name == "baseball" else ((0, -b - 46, 24), (0, 8, 11), 25)
    o.location = eye; o.rotation_euler = (Vector(look) - Vector(eye)).to_track_quat("-Z", "Y").to_euler()
    r = s.render; r.engine = "CYCLES"; r.resolution_x, r.resolution_y = W, H; r.filepath = str(TMP / f"{name}-raw.png"); q = s.cycles; q.device = "CPU"; q.samples = 40; q.use_denoising = True; q.max_bounces = 4; s.view_settings.view_transform = "Khronos PBR Neutral"; s.view_settings.exposure = .1
    bpy.ops.render.render(write_still=True)
    # Lamps in the night have a wide soft shine round them.
    im = Image.open(TMP / f"{name}-raw.png").convert("RGB"); hot = im.point(lambda v: max(0, v - 205) * 5)
    for far, much in ((5, .8), (22, .8), (70, .9)): im = ImageChops.screen(im, hot.filter(ImageFilter.GaussianBlur(far)).point(lambda v: int(min(255, v * much))))
    # And their beams fall through the air on the ground.
    from bpy_extras.object_utils import world_to_camera_view as seen
    px = lambda p: (seen(s, o, Vector(p)).x * W, (1 - seen(s, o, Vector(p)).y) * H); air = Image.new("L", (W, H), 0)
    for x, y, z in spots:
        beam = Image.new("L", (W, H), 0); d = ImageDraw.Draw(beam); (x1, y1), to = px((x, y, z + 2)), -1 if x > 0 else 1
        for turn, wide, much in ((18, 9, 46), (38, 8, 38), (58, 7, 30), (80, 6, 24)):
            r = lambda a: (x1 + to * 1500 * math.cos(math.radians(a)), y1 + 1500 * math.sin(math.radians(a))); one = Image.new("L", (W, H), 0); ImageDraw.Draw(one).polygon([(x1 - 20, y1), (x1 + 20, y1), r(turn - wide / 2), r(turn + wide / 2)], fill=much); beam = ImageChops.add(beam, one)
        air = ImageChops.add(air, beam)
    down = Image.linear_gradient("L").resize((W, H)).point(lambda v: 255 - int(v * .8)); air = ImageChops.multiply(air.filter(ImageFilter.GaussianBlur(16)), down); im = ImageChops.screen(im, Image.merge("RGB", [air.point(lambda v: int(v * q)) for q in (.62, .8, 1)]))
    out.mkdir(parents=True, exist_ok=True); im.save(out / f"{name}.webp", quality=72, method=6); print(name, f"{time.time() - t0:.0f}s", (out / f"{name}.webp").stat().st_size // 1000, "KB", flush=True)


if __name__ == "__main__":
    for name in sys.argv[2:] or GROUNDS: arena(name, Path(sys.argv[1]))
