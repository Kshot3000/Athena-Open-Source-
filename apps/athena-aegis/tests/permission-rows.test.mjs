import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { PERMISSION_GROUPS, choiceOf, choicesFor, saysOf } from "../ui/permission-rows.mjs";
import { PERMISSIONS, TOOLS, TOOL_IDS, normalizePermissions } from "../ui/tool-layer.mjs";
import { planAgentToolCall } from "../ui/agent-tools.mjs";
import { LANGUAGES } from "../ui/language.mjs";

const SHOWN = TOOL_IDS.filter(id => id !== "shell");
// One ordinary call for each tool that always waits for a yes.
const CALLS = { weather: ["get_weather", { place: "Boston", latitude: "42.36", longitude: "-71.06" }], "file-write": ["write_file", { path: "Notes/list.txt", content: "Milk" }],
  "file-move": ["tidy_folder", { folder: "Downloads", how: "type" }], "app-open": ["open_on_pc", { what: "Calculator" }] };

test("every tool she has stands on the page once, and the one she has not is left out", () => {
  assert.deepEqual(PERMISSION_GROUPS.flatMap(([, ids]) => ids).sort(), [...SHOWN].sort());
});

test("Allow is offered only where it changes something", () => {
  assert.deepEqual(SHOWN.filter(id => choicesFor(id).length === 2).sort(), Object.keys(CALLS).sort());
  for (const [id, [name, args]] of Object.entries(CALLS)) for (const permission of ["ask", "allow"]) {
    const plan = planAgentToolCall({ id: "c1", name, arguments: JSON.stringify(args) }, { [id]: permission });
    assert.equal(plan.ok, true, `${id}: ${plan.reason}`); assert.equal(plan.decision, "ask", `${id} under ${permission}`);
  }
});

test("an Allow kept by an earlier version shows as what it does, and stays as it was kept", () => {
  assert.equal(choiceOf("file-write", "allow"), "ask"); assert.equal(choiceOf("web-fetch", "allow"), "allow"); assert.equal(choiceOf("weather", "deny"), "deny");
  assert.equal(normalizePermissions({ "file-write": "allow" })["file-write"], "allow");
});

test("each choice says what it means, in every language", async () => {
  const texts = new Set(PERMISSION_GROUPS.flatMap(([title, , note]) => [title, note]).filter(Boolean));
  for (const id of SHOWN) { texts.add(TOOLS[id].label); for (const permission of choicesFor(id)) texts.add(saysOf(id, permission)); assert.equal(new Set(PERMISSIONS.map(each => saysOf(id, each))).size, choicesFor(id).length, id); }
  texts.add(saysOf("web-fetch", "allow", true)); assert.equal(saysOf("weather", "ask", true), saysOf("web-fetch", "allow", true)); assert.notEqual(saysOf("file-read", "ask", true), saysOf("weather", "ask", true));
  texts.add(/tool-promise".*?<\/span><span>([^<]+)</.exec(readFileSync(new URL("../ui/index.html", import.meta.url), "utf8"))[1]);
  for (const { code } of LANGUAGES) if (code !== "en") { const pack = (await import(`../ui/lang/${code}.mjs`)).default; assert.deepEqual([...texts].filter(text => !pack[text]), [], code); }
});

test("every sign is there", () => {
  const source = readFileSync(new URL("../ui/permission-rows.mjs", import.meta.url), "utf8"), signs = /SIGNS = Object\.freeze\(\{([^}]+)\}/.exec(source)[1];
  const files = [...signs.matchAll(/: "([a-z]+)"/g)].map(([, file]) => file); assert.equal(files.length, SHOWN.length);
  for (const file of files) assert.ok(existsSync(new URL(`../ui/assets/olympus/app-${file}.svg`, import.meta.url)), file);
});
