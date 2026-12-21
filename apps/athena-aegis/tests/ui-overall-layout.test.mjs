// APP-UI-OVERALL-1 (Kyle, 2026-12-07 13:41): "Make it all look
// exactly like this" — his gold-standard still (windows-blocked-
// v3) is the app's LAYOUT SPEC: full-width top bar with the
// medallion wordmark, edition chip, real model status and a
// Pause button; a YOUR WORKSPACE rail naming the still's views;
// an INSPECTOR rail of cards; the stage chip on the hero; a gold
// Ask; and the systems footer strip. These pins hold that layout
// system in place. Content stays truthful — the pins never ask
// for the still's placeholder text, only its structure.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8");
const css = readFileSync(new URL("../ui/app.css", import.meta.url), "utf8");
const appJs = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");

test("the top bar carries the still's system: wordmark, edition chip, model status, Pause", () => {
  const bar = html.match(/<header class="topbar">[\s\S]*?<\/header>/);
  assert.ok(bar, "no topbar header");
  assert.ok(/class="brand"/.test(bar[0]), "the top bar lost the medallion wordmark");
  assert.ok(/<strong>ATHENA<\/strong><small>LOCAL INTELLIGENCE<\/small>/.test(bar[0]),
    "the wordmark is not ATHENA / LOCAL INTELLIGENCE");
  assert.ok(/id="edition-chip"/.test(bar[0]), "the top bar lost the edition chip");
  assert.ok(/id="sidebar-model"/.test(bar[0]),
    "the real model status block is not in the top bar");
  assert.ok(/id="motion-pause"[^>]*>Pause</.test(bar[0]), "the top bar lost the Pause button");
  assert.ok(/\.app-shell\{[^}]*flex-direction:column/.test(css),
    "the shell is not the still's column layout (top bar over rails + stage)");
  assert.ok(/\.shell-main\{[^}]*display:flex/.test(css), "the rails + stage row is missing");
});

test("the Pause button really holds the ambient motion", () => {
  assert.ok(/motionHeld/.test(appJs), "the Pause state does not exist in app.js");
  assert.ok(/dataset\.motion=motionHeld\|\|/.test(appJs),
    "syncMotion does not honour the owner's Pause hold");
});

test("the rail names the still's workspace views, in its order", () => {
  const rail = html.match(/aria-label="Workspace views"[\s\S]*?<\/nav>/);
  assert.ok(rail, "no workspace views nav");
  const order = ["nav-all-objects", "nav-conversations", "nav-files", "nav-folders",
    "nav-model", "nav-skills", "nav-tools"];
  let last = -1;
  for (const id of order) {
    const at = rail[0].indexOf(`id="${id}"`);
    assert.ok(at > last, `${id} is missing or out of the still's order in the rail`);
    last = at;
  }
  assert.ok(/\.sidebar-link\.selected[^{]*\{[^}]*linear-gradient\(105deg,#f3d489,#dfb95e\)/.test(css),
    "the selected rail item is not the still's gold");
});

test("the Inspector rail carries reviewable actions and the local runtime; the model truth lives in the top bar block", () => {
  assert.ok(/<aside class="inspector"/.test(html), "no inspector rail");
  // APP-UI-GOTO-1: the canonical still's Inspector has no
  // presence card — the model block moved to the top bar, where
  // the still carries it (model name over Default · load state).
  assert.ok(!/id="inspector-presence"|id="inspector-model"/.test(html),
    "the canonical Inspector has no presence card");
  assert.ok(/id="sidebar-model-name"/.test(html) && /id="sidebar-model"/.test(html),
    "the top bar lost the canonical two-line model block");
  assert.ok(/Reviewable actions/.test(html), "the inspector lost the reviewable-actions card");
  assert.ok(/id="inspector-runtime"/.test(html), "the inspector lost the runtime card");
  assert.ok(/id="inspector-start"/.test(html), "the inspector lost its Start Qwen action");
  // The mirror is written from renderPanel, the one place the
  // model truth is rendered, so the surfaces cannot disagree.
  assert.ok(/sidebar-model-name/.test(appJs) && /inspector-runtime/.test(appJs),
    "renderPanel does not render the model truth into the top bar block and the inspector");
});

test("the stage wears the still's chips and the composer its gold Ask", () => {
  assert.ok(/<div class="workspace-title">/.test(html.slice(html.indexOf('id="hero"'))),
    "the stage chip (workspace title) is not on the hero stage");
  assert.ok(/class="hero-caption"/.test(html), "the stage lost its caption chip");
  assert.ok(/\.hero \.workspace-title\{[^}]*position:absolute/.test(css),
    "the stage chip is not seated on the stage");
  assert.ok(/id="send-button"[^>]*><span>Ask<\/span>/.test(html),
    "the composer send is not the still's Ask");
  assert.ok(/\.send-button\{[^}]*linear-gradient\(105deg,#f3d489,#dfb95e\)/.test(css),
    "the Ask button is not gold");
});

test("the footer strip names the systems line and the editions", () => {
  assert.ok(/<footer class="app-footer">/.test(html), "no footer strip");
  assert.ok(/ATHENA AEGIS SYSTEMS · LOCAL INTELLIGENCE/.test(html),
    "the footer lost the systems line");
  assert.ok(/id="footer-editions">Windows · Android</.test(html),
    "the footer lost the editions line");
});

test("no prototype claims leak into the real app", () => {
  assert.ok(!/design prototype|Example objects|Example scope/i.test(html),
    "the still's placeholder text leaked into the app");
});
