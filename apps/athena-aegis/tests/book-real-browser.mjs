// BOOK-TALK-1 browser proof: a talk about a book in the real app, with a stand-in
// for her model that answers one fixed word, so a sentence that reaches it is seen
// at once. With a short tone for a voice: she stops after the chapter, or in time.
// Usage: NODE_PATH=$(npm root -g) node tests/book-real-browser.mjs [folder]
// ONLY=desktop,phone,voice,child does some of them. SHOW=1 prints what was said.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BOOKS_KEY } from "../ui/book-shelf.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";

const wrong = [], fileOf = name => readFileSync(new URL(`../ui/vendor/books/${name}.epub`, import.meta.url)).toString("base64"), came = [];
const app = await launch(process.argv[2] ?? "/tmp/book-real", { args: ["--autoplay-policy=no-user-gesture-required"], native: (command, args) => { if (command === "library_stop" || command === "athena_voice_warm") return null; if (command === "library_book") { if (!came.includes(args.id)) came.push(args.id); return { book: fileOf(came.indexOf(args.id) % 2 ? "christmas-carol" : "wizard-of-oz") }; } if (command === "athena_voice_status") return { available: true, reason: "Test" }; throw new Error("Not in this stand-in"); } });
/** The file of a free book as native code hands it over, and a voice that hums as long as `globalThis.pace` says for each letter. */
const stand = () => { const { core } = globalThis.__TAURI__, invoke = core.invoke; globalThis.spoken = []; globalThis.pace = .0004; core.invoke = async (command, args) => {
  if (command === "library_book") { const { book } = await invoke(command, { id: args.id }); return Uint8Array.from(atob(book), letter => letter.charCodeAt(0)).buffer; }
  if (command !== "athena_speak") return invoke(command, args); globalThis.spoken.push(args.text);
  const rate = 8000, length = Math.round(rate * Math.max(.05, args.text.length * globalThis.pace)), wav = new DataView(new ArrayBuffer(44 + length * 2)), put = (at, word) => [...word].forEach((letter, i) => wav.setUint8(at + i, letter.charCodeAt(0)));
  put(0, "RIFF"); wav.setUint32(4, 36 + length * 2, true); put(8, "WAVEfmt "); wav.setUint32(16, 16, true); wav.setUint16(20, 1, true); wav.setUint16(22, 1, true); wav.setUint32(24, rate, true); wav.setUint32(28, rate * 2, true); wav.setUint16(32, 2, true); wav.setUint16(34, 16, true); put(36, "data"); wav.setUint32(40, length * 2, true); return [...new Uint8Array(wav.buffer)];
}; };
const child = () => { const { core } = globalThis.__TAURI__, invoke = core.invoke; core.invoke = async (command, args) => command === "profile_list" ? { active: "aaaaaaaaaaaa", locked: false, people: [{ id: "owner", name: "Me", kind: "adult" }, { id: "aaaaaaaaaaaa", name: "Kid", kind: "child" }] } : invoke(command, args); };

async function open(name, options, init = stand) {
  const view = await app.open({ ...options, reducedMotion: "reduce" }, { init }), { page: p } = view; p.setDefaultTimeout(30_000);
  const talked = () => p.evaluate(() => [...document.querySelectorAll("#messages .message .message-content")].slice(-2).map(node => node.textContent));
  /** Says it and waits for the answer. `chapter`: what the page shows afterwards, or false when it stays closed. */
  const ask = async (words, want, chapter) => {
    if (await p.isVisible("#books[open]")) await p.click("[data-book=close]");
    await view.say(words); // A long chat shows only its newest lines, so they are not counted.
    await p.waitForFunction(words => { const all = [...document.querySelectorAll("#messages .message")].slice(-2); return all[0]?.textContent.includes(words) && all[1]?.matches(".message-athena"); }, words, { timeout: 10_000 }).catch(() => {});
    await p.waitForTimeout(150); const text = (await talked()).at(-1).replace(/\s+/g, " "), open = await p.isVisible("#books[open]"), place = open ? await p.textContent("[data-book=place]") : "";
    if (process.env.SHOW) console.log(`> ${words}\n  ${text.slice(0, 420)}${open ? `   [${place}]` : ""}`);
    if (!want.test(text)) wrong.push(`${name}, ${words} => ${text.slice(0, 200)}`);
    if (chapter === false ? open : chapter && !chapter.test(place)) wrong.push(`${name}, ${words}: the page shows ${open ? place || "no book" : "nothing"}`);
  };
  return { ...view, p, ask, kept: id => p.evaluate(([key, id]) => JSON.parse(localStorage.getItem(key) ?? "{}").books?.find(book => book.id === id || book.own && book.title.startsWith(id)), [BOOKS_KEY, id]) };
}

