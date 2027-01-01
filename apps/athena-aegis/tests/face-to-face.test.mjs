import test from "node:test";
import assert from "node:assert/strict";
import { faceToFace } from "../ui/face-to-face.mjs";
import { carriedAnswer } from "../ui/carried-answer.mjs";

const last = (...lines) => faceToFace(lines.at(-1), lines.slice(0, -1)), same = (...lines) => assert.equal(last(...lines), null, lines.join(" / "));

test("No invitation: ask, don't accuse, and a party that is over", () => {
  assert.match(last("my best friend didnt invite me to her wedding", "we talk every week", "should i say something"), /^That hurts[^]*not invited to your wedding, and it hurts[^]*Then let her answer[^]*out of guilt/);
  const over = last("my brother never invited me to his birthday", "everyone was there", "what do i do"); assert.match(over, /Everybody was at your birthday, and I wasn't invited/); assert.doesNotMatch(over, /out of guilt/); same("my friend invited me to her wedding", "what do i do");
});

test("A child and the dentist, and a shot that is told honestly", () => {
  assert.match(last("my kid is scared of the dentist", "the appointment is tomorrow", "how do i get him there"), /count the teeth|counts the teeth/); const shot = last("my 4 year old is terrified of the doctor", "shes got shots tomorrow", "what do i say to her"); assert.match(shot, /a little pinch/); assert.doesNotMatch(shot, /Leave out/); same("my kid is scared of the dark", "how do i help him");
});

test("Pounds after the last cigarette, a loud neighbor, a late boss", () => {
  assert.match(last("i gained 20 pounds since i quit smoking", "i almost want to start again", "is it worth it"), /^Yes\.[^]*1-800-QUIT-NOW/); same("i gained 20 pounds", "is it worth it");
  assert.match(last("my neighbor plays loud music every night", "i have to be up at 5", "what can i do"), /^First once, kindly[^]*up at 5/); assert.match(last("my neighbors are so loud", "i cant sleep", "should i call the cops"), /^Not as the first step/); same("my neighbor is screaming help me", "should i call the police");
  assert.match(last("my boss texts me at 10 pm", "i always answer", "how do i get her to stop"), /^The quickest thing[^]*late at night[^]*\*\*She calls about everything/); assert.match(last("my manager calls me on weekends", "its every weekend", "do i have to answer"), /^That depends on the job[^]*Monday at 8:00/); same("my boss texts me a lot of memes", "what do i say");
});

test("Quitting college, interrupting, a house as a gift", () => {
  assert.match(last("my son wants to quit college", "we already paid for the year", "what should i tell him"), /begin with the money[^]*leave of absence[^]*money that's paid is paid/); assert.doesNotMatch(last("my daughter wants to drop out of college", "she hates it", "should i let her"), /money that's paid/);
  assert.match(last("i keep interrupting people", "my wife says i never let her finish", "how do i stop"), /With your wife:\*\* tell her/); same("i keep getting interrupted", "how do i stop it");
  assert.match(last("my grandma wants to give me her house", "she is 84", "is that a good idea"), /what she once paid[^]*five years[^]*sign nothing yet/); assert.match(last("my parents want to give me their house", "they live there", "should they do it"), /they once paid[^]*Why do they want/); same("my grandma wants to sell her car", "is that a good idea");
  assert.match(carriedAnswer("is that a good idea", ["my grandma wants to give me her house", "she is 84"]), /sign nothing yet/);
});
