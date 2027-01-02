"""PLAY-3D-1: what the games are played with, seen straight from the front and cut out: no glow and no floor, because it lies under letters.

    python release/abilities/pieces.py <folder> [name...]     then: python release/abilities/pieces.py --pack <folder> ui/assets/play

`marble` is a surface and not a thing: the wheel cuts its slices from it.
"""
import math, sys, time
from pathlib import Path

MUSES = ("clio", "urania", "thalia", "erato", "euterpe", "calliope", "polymnia", "terpsichore", "themis")
PIECES = {}
def piece(wide, size=256):
    """A picture `size` wide of a room `wide` units wide, its middle at 0, 0, 0."""
    def keep(make): PIECES[make.__name__] = (make, wide, size); return make
    return keep


def _steps(im):
    """How much the shade of a book covers, in steps of 4: a third smaller and no step to be seen. A lower `alpha_quality` leaves blotches."""
    from PIL import Image
    im.putalpha(im.getchannel("A").point(lambda v: v if v >= 200 else (v + 2) // 4 * 4)); return im


def pack(source, home):
    import io
    from PIL import Image
    for file in sorted(Path(source).glob("*.png")):
        im = Image.open(file).convert("RGBA"); im = im.crop(im.getchannel("A").getbbox()) if file.stem in ("foil", "king", "queen", "jack", "back", "cup", "jaw") or file.stem.startswith(("dish_", "sound_", "tune_", "course_")) else _steps(im) if file.stem in ("book", "bound", "pad") else im.convert("RGB") if file.stem in ("marble", "frets", "ebony") else Image.alpha_composite(Image.new("RGBA", im.size, (190, 190, 190, 255)), im).convert("RGB") if file.stem == "block" else im; out = io.BytesIO(); own = next((g for g in ("house", "near", "mail", "learn", "make", "sky", "now", "link", "toy", "draw", "win", "clock", "code", "plan", "brain", "map", "food", "deck", "desk", "dish", "sound", "tune", "course", "exact") if file.stem.startswith(f"{g}_")), "muses" if file.stem in MUSES else ""); home_ = Path(home).parent / {"sky": "weather", "toy": "toys", "dish": "dishes", "sound": "sounds", "tune": "tunes", "course": "courses"}.get(own, own) if own else Path(home); home_.mkdir(exist_ok=True); im.save(out, "WEBP", quality=74 if file.stem in ("folder", "foil") else 86, alpha_quality=100 if file.stem in ("book", "bound") else 70 if file.stem == "foil" else 90, method=6); (home_ / f"{file.stem.removeprefix(own + '_')}.webp").write_bytes(out.getvalue()); print(file.stem, im.size, out.tell() // 1000, "KB")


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


def _wood(dark, pale, size, lying=False):
    m, t, b = kit._principled("wood", Roughness=.34, Coat_Weight=.45, Coat_Roughness=.15); co = t.nodes.new("ShaderNodeTexCoord"); mp = t.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (.55, 1, size) if lying else (size, 1, .55); n = t.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 3.2; n.inputs["Detail"].default_value = 8; n.inputs["Distortion"].default_value = .5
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


@piece(4.0, 900)
def desk():
    """The board of a music stand. The page stretches its middle and keeps its edges (border-image)."""
    plate(3.98, 2.46, _wood("#1d0d08", "#5a2c18", 7, True), deep=.14, round_=.10, edge=.045); line([(x, -.072, z) for x, z in ((-1.91, -1.15), (1.91, -1.15), (1.91, 1.15), (-1.91, 1.15))], .007, GOLD, closed=True, smooth=False)

def _lamplit():
    """Marble in lamplight, so that what lies on it stays the brightest."""
    night = mat(MARBLE).copy()
    for n in night.node_tree.nodes:
        for e in n.color_ramp.elements if n.type == "VALTORGB" else (): e.color = (e.color[0] * .46, e.color[1] * .50, e.color[2] * .62, 1)
    return night

@piece(4.0, 900)
def cloth():
    """CARD-TABLE-1: the table Solitaire is played on, from above: white marble, a gold band, blue cloth sunk into it. The page stretches its middle and keeps its edges (border-image)."""
    plate(3.98, 2.46, _lamplit(), deep=.20, round_=.16, edge=.07)
    felt, t, b = kit._principled("felt", Roughness=.95, Sheen_Weight=.55, Sheen_Roughness=.5, Specular_IOR_Level=.05); b.inputs["Base Color"].default_value = rgb("#123f9e"); b.inputs["Sheen Tint"].default_value = rgb("#4f86ff")
    plate(3.70, 2.18, GOLD, (0, -.055, 0), deep=.13, round_=.085, edge=.03); plate(3.625, 2.105, paint("#081a44", .6, .1), (0, -.0655, 0), deep=.13, round_=.06, edge=.004); plate(3.60, 2.08, felt, (0, -.067, 0), deep=.13, round_=.05, edge=.03)

@piece(4.0, 900)
def lip():
    """What the sheet stands on, with a brass clip at each end."""
    box((3.98, .30, .15), _wood("#2a140b", "#6e3a20", 9, True), (0, 0, -.045), bevel=.03); rod(.011, (-1.95, -.155, .012), (1.95, -.155, .012), GOLD)
    for s_ in (-1, 1): box((.11, .05, .20), GOLD, (s_ * 1.62, -.17, .03), bevel=.022); ball(.030, GOLD, (s_ * 1.62, -.20, -.02))


# ---- Beat maker and Score keeper (PADS-3D-1) ----
@piece(2.0, 200)
def pad():
    """A rubber key of a drum machine. Only shade and light, as a book is: the page lays its color under it, and keeps its corners (border-image)."""
    m, t, b = kit._principled("cloth-rubber", Roughness=.34, Coat_Weight=.5, Coat_Roughness=.22); b.inputs["Base Color"].default_value = (.5, .5, .5, 1)
    plate(1.92, 1.92, m, deep=.50, round_=.34, edge=.17)

@piece(4.0, 900)
def deck():
    """The case the pads sit in: dark metal, a gold line, a screw in each corner."""
    plate(3.98, 2.46, paint("#16305f", .36, .35, .03, .55), deep=.16, round_=.15, edge=.06); plate(3.66, 2.14, paint("#050d1f", .6, .2), (0, -.045, 0), deep=.09, round_=.08, edge=.02)
    line([(x, -.092, z) for x, z in ((-1.835, -1.075), (1.835, -1.075), (1.835, 1.075), (-1.835, 1.075))], .010, GOLD, closed=True, smooth=False)
    for x in (-1.91, 1.91):
        for z in (-1.15, 1.15): ball(.036, GOLD, (x, -.08, z), (1, .6, 1))

@piece(2.3, 420)
def cup():
    """What the winner gets."""
    g = paint("#ffbf45", .22, .6, .16, .62); parts = [lathe([(0, 0), (.44, 0), (.44, .10), (.36, .13), (.34, .30), (0, .30)], MARBLE, (0, 0, -1.08)), ring(.44, .018, g, (0, 0, -.97), (0, 0, 0))]
    parts.append(lathe([(0, 0), (.26, 0), (.26, .05), (.10, .11), (.065, .20), (.062, .34), (.15, .43), (.38, .60), (.53, .86), (.58, 1.14), (.61, 1.22), (.565, 1.22), (.53, 1.10), (.46, .86), (.20, .58), (0, .52)], g, (0, 0, -.78))); parts.append(ring(.36, .016, g, (0, 0, -.20), (0, 0, 0)))
    parts += [line([(s_ * .56, 0, .33), (s_ * .88, 0, .33), (s_ * .90, 0, .02), (s_ * .70, 0, -.14), (s_ * .42, 0, -.16)], .044, g) for s_ in (-1, 1)]; group(parts, (0, 0, .05), (16, 0, 0))


def _medal(metal, n):
    disc(.94, .13, metal, bevel=.05); ring(.80, .035, metal, (0, -.07, 0)); text(n, 1.02, paint("#1a2444", .4, .5), (0, -.10, -.02), deep=.09, bevel=.02)

@piece(2.0, 160)
def first():
    _medal(paint("#ffc04d", .26, .7, .20, .5), "1")

@piece(2.0, 160)
def second():
    _medal(paint("#dfe8f4", .24, .7, .12, .45), "2")

@piece(2.0, 160)
def third():
    _medal(paint("#d27a3c", .28, .7, .14, .5), "3")


# ---- Books (BOOKS-3D-1) ----
# A book stands on its ledge, drawn as furniture makers draw: its front is a true 2 x 3, and what lies behind is moved up and to the right, so a cover lies exactly on it.
BACK = (.34, .30)
CLOTH = "cloth"

def _cloth():
    """White cloth over board. `_bind` makes of it only what is darker and what is lighter, and the page gives the color."""
    m, t, b = kit._principled(CLOTH, Roughness=.78); b.inputs["Base Color"].default_value = (.55, .55, .55, 1); co = t.nodes.new("ShaderNodeTexCoord"); last = None
    for k, (along, across) in enumerate((((1, 0, 0), 62), ((0, 0, 1), 62))):
        w = t.nodes.new("ShaderNodeTexWave"); w.bands_direction = "X" if k == 0 else "Z"; w.inputs["Scale"].default_value = across / 2; w.inputs["Distortion"].default_value = 2.2; w.inputs["Detail"].default_value = 2; w.inputs["Detail Scale"].default_value = 9; t.links.new(co.outputs["Object"], w.inputs["Vector"])
        u = t.nodes.new("ShaderNodeBump"); u.inputs["Strength"].default_value = .15; u.inputs["Distance"].default_value = .012; t.links.new(w.outputs["Fac"], u.inputs["Height"]); last and t.links.new(last.outputs[0], u.inputs["Normal"]); last = u
    t.links.new(last.outputs[0], b.inputs["Normal"]); return m

def _paper():
    """The edges of many pages."""
    m, t, b = kit._principled("paper", Roughness=.8); co = t.nodes.new("ShaderNodeTexCoord"); mp = t.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (.6, 90, .6); n = t.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 1.6; n.inputs["Detail"].default_value = 3
    ramp = t.nodes.new("ShaderNodeValToRGB"); e = ramp.color_ramp.elements; e[0].position, e[0].color = .30, rgb("#a98d5e"); e[1].position, e[1].color = .62, rgb("#fff3d6")
    t.links.new(co.outputs["Object"], mp.inputs[0]); t.links.new(mp.outputs[0], n.inputs["Vector"]); t.links.new(n.outputs[0], ramp.inputs[0]); t.links.new(ramp.outputs[0], b.inputs["Base Color"]); return m

def _board(m):
    """The front board: round at the back of the book, a groove where it folds, soft edges."""
    across = [-1 + .004 * k for k in range(60)] + [-.76 + k * .04 for k in range(43)] + [.96 + k * .004 for k in range(11)]; up = [-1.5 + .004 * k for k in range(11)] + [-1.46 + k * .0973333 for k in range(1, 30)] + [1.46 + k * .004 for k in range(11)]
    def deep(x, z):
        back = .055 * (1 - min(1, (x + 1) / .10)) ** 2.4; fold = .030 * math.exp(-((x + .855) / .026) ** 2); near = min(x + 1 + .03, 1 - x, 1.5 - abs(z)); edge = .030 - math.sqrt(max(0, .030 ** 2 - (.030 - near) ** 2)) if near < .030 else 0
        return back + fold + edge
    v = [(x, deep(x, z), z) for z in up for x in across]; n = len(across); me = bpy.data.meshes.new("board"); me.from_pydata(v, [], [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(len(up) - 1) for i in range(n - 1)]); me.update()
    kit._put(bpy.data.objects.new("board", me), m); box((1.96, .03, 2.98), m, (.01, .045, 0), bevel=.01)

def _lean(move=(0, 0)):
    """Everything behind the front goes up and to the right."""
    from mathutils import Matrix
    bpy.context.view_layer.update(); graph = bpy.context.evaluated_depsgraph_get(); slant = Matrix(((1, BACK[0], 0, move[0]), (0, 1, 0, 0), (0, BACK[1], 1, move[1]), (0, 0, 0, 1)))
    for o in [o for o in kit.S.objects if o.type in ("MESH", "CURVE") and o.location.y < 8]:
        me = bpy.data.meshes.new_from_object(o.evaluated_get(graph)); me.transform(slant @ o.matrix_world); n = bpy.data.objects.new(o.name, me); kit.S.collection.objects.link(n); n.visible_camera = o.visible_camera; bpy.data.objects.remove(o)

def _book(frame):
    # Paper is not blue: the ice light from the right is a pale one here.
    for o in kit.S.objects:
        if o.type == "LIGHT" and o.data.color[0] < .5: o.data.color = (1, .95, .86); o.data.energy *= .34
    m = _cloth(); _board(m); box((1.94, .24, 2.90), _paper(), (.005, .175, 0), bevel=.004); box((.05, .28, 2.98), m, (-.972, .18, 0), bevel=.02); box((1.98, .045, 2.99), m, (.008, .318, 0), bevel=.015)
    if frame:
        def notched(far, r): return [(sx * (.91 - far) + (.045 if sx < 0 else 0) * 2 - sx * r * math.cos(a), sz * (1.40 - far) - sz * r * math.sin(a)) for sx, sz, turn in ((1, 1, 0), (-1, 1, 1), (-1, -1, 0), (1, -1, 1)) for k in range(7) for a in [math.radians((k if turn else 6 - k) * 15)]]
        for far, r, thick in ((0, .10, .0115), (.045, .10, .006)): line([(x, -.001, z) for x, z in notched(far, r)], thick, paint("#ffca62", .32, .3, .42, .4), closed=True, smooth=False)

@piece(2.2, 480)
def book():
    """A bound book with nothing on it. Made for a picture of 2.2 x 3.24 with the cover at .04 from the left and .07 from the bottom."""
    _book(False); _lean((-.06, -.05))

@piece(2.2, 480)
def bound():
    """The same with a gold frame pressed into the cloth."""
    _book(True); _lean((-.06, -.05))

@piece(2.32, 560)
def ledge():
    """What a book stands on: dark marble with a gold edge. The book is there for its shadow, and is not seen."""
    _book(False)
    for o in kit.S.objects:
        if o.type == "MESH" and o.location.y < 8: o.visible_camera = False
    box((2.14, .56, .11), paint("#1b4aa6", .20, .9, .16), (0, .16, -1.557), bevel=.012); box((2.16, .012, .022), GOLD, (0, -.122, -1.523), bevel=.004); box((2.16, .012, .022), GOLD, (0, -.122, -1.600), bevel=.004); _lean((-.05, 1.5))


# ---- DESK-3D-1: the leather folder that a finished page lies in, and the gold corners that hold the page. Both keep their edges (border-image). ----
def _leather(color):
    m, t, b = kit._principled("leather", Roughness=.46, Coat_Weight=.30, Coat_Roughness=.30); b.inputs["Base Color"].default_value = rgb(color); co = t.nodes.new("ShaderNodeTexCoord"); v = t.nodes.new("ShaderNodeTexVoronoi"); v.inputs["Scale"].default_value = 30; u = t.nodes.new("ShaderNodeBump"); u.inputs["Strength"].default_value = .30; u.inputs["Distance"].default_value = .02
    t.links.new(co.outputs["Object"], v.inputs["Vector"]); t.links.new(v.outputs["Distance"], u.inputs["Height"]); t.links.new(u.outputs[0], b.inputs["Normal"]); return m

@piece(4.0, 900)
def folder():
    plate(3.98, 2.48, _leather("#123a86"), deep=.16, round_=.13, edge=.05); line([(x, -.080, z) for x, z in ((-1.90, -1.15), (1.90, -1.15), (1.90, 1.15), (-1.90, 1.15))], .009, GOLD, closed=True, smooth=False)

@piece(4.0, 900)
def corners():
    for x in (-1, 1):
        for z in (-1, 1):
            cap = [(0, .07), (.02, .02), (.07, 0), (.40, 0), (0, .40)]; shape([(x * (1.985 - a), z * (1.235 - b)) for a, b in (cap if x * z > 0 else cap[::-1])], .07, GOLD, (0, -.10, 0), bevel=.022); ball(.030, paint("#1f6dff", .1, 1, .45), (x * 1.865, -.15, z * 1.115), (1, .6, 1))


# ---- WALL-3D-1: what a wall calendar and a poster hang on. ----
@piece(1.08, 72)
def wire():
    """Two hoops of a wire binding and their hole, side by side as often as the page is wide. The page's edge runs through the middle of the picture."""
    plate(.46, .17, paint("#101b33", .7, .1), (0, .05, -.27), deep=.02, round_=.04)
    for x in (-.115, .115): line([(x, -.02, -.28), (x, -.10, -.18), (x, -.15, .04), (x, -.10, .26), (x, .02, .33), (x, .12, .26)], .050, GOLD)

@piece(3.0, 420)
def hook():
    """The bow in the middle of the binding, on its nail."""
    line([(-1.30, 0, -.62), (-.95, 0, -.60), (-.52, 0, -.40), (-.20, 0, .18), (0, 0, .30), (.20, 0, .18), (.52, 0, -.40), (.95, 0, -.60), (1.30, 0, -.62)], .052, GOLD)
    disc(.25, .10, GOLD, (0, -.10, .34), bevel=.04); ball(.14, paint("#1f6dff", .1, 1, .40), (0, -.16, .34), (1, .6, 1))

@piece(4.0, 900)
def rail():
    rod(.060, (-1.86, 0, 0), (1.86, 0, 0), GOLD)
    for x in (-1, 1): ring(.066, .022, GOLD, (x * 1.80, 0, 0), (0, 90, 0)); ball(.10, paint("#1f6dff", .1, 1, .30), (x * 1.89, 0, 0)); ring(.060, .018, GOLD, (x * 1.85, 0, 0), (0, 90, 0))

@piece(1.0, 200)
def clip():
    """A clip on its rail: the ring goes round the rail, the jaw holds the sheet at the very edge."""
    ring(.155, .040, GOLD, (0, -.02, .40), (90, 0, 0)); box((.07, .07, .16), GOLD, (0, 0, .18), bevel=.02)
    shape([(-.30, .12), (.30, .12), (.41, -.30), (-.41, -.30)], .16, GOLD, (0, 0, -.06), bevel=.045); rod(.055, (-.40, -.06, -.40), (.40, -.06, -.40), GOLD, bevel=.02); disc(.085, .06, paint("#1f6dff", .1, 1, .35), (0, -.10, -.12), bevel=.02)


# ---- NOTES-3D-1: what holds the sheet of Meeting notes on its board. ----
@piece(3.0, 420)
def jaw():
    """The clip of a clipboard. The sheet goes in under its lower edge; the picture's lower third lies over the sheet."""
    shape([(-.52, .36), (-.44, .46), (.44, .46), (.52, .36), (.56, .06), (-.56, .06)], .10, GOLD, (0, -.02, 0), bevel=.035, holes=()); ring(.115, .034, GOLD, (0, -.10, .28)); disc(.10, .06, paint("#1f6dff", .1, 1, .35), (0, -.09, .28), bevel=.02)
    shape([(-1.28, .10), (-1.22, .16), (1.22, .16), (1.28, .10), (1.34, -.24), (1.28, -.30), (-1.28, -.30), (-1.34, -.24)], .14, GOLD, (0, -.08, -.02), bevel=.05)
    rod(.055, (-1.26, -.17, -.27), (1.26, -.17, -.27), GOLD, bevel=.02)
    for x in (-1, 1): disc(.055, .04, paint("#1f6dff", .1, 1, .35), (x * 1.08, -.16, -.06), bevel=.015)


# ---- PAGE-3D-1: an article is a page of a bound encyclopedia, with a capital in gold and enamel and a silk ribbon. ----
@piece(2.0, 200)
def capital():
    """The plate under the first letter. It is quiet in the middle, where the letter stands."""
    plate(1.92, 1.92, GOLD, deep=.20, round_=.16, edge=.05); plate(1.66, 1.66, paint("#123a86", .20, .9, .12), (0, -.07, 0), deep=.12, round_=.09, edge=.03)
    line([(x, -.145, z) for x, z in ((-.72, -.72), (.72, -.72), (.72, .72), (-.72, .72))], .016, GOLD, closed=True, smooth=False)
    for sx in (-1, 1):
        for sz in (-1, 1):
            curl = lambda a, r: (sx * (.50 + r * math.cos(a)), -.145, sz * (.50 + r * math.sin(a)))
            line([curl(math.radians(45 + 30 * k), .20 - .0135 * k) for k in range(13)], .017, GOLD, taper=[1] * 9 + [.9, .8, .7, .6]); ball(.036, paint("#39b8ff", .1, 1, .6), (sx * .52, -.15, sz * .52))

@piece(1.0, 110)
def ribbon():
    """The bookmark of the book, hanging over the page. Seen from the front in a picture two and a half times as high as wide."""
    silk = paint("#b3202c", .42, .35, .12); n = 26; v, f = [], []
    for k in range(n + 1):
        z = 1.20 - 2.3 * k / n; y = -.06 * math.sin(k / n * 7); notch = .20 if k == n else 0
        v += [(-.27, y, z - (.0 if k < n else .0)), (0, y - .02, z + notch), (.27, y, z)]
    for k in range(n): f += [(3 * k, 3 * k + 1, 3 * k + 4, 3 * k + 3), (3 * k + 1, 3 * k + 2, 3 * k + 5, 3 * k + 4)]
    me = bpy.data.meshes.new("ribbon"); me.from_pydata(v, [], f); me.update(); kit._put(bpy.data.objects.new("ribbon", me), silk)
    for x in (-.21, .21): line([(x, -.075 - .06 * math.sin(k / n * 7), 1.20 - 2.3 * k / n) for k in range(n)], .012, GOLD)


# ---- SHOP-3D-1: what Athena builds runs on a device, and a script prints on paper. ----
@piece(2.0, 400)
def device():
    """The frame of a phone, a tablet or a screen, by its corners (border-image): dark glass in a gold rim. Its middle is open, the page shows there."""
    def corner(half, r): return [(sx * (half - r) + r * math.cos(a), sz * (half - r) + r * math.sin(a)) for sx, sz, t in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)) for k in range(13) for a in [math.radians(t + 7.5 * k)]]
    shine = paint("#ffc65a", .26, .6, .34, .55)
    shape(corner(.975, .44), .20, shine, bevel=.03, holes=[corner(.80, .30)]); shape(corner(.90, .385), .16, paint("#0e2350", .14, 1, .10), (0, -.07, 0), bevel=.025, holes=[corner(.72, .235)])
    line([(x, -.16, z) for x, z in corner(.735, .25)], .018, paint("#5aa2ff", .1, 1, .9), closed=True, smooth=False)

@piece(3.0, 420)
def foot():
    """What a screen stands on. Its neck goes up behind the screen."""
    shape([(-.34, .52), (.34, .52), (.46, -.18), (-.46, -.18)], .12, paint("#123a86", .18, 1, .14), (0, .10, 0), bevel=.03)
    for x in (-1, 1): line([(x * .33, .0, .52), (x * .45, .0, -.18)], .022, GOLD)
    plate(2.5, .24, GOLD, (0, -.06, -.26), deep=.5, round_=.10, edge=.045); plate(2.2, .05, paint("#3f8dff", .1, 1, .6), (0, -.32, -.26), deep=.03, round_=.02)

@piece(4.0, 900)
def slot():
    """The mouth of a printer. The paper comes out of it, downwards."""
    plate(3.96, .40, paint("#123a86", .18, 1, .14), deep=.30, round_=.18, edge=.05); line([(-1.86, -.16, .10), (1.86, -.16, .10)], .016, GOLD); plate(3.56, .085, paint("#03070f", .6, .1), (0, -.15, -.055), deep=.06, round_=.04, edge=.008); rod(.022, (-1.78, -.19, -.005), (1.78, -.19, -.005), GOLD)
    ball(.05, paint("#5fe0a6", .1, 1, 1.2), (1.84, -.17, -.05)); ball(.05, GOLD, (-1.84, -.17, -.05))


# ---- TAPE-3D-1: the Voice recorder is a tape machine. The reel turns over its coil, and the coil grows or shrinks; the needle of the dial is drawn by the page. ----
def _arc(r, a, b, n=18): return [(r * math.sin(math.radians(a + (b - a) * k / n)), r * math.cos(math.radians(a + (b - a) * k / n))) for k in range(n + 1)]

@piece(2.0, 400)
def reel():
    """Seen from the front, with three windows through which the tape shows. It looks the same after every third of a turn."""
    metal = paint("#dbe6f7", .26, .7, .16, .55); hub = paint("#123a86", .16, 1, .16)
    shape(_arc(.95, 0, 360, 96)[:-1], .05, metal, bevel=.02, holes=[_arc(.84, t - 43, t + 43) + _arc(.40, t + 30, t - 30) for t in (0, 120, 240)])
    ring(.95, .040, GOLD, (0, -.02, 0)); disc(.345, .10, hub, (0, -.03, 0), bevel=.03); ring(.345, .030, GOLD, (0, -.06, 0)); disc(.105, .10, GOLD, (0, -.10, 0), bevel=.035)
    for t in (0, 120, 240):
        a = math.radians(t + 60); x, z = math.sin(a), math.cos(a); box((.085, .05, .17), GOLD, (x * .20, -.09, z * .20), (0, math.degrees(a), 0), bevel=.02); ball(.042, paint("#39a8ff", .1, 1, .6), (x * .66, -.05, z * .66), (1, .6, 1)); ring(.046, .012, GOLD, (x * .66, -.05, z * .66))

@piece(2.0, 320)
def coil():
    """Tape wound on a reel, as large as it gets. It is a surface of turned rings."""
    edge = [(0, 0)] + [(.30 + .0034 * k, .014 + .0016 * math.sin(k * 2.4) * (1 + math.sin(k * .31)) - (.006 if k % 37 == 0 else 0)) for k in range(200)] + [(.985, -.04)]; lathe(edge, paint("#4a2a1e", .24, .9, .05, .3), turn=(90, 0, 0))

@piece(2.0, 360)
def console():
    """The front of the machine by its corners (border-image): blue enamel in a gold edge, a screw in each corner."""
    plate(1.97, 1.97, GOLD, deep=.24, round_=.20, edge=.06); plate(1.86, 1.86, paint("#0f3076", .20, 1, .10), (0, -.07, 0), deep=.20, round_=.15, edge=.03)
    for x in (-1, 1):
        for z in (-1, 1): disc(.050, .05, GOLD, (x * .855, -.18, z * .855), bevel=.018); box((.070, .012, .013), NAVY, (x * .855, -.208, z * .855), (0, 35 * x * z + 10, 0), bevel=0)

@piece(2.0, 420)
def dial():
    """How loud it is. The needle stands at 0, -.74 and goes from 48 degrees left to 48 degrees right."""
    plate(1.96, 1.24, GOLD, deep=.24, round_=.16, edge=.05); plate(1.80, 1.08, paint("#ffe9bd", .42, .9, .62), (0, -.08, 0), deep=.14, round_=.10, edge=.012); z0 = -.74
    def at(r, a): return (r * math.sin(math.radians(a)), -.158, z0 + r * math.cos(math.radians(a)))
    for a, b, c in ((-48, 14, "#173a7c"), (14, 40, "#c98412"), (40, 48, "#c8202c")): line([at(1.06, a + (b - a) * k / 16) for k in range(17)], .020, paint(c, .4, .3, .1))
    for k in range(13): a = -48 + 8 * k; line([at(1.06, a), at(1.17 if k % 3 == 0 else 1.12, a)], .014 if k % 3 == 0 else .009, paint("#173a7c" if a < 14 else "#c98412" if a < 40 else "#c8202c", .4, .3, .1), smooth=False)
    plate(1.80, .20, paint("#123a86", .16, 1, .14), (0, -.17, -.44), deep=.16, round_=.06, edge=.03); ball(.055, GOLD, (0, -.27, -.44), (1, .6, 1))

@piece(2.0, 260)
def cassette():
    """A recording in the list."""
    plate(1.90, 1.22, GOLD, deep=.22, round_=.14, edge=.05); plate(1.78, 1.10, paint("#1b57d6", .18, 1, .18), (0, -.08, 0), deep=.14, round_=.10, edge=.03); plate(1.46, .62, paint("#f6efdd", .45, .5, .22), (0, -.15, .12), deep=.04, round_=.06, edge=.01)
    plate(1.06, .36, paint("#0a1a3d", .12, 1, .06), (0, -.18, .04), deep=.04, round_=.17, edge=.01)
    for x in (-1, 1): disc(.165 if x < 0 else .135, .02, paint("#6b3c28", .3, .8, .08), (x * .30, -.205, .04), bevel=0); ring(.10, .034, PEARL, (x * .30, -.22, .04)); disc(.03, .03, GOLD, (x * .30, -.22, .04), bevel=.01)
    shape([(-.56, -.56), (.56, -.56), (.47, -.34), (-.47, -.34)], .06, GOLD, (0, -.17, 0), bevel=.02); [disc(.045, .03, NAVY, (x, -.22, -.46), bevel=0) for x in (-.30, .30)]


# ---- DISC-3D-1: Practice a song is a record player. The record turns with the song, the arm goes from its edge to its label. ----
@piece(2.0, 520)
def vinyl():
    """The record on its platter. The light on it stands still and is drawn by the page."""
    import random as r; r.seed(4)
    disc(.975, .10, GOLD, (0, .06, 0), bevel=.03)
    for k in range(60): a = math.radians(k * 6); ball(.017, PEARL, (.938 * math.sin(a), -.005, .938 * math.cos(a)), (1, .5, 1))
    edge = [(0, 0), (.335, 0), (.345, .012)] + [(.36 + .0050 * k, .012 + .004 * (k % 2) + .003 * math.sin(k * 1.7) - (.007 if k in (22, 43, 66, 88) else 0)) for k in range(104)] + [(.895, .004), (.90, -.03)]
    lathe(edge, paint("#0c0f18", .22, 1, .02), turn=(90, 0, 0)); disc(.325, .03, paint("#1b57d6", .18, 1, .18), (0, -.02, 0), bevel=.01); ring(.325, .018, GOLD, (0, -.035, 0)); ring(.255, .007, GOLD, (0, -.036, 0))
    for x in (-1, 1): line([(x * .045, -.05, -.10), (x * .13, -.05, -.02), (x * .12, -.05, .10), (x * .165, -.05, .19)], .020, GOLD)
    rod(.014, (-.155, -.05, .13), (.155, -.05, .13), GOLD); rod(.022, (-.06, -.05, -.115), (.06, -.05, -.115), GOLD); [rod(.006, (x, -.05, -.11), (x, -.05, .13), PEARL) for x in (-.045, 0, .045)]; ball(.026, PEARL, (0, -.06, .0))

@piece(2.0, 480)
def arm():
    """The arm, hanging straight down from its foot at .80, .66: one long, from there to the needle. The page turns it about its foot."""
    x, z = .80, .66; silver = paint("#dbe6f7", .2, .8, .14, .6); disc(.165, .10, paint("#123a86", .16, 1, .16), (x, .05, z), bevel=.03); ring(.165, .022, GOLD, (x, .0, z)); disc(.085, .16, GOLD, (x, -.08, z), bevel=.03)
    line([(x, -.14, z + .10), (x, -.14, z - .55), (x + .012, -.14, z - .72), (x - .008, -.14, z - .80)], .027, silver); rod(.072, (x, -.14, z + .09), (x, -.14, z + .25), silver, bevel=.02); ring(.073, .012, GOLD, (x, -.14, z + .12), (0, 0, 0)); ball(.048, GOLD, (x, -.17, z), (1, .7, 1))
    group([plate(.115, .22, _blue_(), (0, 0, 0), deep=.06, round_=.03, edge=.015), box((.018, .05, .10), GOLD, (.075, 0, .03), bevel=.006), box((.06, .05, .035), GOLD, (0, -.02, -.085), bevel=.01)], (x - .012, -.14, z - .90), (0, 8, 0))

def _spun(path, turns=12):
    """What turns carries no light from one side: everything round the label is the middle of twelve turns, by whole pearls."""
    import numpy as np
    from PIL import Image
    im = Image.open(path).convert("RGBA"); n = im.width; all_ = np.mean([np.asarray(im.rotate(k * 360 / turns, Image.BICUBIC), np.float32) for k in range(turns)], 0); y, x = np.mgrid[:n, :n]; far = np.hypot(x - n / 2 + .5, y - n / 2 + .5) / (n / 2.04 * 1.02); keep = np.clip((.347 - far) * 60, 0, 1)[..., None]
    Image.fromarray((np.asarray(im, np.float32) * keep + all_ * (1 - keep)).round().astype("uint8"), "RGBA").save(path)

def _blue_(): return paint("#1b57d6", .16, 1, .2)


# ---- HOUSE-3D-1: what stands in front of each thing of a smart home. Packed to ui/assets/house. They are seen 56 px wide: thick forms. Two that lie over each other (a lamp dark and lit, a blind and its window) are seen from the same place. ----
def _b(): return paint("#2465dc", .16, 1, .24)
def _w(): return paint("#dfeaff", .3, .8, .26)
def _g(): return paint("#ffc04d", .27, .9, .27, .70)
def _n(): return paint("#0d2452", .22, 1, .08)
def _turned(things): return group(things, (0, 0, 0), (-9, 0, 15))
def _bulb(glass): _turned([ball(.60, glass, (0, 0, .24)), lathe([(.30, -.52), (.33, -.40), (.46, -.16)], glass), lathe([(0, -.90), (.14, -.90), (.22, -.82), (.29, -.76), (.30, -.44), (.33, -.40)], _b())] + [ring(.305, .042, _g(), (0, 0, z), (0, 0, 0)) for z in (-.48, -.62, -.76)])

@piece(2.0, 150)
def house_light(): _bulb(paint("#90a6cc", .10, 1, .05))

@piece(2.0, 150)
def house_lit(): _bulb(paint("#ffc23c", .12, 1, 1.05)); _turned([line([(.20 * math.cos(math.radians(a)), -.62, .24 + .20 * math.sin(math.radians(a))) for a in range(-60, 241, 20)], .040, paint("#fff6d8", .3, 0, 2.4))])

@piece(2.0, 150)
def house_switch():
    """A plug on its cord."""
    _turned([lathe([(0, -.42), (.20, -.42), (.30, -.34), (.56, -.02), (.58, .26), (.54, .30), (0, .30)], _b()), ring(.575, .045, _g(), (0, 0, .20), (0, 0, 0)), *[rod(.085, (x, 0, .30), (x, 0, .84), _g(), bevel=.03) for x in (-.27, .27)], line([(0, 0, -.40), (0, 0, -.60), (.14, 0, -.76), (.44, 0, -.80)], .085, _w())])

@piece(2.0, 150)
def house_toggle():
    _turned([plate(1.72, .92, _g(), deep=.24, round_=.46, edge=.06), plate(1.54, .74, _b(), (0, -.10, 0), deep=.14, round_=.37, edge=.03), ball(.33, _w(), (.38, -.22, 0), (1, .7, 1))])

@piece(2.0, 150)
def house_fan():
    _turned([ring(.76, .065, _g(), (0, .02, 0)), rod(.075, (0, .1, -.70), (0, .1, -.86), _g()), lathe([(0, -.96), (.50, -.96), (.50, -.90), (.16, -.80), (0, -.80)], _b()), disc(.70, .03, _n(), (0, .16, 0), bevel=0)])

@piece(2.0, 150)
def house_blades():
    """They turn while the fan is on, about the middle of the picture."""
    leaf = [(.05, .10), (-.20, .30), (-.24, .56), (-.02, .69), (.22, .58), (.20, .30)]
    for k in range(3): group([shape(leaf, .05, paint("#8fd0ff", .16, 1, .35), bevel=.03)], (0, -.06, 0), (14, k * 120, 0), .86)
    disc(.17, .16, _g(), (0, -.10, 0), bevel=.05)

def _tv(screen): _turned([plate(1.78, 1.12, _g(), (0, 0, .16), deep=.16, round_=.12, edge=.045), plate(1.60, .94, screen, (0, -.08, .16), deep=.06, round_=.07, edge=.02), rod(.10, (0, .05, -.40), (0, .05, -.66), _b()), plate(.92, .14, _b(), (0, 0, -.70), deep=.44, round_=.06, edge=.03)])

@piece(2.0, 150)
def house_tv(): _tv(_n())

@piece(2.0, 150)
def house_tvon(): _tv(paint("#57bcff", .2, 1, 1.0)); _turned([shape([(-.17, -.07), (-.17, .39), (.24, .16)], .05, _w(), (0, -.14, 0), bevel=.03)])

def _raised(up, things): return group(things, (0, 0, -.16 if up > .2 else -.02), (-9, 0, 15), .88 if up > .2 else .96)
def _padlock(up, body):
    bow = [(.34 * math.cos(math.radians(a)), .02, up + .22 + .36 * math.sin(math.radians(a))) for a in range(0, 181, 15)]
    _raised(up, [line([(.34, .02, up - .02 if up > .2 else 0)] + bow + [(-.34, .02, 0)], .105, _w()), plate(1.30, 1.04, body, (0, 0, -.38), deep=.36, round_=.22, edge=.08), ring(.28, .045, _g(), (0, -.22, -.36)), disc(.10, .05, _n(), (0, -.22, -.30), bevel=0), shape([(-.05, .02), (.05, .02), (.09, -.22), (-.09, -.22)], .05, _n(), (0, -.22, -.34), bevel=0)])

@piece(2.0, 150)
def house_lock(): _padlock(.16, _b())

@piece(2.0, 150)
def house_unlocked(): _padlock(.46, _g())

def _hole(w, h, rim, inner, z=0): return [shape([(-w / 2, -h / 2 + z), (w / 2, -h / 2 + z), (w / 2, h / 2 + z), (-w / 2, h / 2 + z)], .18, rim, bevel=.04, holes=[[(-w / 2 + .14, -h / 2 + .14 + z), (w / 2 - .14, -h / 2 + .14 + z), (w / 2 - .14, h / 2 - .14 + z), (-w / 2 + .14, h / 2 - .14 + z)]]), plate(w - .1, h - .1, inner, (0, .05, z), deep=.03, round_=.02, edge=0)]

@piece(2.0, 150)
def house_cover():
    """A window without its blind, seen quite from the front: the page lets the blind down over it from above."""
    _ = _hole(1.60, 1.60, _w(), paint("#6fc4ff", .2, .6, .85), -.06); ball(.20, paint("#ffdf8a", .2, .6, 1.3), (.28, .0, .20), (1, .2, 1)); [ball(r, paint("#57b86a", .4, .6, .30), (x, .03, -.56), (1, .15, 1)) for x, r in ((-.38, .24), (.26, .19))]; box((.07, .10, 1.4), _w(), (0, -.02, -.06), bevel=.02); rod(.10, (-.92, -.16, .84), (.92, -.16, .84), _g(), bevel=.03)

@piece(2.0, 150)
def house_blind():
    for k in range(7): box((1.62, .09, .190), _b(), (0, -.14, .66 - k * .215), (24, 0, 0), bevel=.03)
    for x in (-.50, .50): rod(.018, (x, -.24, .78), (x, -.24, -.74), _g())
    box((1.66, .13, .10), _g(), (0, -.15, -.80), bevel=.03)

def _garage(): return [shape([(-.90, -.86), (.90, -.86), (.90, .24), (0, .86), (-.90, .24)], .16, _w(), (0, .12, 0), bevel=.03), shape([(-.96, .18), (0, .84), (.96, .18), (.96, .33), (0, .96), (-.96, .33)], .30, _b(), (0, 0, -.10), bevel=.03)]

@piece(2.0, 150)
def house_garage():
    """Open, with the car in it."""
    _garage(); plate(1.40, 1.04, _n(), (0, -.005, -.34), deep=.02, round_=.02, edge=0); red = paint("#e0303c", .14, 1, .25)
    plate(.96, .36, red, (0, -.07, -.52), deep=.10, round_=.12, edge=.04); plate(.64, .30, red, (0, -.06, -.26), deep=.08, round_=.12, edge=.03); plate(.50, .17, paint("#9fdcff", .1, 1, .5), (0, -.12, -.25), deep=.04, round_=.05, edge=.01); [ball(.072, paint("#fff0b8", .1, 1, 1.4), (x * .34, -.14, -.50), (1, .5, 1)) for x in (-1, 1)]; [box((.18, .10, .18), paint("#0a1020", .5, .2), (x * .32, -.05, -.74), bevel=.05) for x in (-1, 1)]

@piece(2.0, 150)
def house_garageshut():
    for k in range(5): box((1.42, .10, .196), _b(), (0, -.10, .08 - k * .208), bevel=.03)
    box((.26, .06, .05), _g(), (0, -.18, -.62), bevel=.02)

@piece(2.0, 150)
def house_temperature():
    red = paint("#f0414c", .12, 1, .55); _turned([line([(0, 0, -.55), (0, 0, .70)], .215, _w()), ball(.36, _w(), (0, 0, -.58)), ball(.215, _w(), (0, 0, .70)), ball(.255, red, (0, -.20, -.58), (1, .7, 1)), line([(0, -.18, -.50), (0, -.18, .34)], .085, red), ball(.085, red, (0, -.18, .34))] + [box((.20, .06, .06), _g(), (.34, -.04, z), bevel=.02) for z in (.66, .38, .10, -.18)])

@piece(2.0, 150)
def house_climate():
    """A round thermostat."""
    _turned([disc(.88, .20, _n(), bevel=.06), ring(.88, .075, _g(), (0, -.05, 0))] + [line([(.62 * math.sin(math.radians(a)), -.14, .62 * math.cos(math.radians(a))) for a in range(a0, a0 + 49, 8)], .085, paint(c, .2, 1, .8)) for a0, c in ((-130, "#3aa0ff"), (-58, "#59e0c8"), (14, "#ffc04d"), (86, "#ff6a4a"))] + [ball(.26, _w(), (0, -.14, 0), (1, .5, 1)), rod(.05, (0, -.24, 0), (.30, -.24, .34), _g())])

@piece(2.0, 150)
def house_humidity():
    _turned([lathe([(0, -.86), (.30, -.80), (.52, -.62), (.60, -.36), (.54, -.08), (.38, .24), (.20, .54), (.06, .82), (0, .92)], paint("#35a7ff", .08, 1, .45)), ball(.12, _w(), (-.24, -.50, -.34), (.7, .4, 1.3))])

@piece(2.0, 150)
def house_power(): _turned([shape([(x * .80, z * .80) for x, z in ((.14, .94), (-.56, -.14), (-.08, -.14), (-.20, -.94), (.56, .20), (.08, .20))], .26, _g(), bevel=.07)])

@piece(2.0, 150)
def house_illuminance(): _turned([ball(.44, paint("#ffd25e", .2, 1, .9))] + [rod(.075, (.62 * math.cos(a), 0, .62 * math.sin(a)), (.88 * math.cos(a), 0, .88 * math.sin(a)), _g(), bevel=.03) for k in range(8) for a in [math.radians(k * 45 + 22.5)]])

@piece(2.0, 150)
def house_air():
    def gust(x0, x1, z, r, up): return line([(x0, 0, z)] + [(x1 + r * math.cos(math.radians(a)), 0, z + up * (r + r * math.sin(math.radians(a)))) for a in range(-90, 131, 20)], .090, paint("#8fd6ff", .16, 1, .5))
    _turned([gust(-.86, .26, .16, .27, 1), gust(-.66, .44, -.14, .24, -1), gust(-.86, -.04, -.44, .19, -1)])

def _door(open_):
    _ = _hole(1.16, 1.72, _w(), paint("#ffd98a", .3, .6, .9) if open_ else _n()); box((1.50, .30, .10), _g(), (0, -.05, -.88), bevel=.03)
    leaf = [plate(.90, 1.46, _b(), deep=.09, round_=.03, edge=.02), plate(.60, .50, _n(), (0, -.05, .34), deep=.03, round_=.05, edge=.01), plate(.60, .50, _n(), (0, -.05, -.34), deep=.03, round_=.05, edge=.01), ball(.065, _g(), (.34, -.09, -.02))]
    if open_: [setattr(o, "location", (o.location.x + .45, o.location.y, o.location.z)) for o in leaf]; group(leaf, (-.45, -.05, 0), (0, 0, -62))
    else: group(leaf, (0, -.06, 0))

@piece(2.0, 150)
def house_door(): _door(False)

@piece(2.0, 150)
def house_dooropen(): _door(True)

def _window(open_):
    _ = _hole(1.72, 1.60, _w(), paint("#6fc4ff", .2, .6, .85) if open_ else paint("#2c6fd0", .1, 1, .28)); box((1.90, .34, .10), _g(), (0, -.06, -.84), bevel=.03)
    for x in (-1, 1):
        h = .70; wing = [shape([(0, -.66), (-x * h, -.66), (-x * h, .66), (0, .66)], .07, _b(), bevel=.02, holes=[[(-x * .11, -.55), (-x * (h - .11), -.55), (-x * (h - .11), .55), (-x * .11, .55)]])] + ([plate(h - .2, 1.12, paint("#7fd0ff", .05, 1, .55), (-x * h / 2, .0, 0), deep=.02, round_=.01, edge=0)] if not open_ else [])
        group(wing, (x * .71, -.08, 0), (0, 0, x * 58 if open_ else 0))

@piece(2.0, 150)
def house_window(): _window(False)

@piece(2.0, 150)
def house_windowopen(): _window(True)

@piece(2.0, 150)
def house_motion():
    """Someone is there."""
    _turned([ball(.36, _g(), (0, 0, .46)), lathe([(0, -.84), (.62, -.84), (.66, -.72), (.62, -.40), (.46, -.14), (.22, -.03), (0, 0)], _b()), ring(.235, .05, _g(), (0, 0, .02), (0, 0, 0))])

@piece(2.0, 150)
def house_warning(): _turned([shape([(-.80, -.66), (.80, -.66), (0, .74)], .24, paint("#ffb52e", .2, 1, .5), bevel=.09), rod(.090, (0, -.26, .26), (0, -.26, -.18), _n(), bevel=.04), ball(.105, _n(), (0, -.26, -.41), (1, .6, 1))])

@piece(2.0, 150)
def house_scene(): _turned([disc(.90, .18, _b(), bevel=.06), ring(.90, .065, _g(), (0, -.05, 0)), shape([((.64 if k % 2 == 0 else .29) * math.sin(math.radians(k * 36)), (.64 if k % 2 == 0 else .29) * math.cos(math.radians(k * 36))) for k in range(10)], .14, _g(), (0, -.14, -.02), bevel=.05)])

@piece(2.0, 150)
def house_script(): _turned([disc(.90, .18, _b(), bevel=.06), ring(.90, .065, _g(), (0, -.05, 0)), shape([(-.26, -.46), (-.26, .46), (.52, 0)], .16, _w(), (0, -.14, 0), bevel=.06)])

@piece(2.0, 150)
def house_vacuum(): group([lathe([(0, -.16), (.90, -.16), (.96, -.08), (.96, .08), (.90, .16), (0, .18)], _b()), ring(.95, .045, _g(), (0, 0, .0), (0, 0, 0)), ring(.60, .030, _g(), (0, 0, .175), (0, 0, 0)), lathe([(0, .17), (.26, .17), (.28, .30), (.24, .36), (0, .37)], _w()), ball(.06, paint("#59f0b0", .1, 1, 1.5), (0, -.44, .18))], (0, 0, 0), (42, 0, 0))

@piece(2.0, 150)
def house_alarm():
    half = [(0, .92), (.36, .80), (.74, .72), (.76, .20), (.62, -.34), (.32, -.72), (0, -.94)]; out = half + [(-x, z) for x, z in half[-2:0:-1]]
    _turned([shape(out, .20, _g(), bevel=.07), shape([(x * .80, z * .80) for x, z in out], .12, _b(), (0, -.10, 0), bevel=.04), line([(-.32, -.24, .02), (-.08, -.24, -.24), (.36, -.24, .28)], .095, _w(), smooth=False)])

@piece(2.0, 150)
def house_other():
    """A dial that shows a number."""
    _turned([disc(.90, .18, _w(), bevel=.05), ring(.90, .075, _g(), (0, -.05, 0))] + [box((.06, .05, .17), _n(), (.64 * math.sin(math.radians(a)), -.10, .64 * math.cos(math.radians(a))), (0, a, 0), bevel=.01) for a in range(-120, 121, 40)] + [rod(.055, (0, -.15, 0), (.34, -.15, .40), paint("#e0303c", .2, 1, .4), r2=.02), ball(.12, _b(), (0, -.15, 0), (1, .6, 1))])


# ---- PARCEL-3D-1: what stands around the orb in Send files, what is sent, and the parcel it goes in. Packed to ui/assets/near. ----
def _wall(w, h, z=0, r=.10): return [plate(w, h, _g(), (0, 0, z), deep=.16, round_=r, edge=.05), plate(w - .14, h - .14, _n(), (0, -.08, z), deep=.08, round_=max(.02, r - .05), edge=.02)]
def _sky(w, h, z=0):
    """What the screen shows: a hill under a sun, as bright as a screen."""
    return [plate(w, h, paint("#3fa4ff", .25, .9, .75), (0, -.135, z), deep=.02, round_=.05, edge=.004), ball(h * .13, paint("#ffe08a", .2, .6, 1.5), (w * .18, -.15, z + h * .17), (1, .2, 1)), shape([(-w / 2 + .02, -h / 2 + .02), (w / 2 - .02, -h / 2 + .02), (w / 2 - .02, -h * .08), (w * .12, -h * .24), (-w * .14, h * .02), (-w / 2 + .02, -h * .20)], .02, paint("#1b57d6", .2, 1, .5), (0, -.16, z), bevel=.004)]

@piece(2.0, 220)
def near_phone(): _turned(_wall(.98, 1.74, 0, .20) + _sky(.74, 1.46) + [plate(.24, .05, _n(), (0, -.17, .62), deep=.02, round_=.02, edge=0)])

@piece(2.0, 220)
def near_tablet(): _turned(_wall(1.74, 1.28, 0, .14) + _sky(1.50, 1.04))

@piece(2.0, 220)
def near_pc(): _turned(_wall(1.78, 1.16, .20) + _sky(1.56, .94, .20) + [rod(.11, (0, .06, -.36), (0, .06, -.66), _b()), plate(.96, .14, _g(), (0, 0, -.72), deep=.46, round_=.06, edge=.03)])

def _sheet_(m): return [shape([(-.62, -.84), (.62, -.84), (.62, .48), (.28, .84), (-.62, .84)], .10, m, bevel=.03), shape([(.28, .84), (.62, .48), (.28, .48)], .05, _g(), (0, -.07, 0), bevel=.015)]

@piece(2.0, 120)
def near_paper(): _turned(_sheet_(_w()) + [box((w, .05, .11), _b(), ((w - .86) / 2, -.07, z), bevel=.02) for w, z in ((.50, .46), (.86, .18), (.86, -.10), (.86, -.38), (.56, -.62))])

@piece(2.0, 120)
def near_pdf(): _turned(_sheet_(_w()) + [box((w, .05, .11), paint("#9fb4d8", .4, .6, .15), ((w - .86) / 2, -.07, z), bevel=.02) for w, z in ((.50, .46), (.86, .18), (.86, -.04))] + [plate(1.42, .56, paint("#d3242f", .2, 1, .16), (0, -.10, -.48), deep=.12, round_=.06, edge=.02)])

@piece(2.0, 120)
def near_picture(): _turned(_wall(1.74, 1.40) + _sky(1.46, 1.12))

@piece(2.0, 120)
def near_film():
    _turned([plate(1.80, 1.30, _b(), deep=.16, round_=.10, edge=.05), plate(1.22, 1.06, _n(), (0, -.08, 0), deep=.06, round_=.05, edge=.01), shape([(-.24, -.38), (-.24, .38), (.42, 0)], .12, _g(), (0, -.15, 0), bevel=.05)] + [box((.14, .05, .17), _w(), (x * .76, -.09, z), bevel=.03) for x in (-1, 1) for z in (-.42, -.14, .14, .42)])

@piece(2.0, 120)
def near_sound():
    """Two notes under one beam."""
    _turned([ball(.27, _b(), (-.48, 0, -.56), (1.15, .6, .85)), ball(.27, _b(), (.48, 0, -.38), (1.15, .6, .85)), rod(.065, (-.24, 0, -.52), (-.24, 0, .56), _g()), rod(.065, (.72, 0, -.34), (.72, 0, .74), _g()), shape([(-.30, .36), (.78, .54), (.78, .84), (-.30, .66)], .14, _g(), bevel=.03)])

def _parcel(lid=True):
    """Seen a little from above, so that it is a box."""
    cloth = paint("#2f7bff", .3, .8, .22); gold = _g(); out = [box((1.16, 1.0, .82), cloth, (0, 0, -.26), bevel=.05), box((.20, 1.02, .84), gold, (0, 0, -.26), bevel=.02)]
    if lid: out += [box((1.26, 1.10, .24), paint("#4b90ff", .3, .8, .25), (0, 0, .24), bevel=.05), box((.21, 1.12, .26), gold, (0, 0, .24), bevel=.02), box((1.28, .21, .26), gold, (0, 0, .24), bevel=.02)] + [group([ring(.21, .065, gold, (0, 0, 0))], (x * .22, 0, .50), (0, x * 32, 0)) for x in (-1, 1)] + [ball(.10, gold, (0, 0, .42))]
    return group(out, (0, 0, 0), (16, 0, 26), .96)

@piece(2.0, 160)
def near_box(): _parcel()

@piece(2.0, 260)
def near_good():
    """It has arrived."""
    _parcel(); group([disc(.40, .14, paint("#1fa36a", .18, 1, .4), bevel=.04), ring(.40, .05, _g(), (0, -.04, 0)), line([(-.19, -.12, .0), (-.05, -.12, -.14), (.20, -.12, .15)], .062, _w(), smooth=False)], (.52, -.95, -.50), (0, 0, 8))

@piece(2.0, 260)
def near_none():
    """It did not arrive."""
    _parcel(); group([disc(.40, .14, paint("#c9333d", .18, 1, .3), bevel=.04), ring(.40, .05, _g(), (0, -.04, 0)), box((.40, .10, .11), _w(), (0, -.10, 0), bevel=.03)], (.52, -.95, -.50), (0, 0, 8))

@piece(2.0, 720)
def near_pool():
    """POOL-1: a round of night water in a marble rim, from above. The orb hangs over its middle and the devices stand on the rim, whose middle is at .88 of the picture: near.css lays it out by that."""
    lathe([(.795, -.10), (.80, .050), (.815, .066), (.945, .066), (.965, .046), (.97, -.10)], _lamplit(), turn=(90, 0, 0))
    for r, t in ((.815, .010), (.945, .007)): ring(r, t, GOLD, (0, -.066, 0))
    water, t, b = kit._principled("pool", Roughness=.30, Specular_IOR_Level=.4); b.inputs["Base Color"].default_value = rgb("#06205f"); b.inputs["Emission Color"].default_value = rgb("#0a3a9c"); b.inputs["Emission Strength"].default_value = .12
    # Rings of a drop, deeper near the middle where it fell.
    lathe([(.80 * k / 200, .013 * max(0, math.sin(k * .157)) ** 3 * (1 - k / 230) - .03) for k in range(1, 201)], water, turn=(90, 0, 0))

@piece(2.0, 180)
def near_drop():
    """A tray that waits, and an arrow into it."""
    _turned([shape([(-.84, -.10), (-.62, -.10), (-.46, -.44), (.46, -.44), (.62, -.10), (.84, -.10), (.84, -.80), (-.84, -.80)], .46, _b(), (0, 0, 0), bevel=.06), line([(-.80, -.30, -.08), (-.64, -.30, -.08), (-.48, -.30, -.42), (.48, -.30, -.42), (.64, -.30, -.08), (.80, -.30, -.08)], .035, _g(), smooth=False), shape([(-.14, .86), (.14, .86), (.14, .32), (.38, .32), (0, -.12), (-.38, .32), (-.14, .32)], .16, _g(), (0, -.10, 0), bevel=.05)])


# ---- MUSES-3D-1: what each helper on a long job carries, on a medal of her own. Packed to ui/assets/muses. They are seen as small as 24 px: one thick form each. ----
def _medallion(color, metal=False):
    disc(.90, .12, paint(color, .18, 1, .16) if not metal else paint("#ffc04d", .3, .8, .2, .55), bevel=.03); ring(.90, .085, GOLD if not metal else paint("#1b4fb8", .2, 1, .2), (0, -.04, 0))
INK = "#0d2a66"

@piece(2.0, 160)
def clio():
    """A scroll."""
    _medallion("#1b57d6"); plate(.80, .86, PEARL, (0, -.14, 0), deep=.08, round_=.03)
    for z in (-.46, .46): rod(.105, (-.50, -.18, z), (.50, -.18, z), GOLD, bevel=.03)
    for k, w in enumerate((.56, .56, .34)): box((w, .03, .085), paint(INK, .5, .2), ((w - .56) / 2, -.20, .20 - k * .20), bevel=.01)

@piece(2.0, 160)
def urania():
    """A globe in its ring, and a star beside it."""
    _medallion("#0d2b74"); ball(.36, paint("#58b6ff", .16, 1, .32), (-.02, -.20, -.02)); line([(-.02 + .62 * math.cos(t) * .87 - .17 * math.sin(t) * .5, -.34 - .30 * math.sin(-t), -.02 + .62 * math.cos(t) * .5 + .17 * math.sin(t) * .87) for t in (math.radians(a) for a in range(0, 360, 12))], .05, GOLD, closed=True); ball(.11, PEARL, (-.44, -.26, .44))

@piece(2.0, 160)
def thalia():
    """A mask that laughs."""
    _medallion("#0f7f8c"); o = [(-.50, .46), (-.25, .36), (0, .33), (.25, .36), (.50, .46), (.50, .02), (.38, -.34), (.16, -.56), (-.16, -.56), (-.38, -.34), (-.50, .02)]; shape(o, .14, PEARL, (0, -.15, 0), bevel=.05); dark = paint(INK, .4, .4)
    for x in (-1, 1): line([(x * .33, -.24, .08), (x * .22, -.25, .16), (x * .11, -.24, .08)], .05, dark)
    shape([(-.30, -.08), (-.17, -.33), (0, -.40), (.17, -.33), (.30, -.08), (0, -.16)], .10, dark, (0, -.24, 0), bevel=.01)

@piece(2.0, 160)
def erato():
    """A lyre."""
    _medallion("#a82f5f")
    for x in (-1, 1): line([(x * .46, -.18, .58), (x * .34, -.18, .40), (x * .46, -.18, .05), (x * .34, -.18, -.32), (0, -.18, -.50)], .075, GOLD)
    rod(.055, (-.48, -.18, .34), (.48, -.18, .34), GOLD); box((.38, .14, .16), GOLD, (0, -.18, -.44), bevel=.04)
    for x in (-.15, 0, .15): rod(.026, (x, -.20, .32), (x, -.20, -.40), PEARL)

@piece(2.0, 160)
def euterpe():
    """Two flutes."""
    _medallion("#157a58"); dark = paint(INK, .4, .4)
    for x in (-1, 1):
        rod(.092, (x * .10, -.18, .60), (x * .40, -.18, -.56), PEARL, r2=.115, bevel=.02); rod(.118, (x * .115, -.18, .52), (x * .145, -.18, .42), GOLD)
        for t in (.34, .52, .70): ball(.042, dark, (x * (.10 + .30 * t), -.285, .60 - 1.16 * t), (1, .4, 1))

@piece(2.0, 160)
def calliope():
    """A quill."""
    _medallion("#5a3fc0"); f = [(-.06, -.30), (-.20, -.02), (-.18, .28), (.02, .56), (.14, .62), (.20, .36), (.20, .08), (.08, -.22)]; group([shape(f, .09, PEARL, bevel=.03), line([(-.06, -.07, -.66), (-.02, -.07, -.10), (.08, -.07, .42)], .034, GOLD)], (.02, -.17, .02), (0, 32, 0), 1.08)

@piece(2.0, 160)
def polymnia():
    """A laurel wreath."""
    _medallion("#2a78b8"); leaf = [(0, -.17), (.085, -.02), (0, .17), (-.085, -.02)]
    for x in (-1, 1):
        for k in range(6): a = math.radians(-72 + k * 27); group([shape(leaf, .07, GOLD, bevel=.02)], (x * .46 * math.cos(a), -.17, .46 * math.sin(a) - .02), (0, -x * (math.degrees(a) + (-28 if k % 2 else 22)), 0), 1.14)
    ball(.10, PEARL, (0, -.18, -.50))

@piece(2.0, 160)
def terpsichore():
    """A dancer's ribbon on its stick."""
    _medallion("#b4561c"); rod(.052, (-.50, -.17, -.50), (-.16, -.17, .12), GOLD, bevel=.02); ball(.085, GOLD, (-.50, -.17, -.50))
    line([(-.16, -.19, .12), (-.14, -.19, .44), (.10, -.20, .56), (.24, -.20, .34), (.12, -.20, .10), (.24, -.20, -.06), (.46, -.20, .08), (.56, -.20, -.16), (.34, -.20, -.30), (.02, -.20, -.26), (-.02, -.20, -.50), (.22, -.20, -.60)], .056, PEARL)

@piece(2.0, 160)
def themis():
    """A balance, on gold."""
    _medallion("", True); blue = paint("#1b4fb8", .2, 1, .2); rod(.050, (0, -.17, -.46), (0, -.17, .50), blue); rod(.045, (-.50, -.18, .36), (.50, -.18, .36), blue, bevel=.02); ball(.09, blue, (0, -.18, .50)); box((.44, .12, .11), blue, (0, -.17, -.50), bevel=.03)
    for x in (-.44, .44):
        for d in (-.17, .17): rod(.018, (x, -.18, .36), (x + d, -.18, -.02), blue)
        shape([(x - .22, 0), (x + .22, 0), (x + .13, -.13), (x - .13, -.13)], .12, blue, (0, -.18, -.02), bevel=.03)


# PATH-3D-1: the path of Coding blocks, seen from 58 degrees above. One slab is one unit, its top at z = 0 and its middle in the middle of the picture.
ABOVE = ("slab", "slabb", "slabc", "gate", "gatelit", "spark")
def above(wide):
    a = math.radians(58); stage(eye=(0, -9 * math.cos(a), 9 * math.sin(a)), look=(0, 0, 0), blur=0); kit.S.camera.data.type = "ORTHO"; kit.S.camera.data.ortho_scale = wide

def _slab(turn):
    kit.S.view_settings.exposure = -.30
    box((.95, .95, .30), MARBLE, (0, 0, -.15), (0, 0, turn), bevel=.055); box((.76, .76, .05), GOLD, (0, 0, -.012), bevel=.02); box((.70, .70, .05), paint("#103c92", .24, 1, .10), (0, 0, -.004), bevel=.022)

@piece(1.5, 288)
def slab(): _slab(0)

@piece(1.5, 288)
def slabb(): _slab(90)

@piece(1.5, 288)
def slabc(): _slab(180)

def _gate(lit):   # a small temple front (an arch on two columns looked like a padlock), leaning back so that it is seen from the front
    g = paint("#ffc04d", .27, .9, .27, .70); out = []
    for x in (-.31, .31): out += [lathe([(0, 0), (.13, 0), (.13, .07), (.095, .10), (.082, .14), (.076, .62), (.095, .66), (.13, .70), (.13, .76), (0, .76)], MARBLE, (x, 0, 0)), ring(.097, .022, g, (x, 0, .11), (0, 0, 0)), ring(.097, .022, g, (x, 0, .65), (0, 0, 0))]
    out += [box((.96, .20, .11), MARBLE, (0, 0, .81), bevel=.02), shape([(-.54, .88), (.54, .88), (0, 1.20)], .16, g, bevel=.03), shape([(-.30, .935), (.30, .935), (0, 1.11)], .03, paint("#103c92", .24, 1, .2), (0, -.12, 0), bevel=.004)]
    if lit: out.append(shape([(-.24, .02), (.24, .02), (.24, .76), (-.24, .76)], .03, paint("#ffe9b0", .5, 0, 1.15), (0, .05, 0), bevel=0))
    group(out, (0, .04, .06), (-36, 0, 0), .80)

@piece(2.0, 384)
def gate(): _gate(False)

@piece(2.0, 384)
def gatelit(): _gate(True)

@piece(1.0, 192)
def spark():
    p = [((.36 if k % 2 == 0 else .175) * math.sin(math.radians(k * 36)), (.36 if k % 2 == 0 else .175) * math.cos(math.radians(k * 36))) for k in range(10)]; group([shape(p, .10, paint("#ffb02e", .38, .5, .12, .55), bevel=.045)], (0, 0, 0), (-38, 0, 12))


# ---- MAIL-3D-1: a letter is a letter: a wax seal for who wrote it (the page sets the first letter in its middle), a stamp, and an envelope for each mail service. ----
def _wax(color, size=1.0, at=(0, 0, 0)):
    """Poured and pressed: a rim that ran out unevenly, and a flat round middle."""
    n, rows = 144, [(0, .10), (.50, .10), (.585, .105), (.615, .14), (.64, .215), (.68, .255), (.75, .27), (.84, .235), (.92, .15), (.975, .06), (1, 0)]; v, f = [], []
    for t, h in rows:
        for k in range(n): a = k * 2 * math.pi / n; out = .895 + .045 * math.sin(3 * a + .7) + .032 * math.sin(5 * a + 2.1) + .018 * math.sin(9 * a); u = t * (1 + (out - 1) * max(0, (t - .62) / .38)) ; v.append((u * math.cos(a) * size, -h * size, u * math.sin(a) * size))
    for j in range(len(rows) - 1): f += [(j * n + k, j * n + (k + 1) % n, (j + 1) * n + (k + 1) % n, (j + 1) * n + k) for k in range(n)]
    me = bpy.data.meshes.new("wax"); me.from_pydata(v, [], f); me.update(); me.polygons.foreach_set("use_smooth", [True] * len(me.polygons)); return kit._put(bpy.data.objects.new("wax", me), paint(color, .30, .55, .10), at)


def _seals(color): _wax(color); ring(.545, .012, paint(color, .3, .5, .22), (0, -.115, 0))

@piece(2.0, 132)
def mail_seal0(): _seals("#1f63d8")

@piece(2.0, 132)
def mail_seal1(): _seals("#0f7f92")

@piece(2.0, 132)
def mail_seal2(): _seals("#6a4fd6")

@piece(2.0, 132)
def mail_seal3(): _seals("#b9781a")

@piece(2.0, 132)
def mail_seal4(): _seals("#2b3fae")

@piece(2.0, 132)
def mail_seal5(): _seals("#b32a52")

@piece(2.0, 190)
def mail_stamp():
    """Her temple over the clouds, with a torn edge. 1.2 times as high as wide."""
    w, h, r = .92, 1.12, .055; edge = []
    def side(x0, z0, x1, z1, n):
        for k in range(n):
            mx, mz = x0 + (x1 - x0) * (k + .5) / n, z0 + (z1 - z0) * (k + .5) / n; d = math.atan2(z1 - z0, x1 - x0)
            edge.append((x0 + (x1 - x0) * k / n, z0 + (z1 - z0) * k / n))
            for a in range(0, 181, 30): b = d + math.pi - math.radians(a); edge.append((mx + r * math.cos(b), mz + r * math.sin(b)))
    side(-w, -h, w, -h, 11); side(w, -h, w, h, 13); side(w, h, -w, h, 11); side(-w, h, -w, -h, 13)
    shape(edge, .05, paint("#f6ecd6", .6, .1, .12), bevel=.008)
    sky = paint("#1b57d6", .3, .6, .3); white = paint("#eef4ff", .4, .5, .25)
    plate(1.50, 1.90, sky, (0, -.035, 0), deep=.02, round_=.03, edge=.004); disc(.34, .03, paint("#ffc04d", .3, .6, .5), (.30, -.05, .44), bevel=.006)
    shape([(-.56, .14), (.56, .14), (0, .50)], .06, white, (0, -.08, 0), bevel=.012); plate(1.10, .07, white, (0, -.08, .09), deep=.07, round_=.01)
    for x in (-.44, -.15, .15, .44): plate(.13, .52, white, (x, -.08, -.20), deep=.08, round_=.03, edge=.02)
    for k, z in enumerate((-.50, -.58)): plate(1.14 + .14 * k, .07, white, (0, -.08 - .01 * k, z), deep=.07, round_=.01)
    for z, lift, tone in ((-.64, 0, "#a9c6ff"), (-.76, .5, "#dfeaff")):
        hill = [(-.745, -.945)]
        for k in range(6): hill += [(-.745 + 1.49 * (k + .5 - .5 * math.cos(math.radians(a))) / 6, z + (.115 if (k + lift * 2) % 2 == 0 else .07) * math.sin(math.radians(a))) for a in range(0, 181, 20)]
        shape(hill + [(.745, -.945)], .03, paint(tone, .5, .3, .2), (0, -.10 - .05 * lift, 0), bevel=.008)


def _envelope(back, flap, wax):
    b, l = paint(back, .28, .8, .2), paint(flap, .26, .9, .22); w, h = .90, .60
    _turned([plate(2 * w, 2 * h, b, deep=.12, round_=.07, edge=.03), shape([(-w + .03, -h + .03), (w - .03, -h + .03), (0, .12)], .03, b, (0, -.08, 0), bevel=.014), shape([(-w + .02, h - .01), (0, -.14), (w - .02, h - .01)], .04, l, (0, -.13, 0), bevel=.022), line([(-w + .04, -.165, h - .03), (0, -.175, -.12), (w - .04, -.165, h - .03)], .016, _g(), smooth=False), _wax(wax, .27, (0, -.20, -.10))])

@piece(2.0, 120)
def mail_gmail(): _envelope("#f3f6ff", "#d9382c", "#d9382c")

@piece(2.0, 120)
def mail_icloud(): _envelope("#dcecff", "#3f9cf2", "#1f6ee0")

@piece(2.0, 120)
def mail_yahoo(): _envelope("#7a3fe0", "#5a20c4", "#ffc04d")

@piece(2.0, 120)
def mail_fastmail(): _envelope("#2459c8", "#153a8e", "#39c3e6")

@piece(2.0, 120)
def mail_other(): _envelope("#f1dfb4", "#d9a441", "#b32a52")


# ---- BOARD-3D-1: a lesson is written on a board, its question has glass buttons, and a finished one gives a diploma. ----
def _slate():
    """Blue slate with the haze of what was wiped off."""
    m, t, b = kit._principled("slate", Roughness=.72, Coat_Weight=.06, Coat_Roughness=.5); co = t.nodes.new("ShaderNodeTexCoord"); mp = t.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = (.5, 1, 1.3); mp.inputs["Rotation"].default_value = (0, .5, 0); n = t.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 1.5; n.inputs["Detail"].default_value = 5; n.inputs["Distortion"].default_value = .9
    ramp = t.nodes.new("ShaderNodeValToRGB"); e = ramp.color_ramp.elements; e[0].position, e[0].color = .36, rgb("#0d2146"); e[1].position, e[1].color = .74, rgb("#1c3a6c")
    t.links.new(co.outputs["Object"], mp.inputs[0]); t.links.new(mp.outputs[0], n.inputs["Vector"]); t.links.new(n.outputs[0], ramp.inputs[0]); t.links.new(ramp.outputs[0], b.inputs["Base Color"]); return m

@piece(4.0, 900)
def learn_board():
    """The page stretches its middle and keeps its edges (border-image)."""
    plate(3.8, 2.3, _slate(), (0, .10, 0), deep=.06, round_=.02, edge=.004); w, h, r = 1.98, 1.235, .23
    for s_ in (-1, 1):
        shape([(-w, s_ * h), (w, s_ * h), (w - r, s_ * (h - r)), (-w + r, s_ * (h - r))][::s_], .20, _wood("#32170b", "#7b4423", 9, True), bevel=.025)
        shape([(s_ * w, -h), (s_ * w, h), (s_ * (w - r), h - r), (s_ * (w - r), -h + r)][::s_], .20, _wood("#32170b", "#7b4423", 9), bevel=.025)
    line([(x, -.10, z) for x, z in ((-w + r, -h + r), (w - r, -h + r), (w - r, h - r), (-w + r, h - r))], .014, GOLD, closed=True, smooth=False)
    for x in (-1, 1):
        for z in (-1, 1): cap = [(0, 0), (.30, 0), (.235, .065), (.065, .235), (0, .30)]; shape([(x * (w + .004 - a), z * (h + .004 - b)) for a, b in (cap if x * z > 0 else cap[::-1])], .05, GOLD, (0, -.135, 0), bevel=.014); ball(.026, GOLD, (x * (w - .085), -.175, z * (h - .085)), (1, .6, 1))

@piece(3.0, 330)
def learn_chalk():
    """What lies on the rail of the board: three chalks and the sponge."""
    def stick(x, long, color, tilt): group([rod(.078, (-long / 2, 0, 0), (long / 2, 0, 0), paint(color, .75, 0, .22), bevel=.02)], (x, -.1, -.17), (0, tilt, 0))
    stick(-1.02, .78, "#f4f6fb", 0); stick(-.30, .52, "#ffd470", 0); group([rod(.078, (-.30, 0, 0), (.30, 0, 0), paint("#8fd0ff", .75, 0, .22), bevel=.02)], (-.68, -.16, -.02), (0, 4, 0))
    plate(1.02, .15, paint("#8a4a24", .35, .6, .05), (.80, -.1, .085), deep=.30, round_=.05, edge=.03); plate(1.00, .20, paint("#dfe6f2", .95, 0, .10), (.80, -.1, -.10), deep=.28, round_=.04, edge=.03)

@piece(2.04, 96)
def learn_red(): ball(1, paint("#d23a3a", .16, 1, .22)); ring(.90, .035, paint("#ffd0c8", .2, 1, .8), (0, -.42, 0))

@piece(2.0, 420)
def learn_diploma():
    """Parchment between two rolls, a laurel in gold, and a seal on its ribbon."""
    sheet, ink = paint("#f8ecd2", .55, .1, .14), paint("#31508c", .5, .2); silk = paint("#1f5fe0", .35, .5, .15); parts = [box((1.36, .03, 1.44), sheet, (0, 0, .04), bevel=.008)]
    for z, r_ in ((.78, .115), (-.72, .13)): parts += [rod(r_, (-.74, -.05, z), (.74, -.05, z), sheet, bevel=.02)] + [rod(r_ * .45, (s_ * .74, -.05, z), (s_ * .84, -.05, z), GOLD, bevel=.02) for s_ in (-1, 1)] + [ball(r_ * .62, GOLD, (s_ * .87, -.05, z)) for s_ in (-1, 1)]
    for s_ in (-1, 1):
        parts.append(line([(s_ * .30 * math.sin(math.radians(a)), -.04, .30 - .30 * math.cos(math.radians(a))) for a in range(6, 150, 12)], .013, GOLD))
        for a in range(20, 150, 21):
            x, z = s_ * .30 * math.sin(math.radians(a)), .30 - .30 * math.cos(math.radians(a))
            for side in (-1, 1): parts.append(group([ball(1, GOLD, (0, 0, 0), (.030, .016, .068))], (x + side * .045 * math.sin(math.radians(a)) * s_, -.05, z - side * .045 * math.cos(math.radians(a))), (0, -s_ * (90 - a) + side * s_ * 32, 0)))
    parts.append(shape([((.13 if k % 2 == 0 else .055) * math.sin(math.radians(k * 36)), .32 + (.13 if k % 2 == 0 else .055) * math.cos(math.radians(k * 36))) for k in range(10)], .05, GOLD, (0, -.05, 0), bevel=.014))
    for w, z in ((.86, -.16), (.70, -.28), (.40, -.40)): parts.append(box((w, .02, .035), ink, (0 if w > .5 else -.18, -.025, z), bevel=.005))
    parts += [shape([(.30, -.44), (.42, -.42), (.38, -.98), (.29, -.90), (.20, -.97)], .03, silk, (0, -.20, 0), bevel=.006), shape([(.42, -.42), (.54, -.44), (.66, -.95), (.56, -.89), (.48, -.98)], .03, silk, (0, -.19, 0), bevel=.006), _wax("#b32a52", .21, (.42, -.21, -.46))]
    group(parts, (0, 0, .03), (-6, 0, 12), .98)


# ---- STAGE-3D-1: what Studio makes is shown as such: a picture in a carved frame, a film between curtains. And a small thing for each kind of work. ----
@piece(4.0, 900)
def make_frame():
    """The page stretches its sides and keeps its corners (border-image), so the ornament is in the corners alone. The middle is open."""
    def bar(out, into, deep, y, m, bevel):
        w, h = 1.985 - out, 1.235 - out; q = into - out
        for s_ in (-1, 1):
            shape([(-w, s_ * h), (w, s_ * h), (w - q, s_ * (h - q)), (-w + q, s_ * (h - q))][::s_], deep, m, (0, y, 0), bevel=bevel); shape([(s_ * w, -h), (s_ * w, h), (s_ * (w - q), h - q), (s_ * (w - q), -h + q)][::s_], deep, m, (0, y, 0), bevel=bevel)
    old = paint("#e0a94a", .34, .5, .16, .8); bar(0, .12, .20, 0, old, .035); bar(.115, .26, .12, .02, paint("#9a6a22", .42, .3, .10, .7), .03); bar(.25, .30, .18, 0, old, .02); bar(.295, .37, .08, .04, paint("#10265a", .5, .4, .10), .006)
    for x in (-1, 1):
        for z in (-1, 1):
            parts = [ball(.075, paint("#1f6dff", .1, 1, .35), (0, -.09, 0), (1, .6, 1)), ring(.085, .022, old, (0, -.08, 0))]
            for a, long in ((0, .46), (90, .46), (-28, .30), (118, .30), (45, .22)):
                parts.append(group([ball(1, old, (long / 2 + .05, 0, 0), (long / 2, .055, .060))], (0, -.06, 0), (0, -a, 0)))
            group(parts, (x * 1.80, -.10, z * 1.05)).scale = (-x, 1, -z)

@piece(3.0, 420)
def make_lamp():
    """The light over a picture: a brass shade on two bent arms, its foot behind the frame."""
    warm = paint("#ffe9b0", .4, .2, 2.4)
    for x in (-.52, .52): line([(x, .10, -.30), (x, .06, -.12), (x, 0, .06)], .034, GOLD); ring(.055, .020, GOLD, (x, .02, -.10), (0, 0, 0))
    rod(.046, (-.70, .08, -.20), (.70, .08, -.20), GOLD)
    rod(.125, (-1.28, -.04, .10), (1.28, -.04, .10), GOLD, bevel=.03); rod(.060, (-1.20, -.13, .012), (1.20, -.13, .012), warm)
    for x in (-1, 1): ball(.128, GOLD, (x * 1.28, -.04, .10), (.55, 1, 1)); ring(.128, .020, GOLD, (x * 1.20, -.04, .10), (0, 90, 0)); ball(.05, paint("#1f6dff", .1, 1, .35), (x * 1.37, -.04, .10))


@piece(1.0, 260)
def make_curtain():
    """The left one, held by a cord; the page turns it round for the right side. 2.4 times as high as wide."""
    red = paint("#a3173a", .62, .12, .10); nx, nz = 150, 120; v, f = [], []; tie = -.36
    def wide(z):
        if z > tie: q = (z - tie) / (1.22 - tie); return .36 + .60 * (1 - (1 - q) ** 2.2)
        q = (tie - z) / (tie + 1.22); return .36 + .22 * math.sin(min(1, q * 1.3) * math.pi / 2)
    for j in range(nz + 1):
        z = 1.22 - 2.44 * j / nz; w = wide(z); deep = .045 + .05 * (1 - (w - .36) / .60)
        for i in range(nx + 1): u = i / nx; fold = math.sin(u * math.pi * 11 + .5 * math.sin(z * 2.1)); v.append((-.52 + w * u + .012 * math.sin(z * 5 + u * 7), -deep * (fold + .25 * math.sin(u * math.pi * 23)), z))
    for j in range(nz):
        for i in range(nx): a = j * (nx + 1) + i; f.append((a, a + 1, a + nx + 2, a + nx + 1))
    me = bpy.data.meshes.new("curtain"); me.from_pydata(v, [], f); me.update(); me.polygons.foreach_set("use_smooth", [True] * len(me.polygons)); kit._put(bpy.data.objects.new("curtain", me), red)
    for k in (-1, 1): line([(-.52 + .40 * t, -.16 - .02 * math.sin(t * math.pi), tie + k * .020 + .05 * (1 - t) ** 2) for t in (0, .25, .5, .75, 1)], .024, GOLD)
    group([ball(.046, GOLD, (0, 0, 0)), lathe([(.018, -.02), (.040, -.06), (.052, -.24), (.058, -.26), (0, -.26)], GOLD)], (-.20, -.20, tie - .03))
    line([(-.52 + (wide(-1.20)) * t, -.12, -1.195) for t in (0, .33, .66, 1)], .020, GOLD)

@piece(2.0, 288)
def make_reel():
    """A film reel from the front: six round windows through which the film shows. It turns in the page, so it has no light from one side (_spun)."""
    def _hole(r, a, n=40): x, z = r * math.sin(math.radians(a)), r * math.cos(math.radians(a)); return [(x + .225 * math.cos(-k * math.tau / n), z + .225 * math.sin(-k * math.tau / n)) for k in range(n)]
    shape(_arc(.95, 0, 360, 96)[:-1], .05, paint("#dbe6f7", .26, .7, .16, .55), bevel=.02, holes=[_hole(.60, t) for t in range(0, 360, 60)])
    ring(.95, .040, GOLD, (0, -.02, 0)); disc(.24, .10, paint("#123a86", .16, 1, .16), (0, -.03, 0), bevel=.03); ring(.24, .026, GOLD, (0, -.06, 0)); disc(.085, .10, GOLD, (0, -.10, 0), bevel=.03)
    for t in range(0, 360, 60): x, z = .60 * math.sin(math.radians(t)), .60 * math.cos(math.radians(t)); ring(.235, .018, GOLD, (x, -.03, z))
    for t in range(30, 360, 120): x, z = .165 * math.sin(math.radians(t)), .165 * math.cos(math.radians(t)); ball(.026, GOLD, (x, -.09, z), (1, .6, 1))

@piece(2.0, 112)
def make_film():
    """One hole of a film's edge with the film round it. They stand side by side without a joint, so it is as wide as the picture."""
    _hole = [(-.46, -.52), (.46, -.52), (.46, .52), (-.46, .52)]
    shape([(-1.3, -1.3), (1.3, -1.3), (1.3, 1.3), (-1.3, 1.3)], .10, paint("#0b1326", .5, .3, .06), holes=[_hole[::-1]], bevel=.0)
    shape([(-.56, -.62), (.56, -.62), (.56, .62), (-.56, .62)], .10, paint("#2c4680", .3, 1, .10), at=(0, -.03, 0), holes=[_hole[::-1]], bevel=.03)
    plate(1.0, 1.1, paint("#6f97dc", .6, .1, .42), (0, .20, 0), deep=.04, round_=.02)

@piece(2.0, 120)
def make_slides(): _turned([plate(1.80, 1.16, _g(), (0, 0, .16), deep=.16, round_=.08, edge=.04), plate(1.62, .98, _b(), (0, -.08, .16), deep=.06, round_=.05, edge=.02), box((.80, .05, .13), _w(), (-.28, -.13, .42), bevel=.02), rod(.05, (0, .05, -.42), (0, .05, -.90), _g(), bevel=.02)] + [box((w, .05, .30 + .17 * k), _w() if k < 2 else _g(), (.10 + .24 * k, -.13, -.14 + .085 * k), bevel=.02) for k, w in enumerate((.16, .16, .16))])

@piece(2.0, 120)
def make_sheet(): _turned([plate(1.66, 1.66, _w(), deep=.16, round_=.10, edge=.05), box((1.50, .06, .34), _b(), (0, -.08, .56), bevel=.02)] + [box((.42, .06, .25), _g() if (r_, c) in ((2, 2), (1, 2)) else paint("#8fb4f2", .3, .6, .2), (-.52 + .52 * c, -.08, .20 - .34 * r_), bevel=.02) for r_ in range(3) for c in range(3)])

@piece(2.06, 480)
def aegis():
    """SHIELD-3D-1: the shield of Aegis, round and domed, royal blue enamel in a golden rim with the letter he always had."""
    b, night, g, pale = paint("#1442ae", .10, 1, .16), paint("#3f78e6", .2, .8, .3), paint("#ffc04d", .2, 1, .3, .8), paint("#ffe2a0", .16, 1, .35, .7)
    dome = [lathe([(0, .30), (.18, .295), (.36, .27), (.54, .225), (.70, .165), (.765, .13), (.765, .0), (0, .0)], b, (0, 0, 0), (90, 0, 0))]
    rays = [line([(r * math.cos(a), -h, r * math.sin(a)) for r, h in ((.30, .282), (.36, .272), (.45, .250), (.54, .227), (.62, .198), (.70, .167))], .009, night, taper=[.3, .7, 1, 1.2, 1.4, 1.6]) for a in (math.radians(k * 15 + 7.5) for k in range(24))]
    rim = [lathe([(.74, .0), (.74, .15), (.775, .205), (.87, .215), (.965, .165), (.985, .08), (.96, .0)], g, (0, 0, 0), (90, 0, 0)), ring(.762, .020, pale, (0, -.175, 0))]
    studs = [ball(.038, pale, (.872 * math.cos(a), -.215, .872 * math.sin(a)), (1, .7, 1)) for a in (math.radians(k * 15) for k in range(24))]
    letter = [shape([(-.105, .47), (.105, .47), (.47, -.44), (.285, -.44), (0, .285), (-.285, -.44), (-.47, -.44)], .10, paint("#ffcb62", .17, 1, .3, .85), (0, -.305, 0), bevel=.045)]
    group(dome + rays + rim + studs + letter, (0, 0, 0))

@piece(2.3, 480)
def make_brush():
    """The brush she paints with. Its wet tip is at the bottom left: the page puts that point on the canvas."""
    b, g, h = paint("#1f5fe0", .14, 1, .22), paint("#ffc04d", .2, 1, .3, .8), paint("#e8c08a", .5, .4, .1); wet = paint("#39b6ff", .06, 1, .55)
    handle = lathe([(0, .02), (.105, .02), (.13, .22), (.145, .42), (.11, .78), (.07, 1.20), (.085, 1.34), (.06, 1.44), (0, 1.46)], b); hair = [line([(.095 * math.cos(a), .095 * math.sin(a), -.34), (.13 * math.cos(a), .13 * math.sin(a), -.56), (.02 * math.cos(a), .02 * math.sin(a), -.90)], .045, h, taper=[1, 1.1, .4]) for a in (math.radians(k * 30) for k in range(12))]
    group([handle, lathe([(0, -.40), (.115, -.40), (.125, -.34), (.12, -.10), (.125, .0), (.105, .04), (0, .04)], g), *[ring(.126, .016, g, (0, 0, z), (0, 0, 0)) for z in (-.30, -.24, -.02)], ball(.10, h, (0, 0, -.50), (1, 1, 1.7)), *hair, lathe([(0, -.96), (.03, -.93), (.085, -.80), (.135, -.66), (.12, -.60), (0, -.58)], wet), ring(.055, .018, g, (0, 0, 1.46))], (-.28, 0, -.20), (0, 42, 0), .92)
@piece(2.0, 120)
def make_scene(): group([box((1.02, 1.02, 1.02), _b(), (0, 0, 0), bevel=.10)] + [line([(s_ * .52, -.53, -.46), (s_ * .52, -.53, .46)], .035, _g()) for s_ in (-1, 1)] + [line([(-.46, -.53, s_ * .52), (.46, -.53, s_ * .52)], .035, _g()) for s_ in (-1, 1)] + [ball(.26, _g(), (0, -.56, 0), (1, .55, 1))], (0, 0, 0), (-24, 0, 34))


def _bind(path):
    """The cloth becomes shade and light without a color; the pages and the gold stay as they are."""
    import numpy as np
    from PIL import Image
    full = np.asarray(Image.open(path).convert("RGBA"), np.float32) / 255; names = {o: [s.material.name for s in o.material_slots] for o in kit.S.objects if o.type == "MESH"}
    for m in bpy.data.materials:
        if not m.use_nodes: continue
        t = m.node_tree; out = next((n for n in t.nodes if n.type == "OUTPUT_MATERIAL"), None)
        if out: em = t.nodes.new("ShaderNodeEmission"); em.inputs[0].default_value = (1, 1, 1, 1) if m.name.startswith(CLOTH) else (0, 0, 0, 1); t.links.new(em.outputs[0], out.inputs[0])
    kit.S.view_settings.view_transform = "Standard"; kit.S.view_settings.exposure = 0; mask = str(path) + ".mask.png"; kit.S.render.filepath = mask; kit.S.cycles.use_denoising = False; kit.S.cycles.samples = 24; bpy.ops.render.render(write_still=True)
    cloth = np.asarray(Image.open(mask).convert("RGBA"), np.float32)[..., 0] / 255; Path(mask).unlink(); lit = full[..., :3] @ np.array([.3, .59, .11], np.float32); mid = float(np.median(lit[cloth > .99])); print("middle", round(mid, 3))
    shade = np.clip(1 - lit / mid, 0, 1); light = np.clip((lit - mid) / (1 - mid), 0, 1) * .45; a = full[..., 3]; veil = np.where(lit < mid, shade, light).clip(0, .92); tone = np.where(lit < mid, 0., 1.)
    both = cloth * veil + (1 - cloth); rgb_ = (tone[..., None] * (cloth * veil)[..., None] + full[..., :3] * (1 - cloth)[..., None]) / np.maximum(both, 1e-4)[..., None]
    Image.fromarray((np.concatenate([rgb_, (both * a)[..., None]], 2) * 255).clip(0, 255).round().astype("uint8"), "RGBA").save(path)


# ---- WEATHER-3D-1: the weather in lists and beside the big number. Packed to ui/assets/weather. Seen from 24 to 140 px wide. ----
def _cloud(m, at=(0, 0, 0), size=1.0):
    """Balls that flow into each other, flat below."""
    mb = bpy.data.metaballs.new("cloud"); mb.resolution = .035; mb.render_resolution = .025; mb.threshold = .5
    for x, z, r in ((-.46, -.10, .46), (-.10, .20, .62), (.34, .06, .52), (.62, -.14, .36), (-.72, -.18, .30), (.05, -.16, .50)):
        e = mb.elements.new(); e.co = (x, 0, z); e.radius = r
    o = bpy.data.objects.new("cloud", mb); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
    for v in me.vertices:
        if v.co.z < -.34: v.co.z = -.34 + (v.co.z + .34) * .18
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons)); return group([kit._put(bpy.data.objects.new("cloud", me), m)], at, (0, 0, 0), size)
def _white(): return paint("#eaf2ff", .42, .7, .34)
def _grey(): return paint("#a8bde4", .42, .7, .26)
def _dark(): return paint("#6f87bd", .40, .7, .22)
def _sun(at=(0, 0, 0), size=1.0):
    gold = paint("#ffb52e", .30, .9, .55); ray = paint("#ffc657", .32, .8, .5)
    return group([ball(.50, gold)] + [rod(.065, (.66 * math.sin(a), 0, .66 * math.cos(a)), (.88 * math.sin(a), 0, .88 * math.cos(a)), ray, bevel=.06) for a in (k * math.tau / 12 for k in range(12))], at, (0, 0, 0), size)
