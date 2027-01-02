import { parseLawRequest } from "../ui/law-source.mjs";
// LAW-1: what the law page knows, what the sources answer, and what her model may say.
import test from "node:test";
import assert from "node:assert/strict";
import { CASES, LAW_NAMES, STATES, TOPICS } from "../ui/law-guide.mjs";
import * as L from "../ui/law-source.mjs";
import { CLAUSES, LETTERS, contractSummary, fillGap, gapsOf, isContract, marksOf, readContract, readContractReply, writeLetter } from "../ui/law-papers.mjs";
import { THINGS } from "../ui/law-view.mjs";
import { existsSync } from "node:fs";
import * as F from "./law-fixtures.mjs";

const known = name => { const one = L.caseNamed(name); return L.withKnown({ ...L.caseCite(one.cite), url: "x" }); };

test("every law and case the topics lean on can be opened", () => {
  assert.equal(new Set(TOPICS.map(one => one.id)).size, TOPICS.length); assert.equal(STATES.length, 52);
  for (const topic of TOPICS) {
    assert.ok(topic.sure.length > 1 && topic.now.length > 1 && topic.state, topic.id);
    for (const id of topic.laws) { const law = L.lawCite(id); assert.ok(law?.url.startsWith("https://"), id); if (law.kind !== "right") assert.ok(LAW_NAMES[id], id); }
    for (const name of topic.cases) assert.ok(L.caseNamed(name), name);
    for (const id of topic.letters) assert.ok(LETTERS.some(one => one.id === id), id);
  }
  for (const one of CASES) { assert.equal(L.caseCite(one.cite)?.cite, one.cite, one.name); assert.equal(L.knownCase(one.name), one); assert.equal(!!one.docket, one.year >= 2014, one.name); }
  for (const one of LETTERS) for (const id of one.cites) assert.ok(L.lawCite(id), id);
});

test("an overruled case says so", () => {
  for (const name of ["Roe v. Wade", "Plessy v. Ferguson", "Dred Scott v. Sandford"]) assert.ok(L.caseNamed(name).now.length > 10, name);
});

test("citations are read the way people write them", () => {
  for (const [text, want] of [["384 US 436", "384 U.S. 436"], ["read 163 U. S. 537 please", "163 U.S. 537"], ["99 S.W.3d 12", "99 S.W.3d 12"], ["500 f.3d 100", "500 F.3d 100"]]) assert.equal(L.caseCite(text).cite, want);
  for (const [text, want] of [["15 USC 1692g", "15 USC 1692g"], ["42 U.S.C. § 2000e-2", "42 USC 2000e-2"], ["12 CFR 1006.6", "12 CFR 1006.6"], ["the fourth amendment", "Amendment 4"], ["my 5th amendment rights", "Amendment 5"]]) assert.equal(L.lawCite(text).id, want);
  for (const text of ["the year 2010", "99 USC 1", "call me at 384 436", ""]) { assert.equal(L.caseCite(text), null, text); assert.equal(L.lawCite(text), null, text); }
});

test("the sources' answers are read, and a wrong one is refused", () => {
  const law = L.parseCode(F.CODE["15:1692g"], L.lawCite("15 USC 1692g"));
  assert.equal(law.heading, "Validation of debts"); assert.match(law.paragraphs[0], /^\(a\) Notice/); assert.ok(!law.paragraphs.join().includes("Notes")); assert.ok(!law.paragraphs.join().includes("Pub. L."));
  assert.throws(() => L.parseCode(F.CODE["15:1692g"], L.lawCite("15 USC 9999")), /not in the United States Code/); assert.throws(() => L.parseCode("<html>", law));
  const rule = L.parseRule(F.RULE, L.lawCite("12 CFR 1006.6")); assert.equal(rule.heading, "Communications in connection with debt collection"); assert.equal(rule.paragraphs.length, 2);
  assert.deepEqual(L.parseRules(F.RULES).map(one => one.id), ["16 CFR 429.1"]);
  const found = L.parseSupreme(F.SUPREME); assert.deepEqual(found.map(one => one.cite), ["557 U.S. 364", "393 U.S. 503"]); assert.equal(found[0].about, "Criminal law and procedure"); assert.equal(found[1].name, "Tinker v. Des Moines");
  const courts = L.parseCourts(F.COURTS); assert.equal(courts.length, 1); assert.equal(courts[0].name, "Doe v. Landlord"); assert.equal(courts[0].url, "https://www.courtlistener.com/opinion/77/doe-v-landlord/");
  assert.equal(L.parseOpinions(F.OPINION, courts[0]).parts[0].paragraphs.length, 2);
  for (const parse of [L.parseRules, L.parseSupreme, L.parseCourts]) { assert.throws(() => parse("<html>")); assert.throws(() => parse("{}")); }
});

