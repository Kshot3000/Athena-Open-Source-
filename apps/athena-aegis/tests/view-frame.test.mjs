// VIEW-FRAME-1: every full-screen view has the same frame.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
