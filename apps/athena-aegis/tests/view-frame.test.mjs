// VIEW-FRAME-1: every full-screen view has the same frame.
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import test from "node:test";
import { BESIDE, NARROW, PICTURES, beside, frameViews, hallOf, topView } from "../ui/view-frame.mjs";
import { GROUPS } from "../ui/groups.mjs";
import { titleSign } from "../ui/signs.mjs";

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
  for (const [, name] of css.matchAll(/var\((--[\w-]+)/g)) if (!["--full", "--title-sign", "--thing"].includes(name)) assert.ok(known.includes(`${name}:`) || known.includes(`@property ${name} `), name); // --full: a slider's page says it; --title-sign: signTitle; --thing: the piece in the markup
});

// BACK-TO-SETTINGS-1: Privacy, opened from Settings, said "Back to chat" and went to the chat.
test("the way back says where it leads: to the chat, or to Settings for a page opened there", () => {
  const words = { textContent: "" }, heard = { click: [], close: [] }, went = [];
  const back = { dataset: {}, removeAttribute() {}, set innerHTML(_) {}, querySelector: () => words, addEventListener: (name, run) => heard[name]?.push(run) };
  const bar = { querySelector: what => what === ".view-up" ? null : back, prepend() {} };
  const view = { id: "privacy", ownerDocument: { querySelector: () => null }, dataset: {}, style: { setProperty() {} }, open: false, showModal() {}, show() { this.open = true; }, close() { this.open = false; for (const run of heard.close) run(); },
    querySelector: what => what.startsWith(":scope") ? bar : what === "[autofocus]" ? {} : back, addEventListener: (name, run) => heard[name]?.push(run) };
  const page = { defaultView: { matchMedia: () => ({ matches: true }), addEventListener() {} }, querySelectorAll: () => [view], querySelector: () => null, addEventListener() {} };
  let from = "settings";
  assert.equal(frameViews(page, () => went.push("chat"), shown => went.push(shown?.id ?? "none"), () => from === "settings" ? "Back to Settings" : ""), 1);
  view.showModal(); assert.equal(words.textContent, "Back to Settings"); assert.ok("stays" in back.dataset);
  for (const run of heard.click) run({ target: {} }); view.close();
  assert.deepEqual(went, ["privacy", "none"], "the chat is not shown: Settings is still under the page");
  from = "chat"; went.length = 0; view.showModal(); assert.equal(words.textContent, "Back to chat"); assert.ok(!("stays" in back.dataset));
  for (const run of heard.click) run({ target: {} }); view.close();
  assert.deepEqual(went, ["privacy", "chat", "none"]);
  // The app asks its tabs, each time a page opens.
  assert.match(read("app.js"), /\(\)=>\$\("olympus"\)\.dataset\.group==="settings"\?"Back to Settings":"",\s*createFlight\(/);
  for (const pack of ["de", "es", "fr", "it", "pt"]) assert.ok(read(`lang/${pack}.mjs`).includes('"Back to Settings"'), pack);
});

// Solitaire marked its open cards with data-up: on a phone Back pressed a card and never led out of the game.
test("data-up means the way out and nothing else, so no stylesheet and no view uses it for a look", () => {
  const ui = new URL("../ui/", import.meta.url);
  for (const name of readdirSync(ui).filter(name => /\.(?:css|mjs|js)$/.test(name) && name !== "phone-back.mjs")) assert.doesNotMatch(read(name), /\[data-up\]|dataset\.up\b|flag\(\w+, "up", /, name);
});

// WAY-UP-1: on a phone "back to the list" and "back to the chat" stood side by side as two arrows.
test("a button for the way out of something inside a view belongs to the frame, in every view that has one", () => {
  const ups = [...html.matchAll(/<button[^>]*class="[^"]*view-up[^"]*"[^>]*>/g)].map(([tag]) => tag); assert.equal(ups.length, 11);
  for (const [tag] of html.matchAll(/<button[^>]*(?:class="[^"]*jobs-back[^"]*"|data-law="back")[^>]*>/g)) assert.match(tag, /view-up/);
  assert.ok(css.includes(`@media ${NARROW.replace(": ", ":")}`), "the same width in the code and the styles");
});

// GOLD-1: a view's own file cannot make a button gold, because the frame's rule for every button outweighs a rule
// of two classes. Six tools had written their main action as gold and showed it plain. The frame names them.
test("the main action of each state is the gold button, and the bar's button gives way to it", () => {
  const lines = css.split("\n"), gold = lines.find(line => line.startsWith("dialog.pulse:not(.jobs[data-picked=true],.mail) .pulse-form button[type=submit]"));
  assert.match(gold, /\{[^}]*background:var\(--a-gilt\)[^}]*color:var\(--a-gold-ink\)/);
  const named = [".room-go", ".meeting-gold", ".streets-gold", ".lessons-gold", "[data-studio=tools] .studio-gold", ".now-gold", ".translate-start:not([aria-pressed=true])", ".wiki-gold[data-pack]"];
  for (const name of named) assert.ok(gold.includes(name), `${name} is in the frame's gold list`);
  assert.ok(gold.includes("dialog.pulse:is(.jobs,.mail,.calendar) button.jobs-main"), "a calendar panel's Add it");
  // Each name is one the page or its view really uses, so the list does not go stale.
  const used = html + ["room-view", "meeting-view", "map-view", "lessons-view", "studio-view", "now-view", "translate-view", "wiki-view", "calendar-view"].map(name => read(`${name}.mjs`)).join("\n");
  for (const word of ["room-go", "meeting-gold", "streets-gold", "lessons-gold", "studio-gold", "now-gold", "translate-start", "wiki-gold", 'data-studio="tools"', "jobs-main"]) assert.ok(used.includes(word), word);
  // Where a state has its own main action, the button beside the field is plain. One gold button for each state.
  const plain = lines.find(line => line.includes(".pulse-form button[type=submit] {background:var(--a-glass)"));
  assert.ok(lines.indexOf(plain) > lines.indexOf(gold), "the later rule wins");
  for (const state of [".jobs[data-picked=true]", ".lessons:not([data-page=welcome])", ".studio:not([data-kind=none])", ".calendar[data-panel]", ".now", ".meeting"]) assert.ok(plain.includes(state), state);
  assert.match(read("lessons-view.mjs"), /"review" : lesson \? "lesson" : place\.page; root\.dataset\.page = page/); assert.match(read("studio-view.mjs"), /root\.dataset\.kind = work\?\.kind \?\? "none"/); assert.match(read("calendar-view.mjs"), /root\.dataset\.panel = "true"/);
  // No view file tries again with a rule the frame outweighs without saying so here.
  for (const [file, rule] of [["now.css", ".now .now-gold"], ["lessons.css", ".lessons .lessons-gold"], ["wiki.css", ".wiki .wiki-gold"]]) if (read(file).includes(`${rule} {background:var(--a-gilt)`)) assert.ok(gold.includes(rule.split(" ")[1]) || gold.includes("data-wiki=get"), `${rule} needs the frame`);
});

// Labels are translated, so a rule that picks a button by the words of its label holds in English only: the round
// cross of the small windows lost its shape in five languages. A view is styled by a class or a data attribute.
test("no full-screen view is styled by the words of a label", () => {
  const files = readdirSync(new URL("../ui/", import.meta.url)).filter(name => name.endsWith(".css"));
  assert.ok(files.length > 40, `${files.length} files`);
  for (const file of files) for (const [found] of read(file).matchAll(/\[(?:aria-label|title|placeholder|alt)[\^*$~|]?=[^\]]*\]/g)) assert.fail(`${file}: ${found}`);
});

