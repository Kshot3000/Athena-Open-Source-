#!/usr/bin/env python3
"""Derive the home stage's painted backdrop (APP-UI-GOTO-2).

Kyle judged the APP-UI-GOTO-1 side-by-side against his canonical
GO-TO GUI still (council/reviews/design_face/go-to-gui-reference.png)
and ruled "the left is best": the layout matched, but the reference's
stage is a PAINTED scene — luminous water, broad glowing ring bands
with sparkle — while the app's stage read darker, its three CSS
track outlines thin and sparse. This script bakes the painted glow
into a stage backdrop so the living layers (figure, halo, orbiting
light-point orbs, motes) ride on the reference's richness.

Provenance — restoration, not new art (Kyle, 2026-12-07 15:10: new
graphic/image design belongs to Sol's seat): every pixel here is
derived from Kyle's EXISTING approved art —
  * assets/goddess/sanctuary-water.webp (Sol's sanctuary scene:
    sky, horizon, luminous water), reframed to the stage and with
    its baked-in columns mirrored out (the app seats its own
    column layers over the backdrop), and
  * assets/athena-water.webp (the approved water texture), screened
    into the water zone for its gold-thread richness;
plus the ring bands, pool glow and sparkle the reference still
shows, painted at the geometry docs/GUI_BASE_DESIGN.md measured
from that still (bands centred at 50% / 77% of the stage, outer
track 80% of stage width, ellipse aspect 3.7 — the same geometry
the live .hero-tracks orbs ride). Deterministic: fixed seed.

APP-GUI-RICHNESS-1 pass (Kyle, 2026-12-08: "improve the
application's GUI artwork ... best in class"): judged from fresh
captures against the same reference, the derived stage still read
as a bright teal wash with thin pale bands. This pass keeps every
source and every measured geometry above and changes only light:
  * deep-navy sky and water (the reference's night sea, mirror-dark
    so the bands burn against it) — deepen_night();
  * broader, hotter bands: white-hot cores, saturated cyan body,
    a wide bloom, so they read as light IN the water — paint_bands();
  * gold spark points riding the front arcs and a fine gold mote
    field across sky and water, in Athena's gold #eec96f
    (the live mote layer stays capped at four, so the field is
    painted, not animated) — paint_sparkles(), paint_mote_field();
  * a lit pool where her plinth meets the water, with its column
    of reflected light below, so the plinth stands IN the sea the
    rings emanate from — plinth_pool().
Palette stays inside the presence rules (docs/
ATHENA_GODDESS_PRESENCE_DESIGN.md): water cyan and gold only, no
red, purple or fire in Athena's scene.

Run:  python3 release/derive_sanctuary_stage.py
Out:  ui/assets/goddess/sanctuary-stage.webp (1920x1080)
"""
import math
import random
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageEnhance, ImageFilter

HERE = Path(__file__).resolve()
UI = HERE.parent.parent / "ui"
SANCTUARY = UI / "assets" / "goddess" / "sanctuary-water.webp"
WATER = UI / "assets" / "athena-water.webp"
OUT = UI / "assets" / "goddess" / "sanctuary-stage.webp"
FLOW_OUT = UI / "assets" / "goddess" / "water-flow.webp"

W, H = 1920, 1080
CX, CY = 0.50 * W, 0.77 * H          # band centre (GUI_BASE_DESIGN.md)
RX = 0.40 * W                        # outer track: 80% of stage width
RY = RX / 3.7                        # ellipse aspect 3.7
BAND_F = [1.00, 0.94, 0.885, 0.83, 0.77, 0.705, 0.635, 0.56, 0.475, 0.40]
CYAN = (110, 228, 255)
PALE = (214, 250, 255)
GOLD = (255, 226, 160)
ATHENA_GOLD = (238, 201, 111)        # #eec96f, the presence gold
PLINTH_Y = 0.935 * H                 # where the plinth base meets the water


def screen(base, layer, alpha=1.0):
    """Screen-blend layer onto base at the given strength."""
    blended = ImageChops.screen(base, layer)
    return Image.blend(base, blended, alpha)


def vertical_alpha(size, top, bottom, ease=True):
    """Grayscale L image: value runs top->bottom down the height."""
    w, h = size
    grad = Image.new("L", (1, h))
    for y in range(h):
        t = y / max(h - 1, 1)
        if ease:
            t = 0.5 - 0.5 * math.cos(math.pi * t)
        grad.putpixel((0, y), int(top + (bottom - top) * t))
    return grad.resize((w, h))


