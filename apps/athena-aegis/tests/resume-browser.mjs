// RESUME-1 browser proof: a resume asked for in the chat, written with fingers
// and keys, worded better, seen on its paper, saved as PDF and Word, emptied and
// taken back, and there again after a reload.
// Usage: NODE_PATH=$(npm root -g) node tests/resume-browser.mjs [folder]
// ONLY=pc,phone,window,small,tall,german does some of them.
import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { openAbility } from "./open-ability.mjs";
import { DESKTOP, PHONE, launch } from "./view-harness.mjs";
import { RESUME_KEY } from "../ui/resume-store.mjs";

let answer = "Operated the register\nTrained 3 new employees";
const saved = [], asked = [], folder = resolve(process.argv[2] ?? "/tmp/resume");
const app = await launch(folder, { answer: (prompt, request) => { asked.push([prompt, request.edit]); return answer; }, native: (command, args) => { if (command !== "save_made_file") throw new Error("Not in this stand-in"); saved.push(args); return args.name; } });
const SIZES = [["pc", DESKTOP], ["phone", PHONE], ["window", { viewport: { width: 1396, height: 889 } }], ["small", { ...PHONE, viewport: { width: 360, height: 640 } }], ["tall", { viewport: { width: 820, height: 1000 } }], ["german", PHONE], ["germanpc", DESKTOP]].filter(([size]) => !process.env.ONLY || process.env.ONLY.split(",").includes(size));
async function proof([size, options]) {
  const german = size.startsWith("german"), { page, errors, shot, say, lastReply, context } = await app.open({ ...options, reducedMotion: "reduce" }, german ? { storage: { "athena.language.v1": "de" } } : {});
  const touch = !!options.isMobile, narrow = options.viewport.width <= 820, tap = to => touch ? page.tap(to) : page.click(to), press = part => tap(`#resume [data-rs=${part}]`), field = name => `#resume [data-rs-field=${name}]`, see = () => narrow ? tap("#resume [data-rs-way=see]") : null, write = () => narrow ? tap("#resume [data-rs-way=write]") : null;
  const kept = () => page.evaluate(key => JSON.parse(localStorage.getItem(key)), RESUME_KEY), paper = () => page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done([...document.querySelectorAll("#resume .rs-paper svg text")].map(node => node.textContent).join("\n")))))), told = text => page.waitForFunction(text => document.querySelector("#resume [data-rs=said]").textContent === text, text);
  const inside = async when => {
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#resume *")].filter(node => { const box = node.getBoundingClientRect(); return box.width > 2 && !node.closest("svg") && (box.right > innerWidth + 1 || box.left < -1); }).map(node => node.outerHTML.slice(0, 120))), [], `${size}, ${when}: nothing past the edge`);
    assert.deepEqual(await page.evaluate(() => { const root = document.querySelector("#resume"); return [root.scrollHeight - root.clientHeight, ...[...root.querySelectorAll(".rs-write,.rs-paper")].map(node => node.scrollWidth - node.clientWidth)].filter(over => over > 0); }), [], `${size}, ${when}: only up and down, and only the two halves`);
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#resume button")].filter(node => { const box = node.getBoundingClientRect(); return box.width && (box.height < 43.5 || node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1); }).map(node => node.textContent)), [], `${size}, ${when}: buttons large enough for their words`);
  };
  if (german) {
    await openAbility(page, "nav-resume"); await page.waitForSelector("#resume[open]"); await page.waitForTimeout(400); await inside("new"); await shot(`${size}-write`); await see(); assert.match(await paper(), /BERUFSERFAHRUNG[\s\S]*Schichtleitung/); await shot(`${size}-example`); await write(); await page.fill(field("name"), "Jörg Weiß"); await press("pdf").catch(() => {}); await see(); if (narrow) await press("pdf"); await told("Gespeichert. Das ist die Datei zum Verschicken."); assert.equal(saved.at(-1).name, "Jörg Weiß, Lebenslauf.pdf"); await inside("saved"); assert.deepEqual(errors, []); return context.close();
  }

  // Asked for: an example stands on the paper until something is written.
  await say("I need a resume for a cashier job"); await page.waitForSelector("#resume[open]"); assert.match(await lastReply(), /^Here is your resume page\./); assert.equal(await page.inputValue(field("title")), "Cashier"); { const page = await paper(); assert.doesNotMatch(page, /Morgan/); for (const pale of ["Your name", "EXPERIENCE", "What you learned"]) assert.ok(page.includes(pale), `PALE-1: ${pale}`); } await see(); await shot(`${size}-pale`); await inside("pale"); await write(); await press("fresh"); await told("Everything is empty again."); assert.match(await paper(), /Alex Morgan/); await inside("empty"); await see(); await shot(`${size}-example`); await inside("example"); await write(); await press("back"); await told("It is back."); assert.equal(await page.inputValue(field("title")), "Cashier");
  await see(); await press("pdf"); await told("Write your name first."); assert.equal(saved.some(file => file.name.startsWith(size)), false);

  // Written: every letter is on the paper and kept.
  const name = `${size} Ann O'Neil`; for (const [part, text] of [["name", name], ["email", "ann@example.com"], ["phone", "555 0100"], ["place", "Springfield"], ["about", "Friendly and quick."], ["skills", "Cash register, Spanish"], ["languages", "English, Spanish"], ["more", "Food safety card 2025\nVolunteer at the animal shelter"]]) await page.fill(field(part), text);
  const job = at => `#resume [data-rs=jobs] .rs-card:nth-child(${at})`; await page.fill(`${job(1)} .rs-line:nth-child(1) input`, "Cashier"); await page.fill(`${job(1)} .rs-line:nth-child(2) input`, "Corner Market"); await page.fill(`${job(1)} .rs-line:nth-child(3) input`, "2022 – 2026");
  // Her wording is shown first and taken only when it is wanted.
  const did = `${job(1)} textarea`, better = `${job(1)} .rs-better > button`; await tap(better); assert.match(await page.textContent(`${job(1)} .rs-note`), /few words first/); await page.fill(did, "i worked the register\ntrained 3 new ppl"); await tap(better); await page.waitForSelector(`${job(1)} .rs-offer:not([hidden])`); assert.equal(asked.at(-1)[1], true, "her editor is asked"); assert.match(asked.at(-1)[0], /Cashier, Corner Market/); assert.match(await page.inputValue(did), /^i worked/); await page.locator(`${job(1)} .rs-offer`).scrollIntoViewIfNeeded(); await inside("offer"); await shot(`${size}-better`);
  await tap(`${job(1)} .rs-offer button:nth-of-type(2)`); assert.match(await page.inputValue(did), /^i worked/); await tap(better); await page.waitForSelector(`${job(1)} .rs-offer:not([hidden])`); await tap(`${job(1)} .rs-offer button:nth-of-type(1)`); assert.equal(await page.inputValue(did), answer);
  answer = "Raised sales by 40%"; await tap(better); await page.waitForFunction(at => /came out wrong/.test(document.querySelector(at).textContent), `${job(1)} .rs-note`); answer = "Operated the register\nTrained 3 new employees";
  await press("addJob"); await page.keyboard.type("Dishwasher"); await page.fill("#resume [data-rs=schools] .rs-card:nth-child(1) .rs-line:nth-child(1) input", "High school diploma"); assert.equal((await kept()).jobs[1].role, "Dishwasher"); await inside("written"); await page.evaluate(() => { document.querySelector("#resume .rs-write").scrollTop = 0; }); await shot(`${size}-write`);
  const words = await paper(); for (const text of [name, "ann@example.com  |  555 0100  |  Springfield", "EXPERIENCE", "Trained 3 new employees", "Dishwasher", "High school diploma", "Cash register, Spanish", "Volunteer at the animal shelter"]) assert.ok(words.includes(text), text);
  await tap(`${job(2)} .rs-two > button`); await told("The job is gone."); assert.equal((await kept()).jobs.length, 1); await press("back"); assert.equal((await kept()).jobs[1].role, "Dishwasher");

  // Seen in each look, and saved. DESK-3D-1: each look shows the top of this resume.
  await see(); await page.waitForFunction(name => [...document.querySelectorAll("#resume .rs-mini")].filter(one => one.textContent.includes(name)).length === 3, name); for (const look of ["classic", "bold", "modern"]) { await tap(`#resume [data-rs-look=${look}]`); await page.waitForTimeout(250); assert.ok((await paper()).includes("Dishwasher")); await inside(look); await shot(`${size}-${look}`); }
  await press("pdf"); await told("Saved. This is the file to send."); assert.equal(saved.at(-1).name, `${name}, Resume.pdf`); const pdf = Buffer.from(saved.at(-1).data, "base64"); assert.equal(pdf.subarray(0, 5).toString(), "%PDF-"); writeFileSync(join(folder, `${size}.pdf`), pdf);
  await press("word"); await told("Saved. You can change it in Word."); writeFileSync(join(folder, `${size}.docx`), Buffer.from(saved.at(-1).data, "base64")); assert.equal(saved.at(-1).name, `${name}, Resume.docx`);
  await write(); await page.fill(field("place"), "Łódź"); await see(); const before = saved.length; await press("pdf"); await page.waitForFunction(() => /these letters: Ł ź /.test(document.querySelector("#resume [data-rs=said]").textContent)); assert.equal(saved.length, before); await inside("letters");

  await press("close"); await page.reload(); await page.waitForTimeout(900); await say("update my resume"); await page.waitForSelector("#resume[open]"); assert.equal((await lastReply()).trim(), "Here is your resume, as you left it."); assert.equal(await page.inputValue(field("name")), name); assert.deepEqual(errors, []); await context.close();
}
// One after the other: the saved files and her answer are shared.
try { for (const one of SIZES) await proof(one); console.log(`Resume: passes, pictures in ${folder}`); } finally { await app.close(); }