def _moon(at=(0, 0, 0), size=1.0, R=.82, r=.66, d=.40, n=56):
    """The large circle the long way round, then back along a smaller one that stands beside it."""
    q = (d * d + R * R - r * r) / (2 * d); h = math.sqrt(R * R - q * q); a, b = math.atan2(h, q), math.atan2(h, q - d)
    out = [(R * math.cos(t), R * math.sin(t)) for t in (a + (math.tau - 2 * a) * k / n for k in range(n + 1))] + [(d + r * math.cos(t), r * math.sin(t)) for t in (math.tau - b - (math.tau - 2 * b) * k / n for k in range(1, n))]
    return group([shape(out, .16, paint("#ffdf9c", .30, .9, .34), bevel=.075)], at, (0, -28, 0), size)
def _drop(x, z, size=1.0): return group([lathe([(.105 * math.sin(t) * (1 if t > 1.5 else .35 + .65 * (t / 1.5) ** 1.4), .05 + .20 * math.cos(t) if t < 1.5 else .065 + .17 * math.cos(t) * .62) for t in (k * math.pi / 22 for k in range(23))], paint("#2f86ff", .10, 1, .40))], (x, -.06, z), (0, 14, 0), size)
def _flake(x, z, size=1.0):
    m = paint("#f4f9ff", .35, .7, .55); return group([rod(.030, (-.17 * math.sin(a), 0, -.17 * math.cos(a)), (.17 * math.sin(a), 0, .17 * math.cos(a)), m, bevel=.025) for a in (0, math.pi / 3, 2 * math.pi / 3)] + [ball(.055, m)], (x, -.10, z), (0, 0, 0), size)

