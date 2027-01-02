// FLIGHT-1: into the star that was pressed, and back out of it.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { DISC, FALL, FRESH, GROW, IN, OUT, createFlight, growth } from "../ui/flight.mjs";

const read = name => readFileSync(new URL(`../ui/${name}`, import.meta.url), "utf8");
const BOX = { left: 248, top: 0, right: 1396, bottom: 889 };

/** A page with as much of the browser as the flight uses. */
function stage({ may = () => true, pictures } = {}) {
  let time = 0, press; const made = [], flares = [];
  const element = tag => { const node = { tag, dataset: {}, children: [], style: { setProperty(name, value) { this[name] = value; } }, setAttribute() {}, showPopover() {}, append(...kids) { this.children.push(...kids); }, remove() { this.gone = true; }, animate(frames, options) { this.played = { frames, ...options }; return { finished: new Promise(done => { this.end = done; }) }; } }; made.push(node); return node; };
  const document = { createElement: element, body: element("body"), addEventListener: (_, run) => { press = run; }, defaultView: { getComputedStyle: node => ({ getPropertyValue: () => node.colour ?? "" }) } };
  const button = (x, y, { place = true, visible = true, colour } = {}) => {
    const star = { getBoundingClientRect: () => ({ left: x - 10, top: y - 10, width: 20, height: 20 }), animate: (...a) => { flares.push(a); } };
    const node = { colour, isConnected: true, visible, checkVisibility() { return this.visible; }, querySelector: () => star, closest: what => what === "button,a" ? node : place ? {} : null };
    return node;
  };
  const orb = button(1277, 212), view = { dataset: {}, getBoundingClientRect: () => BOX };
  const flight = createFlight(document, { may, pictures, orb: () => orb, now: () => time });
  const discs = () => made.filter(node => node.className?.split(" ")[0] === "flight");
  return { flight, view, body: document.body, orb, button, discs, flares, press: node => press({ target: node }), wait: ms => { time += ms; } };
}
const at = disc => [disc.children[0].style.left, disc.children[0].style.top];

test("the disc covers the whole box from any point, also from a tab beside it", () => {
  for (const point of [{ x: 700, y: 400 }, { x: 260, y: 10 }, { x: 120, y: 286 }]) {
    const cover = growth(point, BOX) * DISC / 2 * .66;
    for (const [x, y] of [[248, 0], [1396, 0], [248, 889], [1396, 889]]) assert.ok(cover >= Math.hypot(x - point.x, y - point.y) - .001);
  }
  assert.ok(IN <= 600 && OUT <= 500, "short enough for every day");
});

test("tool surfaces keep their texture in both directions", () => {
  const tools = { water: "water", solar: "solar", recorder: "sound", music: "sound",
    metronome: "sound", beats: "sound", writer: "paper", resume: "paper", invoice: "paper", flash: "paper", family: "solar" };
  for (const [id, texture] of Object.entries(tools)) {
    const page = stage();
    page.view.id = id;
    page.flight.into(page.view);
    page.flight.out(page.view)();
    assert.deepEqual(page.discs().map(d => d.className), Array(2).fill("flight flight-" + texture));
  }
});

test("it starts at the star, in its colour, and falls back into it", async () => {
  const page = stage(), star = page.button(440, 253, { colour: "#b9ccff" });
  page.press(star);
  page.press(page.button(0, 0, { visible: false }));          // the hidden card the star presses
  page.flight.into(page.view);
  const [disc] = page.discs(); assert.deepEqual(at(disc), ["192px", "253px"]); assert.equal(disc.children[0].style["--star"], "#b9ccff");
  assert.ok("flight" in page.view.dataset); assert.equal(disc.children[0].played.duration, IN);
  for (const part of [disc.children[0], ...disc.children[0].children]) part.end();
  await new Promise(done => setTimeout(done)); assert.ok(disc.gone, "nothing is left on the page");
  const land = page.flight.out(page.view); assert.equal(page.discs().length, 1); land();
  assert.deepEqual(at(page.discs()[1]), ["192px", "253px"]); assert.equal(page.flares.length, 1);
});

test("asked for in words, or long after a press, it comes from her orb", () => {
  for (const before of [() => {}, page => page.press(page.button(700, 812, { place: false })), page => { page.press(page.button(440, 253)); page.wait(FRESH + 1); }]) {
    const page = stage(); before(page); page.flight.into(page.view); assert.deepEqual(at(page.discs()[0]), ["1029px", "212px"]);
  }
});

test("without motion there is none, and a star that is gone calls nothing back", () => {
  const still = stage({ may: () => false }); still.press(still.button(440, 253)); still.flight.into(still.view); still.flight.out(still.view)();
  assert.equal(still.discs().length, 0); assert.ok(!("flight" in still.view.dataset));
  const page = stage(), card = page.button(440, 253); page.press(card); page.flight.into(page.view);
  const land = page.flight.out(page.view); card.visible = false; land(); assert.equal(page.discs().length, 1);
});

test("only size and light move, and a page that takes over closes a view without a way back", () => {
  const code = read("flight.mjs"), moved = new Set([...code.matchAll(/\{ (\w+): (?:size|\.?\d)/g)].map(([, name]) => name));
  assert.deepEqual([...moved].filter(name => !["transform", "opacity", "scale", "duration"].includes(name)), []);
  assert.match(read("olympus.mjs"), /view\.close\.plain \?\? view\.close/); assert.match(read("view-frame.mjs"), /other\.close\.plain\(\)/);
  assert.match(read("view-frame.css"), /\.flight \{[^}]*pointer-events:none/);
});

test("CARD-FLIGHT-1: a card's picture grows into the page and falls back, also over a whole window", () => {
  const image = { naturalWidth: 640, src: "card.webp", getBoundingClientRect: () => ({ left: 300, top: 100, width: 280, height: 140 }) };
  for (const over of [false, true]) {
    const page = stage({ may: () => !over, pictures: () => true }), card = page.button(440, 170); card.querySelector = what => what.includes("img") ? image : card;
    page.body.showPopover = () => {}; page.press(card); page.flight[over ? "over" : "into"](page.view);
    const [first] = page.discs(); assert.match(first.className, /^flight flight-picture/); assert.ok("flight" in page.view.dataset);
    const [night, frame] = first.children; assert.deepEqual([frame.style.left, frame.style.top, frame.style.width], ["52px", "100px", "280px"]); assert.equal(frame.children[0].src, "card.webp"); assert.equal(night.played.duration, GROW);
    page.flight.out(page.view, over)(); assert.equal(page.discs()[1].children[1].played.duration, FALL);
  }
  // Without the means to lift it over such a view, or after words instead of a press, it simply opens.
  const page = stage({ pictures: () => true }); page.flight.over(page.view); assert.equal(page.discs().length, 0); assert.ok(!("flight" in page.view.dataset));
  assert.ok(GROW < IN && FALL < OUT);
});
