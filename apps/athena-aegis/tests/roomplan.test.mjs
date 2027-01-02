// ROOM-PLAN-1: the words that start it, lengths, what is in the way, rooms that come furnished, and what is kept.
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import test from "node:test";
import { PAPER, drawPlan, planFile } from "../ui/roomplan-draw.mjs";
import { FOOT, GROUPS, KINDS, MOST_ROOMS, ROOMPLAN_KEY, THINGS, addThing, boxOf, fitsIn, forget, furnish, gapsOf, isMetric, keep, load, make, newRoom, readLength, settle, showArea, showLength, titleOf, troubles, wallLong } from "../ui/roomplan-logic.mjs";
import { partsIn, wallPieces } from "../ui/roomplan-scene.mjs";
import { hearRoomplan, parseRoomTalk, parseRoomplanRequest, roomTalkAnswer, roomplanAnswer, thingOf } from "../ui/roomplan-source.mjs";
import { CHILD_SCREENS } from "../ui/profiles-view.mjs";

const ask = (said, region = "en-US") => parseRoomplanRequest(said, { region }), feet = n => Math.round(n * FOOT * 10) / 10, sized = (kind, w, d) => ({ kind, w: feet(w), d: feet(d) });

test("plain words start it, with the room and its size", () => {
  for (const said of ["Plan my living room, 12 by 14 feet", "plan my living room 12x14", "can you help me plan my living room? it's 12 by 14".replace("? it's", ", it's"), "make a floor plan of my living room, 12 ft by 14 ft", "furnish a 12 by 14 foot living room", "lay out my living room 12' x 14'", "Athena, please plan my living room that is 12 by fourteen feet"]) assert.deepEqual(ask(said), sized("living", 12, 14), said);
  for (const [said, kind] of [["arrange my bedroom", "bedroom"], ["plan my daughter's room", "kids"], ["how should I arrange my office", "office"], ["create a kitchen layout", "kitchen"], ["design our bathroom", "bath"], ["redesign the dining room", "dining"]]) assert.deepEqual(ask(said), { kind }, said);
  for (const said of ["room planner", "open the room planner", "make a floor plan", "rearrange my furniture", "/roomplan"]) assert.deepEqual(ask(said), {}, said);
  assert.deepEqual(ask("lay out my kitchen 10' x 12'6\""), sized("kitchen", 10, 12.5)); assert.deepEqual(ask("plan a bedroom, 3.5 by 4 meters"), { kind: "bedroom", w: 350, d: 400 }); assert.deepEqual(ask("plan a room 200 by 300 feet"), { kind: "empty", wrong: true });
  const wish = ask("plan a 12 x 14 bedroom with a queen bed, a desk, two nightstands and an aquarium"); assert.deepEqual(wish.things.map(({ kind, many }) => [kind, many]), [["queen", 1], ["desk", 1], ["nightstand", 2]]); assert.deepEqual(wish.missed, ["aquarium"]);
});
test("a bare number is in the owner's own unit, unless no room is that large", () => {
  assert.deepEqual(ask("plan my bedroom 3 by 4", "de-DE"), { kind: "bedroom", w: 300, d: 400 }); assert.deepEqual(ask("plan my bedroom 350 x 420", "en-GB"), { kind: "bedroom", w: 350, d: 420 }); assert.deepEqual(ask("plan my bedroom 12 by 14", "en-GB"), sized("bedroom", 12, 14)); assert.equal(isMetric("en-US"), false); assert.equal(isMetric("de-DE"), true);
});
test("in the app's other languages too", () => {
  for (const [said, kind] of [["Planifica mi dormitorio de 3 por 4 metros", "bedroom"], ["Haz un plano de mi cocina, 3 por 4 metros", "kitchen"], ["Aménage ma chambre, 3 m sur 4 m", "bedroom"], ["Plane mein Wohnzimmer, 3 mal 4 Meter", "living"], ["Arreda la mia camera da letto 3 x 4", "bedroom"], ["Planeje meu quarto de 3 por 4 metros", "bedroom"]]) assert.deepEqual(ask(said, "de-DE"), { kind, w: 300, d: 400 }, said);
  assert.deepEqual(ask("Richte mein Schlafzimmer ein", "de-DE"), { kind: "bedroom" });
});
test("what is about something else stays what it was", () => {
  for (const said of ["plan my day", "plan a trip", "plan a birthday party in my living room", "decorate my living room for christmas", "give me ideas for my living room", "draw a floor plan of the White House", "how much paint for a 12 by 14 room", "how big is a 12 by 14 room", "clean my room", "stand in my room", "book a room", "arrange a meeting room", "design a living room set for my game", "what color should I paint my bedroom", "will it fit in the fridge", "will the turkey fit in the oven", "will a 7 foot sofa fit through a 30 inch door", "will my car fit in the garage", "does a cactus go in the bedroom", "will a plant survive in a dark room", "do you have a bed in your room", "turn off the light in the bedroom", "can you put a reminder in my calendar", "plan de negocios", "plane meinen Tag"]) assert.equal(ask(said), null, said);
});
test("will it fit is worked out from the sizes", () => {
  const answer = (said, room) => { const wish = ask(said); return roomplanAnswer(wish, room === undefined && wish.w ? newRoom(wish.kind, wish.w, wish.d) : room ?? null); };
  assert.equal(answer("will a queen bed fit in a 10 by 10 room?"), "Yes. A usual queen bed is 5 ft by 6 ft 8 in. With its back to the middle of a wall, that leaves 2 ft 6 in on each side and 3 ft 4 in in front. Here is the room to scale.");
  assert.match(answer("can I fit a king bed in a 9 by 9 bedroom"), /leaves 1 ft 4 in on each side.*That is tight to walk through\./); assert.match(answer("will a 90 inch couch fit in a 7 by 6 room"), /^No\. A sofa is 7 ft 6 in by 3 ft, and the room is 7 ft by 6 ft\.$/); assert.match(answer("will a queen bed fit in my bedroom"), /^Tell me how big the room is/);
  assert.equal(ask("will a 7 foot sofa fit in a 10 by 12 foot living room").fit.w, feet(7)); assert.equal(fitsIn({ w: 200, d: 300 }, { w: 250, d: 90 }).side, 25, "the longer wall takes it"); assert.equal(fitsIn({ w: 200, d: 200 }, { w: 250, d: 90 }), null);
});
test("what is said while the page is open", () => {
  const hear = said => hearRoomplan(said, { region: "en-US" }); assert.deepEqual(hear("show it in 3D"), { look: "above" }); assert.deepEqual(hear("stand inside"), { look: "inside" }); assert.deepEqual(hear("back to the plan"), { look: "plan" }); assert.deepEqual(hear("turn it"), { real: "turn", by: 90 }); assert.deepEqual(hear("undo"), { undo: true });
  assert.deepEqual(hear("take the plant away"), { real: "away", kind: "plant" }); assert.deepEqual(hear("make it 12 by 16"), { w: feet(12), d: feet(16) }); assert.equal(hear("add a sofa and two chairs").things.length, 2); assert.equal(hear("what time is it"), null); assert.equal(thingOf("three chairs").many, 3); assert.equal(thingOf("dragon"), null);
});
test("lengths are read and written as people do", () => {
  for (const [said, cm] of [["12 ft 6 in", 381], ["12'6\"", 381], ["12′ 6″", 381], ["12", 365.8], ["12.5 feet", 381], ["3,5 m", 350], ["80 cm", 80], ["150 in", 381]]) assert.equal(readLength(said), cm, said);
  assert.equal(readLength("84", { small: true }), 213.4); assert.equal(readLength("7", { small: true }), 213.4); assert.equal(readLength("3.5", { metric: true }), 350); assert.equal(readLength("90", { metric: true, small: true }), 90); for (const said of ["", "wide", "0", "-3", "12 bananas"]) assert.equal(readLength(said), null, said);
  assert.equal(showLength(381), "12 ft 6 in"); assert.equal(showLength(381, { signs: true }), "12′ 6″"); assert.equal(showLength(5.08), "2 in"); assert.equal(showLength(350, { metric: true }), "3.5 m"); assert.equal(showLength(80, { metric: true }), "80 cm"); assert.equal(showLength(350, { metric: true, locale: "de" }), "3,5 m"); assert.equal(showArea(feet(12) * feet(14)), "168 sq ft");
  for (let inches = 1; inches < 700; inches += 7) assert.ok(Math.abs(readLength(showLength(inches * 2.54, { signs: true }), { small: true }) - inches * 2.54) < .06, `${inches}`);
});