@piece(2.0, 224)
def sky_clear(): _sun(size=1.02)

@piece(2.0, 224)
def sky_night(): _moon((-.02, 0, 0), 1.04)

@piece(2.0, 224)
def sky_partly(): _sun((.34, .30, .34), .74); _cloud(_white(), (-.14, -.10, -.26), .92)

@piece(2.0, 224)
def sky_partlynight(): _moon((.34, .30, .36), .68); _cloud(_white(), (-.14, -.10, -.26), .92)

@piece(2.0, 224)
def sky_cloud(): _cloud(_grey(), (.34, .30, .22), .72); _cloud(_white(), (-.10, -.10, -.14), .98)

@piece(2.0, 224)
def sky_fog(): _cloud(_grey(), (0, 0, .30), .98); [rod(.065, (a, -.10, z), (b, -.10, z), _white(), bevel=.06) for a, b, z in ((-.78, .62, -.28), (-.52, .84, -.52), (-.72, .40, -.76))]

@piece(2.0, 224)
def sky_rain(): _cloud(_grey(), (0, 0, .30), 1.02); [_drop(x, z, 1.25) for x, z in ((-.50, -.44), (-.16, -.68), (.20, -.44), (.54, -.66))]

@piece(2.0, 224)
def sky_sleet(): _cloud(_grey(), (0, 0, .30), 1.02); _drop(-.48, -.46, 1.25); _drop(.22, -.46, 1.25); _flake(-.14, -.70, 1.05); _flake(.56, -.66, 1.05)

