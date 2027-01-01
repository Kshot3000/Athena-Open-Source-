# Music

Say "play some music" and Athena makes up a piece for you on this device. Say
"play my music" for your own songs, or open **Music** to choose. The sound is
drawn full screen as it plays.

## What you can do

- **Made up for you.** Four moods: Calm sea, Night over Olympus, Morning light
  and Deep focus. Each is composed when you choose it and lasts two to three and a half
  minutes. When it ends she makes up another. "Play some music for sleeping",
  "something cheerful" or "music while I work" pick the mood.
- **Sounds to rest by.** Rain, sea waves, white noise and brown noise, which is deep like a fan.
  "Play rain", "ocean sounds", "white noise". They go on until you stop them.
- **It stops when you say.** "Play rain for 30 minutes", "play music until 11", "stop the music in 20
  minutes", or, while something plays, "set a sleep timer for an hour". The clock button on the page
  does the same. The last 20 seconds get softer, then it is quiet: nothing rings. "Until I fall asleep" is 45 minutes. "When will
  the music stop" tells you, and "cancel the sleep timer" lets it go on.
- **Pieces she knows.** Bach's Prelude in C, Pachelbel's Canon in D, the
  first part of Für Elise, Brahms' Lullaby, Greensleeves, Ode to Joy and Amazing Grace.
  "Play some classical music", "piano music", "something by Beethoven" and "lullabies" find them.
- **Your songs.** Choose them or drop them on the page: MP3, M4A, FLAC, WAV, OGG
  and Opus where the system can decode them, up to 80 MB each. On a PC you can
  give her one folder with music; she keeps the choice, lists up to 5,000 songs below it and
  finds them by name: "play Hello by Adele".
- Play, pause, skip, shuffle, repeat one, move through the song, set the volume,
  see what comes next. By voice or typed: "pause the music", "next song", "turn it down",
  "what song is this".
- **Talk to it as you would to a person.** While something plays: "turn it down a bit", "way louder", "volume 50",
  "mute", "play that again", "repeat this song", "skip ahead 30 seconds", "play something else", "what's the next song".
  While her music can be heard "volume" means the music. Say "turn the computer volume up" for the speakers.
- **Say it the way you would at home.** "I can't sleep, play something", "turn it down, I'm on the phone" and then "turn it back up",
  "add ten more minutes", "play more like this", "then play Hurt", "start it again" after it stopped. Of your own songs: "what songs do
  I have", "do I have any Johnny Cash", "play Adele and Queen". A slip of the hand in a name ("bohemian rapsody") is forgiven.
- **A song she has not.** "Play Hello by Adele" is found in your own files first. Without them she says that
  she has no music service and offers to look on YouTube in your browser. "Yes" opens that search, and so does
  "play Hello by Adele on YouTube".
- Six visuals in Athena's blue and gold. **Change by itself** moves to the next every 28 seconds.
- On a PC the music goes on when you close the view, with a small player beside
  the chats. On a phone closing the view stops it.
- The controls fade while music plays. Move the pointer or touch to bring them back.

## How it works

- `ui/music-pieces.mjs` holds the pieces as notes and composes the moods: chords
  from a small set of moves, a melody that lands on them, and a tempo that breathes.
  The classics are written out from the public-domain originals; the arrangements are Athena's.
- `ui/music-mixer.mjs` plays those notes with the recordings of real instruments
  that the [Instruments view](INSTRUMENTS.md) uses, and adds a hall. It runs in a
  worker (`ui/music-worker.mjs`), so nothing waits for it, and the next piece is ready before this one ends.
- `ui/music-sounds.mjs` works out rain, waves and noise from chance in the same worker: one minute whose
  end runs into its beginning. No recordings are used.
- `ui/music-talk.mjs` reads what is said to the music. It is asked after nearly everything else, so "stop" or "turn it off" are about
  the music only when nothing else took them, and words that fit a story as well, such as "start over", only right after the music was spoken of.
- `ui/music-real.mjs` (MUSIC-REAL-1, English) is asked first and knows how people talk: a reason around an order ("turn it down, I'm on
  the phone"), what is meant by "then play Hurt", "add ten more minutes" or "start it again", and what the owner has ("do I have any
  Johnny Cash"). Short words count only right after an answer about music. What the older readers know already it hands to them.
- `ui/music-until.mjs` reads when the music is to stop. The player holds the time; it is not a reminder and ends when the music does.
- `ui/music-tags.mjs` reads names, makers and covers out of the files (ID3, FLAC,
  Ogg, MP4). Every length is checked, because files come from strangers.
- `src-tauri/src/music_folder.rs` reads the one chosen folder: sound files only,
  only below it, links not followed. Songs that are still in a cloud folder are
  listed but not fetched until you play them.
- Drawing is by [Butterchurn](https://github.com/jberg/butterchurn) (MIT), the
  WebGL version of MilkDrop. `scripts/build-visualizer.mjs` builds the vendored
  copy and removes its use of `eval`, which the app does not allow.
- The scenes in `ui/music-scenes.mjs` were written for Athena. MilkDrop's
  community presets are not included because their authorship and licences are unclear.

- What a list shows (MUSIC-3D-1): each of the four moods has a painted cover, every other piece and sound a 3D thing on
  blue enamel (`art` in `music-pieces.mjs` and `music-sounds.mjs`), a song of yours its own cover or a record. `release/abilities/songs.py`
  draws them in Blender into `ui/assets/music`. On a PC the words stand on the cover, on narrower windows below it.
- All visuals take their colors from one place, `paint` in `music-scenes.mjs`. After a change there, take the six small
  pictures in `ui/assets/music` again from the running visuals.

## Privacy and comfort

- Songs are decoded in memory. They are not copied, saved or sent, and nothing is
  looked up. The model never hears of the folder. **Forget the folder** drops the choice.
- The microphone is not used. The music falls silent while you talk to her, take
  meeting notes or translate, and drops while she speaks.
- Brightness follows the smoothed level of the music, not single beats, so nothing is meant to flash.
- With motion paused the picture holds still, already full grown, and the music goes on.

## Limits

- A style she has not, such as jazz, and a sound she cannot make, such as thunder, is said so. An own song by that name plays first.
- A song's name is known by its form ("… by …", a title in capitals, some famous names). In small letters it is asked last, after every game and tool, and a single word only right after an answer about music.
- She keeps no playlists. "Make a playlist with Adele and Queen" plays everything of theirs, mixed. "Make me a playlist for the road" gets ideas from her model.
- One thing plays at a time: a tune on the instruments or in the songbook pauses the music, and rain and piano together do not go.
- An alarm cannot start music. She offers a normal one.
- The end is kept by the app: a PC that sleeps stops the sound itself, and the end passes while it sleeps.
- How the four sounds are to the ear was not judged by a person yet.
- No streaming services. A named artist or song plays only from your own songs.
- In a child's profile the folder is a grown-up's choice; single songs still work.
