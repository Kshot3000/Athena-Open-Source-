import test from "node:test";
import assert from "node:assert/strict";
import { longAgo, withLongAgo } from "../ui/long-ago.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { careNeeded } from "../ui/care.mjs";
import { firstWords } from "../ui/first-words.mjs";

const over = ["last night I burned the rice", "my toilet overflowed last week", "my kid had a fever last week", "my basement flooded last spring", "I locked myself out yesterday",
  "we got locked out on our honeymoon", "my smoke alarm went off at 3 am last night", "my wallet was stolen last year", "I broke my arm when I was 10", "I had a nosebleed this morning, it's gone",
  "my son threw up last night but he's ok now", "my daughter swallowed a coin when she was 2", "I choked on a grape as a kid", "my car wouldn't start this morning but it's fine now"];
const now = ["I burned the rice", "my toilet overflowed", "I locked myself out", "my smoke alarm is going off", "my basement is flooding", "I dropped my phone in water this morning", "last night my daughter had a fever",
  "my son hit his head last night but he's ok now", "my dog bit me yesterday", "my son swallowed a battery last week", "I burned my hand yesterday and it's still red", "my basement flooded last spring and now there's mold, what do I do",
  "my daughter has had a fever since yesterday", "I had a fever last week and now my chest hurts", "I burned the rice last night, how do I get the pot clean", "I spilled wine on the carpet last night"];

test("LONG-AGO-1: a mishap that is over is a story, and gets no steps", () => {
  for (const said of over) { assert.ok(longAgo(said), said); assert.equal(parseQuickRequest(said, new Date(), "", [], []), null, said); assert.equal(firstWords(said), null, said); }
  const told = withLongAgo([{ role: "user", content: over[0] }], over[0]).at(-1).content;
  assert.match(told, /This is over[^]*No steps and no advice/);
  assert.equal(withLongAgo([{ role: "user", content: now[0] }], now[0]).at(-1).content, now[0]);
});
test("what goes on, is asked, or can harm days later keeps its answer", () => {
  for (const said of now) assert.ok(!longAgo(said), said);
  for (const said of ["I burned the rice", "I locked myself out", "my basement is flooding", "my son hit his head last night but he's ok now"]) assert.ok(parseQuickRequest(said, new Date(), "", [], [])?.answer, said);
  assert.ok(careNeeded("my son swallowed a battery last week", []));
  for (const said of ["I went running yesterday", "last year was hard", "we watched a movie last night", "set a timer for 5 minutes", ""]) assert.ok(!longAgo(said), said);
});
test("STUCK-1: a flight that is off or gone is a call for help, also when it is only told", () => {
  const ask = said => parseQuickRequest(said, new Date(), "", [], [])?.answer ?? "";
  for (const said of ["my flight got cancelled", "they canceled my flight and I'm stuck in Chicago", "our flight is delayed 5 hours", "my flight got cancelled what do i do"]) assert.match(ask(said), /airline[^]*owed in the US/, said);
  assert.match(ask("I missed my flight"), /standby[^]*flight home/); assert.match(ask("we missed our connecting flight in denver"), /one ticket[^]*separate tickets/i);
  for (const said of ["my flight got cancelled last year", "I almost missed my flight", "what if I miss my connection", "my flight is on time", "I missed my flight last summer"]) assert.ok(!/airline/.test(ask(said)), said);
});
