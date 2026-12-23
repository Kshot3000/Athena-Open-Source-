// SELECT-1: what is asked about text selected in another program, and what comes back.
import test from "node:test";
import assert from "node:assert/strict";
import { forPicked, newText, readAsk, tooLong, withPicked } from "../ui/selected.mjs";
import { decodeConversations, encodeConversations } from "../ui/conversation-store.mjs";

test("asking for a change, asking about it, and asking something else", () => {
  for (const said of ["make this friendlier", "Shorter", "shorter please", "fix the spelling", "Correct it", "Friendlier", "rewrite this for my boss", "translate to spanish", "in french", "more formal", "turn this into bullet points", "can you make this a bit nicer please?", "say this in simple words", "clean this up", "remove the last sentence from this", "less formal", "a bit warmer", "change you to we in this", "make this email shorter and friendlier", "Athena, could you please translate this into German?"]) assert.deepEqual(readAsk(said), { change: true }, said);
  for (const said of ["what does this mean", "Explain it", "summarize this", "tldr", "is this a scam", "what language is this", "does this sound rude", "what's wrong with this code", "any mistakes in this?", "continue"]) assert.deepEqual(readAsk(said), { change: false }, said);
  for (const said of ["write a friendly reply", "reply to this and say I can't come", "help me answer this"]) assert.deepEqual(readAsk(said), { change: false, reply: true }, said);
  for (const said of ["what's the weather", "what's 18% of 64", "is it going to rain", "what's on this weekend", "add milk to my shopping list", "make a shopping list", "write a poem about cats", "turn on dark mode", "translate good morning to spanish", "how do i use this computer", "remind me at 5 to call Sam", "who won the game", "", "put on some music"]) assert.equal(readAsk(said), null, said);
  // The buttons and the everyday words of the other languages.
  for (const [code, said] of [["de", "mach das freundlicher"], ["de", "übersetze das ins Englische"], ["es", "hazlo más corto"], ["es", "tradúcelo al inglés"], ["fr", "corrige ça"], ["fr", "en anglais"], ["it", "traduci in inglese"], ["pt", "deixe mais curto"]]) assert.deepEqual(readAsk(said, code), { change: true }, said);
  assert.equal(readAsk("wie wird das Wetter morgen", "de"), null);
});

test("her own abilities take the selected words for \"this\"", () => {
  assert.equal(withPicked("add this to my shopping list", "oat milk"), "add to my shopping list: \n- oat milk");
  assert.equal(withPicked("put these on my packing list", "• socks\n2. charger\n\n- a warm hat"), "add to my packing list: \n- socks\n- charger\n- a warm hat");
  assert.equal(withPicked("remind me about this tomorrow at 9", "Dentist bill due"), "remind me tomorrow at 9 about Dentist bill due");
  assert.equal(withPicked("remind me tomorrow at 9 about this", "Dentist bill due"), "remind me tomorrow at 9 about Dentist bill due");
  assert.equal(withPicked("look this up", "Fermat's last\n theorem"), "search the web for Fermat's last theorem");
  assert.equal(withPicked("remember this", "x ".repeat(200)), null, "a whole page is not a note"); assert.equal(withPicked("make this shorter", "oat milk"), null);
});

test("what her model is asked", () => {
  const change = forPicked("Shorter", "Dear Ann,\nplease come.", { change: true });
  assert.match(change, /<<<\nDear Ann,\nplease come\.\n>>>/); assert.match(change, /about half as long/); assert.match(change, /finished text only/);
  for (const code of ["for i in range(10)\n    print(i", "function add(a, b) {\n  return a + b", "const x = 1;", "if (a) {\n  b();\n}", "<b>hi</b>", "SELECT name FROM people WHERE id = 3"]) assert.match(forPicked("fix it", code, { change: true }), /mistakes in this code/, code);
  for (const prose of ["For the trip we need: socks", "If you come (please do), bring salad.", "Class starts at 9; be there.", "return my call when you can", "for the trip we need: socks;\nthe tent;", "if you come (please do), bring salad", "import duties are high (see below)"]) assert.match(forPicked("fix it", prose, { change: true }), /language teacher/, prose);
  assert.match(forPicked("make it rhyme", "a", { change: true }), /What to do with it: make it rhyme/); assert.match(forPicked("more formal", "a", { change: true }), /Make it more formal\./);
  assert.match(forPicked("write a friendly reply", "a", { reply: true }), /what I send back[\s\S]*get back to them/); assert.match(forPicked("reply that I can't come", "a", { reply: true }), /Say what I told you to say/); assert.match(forPicked("what does this mean?", "a"), /it is not a file\. My question about it: what does this mean\?/);
});

