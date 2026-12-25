# ACCESS-1 — using Athena without a mouse, with large text or without sound

Open **Accessibility** with F1, from Settings or Find, or say it: "make the text bigger", "turn on captions", "turn on
high contrast", "show me the keyboard shortcuts". None of these needs a model.

- **Text size**, 100% to 200%, enlarges the whole window (Ctrl and plus, minus
  or 0). The phone app follows Android's own font size instead.
- **Captions** show the words she is speaking, above every screen. Screen
  readers skip them, because they already read the answer.
- **High contrast** gives white words, solid panels and clear edges. It is also
  on when Windows or Android asks apps for more contrast.
- **Hold still** stops every moving background.
- A small picture beside each switch shows what is on now, and switching captions
  on shows where the words will stand.
- **Keyboard** has a page of its own in the same window (not on a phone), with
  the keys drawn as keys; "show me the keyboard shortcuts" opens it. The globe turns with the arrow keys and
  moves with plus and minus, like the sky, the planets and the molecules.

No text is smaller than 12 pixels. The choices stay on the device.

## Adding a screen

Give a new screen a `nav-*` menu button with `aria-haspopup="dialog"` and the
browser check below picks it up. A panel that scrolls needs `tabindex="0"`.

## Proof

- `node --test tests/access.test.mjs`
- `node tests/access-look-browser.mjs` tries the window itself: every choice, both
  pages, German, a phone and the size a window has with 200% text.
- `node tests/hover-browser.mjs` points at every button and link on every
  screen, in both contrasts, and fails when the words on one are hard to read.
- `node tests/access-browser.mjs <axe.min.js>` opens every screen four ways
  (normal, at the size a window has with 200% text, high contrast, phone) and
  fails on any axe-core finding or any control that cannot be reached. The first
  lines of the file say how to get axe-core, which is not part of the app.

An automatic check finds only part of what matters. Not yet tried: a real screen
reader (Narrator, NVDA, TalkBack), and the text size on a real Windows PC.
