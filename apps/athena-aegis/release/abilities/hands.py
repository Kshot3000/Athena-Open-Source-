"""HAND-3D-1: the four ways to steer Athena with the hands, shown by hands of marble.

    python release/abilities/hands.py <folder> <folder of MakeHuman's makehuman/data> [name...]     then: --pack <folder> ui/assets/hands

The hand is MakeHuman's (CC0 1.0), as the athlete of release/athlete.py; its fingers are bent here.
"""
import json, math, os, sys
from pathlib import Path
import numpy as np


def pack(source, home):
    from PIL import Image
    for file in sorted(Path(source).glob("*.png")): out = Path(home) / f"{file.stem}.webp"; Image.open(file).convert("RGBA").crop((0, 88, 576, 552)).resize((288, 232), Image.LANCZOS).save(out, "WEBP", quality=84, alpha_quality=80, method=6); print(file.stem, out.stat().st_size // 1000, "KB")


if "--pack" in sys.argv: pack(*sys.argv[2:4]); sys.exit()
sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy, kit
from kit import *
from scipy.optimize import minimize

DATA = Path(os.environ.get("MAKEHUMAN") or sys.argv[2])
def source(name): return next(p for p in (DATA / name, DATA / Path(name).name) if p.exists())


v, faces, name = [], [], ""
for row in source("3dobjs/base.obj").read_text().splitlines():
    w = row.split()
    if w and w[0] == "v": v.append([float(x) for x in w[1:4]])
    elif w and w[0] == "g": name = w[1]
    elif w and w[0] == "f" and name == "body": faces.append([int(x.split("/")[0]) - 1 for x in w[1:]])
v = np.array(v)
for target, much in (("targets/macrodetails/caucasian-male-young.target", 1), ("targets/macrodetails/universal-male-young-maxmuscle-averageweight.target", .5)):
    for row in source(target).read_text().splitlines():
        if row and row[0] != "#": w = row.split(); v[int(w[0])] += np.array([float(x) for x in w[1:4]]) * much
rig, heavy = json.loads(source("rigs/default.mhskel").read_text()), json.loads(source("rigs/default_weights.mhw").read_text())["weights"]; at = lambda bone, end: v[rig["joints"][rig["bones"][bone][end]]].mean(0)
BONES = [b for b in rig["bones"] if b.endswith(".R") and b.startswith(("lowerarm02", "wrist", "metacarpal", "finger"))]; W = np.zeros((len(v), len(BONES)))
for k, b in enumerate(BONES):
    for i, much in heavy[b]: W[i, k] = much
part = [f for f in faces if all(W[i].sum() > .55 for i in f)]; used = np.unique([i for f in part for i in f]); back = np.full(len(v), -1); back[used] = range(len(used)); part = [[int(back[i]) for i in f] for f in part]; W = W[used] / W[used].sum(1, keepdims=True)
# Upright, its palm towards us: z along the fingers, -y out of the palm.
o = at("wrist.R", "head"); up = at("finger3-1.R", "head") - o; up /= np.linalg.norm(up); palm = np.cross(at("finger2-1.R", "head") - o, at("finger5-1.R", "head") - o); palm -= up * (palm @ up); palm /= np.linalg.norm(palm)
if (v[used].mean(0) - o) @ palm * 0 + (at("finger3-3.R", "tail") - at("finger3-1.R", "head")) @ palm < 0: palm = -palm   # fingers at rest bend a little inward
M = np.stack([np.cross(-palm, up), -palm, up]); size = 1 / np.linalg.norm(at("finger3-3.R", "tail") - o); fit = lambda p: (p - o) @ M.T * size; P = fit(v[used]); J = {b: (fit(at(b, "head")), fit(at(b, "tail"))) for b in BONES}
parent = {b: rig["bones"][b]["parent"] if rig["bones"][b]["parent"] in BONES else None for b in BONES}
def turn(axis, a): x, y, z = axis / np.linalg.norm(axis); c, s = math.cos(a), math.sin(a); t = 1 - c; return np.array([[t * x * x + c, t * x * y - s * z, t * x * z + s * y], [t * x * y + s * z, t * y * y + c, t * y * z - s * x], [t * x * z - s * y, t * y * z + s * x, t * z * z + c]])


def bones(bend):
    """`bend`: degrees for each finger joint, as (towards the palm, to the side)."""
    R, T = {}, {}
    for b in sorted(BONES, key=lambda b: (not b.startswith("lowerarm"), not b.startswith("wrist"), not b.startswith("meta"), b)):
        up_ = parent[b]; A, t = (R[up_], T[up_]) if up_ else (np.eye(3), np.zeros(3)); a, b_ = J[b]; d = b_ - a; flex, side = bend.get(b[6:-2], (0, 0)) if b.startswith("finger") else (0, 0); N = np.array([0, -1., 0])
        r = turn(N, math.radians(side)) @ turn(np.cross(d, N), math.radians(flex)); R[b] = A @ r; T[b] = A @ (a - r @ a) + t
    return R, T


def pinch():
    bend = {"2-1": (44, 3), "2-2": (52, 0), "2-3": (24, 0), "3-1": (20, 0), "3-2": (24, 0), "3-3": (14, 0), "4-1": (12, -3), "4-2": (20, 0), "4-3": (12, 0), "5-1": (6, -8), "5-2": (16, 0), "5-3": (10, 0)}
    def full(x): return bend | {"1-1": (x[0], x[1]), "1-2": (x[2], 0), "1-3": (x[3], 0), "2-1": (44 + x[4], 3)}
    def far(x): R, T = bones(full(x)); tip = lambda b: R[b] @ (J[b][1] + np.array([0, -.035, -.02])) + T[b]; return float(((tip("finger1-3.R") - tip("finger2-3.R")) ** 2).sum()) * 400 + .0004 * float((np.array(x) ** 2).sum())
    return full(minimize(far, [20, 10, 10, 20, 0], method="Nelder-Mead", options=dict(maxiter=900)).x)


OPEN = {"1-1": (-4, -8), "2-1": (-3, -6), "2-2": (6, 0), "3-1": (-3, 0), "3-2": (6, 0), "4-1": (-2, 5), "4-2": (7, 0), "5-1": (0, 11), "5-2": (8, 0)}
def hand(bend, place=(0, 0, 0), scale=1, tilt=0, mirror=False, yaw=0):
    R, T = bones(bend); q = sum(W[:, k:k + 1] * (P @ R[b].T + T[b]) for k, b in enumerate(BONES)); me = bpy.data.meshes.new("hand"); me.from_pydata(q.tolist(), [], part); me.update(); me.polygons.foreach_set("use_smooth", [True] * len(part)); o_ = bpy.data.objects.new("hand", me); kit.S.collection.objects.link(o_); me.materials.append(kit._principled("stone", Base_Color=rgb("#eef0f6" if kit.CLEAR else "#b4bccf"), Roughness=.34, Coat_Weight=.35, Coat_Roughness=.2, Subsurface_Weight=.12, Subsurface_Radius=(.12, .09, .08))[0]); s = o_.modifiers.new("s", "SUBSURF"); s.levels = s.render_levels = 2
    low = q[:, 2].min(); cut = q[q[:, 2] < low + .12]; mid = cut.mean(0); wide = (np.ptp(cut[:, 0]) / 2, np.ptp(cut[:, 1]) / 2); cuff = [lathe([(r * 1.0, z) for r, z in ((.92, -.07), (1.13, -.07), (1.19, -.045), (1.19, .045), (1.13, .07), (.92, .07))], NAVY, (0, 0, 0)), ring(1.17, .035, GOLD, (0, 0, .065), (0, 0, 0)), ring(1.17, .035, GOLD, (0, 0, -.065), (0, 0, 0))]
    c = group(cuff, (float(mid[0]), float(mid[1]), float(low + .10))); c.scale = (float(wide[0]), float(wide[1]), .9); g = group([o_, c], place, (0, tilt, yaw), scale); 
    if mirror: g.scale.x *= -1
    tip = lambda b: np.array((R[b] @ J[b][1] + T[b])); return g, tip


def arrow(wide, z, bow=.0):
    pts = [(-wide + 2 * wide * t, -.35, z + bow * math.sin(t * math.pi)) for t in np.linspace(0, 1, 13)]; line(pts[1:-1], .028, GOLD)
    for s in (-1, 1): e, i = Vector(pts[-1 if s > 0 else 0]), Vector(pts[-2 if s > 0 else 1]); d = (e - i).normalized(); rod(.08, e - d * .08, e + d * .08, GOLD, .004)
def spark(at_, r=.055): ball(r, paint("#bfe9ff", .3, 0, 7), at_); [ring(r * k, .010, LIGHT if k < 4 else ICE, at_) for k in (2.4, 3.9)]


SCENES = {}
def scene(f): SCENES[f.__name__] = f; return f
def look(): kit.CLEAR = True; stage(eye=(0, -7.2, .55), look=(0, 0, .34), lens=168, blur=0, floor=False)
def touch(g, tip, sizes=((.15, WARM), (.24, GOLD))): bpy.context.view_layer.update(); p = g.matrix_world @ Vector(((tip("finger2-3.R") + tip("finger1-3.R")) / 2).tolist()) + Vector((0, -.25, .01)); ball(.045, paint("#ffe2a0", .3, 0, 9), p); [ring(r, .013, m, p) for r, m in sizes]
@scene
def aim(): look(); hand(OPEN, (0, 0, -.06), .92, 0, yaw=-12); spark((0, -.55, .26), .05)
@scene
def pick(): look(); touch(*hand(PINCH, (-.10, 0, -.06), .98, -6, yaw=62))
@scene
def turn_(): look(); hand(PINCH, (-.04, 0, .13), .86, -6, yaw=62); arrow(.52, -.16, -.10)
@scene
def zoom(): look(); hand(PINCH, (-.33, 0, .24), .70, -10, yaw=62); hand(PINCH, (.33, 0, .24), .70, 10, mirror=True, yaw=-62); arrow(.54, -.17)


def card(x=.66):
    """The picture in Explore and its sign, called from scenes.py. `x`: where her signal begins."""
    stage(); hand(OPEN, (-.20, 0, .74), 1.55, -5, yaw=-22)
    for k, r in enumerate((.42, .66, .90)): line([(x + r * math.cos(a) * .9, 0, 1.16 + r * math.sin(a)) for a in [math.radians(-36 + q * 7.2) for q in range(11)]], .024, LIGHT if k < 2 else ICE)
    spark((-.20, -.72, 1.22), .06)


PINCH = pinch()
if __name__ == "__main__":
    OUT = Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True); SPP = int(sys.argv[sys.argv.index("--spp") + 1]) if "--spp" in sys.argv else 96; SIZE = int(sys.argv[sys.argv.index("--size") + 1]) if "--size" in sys.argv else 576
    for n in [a for a in sys.argv[3:] if a in SCENES] or SCENES: SCENES[n](); shoot(OUT / f"{n.strip('_')}.png", SIZE, SPP, 1, after=lambda path: None); print(n, flush=True)
