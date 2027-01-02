// ROOM-REAL-1: what people say about the room on the plan, and what stands there afterwards.
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { doReal, meantIn, packs } from "../ui/roomplan-does.mjs";
import { FOOT, THINGS, boxOf, furnish, make, newRoom, troubles } from "../ui/roomplan-logic.mjs";
import { roomReal } from "../ui/roomplan-real.mjs";
import { hearRoomplan, parseRoomTalk, parseRoomplanRequest, roomContents, roomplanAnswer, thingOf } from "../ui/roomplan-source.mjs";

const hear = (said, lately = { on: true }) => parseRoomTalk(said, { region: "en-US", lately }), ask = said => parseRoomplanRequest(said, { region: "en-US" }), feet = n => Math.round(n * FOOT * 10) / 10, near = (one, two, by = 2) => assert.ok(Math.abs(one - two) <= by, `${one} and ${two}`);
const bedroom = () => furnish(newRoom("bedroom", feet(14), feet(15))), living = () => furnish(newRoom("living", feet(14), feet(18))), the = (room, kind) => meantIn(room, { kind }).at(-1);
/** Says it to the room and gives back what she answers. */
const say = (room, said, how = {}) => { const wish = hear(said); assert.ok(wish?.real, said); return doReal(room, wish, how); };
const clear = room => assert.deepEqual(troubles(room).filter(({ kind }) => kind !== "window"), []), onWall = (room, item) => { const { left, right, top, bottom } = boxOf(item); return ["top", "right", "bottom", "left"].filter((_, nr) => [top, room.w - right, room.d - bottom, left][nr] < 3); };

