import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { AGREEMENT_KEY, VERSION, accepted, mustAsk } from "../ui/agreement.mjs";
import { DATED, SECTIONS, SHORT } from "../ui/agreement-text.mjs";
import { KEPT, SETTINGS } from "../ui/privacy.mjs";
import { markdown, webPage } from "../scripts/write-agreement.mjs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const storage = (kept = {}) => ({ getItem: key => kept[key] ?? null, setItem: (key, value) => { kept[key] = value; } });
const whole = SECTIONS.flatMap(s => s.text).join("\n");

test("asked until this very text was accepted", () => {
  const with_ = value => storage({ [AGREEMENT_KEY]: value });
  for (const none of [storage(), null, with_("{"), with_("null"), with_('{"version":1}'), with_(`{"version":"${VERSION}","at":"?"}`)]) { assert.equal(accepted(none), null); assert.equal(mustAsk(none), true); }
  assert.equal(mustAsk(with_('{"version":"2020-01-01","at":"2027-01-01T00:00:00Z"}')), true);
  assert.equal(mustAsk(with_(`{"version":"${VERSION}","at":"2027-01-01T00:00:00Z"}`)), false);
});

test("the published page is the text of the app", () => {
  assert.equal(read("../../../docs/USER_AGREEMENT.md"), markdown(), "run node scripts/write-agreement.mjs");
  assert.equal(new Date(`${DATED} UTC`).toISOString().slice(0, 10), VERSION);
  const page = webPage('<title>Legal</title><main class="page">old</main><p>foot</p>');
  assert.match(page, /<title>Athena User Agreement<\/title>/); assert.match(page, /“AS IS”/); assert.match(page, /foot/); assert.doesNotMatch(page, /old</);
});

test("the parts the law wants to stand out do", () => {
  const strong = SECTIONS.filter(s => s.strong);
  assert.deepEqual(strong.map(s => s.title), ["No warranty", "Limit of our liability"]);
  for (const words of strong.flatMap(s => s.text)) assert.equal(words, words.toUpperCase());
  assert.match(whole, /MERCHANTABILITY/); assert.match(whole, /988/); assert.match(whole, /did not train them/);
  // No promise that she stays free.
  assert.doesNotMatch(whole + SHORT, /always free|free forever/i);
});

test("the answer is a setting, and survives Delete everything", () => {
  assert.ok(SETTINGS.includes(AGREEMENT_KEY)); assert.ok(!KEPT.some(kind => kind.keys.includes(AGREEMENT_KEY)));
});

test("everything but the agreement itself is translated", async () => {
  const page = read("../ui/index.html").split('<dialog id="agreement"')[1].split("</dialog>")[0];
  const said = [...page.matchAll(/<(?:h2|p|small|button)\b[^>]*>([^<×]+)</g)].map(([, words]) => words).concat([...page.matchAll(/aria-label="([^"]+)"/g)].map(([, words]) => words), SHORT);
  assert.ok(said.length >= 10);
  for (const code of ["es", "fr", "de", "it", "pt"]) { const { default: pack } = await import(`../ui/lang/${code}.mjs`); assert.deepEqual(said.filter(words => !pack[words]), [], code); }
});
