"""Sculpt Athena's head for ui/athena-head.mjs.

Reads the MakeHuman base mesh and shape targets (CC0 1.0, "assets" in
github.com/makehumancommunity/makehuman) and writes one small binary: a young
woman's head and neck with a classical straight nose, her eyes apart from it,
and the few expressions she uses.

    python release/derive_athena_head.py <makehuman checkout>/makehuman/data ui/assets/goddess/athena-head.bin

File: "ATHD", u32 vertices, u32 triangles, u32 vertices that are not skin, u32
expressions, then f32 centre[3], f32 reach, f32 expression reach; i16
place[3] and a pad per vertex; i8 normal[3] and i8 part (0 to 60 skin, the more the redder her
lips, 80 inside her mouth, 100 eye, 120 lash) per
vertex; per expression i8 move[3]+pad and i8 turn[3]+pad per vertex; u16
triangles.
"""
import struct
import sys
from pathlib import Path

import numpy as np

UNIT = "expression/units/caucasian/"
SHAPE = {
    "macrodetails/caucasian-female-young": 1,
    "macrodetails/universal-female-young-averagemuscle-averageweight": 1,
    "head/head-oval": .7, "head/head-fat-decr": .35, "head/head-scale-horiz-decr": .35, "head/head-age-decr": .15,
    "nose/nose-greek-incr": .45, "nose/nose-scale-horiz-decr": .6, "nose/nose-point-width-decr": .4, "nose/nose-nostrils-width-decr": .3,
    "cheek/l-cheek-bones-incr": .45, "cheek/r-cheek-bones-incr": .45, "cheek/l-cheek-volume-decr": .2, "cheek/r-cheek-volume-decr": .2,
    "mouth/mouth-upperlip-volume-incr": .1, "mouth/mouth-lowerlip-volume-incr": .15, "mouth/mouth-cupidsbow-incr": .5, "mouth/mouth-scale-horiz-incr": .15,
    "eyes/l-eye-scale-incr": 1, "eyes/r-eye-scale-incr": 1, UNIT + "eye-left-slit": .22, UNIT + "eye-right-slit": .22, "chin/chin-width-decr": .55, "chin/chin-jaw-drop-decr": .2,
    "neck/neck-scale-vert-incr": .5, "neck/neck-scale-horiz-decr": .25,
}
EXPRESSIONS = [
    ("lids", {"eye-left-closure": 1, "eye-right-closure": 1}),
    ("open", {"mouth-open": .8}),
    ("wide", {"mouth-retraction": .8, "mouth-part-later": .5}),
    ("round", {"mouth-pursing": .8, "mouth-protusion": .4}),
    ("smile", {"mouth-corner-puller": 1, "eye-left-slit": .22, "eye-right-slit": .22}),
    ("lift", {"eyebrows-left-up": .8, "eyebrows-right-up": .8, "eye-left-opened-up": .45, "eye-right-opened-up": .45}),
    ("frown", {"eyebrows-left-down": .9, "eyebrows-right-down": .9, "eye-left-slit": .3, "eye-right-slit": .3}),
    ("care", {"eyebrows-left-inner-up": 1, "eyebrows-right-inner-up": 1}),
]
LOW = 5.25   # everything above this height, in MakeHuman's decimetres


def read_mesh(path):
    spots, faces, group = [], {}, ""
    for line in path.read_text().splitlines():
        part = line.split()
        if not part:
            continue
        if part[0] == "v":
            spots.append([float(value) for value in part[1:4]])
        elif part[0] == "g":
            group = part[1]
        elif part[0] == "f":
            faces.setdefault(group, []).append([int(corner.split("/")[0]) - 1 for corner in part[1:5]])
    return np.array(spots), faces


def read_target(root, name, count):
    move = np.zeros((count, 3))
    for line in (root / "targets" / f"{name}.target").read_text().splitlines():
        if line and not line.startswith("#"):
            at, *values = line.split()
            move[int(at)] = [float(value) for value in values]
    return move


def smooth(faces, count):
    """One Catmull-Clark step as a matrix-free function, and the finer faces."""
    quads = np.array(faces)
    edges, sides, owners = {}, [], []
    for face, quad in enumerate(quads):
        row = []
        for a, b in zip(quad, np.roll(quad, -1)):
            key = (min(a, b), max(a, b))
            at = edges.setdefault(key, len(edges))
            if at == len(owners):
                owners.append([])
            owners[at].append(face)
            row.append(at)
        sides.append(row)
    pairs, rim = np.array(list(edges)), np.array([len(owner) == 1 for owner in owners])
    first = np.array([owner[0] for owner in owners])
    second = np.array([owner[-1] for owner in owners])
    valence = np.bincount(pairs.ravel(), minlength=count).astype(float)
    on_rim = np.zeros(count, bool)
    on_rim[pairs[rim].ravel()] = True

    def refine(spots):
        middle = spots[quads].mean(1)
        halves = spots[pairs].mean(1)
        joined = np.where(rim[:, None], halves, (halves + (middle[first] + middle[second]) / 2) / 2)
        around, along = np.zeros((count, 3)), np.zeros((count, 3))
        for corner in range(4):
            np.add.at(around, quads[:, corner], middle)
        seen = np.maximum(np.bincount(quads.ravel(), minlength=count), 1)[:, None]
        for end in range(2):
            np.add.at(along, pairs[:, end], halves)
        n = np.maximum(valence, 1)[:, None]
        moved = (around / seen + 2 * along / n + (n - 3) * spots) / n
        edge_sum, edge_seen = np.zeros((count, 3)), np.zeros(count)
        for end in range(2):
            np.add.at(edge_sum, pairs[rim][:, end], halves[rim])
            np.add.at(edge_seen, pairs[rim][:, end], 1)
        on_edge = (edge_sum / np.maximum(edge_seen, 1)[:, None] + spots) / 2
        return np.concatenate([np.where(on_rim[:, None], on_edge, moved), joined, middle])

    sides = np.array(sides)
    fine = []
    for face, quad in enumerate(quads):
        for corner in range(4):
            fine.append([quad[corner], count + sides[face][corner], count + len(pairs) + face, count + sides[face][corner - 1]])
    return refine, np.array(fine)


