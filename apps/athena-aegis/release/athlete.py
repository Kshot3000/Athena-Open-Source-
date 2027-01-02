"""ATHLETE-1: the person who shows the moves in Workouts and Rep counter, as one small file.

    python release/athlete.py <folder of MakeHuman's makehuman/data> ui/assets/athlete.bin [--faces 13000]

The body is MakeHuman's own (base.obj, two targets, its skeleton and weights), all CC0 1.0, github.com/makehumancommunity/makehuman.
Here it is made smaller, its hollows are noted, and every muscle group gets its number. ui/athlete.mjs draws it.
Needs bpy. Metres, x ahead, y up, z to its right.
"""
import json, math, struct, sys
from pathlib import Path
import bpy, numpy as np

SOURCE, OUT = Path(sys.argv[1]), Path(sys.argv[2]); FACES = int(sys.argv[sys.argv.index("--faces") + 1]) if "--faces" in sys.argv else 13000
LEG = .86  # thigh and shin of workout-figure.mjs
BONES = ["hips", "belly", "chest", "neck", "head", *[part + side for side in "RL" for part in ("collar", "upper", "fore", "hand", "thigh", "shin", "foot", "toes")]]


def source(name): return next(p for p in (SOURCE / name, SOURCE / Path(name).name) if p.exists())


v, faces, group, groups = [], [], "", {}
for line in source("3dobjs/base.obj").read_text().splitlines():
    w = line.split()
    if not w: continue
    if w[0] == "v": v.append([float(x) for x in w[1:4]])
    elif w[0] == "g": group = w[1]
    elif w[0] == "f":
        f = [int(x.split("/")[0]) - 1 for x in w[1:]]; groups.setdefault(group, []).append(f)
v = np.array(v)
for name, much in (("targets/macrodetails/caucasian-male-young.target", 1), ("targets/macrodetails/universal-male-young-averagemuscle-averageweight.target", .1), ("targets/macrodetails/universal-male-young-maxmuscle-averageweight.target", .9)):
    for line in source(name).read_text().splitlines():
        if line and line[0] != "#": w = line.split(); v[int(w[0])] += np.array([float(x) for x in w[1:4]]) * much
rig, heavy = json.loads(source("rigs/default.mhskel").read_text()), json.loads(source("rigs/default_weights.mhw").read_text())["weights"]
place = lambda name: v[rig["joints"][name]].mean(0)
def home(name):
    """Which of our bones moves what this bone of theirs moves."""
    side = {"R": "R", "L": "L"}.get(name[-1]) if name[-2:-1] == "." else None
    for key, own in (("upperarm", "upper"), ("shoulder", "collar"), ("clavicle", "collar"), ("lowerarm", "fore"), ("wrist", "hand"), ("finger", "hand"), ("metacarpal", "hand"), ("upperleg", "thigh"), ("lowerleg", "shin"), ("foot", "foot"), ("toe", "toes")):
        if name.startswith(key): return own + side
    for key, own in (("pelvis", "hips"), ("root", "hips"), ("spine05", "hips"), ("spine04", "belly"), ("spine03", "belly"), ("spine", "chest"), ("breast", "chest"), ("neck", "neck")):
        if name.startswith(key): return own
    return "head"


much = np.zeros((len(v), len(BONES)))
for name, all_ in heavy.items():
    own = BONES.index(home(name)); ids, ws = np.array([a for a, _ in all_], int), np.array([b for _, b in all_])
    much[ids, own] += ws
