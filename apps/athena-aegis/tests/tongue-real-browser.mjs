// TONGUE-REAL-1 browser proof: translating the way people talk, in the real page, on a PC and a phone.
// Usage: NODE_PATH=$(npm root -g) node tests/tongue-real-browser.mjs <outdir>
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const asked = { desktop: [], phone: [] };
await Promise.all([["desktop", DESKTOP], ["phone", PHONE]].map(async ([name, options]) => {
  if (process.env.ONLY && process.env.ONLY !== name) return; const heard = asked[name];
  const app = await launch(process.argv[2] ?? "/tmp/tongue-real-browser", { native: command => { if (command === "athena_voice_status") return { available: true, reason: "Test" }; if (command === "athena_languages") return { ready: true, hears: [], speaks: ["en", "es", "it", "pt", "fr"] }; throw new Error("Not in this stand-in"); }, answer: prompt => { heard.push(prompt); return /Here is my list/.test(prompt) ? "- Milk: **Leche**\n- Eggs: **Huevos**" : "**Su coche bloquea mi entrada**"; } });
  const view = await app.open({ ...options, reducedMotion: "reduce" }, { storage: { "athena.voice.settings.v1": JSON.stringify({ autoSpeak: false }) } }), { page: p } = view, last = p.locator("#messages .message").last();
  const tell = async (words, pattern) => { const n = await p.locator("#messages .message").count(); await view.say(words); await p.waitForFunction(([source, n]) => document.querySelectorAll("#messages .message").length > n && new RegExp(source).test([...[...document.querySelectorAll("#messages .message .message-content")].at(-1)?.querySelectorAll("p,li,h3,h4") ?? []].map(line => line.textContent).join(" ").replace(/\s+/g, " ")), [pattern.source, n], { timeout: 15000 }).catch(async () => assert.fail(`${name}: "${words}" got "${await last.innerText()}"`)); };
  const shutAll = () => p.evaluate(() => { for (const each of document.querySelectorAll("dialog[open]")) each.close(); }), anew = async () => { await shutAll(); await p.evaluate(() => document.getElementById("new-chat").click()); };

  await tell("im going to mexico next week, can you teach me 5 phrases", /^In Spanish: Hello: Hola, say OH-lah .*How much is it\? ¿Cuánto cuesta\?/); await last.getByRole("button", { name: "Hear it", exact: true }).waitFor(); await view.shot(`${name}-phrases`);
  await tell("how do i order a beer", /Una cerveza, por favor/); await tell("and how do i ask for the check", /La cuenta, por favor/); await tell("what about in french", /L'addition/); await tell("thank you in spanish, french and japanese", /Spanish: Gracias.*Japanese: ありがとう/); assert.equal(await last.getByRole("button", { name: "Hear it", exact: true }).count(), 0, "no one voice for three languages"); await view.shot(`${name}-several`);
  await anew(); await tell("my neighbor only speaks spanish", /open the translator for Spanish/); assert.deepEqual(heard, [], "her model was not asked");
  await tell("how do i tell him his car is blocking my driveway", /Su coche/); assert.match(heard[0], /Write it in Spanish as it is said straight to him/); assert.equal(heard[0].match(/\n\n\(/g).length, 1, "one note and no advice"); await last.getByRole("button", { name: "Hear it", exact: true }).waitFor(); await view.shot(`${name}-neighbor`);
  await tell("say it more politely", /Su coche/); assert.match(heard[1], /again, more politely/); assert.equal(heard[1].match(/\n\n\(/g).length, 1);
  await tell("can you talk to him for me", /open for English and Spanish/); await p.waitForSelector("#translate[open]"); await view.shot(`${name}-translator`); await shutAll();
  await anew(); await tell("translate this to german", /^Type or paste it here/); await tell("remind me to call the dentist", /Su coche/); assert.match(heard[2], /Translate "remind me to call the dentist" into German/); assert.equal(await p.evaluate(() => /dentist/.test(localStorage.getItem("athena.reminders.v1") ?? "")), false, "a text is no order");
  await anew(); await tell("add milk and eggs to my shopping list", /milk|Milk/); await tell("translate my shopping list to spanish", /Leche/); assert.match(heard[3], /- [Mm]ilk\n- [Ee]ggs[\s\S]*"- Water: \*\*Agua\*\*"/); await tell("which languages can you speak out loud", /^Out loud I speak English, Spanish, French, Italian and Portuguese\./); await tell("translate this menu", /Take a photo of it/); await view.shot(`${name}-list`);
  assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll("#messages *")].filter(node => node.checkVisibility() && node.getBoundingClientRect().right > innerWidth + 1).map(node => node.className)), [], `${name}: nothing past the edge`);
  assert.deepEqual(view.errors, []); await view.context.close(); await app.close();
}));
console.log("Translating the way people talk: PC and phone pass"); process.exit(0);
