import assert from "node:assert/strict";
import test from "node:test";
import { withEverydayHelp, withFixTalk } from "../ui/everyday-help.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { straightTalk } from "../ui/straight-talk.mjs";

const talk = (...lines) => lines.map((line, at) => straightTalk(line, lines.slice(Math.max(0, at - 4), at), { tag: "en-US" })), last = (...lines) => talk(...lines).at(-1);

test("Somebody who hates their body is never told about their weight", () => {
  const [one, two, three] = talk("i hate my body", "nothing fits me anymore", "what do i do"); assert.match(one, /glad you said it out loud/); assert.match(two, /wrong for you now/); assert.match(three, /^Get on your own side first[^]*Clothes that fit today[^]*tell a doctor or somebody you trust/);
  for (const text of [one, two]) assert.doesNotMatch(text, /weight|diet|calor/i);
  assert.equal(last("i hate my body", "i throw up after dinner", "what do i do"), null); assert.equal(last("nothing fits me anymore"), null); assert.equal(last("i hate my job"), null);
});

test("No heat and a landlord: warm tonight, in writing, then the city", () => {
  const [first, cold, now] = talk("my landlord wont fix the heat", "its freezing in here", "what can i do"); assert.match(first, /^That's not okay[^]*write it today[^]*311/); assert.match(cold, /^Then tonight comes first[^]*Never the oven/); assert.match(now, /Send that message today[^]*thermometer[^]*311[^]*Keep paying the rent/); assert.doesNotMatch(now, /Tonight/);
  for (const text of [first, cold, now]) assert.doesNotMatch(text, /\bgas\b|911/); assert.match(last("the heat is out, my landlord says tomorrow, still no heat", "what can i do"), /\*\*Tonight:\*\*[^]*Write to the landlord today/);
  assert.match(last("the heat is broken and my landlord is ignoring me", "we have a baby"), /With a baby, sleep/); assert.equal(last("the heater doesnt work, i told my landlord"), null); assert.equal(last("write a text to my landlord, the heat is not working"), null); assert.equal(last("its freezing in here"), null);
  assert.match(last("my landlord wont fix the heat", "can he do that"), /^No\. Nearly everywhere/); assert.match(last("the heat is out and the landlord is ignoring me", "should i stop paying rent"), /^Not yet/);
  const abroad = straightTalk("what can i do", ["my landlord wont fix the heating"], { tag: "en-GB" }); assert.match(abroad, /the housing office/); assert.doesNotMatch(abroad, /211|311/);
  assert.equal(last("my landlord fixed the heat", "what can i do"), null); assert.equal(last("what can i do"), null);
});

test("Her model hears no list for the furnace about a landlord, and nothing of gas beside the next line", () => {
  const ask = content => [{ role: "user", content }], hint = text => withEverydayHelp(ask(text), text, "en-US").at(-1).content;
  assert.match(hint("my heater stopped working"), /thermostat on heat[^]*smell of gas/); assert.equal(hint("my landlord wont fix the heat"), "my landlord wont fix the heat"); assert.match(hint("the heat doesnt work, i told my landlord"), /thermostat/);
  const next = withFixTalk([...ask("my heater stopped working"), { role: "assistant", content: "Try this." }, ...ask("its freezing in here")], "its freezing in here").at(-1).content; assert.match(next, /thermostat on heat[^]*no oven and no grill for warmth\./); assert.doesNotMatch(next, /gas|monoxide/);
});

test("A parent in the hospital, far away", () => {
  const go = last("my dad is in the hospital", "im 5 hours away", "should i go"); assert.match(go, /^If you're asking, probably yes[^]*"I'm 5 hours away\. How is he[^]*your father[^]*Five tired hours/); assert.match(last("my mom is in the hospital", "its a 3 hour drive", "she had a stroke", "should i go"), /^Yes\. Go now[^]*her floor/);
  assert.match(last("my grandma is in the hospital", "im an hour away", "should i go"), /I'm far away|an hour away/); assert.equal(last("my dad is in the hospital", "should i go"), null); assert.equal(last("im 5 hours away", "should i go"), null);
});

test("Sorry after two years, a teenager and math", () => {
  const word = last("how do i say sorry to my sister", "we havent talked in 2 years", "i dont know how to start"); assert.match(word, /"Hi, it's me\.[^]*never "if I hurt you"[^]*when she asks/); assert.equal(last("how do i say sorry to my sister", "i dont know how to start"), null); assert.equal(last("how do i say sorry to my ex", "he hit me years ago", "what do i say"), null);
  assert.match(last("my teenager is failing math", "he wont let me help", "any advice"), /^Then don't be the teacher[^]*Let him choose[^]*nothing about math/); assert.match(last("my daughter is failing school", "what do i do"), /^Find out first[^]*more than one subject, ask how she's doing/);
});

test("A phone that seems to listen is no emergency", () => {
  const [one, two, three] = talk("i think my phone is listening to me", "i got an ad for something i only talked about", "is that possible"); assert.match(one, /17,000[^]*Privacy & Security, Microphone/); assert.match(two, /whether they looked it up/); assert.match(three, /^Possible, yes/); for (const text of [one, two, three]) assert.doesNotMatch(text, /911|emergency/);
  assert.match(last("is my phone listening to me"), /almost certainly/); assert.equal(last("my ex is listening to my phone"), null); assert.equal(last("my ex had my phone", "i think my phone is listening to me"), null); assert.equal(last("is that possible"), null);
});

test("Hives after dinner, from nobody knows what", () => {
  assert.match(last("im allergic to something but dont know what", "i get hives after dinner", "what should i do"), /^Be a detective[^]*allergist[^]*Don't try it out at home[^]*that's an emergency/); assert.equal(last("im allergic to something", "i get hives and my lips swell", "what should i do"), null);
});

test("A name for the baby, a phone in the morning, the first pan, interview clothes", () => {
  const both = last("we are having a baby and cant agree on a name", "she likes old names", "i like short ones"); assert.match(both, /For a girl:[^]*Ida[^]*For a boy:[^]*Otto[^]*ten names/); assert.doesNotMatch(last("we cant agree on a name", "its a girl", "my wife likes old names", "i like short names"), /For a boy/); assert.equal(last("we are having a baby and cant agree on a name", "she likes old names", "i prefer short answers"), null); assert.equal(last("we cant agree on a name for the boat", "any ideas"), null);
  assert.match(last("i cant stop checking my phone", "its the first thing i do every morning", "how do i stop"), /^Not with willpower/); assert.match(last("can you teach me to cook", "i burn everything", "where do i start"), /^With the knob[^]*Medium[^]*scrambled eggs/); assert.match(last("i want to learn to cook", "where do i start"), /^With one pan/);
  assert.match(last("i have a job interview tomorrow", "i have nothing to wear", "what should i wear"), /^You need less than you think[^]*Put it all on tonight/); assert.match(last("i have an interview next week", "i have nothing to wear", "what should i wear"), /Dress for Success[^]*evening before/); assert.equal(last("i have nothing to wear", "what should i wear"), null);
  assert.match(parseQuickRequest("what should i wear", new Date(2027, 0, 1), "i have nothing to wear", ["i have a job interview tomorrow", "i have nothing to wear"], [], ["i have a job interview tomorrow", "i have nothing to wear"]).answer, /^You need less/);
  for (const text of [...talk("my kid is failing english", "what do i do"), ...talk("how do i apologize to my friend", "its been years", "what do i say"), ...talk("my dad is in the hospital", "im 14 hours away", "should i go")].filter(Boolean)) assert.doesNotMatch(text, /undefined|they is|they's|NaN/);
});
