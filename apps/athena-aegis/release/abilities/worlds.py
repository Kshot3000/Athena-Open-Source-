#!/usr/bin/env python3
"""SKY-CARD-1: small round pictures of the Sun, the planets and the moons for her answers in the chat.

The maps the Solar system page wraps around its globes (ui/vendor/planets, ui/vendor/earth; makers and licences stand there)
are laid on a ball here, lit from the upper left, and kept small, so an answer never loads a whole map.
The Moon is lit from the front: the chat draws its dark part itself, as it is that day.

Usage: python3 release/abilities/worlds.py [folder]      needs numpy and Pillow
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image

UI = Path(__file__).resolve().parents[2] / "ui"
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else UI / "assets" / "worlds"
SIZE, FINE = 256, 3
# The longitude that looks at us, and how far the north pole leans toward us and to the right (degrees).
LOOK = {"sun": (0, 0, 0), "mercury": (40, 5, 0), "venus": (120, 5, 0), "earth": (-60, 18, 12), "moon": (0, 0, 0), "mars": (-70, 8, 14),
        "jupiter": (8, -14, 3), "io": (200, 0, 0), "europa": (30, 0, 0), "ganymede": (30, 0, 0), "callisto": (20, 0, 0),
        "saturn": (0, 20, 14), "uranus": (0, 10, 70), "neptune": (30, -10, 20), "pluto": (180, 20, 0)}
PALE = {"uranus": (0.5, (0.72, 0.87, 0.89)), "neptune": (0.45, (0.52, 0.70, 0.92))}
GAIN = {"callisto": 1.7, "ganymede": 1.35}
SUNLIGHT = np.array([-0.48, 0.5, 0.72]) / np.linalg.norm([-0.48, 0.5, 0.72])


def turned(x, y, z, lean, roll):
    """From what we see back to the world's own axes."""
    r, t = np.radians(roll), np.radians(lean)
    x, y = x * np.cos(r) - y * np.sin(r), x * np.sin(r) + y * np.cos(r)
    y, z = y * np.cos(t) + z * np.sin(t), -y * np.sin(t) + z * np.cos(t)
    return x, y, z


def colour(world, lon, lat):
    path = UI / "vendor" / "planets" / f"{world}.webp"
    sheet = np.asarray(Image.open(path).convert("RGB"), dtype=float) / 255
    high, wide = sheet.shape[:2]
    u, v = ((lon / 360 + 0.5) % 1) * wide - 0.5, np.clip((0.5 - lat / 180) * high - 0.5, 0, high - 1.001)
    a, b = np.floor(u).astype(int), np.floor(v).astype(int)
    fu, fv = (u - a)[..., None], (v - b)[..., None]
    at = lambda row, column: sheet[np.minimum(row, high - 1), column % wide]
    return (at(b, a) * (1 - fu) + at(b, a + 1) * fu) * (1 - fv) + (at(b + 1, a) * (1 - fu) + at(b + 1, a + 1) * fu) * fv


def ball(world, size, reach):
    """One picture, `reach` radii from its middle to its edge."""
    line = (np.arange(size) + 0.5) / size * 2 * reach - reach
    x, y = np.meshgrid(line, -line)
    r2 = x * x + y * y
    inside = r2 < 1
    z = np.sqrt(np.clip(1 - r2, 0, 1))
    turn, lean, roll = LOOK[world]
    a, b, c = turned(x, y, z, lean, roll)
    lon, lat = np.degrees(np.arctan2(a, c)) + turn, np.degrees(np.arcsin(np.clip(b, -1, 1)))
    if world == "sun":
        warm = np.stack([np.ones_like(z), 0.52 + 0.42 * z, 0.12 + 0.55 * z ** 2], -1)
        grain = colour(world, lon, lat).mean(-1, keepdims=True)
        rgb = np.clip(warm * (0.84 + 0.3 * grain), 0, 1)
    else:
        rgb = colour(world, lon, lat)
        if world in PALE:  # as the Solar system page softens them too: their real color is paler than these maps
            rgb = rgb * (1 - PALE[world][0]) + np.array(PALE[world][1]) * PALE[world][0]
        rgb = rgb * GAIN.get(world, 1)
        if world == "moon":
            light = 0.9 + 0.28 * z
        else:
            facing = x * SUNLIGHT[0] + y * SUNLIGHT[1] + z * SUNLIGHT[2]
            light = 0.07 + 1.3 * np.clip(facing * 1.08 + 0.06, 0, 1) ** 0.8
        rgb = np.clip(rgb * light[..., None], 0, 1)
        if world == "earth":
            rim = ((1 - z) ** 2.4 * np.clip(x * SUNLIGHT[0] + y * SUNLIGHT[1] + z * SUNLIGHT[2] + 0.35, 0, 1))[..., None]
            rgb = np.clip(rgb + rim * np.array([0.3, 0.55, 0.95]), 0, 1)
    alpha = inside.astype(float)
    if world == "saturn":
        rgb, alpha = ringed(x, y, rgb, alpha, lean, roll)
    return np.concatenate([rgb * alpha[..., None], alpha[..., None]], -1)


def ringed(x, y, rgb, alpha, lean, roll):
    r, t = np.radians(roll), np.radians(lean)
    across, up = x * np.cos(r) - y * np.sin(r), x * np.sin(r) + y * np.cos(r)
    away = np.hypot(across, up / np.sin(t))
    # C ring, B ring, the gap of Cassini, A ring with Encke's gap: where they really lie, in radii of Saturn.
    thick = np.select([(away > 1.24) & (away < 1.53), (away >= 1.53) & (away < 1.95), (away > 2.03) & (away < 2.27)], [0.28, 0.94, 0.72], 0.0)
    thick = np.where((away > 2.205) & (away < 2.22), 0.15, thick)
    tone = (0.86 + 0.1 * np.sin(away * 61) * np.sin(away * 23))[..., None] * np.array([0.93, 0.84, 0.68])
    ball_there = alpha > 0
    # The thin shadow of the rings on the ball.
    under = np.hypot(across, (up + 0.14) / np.sin(t))
    rgb = np.where((ball_there & (up < 0) & (under > 1.5) & (under < 2.1))[..., None], rgb * 0.55, rgb)
    front = thick * ~(ball_there & (up > 0))
    # The shadow of the ball falls on the far side of the rings, away from the light, with a soft edge.
    along = across - np.maximum(up, 0) * 0.9
    tone = np.where((up > 0)[..., None], tone * (1 - 0.8 * np.clip((1.0 - np.abs(along - 0.25)) / 0.12, 0, 1))[..., None], tone)
    whole = front + alpha * (1 - front)
    mixed = (tone * front[..., None] + rgb * (alpha * (1 - front))[..., None]) / np.maximum(whole, 1e-6)[..., None]
    return mixed, whole


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for world in LOOK:
        size = 384 if world == "saturn" else SIZE
        made = ball(world, size * FINE, 2.3 if world == "saturn" else 1.01)
        made = made.reshape(size, FINE, size, FINE, 4).mean((1, 3))
        made[..., :3] /= np.maximum(made[..., 3:], 1e-6)
        file = OUT / f"{world}.webp"
        Image.fromarray((np.clip(made, 0, 1) * 255 + 0.5).astype(np.uint8), "RGBA").save(file, quality=84, method=6)
        print(file.name, file.stat().st_size)


if __name__ == "__main__":
    main()
