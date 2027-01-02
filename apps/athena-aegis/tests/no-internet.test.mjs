// OFFLINE-3: Right now, Sports and Markets say it with one page while nothing comes from the internet.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { reachOf, unreached } from "../ui/now-reach.mjs";
import { frameReach, reachPage } from "../ui/reach-page.mjs";

const read = file => readFileSync(new URL(`../ui/${file}`, import.meta.url), "utf8"), HOST = "Athena could not resolve that host.";
/** As much of a page as the pieces need. */
const node = tag => ({ tag, dataset: {}, style: { setProperty() {} }, classList: { add() {}, toggle(name, on) { this[name] = on; } }, kids: [], on: {}, append(...all) { this.kids.push(...all); }, setAttribute() {}, addEventListener(name, act) { this.on[name] = act; } });
const document = { createElement: node }, all = top => [top, ...top.kids.flatMap(each => typeof each === "object" ? all(each) : [])], words = top => all(top).map(each => each.textContent).filter(Boolean);

test("no connection at all is told apart from one source that is busy", () => {
  assert.equal(unreached(HOST, true), true); assert.equal(unreached(new Error("ESPN did not answer. Check the internet connection."), true), false); assert.equal(unreached(new Error("ESPN did not answer. Check the internet connection."), false), true);
  assert.equal(unreached("The password is wrong.", false), false);
});
test("the page has a title, why, and three things that work without the internet", () => {
  const went = [], page = reachPage(document, reachOf([{ raw: HOST }], true), id => went.push(id)), ideas = all(page).filter(each => each.className === "start-idea");
  assert.ok(words(page).includes("No internet right now")); assert.equal(ideas.length, 3); for (const idea of ideas) idea.on.click(); assert.deepEqual(went, ["nav-sky", "nav-chess", "nav-words"]);
  assert.ok(words(reachPage(document, reachOf([{ raw: "Polymarket did not answer. Check the internet connection." }], true), () => {})).includes("Polymarket is not answering"));
});
test("who chose to stay offline is led to Privacy", () => {
  const went = [], page = reachPage(document, { kind: "stay" }, id => went.push(id)), open = all(page).find(each => each.textContent === "Open Privacy"); open.on.click(); assert.deepEqual(went, ["nav-privacy"]);
});
test("a name that is on no stock market is not a lost connection", () => {
  const page = reachPage(document, { kind: "same", reason: "I could not find Xyz." }, () => {}, "No chart right now"); assert.deepEqual(words(page), ["No chart right now", "I could not find Xyz."]);
});
test("looking again turns gold while there is nothing to read aloud", () => {
  const root = node("dialog"), brief = node("button"), refresh = node("button");
  frameReach(root, { brief, refresh }, { kind: "none" }); assert.deepEqual([root.dataset.gap, brief.hidden, refresh.classList["now-gold"]], ["none", true, true]);
  frameReach(root, { brief, refresh }, { kind: "stay" }); assert.equal(refresh.classList["now-gold"], false);
  frameReach(root, { brief, refresh }, null); assert.deepEqual(["gap" in root.dataset, brief.hidden, refresh.classList["now-gold"]], [false, false, false]);
});
test("all three pages use it, and look again when the connection is back", () => {
  for (const file of ["now-view.mjs", "odds-view.mjs", "markets-view.mjs"]) { const code = read(file); assert.match(code, /reachPage\(document, gap/, file); assert.match(code, /addEventListener\("online", \(\) => \{ if \(root\.open && gap\) void refresh\(true\); \}\)/, file); }
  // A lost connection is known by the words as they came, so these two keep them.
  for (const file of ["odds-view.mjs", "markets-view.mjs"]) assert.doesNotMatch(read(file), /plainTrouble/, file);
});
