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


# METEOR-CARD-1: what happens in the sky, beside her answer about it. Drawn here whole, no photo of a certain night.
SHOWS = ("meteors", "moon-total", "moon-partial", "sun-total", "sun-partial", "sun-annular")


def show(name, size):
    """A round window on the night, or an eclipsed Moon or Sun."""
    at = (np.arange(size) + 0.5) / size * 2.02 - 1.01
    x, y = np.meshgrid(at, -at)
    away, ink = np.hypot(x, y), np.zeros((size, size, 3))
    if name.startswith("moon"):
        made = ball("moon", size, 1.01)
        rgb, alpha = made[..., :3] / np.maximum(made[..., 3:], 1e-6), made[..., 3]
        # The shadow of the Earth is 2.6 times as wide as the Moon; what light bends round the Earth is red.
        depth = np.hypot(x + (1.7 if name == "moon-partial" else 0.6), y - (1.35 if name == "moon-partial" else 0.6))
        inside = np.clip((2.02 - depth) / 0.16, 0, 1)[..., None] if name == "moon-partial" else 1.0
        red = rgb ** 0.8 * np.array([1.0, 0.36, 0.17]) * (0.45 + 0.42 * np.clip(depth - 0.25, 0, 1.2))[..., None]
        rgb = rgb * (1 - inside) + red * inside * (0.62 if name == "moon-partial" else 1.12)
        return np.concatenate([np.clip(rgb, 0, 1) * alpha[..., None], alpha[..., None]], -1)
    if name.startswith("sun"):
        disc, turn = 0.56, np.arctan2(y, x)
        if name == "sun-total":
            rays = 0.62 + 0.2 * np.sin(turn * 2 + 0.5) + 0.12 * np.sin(turn * 7 + 1) + 0.1 * np.sin(turn * 17 + 2) + 0.06 * np.sin(turn * 41)
            glow = np.exp(-np.maximum(away - disc, 0) / (0.17 * rays)) * np.clip((1 - away) / 0.3, 0, 1)
            ink, alpha = np.array([0.93, 0.96, 1.0]) * np.ones_like(ink), glow
            rim = np.exp(-((away - disc) / 0.018) ** 2)[..., None]
            ink = ink * (1 - rim) + np.array([1.0, 0.72, 0.62]) * rim
            jewel = np.exp(-(np.hypot(x - disc * 0.74, y - disc * 0.68) / 0.085) ** 2)
            dark = np.clip((disc - away) / 0.012, 0, 1)
            ink = ink * (1 - dark[..., None]) + np.array([0.015, 0.03, 0.075]) * dark[..., None]
            ink, alpha = ink * (1 - jewel[..., None]) + jewel[..., None], np.maximum(np.maximum(alpha, dark), jewel)
            return np.concatenate([np.clip(ink, 0, 1) * alpha[..., None], alpha[..., None]], -1)
        made = ball("sun", size, 1.01)
        over = np.hypot(x - 0.62, y - 0.5) if name == "sun-partial" else away
        light = np.clip((over - (0.93 if name == "sun-partial" else 0.84)) / 0.02, 0, 1)[..., None]
        rgb = made[..., :3] * light + np.array([0.015, 0.03, 0.075]) * (1 - light) * made[..., 3:]
        return np.concatenate([rgb, made[..., 3:]], -1)
    rng = np.random.default_rng(7)
    up = np.clip((y + 1) / 2, 0, 1)[..., None]
    ink = np.array([0.20, 0.38, 0.72]) * (1 - up) ** 2.2 + np.array([0.02, 0.05, 0.16])
    band = np.exp(-((x * 0.8 + y * 0.55 - 0.1) / 0.24) ** 2) * (0.7 + 0.3 * np.sin(x * 9 + np.sin(y * 7) * 2))
    ink = ink + band[..., None] * np.array([0.13, 0.16, 0.27])
    for _ in range(90):
        sx, sy, bright = rng.uniform(-1, 1), rng.uniform(-0.6, 1), rng.uniform(0.15, 1) ** 2
        ink += (bright * np.exp(-(np.hypot(x - sx, y - sy) / (0.008 + 0.012 * bright)) ** 2))[..., None]
    # Every streak comes from one point of the sky, as they do.
    for angle, near, far, strong in ((-140, 0.30, 1.12, 1.0), (-112, 0.42, 1.30, 0.8), (-162, 0.55, 1.45, 0.85), (-88, 0.25, 0.85, 0.5), (-176, 0.30, 0.8, 0.45), (-126, 1.18, 1.62, 0.6)):
        dx, dy = np.cos(np.radians(angle)), np.sin(np.radians(angle))
        along, off = (x - 0.55) * dx + (y - 0.62) * dy, np.abs(-(x - 0.55) * dy + (y - 0.62) * dx)
        part = np.clip((along - near) / (far - near), 0, 1)
        on = (along > near) * np.clip((far - along) / 0.02, 0, 1)
        trail = on * part ** 1.6 * np.exp(-(off / (0.006 + 0.016 * part)) ** 2)
        head = np.exp(-(np.hypot(along - far + 0.02, off) / 0.04) ** 2)
        ink += strong * (trail[..., None] * np.array([1.0, 0.90, 0.66]) * 1.5 + head[..., None] * np.array([1.0, 0.98, 0.92]) * 1.2)
    # Hills at the foot, and a thin golden rim round the window.
    hill = -0.62 + 0.10 * np.sin(x * 3.1 + 0.6) + 0.05 * np.sin(x * 8.3)
    ink = np.where((y < hill)[..., None], np.array([0.012, 0.03, 0.075]), ink)
    rim = np.exp(-((away - 0.965) / 0.018) ** 2)[..., None]
    ink = np.clip(ink, 0, 1) * (1 - rim) + np.array([0.94, 0.78, 0.44]) * rim
    alpha = np.clip((0.995 - away) / 0.01, 0, 1)
    return np.concatenate([ink * alpha[..., None], alpha[..., None]], -1)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for world in (*LOOK, *SHOWS):
        size = 384 if world == "saturn" else SIZE
        made = show(world, size * FINE) if world in SHOWS else ball(world, size * FINE, 2.3 if world == "saturn" else 1.01)
        made = made.reshape(size, FINE, size, FINE, 4).mean((1, 3))
        made[..., :3] /= np.maximum(made[..., 3:], 1e-6)
        file = OUT / f"{world}.webp"
        Image.fromarray((np.clip(made, 0, 1) * 255 + 0.5).astype(np.uint8), "RGBA").save(file, quality=84, method=6)
        print(file.name, file.stat().st_size)


if __name__ == "__main__":
    main()