@piece(2.0, 224)
def sky_snow(): _cloud(_white(), (0, 0, .30), 1.02); [_flake(x, z, 1.1) for x, z in ((-.48, -.42), (-.06, -.70), (.30, -.38), (.62, -.68))]

@piece(2.0, 224)
def sky_storm(): _cloud(_dark(), (0, 0, .30), 1.02); shape([(.10, .02), (-.28, -.44), (-.04, -.44), (-.20, -.90), (.30, -.32), (.06, -.32), (.34, .02)], .14, paint("#ffc12e", .22, .9, .75), (0, -.20, 0), bevel=.03); _drop(-.56, -.50, 1.1); _drop(.58, -.50, 1.1)

# ---- NOW-3D-1: what a card of Right now is about. Packed to ui/assets/now. Seen from 30 to 140 px wide: thick forms. ----
def _on(r, lat, lon): a, b = math.radians(lat), math.radians(lon); return Vector((r * math.cos(a) * math.sin(b), -r * math.cos(a) * math.cos(b), r * math.sin(a)))
def _arc_on(r, p, q, n=8): p, q = Vector(p).normalized(), Vector(q).normalized(); return [tuple(r * p.slerp(q, k / n)) for k in range(n + 1)]
def _r(): return paint("#e0303c", .2, 1, .2)