test("a case is never shown under the name of another that starts on its page", () => {
  const dred = known("Dred Scott v. Sandford");
  assert.throws(() => L.parseCase(F.STURGIS, dred), /Another case/); assert.throws(() => L.parseCase(F.STURGIS, L.caseCite("60 U.S. 393")), /Another case/);
  assert.equal(L.fileOf(F.VOLUME, dred), "0393-02"); assert.equal(L.parseCase(F.DRED, dred).name, "Dred Scott v. Sandford"); assert.equal(L.parseCase(F.DRED, dred).year, 1857);
  assert.throws(() => L.parseCase(F.MIRANDA, L.caseCite("384 U.S. 437")), /Another case/); assert.throws(() => L.fileOf(F.VOLUME, L.caseCite("60 U.S. 1")), /not in the open collection/);
  assert.throws(() => L.parseSlip(F.RILEY, known("Bostock v. Clayton County")));
});

test("a newer case comes with the reporter's summary, and she explains from it", () => {
  const got = L.parseSlip(F.RILEY, known("Riley v. California"));
  assert.deepEqual(got.parts.map(one => [one.kind, one.by]), [["summary", ""], ["court", "Chief Justice Roberts"], ["beside", "Justice Alito"]]);
  assert.equal(got.cite, "573 U.S. 373"); assert.match(got.parts[0].paragraphs[0], /officer searched the phone/);
  assert.match(L.casePrompt(got), /Held: The police generally may not/); assert.doesNotMatch(L.casePrompt(got), /Get a warrant/);
});

test("her case prompt stops where the opinion ends", () => {
  const prompt = L.casePrompt(L.parseCase(F.MIRANDA, known("Miranda v. Arizona")));
  assert.match(prompt, /It is so ordered/); assert.doesNotMatch(prompt, /Escobedo/); assert.match(prompt, /disagrees: I believe/);
  assert.deepEqual(L.readCaseReply("**What happened:** A man was arrested.\nThe question: Must they warn him?\n1. The decision: Yes.\nWhy: Fear.\nWhat it means: They read rights.").map(one => one.label), ["What happened", "The question", "The decision", "Why", "What it means"]);
  assert.equal(L.readCaseReply("I cannot say."), null);
});

test("she names no law and no case the page does not have", () => {
  const sources = L.sourcesFor(null, [L.lawCite("15 USC 1692g")], [known("Miranda v. Arizona")]), kept = text => L.keepSourced(text, sources).text;
  for (const good of ["Police must warn you, as Miranda v. Arizona says [2].", "Under 15 U.S.C. § 1692g you may dispute it [1].", "The case at 384 U.S. 436 decided it."]) assert.equal(kept(good), good);
  for (const bad of ["Smith v. Jones, 123 F.3d 456 says so.", "See Johnson vs. Acme.", "Under 42 U.S.C. § 1983 you can sue.", "This breaks § 512 of the act.", "The Ninth Circuit held this at 500 F.3d 100."]) { assert.equal(kept(`You may dispute it. ${bad} Keep a copy.`), "You may dispute it. Keep a copy.", bad); assert.equal(L.keepSourced(bad, sources).dropped, 1, bad); }
  assert.equal(kept("You may dispute it [7]."), "You may dispute it.");
  // What the opinion itself names, she may name while she explains it.
  const said = "The Court overruled Roe v. Wade."; assert.equal(L.keepSourced(said, [], "We hold that Roe v. Wade, 410 U. S. 113, must be overruled.").text, said); assert.equal(L.keepSourced(said, [], "Another text.").text, "");
});

test("yes and no do not stand in front of a rule that says the opposite", () => {
  const sources = L.sourcesFor(null, [L.lawCite("42 USC 2000e-2")], []);
  assert.equal(L.keepSourced("Yes, your boss cannot fire you for being pregnant [1].", sources).text, "Your boss cannot fire you for being pregnant [1].");
  assert.equal(L.keepSourced("It is unlawful [1]. The rest depends on your state [1].", sources).text, "It is unlawful [1]. The rest depends on your state.");
});

