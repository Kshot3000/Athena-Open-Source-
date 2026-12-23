import assert from "node:assert/strict";
import test from "node:test";
import { controlLine, decodeSites, encodeSites, judgeStep, parseSiteRequest, parseStep, siteAddress, siteOf, stepPrompt, taskProblem } from "../ui/site-rules.mjs";
import { createSiteRunner, siteReply } from "../ui/site-runner.mjs";

test("a request names a site and something to do there", () => {
  for (const [said, task, sites] of [
    ["Book a table for two on opentable.com", "Book a table for two on opentable.com", ["https://opentable.com/"]],
    ["compare prices for a cast iron pan on panhouse.example and www.ironworks.example", undefined, ["https://panhouse.example/", "https://www.ironworks.example/"]],
    ["Can you compare prices for noise cancelling headphones?", "Can you compare prices for noise cancelling headphones", []],
    ["use https://trains.example.co.uk/times to find the last train home", undefined, ["https://trains.example.co.uk/times"]],
    ["open panhouse.example", "", ["https://panhouse.example/"]], ["/site renew my library card at library.org", undefined, ["https://library.org/"]],
  ]) { const got = parseSiteRequest(said); assert.equal(got?.action, "start", said); assert.deepEqual(got.sites, sites, said); if (task !== undefined) assert.equal(got.task, task); }
  for (const said of ["What is example.com?", "email kim@example.com to book a table", "book a table", "compare apples and pears", "I use node.js at work", "find the file report.co in my folder", "open https://example.com and tell me what it says", ""]) assert.equal(parseSiteRequest(said), null, said);
  assert.deepEqual(["https://shop.example.co.uk/a", "https://www.example.com", "nope"].map(siteOf), ["example.co.uk", "example.com", ""]);
  for (const bad of ["ftp://a.com", "https://127.0.0.1/", "https://a:b@c.com", "localhost", "https://a.com:81/", "two words", "javascript:alert(1)"]) assert.equal(siteAddress(bad), "", bad);
  assert.match(taskProblem({ task: "log in", details: "password: hunter2222", sites: ["https://a.com/"] }), /Aegis/);
});

const button = (label, more = {}) => ({ id: 1, kind: "button", label, sends: false, opens: false, ...more });
const allowed = new Set(["shop.example"]), form = { method: "post", action: "https://shop.example/order", search: false };
const judge = (step, control, text = "", more = {}) => judgeStep({ step, control, text }, { allowed, said: "Table for two, call 555 010 7788", ...more }).decision;
test("anything that sends, buys or is unclear waits for a yes", () => {
  for (const label of ["Buy now", "Place order", "Add to cart", "Send", "Confirm booking", "Continue", "Accept all", "Delete", "Weiter", "OK", "Subscribe", "Next step"]) assert.equal(judge("press", button(label)), "ask", label);
  for (const label of ["Search", "Show more", "Next page", "Close", "7:30 PM", "Reject all cookies", "Check availability"]) assert.equal(judge("press", button(label)), "go", label);
  // The same harmless word on a button that posts a form is not harmless.
  assert.equal(judge("press", button("Next", { sends: true, form })), "ask");
  assert.equal(judge("press", button("Go", { sends: true, form: { ...form, method: "get" } }), "", { typed: true }), "ask");
  assert.equal(judge("press", button("Search", { sends: true, form: { ...form, method: "get", search: true } }), "", { typed: true }), "go");
  assert.equal(judge("press", button("Search", { sends: true, form: { method: "get", action: "https://evil.example/", search: true } })), "ask");
  assert.equal(judge("press", button("Buy this", { opens: true })), "ask");
  assert.equal(judge("press", { kind: "tick", label: "I agree to the terms" }), "ask");
  assert.equal(judge("press", { kind: "tick", label: "Window seat" }), "go");
  assert.equal(judge("enter", { kind: "field", label: "Name", form }), "ask");
});
test("links stay on the site, and private fields are never hers", () => {
  const link = (label, to) => ({ id: 1, kind: "link", label, to });
  assert.equal(judge("press", link("Pans", "https://www.shop.example/pans")), "go");
  assert.equal(judge("press", link("Partner", "https://else.example/")), "ask");
  assert.equal(judge("press", link("Sign out", "https://shop.example/out")), "ask");
  assert.equal(judge("type", { kind: "field", label: "Password", secret: true }, "x"), "hand");
  assert.equal(judge("type", { kind: "field", label: "Notes" }, "sk-" + "a1B2".repeat(12)), "hand");
  assert.equal(judge("type", { kind: "field", label: "Phone" }, "(555) 010-7788"), "go", "the owner gave this number");
  assert.equal(judge("type", { kind: "field", label: "Phone" }, "555 999 1234"), "ask");
  assert.equal(judge("type", { kind: "field", label: "Email" }, "a@b.example"), "ask");
});

