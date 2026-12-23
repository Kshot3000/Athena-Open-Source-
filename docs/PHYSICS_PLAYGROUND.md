# Physics playground

Say "show me the physics playground", "knock over the dominoes" or "what's gravity
like on the Moon?" and Athena opens a plate that floats above a world, with things
on it to throw, pull and let go. It also opens from the menu and from its own orb. It
works offline and uses no language model.

## What is on it

- **Tower:** tap to throw a ball, or drag a block to pull it out.
- **Dominoes:** 120 in a spiral. Each one plays a note as it is hit.
- **Cradle:** Newton's cradle. Pull a ball aside and let go.
- **Pendulums:** fifteen that drift apart into waves and meet again.
- **Falling:** the same ball dropped ten metres on the Moon, Mars, Earth and Jupiter
  at once, with the time each one takes.

The blocks are white marble, lapis lazuli and gold, and the floor mirrors them. A
piece that slides past the edge falls away. Behind it all stands the world whose
gravity is on.

Pick whose gravity is on at the right: deep space, the Moon, Mars, Earth or Jupiter. Slow motion
works everywhere. Drag the background to look around, pinch or scroll to zoom. Hand
control works too. With "Sounds" off in Settings the knocks are silent too.

## How true it is

- Gravity figures are from NASA's planetary fact sheets. The falling times have no air
  in them, which matters most for Mars, Earth and Jupiter.
- The falling race, the cradle and the pendulums follow their exact equations. The
  tower and the dominoes are worked out by cannon-es, a game physics engine. It gets
  the look and the timing about right, but it is not for engineering.
- Pieces are drawn at four units to the metre, so gravity acts at its real size. A
  tower is about 1.8 metres tall.
- On a slow device time runs slower. Nothing jumps.
- With reduced motion on, the tower, dominoes and cradle wait for you to start
  them, and the pendulums hold still.

## How it works

`ui/physics-sim.mjs` holds the movement and draws nothing, so the tests run it as it
is. `ui/physics-scene.mjs` draws it with three.js. The stone, the mirror floor, the
hall of lamps, the smooth edges and the stars come from `ui/stage-kit.mjs`, and the
planet pictures from `ui/planet-maps.mjs`; any 3D view can use both. A phone gets
neither the mirror nor the sharp pictures. cannon-es 0.20.0 (MIT) is in
`ui/vendor/cannon/`. Nobody has measured the speed on a real phone or an older PC.
