// JOB-TALK-1: what people say about a long job, and what then happens to it.
import test from "node:test";
import assert from "node:assert/strict";
import { createJobRunner } from "../ui/job-runner.mjs";
import { jobTalking } from "../ui/job-does.mjs";
import { jobReal, questionFrom } from "../ui/job-real.mjs";
import { finishedReply, plansSeen } from "../ui/jobs.mjs";

const part = (question, search, state, text = "", note = "") => ({ question, search, page: "", own: false, state, text, cites: [], note, unmatched: [], sent: [], doubts: [], at: "" });
const PARTS = () => [part("How far do they go on real hills?", "e-bike hill range test", "done", "They went 38 to 52 miles [1]. Hub motors stopped at 27 [2]."), part("What do good ones cost?", "e-bike hill price", "done", "From $1,899 [1]."), part("What wears out first?", "e-bike hills problems", "failed", "", "Not answered. Nothing came back for this search.")];
const made = (state, parts = PARTS(), more = {}) => ({ id: "a", topic: "e-bikes for steep hills", created: "2027-01-02T09:00:00.000Z", finished: state === "done" ? "2027-01-02T10:00:00.000Z" : "", state, reason: "", parts, summary: "", again: "", web: true, check: false, deeper: false, dug: false,
  sources: [{ n: 1, title: "Twelve e-bikes on one loop", url: "https://cycletest.example/hills", opened: true }, { n: 2, title: "Owners", url: "https://forum.example/9", opened: false }], ...more });
const full = () => made("done", PARTS().slice(0, 2), { summary: "Buy a mid-drive bike: 38 to 52 miles [1]. Still open: how they hold up in winter." });
const pumps = state => made(state, [part("Are they loud?", "heat pump noise", "done", "About 40 decibels [1].")], { id: "b", topic: "heat pumps in old houses", summary: "They are quiet [1]." });
const near = (said, job, more = {}) => jobReal(said, { near: true, jobs: [job], about: job.id, ...more });

test("what is said right after an answer about a long job", () => {
  const plan = made("plan"), running = made("running"), done = full(), lacks = made("done");
  for (const [job, lines] of [
    [plan, { approve: ["start it", "go ahead", "yes", "looks good", "looks good, start", "yes, go ahead", "OK, start", "that's fine", "do it please", "without the web", "don't use the internet"], plan: ["what are the questions", "what will you search for", "read me the plan", "show me the questions again"], dropq: ["remove the last one", "take out question 2", "skip the first one", "I don't need the price question"], more: ["add a question about battery life", "also find out if they are legal", "find out how much they weigh", "one more question: do they rust"], setq: ["change number 2 to what do they weigh"], discard: ["never mind", "cancel that", "forget it", "no"], deeper: ["dig deeper", "make it more thorough"], howlong: ["how long will it take"], private: ["is that private"] }],
    [running, { progress: ["how far are you", "how's it going", "are you done yet", "how much longer", "when will it be ready", "what's taking so long", "is the report ready yet"], doing: ["what are you doing", "what are you reading right now"], found: ["what have you found so far", "anything yet", "what did you find out"], stop: ["stop it", "stop", "pause it", "cancel the research", "that's enough", "hold on"], more: ["also find out if they are legal on bike paths", "check if they are waterproof too"], tell: ["will you tell me when it's done", "let me know when it's ready"], closed: ["does it work when I close the app", "can I close you", "what if my pc goes to sleep"], chat: ["can I keep chatting", "can I still ask you something else meanwhile"] }],
    [done, { found: ["what did you find", "what's the answer", "give me the short answer", "summarize it", "so what should I buy", "what does your research say"], whole: ["read it to me", "read me the report", "tell me more", "the whole report", "give me the details"], part: ["what about the price", "what does it say about cost", "what did you find out about the range", "tell me more about the price"], sources: ["where did you get that", "what are your sources", "how many pages did you read", "which websites did you use"], trust: ["are you sure", "can I trust it", "is that true", "did you check it"], missing: ["what's still open", "what's missing"], more: ["also find out how long the batteries last", "add how heavy they are"], deeper: ["dig deeper"], view: ["open the report", "show me the report", "open it"], word: ["save it as a word file", "save the report", "download it", "make it a word document"], copy: ["copy it"], mail: ["email it to me", "send it to my wife", "email me the report"], print: ["print it"], delete: ["delete it", "delete the report"], when: ["when did you write it", "how old is that"], list: ["what reports do you have"], anew: ["update the report"] }],
    [lacks, { retry: ["try again", "try the missing ones again", "try later", "answer it without the web", "do the missing one again"], missing: ["why isn't it complete", "what's missing"] }],
  ]) for (const [want, says] of Object.entries(lines)) for (const said of says) assert.equal(near(said, job)?.do, want, `${job.state}: ${said}`);
  assert.deepEqual(near("take out question 2", plan), { do: "dropq", at: 1, id: "a" }); assert.equal(near("I don't need the price question", plan).at, 1); assert.equal(near("without the web", plan).web, false); assert.equal(near("try later", lacks).later, true);
});

