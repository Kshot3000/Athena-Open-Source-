"""PLAY-3D-1: what the games are played with, seen straight from the front and cut out: no glow and no floor, because it lies under letters.

    python release/abilities/pieces.py <folder> [name...]     then: python release/abilities/pieces.py --pack <folder> ui/assets/play

`marble` is a surface and not a thing: the wheel cuts its slices from it.
"""
import math, sys, time
from pathlib import Path

PIECES = {}
def piece(wide, size=256):
    """A picture `size` wide of a room `wide` units wide, its middle at 0, 0, 0."""
    def keep(make): PIECES[make.__name__] = (make, wide, size); return make
    return keep


def pack(source, home):
    import io
    from PIL import Image
    for file in sorted(Path(source).glob("*.png")):
        im = Image.open(file).convert("RGBA"); im = im.crop(im.getchannel("A").getbbox()) if file.stem in ("king", "queen", "jack", "back") else im.convert("RGB") if file.stem in ("marble", "frets", "ebony") else Image.alpha_composite(Image.new("RGBA", im.size, (190, 190, 190, 255)), im).convert("RGB") if file.stem == "block" else im; out = io.BytesIO(); im.save(out, "WEBP", quality=86, alpha_quality=90, method=6); Path(home, f"{file.stem}.webp").write_bytes(out.getvalue()); print(file.stem, im.size, out.tell() // 1000, "KB")


if "--pack" in sys.argv: pack(*sys.argv[2:4]); sys.exit()

import bpy
import kit
from kit import *

kit.CLEAR = True


def front(wide, letters):
    """Straight from the front, without perspective, so a ball is a circle and a wheel is round."""
    stage(eye=(0, -9, 0), look=(0, 0, 0), blur=0); kit.S.camera.data.type = "ORTHO"; kit.S.camera.data.ortho_scale = wide; kit.S.camera.data.sensor_fit = "HORIZONTAL"
    # A letter stands in the middle: the lamps in front light it but leave no white patch there, and one small lamp puts a glint near the edge.
    for o in [o for o in kit.S.objects if letters and o.type == "LIGHT" and o.location.y < 0]: o.visible_glossy = False
    if letters: kit._lamp((-5, -.1, 5), (0, 0, 0), (2.2, 2.2), 260, (1, .95, .88))


@piece(2.04)
def gold():
    ball(1, paint("#ffc04d", .28, .9, .26, .45))

@piece(2.04)
def blue():
    ball(1, paint("#1f6dff", .16, 1, .22)); ring(.90, .035, paint("#bfe4ff", .2, 1, .8), (0, -.42, 0))

@piece(2.04)
def dark():
    ball(1, paint("#0a1a40", .20, 1, .05))

@piece(2.04)
def glass():
    """A letter that is typed and not yet tried."""
    ball(1, paint("#2b4f9c", .12, 1, .10))

@piece(2.04)
def dish():
    """Where no letter lies yet."""
    lathe([(0, -.16), (.30, -.15), (.60, -.10), (.84, .02), (.90, .10), (.96, .12), (1.0, .06)], paint("#0c2358", .55, .15, .02), turn=(90, 0, 0)); ring(.945, .018, paint("#4f86e8", .3, .6, .25), (0, -.12, 0))

@piece(2.24, 960)
def rim():
    """The wheel's gold: what goes round it, and its middle. Its slices lie under it, 1 wide."""
    ring(1.045, .055, GOLD); ring(.985, .016, paint("#8a5a14", .4, .2, 0, 1), (0, -.03, 0)); lathe([(0, .17), (.05, .165), (.10, .13), (.125, .07), (.15, .05), (.165, 0)], GOLD, turn=(90, 0, 0)); ball(.066, paint("#1f6dff", .1, 1, .45), (0, -.16, 0))

@piece(2.0, 640)
def marble():
    _ = plate(2.4, 2.4, MARBLE, deep=.1, round_=.01)

@piece(2.1, 320)
def king():
    n = 7; lathe([(.66, -.52), (.72, -.50), (.72, -.30), (.67, -.28)], GOLD, solid=.05); ring(.72, .035, GOLD, (0, 0, -.50), (0, 0, 0)); ring(.72, .035, GOLD, (0, 0, -.30), (0, 0, 0))
    for k in range(n):
        a = 2 * math.pi * k / n - math.pi / 2; x, y = .73 * math.cos(a), .73 * math.sin(a); t = (0, 0, math.degrees(a) + 90)
        group([shape([(-.27, -.32), (.27, -.32), (.05, .36), (-.05, .36)], .05, GOLD, bevel=.02), ball(.085, paint("#1f6dff", .1, 1, .3), (0, 0, .44))], (x, y, 0), t); ball(.07, paint("#d6203e", .1, 1, .3) if k % 2 else paint("#1f6dff", .1, 1, .3), (x * 1.03, y * 1.03, -.40))

@piece(2.36, 320)
def queen():
    """A diadem with rays, as Athena wears one."""
    for k in range(-4, 5):
        a = math.radians(90 + k * 19); long = .56 if k % 2 == 0 else .36; out_ = [(-.055, 0), (.055, 0), (0, long)]
        shape(out_, .05, GOLD, (.56 * math.cos(a), 0, -.30 + .56 * math.sin(a)), (90, 90 - math.degrees(a), 0), bevel=.012)
    line([(.56 * math.cos(math.radians(k)), 0, -.30 + .56 * math.sin(math.radians(k))) for k in range(0, 181, 9)], .075, GOLD); [ball(.06, PEARL, (.56 * math.cos(math.radians(k)), -.08, -.30 + .56 * math.sin(math.radians(k)))) for k in (14, 52, 128, 166)]; ball(.10, paint("#1f6dff", .1, 1, .35), (0, -.09, .26))

@piece(2.1, 320)
def jack():
    """A laurel wreath, open at the top."""
    leaf = [(0, 0), (.09, .09), (.115, .20), (.08, .32), (0, .43), (-.08, .32), (-.115, .20), (-.09, .09)]
    for side in (-1, 1):
        line([(side * .66 * math.sin(math.radians(k)), 0, -.66 * math.cos(math.radians(k))) for k in range(0, 146, 8)], .028, GOLD)
        for n, k in enumerate(range(12, 150, 19)):
            a = math.radians(k); x, z = side * .66 * math.sin(a), -.66 * math.cos(a)
            for lean, far in ((-44, -.06), (40, -.10)): shape(leaf, .03, GOLD, (x, far - n * .012, z), (90 + 7 * (1 if lean > 0 else -1), side * (90 - k + lean), side * (16 if lean > 0 else -16)), bevel=.014)
    ball(.085, paint("#1f6dff", .1, 1, .35), (0, -.12, -.66))

@piece(1.0, 300)
def back():
    """The back of a card, 1 wide and 1.42 tall: blue enamel with gold laid in."""
    plate(1.0, 1.42, paint("#123a94", .28, .9, .05), deep=.02, round_=.09, edge=.006)
    for w, t in ((.445, .010), (.395, .005)): line([(x, -.012, z) for x, z in ((-w, -w - .21), (w, -w - .21), (w, w + .21), (-w, w + .21))], t, GOLD, closed=True, smooth=False)
    for k in range(16):
        long = .30 if k % 4 == 0 else .21 if k % 2 == 0 else .13; shape([(-.022, .07), (.022, .07), (0, long)], .008, GOLD, (0, -.014, 0), (90, k * 22.5, 0), bevel=.003)
    ring(.072, .012, GOLD, (0, -.016, 0)); ball(.055, paint("#1f6dff", .1, 1, .6), (0, -.016, 0), (1, .6, 1))
    for x in (-.31, .31):
        for z in (-.52, .52): ball(.02, PEARL, (x, -.012, z), (1, .5, 1)); ring(.034, .005, GOLD, (x, -.012, z))


def _tile(m, light=None):
    """A square tile that stands up, with a soft edge that takes the light."""
    plate(1.92, 1.92, m, deep=.36, round_=.34, edge=.10)
    if light: line([(x, -.19, z) for x, z in _corners(.84, .24)], .010, light, closed=True, smooth=False)

def _corners(far, r):
    return [(sx * (far - r) + r * math.cos(math.radians(a + k * 15)), sz * (far - r) + r * math.sin(math.radians(a + k * 15))) for sx, sz, a in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)) for k in range(7)]