@piece(2.0, 160)
def now_basketball():
    seam = paint("#3a1608", .6, .2, .02); around = [line([tuple(_on(.90, a, lon)) for a in range(-180, 180, 10)], .028, seam, closed=True) for lon in (0, 90)] + [line([tuple(_on(.90, 0, a)) for a in range(0, 360, 10)], .028, seam, closed=True)]
    bow = [line([(x * .90, -.90 * math.cos(t) * math.sqrt(1 - x * x), .90 * math.sin(t) * math.sqrt(1 - x * x)) for t in (k * math.tau / 36 for k in range(36))], .028, seam, closed=True) for x in (-.62, .62)]
    group([ball(.90, paint("#f0701c", .46, .5, .16))] + around + bow, (0, 0, 0), (16, -22, 24))

@piece(2.0, 160)
def now_football():
    skin = paint("#9a4a22", .42, .6, .14); white = paint("#f4f7ff", .4, .6, .3); body = lathe([(.55 * math.sqrt(max(0, 1 - (z / .98) ** 2)) ** 1.25, z) for z in (.98 * math.sin(k * math.pi / 48) for k in range(-24, 25))], skin)
    def wide(z): return .55 * math.sqrt(1 - (z / .98) ** 2) ** 1.25
    bands = [ring(wide(z) + .004, .034, white, (0, 0, z), (0, 0, 0)) for z in (-.62, .62)]
    lace = [line([(0, -wide(z) - .03, z) for z in (-.32, -.16, 0, .16, .32)], .030, white)] + [line([(x, -math.sqrt(max(0, wide(z) ** 2 - x * x)) - .035, z) for x in (-.13, -.05, .05, .13)], .030, white) for z in (-.27, -.135, 0, .135, .27)]
    group([body] + bands + lace, (0, 0, 0), (0, 48, 0))

@piece(2.0, 160)
def now_baseball():
    white = paint("#f6f3ea", .5, .4, .24); red = paint("#d3242f", .35, .6, .2); things = [ball(.90, white)]
    for side in (-1, 1):
        x = .58 * side; rr = math.sqrt(1 - x * x)
        for k in range(28): t = k * math.tau / 28; u = t + .13; things.append(line([tuple(.905 * Vector(q).normalized()) for q in ((x - .09 * side, -rr * math.cos(u), rr * math.sin(u)), (x, -rr * math.cos(t), rr * math.sin(t)), (x + .09 * side, -rr * math.cos(u), rr * math.sin(u)))], .020, red))
    group(things, (0, 0, 0), (8, -24, 14))

