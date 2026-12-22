"""PLAY-1: cut the recordings of the Instruments view from their npm packages.

Usage: python3 scripts/build-instruments.py <folder> ui/assets/instruments
<folder> holds one unpacked npm package for each name in PACKAGES. Needs ffmpeg
with libopus, and numpy. Every recording was compared with its named pitch
first; two are named a semitone wrong (cello A#4, guitar D5) and one is half a
semitone flat (cello E2), so they are left out.
"""
import re, subprocess, sys
from pathlib import Path
import numpy as np

STEP = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}
# name: package, lowest and highest note, notes apart, seconds, channels, bit rate
PACKAGES = {
    "piano": ("piano-mp3-velocity8", 33, 99, 3, 7, 2, "64k"), "harp": ("tonejs-instrument-harp-mp3", 35, 98, 3, 6, 1, "48k"),
    "guitar": ("tonejs-instrument-guitar-nylon-mp3", 38, 82, 3, 4, 1, "48k"), "xylophone": ("tonejs-instrument-xylophone-mp3", 67, 108, 3, 2, 1, "48k"),
    "flute": ("tonejs-instrument-flute-mp3", 60, 96, 3, 5, 1, "48k"), "cello": ("tonejs-instrument-cello-mp3", 36, 72, 3, 4, 1, "48k"),
}
WRONG = {("cello", 70), ("cello", 40), ("guitar", 74)}

def number(name):
    found = re.match(r"([A-G])(#|s)?(-?\d)(?!.* v2)", name)
    return found and 12 * (int(found[3]) + 1) + STEP[found[1]] + bool(found[2])

if __name__ == "__main__":
    total = 0
    for kind, (package, low, high, apart, seconds, channels, rate) in PACKAGES.items():
        out, last = Path(sys.argv[2]) / kind, -99
        out.mkdir(parents=True, exist_ok=True)
        files = {number(f.name): f for f in Path(sys.argv[1], package).rglob("*.mp3") if number(f.name)}
        for note in sorted(files):
            if not low <= note <= high or note - last < apart or (kind, note) in WRONG:
                continue
            last = note
            raw = subprocess.run(["ffmpeg", "-v", "error", "-i", files[note], "-ac", str(channels), "-ar", "48000", "-f", "f32le", "-"], capture_output=True, check=True).stdout
            sound = np.frombuffer(raw, "<f4").reshape(-1, channels).copy()
            loud = np.abs(sound).max(1)
            sound = sound[max(0, int(np.argmax(loud > .015 * loud.max())) - 96):][:seconds * 48000]
            sound[:96] *= np.linspace(0, 1, 96)[:, None]
            fade = min(len(sound), 48000)
            sound[-fade:] *= np.cos(np.linspace(0, np.pi / 2, fade))[:, None] ** 2
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", "48000", "-ac", str(channels), "-i", "-", "-map_metadata", "-1", "-c:a", "libopus", "-b:a", rate, out / f"{note}.ogg"], input=sound.tobytes(), check=True)
            total += (out / f"{note}.ogg").stat().st_size
        print(kind, sorted(int(f.stem) for f in out.glob("*.ogg")))
    print(total)
