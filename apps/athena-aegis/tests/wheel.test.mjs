// WHEEL-1: the pick is fair and the wheel really stops at it, nobody is picked
// twice where that was wanted, and only a wheel to spin is a wheel.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { MOST, WHEEL_KEY, createWheel, eased, entriesOf, sliceAt, stillOn, turnTo } from "../ui/wheel-logic.mjs";
import { READY, hearWheel, parseWheelRequest, readList, stoppedAt, wheelAnswer } from "../ui/wheel-source.mjs";
import { makeTranslator } from "../ui/language.mjs";
import { CHILD_SCREENS } from "../ui/profiles-view.mjs";
import { routeOf } from "./everyday/route.mjs";

const store = (first = {}) => { const all = new Map(Object.entries(first)); return { getItem: key => all.get(key) ?? null, setItem: (key, value) => all.set(key, String(value)), removeItem: key => all.delete(key) }; };

test("the turn always ends at the one that was drawn", () => {
  for (let count = 1; count <= MOST; count++) for (let at = 0; at < count; at++) for (const spot of [0, .5, 1]) for (const from of [0, -3, 359.9, 123.4]) {
    const to = turnTo(from, at, count, spot); assert.equal(sliceAt(to, count), at, `${at} of ${count} from ${from}`); assert.ok(to - from >= 1800 && to - from < 2160, "five turns and a bit, always forwards");
  }
  assert.equal(eased(0), 0); assert.equal(eased(1), 1); let last = 0, step = 1; for (let t = .05; t < 1; t += .05) { const now = eased(t); assert.ok(now > last && now - last < step); step = now - last; last = now; }
});
test("everybody has the same chance", () => {
  const wheel = createWheel(), names = ["A", "B", "C", "D", "E"], seen = {}; wheel.put(names); for (let nr = 0; nr < 20_000; nr++) { const { name, at } = wheel.draw(); assert.equal(names[at], name); seen[name] = (seen[name] ?? 0) + 1; }
  for (const name of names) assert.ok(Math.abs(seen[name] - 4000) < 330, `${name}: ${seen[name]}`);
});
test("nobody is picked twice where that was wanted, and a name written twice counts twice", () => {
  const wheel = createWheel({ storage: store() }); wheel.put(["Anna", "Ben", "Anna", "Cara"]); wheel.taking = true; const order = [];
  while (wheel.left.length) { const { name } = wheel.draw(); wheel.stopped(name); order.push(name); } assert.deepEqual([...order].sort(), ["Anna", "Anna", "Ben", "Cara"]); assert.deepEqual(wheel.gone, order); assert.equal(wheel.draw(), null);
  wheel.back(); assert.equal(wheel.left.length, 4); wheel.stopped("Anna"); assert.deepEqual(wheel.left, ["Ben", "Anna", "Cara"]); wheel.edit(["Ben", "Cara"]); assert.deepEqual(wheel.gone, [], "somebody no longer on it was not picked from it"); wheel.taking = false; wheel.stopped("Ben"); assert.deepEqual(wheel.left, ["Ben", "Cara"]);
  assert.deepEqual(stillOn(["a", "b", "a"], ["a"]), ["b", "a"]);
});
test("the wheel is kept, the one before too, and a broken store is an empty wheel", () => {
  const storage = store(), wheel = createWheel({ storage }); wheel.put(["Anna", "Ben"]); wheel.taking = true; wheel.stopped("Ben"); wheel.put(["Pizza", "Tacos"]);
  const again = createWheel({ storage }); assert.deepEqual([again.items, again.taking, again.hasBefore], [["Pizza", "Tacos"], true, true]); again.swap(); assert.deepEqual([again.items, again.gone], [["Anna", "Ben"], ["Ben"]]); again.swap(); assert.deepEqual(again.items, ["Pizza", "Tacos"]);
  again.put([]); assert.equal(again.swap(), true); assert.deepEqual(again.items, ["Pizza", "Tacos"]); again.mix(); assert.deepEqual([...again.items].sort(), ["Pizza", "Tacos"]); again.forget(); assert.equal(storage.getItem(WHEEL_KEY), null);
  for (const bad of ["{", "7", "null", '{"items":5}', '{"items":[1,null,{}],"gone":["x"]}']) assert.deepEqual(createWheel({ storage: store({ [WHEEL_KEY]: bad }) }).items, []);
});
test("what is written in the field", () => {
  assert.deepEqual(entriesOf(" anna \n\n ben  miller\r\ncara, the tall one"), ["Anna", "Ben miller", "Cara, the tall one"]); assert.deepEqual(entriesOf("pizza, tacos; sushi"), ["Pizza", "Tacos", "Sushi"]); assert.deepEqual(entriesOf(""), []); assert.equal(createWheel().put(Array.from({ length: 80 }, (_, at) => `n${at}`)), MOST);
});
test("asked for in plain words", () => {
  const food = { spin: true, items: ["Pizza", "Tacos", "Sushi"] };
  for (const [ask, wish] of [["spin the wheel", { spin: true }], ["Hey Athena, spin the wheel please", { spin: true }], ["spin the wheel again", { spin: true }], ["spin the wheel: pizza, tacos or sushi", food], ["Can you spin a wheel with pizza, tacos and sushi?", food], ["put pizza, tacos and sushi on a wheel", food], ["put pizza, tacos and sushi on the wheel and spin it", food], ["let the wheel decide between pizza, tacos and sushi", food], ["let the wheel decide: pizza, tacos, sushi", food], ["spin the wheel\npizza\ntacos\nsushi", food], ["spin the wheel:\npizza\ntacos\nsushi", food],
    ["make a wheel with Anna, Ben and me", { spin: true, items: ["Anna", "Ben", "Me"] }], ["make me a wheel of names with Anna and Ben", { spin: true, items: ["Anna", "Ben"] }], ["spin a wheel with mac and cheese, pizza or tacos", { spin: true, items: ["Mac and cheese", "Pizza", "Tacos"] }], ["spin the wheel for mac and cheese or pizza", { spin: true, items: ["Mac and cheese", "Pizza"] }], ["spin the wheel to see who goes first: Anna, Ben, Cara", { spin: true, items: ["Anna", "Ben", "Cara"] }], ["spin the wheel to decide who does the dishes between Anna and Ben", { spin: true, items: ["Anna", "Ben"] }],
    ["yes or no wheel", { spin: true, ready: "yesno" }], ["spin a yes or no wheel", { spin: true, ready: "yesno" }], ["spin the wheel: yes or no", { spin: true, ready: "yesno" }], ["spin a wheel for dinner", { spin: true, ready: "dinner" }], ["spin the wheel for what's for dinner", { spin: true, ready: "dinner" }], ["spin a dinner wheel", { spin: true, ready: "dinner" }], ["make a wheel with the numbers 1 to 4", { spin: true, items: ["1", "2", "3", "4"] }], ["spin a wheel from 1 to 500", { spin: true, limits: true }],
    ["open the spinning wheel", { look: true }], ["wheel of names", { look: true }], ["make a prize wheel", { look: true }], ["I need a random name picker", { look: true }], ["decision wheel", { look: true }], ["add sushi to the wheel", { add: ["Sushi"] }], ["add Ben and Cara to the wheel", { add: ["Ben", "Cara"] }],
    ["gira la ruleta: pizza, tacos y sushi", food], ["fais tourner la roue avec pizza, tacos et sushi", food], ["dreh das Glücksrad mit Pizza, Tacos und Sushi", food], ["dreh am Rad", { spin: true }], ["gira la ruota: pizza, tacos o sushi", food], ["gire a roleta com pizza, tacos e sushi", food]]) assert.deepEqual(parseWheelRequest(ask), wish, ask);
  assert.deepEqual(parseWheelRequest("spin it again", { last: true }), { spin: true }); assert.equal(parseWheelRequest("spin it again"), null);
  for (const ask of ["who invented the wheel", "what is a spinning wheel", "turn the wheel to the left", "turn the wheel", "make a wheel", "open the wheel", "wheel", "when is wheel of fortune on", "play wheel of fortune", "make a wheel with spokes and a rim", "how do I change a wheel", "spin class near me", "a wheel of cheese, crackers and wine", "add a spare wheel to my shopping list", "add wheels to my list", "steering wheel cover, floor mats", "reinvent the wheel", "roll the dice", "spin me a story about a dragon", "draw a wheel with color and light in CSS", "the wheel of time or the lord of the rings", ""]) assert.equal(parseWheelRequest(ask), null, ask);
  for (const [ask, way] of [["spin the wheel: pizza, tacos or sushi", "wheel"], ["spin the wheel", "wheel"], ["open the wheel", "wheel"], ["make a wheel with Anna, Ben and me", "wheel"], ["wheel of names", "wheel"], ["flip a coin", "quick"], ["pick one: pizza or tacos", "quick"], ["who goes first, Sam or Ann", "quick"], ["add milk to my list", "list"], ["remind me to spin the wheel at 5pm", "reminder"]]) assert.equal(routeOf(ask), way, ask);
  assert.deepEqual(readList("Pizza, and tacos"), ["Pizza", "Tacos"]); assert.equal(readList("pizza"), null);
});
test("what is said while the page is open", () => {
  for (const [ask, wish] of [["spin", { spin: true }], ["Spin it again!", { spin: true }], ["again", { spin: true }], ["next one", { spin: true }], ["noch einmal", { spin: true }], ["take out Ben", { out: "Ben" }], ["take Ben off the wheel", { out: "Ben" }], ["remove Ben from the wheel", { out: "Ben" }], ["add Cara", { add: ["Cara"] }], ["add Cara and Dan", { add: ["Cara", "Dan"] }], ["put everybody back", { back: true }], ["spin the wheel with Anna or Ben", { spin: true, items: ["Anna", "Ben"] }]]) assert.deepEqual(hearWheel(ask), wish, ask);
  for (const ask of ["what's the weather", "add milk to my shopping list", "open my calendar", "go home", "take me home", "take a note", "stop", ""]) assert.equal(hearWheel(ask), null, ask);
});
test("everything it shows is there in the other languages", async () => {
  const page = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8"), part = page.slice(page.indexOf('<dialog id="wheel"'), page.indexOf("</dialog>", page.indexOf('<dialog id="wheel"')));
  const words = [...part.matchAll(/aria-label="([^"]+)"|>([^<>]*[A-Za-z]{2}[^<>]*)</g)].map(hit => (hit[1] ?? hit[2]).trim()).concat(READY.yesno, READY.dinner, "Spin again", "Spinning…", "One more, and it can spin.", "Write names or choices, or take a ready wheel.", "“Ben” is not on the wheel.", stoppedAt(["Tacos"], names => names.join()), ...[[{ limits: true }], [{ look: true }], [{ add: ["x"] }, 3], [{ spin: true }, 3]].map(each => wheelAnswer(...each)));
  assert.ok(words.length > 30); for (const code of ["es", "fr", "de", "it", "pt"]) { const say = makeTranslator((await import(`../ui/lang/${code}.mjs`)).default); for (const text of words) assert.ok(say(text), `${code}: ${text}`); }
});
test("nothing is sent, and a child may use it", () => {
  for (const file of ["logic", "source", "view"]) assert.doesNotMatch(readFileSync(new URL(`../ui/wheel-${file}.mjs`, import.meta.url), "utf8"), /https?:\/\/(?!www\.w3\.org)|localStorage|fetch\(|innerHTML|Math\.random|invoke/);
  assert.ok(CHILD_SCREENS.includes("nav-wheel"));
});

test("a long name stands on two lines that are as alike as they can be", async () => {
  const { inTwo } = await import("../ui/wheel-view.mjs");
  assert.deepEqual(inTwo("Grandma Rosemary Louise of Winterfield"), ["Grandma Rosemary", "Louise of Winterfield"]);
  assert.deepEqual(inTwo("ice cream"), ["ice", "cream"]);
  assert.equal(inTwo("Rosemary"), null);
});
