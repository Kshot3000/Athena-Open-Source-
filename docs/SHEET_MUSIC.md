# Sheet music

96 old songs, hymns and carols as notes that Athena plays while they light up. Ask for one in the chat, or open **Sheet music** under **Play**. On the PC and on the phone, with no internet and no model.

Then in the chat, right after it: "play it", "slower", "a bit higher", "stop", "print it" (PRESS-NEXT-1, `ui/press-next.mjs`).

And as people say it: "that's too hard" (an easier one), "the next one", "can I play it on the violin", "make it bigger" (PLAY-REAL-1, [INSTRUMENTS.md](INSTRUMENTS.md#said-as-people-say-it-play-real-1)).

- "Show me the sheet music for Amazing Grace", "Lyrics to Silent Night", "What are the words to Auld Lang Syne?"
- "Guitar chords for Amazing Grace" shows the strings and frets
- "Play Joy to the World", "Sing Happy Birthday with me" (she plays the tune; she does not sing)
- "Christmas sheet music", "Open the hymn book"

"Play Silent Night" and the other tunes of the [instruments](INSTRUMENTS.md) still open the instruments, and a song in the owner's own [music](MUSIC.md) comes before both. When a song is not here and "sheet music" was asked for, she says so.

## The page

- **Hear it** plays the song on the recorded piano, harp, guitar, flute, cello or xylophone. Press any note to begin there.
- **Key** moves everything up or down, the notes, the letters and the sound. **Speed** goes from half to one and a half.
- **All parts** shows the four voices of a hymn; without it there is the tune alone. **Note names** writes the letter at every note. **Guitar tab** writes strings and frets under the tune.
- The box with the verses chooses one verse, all of them, or no words.
- **Save as PDF** gives the page for printing, as it is shown, on Letter where that is used and A4 elsewhere.
- **Open a file** reads a song in ABC, the plain text in which musicians share tunes (`.abc`).

A song that runs only a few bars onto another page is drawn up to a quarter smaller, so that it fits on one page less (`musicSize`).

## What is kept

Nothing is stored or sent. A file that was opened stays on the device and is gone when Athena closes.

## Where the songs come from

- 67 hymns and carols are the scores of the Open Hymnal Project, each of which says that it is in the public domain. They were taken from a copy at Hugging Face, because the project's own site could not be reached when this was made. Scores that may still be protected somewhere were left out; `scripts/build-songbook.mjs` says which.
- 29 folk songs, songs for children and classical themes were written out for Athena from tunes in the public domain, as a melody with chords.
- Newer songs are not here because they belong to their writers.

## How it is built

- `ui/vendor/abcjs/`: abcjs 6.7.3 (MIT), 514 KB, draws the notes. It loads when a song is first opened. Its own player is never started, since that would load recordings from another site.
- `ui/songbook-source.mjs`: the sentences that ask for a song, and the score as text. `ui/songbook-list.mjs`: the songs.
- `ui/songbook-view.mjs` and `ui/songbook.css`: the page. It plays through `ui/instrument-sound.mjs`.

## Checking it

- `node --test tests/songbook.test.mjs` reads every score: no complaint from the program, whole bars, a word under each note, the same notes however the lines are broken.
- `NODE_PATH=$(npm root -g) node tests/songbook-browser.mjs <folder>` plays, changes key and speed, and saves a PDF at five sizes, one of them in German.

Not yet heard on a real PC or a real phone, and not yet printed on paper. No musician has read the 29 songs written here.
