import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { readinessRows, technicalText, verdictOf } from "../ui/readiness-rows.mjs";
import { LANGUAGES } from "../ui/language.mjs";

const source = readFileSync(new URL("../src-tauri/src/diagnostics.rs", import.meta.url), "utf8");
const check = (id, status) => ({ id, name: `Native ${id}`, status, detail: `Technical ${id}` });
const report = (checks, more = {}) => ({ platform: "windows", model: "Qwen3.5-4B", cpu_threads: 8, ready_to_start: true, notice: "Runs here.", checks, ...more });
const GOOD = [check("model", "pass"), check("runtime", "pass"), check("runner_log", "info"), check("memory", "info")];

test("a healthy install reads as healthy, and what is only for helpers stands under the details", () => {
  const good = report(GOOD);
  assert.equal(verdictOf(good), "Everything she needs is here");
  assert.deepEqual(readinessRows(good).map(row => row.id), ["model", "runtime", "memory"]);
  for (const each of GOOD) assert.ok(technicalText(good).includes(`[${each.status}] ${each.name}: ${each.detail}`));
});

test("what is missing comes first, is counted, and has a way to mend it", () => {
  const bad = report([check("runtime", "pass"), check("memory", "info"), check("model", "blocked")], { ready_to_start: false });
  assert.equal(verdictOf(bad), "One thing needs a look"); assert.equal(readinessRows(bad)[0].id, "model"); assert.equal(readinessRows(bad)[0].mend, "nav-model");
  assert.equal(verdictOf(report([check("runtime", "blocked"), check("model", "blocked")], { ready_to_start: false })), "2 things need a look");
  assert.equal(readinessRows(report(GOOD)).some(row => row.mend), false, "no button where nothing is wrong");
  assert.notEqual(verdictOf(report([check("local_server", "info")], { ready_to_start: false })), "Everything she needs is here", "not claimed when her files were not looked at");
});

test("a brain that stopped is not passed over because her files are fine", () => {
  const down = report([...GOOD, check("last_answer", "blocked")]);
  assert.equal(verdictOf(down), "One thing needs a look"); assert.match(readinessRows(down)[0].says, /has not started again/);
  assert.equal(verdictOf(report([...GOOD, check("graphics_card", "info")])), "Everything she needs is here");
  assert.match(readinessRows(report([check("graphics_card", "blocked")]))[0].says, /processor, which is slower/);
});

test("a check with no words of its own is shown as it was sent, and never dropped when it failed", () => {
  const [first] = readinessRows(report([...GOOD, check("extras", "blocked")]));
  assert.deepEqual([first.name, first.says], ["Native extras", "Technical extras"]);
  assert.equal(readinessRows(report([check("runner_log", "blocked")])).length, 1);
});

test("the chats line follows the owner's own switch", () => {
  const says = kept => readinessRows(report(GOOD), { kept }).at(-1).says;
  assert.match(says(false), /cleared when she closes/); assert.match(says(true), /stay on this device/);
});

test("the native side calls nothing broken, or checked, that it did not look at", () => {
  for (const id of ["aegis_output", "aegis_tools", "memory"]) assert.match(source, new RegExp(`check\\("${id}", "[^"]+", "info"`), id);
  assert.doesNotMatch(source, /not implemented|No native tool broker/);
});

test("every line has its sign and its words in every language", async () => {
  const text = readFileSync(new URL("../ui/readiness-rows.mjs", import.meta.url), "utf8"), window = readFileSync(new URL("../ui/diagnostics-center.js", import.meta.url), "utf8");
  const ids = [...text.matchAll(/^ {2}([a-z_]+): row\(/gm)].map(([, id]) => id), texts = new Set(["{} things need a look", "Checked at {}, on this device only.", "What you see was checked at {}.", "Technical details, for someone who helps you", "Check again", "Show all checks", "Show only what is wrong"]);
  for (const id of ids) {
    assert.ok(source.includes(`"${id}"`), `${id} is a native check`);
    for (const platform of ["windows", "android"]) for (const status of ["pass", "blocked", "info"]) for (const kept of [true, false]) {
      const [row] = readinessRows(report([check(id, status)], { platform }), { kept });
      assert.ok(existsSync(new URL(`../ui/assets/olympus/app-${row.icon}.svg`, import.meta.url)), row.icon);
      for (const words of [row.name, row.says, row.press]) if (words && !/^(Native|Technical) /.test(words)) texts.add(words);
    }
  }
  for (const [, words] of window.matchAll(/"([A-Z][^"]*(?:[.]| [a-z]+))"/g)) texts.add(words);
  for (const ready_to_start of [true, false]) for (const status of ["pass", "blocked"]) texts.add(verdictOf(report([check("model", status)], { ready_to_start })));
  assert.ok(texts.size > 35, String(texts.size));
  for (const { code } of LANGUAGES) if (code !== "en") { const pack = (await import(`../ui/lang/${code}.mjs`)).default; assert.deepEqual([...texts].filter(words => !pack[words]), [], code); }
});
