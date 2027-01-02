# Human body

Say "show me the human body", "show me the heart", "where is the pancreas" or
"show me the skeleton", and Athena opens a body in 3D that you can take apart. It
also opens from the menu and from its own orb. It works offline and uses no
language model.

Then in the chat, right after it: "what does it do", "and the lungs", "take it apart" (PRESS-NEXT-1, `ui/press-next.mjs`).

## Using it

- The buttons show everything, or only muscles, bones, blood vessels, brain and
  nerves, or organs. The skin stays as a glass outline.
- Point at a piece for its name. Tap it for its size and what it is part of.
  **Show only this** brings it close, with the rest as an outline around it.
- **Look inside** is a round lens that follows the pointer and cuts away the
  muscles. **Look deeper** cuts away the bones too, down to the beating heart.
- "Where is my appendix" shows a part in its place, lit, with the bones and organs around it faint. "Show me the liver"
  still shows it alone and large.
- Talk on about what you see (BODY-TALK-1, `ui/body-talk.mjs`): "how big is it", "which side is it on", "can you live
  without it", "what's the longest one", "turn it around", "zoom in", and "I don't know" or "next" in the quiz. "It hurts
  there" is never answered from this page: it goes to what she knows about symptoms and emergencies.
- **Pull apart** slides the pieces away from each other.
- **Find** takes everyday names (shin bone, kneecap) and medical ones (tibia).
- Drag to turn, pinch or use the wheel to go nearer, and drag with two fingers,
  or with Shift, to move sideways.
- **Talk me through it** goes through the body layer by layer, or tells about the
  part on screen.
- **Quiz me** names eight things, one after another, and you tap them. "Quiz me on
  the bones" and "test me on my muscles" work too.

## Four journeys

A light travels through the body, and Athena tells what happens at each stop:
**Follow your food**, **Follow a breath**, **Follow your blood** and **Follow the
light**. "Show me how digestion works", "show me what happens when I breathe",
"show me how blood flows" and "show me how my eyes work" start them. The way of
the light is worked out from the pieces themselves (`ui/body-paths.mjs`): the
middle line of each tube, joined end to end.

## The pictures in the list

Each part and journey has a small picture of itself (BODY-FACES-1, `ui/assets/body/list.webp`), drawn by the
view's own scene from this very body. After a part is added to `STOPS`, run `release/body_pictures.mjs` again.

## What moves

The heart beats once a second and the chest breathes fifteen times a minute, as in
an adult at rest. The small chambers squeeze first, then the big ones. Each beat
runs out along the arteries, about four times slower than in life, so that it can
be seen. With motion turned off in Settings, and on a phone, all of it holds still.
None of this is measured from anyone.

## How it is drawn

All pieces share one mesh, and small tables say how each one looks and what it is
made of (`ui/body-scene.mjs`). Muscles get fibres along the way they are long, and
turn into white tendon at both ends. A lamp throws real shadows, and soft shade
gathers where things touch (`closeness` in `ui/stage-kit.mjs`, free for other
views through `finishing({ close })`). A phone gets neither.

## Where it comes from

- The shapes are BodyParts3D (© The Database Center for Life Science, CC BY 4.0),
  as prepared by Human Atlas. The view shows this credit.
- `scripts/build-body.mjs` packs 2,227 pieces and about 850,000 triangles into
  2.5 MB. The browser unpacks them itself, so there is no decoder.
- The short descriptions were written for Athena and are general knowledge.

## Limits

- It is one adult man, and it is for learning, not for medical decisions.
- The source leaves things out: the nerves of the arms and legs, the soft surface
  of the lungs, the thyroid, and some muscles, such as the latissimus dorsi.
- The organs of reproduction are not in any of the buttons. They can be found by
  name.
- The fibres are drawn along the length of a muscle. In broad ones, such as those of
  the belly, the real fibres run in several directions.
- Nobody has measured how smoothly this runs on a phone or an older PC.
