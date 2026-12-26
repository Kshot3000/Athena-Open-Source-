// HOW-MUCH-1: what to buy for a room or a yard, and the short questions after it.
import test from "node:test";
import assert from "node:assert/strict";
import { howMuch } from "../ui/how-much.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

/** The answer to the last line, with the lines before it already asked. */
const after = (...said) => howMuch(said.at(-1), said.slice(0, -1));
const has = (said, ...parts) => { const got = after(...[said].flat()); for (const part of parts) assert.ok(got?.includes(part), `${said}: ${got}`); };

test("floors: tiles, boxes, carpet, with 10 percent for the cuts", () => {
  has("how many tiles do I need for a 12 by 10 foot floor with 12 inch tiles", "**132 tiles** of 12 × 12 inch", "120 square feet");
  has("how many 12x24 tiles for a 10x8 bathroom", "**44 tiles**"); has("how many 60x60 cm tiles for a 4 by 5 meter room", "**62 tiles** of 60 × 60 cm", "20 square meters");
  has("how much laminate flooring for 12'6\" x 14'", "12.5 × 14 feet is 175 square feet", "**193 square feet**");
  has("how much carpet do i need for 15x12 and 10x11", "290 square feet in all", "**319 square feet**", "35.4 square yards");
});
test("walls: paint, wallpaper, drywall, bricks", () => {
  assert.match(howMuch("how much paint for a room 12 by 14"), /^About 2 gallons for two coats/);
  has("how much paint for the living room, 15 by 20 with 10 foot ceilings", "700 square feet at 10 feet high", "3.3 to 3.8 gallons");
  has("how much paint for a wall 10 by 8", "10 × 8 feet is 80 square feet"); has("how much paint do i need for a 4 by 5 meter room", "10 liters");
  has("how much drywall for a 12x12 room", "**14 sheets**"); has("how many bricks for a wall 10 feet by 6 feet", "**426 bricks**");
});
test("outside: concrete, mulch, soil, gravel, seed, fence, pool", () => {
  has("how much concrete for a 10x10 slab 4 inches thick", "33.3 cubic feet", "**56 bags** of 80 pounds", "**75 bags** of 60 pounds"); has("how much concrete do i need for a 10 x 10 x 4 slab", "4 inches thick");
  has("how many bags of mulch for 200 square feet 3 inches deep", "**25 bags** of 2 cubic feet"); has("how much soil for a 4x8x1 raised bed", "32 cubic feet", "12 inches deep");
  has("how much gravel for a 20 by 10 driveway", "2.4 to 3.1 tons", "8 to 12 inches in all"); has("how much grass seed for 5000 square feet", "30 to 40 pounds of tall fescue");
  has("how much fence for a yard 100 by 50", "**300 feet of fence**", "**38 posts**"); has("how many fence posts for 100 feet", "**14 posts**");
  has("how many gallons is a pool 15 by 30 and 5 feet deep", "16,800 gallons"); has("how many gallons in a 24 foot round pool 4 feet deep", "13,500 gallons");
});
test("plain square feet", () => {
  assert.equal(howMuch("whats the area of a room 12 by 14 feet"), "12 × 14 feet is 168 square feet."); assert.equal(howMuch("how many square feet is a 12 by 14 room"), "12 × 14 feet is 168 square feet.");
  assert.equal(howMuch("how many square meters is 4 by 5"), "4 × 5 meters is 20 square meters."); assert.equal(howMuch("area of a room 4 by 5 in square meters"), "4 × 5 meters is 20 square meters."); assert.equal(howMuch("how many square meters is 12 by 14 feet"), null);
});
test("a missing size is asked for, and a short answer goes on from there", () => {
  assert.match(howMuch("how much paint for a bedroom"), /^How big is it\?/); has(["how much paint for a bedroom", "12 by 14"], "About 2 gallons");
  has("how much soil do I need for a 4x8 raised bed", "How deep should it be?"); has(["how much soil do I need for a 4x8 raised bed", "12 inches deep", "bags are 1.5 cubic feet"], "**22 bags** of 1.5 cubic feet");
  has(["how much tile for a 10x12 kitchen", "12 by 24 inch"], "**66 tiles**"); has(["how much tile for a 10x12 kitchen", "thanks", "a box covers 15 square feet"], "**9 boxes**");
  has(["how much paint for a room 12 by 14", "what about one coat", "and wallpaper?"], "**8 double rolls**"); has(["how much water does a 15x30 pool hold", "5 feet"], "16,800 gallons");
  has(["how much concrete for a driveway 20 by 40", "5 inches"], "5 inches thick"); assert.match(parseQuickRequest("12 by 14", new Date(), "", [], [], ["how much paint for a bedroom"]).answer, /^About 2 gallons/);
});
test("what is not a job to work out goes to Athena", () => {
  for (const said of ["how much does carpet cost for a 12x12 room", "how much concrete for a fence post", "how much paint do i need for a car", "how much sand is in the sahara", "how many bricks are in the great wall", "how many square feet in an acre", "how big is a tennis court", "how much water do i need to drink", "is 12 by 14 a big room",
    "remind me to buy paint for a 12 by 14 room", "how much paint for a 12 x 14 room with 2 doors", "how much carpet for a 0 by 12 room", "12 by 14", "do i need a permit to build a fence", "how much water do i need", ""]) assert.equal(howMuch(said), null, said);
  for (const said of ["who was napoleon", "what about 5", "and what does that cost", "a box of chocolates", "what is 12 by 14"]) assert.equal(after("how much tile for a 10x12 kitchen", said), null, said);
  // Something else asked in between ends it.
  assert.equal(after("how much paint for a bedroom", "who was napoleon", "12 by 14"), null);
});
