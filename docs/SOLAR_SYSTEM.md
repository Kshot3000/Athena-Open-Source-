# Solar system

Say "show me the solar system", "take me to Saturn" or "compare the sizes of the
planets", and Athena flies there. It also opens from the menu and from its own
orb. It works offline and uses no language model.

## Using it

- Tap a planet, or type its name. Drag to look around; pinch or use the wheel to zoom.
- Let time run: an hour, a day or a month every second. **Now** comes back to this moment.
- **True sizes** stands everything side by side at its real size, with the edge of the Sun.
- **Talk me through it** is a tour of the whole system, or of one planet and its moons.
- "Show me Saturn" on its own still opens the Night sky, which shows where to look for it.

## What is real

- Where each planet and moon is, which way its axis points, and which side faces
  the Sun, worked out for the moment shown by astronomy-engine (MIT) in
  `ui/solar-source.mjs`. Day and night, Saturn's ring shadows and the stars
  behind follow from that.
- Distances and light times are worked out for that moment. Other facts are
  fixed text in the same file.

## What is not

- Distances and sizes on the map are squeezed, because at true scale every
  planet would be too small to see. Close to one planet, the others are drawn smaller still.
- Earth has no clouds, and Venus is shown as radar sees the ground.
- Parts of Pluto, Io, Europa, Ganymede and Callisto that no spacecraft has
  photographed well were filled in by an image model. The view says so there.
- At a month a second the planets turn more slowly than they should, to avoid flicker.
- Only the Moon and Jupiter's four large moons are included. Titan is not:
  astronomy-engine gives no position for it.

Picture makers and licences: `ui/vendor/planets/LICENSE`.
