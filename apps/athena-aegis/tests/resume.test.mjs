// RESUME-1: which sentences ask for a resume, where the words stand on the
// paper, what is in the files, and what is taken of her model's wording.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { inflateRawSync, inflateSync } from "node:zlib";
import { LIMITS, RESUME_KEY, cleaned, createResume, isEmpty } from "../ui/resume-store.mjs";
import { LOOKS, PAPERS, layoutResume, points, wrap } from "../ui/resume-layout.mjs";
import { makePdf, makeWord, rulerFor, unknownLetters } from "../ui/resume-files.mjs";
import { betterPrompt, checkBetter, parseResumeRequest, resumeAnswer } from "../ui/resume-source.mjs";
import { fileName } from "../ui/resume-view.mjs";
import { makeTranslator } from "../ui/language.mjs";
import { CHILD_SCREENS } from "../ui/profiles-view.mjs";
import { KEPT, countKept } from "../ui/privacy.mjs";
import { pdfLibrary } from "../ui/pdf-pages.mjs";

const store = (value = null) => { const map = new Map(value === null ? [] : [[RESUME_KEY, typeof value === "string" ? value : JSON.stringify(value)]]); return { map, getItem: key => map.get(key) ?? null, setItem: (key, text) => void map.set(key, text), removeItem: key => void map.delete(key) }; };
const FULL = cleaned({ name: "Zoë Müller", title: "Nurse", email: "zoe@example.com", phone: "555 0100", place: "Springfield", web: "example.com/zoe", about: "Calm in a busy ward.", jobs: [{ role: "Nurse", at: "City Hospital", when: "2020 – now", did: "- Cared for 12 patients a shift\n• Trained new nurses\n\n3. Kept the records" }, { role: "", at: "Red Cross", when: "2019", did: "" }], schools: [{ what: "Nursing degree", at: "State College", when: "2019" }], skills: "First aid, Night shifts\nDriving", languages: "German; English", more: "First aid certificate 2024" });
const long = count => cleaned({ ...FULL, jobs: Array.from({ length: count }, (_, at) => ({ role: `Job ${at}`, at: "Somewhere", when: "2020", did: Array.from({ length: 6 }, (_, n) => `Did the thing number ${n} with care, every single day of the week, for everybody who came by and asked for it`).join("\n") })) });
const texts = pages => pages.flat().filter(op => op.t === "text").map(op => op.text);

