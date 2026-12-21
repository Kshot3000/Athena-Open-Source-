// Athena Obelisk — ask bar (APP-ORB-3, step 3, pure-logic layer;
// council/board.json APP-ORB-3). No DOM, no model call: given the
// ask's text and origin, this module produces the ONE ask-bar
// decision both platforms render — so the bottom bar agrees on
// Windows and Android about whether an ask may be submitted, what a
// denial looks like, and where the bar sits above the keyboard.
//
// Design rules pinned here (APP-ORB-3: "Ask bar at the bottom"):
// - Every ask is screened by Aegis before it can be submitted: the
//   screen is the app-side input screen (aegis-screen.mjs
//   screenInput, the port of the Python Aegis screen). A flagged ask
//   is NOT submittable — it never reaches the model, the file front
//   door, or speech — whatever surface it was typed or spoken into.
// - Origin lowers no permission (the file front door's rule, applied
//   to the bar): a voice ask is screened exactly like the same words
//   typed, and the origin is recorded on the decision for the UI.
// - A denied ask surfaces as a STATE, not a recolour of the ask: the
//   bar is edged in Aegis red (orb-palette.mjs ORB_AEGIS_RED — red is
//   reserved for denials) and carries Aegis's verdict plus Athena's
//   follow line, exactly as the gate-outcome cards state them
//   (orb-actions.mjs). The decision carries the screen's rule NAMES
//   only — never the ask text — so a denied ask's wording cannot
//   leak into logs, announcements, or anything spoken through the
//   render state.
// - A clean non-empty ask is submittable; an empty or whitespace
//   ask is simply not submittable yet (no error, no edge). A topic
//   DISCUSSING credential handling is not an attack: the screen's
//   own defensive-framing suppression decides that, not the bar.
// - Keyboard placement is not reinvented here: the bar's layout
//   above the software keyboard is orb-keyboard.mjs's decision,
//   applied to exactly the bar's two controls — the ask input and
//   its submit control — so both stay visible together or are
//   honestly flagged when they cannot fit.
//
// The orrery presence (APP-ORB-4) gets its ask decision through
// orbOrreryAskBar below: the ask state is orbAskState unchanged
// (screened by Aegis, a denied ask never submittable, the ask text
// never carried), and the one thing the presence adds is the bar's
// placement — the layout is orbOrreryKeyboardLayout's, so the
// orrery frame rides first among the required controls and the
// shift that keeps the bar visible also keeps every tappable part
// of the presence on screen. A denial changes the ask state only:
// it never moves the frame, the bar, or the travelling orbs —
// motion stays orb-stage's business. The orrery plan omits denied
// orbs by construction, so the frame can never cover a denied orb,
// and no part of the decision can name one.
// - Malformed asks, origins, or control sets throw: an ask bar that
//   guesses at its gate state would misstate whether Athena was
//   ever asked.

import { screenInput } from "./aegis-screen.mjs";
import { ORB_AEGIS_RED } from "./orb-palette.mjs";
import { AEGIS_DENIED_LINE, AEGIS_DENIED_VERDICT } from "./orb-actions.mjs";
import { orbKeyboardLayout, orbOrreryKeyboardLayout } from "./orb-keyboard.mjs";

export const ORB_ASK_ORIGINS = Object.freeze(["text", "voice"]);
export const ORB_ASK_CONTROLS = Object.freeze(["ask-input", "ask-submit"]);
export const ORB_ASK_DENIED_EDGE = ORB_AEGIS_RED;

// The ask decision for one draft: its state ("empty" | "ready" |
// "denied"), whether it may be submitted, the denial presentation
// when denied (red edge, Aegis verdict, Athena's line, rule names),
// and the recorded origin. The ask text itself is never carried in
// the result. Returns a frozen object.
export function orbAskState({ text, origin = "text" } = {}) {
  if (typeof text !== "string") throw new TypeError("orb ask text must be a string");
  if (!ORB_ASK_ORIGINS.includes(origin))
    throw new TypeError(`orb ask origin must be one of ${ORB_ASK_ORIGINS.join("/")}, got ${String(origin)}`);
  if (!text.trim()) {
    return Object.freeze({
      state: "empty", origin, canSubmit: false, edge: null, findings: Object.freeze([]),
    });
  }
  const findings = screenInput(text);
  if (findings.length > 0) {
    return Object.freeze({
      state: "denied", origin, canSubmit: false,
      edge: ORB_ASK_DENIED_EDGE,
      aegisVerdict: AEGIS_DENIED_VERDICT, athenaLine: AEGIS_DENIED_LINE,
      findings: Object.freeze([...findings]),
    });
  }
  return Object.freeze({
    state: "ready", origin, canSubmit: true, edge: null, findings: Object.freeze([]),
  });
}

function cleanAskControls(controls) {
  if (!Array.isArray(controls))
    throw new TypeError("orb ask bar controls must be an array");
  for (const control of controls) {
    if (!control || typeof control !== "object" || !ORB_ASK_CONTROLS.includes(control.id))
      throw new TypeError(`orb ask bar has no control ${String(control?.id)}`);
  }
  for (const id of ORB_ASK_CONTROLS) {
    if (!controls.some(control => control.id === id))
      throw new TypeError(`orb ask bar layout is missing its ${id} control`);
  }
  return controls;
}

// The bar's placement above the software keyboard: orb-keyboard's
// layout for exactly the ask input and the submit control, in the
// caller's order. Any other control set throws — a bar whose submit
// control is not in the avoidance set could be submitted blind.
export function orbAskBarLayout({ viewportHeight, keyboardHeight = 0, controls } = {}) {
  return orbKeyboardLayout({
    viewportHeight, keyboardHeight, controls: cleanAskControls(controls),
  });
}

// The ask decision for one orrery frame (orb-orrery's plan): the
// orbAskState decision for the draft, plus the bar's layout through
// orbOrreryKeyboardLayout — the orrery frame prepended as the first
// required control, then exactly the bar's ask-input and ask-submit
// controls in the caller's order (validated as in orbAskBarLayout).
// Returns a frozen object { ...askState, layout }; the ask text is
// never carried, exactly as in orbAskState. An empty or malformed
// orrery plan, a malformed ask or origin, and any other control set
// throw.
export function orbOrreryAskBar(orrery, { text, origin = "text", viewportHeight, keyboardHeight = 0, controls } = {}) {
  const ask = orbAskState({ text, origin });
  const layout = orbOrreryKeyboardLayout(orrery, {
    viewportHeight, keyboardHeight, controls: cleanAskControls(controls),
  });
  return Object.freeze({ ...ask, layout });
}