body = groups["body"] + [f for name in ("helper-l-eye", "helper-r-eye") for f in groups.get(name, [])]; used = np.unique([i for f in body for i in f]); back = np.full(len(v), -1); back[used] = np.arange(len(used))
much[[i for name in ("helper-l-eye", "helper-r-eye") for f in groups.get(name, []) for i in f]] = np.eye(len(BONES))[BONES.index("head")]
turn = lambda p: np.stack([p[..., 2], p[..., 1], -p[..., 0]], -1)   # theirs: x to its left, y up, z ahead
J = {k: place(rig["bones"][k]["head"]) for k in rig["bones"]}; E = {k: place(rig["bones"][k]["tail"]) for k in rig["bones"]}
leg = np.linalg.norm(J["upperleg01.R"] - J["lowerleg01.R"]) + np.linalg.norm(J["lowerleg01.R"] - J["foot.R"]); size = LEG / leg; ground = v[used][:, 1].min()
fit = lambda p: turn((np.asarray(p) - [0, ground, 0]) * size); p = fit(v[used])
mid = lambda a, b: (a + b) / 2
joints = {"hips": fit(mid(J["upperleg01.L"], J["upperleg01.R"])), "belly": fit(J["spine03"]), "neck": fit(J["neck01"]), "head": fit(J["head"]), "crown": fit(E["head"])}
for s in "RL": joints |= {"collar" + s: fit(J[f"clavicle.{s}"]), "shoulder" + s: fit(J[f"upperarm01.{s}"]), "elbow" + s: fit(J[f"lowerarm01.{s}"]), "wrist" + s: fit(J[f"wrist.{s}"]), "finger" + s: fit(E[f"finger3-3.{s}"]), "hip" + s: fit(J[f"upperleg01.{s}"]), "knee" + s: fit(J[f"lowerleg01.{s}"]), "ankle" + s: fit(J[f"foot.{s}"]), "ball" + s: fit(E[f"foot.{s}"]), "tip" + s: fit(E[f"toe2-3.{s}"])}
print({k: [round(float(x), 3) for x in q] for k, q in joints.items()})

# ---- smaller, with its weights, and how hollow every place is ----
bpy.ops.wm.read_factory_settings(use_empty=True); me = bpy.data.meshes.new("athlete"); me.from_pydata(p.tolist(), [], [[int(back[i]) for i in f] for f in body]); me.update(); o = bpy.data.objects.new("athlete", me); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.objects.active = o; o.select_set(True)
for k, name in enumerate(BONES):
    g = o.vertex_groups.new(name=name); w = much[used, k]
    for i in np.nonzero(w > .004)[0]: g.add([int(i)], float(w[i]), "REPLACE")
# The face and the hands keep more of their shape.
keep = o.vertex_groups.new(name="_less"); fine = np.clip(much[used][:, [BONES.index(n) for n in ("head", "handR", "handL", "footR", "footL")]].sum(1), 0, 1); [keep.add([i], float(1 - .55 * fine[i]), "REPLACE") for i in range(len(used))]
t = o.modifiers.new("t", "TRIANGULATE"); bpy.ops.object.modifier_apply(modifier="t"); d = o.modifiers.new("d", "DECIMATE"); d.ratio = min(1, FACES / len(o.data.polygons)); bpy.ops.object.modifier_apply(modifier="d"); me = o.data; me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
n = len(me.vertices); p, nn = np.zeros(n * 3), np.zeros(n * 3); me.vertices.foreach_get("co", p); me.vertices.foreach_get("normal", nn); p, nn = p.reshape(-1, 3), nn.reshape(-1, 3); tri = np.array([list(f.vertices) for f in me.polygons])
# How hollow or how round the body is at every place: .5 is flat, more is a hollow.
pairs = np.unique(np.sort(np.concatenate([tri[:, [0, 1]], tri[:, [1, 2]], tri[:, [2, 0]]]), 1), axis=0); a, b = np.concatenate([pairs, pairs[:, ::-1]]).T; way = p[b] - p[a]; bend = np.zeros(n); many = np.bincount(a, minlength=n); np.add.at(bend, a, (way * nn[a]).sum(1) / np.linalg.norm(way, axis=1)); bend /= np.maximum(many, 1)
for _ in range(2): near = np.zeros(n); np.add.at(near, a, bend[b]); bend = .5 * bend + .5 * near / np.maximum(many, 1)
deep = np.clip(.5 + bend * 1.9, 0, 1)
W = np.zeros((n, len(BONES)))
for x in me.vertices:
    for g in x.groups:
        if g.group < len(BONES): W[x.index, g.group] = g.weight
W /= np.maximum(W.sum(1, keepdims=True), 1e-9); four = np.argsort(-W, 1)[:, :4]; share = np.take_along_axis(W, four, 1); share /= share.sum(1, keepdims=True)

# ---- the muscles ----
MUSCLES = ["", "quads", "hams", "calves", "seat", "arms", "shoulders", "chest", "core", "back", "side", "neck"]; what, how = np.zeros(n, int), np.zeros(n); step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def mark(name, strength):
    k = MUSCLES.index(name); take = strength > how; what[take] = k; how[take] = strength[take]
