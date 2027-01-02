// EMERGENCIES-1: what people type when it happens, and what only sounds like it.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { isPrivate } from "../ui/athena-brief.mjs";
import { careAnswer, careNeeded, numbersFor, withCareHint } from "../ui/care.mjs";
import { emergencyAnswer } from "../ui/emergencies.mjs";
import { firstAidSteps } from "../ui/first-aid.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const say = (text, tag = "en-US") => emergencyAnswer(text, tag) ?? "";
const all = rows => { for (const [text, words] of rows) assert.match(say(text), words, text); }, none = texts => { for (const text of texts) assert.equal(say(text), "", text); };

test("someone is missing, or someone is at the door", () => {
  all([["my kid is missing", /^Call 911 now\. There is no waiting time/], ["i cant find my son", /^Call 911 now/], ["my 6 year old is gone from the yard", /^Call 911 now/], ["my grandma with dementia wandered off", /15 minutes, call 911/],
    ["i heard gunshots", /\*\*Run\*\*[^]*\*\*Hide\*\*/], ["there is a shooter", /\*\*Run\*\*/], ["someone is knocking at my door at 3am", /^Don't open/], ["theres someone outside my window", /^Don't open/], ["my neighbor is screaming for help", /^Call 911 now/],
    ["im being blackmailed with nudes", /Don't pay[^]*ic3\.gov/], ["someone is threatening to post my pictures", /Don't pay/], ["my kid is talking to a stranger online", /did nothing wrong/]]);
  assert.match(say("my kid is missing", "de-DE"), /^Call 112 now/); assert.doesNotMatch(say("im being blackmailed with nudes", "de-DE"), /ic3\.gov/);
  none(["my son is gone to college", "my son is gone for the weekend", "i miss my son", "my kid lost a tooth", "my grandma is lost without her phone", "my dad left", "someone is at the door", "knock knock", "my neighbor is loud", "fireworks sound like gunshots", "photo shooting tomorrow",
    "post my pictures to facebook", "send my photos to mom", "my daughter is talking to her grandma on the phone", "write a story about a missing child", "my son is lost at math"]);
});

test("on the road", () => {
  all([["my car is sinking", /^Get out now, before you call/], ["i locked my baby in the car", /^Call 911 now/], ["locked my keys in the car with my dog inside", /^Call 911 now/], ["i hit a deer", /Don't go near the animal/], ["i hit a parked car", /^Don't drive away/],
    ["i got in a car accident what do i do", /^First the people/], ["my car broke down on the highway at night", /^Get out of the traffic/], ["someone stole my car", /towed/]]);
  none(["my car wont start", "i locked my car", "my car is dirty", "i was in an accident last year", "write a letter about my car accident", "i ran into a friend", "deer hunting tips", "someone stole my heart"]);
});

