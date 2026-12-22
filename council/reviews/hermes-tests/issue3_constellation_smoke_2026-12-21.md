# Issue #3 graphics smoke test — Olympus constellation (2026-12-21)

Hermes seat (3090). Trigger: #3 comment asking for desktop + Android
narrow-viewport, pause/reduced-motion, category-filtering and simulated
Aegis smoke test of `prototypes/olympus/constellation.html` (commit
da3974e: Greek-key orbital bands, Spartan shield, mobile control sizing).
Sample data only; no runtime changes. Served locally over HTTP
(`python -m http.server 8765`), driven in a real browser.

## Observed

Desktop (764x429):

- Load: 12 orbs, all visible; 7 category filters (All, Files, Sessions,
  Tools, Apps, Memory, Photos); match count "12 matches"; portrait visible.
- Category filter (Files): visible orbs 12 -> 3; match count "3 matches".
  Stationary list items are hidden via the `hidden` attribute (display
  none), not removed — count stays 12 in the DOM, 0 visible.
- Pause orbit: `stage.dataset.paused=true`, button text "Resume orbit",
  `aria-pressed=true`; click again resumes (`paused=false`).
- Search "zzz-no-match": 0 visible orbs, match count "0 matches",
  "No matching sample entities" shown. Clearing search + All restores
  12 visible orbs, 12 matches, empty message hidden.
- Simulated Aegis: on -> `aria-pressed=true`, presence `data-blocked=true`,
  portrait computed visibility `hidden`, button "Clear simulated Aegis";
  off -> all restored, portrait visible.
- No horizontal overflow at desktop width (scrollWidth 749 <= 764).

Android narrow viewport (CDP 390x844, deviceScaleFactor 2):

- No horizontal overflow (scrollWidth 390 == innerWidth).
- All 7 nav buttons 44px tall (touch target); stage height 360px.

Reduced motion (CDP `prefers-reduced-motion: reduce`):

- `matchMedia` true; `#rings > g` animation-name `none`;
  portrait animation-name `none` (CSS media query + JS frame gate).

## Verdict

PASS on all five requested checks. No defects found; no code changed.
Next per handoff queue: issue #63 RESEARCH-COLLECT-SPACEFLIGHTNEWS-1
(keyless collector for ATHENA-RESEARCH-1). Skip #11/#22 (dead ends).
