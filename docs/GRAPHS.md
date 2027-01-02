# Graphs

Three things on one screen: **Wonders** (patterns you can fly into for ever,
order in chaos, famous shapes), **Everyday** (savings, a loan, two offers, a
ball in the air, coffee, your own numbers) and **Formulas**. It works offline
and uses no model.

Say "fly into the Mandelbrot set", "show me a Klein bottle", "plot sin(x)",
"graph x^2 and 2x + 1" or "make a bar chart of rent 900, food 450". It also
opens from the menu.

Then in the chat, right after it: "and y = 2x + 1", "where do they cross", "what is y when x is 3", "zoom out", "what about y = x^3". Meeting points are looked for between x = −100 and 100, touches too (VIEW-NEXT-1, `ui/view-next.mjs`).

## Formulas

| You type | You get |
| --- | --- |
| `sin(x)`, `y = x^2 - 3` | a curve, up to four at once with "and" |
| `z = x^2 - y^2`, or anything with x and y | a 3D landscape over its own map |
| `x^2 + y^2 = 25` | every point where the two sides are equal |
| `r = cos(4theta)` | a curve drawn by angle |

Any other letter becomes a slider. `t` is time, and plays. "x squared",
"square root of x", x², π and θ are read too. `log` is base ten and `ln` is
the natural log. Angles are in radians.

Drag to move or turn, and use the wheel or a pinch to zoom. Arrow keys, + and -
work too. Point at or tap the drawing to read values and the slope there. Press
a sentence on the right to see it on the drawing. **Table of values** gives the
same numbers as text, **Save picture** keeps what is on the screen as a PNG.

## Your own numbers

Type or paste one line for each, "Jan 1200" or two columns from a spreadsheet.
Amounts like `$1,200.50` and `1.200,50 €` are read. Two columns of numbers
become points with the straight line that fits best. A trend is only told for
things that follow one another, such as months. Up to 60 are drawn, and they
stay on the device.

### Going on by talking (CHART-TALK-1)

"Add phone 60", "change food to 550", "make it a line", "make it a pie", "which is
the highest", "save it". "Make a pie chart of rent 1200, food 500" is drawn from
exactly these numbers; her model is not asked, so none can change on the way.

### Talking about a graph (GRAPH-TALK-1)

`ui/graph-talk.mjs` reads what people say before and after a graph, with fixed
rules and no model; `ui/views-does.mjs` does it.

- **To begin:** "draw y = x squared", "graph two x minus 4", "a line with slope 2
  through 0 3", "the line through (1,2) and (3,8)", "make a graph of my weight 180
  178 177 175", "a bar graph of 5 apples, 3 oranges and 7 bananas". For "make me a
  graph" she asks what of, and the next sentence may be the numbers alone.
- **A formula:** steeper, wider, "move it up 3", "flip it", "take off the second
  one", "show it from -3 to 3", "what if a is 3", "start over". Lines and parabolas
  are written again as short formulas, so that y = x² moved up by 3 is y = x² + 3.
- **Questions:** where it crosses zero, the slope (also at one place), the highest
  or lowest point, when it is 9, the area under it, a table. They are worked out on
  the device. Only lines and parabolas are solved exactly; other curves are searched
  between −50 and 50.
- **Numbers:** "add 174", "remove the last one", "change the second one to 179",
  "label them Mon Tue Wed Thu", "how much did I lose", "is it going down".
- Colors can't be chosen and nothing is printed from here, and she says so.

## Patterns without an end

The Mandelbrot set can be entered 10^30 times deep. A graphics card counts with
about seven digits, so one point is followed with 200 binary digits
(`ui/graph-deep.mjs`), and the card works out only how far every other dot is
from it. This is called perturbation; the restart that keeps every dot right
was described by Zhuoran in 2021. The picture is made strip by strip so that
the page never waits, then smoothed twelve times once it rests.

When the window changes its size, what is drawn stays on the screen, a little soft,
until the new size has its own picture. The whole figure is made to fit between the
panels again; a place that was flown to stays where it is (DEEP-KEEP-1).

In a flight each picture is 0.62 times as wide as the one before. At most three
are worked out ahead of what is seen, and the one left furthest behind is given
up first (`aheadInFlight`, `behindInFlight`). Without that limit a fast card ran
on to the goal at once and nothing was left for the way: a blur, then one colour.

## How it works

- `ui/graph-source.mjs`: math.js (Apache-2.0) reads the text and finds the
  slope. The result is rebuilt from a short list of allowed parts into plain
  functions. There is no `eval`, and unknown names are refused.
- Zeros, peaks and dips are found by searching the part in view and closing in
  on each one. A jump, as in tan(x), is not counted as a zero.
- `ui/graph-scene.mjs`: everything flat. `ui/graph-space-scene.mjs`: landscapes,
  shapes and flows in three.js. `ui/graph-deep-scene.mjs`: endless patterns.
- `ui/graph-life.mjs`, `graph-numbers.mjs`, `graph-space.mjs`: the numbers and
  the sentences, without any drawing.
- `ui/graph-things.mjs`: the list, and what can be said to open each thing.
- `ui/graph-view.mjs`: the screen itself.

To add a thing, add it to one of the lists above, write its texts in the five
files in `ui/lang`, and run `release/graph_pictures.mjs` for its small picture.

## Limits

- The search can miss features narrower than about 1/1600 of the view. Move closer to find them.
- Heights on a landscape are scaled to fit, so slopes on screen are not true slopes. The z axis gives the real values.
- A landscape that shoots up without limit is cut off.
- Money: interest is added once a month, and fees are left out. A bank's own plan is the one that counts.
- The ball is a baseball thrown from the ground, without spin or wind.
- Coffee: half is gone after five hours in most grown-ups, but it can be two to ten.
- It draws and describes. It does not solve equations step by step.
