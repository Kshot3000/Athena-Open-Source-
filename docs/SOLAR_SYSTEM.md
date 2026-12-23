# Solar system

Say "show me the solar system", "take me to Saturn" or "compare the sizes of the
planets", and Athena flies there. It also opens from the menu and from its own
orb. It works offline and uses no language model.

## Using it

- Tap a planet, or type its name. Drag to look around; pinch or use the wheel to zoom.
- Let time run: an hour, a day or a month every second. Press the same button again
  to stop there. **Now** comes back to this moment.
- Press the date to choose any day from 1700 to 2199, or say "show me the planets on
  July 20, 1969".
- **True sizes** stands everything side by side at its real size, with the edge of the Sun.
- **Talk me through it** is a tour of the whole system, or of one planet and its moons.
- "Show me Saturn" flies to the planet. "Where is Saturn tonight" opens the Night sky, which shows where to look for it.

## What is real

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

## What is not

- Distances and sizes on the map are squeezed, because at true scale every
  planet would be too small to see. Close to one planet, the others are drawn smaller still.
- Venus is shown as radar sees the ground. The Sun's corona and grain are drawn, not photographed.
- Parts of Pluto, Io, Europa, Ganymede and Callisto that no spacecraft has
  photographed well were filled in by an image model. The view says so there.
- At a month a second the planets turn more slowly than they should, to avoid flicker.
- Only the Moon and Jupiter's four large moons are included. Titan is not:
  astronomy-engine gives no position for it.

Picture makers and licences: `ui/vendor/planets/LICENSE`.
