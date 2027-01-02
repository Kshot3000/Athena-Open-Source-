# Molecules

Ask "show me caffeine", "what does insulin look like" or "show me DNA" and
Athena opens it in 3D and points out its parts. It also opens from Explore.
It works offline and uses no model.

Then in the chat, right after it: "and caffeine", "what is it made of", "what is its formula" (VIEW-NEXT-1, `ui/view-next.mjs`).

## What you can do

- Turn it by dragging, zoom with the wheel or a pinch. Arrow keys, + and - work too.
- Drag an atom of a small molecule and let go: the rest follows and it springs back.
- Tap an atom to see what it is joined to and how far apart they are. Tap a
  second one to measure between them. In a protein, tap a link to see which one it is.
- Draw a small molecule as ball and stick, space filling, or with its charge.
  Draw a protein as ribbons or with all its atoms.
- **Point out** lights one part. **Talk me through it** lights each part while she explains it.
- The list narrows while you type. It knows other names too, such as "crispr" or "vitamin C".

## Where the shapes come from

147 shapes ship with Athena.

**130 small molecules and crystals** are in `ui/vendor/molecules/`: names and facts in `molecule-data.mjs`, which every start reads, and shapes in `molecule-shapes.mjs`, which only the page reads,
built by `scripts/build-molecules.py`.

- Names and structures come from the `chemicals` package. Those written by hand
  must match a published InChIKey or the build stops.
- Most shapes are computed with RDKit (ETKDG, then the MMFF94 force field).
  Of the shapes within 3 kcal/mol of the lowest energy, the most open is
  kept because it is easiest to see. Handedness is checked again in 3D.
- Small ones such as water, oxygen, ozone, carbon dioxide and hydrogen, and the
  buckyball, use measured geometry. Salt, diamond and graphite are cut from
  their measured crystals. The nanotube is an ideal model.
- The charge on each atom is a Gasteiger estimate, also from RDKit. The colour
  of the skin blends the charges of the atoms near each point.

**16 proteins and DNA** are measured structures from the Protein Data Bank (CC0),
packed by `scripts/build-proteins.py` into one small file each in
`ui/vendor/molecules/proteins`. A file is read when its protein is chosen.
`ui/protein-shape.mjs` turns the chain into ribbons on this device: coils for
helices, arrows for strands, a cord for the rest. The words are in `ui/protein-words.mjs`.

The view says which of these applies to the shape on screen.

## Adding one

1. Add it to one of the two build scripts and run that script.
2. For a protein, add its words to `ui/protein-words.mjs`.
3. Run `release/molecule_pictures.mjs` for the small pictures in the list.
4. Add the texts to the five language packs in `ui/lang`.

## Limits

- Only the bundled list. Asked for another molecule, she says she does not have it.
- A flexible molecule has many shapes; one is shown.
- Pulling an atom is a set of springs, made to look right. It is not a calculation of real forces.
- The ATP motor turns in steady steps, far slower than a real one, and only its shaft moves.
- Hydrogen and water are left out of the proteins, because the measurements rarely show them.
- Colours are the usual ones for each element, not real colours.
- Not medical advice: the line about each medicine only says what it is.

## In the chat

With a molecule open, or a moment after, the next sentence is about it: "what about aspirin", "which atoms are in it", "how heavy is it", "what are the white ones", "zoom in", "make it spin", "compare it to alcohol". The figures come from the shape itself. What a molecule does to the body is a question for her brain. Her brain may answer something in between, and the talk goes on.

`ui/lab-talk.mjs` reads the sentences with fixed rules, `ui/lab-does.mjs` does them, `ui/near-talk.mjs` says whether a talk is still on a thing. Proofs: `tests/lab-talk.test.mjs`, `tests/lab-talk-browser.mjs`. English only.