def along(a, b): a, b = joints[a], joints[b]; d = b - a; return ((p - a) @ d) / (d @ d)
on = lambda *names: W[:, [BONES.index(x) for x in names]].sum(1); ahead, side = nn[:, 0], np.abs(nn[:, 2]); y = p[:, 1]; top, low = joints["neck"][1], joints["hips"][1]; trunk = (y - low) / (top - low); torso = step(.45, .75, on("hips", "belly", "chest", "collarR", "collarL")); wide = np.abs(p[:, 2])
for s in "RL":
    t = along("hip" + s, "knee" + s); k = step(.4, .7, on("thigh" + s)); mark("quads", k * step(.08, .2, t) * (1 - step(.84, .94, t)) * step(-.15, .25, ahead)); mark("hams", k * step(.12, .24, t) * (1 - step(.84, .94, t)) * step(.05, .4, -ahead))
    t = along("knee" + s, "ankle" + s); mark("calves", step(.5, .8, on("shin" + s)) * step(.04, .14, t) * (1 - step(.52, .68, t)) * step(-.1, .3, -ahead))
    t = along("shoulder" + s, "elbow" + s); k = step(.35, .65, on("upper" + s)); mark("arms", k * step(.32, .46, t) * (1 - step(.86, .96, t))); mark("shoulders", step(.25, .6, on("upper" + s, "collar" + s)) * (1 - step(.26, .42, t)) * step(-.28, -.08, t)); t = along("elbow" + s, "wrist" + s); mark("arms", .8 * step(.5, .8, on("fore" + s)) * step(.04, .14, t) * (1 - step(.4, .6, t)))
mark("seat", step(.35, .6, on("hips", "thighR", "thighL")) * step(-.20, -.08, trunk) * (1 - step(.16, .26, trunk)) * step(.1, .45, -ahead))
mark("chest", torso * step(.56, .63, trunk) * (1 - step(.82, .92, trunk)) * step(.2, .5, ahead)); mark("core", torso * step(.06, .14, trunk) * (1 - step(.50, .57, trunk)) * step(.35, .6, ahead) * (1 - step(.075, .11, wide)))
mark("side", torso * step(.10, .18, trunk) * (1 - step(.5, .6, trunk)) * step(.07, .10, wide) * step(-.35, 0, ahead)); mark("back", torso * step(.18, .28, trunk) * (1 - step(.92, 1, trunk)) * step(.15, .5, -ahead)); mark("neck", step(.4, .7, on("neck")) * .95)

# Short curly hair, as the old sculptors cut it: here it only lifts a little, athlete.mjs cuts the curls.
line_ = y - (1.640 + np.where(p[:, 0] > .02, .38, 1.35) * (p[:, 0] - .02)); hair = step(-.004, .012, line_) * step(.6, .9, on("head")) * (p[:, 0] < .30); p = p + nn * (hair * .017)[:, None]

# ---- the file: a line of JSON with what is where, then the numbers ----
low_, high_ = p.min(0), p.max(0); order = np.argsort(tri.min(1), kind="stable"); tri = tri[order]
data = b"".join((np.round((p - low_) / (high_ - low_) * 65535).astype("<u2").tobytes(), np.round(nn * 127).astype("i1").tobytes(), four.astype("u1").tobytes(), np.round(share * 255).astype("u1").tobytes(), np.round(np.clip(deep, 0, 1) * 255).astype("u1").tobytes(), what.astype("u1").tobytes(), np.round(how * 255).astype("u1").tobytes(), np.round(hair * 255).astype("u1").tobytes()))
data += b"\0" * (len(data) % 2) + tri.astype("<u2").tobytes()
head = json.dumps({"vertices": n, "triangles": len(tri), "low": [round(float(x), 5) for x in low_], "high": [round(float(x), 5) for x in high_], "bones": BONES, "muscles": MUSCLES, "joints": {k: [round(float(x), 4) for x in q] for k, q in joints.items()}, "from": "MakeHuman, CC0 1.0"}, separators=(",", ":")).encode(); head += b" " * (-(len(head) + 4) % 4)
OUT.write_bytes(struct.pack("<I", len(head)) + head + data); print(n, "vertices", len(tri), "triangles", OUT.stat().st_size // 1000, "KB", "deep", np.percentile(deep, [5, 50, 95]).round(2), np.bincount(what))