@piece(2.0, 160)
def now_soccer():
    g = (1 + math.sqrt(5)) / 2; v = [Vector(q).normalized() for a in (-1, 1) for b in (-g, g) for q in ((0, a, b), (a, b, 0), (b, 0, a))]; near = min((a - b).length for a in v for b in v if a != b) * 1.01
    dark = paint("#132c62", .3, .8, .10); things = [ball(.90, paint("#f4f7ff", .36, .8, .28))]; seam = paint("#8ea6d2", .5, .3, .05)
    for a in v:
        ends = [b for b in v if b != a and (b - a).length < near]; x = (ends[0] - a * ends[0].dot(a)).normalized(); y = a.cross(x); ends.sort(key=lambda b: math.atan2((b - a).dot(y), (b - a).dot(x)))
        rim = [p for k in range(5) for p in _arc_on(.902, a.lerp(ends[k], .36), a.lerp(ends[(k + 1) % 5], .36), 6)[:-1]]; n = len(rim); pts, f = [tuple(a * .906)], []
        for q in range(1, 7): pts += [tuple(.908 * (a * (1 - q / 6) + Vector(p).normalized() * q / 6).normalized()) for p in rim]
        f += [(0, 1 + k, 1 + (k + 1) % n) for k in range(n)] + [(1 + (q - 1) * n + k, 1 + q * n + k, 1 + q * n + (k + 1) % n, 1 + (q - 1) * n + (k + 1) % n) for q in range(1, 6) for k in range(n)]
        me = bpy.data.meshes.new("patch"); me.from_pydata(pts, [], f); me.update(); things.append(kit._put(bpy.data.objects.new("patch", me), dark))
        things += [line(_arc_on(.90, a.lerp(b, .36), a.lerp(b, .64), 4), .014, seam) for b in ends if tuple(a) < tuple(b)]
    group(things, (0, 0, 0), (14, 8, 30))

@piece(2.0, 160)
def now_puck():
    wood = paint("#e0a04a", .35, .8, .18); group([line([(.86, .1, .90), (.02, .1, -.36), (-.10, .1, -.50), (-.34, .1, -.56), (-.86, .1, -.56)], .070, wood, smooth=False), box((.56, .16, .24), paint("#3f74d8", .3, .8, .2), (-.60, .1, -.56), bevel=.05)])
    group([disc(.40, .26, paint("#26344f", .34, .8, .10), (0, 0, 0), (0, 0, 0), bevel=.05), ring(.395, .016, paint("#7f97c6", .4, .6, .2), (0, 0, .05), (0, 0, 0)), ring(.395, .016, paint("#7f97c6", .4, .6, .2), (0, 0, -.05), (0, 0, 0))], (.42, -.35, -.56), (24, 0, 0))

@piece(2.0, 160)
def now_paper(): _turned([plate(1.50, 1.74, paint("#c6d5f2", .5, .4, .16), (.10, .12, .02), deep=.12, round_=.06, edge=.02), plate(1.50, 1.74, _w(), (0, 0, 0), deep=.14, round_=.06, edge=.02), box((1.20, .05, .22), _b(), (0, -.09, .62), bevel=.02), plate(.56, .50, _g(), (-.32, -.08, .14), deep=.06, round_=.04, edge=.01)] + [box((w, .05, .09), paint("#8ea6d2", .5, .4, .1), (x, -.08, z), bevel=.02) for w, x, z in ((.52, .34, .32), (.52, .34, .14), (.52, .34, -.04), (1.20, 0, -.28), (1.20, 0, -.46), (.80, -.20, -.64))])

@piece(2.0, 160)
def now_temple(): _turned([shape([(-.90, .34), (.90, .34), (0, .86)], .40, _w(), bevel=.03), box((1.76, .44, .13), _g(), (0, 0, .25), bevel=.03), box((1.56, .44, .12), _w(), (0, 0, -.62), bevel=.02), box((1.84, .54, .14), _g(), (0, 0, -.76), bevel=.03)] + [rod(.115, (x, -.06, -.56), (x, -.06, .19), _w(), bevel=.01) for x in (-.60, -.20, .20, .60)] + [disc(.11, .06, _b(), (0, -.23, .52), bevel=.02)])

@piece(2.0, 160)
def now_shield(): _turned([shape(o, d, m, (0, y, 0), bevel=.03) for o, d, m, y in (([(-.72, .70), (0, .88), (.72, .70), (.70, .0), (.46, -.52), (0, -.90), (-.46, -.52), (-.70, .0)], .16, _g(), 0), ([(-.56, .57), (0, .71), (.56, .57), (.55, .0), (.36, -.42), (0, -.72), (-.36, -.42), (-.55, .0)], .16, _b(), -.07))] + [ball(.20, _g(), (0, -.17, .04), (1, .6, 1))])

@piece(2.0, 160)
def now_case(): _turned([plate(1.74, 1.18, paint("#8a4d26", .36, .7, .14), (0, 0, -.18), deep=.44, round_=.14, edge=.05), box((1.76, .47, .10), _g(), (0, 0, -.10), bevel=.03), plate(.30, .30, _g(), (0, -.24, -.14), deep=.08, round_=.06, edge=.02), line([(-.34, 0, .42), (-.34, 0, .66), (-.24, 0, .76), (.24, 0, .76), (.34, 0, .66), (.34, 0, .42)], .060, _g(), smooth=False)])

@piece(2.0, 160)
def now_chip(): _turned([rod(.045, a, b, _g(), bevel=.01) for t in (-.42, -.14, .14, .42) for a, b in (((t, 0, -.86), (t, 0, .86)), ((-.86, 0, t), (.86, 0, t)))] + [plate(1.30, 1.30, _b(), (0, -.04, 0), deep=.26, round_=.12, edge=.05), plate(.70, .70, _g(), (0, -.15, 0), deep=.10, round_=.08, edge=.03), plate(.46, .46, paint("#62e5ff", .1, 1, .7), (0, -.19, 0), deep=.08, round_=.06, edge=.02)])

@piece(2.0, 160)
def now_heart():
    """The known curve, smaller and higher with every step, so that the front is one round."""
    n = 96; o = [(.055 * 16 * math.sin(t) ** 3, .055 * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) + .12) for t in (k * math.tau / n for k in range(n))]
    pts, f = [(0, -.46, .10)], [(0, 1 + k, 1 + (k + 1) % n) for k in range(n)]; steps = [math.sin(j * math.pi / 32) for j in range(1, 17)]
    for q in steps: pts += [(x * q, -.46 * math.sqrt(max(0, 1 - q * q)), .10 + (z - .10) * q) for x, z in o]
    f += [(1 + j * n + k, 1 + (j + 1) * n + k, 1 + (j + 1) * n + (k + 1) % n, 1 + j * n + (k + 1) % n) for j in range(15) for k in range(n)]
    me = bpy.data.meshes.new("heart"); me.from_pydata(pts, [], f); me.update(); me.polygons.foreach_set("use_smooth", [True] * len(me.polygons)); kit._put(bpy.data.objects.new("heart", me), _r())
    line([(-.92, -.50, .06), (-.36, -.50, .06), (-.20, -.50, .36), (0, -.50, -.32), (.18, -.50, .18), (.28, -.50, .06), (.92, -.50, .06)], .050, _w(), smooth=False)

@piece(2.0, 160)
def now_clap(): _turned([plate(1.70, 1.06, _n(), (0, 0, -.32), deep=.22, round_=.08, edge=.04), plate(1.56, .92, paint("#173a7c", .3, .9, .12), (0, -.08, -.32), deep=.12, round_=.06, edge=.02), box((1.70, .24, .26), _w(), (0, 0, .36), bevel=.03)] + [box((.20, .25, .27), _b(), (x, -.005, .36), (0, 24, 0), bevel=.02) for x in (-.62, -.20, .22, .64)] + [group([box((1.70, .24, .26), _w(), (.85, 0, 0), bevel=.03)] + [box((.20, .25, .27), _b(), (x, -.005, 0), (0, -24, 0), bevel=.02) for x in (.22, .64, 1.06, 1.48)], (-.85, 0, .60), (0, -14, 0)), shape([(-.16, -.54), (.24, -.32), (-.16, -.10)], .08, _g(), (0, -.16, 0), bevel=.02)])

@piece(2.0, 160)
def now_bars(): _turned([box((.40, .40, h), m, (x, 0, -.80 + h / 2), bevel=.06) for x, h, m in ((-.58, .62, _b()), (0, 1.06, _b()), (.58, 1.58, _g()))])

def _coin(at, turn, m, sign, size=1.0, metal=False): return group([disc(.80, .20, m, bevel=.05), ring(.66, .035, m, (0, -.10, 0)), text(sign, 1.06, m, (0, -.11, .01), deep=.10, bevel=.022)], at, turn, size)
@piece(2.0, 160)
def now_coin():
    gold = paint("#ffc04d", .24, .9, .24, .75); group([disc(.86, .24, gold, bevel=.06), ring(.70, .040, gold, (0, -.12, 0)), shape([(.40 * math.sin(k * math.pi / 3), .40 * math.cos(k * math.pi / 3)) for k in range(6)], .12, _b(), (0, -.12, 0), bevel=.04), ring(.10, .030, gold, (0, -.21, 0))], (0, 0, 0), (-8, 0, 24))

@piece(2.0, 160)
def now_coins(): _coin((.34, .30, .26), (-8, 0, 20), paint("#c3d4f4", .24, .9, .2, .6), "\u20ac", .74); _coin((-.22, -.20, -.20), (-8, 0, 20), paint("#ffc04d", .24, .9, .24, .75), "$", .86)

_ARROW = [(0, .88), (.66, .16), (.27, .16), (.27, -.84), (-.27, -.84), (-.27, .16), (-.66, .16)]
@piece(2.0, 160)
def now_up(): _turned([shape(_ARROW, .22, paint("#35c98a", .2, 1, .26), bevel=.06)])

@piece(2.0, 160)
def now_down(): _turned([shape([(x, -z) for x, z in _ARROW][::-1], .22, paint("#f0605a", .2, 1, .24), bevel=.06)])

@piece(2.0, 160)
def now_flower():
    leaf = paint("#3fae6a", .35, .7, .16); line([(0, .1, -.92), (.04, .1, -.40), (0, .05, .10)], .050, leaf); ball(.26, leaf, (.30, .05, -.62), (1.1, .35, .5)).rotation_euler = (0, math.radians(-28), 0)
    group([ball(.27, _w(), (.42 * math.sin(a), 0, .42 * math.cos(a)), (1, .42, 1)) for a in (k * math.tau / 7 for k in range(7))] + [ball(.25, _g(), (0, -.10, 0), (1, .6, 1))], (0, 0, .28), (-10, 0, 12))

@piece(2.0, 160)
def now_breeze():
    a, b = _w(), _b()
    def gust(z, x0, x1, r, m, up=1): return line([(x0, 0, z), ((x0 + x1) / 2, 0, z), (x1, 0, z)] + [(x1 + r * math.sin(t), 0, z + up * (r - r * math.cos(t))) for t in (.6, 1.2, 1.8, 2.5, 3.2, 3.9, 4.4)], .075, m)
    _turned([gust(.12, -.88, .28, .34, a), gust(-.16, -.66, .44, .26, b, -1), gust(-.46, -.88, -.10, .20, a, -1)])



# ---- WIRE-3D-1: the line between her and another program, packed to ui/assets/link. The page draws the cord; plug and socket lie on it and slide together.
def _cord(): return paint("#2465dc", .3, .8, .2)
@piece(2.0, 240)
def link_plug():
    """Its pins look right. The socket lies over them when it is plugged in."""
    rod(.085, (-1.2, 0, 0), (-.5, 0, 0), _cord()); lathe([(0, -.74), (.13, -.74), (.17, -.58), (.19, -.50), (.34, -.34), (.36, -.24), (.36, .22), (.33, .27), (0, .27)], _b(), turn=(0, 90, 0))
    [ring(.362, .030, _g(), (x, 0, 0), (0, 90, 0)) for x in (-.16, .16)]; [ring(.155, .024, _n(), (x, 0, 0), (0, 90, 0)) for x in (-.69, -.61)]; [rod(.060, (.25, 0, z), (.74, 0, z), _g(), bevel=.03) for z in (-.17, .17)]

@piece(2.0, 240)
def link_socket():
    rod(.085, (.5, 0, 0), (1.2, 0, 0), _cord()); lathe([(0, .74), (.13, .74), (.17, .58), (.19, .50), (.38, .32), (.42, .22), (.42, -.44), (.39, -.50), (0, -.50)][::-1], _w(), turn=(0, 90, 0))
    [ring(.422, .032, _g(), (x, 0, 0), (0, 90, 0)) for x in (-.36, .10)]; [ring(.155, .024, _n(), (x, 0, 0), (0, 90, 0)) for x in (.69, .61)]

@piece(2.0, 160)
def link_bin():
    _turned([lathe([(0, -.90), (.46, -.90), (.50, -.86), (.62, .44), (0, .44)], _b()), *[rod(.030, (.50 * math.sin(a), -.50 * math.cos(a), -.74), (.60 * math.sin(a), -.60 * math.cos(a), .32), _w()) for a in (k * .42 for k in range(-3, 4))],
        ring(.63, .050, _g(), (0, 0, .46), (0, 0, 0)), lathe([(.70, .52), (.70, .58), (.50, .68), (0, .72)], _b()), ring(.17, .045, _g(), (0, 0, .78), (90, 0, 0))])

@piece(2.0, 160)
def link_send():
    """A paper plane."""
    a, b, c = _w(), paint("#5f93ee", .3, .8, .2), paint("#a9c8f7", .3, .8, .2); tip, fold = (.84, .66), (-.24, -.20)
    group([shape([(-.90, .10), tip, fold], .05, a, (0, -.05, 0), bevel=.02), shape([tip, (.34, -.70), (.02, -.34)], .05, c, (0, -.05, 0), bevel=.02), shape([tip, fold, (-.28, -.76), (.02, -.34)], .05, b, (0, .02, 0), bevel=.02)], (0, 0, 0), (-6, 0, 8))


# DRAW-3D-1: what lies on the tray of the whiteboard. They are seen thumb-large, so each is one plain shape.
def _gum(): return paint("#ff7d8c", .5, .3, .2)
@piece(2.0, 120)
def draw_move():
    out = [(-.50, .84), (-.50, -.62), (-.16, -.32), (.08, -.86), (.34, -.74), (.10, -.22), (.56, -.20)]
    group([shape(out, .22, _g(), bevel=.05), group([shape(out, .10, _w(), bevel=.03)], (-.045, -.13, -.02), scale=.74)], (.02, 0, 0), (0, 10, 0), .9)

@piece(2.0, 120)
def draw_hand():
    """A white glove, flat on the board."""
    w = _w(); fingers = [((-.36, -.05), (-.44, .52)), ((-.13, .0), (-.15, .74)), ((.11, .0), (.15, .70)), ((.34, -.05), (.43, .48))]
    group([*[t for (a, c), (b, d) in fingers for t in (rod(.135, (a, -.05, c), (b, -.05, d), w, r2=.125), ball(.125, w, (b, -.05, d)))], rod(.15, (-.30, -.05, -.30), (-.72, -.05, .04), w, r2=.13), ball(.13, w, (-.72, -.05, .04)), ball(.5, w, (0, 0, -.18), (.96, .5, .84)), rod(.37, (0, 0, -.58), (0, 0, -.86), _b(), bevel=.05), ring(.37, .05, _g(), (0, 0, -.58), (0, 0, 0))], (.05, 0, .02), (0, 6, 0))

@piece(2.0, 120)
def draw_pen():
    b = _b(); group([rod(.20, (0, 0, -.34), (0, 0, .62), b), rod(.20, (0, 0, .62), (0, 0, .94), b, r2=.15, bevel=.03), ring(.20, .035, _g(), (0, 0, .30), (0, 0, 0)), box((.07, .05, .62), _g(), (.06, -.22, .60), bevel=.02), rod(.20, (0, 0, -.46), (0, 0, -.34), _g()), rod(.05, (0, 0, -.72), (0, 0, -.46), _n(), r2=.17), shape([(-.13, -.60), (0, -1.06), (.13, -.60)], .08, _g(), (0, -.06, 0), bevel=.02)], (-.02, 0, .03), (0, 38, 0), 1.0)

@piece(2.0, 120)
def draw_marker():
    y = paint("#ffcf3a", .22, 1, .3); group([rod(.29, (0, 0, -.20), (0, 0, .80), y, bevel=.05), rod(.295, (0, 0, .28), (0, 0, .48), _w()), rod(.20, (0, 0, -.48), (0, 0, -.20), _n(), r2=.29), shape([(-.16, -.48), (-.16, -.94), (.16, -.74), (.16, -.48)], .22, paint("#ffe98a", .5, .3, .5), bevel=.03)], (-.02, 0, .05), (0, 38, 0), 1.04)

@piece(2.0, 120)
def draw_erase(): group([box((1.56, .5, .76), _gum(), bevel=.12), box((.92, .56, .80), _b(), (.20, 0, 0), bevel=.04), box((.92, .02, .16), _w(), (.20, -.29, 0), bevel=.005)], (0, 0, 0), (14, -32, 0))

@piece(2.0, 120)
def draw_shape(): group([box((.86, .7, .86), _b(), (-.36, .2, -.34), (18, 0, 24), bevel=.06)]), ball(.43, _g(), (.44, -.1, -.38)), lathe([(0, -.42), (.46, -.42), (.48, -.36), (.03, .46), (0, .48)], paint("#ff8a70", .25, .9, .2), (.10, .1, .44), (-14, 0, 0))

@piece(2.0, 120)
def draw_arrow():
    a = paint("#5fd6ff", .2, 1, .45); line([(-.78, 0, -.72), (-.34, 0, -.66), (.04, 0, -.34), (.30, 0, .18)], .13, a), ball(.13, a, (-.78, 0, -.72)), group([rod(.36, (0, 0, -.1), (0, 0, .62), a, r2=.02, bevel=.04)], (.30, 0, .16), (0, 28, 0))

@piece(2.0, 120)
def draw_text(): shape([(-.78, .78), (-.78, .34), (-.62, .34), (-.50, .54), (-.17, .54), (-.17, -.60), (-.36, -.66), (-.36, -.80), (.36, -.80), (.36, -.66), (.17, -.60), (.17, .54), (.50, .54), (.62, .34), (.78, .34), (.78, .78)], .30, _g(), bevel=.05)

@piece(2.0, 120)
def draw_note():
    y = paint("#ffd84d", .5, .3, .35); group([shape([(-.78, -.78), (.30, -.78), (.78, -.30), (.78, .78), (-.78, .78)], .07, y, bevel=.02), shape([(.30, -.78), (.78, -.30), (.34, -.34)], .06, paint("#fff0a8", .5, .3, .3), (0, -.09, 0), bevel=.02), *[box((w, .03, .09), paint("#a8741a", .6, .2, .1), ((w - 1.1) / 2, -.06, z), bevel=.01) for w, z in ((1.1, .22), (1.1, -.06), (.62, -.34))], ball(.17, paint("#e23b46", .15, 1, .25), (0, -.20, .62))], (0, 0, 0), (0, 7, 0))

@piece(4.0, 860)
def draw_maple():
    """The frame round a sheet of paper, by its corners (border-image): pale wood, brass where the sides meet. Its middle is open."""
    w, h, r = 1.98, 1.235, .23
    for s_ in (-1, 1):
        shape([(-w, s_ * h), (w, s_ * h), (w - r, s_ * (h - r)), (-w + r, s_ * (h - r))][::s_], .20, _wood("#b57a3c", "#e9bd80", 9, True), bevel=.025)
        shape([(s_ * w, -h), (s_ * w, h), (s_ * (w - r), h - r), (s_ * (w - r), -h + r)][::s_], .20, _wood("#b57a3c", "#e9bd80", 9), bevel=.025)
    line([(x, -.10, z) for x, z in ((-w + r, -h + r), (w - r, -h + r), (w - r, h - r), (-w + r, h - r))], .014, GOLD, closed=True, smooth=False)
    for x in (-1, 1):
        for z in (-1, 1): shape([(x * a, z * b) for a, b in ((w, h), (w - .44, h), (w - .44, h - r), (w - r, h - r), (w - r, h - .44), (w, h - .44))][::-x * z], .05, _g(), (0, -.11, 0), bevel=.012)