test("the bar's buttons mean the same in every language", async () => {
  for (const code of ["es", "fr", "de", "it", "pt"]) {
    const words = (await import(`../ui/lang/${code}.mjs`)).default;
    for (const [button, want] of [["Correct it", /strict language teacher/], ["Friendlier", /Make it friendlier/], ["Shorter", /about half as long/]]) assert.match(forPicked(words[button], "a", { change: true }), want, `${code} ${button}`);
  }
});

test("only the new text is left of her answer", () => {
  const before = "come here now";
  for (const [answer, want] of [
    ["Please come here.", "Please come here."],
    ["Here's a friendlier version:\n\nPlease come here.", "Please come here."],
    ["Sure! Here is the corrected text:\n\"Please come here.\"", "Please come here."],
    ["Please come here.\n\nLet me know if you'd like it shorter.", "Please come here."],
    ["```\nPlease come here.\n```", "Please come here."],
    ["<<<\nPlease come here.\n>>>", "Please come here."],
    ["**Please** come here.", "Please come here."],
    ["Dear Ann,\n\nplease come here.\n\nSam", "Dear Ann,\n\nplease come here.\n\nSam"],
    ["He said “yes” and “no”.", "He said “yes” and “no”."],
    ["Things to bring:\n- a hat", "Things to bring:\n- a hat"],
  ]) assert.equal(newText(answer, before), want, answer);
  // A reply gets no name that nobody gave her.
  const mail = "Hi Dana, will you come? Ruth";
  for (const [answer, want] of [["Hi Ruth,\n\nyes!\n\nSincerely,\nAlex", "Hi Ruth,\n\nyes!\n\nSincerely,"], ["Hi Ruth, yes!\n\nDana", "Hi Ruth, yes!\n\nDana"], ["Hi Ruth, yes!\nThanks,\n[Your name]", "Hi Ruth, yes!\nThanks,"], ["Hi Ruth,\nI will come.", "Hi Ruth,\nI will come."]]) assert.equal(newText(answer, mail, true), want, answer);
  assert.equal(newText("Please come.\nAlex", "come\nalex"), "Please come.\nAlex");
  // What was in the text stays in it.
  assert.equal(newText("\"To be or not to be\"", "\"to be or not to bee\""), "\"To be or not to be\""); assert.equal(newText("Here is the list:\n\n- eggs", "here is the list:\n\n- egs"), "Here is the list:\n\n- eggs");
  assert.equal(newText("I am late.\n\nLet me know if that is fine.", "im late\n\nlet me know if that is fine."), "I am late.\n\nLet me know if that is fine.");
});

test("what fits into one turn", () => {
  assert.equal(tooLong("a".repeat(6000), true), false); assert.equal(tooLong("a".repeat(6001), true), true); assert.equal(tooLong("a".repeat(7900), false), false); assert.equal(tooLong("a".repeat(8001), false), true);
  // Chinese takes three bytes a letter, and a message to her model is counted in bytes.
  assert.equal(tooLong("文".repeat(4000), true), true); assert.equal(tooLong("文".repeat(3600), true), false);
});

test("a kept chat remembers the text", () => {
  const thread = { id: "a", title: "Mail", messages: [{ role: "user", content: "shorter", mode: "athena", ts: new Date(), about: { text: "come here now", change: true, secret: 1 } }, { role: "assistant", content: "Come.", mode: "athena", ts: new Date(), plain: true }] };
  const [back] = decodeConversations(encodeConversations([thread]).json).threads;
  assert.deepEqual(back.messages[0].about, { text: "come here now", change: true }); assert.equal(back.messages[1].plain, true);
});
