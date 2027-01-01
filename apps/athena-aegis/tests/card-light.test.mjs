// CARD-LIGHT-1: a card is lit where the pointer is, one card at a time, and never for a finger or for who wants stillness.
import assert from "node:assert/strict";
import test from "node:test";
import { lightCards, lightOn } from "../ui/card-light.mjs";

test("the light lies where the pointer is, and the picture steps the other way", () => {
  const box = { left: 100, top: 50, width: 200, height: 100 };
  assert.deepEqual(lightOn(box, 200, 100), { x: "50.0%", y: "50.0%", aside: "0.000", up: "0.000" });
  assert.deepEqual(lightOn(box, 100, 50), { x: "0.0%", y: "0.0%", aside: "1.000", up: "1.000" });
  assert.deepEqual(lightOn(box, 900, 900), { x: "100.0%", y: "100.0%", aside: "-1.000", up: "-1.000" });
});

test("only the card under a mouse is lit, once for each picture drawn", () => {
  const heard = {}, root = { addEventListener: (name, act) => { heard[name] = act; } }, frames = [];
  const card = () => ({ isConnected: true, dataset: {}, set: {}, style: { setProperty(name, value) { this[name] = value; } }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 100 }), removeAttribute(name) { if (name === "data-lit") delete this.dataset.lit; }, closest(list) { return list.includes(".ability-box") ? this : null; } });
  const one = card(), two = card(); let may = true;
  lightCards(root, { may: () => may, frame: act => frames.push(act) });
  const move = (target, x, more = {}) => heard.pointermove({ target, clientX: x, clientY: 20, pointerType: "mouse", ...more });
  move(one, 10); move(one, 60); assert.equal(frames.length, 1, "twice in one picture is drawn once");
  frames.shift()(); assert.equal(one.dataset.lit, "true"); assert.equal(one.style["--light-x"], "60.0%");
  move(two, 30); assert.equal(one.dataset.lit, undefined); frames.shift()(); assert.equal(two.dataset.lit, "true");
  move(one, 10, { pointerType: "touch" }); assert.equal(two.dataset.lit, undefined); assert.equal(frames.length, 0);
  may = false; move(one, 10); assert.equal(frames.length, 0);
  may = true; move(one, 10); heard.pointerleave(); frames.shift()(); assert.equal(one.dataset.lit, undefined);
});