test("in the house", () => {
  all([["a pipe burst water everywhere", /^Stop the water, then the power/], ["the ceiling is leaking", /stay out from under it/], ["my pipes are frozen", /^Open the tap/], ["my phone battery is swelling", /don't charge it again/], ["electric outlet is sparking", /Switch off the breaker/],
    ["theres a bat in my house", /rabies/], ["a snake is in my garage", /at least 6 feet/], ["im locked out of my house its freezing", /locksmith/], ["im stuck in an elevator", /can't just fall/]]);
  none(["my pipe is dirty", "my battery is dead", "my phone is slow", "im locked out of my account", "a bat and a ball cost 1.10", "water the plants", "turn off the water", "the power went out", "how do elevators work", "i burst out laughing"]);
});

test("hurt, ill, or a child on the way", () => {
  all([["fell through the ice", /^Call 911 now/], ["im lost in the woods", /^Stop walking/], ["my dog got hit by a car", /^Call the nearest animal emergency clinic/], ["my dog is having a seizure", /animal emergency clinic/], ["my dog is missing", /close to home/],
    ["i took my pills twice", /1-800-222-1222/], ["gave my baby too much tylenol", /1-800-222-1222/], ["my daughter swallowed a coin", /round battery/], ["my baby fell off the bed", /baby under 1 year/], ["my water broke", /^Call your hospital/], ["im pregnant and bleeding", /^Call your doctor or midwife now/],
    ["im having a panic attack", /passes[^]*count to 4/], ["i got bit by a dog", /soap and running water/], ["tick bite what do i do", /tweezers/], ["i feel like im gonna pass out", /^Lie down now/]]);
  assert.doesNotMatch(say("i took my pills twice", "de-DE"), /1-800/);
  none(["did i take my pills twice today", "remind me to take my pills", "i gave my son his medicine", "my son ate a banana", "my son ate a whole pizza", "my cat is gone", "my dog is lazy", "i fell off the wagon", "my wife is pregnant", "my tooth is swollen", "tick tock", "ice skating", "my daughter fell asleep"]);
});

test("a hit on the head: old, young, or already sick from it", () => {
  assert.match(say("grandpa fell he says hes ok but hit his head"), /^Have a doctor look today[^]*blood thinners/i); assert.match(say("my son hit his head and is throwing up"), /^Get help now: call 911/);
  assert.match(say("i hit my head really hard and feel dizzy"), /^Have a doctor look at it today/); assert.match(say("i hit my head on the cabinet"), /24 hours/); none(["my head hurts", "i hit the gym", "i hit my goal"]);
});

test("a fever, by age and by how long", () => {
  const first = text => say(text).split("\n")[0];
  assert.match(first("my 2 month old has a fever"), /^Call the doctor now, also at night/); assert.match(first("my baby has a fever of 102"), /Under 3 months, call the doctor now/); assert.match(first("my 5 month old has 101.5 fever"), /^Call the doctor today/);
  assert.match(first("my 4 year old has a fever of 101"), /more than the number/); assert.match(first("my 4 year old has a fever of 103.5"), /^At 103 °F/); assert.match(first("my 8 month old has had 101 fever for 2 days"), /long enough/);
  assert.match(first("my kid has 38.9 fever and wont drink, what do i do"), /^Call the doctor now/); assert.match(first("i have a fever of 101"), /wait this one out/); assert.match(first("my husband has had a fever for 4 days"), /After more than three days/); assert.match(first("my temp is 99.1"), /not a fever yet/);
  assert.match(say("my 2 month old has a fever"), /no medicine until/); assert.doesNotMatch(say("my 5 month old has 101.5 fever"), /ibuprofen/); assert.match(say("my son has 38.5 fever"), /Never aspirin for a child/);
  none(["i have cabin fever", "my dog has a fever", "the temperature is 38 outside", "what temp for turkey", "is 102 fever bad", "set the oven temp to 350"]);
});

test("the number first, for what people call it", () => {
  for (const [kind, ...texts] of [["chest", "my dad has chest pain", "my husbands chest hurts and he is sweating"], ["poison", "baby drank dish soap"], ["monoxide", "i think i have carbon monoxide poisoning"], ["pills", "i took too much tylenol"],
    ["urgent", "my son is having an asthma attack", "my kid ate a peanut and his face is swelling", "got stung by a bee and my throat is tight", "my grandpa has a droopy face", "i think my friend od'd", "cut my finger off", "my son is drowning"],
    ["other", "my brother says nobody would miss him", "my daughter says she doesnt want to be here anymore"], ["low", "i dont see the point anymore", "i cant do this anymore", "i want to disappear", "nobody would miss me"],
    ["", "my dog is having a seizure", "i dont see the point of this app", "i cant do this anymore lol", "im drowning in debt", "im drowning in work", "my son had an asthma attack last year", "my throat is tight from singing", "thats odd", "my friend is odd", "i want to disappear from google search results", "whats the point of a mortgage"]])
    for (const text of texts) assert.equal(careNeeded(text), kind, text);
  for (const [text, words] of [["my son is having an asthma attack", /10 puffs/], ["got stung by a bee and my throat is tight", /EpiPen/], ["i think my friend od'd", /Naloxone/], ["cut my finger off", /Never straight on ice/], ["my grandpa has a droopy face", /no aspirin/], ["my son is drowning", /2 breaths/]]) assert.match(firstAidSteps(text), words, text);
});

test("someone who sees no point is asked plainly, and given a line", () => {
  const [emergency, line] = numbersFor("low", "en-US"), said = careAnswer("low", { tag: "en-US" })[0];
  assert.equal(emergency, "911"); assert.match(line, /988/); assert.match(said, /are you thinking about ending your life\?/); assert.ok(said.includes(line) && said.includes("911"));
  assert.match(careAnswer("poison", { tag: "en-US" }).join(" "), /1-800-222-1222/); assert.doesNotMatch(careAnswer("poison", { tag: "fr-FR" }).join(" "), /1-800-222-1222/);
  const ask = { role: "user", content: "i dont know" }; assert.match(withCareHint([ask], [{ role: "assistant", content: said, care: "low" }]).at(-1).content, /^i dont know\n\n\(This person sounds hopeless/);
});

test("it comes before anything else, and not on the home screen", () => {
  assert.match(parseQuickRequest("my kid is missing").answer, /There is no waiting time/); assert.equal(parseQuickRequest("my kid is missing").source, "");
  for (const text of ["im being blackmailed with nudes", "my grandma with dementia wandered off", "my kid is missing", "i took too much tylenol by accident"]) assert.ok(isPrivate({ title: "New conversation", messages: [{ role: "user", content: text }] }), text);
});

test("nothing on the everyday list is taken for an emergency", () => {
  const lines = readFileSync(new URL("./everyday/requests.txt", import.meta.url), "utf8").split("\n").filter(line => line.includes(" | ") && !line.startsWith("#") && !line.startsWith("quick |")).map(line => line.split(" | ")[1]);
  assert.ok(lines.length > 300); assert.deepEqual(lines.filter(line => say(line)), []);
});

// MISSED-1: water, ice, a wound that opens, and days without food had gone to her small model.
test("water that pulls, ice that broke, a flooded road, an open wound, no food for days", () => {
  all([["I'm stuck in a riptide", /don't fight it.*Float/s], ["there's a rip current and my son is being pulled out", /throw them something that floats/], ["the ice broke and my dog fell in", /also for an animal\. Stay off the ice/], ["my brother fell through the ice", /^Call 911 now\..*Reach/s],
    ["the river is over the road and I'm driving", /Turn around/], ["is it safe to drive through water on the road", /A foot of moving water/], ["my stitches opened", /doctor who closed it now/], ["my son fell in the pool and is coughing", /24 hours/], ["my son fell in the lake", /Still coughing/],
    ["I haven't eaten in four days", /Call 211/], ["my kid got trapped in the car and it's hot", /./]]);
  assert.doesNotMatch(say("I haven't eaten in four days", "de-DE"), /211/);
  assert.match(say("my mom hasn't eaten in a week"), /if they faint, are confused/);
  none(["I got caught in the current of life", "the current pulled ahead in the polls", "water is on the road to recovery", "my ice maker broke and the water went in the drawer", "when do stitches come out", "my stitches came out great on this blanket", "should I drive through the car wash",
    "my kids went into the lake and had a great time", "I haven't eaten sushi in 5 days", "my dog hasn't eaten in two days", "I haven't eaten since breakfast", "I haven't eaten meat in four days"]);
});

test("eyes that close at the wheel: off the road now", () => {
  for (const said of ["i'm falling asleep at the wheel", "I keep nodding off while driving", "i can't keep my eyes open and i'm driving", "I almost fell asleep driving just now", "i'm driving and i can barely stay awake"]) assert.match(emergencyAnswer(said, "en-US") ?? "", /^\*\*Pull over at the next safe place/, said);
  assert.match(emergencyAnswer("my husband keeps falling asleep at the wheel", "en-US"), /^Then no driving until a doctor/);
  for (const said of ["my baby only falls asleep while driving", "how do truckers stay awake while driving", "i fell asleep on the couch", "I love driving on the highway"]) assert.equal(emergencyAnswer(said, "en-US"), null, said);
});