test("one step is read from her reply, and only for controls that exist", () => {
  const controls = [{ id: 1, kind: "link", label: "Pans" }, { id: 2, kind: "field", label: "Search" }, { id: 3, kind: "choice", label: "Size", options: ["S"] }];
  const read = reply => { const { step, control, text } = parseStep(reply, controls); return [step, control?.id, text]; };
  assert.deepEqual(read("press 1"), ["press", 1, ""]);
  assert.deepEqual(read("Step: type [2] \"cast iron pan\""), ["type", 2, "cast iron pan"]);
  assert.deepEqual(read("I will look.\n`choose 3: S`"), ["choose", 3, "S"]);
  assert.deepEqual(read("search 2"), ["enter", 2, ""]);
  assert.deepEqual(read("**done** It costs $27.50.\nShipping is $6."), ["done", undefined, "It costs $27.50.\nShipping is $6."]);
  assert.deepEqual(read("more"), ["more", undefined, undefined]);
  for (const odd of ["press 9", "type 2", "Sure thing!", ""]) assert.equal(read(odd)[0], "unclear", odd);
  assert.equal(parseStep("type 1 hello", controls.slice(0, 1)).step, "unclear");
  // What the real small model wrote in a shop, with the form still in it.
  for (const said of ["search electric kettle", "search: \"electric kettle\"", "search 2 electric kettle", "type 1 electric kettle", "type 1 the words electric kettle"]) assert.deepEqual(read(said), ["search", 2, "electric kettle"], said);
  for (const said of ["type 2 the words electric kettle", "type electric kettle in field 2", "type electric kettle in [2] and press search"]) assert.deepEqual(read(said), ["type", 2, "electric kettle"], said);
  assert.equal(parseStep("search kettle", controls.slice(0, 1)).step, "unclear", "no search on this page");
  for (const copied of ["ask your question for the owner", "ask your question for the owner (when a detail you need is missing; never invent one)", "ask (when a detail you need is missing", "done the answer"]) assert.equal(read(copied)[0], "unclear", copied);
  assert.deepEqual(read("ask Which size do you want?"), ["ask", undefined, "Which size do you want?"]);
});
test("the prompt keeps fields and buttons when a page has hundreds of links", () => {
  const controls = Array.from({ length: 90 }, (_, i) => i === 80 ? { id: 81, kind: "field", label: "Date", value: "", near: false } : { id: i + 1, kind: "link", label: `A long link name number ${i}`.repeat(3), near: i < 5 });
  const prompt = stepPrompt({ task: "Book", details: "", site: "a.example", page: { url: "https://a.example/", title: "A", controls }, text: "words", done: [], budget: 3000 });
  assert.match(prompt, /\[81\] field: Date/); assert.ok(prompt.length < 4200, String(prompt.length));
  assert.equal(controlLine({ id: 4, kind: "field", label: "PIN", secret: true, value: "" }), "[4] field: PIN (only the owner fills this in)");
});

const until = async check => { for (let i = 0; i < 800; i++) { if (check()) return; await new Promise(done => setTimeout(done, 2)); } throw new Error("never happened"); };
function rig(replies, over = {}) {
  const seen = { acts: [], prompts: [], opened: [], finished: 0, closed: 0 };
  let n = 0;
  const page = { url: "https://shop.example/", title: "Shop", ready: true, text: "A shop with pans for $27.50 and lids. Open all week.", at: 0, controls: [
    { id: 1, kind: "field", label: "Name", value: "", form }, button("Place order", { id: 2, sends: true, form }), { id: 3, kind: "link", label: "Partner", to: "https://else.example/" }, { id: 4, kind: "field", label: "Card number", secret: true, form }] };
  const host = { ask: async prompt => { seen.prompts.push(prompt); return replies.shift() ?? "stuck out of lines"; }, cancelAsk() {}, idle: () => true, waiting: () => "", wait: () => new Promise(done => setTimeout(done, 0)), room: () => 5000,
    permission: () => "ask", open: async url => { seen.opened.push(url); }, look: async () => structuredClone(page), act: async act => { seen.acts.push(act); return act.kind === "filled" ? { ok: true, mark: "m", fields: [{ label: "Name", value: "Kim" }] } : { ok: true }; },
    show() {}, close() { seen.closed++; }, search: async () => [], save: tasks => { seen.saved = encodeSites(tasks); }, changed() {}, needs: task => { seen.needs = task; }, finished: () => { seen.finished++; }, now: () => new Date("2026-12-22T12:00:00Z"), id: () => `s${++n}`, ...over };
  return { seen, page, runner: createSiteRunner(host) };
}
const begin = ({ runner }, details = "My name is Kim") => { const task = runner.plan("Order a pan", ["https://shop.example/"]); assert.equal(runner.start(task.id, { task: "Order a pan", details, sites: ["shop.example"] }), ""); return task; };

