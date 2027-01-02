// POSTER-1: what starts the page, what is read out of the sentence, and the sheet itself.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import test from "node:test";
import { lightOf, paintGround, shaded } from "../ui/poster-light.mjs";
import { DESIGNS, DRAWINGS, FONTS, PALETTES, SHAPES, WIDE, cover, fitting, highOf, isEmpty, layWords, newPoster, redesign, reshape, roomFor, snap, writtenOn } from "../ui/poster-logic.mjs";
import { parsePosterRequest, posterAnswer, readDetails } from "../ui/poster-source.mjs";
import { fileName } from "../ui/poster-view.mjs";
import { CHILD_SCREENS } from "../ui/profiles-view.mjs";

const wide = text => [...text].length * .5;

test("plain words start it, each with its design", () => {
  for (const [said, design] of Object.entries({ "make a garage sale flyer": "sale", "Can you make me a flyer for my yard sale?": "sale", "make a yard sale sign": "sale", "make a lost cat poster": "lost", "missing dog flyer": "lost", "I need a flyer for my dog walking business": "help", "make a flyer for babysitting": "help", "make a for sale sign for my car": "forsale", "make a flyer to sell my couch": "forsale", "make a poster for Anna's birthday party": "party", "make a concert poster": "event", "make a flyer for our church picnic": "event", "make a sign that says please close the door": "sign", "make a notice for the door": "sign", "add text to my photo": "caption", "put the words Best day ever on this picture": "caption", "haz un cartel para mi venta de garaje": "event", "mach mir ein Plakat für meinen Flohmarkt": "event" })) assert.equal(parsePosterRequest(said)?.design, design, said);
  for (const said of ["make a poster", "make me a flyer please", "open the poster maker", "crea un volantino", "fais une affiche"]) assert.deepEqual(parsePosterRequest(said), {}, said);
});
test("what is something else stays what it was", () => {
  for (const said of ["make a poster of a dragon", "make a poster about volcanoes", "create a flyer about volcanoes for school", "make a movie poster for a space film", "make a poster for my room", "how do I sign a pdf", "sign this pdf", "make a sign up sheet", "make a sign language chart", "make a stop sign", "what is a poster", "hang up the poster in my room", "remind me to print the flyers tomorrow", "make a poster template in html", "make a birthday card", "put my photos in one picture", "I lost my cat", "is there a garage sale today", "make a flyer\nwith two lines"]) assert.equal(parsePosterRequest(said), null, said);
});
test("when, where, a number and a price are read, in the owner's own words", () => {
  assert.deepEqual(parsePosterRequest("make a garage sale flyer for Saturday from 9 am to 3 pm at 12 Oak Street, furniture and toys").texts, { when: "Saturday from 9 AM to 3 PM", where: "12 Oak Street", title: "Garage sale", details: "Furniture and toys" });
  assert.deepEqual(parsePosterRequest("make a lost cat poster for Milo, last seen near Oak Park, call 555 123 4567").texts, { name: "Milo", phone: "555 123 4567", where: "Oak Park", title: "Lost cat" });
  assert.deepEqual(parsePosterRequest("make a for sale poster for my bike, $120").texts, { price: "$120", title: "For sale", name: "Bike" });
  assert.deepEqual(parsePosterRequest("make a birthday party flyer for Anna on June 5th at 3pm at the park").texts, { when: "June 5th at 3PM", where: "The park", title: "Anna's birthday party" });
  // The party named last says more than "birthday" does, and nobody is "Emma's's".
  assert.deepEqual(parsePosterRequest("make a birthday flyer for Emma's 7th birthday party on Saturday at 2 pm at our house").texts, { when: "Saturday at 2 PM", where: "Our house", title: "Emma's 7th birthday party" });
  assert.equal(parsePosterRequest("make a birthday flyer for my son Max, he turns 4 on Sunday").texts.title, "Max's 4th birthday"); assert.equal(parsePosterRequest("make a birthday flyer for grandma's 80th on March 3").texts.title, "Grandma's 80th birthday"); assert.equal(parsePosterRequest("make a party flyer for my daughter's 5th birthday").texts.title, "5th birthday");
  assert.equal(parsePosterRequest('make a sign that says "Wet paint"').texts.title, "Wet paint"); assert.equal(parsePosterRequest("make a flyer for babysitting, $15 an hour").texts.price, "$15 an hour");
  assert.equal(readDetails("at 7 pm").where, undefined, "an hour is no place"); assert.equal(readDetails("at 12 Oak Street").when, undefined, "a house number is no hour");
});
test("a photo of the chat goes along, and the answers fit", () => {
  assert.equal(parsePosterRequest("make a lost dog poster", { photo: true }).here, true);
  assert.match(posterAnswer({}), /Choose a design/); assert.match(posterAnswer({}, { begun: true }), /you began/); assert.match(posterAnswer({ design: "sale", texts: { title: "Sale" } }), /what is missing/); assert.match(posterAnswer({ design: "sale", texts: { when: "Today" } }), /what you told me/); assert.match(posterAnswer({ design: "caption", here: true }), /Your photo is there/);
});
test("every design lies on every shape of sheet, and nothing on it is made up", () => {
  for (const [id, design] of Object.entries(DESIGNS)) for (const shape of Object.keys(SHAPES)) for (const paper of ["letter", "a4"]) {
    const poster = newPoster(id, { shape, paper }), H = highOf(shape, paper); assert.equal(poster.high, H); assert.ok(PALETTES[poster.palette]);
    for (const thing of poster.things) { assert.ok(thing.x - thing.w / 2 >= -1 && thing.x + thing.w / 2 <= WIDE + 1 && thing.y - thing.h / 2 >= -1 && thing.y + thing.h / 2 <= H + 1, `${id} ${shape} ${thing.role ?? thing.type}`); if (thing.font) assert.ok(FONTS[thing.font]); if (thing.art) assert.ok(DRAWINGS[thing.art]); if ("text" in thing) assert.ok(thing.label && [design.texts[thing.role], ""].includes(thing.text), "only its own title, else empty"); }
    // Words never lie on other words.
    const texts = poster.things.filter(({ type }) => type === "words" || type === "strip"); for (const [at, a] of texts.entries()) for (const b of texts.slice(at + 1)) assert.ok(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 - 1 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2 - 1, `${id} ${shape}: ${a.role} and ${b.role}`);
  }
});
test("words are set as large as their box allows, and no letter is lost", () => {
  const item = { font: "bold", w: 400, h: 200, size: 100 }; assert.equal(layWords(item, "Sale", wide).size, 100);
  for (const text of ["Garage sale this Saturday and Sunday", "Donaudampfschifffahrtsgesellschaft", "猫を探しています、見つけたら電話してください", "One\n\nTwo"]) { const laid = layWords(item, text, wide); assert.equal(laid.lines.join("").replace(/\s/g, ""), text.replace(/\s/g, "")); assert.ok(laid.lines.length * laid.high <= item.h + .1); for (const line of laid.lines) assert.ok(wide(line) * laid.size <= item.w + .1, line); }
  const long = "word ".repeat(60).trim(); assert.ok(roomFor(item, long, wide, 900) > 200, "long words get a larger box"); assert.equal(roomFor(item, "Sale", wide, 900), 200); assert.ok(roomFor(item, long.repeat(9), wide, 900) <= 900);
});
test("another design keeps what the owner wrote, and not what the last design came with", () => {
  const poster = newPoster("sale", { texts: { when: "Saturday" } }); poster.things.find(({ role }) => role === "where").text = "Oak Street";
  const next = redesign(poster, "sign"), back = redesign(next, "sale"); assert.equal(next.things.find(({ role }) => role === "title").text, "", "Garage sale does not come along"); assert.deepEqual(writtenOn(back), { when: "Saturday", where: "Oak Street" }, "what had no place is not forgotten");
  assert.equal(fitting("sale", { title: "Yard sale", details: "Toys", phone: "555-0123" }).details, "Toys\n555-0123", "a number without a place of its own");
});
test("another shape places everything anew, but what was moved stays in proportion", () => {
  const poster = newPoster("sale"), title = poster.things.find(({ role }) => role === "title"), where = poster.things.find(({ role }) => role === "where"); where.x = 300; const wideOne = reshape(poster, "wide"), fresh = newPoster("sale", { shape: "wide" }), find = (from, role) => from.things.find(thing => thing.role === role);
  assert.equal(find(wideOne, "title").y, find(fresh, "title").y); assert.equal(find(wideOne, "where").x, 300); assert.equal(find(wideOne, "title").id, title.id); assert.equal(poster.high, highOf("tall"), "the one before is untouched");
});
test("dragged near the middle it clicks into place", () => {
  const poster = newPoster("empty"), [thing] = poster.things; assert.equal(snap({ ...thing, x: 505, y: 900 }, poster).x, 500); assert.equal(snap({ ...thing, x: 560, y: 900, w: 300 }, poster).x, 560); assert.deepEqual(snap({ ...thing, x: 505, y: 900, w: 300 }, poster).lines, [["x", 500]]);
});
test("a photo fills its place", () => { const [x, y, w, h] = cover({ width: 400, height: 200 }, 100, 100); assert.deepEqual([x, y, w, h], [100, 0, 200, 200]); assert.ok(isEmpty({ type: "photo", photo: null })); assert.ok(isEmpty({ type: "words", text: " " })); assert.ok(!isEmpty({ type: "drawing" })); });
test("a file's name can be written on any disk", () => { assert.equal(fileName('Sale: 50% / "now"', "Poster"), "Sale 50% now"); assert.equal(fileName("...", "Poster"), "Poster"); });
test("POSTER-3D-1: every sign has its light, and the sheet that saves ink stays white", () => {
  for (const art of Object.keys(DRAWINGS)) { const { size } = statSync(new URL(lightOf(art), new URL("../ui/", import.meta.url))); assert.ok(size > 1000 && size < 12_000, `${art}: ${size}`); }
  const fills = [], c = { fillRect() { fills.push(this.fillStyle); } }; paintGround(c, "party", "plain", PALETTES.plain, 1000, 1294); assert.deepEqual(fills, ["#ffffff"]);
  assert.equal(shaded("#808080", 1), "#ffffff"); assert.equal(shaded("#808080", -1), "#000000"); assert.equal(shaded("#d8432b", 0), "#d8432b");
});
test("the vendored files are the pinned ones", () => { const at = name => new URL(`../ui/vendor/konva/${name}`, import.meta.url); for (const [name, hash] of Object.entries(JSON.parse(readFileSync(at("manifest.json"), "utf8")).files)) assert.equal(createHash("sha256").update(readFileSync(at(name))).digest("hex"), hash, name); assert.match(readFileSync(at("LICENSE"), "utf8"), /MIT License/); assert.doesNotMatch(readFileSync(at("konva.min.mjs"), "utf8"), /\bfetch\(|XMLHttpRequest|\beval\(|new Function/); });
test("it loads only when opened, and a child may use it", () => { assert.doesNotMatch(readFileSync(new URL("../ui/poster-view.mjs", import.meta.url), "utf8"), /^import .*konva/m); assert.ok(CHILD_SCREENS.includes("nav-poster")); });
