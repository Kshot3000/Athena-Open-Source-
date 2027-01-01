// PC-REAL-1 browser proof: in the real page, files are asked for the way people talk, and the sentences after a search stay with the files.
// The PC is a small stand-in (small-pc.mjs). Usage: NODE_PATH=$(npm root -g) node tests/pc-real-browser.mjs <outdir>
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
import { smallPc } from "./small-pc.mjs";

const pc = smallPc(new Date()), asked = [];
const app = await launch(process.argv[2] ?? "/tmp/pc-real-browser", { native: (command, args) => pc.native(command, args), answer: prompt => { asked.push(prompt); return "Two small pets are fine."; } });
const talk = async options => {
  const view = await app.open(options), { page: p } = view, last = () => p.locator("#messages .message").last();
  const tell = async (words, pattern, { allow = false } = {}) => {
    const n = await p.locator("#messages .message").count(); await view.say(words);
    if (allow) { const card = p.locator("#oly-aegis .oly-actions").getByText("Allow once"); await card.waitFor({ timeout: 15000 }); await card.click(); }
    await p.waitForFunction(n => document.querySelectorAll("#messages .message").length > n && !document.querySelector(".message-pending") && document.querySelector("#cancel-chat").hidden, n, { timeout: 20000 });
    const reply = (await view.lastReply()).replace(/\s+/g, " "); assert.match(reply, pattern, `${words}: ${reply}`);
  };
  return { view, p, last, tell, files: () => last().locator(".found-files strong").allTextContents(), fresh: () => p.evaluate(() => document.querySelector("#new-chat, #new-conversation")?.click()) };
};
await Promise.all([(async () => {
  const { view, tell, files, fresh } = await talk(DESKTOP);
  await tell("im looking for the lease agreement", /^I found 2 that fit/); assert.deepEqual(await files(), ["Lease agreement.pdf", "Lease agreement 2022.docx"]);
  await tell("how big is it", /Lease agreement\.pdf” is 240 KB/); await tell("whats the older one called", /Lease agreement 2022\.docx/);
  await tell("open the first one", /^Opened Lease agreement\.pdf/, { allow: true });
  await tell("delete it", /^I never delete files/); await view.shot("desktop-files"); await fresh();
  await tell("find the letter to the landlord", /^I found it/); assert.equal(asked.length, 0, "her model was not asked so far");
  await tell("read it to me", /Two small pets/); assert.equal(asked.length, 1); assert.ok(view.calls.some(([name, args]) => name === "tool_read_file" && /Boiler letter/.test(args.path)), "the file itself was read");
  await tell("where is it", /Boiler letter\.txt” is in Documents\/Home/); await fresh();
  await tell("find photos from christmas", /^I found 2/); await tell("how many pdfs do i have", /^5 files in /);
  await tell("turn off wifi", /^I can't press that for you/); await view.shot("desktop-order"); assert.equal(asked.length, 1, "and not after it either"); assert.deepEqual(view.errors, []); await view.context.close();
})(), (async () => {
  const { view, tell } = await talk(PHONE);
  await tell("take a screenshot", /^Press the power and volume down/); await tell("turn on bluetooth", /^I can't switch that for you/);
  await tell("find the lease agreement", /^I can't look through the files on this phone/); await tell("free up some space on my phone", /^I can't delete anything on your phone/); await view.shot("phone-files");
  assert.deepEqual(view.errors, []); await view.context.close();
})()]);
await app.close(); console.log("Files: found by their everyday names, followed through the talk, read on request; the phone says where its own are.");
process.exit(0);
