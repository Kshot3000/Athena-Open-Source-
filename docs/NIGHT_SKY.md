# Night sky (SKY-APP-1)

Ask "what's in the sky tonight?" and Athena opens the sky over you, turns to
the Moon, the planets and the best placed constellations, and tells the Greek
story behind each. It also opens from Explore and from its
star on the main screen.

Then in the chat, right after it: "which one is the brightest", "when does it set", "where do I look", "what about Mars" (PRESS-NEXT-1, `ui/press-next.mjs`).

Other things she answers this way: "where is Jupiter?", "show me Orion",
"can I see Mars tonight?", "what's the moon phase?", "when is the next full
moon / eclipse / meteor shower?", "show me Saturn through a telescope", "show
me the sky on July 20, 1969", and `/sky`.

## Questions with an answer of their own (SKY-WORDS-1)

These are answered in words first, and the view turns to what they are about:

| Ask | Answer |
|---|---|
| "is it a full moon tonight", "is there a full moon on Halloween" | yes, almost or no, how much is lit, and when the next one is |
| "when is the next new moon / supermoon / blue moon", "full moon in March" | day, time and how many days away |
| "what time does the moon rise", "why can't I see the moon" | rise and set, and the reason |
| "when can I see Saturn", "what time can I see Mars tomorrow night", "when does Venus rise" | from when until when it is high enough in the dark, where to look, or from which date it comes back |
| "what planets can I see tonight" | all of the night's planets with their times, not only those up at this minute |
| "what's that bright star in the west", "what's next to the moon" | the brightest point there now, and the next one |
| "is there a meteor shower tonight", "when are the Perseids" | yes or no, the peak, and whether the Moon disturbs |
| "when is the next total solar eclipse" | the date, where the path lies and what is seen from here |
| "when is the winter solstice", "first day of spring" | day, time and length of the day, by the hemisphere |
| "when is it dark enough to see stars", "can I see the milky way tonight" | times by the Sun's height, and the Moon's light |

A day ("tomorrow night", "on Friday", "January 15") and a large city ("in
Sydney") can be part of the question, and "what about tomorrow?" or "and
Mars?" follows it. Where a name is also an ordinary word (Leo, Phoenix), a
"when can I see" stays with her model, because it may be a person.

"Can be seen" means: high enough (6 degrees for the bright ones, 10 to 20 for
faint ones) while the Sun is far enough down for that brightness. These
limits are our own rule of thumb. A supermoon is a full Moon nearer than
362,000 km. Total eclipses of the Sun are a list to 2045, each one checked in
the tests against astronomy-engine.

## What people say next (SKY-TALK-1)

After an answer about the sky she goes on with it, without her model: "do I need binoculars", "is it a planet or a star",
"can I see its rings", "what time is best", "how many will I see", "how long does it last", "is it safe to look at", "what's it
called" for a full Moon, and "remind me that night". "Is it going to be cloudy" goes to the weather. How long it is light,
whether the days get longer and "I'm a Leo, where is it" are understood as a first sentence too. `ui/sky-talk.mjs` reads them,
`ui/far-does.mjs` does them. English only. Proof: `tests/far-talk.test.mjs`, `tests/far-talk-browser.mjs`.

## When the space station passes over you (STATION-PASS-1)

"When can I see the space station", "is the ISS visible tonight", "ISS passes this week", "when does the space
station fly over Fresno", "remind me when the space station passes over". She tells the day and the time, for how
long, from where to where, how high and how bright, and names a better pass when the next one is short or low. Night
sky opens with its way drawn across the stars and plays the pass twenty times as fast. The other passes stand in its
card and open with a press. **Coming up** and the **Find** field have it too.

After that: "what about tomorrow", "and the one after that", "where do I look", "how long will it be visible", "do I
need a telescope", "remind me 15 minutes before", "I'm in Milwaukee". A reminder is set for that one pass.

- A pass counts when the station stands at least 10 degrees over the horizon and reaches 15, the Sun is more than 6
  degrees below the horizon there, and still shines on the station. Such nights come in runs of a week or two, so "not
  in the next 10 days" is a common and true answer. North of about 62 degrees it never comes high enough.
- The orbit comes from CelesTrak, the same file the World globe uses, at most every six hours. It is the only thing
  Night sky fetches, and only when the station is asked for. CelesTrak is not told the place; the passes are worked
  out on the device. A town that is not in the app's own list of cities is looked up by its name at Open-Meteo, as
  for the weather.
- The place is the one set in Night sky, else the one kept for the weather, else the city of the time zone. The last
  one is said, because a few hundred kilometres change the answer.
- Looked at 10 days ahead, because the station is pushed higher now and then. With an orbit older than three days she
  says that the times can be off, and after two weeks she doesn't use it.
- Checked against PyEphem with the same orbit: seven cities over ten days, 22 passes by our own count and 23 by
  PyEphem's. The one that differs lasts a minute, right at the limit. Starts and ends were at most 15 seconds apart.
  Never compared with the real sky.
- Questions are understood in English only. A child's profile has no internet, so it says that a grown-up can look.
- `ui/station-ask.mjs` reads the questions, `ui/station-pass.mjs` works out the passes and the words. Proofs:
  `node --test tests/station-pass.test.mjs`, `NODE_PATH=$(npm root -g) node tests/station-pass-browser.mjs <folder>`.

## Nothing leaves the device

But for the space station's orbit, there is no network request, no location permission and no model call. The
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
- The sea, the mountains and the two temples are scenery. SKY-HEADLAND-1: each temple stands on a headland with
  cypresses and a stair, one picture (`ui/assets/olympus/headland.webp`) made by `release/olympus/headland.py`: above by
  daylight, below by its own lamps, so the page lights it by the Sun, the Moon and the lamps. It lies mirrored in the
  water. Because it is scenery, the near one stands a little to the right of wherever the sky opens (`bay` in `lookAt`).
- SKY-DEEP-1: the Milky Way's faint winter side is lifted and its heart is held back, so neither is black nor flat.
  Stars brighter than magnitude 2.2 have four fine pointed rays. Their places, order of brightness and colors stay the
  catalogue's.

- Since SKY-GLOW-1 the night is a deep blue, lighter and greener toward the horizon, as airglow makes it. The
  band's brightness is measured, its tint is drawn: blue at the edges, gold at the heart. Mist lies where the
  mountains meet the sea, and the lamps of the two temples lie on the water.
- Now and then, on a PC, a shooting star falls for half a second. It is scenery and says nothing about showers;
  with reduced motion there is none.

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
comets or satellites other than the space station. Star motion over centuries is ignored.

## Daylight

If the Sun is up when you ask, she shows the coming night and says so. Where
the Sun never gets far enough down, she says that instead. Scrub the bar, or
press "Run the night", to watch the sky turn. The bar runs from midday to
midday, coloured by how high the Sun is. Press the date to choose another day,
from 1700 to 2199. "What did the sky look like in Chicago on July 20, 1969" and
"show me the night sky over Tokyo" work too. Such a place is not kept as yours.

## Files

- `ui/sky-math.mjs`: positions, words, the request parser. Pure.
- `ui/sky-words.mjs`: the questions in the table above, read and answered. Pure.
- `ui/sky-scene.mjs`: the dome (three.js). Drawing only.
- `ui/sky-land.mjs`: the air, the sea and the mountains.
- `ui/sky-glass.mjs`: the Moon, the Sun and the planets as discs.
- `ui/sky-view.mjs`, `ui/sky.css`: the view.
- `ui/vendor/sky/`: vendored maths and data, rebuilt by
  `scripts/build-sky-data.mjs`.