# WIN-3D-1: what a won game gives, and what rains when it is won.
LEAF = [(0, 0), (.09, .09), (.115, .20), (.08, .32), (0, .43), (-.08, .32), (-.115, .20), (-.09, .09)]
@piece(2.38, 420)
def win_wreath():
    """Two laurel branches bound with a blue ribbon. The prize of each game stands in the middle."""
    g = paint("#ffc04a", .24, .7, .22, .6); b = _b()
    for side in (-1, 1):
        line([(side * .80 * math.sin(math.radians(k)), 0, -.80 * math.cos(math.radians(k))) for k in range(4, 152, 6)], .026, g)
        for n, k in enumerate(range(20, 158, 13)):
            a = math.radians(k); x, z = side * .80 * math.sin(a), -.80 * math.cos(a)
            for lean, far in ((-46, -.05), (42, -.10)): shape(LEAF, .035, g, (x, far - n * .010, z), (90 + 9 * (1 if lean > 0 else -1), side * (90 - k + lean), side * (18 if lean > 0 else -18)), bevel=.016)
            if n % 3 == 1: ball(.045, paint("#e23b46", .12, 1, .3), (x * 1.02, -.16 - n * .010, z * 1.02))
        group([shape(smooth_([(0, .03), (.16, .15), (.34, .13), (.37, 0), (.30, -.12), (.14, -.10), (0, -.03)]), .09, b, bevel=.03)], (0, -.20, -.80), (0, 0 if side > 0 else 180, 0)); shape([(side * .02, -.84), (side * .12, -.80), (side * .30, -1.04), (side * .19, -1.03), (side * .14, -1.10)][::side], .06, paint("#1a55c8", .25, 1, .2), (0, -.16, 0), bevel=.02)
    ball(.095, b, (0, -.27, -.80), (1, .7, 1.1))

def smooth_(points):
    """A closed outline, rounded."""
    out, c = [], len(points)
    for k in range(c):
        p0, p1, p2, p3 = (points[(k + d) % c] for d in (-1, 0, 1, 2))
        for s in range(6): t = s / 6; out.append(tuple(.5 * (2 * q + (r - o) * t + (2 * o - 5 * q + 4 * r - u) * t * t + (3 * q - o - 3 * r + u) * t ** 3) for o, q, r, u in zip(p0, p1, p2, p3)))
    return out

@piece(.52, 72)
def win_leaf(): group([shape(LEAF, .05, paint("#ffc04a", .22, .8, .3, .55), bevel=.02), line([(0, -.045, .03), (0, -.05, .37)], .008, paint("#a86a12", .4, .4, .1, .4))], (0, 0, -.215), (0, 0, 0))

def _curl(m): line([(.34 * math.cos(t), .26 * math.sin(t), -.62 + t * .105) for t in (k * .25 for k in range(48))], .075, m)
@piece(1.6, 72)
def win_blue(): _curl(paint("#4aa8ff", .2, 1, .45))

@piece(1.6, 72)
def win_coral(): _curl(paint("#ff8a70", .2, 1, .4))

@piece(1.08, 72)
def win_star():
    shape([(r * math.sin(math.radians(k * 36)), r * math.cos(math.radians(k * 36))) for k in range(10) for r in [(.44 if k % 2 == 0 else .20)]], .14, paint("#ffd25e", .2, .9, .4, .4), bevel=.05)


# CLOCK-3D-1: a timer in the chat is a pocket watch, the stopwatch has its two knobs. The app draws the time and the hand on the dial.
def _dial(knobs):
    g = _g(); disc(.80, .20, g, (0, 0, -.16), bevel=.06); disc(.68, .06, paint("#0d2a66", .2, 1, .16), (0, -.11, -.16), bevel=.02); ring(.69, .035, paint("#ffdf8f", .2, .8, .3, .5), (0, -.12, -.16))
    for k in range(12): a = math.radians(30 * k); box((.05 if k % 3 == 0 else .03, .03, .15 if k % 3 == 0 else .08), _w() if k % 3 == 0 else paint("#8fb8ff", .4, .6, .3), (.56 * math.sin(a), -.16, -.16 + .56 * math.cos(a)), (0, 30 * k, 0), bevel=.008)
    rod(.09, (0, 0, .60), (0, 0, .74), g); rod(.16, (0, 0, .72), (0, 0, .90), g, bevel=.04)
    for s_ in (-1, 1) if knobs else (): a = math.radians(42 * s_); rod(.07, (.78 * math.sin(a), 0, -.16 + .78 * math.cos(a)), (.95 * math.sin(a), 0, -.16 + .95 * math.cos(a)), g); rod(.13, (.92 * math.sin(a), 0, -.16 + .92 * math.cos(a)), (1.04 * math.sin(a), 0, -.16 + 1.04 * math.cos(a)), _b() if s_ > 0 else paint("#e23b46", .15, 1, .25), bevel=.03)
    if not knobs: ring(.13, .032, g, (0, .05, .83))

@piece(2.0, 160)
def clock_timer(): _dial(False)

@piece(2.0, 160)
def clock_watch(): _dial(True)

# CODE-3D-1: what a QR code does.
@piece(2.0, 120)
def code_wifi():
    """A router that sends."""
    plate(1.66, .48, _b(), (0, 0, -.62), deep=.5, round_=.14, edge=.06); [ball(.055, paint(c, .3, .8, .9), (x, -.28, -.62)) for x, c in ((-.56, "#7dffb0"), (-.36, "#7dffb0"), (-.16, "#ffd25e"))]
    for x in (-.62, .62): rod(.055, (x, .05, -.42), (x * 1.18, .05, .44), _w()); ball(.085, _g(), (x * 1.18, .05, .46))
    [worm_([(r * math.sin(math.radians(a)), -.05, -.26 + r * math.cos(math.radians(a))) for a in range(-44, 45, 8)], .062, paint("#5fd6ff", .2, 1, .6)) for r in (.34, .62, .90)]; ball(.10, paint("#5fd6ff", .2, 1, .6), (0, -.05, -.20))
def worm_(points, r, m): line(points, r, m); ball(r, m, points[0]); ball(r, m, points[-1])

@piece(2.0, 120)
def code_link():
    """Two links of a chain."""
    def one(at, turn, m): out = [(.34 * math.cos(math.radians(a)) + (.26 if math.cos(math.radians(a)) > 0 else -.26), 0, .34 * math.sin(math.radians(a))) for a in range(0, 360, 12)]; group([line(out, .13, m, closed=True)], at, turn, .88)
    one((-.32, 0, -.27), (16, -42, 0), _g()); one((.32, -.02, .27), (-16, -42, 0), _b())

@piece(2.0, 120)
def code_contact():
    """A card with somebody on it."""
    _turned([plate(1.80, 1.24, _w(), deep=.12, round_=.14, edge=.04), plate(.66, .86, _b(), (-.46, -.07, 0), deep=.08, round_=.08, edge=.02), ball(.17, _g(), (-.46, -.14, .16), (1, .6, 1)), shape([(-.72, -.36), (-.20, -.36), (-.24, -.16), (-.36, -.06), (-.56, -.06), (-.68, -.16)], .10, _g(), (0, -.14, 0), bevel=.04)] + [box((w, .05, .10), _b() if z > .2 else paint("#9fb4d8", .4, .6, .15), (.03 + w / 2, -.09, z), bevel=.02) for w, z in ((.68, .30), (.58, .06), (.44, -.18))])

# ---- PLANNED-3D-1: what stands beside an entry of the Calendar and a reminder. ----
def _pink(): return paint("#ff86ab", .26, .9, .26)
def _silver(): return paint("#cfdcf0", .18, .9, .20, .55)

@piece(2.0, 120)
def plan_tooth():
    w = paint("#f4f8ff", .12, 1, .34); out = smooth_([(-.62, .58), (-.26, .74), (0, .62), (.26, .74), (.62, .58), (.72, .14), (.56, -.28), (.46, -.78), (.26, -.84), (.12, -.34), (0, -.20), (-.12, -.34), (-.26, -.84), (-.46, -.78), (-.56, -.28), (-.72, .14)])
    group([shape(out, .30, w, bevel=.16), ball(.07, paint("#ffffff", .05, 1, 1.4), (-.34, -.36, .42), (1, .4, 1.5))], (0, 0, .03), (-6, 0, 10), .84)

@piece(2.0, 120)
def plan_cake():
    """Two tiers, icing that runs down, one candle."""
    base = [lathe([(0, -.82), (.92, -.82), (.94, -.78), (.92, -.74), (0, -.74)], _g()), lathe([(0, -.74), (.76, -.74), (.80, -.70), (.80, -.28), (.76, -.22), (0, -.22)], _pink()), lathe([(0, -.22), (.46, -.22), (.50, -.18), (.50, .16), (.46, .22), (0, .22)], _w())]
    for r, z, n, m, deep in ((.80, -.26, 13, _w(), .17), (.50, .18, 9, _b(), .13)):
        base.append(ring(r - .03, .085, m, (0, 0, z), (0, 0, 0))); base += [rod(.072, (r * math.cos(a), r * math.sin(a), z), (r * math.cos(a), r * math.sin(a), z - deep * (1 if k % 2 else .55)), m) for k, a in enumerate(q * math.tau / n for q in range(n))] + [ball(.072, m, (r * math.cos(a), r * math.sin(a), z - deep * (1 if k % 2 else .55))) for k, a in enumerate(q * math.tau / n for q in range(n))]
    group(base + [rod(.062, (0, 0, .22), (0, 0, .58), _g()), lathe([(0, .60), (.07, .66), (.085, .74), (.04, .88), (0, .98)], paint("#ffd667", .3, 0, 2.6))], (0, 0, -.05), (16, 0, 0), .86)

@piece(2.0, 120)
def plan_care():
    """A stethoscope."""
    d = paint("#1c4fb4", .2, 1, .24); s = _silver()
    line([(-.50, 0, .84), (-.58, 0, .30), (-.34, 0, -.06), (-.14, 0, -.20)], .062, d); line([(.22, 0, .84), (.30, 0, .30), (.06, 0, -.06), (-.14, 0, -.20)], .062, d); line([(-.14, 0, -.18), (-.16, 0, -.58), (.12, 0, -.84), (.46, 0, -.66), (.52, 0, -.30)], .062, d)
    for x, t in ((-.50, .14), (.22, -.14)): line([(x, 0, .74), (x, 0, .88), (x + t, 0, .93)], .050, s); ball(.085, _n(), (x + t, 0, .93))
    group([disc(.34, .16, s, bevel=.05), disc(.24, .05, _w(), (0, -.09, 0), bevel=.02), ring(.27, .024, _g(), (0, -.09, 0))], (.52, -.08, -.10), (-10, 0, 12)); [setattr(o, "location", (o.location.x, o.location.y, o.location.z - .06)) for o in bpy.context.scene.objects if o.parent is None and o.type in ("MESH", "CURVE", "EMPTY")]

@piece(2.0, 120)
def plan_scissors():
    for k in (1, -1): group([shape([(-.06, -.05), (.10, -.05), (.06, .92), (.0, .98), (-.06, .80)], .06, _silver(), (0, .04 * k, 0), bevel=.02), line([(0, .04 * k, -.05), (-.05 * k, .04 * k, -.26)], .075, _b()), ring(.235, .075, _b(), (-.12 * k, .04 * k, -.52))], (0, 0, -.06), (0, 19 * k, 0), 1)
    ball(.085, _g(), (0, -.10, -.02), (1, .6, 1))

@piece(2.0, 120)
def plan_suitcase():
    _turned([box((1.36, .52, 1.06), _b(), (0, 0, -.18), bevel=.14), *[box((.11, .56, 1.08), _n(), (x, 0, -.18), bevel=.04) for x in (-.40, .40)], *[box((.16, .06, .13), _g(), (x, -.29, .10), bevel=.02) for x in (-.40, .40)], line([(-.24, 0, .32), (-.24, 0, .60), (-.16, 0, .68), (.16, 0, .68), (.24, 0, .60), (.24, 0, .32)], .060, _g(), smooth=False), disc(.17, .03, _r(), (0, -.28, -.22), bevel=.01), *[ball(.09, _n(), (x, 0, -.76)) for x in (-.5, .5)]])

@piece(2.0, 120)
def plan_case():
    """A leather case, for work."""
    lea = paint("#d08a3e", .34, .7, .30); dark = paint("#a85f26", .34, .7, .26)
    _turned([box((1.62, .44, 1.04), lea, (0, 0, -.20), bevel=.10), box((1.66, .48, .50), dark, (0, -.01, .10), bevel=.08), *[box((.15, .05, .26), _g(), (x, -.27, -.14), bevel=.03) for x in (-.44, .44)], line([(-.28, 0, .30), (-.28, 0, .52), (-.18, 0, .62), (.18, 0, .62), (.28, 0, .52), (.28, 0, .30)], .065, dark, smooth=False)])

@piece(2.0, 120)
def plan_cap():
    """A graduate's cap."""
    group([lathe([(.54, -.46), (.56, -.44), (.50, .06), (0, .06)], _n()), box((1.30, 1.30, .09), _b(), (0, 0, .12), (0, 0, 45), bevel=.03), ball(.07, _g(), (0, 0, .19)), line([(0, 0, .19), (.46, -.34, .18), (.70, -.50, .02), (.70, -.50, -.34)], .030, _g()), lathe([(.03, 0), (.09, -.30), (0, -.30)], _g(), (.70, -.50, -.32))], (-.04, 0, 0), (26, 0, 6), 1.0)

@piece(2.0, 120)
def plan_plate():
    """A plate with fork and knife."""
    s = _silver(); group([lathe([(0, -.02), (.34, -.02), (.40, .02), (.58, .10), (.60, .13), (.56, .13), (.38, .06), (0, .04)], _w(), turn=(90, 0, 0)), ring(.50, .018, _b(), (0, -.10, 0))], (0, 0, 0), (0, 0, 0), 1.04)
    rod(.050, (-.80, 0, -.72), (-.80, 0, .16), s, r2=.035); box((.24, .05, .10), s, (-.80, 0, .22), bevel=.03); [rod(.024, (-.80 + x, 0, .24), (-.80 + x, 0, .66), s) for x in (-.095, 0, .095)]
    rod(.055, (.80, 0, -.72), (.80, 0, -.06), s); shape([(-.07, -.10), (.09, -.10), (.10, .50), (.02, .72), (-.07, .74)], .05, s, (.80, 0, 0), bevel=.02)

@piece(2.0, 120)
def plan_party():
    """Three balloons."""
    for x, z, m, y in ((-.42, .34, _r(), .05), (.44, .26, _g(), .02), (.02, .50, _b(), -.22)):
        ball(.37, m, (x, y, z), (1, 1, 1.16)); rod(.07, (x, y, z - .50), (x, y, z - .40), m, r2=.01); line([(x, y, z - .46), (x * .6, y * .5, -.36), (x * .1, 0, -.92)], .016, _w()); ball(.06, paint("#ffffff", .05, 1, 1.2), (x - .15, y - .31, z + .18), (1, .5, 1.5))

@piece(2.0, 120)
def plan_rings():
    ring(.46, .085, _g(), (-.28, .02, -.20), (84, 0, 20)); ring(.46, .085, _g(), (.28, -.04, -.20), (84, 0, -24))
    gem = paint("#bfe9ff", .04, 1, .8); group([lathe([(0, -.24), (.27, .04), (.27, .07), (.16, .16), (0, .16)], gem)], (.30, -.05, .52), (10, 0, 0)); ring(.17, .026, _g(), (.30, -.05, .44), (10, 0, 0))

@piece(2.0, 120)
def plan_ticket():
    half = [(.13 * math.cos(math.radians(a)), .13 * math.sin(math.radians(a))) for a in range(-90, 91, 15)]; out = [(-.90, .46), (-.90, .13)] + [(-.90 + x, -z) for x, z in half] + [(-.90, -.46), (.90, -.46), (.90, -.13)] + [(.90 - x, z) for x, z in half] + [(.90, .46)]
    star = [((.25 if k % 2 == 0 else .11) * math.sin(k * math.pi / 5) - .24, (.25 if k % 2 == 0 else .11) * math.cos(k * math.pi / 5)) for k in range(10)]
    group([shape(out, .07, _g(), bevel=.02), shape(star, .05, _b(), (0, -.06, 0), bevel=.01), *[box((.035, .03, .10), _n(), (.38, -.06, z), bevel=.01) for z in (-.32, -.16, 0, .16, .32)], *[box((.20, .03, .06), _b(), (.64, -.06, z), bevel=.01) for z in (-.14, .02, .18)]], (0, 0, 0), (-8, -18, 8), .90)

@piece(2.0, 120)
def plan_toast():
    """Two glasses that meet."""
    for s, m in ((-1, paint("#ffc23c", .08, 1, .55)), (1, paint("#ff7d9c", .08, 1, .45))):
        g = paint("#dbeaff", .05, 1, .20, .1); group([lathe([(0, .02), (.10, .06), (.24, .24), (.29, .62), (0, .62)], m), ring(.30, .028, g, (0, 0, .70), (0, 0, 0)), lathe([(.29, .62), (.30, .70), (.27, .70), (.27, .62)], g), rod(.035, (0, 0, -.52), (0, 0, .06), g), lathe([(0, -.56), (.27, -.56), (.28, -.53), (.05, -.49), (0, -.49)], g)], (s * .43, 0, -.06), (0, -s * 17, 0), 1.0)

@piece(2.0, 120)
def plan_broom():
    straw = paint("#e9b755", .5, .3, .22); group([rod(.055, (0, 0, -.10), (0, 0, 1.02), _wood("#6b3a17", "#b97a3c", 7)), lathe([(.10, -.06), (.17, -.14), (.20, -.26), (.34, -.80), (0, -.80)], straw), ring(.185, .035, _b(), (0, 0, -.20), (0, 0, 0)), ring(.235, .030, _r(), (0, 0, -.38), (0, 0, 0)), *[rod(.012, (.17 * math.cos(a), .17 * math.sin(a), -.24), (.345 * math.cos(a), .345 * math.sin(a), -.82), paint("#b9812c", .5, .3, .12)) for a in (k * math.tau / 20 for k in range(20))]], (.02, 0, -.06), (0, 32, 0), 1.0)

@piece(2.0, 120)
def plan_wash():
    """A washing machine."""
    _turned([box((1.28, .86, 1.56), _w(), bevel=.10), box((1.16, .04, .24), _b(), (0, -.43, .58), bevel=.01), disc(.085, .07, _g(), (.40, -.46, .58), bevel=.02), disc(.50, .07, _silver(), (0, -.43, -.16), bevel=.03), disc(.39, .05, paint("#3aa7ff", .05, 1, .45), (0, -.47, -.16), bevel=.02), ball(.11, _w(), (-.13, -.50, -.06), (1, .3, 1)), ball(.07, _w(), (.08, -.50, .06), (1, .3, 1)), ball(.08, _w(), (.10, -.50, -.30), (1, .3, 1))])

@piece(2.0, 120)
def plan_wrench():
    out = [(-.14, -.60), (.14, -.60), (.14, .36), (.36, .56), (.36, .90), (.15, .74), (.15, .56), (-.15, .56), (-.15, .74), (-.36, .90), (-.36, .56), (-.14, .36)]
    group([shape(out, .14, _silver(), bevel=.05), disc(.25, .22, _silver(), (0, 0, -.72), bevel=.05), disc(.12, .24, _n(), (0, 0, -.72), bevel=.01), box((.20, .20, .62), _b(), (0, 0, -.20), bevel=.06)], (0, 0, 0), (0, 36, 0), .94)

@piece(2.0, 120)
def plan_router():
    """What the internet comes out of."""
    wave = lambda r, a: line([(r * math.sin(math.radians(k)), 0, .18 + r * math.cos(math.radians(k))) for k in range(-a, a + 1, 6)], .062, paint("#8fd6ff", .16, 1, .6))
    _turned([box((1.56, .70, .36), _w(), (0, 0, -.62), bevel=.12), box((1.58, .72, .05), _g(), (0, 0, -.70), bevel=.02), *[ball(.055, paint(c, .1, 1, 1.4), (x, -.37, -.56)) for x, c in ((-.50, "#4fe3a0"), (-.30, "#62c8ff"), (-.10, "#62c8ff"))], *[rod(.055, (x, .10, -.48), (x * 1.16, .10, .44), _b(), r2=.04) for x in (-.62, .62)], *[ball(.075, _g(), (x * 1.17, .10, .47)) for x in (-.62, .62)], ball(.10, _g(), (0, 0, .12)), wave(.34, 46), wave(.62, 42)])