@piece(2.0, 160)
def tile():
    _tile(paint("#1d4fb8", .26, .8, .10))

@piece(2.0, 160)
def lit():
    _tile(paint("#2f86ff", .20, .9, .26))

@piece(2.0, 160)
def brass():
    _tile(paint("#ffc04d", .30, .8, .26, .40))

@piece(2.0, 160)
def well():
    """A square that waits for its letter or number."""
    shape(_corners(.96, .34), .10, paint("#123377", .4, .5, .04), (0, 0, 0), bevel=.03, holes=[_corners(.89, .27)]); plate(1.86, 1.86, paint("#071740", .6, .1, .02), (0, .22, 0), deep=.1, round_=.2)

@piece(2.0, 320)
def block():
    """A toy block without a color of its own: the page lays one under it, so it is light, and only its edges are darker. 1.2 times as wide as tall."""
    plate(1.99, 1.99 / 1.2, paint("#f4f4f4", .45, .3, .30), deep=.5, round_=.30, edge=.13)


@piece(2.0, 640)
def body():
    """The metronome without its rod. The rod turns at the middle, .86 of the way down (metronome-view.mjs, BODY)."""
    import bmesh
    def block(w0, d0, w1, d1, z0, z1, m, bevel=.03):
        me = bpy.data.meshes.new("block"); v = [(sx * w / 2, sy * d / 2, z) for w, d, z in ((w0, d0, z0), (w1, d1, z1)) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        me.from_pydata(v, [], [(3, 2, 1, 0), (4, 5, 6, 7)] + [(k, (k + 1) % 4, 4 + (k + 1) % 4, 4 + k) for k in range(4)]); me.update(); return kit._put(bpy.data.objects.new("block", me), m, bevel=bevel)
    block(1.36, 1.0, .58, .44, -.84, .78, MARBLE); block(1.50, 1.14, 1.46, 1.10, -.95, -.80, GOLD, .025); block(.66, .52, .62, .48, .76, .84, GOLD, .02); ball(.065, GOLD, (0, 0, .89))
    for x in (-.60, .60): ball(.05, GOLD, (x, -.4, -.95))
    for s in (-1, 1): rod(.016, (s * .655, -.47, -.78), (s * .275, -.21, .74), GOLD)
    lean = -math.degrees(math.atan(.28 / 1.62)); parts = [plate(.34, 1.30, paint("#0c2a78", .7, 0, .05), (0, 0, 0), deep=.05, round_=.05)] + [plate(.25 if k % 3 == 0 else .15, .014, GOLD, (0, -.035, -.56 + k * .094), deep=.02, round_=.004, edge=.003) for k in range(13)]
    parts.append(line([(x, -.03, z) for x, z in ((-.17, -.65), (.17, -.65), (.17, .65), (-.17, .65))], .008, GOLD, closed=True, smooth=False)); group(parts, (0, -.385, -.02), (lean, 0, 0)); disc(.085, .06, GOLD, (0, -.56, -.72))


def _wood(dark, pale, size):
    m, t, b = kit._principled("wood", Roughness=.34, Coat_Weight=.45, Coat_Roughness=.15); co = t.nodes.new("ShaderNodeTexCoord"); mp = t.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (size, 1, .55); n = t.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 3.2; n.inputs["Detail"].default_value = 8; n.inputs["Distortion"].default_value = .5
    ramp = t.nodes.new("ShaderNodeValToRGB"); e = ramp.color_ramp.elements; e[0].position, e[0].color = .34, rgb(dark); e[1].position, e[1].color = .68, rgb(pale)
    t.links.new(co.outputs["Object"], mp.inputs[0]); t.links.new(mp.outputs[0], n.inputs["Vector"]); t.links.new(n.outputs[0], ramp.inputs[0]); t.links.new(ramp.outputs[0], b.inputs["Base Color"]); return m

@piece(4.0, 860)
def frets():
    """A fingerboard with gold frets, strings running down. The page lets its edges fall away."""
    plate(4.3, 2.3, _wood("#1d0d08", "#5a2c18", 9), deep=.1, round_=.01); [rod(.022, (-2.1, -.055, z), (2.1, -.055, z), GOLD) for z in (.62, .04, -.50)]
    disc(.085, .012, MARBLE, (0, -.052, -.23))

@piece(4.0, 860)
def ebony():
    """A fingerboard without frets, as a violin has."""
    plate(4.3, 2.3, _wood("#0b0809", "#2b1d1c", 11), deep=.1, round_=.01)


if __name__ == "__main__":
    folder = Path(sys.argv[1]).resolve(); folder.mkdir(parents=True, exist_ok=True)
    for name in sys.argv[2:] or PIECES:
        t = time.time(); make, wide, size = PIECES[name]; tall = {"back": 1.42, "block": 1 / 1.2, "frets": .5, "ebony": .5}.get(name, 1); front(wide, name in ("gold", "blue", "dark", "glass", "dish", "tile", "lit", "brass", "well", "block")); make(); shoot(folder / f"{name}.png", size, 48, tall, lambda path: None); print(f"{name} {time.time() - t:.0f}s", flush=True)
