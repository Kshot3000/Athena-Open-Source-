# Human body

Say "show me the human body", "show me the heart", "where is the pancreas" or
"show me the skeleton", and Athena opens a body in 3D that you can take apart. It
also opens from the menu and from its own orb. It works offline and uses no
language model.

## Using it

- The buttons show everything, or only muscles, bones, blood vessels, brain and
  nerves, or organs. The skin stays as a glass outline.
- Tap any piece for its name, its size and what it is part of. **Show only this**
  brings it close, with the rest as an outline around it.
- **Pull apart** slides the pieces away from each other.
- **Find** takes everyday names (shin bone, kneecap) and medical ones (tibia).
- Drag to turn, pinch or use the wheel to go nearer, and drag with two fingers,
  or with Shift, to move sideways.
- **Talk me through it** goes through the body layer by layer, or tells about the
  part on screen.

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
- Nobody has measured how smoothly this runs on a phone or an older PC.