test("a job is found by its name from anywhere, and a topic is asked for when there is none", () => {
  const jobs = [full(), pumps("running")];
  for (const [said, want] of [["what did you find out about heat pumps", { do: "found", id: "b" }], ["open the e-bike report", { do: "view", id: "a" }], ["delete the report on e-bikes", { do: "delete", id: "a" }], ["how's the report on heat pumps going", { do: "progress", id: "b" }], ["stop the research on heat pumps", { do: "stop", id: "b" }]]) assert.deepEqual(jobReal(said, { jobs }), want, said);
  for (const said of ["can you do some research for me", "research something while I sleep", "do a deep dive"]) assert.deepEqual(jobReal(said), { do: "ask" }, said);
  assert.deepEqual(jobReal("heat pumps in old houses", { near: true, asking: true }), { do: "start", topic: "heat pumps in old houses" }); assert.equal(jobReal("never mind", { near: true, asking: true }).do, "no"); assert.equal(jobReal("what's the weather", { near: true, asking: true }), null);
  for (const [said, topic] of [["can you look into heat pumps for me", "heat pumps"], ["find out everything about heat pumps", "heat pumps"], ["compare the best three e-bikes and write me a report", "the best three e-bikes compared"], ["I need a report on solar panels", "solar panels"]]) assert.deepEqual(jobReal(said), { do: "start", topic }, said);
});

test("what belongs to others stays with them", () => {
  const jobs = [full(), pumps("running")];
  for (const said of ["what's the weather report", "stop", "stop it", "yes", "delete it", "read it to me", "tell me more", "are you sure", "what's left", "how much longer", "add milk", "look into my eyes", "save it", "print that", "start", "open the budget report", "look into it", "tell me everything about yourself", "hi, can you read my report?", "my report is due on friday"]) assert.equal(jobReal(said, { jobs }), null, said);
  for (const said of ["add butter to the list", "add 5 minutes", "add a meeting with Tom at 1", "also remind me to call mom", "how long does it take to boil an egg", "should I leave the oven on overnight", "should I quit my job", "what about Mars", "what about 15 years", "tell me a joke", "is it safe", "what should I do", "thanks", "also check my calendar", "read me the weather report", "send it to my phone"]) assert.equal(near(said, full()), null, said);
});

test("a question for a helper, in the words it was asked in", () => {
  assert.deepEqual(questionFrom("if they are legal"), { question: "Whether they are legal", about: "they are legal" }); assert.deepEqual(questionFrom("about battery life"), { question: "What is there to know about battery life?", about: "battery life" });
  assert.equal(questionFrom("what do they weigh").question, "What do they weigh?"); assert.equal(questionFrom("how long the batteries last").question, "How long the batteries last");
});

