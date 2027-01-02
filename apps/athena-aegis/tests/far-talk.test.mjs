// SKY-TALK-1, PLANET-TALK-1, BODY-TALK-1, LAW-TALK-1: what people say after an answer about the sky, the planets, the body and the law.
import assert from "node:assert/strict";
import test from "node:test";
import { bodyMore, bodyStart } from "../ui/body-talk.mjs";
import { topicOf } from "../ui/law-guide.mjs";
import { lawMore, lawStart, sureOf } from "../ui/law-talk.mjs";
import { planetMore } from "../ui/planet-talk.mjs";
import { skyAsked, skyBorn, skyMore, skyStart } from "../ui/sky-talk.mjs";

const PLACE = { name: "Chicago", lat: 41.88, lon: -87.63, zone: "America/Chicago" }, now = new Date("2027-01-02T18:00:00-06:00");
const OFF = ["what time is it", "thanks", "tell me a joke", "how do i make chili", "set a timer for 10 minutes", "what should i cook tonight", "add milk to the list", "did i take my pill today", "play some music", "write a poem about the sea"];

test("the sky: what follows on a planet, the Moon or falling stars", () => {
  const say = (said, about) => skyMore(said, about, { now, place: PLACE })?.say ?? "";
  assert.match(say("is it a planet or a star", { target: "body:Saturn" }), /^Saturn is a planet/); assert.match(say("can i see its rings", { target: "body:Saturn" }), /small telescope, yes/);
  assert.match(say("do i need binoculars", { target: null }), /with your eyes/); assert.match(skyMore("is it going to be cloudy", { target: null }, { now, place: PLACE }).ask, /cloudy tonight/);
  for (const said of OFF) assert.equal(skyMore(said, { target: "body:Saturn" }, { now, place: PLACE }), null, said);
});
test("the sky: daylight, a star sign and what is up, as a first sentence", () => {
  const first = said => skyStart(said, { now, place: PLACE });
  assert.match(first("how long is it light today").say, /up for 9 hours and 1\d minutes in Chicago/); assert.match(first("are the days getting longer").say, /^Yes, they are getting longer.*June 2[01]/); assert.match(first("what's my constellation").say, /What day is it\?/);
  assert.equal(first("im a leo where is it").request.target, skyBorn("august 3").request.target); assert.ok(skyAsked("what can i see tonight")); assert.ok(!skyAsked("what can i see in paris"));
  for (const said of [...OFF, "i'm a cancer survivor", "my sign fell down", "is it light enough to carry"]) assert.ok(!skyAsked(said) && !first(said), said);
});
test("the planets: told, shown, nearer, faster", () => {
  const more = (said, body = "mars") => planetMore(said, { body }, now);
  assert.match(more("why is it red").say, /iron/); assert.match(more("how long would it take to get there", "jupiter").say, /five to six years/); assert.match(more("how many earths fit in the sun").say, /1\.3 million/); assert.match(more("when will the sun burn out").say, /five billion years/);
  assert.equal(more("go to the next one").open.body, "jupiter"); assert.equal(more("go back").open.body, "moon"); assert.equal(more("speed it up").rate, "up"); assert.equal(more("stop it").rate, "now"); assert.ok(more("zoom in").zoom > 1); assert.ok(more("show them next to each other").open.sizes);
  for (const said of OFF) assert.equal(more(said), null, said);
});
test("the body: the part that is shown goes on being the one that is meant", () => {
  const more = (said, held = { stop: "heart" }) => bodyMore(said, held);
  assert.match(more("how big is it").say, /your fist/); assert.match(more("what happens if it stops working").say, /Call 911/); assert.match(more("can you live without it", { stop: "liver" }).say, /^No\./); assert.match(more("how many do i have", { stop: "kidneys" }).say, /^Two/);
  assert.match(more("how long does it take", { journey: "food" }).say, /One to three days/); assert.match(more("it hurts").ask, /my chest hurts/, "pain goes to the readers that know what is urgent");
  const big = more("whats the biggest one", { look: "muscles" }); assert.match(big.say, /gluteus maximus/); assert.match(more("how many are there", big.keep).say, /More than 600/); assert.match(more("whats the smallest", more("whats the longest one", { look: "bones" }).keep).say, /stirrup/);
  assert.ok(more("turn it around").turn); assert.ok(more("zoom in").zoom > 1); assert.equal(more("i dont know", { quiz: "bones" }).quiz, "show"); assert.equal(more("stop", { quiz: "bones" }).quiz, "stop"); assert.equal(more("stop"), null);
  assert.equal(bodyStart("where is my appendix").open.name, "appendix"); for (const said of OFF) assert.equal(more(said), null, said);
  for (const said of [...OFF, "where is my phone", "show me the back of the card"]) assert.equal(bodyStart(said), null, said);
});
const rent = { topic: "rent", question: "can my landlord keep my deposit" };
test("the law: what is the same nearly everywhere is told at once", () => {
  const say = (said, about = rent) => lawMore(said, about)?.say ?? "";
  assert.match(say("how long does he have to give it back"), /from 14 to 60 days/); assert.match(say("what if he doesnt"), /small claims court/); assert.match(say("what if he does it again", { topic: "rent", question: "can my landlord come in without telling me" }), /notice before every visit/);
  assert.match(say("do i need a lawyer for that"), /^Mostly not/); assert.match(say("can i take him to small claims"), /^Yes, for money up to a limit/); assert.match(say("how much is it", { topic: "unemployment", question: "do i get unemployment" }), /half of what you earned/);
  assert.match(say("do they have to pay my vacation days", { topic: "unemployment", question: "do i get unemployment" }), /depends on your state/); assert.match(say("does it have to be notarized", { topic: "will", question: "do i need a will" }), /Only Louisiana/);
  assert.deepEqual(lawMore("write him a letter", rent), { request: { do: "letter", letter: "deposit" }, topic: "rent" });
  const here = lawMore("i live in illinois", rent).request; assert.equal(here.state, "Illinois"); assert.equal(here.question, rent.question);
  assert.match(sureOf("rent", "can my landlord come in without telling me"), /24 hours/); assert.equal(topicOf("do i get unemployment")?.id, "unemployment");
});
test("the law: only what is about it goes on with it, so that nothing else is looked up there", () => {
  for (const said of [...OFF, "can i drive to canada", "what day is it", "can i take ibuprofen and tylenol together", "what do i tell her", "how long do i boil eggs", "how much paint do i need", "how do i ask my boss for a raise", "is it smoky outside", "did i take my singular this morning", "can he have ice cream, he has a milk allergy", "what does it mean", "how much did i spend today"]) assert.equal(lawMore(said, rent), null, said);
  for (const said of ["what if i already moved out", "can they sue me", "will it go on my record", "does that count for a room too"]) assert.equal(lawMore(said, rent).request.question, said);
});
test("the law: a first question after something was told", () => {
  const debt = ["a debt collector keeps calling me"]; assert.match(lawStart("how do i make them stop", debt).say, /in writing to stop/); assert.equal(lawStart("how do i make them stop", debt).letter, "stop"); assert.match(lawStart("what if i ignore them", debt).say, /never ignore/);
  assert.match(lawStart("can they do that without a reason", ["i got fired yesterday"]).say, /at will/); assert.match(lawStart("is that legal", ["the store wont give me my money back"]).say, /no federal law/); assert.match(lawStart("do i need a will", []).say, /^Yes, if/);
  for (const said of [...OFF, "how do i stop my cat from jumping on the table", "how long do i cook a ham", "how old am i", "how do i stop the noise", "when did i call mom"]) assert.equal(lawStart(said, debt), null, said);
  assert.equal(lawStart("is that legal", ["i saw a movie about a bank"]), null); assert.equal(lawStart("how do i make them stop", ["the kids are loud"]), null);
});
