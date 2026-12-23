// ALLERGY-NET-1 and ALLERGY-KEPT-1 browser proof: a question about food for somebody
// with an allergy is answered by the app, in the same message, later in the chat,
// and from a note. Her model here would offer eggs, and it is never asked.
// Usage: NODE_PATH=$(npm root -g) node tests/allergy-net-browser.mjs [output folder]
import assert from "node:assert/strict";
import { DESKTOP, launch } from "./view-harness.mjs";

const asked = [], app = await launch(process.argv[2] ?? "/tmp/allergy-net", { answer: prompt => { asked.push(prompt); return "Whole grain toast with avocado and soft boiled eggs."; } });
const { page, errors, shot, say, lastReply } = await app.open({ ...DESKTOP, locale: "en-US" });
const answered = async (text, words, name) => { await say(text); await page.waitForFunction(said => [...document.querySelectorAll("#messages .message")].at(-2)?.textContent.includes(said), text); assert.match(await lastReply(), words, text); assert.doesNotMatch(await lastReply(), /soft boiled/, text); if (name) await shot(name); };

// Round 8 on a real PC: these four went to her model, and all four answers were wrong.
await answered("breakfast ideas, my son is allergic to eggs and strawberries", /Breakfasts with no egg in them[^]*Bacon with fried potatoes[^]*About strawberries/, "breakfast");
await answered("egg free pasta recipe", /I won't make this one up\.[^]*Egg hides in pasta and noodles[^]*Kids with Food Allergies/, "no-recipe");
await answered("dinner ideas, allergic to eggs and corn", /I won't make this one up\.[^]*About corn:/);
await answered("recipe for meatballs, allergic to eggs and peanuts", /I won't make this one up\.[^]*Peanut hides in pesto/);
// Later in the same chat the allergy still counts, and the answer says why.
await page.click("#new-chat");
await answered("is pasta ok, my son is allergic to eggs", /Not without reading the label\.[^]*Many pastas and noodles are made with egg/);
await answered("and what about mayonnaise", /Earlier in this chat you named an allergy to eggs[^]*Mayonnaise is made with egg/, "kept-in-chat");
await answered("dinner ideas", /Earlier in this chat you named an allergy to eggs[^]*so I am keeping to it[^]*Dinners with no egg/);
await answered("recipe for lasagna", /Earlier in this chat you named an allergy[^]*I won't make this one up\./);
assert.equal(asked.length, 0, "her model was never asked");
// What is not about the plate is hers as before, and so is a question that sets the allergy aside.
await say("recipe for lasagna, no allergy this time"); await page.waitForFunction(() => /soft boiled/.test([...document.querySelectorAll("#messages .message .message-content")].at(-1)?.textContent ?? ""));
assert.equal(asked.length, 1, "set aside, her model answers");

// A note about the house counts in every new chat.
await say("remember that my son Max is allergic to eggs"); await page.waitForFunction(() => /remember/i.test([...document.querySelectorAll("#messages .message .message-content")].at(-1)?.textContent ?? ""));
await page.click("#new-chat");
await answered("what should we have for dinner", /Your notes name an allergy to eggs, so I am keeping to it[^]*no allergy this time[^]*Dinners with no egg/, "kept-in-note");
await answered("snack ideas", /Your notes name an allergy to eggs[^]*I won't make this one up\./);
assert.equal(asked.length, 1, "nor from a note");
await page.setViewportSize({ width: 390, height: 844 }); await answered("is pasta ok for dinner", /Your notes name an allergy to eggs[^]*Not without reading the label/);
assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, "nothing hangs out on a narrow window"); await shot("narrow");
assert.deepEqual(errors, []); await page.close(); await app.close();
console.log("Allergy net: every check passed.");
