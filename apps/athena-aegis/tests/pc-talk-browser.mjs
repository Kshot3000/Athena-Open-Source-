// PC-REAL-2 browser proof: in the real page, a full disk, the volume, a program and the files found are talked about over several sentences.
// The PC is a small stand-in (small-pc.mjs). Usage: NODE_PATH=$(npm root -g) node tests/pc-talk-browser.mjs <outdir>
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
import { smallPc } from "./small-pc.mjs";

const pc = smallPc(new Date(), { allowed: true }), asked = [];
const app = await launch(process.argv[2] ?? "/tmp/pc-talk-browser", { native: (command, args) => pc.native(command, args), answer: prompt => { asked.push(prompt); return "The heating should be looked at."; } });
const talk = async options => {
  const view = await app.open(options), { page: p } = view, last = () => p.locator("#messages .message").last(), card = () => p.locator("#oly-aegis .oly-actions").getByText("Allow once");
  const settled = n => p.waitForFunction(n => document.querySelectorAll("#messages .message").length > n && !document.querySelector(".message-pending") && document.querySelector("#cancel-chat").hidden, n, { timeout: 20000 });
  const tell = async (words, pattern, { yes = "", meanwhile = null } = {}) => {
    const n = await p.locator("#messages .message").count(); await view.say(words);
    if (yes) { await card().waitFor({ timeout: 15000 }); await meanwhile?.(); await view.say(yes); }
    await settled(n); const reply = (await view.lastReply()).replace(/\s+/g, " "); assert.match(reply, pattern, `${words}: ${reply}`);
  };
  return { view, p, card, tell, files: () => last().locator(".found-files strong").allTextContents(), fresh: () => p.evaluate(() => document.querySelector("#new-chat, #new-conversation")?.click()) };
};
const close = async ({ view }) => { assert.deepEqual(view.errors, []); await view.context.close(); };
await Promise.all([(async () => {
  const t = await talk(DESKTOP), { view, tell, files, fresh } = t;
  await tell("my computer is full", /^11 GB of 476 GB is free/); await tell("is that a lot", /^It is little/); await tell("what is taking up so much space", /^I found 14 files, the largest first/);
  await tell("what can i delete", /Recycle Bin.*“setup\.exe”.*“Holiday clip\.mp4”/); await view.shot("desktop-full-disk"); await tell("i emptied the recycle bin", /^11 GB of 476 GB/);
  await tell("turn my volume down", /^The volume is at 24%/); await tell("a bit more", /^The volume is at 18%/); await tell("mute it", /^The sound is off/); await fresh();
  await tell("whats in my downloads folder", /^I found 5 files/); await tell("sort them by size", /^The biggest first/); assert.equal((await files())[0], "Holiday clip.mp4"); await view.shot("desktop-sorted");
  await tell("what about the pdf", /^2 of them/); assert.equal((await files()).length, 2); await close(t);
})(), (async () => {
  const t = await talk(DESKTOP), { view, p, card, tell, fresh } = t;
  // A question about the plan leaves the card where it is, and only a yes moves the files.
  await tell("clean up my downloads", /^Done\. I moved 5 files/, { yes: "yes", meanwhile: async () => { await view.say("is anything deleted"); await p.getByText("Nothing is deleted. The files only move").first().waitFor({ timeout: 5000 }); await view.shot("desktop-plan-asked"); assert.ok(await card().isVisible()); assert.ok(!view.calls.some(([name]) => name === "pc_move"), "nothing moved yet"); } });
  await tell("where are they now", /one level down/); await fresh();
  await tell("open photoshop", /^I can't find Photoshop on this PC/); await tell("install it for me", /^I can't install programs/); await fresh();
  await tell("open word", /^Opened Word/, { yes: "yes" }); await tell("close it", /top right of Word/); await fresh();
  await tell("open the boiler letter", /^Opened Boiler letter\.txt/, { yes: "yes" }); await tell("what does it say about the heating", /looked at/); assert.ok(asked.some(prompt => /boiler is cold/.test(JSON.stringify(prompt))), "her model saw what stands in it"); assert.ok(view.calls.some(([name, args]) => name === "tool_read_file" && /Boiler letter/.test(args.path)), "the file itself was read");
  await close(t);
})(), (async () => {
  const t = await talk(PHONE); await t.tell("my storage is full", /Settings, Storage/); await t.tell("what apps do i have", /home screen/); await t.tell("close spotify", /swipe Spotify up and away/); await t.view.shot("phone");
  for (const reply of await t.p.locator("#messages .message-athena").allTextContents()) assert.doesNotMatch(reply, /Task Manager|Ctrl|Alt \+ F4/, "no Windows keys on a phone"); await close(t);
})()]);
await app.close(); console.log("The PC: a full disk, the volume, programs and the files found are followed from one sentence to the next, and nothing moves without a yes.");
process.exit(0);
