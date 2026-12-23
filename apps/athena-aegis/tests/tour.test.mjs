// TOUR-1: "Show me around": how it is asked for, what it shows, where her words stand.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { STOPS, TOUR_ASKS, TOUR_ASKS_CHILD, parseTourRequest, placeCard, tourStep } from "../ui/tour.mjs";
import { CHILD_SCREENS } from "../ui/profiles-view.mjs";

const html = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8");

test("the tour is asked for in everyday words, in all six languages", () => {
  for (const said of ["show me around", "Show me around!", "Athena, can you show me around please", "give me a tour", "Give me a quick tour of the app", "walk me through the app",
    "I’m new here", "how do I use this app?", "how does Athena work?", "start the tour again", "Führ mich herum", "Enséñame la app", "Fais-moi visiter", "Mostrami l’app", "Me mostra o app"])
    assert.ok(parseTourRequest(said), said);
});

test("a tour of something else is not this one", () => {
  for (const said of ["show me around Rome", "take a tour of Paris", "give me a tour of the solar system", "walk me through this recipe", "how do I use this", "how does the app store work", "show me the way", "", null])
    assert.equal(parseTourRequest(said), null, String(said));
});

test("next, back and stop are heard while it is on", () => {
  assert.deepEqual(["next", "OK, next.", "go on", "yes", "weiter", "go back", "previous", "stop", "skip the tour", "that's enough"].map(tourStep),
    ["next", "next", "next", "next", "next", "back", "back", "stop", "stop", "stop"]);
  for (const said of ["what is on the next page", "back in black", "stop the music", "how are you"]) assert.equal(tourStep(said), null, said);
});

test("every stop shows something that is really in the app", () => {
  assert.equal(new Set(STOPS.map(stop => stop.id)).size, STOPS.length);
  assert.ok(STOPS.length <= 8, "about a minute, no longer");
  for (const stop of STOPS) {
    for (const id of stop.needs ?? []) assert.ok(html.includes(`id="${id}"`), id);
    for (const name of [...stop.light, stop.mark ?? ""].join(" ").match(/#[\w-]+/g) ?? []) assert.ok(html.includes(`id="${name.slice(1)}"`), name);
    for (const [, name] of (stop.mark ?? "").matchAll(/data-group="(\w+)"/g)) assert.ok(html.includes(`class="oly-tab" data-group="${name}"`), name);
    assert.ok(stop.text.length <= 130, `${stop.id}: short enough to hear at one stop`);
    assert.doesNotMatch(`${stop.title} ${stop.text}`, /[—–]/);
  }
  assert.equal(STOPS[0].at, "home"); assert.equal(STOPS.at(-1).at, "home");
});

test("she says all of it in every language of the menus", async () => {
  const texts = [...STOPS.flatMap(stop => [stop.title, stop.text, stop.phone ?? stop.text]), ...TOUR_ASKS, ...TOUR_ASKS_CHILD, "Show me around", "Not now", "End the tour", "Done"];
  for (const code of ["es", "fr", "de", "it", "pt"]) {
    const pack = (await import(`../ui/lang/${code}.mjs`)).default;
    assert.deepEqual(texts.filter(text => !pack[text]), [], code);
    // The words she names for seeing it again must start it again.
    assert.ok(parseTourRequest(/[„«“](.+?)[“»”]/.exec(pack[STOPS.at(-1).text])[1].trim()), code);
  }
});

test("a child's tour ends with things a child may ask", () => {
  assert.equal(TOUR_ASKS.length, 3); assert.equal(TOUR_ASKS_CHILD.length, 3);
  assert.ok(CHILD_SCREENS.includes("nav-chess") && CHILD_SCREENS.includes("nav-lessons"));
  assert.ok(!TOUR_ASKS_CHILD.some(text => /world/i.test(text)), "live news is closed to a child");
});

test("her words stand beside what is lit, never outside the window", () => {
  const card = { width: 430, height: 220 }, room = { width: 1396, height: 889 };
  assert.deepEqual(placeCard({ x: 514, y: 63, width: 379, height: 379 }, card, room, ["below"]), { x: 488.5, y: 460, side: "below" });
  assert.equal(placeCard({ x: 309, y: 772, width: 788, height: 79 }, card, room, ["below", "above"]).side, "above");
  assert.equal(placeCard({ x: 10, y: 300, width: 300, height: 300 }, card, room, ["right"]).x, 328);
  assert.equal(placeCard({ x: 900, y: 300, width: 300, height: 300 }, card, room, ["left"]).x, 452);
  const whole = placeCard({ x: 248, y: 0, width: 1148, height: 889 }, card, room, [], 72);
  assert.equal(whole.side, "inside"); assert.equal(whole.y, 889 - 220 - 18 - 72);
  for (const spot of [{ x: -50, y: -50, width: 20, height: 20 }, { x: 1390, y: 880, width: 40, height: 40 }, { x: 0, y: 0, width: 1396, height: 889 }])
    for (const sides of [["below"], ["above"], ["left"], ["right"], []]) {
      const to = placeCard(spot, card, room, sides);
      assert.ok(to.x >= 16 && to.x + card.width <= room.width - 16 && to.y >= 16 && to.y + card.height <= room.height - 16, JSON.stringify([spot, sides, to]));
    }
});
