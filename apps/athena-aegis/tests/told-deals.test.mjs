// TOLD-DEALS-1: who has what, and who owes whom, from what the owner told her.
import test from "node:test";
import assert from "node:assert/strict";
import { parseToldAsk } from "../ui/told.mjs";
import { dealIn } from "../ui/told-deals.mjs";
import { requests } from "./everyday/route.mjs";

const now = new Date(2026, 11, 31, 12);
const facts = (...said) => said.map((text, at) => ({ text, ts: +now - (said.length - at) * 60_000 }));
const talk = (said, rows) => { const held = facts(...said); for (const [ask, want] of rows) { const got = parseToldAsk(ask, held, now)?.answer ?? null; if (want === null) assert.equal(got, null, ask); else assert.match(got ?? "nothing", want, ask); } };

test("what was lent, and to whom", () => talk(["I lent my ladder to Steve", "I lent Ana my blue umbrella", "remember that Joe borrowed my drill", "my sister has my big suitcase"], [
  ["who has my ladder?", /^Steve has your ladder\. You told me that today at/], ["who did I lend my umbrella to", /^Ana has your blue umbrella/], ["who has the drill", /^Joe has your drill/], ["who's got my suitcase", /^Your sister has your big suitcase/], ["what did I lend Steve", /^Steve has your ladder/], ["who has my tent", null], ["what did I lend out", /^- Your sister.*\n- Joe.*\n- Ana.*\n- Steve/],
]));
test("who owes whom, never the wrong way round, and what was paid is settled", () => talk(["Dave owes me 20 dollars", "My brother owes me $50 for gas", "I owe Mike 30 bucks", "I lent Emma 15 dollars", "Dave paid me back", "Steve borrowed my saw", "Steve brought my saw back"], [
  ["who owes me money?", /^- Emma owes you 15 dollars\.\n- Your brother owes you \$50 for gas\.$/], ["how much does Emma owe me", /^Emma owes you 15/], ["how much does my brother owe me", /^Your brother owes you \$50 for gas/], ["does Dave owe me money", /^Nothing any more.*Dave paid you back/], ["who do I owe", /^You owe Mike 30 bucks/], ["how much do I owe Mike", /^You owe Mike 30 bucks/], ["how much do I owe Emma", null], ["who has my saw", null],
]));
test("the newest word on it counts, and other sentences are no deal", () => {
  talk(["I lent my ladder to Steve", "I got my ladder back from Steve", "I lent my ladder to Tom"], [["who has my ladder", /^Tom has/]]);
  for (const said of ["she has my number", "I lent a hand to Tom", "my son has my eyes", "life owes me nothing", "I owe you 5 dollars", "if Dave owes me 20 dollars", "does Dave owe me 20 dollars?", "I might lend my car to Tom", "the bank has my money"]) assert.equal(dealIn(said), null, said);
  talk(["Dave owes me 20 dollars", "Dave paid me back"], [["who owes me money", /^Nobody, going by what you have told me/], ["who do I owe", /^Nobody/], ["how much does Dave owe me", /^Nothing any more/]]);
  talk(["Anna said she still owes me for the tickets, a lot"], [["who owes me money", null]]);
  for (const { ask } of requests) assert.equal(parseToldAsk(ask, facts("I lent my ladder to Steve", "Dave owes me 20 dollars"), now)?.answer.match(/Steve|Dave/) ?? null, null, ask);
});
