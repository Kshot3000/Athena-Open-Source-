
## While she works, you see the work (PAINT-1, LEAF-1, QUICK-2)

- Studio (PAINT-1): while she paints, colors bloom on the canvas in its golden frame and her brush (`assets/make/brush.webp`, `make_brush` in `release/abilities/pieces.py`) goes slowly over it, until the picture itself shows. A slide or section she is writing has the quill in a golden ring. Nothing moves with reduced motion or when motion is off.
- Dictionary (LEAF-1): a word stands on a leaf of a bound book. Paper sets its own inks and has its own high contrast rule.
- The bar over another program (QUICK-2) has the same buttons, beads and thin gold line as the app. The window is exactly the bar, so nothing has a shadow outside it.

## Her shield, and how far she is (SHIELD-3D-1, FAULT-3D-1, SHARE-1)

- Aegis's shield is `assets/olympus/aegis.webp` (`aegis` in `release/abilities/pieces.py`): blue enamel, golden rim with studs, the letter he always had. It stands in the orb and on his cards. `aegis.svg` stays for the flat sign in a list of steps.
- A card that says something went wrong has its thing beside it (`FAULT_THINGS` in `olympus.mjs`, by the heading of the card).
- When it is known how far she is with reading or thinking, the small light beside the words is a golden ring that fills (`data-share`, `--share`).

## The setup window on Windows (SETUP-LOOK-1)

- The first and the last page show her orb over Olympus, the pages between a strip with the orb and her name: `release/installer_pictures.mjs` takes both from the app itself and writes the two bitmaps NSIS wants. Run it again when the orb or the sky behind it changes.
- Their words are in `src-tauri/windows-installer.nsh`. The pages stay white: Windows keeps the letters of a tick box black, whatever color the page has.
