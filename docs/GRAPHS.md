# Graphs

Ask "plot sin(x)", "graph x^2 and 2x + 1" or "graph z = sin(x)*cos(y)" and
Athena draws it and says what is true of it. It also opens from the menu and
from its own orb. It works offline and uses no model.

## What it draws

| You type | You get |
| --- | --- |
| `sin(x)`, `y = x^2 - 3` | a curve, up to four at once with "and" |
| `z = x^2 - y^2`, or anything with x and y | a 3D surface you can turn |
| `x^2 + y^2 = 25` | every point where the two sides are equal |
| `r = cos(4theta)` | a curve drawn by angle |

Any other letter becomes a slider. `t` is time, and plays. "x squared",
"square root of x", x², π and θ are read too. `log` is base ten and `ln` is
the natural log. Angles are in radians.

Drag to move or turn, and use the wheel or a pinch to zoom. Arrow keys, + and -
work too. Point at or tap the drawing to read values. **Table of values** gives
the same numbers as text.

## How it works

- `ui/graph-source.mjs`: math.js (Apache-2.0) reads the text and finds the
  slope. The result is rebuilt from a short list of allowed parts into plain
  functions. There is no `eval`, and unknown names are refused.
- Zeros, peaks and dips are found by searching the part in view and closing in
  on each one. A jump, as in tan(x), is not counted as a zero.
- `ui/graph-scene.mjs`: curves on a flat canvas, surfaces in three.js.
- `ui/graph-view.mjs`: the screen itself.

## Limits

- The search can miss features narrower than about 1/1600 of the view. Move closer to find them.
- Heights on a surface are scaled to fit, so slopes on screen are not true slopes. The z axis gives the real values.
- A surface that shoots up without limit is cut off.
- It draws and describes. It does not solve equations step by step.
