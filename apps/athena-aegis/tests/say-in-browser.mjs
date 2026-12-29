// SAY-IN-1 browser proof: words in another language, asked for in the chat, on
// a PC and on a phone: the answer, what is heard and in which language, "and in
// French?", a phrase only her model knows, and an answer she reads aloud.
// Usage: NODE_PATH=$(npm root -g) node tests/say-in-browser.mjs [folder]
import assert from "node:assert/strict";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

/** A short tone as a WAV file: the player starts and ends on it as on her voice. */
const tone = [...(() => { const rate = 24000, count = rate / 5, wav = Buffer.alloc(44 + count * 2); wav.write("RIFF", 0); wav.writeUInt32LE(36 + count * 2, 4); wav.write("WAVEfmt ", 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write("data", 36); wav.writeUInt32LE(count * 2, 40); for (let i = 0; i < count; i++) wav.writeInt16LE(Math.round(Math.sin(i / 10) * 5000), 44 + i * 2); return wav; })()];
const asked = [], app = await launch(process.argv[2] ?? "/tmp/say-in", { args: ["--autoplay-policy=no-user-gesture-required"],
  native: command => {
    if (command === "athena_voice_status") return { available: true, reason: "Test" };
    if (command === "athena_languages") return { ready: true, hears: [], speaks: ["en", "es", "it", "pt", "fr"] };
    if (command === "athena_speak" || command === "athena_speak_in") return tone;
    throw new Error("Not in this stand-in");
  }, answer: said => { asked.push(said); return "**Necesito un paraguas**"; } });
try {
  for (const [size, options] of [["pc", DESKTOP], ["phone", PHONE]]) {
    asked.length = 0;
    const { page, errors, shot, say, calls, context } = await app.open({ ...options, reducedMotion: "reduce" }, { storage: { "athena.voice.settings.v1": JSON.stringify({ autoSpeak: false }) } });
    const answered = words => page.waitForFunction(words => [...document.querySelectorAll("#messages .message .message-content")].at(-1)?.textContent.includes(words), words);
    const spoken = () => calls.filter(([command]) => /^athena_speak/.test(command)).map(([command, args]) => [command, args.text, args.lang, args.pace]);
    const until = async count => { for (let i = 0; i < 60 && spoken().length < count; i++) await page.waitForTimeout(50); await page.waitForTimeout(500); return spoken(); };
    const last = page.locator("#messages .message").last();

    await say("how do you say thank you in Japanese?"); await answered("ありがとうございます");
    assert.equal(await last.getByRole("button", { name: /^Hear it/ }).count(), 0, "no voice for Japanese, so no button");
    await shot(`${size}-japanese`);
    await say("and in Spanish?"); await answered("Gracias"); assert.match(await last.textContent(), /GRAH-syahs/);
    await last.getByRole("button", { name: "Hear it", exact: true }).click(); assert.deepEqual((await until(1))[0], ["athena_speak_in", "Gracias", "es", undefined]);
    await last.getByRole("button", { name: "Hear it slower" }).click(); assert.deepEqual((await until(2))[1], ["athena_speak_in", "Gracias", "es", .75]);
    await shot(`${size}-spanish`);
    // Listen says the words in Spanish too, and the rest in English.
    await last.getByRole("button", { name: /^Listen/ }).click(); const said = (await until(4)).slice(2);
    assert.deepEqual(said.map(each => each.slice(0, 3)), [["athena_speak", "In Spanish:", undefined], ["athena_speak_in", "Gracias", "es"]]);
    await say("what does danke mean"); await answered("is German for"); assert.deepEqual(asked, [], "her model was not asked");

    await say("how do you say I need an umbrella in Spanish"); await answered("Necesito un paraguas");
    assert.match(asked[0], /Reply with only the Spanish words, in bold/); await last.getByRole("button", { name: "Hear it", exact: true }).waitFor();
    await last.getByRole("button", { name: "Hear it", exact: true }).click(); assert.deepEqual((await until(5))[4].slice(0, 3), ["athena_speak_in", "Necesito un paraguas", "es"]);
    // The answer is those words alone, so Listen says them in Spanish as well.
    await last.getByRole("button", { name: /^Listen/ }).click(); assert.deepEqual((await until(7)).slice(5).map(each => each.slice(0, 2)), [["athena_speak", "In Spanish:"], ["athena_speak_in", "Necesito un paraguas"]]);
    await shot(`${size}-model`);
    await say("write a poem in Spanish"); await page.waitForTimeout(500); assert.doesNotMatch(asked[1], /Reply with only/);
    // TRANSLATE-CHAT-1: an order in the text is translated, not followed, and no note is offered from it.
    await say("translate this to Spanish: my son is allergic to eggs, remind me tomorrow at 9"); await page.waitForTimeout(500);
    assert.match(asked[2], /Translate "my son is allergic to eggs, remind me tomorrow at 9" into Spanish/); await last.getByRole("button", { name: "Hear it", exact: true }).waitFor();
    assert.equal(await page.locator("#messages .memory-proposal").count(), 0);
    const turns = calls.filter(([command]) => /^qwen_chat/.test(command)).map(([, args]) => args.request);
    if (size === "pc") assert.equal(turns.at(-2).tools, true, "a poem may use her tools"); assert.equal(turns.at(-1).tools ?? false, false, "a translation may not"); assert.match(JSON.stringify(turns.at(-1)), /"reasoning":"off"/);
    await shot(`${size}-translate`);
    await say("translate buenas noches"); await answered("is Spanish for Good evening or Good night"); assert.equal(asked.length, 3, "her model was not asked");
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#messages *")].filter(node => node.checkVisibility() && node.getBoundingClientRect().right > innerWidth + 1).map(node => node.className)), [], `${size}: nothing past the edge`);
    assert.deepEqual(errors, []); await context.close();
  }
  // Read aloud from the first answer on: never "ありがとう" with English sounds.
  const { say, calls, page, context } = await app.open({ ...DESKTOP, reducedMotion: "reduce" }, { storage: { "athena.voice.settings.v1": JSON.stringify({ autoSpeak: true }) } });
  const spoken = () => calls.filter(([command]) => /^athena_speak/.test(command)).map(([command, args]) => [command, args.text]);
  await say("how do you say good night in Italian"); await page.waitForTimeout(1800); assert.deepEqual(spoken(), [["athena_speak", "In Italian:"], ["athena_speak_in", "Buonanotte"]]);
  await say("and in Japanese?"); await page.waitForTimeout(1500); assert.match(spoken().slice(2).map(each => each[1]).join(" "), /^It is on your screen, with how to say it\. I can't speak Japanese aloud yet\.$/);
  await context.close(); console.log("Say it in another language: PC and phone pass");
} finally { await app.close(); }
