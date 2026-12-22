# Hand control

Turn, zoom and open things in the air, through the camera. Say "turn on hand
control", or use the menu or its orb. The camera starts only when you press
**Turn on camera**.

## Gestures

| Do this | What happens |
| --- | --- |
| Hold up an open hand | A light in the shape of your hand follows it |
| Pinch and let go | Opens an orb, or picks a place, star, atom or chess square |
| Pinch or make a fist, then move | Turns the Constellation or the open view |
| Let go while moving | Throws it, and it glides to a stop |
| Pinch with both hands and spread or close them | Zooms |
| Pinch on a view's × | Closes it |

It works in the Constellation, World, Night sky, Solar system, Molecules,
Graphs, Chess and Last 30 days.

## What it can never do

A hand can reach only the Constellation, the drawing in an open view, and that
view's Close button (`pickOnPage` in `ui/hand-driver.mjs`). Approvals, consent
questions, settings and the Ask bar are out of reach: a wave is never consent.

## Privacy

- Pictures are read on the device, one small frame at a time, and dropped.
  Nothing is saved or sent. The badge shows the hands' outline, not the picture.
- The badge is on screen for as long as the camera runs. The camera turns off
  with **Stop**, when Athena is hidden, or after two minutes without a hand.
- The tracker is Google's MediaPipe, pinned to 0.10.35. **Do not upgrade it to
  1.0.0 or later without care:** those versions send usage reports to Google
  every minute. The worker also refuses every address but the app's own.

## How it works

- `ui/hand-worker.mjs` runs the tracker off the main thread. The page's
  security policy is unchanged: WebAssembly runs only in this worker.
- `ui/hand-source.mjs` decides whether a hand holds or aims, and follows it.
- `ui/hand-driver.mjs` turns hands into the pointer events a mouse sends, so a
  new view with a canvas works by itself.
- `ui/hand-view.mjs` owns the camera, the lights and the badge.

## Checked, and not checked

Thresholds were set on 162 photographs, so these figures are not an independent
test. The tracker found a hand in 149 of them. Of those, 47 of 48 pinches and
fists were read as holding, and 5 of 89 open or pointing hands were too, which
is why a hold must last two frames. The other 12 were thumbs-up, which mostly
counts as a fist.
`tests/hands-browser.mjs` drives the Constellation, Molecules, World and Chess
in Chromium with drawn hands, and loads the real tracker under the app's own
security policy.

Not yet tried: a person at a real webcam, the installed Windows and Android
apps, speed on an ordinary PC while the model is answering, and how well it
holds up across skin tones, gloves, dim rooms and distance.
