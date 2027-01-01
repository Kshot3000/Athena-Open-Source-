"""SLIDES-3D-1: the places Studio's slides stand in. One for the first and the closing slide, and the same
place far out of focus behind everything that is read.

    python release/abilities/slides.py ui/assets/slides [olympus marble aegean] [--draft]

PowerPoint shows the same pictures, so they are JPEG, which every version of it opens. The left half is calm:
the title stands there. Colors are those of THEMES in ui/studio-layout.mjs.
"""
import sys
from pathlib import Path
import bpy
import halls, kit
from halls import brazier, column, sky
from kit import *
from kit import _lamp, _made, _put


def sea(color):
    m = bpy.data.materials.new("sea"); m.use_nodes = True; t = m.node_tree; b = t.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = rgb(color); b.inputs["Roughness"].default_value = .12; b.inputs["Coat Weight"].default_value = .6
    co = t.nodes.new("ShaderNodeTexCoord"); mp = t.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (.9, 3.4, 1); n = t.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 1.1; n.inputs["Detail"].default_value = 5
    up = t.nodes.new("ShaderNodeBump"); up.inputs["Strength"].default_value = .55; up.inputs["Distance"].default_value = .25
    t.links.new(co.outputs["Object"], mp.inputs[0]); t.links.new(mp.outputs[0], n.inputs["Vector"]); t.links.new(n.outputs[0], up.inputs["Height"]); t.links.new(up.outputs[0], b.inputs["Normal"])
    o = _made(bpy.ops.mesh.primitive_plane_add, size=1); o.scale = (60, 44, 1); _put(o, None, (0, 2, -.55), smooth=False); o.data.materials.append(m)


def terrace(slab, runner, vein, fire=True):
    """A row of columns that leads away on the right, over a floor that ends at the open sky."""
    halls.TALL = False; kit.stage(eye=(0, -8, 1.55), look=(.15, 3, 2.25), lens=27, blur=0, floor=False, glow=0)
    slab, runner = paint(*slab), paint(*runner)
    nodes = mat(MARBLE).node_tree.nodes; next(n for n in nodes if n.type == "TEX_NOISE").inputs["Scale"].default_value = .8; next(n for n in nodes if n.type == "VALTORGB").color_ramp.elements[1].color = vein
    for o in [o for o in kit.S.collection.objects if o.type == "LIGHT" or o.name.startswith("Ico") or o.location.y == 9]: bpy.data.objects.remove(o)
    for i in range(0, 7):
        for j in range(-5, 8): box((1.56, 1.56, .1), slab, (i * 1.6 + .2, j * 1.6, -.05), bevel=.012)
    box((11.2, 20.8, .06), GOLD, (5, 1.6, -.075), bevel=0); box((.34, 20.8, .55), MARBLE, (-.62, 1.6, -.22)); box((.10, 20.8, .03), GOLD, (-.72, 1.6, .05), bevel=.008)
    rows = (-2.2, .9, 4.0, 7.1, 10.2); x = 3.75
    for y in rows: column(x, y, 5.0)
    box((.95, 15, .34), MARBLE, (x, 4, 5.18)); box((1.05, 15.2, .07), GOLD, (x, 4, 5.39), bevel=.01); box((1.25, 15.4, .30), MARBLE, (x, 4, 5.58))
    box((.9, 15, .012), runner, (x - 1.5, 3, .006), bevel=.004); [box((.05, 15, .016), GOLD, (x - 1.5 + s * .47, 3, .008), bevel=.004) for s in (-1, 1)]
    if fire: [brazier(x - .05, y, 1.0) for y in (2.45, 5.55)]
    # The same row once more behind the first, so the place goes on.
    for y in (4.0, 7.1, 10.2): column(x + 3.4, y, 5.0)


def olympus():
    terrace(("#0a1c46", .12, .9), ("#0b2564", .85, 0), (.58, .63, .74, 1)); sky((26, 62, 140), (10, 28, 78), (4, 11, 36), stars=420, moon=(985, 250, 40)); sea("#0a2154")
    _lamp((-3, -6, 6.5), (3, 3, 1.5), (5, 4), 520, (.62, .76, 1)); _lamp((1, 12, 6), (3, 2, 0), (8, 3), 620, (.35, .58, 1)); _lamp((0, -7, 3), (3.5, 0, 2.5), (3, 3), 180, (1, .82, .6))


def sun(power, color, turn):
    l = bpy.data.lights.new("sun", "SUN"); l.energy = power; l.color = color; l.angle = .03; o = bpy.data.objects.new("sun", l); kit.S.collection.objects.link(o); o.rotation_euler = [math.radians(a) for a in turn]


def marble():
    terrace(("#efe8d8", .18, .7), ("#d9c69a", .8, 0), (.70, .68, .64, 1), fire=False); sky((255, 232, 196), (246, 240, 228), (206, 220, 236), stars=0); sea("#a9c3cc")
    kit.S.world.node_tree.nodes["Background"].inputs[1].default_value = 0; sun(2.6, (1, .93, .80), (52, 0, -48)); _lamp((-4, -7, 7), (2, 3, 1.5), (8, 6), 900, (1, .97, .92)); _lamp((0, 11, 6), (2, 2, 1), (9, 3), 700, (1, .95, .86))


def aegean():
    terrace(("#dfe9ea", .16, .8), ("#1c7f9c", .8, 0), (.62, .72, .78, 1), fire=False); sky((120, 205, 222), (22, 112, 146), (8, 66, 92), stars=0); sea("#0d6c8c")
    sun(2.2, (1, .90, .74), (54, 0, -46)); _lamp((-3, -6, 6.5), (3, 3, 1.5), (6, 4), 420, (.7, .9, 1)); _lamp((1, 12, 6), (3, 2, 0), (8, 3), 500, (.6, .9, 1))


PLACES = {"olympus": (olympus, "081634"), "marble": (marble, "F5F2EA"), "aegean": (aegean, "0A425A")}


def lay(png, out, name, color):
    """The title's half sinks into the color of the theme; the page is the same place, far out of focus."""
    from PIL import Image, ImageFilter
    im = Image.open(png).convert("RGB"); w, h = im.size; flat = Image.new("RGB", im.size, tuple(int(color[k:k + 2], 16) for k in (0, 2, 4)))
    def over(picture, left, right, until):
        ramp = Image.new("L", (256, 1)); ramp.putdata([round(255 * (left + (right - left) * min(1, max(0, k / 255 - .12) / until) ** 1.5)) for k in range(256)]); return Image.composite(flat, picture, ramp.resize((w, h)))
    over(im, .90, .0, .62).save(out / f"{name}.jpg", quality=84, optimize=True, progressive=False)
    over(im.filter(ImageFilter.GaussianBlur(w / 62)), .90, .74, .9).resize((1066, 600), Image.LANCZOS).save(out / f"{name}-page.jpg", quality=86, optimize=True)
    print(name, *((out / f"{name}{e}.jpg").stat().st_size for e in ("", "-page")))


if __name__ == "__main__":
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True); small = "--draft" in sys.argv
    for name in [a for a in sys.argv[2:] if a in PLACES] or PLACES:
        make, color = PLACES[name]; png = f"/tmp/slide-{name}.png"; make()
        shoot(png, *((640, 20) if small else (1600, 48)), .5625, after=(lambda path: None) if name != "olympus" else None)
        lay(png, out, name, color)
