# BLENDER-1: builds one 3D scene in Blender from a list of parts.
#
# This is the only script Athena ever gives to Blender. What she writes is
# the list (checked by blender.rs), never code: nothing here runs, imports or
# opens anything that the list names. Blender runs as a program of its own:
#   blender --background --factory-startup --python scene.py -- plan.json out
# It leaves <out>.blend, <out>.glb and <out>.png, or <out>.webm for a film.
import json
import math
import sys

import bpy
import bmesh  # Only there once bpy is.
from mathutils import Euler, Vector

LOOKS = {  # sky, floor, key light, its color, fill light
    "studio": ((0.62, 0.68, 0.78), (0.72, 0.74, 0.78), 1.0, (1.0, 0.95, 0.88), 0.55),
    "night": ((0.012, 0.018, 0.045), (0.03, 0.04, 0.08), 0.55, (0.62, 0.75, 1.0), 0.10),
    "sunset": ((0.75, 0.36, 0.22), (0.55, 0.36, 0.30), 1.1, (1.0, 0.62, 0.34), 0.35),
    "dark": ((0.012, 0.012, 0.016), (0.035, 0.035, 0.042), 1.0, (1.0, 0.96, 0.9), 0.12),
}


def say(phase, step=0, steps=0):
    print(f"ATHENA {phase} {step} {steps}", flush=True)