def radial_sprite(size, color, peak=255):
    """Soft round glow sprite (RGBA) fading centre -> edge."""
    s = Image.new("L", (size, size), 0)
    d = ImageDraw.Draw(s)
    steps = 24
    for i in range(steps, 0, -1):
        r = size / 2 * i / steps
        v = int(peak * (1 - i / steps) ** 1.6)
        d.ellipse([size / 2 - r, size / 2 - r, size / 2 + r, size / 2 + r], fill=v)
    sprite = Image.new("RGBA", (size, size), color + (0,))
    sprite.putalpha(s)
    return sprite


def paste_glow(base, sprite, cx, cy, scale_alpha=1.0):
    layer = Image.new("RGBA", base.size, (0, 0, 0, 0))
    s = sprite
    if scale_alpha < 1.0:
        a = s.getchannel("A").point(lambda v: int(v * scale_alpha))
        s = s.copy()
        s.putalpha(a)
    layer.alpha_composite(s, (int(cx - s.width / 2), int(cy - s.height / 2)))
    return Image.alpha_composite(base, layer)


def base_water():
    src = Image.open(SANCTUARY).convert("RGB")
    sw, sh = src.size  # 1024 x 1536
    # Mirror out the baked columns: reflect the open scene inward
    # across each column's inner edge (left col ends ~x=170,
    # right col starts ~x=854 in source space).
    px = src.load()
    for x in range(0, 170):
        for y in range(sh):
            px[x, y] = px[min(340 - x, sw - 1), y]
    for x in range(854, sw):
        for y in range(sh):
            px[x, y] = px[max(1708 - x, 0), y]
    # Reframe to the stage: the source horizon (~62% of height)
    # lands at 56% of the canvas; the crop band is 576 source px.
    horizon_src = int(0.62 * sh)
    band_h = int(sw / (W / H))
    top = horizon_src - int(0.56 * band_h)
    crop = src.crop((0, top, sw, top + band_h)).resize((W, H), Image.LANCZOS)
    crop = ImageEnhance.Brightness(crop).enhance(1.16)
    crop = ImageEnhance.Color(crop).enhance(1.07)
    crop = crop.point(lambda v: int(255 * (v / 255) ** 0.96))
    # The source's horizon is a hard painted line; the reference's
    # waterline is soft. Feather a blurred copy across the seam.
    horizon_y = int(0.56 * H)
    soft = crop.filter(ImageFilter.GaussianBlur(7))
    seam = Image.new("L", (W, H), 0)
    sd = ImageDraw.Draw(seam)
    for yy in range(horizon_y - 16, horizon_y + 16):
        v = int(200 * (1 - abs(yy - horizon_y) / 16))
        sd.line([0, yy, W, yy], fill=v)
    crop = Image.composite(soft, crop, seam)
    # The reference's sky carries the sanctuary's own teal nebula
    # glow, upper right; the reframe cropped it out, so screen a
    # blurred wash of that region of the source back into the sky.
    glow_src = src.crop((int(0.45 * sw), int(0.04 * sh), sw, int(0.34 * sh)))
    glow_src = glow_src.resize((W, H), Image.LANCZOS).filter(
        ImageFilter.GaussianBlur(120))
    sky_mask = vertical_alpha((W, H), 150, 0)
    screened = ImageChops.screen(crop, glow_src)
    crop = Image.blend(crop, Image.composite(screened, crop, sky_mask), 0.8)
    # Screen the approved water texture into the water zone for its
    # gold-thread richness, masked in below the horizon.
    zone_h = H - horizon_y
    tex = Image.open(WATER).convert("RGB")
    tw = W
    th = int(tw * tex.height / tex.width)
    tex = tex.resize((tw, max(th, zone_h)), Image.LANCZOS)
    tex = tex.crop((0, tex.height - zone_h, tw, tex.height))
    zone = crop.crop((0, horizon_y, W, H))
    zone = screen(zone, tex, 0.28)
    blended = Image.blend(crop.crop((0, horizon_y, W, H)), zone, 0.85)
    # Feather the zone's top edge so the texture never enters on a
    # hard line at the horizon.
    feather = vertical_alpha((W, zone_h), 0, 255)
    feather = feather.point(lambda v: 255 if v > 200 else int(v * 255 / 200))
    crop.paste(Image.composite(blended, crop.crop((0, horizon_y, W, H)),
                               feather), (0, horizon_y))
    return crop


