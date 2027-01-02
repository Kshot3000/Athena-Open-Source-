// COLLAGE-1: every layout fills the picture and nothing overlaps, a photo never
// leaves a hole in its place, and it is asked for in plain words.
import assert from "node:assert/strict";
import test from "node:test";
import { BACKS, CLOSEST, MOST, SHAPES, aspectOf, choices, cropOf, layoutsFor, measure, pan, paintCollage, placesFor, sizeOf, zoomBy } from "../ui/collage-logic.mjs";
import { collageAnswer, parseCollageRequest } from "../ui/collage-source.mjs";
import { makeTranslator } from "../ui/language.mjs";
import { CHILD_SCREENS } from "../ui/profiles-view.mjs";
import { routeOf } from "./everyday/route.mjs";

const ASPECTS = [1.5, .67, 1.33, 1, .56, 1.78, .75, 1.5, 1.33, .67, 3, .4], photo = (width, height, more = {}) => ({ width, height, turn: 0, zoom: 1, x: .5, y: .42, ...more });

test("every layout fills the whole picture, with nothing over anything", () => {
  for (let n = 1; n <= MOST; n++) for (const layout of layoutsFor(n)) for (const { ratio } of Object.values(SHAPES)) {
    const places = placesFor(layout, ASPECTS.slice(0, n), ratio), name = `${n} ${layout} ${ratio}`; assert.equal(places.length, n, name);
    assert.ok(Math.abs(places.reduce((all, [, , w, h]) => all + w * h, 0) - 1) < 1e-9, `${name}: full`);
    for (const [x, y, w, h] of places) assert.ok(x > -1e-9 && y > -1e-9 && x + w < 1 + 1e-9 && y + h < 1 + 1e-9 && w > .03 && h > .03, name);
    places.forEach(([x, y, w, h], at) => places.slice(at + 1).forEach(([a, b, c, d]) => assert.ok(Math.min(x + w, a + c) - Math.max(x, a) < 1e-9 || Math.min(y + h, b + d) - Math.max(y, b) < 1e-9, `${name}: apart`)));
  }
  assert.deepEqual(layoutsFor(0), []); assert.deepEqual(layoutsFor(MOST + 1), []);
});
test("her own choice cuts off less than plain rows", () => {
  const lost = (layout, aspects, ratio) => { const photos = aspects.map(aspect => photo(aspect * 1000, 1000)); return measure({ layout, gap: 0, round: 0, words: "" }, photos, ratio * 1000, 1000).boxes.reduce((all, { w, h }, at) => { const crop = cropOf(photos[at], w, h); return all + 1 - crop.w * crop.h / (crop.W * crop.H); }, 0); };
  assert.deepEqual(layoutsFor(1), ["fit-rows"]); for (const n of [3, 5, 7, 9, 12]) assert.ok(Math.min(lost("fit-rows", ASPECTS.slice(0, n), 1), lost("fit-columns", ASPECTS.slice(0, n), 1)) < lost(layoutsFor(n)[2], ASPECTS.slice(0, n), 1), String(n));
});
test("layouts that look alike are shown once, and the chosen one stays", () => {
  assert.equal(choices([1, 1], 1, "fit-rows").length, 2); assert.ok(choices([1, 1], 1, "rows-2").includes("rows-2")); for (let n = 1; n <= MOST; n++) { const some = choices(ASPECTS.slice(0, n), 1, "fit-rows"); assert.ok(some.length >= 1 && some.length <= 12, `${n}: ${some.length}`); }
});
test("a photo always fills its place, however it is moved, turned or brought closer", () => {
  for (const turn of [0, 1, 2, 3]) for (const [w, h] of [[300, 100], [100, 300], [200, 200]]) {
    const one = photo(1600, 900, { turn }), whole = () => { const crop = cropOf(one, w, h); assert.ok(crop.x > -1e-6 && crop.y > -1e-6 && crop.x + crop.w < crop.W + 1e-6 && crop.y + crop.h < crop.H + 1e-6); assert.ok(Math.abs(crop.w / crop.h - w / h) < 1e-9); return crop; };
    whole(); pan(one, 5000, -5000, w, h); whole(); zoomBy(one, 100, w, h); assert.equal(one.zoom, CLOSEST); whole(); pan(one, -9000, 9000, w, h); whole(); zoomBy(one, .001, w, h); assert.equal(one.zoom, 1); whole(); assert.equal(aspectOf(one), turn % 2 ? 900 / 1600 : 1600 / 900);
  }
  const one = photo(1000, 1000, { zoom: 2, y: .5 }), was = cropOf(one, 100, 100); pan(one, 10, 0, 100, 100); assert.ok(Math.abs(cropOf(one, 100, 100).x - (was.x - 50)) < 1e-6, "it follows the finger");
  const near = photo(1000, 1000, { y: .5 }); zoomBy(near, 2, 100, 100); assert.deepEqual([cropOf(near, 100, 100).x, cropOf(near, 100, 100).y], [250, 250], "the middle stays");
});
test("space, words and the size of the saved picture", () => {
  const photos = [photo(100, 100), photo(100, 100)], state = { layout: "rows-2", gap: 4, round: 2, words: "", back: "white", font: "hand" }, { boxes: [a, b], band } = measure(state, photos, 1000, 1000); assert.equal(band, 0); assert.deepEqual([a.x, a.y, b.x - a.x - a.w, 1000 - b.x - b.w, 1000 - a.y - a.h].map(Math.round), [40, 40, 40, 40, 40], "the same space everywhere");
  const worded = measure({ ...state, words: "Summer" }, photos, 1000, 1000); assert.ok(worded.band.h > 100 && worded.boxes[0].h < a.h); assert.equal(measure({ ...state, words: "  " }, photos, 1000, 1000).band, 0);
  assert.deepEqual(sizeOf("square", 3000), [3000, 3000]); assert.deepEqual(sizeOf("story", 1920), [1080, 1920]); assert.deepEqual(sizeOf("print", 3000), [3000, 2000]);
  // Words too long for the line are made smaller until they fit.
  const calls = []; let size = 0; const c = new Proxy({}, { get: (_, name) => name === "measureText" ? text => ({ width: text.length * size * .5 }) : /^create/.test(name) ? () => ({ addColorStop() {} }) : name === "getTransform" ? () => ({ a: 1 }) : name === "canvas" ? undefined : (...args) => { if (name === "fillText") calls.push([args[0], size]); }, set: (_, name, value) => { if (name === "font") size = Number(/([\d.]+)px/.exec(value)[1]); return true; } });
  paintCollage(c, { ...state, words: "W".repeat(60) }, photos, 1000, 1000); assert.ok(60 * calls[0][1] * .5 <= 921); assert.equal(Object.keys(BACKS).length, 8);
});
test("asked for in plain words", () => {
  for (const ask of ["make a collage of my photos", "Hey Athena, can you make me a photo collage please?", "collage", "photo collage maker", "how do I make a collage", "make a collage with 6 pictures", "create a collage of our vacation photos", "I want to make a collage for my mom", "put my photos together in one picture", "Put these photos together", "combine these pictures into one", "combine 3 photos into one image", "merge my pictures into a collage", "can you combine these two pictures", "make a family collage", "make a collage of pictures of my dog", "haz un collage con mis fotos", "Fais un collage avec mes photos", "Mach eine Collage aus meinen Fotos", "mach mir eine Fotocollage", "fai un collage con le mie foto", "faça uma colagem com minhas fotos"]) assert.deepEqual(parseCollageRequest(ask), {}, ask);
  for (const [ask, shape] of [["make a collage for my instagram story", "story"], ["make a square collage", "square"], ["make a collage for my phone wallpaper", "story"], ["make a collage for my desktop", "wide"], ["make a collage of my photos to print", "print"]]) assert.deepEqual(parseCollageRequest(ask), { shape }, ask);
  for (const ask of ["put two photos side by side", "put these pictures next to each other", "make a before and after photo"]) assert.deepEqual(parseCollageRequest(ask), { side: true }, ask);
  assert.deepEqual(parseCollageRequest("make a collage with this photo", { photo: true }), { here: true });
  for (const ask of ["what is a collage", "who invented the collage", "ideas for a collage", "make a word collage", "make a collage out of paper", "combine these photos into a pdf", "make a collage in Canva", "I made a collage yesterday", "put my shoes together", "combine these documents into one", "how do I make a collage in photoshop", "collages by Picasso", "remind me to make a collage", "make a picture of a cat", "put my photos in a folder", "delete my photos", "show my photos in a grid", "", "collage ".repeat(40)]) assert.equal(parseCollageRequest(ask), null, ask);
  for (const ask of ["make a collage of my photos", "put my photos together in one picture", "open the photo collage", "make a before and after photo"]) assert.equal(routeOf(ask), "collage", ask); assert.notEqual(routeOf("combine these photos into a pdf"), "collage"); assert.notEqual(routeOf("make a birthday card with a photo"), "collage");
});
test("what she says has its words in every language", async () => {
  for (const code of ["es", "fr", "de", "it", "pt"]) { const translate = makeTranslator((await import(`../ui/lang/${code}.mjs`)).default); for (const wish of [{}, { here: true }, { side: true }]) for (const begun of [0, 3]) assert.ok(translate(collageAnswer(wish, { begun })), `${code}: ${JSON.stringify(wish)}`); for (const text of ["Layout 7", "Photo 2 of 5", "3 photos could not be opened. Try a JPG or a PNG.", "A collage holds 12 photos, so the rest stayed out.", ...Object.values(SHAPES).map(({ name }) => name), ...Object.values(BACKS).map(({ name }) => name)]) assert.ok(translate(text), `${code}: ${text}`); }
});
test("a child may use it", () => assert.ok(CHILD_SCREENS.includes("nav-collage")));
