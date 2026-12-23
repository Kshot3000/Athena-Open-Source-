// VIEW-FITS-1: a view the model picks opens only for a message that is about it.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { viewFits } from "../ui/view-fits.mjs";
import { VIEWS, isOnlineView } from "../ui/view-tool.mjs";
import { planAgentToolCall } from "../ui/agent-tools.mjs";
import { screenInput } from "../ui/aegis-screen.mjs";

const VIEW = { sky: "night_sky", solar: "solar_system", places: "real_place", body: "human_body", water: "living_water", physics: "physics", room: "in_your_room", molecule: "molecule", graph: "graph", chess: "chess", music: "music" };
const asks = readFileSync(new URL("everyday/requests.txt", import.meta.url), "utf8").split("\n").filter(line => /^[a-z/]+ \|/.test(line)).map(line => line.split(" | "));
test("every everyday question for a view may still open it", () => {
  for (const [wanted, said] of asks) for (const place of wanted.split("/")) if (VIEW[place]) assert.ok(viewFits(VIEW[place], said), `${place}: ${said}`);
});
test("a plan, a letter or a recipe gets no page over it", () => {
  const offline = Object.keys(VIEWS).filter(view => !isOnlineView(view));
  for (const said of ["i want to paint the kids room before new year, help me plan it", "and a birthday party for my daughter on saturday, 8 kids", "help me plan a birthday party for my daughter on saturday, 8 kids", "give me 5 easy dinners for this week", "write my boss that i am sick today",
    "plan a 3 day trip to chicago with two kids", "my dishwasher wont drain what do i do", "should i pay off my car or save", "whats a good movie for tonight", "how do i get red wine out of a carpet", "im bored"])
    assert.deepEqual(offline.filter(view => viewFits(view, said)), [], said);
});
test("yes means what was just said", () => {
  assert.ok(viewFits("night_sky", "yes please", "Shall I show you the night sky?")); assert.ok(!viewFits("music", "ok thanks", "Start with the walls, then the floor."));
});
test("the tool says no, and what goes back to her is no attack to Aegis", () => {
  const call = { id: "c1", name: "show_view", arguments: '{"view":"music","subject":"happy birthday"}' }, plan = planAgentToolCall(call, {}, "", { owner: "help me plan a birthday party for my daughter" });
  assert.equal(plan.ok, false); assert.equal(plan.unasked, true); assert.match(plan.reason, /^Nothing was opened/); assert.deepEqual(screenInput(plan.reason), []);
  assert.equal(planAgentToolCall(call, {}, "", { owner: "play me something calm" }).unasked, undefined); assert.equal(planAgentToolCall(call, {}, "").unasked, undefined);
});
