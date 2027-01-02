# Workouts

Workouts and stretches that Athena leads. An athlete of white marble shows each move, the muscles at work in gold leaf, the ring on the floor and a large number show the time that is left, and she says what comes next. Ask in the chat, by voice or by typing, or open **Workouts** under **My day**. On the PC and on the phone, with no internet.

- "Give me a 7 minute workout", "Work out with me"
- "A quiet 10 minute workout", "Stretch with me", "I need a desk stretch"
- "Easy chair exercises for my mom"
- "Leg day workout", "10 minute ab workout", "Chest and arms workout, no equipment"
- "I want to stretch my back", "I have 15 minutes to exercise", "Let's do some cardio"
- "Do some yoga with me": she says that she knows no whole class, and leads slow stretches
- Afterwards: "make it easier", "harder", "10 minutes", "now my legs", "in a chair instead", "again"
- In the app's other languages too: "Mach ein 10-Minuten-Workout", "Dame un entrenamiento de 5 minutos"

"Show me your workouts" only opens the page. A question such as "what helps for bad knees" or "make me a plan for the week" goes to her model.

## Said as people say it

WORKOUT-TALK-1, in English only. Before a workout, right after one, and by voice in the middle of one.

- A move by its name opens the page on it and says how it goes: "How do I do a squat", "Show me a lunge", "What are mountain climbers", "What muscles do squats work", "I can't do push-ups" (an easier one, or a workout without)
- Something left out: "Workout without squats", "10 minute standing workout", "No push-ups", "Nothing on the floor", "Put the squats back". Others take the place, the minutes stay. It holds until another workout is asked for by its name.
- "No squats, my knees hurt" takes the gentle kind, without squats, lunges and what is done on the knees. "My knees hurt" alone stays a question for her model.
- Lengths and occasions: "An hour workout" (30 minutes is the longest, and she says so), "Warm up with me before my run", "Cool down stretches after my run", "Exercises for my desk job"
- About the one on the page: "What moves are in it", "How long is it", "Do I need a mat", "What does it work", "Something else", "Pick a workout for me", "What workouts do you have"
- After it: "That was hard", "I'm done", "Write it down", "How many calories did I burn", "Do this every day at 7". She writes down only minutes that were really done, once, and after "I'm done" she asks first.
- "30 second plank" sets a timer with that name.
- With Talk on, in the middle: "What's next", "How many more", "I can't do push-ups", "What does this work", "Start over", "Stop talking". "Ouch" pauses. "My chest hurts" pauses and goes to her careful answers.

Calories are a range from the 2024 Compendium of Physical Activities (pacompendium.com), for the weight in Keep track or for 155 pounds.

## How it goes

- Four kinds: **Energetic**, **Gentle** (no jumping), **In a chair** and **Stretches**, 3 to 30 minutes. 43 moves, none needs equipment.
- **All**, **Legs**, **Abs**, **Arms** (with chest and shoulders), **Back** or **Cardio**: what the moves between the first and the last one are for. Asked for two parts, they take turns. Exercises for the back alone begin gently. Pain is a question for her model, not a reason to start.
- The minutes asked for are the minutes it takes, pauses and all. Eight seconds for getting ready come on top.
- Each workout begins with something light and ends with a stretch. The muscles that work are gold: the front of the thigh in one move, the back of it in another.
- **Pause**, **Back**, **Skip**, **Her voice** on or off, **End workout**. On the PC: the arrows go on and back, the space bar pauses when no button has the focus, Escape ends the workout. It pauses by itself when the window is hidden.
- With Talk on, say "pause", "go on", "skip", "back", "stop", "how much longer" or "how do I do this". These words also work in the app's other languages and are not written into the chat.
- Asked by typing, she speaks only if her voice is on for answers. Started with the button, she speaks.
- With motion off, the figure changes from pose to pose and does not move between them.

The moves are common ones, put together by the makers of the app. They are not medical advice, and no trainer or doctor has checked them. The page says when to stop.

## What is kept

Nothing by itself. **Write it down** adds the minutes to **Keep track** as exercise. The page sends nothing. A child's profile may use it, without that button.

## How it works

- `ui/workout-moves.mjs`: every move as poses, and the four kinds. A new move is a few lines there and its two texts in the five `ui/lang` files.
- `ui/athlete.mjs`: the athlete in 3D (WebGL), bent to the joints of a pose, with his curls, shorts, veins and gold leaf. His body is `ui/assets/athlete.bin`, made by `release/athlete.py` from MakeHuman's (CC0). Without WebGL the flat figure below is drawn.
- `ui/workout-figure.mjs`: finds knees and elbows from where hips, feet and hands are, so limbs keep their length, and draws the figure on a plain canvas without the graphics chip. `SIDE` and `FRONT` are the outline of the body, `MUSCLES` says what a word in `uses` lights up. The whole body is painted again and again, each time a little narrower and deeper blue, so the light stands on its edges and no joint shows.
- `ui/workout-plan.mjs`: which move comes when. `ui/workout-source.mjs`: the sentences that ask for it.
- `ui/workout-view.mjs` and `ui/workout.css`: the page.
- `ui/workout-real.mjs` reads what people say around a workout, `ui/workout-does.mjs` does it and answers from the plan. `movesLeft` in the plan fills the gaps of what is left out.

After a workout, "start" opens it again, and "no jumping" keeps one that has none (NEXT-SENTENCE-1).

## Proofs

- `node --test tests/workout.test.mjs tests/workout-real.test.mjs`
- `NODE_PATH=$(npm root -g) node tests/workout-real-browser.mjs <folder>`: the same talks in the app, on a PC and a phone, and by voice.
- `NODE_PATH=$(npm root -g) node tests/workout-browser.mjs <folder>`: whole workouts on a PC and a phone with the clock moved on, and every move whole on the picture.
- `ONLY=voice` runs the spoken orders with scripted hearing.
- Not yet tried on a real PC or phone, nor heard with her real voice.
- `node --test tests/next-sentence.test.mjs` and `tests/follow-on-browser.mjs` have the second sentences of a conversation.
