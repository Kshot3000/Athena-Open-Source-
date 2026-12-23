"""Sculpt Athena's relief from her launch painting (ATHENA-PRESENCE-3D-1).

    python release/derive_athena_relief.py <depth-anything-v2-small.onnx>

Needs numpy, Pillow, scipy and onnxruntime. The depth model is Depth Anything
V2 Small (Apache-2.0), ONNX export:
https://huggingface.co/onnx-community/depth-anything-v2-small
It is a build tool: the model is not shipped, only the two pictures it helps
make. The painting itself is never changed.

Out: ui/assets/goddess/
  athena-depth.webp    how far forward each part stands (grey, 256 x 384);
                       part_athena_neck.py makes athena-relief.webp from it,
                       which is what the app ships
  athena-surface.webp  red, green: which way the surface faces;
                       blue: the painted threads and gold seams light runs in
"""
from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
import onnxruntime
from PIL import Image
from scipy import ndimage

ART = Path(__file__).resolve().parents[1] / "ui" / "assets" / "goddess"
RELIEF = 230.0  # back to front, in pixels of the 1536-pixel painting
BACKDROP = (24, 34, 46, 255)
# Closer looks give the face and the owl their detail: box, blur, strength.
CLOSE_UPS = (((230, 0, 800, 570), 26, 0.55), ((300, 0, 730, 430), 14, 0.55))


def look(model, picture, box, size):
    """The model's depth for one crop of the painting; larger is nearer."""
    crop = picture.crop(box)
    flat = Image.new("RGBA", crop.size, BACKDROP)
    flat.alpha_composite(crop)
    pixels = np.asarray(flat.convert("RGB").resize(size, Image.BICUBIC), np.float32) / 255
    pixels = (pixels - [0.485, 0.456, 0.406]) / [0.229, 0.224, 0.225]
    depth = model.run(None, {model.get_inputs()[0].name: pixels.transpose(2, 0, 1)[None].astype(np.float32)})[0][0]
    return np.asarray(Image.fromarray(depth).resize(crop.size, Image.BICUBIC))


def blur_inside(values, mask, sigma):
    weight = mask.astype(np.float32)
    return ndimage.gaussian_filter(values * weight, sigma) / np.maximum(ndimage.gaussian_filter(weight, sigma), 1e-4)


def main(model_path):
    picture = Image.open(ART / "athena-launch.webp").convert("RGBA")
    pixels = np.asarray(picture, np.float32) / 255
    height, width = pixels.shape[:2]
    pieces, _ = ndimage.label(pixels[..., 3] > 0.5)
    solid = pieces == 1 + int(np.argmax(np.bincount(pieces.ravel())[1:]))

    model = onnxruntime.InferenceSession(model_path)
    depth = look(model, picture, (0, 0, width, height), (700, 1050))
    # The model tilts the floor toward the viewer; stand her upright again.
    down = np.arange(height) / height
    rows = [(at, np.median(depth[y][solid[y]])) for y, at in enumerate(down) if solid[y].any()]
    depth = depth - np.polyval(np.polyfit(*zip(*rows), 1), down)[:, None] * 0.8

    for (left, top, right, bottom), sigma, gain in CLOSE_UPS:
        near = look(model, picture, (left, top, right, bottom), (770, 770))
        mask, base = solid[top:bottom, left:right], depth[top:bottom, left:right]
        across, along = np.arange(right - left), np.arange(bottom - top)
        # Blend in from the crop's edges; its top is the painting's own edge.
        share = np.clip(np.minimum(across, across[::-1]) / 70, 0, 1)[None] * np.clip(along[::-1] / 70, 0, 1)[:, None]
        smooth = blur_inside(base, mask, sigma)
        detail = (near - blur_inside(near, mask, sigma)) * gain
        depth[top:bottom, left:right] = base * (1 - share) + (smooth + detail + (base - smooth) * 0.35) * share

    # A body curves away at its outline.
    inward = ndimage.distance_transform_edt(solid)
    dome = lambda reach: np.sqrt(1 - (1 - np.clip(inward / reach, 0, 1)) ** 2)
    low, high = np.percentile(depth[solid], [1, 99.5])
    depth = (depth - low) / (high - low) * 0.72 + 0.28 * dome(70) + 0.10 * dome(16)
    # Carry the depth past the outline, so nothing tears there.
    nearest = ndimage.distance_transform_edt(inward <= 3, return_distances=False, return_indices=True)
    depth = ndimage.gaussian_filter(depth[tuple(nearest)], 1.2)
    low, high = depth[solid].min(), np.percentile(depth[solid], 99.9)
    depth = np.clip((depth - low) / (high - low), 0, 1)

    soft = ndimage.gaussian_filter(depth, 1.1) * RELIEF
    slope_x, slope_y = ndimage.sobel(soft, 1) / 8, ndimage.sobel(soft, 0) / 8
    facing = 1 / np.sqrt(1 + slope_x**2 + slope_y**2)

    painted = pixels[..., :3] * pixels[..., 3:]
    cyan = np.minimum(painted[..., 1], painted[..., 2]) - 0.35 * painted[..., 0]
    gold = painted[..., 0] - painted[..., 2]
    fine = lambda layer: np.clip(layer - ndimage.gaussian_filter(layer, 9), 0, 1)
    threads = np.clip(fine(cyan) * 3.2 + fine(gold) * 2.6, 0, 1) * solid

    surface = np.dstack([0.5 - slope_x * facing * 0.5, 0.5 + slope_y * facing * 0.5, threads])
    Image.fromarray((surface.clip(0, 1) * 255).round().astype("uint8")).save(ART / "athena-surface.webp", quality=90, method=6)
    grey = Image.fromarray((ndimage.gaussian_filter(depth, 2) * 255).round().astype("uint8"))
    grey.resize((256, 384), Image.BICUBIC).save(ART / "athena-depth.webp", lossless=True)


if __name__ == "__main__":
    main(sys.argv[1])