test("the size a thing really has", () => {
  const room = furnish(newRoom("bedroom", feet(16), feet(16))); for (const [said, kind, w, d] of [["the desk is 60 by 30 inches", "desk", 152.4, 76.2], ["my desk is 48 inches wide and 24 inches deep", "desk", 121.9, 61], ["make the dresser 5 feet long", "dresser", 152.4, THINGS.dresser.d], ["the bed is 80 by 60 inches", "king", 152.4, 203.2], ["make the desk 6 inches wider", "desk", 137.2, 61]]) { const told = say(room, said); assert.equal(told.changed, true, said); near(the(room, kind).w, w); near(the(room, kind).d, d); }
  assert.match(say(room, "the desk is 60 by 30 inches").text, /^The desk is 5 ft by 2 ft 6 in now\./); assert.match(say(room, "make the desk 20 feet wide").text, /larger than the room/); near(the(room, "desk").w, 152.4);
  assert.equal(say(bedroom(), "make it 30 inches wide").ok, false, "nothing is picked");
});
test("one thing in place of another, and two that change places", () => {
  const room = bedroom(), bed = the(room, "king"), id = bed.id; assert.match(say(room, "make the bed a queen").text, /^A queen bed stands there now in place of the king bed/); assert.equal(bed.id, id); assert.deepEqual([bed.kind, bed.w], ["queen", THINGS.queen.w]); assert.deepEqual(onWall(room, bed), ["top"]); clear(room);
  for (const stand of room.items.filter(({ kind }) => kind === "nightstand")) near(Math.abs(stand.x - bed.x), bed.w / 2 + stand.w / 2 + 4, 3);
  for (const [said, to] of [["swap the bed for a king", "king"], ["my bed is a twin", "twin"], ["turn the bed into a full", "full"], ["it's a bunk bed", "bunk"]]) { say(room, said, { picked: id }); assert.equal(room.items.find(one => one.id === id).kind, to, said); }
  assert.match(say(room, "make it a california king", { picked: id }).text, /6 ft by 7 ft/); assert.equal(thingOf("a double bed").kind, "full"); assert.match(say(bedroom(), "make the bed bigger").text, /largest usual size/);
  const other = bedroom(), desk = make(other, "desk"), was = { ...the(other, "king") }; other.items = other.items.filter(({ kind }) => !/wardrobe|dresser|plant/.test(kind)); Object.assign(desk, { x: other.w / 2, y: other.d - desk.d / 2, turn: 180 }); other.items.push(desk); say(other, "swap the bed and the desk"); assert.equal(the(other, "desk").turn, was.turn); assert.deepEqual(onWall(other, the(other, "king")), ["bottom"]); assert.deepEqual(onWall(other, the(other, "desk")), ["top"]);
});
test("to a wall, a corner, the middle or so far to a side, and what is in the way makes room", () => {
  for (const [said, kind, wall] of [["put the bed on the left wall", "king", "left"], ["move the dresser to the right wall", "dresser", "right"], ["put the bed against the bottom wall", "king", "bottom"], ["move the bed to the other side of the room", "king", "bottom"], ["put the dresser on the wall with the window", "dresser", "right"]]) { const room = bedroom(), before = room.items.length, told = say(room, said); assert.equal(told.ok, true, told.text); assert.ok(onWall(room, the(room, kind)).includes(wall), `${said}: ${told.text}`); assert.equal(room.items.length, before); clear(room); }
  const room = bedroom(); assert.match(say(room, "put the bed on the left wall").text, /stands on the left wall now\. Its nightstands? came along\. The dresser.* made way\.$/); say(room, "put the bed in the top left corner"); assert.deepEqual(onWall(room, the(room, "king")).sort(), ["left", "top"]);
  const sofa = living(), x = the(sofa, "sofa").x; say(sofa, "move the couch a foot to the right"); near(the(sofa, "sofa").x - x, 30.5, .2); say(sofa, "move the couch to the left a little"); near(the(sofa, "sofa").x - x, 15.5, .2); say(sofa, "put the coffee table in the middle of the room"); near(the(sofa, "coffee").x, sofa.w / 2); near(the(sofa, "coffee").y, sofa.d / 2); assert.match(say(sofa, "move the couch up").text, /can't go further/);
  const tv = living(); say(tv, "put the tv on the left wall"); say(tv, "put the tv across from the couch"); assert.notEqual(onWall(tv, the(tv, "tv"))[0], onWall(tv, the(tv, "sofa"))[0]); near(the(tv, "tv").x, the(tv, "sofa").x, 5);
  const full = newRoom("empty", feet(7), feet(7)); full.items.push({ ...make(full, "king"), x: 96.5, y: 101.6 }, { ...make(full, "lamp"), x: 20, y: 205 }); const as = JSON.stringify(full.items[1]); assert.equal(say(full, "put the lamp in the middle of the room").ok, false); assert.equal(JSON.stringify(full.items[1]), as, "left where it was");
});
test("turned to face something, or around", () => {
  const room = living(), sofa = the(room, "sofa"); say(room, "turn the couch to face the window"); assert.equal(sofa.turn, 270); assert.match(say(room, "face the couch to the window").text, /already/); say(room, "rotate the couch 45 degrees"); assert.equal(sofa.turn, 315); say(room, "turn the sofa around"); assert.equal(sofa.turn, 135); assert.deepEqual(hear("rotate the couch"), { real: "turn", kind: "sofa", by: 90 });
});
test("doors and windows", () => {
  const room = bedroom(), of = kind => room.holes.filter(hole => hole.kind === kind); say(room, "add a window on the left wall"); assert.deepEqual(of("window").map(({ wall }) => wall), [1, 3]); say(room, "the door is on the right wall"); assert.equal(of("door")[0].wall, 1); assert.ok(Math.abs(of("door")[0].at - of("window")[0].at) > (of("door")[0].w + of("window")[0].w) / 2, "not in the window");
  say(room, "the door is 32 inches wide"); near(of("door")[0].w, 81.3, .1); say(room, "make the window wider"); near(of("window")[1].w, 137.2, .5); assert.equal(say(room, "the door opens the other way").ok, true); assert.equal(of("door")[0].hinge, "end"); say(room, "remove both windows"); assert.equal(of("window").length, 0); assert.match(say(room, "make the window wider").text, /no window/); say(room, "there are two windows".replace("there are", "add")); assert.equal(of("window").length, 2);
  for (const nr of [0, 1, 2, 3]) { const fresh = bedroom(), told = say(fresh, "add a door"); assert.equal(told.ok, true, String(nr)); assert.deepEqual(troubles(fresh).filter(({ kind }) => kind === "door"), [], "nothing stands before the new door"); }
});
test("things put at each side and around a table, and taken out together", () => {
  const room = furnish(newRoom("dining", feet(13), feet(15))), chairs = () => room.items.filter(({ kind }) => kind === "chair").length; for (const many of [2, 4, 8]) { const told = say(room, `put ${many} chairs around the table`); assert.equal(chairs(), many, told.text); clear(room); }
  assert.match(say(room, "remove all the chairs").text, /^All 8 chairs are out/); assert.equal(chairs(), 0); const bed = bedroom(); say(bed, "remove both nightstands"); assert.equal(bed.items.some(({ kind }) => kind === "nightstand"), false); say(bed, "put a nightstand on each side of the bed"); assert.equal(bed.items.filter(({ kind }) => kind === "nightstand").length, 2); clear(bed);
  for (const said of ["get rid of the plant", "I don't need the plant", "no plant", "lose the plant"]) assert.match(say(bedroom(), said).text, /^The plant is out/, said); const left = bedroom(); say(left, "remove everything except the bed"); assert.deepEqual(left.items.map(({ kind }) => kind), ["king"]); assert.match(say(left, "take out the sofa").text, /don't see a sofa/);
});
test("questions are answered from the plan", () => {
  const room = bedroom(); assert.match(say(room, "how much space is left?").text, /^\d+ sq ft of the 210 sq ft are free/); assert.match(say(room, "what's in the way?").text, /^Nothing is in the way/); assert.match(say(room, "how big is the bed?").text, /^The king bed is 6 ft 4 in wide, 6 ft 8 in deep/); assert.match(say(room, "is there room to walk around the bed?").text, /Around the king bed there is .* toward the bottom wall.*, not counting the nightstands\./);
  const bare = newRoom("empty", 400, 400); bare.items.push({ ...make(bare, "desk"), x: 100, y: 35.5 }, { ...make(bare, "dresser"), x: 300, y: 35.5 }); const gap = 200 - THINGS.desk.w / 2 - THINGS.dresser.w / 2; assert.equal(say(bare, "how far is the desk from the dresser?", { metric: true }).text, `There is ${Math.round(gap)} cm between the desk and the dresser.`); bare.items[1].x = 120; assert.match(say(bare, "does everything fit?").text, /^The desk and the dresser are in the same place/);
  const where = say(bedroom(), "where should the desk go?").text, [, wall] = /on the (\w+) wall/i.exec(where); const put = bedroom(); say(put, `add a desk on the ${wall} wall`); assert.ok(onWall(put, the(put, "desk")).includes(wall)); clear(put);
  assert.match(say(living(), "will the sofa fit through the door?").text, /^Not as it is: the door on the plan is 2 ft 8 in wide/); const all = JSON.stringify(room); for (const said of ["how much space is left", "where can the bed go", "is there enough room to walk"]) say(room, said); assert.equal(JSON.stringify(room), all, "a question changes nothing");
});
test("what is not on the list gets a usual size and its name, and what the plan can't do is said", () => {
  const got = hear("add a treadmill"); assert.deepEqual([got.things[0].kind, got.things[0].name, got.things[0].w], ["box", "Treadmill", 76.2]); assert.equal(thingOf("dragon"), null); const room = newRoom("empty"); room.items.push(make(room, "box", { name: "Treadmill", w: 76.2, d: 177.8 }), make(room, "sofa")); assert.equal(roomContents(room), "a treadmill and a sofa"); assert.match(say(room, "the treadmill is 35 by 75 inches").text, /^The treadmill is 2 ft 11 in by 6 ft 3 in now/); assert.match(say(room, "remove the treadmill").text, /^The treadmill is out/); assert.equal(room.items.length, 1);
  assert.match(say(room, "make it an L shape").text, /four straight walls/); assert.match(say(room, "call it guest room").text, /can't give them another name/); assert.match(roomplanAnswer(ask("will a pool table fit in my 14 by 16 basement"), newRoom("empty", feet(14), feet(16))), /^Yes\. A usual pool table is 8 ft 4 in by 4 ft 8 in\..* cue/);
});
test("several things at once are really tried, and none is left out", () => {
  const answer = said => { const wish = ask(said), room = newRoom(wish.kind, wish.w, wish.d), packed = packs(room, wish.all); return [roomplanAnswer(wish, room, {}, { packed }), packed]; };
  const [twins, tried] = answer("will two twin beds fit in a 10 by 10 room"); assert.match(twins, /^Yes\. 2 twin beds fit/); assert.equal(tried.room.items.length, 2); clear(tried.room); const [small] = answer("will two king beds and a desk fit in a 10 by 10 room"); assert.match(small, /^Not without something in the way\..* no free place for a/);
  for (const said of ["is a 10 by 11 room big enough for a queen bed and a desk", "my bedroom is 10 by 11, will a queen bed and a desk fit?"]) assert.deepEqual(ask(said).all.map(({ kind }) => kind), ["queen", "desk"], said); assert.deepEqual(ask("will a queen bed fit in a 10 by 10 room").all, undefined); assert.equal(ask("will a dog and a cat fit in a 10 by 10 room"), null);
  assert.deepEqual(hear("what about a king bed", {}), { fit: { kind: "king", many: 1 }, here: true }); assert.deepEqual(hear("will a desk fit too?", {}), { fit: { kind: "desk", many: 1 }, here: true, too: true }); assert.deepEqual(ask("open my bedroom plan"), { kind: "bedroom", again: true }); assert.deepEqual(ask("show me my dining room plan"), { kind: "dining", again: true }); assert.deepEqual(ask("show me my room plan"), {});
});
test("\"it\" is only the plan's where she just spoke of a thing on it", () => {
  assert.deepEqual(hear("make it bigger", {}), { real: "grow", w: 1, d: 1 }); assert.deepEqual(hear("make it bigger"), { real: "size", grow: "bigger" }); assert.equal(hear("how long is it", {}), null); assert.deepEqual(hearRoomplan("make it 12 by 16", { region: "en-US" }), { w: feet(12), d: feet(16) }); assert.equal(hearRoomplan("make it 60 by 30", { region: "en-US" }).real, "size");
  for (const other of ["make it 12", "make it at 7", "change it to 5", "rename this chat to Garden", "call it a day", "double it", "copy that", "why is mars red", "delete everything", "make it louder", "what's the weather", "turn on the lights", "add a dentist appointment", "how far is Paris from London", "how big is Texas", "where should I go for dinner", "what should I put on my wall", "remove the last reminder", "move the meeting to the left", "swap the eggs for milk", "how much space is left on my phone", "it's 5 o'clock", "open the door"]) assert.equal(hear(other), null, other);
  assert.equal(parseRoomTalk("put the bed on the left wall", { region: "en-US" }), null, "nothing was said of a plan"); assert.equal(roomReal("x".repeat(400)), null);
});

test("every sentence the guide names is understood", () => {
  const guide = readFileSync(new URL("../../../docs/ROOM_PLANNER.md", import.meta.url), "utf8").split("## Said as people say it")[1].split("\n## ")[0], said = [...guide.matchAll(/"([^"]+)"/g)].map(([, one]) => one);
  assert.ok(said.length > 20); for (const one of said) assert.ok(parseRoomTalk(one, { region: "en-US", lately: { kind: "", on: true } }) ?? parseRoomplanRequest(one, { region: "en-US" }), one);
});
