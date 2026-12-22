# Molecules

Ask "show me caffeine", "what does aspirin look like" or "show me DNA" and
Athena opens it in 3D and points out its parts. It also opens from the menu
and from its own orb. It works offline and uses no model.

## What you can do

- Turn it by dragging, zoom with the wheel or a pinch. Arrow keys, + and - work too.
- Tap an atom to see what it is joined to and how far apart they are. Tap a
  second one to measure between them.
- Draw it as ball and stick, space filling, or see-through.
- **Talk me through it** lights each part while she explains it.

## Where the shapes come from

82 shapes ship in `ui/vendor/molecules/molecule-data.mjs`, built by
`scripts/build-molecules.py`.

- Names and structures come from the `chemicals` package. Ten written by hand
  must match a published InChIKey or the build stops.
- Most shapes are computed with RDKit (ETKDG, then the MMFF94 force field).
  Of the shapes within 3 kcal/mol of the lowest energy, the most open is
  kept because it is easiest to see. Handedness is checked again in 3D.
- Water, oxygen, nitrogen, ozone, carbon monoxide, carbon dioxide and the
  buckyball use measured geometry. Salt, diamond and graphite are cut from
  their measured crystals. The nanotube is an ideal model.
- DNA is the operator piece in Protein Data Bank entry 1LCD, measured by NMR.

The view says which of these applies to the shape on screen.

## Limits

- Only the bundled list. Asked for another molecule, she says she does not have it.
- A flexible molecule has many shapes; one is shown.
- Colours are the usual ones for each element, not real colours.
- Not medical advice: the line about each medicine only says what it is.
