"""Draw the Olympus art (OLYMPUS-APP-1). Original artwork, no source images.

Needs numpy and Pillow. Out: ui/assets/olympus/

  icon-<type>.svg   one glyph per entity type, used as a CSS mask
  nebula.webp       deep-space backdrop behind the orbits
  aegis.svg         the Spartan shield, shown only for a real Aegis refusal

The files are deterministic: rerun this script after changing it and commit
the result. tests/olympus-entities.test.mjs checks the palette and safety rules.
"""
from __future__ import annotations

from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parents[1] / "ui" / "assets" / "olympus"
OBSIDIAN, AEGEAN, ENERGY, MARBLE, OLYMPIAN = "#050B14", "#142B40", "#62E5FF", "#DCE8F0", "#C5A66B"
SKY_W, SKY_H = 1920, 1080

ICONS = {
    # An unrolled scroll with written lines.
    "file": '<path d="M7 5.5h8.5a2.5 2.5 0 0 1 2.5 2.5v9.5M7 5.5A2.5 2.5 0 0 0 4.5 8v1.5H9V8a2 2 0 0 0-2-2.5Z"/>'
            '<path d="M9 9.5v7.2a2.3 2.3 0 0 0 2.3 2.3h7.4a1.8 1.8 0 0 0 1.8-1.8v-.7h-8v.7a1.8 1.8 0 0 1-1.6 1.8"/>'
            '<path d="M12 9.2h3.4M12 12.6h3.4"/>',
    # Two voices in conversation.
    "session": '<path d="M4 5h11v7.5H9.2L6 15.4v-2.9H4Z"/><path d="M17.5 9H20v7.5h-2v2.7l-3.2-2.7H11v-1.6"/>'
               '<path d="M7 8.8h5"/>',
    # Hephaestus' hammer over an anvil.
    "tool": '<path d="M6 4.5h8.5l2 2.2-2 2.3H6Z"/><path d="M10 9v5"/>'
            '<path d="M4 14.5h16c-.4 2-2 3-4.4 3.2l1 2.3H8.2l1-2.4C6.2 17.3 4.7 16.5 4 14.5Z"/>',
    # A temple front.
    "app": '<path d="M3.5 9 12 4l8.5 5ZM5 19.5h14M4 21h16"/><path d="M6.5 11v6.5M10.2 11v6.5M13.8 11v6.5M17.5 11v6.5"/>',
    # A laurel sprig, for Mnemosyne.
    "memory": '<path d="M12 21V6"/><path d="M12 7c-2-1-2.4-2.6 0-4.5C14.4 4.4 14 6 12 7Z"/>'
              '<path d="M12 12c-3.6.3-5.4-1.2-5.7-4.3 3.3-.2 5.3 1.2 5.7 4.3ZM12 12c3.6.3 5.4-1.2 5.7-4.3-3.3-.2-5.3 1.2-5.7 4.3Z"/>'
              '<path d="M12 17.5c-3.6.3-5.4-1.2-5.7-4.3 3.3-.2 5.3 1.2 5.7 4.3ZM12 17.5c3.6.3 5.4-1.2 5.7-4.3-3.3-.2-5.3 1.2-5.7 4.3Z"/>',
    # A framed view: sun over a ridge.
    "photo": '<path d="M4 5h16v14H4Z"/><circle cx="9" cy="9.5" r="1.7"/><path d="m4.5 17 4.7-4 3 2.5 3.6-4.2 3.9 4.7"/>',
}


def svg(size: int, body: str, defs: str = "") -> str:
    head = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}">'
    return head + (f"<defs>{defs}</defs>" if defs else "") + body + "</svg>\n"


def metal(name: str, *stops: str) -> str:
    step = 1 / (len(stops) - 1)
    marks = "".join(f'<stop offset="{i * step:.2f}" stop-color="{c}"/>' for i, c in enumerate(stops))
    return f'<linearGradient id="{name}" x1="0" y1="0" x2="1" y2="1">{marks}</linearGradient>'


def around(count: int, body: str) -> str:
    return "".join(f'<g transform="rotate({360 * i / count:g})">{body}</g>' for i in range(count))


