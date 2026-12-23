# Night sky (SKY-APP-1)

Ask "what's in the sky tonight?" and Athena opens the sky over you, turns to
the Moon, the planets and the best placed constellations, and tells the Greek
story behind each. It also opens from Explore and from its
star on the main screen.

Other things she answers this way: "where is Jupiter?", "show me Orion",
"can I see Mars tonight?", "what's the moon phase?", "when is the next full
moon / eclipse / meteor shower?", "show me Saturn through a telescope", "show
me the sky on July 20, 1969", and `/sky`.

## Nothing leaves the device

There is no network request, no location permission and no model call. The
place starts as the city your time zone is named after, and the view says so.
That can be hundreds of kilometres off, which shifts rise and set times. Type a
city or coordinates to fix it. It is kept in this app's local storage only.

## What is computed and what is drawn

| Shown | Source |
|---|---|
| 5,044 stars: place, brightness, colour | d3-celestial catalogue, to magnitude 6 |
| 88 constellation figures | d3-celestial |
| Sun, Moon, planets, phases, rise, set, eclipses | astronomy-engine, on the device |
| Milky Way | how many stars Gaia counted in each direction (`scripts/build-milky-way.py`) |
| Close up: size, tilt, turn, phase, rings, Jupiter's moons, eclipse shadows | astronomy-engine, through `closeUp()` |
| Pictures of the Moon and planets | the maps of the Solar system view |
| Light and shade in the Moon's craters | laser heights from NASA's LRO (`scripts/build-moon-relief.py`) |
| Meteor shower peaks | the Sun's longitude at each peak, IMO working list |
| Stories | `ui/sky-lore.mjs`, our own short retellings |

Drawn rather than measured, on purpose:

- In the wide view the Moon and planets are larger than life so they can be
  seen and tapped. Coming closer shrinks them to their true size.
- The band of the Milky Way is measured. The fine grain in it, stars too faint
  for the catalogue, is generated, denser where Gaia counted more.
- The sea, the mountains and the two temples are scenery.

## Look closer

"Look closer" on the Moon, the Sun or a planet shows it as a telescope would at
that moment. The Moon wobbles as it really does and light falls into its
craters from the side the Sun is on. Venus and Mercury show their phases, and
Saturn's rings the tilt they have that day. Jupiter's four big moons stand where
they are, all of them in the picture; "Look closer" once more shows Jupiter
alone. During an eclipse the Earth's shadow crosses the Moon, or the Moon
covers part of the Sun. The Sun is shown as through a dark filter.

Limits: storms on Jupiter drift, so the red spot may really be at another
longitude. Venus has no map, because a telescope sees only its white cloud.
Tests compare this with Galileo's drawings of January 1610, with NASA's list of
lunar eclipses and with the published tilt of Saturn's rings.

It knows nothing about clouds, city lights or buildings, and does not track
satellites or comets. Star motion over centuries is ignored.

## Daylight

If the Sun is up when you ask, she shows the coming night and says so. Where
the Sun never gets far enough down, she says that instead. Scrub the bar, or
press "Run the night", to watch the sky turn. The bar runs from midday to
midday, coloured by how high the Sun is. Press the date to choose another day,
from 1700 to 2199. "What did the sky look like in Chicago on July 20, 1969" and
"show me the night sky over Tokyo" work too. Such a place is not kept as yours.

## Files

- `ui/sky-math.mjs`: positions, words, the request parser. Pure.
- `ui/sky-scene.mjs`: the dome (three.js). Drawing only.
- `ui/sky-land.mjs`: the air, the sea and the mountains.
- `ui/sky-glass.mjs`: the Moon, the Sun and the planets as discs.
- `ui/sky-view.mjs`, `ui/sky.css`: the view.
- `ui/vendor/sky/`: vendored maths and data, rebuilt by
  `scripts/build-sky-data.mjs`.
