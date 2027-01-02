# Physics playground

Say "show me the physics playground", "knock over the dominoes" or "what's gravity
like on the Moon?" and Athena opens a plate that floats above a world, with things
on it to throw, pull and let go. It also opens from the menu and from its own orb. It
works offline and uses no language model.

Then in the chat, right after it: "turn off gravity", "and on the moon", "start over", "turn back time" (PRESS-NEXT-1, `ui/press-next.mjs`).

## What is on it

- **Temple:** forty stones laid on each other with nothing to hold them. Tap to throw
  a ball, or drag a column away.
- **Tower:** tap to throw a ball, or drag a block to pull it out.
- **Dominoes:** 120 in a spiral. Each one plays a note as it is hit.
- **Worlds and a star:** every world pulls on every other and dents the space around
  it. Tap to put a world in its orbit, or drag to throw one; a line shows where it
  would go. Worlds that meet become one.
- **Two-armed pendulums:** five that start a hundredth of a degree apart. A line at
  the bottom counts how long they stay together. Drag an end to start them elsewhere.
- **Silk:** a sheet falls on a marble ball. Pull it, or turn on the wind.
- **Falling:** a ball and a feather dropped ten metres on the Moon, Mars, Earth and
  Jupiter at once, with the time each one takes. "Air" takes the air away.
- **Cradle:** Newton's cradle. Pull a ball aside and let go.
- **Pendulums:** fifteen that drift apart into waves and meet again.

**Turn time back** runs the last 45 seconds of the temple, the tower or the dominoes
backward until every piece is where it stood.

Pick whose gravity is on at the right: deep space, the Moon, Mars, Earth or Jupiter. Slow motion
works everywhere. Drag the background to look around, pinch or scroll to zoom. Hand
control works too. With "Sounds" off in Settings the knocks are silent too.

## How true it is

- Gravity and the air at the ground are from NASA's planetary fact sheets. For Jupiter
  they are those at the cloud tops, where there is no ground to land on.
- The feather is taken as 0.2 grams with 20 square centimetres and a drag of 1.2; the
  ball as 7 kilograms. A real feather also flutters, which is drawn but not counted.
- Falling, the cradle and the row of pendulums follow their exact equations. The
  two-armed pendulums follow theirs in steps of 1/600 of a second and keep their energy
  to better than one part in ten thousand over ten seconds (a test).
- The worlds are far heavier against their star than real ones, so that one can watch
  them pull. The dented grid is a picture of the idea, not of real distances.
- The temple, the tower and the dominoes are worked out by cannon-es, a game physics
  engine. It gets the look and the timing about right, but it is not for engineering.
- Turning time back shows what happened, picture by picture. It does not compute a
  world that runs backward.
- Pieces are drawn at four units to the metre, so gravity acts at its real size. A
  tower is about 1.8 metres tall.
- On a slow device time runs slower. Nothing jumps.
- With reduced motion on, the temple, tower, dominoes and cradle wait for you to start
  them, and the pendulums hold still.

## How it works

`ui/physics-sim.mjs` holds the piles, the cradle and the row of pendulums, and
`ui/physics-toys.mjs` the worlds, the two-armed pendulums and the silk, `ui/physics-fall.mjs` the falls.
Neither draws anything, so the tests run them as they are. `ui/physics-scene.mjs` and
`ui/physics-drawn.mjs` draw them with three.js. The stone, the mirror floor, the hall of
lamps, the smooth edges and the stars come from `ui/stage-kit.mjs`, and the planet
pictures from `ui/planet-maps.mjs`; any 3D view can use both. A phone gets neither the
mirror nor the sharp pictures. cannon-es 0.20.0 (MIT) is in `ui/vendor/cannon/`.

A graphics card builds a program for every material the first time it meets it, and
for silk that took 3 to 4 seconds on a fast PC, with the old thing still standing.
So `warm()` in the scene has the card build the programs of all the other things
while the first one stands, one at a time, drawing nothing (`warmed` in the stage
kit). A new thing needs a line there, made by the same maker as the thing itself.

The small pictures in the list come from the scene itself. After adding a thing, run
`release/physics_pictures.mjs` again. Nobody has measured the speed on a real phone or
an older PC.

## In the chat

"Do it again", "slow motion", "try it on Jupiter", "take the air away", "reverse time", "which one wins on the moon" and "how long does it take to fall" follow on what is open. The times are worked out by the same sums as the scene. `ui/lab-talk.mjs` reads them, `ui/lab-does.mjs` does them.