def linear(color):
    """#rrggbb as Blender counts light."""
    parts = [int(color[i : i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in parts)


def shade(part, size):
    """The material of one part."""
    material = bpy.data.materials.new(part["shape"])
    material.use_nodes = True
    nodes, links = material.node_tree.nodes, material.node_tree.links
    face = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    color, finish = linear(part["color"]), part["finish"]
    material.diffuse_color = (*color, 1)

    def put(name, value):
        if name in face.inputs:
            face.inputs[name].default_value = value

    put("Base Color", (*color, 1))
    put("Roughness", {"glossy": 0.16, "metal": 0.2, "glass": 0.02, "wood": 0.42, "marble": 0.14}.get(finish, 0.62))
    if finish == "glossy":
        put("Coat Weight", 0.5)
    if finish == "metal":
        put("Metallic", 1.0)
    if finish == "glass":
        put("Transmission Weight", 1.0)
        put("IOR", 1.45)
    if finish == "glow":
        put("Emission Color", (*color, 1))
        put("Emission Strength", 6.0)
    if finish in ("wood", "marble"):
        where, ramp = nodes.new("ShaderNodeTexCoord"), nodes.new("ShaderNodeValToRGB")
        scale = 1 / max(size, 0.01)
        if finish == "wood":
            grain = nodes.new("ShaderNodeTexWave")
            for name, value in {"Scale": 5 * scale, "Distortion": 3, "Detail": 6, "Detail Scale": 2.2, "Detail Roughness": 0.6}.items():
                grain.inputs[name].default_value = value
            dark, light = [c * 0.68 for c in color], [min(1, c * 1.15) for c in color]
            stops = (0.15, 0.85)
        else:
            grain = nodes.new("ShaderNodeTexNoise")
            for name, value in {"Scale": 3 * scale, "Detail": 9, "Distortion": 1.6}.items():
                grain.inputs[name].default_value = value
            dark, light = [c * 0.35 for c in color], color
            stops = (0.42, 0.54)
        for element, tone, at in zip(ramp.color_ramp.elements, (dark, light), stops):
            element.color, element.position = (*tone, 1), at
        links.new(where.outputs["Object"], grain.inputs["Vector"])
        links.new(grain.outputs[1 if finish == "wood" and len(grain.outputs) > 1 else 0], ramp.inputs[0])
        links.new(ramp.outputs[0], face.inputs["Base Color"])
    return material


def mesh(name, points, faces):
    data = bpy.data.meshes.new(name)
    data.from_pydata(points, [], faces)
    data.validate()
    data.update()
    return bpy.data.objects.new(name, data)


def turned(name, profile, around=96):
    """A shape as from a potter's wheel: [distance from the middle, height]."""
    points, faces = [], []
    for radius, height in profile:
        points += [(radius * math.cos(a * math.tau / around), radius * math.sin(a * math.tau / around), height) for a in range(around)]
    for row in range(len(profile) - 1):
        for a in range(around):
            b, low, high = (a + 1) % around, row * around, (row + 1) * around
            faces.append((low + a, low + b, high + b, high + a))
    if profile[0][0] > 1e-4:
        faces.append(tuple(reversed(range(around))))
    if profile[-1][0] > 1e-4:
        faces.append(tuple(range((len(profile) - 1) * around, len(profile) * around)))
    return mesh(name, points, faces)


def placed(thing):
    if thing.name not in bpy.context.collection.objects:
        bpy.context.collection.objects.link(thing)
    straight = bmesh.new()
    straight.from_mesh(thing.data)
    bmesh.ops.recalc_face_normals(straight, faces=straight.faces)
    straight.to_mesh(thing.data)
    straight.free()
    return thing


def shape(part):
    """The bare form, standing on the ground with its middle at zero."""
    name, kind, (w, d, h) = part["name"], part["shape"], part["size"]
    if kind == "text":
        letters = bpy.data.curves.new(name, "FONT")
        letters.body, letters.align_x = part["text"], "CENTER"
        letters.extrude, letters.bevel_depth, letters.bevel_resolution = 0.14, 0.022, 3
        thing = bpy.data.objects.new(name, letters)
        bpy.context.collection.objects.link(thing)
        bpy.context.view_layer.update()
        wide, high = max(thing.dimensions.x, 1e-3), max(thing.dimensions.y, 1e-3)
        fit = min(w / wide, h / high)
        # A real mesh, so the file opens the same everywhere.
        solid = bpy.data.meshes.new_from_object(thing.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        bpy.data.objects.remove(thing)
        thing = bpy.data.objects.new(name, solid)
        for v in solid.vertices:
            x, y, z = v.co
            v.co = (x * fit, -z * fit, y * fit)
        low = min(v.co.z for v in solid.vertices)
        for v in solid.vertices:
            v.co.z -= low
        bpy.context.collection.objects.link(thing)
        return thing
    if kind == "outline":
        # A flat outline with a thickness: hearts, stars, sails, roofs.
        n, points = len(part["points"]), [(x, y, z) for y in (-d / 2, d / 2) for x, z in part["points"]]
        sides = [((i + 1) % n, i, n + i, n + (i + 1) % n) for i in range(n)]
        thing = mesh(name, points, [tuple(range(n)), tuple(reversed(range(n, 2 * n)))] + sides)
        return placed(thing)
    if kind == "tube":
        line = bpy.data.curves.new(name, "CURVE")
        line.dimensions, line.bevel_depth, line.bevel_resolution, line.use_fill_caps = "3D", part["thick"] / 2, 8, True
        run = line.splines.new("NURBS")
        run.points.add(len(part["path"]) - 1)
        for point, at in zip(run.points, part["path"]):
            point.co = (*at, 1)
        run.use_endpoint_u, run.order_u, run.resolution_u = True, min(4, len(part["path"])), 16
        thing = bpy.data.objects.new(name, line)
        bpy.context.collection.objects.link(thing)
        bpy.context.view_layer.update()
        solid = bpy.data.meshes.new_from_object(thing.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        bpy.data.objects.remove(thing)
        thing = bpy.data.objects.new(name, solid)
    elif kind == "turned":
        thing = turned(name, part["profile"])
    elif kind == "ball":
        rows = 48
        thing = turned(name, [(math.sin(i * math.pi / rows) / 2, 0.5 - math.cos(i * math.pi / rows) / 2) for i in range(rows + 1)])
    elif kind == "capsule":
        # Round ends of the true width, a straight middle.
        r, tall = min(w, d) / 2, max(h, min(w, d))
        ends = [(r * math.sin(i * math.pi / 32), r - r * math.cos(i * math.pi / 32)) for i in range(17)]
        thing = turned(name, [(a / (2 * r), b / tall) for a, b in ends + [(a, tall - b) for a, b in reversed(ends)]])
    elif kind == "ring":
        # A doughnut lying flat; its height is the thickness of the ring.
        around, tube, points, faces = 96, 32, [], []
        thick = min(h, min(w, d) * 0.48) / 2
        for i in range(around):
            for j in range(tube):
                a, b = i * math.tau / around, j * math.tau / tube
                out = 1 + thick * (math.cos(b) - 1) / (max(w, d) / 2)
                points.append((out * math.cos(a) / 2, out * math.sin(a) / 2, 0.5 + math.sin(b) / 2))
                faces.append((i * tube + j, (i + 1) % around * tube + j, (i + 1) % around * tube + (j + 1) % tube, i * tube + (j + 1) % tube))
        thing, h = mesh(name, points, faces), thick * 2
    elif kind in ("cylinder", "cone"):
        thing = turned(name, [(0.5, 0), (0.5 if kind == "cylinder" else 0, 1)])
    elif kind == "gem":
        thing = turned(name, [(0, 0), (0.5, 0.66), (0.5, 0.7), (0.3, 1)], 8)
    elif kind == "disc":  # A planet's flat ring.
        thing = turned(name, [(0.31, 0), (0.5, 0), (0.5, 1), (0.31, 1), (0.31, 0)])
    elif kind == "boat":
        # A hull: pointed in front, narrow below, open above.
        rows, along = [(0.0, 0.5), (0.35, 0.8), (1.0, 1.0), (1.0, 0.86), (0.45, 0.62)], 32
        ring = [(math.cos(a * math.tau / along), math.sin(a * math.tau / along)) for a in range(along)]
        points = [((0.5 * c * wide - (0.06 if c < 0 else 0) * c), 0.5 * s * wide * (1 - 0.55 * max(0, c) ** 2), up + 0.28 * max(0, c) ** 3 * up) for up, wide in rows for c, s in ring]
        faces = [(r * along + a, r * along + (a + 1) % along, (r + 1) * along + (a + 1) % along, (r + 1) * along + a) for r in range(len(rows) - 1) for a in range(along)]
        thing = mesh(name, points, faces + [tuple(range(along)), tuple(range((len(rows) - 1) * along, len(rows) * along))])
    elif kind == "pyramid":
        thing = mesh(name, [(-0.5, -0.5, 0), (0.5, -0.5, 0), (0.5, 0.5, 0), (-0.5, 0.5, 0), (0, 0, 1)], [(3, 2, 1, 0), (0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)])
    else:
        thing = mesh(name, [(x, y, z) for z in (0, 1) for x, y in ((-0.5, -0.5), (0.5, -0.5), (0.5, 0.5), (-0.5, 0.5))], [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)])
    if kind not in ("tube", "turned"):
        for v in thing.data.vertices:
            v.co = (v.co.x * w, v.co.y * d, v.co.z * h)
    return placed(thing)


def finish(thing, part):
    """Soft edges and smooth curves, so nothing looks cut from paper."""
    kind, size = part["shape"], max(thing.dimensions)
    thing.data.materials.append(shade(part, size))
    if kind in ("box", "pyramid", "cylinder", "cone", "outline", "boat"):
        thin = min(v for v in thing.dimensions if v > 0)
        edge = thing.modifiers.new("Soft edges", "BEVEL")
        edge.width, edge.segments = thin * (0.24 if part["round"] else 0.035), 6 if part["round"] else 3
        edge.limit_method, edge.angle_limit, edge.harden_normals = "ANGLE", math.radians(35), True
    if part["rough"]:
        lumps = bpy.data.textures.new("Lumps", "CLOUDS")
        lumps.noise_scale = size * 0.22
        bump = thing.modifiers.new("Rough", "DISPLACE")
        bump.texture, bump.strength, bump.mid_level = lumps, size * 0.2, 0.5
    # Curves are smooth, real edges stay sharp.
    thing.data.polygons.foreach_set("use_smooth", [kind != "gem" and not part["rough"]] * len(thing.data.polygons))
    if kind != "gem":
        corners = bmesh.new()
        corners.from_mesh(thing.data)
        for edge in corners.edges:
            edge.smooth = len(edge.link_faces) == 2 and edge.calc_face_angle(0) < math.radians(35)
        corners.to_mesh(thing.data)
        corners.free()


def key(thing, what, frames):
    """`frames` is a list of (frame, value). Even speed, for loops without a jump."""
    for frame, value in frames:
        setattr(thing, what, value)
        thing.keyframe_insert(data_path=what, frame=frame)


def move(thing, how, frames, size):
    at, turn = thing.location.copy(), thing.rotation_euler.copy()
    steps = range(0, frames + 1, 2)
    if how == "spin":
        key(thing, "rotation_euler", [(1 + f, Euler((turn.x, turn.y, turn.z + math.tau * f / frames))) for f in steps])
    if how == "bounce":
        key(thing, "location", [(1 + f, at + Vector((0, 0, abs(math.sin(math.tau * f / frames * 1.5)) * size * 0.6))) for f in steps])
    if how == "float":
        key(thing, "location", [(1 + f, at + Vector((0, 0, (1 + math.sin(math.tau * f / frames)) * size * 0.09))) for f in steps])
    if how == "swing":
        key(thing, "rotation_euler", [(1 + f, Euler((turn.x, turn.y + math.radians(16) * math.sin(math.tau * f / frames * 2), turn.z))) for f in steps])


def bounds(things):
    corners = [thing.matrix_world @ Vector(c) for thing in things for c in thing.bound_box]
    low = Vector(min(c[i] for c in corners) for i in range(3))
    high = Vector(max(c[i] for c in corners) for i in range(3))
    return low, high


def lamp(name, at, to, size, power, color):
    light = bpy.data.lights.new(name, "AREA")
    light.energy, light.color, light.shape, light.size = power, color, "DISK", size
    thing = bpy.data.objects.new(name, light)
    thing.location = at
    thing.rotation_euler = (to - at).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(thing)


def quickest(scene):
    """Graphics card if Blender can use one, else the processor."""
    try:
        chosen = bpy.context.preferences.addons["cycles"].preferences
        for kind in ("OPTIX", "CUDA", "HIP", "ONEAPI", "METAL"):
            try:
                chosen.compute_device_type = kind
                chosen.get_devices()
            except (TypeError, RuntimeError):
                continue
            cards = [device for device in chosen.devices if device.type == kind]
            if cards:
                for device in chosen.devices:
                    device.use = device.type == kind
                scene.cycles.device = "GPU"
                return True
    except (KeyError, AttributeError):
        pass
    return False


def main():
    plan_path, out = sys.argv[sys.argv.index("--") + 1 :][:2]
    with open(plan_path, encoding="utf-8") as file:
        plan = json.load(file)
    say("building")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    film, frames = plan["film"], plan["frames"]
    things, groups = [], []
    for group in plan["groups"]:
        hold = bpy.data.objects.new(group["name"], None)
        hold.empty_display_size = 0.05
        hold.location = group["at"]
        bpy.context.collection.objects.link(hold)
        own = []
        for part in group["parts"]:
            thing = shape({**part, "name": group["name"]})
            finish(thing, part)
            thing.location, thing.rotation_euler = part["at"], Euler([math.radians(a) for a in part["turn"]])
            thing.parent = hold
            own.append(thing)
        things += own
        groups.append((hold, group, own))
    bpy.context.view_layer.update()
    # Nothing sinks into the floor.
    low, high = bounds(things)
    lift = 0 if any(part["rough"] for group in plan["groups"] for part in group["parts"]) else low.z
    for hold, _, _ in groups:
        hold.location.z -= lift
    bpy.context.view_layer.update()
    low, high = bounds(things)
    low.z = max(low.z, 0)
    middle, reach = (low + high) / 2, max((high - low).length / 2, 0.05)

    sky, floor, strength, warm, fill = LOOKS[plan["look"]]
    if plan["ground"]:
        floor = linear(plan["ground"])
    world = bpy.data.worlds.new("Sky")
    scene.world = world
    world.use_nodes = True
    back = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
    back.inputs["Color"].default_value, back.inputs["Strength"].default_value = (*sky, 1), 0.5 if plan["look"] in ("studio", "sunset") else 1.0

    # One sheet that curves up behind, so there is no horizon.
    wide, up = reach * 60, reach * 60
    sheet = mesh("Floor", [(-wide, -wide, 0), (wide, -wide, 0), (wide, wide, 0), (-wide, wide, 0)], [(0, 1, 2, 3)])
    bpy.context.collection.objects.link(sheet)
    sheet.location = (middle.x, middle.y, -0.0005 * reach)
    paper = bpy.data.materials.new("Floor")
    paper.use_nodes = True
    face = next(n for n in paper.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    face.inputs["Base Color"].default_value, face.inputs["Roughness"].default_value = (*floor, 1), 0.3 if plan["look"] in ("dark", "night") else 0.55
    sheet.data.materials.append(paper)

    # The camera looks a little down and stands just far enough away.
    width, height = plan["width"], plan["height"]
    lens = bpy.data.cameras.new("Camera")
    camera = bpy.data.objects.new("Camera", lens)
    bpy.context.collection.objects.link(camera)
    scene.camera, lens.lens, lens.sensor_fit = camera, 60, "AUTO"
    scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = width, height, 100
    letters = all(part["shape"] == "text" for group in plan["groups"] for part in group["parts"])
    side, lift = math.radians(14 if letters else 32), math.radians(9 if letters else 20)
    toward = Vector((math.sin(side) * math.cos(lift), -math.cos(side) * math.cos(lift), math.sin(lift)))
    camera.rotation_euler = (-toward).to_track_quat("-Z", "Y").to_euler()
    turning = film and plan["motion"] == "turn"
    if turning:  # Everything it sweeps while it turns has to fit.
        around = max(math.hypot(x - middle.x, y - middle.y) for x in (low.x, high.x) for y in (low.y, high.y))
        seen = [Vector((middle.x + around * math.cos(a), middle.y + around * math.sin(a), z)) for a in [i * math.tau / 12 for i in range(12)] for z in (low.z, high.z)]
    else:
        seen = [thing.matrix_world @ Vector(c) for thing in things for c in thing.bound_box]
        if film:
            seen += [Vector((c.x, c.y, c.z + reach * 0.25)) for c in seen]
    flat = [c for corner in seen for c in corner]
    bpy.context.view_layer.update()
    at, _ = camera.camera_fit_coords(bpy.context.evaluated_depsgraph_get(), flat)
    camera.location = middle + (at - middle) * 1.0 + toward * (at - middle).length * 0.12
    lens.clip_end, lens.clip_start = reach * 400, reach * 0.01
    lens.dof.use_dof, lens.dof.aperture_fstop = False, 4

    r = reach
    lamp("Key", middle + Vector((-2.6, -2.4, 3.6)) * r, middle, 2.2 * r, 290 * strength * r * r, warm)
    lamp("Fill", middle + Vector((3.6, -2.2, 1.6)) * r, middle, 3.5 * r, 150 * fill * r * r, (0.85, 0.92, 1.0))
    # A broad soft light by the camera, for flat metal to shine back.
    lamp("Front", middle + (camera.location - middle) * 0.9 + Vector((-1.2, 0, 1.4)) * r, middle, 3 * r, (230 if plan["look"] == "dark" else 60) * r * r, (1.0, 0.97, 0.92))
    lamp("Rim", middle + Vector((1.6, 3.4, 2.8)) * r, middle, 1.6 * r, 260 * strength * r * r, (0.8, 0.9, 1.0) if plan["look"] != "sunset" else (1.0, 0.5, 0.3))

    scene.frame_start, scene.frame_end, scene.render.fps = 1, frames if film else 1, 24
    if film:
        for hold, group, own in groups:
            if group["move"]:
                a, b = bounds(own)
                move(hold, group["move"], frames, max(b - a))
        if turning:
            pivot = bpy.data.objects.new("Turntable", None)
            pivot.location = (middle.x, middle.y, 0)
            bpy.context.collection.objects.link(pivot)
            bpy.context.view_layer.update()
            for hold, _, _ in groups:
                hold.parent, hold.matrix_parent_inverse = pivot, pivot.matrix_world.inverted()
            key(pivot, "rotation_euler", [(1 + f, Euler((0, 0, math.tau * f / frames))) for f in range(0, frames + 1, 2)])
        scene.frame_set(1)

    scene.render.engine = "CYCLES"
    card = quickest(scene)
    scene.cycles.samples = plan["samples"] if card else max(16, plan["samples"] // 2)
    scene.cycles.use_adaptive_sampling, scene.cycles.adaptive_threshold = True, 0.03
    scene.cycles.use_denoising, scene.cycles.denoiser = True, "OPENIMAGEDENOISE"
    scene.cycles.max_bounces = 8
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    scene.render.use_persistent_data = True

    # The same scene as files that other programs open.
    bpy.ops.wm.save_as_mainfile(filepath=out + ".blend", compress=True)
    for thing in bpy.context.view_layer.objects:
        thing.select_set(thing.type in ("MESH", "EMPTY") and thing is not sheet)
    bpy.ops.export_scene.gltf(filepath=out + ".glb", export_format="GLB", use_selection=True, export_apply=True)

    total, drawn = frames if film else 1, [0]
    say("drawing", 0, total)
    if film:
        def told(*_):
            drawn[0] += 1
            say("drawing", drawn[0], total)
        bpy.app.handlers.render_post.append(told)
        if hasattr(scene.render.image_settings, "media_type"):  # Blender 5
            scene.render.image_settings.media_type = "VIDEO"
        scene.render.image_settings.file_format = "FFMPEG"
        scene.render.ffmpeg.format, scene.render.ffmpeg.codec = "WEBM", "WEBM"
        scene.render.ffmpeg.constant_rate_factor, scene.render.ffmpeg.gopsize = "HIGH", 24
        scene.render.use_file_extension, scene.render.filepath = False, out + ".webm"
        bpy.ops.render.render(animation=True)
    else:
        scene.render.image_settings.file_format = "PNG"
        scene.render.filepath = out + ".png"
        bpy.ops.render.render(write_still=True)
    say("done", total, total)


main()
