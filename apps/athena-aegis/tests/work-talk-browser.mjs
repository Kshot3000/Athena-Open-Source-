// PULSE-TALK-1, SCAN-TALK-1, JOB-BACK-1 browser proof: Last 30 days, the scanner and a long job with other talk in between.
// Usage: NODE_PATH=$(npm root -g) node tests/work-talk-browser.mjs [folder]   (ONLY=pc or ONLY=phone)
// The web never answers here, so a job that was sent stays at work. More about long jobs: tests/job-real-browser.mjs, tests/jobs-browser.mjs.
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const today = new Date().toISOString().slice(0, 10), back = days => new Date(Date.parse(`${today}T00:00:00Z`) - days * 864e5).toISOString().slice(0, 10), FOUND = ["wins over doctors in a new trial", "causes hair loss, patients say", "price cut to $199 a month"];
const feed = source => ({ source, withheld: 0, from: back(29), to: today, items: FOUND.slice(0, { hackernews: 2, lemmy: 3 }[source] ?? 0).map((words, i) => ({ id: source + i, title: `Ozempic ${words}`, url: `https://${source}.example/${i}`, date: back(i * 5), text: `People discuss how Ozempic ${words}.`, engagement: { points: 300 - i * 40, comments: 120 - i * 10 } })) });
const part = own => ({ question: "", search: "", page: "", state: "done", text: "", cites: [], note: "", unmatched: [], sent: [], doubts: [], at: "", ...own });
const JOB = { id: "j1", topic: "e-bikes for steep hills", created: "2027-01-01T20:00:00.000Z", finished: "2027-01-02T02:00:00.000Z", state: "done", reason: "", web: true, check: true, summary: "For steep hills, buy a mid-drive bike: they went 38 to 52 miles on a hard loop [1]. Expect to pay from $1,899 [2].",
  parts: [part({ question: "How far do they go on real hills?", search: "e-bike hill range test", text: "Mid-drive bikes went **38 to 52 miles** on one charge [1].\n\n- Cold weather cut every result by about a fifth [1].", cites: [1] }), part({ question: "What do good ones cost?", search: "e-bike hill climbing price", text: "Good hill climbers start near $1,899 [2]. Replacement batteries run $550 to $800 [2].", cites: [2] }), part({ question: "Are they legal on bike paths?", search: "e-bike path rules", state: "failed", note: "The search service refused." })],
  sources: [{ n: 1, title: "Twelve e-bikes on one steep loop", url: "https://www.cycletest.example/hills", opened: true }, { n: 2, title: "E-bike prices this winter", url: "https://prices.example/ebikes", opened: true }] };
const sent = [], asked = [];
const app = await launch(process.argv[2] ?? "/tmp/work-talk", { answer: prompt => { asked.push(String(prompt)); return "It depends on your hills."; }, native: (command, args) => { if (command === "research_feed") return feed(args.source); if (/web_fetch|read_page|web_search/.test(command)) { sent.push(JSON.stringify(args)); return new Promise(() => {}); } throw new Error(`Not in this stand-in: ${command}`); }, args: ["--disable-3d-apis"] });
async function talk(size, options) {
  const { page, shot, errors } = await app.open({ ...options, timezoneId: "America/Chicago", reducedMotion: "reduce" }, { storage: { "athena.jobs.v1": JSON.stringify({ v: 1, jobs: [JOB] }) } });
  const say = async (text, answer) => {
    const before = await page.$$eval("#messages .message", all => all.length);
    await page.evaluate(text => { const field = document.getElementById("prompt"); field.value = text; field.dispatchEvent(new Event("input", { bubbles: true })); field.form.requestSubmit(); }, text);
    await page.waitForFunction(([n, source]) => { const all = [...document.querySelectorAll("#messages .message")]; return all.length > n + 1 && new RegExp(source, "s").test(all.at(-1).innerText); }, [before, answer.source], { timeout: 20000 }).catch(async () => assert.match(await page.evaluate(() => [...document.querySelectorAll("#messages .message")].at(-1)?.innerText ?? ""), answer, `${size}: ${text}`));
  };
  const shut = () => page.evaluate(() => { for (const open of document.querySelectorAll("dialog[open]")) open.close(); }), fresh = async () => { await shut(); await page.evaluate(() => document.getElementById("new-chat").click()); }, see = async name => { await page.waitForTimeout(500); await shot(`${size}-${name}`); };

  // ── A report from yesterday, with a question to her model in between ──
  await say("what did you find out about e-bikes", /mid-drive bike/); await say("how much do they cost", /\$1,899/); await say("are they legal on bike paths", /has no answer/); await say("do they work for a tall person", /It depends on your hills/);
  assert.match(asked.at(-1), /This is the report you wrote for me/, `${size}: her model has the report before it`); await say("delete it", /Delete the report on .e-bikes/); await say("no", /stays as it is/); await see("report-in-chat"); assert.deepEqual(sent, [], `${size}: nothing was searched`); asked.length = 0; await fresh();
  // ── A plan, with a sum in between ──
  await say("do some research for me", /What should I look into/); await say("the best dog breeds for a small apartment", /plan for the best dog breeds/); await page.waitForSelector("#jobs[open]"); await say("what will you look up", /I search for/); await say("add one about barking", /Added/); await say("what's 15% of 80", /12/); assert.deepEqual(sent, [], `${size}: talk about a plan sends nothing`); await see("plan");
  await say("start", /on their way/); await page.waitForTimeout(600); assert.ok(sent.length > 0 && sent.every(one => /dog/i.test(one)), `${size}: only the searches of the plan went out`); await say("stop it", /I stopped working/); sent.length = 0; await fresh();
  // ── The last 30 days ──
  await say("what are people saying about ozempic in the last 30 days", /strongest first/); await say("what's the biggest one", /wins over doctors/); await say("next", /hair loss/); await say("the one about the price", /\$199/); await say("is that true", /nobody checked/); await say("only hacker news", /on Hacker News/); await see("month"); await say("do people like it", /can't say how people feel/); await say("what about reddit", /don't look on Reddit/); await fresh();
  // ── The scanner ──
  await say("scan my letters", /Here is the scanner/); await page.waitForSelector("#scan[open]"); await say("how do i do this", /Lay the paper flat/); await say("it has 5 pages", /one PDF/); await say("can you read handwriting", /often not at all/); await say("how do i send it to my wife", /don't send papers by myself/); await see("scan"); await say("what's 15% of 80", /12/);
  assert.deepEqual(errors.filter(one => !/WebGL/.test(one)), [], `${size}: no errors`); await page.context().close();
}
try { for (const [size, options] of [["pc", DESKTOP], ["phone", PHONE]]) if (!process.env.ONLY || process.env.ONLY === size) await talk(size, options); assert.deepEqual(asked.filter(one => !/plan|report|question|^Below are public posts/i.test(one)), [], "her model wrote only the plans and the summary of the month"); } finally { await app.close(); }
console.log("work-talk proof passed"); process.exit(0);
