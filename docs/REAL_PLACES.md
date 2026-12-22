# Real places

Say "take me for a walk", or "take me to the woods", and Athena opens a real
place that was captured in 3D: a plant nursery with an old car in it, a clearing
in the woods, or a lawn in autumn. It also opens from the menu and from its own
orb. It works offline and uses no language model.

## Using it

- Drag to look round; pinch or use the wheel to go nearer. The arrows on screen,
  the arrow keys, or W A S D walk.
- **Walk me round** follows the path of the person who captured the place.
- **Open my own 3D scan** takes a Gaussian splat file (.ply, .spz, .splat,
  .ksplat or .sog), up to 700 MB on a PC and 150 MB on a phone. You can also
  drop one onto the window. The file is read on this device; no copy is kept.
- If a scan is upside down, press **Turn it over** until it stands up.

## How it works

- Spark (MIT) draws the splats, on three.js (MIT). `scripts/build-spark.mjs`
  makes `ui/vendor/spark`, and moves Spark's worker into a file of its own.
- Spark sorts with WebAssembly, so the app's content policy now allows
  `'wasm-unsafe-eval'`. That lets the app's own files compile WebAssembly. It
  does not allow `eval` or scripts from anywhere else.
- `scripts/build-places.py` makes the three places from published captures
  (loopce, CC BY 4.0). They are about 26 MB together.

## Limits

- A place is sharp near where the photographer walked and blurs further out.
- The bundled places leave out how colour changes with the angle of view, so
  shiny things look a little flat.
- Nobody has measured how smoothly this runs on a phone or an older PC.
