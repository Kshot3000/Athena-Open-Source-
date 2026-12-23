// LONG-STORY-1 browser proof: a long story is asked for part by part and stands
// in the chat as one answer that only ever grows. Stopped, what is written stays.
// Usage: NODE_PATH=$(npm root -g) node tests/long-story-browser.mjs [folder]
// A stand-in writes the parts; what the real model makes of the asks is in docs/MODEL_POLICY.md.
import assert from "node:assert/strict";
import { launch } from "./view-harness.mjs";

const ASK = "write a very long story of about 1500 words about a lighthouse keeper";
/** Three paragraphs of a hundred words, each word its own, so that a part said twice would show. */
const part = n => [1, 2, 3].map(p => Array.from({ length: 100 }, (_, i) => `p${n}x${p}w${i}`).join(" ") + ".").join("\n\n");
const app = await launch(process.argv[2] ?? "/tmp/long-story");
const init = () => {
  const core = globalThis.__TAURI__.core, invoke = core.invoke, rig = globalThis.rig = { replies: [], asked: [], seen: [], shrank: 0, pace: 12 };
  const wait = ms => new Promise(done => setTimeout(done, ms));
  core.invoke = async (command, args) => {
    if (command === "cancel_generation") { rig.cancelled = true; return null; }
    if (command !== "qwen_chat_stream") return invoke(command, args);
    const reply = rig.replies.shift(); rig.asked.push(JSON.parse(JSON.stringify(args.request))); rig.cancelled = false;
    // The gate holds back the newest letters, as the app's does.
    for (let at = 0, sent = 0; at < reply.content.length; at += rig.pace * 8) {
      await wait(8); if (rig.cancelled) throw "Generation cancelled";
      const free = reply.content.lastIndexOf(" ", at - 96) + 1; if (free > sent) { args.onEvent.onmessage({ kind: "delta", text: reply.content.slice(sent, free) }); sent = free; }
    }
    return { stats: { output_tokens: 400, tokens_per_second: 80, prompt_tokens: 300, cached_tokens: 1200, prompt_per_second: 900, context_tokens: 16384 }, ...reply };
  };
  // What stands in her answer while she writes, in every frame: it may only grow.
  const look = () => { const text = document.querySelector("#chat-progress-content")?.textContent ?? ""; if (text) { const last = rig.seen.at(-1) ?? ""; if (text.length < last.length) rig.shrank++; if (text !== last) rig.seen.push(text); } requestAnimationFrame(look); };
  addEventListener("DOMContentLoaded", look);
};
try {
  const { page, errors, shot, say, context } = await app.open({ viewport: { width: 1396, height: 889 }, reducedMotion: "reduce" }, { init, status: { context_tokens: 16384 } });
  const rig = () => page.evaluate(() => rig), done = () => page.waitForFunction(() => !document.querySelector(".message-pending") && document.querySelector("#messages .message:last-child .message-actions"));
  const answer = () => page.evaluate(() => [...document.querySelectorAll("#messages .message:not(.message-user)")].at(-1).querySelector(".message-content").innerText);
  const fresh = replies => page.evaluate(replies => Object.assign(rig, { replies, asked: [], seen: [], shrank: 0 }), replies);

  // Five parts of 300 words: the beginning, three that carry on, and the end.
  await fresh([1, 2, 3, 4, 5].map(n => ({ content: part(n) }))); await say(ASK);
  await page.waitForFunction(() => rig.asked.length === 3); await page.waitForTimeout(120); await shot("1-writing"); await done(); await shot("2-told");
  const one = await rig(), told = await answer();
  assert.equal(one.asked.length, 5, "one ask for each part");
  assert.match(one.asked[0].messages.at(-1).content, /^write a very long story[^\n]*\n\n\(A story is a long text.*Write only its first three paragraphs now/s);
  for (const [i, request] of one.asked.slice(1).entries()) {
    const [story, note] = request.messages.slice(-2);
    assert.deepEqual(request.messages.slice(0, -2), one.asked[0].messages, "what she read before stays in front, word for word");
    assert.equal(story.role, "assistant"); assert.equal(story.content, [1, 2, 3, 4, 5].slice(0, i + 1).map(part).join("\n\n"), "the story so far");
    assert.match(note.content, i < 3 ? /^Write the next three paragraphs of the story now/ : /^Write the last three paragraphs of the story now, about 200 words in all/);
    // Asked the same way as the beginning, and with nothing to think over.
    assert.equal(request.reasoning, "off"); for (const key of ["tools", "web_tools", "views", "open_tools", "language"]) assert.deepEqual(request[key], one.asked[0][key], key);
  }
  // One answer: every word once and in order, with room between the parts.
  assert.equal(told.replace(/\s+/g, " ").trim(), [1, 2, 3, 4, 5].map(part).join(" ").replace(/\s+/g, " "));
  assert.equal(await page.locator("#messages .message:not(.message-user)").count(), 1); assert.equal(await page.locator("#messages .message:last-child .message-content p").count(), 15);
  assert.equal(one.shrank, 0, "what stood there never went away while she wrote"); assert.ok(one.seen.length > 20, "it grew as she wrote");
  assert.equal(await page.locator("#messages .message-action", { hasText: "Go on" }).count(), 0, "it has its end, so nothing asks to go on");
  // All its tokens are counted as one answer's.
  assert.match(await page.locator("#messages .message:last-child .reply-speed").innerText(), /80\.0 tok\/s · 2,000 tokens/);

  // What she puts around a part does not get into the story. Neither does a part that she tells again before she
  // goes on (seen on her real model): it is never on the screen twice, not even while she writes.
  await page.click("#new-chat").catch(() => {}); await fresh([{ content: part(1) }, { content: `**Part 2: The Storm**\n\n${part(2)}\n\nThe End` }, { content: `Here is the next part of the story:\n\n${part(3)}` }, { content: `${part(3)}\n\n${part(4)}` }, { content: `${part(5)}\n\n**The End**` }]);
  await say("Write a very long story about a girl who finds a door in the forest. About 1500 words."); await page.waitForFunction(() => rig.asked.length === 5); await done();
  assert.equal((await answer()).replace(/\s+/g, " ").trim(), [1, 2, 3, 4, 5].map(part).join(" ").replace(/\s+/g, " "));
  const two = await rig(); assert.equal(two.shrank, 0, "nothing that stood there went away"); assert.ok(two.seen.every(text => text.split("p3x1w5 ").length <= 2 && text.split("p3x3w90 ").length <= 2), "the third part never stood there twice"); assert.ok(two.seen.some(text => /p4x1w50 /.test(text) && !/p4x3w99/.test(text)), "and the fourth came as she wrote it");
  // A tool in the middle of a story: that part is asked for again without her tools, and the story goes on.
  await page.click("#new-chat").catch(() => {}); await fresh([{ content: part(1) }, { content: "", tool_call: { id: "call-1", name: "wikipedia", arguments: "{\"title\":\"Pirate\"}" } }, ...[2, 3, 4, 5].map(n => ({ content: part(n) }))]);
  await say("can you tell me a really long story about pirates, about 1500 words"); await page.waitForFunction(() => rig.asked.length === 6); await done();
  assert.equal((await answer()).replace(/\s+/g, " ").trim(), [1, 2, 3, 4, 5].map(part).join(" ").replace(/\s+/g, " ")); assert.deepEqual((await rig()).asked[2].messages, (await rig()).asked[1].messages, "the same part, asked for once more");
  await fresh([{ content: part(1) }]); await say("tell me a bedtime story about a dragon"); await done(); assert.equal((await rig()).asked.length, 1); assert.match((await rig()).asked[0].messages.at(-1).content, /write all of it, about 300 words/);

  // Stopped in the third part: the two before it and what she had of the third stay, and "Go on" is there.
  await fresh([1, 2, 3, 4, 5].map(n => ({ content: part(n) }))); await page.evaluate(() => { rig.pace = 2; }); await say("write a very long story of about 1500 words about a fox");
  await page.waitForFunction(() => rig.asked.length === 3 && /p3x1w20/.test(document.querySelector("#chat-progress-content")?.textContent ?? "")); await page.click("#cancel-chat"); await done();
  const kept = await answer(), three = await rig();
  assert.equal(three.asked.length, 3, "nothing is asked after Stop"); assert.ok(kept.replace(/\s+/g, " ").startsWith([1, 2].map(part).join(" ").replace(/\s+/g, " ") + " p3x1w0 "), "the parts she had written"); assert.doesNotMatch(kept, /p3x3w99|p4x/);
  assert.equal(await page.locator("#messages .message:last-child .message-action", { hasText: "Go on" }).count(), 1); assert.match(await page.locator("#messages .message:last-child .reply-stats").first().innerText(), /You stopped her here\./); await shot("3-stopped");

  assert.deepEqual(errors, []); await context.close();
  console.log(`A long story came in five asks as one answer that only grew (${one.seen.length} pictures of it), and a stopped one kept its parts.`);
} finally { await app.close(); }
