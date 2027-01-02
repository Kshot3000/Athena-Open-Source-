// JOB-TALK-1 browser proof: a long job from "can you do some research for me" to
// its report, asked about and steered in the chat, in the real app. The web is
// invented; a stand-in for her model writes the report and answers every other
// question with one fixed word, so a sentence that is lost is seen at once.
// Usage: NODE_PATH=$(npm root -g) node tests/job-real-browser.mjs [folder]
// ONLY=desktop,phone does one of them. SHOW=1 prints what was said.
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const wrong = [], wanted = name => !process.env.ONLY || process.env.ONLY.split(",").includes(name);
const result = (url, title, text) => `<div class="result"><a class="result__a" href="//duckduckgo.com/l/?uddg=${encodeURIComponent(url)}">${title}</a><a class="result__snippet">${text}</a></div>`;

async function talks(name, options) {
  let hold = null; const web = [], saved = [], rest = ms => new Promise(done => setTimeout(done, ms));
  const app = await launch(process.argv[2] ?? "/tmp/job-real", {
    async answer(text) {
      while (hold?.test(text)) await rest(40);
      if (text.startsWith("I want a report")) return "How far do they go on real hills? | e-bike hill range test\nWhat do good ones cost? | e-bike hill climbing price\nAre they legal on bike paths? | e-bike path rules";
      if (text.startsWith("These are the findings")) return "For steep hills, buy a mid-drive bike: they went 38 to 52 miles [1]. Expect to pay from $1,899 [2]. Still open: how they hold up after a second winter.";
      if (text.startsWith("You check")) return "all supported";
      if (text.startsWith("This is one part")) return text.includes("Question: How far") ? "Mid-drive bikes went **38 to 52 miles** on one charge [1]. Hub motors stopped at 27 miles [2]." : text.includes("Question: What do good") ? "Good hill climbers start near $1,899 [2]." : "A charged battery lost a fifth of its range in the cold [1].";
      return "MODEL.";
    },
    native(command, args) {
      if (command === "tool_web_fetch") { web.push(args.url); return { text: `<html><body>${result("https://cycletest.example/hills", "Twelve e-bikes on one steep loop", "Mid-drive bikes went 38 to 52 miles")}${result("https://rideforum.example/t/9", "Long-term owners on hills", "From $1,899")}</body></html>` }; }
      if (command === "tool_read_page") { web.push(args.url); return { title: args.url.includes("cycletest") ? "Twelve e-bikes on one steep loop" : "Long-term owners on hills", url: args.url, withheld: 0, text: "Mid-drive bikes went 38 to 52 miles on a loop with 600 meters of climbing.\nHub motors stopped at 27 miles.\nGood ones cost $1,899." }; }
      if (command === "save_made_file") { saved.push(args.name); return args.name; }
      throw new Error("Not in this stand-in");
    } });
  const { page, say, lastReply, errors, shot, context } = await app.open(options), jobs = () => page.evaluate(() => JSON.parse(localStorage.getItem("athena.jobs.v1") ?? '{"jobs":[]}').jobs);
  /** Says it. `open`: whether the page of long jobs may lie open then. */
  const ask = async (words, want, open = false) => {
    await page.evaluate(() => { for (const each of document.querySelectorAll("dialog[open]")) each.close(); }); const before = await page.locator("#messages .message").count(); await say(words);
    await page.waitForFunction(([before, source, flags]) => { const all = [...document.querySelectorAll("#messages .message")]; return all.length >= before + 2 && new RegExp(source, flags).test(all.at(-1).querySelector(".message-content")?.textContent.replace(/\s+/g, " ") ?? ""); }, [before, want.source, want.flags], { timeout: 5_000 }).catch(() => {});
    const reply = (await lastReply()).replace(/\s+/g, " "), seen = await page.isVisible("#jobs[open]"); if (process.env.SHOW) console.log(`> ${words}\n  ${reply.slice(0, 330)}${seen ? "   [page]" : ""}`);
    if (!want.test(reply)) wrong.push(`${name}, ${words} => ${reply.slice(0, 220)}`); if (seen !== open) wrong.push(`${name}, ${words}: the page is ${seen ? "open" : "closed"}`);
  };
  const button = () => page.locator("#messages .message").last().locator("button.message-action", { hasText: /^Open/ }).textContent().catch(() => "");

  await ask("can you do some research for me", /^Gladly\. What should I look into\?/); await ask("e-bikes for steep hills", /^I'm drawing up a plan for e-bikes for steep hills.+press Start or say “start”/, true);
  await page.waitForSelector(".jobs-plan li:nth-child(3)"); assert.deepEqual(web, [], "nothing is searched for a plan");
  // The owner changes one on the page, and goes on in the chat: both count.
  await page.fill(".jobs-plan li:nth-child(2) .jobs-search input", "e-bike hill climbing price list");
  await ask("take out the legal one", /^“Are they legal on bike paths\?” is out\. That makes 2 questions/); await ask("add a question about winter range", /^Added: “What is there to know about winter range\?” I search for “e-bikes for steep hills winter range”\. That makes 3 questions/);
  await ask("what are the questions", /e-bike hill range test.+e-bike hill climbing price list.+winter range.+DuckDuckGo/); assert.equal(await button(), "Open Long jobs"); await shot(`${name}-1-plan`); assert.deepEqual(web, []);
  hold = /Question: What do good/; await ask("looks good, start", /^My helpers are on their way: 3 questions/);
  await page.waitForFunction(() => JSON.parse(localStorage.getItem("athena.jobs.v1")).jobs[0].parts[0].state === "done", null, { timeout: 12_000 });
  assert.match(decodeURIComponent(web[0]), /e-bike hill range test|e-bike\+hill\+range\+test/);
  await ask("how far are you", /^1 of 3 questions on “e-bikes for steep hills” is done\./); await ask("what have you found so far", /^So far I have 1 of 3 answers.+38 to 52 miles/); await shot(`${name}-2-working`);
  await ask("stop it", /^I stopped working on .+ 1 of 3 questions has an answer, and it stays/); assert.equal((await jobs())[0].state, "stopped"); hold = null;
  await ask("go on", /^I'm going on with “e-bikes for steep hills”/); await page.waitForFunction(() => /^Your report on e-bikes for steep hills is ready/.test([...document.querySelectorAll("#messages .message-content")].at(-1).textContent), null, { timeout: 20_000 }); assert.equal(await button(), "Open the report");
  await ask("what did you find", /^For steep hills, buy a mid-drive bike: they went 38 to 52 miles\./); await ask("what about the price", /^What do good ones cost\? ?Good hill climbers start near \$1,899\./); await ask("where did you get that", /^I read 2 pages for .+Twelve e-bikes on one steep loop.+Long-term owners/); await shot(`${name}-3-sources`); await ask("are you sure", /Themis checked each answer/);
  await ask("tell me more", /How far do they go on real hills\?.+What do good ones cost\?.+winter range\?/); await shot(`${name}-4-report`); await ask("save it as a word file", /^Saved e-bikes-for-steep-hills-.+\.docx/); assert.equal(saved.length, 1);
  await ask("what's still open", /how they hold up after a second winter\. Shall I send a helper after that\?/); await ask("no", /stays as it is/); await ask("show me the report", /is open\.$/, true);
  // Another day: the report is still what was spoken of, and another talk in between doesn't lose its name.
  await page.reload(); await page.waitForTimeout(1200); await page.evaluate(() => import(new URL("quick-answers.mjs", location.href).href).then(() => {}));
  await ask("which shoes go with a blue suit", /MODEL/); await ask("yes", /^(?!Saved|Delete|Your report).+/); await ask("what did you find out about e-bikes", /^For steep hills, buy a mid-drive bike/); await ask("delete it", /^Delete the report on .+can't be undone\.$/); assert.equal((await jobs()).length, 1); await ask("yes", /is deleted\.$/); assert.equal((await jobs()).length, 0);
  assert.equal(await page.evaluate(() => document.body.scrollWidth <= innerWidth), true); assert.deepEqual(errors, []); await context.close(); await app.close();
}
await Promise.all([wanted("desktop") && talks("desktop", DESKTOP), wanted("phone") && talks("phone", PHONE)]); assert.deepEqual(wrong, []); console.log("Talk about long jobs: passes");
