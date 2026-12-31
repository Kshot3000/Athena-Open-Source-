# Workouts

Workouts and stretches that Athena leads. A figure of light shows each move, the ring on the floor and a large number show the time that is left, and she says what comes next. Ask in the chat, by voice or by typing, or open **Workouts** under **My day**. On the PC and on the phone, with no internet.

- "Give me a 7 minute workout", "Work out with me"
- "A quiet 10 minute workout", "Stretch with me", "I need a desk stretch"
- "Easy chair exercises for my mom"
- "Leg day workout", "10 minute ab workout", "Chest and arms workout, no equipment"
- "I want to stretch my back", "I have 15 minutes to exercise", "Let's do some cardio"
- "Do some yoga with me": she says that she knows no whole class, and leads slow stretches
- Afterwards: "make it easier", "harder", "10 minutes", "now my legs", "in a chair instead", "again"
- In the app's other languages too: "Mach ein 10-Minuten-Workout", "Dame un entrenamiento de 5 minutos"

"Show me your workouts" only opens the page. A question such as "what helps for bad knees" or "make me a plan for the week" goes to her model.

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
- `ui/workout-figure.mjs`: finds knees and elbows from where hips, feet and hands are, so limbs keep their length, and draws the figure on a plain canvas without the graphics chip. `SIDE` and `FRONT` are the outline of the body, `MUSCLES` says what a word in `uses` lights up. The whole body is painted again and again, each time a little narrower and deeper blue, so the light stands on its edges and no joint shows.
- `ui/workout-plan.mjs`: which move comes when. `ui/workout-source.mjs`: the sentences that ask for it.
- `ui/workout-view.mjs` and `ui/workout.css`: the page.

After a workout, "start" opens it again, and "no jumping" keeps one that has none (NEXT-SENTENCE-1).

## Proofs

- `node --test tests/workout.test.mjs`
- `NODE_PATH=$(npm root -g) node tests/workout-browser.mjs <folder>`: whole workouts on a PC and a phone with the clock moved on, and every move whole on the picture.
- `ONLY=voice` runs the spoken orders with scripted hearing.
- Not yet tried on a real PC or phone, nor heard with her real voice.
- `node --test tests/next-sentence.test.mjs` and `tests/follow-on-browser.mjs` have the second sentences of a conversation.
