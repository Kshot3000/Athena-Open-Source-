"""Makes ui/vendor/universe from two open catalogs: real places of stars and galaxies.

  pip download --no-deps starplot==0.16.0 PyOngc==1.2.2     (both are zip files)
  python scripts/build-universe-data.py <bigsky.0.4.0.stars.mag11.parquet> <ongc.db>

stars.bin     every star with a measured distance that the eye can see, and all near ones
galaxies.bin  every galaxy of the NGC and IC lists whose redshift was measured

One entry is 16 bytes, little endian: x, y, z in light years as 32-bit numbers
(x toward right ascension 0, z toward the north pole of the sky), then two
16-bit numbers. Stars: absolute magnitude and color B-V, both times 1000.
Galaxies: the brightness (B magnitude times 1000) and the kind, 0 elliptical,
1 between the two, 2 spiral, 3 irregular, -1 unknown.
"""
import re
import sqlite3
import sys
from pathlib import Path

import numpy as np
import pandas as pd

OUT = Path(__file__).resolve().parent.parent / "ui/vendor/universe"
LY = 3.261563777  # light years in a parsec
# Far giants, by Hipparcos number: better distances (light years) than the list has.
BETTER = {27989: 548, 24436: 863, 80763: 554, 102098: 2615}
HUBBLE = 70.0  # km/s for every megaparsec


def places(ra, dec, far):
    a, d = np.radians(ra), np.radians(dec)
    return np.stack([np.cos(d) * np.cos(a), np.cos(d) * np.sin(a), np.sin(d)], 1) * np.asarray(far)[:, None]


def save(name, at, one, two):
    rows = np.zeros(len(at), dtype=[("at", "<f4", 3), ("one", "<i2"), ("two", "<i2")])
    rows["at"], rows["one"], rows["two"] = at, one, two
    (OUT / name).write_bytes(rows.tobytes())
    print(name, len(at), "entries,", rows.nbytes, "bytes")


def sky_colors():
    """B-V for bright stars that the first list leaves empty, from the night sky's own list."""
    text = (OUT.parent / "sky/star-data.mjs").read_text()
    numbers = re.search(r"STARS\s*=[^\[]*\[([^\]]*)\]", text).group(1)
    return np.array([float(n) for n in numbers.split(",") if n.strip()]).reshape(-1, 4)


def stars(path):
    t = pd.read_parquet(path)
    t = t[t.hip.notna()]  # the others were measured too roughly for a distance
    far = 1000 / t.parallax_mas.where(t.parallax_mas >= 0.8) * LY
    far = t.hip.map(BETTER).fillna(far)
    t = t.assign(far=far)[far.notna() & ((t.magnitude <= 7) | (far < 65))].drop_duplicates(["ra_degrees", "dec_degrees"])
    known = sky_colors()
    spot = places(known[:, 0], known[:, 1], np.ones(len(known)))
    color = t.bv.to_numpy(copy=True)
    for i in np.flatnonzero(np.isnan(color)):
        near = spot @ places([t.ra_degrees.iloc[i]], [t.dec_degrees.iloc[i]], [1])[0]
        color[i] = known[near.argmax(), 3] if near.max() > 0.9999995 else 0.6
    absolute = t.magnitude - 5 * np.log10(t.far / LY / 10)
    order = np.argsort(absolute.to_numpy())
    save("stars.bin", places(t.ra_degrees, t.dec_degrees, t.far)[order], (absolute.to_numpy()[order] * 1000).clip(-32000, 32000), (color[order] * 1000).clip(-1000, 4000))


def kind(hubble):
    if not hubble:
        return -1
    if hubble.startswith("E"):
        return 0
    if hubble.startswith("I"):
        return 3
    return 1 if hubble.startswith("S0") else 2 if hubble.startswith("S") else -1


def galaxies(path):
    rows = sqlite3.connect(path).execute("select ra, dec, redshift, bmag, vmag, hubble from objects where type='G' and redshift is not null and notngc=0").fetchall()
    ra, dec, z, b, v, hubble = map(list, zip(*rows))
    speed = np.array(z, float) * 299792.458
    keep = (speed > 700) & (speed < 45000)  # nearer ones move too much on their own
    far = speed / HUBBLE * 1e6 * LY
    bright = [x if x is not None else y + 0.8 if y is not None else 14.5 for x, y in zip(b, v)]
    ra, dec = np.array(ra, float), np.array(dec, float)
    if ra.max() < 7:  # kept as radians
        ra, dec = np.degrees(ra), np.degrees(dec)
    save("galaxies.bin", places(ra, dec, far)[keep], (np.array(bright)[keep] * 1000).clip(0, 32000), np.array([kind(h) for h in hubble])[keep])


OUT.mkdir(parents=True, exist_ok=True)
stars(sys.argv[1])
galaxies(sys.argv[2])