@piece(2.0, 120)
def plan_card():
    """A bank card."""
    hole = [(.20 * math.cos(math.radians(a)), .20 * math.sin(math.radians(a))) for a in range(0, 360, 12)]
    group([plate(1.72, 1.08, _b(), deep=.10, round_=.13, edge=.02), plate(1.72, .20, _n(), (0, -.052, .28), deep=.02, round_=.01, edge=0), plate(.34, .26, _g(), (-.54, -.07, -.02), deep=.03, round_=.05, edge=.01), *[box((.20, .02, .045), _w(), (-.60 + k * .28, -.065, -.34), bevel=.01) for k in range(4)], disc(.13, .04, _g(), (.62, -.07, -.28), bevel=.01)], (0, 0, 0), (-12, -14, 24), .98)

@piece(2.0, 120)
def plan_flame():
    """Gas and heating."""
    drop = lambda k: smooth_([(x * k, z * k) for x, z in ((0, -.80), (.40, -.72), (.60, -.38), (.54, -.02), (.30, .26), (.24, .56), (.02, .92), (-.10, .52), (-.38, .22), (-.58, -.14), (-.56, -.50), (-.36, -.74))])
    _turned([shape(drop(1), .26, paint("#1f6bff", .10, 1, .55), (0, .06, 0), bevel=.11), shape(drop(.68), .18, paint("#4fb6ff", .10, 1, .9), (.02, -.14, -.20), bevel=.08), shape(drop(.38), .12, paint("#fff0b8", .10, 1, 1.5), (.03, -.27, -.42), bevel=.05)])

@piece(2.0, 120)
def plan_tap():
    """A water tap and its drop."""
    _turned([line([(-.78, 0, .22), (-.10, 0, .22), (.26, 0, .16), (.46, 0, -.04), (.48, 0, -.22)], .165, _silver()), ring(.17, .05, _g(), (.48, 0, -.25), (0, 0, 0)), rod(.25, (-.90, 0, .22), (-.76, 0, .22), _g(), bevel=.03), rod(.095, (-.18, 0, .30), (-.18, 0, .62), _g()), rod(.075, (-.52, 0, .66), (.16, 0, .66), _b(), bevel=.03), *[ball(.115, _b(), (x, 0, .66)) for x in (-.54, .18)], lathe([(0, -.24), (.13, -.19), (.17, -.07), (.12, .08), (.04, .22), (0, .30)], paint("#3aa7ff", .05, 1, .7), (.48, 0, -.66))])

@piece(2.0, 120)
def plan_pad():
    """A controller, for games."""
    body = smooth_([(-.46, .40), (.46, .40), (.80, .28), (.96, -.20), (.90, -.58), (.68, -.62), (.44, -.24), (-.44, -.24), (-.68, -.62), (-.90, -.58), (-.96, -.20), (-.80, .28)])
    group([shape(body, .26, _b(), bevel=.11), box((.34, .10, .11), _w(), (-.50, -.27, .08), bevel=.03), box((.11, .10, .34), _w(), (-.50, -.27, .08), bevel=.03), *[disc(.075, .09, paint(c, .1, 1, .6), (.50 + x, -.27, .08 + z), bevel=.03) for x, z, c in ((0, .15, "#ffd25e"), (0, -.15, "#4fe3a0"), (.15, 0, "#ff6b6b"), (-.15, 0, "#8fd6ff"))], *[group([disc(.13, .12, _n(), bevel=.03), disc(.09, .15, _g(), bevel=.03)], (x, -.26, -.13)) for x in (-.22, .22)]], (0, 0, .08), (-8, 0, 14), .90)

@piece(2.0, 120)
def plan_car():
    """The owner's car. The yellow one of Kids' corner is a taxi."""
    m, glass = _b(), paint("#bfe6ff", .08, 1, .5); body = smooth_([(-.90, -.30), (-.92, .02), (-.62, .12), (.60, .12), (.90, .0), (.92, -.30)]); cabin = [(-.54, .08), (-.36, .50), (.22, .50), (.50, .08)]
    wheel = lambda x: [disc(.24, .17, _n(), (x, -.34, -.34), bevel=.05), disc(.14, .19, _silver(), (x, -.35, -.34), bevel=.02), ball(.05, _g(), (x, -.45, -.34))]
    group([shape(body, .62, m, bevel=.08), shape(cabin, .50, m, bevel=.07), *[shape(q, .70, glass, bevel=.01) for q in ([(-.43, .13), (-.30, .43), (-.08, .43), (-.08, .13)], [(.0, .13), (.0, .43), (.18, .43), (.36, .13)])], box((1.50, .03, .04), _g(), (0, -.39, -.04), bevel=.01), *wheel(-.52), *wheel(.52), ball(.10, paint("#fff3c0", .1, 1, 1.4), (.90, -.20, -.06), (.5, 1, 1)), box((.10, .70, .09), _silver(), (.94, 0, -.28), bevel=.03)], (0, 0, .02), (-7, 0, 20), .84)


def render(folder, names):
    folder = Path(folder).resolve(); folder.mkdir(parents=True, exist_ok=True)
    for name in names:
        t = time.time(); make, wide, size = PIECES[name]; tall = {"back": 1.42, "block": 1 / 1.2, "frets": .5, "ebony": .5, "book": 3.24 / 2.2, "bound": 3.24 / 2.2, "ledge": .36 / 2.32, "desk": 2.5 / 4, "cloth": 2.5 / 4, "folder": 2.5 / 4, "corners": 2.5 / 4, "hook": 1.5 / 3, "rail": .28 / 4, "clip": 1.3, "ribbon": 2.5, "foot": 1.0 / 3, "slot": .44 / 4, "dial": 1.28 / 2, "cassette": 1.28 / 2, "lip": .28 / 4, "deck": 2.5 / 4, "mail_stamp": 1.2, "learn_board": 2.5 / 4, "draw_maple": 2.5 / 4, "learn_chalk": .62 / 3, "learn_diploma": 1.06, "make_frame": 2.5 / 4, "make_curtain": 2.4, "make_lamp": .62 / 3, "link_plug": .5, "link_socket": .5}.get(name, 1); above(wide) if name in ABOVE else front(wide, name in ("gold", "blue", "dark", "glass", "dish", "tile", "lit", "brass", "well", "block", "book", "bound", "pad", "first", "second", "third") or name.startswith(("toy_paint", "toy_shape"))); make(); shoot(folder / f"{name}.png", size, 48, tall, _bind if name in ("book", "bound", "pad") else _spun if name == "vinyl" else (lambda path: _spun(path, 6)) if name == "make_reel" else lambda path: None); print(f"{name} {time.time() - t:.0f}s", flush=True)


# ---- BRAIN-3D-1: a brain she can think with is a crystal in a gold setting, and a bigger one has more of them. Packed to ui/assets/brain. ----
def _gem(tones, r, high, at, lean=(0, 0), spin=12):
    """Six sides and a cut tip, each side in its own tone, so that it reads as cut glass at 40 px."""
    n = 6; ringOf = lambda q, z: [(q * math.cos(math.radians(spin + k * 60)), q * math.sin(math.radians(spin + k * 60)), z) for k in range(n)]
    v = ringOf(r * .78, 0) + ringOf(r, high * .22) + ringOf(r, high * .66) + [(r * .10, 0, high)]
    f = [(j * n + k, j * n + (k + 1) % n, (j + 1) * n + (k + 1) % n, (j + 1) * n + k) for j in range(2) for k in range(n)] + [(2 * n + k, 2 * n + (k + 1) % n, 3 * n) for k in range(n)]
    me = bpy.data.meshes.new("gem"); me.from_pydata(v, [], f); me.update(); o = bpy.data.objects.new("gem", me); kit._put(o, tones[0], at, (lean[1], lean[0], 0), smooth=False, bevel=r * .05, steps=1)
    for t in tones[1:]: me.materials.append(t)
    for k, q in enumerate(me.polygons): q.material_index = (k * 2 + k // n) % len(tones)
    return o
GEMS = [[(0, 0, 1.44, .36, 0)],
    [(-.20, 0, 1.46, .34, -7), (.32, -.08, .98, .26, 15)],
    [(0, .06, 1.58, .33, 0), (-.40, -.04, 1.04, .26, -18), (.40, -.08, 1.14, .25, 17)],
    [(-.10, .08, 1.62, .32, -3), (.30, .02, 1.28, .26, 13), (-.48, -.04, .98, .24, -23), (.20, -.30, .68, .20, 9)],
    [(0, .10, 1.66, .31, 0), (-.34, .02, 1.34, .26, -13), (.36, .02, 1.22, .25, 15), (-.56, -.12, .82, .21, -28), (.18, -.32, .68, .20, 8)],
    [(0, .12, 1.72, .32, 0), (-.32, .06, 1.48, .26, -11), (.33, .06, 1.40, .26, 12), (-.60, -.06, 1.04, .22, -26), (.61, -.06, .98, .22, 27), (-.20, -.32, .74, .20, -9), (.22, -.34, .62, .19, 11)]]
def _brain(k, *tones):
    foot = [lathe([(0, -.92), (.62, -.92), (.66, -.86), (.60, -.78), (.66, -.70), (.70, -.60), (.60, -.54), (0, -.54)], _b()), ring(.655, .05, _g(), (0, 0, -.88), (0, 0, 0)), ring(.665, .05, _g(), (0, 0, -.60), (0, 0, 0))]
    glass = [paint(c, .06, 1, g) for c, g in tones]
    group([*foot, *[_gem(glass, r, high, (x, y, -.64), (lean, 0), 8 + 17 * i) for i, (x, y, high, r, lean) in enumerate(GEMS[k - 1])]], (0, 0, .02 if k < 5 else -.05), (9, 0, 10), .97 if k < 5 else .86)
for _k in range(1, 7):
    PIECES[f"brain_{_k}"] = ((lambda k=_k: _brain(k, ("#2f86ff", .55), ("#8fd6ff", .85), ("#1552d8", .40), ("#58b2ff", .70))), 2.0, 132)
    PIECES[f"brain_free{_k}"] = ((lambda k=_k: _brain(k, ("#f0542e", .50), ("#ffb25a", .80), ("#b5261c", .38), ("#ff7d3c", .66))), 2.0, 132)

@piece(2.0, 132)
def brain_own():
    """A file of your own, with a crystal on it."""
    group([*_sheet_(_w()), group([_gem([paint(c, .06, 1, g) for c, g in (("#2f86ff", .55), ("#8fd6ff", .85), ("#1552d8", .40), ("#58b2ff", .70))], .30, 1.16, (0, 0, -.62))], (-.04, -.40, -.04))], (0, 0, 0), (-9, 0, 15))


# ---- MAP-3D-1: what stands beside a place in Maps, where no thing of another page fits. Packed to ui/assets/map. ----
def _tyre(x, z, r=.40): return [ring(r, .050, _n(), (x, 0, z)), ring(r - .055, .022, _g(), (x, -.01, z)), ball(.07, _g(), (x, 0, z))] + [rod(.012, (x - (r - .06) * math.cos(a), 0, z - (r - .06) * math.sin(a)), (x + (r - .06) * math.cos(a), 0, z + (r - .06) * math.sin(a)), _w()) for a in (0, 1.05, 2.09)]

@piece(2.0, 120)
def map_bike():
    a, b, c, d, e = (-.50, 0, -.34), (-.02, 0, -.34), (-.20, 0, .22), (.34, 0, .24), (.52, 0, -.34)
    group([*_tyre(-.50, -.34), *_tyre(.52, -.34), *[rod(.055, p, q, _b(), bevel=.01) for p, q in ((a, b), (a, c), (b, c), (b, d), (c, d))], rod(.045, d, e, _b(), bevel=.01), rod(.040, c, (-.24, 0, .40), _w()), ball(.13, _n(), (-.26, 0, .44), (1.5, .8, .5)), rod(.040, d, (.30, 0, .46), _w()), line([(.14, 0, .52), (.30, 0, .48), (.44, 0, .40), (.46, 0, .30)], .045, _g()), disc(.10, .07, _g(), (-.02, -.04, -.34), bevel=.02)], (0, 0, .06), (-4, 0, 16), .98)

@piece(2.0, 120)
def map_parking():
    _turned([plate(1.34, 1.34, _g(), (0, 0, .24), deep=.14, round_=.24, edge=.05), plate(1.18, 1.18, _b(), (0, -.08, .24), deep=.08, round_=.18, edge=.02), text("P", 1.16, _w(), (0, -.18, .24), deep=.08, face=None, bevel=.02), rod(.075, (0, .05, -.40), (0, .05, -.94), _silver())])

@piece(2.0, 120)
def map_toilet():
    """A roll of paper on its holder."""
    roll = lathe([(.17, -.44), (.52, -.44), (.56, -.40), (.56, .40), (.52, .44), (.17, .44), (.17, -.44)], _w(), (0, 0, 0), (0, 90, 0))
    _turned([group([roll], (0, 0, .02)), rod(.10, (-.66, 0, .02), (.66, 0, .02), _g(), bevel=.02), *[ball(.15, _g(), (x, 0, .02)) for x in (-.70, .70)], *[line([(x, 0, .02), (x, .10, .46), (x, .20, .62)], .06, _g()) for x in (-.70, .70)], plate(1.60, .22, _b(), (0, .24, .68), deep=.10, round_=.08, edge=.03), shape([(-.44, 0), (.44, 0), (.44, -.80), (.22, -.74), (0, -.80), (-.22, -.74), (-.44, -.80)], .035, _w(), (0, -.55, .02), bevel=.01)])

@piece(2.0, 120)
def map_fuel():
    _turned([plate(.94, 1.56, _b(), (-.20, 0, .02), deep=.52, round_=.12, edge=.05), plate(.66, .44, _n(), (-.20, -.27, .42), deep=.06, round_=.05, edge=.02), *[box((.13, .04, .20), paint("#8fe0ff", .2, 1, 1.1), (-.38 + k * .18, -.31, .42), bevel=.02) for k in range(3)], box((1.10, .62, .12), _g(), (-.20, 0, -.80), bevel=.03), shape([(0, .30), (.17, .02), (.13, -.16), (-.13, -.16), (-.17, .02)], .08, _g(), (-.20, -.29, -.22), bevel=.03), line([(.27, 0, -.40), (.52, 0, -.44), (.60, 0, -.20), (.62, 0, .24), (.56, 0, .46)], .055, _n()), box((.16, .14, .34), _g(), (.54, 0, .56), (0, -18, 0), bevel=.03), rod(.045, (.46, 0, .70), (.32, 0, .62), _silver())])

@piece(2.0, 120)
def map_bed():
    group([box((.14, 1.06, 1.06), _b(), (-.86, 0, .04), bevel=.05), box((.12, 1.06, .60), _b(), (.86, 0, -.20), bevel=.05), box((1.66, .98, .24), _g(), (0, 0, -.26), bevel=.05), box((1.62, .94, .26), _w(), (0, 0, -.04), bevel=.09), box((1.06, .98, .28), paint("#2f7bff", .3, .8, .25), (.26, 0, .0), bevel=.10), box((.40, .70, .20), _w(), (-.56, 0, .20), (0, -14, 0), bevel=.09), *[ball(.09, _g(), (x, y, -.46)) for x in (-.80, .80) for y in (-.40, .40)]], (0, 0, 0), (18, 0, 28), .86)

@piece(2.0, 120)
def map_bag():
    """A shopping bag."""
    _turned([shape([(-.60, -.86), (.60, -.86), (.72, .36), (-.72, .36)], .50, _b(), bevel=.03), shape([(-.655, -.28), (.655, -.28), (.70, .0), (-.70, .0)], .62, _g(), bevel=.03), *[line([(-.30, y, .30), (-.28, y, .62), (0, y, .84), (.28, y, .62), (.30, y, .30)], .045, _g()) for y in (-.20, .20)]])

@piece(2.0, 120)
def map_bus():
    body = [(-.92, -.42), (.92, -.42), (.92, .34), (.84, .48), (-.84, .48), (-.92, .34)]; glass = paint("#bfe6ff", .08, 1, .5)
    group([shape(body, .62, _b(), bevel=.07), *[plate(.34, .34, glass, (x, -.37, .16), deep=.06, round_=.05, edge=.01) for x in (-.62, -.20, .22)], plate(.30, .64, glass, (.64, -.37, .0), deep=.06, round_=.05, edge=.01), box((1.80, .05, .07), _g(), (0, -.38, -.16), bevel=.01), *[w for x in (-.52, .46) for w in (disc(.20, .16, _n(), (x, -.32, -.44), bevel=.04), disc(.10, .18, _g(), (x, -.33, -.44), bevel=.03))], ball(.07, paint("#fff3c0", .1, 1, 1.4), (.97, -.20, -.26), (.5, 1, 1))], (0, 0, .02), (-7, 0, 20), .92)

@piece(2.0, 120)
def map_pin():
    """Any other place."""
    _turned([lathe([(0, -.92), (.06, -.84), (.30, -.34), (.50, .06), (.56, .34), (.48, .62), (.28, .82), (0, .88)], _g()), ball(.25, _b(), (0, -.44, .36), (1, .6, 1))])

@piece(4.0, 640)
def foil():
    """FOIL-1: gold foil on the cards that are learned: two lines and an olive sprig in each corner. The page keeps its corners and stretches the rest (border-image)."""
    g = paint("#ffc95c", .24, .6, .10, .85); W, H = 1.93, 1.18
    def rim(w, h, r, c): line([(x * (w - c) if flat else x * w, 0, z * h if flat else z * (h - c)) for x, z, turn in ((-1, -1, 0), (1, -1, 1), (1, 1, 0), (-1, 1, 1)) for flat in ((False, True) if not turn else (True, False))], r, g, closed=True, smooth=False)
    rim(W, H, .011, .05); rim(W - .065, H - .065, .0045, .42)
    for x in (-1, 1):
        for z in (-1, 1):
            put = lambda u, v: (x * (W - .065 - u), z * (H - .065 - v))
            line([(*put(.40 - .30 * t, .07 + .05 * math.sin(t * 3)), 0)[:1] + (-.01,) + put(.40 - .30 * t, .07 + .05 * math.sin(t * 3))[1:] for t in (0, .25, .5, .75, 1)], .006, g); line([(put(.07 + .05 * math.sin(t * 3), .40 - .30 * t)[0], -.01, put(.07 + .05 * math.sin(t * 3), .40 - .30 * t)[1]) for t in (0, .25, .5, .75, 1)], .006, g)
            for swap in (False, True):
                for k, (u, v, turn, size) in enumerate(((.13, .115, 62, .13), (.15, .09, -14, .12), (.235, .125, 50, .125), (.245, .09, -22, .115), (.335, .11, 42, .11), (.335, .07, -20, .095), (.40, .07, 8, .11))):
                    a = math.radians(turn); leaf = []
                    for q in range(16):
                        t = q / 16 * 2 * math.pi; along, across = size / 2 * (1 + math.cos(t)), size * .17 * math.sin(t) * (1 if abs(math.sin(t)) > .01 else 0); uu, vv = u + along * math.cos(a) - across * math.sin(a), v + along * math.sin(a) + across * math.cos(a); leaf.append(put(vv, uu) if swap else put(uu, vv))
                    area = sum(p[0] * n[1] - n[0] * p[1] for p, n in zip(leaf, leaf[1:] + leaf[:1])); shape(leaf if area > 0 else leaf[::-1], .012, g, (0, -.012, 0), bevel=.007)
            bx, bz = put(.10, .10); ball(.034, g, (bx, -.02, bz), (1, .6, 1))

if __name__ == "__main__": render(sys.argv[1], sys.argv[2:] or PIECES)