def aegis() -> str:
    # Domed bronze-rimmed aspis carrying the lambda, after Sol's prototype.
    rivet = f'<circle cy="-172" r="5.5" fill="{MARBLE}"/><circle cx="1" cy="-170.5" r="3.5" fill="{AEGEAN}"/>'
    chevron = '<path d="M-82 92 0-104 82 92"/>'
    defs = (f'<radialGradient id="dome" cx=".34" cy=".26" r=".9"><stop stop-color="{MARBLE}"/>'
            f'<stop offset=".2" stop-color="#6f9bb2"/><stop offset=".6" stop-color="{AEGEAN}"/>'
            f'<stop offset="1" stop-color="{OBSIDIAN}"/></radialGradient>'
            f'<radialGradient id="aura"><stop offset=".7" stop-color="{ENERGY}" stop-opacity=".5"/>'
            f'<stop offset="1" stop-color="{ENERGY}" stop-opacity="0"/></radialGradient>'
            + metal("rim", MARBLE, OLYMPIAN, "#6d5a37", OLYMPIAN, MARBLE)
            + metal("blade", MARBLE, OLYMPIAN, MARBLE))
    body = (f'<circle cx="240" cy="240" r="238" fill="url(#aura)"/><g transform="translate(240 240)">'
            f'<circle r="190" fill="{OBSIDIAN}"/><circle r="172" fill="none" stroke="url(#rim)" stroke-width="30"/>'
            f'<circle r="188" fill="none" stroke="{MARBLE}" stroke-width="1.5" opacity=".8"/>'
            f'<circle r="156" fill="{AEGEAN}" stroke="{OBSIDIAN}" stroke-width="3"/>{around(24, rivet)}'
            f'<circle r="141" fill="none" stroke="{OLYMPIAN}" stroke-width="1.5" opacity=".8"/>'
            f'<circle r="126" fill="url(#dome)" stroke="url(#rim)" stroke-width="5"/>'
            f'<g fill="none" stroke-linejoin="miter"><g stroke="{OBSIDIAN}" stroke-width="34" opacity=".7" transform="translate(3 5)">{chevron}</g>'
            f'<g stroke="url(#blade)" stroke-width="24">{chevron}</g>'
            f'<path d="M-104-44A113 113 0 0 1-22-111" stroke="{MARBLE}" stroke-width="7" stroke-linecap="round" opacity=".55"/></g></g>')
    return svg(480, body, defs)


def nebula() -> Image.Image:
    """Layered noise lit by the palette: dust, two light sources, dark lanes."""
    rng = np.random.default_rng(20261222)

    def field(cells: int, octaves: int) -> np.ndarray:
        total, weight = np.zeros((SKY_H, SKY_W), np.float32), 0.0
        for octave in range(octaves):
            size = cells * 2**octave
            grid = Image.fromarray((rng.random((size * 9 // 16 + 2, size)) * 255).astype(np.uint8))
            total += np.asarray(grid.resize((SKY_W, SKY_H), Image.BICUBIC), np.float32) / 255 / 2**octave
            weight += 1 / 2**octave
        return total / weight

    def ease(value: np.ndarray) -> np.ndarray:
        value = np.clip(value, 0, 1)
        return value * value * (3 - 2 * value)

    y, x = np.mgrid[0:SKY_H, 0:SKY_W].astype(np.float32)
    x, y = x / SKY_W, y / SKY_H
    cloud = ease((field(4, 8) - .33) * 2.3)
    lanes = ease((field(6, 8) - .27) * 2.5)
    band = np.exp(-(((y - .5) + (x - .5) * .42) / .23) ** 2)
    core = np.exp(-(((x - .5) / .30) ** 2 + ((y - .5) / .36) ** 2))
    warm = np.exp(-(((x - .80) / .20) ** 2 + ((y - .20) / .26) ** 2))

    def tint(color: str) -> np.ndarray:
        return np.array([int(color[i:i + 2], 16) for i in (1, 3, 5)], np.float32)

    picture = np.broadcast_to(tint(OBSIDIAN) * .72, (SKY_H, SKY_W, 3)).copy()
    for amount, color in ((cloud * lanes * (band + .16) * 2.3, AEGEAN), (cloud**2 * lanes * core * .38, ENERGY),
                          (cloud**2 * lanes * warm * .6, OLYMPIAN), (cloud**4 * lanes * band * .34, MARBLE)):
        picture += amount[..., None] * tint(color)
    picture += rng.normal(0, 1.1, (SKY_H, SKY_W, 1))  # hides banding in the dark gradients
    return Image.fromarray(np.clip(picture, 0, 255).astype(np.uint8))


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    art = {f"icon-{name}": svg(24, '<g fill="none" stroke="#000" stroke-width="1.6" stroke-linecap="round" '
                                   f'stroke-linejoin="round">{body}</g>') for name, body in ICONS.items()}
    art["aegis"] = aegis()
    for name, text in art.items():
        (OUT / f"{name}.svg").write_text(text, encoding="utf-8", newline="\n")
    nebula().save(OUT / "nebula.webp", quality=82, method=6)


if __name__ == "__main__":
    main()