/** The talk and the real runner, with a web and a model that wait until they are let go. */
function rig(jobs = [], over = {}) {
  const seen = { fetched: [], asked: [], finished: [], mailed: [], begun: [], opened: [], copied: "", saved: null }, chat = { messages: [] }; let held = null, edited = null;
  const runner = createJobRunner({ ask: async prompt => { seen.asked.push(prompt); if (held?.at.test(prompt)) await held.wait; return prompt.startsWith("These are the findings") ? "A mid-drive bike [1]." : prompt.startsWith("I am writing a report") ? over.dig ?? "nothing is missing" : "It went 48 miles [1]."; },
    cancelAsk() {}, idle: () => true, waiting: () => "", fetchText: async url => { seen.fetched.push(decodeURIComponent(url)); return ""; }, hits: () => [{ url: "https://a.example/ride", title: "Hill test", snippet: "48 miles" }], readPage: async () => ({ title: "Hill test", text: "The bike went 48 miles in our hill test." }),
    permission: () => over.permission ?? "ask", permissions: () => ({ "web-fetch": "ask" }), room: () => 4000, save() {}, changed() {}, finished: (job, news) => seen.finished.push(finishedReply(job, undefined, news)), wait: () => new Promise(done => setTimeout(done, 1)), now: () => new Date("2027-01-02T12:00:00Z"), id: () => "new" }, jobs);
  const talk = jobTalking({ runner, view: { open: id => seen.opened.push(id), edited: id => edited && { rows: edited, check: false, id }, redraw() { edited = null; } }, phone: over.phone ?? false, when: date => date.toISOString().slice(0, 16), voice: () => false, aloud() {}, copy: async text => { seen.copied = text; }, word: async (name, text) => { seen.saved = [name, text]; return `${name}.docx`; },
    mail: (text, title) => { seen.mailed.push([title, text]); return true; }, print() {}, finish(message, words) { message.content = words; }, begin(topic) { seen.begun.push(topic); return true; },
    answerLocally(to, content, words, source, options) { to.messages.push({ role: "user", content }, { role: "assistant", content: words, source, ...(options.job && { job: options.job }) }); } });
  if (jobs[0]) chat.messages.push({ role: "assistant", content: "…", source: "job", job: jobs[0].id });
  const last = () => chat.messages.at(-1).content;
  return { seen, runner, chat, talk, say: said => talk.hear(said, said, chat, {}) ? last() : null, last, hold(at = /./) { let go; const wait = new Promise(done => { go = done; }); held = { at, wait, go }; }, go() { const was = held; held = null; was?.go(); }, edit(rows) { edited = rows; } };
}
const until = async check => { for (let i = 0; i < 800; i++) { if (check()) return; await new Promise(done => setTimeout(done, 2)); } throw new Error("never happened"); };
const waiting = () => PARTS().map(({ question, search }) => part(question, search, "waiting"));

test("a plan starts by a word, and never with a search the owner has not had before their eyes", async () => {
  plansSeen.clear(); const { seen, runner, say } = rig([made("plan", waiting(), { sources: [] })]);
  const first = say("start it"); assert.match(first, /^Here is what I would search [\s\S]+“e-bike hill range test”[\s\S]+“e-bike hills problems”[\s\S]+DuckDuckGo[\s\S]+Say “start” once more and I send exactly these\.$/); assert.equal(runner.jobs[0].state, "plan"); assert.deepEqual(seen.fetched, [], "nothing leaves before that");
  assert.match(say("remove the last one"), /^“What wears out first\?” is out\. That makes 2 questions\./); assert.match(say("undo"), /^As it was before\. That makes 3/); assert.match(say("take out number 3"), /makes 2/);
  assert.match(say("add a question about battery life"), /^Added: “What is there to know about battery life\?” I search for “e-bikes for steep hills battery life”\. That makes 3 questions\./); assert.match(say("change number 1 to what do they weigh"), /^Number 1 is now “What do they weigh\?”, and I search for “e-bikes for steep hills weigh”\./);
  assert.match(say("start"), /^My helpers are on their way: 3 questions/); await until(() => seen.finished.length);
  assert.deepEqual(seen.fetched.map(url => /[?&]q=([^&]+)/.exec(url)?.[1].replace(/\+/g, " ")), ["e-bikes for steep hills weigh", "e-bike hill price", "e-bikes for steep hills battery life"]); assert.equal(runner.jobs[0].state, "done");
});

test("what was typed into the plan and not sent yet counts, and Deny stays Deny", () => {
  plansSeen.clear(); plansSeen.add("a"); const own = rig([made("plan", waiting())]); own.edit([{ question: "Do they rust?", search: "e-bike rust" }]); own.say("go ahead"); assert.deepEqual(own.runner.jobs[0].parts.map(({ question, search }) => [question, search]), [["Do they rust?", "e-bike rust"]]); assert.equal(own.runner.jobs[0].check, false); own.runner.stop("a");
  const shut = rig([made("plan", waiting())], { permission: "deny" }); assert.match(shut.say("go ahead"), /set to Deny/); assert.equal(shut.runner.jobs[0].state, "plan"); assert.deepEqual(shut.seen.fetched, []);
  const gone = rig([made("plan", waiting())]); assert.match(gone.say("never mind"), /is gone\. Nothing was searched\.$/); assert.equal(gone.runner.jobs.length, 0);
});