def pool_glow(base):
    """The luminous pool the rings sit in — brightest at her base."""
    glow = Image.new("RGB", (W, H), (0, 0, 0))
    d = ImageDraw.Draw(glow)
    d.ellipse([CX - RX * 1.18, CY - RY * 1.5, CX + RX * 1.18, CY + RY * 1.5],
              fill=(52, 110, 128))
    glow = glow.filter(ImageFilter.GaussianBlur(90))
    base = screen(base, glow, 0.30)
    core = Image.new("RGB", (W, H), (0, 0, 0))
    d = ImageDraw.Draw(core)
    d.ellipse([CX - RX * 0.55, CY - RY * 0.72, CX + RX * 0.55, CY + RY * 0.95],
              fill=(64, 128, 150))
    core = core.filter(ImageFilter.GaussianBlur(80))
    base = screen(base, core, 0.16)
    # The stack sheet: a continuous luminous sheet following the
    # band ellipses (filled, front-weighted, heavily blurred), so
    # the bands read as light IN the water, not wire over it.
    sheet = Image.new("L", (W, H), 0)
    ds = ImageDraw.Draw(sheet)
    ds.ellipse([CX - RX, CY - RY, CX + RX, CY + RY], fill=120)
    grad = vertical_alpha((W, H), int(255 * 0.35), 255)
    sheet = ImageChops.multiply(sheet, grad).filter(
        ImageFilter.GaussianBlur(26))
    sheet_rgb = Image.new("RGB", (W, H), (88, 168, 198))
    black = Image.new("RGB", (W, H), (0, 0, 0))
    return screen(base, Image.composite(sheet_rgb, black, sheet), 0.10)


def band_layer(f, tint, width_px, seed):
    """One glowing elliptical band as an RGB layer (black = no light),
    front arc brighter than the back, ends easing into the water.
    Painted, not wired: short brighter comet arcs and dimmer gaps
    break the perfect ellipse the way the still's hand-painted
    bands vary around their sweep."""
    rng = random.Random(seed)
    layer = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(layer)
    rx, ry = RX * f, RY * f
    box = [CX - rx, CY - ry, CX + rx, CY + ry]
    d.ellipse(box, outline=150, width=width_px)
    for _ in range(rng.randint(5, 9)):
        start = rng.uniform(0, 360)
        d.arc(box, start, start + rng.uniform(15, 70),
              fill=rng.randint(215, 255), width=width_px)
    for _ in range(rng.randint(3, 5)):
        start = rng.uniform(0, 360)
        d.arc(box, start, start + rng.uniform(10, 40),
              fill=rng.randint(70, 110), width=width_px)
    # Vertical falloff: back arc dimmer, front arc full.
    grad = vertical_alpha((W, H), int(255 * 0.50), 255)
    layer = ImageChops.multiply(layer, grad)
    # Horizontal falloff toward the far ends.
    hw = Image.new("L", (1, W))
    for x in range(W):
        t = abs(x - CX) / CX
        hw.putpixel((0, x), int(255 * (1 - 0.42 * t * t)))
    layer = ImageChops.multiply(layer, hw.resize((W, H)))
    rgb = Image.new("RGB", (W, H), tint)
    black = Image.new("RGB", (W, H), (0, 0, 0))
    return Image.composite(rgb, black, layer.point(lambda v: v))


# Ring set, Kyle's pick (2026-12-08, pinned on the reference's
# rings: "My favorite is this one on the right"): the reference's
# rings are hairline light, not broad dashed bands — three bundles
# of thin, continuous, glowing lines that weave slightly (each line
# a touch off-centre from its neighbours), a gold pair innermost,
# all burning against dark mirror water. (f, dx, dy, tint, width)
RINGS = [
    # outer bundle
    (1.000, 0, 0, PALE, 4), (0.982, -9, 3, CYAN, 3), (0.962, 7, -2, PALE, 3),
    (0.945, -4, 5, CYAN, 4), (0.925, 10, 1, CYAN, 3), (0.905, -2, -4, PALE, 3),
    # middle bundle
    (0.800, 5, 2, PALE, 4), (0.782, -7, -1, CYAN, 3), (0.762, 3, 4, CYAN, 3),
    (0.742, -5, 0, PALE, 3),
    # inner bundle, the gold pair at her base
    (0.640, 0, 2, CYAN, 3), (0.622, 4, -1, PALE, 3),
    (0.575, -3, 1, ATHENA_GOLD, 3), (0.556, 3, 3, ATHENA_GOLD, 2),
]