test("kept between visits, and a broken store is an empty resume", () => {
  const storage = store(), resume = createResume({ storage }); assert.equal(resume.begun, false); assert.ok(resume.keep({ ...resume.now, name: "Ann" })); assert.equal(createResume({ storage }).now.name, "Ann"); resume.forget(); assert.equal(storage.map.size, 0);
  for (const kept of ["{", "null", "[]", { jobs: "x", name: 5, look: "neon" }, { jobs: [null, { role: 3 }] }]) { const { now } = createResume({ storage: store(kept) }); assert.ok(isEmpty(now)); assert.equal(now.look, "modern"); }
  const big = cleaned({ name: "x".repeat(500), jobs: Array(40).fill({ role: "a" }) }); assert.equal(big.name.length, LIMITS.line); assert.equal(big.jobs.length, LIMITS.jobs);
  resume.keep({ look: "bold", jobs: [{}] }); assert.equal(storage.map.size, 0, "a look and an empty job are nothing to keep");
  assert.equal(createResume({ storage: { getItem: () => null, setItem: () => { throw new Error("full"); } } }).keep({ name: "Ann" }), false);
});
test("a resume is asked for in plain words", () => {
  for (const ask of ["make me a resume", "Hey Athena, can you help me write a resume?", "I need a CV", "create a professional résumé for me", "help me with my resume", "update my resume please", "I need a resume for a job", "make a resume for my first job", "make a resume in Word", "open the resume builder", "erstelle mir einen Lebenslauf", "Hilf mir bei meinem Lebenslauf", "hazme un currículum", "ayúdame a hacer un currículum", "aide-moi à faire un CV", "aiutami a fare un curriculum", "me ajude a fazer um currículo"]) assert.deepEqual(parseResumeRequest(ask), {}, ask);
  for (const ask of ["open my resume", "Athena, show me my CV", "can you pull up my resume please"]) { assert.equal(parseResumeRequest(ask), null, ask); assert.deepEqual(parseResumeRequest(ask, { here: true }), {}, ask); }
  for (const [ask, title] of [["I need a resume for a cashier job", "Cashier"], ["write a resume for a truck driver", "Truck driver"], ["make me a resume for a job as a line cook", "Line cook"]]) assert.deepEqual(parseResumeRequest(ask), { title }, ask);
  for (const ask of ["find my resume", "resume", "resume the timer", "resume my lesson", "how do I write a resume", "how long should a resume be", "write me a resume, I worked 5 years as a nurse at City Hospital", "translate my resume to Spanish", "write a cover letter", "make a resume for my son", "make a resume website", "email my resume to Dana", "", "make me a resume ".repeat(20)]) assert.equal(parseResumeRequest(ask), null, ask);
});
test("lines are broken between words, and a long address where it must be", () => {
  const fits = text => text.length; assert.deepEqual(wrap("one two  three", 7, fits), ["one two", "three"]); assert.deepEqual(wrap("a abcdefghij b", 4, fits), ["a", "abcd", "efgh", "ij b"]); assert.deepEqual(wrap("  ", 4, fits), []);
  assert.deepEqual(points("- one\n• two\n3. three\n\n4 cats\n-5 degrees\n2.5 tons"), ["one", "two", "three", "4 cats", "5 degrees", "2.5 tons"]);
});
test("every word is on the paper, inside its edges, in every look and on both papers", async () => {
  for (const look of Object.keys(LOOKS)) for (const paper of Object.keys(PAPERS)) {
    const measure = await rulerFor(look), [width, height] = PAPERS[paper];
    for (const resume of [{ ...FULL, look }, { ...long(9), look }, { ...cleaned({ name: "N".repeat(90), web: "w".repeat(90), jobs: [{ role: "R".repeat(90), when: "W".repeat(40) }] }), look }]) {
      const pages = layoutResume(resume, { paper, measure });
      for (const ops of pages) { const lines = ops.filter(op => op.t === "text"); for (const op of lines) { assert.ok(op.x >= 30 && op.x + op.w <= width - 30 && op.y > 0 && op.y < height - 30, `${look} ${paper}: ${op.text} ${op.x} ${op.w} ${op.y}`); assert.ok(Math.abs(measure(op.text, op.font, op.size) - op.w) < .01); }
        for (const [at, one] of lines.entries()) for (const other of lines.slice(at + 1)) assert.ok(Math.abs(one.y - other.y) > 8 || one.x + one.w <= other.x + .5 || other.x + other.w <= one.x + .5, `${look}: “${one.text}” on “${other.text}”`); }
    }
    const said = texts(layoutResume({ ...FULL, look }, { paper, measure })).join(" "); for (const words of ["Zoë Müller", "zoe@example.com  |  555 0100", "PROFILE", "Cared for 12 patients a shift", "2020 – now", "Red Cross", "First aid, Night shifts, Driving", "German, English", "First aid certificate 2024"]) assert.ok(said.includes(words), `${look}: ${words}`); assert.doesNotMatch(said, /• -|3\. Kept/);
  }
});
test("empty parts leave no heading, and a little too much still fits one page", async () => {
  const measure = await rulerFor("modern"); assert.deepEqual(texts(layoutResume(cleaned({ name: "Ann", jobs: [{}], schools: [{}] }), { measure })), ["Ann"]);
  const sizes = [1, 2, 3, 4, 5, 6, 7, 8].map(count => { const pages = layoutResume(long(count), { measure }); return [pages.length, pages[0].find(op => op.text === "City Hospital" || op.text === "Somewhere").size]; }); assert.ok(sizes.some(([pages, size]) => pages === 1 && size < 10.4), "drawn smaller to fit"); assert.ok(sizes.every(([pages, size]) => pages === 1 || size === 10.5), "never small on two pages"); assert.ok(sizes.at(-1)[0] > 1);
  // A heading is never the last thing on a page.
  for (let count = 1; count < 12; count++) for (const ops of layoutResume(long(count), { measure }).slice(0, -1)) assert.doesNotMatch(ops.filter(op => op.t === "text").at(-1).text, /^[A-Z ]+$|^Job \d/);
});
test("the PDF holds real text, page for page as planned", async () => {
  const measure = await rulerFor("bold"), resume = { ...long(8), look: "bold" }, bytes = await makePdf(resume, { paper: "a4", title: "Zoë Müller, Resume" }), { PDFDocument } = await pdfLibrary(), file = await PDFDocument.load(bytes);
  assert.equal(file.getPageCount(), layoutResume(resume, { paper: "a4", measure }).length); assert.equal(file.getTitle(), "Zoë Müller, Resume"); assert.deepEqual(Object.values(file.getPage(0).getSize()).map(Math.round), [595, 842]);
  const raw = Buffer.from(bytes), streams = []; for (let at = raw.indexOf("stream\n"); at >= 0; at = raw.indexOf("stream\n", at + 7)) { try { streams.push(inflateSync(raw.subarray(at + 7)).toString("latin1")); } catch { /* not a packed one */ } }
  assert.ok(streams.join("").includes(`<${Buffer.from("Nurse", "latin1").toString("hex").toUpperCase()}> Tj`));
});
test("letters a PDF cannot hold are named, and Word holds them", async () => {
  assert.deepEqual(unknownLetters(FULL), []); assert.deepEqual(unknownLetters(cleaned({ name: "Łukasz Żak", jobs: [{ did: "“Quoted” – 5 €, naïve\u200b" }] })), ["Ł", "Ż"]); await assert.rejects(makePdf(cleaned({ name: "Łukasz" })));
  for (const look of Object.keys(LOOKS)) {
    const bytes = Buffer.from(await makeWord({ ...FULL, look, name: "Łukasz <&> Żak" }, { words: text => text })); assert.equal(bytes.subarray(0, 2).toString(), "PK");
    // The document's own part of the zip, read by its directory.
    let at = bytes.indexOf("PK\x01\x02"), xml = ""; while (bytes.subarray(at, at + 4).toString("latin1") === "PK\x01\x02") { const [size, name, extra, note, from] = [bytes.readUInt32LE(at + 20), bytes.readUInt16LE(at + 28), bytes.readUInt16LE(at + 30), bytes.readUInt16LE(at + 32), bytes.readUInt32LE(at + 42)]; if (bytes.subarray(at + 46, at + 46 + name).toString() === "word/document.xml") { const start = from + 30 + bytes.readUInt16LE(from + 26) + bytes.readUInt16LE(from + 28), part = bytes.subarray(start, start + size); xml = (bytes.readUInt16LE(at + 10) ? inflateRawSync(part) : part).toString(); } at += 46 + name + extra + note; }
    for (const words of ["Łukasz &lt;&amp;&gt; Żak", "EXPERIENCE", "Cared for 12 patients a shift", "City Hospital, 2020 – now", "Red Cross", "First aid, Night shifts, Driving"]) assert.ok(xml.includes(words), `${look}: ${words}`);
  }
});
test("her wording goes in only when it keeps to what was written", () => {
  const notes = "i worked the register\ntrained 3 new ppl"; assert.match(betterPrompt("did", `- ${notes}`, { role: "Cashier", at: "Corner Shop" }), /\(Cashier, Corner Shop\)[\s\S]*Notes:\ni worked the register\ntrained 3 new ppl$/); assert.match(betterPrompt("about", "i like people"), /profile[\s\S]*i like people$/);
  assert.equal(checkBetter("did", "- Operated the register.\n- **Trained** 3 new employees", notes), "Operated the register\nTrained 3 new employees"); assert.equal(checkBetter("about", "Likes people.\nWorks hard.", "i like people"), "Likes people. Works hard.");
  for (const bad of ["", "  ", null, "Raised sales by 20%", "Trained 30 people", "x".repeat(999)]) assert.equal(checkBetter("did", bad, notes), null, String(bad).slice(0, 30));
});
test("a file name holds the owner's name and nothing Windows refuses", () => { assert.equal(fileName('Ann "A/B" Lee.'), "Ann A B Lee, Resume"); assert.equal(fileName(""), "Resume"); assert.equal(fileName("Ann", "Lebenslauf"), "Ann, Lebenslauf"); });
test("what she and the page say is known in every language", async () => {
  const page = readFileSync(new URL("../ui/index.html", import.meta.url), "utf8"), start = page.indexOf('<dialog id="resume"'), dialog = page.slice(start, page.indexOf("</dialog>", start)), view = readFileSync(new URL("../ui/resume-view.mjs", import.meta.url), "utf8");
  const said = [...[...dialog.matchAll(/>([^<>\s×][^<>]*)</g), ...dialog.matchAll(/aria-label="([^"]+)"/g), ...view.matchAll(/(?:say|tell)\("([^"]+)"|failed = "([^"]+)"|button\("([^"]+)"|\? "([A-Z][^"]+)" : "([A-Z][^"]+)"/g)].flatMap(hit => hit.slice(1).filter(Boolean)), "PROFILE", "Profile", "Experience", "Education", "Skills", "Languages", "Additional information", "Page 1 of 2", "Job 2", "Remove job 2", "School 1", "Remove school 1", "An example. Yours appears here as you write.", "A PDF from here cannot hold these letters: ł ż Save it as Word, which holds them all.", resumeAnswer({}), resumeAnswer({}, { begun: true })].filter(text => text !== "PROFILE");
  assert.ok(said.length > 60); for (const code of ["es", "fr", "de", "it", "pt"]) { const translate = makeTranslator((await import(`../ui/lang/${code}.mjs`)).default); for (const text of said) { const told = translate(text); assert.ok(told, `${code}: ${text}`); assert.doesNotMatch(told, /\b(?:your|the|from|what)\b/i, `${code}: ${told}`); } }
});
test("it stays on the device, is closed to a child, and Privacy names it", () => {
  for (const file of ["store", "layout", "files", "source", "view"]) assert.doesNotMatch(readFileSync(new URL(`../ui/resume-${file}.mjs`, import.meta.url), "utf8").replace("http://www.w3.org/2000/svg", ""), /https?:|localStorage|innerHTML|fetch\(/);
  assert.ok(!CHILD_SCREENS.includes("nav-resume")); const kept = KEPT.find(kind => kind.id === "resume"), storage = store(); createResume({ storage }).keep(FULL); assert.equal(countKept(kept, storage), 1);
});