test("every room comes furnished with nothing in the way, whatever its size", () => {
  for (const kind of Object.keys(KINDS)) for (const [w, d] of [[KINDS[kind].w, KINDS[kind].d], [feet(6), feet(7)], [feet(8), feet(9)], [feet(10), feet(10)], [feet(12), feet(14)], [feet(20), feet(13)], [feet(13), feet(24)], [2000, 2000], [120, 400]]) {
    const room = furnish(newRoom(kind, w, d)), there = `${kind} ${w} x ${d}`; assert.deepEqual(troubles(room).filter(({ kind }) => kind !== "window").map(({ a, b }) => `${a.kind}/${b.kind}`), [], there); assert.equal(new Set([...room.items, ...room.holes].map(({ id }) => id)).size, room.items.length + 2, there);
    for (const item of room.items) { const { left, right, top, bottom } = boxOf(item); assert.ok(left > -1 && top > -1 && right < w + 1 && bottom < d + 1, `${there}: ${item.kind} is inside`); } for (const hole of room.holes) assert.ok(hole.at - hole.w / 2 >= -.1 && hole.at + hole.w / 2 <= wallLong(room, hole.wall) + .1, there);
  }
  const has = (kind, ...things) => { const all = furnish(newRoom(kind)).items.map(item => item.kind); for (const one of things) assert.ok(all.includes(one), `${kind}: ${one}`); }; has("living", "sofa", "coffee", "tv"); has("bedroom", "queen", "nightstand", "wardrobe"); has("kitchen", "fridge", "stove", "kitchensink", "round"); has("dining", "table", "chair"); has("bath", "tub", "sink", "toilet"); has("office", "desk", "officechair"); has("kids", "twin", "desk"); assert.equal(furnish(newRoom("empty")).items.length, 0);
});
test("it is said what is in the way", () => {
  const room = newRoom("living", 400, 400), sofa = { ...make(room, "sofa"), x: 200, y: 46 }; room.items.push(sofa); assert.deepEqual(troubles(room), []);
  const chair = { ...make(room, "armchair"), x: 200, y: 100 }; room.items.push(chair); assert.deepEqual(troubles(room).map(({ kind }) => kind), ["over"]); chair.x = 50; chair.y = 350; assert.deepEqual(troubles(room).map(({ kind }) => kind), ["door"]); room.holes[0].hinge = "end"; chair.x = 330; assert.deepEqual(troubles(room), []);
  const shelf = { ...make(room, "bookcase"), x: 385, y: 200, turn: 90 }; room.items.push(shelf); assert.deepEqual(troubles(room).map(({ kind }) => kind), ["window"]); room.items.pop();
  const rug = { ...make(room, "rug"), x: 200, y: 60 }; room.items.push(rug); assert.deepEqual(troubles(room), [], "things stand on a rug");
  const eat = newRoom("dining", 400, 400), table = { ...make(eat, "table"), x: 200, y: 200 }; eat.items.push(table); eat.items.push({ ...make(eat, "chair"), x: 200, y: 160 }); assert.deepEqual(troubles(eat), [], "a chair goes under the table");
  const l = newRoom("living", 400, 400); l.items.push({ ...make(l, "corner"), x: 200, y: 107 }); l.items.push({ ...make(l, "coffee"), x: 240, y: 150 }); assert.deepEqual(troubles(l), [], "the place in front of a corner sofa is free");
});
test("a thing stays inside, goes to a wall when near it, and says how far it is from the rest", () => {
  const room = newRoom("living", 400, 500), sofa = make(room, "sofa"); assert.deepEqual([settle(room, sofa, -50, 900)].map(({ x, y }) => [x, Math.round(y)]), [[106.7, 454]]); assert.equal(settle(room, sofa, 200, 52, 10).y, 45.7); assert.equal(settle(room, sofa, 200, 80, 10).y, 80);
  const there = settle(room, { ...sofa, turn: 90 }, 390, 250); assert.ok(Math.abs(there.x - (400 - sofa.d / 2)) < .2, "turned, its depth counts"); room.items.push({ ...sofa, x: 200, y: 45.7 }); assert.deepEqual(gapsOf(room, room.items[0]).map(({ far }) => Math.round(far)), [0, 93, 409, 93]);
  const { fits } = addThing(room, "coffee"); assert.equal(fits, true); const tiny = newRoom("bath", 150, 150); assert.equal(addThing(tiny, "king").fits, false); assert.equal(tiny.items.length, 1, "it is there all the same, to be moved");
});
test("the plan is drawn with every thing on it, and the owner's words are never code", () => {
  for (const kind of Object.keys(THINGS)) { const room = newRoom("empty", 600, 600); room.items.push(make(room, kind)); const { body, view } = drawPlan(room, { focus: true }); assert.match(body, /data-id="\d+" class="rp-item"/, kind); assert.doesNotMatch(body, /NaN|undefined/, kind); assert.ok(view[2] > 600 && view[3] > 600); assert.ok(partsIn(room.items[0]).length > 0); for (const part of partsIn(room.items[0])) for (const n of part.slice(1, 7)) assert.ok(Number.isFinite(n), `${kind}: ${part}`); for (const [, , , , w, h, d] of partsIn(room.items[0])) assert.ok(w > 0 && h > 0 && d > 0, kind); }
  const room = newRoom("empty"); room.items.push({ ...make(room, "box"), w: 300, d: 200, name: "<img src=x onerror=1>" }); assert.doesNotMatch(drawPlan(room).body, /<img/); const file = planFile([room], room, { words: text => text, long: cm => showLength(cm) }); assert.match(file.svg, /^<svg xmlns.*12 ft × 12 ft/s); assert.ok(file.svg.includes(PAPER.wall)); assert.ok(file.high > 1000);
  for (const one of Object.values(THINGS)) assert.ok(one.group in GROUPS);
});
test("each thing has its small picture on its button, small in size too, and drawn from the same parts", () => {
  const home = new URL("../ui/assets/furniture/", import.meta.url), files = readdirSync(home); assert.deepEqual(files.sort(), Object.keys(THINGS).map(kind => `${kind}.webp`).sort()); for (const file of files) assert.ok(statSync(new URL(file, home)).size < 12_000, file);
  assert.match(readFileSync(new URL("../ui/roomplan-view.mjs", import.meta.url), "utf8"), /assets\/furniture\/\$\{kind\}\.webp/); assert.match(readFileSync(new URL("../release/abilities/furniture.py", import.meta.url), "utf8"), /partsIn/);
  const bowl = partsIn(make(newRoom("bath"), "toilet")).find(part => part[0] === "ball"); assert.equal(bowl[8].cut, true, "a bowl, not a ball");
});
test("a wall leaves its door and window open, and nothing else", () => {
  const room = newRoom("living", 400, 500), area = pieces => pieces.reduce((sum, { a, b, y1, y2 }) => sum + (b - a) * (y2 - y1), 0); for (const wall of [0, 3]) assert.deepEqual(wallPieces(room, wall), [{ a: 0, b: wall ? 5 : 4, y1: 0, y2: 2.44 }]);
  assert.ok(Math.abs(area(wallPieces(room, 2)) - (4 * 2.44 - .81 * 2.03)) < .01); assert.ok(Math.abs(area(wallPieces(room, 1)) - (5 * 2.44 - 1.22 * 1.25)) < .01);
});
test("rooms are kept, and what is broken is read as nothing", () => {
  const box = new Map(), storage = { getItem: key => box.get(key) ?? null, setItem: (key, value) => box.set(key, value), removeItem: key => box.delete(key) }, rooms = [furnish(newRoom("bedroom")), furnish(newRoom("bedroom"))]; assert.deepEqual(load(storage), { rooms: [], at: 0, metric: null });
  assert.equal(keep(storage, { rooms, at: 1, metric: true }), true); assert.deepEqual(load(storage), { rooms, at: 1, metric: true }); assert.equal(titleOf(rooms, rooms[0]), "Bedroom"); assert.equal(titleOf(rooms, rooms[1]), "Bedroom 2");
  for (const raw of ["{broken", "[]", "{\"rooms\":7}", "{\"rooms\":[{\"kind\":\"cave\",\"w\":1,\"d\":2}]}"]) { box.set(ROOMPLAN_KEY, raw); assert.deepEqual(load(storage).rooms, [], raw); }
  box.set(ROOMPLAN_KEY, JSON.stringify({ rooms: Array.from({ length: 40 }, () => ({ kind: "living", w: 1e9, d: 300, holes: [{ kind: "door", wall: 9 }], items: [{ kind: "sofa", w: 200, d: 90, x: 5, y: 5, turn: -90 }, { kind: "toString", w: 9, d: 9, x: 1, y: 1 }] })) })); const { rooms: read } = load(storage); assert.equal(read.length, MOST_ROOMS); assert.equal(read[0].w, 2000); assert.equal(read[0].items.length, 1); assert.equal(read[0].items[0].turn, 270);
  forget(storage); assert.equal(box.size, 0); assert.equal(keep({ setItem() { throw new Error("full"); } }, { rooms, at: 0, metric: null }), false);
});
test("a child may plan a room", () => assert.ok(CHILD_SCREENS.includes("nav-roomplan")));

