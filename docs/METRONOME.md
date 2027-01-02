# Metronome

A steady beat to practice to, on the PC and on the phone, with no internet. Ask in the chat, by voice or by typing, or open **Metronome** under **Play**.

- "Metronome at 90", "Start a metronome at 120 bpm in 3/4", "Click track at 140"
- "Metronome at 60 with triplets", "Start the metronome in waltz time"
- "Start a metronome at 60 and speed up to 120"
- In the app's other languages too: "Metrónomo a 90", "Metronom mit 120", "Lance le métronome"

Asked like this, it beats at once. "Metronome" or "open the metronome" only opens the page. While it beats, say "a little faster", "slower", "set it to 100", "in three", "stop" or "start again". These words don't go into the chat.

Then in the chat, right after it: "faster", "make it 120", "3 4 time", "stop it" (VIEW-NEXT-1, `ui/view-next.mjs`).

And as people say it: "keep time for me at 88", "too fast", "make the click softer", "what is 3/4 time", "what tempo is a march". "For 10 minutes" makes her offer a timer beside it; she does not set one unasked (PLAY-REAL-1, [INSTRUMENTS.md](INSTRUMENTS.md#said-as-people-say-it-play-real-1)).

## On the page

- The speed goes from 30 to 250 beats a minute: the two round buttons (hold them for more), the slider, or the up and down keys. The word beside it is what musicians call that speed.
- **Tap the speed**: tap in time with a song, or press T, and it takes over your speed.
- One light for each beat of the bar, up to twelve. Press a light to make that beat strong, plain or silent.
- **Clicks to a beat** adds clicks between the beats: 2 for eighth notes, 3 for triplets, 4 for sixteenths.
- **Get faster little by little** adds 5 every 4 bars, up to a goal you choose.
- In 6/8 it counts six beats, and the speed is the speed of those six.
- With less motion chosen, the rod stands still and only the lights move.

Nothing is stored, sent or listened to. The page keeps its settings until Athena closes. On the PC the beat goes on when another program is in front. On a phone it ends when Athena is put away, and the screen stays on while it beats.

## How it works

- `ui/metronome-beat.mjs`: when each click comes, and the speed of taps. Only arithmetic.
- `ui/metronome-sound.mjs`: the three sounds, worked out and not recorded.
- `ui/metronome-source.mjs`: the sentences that ask for it, and those said while it runs.
- `ui/metronome-view.mjs` and `ui/metronome.css`: the page. Clicks are handed to the sound card a fifth of a second ahead (2.5 seconds with the window away), and the picture follows the sound card's clock.

## Proofs

- `node --test tests/metronome.test.mjs`: no drift in ten minutes, changes in the middle of a bar, taps, and the sentences.
- `NODE_PATH=$(npm root -g) node tests/metronome-browser.mjs <folder>`: the page on a PC and a phone, with every click's moment checked, and by voice with scripted hearing.
- Not yet heard on a real PC or a real phone, nor with a real voice over the clicks.