def ring_line(f, dx, dy, width, seed):
    """One hairline ring as an L mask: continuous, its brightness
    varying smoothly along the sweep (no dashes), back arc dimmer
    than the front, ends easing toward the far sides."""
    rng = random.Random(seed)
    layer = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(layer)
    rx, ry = RX * f, RY * f
    box = [CX + dx - rx, CY + dy - ry, CX + dx + rx, CY + dy + ry]
    p1, p2 = rng.uniform(0, 6.28), rng.uniform(0, 6.28)
    step = 4
    for a in range(0, 360, step):
        t = math.radians(a + step / 2)
        v = 0.72 + 0.18 * math.sin(2 * t + p1) + 0.10 * math.sin(5 * t + p2)
        d.arc(box, a, a + step + 0.6, fill=int(255 * max(0.35, min(1.0, v))),
              width=width)
    grad = vertical_alpha((W, H), int(255 * 0.55), 255)
    layer = ImageChops.multiply(layer, grad)
    hw = Image.new("L", (1, W))
    for x in range(W):
        t = abs(x - CX) / CX
        hw.putpixel((0, x), int(255 * (1 - 0.30 * t * t)))
    return ImageChops.multiply(layer, hw.resize((W, H)))


def paint_bands(base):
    black = Image.new("RGB", (W, H), (0, 0, 0))
    for i, (f, dx, dy, tint, width) in enumerate(RINGS):
        line = ring_line(f, dx, dy, width, seed=5200 + i)
        col = Image.composite(Image.new("RGB", (W, H), tint), black, line)
        hot = Image.composite(Image.new("RGB", (W, H), (255, 255, 255)), black,
                              line.filter(ImageFilter.GaussianBlur(0.6)))
        gold = tint == ATHENA_GOLD
        base = screen(base, col.filter(ImageFilter.GaussianBlur(0.7)), 0.85)
        base = screen(base, hot, 0.35 if gold else 0.6)
        glow = col if gold else Image.composite(
            Image.new("RGB", (W, H), (40, 200, 255)), black, line)
        base = screen(base, glow.filter(ImageFilter.GaussianBlur(5)), 1.0)
        base = screen(base, glow.filter(ImageFilter.GaussianBlur(16)), 0.8)
        base = screen(base, glow.filter(ImageFilter.GaussianBlur(40)), 0.45)
    # A faint haze of light over each bundle.
    haze = Image.new("L", (W, H), 0)
    hd = ImageDraw.Draw(haze)
    for f0, f1 in ((1.0, 0.905), (0.80, 0.742), (0.64, 0.556)):
        fm = (f0 + f1) / 2
        hd.ellipse([CX - RX * fm, CY - RY * fm, CX + RX * fm, CY + RY * fm],
                   outline=160, width=int(RY * (f0 - f1) + 10))
    bloom = Image.composite(Image.new("RGB", (W, H), (40, 150, 205)), black,
                            haze.filter(ImageFilter.GaussianBlur(28)))
    return screen(base, bloom, 0.30)


def water_streaks(base):
    """Dark mirror water: thin horizontal glints, the rings' light
    broken on the surface, densest near the bands."""
    rng = random.Random(9090)
    layer = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(layer)
    hy = 0.56 * H
    for _ in range(260):
        y = rng.uniform(hy + 10, H)
        x = rng.uniform(0, W)
        ln = rng.uniform(30, 220) * (0.5 + (y - hy) / (H - hy))
        v = rng.randint(40, 120)
        d.line([x - ln / 2, y, x + ln / 2, y], fill=v, width=1)
    layer = layer.filter(ImageFilter.GaussianBlur(1.2))
    col = Image.composite(Image.new("RGB", (W, H), (110, 210, 240)),
                          Image.new("RGB", (W, H), (0, 0, 0)), layer)
    return screen(base, col, 0.55)


