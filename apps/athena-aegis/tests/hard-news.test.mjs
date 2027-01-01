import assert from "node:assert/strict";
import test from "node:test";
import { hardNews } from "../ui/hard-news.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";

const talk = (...lines) => lines.map((line, at) => hardNews(line, lines.slice(Math.max(0, at - 4), at), { tag: "en-US" })), last = (...lines) => talk(...lines).at(-1);

test("A child who came out: love first, questions later", () => {
  const say = last("my son came out to me", "i want to say the right thing", "what do i say"); assert.match(say, /^The best part is short: "I love you\. Thank you for telling me[^]*his news[^]*PFLAG/); assert.match(last("my daughter told me shes gay", "how should i react"), /her news/); assert.match(last("my kid is trans", "what do i say"), /They probably practiced[^]*unless they say so/);
  assert.match(last("my son came out to me"), /^Then he trusts you/); assert.match(last("my son came out to me", "what do i say", "his grandma will be mad"), /He decides who hears it[^]*Do you want grandma to know/); assert.equal(last("his grandma will be mad"), null); assert.equal(last("my brother is gay"), null); assert.equal(last("my son came out of his room", "what do i say"), null); assert.equal(last("my son came out to me", "he wants to hurt himself", "what do i do"), null);
});

test("Laid off at 62: this week first, and only with an age", () => {
  const now = last("im 62 and got laid off", "nobody hires old people", "what now"); assert.match(now, /^It's harder at your age[^]*unemployment in the first week[^]*60 days[^]*21 days[^]*Social Security/); assert.doesNotMatch(last("im 55 and i lost my job", "what do i do"), /Social Security/); assert.match(last("im 64 and got laid off", "what now"), /Medicare/);
  assert.doesNotMatch(hardNews("what now", ["im 62 and got laid off"], { tag: "en-GB" }), /COBRA|Medicare|Social Security/); assert.equal(last("i got laid off", "what now"), null);
});

test("Telling a child that the dog died", () => {
  const [, untold, tell] = talk("my dog died this morning", "my daughter doesnt know yet", "how do i tell her"); assert.match(untold, /^I'm so sorry\. Then she should hear it from you/); assert.match(tell, /^Today, at home[^]*"I have something sad[^]*Our dog died\.[^]*Say "died"/); assert.match(last("our cat died", "my kids dont know yet", "yes please"), /^Today, at home/); assert.match(last("our cat was hit by a car", "how do i tell my kids"), /beside them[^]*They may cry/);
  assert.equal(last("my dog died this morning"), null); assert.equal(last("my dog died this morning", "what do i do"), null);
});

test("Fear before surgery gets work to do, not a list for insomnia", () => {
  const [first, , wrong] = talk("i cant sleep before my surgery", "its on monday", "what if something goes wrong"); assert.match(first, /^Hardly anybody sleeps well/); assert.match(wrong, /does nothing else but watch you[^]*tell the anesthesiologist/); assert.equal(last("my dog needs surgery", "what if something goes wrong"), null); assert.equal(last("what if something goes wrong"), null);
  assert.match(parseQuickRequest("i cant sleep before my surgery", new Date(2027, 0, 1), "", [], [], []).answer, /^Hardly anybody/);
});

test("Friends who work for you now, a son who moves out, a dented car", () => {
  assert.match(last("i got a promotion and now my friends work for me", "its awkward", "how do i handle it"), /^Congratulations first[^]*This is strange for me too/); assert.match(last("my son is moving out next week", "the house will be so empty", "im not ready"), /^Nobody is\.[^]*Before he goes/); assert.match(last("my kids moved out", "how do i cope"), /Before they go|they'll|They'll/);
  const car = last("i lent my car to my brother and he dented it", "he says it was like that", "what do i do"); assert.match(car, /^First look for proof[^]*against his/); assert.match(last("i lent my friend my car and she scratched it", "should i make her pay"), /^Calmly/); assert.doesNotMatch(parseQuickRequest("what do i do", new Date(2027, 0, 1), "he says it was like that", ["i lent my car to my brother and he dented it", "he says it was like that"], [], ["i lent my car to my brother and he dented it", "he says it was like that"]).answer, /Most people simply forgot/);
});

test("Only the kids, friends at 40, passwords, a chirp at 3 AM", () => {
  assert.match(last("my husband and i only talk about the kids", "we used to be fun", "any ideas"), /^You said "used to"/); assert.equal(last("we are like roommates", "he had an affair", "what do i do"), null);
  assert.match(last("how do i make friends at 40", "i work from home", "im kind of shy"), /^Good to know, then no parties[^]*Since you work at home/); assert.equal(last("im kind of shy"), null);
  assert.match(last("i forgot my passwords again", "its every week", "is there a better way"), /^Yes: remember one[^]*never tell me/);
  const [, , stop, none] = talk("my smoke detector keeps beeping", "its 3am", "how do i make it stop", "i dont have a battery"); assert.match(stop, /^The single chirp is the battery/); assert.match(none, /TV remote[^]*leave it working/); assert.equal(last("my smoke detector keeps beeping", "i smell smoke", "how do i make it stop"), null);
  for (const text of [...talk("my kids moved out", "how do i cope"), ...talk("our hamster died", "my kids dont know", "what do i say"), ...talk("my child came out to me", "what do i say")].filter(Boolean)) assert.doesNotMatch(text, /undefined|they is|they's|theys/);
});
