# Tuner

Athena listens to an instrument, says which string is being played and which way to turn it, and marks each string in gold once it is right. Ask in the chat, by voice or by typing, or open **Tuner** under **Play**. On the PC and on the phone, with no internet.

Then in the chat, right after it: "now the low E", "it's a ukulele", "stop" (PRESS-NEXT-1, `ui/press-next.mjs`).

And as people say it: "my guitar sounds off", "play the A string" (the note as it should sound), "is that right?", "drop D", "what are the strings on a violin" (PLAY-REAL-1, [INSTRUMENTS.md](INSTRUMENTS.md#said-as-people-say-it-play-real-1)).

- "Tune my guitar", "My ukulele is out of tune", "Guitar tuner"
- "Tune my guitar to drop D", "Tune my guitar half a step down"
- "What note is this", "What note am I singing"
- In the app's other languages too: "Afina mi guitarra", "Stimme meine Gitarre", "Accorde mon violon"

Asked like this, she listens at once. "Open the tuner" only opens the page, with the microphone off. A question such as "how do I tune a guitar by ear" goes to her model.

## How it goes

- Guitar (standard, drop D, half a step down), bass, ukulele, violin, viola, cello, banjo with five strings, mandolin, and **Any note** for everything else.
- The light on the arc says how far off the string is: left is too low, right is too high. The words say **Tighten** or **Loosen**. Within five hundredths of a half step it counts as right, and after half a second of that the string turns gold.
- Press a string to hear how it should sound, and to have her listen for that one alone. That helps when a string is so slack that it is nearer to another. Press it again and she listens for all of them.
- The A above middle C is 440 hertz.

## What is kept

Nothing. The sound is measured on the device about twenty times a second and forgotten. The microphone is open only while the button says **Stop listening**. It closes with the page, when the window is hidden, and after two minutes without a note. A child's profile may use it.

## How it works

- `ui/tuner-pitch.mjs`: finds the pitch by laying the sound over itself (McLeod's method), and `createFollower` decides which string it is and when it is right. No model.
- `ui/tuner-sound.mjs`: the plucked string she plays, worked out at the exact pitch.
- `ui/tuner-source.mjs`: the instruments and the sentences that ask for it. A new instrument is one line there and its name in the five `ui/lang` files.
- `ui/tuner-view.mjs` and `ui/tuner.css`: the page. Echo and noise removal are turned off for the microphone, because they wipe out a held note. While she plays a string she does not listen.
- Talk, her wake word and the spoken answers wait while the tuner listens.

## Proofs

- `node --test tests/tuner.test.mjs`: every string of every instrument, in tune and out of tune, at three recording speeds, is heard to within two hundredths of a half step.
- `NODE_PATH=$(npm root -g) node tests/tuner-browser.mjs <folder>`: the page on a PC and a phone, with the recorded guitar, cello and flute of the Instruments page put out of tune and played into a stand-in microphone.
- Not yet tried with a real instrument, a real microphone or a real phone.
