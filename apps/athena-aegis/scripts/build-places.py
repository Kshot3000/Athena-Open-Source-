#!/usr/bin/env python3
"""Make the captured places in ui/vendor/places (Real places view).

Each source is a published 3D Gaussian splat with the camera poses it was
made from. This stands it upright, puts what was photographed at the middle,
drops what was barely seen, and writes a small .spz file plus the path the
photographer took. Needs numpy.

  python3 scripts/build-places.py SOURCES OUT

SOURCES holds <name>.splat and <name>-images.bin (the COLMAP images.bin) from
https://huggingface.co/datasets/loopce/gaussiansplats (CC BY 4.0).
"""
import gzip
import json
import struct
import sys
from pathlib import Path

import numpy as np

KEEP = {"garden": ("beetle", 600_000), "woods": ("tree", 560_000), "leaves": ("rock", 560_000)}
STOPS = 48  # points kept along the photographer's path


def turn(q):
    w, x, y, z = np.moveaxis(q / np.linalg.norm(q, axis=-1, keepdims=True), -1, 0)
    return np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 2 * (x * y + z * w), 1 - 2 * (x * x + z * z),
                     2 * (y * z - x * w), 2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)], -1).reshape(*q.shape[:-1], 3, 3)


def cameras(path):
    data, at, found = path.read_bytes(), 8, []
    for _ in range(struct.unpack_from("<Q", data)[0]):
        numbers = struct.unpack_from("<I7dI", data, at)
        at += 64
        end = data.index(b"\0", at)
        name = data[at:end].decode()
        at = end + 1
        at += 8 + 24 * struct.unpack_from("<Q", data, at)[0]
        found.append((name, numbers[1:5], numbers[5:8]))
    found.sort()
    to_camera = turn(np.array([q for _, q, _ in found]))
    return -np.einsum("nji,nj->ni", to_camera, np.array([t for _, _, t in found])), to_camera


def facing(axis):
    """The turn that stands `axis` up as +y."""
    y = axis / np.linalg.norm(axis)
    x = np.cross(y, [0, 0, 1] if abs(y[2]) < 0.9 else [1, 0, 0])
    x /= np.linalg.norm(x)
    return np.stack([x, y, np.cross(x, y)])


def to_quaternion(m):
    k = np.trace(m)
    if k > 0:
        s = np.sqrt(k + 1) * 2
        return np.array([s / 4, (m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s])
    i = int(np.argmax(np.diag(m)))
    j, n = (i + 1) % 3, (i + 2) % 3
    s = np.sqrt(1 + m[i, i] - m[j, j] - m[n, n]) * 2
    q = np.zeros(4)
    q[0], q[1 + i], q[1 + j], q[1 + n] = (m[n, j] - m[j, n]) / s, s / 4, (m[j, i] + m[i, j]) / s, (m[n, i] + m[i, n]) / s
    return q


def times(a, b):
    w, x, y, z = a
    W, X, Y, Z = np.moveaxis(b, -1, 0)
    return np.stack([w * W - x * X - y * Y - z * Z, w * X + x * W + y * Z - z * Y, w * Y - x * Z + y * W + z * X, w * Z + x * Y - y * X + z * W], -1)


def build(source, name, count):
    raw = np.fromfile(source / f"{name}.splat", np.uint8).reshape(-1, 32)
    floats = raw[:, :24].copy().view("<f4")
    place, size, colour = floats[:, :3].astype(float), floats[:, 3:6].astype(float), raw[:, 24:28]
    spin = (raw[:, 28:32].astype(float) - 128) / 128  # w x y z
    eyes, to_camera = cameras(source / f"{name}-images.bin")
    # Up is where the photographer's phone said up was. The middle is the point all the pictures look at.
    stand = facing(-to_camera[:, 1].mean(0))
    look = to_camera[:, 2]
    away = np.eye(3) - look[:, :, None] * look[:, None, :]
    middle = np.linalg.solve(away.sum(0), np.einsum("nij,nj->i", away, eyes))
    reach = np.median(np.linalg.norm(eyes - middle, axis=1))
    scale = 3 / reach  # the photographer stood 3 units away
    move = lambda p: (p - middle) @ stand.T * scale
    place, eyes = move(place), move(eyes)
    size *= scale
    spin = times(to_quaternion(stand), spin)
    # How much of the pictures each splat fills, seen from the nearest camera.
    near = np.full(len(place), np.inf)
    for eye in eyes[:: max(1, len(eyes) // 40)]:
        near = np.minimum(near, ((place - eye) ** 2).sum(1))
    wide = np.sort(size, 1)
    seen = colour[:, 3] / 255 * wide[:, 2] * wide[:, 1] / np.maximum(near, 0.05)
    good = np.flatnonzero((np.abs(place) < 120).all(1) & (colour[:, 3] > 6))
    keep = np.sort(good[np.argsort(-seen[good])[:count]])
    place, size, colour, spin = place[keep], size[keep], colour[keep], spin[keep]
    # The ground: what lies lowest close by.
    close = (np.hypot(place[:, 0], place[:, 2]) < 2.5) & (colour[:, 3] > 200)
    ground = float(np.percentile(place[close, 1], 8))
    # What is left is spread a touch wider, to close the gaps.
    size *= min(1.25, (len(good) / len(keep)) ** 0.16)
    spin /= np.linalg.norm(spin, axis=1, keepdims=True)
    spin *= np.where(spin[:, :1] < 0, -1, 1)
    # Neighbours together compress better.
    cell = np.floor((place + 128) * 4).astype(np.int64)
    order = np.lexsort((cell[:, 0], cell[:, 1], cell[:, 2]))
    place, size, colour, spin = place[order], size[order], colour[order], spin[order]
    fixed = np.round(place * 4096).astype("<i4").view(np.uint8).reshape(-1, 3, 4)[:, :, :3]
    base = ((colour[:, :3] / 255 - 0.5) / 0.28209479 * 0.15 + 0.5) * 255
    parts = [fixed, colour[:, 3], base, (np.log(np.maximum(size, 1e-6)) + 10) * 16, spin[:, 1:] * 127.5 + 127.5]
    body = struct.pack("<IIIBBBB", 0x5053474E, 2, len(place), 0, 12, 0, 0) + b"".join(np.clip(np.round(p), 0, 255).astype(np.uint8).tobytes() for p in parts)
    return gzip.compress(body, 9, mtime=0), eyes, ground


def main():
    source, out = Path(sys.argv[1]), Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)
    paths = {}
    for name, (original, count) in KEEP.items():
        packed, eyes, ground = build(source, original, count)
        (out / f"{name}.spz").write_bytes(packed)
        # A smooth walk: average the shaky steps, then keep a few points.
        wide = max(3, len(eyes) // 30)
        smooth = np.stack([np.convolve(np.pad(eyes[:, k], wide, "edge"), np.ones(2 * wide + 1) / (2 * wide + 1), "valid") for k in range(3)], 1)
        paths[name] = {"ground": round(ground, 3), "photos": len(eyes), "path": np.round(smooth[np.linspace(0, len(smooth) - 1, STOPS).astype(int)], 3).tolist()}
        print(name, len(packed) / 1e6, "MB", "eye height", round(float(np.median(eyes[:, 1])), 2), "ground", round(ground, 2))
    (out / "paths.json").write_text(json.dumps(paths, separators=(",", ":")) + "\n")


main()
