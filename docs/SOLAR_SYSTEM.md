# Universe

The page called Universe starts at the planets and goes out to the edge of what
can be seen. It was called Solar system before, and that name still opens it.
The first half of this guide is about the planets, the second about everything beyond them.

Then in the chat, right after it: "how big is it", "how far away is it", "does it have rings", "how many moons does it have", "how long is a year there", "what about Jupiter". The answers are the figures of the page (VIEW-NEXT-1, `ui/view-next.mjs`).

## The planets

Say "show me the solar system", "take me to Saturn" or "compare the sizes of the
planets", and Athena flies there. It also opens from the menu and from its own
orb. It works offline and uses no language model.

### Using it

- Tap a planet, or type its name. Drag to look around; pinch or use the wheel to zoom.
- Let time run: an hour, a day or a month every second. Press the same button again
  to stop there. **Now** comes back to this moment.
- Press the date to choose any day from 1700 to 2199, or say "show me the planets on
  July 20, 1969".
- **True sizes** stands everything side by side at its real size, with the edge of the Sun.
- **Talk me through it** is a tour of the whole system, or of one planet and its moons.
- "Show me Saturn" flies to the planet. "Where is Saturn tonight" opens the Night sky, which shows where to look for it.

- Talk on about the planet you see (PLANET-TALK-1, `ui/planet-talk.mjs`): "why is it red", "how long would it take to get
  there", "go to the next one", "zoom in on it", "speed it up", "show them next to each other". Travel times are those of
  real spacecraft.

### What is real

- Where each planet and moon is, which way its axis points, and which side faces
  the Sun, worked out for the moment shown by astronomy-engine (MIT) in
  `ui/solar-source.mjs`. Day and night, Saturn's ring shadows and the stars
  behind follow from that.
- The Milky Way behind it all lies where it really does. It is drawn from the 1.8
  billion stars ESA's Gaia counted (`scripts/build-milky-way.py`); its colours are ours.
- Close up, on a PC, the planets use pictures 4,096 wide (`ui/planet-maps.mjs`), and
  Earth has its city lights and clouds. The clouds are one real picture, from
  December 22, 2026, whatever day is shown.
- Distances and light times are worked out for that moment. Other facts are
  fixed text in the same file.

### What is not

- Distances and sizes on the map are squeezed, because at true scale every
  planet would be too small to see. Close to one planet, the others are drawn smaller still.
- Venus is shown as radar sees the ground. The Sun's corona and grain are drawn, not photographed.
- Parts of Pluto, Io, Europa, Ganymede and Callisto that no spacecraft has
  photographed well were filled in by an image model. The view says so there.
- At a month a second the planets turn more slowly than they should, to avoid flicker.
- Only the Moon and Jupiter's four large moons are included. Titan is not:
  astronomy-engine gives no position for it. When she wants to show Titan, or another
  moon that is not in here, its planet opens and her answer says so.

Picture makers and licences: `ui/vendor/planets/LICENSE`.

## Beyond the planets

Say "take me to a black hole", "fly to Andromeda", "show me the Milky Way" or
"explore the universe". In the page:

- Five buttons jump between **Planets, Stars, Milky Way, Galaxies and Universe**. Zooming out far enough passes
  from one to the next by itself, and zooming in comes back.
- The counter says how far from home you are, all the way through a flight.
- 17 places have a page of their own: near stars, a giant star, a star cluster, nebulas, the
  black hole in the middle of the Milky Way, and other galaxies. Tap one, pick it from the list or type its name.
- **Journey to the edge** flies through nine of them and home again while Athena tells about each.

### What is real

- 16,666 stars stand at their measured places and shine in their own brightness and color (Hipparcos and Gaia,
  through the Big Sky Catalogue).
- 9,680 galaxies stand in their real direction, at a distance worked out from how fast they move away
  (OpenNGC, 70 km/s for every megaparsec).
- The black hole bends the light behind it as gravity does: every point of the picture follows its own ray.
- Places, sizes, temperatures and distances of the 17 places are fixed text in `ui/universe-source.mjs`.

### What is drawn

- The Milky Way and other galaxies from outside, the nebulas, and the faces of the stars. They follow rules, no photo is
  used, and the view says so in each place.
- The threads of galaxies beyond the map. Nobody has mapped that far; the look of the threads is right, their places are made up.
- Galaxies are drawn larger than they are when several are in view, and stars are points until you are close.
- The colors of the gas around the black hole.

The flight and the drawing are in `ui/universe-scene.mjs` and `ui/universe-shaders.mjs`. Licences:
`ui/vendor/universe/LICENSE`.

## The colors of space (SPACE-GLOW-1)
Space is a deep blue, never plain black, and the Milky Way goes from blue edges to a gold heart. One function
gives these tints, `spaceTint` in `ui/stage-kit.mjs`; the planets, the stars, the black hole and Last 30 days use
it, and World's six star pictures are made with the same numbers by `scripts/build-world-sky.py`. Change both.
Beyond the Milky Way the blue is a ball in the scene (`night` in `ui/universe-scene.mjs`), not a clear color: the
passes that make light glow draw a clear color wrong, sometimes ten times too bright. At the edge of everything
it fades to black. The Sun is brightest in the middle and deep orange at its edge, as a real star is.