test("only a few general words of a question go out", () => {
  assert.equal(L.searchWords("My landlord Bob Miller at 12 Oak Street kept my deposit because of my dog Rex"), "landlord security deposit repairs tenant");
  assert.ok(L.searchWords("is it legal to collect rain water").split(" ").length <= 6); assert.doesNotMatch(L.searchWords("is it legal to collect rain water"), /legal/);
  assert.ok(L.OFFICIAL("https://www.texasattorneygeneral.gov/x")); assert.ok(L.OFFICIAL("https://www.law.cornell.edu/")); for (const url of ["https://law.cornell.edu.evil.com/", "https://quickdivorce.com/", "nonsense"]) assert.ok(!L.OFFICIAL(url), url);
});

test("what a search brings by accident is no source, and no answer is no answer", () => {
  assert.ok(!L.fits("legally bring knife plane", { heading: "Asbestos", about: "Occupational safety" })); assert.ok(!L.fits("collect rain water", { heading: "Storm water discharges" }));
  assert.ok(L.fits("school searches", { name: "Safford Unified School Dist. v. Redding", about: "Searches and seizures" })); assert.ok(!L.fits("", { heading: "x" }));
  for (const text of ["You cannot bring a knife. The sources provided only discuss asbestos rules.", "I found no law that answers this, so I won't guess."]) assert.ok(L.gaveUp(text), text);
  assert.ok(!L.gaveUp("Your landlord may not keep it."));
});

test("what people say opens the right thing", () => {
  const read = (text, options) => { const got = L.parseLawRequest(text, options); return got && [got.do, got.cite ?? got.law ?? got.letter ?? got.about ?? undefined].filter(Boolean).join(" "); };
  for (const [text, want] of [["I need a lawyer", "open"], ["open the legal assistant", "open"], ["Athena, can you check my lease?", "contract"], ["review this contract before I sign it", "contract"], ["roe v wade", "case 410 U.S. 113"], ["tell me about the miranda case", "case 384 U.S. 436"], ["look up 347 U.S. 483", "case 347 U.S. 483"], ["what does 15 USC 1692g say", "law 15 USC 1692g"], ["explain the fourth amendment", "law const 4"], ["find court cases about school searches", "cases school searches"], ["write a demand letter for my security deposit", "letter deposit"], ["is it legal to record a phone call", "ask"], ["can my landlord keep my deposit", "ask"], ["can my boss fire me for being pregnant", "ask"]]) assert.equal(read(text), want, text);
  for (const text of ["what's the law of gravity", "write a cover letter", "my mother-in-law is visiting", "play law and order", "packers v bears", "just in case", "write a poem about a lawyer", "remind me to call my lawyer", "what is the best phone case", "translate contract to spanish", "summarize this", "how are you"]) assert.equal(read(text), null, text);
});

test("a contract is read in its own words", () => {
  const got = readContract(F.LEASE), titles = got.found.map(one => one.clause.id);
  assert.ok(isContract(F.LEASE)); assert.ok(!isContract("hello")); assert.ok(titles.length >= 5, titles.join());
  for (const one of got.found) for (const quote of one.quotes) assert.ok(F.LEASE.replace(/\s+/g, " ").includes(quote.replace(/^… ?| ?…$/g, "").replace(/\s+/g, " ")), quote);
  assert.ok(got.money.some(one => one.value.includes("2,900"))); assert.match(contractSummary(got), /\d|one|two/i); assert.equal(new Set(CLAUSES.map(one => one.id)).size, CLAUSES.length);
  assert.equal(readContractReply("You pay a fee.\nQuote: \"Landlord may enter the premises at any time without notice.\"", F.LEASE).quote, "Landlord may enter the premises at any time without notice.");
  assert.equal(readContractReply("You can leave free.\nQuote: Tenant may leave at any time for free.", F.LEASE).quote, "");
});