const wanted = name => !process.env.ONLY || process.env.ONLY.split(",").includes(name);
for (const [name, options] of [["desktop", DESKTOP], ["phone", PHONE]]) {
  if (!wanted(name)) continue;
  const { ask, p, shot, calls, errors, kept, context } = await open(name, options);
  await ask("open Alice in Wonderland", /Here is “Alice/, /\d%/);
  await ask("go to chapter 5", /Here is “V: Advice from a Caterpillar” of “Alice/, /^V: Advice from a Caterpillar · /); await shot(`${name}-chapter`);
  await ask("what chapter is this", /You are in “V: Advice from a Caterpillar” of “Alice.+”, \d+% through/, false);
  await ask("how much is left in this chapter", /Left in “V: Advice from a Caterpillar”: about 9 minutes to read quietly, about 1\d minutes if I read it aloud/, false); await shot(`${name}-left`);
  await ask("and how long till the end of the book?", /You are \d+% through “Alice.+ What is left takes about .+ to read quietly, about .+ hours? .*if I read it aloud|about an hour and a half if I read it aloud/, false);
  await ask("how many chapters are there", /has 12 chapters/, false); await ask("how many are left", /7 chapters after this one/, false);
  await ask("next chapter", /Here is “VI: Pig and Pepper”/, /^VI: /); await ask("go back a chapter", /Here is “V: Advice/, /^V: /);
  await ask("go to the mad tea party", /Here is “VII: A Mad Tea-Party”/, /^VII: /); await ask("chapter 40", /There is no such chapter\. They go from 1 to 12/, false);
  await ask("the final chapter", /XII: Alice’s Evidence/, /^XII: /); await ask("next chapter", /This is the last chapter/, false);
  await ask("who wrote it", /is by Lewis Carroll/, false); await ask("bookmark this page", /I keep your place in every book by myself/, false);
  await ask("make the letters bigger", /The letters are larger now/, /XII/); await ask("light page", /Dark words on a light page now/, /XII/); await ask("dark page", /Light words on a dark page now/, /XII/);
  await ask("what are the chapters", /has 12 chapters:.*I: Down the Rabbit-Hole.*XII: Alice’s Evidence.*Say “go to chapter 2”/, false); await shot(`${name}-contents`);
  await ask("start over", /from the beginning/, /\d%/); await ask("delete this book", /came with me, so it can't be removed/, false);
  // Another talk in between, and then a first sentence that names the book or only the chapter.
  await ask("what is 12 times 12", /144/); await ask("read chapter 3 of Sherlock Holmes", /Here is “A Case of Identity” of “The Adventures of Sherlock Holmes”/, /^A Case of Identity/);
  await ask("what is 12 times 12", /144/); await ask("go to chapter 8", /Here is “The Adventure of the Speckled Band”/, /Speckled Band/);
  await ask("the one about the red headed league", /Here is “The Redheaded League”|Understood/); await ask("where was I in my book", /of “The Adventures of Sherlock Holmes”, \d+% through/, false);
  await ask("what's the weather", /^(?!.*(?:Sherlock|chapter))/i);
  // The free books: counted and named, not only promised.
  await ask("do you have Frankenstein", /There are \d+ free books for “frankenstein”, all of them “Frankenstein.+Say “open the first one”/); await shot(`${name}-found`);
  await ask("what else is there", /^There is also “.+” by |no others to name/, false); await ask("only in French", /free books? for “frankenstein”|no free book|None in French/);
  await ask("books by Jane Austen", /There are \d+ free books for “jane austen”.+by Jane Austen/); assert.ok(!calls.some(([command]) => command === "library_book"), "looking sends nothing"); await ask("the second one", /I'm opening “(?!Raison).+Jane Austen/); await ask("books by Jane Austen", /free books/); await ask("do you have harry potter in the library", /There is no free book for “harry potter” in the library/);
  await ask("find me a good mystery to read", /free books under “Mystery and crime”, among them “/); 
  await ask("books by Charles Dickens", /free books for “charles dickens”/); await ask("open the one called a christmas carol", /I'm opening “A Christmas Carol/); await p.waitForSelector("#books[data-stage=read] .book-line");
  await ask("I finished it", /I marked “A Christmas Carol.*” as finished/, false); assert.equal((await kept("A Christmas Carol")).done, 1);
  await ask("remove a christmas carol from my books", /came with me|Shall I remove “A Christmas Carol/); await ask("books by Charles Dickens", /free/); await ask("open the one called a christmas carol", /opening/); await p.waitForSelector("#books[data-stage=read] .book-line");
  await ask("remove it from my books", /Shall I remove “A Christmas Carol.*” from this device/, false); assert.ok(await kept("A Christmas Carol"), "nothing goes before the yes"); await ask("no", /it stays/, false); assert.ok(await kept("A Christmas Carol")); await ask("remove it", /Shall I remove/, false); await ask("yes", /I removed “A Christmas Carol/, false); assert.equal(await kept("A Christmas Carol"), undefined);
  await ask("keep reading my book", /Here is “Sense and Sensibility”/, /\d%/); await ask("sum up this chapter", /Understood/); assert.ok(calls.some(([command, args]) => /^qwen_chat/.test(command) && JSON.stringify(args).includes("Sense and Sensibility, ")), "the chapter goes along to her model");
  // With a chapter beside the chat the book is still the talk, and the next one is asked about as well.
  await ask("next chapter", /Here is “.+” of “Sense and Sensibility”/, /\d%/); const before = calls.length; await ask("what is this chapter about?", /Understood/); assert.ok(/Sense and Sensibility, II The Council/.test(JSON.stringify(calls.slice(before).findLast(([command]) => /^qwen_chat/.test(command))[1])), "the next chapter goes along too");
  assert.deepEqual(errors, []); await context.close();
}
if (wanted("voice")) {
  const { ask, p, kept, errors, context, shot } = await open("voice", DESKTOP), quiet = () => p.waitForFunction(() => document.querySelector("[data-book=aloud]").textContent === "Read aloud", null, { timeout: 60_000 }), spoken = () => p.evaluate(() => globalThis.spoken.join(" "));
  await ask("read chapter 3 of Alice in Wonderland to me", /Here is “III: A Caucus-Race/, /^III: /); await p.waitForFunction(() => globalThis.spoken.length > 2);
  await ask("stop after this chapter", /I'll read “Alice.+ until the end of this chapter, then I stop/, /^III: /); await quiet(); await p.waitForTimeout(500);
  assert.match(await p.textContent("[data-book=status]"), /She stopped here, as you asked/); assert.match(await p.textContent("[data-book=place]"), /^IV: /); const said = await spoken(); assert.match(said, /driest thing I know/); assert.doesNotMatch(said, /It was the White Rabbit, trotting slowly/, "not a word of the next chapter"); await shot("voice-stopped");
  // "Go on" is aloud again, and now without an end. A time is kept too: 15 letters a second, as she really speaks.
  await ask("go on", /I'll go on with “Alice/, /^IV: /); await p.waitForFunction(() => globalThis.spoken.join(" ").includes("It was the White Rabbit, trotting slowly"));
  await p.evaluate(() => { globalThis.pace = 1 / 15; const real = Date.now; let from = real(); globalThis.fast = () => { Date.now = () => real() + 50_000; }; });
  await ask("stop reading in 1 minute", /for 1 minute, then I stop at the end of a paragraph/, /^IV: /); await p.waitForFunction(() => document.querySelector("[data-book=aloud]").textContent === "Stop reading"); await p.evaluate(() => { globalThis.fast(); globalThis.pace = .0004; }); await quiet(); assert.match(await p.textContent("[data-book=status]"), /She stopped here/); assert.match(await p.textContent("[data-book=place]"), /^IV: /);
  // Behind the last chapter stand the publisher's pages. She stops before them.
  await ask("read the final chapter of Alice in Wonderland to me", /Here is “XII/, /^XII: /); await p.evaluate(() => { globalThis.spoken.length = 0; }); await ask("stop after this chapter", /until the end of this chapter/, /^XII: /); await quiet(); assert.match(await p.textContent("[data-book=status]"), /She stopped here/); assert.doesNotMatch(await spoken(), /Colophon|Standard Ebooks/); await ask("go to chapter 4", /Here is “IV/, /^IV: /);
  assert.ok((await kept("alice")).done < .5); await ask("I want to listen to an audiobook", /I'll go on with “Alice.+ For another one/, /^IV: /); await p.waitForFunction(() => document.querySelector("[data-book=aloud]").textContent === "Stop reading"); assert.deepEqual(errors, []); await context.close();
}
if (wanted("child")) {
  const { ask, calls, errors, context } = await open("child", DESKTOP, child); await ask("open Alice in Wonderland", /Here is “Alice/, /\d%/); await ask("go to chapter 2", /II: The Pool of Tears/, /^II: /);
  await ask("do you have Dracula", /^(?!.*free book)/, false); assert.ok(!calls.some(([command]) => command === "library_book")); assert.deepEqual(errors, []); await context.close();
}
await app.close(); assert.deepEqual(wrong, []); console.log("Books: what people say about a book is done, and answered from the book."); process.exit(0);
