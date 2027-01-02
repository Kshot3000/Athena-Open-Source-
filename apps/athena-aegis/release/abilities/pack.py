"""TOOLS-3D-1: from the PNGs of scenes.py to what the app carries.

    python release/abilities/pack.py <folder> ui/assets/abilities           640 x 400, for the cards
    python release/abilities/pack.py <folder of --clear> ui/assets/start    the things alone, for first pages
    python release/abilities/pack.py <folder> ui/assets/programs            what each creative program is for (PROGRAM-3D-1)
    python release/abilities/pack.py <folder of --clear> ui/assets/signs    the same as small signs for lists (SIGNS-3D-1)
"""
import io, sys
from pathlib import Path
from PIL import Image
# SIGNS-3D-1: what stands in front of a row of Settings, all equally heavy to the eye on one square.
def sign_of(im, name):
    im = im.convert("RGBA"); k = min(108 / (im.width * im.height) ** .5, 128 / max(im.size)); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS); square = Image.new("RGBA", (128, 128)); square.paste(im, ((128 - im.width) // 2, (128 - im.height) // 2))
    to = home.parent / "signs" / f"{name}.webp"; to.parent.mkdir(exist_ok=True); square.save(to, "WEBP", quality=84, alpha_quality=80, method=6); print(f"signs/{to.name} {to.stat().st_size} B")


source, home = map(Path, sys.argv[1:3]); alone = home.name == "start"; signs = home.name == "signs"; total = 0
for file in sorted(source.glob("*.png")):
    im = Image.open(file); to = home / f"{file.stem.removeprefix('card-').removeprefix('program-')}.webp"; most = 78_000 if alone else 29_000
    if signs: sign_of(im, file.stem.removeprefix("set-")); continue
    # The signs of Keep track are small and stand in a folder of their own.
    sign = alone and file.stem.startswith("track-")
    if sign: to = home.parent / "track" / f"{file.stem[6:]}.webp"; to.parent.mkdir(exist_ok=True); most = 26_000
    # So are the shelves of a shopping list and what the Reminders and Memory windows, Passwords and Privacy show.
    shelf = alone and file.stem.startswith(("shelf-", "remind-", "memory-", "lock-", "letter-", "stay-", "bill-", "meet-", "tape-"))
    if shelf: to = home.parent / "shelves" / f"{file.stem.removeprefix('shelf-')}.webp"; to.parent.mkdir(exist_ok=True); most = 34_000 if file.stem == "memory-owl" else 15_000
    if alone and file.stem == "podium": to = home.parent / "play" / "podium.webp"; most = 56_000
    if alone: im.thumbnail((400, 360) if sign else (420, 440) if file.stem == "memory-owl" else (260, 240) if shelf else (900, 560) if file.stem == "podium" else (760, 560), Image.LANCZOS)
    else: im = im.convert("RGB").resize((640, 400), Image.LANCZOS)
    # The shelves are all of one size, each in the middle, so that they stand in one column.
    if shelf and file.stem.startswith("shelf-"): square = Image.new("RGBA", (260, 240)); square.paste(im, ((260 - im.width) // 2, (240 - im.height) // 2)); im = square
    for quality in range(88, 50, -4):
        out = io.BytesIO(); im.save(out, "WEBP", quality=quality, alpha_quality=80 if quality > 70 else 50, method=6)
        if out.tell() < most: break
    # Studio's cards are kept with the first pages and have the night behind them.
    if not alone and file.stem.startswith("make-"): to = home.parent / "start" / to.name
    to.write_bytes(out.getvalue()); total += out.tell(); print(f"{to.name} {im.size[0]}x{im.size[1]} {out.tell() // 1000} KB, quality {quality}")
# FIND-3D-1: the same pictures as small as a line in Find shows them, made from the cards themselves.
if home.name == "abilities":
    (home / "small").mkdir(exist_ok=True)
    for file in sorted(home.glob("*.webp")): Image.open(file).convert("RGB").resize((168, 105), Image.LANCZOS).save(home / "small" / file.name, "WEBP", quality=82, method=6)
# Many of them are things that other pages show large. The tools that stand here in neither list are rendered with --clear from the scene of their card.
if signs:
    for name, large in {"privacy": "lock-shield", "memory": "memory-owl", "chats": "memory-answers", "permissions": "memory-place"}.items(): sign_of(Image.open(home.parent / "shelves" / f"{large}.webp"), name)
    for name in "beats bills collage cook family flash habits home jobs law lessons lists mail map meeting movie offline pdf photos practice prompter qr recorder room roomplan scan scores sheet sites watch wiki words workshop writer".split(): sign_of(Image.open(home.parent / "start" / f"{name}.webp"), name)
print(f"{total / 1e6:.2f} MB")