test("a letter keeps its blanks until they are filled", () => {
  for (const one of LETTERS) { const blank = writeLetter(one, {}, "December 24, 2026"), full = writeLetter(one, Object.fromEntries(one.fields.map(field => [field.id, `<${field.id}>`])), "December 24, 2026"); assert.match(blank, /\[/, one.id); assert.match(blank, /December 24, 2026/); assert.doesNotMatch(full, /undefined|null/); for (const field of one.fields) assert.ok(full.includes(`<${field.id}>`), `${one.id} ${field.id}`); }
});

test("she never calls herself a lawyer", () => { assert.match(L.NOT_A_LAWYER, /not a lawyer/); assert.match(L.answerPrompt("x", { sources: [] }), /not a lawyer/); });

test("a lease in everyday words: every part under its own heading, and one clear count", () => {
  const lease = `RESIDENTIAL LEASE AGREEMENT
1. Term. This lease runs for 12 months starting February 1, 2027.
2. Rent. The tenant pays 1,450 dollars on the first of each month. A late fee of 200 dollars is due after one day.
3. Deposit. The tenant pays a deposit of 4,350 dollars. The deposit is not refundable for any reason.
4. Entry. The landlord may enter the home at any time without notice.
5. Repairs. The tenant pays for all repairs, including the roof, the heating and the plumbing.
6. Renewal. This lease renews by itself for another 12 months unless the tenant gives notice 90 days before it ends.
7. Disputes. The tenant gives up the right to a trial by jury and agrees to binding arbitration.`;
  const read = readContract(lease), under = id => read.found.find(one => one.clause.id === id)?.quotes.join(" ") ?? "";
  assert.deepEqual(read.found.map(one => one.clause.id).sort(), ["arbitration", "deposit", "entry", "late", "renews", "subject"]);
  assert.match(under("entry"), /at any time without notice/); assert.match(under("renews"), /renews by itself/); assert.match(under("subject"), /all repairs/);
  assert.match(contractSummary(read), /^I found 6 parts to read closely\. 2 of them are worth a question before you sign\./);
  assert.deepEqual(read.money.map(one => one.value), ["1,450 dollars", "200 dollars", "4,350 dollars"]);
  const changes = text => readContract(text).found.some(one => one.clause.id === "changes");
  for (const text of ["Fees may be changed at any time without notice.", "The company may increase the rent.", "The rules of the house apply and can be replaced at any time without prior notice."]) assert.ok(changes(text), text);
  for (const text of ["The landlord may enter the home at any time without notice.", "You may cancel at any time without notice."]) assert.ok(!changes(text), text);
});

test("LAW-LOOK-1: the page marks the words that matter and the facts still missing, and changes none of them", () => {
  for (const { clause, quotes } of readContract(F.LEASE).found) for (const quote of quotes) { const parts = marksOf(quote, clause.words); assert.equal(parts.map(one => one[0]).join(""), quote); assert.ok(parts.some(one => one[1]), clause.id); }
  assert.deepEqual(marksOf("They may renew. It renews automatically, and renews automatically again.", CLAUSES.find(one => one.id === "renews").words).filter(one => one[1]).map(one => one[0]), ["renews automatically", "renews automatically"]);
  for (const { value, words } of [...readContract(F.LEASE).money, ...readContract(F.LEASE).dates]) { assert.ok(words.includes(value), words); const bare = words.replace(/^… | …$/g, ""); assert.ok(new RegExp(`(?<![A-Za-z0-9])${bare.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-z0-9])`).test(F.LEASE.replace(/\s+/g, " ")), `whole words only: ${words}`); }
  for (const kind of LETTERS) {
    const blank = writeLetter(kind, {}, "December 31, 2026"), parts = gapsOf(kind, blank); assert.equal(parts.map(one => one[0]).join(""), blank);
    assert.deepEqual(new Set(parts.map(one => one[1]).filter(Boolean)), new Set(kind.fields.map(one => one.id)), kind.id);
    // Filled late, into a letter changed by hand: the same as filled before.
    const values = Object.fromEntries(kind.fields.map(one => [one.id, one.id === "me" ? "Sam Sample, 12 Elm St, Austin, TX 78701" : `a ${one.id}`]));
    const late = kind.fields.reduce((text, one) => fillGap(one, text, values[one.id]), `${blank}\nP.S. My own words.`); assert.match(late, /Sincerely,\n\nSam Sample\nP\.S\. My own words\.$/); assert.ok(late.startsWith("Sam Sample\n12 Elm St\nAustin, TX 78701\n")); assert.ok(!gapsOf(kind, late).some(one => one[1]), kind.id);
  }
  assert.equal(fillGap(LETTERS[0].fields[0], "Dear [Your name],", "  "), "Dear [Your name],"); assert.deepEqual(gapsOf(LETTERS[0], "As [Smith] said"), [["As [Smith] said", ""]]);
});

test("LAW-3D-1: every topic has its 3D thing", () => {
  for (const { id } of TOPICS) assert.ok(existsSync(new URL(`../ui/assets/${THINGS[id]}.webp`, import.meta.url)), id);
});

test("rights for a cancelled flight are no question for the statutes", () => {
  for (const ask of ["what are my rights when my flight is cancelled", "what are my rights if my flight is delayed"]) assert.equal(parseLawRequest(ask), null, ask);
  assert.equal(parseLawRequest("what are my rights if my landlord keeps my deposit")?.do, "ask");
});