def normals(spots, quads):
    cross = np.cross(spots[quads[:, 2]] - spots[quads[:, 0]], spots[quads[:, 3]] - spots[quads[:, 1]])
    total = np.zeros_like(spots)
    for corner in range(4):
        np.add.at(total, quads[:, corner], cross)
    return total / np.maximum(np.linalg.norm(total, axis=1, keepdims=True), 1e-9)


def main(data, out):
    root = Path(data)
    spots, groups = read_mesh(root / "3dobjs" / "base.obj")
    count = len(spots)
    for name, share in SHAPE.items():
        spots = spots + share * read_target(root, name, count)
    moves = [sum(share * read_target(root, UNIT + name, count) for name, share in units.items()) for _, units in EXPRESSIONS]
    skin = [quad for quad in groups["body"] if spots[quad][:, 1].min() > LOW and abs(spots[quad][:, 0]).max() < 1.6]
    eyes = groups["helper-l-eye"] + groups["helper-r-eye"]
    lashes = [quad for name in groups if "eyelashes" in name for quad in groups[name]]
    fuller = sum(np.linalg.norm(read_target(root, f"mouth/mouth-{lip}lip-volume-incr", count), axis=1) for lip in ("upper", "lower"))
    lips = np.repeat((fuller / fuller.max())[:, None], 3, 1)
    parts, reds = [], []
    for faces in (skin, eyes, lashes):
        used = np.unique(np.array(faces))
        near = np.full(count, -1)
        near[used] = np.arange(len(used))
        refine, fine = smooth(near[np.array(faces)], len(used))
        parts.append((refine(spots[used]), [refine(spots[used] + move[used]) - refine(spots[used]) for move in moves], fine))
        reds.append(refine(lips[used])[:, 0])
    skin_count, eye_count = len(parts[0][0]), sum(len(part[0]) for part in parts[1:])
    starts = np.cumsum([0] + [len(part[0]) for part in parts])
    place = np.concatenate([part[0] for part in parts])
    quads = np.concatenate([part[2] + start for part, start in zip(parts, starts)])
    shifts = [np.concatenate([part[1][k] for part in parts]) for k in range(len(moves))]
    facing = normals(place, quads)
    centre, reach = (place.max(0) + place.min(0)) / 2, float(np.abs(place - (place.max(0) + place.min(0)) / 2).max())
    far = float(max(np.abs(shift).max() for shift in shifts))
    small = lambda values, wide: np.clip(np.round(values * wide), -wide, wide)
    pad = lambda values, kind, last=0: np.concatenate([values, np.full((len(values), 1), last) if np.isscalar(last) else last[:, None]], 1).astype(kind).tobytes()
    # Skin with other skin right in front of it is the inside of her mouth.
    outer = place[:skin_count]
    within = np.zeros(skin_count, bool)
    for at in np.flatnonzero((np.abs(outer[:, 0]) < .31) & (np.abs(outer[:, 1] - 6.42) < .2) & (outer[:, 2] > .2)):
        within[at] = ((np.abs(outer[:, :2] - outer[at, :2]).max(1) < .03) & (outer[:, 2] > outer[at, 2] + .06)).any()
    red = np.where(within, 80, np.clip(reds[0] * 90, 0, 60).round())
    eye = np.concatenate([red, np.full(len(reds[1]), 100), np.full(len(reds[2]), 120)])
    triangles = np.concatenate([quads[:, [0, 1, 2]], quads[:, [0, 2, 3]]]).astype("<u2")
    body = b"ATHD" + struct.pack("<4I5f", len(place), len(triangles), eye_count, len(moves), *centre, reach, far)
    body += pad(small((place - centre) / reach, 32767), "<i2") + pad(small(facing, 127), "i1", eye)
    for shift in shifts:
        body += pad(small(shift / far, 127), "i1") + pad(small((normals(place + shift, quads) - facing) / 2, 127), "i1")
    Path(out).write_bytes(body + triangles.tobytes())
    print(len(place), "vertices", len(triangles), "triangles", len(body), "bytes; centre", centre.round(3), "reach", round(reach, 3), "far", round(far, 3))
    for side in ("l", "r"):
        print(side, "eye", spots[np.unique(np.array(groups[f"helper-{side}-eye"]))].mean(0).round(3))


if __name__ == "__main__":
    main(*sys.argv[1:])