test("ROOM-TALK-1: what is said right after she spoke of the plan", () => {
  const hear = (said, lately = {}) => parseRoomTalk(said, { region: "en-US", lately });
  assert.deepEqual(hear("add a couch"), { add: true, things: [{ kind: "sofa", many: 1 }], missed: [] }); assert.deepEqual(hear("and a coffee table").things, [{ kind: "coffee", many: 1 }]); assert.deepEqual(hear("another one", { kind: "lamp" }).things, [{ kind: "lamp", many: 1 }]);
  assert.deepEqual(hear("will a queen bed fit"), { fit: { kind: "queen", many: 1 }, here: true }); assert.equal(hear("do I still have room for a piano").fit.kind, "piano"); assert.deepEqual(hear("rotate the couch"), { real: "turn", kind: "sofa", by: 90 }); assert.deepEqual(hear("take out the coffee table"), { real: "away", kind: "coffee" });
  assert.deepEqual(hear("what's in it"), { tell: true }); assert.deepEqual(hear("save it"), { save: true }); assert.ok(hear("make the room 14 by 15").w > 420); assert.deepEqual(hear("undo that"), { undo: true });
  for (const other of ["flip a coin", "set a timer for 5 minutes", "add milk", "will it rain", "does this shirt fit me", "turn off the lamp", "save it as a note", "and what about tomorrow", "add a dentist appointment", "make it louder"]) assert.equal(hear(other), null, other);
  assert.equal(parseRoomTalk("add a couch", { region: "en-US" }), null);
  const room = { ...newRoom("living", 366, 427), items: [] }, one = make(room, "sofa"); room.items.push(one, { ...one, id: 99 });
  assert.match(roomTalkAnswer({ tell: true }, { room, named: "living room" }), /^In your living room, .*: 2 sofas\.$/); assert.match(roomTalkAnswer({ add: true, things: [{ kind: "sofa", many: 1 }] }, { room, named: "living room" }), /^A sofa is in your living room now\. That makes 2 sofas\.$/);
});

test("ROOM-SIZE-1: a room said with its size is enough", () => {
  for (const [said, kind] of [["draw a floor plan of a 12 by 15 foot bedroom", "bedroom"], ["make a 12 by 15 bedroom floor plan", "bedroom"], ["i need a layout for a 12 by 20 foot living room", "living"], ["draw a 12 by 15 foot bedroom", "bedroom"], ["my bedroom is 12 by 15, help me arrange it", "bedroom"]]) { const got = parseRoomplanRequest(said, { region: "en-US" }); assert.equal(got?.kind, kind, said); assert.ok(Math.abs(got.w - 365.8) < 1, said); }
  for (const said of ["draw a bedroom", "i need a plan for my kitchen", "how do i build a 12 by 14 foot bedroom"]) assert.equal(parseRoomplanRequest(said, { region: "en-US" }), null, said);
});