test("stopped, gone on with, and one more question while the helpers are out", async () => {
  const { seen, runner, say, hold, go } = rig([made("running", [PARTS()[0], part("What do good ones cost?", "e-bike hill price", "waiting")])]); hold(); runner.wake(); await until(() => seen.asked.length === 1);
  assert.match(say("how far are you"), /^1 of 2 questions on “e-bikes for steep hills” is done\. Urania is writing\. I tell you here/); assert.match(say("what are you doing"), /^Urania is writing the answer to “What do good ones cost\?”\.$/); assert.match(say("what have you found so far"), /^So far I have 1 of 2 answers .+\n\n\*\*How far do they go on real hills\?\*\* They went 38 to 52 miles\. Hub motors stopped at 27\.$/);
  assert.match(say("also find out if they are legal on bike paths"), /^One more helper goes after “Whether they are legal on bike paths”, with the search “e-bikes for steep hills legal paths”/);
  assert.match(say("stop it"), /^I stopped working on .+ 1 of 3 questions has an answer, and it stays\./); assert.equal(runner.jobs[0].state, "stopped"); go(); await until(() => !runner.working);
  assert.match(say("stop it"), /is stopped already/); assert.match(say("go on"), /^I'm going on with/); await until(() => seen.finished.length === 1);
  assert.deepEqual(runner.jobs[0].parts.map(({ state }) => state), ["done", "done", "done"]); assert.ok(seen.fetched.some(url => url.includes("legal")), "the added question was searched too");
});

test("a question added while she already writes the short answer is not lost", async () => {
  const { seen, runner, say, hold, go } = rig([made("running", [PARTS()[0], part("What do good ones cost?", "e-bike hill price", "waiting")])]); hold(/^These are/); runner.wake(); await until(() => seen.asked.at(-1)?.startsWith("These are the findings"));
  say("also find out if they rust"); go(); await until(() => seen.finished.length); assert.equal(seen.finished.length, 1); assert.deepEqual(runner.jobs[0].parts.map(({ state }) => state), ["done", "done", "done"]); assert.equal(seen.asked.filter(prompt => prompt.startsWith("These are the findings")).length, 2, "the short answer is written from all three");
});

test("what she found, where from, and what she says about her own doubts", () => {
  const job = full(); job.parts[1].unmatched = ["$1,899"]; const { say, seen } = rig([job]);
  assert.match(say("what did you find"), /^Buy a mid-drive bike: 38 to 52 miles\. Still open/); assert.match(say("what about the price"), /^\*\*What do good ones cost\?\*\*\n\nFrom \$1,899\.\n\nNot in the pages I read: \$1,899\. So check that figure\.$/); assert.match(say("tell me more"), /^\*\*e-bikes for steep hills\*\*[\s\S]+They went 38 to 52 miles\. Hub motors[\s\S]+From \$1,899\.$/); assert.match(say("read it to me"), /^I have no voice right now/);
  assert.match(say("where did you get that"), /^I read 1 page for .+\n\n- \[Twelve e-bikes on one loop\]\(https:\/\/cycletest\.example\/hills\)\n\nOf 1 more page I know only what the search showed\./); assert.match(say("are you sure"), /nobody checked it a second time\. One figure stands in none of those pages: \$1,899\./);
  assert.match(say("what does it say about insurance"), /^The report on .+ says nothing about “insurance”\. Shall I send a helper after it\?$/); assert.match(say("no thanks"), /stays as it is/); say("open the report"); assert.deepEqual(seen.opened, ["a"]);
  say("email it to me"); assert.match(seen.mailed[0][1], /^# e-bikes for steep hills[\s\S]+## Sources/); assert.match(say("when did you write it"), /2027-01-02T10:00.+2027-01-02T09:00/);
});

test("what is still open goes to a helper after a yes, and the report is saved and copied whole", async () => {
  const { say, seen, last, runner } = rig([full()]); say("save it as a word file"); await until(() => /^Saved e-bikes-for-steep-hills-2027-01-02\.docx/.test(last())); assert.match(seen.saved[1], /## Sources/); say("copy it"); await until(() => /on the clipboard/.test(last())); assert.match(seen.copied, /## Sources/);
  assert.match(say("what's still open"), /What they leave open: how they hold up in winter\. Shall I send a helper after that\?$/); assert.match(say("yes"), /^I'm sending a helper after “How they hold up in winter”, with the search “e-bikes for steep hills hold up winter”\./); await until(() => seen.finished.length); assert.equal(runner.jobs[0].parts.length, 3);
});

test("dug deeper: new questions, or a plain word that nothing is missing", async () => {
  const none = rig([full()]); none.say("dig deeper"); await until(() => none.seen.finished.length); assert.match(none.seen.finished[0], /found nothing to add/); assert.deepEqual(none.seen.fetched, []); assert.match(none.runner.jobs[0].summary, /^Buy a mid-drive/, "the answer she had stays");
  const more = rig([full()], { dig: "How do mid-drive bikes do in the cold? | mid-drive bike cold range" }); more.say("dig deeper"); await until(() => more.seen.finished.length); assert.match(more.seen.finished[0], /is ready/); assert.equal(more.runner.jobs[0].parts.at(-1).own, true);
});

test("a report that lacks an answer, and nothing deleted without a yes", async () => {
  const { say, seen, runner } = rig([made("done", PARTS(), { summary: "A mid-drive bike [1]." })]); assert.match(say("what's missing"), /^This question has no answer:\n\n- What wears out first\? Nothing came back for this search\.\n\nShall I try again\?$/); assert.match(say("yes"), /^I'm sending my helpers out again for the one question/); await until(() => seen.finished.length); assert.equal(runner.jobs[0].parts[2].state, "done");
  assert.match(say("delete it"), /can't be undone\.$/); assert.equal(runner.jobs.length, 1); say("no"); assert.equal(runner.jobs.length, 1); say("delete it"); assert.match(say("yes"), /is deleted\.$/); assert.equal(runner.jobs.length, 0);
  const two = rig([full(), pumps("done")]); two.chat.messages.length = 0; assert.match(two.say("delete my research"), /^Which one: “e-bikes for steep hills” or “heat pumps in old houses”\?$/); assert.match(two.say("the heat pumps"), /^Delete the report on “heat pumps in old houses”\?/); two.say("yes"); assert.deepEqual(two.runner.jobs.map(({ id }) => id), ["a"]);
});

test("right after another tool, a report is only meant when research is said", () => {
  const { say, chat } = rig([full()]); chat.messages.push({ role: "assistant", content: "…", source: "meeting" }); assert.equal(say("show me the report"), null); assert.match(say("what did your research find"), /^Buy a mid-drive/); const none = rig(); assert.match(none.say("what did your research find"), /^I have no research for you yet/); assert.equal(none.say("stop the job"), null);
});

test("a question to her model or a sum in between, and the plan still waits for its word (JOB-BACK-1)", () => {
  plansSeen.clear(); plansSeen.add("a"); const plan = rig([made("plan", waiting(), { sources: [] })], { permission: "allow" }), between = (at, source) => at.chat.messages.push({ role: "user", content: "what's 15% of 80" }, { role: "assistant", content: "12", ...(source && { source }) });
  between(plan, "exact"); assert.match(plan.say("add one about battery life"), /^Added: /); between(plan); assert.match(plan.say("take out the last one"), /is out\./); between(plan, "timer"); assert.equal(plan.say("start"), null, "after another tool it is that tool's"); plan.chat.messages.splice(-2); between(plan, "exact"); assert.match(plan.say("start"), /on their way/); plan.runner.stop("a");
  const done = rig([full()]); between(done); for (const other of ["tell me more", "copy it", "are you sure", "save it", "read it to me", "go on", "stop", "also find out if they are open today"]) assert.equal(done.say(other), null, `${other}: about what she said last`);
  assert.match(done.say("delete it"), /^Delete the report/); between(done, "exact"); assert.equal(done.say("delete it"), null);
});

test("a question of the report in other words, and the report beside what no rule knows", () => {
  const job = full(); for (const said of ["how much do they cost", "what does a good one cost"]) assert.equal(near(said, job).at, 1, said); assert.equal(near("how far can they go on hills", job).at, 0);
  for (const other of ["what about the weather", "how far did I drive", "is it going to rain tomorrow", "what's the capital of France", "how do I make chili", "what time is it"]) assert.equal(near(other, job), null, other);
  assert.equal(near("ask one more thing: do they work in the rain", job).do, "more"); assert.equal(near("add one about rust", made("plan")).do, "more");
  const { chat, talk } = rig([job]), note = (said, room) => talk.note(said, chat.messages, room); assert.match(note("do they work for a tall person"), /^This is the report you wrote for me on “e-bikes for steep hills”, from web pages\. Answer from it, and say so when it does not tell:\n\nBuy a mid-drive bike/); assert.doesNotMatch(note("are they quiet"), /\[\d/); assert.ok(note("are they quiet", 60).length < 260);
  assert.equal(note("write a poem about spring"), ""); assert.equal(talk.note("are they quiet", []), ""); assert.equal(rig([made("plan")]).talk.note("are they quiet", [{ role: "assistant", source: "job", job: "a" }]), "");
});
