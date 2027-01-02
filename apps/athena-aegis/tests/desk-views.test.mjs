// DESK-1: the first pages of the plain screens, her helpers as a picture, and
// the parts of Workshop, Websites and Email that can be told apart without a page.
import { signUrl, stepSign } from "../ui/signs.mjs";
import { describeAgentStep } from "../ui/agent-tools.mjs";
import { VIEWS } from "../ui/view-tool.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { curve, flowOf } from "../ui/job-stage.mjs";
import { stepIcon } from "../ui/sites-view.mjs";
import { stepWords } from "../ui/site-rules.mjs";
import { draftOf, liveCode, readCode } from "../ui/workshop.mjs";
import { dayWords, noAnswer, signOf } from "../ui/mail-source.mjs";

const ui = new URL("../ui/", import.meta.url), read = name => readFileSync(new URL(name, ui), "utf8");

test("every first page has its picture and every idea its small sign", () => {
  let pages = 0;
  for (const name of readdirSync(ui).filter(name => name.endsWith("-view.mjs"))) {
    const code = read(name); if (!/(?:start|reach)Page\(/.test(code)) continue; pages++;
    const picture = /picture: "(\w+)"/.exec(code + read("now-reach.mjs"))[1], file = new URL(`assets/start/${picture}.webp`, ui); assert.ok(statSync(file).size < 80_000, `${picture} is small`);
    for (const [, icon] of code.matchAll(/icon: "([\w-]+)"/g)) assert.match(signUrl(icon), /assets\/signs\//, `${name}: ${icon}`);
  }
  // The eighth is Right now with no internet (NOW-OFFLINE-1), the ninth Markets the same (MARKETS-1), the tenth Law (LAW-1), the eleventh Page watch (PAGE-WATCH-1),
  // the twelfth Sports with no internet (OFFLINE-3). Right now, Markets and Sports have theirs from reach-page.mjs.
  assert.equal(pages, 12);
});
test("an empty page is hidden on the main screen only, not in every window", () => {
  // Connections and Add-ons opened to nothing at all while nothing was added.
  for (const name of readdirSync(ui).filter(name => name.endsWith(".css"))) assert.doesNotMatch(read(name), /(?:^|[},]\s*)\[data-empty/m, name);
});
test("a line moves only while its helper is at work", () => {
  assert.deepEqual(flowOf("writing", true), ["runs", "quiet"]); assert.deepEqual(flowOf("writing", false), ["runs", "runs"]); assert.deepEqual(flowOf("checking", true), ["runs", "quiet"]);
  assert.deepEqual(flowOf("done", true), ["lit", "lit"]); assert.deepEqual(flowOf("failed", true), ["dim", "dim"]); for (const still of ["waiting", "ready"]) assert.deepEqual(flowOf(still, true), ["quiet", "quiet"]);
  assert.equal(curve(0, 10, 100, 50), "M0.0 10.0C50.0 10.0 50.0 50.0 100.0 50.0");
});
test("a reply that is still coming shows only its code", () => {
  assert.equal(liveCode("Here it is:\n```ht"), ""); assert.equal(liveCode("Here it is:\n```html\n<!doctype html>\n<p>a"), "<!doctype html>\n<p>a"); assert.equal(liveCode("```python\nprint(1)\n```"), "print(1)"); assert.equal(liveCode("```python\nprint(1)\n``"), "print(1)");
  assert.equal(liveCode("<<<<\n  a\n====\n  b"), "<<<<\n  a\n====\n  b"); assert.equal(liveCode("Sure, I will"), "");
  const whole = "Fine:\n```html\n<!doctype html>\n<body>x</body>\n</html>\n```"; assert.equal(liveCode(whole), readCode(whole, "app").code);
});
test("an unfinished page is shown without its scripts and without half a tag", () => {
  assert.equal(draftOf("<!doctype html><style>p{color:red}"), "", "nothing to see before the body");
  assert.equal(draftOf("<!doctype html><body><p>One</p><script>go()</script><p>Two</p><script>let a = 1; if (a <"), "<!doctype html><body><p>One</p><p>Two</p>");
  assert.equal(draftOf("words\n<!doctype html><body><p>One</p><button cla"), "<!doctype html><body><p>One</p>"); assert.equal(draftOf("print(1)"), "");
});
test("each kind of step on a website has a small sign, and a step with your yes a gold one", () => {
  const press = stepWords({ step: "press", control: { kind: "button", label: "Search" } }); assert.equal(stepIcon(press), "checker"); assert.equal(stepIcon(`${press}, with your yes`), "aegis");
  assert.equal(stepIcon("Opened shop.example"), "web"); assert.equal(stepIcon(stepWords({ step: "type", text: "pan", control: { label: "Search" } })), "write"); assert.equal(stepIcon("Asked you, and you answered"), "voice"); assert.equal(stepIcon("The page changed, so nothing was pressed"), "float");
});
test("letters stand under their day, and a sender keeps one sign", () => {
  const now = new Date(2026, 11, 23, 9), at = (day, hour) => new Date(2026, 11, day, hour).getTime() / 1000;
  assert.deepEqual([at(23, 1), at(22, 23), at(18, 9), at(12, 9), 0, at(24, 1)].map(when => dayWords(when, now)), ["Today", "Yesterday", "This week", "Earlier", "Earlier", "Today"]);
  assert.deepEqual(signOf({ name: "Zoë", address: "zoe@example.org" }), signOf({ name: "zoë K.", address: "Zoe@Example.org" })); assert.equal(signOf({ name: "“Élan”", address: "a@b.org" }).letter, "É"); assert.equal(signOf(undefined).letter, "U"); assert.ok(signOf({ name: "", address: "x@y.org" }).color < 6);
  for (const machine of ["no-reply@shop.example", "noreply@a.org", "notifications@x.org", "do-not-reply@y.org"]) assert.equal(noAnswer(machine), true, machine); for (const person of ["nora@a.org", "reply@a.org", ""]) assert.equal(noAnswer(person), false, person);
});

test("STEP-3D-1: every step of her work in the chat has the 3D piece of what it uses", () => {
  const sign = (name, args) => stepSign(describeAgentStep(name, args));
  for (const [name, args, is] of [["web_fetch", { url: "https://html.duckduckgo.com/html/?q=bears" }, "search"], ["web_fetch", { url: "https://www.nps.gov/yell/hours.htm" }, "web"], ["get_weather", { place: "Oslo" }, "weather"], ["wikipedia", { question: "who was Plato" }, "wiki"],
    ["show_on_globe", { what: "Lisbon" }, "world"], ["list_folder", { path: "." }, "folders"], ["read_file", { path: "notes.txt" }, "read"], ["search_files", { path: ".", query: "rent" }, "search"], ["find_files", { description: "my resume" }, "search"],
    ["write_file", { path: "list.txt" }, "write"], ["watch_recording", { path: "." }, "motion"], ["open_on_pc", { what: "Calculator" }, "pc"]]) assert.equal(sign(name, args), is, name);
  for (const view of Object.keys(VIEWS)) assert.notEqual(sign("show_view", { view }), "pc", view);
  // What no rule knows, and a step of an old chat without words, still has one, and each is a real picture.
  for (const label of ["An unreadable tool request", undefined, "Search the web", "Read the page a.example", "Weather for Oslo", "Open Music", "Open Graphs on “x^2”"]) assert.match(signUrl(stepSign(label)), /assets\/signs\/[a-z]+\.webp/, String(label));
});