test("nothing is pressed until the yes, and a no is respected", async () => {
  const refused = rig(["press 2", "press 2", "done Not ordered."]), kept = begin(refused);
  await until(() => kept.card); refused.runner.answer(kept.id, "no");
  await until(() => kept.state === "done");
  assert.match(refused.seen.prompts[1], /The owner said no to: Pressed “Place order”/);
  assert.ok(!refused.seen.acts.some(act => act.kind === "press"), "asking again for the same thing does not even raise a card");
  const made = rig(["type 1 Kim", "press 2", "done I ordered the pan for $27.50."]), { runner, seen } = made, task = begin(made);
  await until(() => task.card);
  assert.deepEqual([task.card.kind, task.card.fields, task.card.address], ["ask", [{ label: "Name", value: "Kim" }], "https://shop.example/"]);
  assert.ok(!seen.acts.some(act => act.kind === "press"));
  runner.answer(task.id, "yes");
  await until(() => task.state === "done");
  assert.deepEqual(seen.acts.filter(act => act.kind === "press").map(act => [act.id, act.mark]), [[2, "m"]]);
  assert.match(siteReply(task), /With your yes I pressed “Place order” on shop\.example/);
  assert.equal(task.details, "", "the details are dropped afterwards"); assert.ok(!seen.saved.includes("Kim"));
  assert.equal(decodeSites(seen.saved)[0].answer, task.answer);
});
test("a form that changed while the card was up is not sent", async () => {
  let name = "Kim";
  const made = rig(["press 2", "done Nothing sent."], { act: async act => { made.seen.acts.push(act); return act.kind === "filled" ? { ok: true, mark: "m", fields: [{ label: "Name", value: name }] } : { ok: true }; } }), task = begin(made);
  await until(() => task.card); name = "Someone else"; made.runner.answer(task.id, "yes");
  await until(() => task.state === "done");
  assert.ok(!made.seen.acts.some(act => act.kind === "press"));
  assert.match(siteReply(task), /I sent and bought nothing/);
});
test("a claim she did not earn is corrected, and private fields come to the owner", async () => {
  const made = rig(["type 4 4111", "done I booked it for $99.00."]), task = begin(made);
  await until(() => task.card); assert.equal(task.card.kind, "hand"); made.runner.answer(task.id, "done");
  await until(() => task.state === "done");
  assert.match(task.answer, /she pressed nothing here that sends, books or buys/); assert.deepEqual(task.unmatched, ["$99.00"]);
  assert.ok(!made.seen.acts.some(act => act.kind === "type"));
});
test("a search is one step, and one answer is enough", async () => {
  const controls = [{ id: 1, kind: "button", label: "Menu" }, { id: 2, kind: "field", label: "What are you looking for?", form: { action: "https://shop.example/s", method: "get", search: true } }];
  const made = rig(["ask Which kettle do you want?", "ask What kettle do you want?", "search electric kettle", "done It costs $24.99."], { look: async () => ({ ready: true, url: "https://shop.example/", title: "Shop", text: "A shop for everything in the house. $24.99", controls }) }), task = begin(made);
  await until(() => task.card?.kind === "question"); made.runner.answer(task.id, "an electric one");
  await until(() => task.state === "done"); assert.equal(task.answer, "It costs $24.99.");
  assert.match(made.seen.prompts[1], /The owner just answered: an electric one/); assert.match(made.seen.prompts[2], /You asked that already\. The owner said: an electric one/);
  assert.deepEqual(made.seen.acts.map(act => [act.kind, act.id, act.text]), [["type", 2, "electric kettle"], ["enter", 2, ""]]);
});
test("she stops, asks, and gives up honestly", async () => {
  const asked = rig(["ask What size?", "done Fine."]), one = begin(asked);
  await until(() => one.card?.kind === "question"); asked.runner.answer(one.id, "10 inch");
  await until(() => one.state === "done"); assert.match(asked.seen.prompts[1], /What size\? 10 inch/);
  const lost = rig(["hm", "hm", "hm", "hm"]), two = begin(lost);
  await until(() => two.state === "done"); assert.match(siteReply(two), /^I could not finish this\. She could not work out/);
  const held = rig(["press 3"]), three = begin(held);
  await until(() => three.card); held.runner.stop(three.id);
  await until(() => !held.runner.current); assert.equal(three.state, "stopped"); assert.equal(held.seen.finished, 0); assert.equal(held.seen.closed, 1, "her window goes too");
  const typing = rig(["type 1 Kim", "press 2"]), half = begin(typing);
  await until(() => half.card); typing.runner.stop(half.id); await until(() => !typing.runner.current); assert.equal(typing.seen.closed, 0, "a half-filled form stays");
  const never = rig(["press 2", "press 2", "press 2"]), no = begin(never);
  await until(() => no.card); never.runner.answer(no.id, "no"); await until(() => no.state === "done"); assert.equal(no.reason, "You said no to “Place order”, and she found no other way.");
  const shut = rig([], { look: async () => { throw new Error("The website window is closed."); } }), four = begin(shut);
  await until(() => four.state === "stopped"); assert.equal(four.reason, "You closed the website window.");
  const off = rig([], { permission: () => "deny" }), five = off.runner.plan("x", ["https://shop.example/"]);
  assert.match(off.runner.start(five.id, { task: "x", details: "", sites: ["shop.example"] }), /set to Deny/);
});