// FULL-VIEW-1: a picture between two panels had less than half of the page. One press clears the panels.
test("the views that are a picture can have the whole page, and Escape gives the panels back first", () => {
  // A page of just what the frame asks for.
  const node = (more = {}) => { const heard = {}; return { dataset: {}, style: { setProperty() {} }, attributes: {}, children: [], setAttribute(name, value) { this.attributes[name] = value; }, removeAttribute() {}, append(child) { this.children.push(child); }, prepend() {}, querySelector: () => null, querySelectorAll: () => [],
    addEventListener(name, run, { capture = false } = {}) { (heard[name] ??= []).push({ run, capture }); },
    removeEventListener(name, run) { heard[name] = (heard[name] ?? []).filter(each => each.run !== run); }, querySelectorAll: () => [],
    dispatchEvent(event) { let stopped = false; event.preventDefault ??= () => { event.defaultPrevented = true; }; event.stopImmediatePropagation = () => { stopped = true; }; for (const { run } of [...heard[event.type] ?? []].sort((a, b) => b.capture - a.capture)) { if (stopped) break; run(event); } return !event.defaultPrevented; }, ...more }; };
  let asked = 0; const window = { addEventListener() {}, Event: class { constructor(type) { this.type = type; } }, dispatchEvent: event => { if (event.type === "resize") asked++; }, matchMedia: () => ({ matches: true }) };
  const page = node({ defaultView: window, createElement: () => node() }), words = {}, back = node({ querySelector: () => words }), bar = node({ querySelector: what => what === ".view-up" ? null : back });
  const view = node({ id: "chess", ownerDocument: page, open: false, showModal() {}, show() { this.open = true; }, close() { this.open = false; this.dispatchEvent({ type: "close" }); }, querySelector: what => what.startsWith(":scope") ? bar : what === "[autofocus]" ? {} : back });
  page.querySelectorAll = () => [view]; let quit = 0; view.addEventListener("cancel", () => quit++);
  assert.equal(frameViews(page), 1); const [button] = bar.children, panel = { offsetWidth: 320 }, press = () => button.dispatchEvent({ type: "click" }), escape = () => page.dispatchEvent({ type: "keydown", key: "Escape" });
  view.showModal(); assert.equal(button.attributes["aria-pressed"], "false"); assert.equal(beside(view, panel), 320);
  press(); assert.ok("full" in view.dataset); assert.equal(button.attributes["aria-pressed"], "true"); assert.equal(asked, 1, "the view measures its panels again"); assert.equal(beside(view, panel), 0); assert.equal(beside(view, null), 0);
  view.dataset.quiz = ""; assert.equal(beside(view, panel), 320, "the answers of a quiz are in the panel, so it stays"); delete view.dataset.quiz;
  escape(); assert.ok(!("full" in view.dataset) && view.open, "Escape gives the panels back"); assert.equal(quit, 0, "and the view did not hear of it"); escape(); assert.ok(!view.open); assert.equal(quit, 1);
  view.showModal(); press(); view.close(); assert.ok(!("full" in view.dataset), "opened again it has its panels"); assert.equal(button.attributes["aria-pressed"], "false");
  // Each of them is a view with a panel, and asks for the width with the frame's own question.
  for (const id of PICTURES) { const own = html.match(new RegExp(`<dialog id="${id}"[\\s\\S]*?</dialog>`))?.[0]; assert.ok(own, id); assert.match(own, /class="pulse-panel (?:pulse-side|pulse-info|physics-toys)"/, id); }
  for (const name of ["graph", "molecule", "body", "places", "chess", "solar", "sky", "pulse"]) assert.match(read(`${name}-view.mjs`), /beside\(root, /, name);
  assert.match(css, /@media \(min-width:761px\) \{\n dialog\.pulse\[data-full\]>:is\(\.pulse-side,\.physics-toys,\.physics-worlds\),dialog\.pulse\[data-full\]:not\(\[data-quiz\]\)>\.pulse-info>:not\(h3,\.chess-words,\.graph-key\) \{display:none\}/, "never on a window where the button is not there to bring them back");
  for (const pack of ["de", "es", "fr", "it", "pt"]) for (const text of ["Full view", "Show only the picture", "Show the panels again"]) assert.ok(read(`lang/${pack}.mjs`).includes(`"${text}": "`), `${pack}: ${text}`);
});

// VIEW-ROOM-1: on a phone Universe guessed how tall its buttons were, and the date stood on the list of worlds.
test("on a phone the card of a picture view ends where its buttons begin, and no view guesses that by itself", () => {
  assert.match(css, /dialog\.pulse:is\(\.solar,\.sky,\.chess,\.graphs,\.molecules,\.body\) :is\(\.pulse-side,\.pulse-info\) \{bottom:calc\(var\(--foot-room\)/);
  for (const file of ["solar", "sky", "chess", "graph", "molecule", "body"]) for (const [rule] of read(`${file}.css`).slice(read(`${file}.css`).indexOf("@media (max-width:760px)")).matchAll(/^ [^\n{]*\.pulse-(?:info|side)[^\n{]*\{[^}]*\}/gm)) assert.doesNotMatch(rule, /[;{]bottom:/, `${file}: ${rule}`);
  let measure = null; const set = [], foot = { offsetHeight: 90, offsetTop: 700 }, gone = { textContent: "" };
  const back = { dataset: {}, removeAttribute() {}, set innerHTML(_) {}, querySelector: () => gone, addEventListener() {} }, bar = { querySelector: what => what === ".view-up" ? null : back, prepend() {}, append() {}, addEventListener() {} };
  const view = { id: "solar", dataset: {}, clientHeight: 800, style: { setProperty: (...one) => one[0] === "--title-sign" || set.push(one) }, showModal() {}, close() {}, addEventListener() {}, querySelector: what => what === ":scope > .pulse-foot" ? foot : what.startsWith(":scope") ? bar : what === "[autofocus]" ? {} : back };
  view.ownerDocument = { createElement: () => ({ setAttribute() {}, addEventListener() {} }), defaultView: { ResizeObserver: class { constructor(run) { measure = run; } observe(node) { assert.equal(node, foot); } } } };
  frameViews({ defaultView: { matchMedia: () => ({ matches: false }), addEventListener() {} }, querySelectorAll: () => [view], addEventListener() {} });
  measure(); assert.deepEqual(set, [["--foot-room", "100px"]]);
  foot.offsetHeight = 0; measure(); assert.equal(set.length, 1, "a view that is closed is not measured");
});

test("the late word of a closing never reaches a page that is open again", () => {
  const code = readFileSync(new URL("../ui/view-frame.mjs", import.meta.url), "utf8");
  assert.match(code, /addEventListener\("close", event => \{ if \(event\.target\.open && views\.includes\(event\.target\)\) event\.stopImmediatePropagation\(\); \}, \{ capture: true \}\)/);
});

// GILT-1: gold metal, blue glass, lit glass, slate and the well are one set of materials for the whole app.
test("words stay readable on the lightest place of every material, and each ends in its plain color", () => {
  const sheet = read("design.css"), one = name => new RegExp(`--a-${name}:([^;]+);`).exec(sheet)[1];
  const light = hex => { const [r, g, b] = hex.slice(1).match(/../g).map(part => parseInt(part, 16) / 255).map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  const ratio = (a, b) => { const [low, high] = [light(a), light(b)].sort((x, y) => x - y); return (high + .05) / (low + .05); };
  for (const [name, ink, least] of [["gilt", "gold-ink", 7], ["glass", "ink", 7], ["glass", "ink-3", 4.5], ["lit", "ink", 4.5], ["slate", "ink", 7], ["slate", "ink-3", 4.5], ["well", "ink-3", 4.5]]) {
    const made = one(name); assert.match(made, /^linear-gradient\(.+\) #[0-9a-f]{6}$/, `${name} ends in a plain color`);
    for (const stop of made.match(/#[0-9a-f]{6}/g)) assert.ok(ratio(stop, one(ink)) >= least, `${ink} on ${stop} of ${name}: ${ratio(stop, one(ink)).toFixed(2)}`);
  }
});

test("the menu shows the same 3D pieces as the tools behind it", () => {
  const page = read("index.html"), tabs = [...page.matchAll(/class="oly-tab"[^>]*>\s*<span class="([^"]+)" style="--icon:url\(\.\/([^)]+)\)/g)];
  assert.equal(tabs.length, 10);
  for (const [, kind, file] of tabs) { assert.equal(kind, "oly-glyph oly-sign"); assert.match(file, /^assets\/signs\//); assert.ok(statSync(new URL(`../ui/${file}`, import.meta.url)).size > 500, file); }
});

// HALLS-3D-1
test("each tab of tools has its own hall behind its pages, and a picture view none", () => {
  const sheet = read("view-frame.css"), view = (id, card) => ({ id, ownerDocument: { querySelector: wanted => wanted === `.ability[aria-controls="${id}"]` && card ? { id: card } : null } });
  for (const { id, abilities } of GROUPS) {
    assert.ok(sheet.includes(`:is([data-hall=${id}],.olympus[data-group=${id}]) {--hall:url("./assets/halls/${id}.webp")}`), id); // the tab and its pages
    assert.ok(read("olympus.css").match(/\.olympus\[data-view=group\]:is\((.+?)\)>\.oly-hall\{opacity:1\}/)[1].includes(`[data-group=${id}]`), id);
    const { size } = statSync(new URL(`../ui/assets/halls/${id}.webp`, import.meta.url)); assert.ok(size > 20_000 && size < 120_000, `${id}: ${size}`);
    assert.equal(hallOf(view("some-view", abilities[0])), id);
  }
  assert.equal(hallOf(view("chess", "nav-chess")), "", "the board fills the view by itself");
  assert.equal(hallOf(view("privacy", "nav-privacy")), "settings"); assert.equal(hallOf(view("unknown")), "");
  assert.match(sheet, /data-contrast=more\] dialog\.pulse\[data-hall\]::before \{opacity:0\}/, "nothing behind the words in high contrast");
});

// HANDLES-1, CHOSEN-1
test("sliders, ticks and bars are the same gold in every tool, and what is chosen is lit glass", () => {
  const ui = new URL("../ui/", import.meta.url), own = new Set(["app.css", "chrome-materials.css"]);
  for (const name of readdirSync(ui).filter(name => name.endsWith(".css") && !own.has(name))) {
    const sheet = read(name);
    if (name !== "first-run.css" && name !== "language.css") assert.doesNotMatch(sheet, /accent-color/, `${name}: no slider or tick of its own color`);
    if (!["view-frame.css", "sky.css"].includes(name)) assert.doesNotMatch(sheet, /::-webkit-slider-thumb/, name);
    assert.doesNotMatch(sheet, /#62e5ff/, `${name}: the old teal is gone`);
  }
  assert.match(css, /::-webkit-slider-thumb \{[^}]*background:var\(--a-ball\)/); assert.match(css, /:checked \{background:var\(--a-gilt\)/); assert.match(css, /progress-value \{[^}]*var\(--a-gilt\)/);
  assert.match(css, /animation-range:entry 100% exit 0%!important/, "the light behind the ball stays true with motion off");
});

// SWITCH-3D-1
test("every switch is the same: silver in a dark groove when off, gold with light behind it when on", () => {
  const tokens = read("design.css");
  for (const name of ["--a-off", "--a-on", "--a-silver", "--a-lane"]) assert.ok(tokens.includes(` ${name}:`), name);
  for (const [name, off, on] of [["olympus.css", "var(--a-off)", "var(--a-on)"], ["dialogs.css", "var(--a-off)", "var(--a-on)"], ["privacy.css", "var(--a-silver)", "var(--a-lane)"], ["bills.css", "var(--a-silver)", "var(--a-lane)"], ["home.css", "var(--a-silver)", "var(--a-lane)"], ["world.css", "var(--a-silver)", "var(--a-lane)"]]) assert.ok(read(name).includes(off) && read(name).includes(on), name);
});

test("TITLE-3D-1: every page and window has a 3D thing before its name", () => {
  for (const [, id] of html.matchAll(/<dialog [^>]*?\bid="([\w-]+)"/g)) if (id !== "first-run") assert.match(titleSign(id), /assets\/signs\/([a-z]+)\.webp/, id);
});

test("FORM-3D-1: each part of a form that has a piece names a picture that is there, and no field brings its own color", () => {
  const html = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8"), pieces = [...html.matchAll(/data-head-sign[^>]*>/g)];
  assert.ok(pieces.length >= 20);
  // Music's cards already had a data-piece of their own, and the rule for headings took the dark ground from under their names.
  for (const file of readdirSync(new URL("../ui/", import.meta.url)).filter(name => name.endsWith(".mjs"))) assert.doesNotMatch(readFileSync(new URL(`../ui/${file}`, import.meta.url), "utf8"), /headSign|data-head-sign/, file);
  for (const [tag] of pieces) { const path = /style="--thing:url\((\.\/assets\/[\w/-]+\.webp)\)"/.exec(tag)?.[1]; assert.ok(path, tag); assert.ok(existsSync(new URL(`../ui/${path}`, import.meta.url)), path); }
  for (const page of ["bills", "beats", "crossword", "flash", "habits", "instruments", "near", "prompter", "roomplan", "scores", "wallcal", "wheel", "family", "dialogs"]) assert.doesNotMatch(readFileSync(new URL(`../ui/${page}.css`, import.meta.url), "utf8"), /#0a1c3a(d9)?[;}]|#0b1831[;}]/, page);
});

test("HALLS-TALL-1: every hall is there for a PC and for a phone, and no page sizes it by itself", () => {
  const ui = new URL("../ui/", import.meta.url), frame = readFileSync(new URL("view-frame.css", ui), "utf8"), halls = [...new Set([...frame.matchAll(/assets\/halls\/([\w-]+)\.webp/g)].map(([, name]) => name))];
  assert.equal(halls.length, 14); assert.equal(halls.filter(name => name.endsWith("-tall")).length, 7);
  for (const name of halls) assert.ok(existsSync(new URL(`assets/halls/${name}.webp`, ui)), name);
  for (const name of readdirSync(ui).filter(name => name.endsWith(".css"))) assert.doesNotMatch(readFileSync(new URL(name, ui), "utf8"), /background-size:auto,auto 118%/, name);
});
