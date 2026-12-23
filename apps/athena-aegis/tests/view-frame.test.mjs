// VIEW-FRAME-1: every full-screen view has the same frame.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { BESIDE, frameViews, topView } from "../ui/view-frame.mjs";

const read = name => readFileSync(new URL(`../ui/${name}`, import.meta.url), "utf8");
const html = read("index.html"), css = read("view-frame.css");

test("every full-screen view has a bar with one button that leads back", () => {
  const views = [...html.matchAll(/<dialog id="([\w-]+)" class="(?:pulse|world)[ "][\s\S]*?<\/dialog>/g)];
  assert.ok(views.length >= 30, `${views.length} views`);
  for (const [text, id] of views) assert.equal([...text.matchAll(/class="pulse-close"|data-w="close"/g)].length, 1, id);
});

test("Escape is for the last view, unless a dialog blocks the page", () => {
  const sky = { open: true }, chess = { open: true }, shut = { open: false };
  assert.equal(topView([sky, chess, shut], null), chess);
  assert.equal(topView([sky], {}), null);
  assert.equal(topView([shut], null), null);
});

test("the frame takes its colours and sizes from the design system", () => {
  assert.ok(css.includes(`@media ${BESIDE.replace(": ", ":")}`), "the same width in the code and the styles");
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgba?\(/i);
  const known = read("design.css") + css;
  for (const [, name] of css.matchAll(/var\((--[\w-]+)/g)) assert.ok(known.includes(`${name}:`), name);
});

// BACK-TO-SETTINGS-1: Privacy, opened from Settings, said "Back to chat" and went to the chat.
test("the way back says where it leads: to the chat, or to Settings for a page opened there", () => {
  const words = { textContent: "" }, heard = { click: [], close: [] }, went = [];
  const back = { dataset: {}, removeAttribute() {}, set innerHTML(_) {}, querySelector: () => words, addEventListener: (name, run) => heard[name]?.push(run) };
  const bar = { querySelector: () => back, prepend() {} };
  const view = { id: "privacy", dataset: {}, open: false, showModal() {}, show() { this.open = true; }, close() { this.open = false; for (const run of heard.close) run(); },
    querySelector: what => what.startsWith(":scope") ? bar : what === "[autofocus]" ? {} : back, addEventListener: (name, run) => heard[name]?.push(run) };
  const page = { defaultView: { matchMedia: () => ({ matches: true }) }, querySelectorAll: () => [view], querySelector: () => null, addEventListener() {} };
  let from = "settings";
  assert.equal(frameViews(page, () => went.push("chat"), shown => went.push(shown?.id ?? "none"), () => from === "settings" ? "Back to Settings" : ""), 1);
  view.showModal(); assert.equal(words.textContent, "Back to Settings"); assert.ok("stays" in back.dataset);
  for (const run of heard.click) run(); view.close();
  assert.deepEqual(went, ["privacy", "none"], "the chat is not shown: Settings is still under the page");
  from = "chat"; went.length = 0; view.showModal(); assert.equal(words.textContent, "Back to chat"); assert.ok(!("stays" in back.dataset));
  for (const run of heard.click) run(); view.close();
  assert.deepEqual(went, ["privacy", "chat", "none"]);
  // The app asks its tabs, each time a page opens.
  assert.match(read("app.js"), /\(\)=>\$\("olympus"\)\.dataset\.group==="settings"\?"Back to Settings":""\)/);
  for (const pack of ["de", "es", "fr", "it", "pt"]) assert.ok(read(`lang/${pack}.mjs`).includes('"Back to Settings"'), pack);
});

// GOLD-1: a view's own file cannot make a button gold, because the frame's rule for every button outweighs a rule
// of two classes. Six tools had written their main action as gold and showed it plain. The frame names them.
test("the main action of each state is the gold button, and the bar's button gives way to it", () => {
  const lines = css.split("\n"), gold = lines.find(line => line.startsWith("dialog.pulse:not(.jobs[data-picked=true],.mail) .pulse-form button[type=submit]"));
  assert.match(gold, /\{[^}]*background:var\(--a-gold\)[^}]*color:var\(--a-gold-ink\)/);
  const named = [".room-go", ".meeting-gold", ".streets-gold", ".lessons-gold", "[data-studio=tools] .studio-gold", ".now-gold", ".translate-start:not([aria-pressed=true])", "[data-wiki=get]"];
  for (const name of named) assert.ok(gold.includes(name), `${name} is in the frame's gold list`);
  assert.ok(gold.includes("dialog.pulse:is(.jobs,.mail,.calendar) button.jobs-main"), "a calendar panel's Add it");
  // Each name is one the page or its view really uses, so the list does not go stale.
  const used = html + ["room-view", "meeting-view", "map-view", "lessons-view", "studio-view", "now-view", "translate-view", "wiki-view", "calendar-view"].map(name => read(`${name}.mjs`)).join("\n");
  for (const word of ["room-go", "meeting-gold", "streets-gold", "lessons-gold", "studio-gold", "now-gold", "translate-start", 'data-wiki="get"', 'data-studio="tools"', "jobs-main"]) assert.ok(used.includes(word), word);
  // Where a state has its own main action, the button beside the field is plain. One gold button for each state.
  const plain = lines.find(line => line.includes(".pulse-form button[type=submit] {background:var(--a-card)"));
  assert.ok(lines.indexOf(plain) > lines.indexOf(gold), "the later rule wins");
  for (const state of [".jobs[data-picked=true]", ".lessons:not([data-page=welcome])", ".studio:not([data-kind=none])", ".calendar[data-panel]", ".now", ".meeting"]) assert.ok(plain.includes(state), state);
  assert.match(read("lessons-view.mjs"), /"review" : lesson \? "lesson" : "welcome"; root\.dataset\.page = page/); assert.match(read("studio-view.mjs"), /root\.dataset\.kind = work\?\.kind \?\? "none"/); assert.match(read("calendar-view.mjs"), /root\.dataset\.panel = "true"/);
  // No view file tries again with a rule the frame outweighs without saying so here.
  for (const [file, rule] of [["now.css", ".now .now-gold"], ["lessons.css", ".lessons .lessons-gold"], ["wiki.css", ".wiki .wiki-gold"]]) if (read(file).includes(`${rule} {background:var(--a-gold)`)) assert.ok(gold.includes(rule.split(" ")[1]) || gold.includes("data-wiki=get"), `${rule} needs the frame`);
});

// Labels are translated, so a rule that picks a button by the words of its label holds in English only: the round
// cross of the small windows lost its shape in five languages. A view is styled by a class or a data attribute.
test("no full-screen view is styled by the words of a label", () => {
  const files = readdirSync(new URL("../ui/", import.meta.url)).filter(name => name.endsWith(".css") && name !== "dialogs.css");
  assert.ok(files.length > 40, `${files.length} files`);
  for (const file of files) for (const [found] of read(file).matchAll(/\[(?:aria-label|title|placeholder|alt)[\^*$~|]?=[^\]]*\]/g)) assert.fail(`${file}: ${found}`);
});
