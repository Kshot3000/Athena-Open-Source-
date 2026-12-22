"""Make the finer picture of Athena's head from her own launch painting.

    python release/derive_athena_face.py <real-esrgan-x4.onnx>

Needs numpy, Pillow and onnxruntime. The model is Real-ESRGAN x4 (BSD-3-Clause,
https://github.com/xinntao/Real-ESRGAN), exported to ONNX with free height and
width. It is a build tool: it is not shipped, only the picture it helps make.

Nothing is redrawn or smoothed. The owner turned down two faces that were
(2026-12-22) and chose the painting's own detail in one blue light. That light
is in ui/statue.mjs.

Out: ui/assets/goddess/athena-face.webp, 1280 x 1280. It covers the 320 x 320
dots of the painting from (360, 0): CORNER and SPAN in ui/statue.mjs.
"""
from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
import onnxruntime
from PIL import Image

ART = Path(__file__).resolve().parents[1] / "ui" / "assets" / "goddess"
HEAD = (360, 0, 680, 320)
BEHIND = (6, 20, 34, 255)
TILE, SPARE, TIMES = 128, 12, 4


def finer(picture: Image.Image, model: str) -> Image.Image:
    """Four times the dots, in overlapping tiles so that no seam shows."""
    session = onnxruntime.InferenceSession(model, providers=["CPUExecutionProvider"])
    name = session.get_inputs()[0].name
    dots = np.asarray(picture, np.float32) / 255
    height, width, _ = dots.shape
    wide = np.pad(dots, ((SPARE, TILE), (SPARE, TILE), (0, 0)), mode="reflect")
    out = np.zeros((height * TIMES, width * TIMES, 3), np.float32)
    step, edge = TILE - 2 * SPARE, SPARE * TIMES
    for y in range(0, height, step):
        for x in range(0, width, step):
            tile = wide[y:y + TILE, x:x + TILE].transpose(2, 0, 1)[None]
            made = session.run(None, {name: tile})[0][0].transpose(1, 2, 0)[edge:-edge, edge:-edge]
            place = out[y * TIMES:(y + step) * TIMES, x * TIMES:(x + step) * TIMES]
            place[:] = made[:place.shape[0], :place.shape[1]]
    return Image.fromarray((out.clip(0, 1) * 255).round().astype(np.uint8))


def main() -> None:
    painting = Image.open(ART / "athena-launch.webp").convert("RGBA")
    whole = Image.new("RGBA", painting.size, BEHIND)
    whole.alpha_composite(painting)
    head = finer(whole.convert("RGB").crop(HEAD), sys.argv[1])
    head.save(ART / "athena-face.webp", quality=90, method=6)


if __name__ == "__main__":
    main()
