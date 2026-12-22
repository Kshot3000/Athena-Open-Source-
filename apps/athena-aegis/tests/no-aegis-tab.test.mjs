// APP-AEGIS-NO-TAB-1 (Kyle+Sol, recalled by Kyle 2026-12-06): Aegis
// has no tab of his own. He is the guardian WITHIN Athena's one
// conversation — his visible presence is event-driven only (a block,
// a denied action, a scan finding), never a standing persona the
// owner tabs over to. These pins read the shipped UI sources so the
// tab cannot quietly come back.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8");
const appJs = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
const appCss = readFileSync(new URL("../ui/app.css", import.meta.url), "utf8");

test("no persona tablist: no switch-athena / switch-aegis tabs in the UI", () => {
  assert.ok(!html.includes("switch-athena"), "switch-athena tab is back");
  assert.ok(!html.includes("switch-aegis"), "switch-aegis tab is back");
  assert.ok(!html.includes("mode-toggle"), "mode toggle container is back");
  assert.ok(!html.includes('role="tablist"'), "a tablist is back in the header");
});

test("no mode switch in the app logic: changeMode and the tab wiring are gone", () => {
  assert.ok(!appJs.includes("changeMode"), "changeMode is back");
  assert.ok(!appJs.includes("switch-athena") && !appJs.includes("switch-aegis"),
    "app.js references the removed tabs");
  assert.ok(!appJs.includes("MODES"), "app.js still imports the persona mode list");
});

test("the persona theme is gone: no mode-aegis / mode-tab styling remains", () => {
  assert.ok(!appCss.includes("mode-aegis"), "mode-aegis persona theme is back");
  assert.ok(!appCss.includes("mode-tab"), "mode-tab styling is back");
  assert.ok(!appCss.includes("mode-toggle"), "mode-toggle styling is back");
});

test("Aegis still surfaces on security events: his card waits beside Athena", () => {
  assert.match(html, /<section id="oly-aegis" class="oly-aegis" role="alert" hidden>/, "the Aegis card is missing or shows without an event");
  assert.ok(html.includes('alt="Aegis, a Spartan shield"'), "Aegis is a shield, never a warrior figure");
});

test("historical aegis-stamped messages still render under his name", () => {
  // renderMessages keeps the mode === "aegis" author branch so old
  // transcripts stay readable; only NEW messages can no longer be
  // stamped aegis (state.mode is the fixed "athena" initial value and
  // nothing assigns another persona to it).
  assert.ok(appJs.includes('message.mode==="aegis"?"Aegis"'),
    "historical aegis messages lost their author rendering");
  assert.ok(!/state\.mode\s*=\s*mode/.test(appJs), "something assigns state.mode again");
  assert.ok(appJs.includes('mode:"athena"'), "the fixed athena mode is missing");
});
