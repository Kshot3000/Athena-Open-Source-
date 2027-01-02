# Rep counter

Athena counts your exercise through the camera and says the number aloud, so
you can look away from the screen. A person of light on the page does what you
do. Say "count my squats" or "count 20 push-ups", or open **Rep counter** under
My day. The camera starts only when you press **Turn on camera**.

Then in the chat, right after it: "do 3 sets of 10", "now squats", "again", "stop" (PRESS-NEXT-1, `ui/press-next.mjs`).

Also "do squats instead", "count to 20", "15 reps", "how many so far", "it's not counting" (how to stand, for that
exercise), "am I doing it right" (she only counts), "does it record me", "count silently" and "write it down"
(STAGE-TALK-1, `ui/stage-talk.mjs`). Talking never turns the camera on.

## What she counts

| Exercise | Stand or lie | One is |
| --- | --- | --- |
| Squats | Facing her or sideways, seen from head to toe | Down until the knees bend well, and up again |
| Up from a chair | The chair sideways to her | Sitting, then standing |
| Lunges | Sideways, seen from head to toe | Down and up, either leg |
| Push-ups | On the floor, best sideways | Shoulders down toward the hands, and up again |
| Sit-ups | Lying, best sideways, knees bent | All the way up; a small crunch does not count |
| Jumping jacks | Facing her | Arms up and down again |
| Plank | On the floor, sideways | Seconds, for as long as the body is straight |

With a goal she stops by herself when you reach it. **Write it down** puts the
set into Keep track; nothing is written down without that press.

## Privacy

- Pictures are read on the device, one small frame at a time, and dropped.
  Nothing is saved or sent, and no microphone is used.
- The camera turns off with **Done**, at the goal, when the page closes, when
  Athena is hidden, or after two minutes with nobody in the picture.
- It is closed in Kids' corner.

## How well it counts

Tried on 25 December 2026 on short films of real people from two public research
collections (UCF101 and HMDB51), at 12 pictures a second, against a count by eye:

- **Squats:** 12 of 13 films right. In the other the body was half hidden, and 1 of 3 was missed.
- **Jumping jacks:** right in all 11 films where the person faced the camera. In 2 dark films taken from the side it
  counted nothing.
- **Push-ups:** right in most of 13 films. Filmed from the front it missed one.
- **Sit-ups:** 5 of 6 films right. Small crunches were left out, as they should be.
- **Lunges:** only 4 films. Three counts were plausible; in one the body was not found.
- **Up from a chair and plank:** no film of a real person; only the drawn figure.

It has not been tried with a live camera on a real PC or phone. Loose clothes, a
dark room and a body cut off by the edge of the picture make it worse. It sees
one person, up to about 4 meters (14 feet) away. It counts; it does not judge
whether a movement is safe or right for you.

## How it works

- `ui/pose-worker.mjs` runs Google's MediaPipe Pose Landmarker (lite, Apache-2.0,
  5.8 MB, `ui/vendor/pose/`) off the main thread, in the MediaPipe 0.10.35 that
  hand control already ships. Do not upgrade that one: later versions report
  usage to Google. The worker refuses every address but the app's own.
- `ui/reps-count.mjs` turns the 33 points into one number for each exercise (a
  knee's bend, or how high the shoulders are over the hands). One repetition is
  that number falling past a low mark and rising past a high one.
- `ui/reps-body.mjs` draws the person of light with the body from
  [Workouts](WORKOUTS.md). `ui/reps-view.mjs` is the page.
- `tests/reps.test.mjs` counts drawn people. `tests/reps-browser.mjs` drives the
  page, and with `REPS_FILM=<film> ONLY=film` it plays a film to the real tracker.
