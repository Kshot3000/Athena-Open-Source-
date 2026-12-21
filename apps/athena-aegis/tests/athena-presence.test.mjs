// ATHENA-ALIVE-2: one presence state from the real signals.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolvePresence, presenceChanged, PRESENCE_PRIORITY } from "../ui/athena-presence.mjs";
import { GODDESS_ACTIVITIES } from "../ui/goddess-presence.mjs";

const appJs = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
const css = readFileSync(new URL("../ui/app.css", import.meta.url), "utf8");

test("nothing running is idle; composing makes her attentive, not busy", () => {
  assert.deepEqual({ ...resolvePresence({}) }, { activity: "idle", label: "Idle", attentive: false });
  const typing = resolvePresence({ composing: true });
  assert.equal(typing.activity, "idle");
  assert.equal(typing.attentive, true);
  assert.equal(resolvePresence({ composing: true, busy: true }).attentive, false);
});

test("priority: blocked > speaking > listening > thinking > idle", () => {
  assert.equal(resolvePresence({ busy: true }).activity, "thinking");
  assert.equal(resolvePresence({ busy: true, voiceIn: "hearing" }).activity, "listening");
  assert.equal(resolvePresence({ voiceIn: "listening", speechStream: "speaking" }).activity, "speaking");
  assert.equal(resolvePresence({ speechStream: "speaking", aegisBlocked: true }).activity, "blocked");
  assert.equal(resolvePresence({ visionLook: "analysing" }).activity, "thinking");
  assert.equal(resolvePresence({ voiceIn: "blocked" }).activity, "blocked");
  assert.deepEqual([...PRESENCE_PRIORITY].sort(), [...GODDESS_ACTIVITIES].sort());
});

test("speaking only while audio actually plays", () => {
  for (const s of ["idle", "interrupted", "done", "error"]) {
    assert.notEqual(resolvePresence({ speechStream: s }).activity, "speaking", s);
  }
});

test("unknown subsystem states throw instead of guessing", () => {
  assert.throws(() => resolvePresence({ voiceIn: "always-on" }));
  assert.throws(() => resolvePresence({ speechStream: "humming" }));
});

test("change detection only fires on a visible difference", () => {
  const a = resolvePresence({ busy: true });
  assert.equal(presenceChanged(null, a), true);
  assert.equal(presenceChanged(a, resolvePresence({ busy: true })), false);
  assert.equal(presenceChanged(a, resolvePresence({})), true);
  assert.equal(presenceChanged(resolvePresence({}), resolvePresence({ composing: true })), true);
});

test("app wiring: every feeding renderer re-syncs the stage", () => {
  for (const fn of ["renderSpeechStream", "renderVoiceIn", "renderVisionLook", "renderPanel"]) {
    const start = appJs.indexOf(`function ${fn}(`);
    const body = appJs.slice(start, appJs.indexOf("\n}", start));
    assert.match(body, /syncPresence\(\)/, fn);
  }
  assert.match(appJs, /hero\.dataset\.presence=next\.activity/);
  assert.ok(appJs.indexOf("let presence = null") < appJs.indexOf("function syncPresence"), "no TDZ at startup");
});

test("stage reactions stay inside the theme and motion rules", () => {
  // Bound to the ATHENA-ALIVE-2 section only: slicing to EOF wrongly held
  // every later app.css section (e.g. the memory dialog) to this palette.
  const start = css.indexOf("ATHENA-ALIVE-2");
  assert.ok(start >= 0, "ATHENA-ALIVE-2 section present");
  const next = css.indexOf("\n/* ", start);
  const block = css.slice(start, next >= 0 ? next : undefined);
  const hexes = [...block.matchAll(/#([0-9a-f]{6})/gi)].map(m => m[1].toLowerCase());
  assert.ok(hexes.length > 0);
  for (const h of hexes) assert.ok(h === "eec96f" || h === "9eeeff", `off-palette colour #${h}`);
  assert.doesNotMatch(block, /#b91c1c|#ff/i, "red stays Aegis's");
  for (const m of block.matchAll(/\.hero([^{]*)\{[^}]*animation:athena/g)) {
    assert.match(m[1], /data-live=true/, "animations run only under the live gate");
  }
  assert.match(block, /prefers-reduced-motion:reduce/);
  assert.doesNotMatch(block, /#hero-portrait/, "the figure art is not restyled here");
});
