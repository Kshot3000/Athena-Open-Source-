// LISTS-2 browser proof: a PC window and a phone window with the same lists.
// The native link is stood in for by handing each one's document to the other,
// as memory_share.rs does. Usage: NODE_PATH=$(npm root -g) node tests/lists-share-browser.mjs [output folder]
import assert from "node:assert/strict";
import { PHONE, launch } from "./view-harness.mjs";

const out = process.argv[2] ?? "/tmp/lists-share", sides = {}, asked = [];
const linked = { on: false };
const statusOf = name => ({ devices: linked.on ? [{ id: name === "pc" ? "k2" : "k1", name: name === "pc" ? "Phone" : "Studio PC", last_shared_ms: Date.now(), problem: null }] : [], code: null, problem: null });
const tell = (name, event, payload) => sides[name]?.page?.evaluate(([event, payload]) => globalThis.heard?.[event]?.({ payload }), [event, payload]).catch(() => {});
/** Both hold a document: each hears the other's, once for every new one. */
async function cross(from) {
  const to = from === "pc" ? "phone" : "pc"; if (!linked.on || !sides[from]?.document || !sides[to]?.document) return;
  sides[from].sent = (sides[from].sent ?? 0) + 1;
  await tell(to, "memory-share-received", { device: from === "pc" ? "Studio PC" : "Phone", document: sides[from].document });
}
const nativeOf = name => async (command, args) => {
  if (command === "memory_share_set_notes") { const news = sides[name].document !== args.document; sides[name].document = args.document; if (news) setTimeout(() => void cross(name), 30); return statusOf(name); }
  if (command === "memory_share_status") return statusOf(name);
  throw new Error("Not in this stand-in");
};
const init = () => { globalThis.heard = {}; globalThis.__TAURI__.event = { listen: async (name, handler) => { globalThis.heard[name] = handler; return () => {}; } }; };
const open = async (name, options) => { sides[name] = {}; const app = await launch(out, { native: nativeOf(name), answer: words => { asked.push(words); return "Understood."; } }); Object.assign(sides[name], await app.open(options, { init }), { app }); await sides[name].page.waitForTimeout(300); return sides[name]; };
const rows = page => page.evaluate(() => [...document.querySelectorAll("#lists .lists-item")].map(row => `${row.querySelector(".lists-text").textContent}${row.dataset.done ? " ✓" : ""}`).sort());
const until = async (what, check) => { for (let i = 0; i < 50; i++) { if (await check()) return; await new Promise(done => setTimeout(done, 100)); } assert.fail(what); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const [pc, phone] = await Promise.all([open("pc", { viewport: { width: 1396, height: 889 } }), open("phone", PHONE)]);
await pc.say("add milk, eggs and coffee to my shopping list"); await phone.say("add bread to my shopping list"); await phone.page.waitForTimeout(800);
assert.doesNotMatch(sides.pc.document, /bread/i, "nothing crosses before they are connected");

// Asked for before anything is connected: she says how and opens the place.
await pc.say("put my shopping list on my phone"); assert.match(await pc.lastReply(), /Connect them once.*Show a code/);
assert.equal(await pc.page.locator("#memory-dialog").evaluate(d => d.open), true); assert.match(await pc.page.locator("#memory-share").innerText(), /same notes and lists/); await pc.shot("how"); await pc.page.keyboard.press("Escape");

linked.on = true; for (const name of ["pc", "phone"]) await tell(name, "memory-share-status", statusOf(name)); await cross("pc"); await cross("phone");
for (const side of [pc, phone]) { await side.say("open my shopping list"); await side.page.locator("#lists[open]").waitFor(); }
await until("both show all four", async () => same(await rows(pc.page), ["Bread", "Coffee", "Eggs", "Milk"]) && same(await rows(phone.page), ["Bread", "Coffee", "Eggs", "Milk"]));

// In the shop: a star pressed on the phone lights up at the PC, screen open.
await phone.page.getByRole("checkbox", { name: "Milk" }).click(); await until("milk is crossed off at the PC", async () => (await rows(pc.page)).includes("Milk ✓"));
await pc.page.fill("#lists-quick", "butter"); await pc.page.press("#lists-quick", "Enter"); await until("butter reaches the phone", async () => (await rows(phone.page)).includes("Butter"));
// Someone writing at the PC keeps their place and their words.
await pc.page.fill("#lists-quick", "half a wor"); await phone.page.getByRole("checkbox", { name: "Bread" }).click(); await until("bread too", async () => (await rows(pc.page)).includes("Bread ✓"));
assert.equal(await pc.page.inputValue("#lists-quick"), "half a wor"); assert.equal(await pc.page.evaluate(() => document.activeElement.id), "lists-quick");
await pc.shot("pc"); await phone.shot("phone");
// The same while changing the words of one thing, and for the keyboard on a star.
await pc.page.locator(".lists-text", { hasText: "Eggs" }).click(); await pc.page.locator(".lists-write input").fill("12 eg"); await phone.page.getByRole("checkbox", { name: "Coffee" }).click(); await until("coffee is kept", () => pc.page.evaluate(() => JSON.parse(localStorage.getItem("athena.lists.v1")).items.some(i => i.text === "Coffee" && i.done)));
assert.equal(await pc.page.locator(".lists-write input").inputValue(), "12 eg"); await pc.page.locator(".lists-write input").fill("12 eggs"); await pc.page.keyboard.press("Enter"); assert.deepEqual(await rows(pc.page), ["12 eggs", "Bread ✓", "Butter", "Coffee ✓", "Milk ✓"]);
await pc.page.getByRole("checkbox", { name: "Butter" }).focus(); await phone.page.fill("#lists-quick", "tea"); await phone.page.press("#lists-quick", "Enter"); await until("tea too", async () => (await rows(pc.page)).includes("Tea"));
assert.equal(await pc.page.evaluate(() => document.activeElement.closest("[data-item]")?.querySelector(".lists-text").textContent), "Butter", "the keyboard stays on the same star");
await pc.page.fill("#lists-quick", ""); for (const side of [pc, phone]) await side.page.locator('[data-lists="close"]').click();

await phone.say("take the eggs off my shopping list"); await pc.page.waitForTimeout(1200); await pc.say("what's on my shopping list"); assert.doesNotMatch(await pc.lastReply(), /eggs/i); assert.match(await pc.lastReply(), /butter/i);
await pc.say("is my shopping list on my phone?"); assert.match(await pc.lastReply(), /Your notes and lists are on Phone too\. Shared just now\./);
const sent = sides.pc.sent + sides.phone.sent; await pc.page.waitForTimeout(1500); assert.equal(sides.pc.sent + sides.phone.sent, sent, "they come to rest");

// Privacy: deleting here deletes there.
await pc.page.evaluate(() => document.querySelector("#nav-privacy").click()); const row = pc.page.locator("#privacy li", { hasText: "Your lists" }); assert.match(await row.innerText(), /also on your connected device/i);
await row.getByRole("button", { name: /Delete/ }).click(); await row.getByRole("button", { name: /Delete/ }).click().catch(() => {}); await until("nothing left at the PC", () => pc.page.evaluate(() => !localStorage.getItem("athena.lists.v1") || !JSON.parse(localStorage.getItem("athena.lists.v1")).items.length));
await until("nor on the phone", () => phone.page.evaluate(() => !JSON.parse(localStorage.getItem("athena.lists.v1")).items.length));

for (const side of [pc, phone]) assert.deepEqual(side.errors, []); assert.deepEqual(asked, [], "her model was never asked");
await Promise.all([pc.app.close(), phone.app.close()]); console.log("The same lists on two devices: every check passed.");