def paint_sparkles(base):
    rng = random.Random(20261207)
    img = base.convert("RGBA")
    glow_w = radial_sprite(48, (235, 252, 255))
    glow_g = radial_sprite(48, (255, 232, 170))
    # Along the bands, weighted to the front arc.
    for _ in range(80):
        f = rng.choice(RINGS)[0] * rng.uniform(0.995, 1.005)
        theta = math.pi * (0.5 + (rng.random() + rng.random() - 1) * 0.85)
        x = CX + RX * f * math.cos(theta) + rng.uniform(-4, 4)
        y = CY + RY * f * math.sin(theta) + rng.uniform(-3, 3)
        gold = rng.random() < 0.35
        size = rng.choice([10, 14, 18, 24, 30])
        sprite = (glow_g if gold else glow_w).resize((size, size))
        img = paste_glow(img, sprite, x, y, rng.uniform(0.35, 0.8))
        core = Image.new("RGBA", (5, 5), (255, 255, 255, 0))
        cd = ImageDraw.Draw(core)
        cd.ellipse([1, 1, 3, 3], fill=(255, 250, 230, 235) if gold else (255, 255, 255, 235))
        img.alpha_composite(core, (int(x - 2), int(y - 2)))
    # Star glints on the front arc — the still's distinct sparkles.
    for _ in range(7):
        f = rng.choice(RINGS)[0]
        theta = math.pi * rng.uniform(0.25, 0.75)
        x = CX + RX * f * math.cos(theta)
        y = CY + RY * f * math.sin(theta)
        star = Image.new("RGBA", (30, 30), (0, 0, 0, 0))
        sd = ImageDraw.Draw(star)
        sd.line([15, 1, 15, 29], fill=(255, 255, 255, 110), width=2)
        sd.line([1, 15, 29, 15], fill=(255, 255, 255, 110), width=2)
        img = paste_glow(img, radial_sprite(40, (240, 252, 255)), x, y, 0.7)
        img.alpha_composite(star, (int(x - 15), int(y - 15)))
    # Loose glints across the ring zone's water.
    for _ in range(55):
        x = CX + rng.uniform(-0.95, 0.95) * RX * 1.12
        y = CY + rng.uniform(-0.4, 1.15) * RY * 1.35
        size = rng.choice([8, 12, 16])
        sprite = (glow_g if rng.random() < 0.4 else glow_w).resize((size, size))
        img = paste_glow(img, sprite, x, y, rng.uniform(0.2, 0.45))
    return img.convert("RGB")


def deepen_night(base):
    """Pull sky and sea down to the reference's deep navy. A colour
    multiply toward night blue, heavier toward the bottom edge of the
    sea and the top of the sky, lighter at the horizon glow."""
    night = Image.new("RGB", (W, H), (58, 108, 156))
    deep = ImageChops.multiply(base, night)
    weight = Image.new("L", (1, H))
    hy = 0.56 * H
    for y in range(H):
        d = abs(y - hy) / (H - hy if y > hy else hy)
        weight.putpixel((0, y), int(255 * min(1.0, 0.62 + 0.38 * d)))
    weight = weight.resize((W, H))
    return Image.composite(deep, base, weight)


def plinth_pool(base):
    """The lit water where her plinth stands: a tight bright pool at
    the plinth base, a soft wider ring of light around it, and the
    plinth's reflected light falling straight down the sea."""
    py = PLINTH_Y
    pool = Image.new("L", (W, H), 0)
    d = ImageDraw.Draw(pool)
    d.ellipse([CX - 230, py - 34, CX + 230, py + 34], fill=255)
    pool = pool.filter(ImageFilter.GaussianBlur(22))
    lit = Image.composite(Image.new("RGB", (W, H), (150, 235, 255)),
                          Image.new("RGB", (W, H), (0, 0, 0)), pool)
    base = screen(base, lit, 0.7)
    wide = Image.new("L", (W, H), 0)
    ImageDraw.Draw(wide).ellipse([CX - 420, py - 80, CX + 420, py + 80], fill=220)
    wide = wide.filter(ImageFilter.GaussianBlur(55))
    base = screen(base, Image.composite(Image.new("RGB", (W, H), (60, 170, 215)),
                                        Image.new("RGB", (W, H), (0, 0, 0)), wide), 0.5)
    refl = Image.new("L", (W, H), 0)
    rd = ImageDraw.Draw(refl)
    for k in range(0, H - int(py)):
        t = k / max(H - py, 1)
        half = 70 * (1 - 0.3 * t)
        v = int(150 * (1 - t) ** 1.2)
        if k % 6 < 3:  # rippled, not a solid smear
            rd.line([CX - half, py + k, CX + half, py + k], fill=v)
    refl = refl.filter(ImageFilter.GaussianBlur(5))
    gold = Image.composite(Image.new("RGB", (W, H), ATHENA_GOLD),
                           Image.new("RGB", (W, H), (0, 0, 0)), refl)
    return screen(base, gold, 0.45)


