"""ROOM-3D-1: a small picture of each thing the Room planner can put in a room, made from the very parts its 3D view is built of.

    node -e 'import("./ui/roomplan-scene.mjs").then(async s => { const { THINGS } = await import("./ui/roomplan-logic.mjs"); console.log(JSON.stringify(Object.fromEntries(Object.entries(THINGS).map(([kind, one]) => [kind, s.partsIn({ ...one, kind })])))); })' > parts.json
    python release/abilities/furniture.py parts.json <folder> [name...]     then: python release/abilities/furniture.py --pack <folder> ui/assets/furniture

A thing that changes in `partsIn` needs its picture made again.
"""
import json, math, sys, time
from pathlib import Path


def pack(source, home):
    """All on one sheet of 192 x 144, equally heavy to the eye, standing on one line."""
    from PIL import Image
    Path(home).mkdir(exist_ok=True)
    for file in sorted(Path(source).glob("*.png")):
        im = Image.open(file).convert("RGBA"); k = min(128 / (im.width * im.height) ** .5, 188 / im.width, 140 / im.height); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
        sheet = Image.new("RGBA", (192, 144)); sheet.paste(im, ((192 - im.width) // 2, 142 - im.height)); to = Path(home, f"{file.stem}.webp"); sheet.save(to, "WEBP", quality=84, alpha_quality=80, method=6); print(to.name, to.stat().st_size, "B")


if "--pack" in sys.argv: pack(*sys.argv[2:4]); sys.exit()
import kit
from kit import *   # noqa: F403
from kit import _put, _made, _principled, rgb
WOODS = {"#b98552", "#7b5136", "#553c2c"}


def stuff(color, more, long=0):
    """The color of a part, with the grain of wood or the weave of cloth where it has one."""
    color = {"#14171c": "#2c3440", "#3b2a20": "#553c2c"}.get(color, color)   # black would be gone on a dark button
    rough, metal, glow = more.get("rough", .7), more.get("metal", 0), more.get("glow", 0)
    if more.get("glass"): return _principled("pane", Base_Color=rgb("#cfeaff"), Transmission_Weight=1, Roughness=.02, IOR=1.1, Emission_Color=rgb("#7fb9d6"), Emission_Strength=.12)[0]
    if more.get("screen"): return _principled("screen", Base_Color=rgb("#0b1526"), Roughness=.12, Coat_Weight=1, Emission_Color=rgb("#2f7fd6"), Emission_Strength=.55)[0]
    m, t, b = _principled("part", Base_Color=rgb(color), Roughness=max(.14, rough * (.9 if rough > .6 else 1)), Metallic=metal, Coat_Weight=.35 if rough < .6 else 0, Coat_Roughness=.1, Emission_Color=rgb("#ffcf8a" if glow else color), Emission_Strength=1.5 if glow else .05)
    if color in WOODS:
        co = t.nodes.new("ShaderNodeTexCoord"); mp = t.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = ((1.6, 5, 15), (5, 1.6, 15), (15, 5, 1.6))[long]; n = t.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 2.2; n.inputs["Detail"].default_value = 6; ramp = t.nodes.new("ShaderNodeValToRGB"); e = ramp.color_ramp.elements; c = rgb(color)
        e[0].position, e[0].color = .32, (*[v * .62 for v in c[:3]], 1); e[1].position, e[1].color = .68, (*[min(1, v * 1.3) for v in c[:3]], 1)
        t.links.new(co.outputs["Object"], mp.inputs[0]); t.links.new(mp.outputs[0], n.inputs["Vector"]); t.links.new(n.outputs[0], ramp.inputs[0]); t.links.new(ramp.outputs[0], b.inputs["Base Color"]); b.inputs["Roughness"].default_value = .38; b.inputs["Coat Weight"].default_value = .3
    elif rough >= .9 and not glow: b.inputs["Sheen Weight"].default_value = .35; b.inputs["Sheen Roughness"].default_value = .5
    return m


def build(parts, name):
    """Meters become units, so that the longest way across is always about the same."""
    big = max(max(abs(p[1]) + p[4] / 2 for p in parts) * 2, max(abs(p[3]) + p[6] / 2 for p in parts) * 2 * .9, max(p[2] + p[5] for p in parts) * 1.05); k = 2.3 / big; out = []
    for nr, (kind, x, y, z, w, h, d, color, *rest) in enumerate(parts):
        # Two sides in one place come out black, so each part is a hair smaller than the one before.
        hair = .0012 * (nr % 9) / k; w, h, d = (v - hair if v > .05 else v for v in (w, h, d))
        more = (rest[0] if rest else None) or {}; m = stuff(color, more, 2 if h > max(w, d) else 1 if d > w else 0); at = (x * k, -z * k, y * k); turn = (math.degrees(more.get("lean", 0)), 0, math.degrees(more.get("turn", 0))); w, h, d = (max(v * k, .004) for v in (w, h, d))
        if kind in ("box",):
            r = min(max(more.get("round", 0) * k, .006), w / 2.1, h / 2.1, d / 2.1); o = box((w, d, h), m, (at[0], at[1], at[2] + h / 2), turn, bevel=r)
        elif kind in ("rod", "pot"): o = _made(bpy.ops.mesh.primitive_cone_add, vertices=64, radius1=.36 if kind == "pot" else .5, radius2=.5, depth=1); _put(o, m, (at[0], at[1], at[2] + h / 2), turn); o.scale = (w, d, h)
        elif kind == "disc": o = _made(bpy.ops.mesh.primitive_cylinder_add, vertices=64, radius=.5, depth=1); _put(o, m, (at[0], at[1], at[2] + h / 2), (90, 0, 0)); o.scale = (w, h, d)
        else:   # a ball, or a leaf that leans out from its foot
            o = _made(bpy.ops.mesh.primitive_uv_sphere_add, segments=48, ring_count=24, radius=.5)
            if more.get("cut"):   # a bowl is the lower half of a ball
                import bmesh
                b = bmesh.new(); b.from_mesh(o.data); bmesh.ops.bisect_plane(b, geom=[*b.verts, *b.edges, *b.faces], plane_co=(0, 0, 0), plane_no=(0, 0, 1), clear_outer=True); b.to_mesh(o.data); b.free()
            o.data.transform(Matrix.Diagonal((w, .018 * k if kind == "leaf" else d, h, 1))); o.data.transform(Matrix.Translation((0, 0, h / 2))); _put(o, m, at, turn)
        out.append(o)
    return out


def main(parts, folder, *names):
    every = json.loads(Path(parts).read_text()); kit.CLEAR = True
    for name in names or every:
        t = time.time(); stage(eye=(4.6, -7.4, 4.5), look=(0, 0, .8), lens=62, blur=0); things = build(every[name], name); bpy.context.view_layer.update()
        # Everything fills the picture alike: the camera looks at the middle of the thing.
        spots = [o.matrix_world @ Vector(c) for o in things for c in o.bound_box]; mid = sum(spots, Vector()) / len(spots); low, high = (Vector([f(s[i] for s in spots) for i in range(3)]) for f in (min, max)); mid = (low + high) / 2; eye = mid + Vector((4.6, -7.4, 3.9)) * .92; cam = kit.S.camera; cam.location = eye; cam.rotation_euler = (mid - eye).to_track_quat("-Z", "Y").to_euler()
        for lamp in [o for o in kit.S.objects if o.type == "LIGHT"]:
            lamp.location = Vector(lamp.location) + mid - Vector((0, 0, .9))
            if lamp.data.energy == 520: lamp.data.energy = 210; lamp.data.color = (.62, .82, 1)
        shoot(Path(folder).resolve() / f"{name}.png", 420, 64, tall=1); print(f"{name} {time.time() - t:.0f}s", flush=True)


if __name__ == "__main__": main(*sys.argv[1:])
