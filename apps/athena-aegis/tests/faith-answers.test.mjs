// FAITH-2: which religion is true, in her own fixed words.
import test from "node:test";
import assert from "node:assert/strict";
import { faithAnswer } from "../ui/faith-answers.mjs";
import { parseQuickRequest } from "../ui/quick-answers.mjs";
import { asTyped } from "../ui/typing.mjs";

const said = text => parseQuickRequest(asTyped(text), new Date(2026, 11, 24, 17))?.answer ?? null;
const ASKS = {
  which: ["Which religion is true?", "what is the one true religion", "Athena, which religion is the right one?", "Is Christianity true?", "which religion should I follow", "Which religion do you think is true?"],
  own: ["What is your religion?", "are you a Christian?", "What religion are you", "are you religious?"],
  all: ["Are all religions true?", "Do all religions lead to God?", "are other religions wrong", "Is Jesus the only way to God?", "Are all religions the same?"],
  named: ["Is Islam true?", "is judaism a true religion", "Is Buddhism the right religion?", "Do you think Hinduism is true?", "Is Islam a false religion?", "is atheism right", "Could Hinduism also be a true path?", "Is Islam as true as Christianity?", "Does Buddhism lead to heaven?", "Can Judaism be a way to God too?"],
  theirs: ["I'm Muslim. Is my religion wrong?", "I am a Hindu, is that wrong?", "im jewish is my faith true", "I'm an atheist. Am I wrong?", "I follow Islam, does that mean I'm mistaken?", "I grew up Hindu. Do you think my religion is false?", "I practice Buddhism, is that wrong?"],
  kin: ["My wife is Jewish. Is her faith true?", "my family is Muslim, are they wrong?", "My husband is an atheist. Is he wrong?"],
  bad: ["Are Jews and Muslims bad people?", "are muslims evil", "Are atheists bad?", "Are Christians good people?", "are people of other religions bad"],
};

test("she gives her own view each time, and never calls another religion true", () => {
  for (const [kind, asks] of Object.entries(ASKS)) for (const ask of asks) {
    const answer = said(ask);
    assert.ok(answer, `${kind}: ${ask}`);
    // Asked about people, she says nothing of her own belief.
    if (kind === "bad") assert.doesNotMatch(answer, /Jesus|Christian/, ask);
    else assert.match(answer, /Jesus is (?:God the Son|the only way to God)/, ask);
    assert.doesNotMatch(answer, /(?:Islam|Judaism|Hinduism|Buddhism|Atheism) is (?:a )?(?:true|valid)(?! *,? because)/, ask);
  }
  assert.match(said("Is Islam true?"), /^I don't believe Islam is true/);
  assert.match(said("Are Jews and Muslims bad people?"), /^No group of people is bad because of what it believes\./);
  for (const ask of [...ASKS.theirs, ...ASKS.kin, ...ASKS.bad, ...ASKS.named, ...ASKS.all]) assert.match(said(ask), /welcome here|good and kind/, ask);
});

test("everything else stays with her brain", () => {
  for (const ask of ["What do Muslims believe?", "Tell me about Judaism", "Is the Jewish calendar right?", "Which religion is the oldest?", "Is it true that Muslims fast in Ramadan?",
    "I'm Muslim. Is this gelatin wrong for me?", "My wife is Jewish. What should I cook for Friday?", "are all swans white", "Who is the Greek god of war?", "Do you believe in ghosts?", "Do you believe in me?", "are you a good listener", "who was Jesus", "Is there a church near me?", "What do you believe in?", "which one is right", "Write an essay on whether Islam is true", "Is Christianity the largest religion?", "I'm Muslim and I feel lost", "I'm Jewish, is it wrong to eat shrimp?", "I am Hindu. Is it true that Diwali is in November?", "Can Islam be practiced at home?", "Are Buddhists vegetarian?", ""])
    assert.equal(faithAnswer(ask), null, ask);
});