def paint_mote_field(base):
    """A fine field of gold and pale motes across sky and sea, the
    reference's drifting light, densest near the rings."""
    rng = random.Random(20261208)
    img = base.convert("RGBA")
    g = radial_sprite(24, ATHENA_GOLD)
    w = radial_sprite(24, (225, 250, 255))
    for _ in range(170):
        x = rng.uniform(0.04, 0.96) * W
        y = rng.uniform(0.04, 0.98) * H
        near = math.exp(-(((x - CX) / (RX * 1.2)) ** 2 + ((y - CY) / (RY * 2.4)) ** 2))
        if rng.random() > 0.35 + 0.65 * near:
            continue
        size = rng.choice([6, 8, 10, 12, 16])
        img = paste_glow(img, (g if rng.random() < 0.6 else w).resize((size, size)),
                         x, y, rng.uniform(0.35, 0.9))
    return img.convert("RGB")


def paint_gold_sparks(base):
    """The reference's bright gold spark points on the ring bands —
    a handful of strong gold stars on the front and side arcs."""
    rng = random.Random(77)
    img = base.convert("RGBA")
    halo = radial_sprite(72, ATHENA_GOLD)
    for _ in range(11):
        f = rng.choice(RINGS[:10])[0]
        theta = math.pi * rng.uniform(-0.15, 1.15)
        x = CX + RX * f * math.cos(theta)
        y = CY + RY * f * math.sin(theta)
        img = paste_glow(img, halo, x, y, rng.uniform(0.75, 1.0))
        core = Image.new("RGBA", (9, 9), (0, 0, 0, 0))
        ImageDraw.Draw(core).ellipse([1, 1, 7, 7], fill=(255, 246, 214, 255))
        img.alpha_composite(core, (int(x - 4), int(y - 4)))
    return img.convert("RGB")


def water_flow_texture():
    """The flowing-water layer (APP-STAGE-LIFE, Kyle 2026-12-08: "I
    want her background water to be Flowing"): light glints on black,
    seamless left-to-right so the stage can slide two copies across
    the sea forever (screen-blended, transform-only). Perspective is
    baked in: near the horizon (top) the glints are short, thin and
    dim; toward the viewer (bottom) longer and brighter. Cyan water
    light with a few threads of Athena's gold."""
    fw, fh = 1920, 480
    rng = random.Random(4242)
    layer = Image.new("RGB", (fw, fh), (0, 0, 0))
    d = ImageDraw.Draw(layer)
    for _ in range(520):
        t = rng.random() ** 0.8           # more glints toward the viewer
        y = t * fh
        x = rng.uniform(0, fw)
        ln = (18 + 190 * t) * rng.uniform(0.5, 1.3)
        v = (0.25 + 0.75 * t) * rng.uniform(0.35, 1.0)
        gold = rng.random() < 0.08
        base = ATHENA_GOLD if gold else (120, 225, 255)
        col = tuple(int(c * v) for c in base)
        w = 1 if t < 0.55 else 2
        for off in (-fw, 0, fw):      # wrap so the tile is seamless
            d.line([x - ln / 2 + off, y, x + ln / 2 + off, y], fill=col, width=w)
    return layer.filter(ImageFilter.GaussianBlur(0.9))


def main():
    img = base_water()
    img = deepen_night(img)
    img = pool_glow(img)
    img = water_streaks(img)
    img = plinth_pool(img)
    img = paint_bands(img)
    img = paint_mote_field(img)
    img = paint_sparkles(img)
    img = paint_gold_sparks(img)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    img.save(OUT, "WEBP", quality=88, method=6)
    water_flow_texture().save(FLOW_OUT, "WEBP", quality=86, method=6)
    print(f"wrote {FLOW_OUT} ({FLOW_OUT.stat().st_size} bytes)")
    print(f"wrote {OUT} ({OUT.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
