// ATHENA-MEANING-1: score recall on eval/memory-meaning.json with the
// ranking code the app uses. The vectors come from the app's own engine:
//
//   cd src-tauri && ATHENA_MEANING_DIR=<model folder> \
//     ATHENA_MEANING_OUT=/tmp/vectors.json cargo test --lib finds_the_same
//   node eval/memory-meaning.mjs /tmp/vectors.json [dev|holdout]
import { readFileSync } from "node:fs";
import { memoryPromptNotes } from "../ui/athena-memory.mjs";
import { NEAR, similarity } from "../ui/meaning.mjs";
import { EARLIER_LIMITS, pickEarlier } from "../ui/earlier-chats.mjs";

const [file, split = "dev"] = process.argv.slice(2);
const set = JSON.parse(readFileSync(new URL("./memory-meaning.json", import.meta.url), "utf8"));
const vectors = JSON.parse(readFileSync(file, "utf8"));
const day = i => new Date(Date.UTC(2026, 9, 1 + i));
const notes = set.told.map((text, i) => ({ id: `n${i}`, text, ts: day(i).toISOString() }));
const statements = set.told.map((text, i) => ({ text, ts: day(i), threadId: "earlier", title: "Earlier" }));
const questions = set.questions.filter(q => q.split === split);
const tally = { "notes, by words": [0, 0], "notes, by meaning": [0, 0], "earlier chats": [0, 0] };
const missed = [], wrong = [];
let asked = 0, unrelated = 0;
for (const q of questions) {
  const meaning = other => similarity(vectors[q.ask], vectors[other]);
  const answers = q.answers.map(i => set.told[i]);
  const earlier = pickEarlier(statements, meaning, { threadId: "open" }).map(s => s.text);
  if (!answers.length) {
    unrelated++;
    const near = set.told.filter(t => meaning(t) >= NEAR);
    if (near.length) { tally["notes, by meaning"][1]++; wrong.push(`${q.ask} -> ${near[0]}`); }
    if (earlier.length) tally["earlier chats"][1]++;
    continue;
  }
  asked++;
  const found = list => answers.some(a => list.includes(a));
  if (found(memoryPromptNotes(notes, { query: q.ask }))) tally["notes, by words"][0]++;
  if (found(memoryPromptNotes(notes, { query: q.ask, meaning }))) tally["notes, by meaning"][0]++; else missed.push(q.ask);
  if (found(earlier)) tally["earlier chats"][0]++;
}
console.log(`${split}: ${asked} reworded questions over ${notes.length} notes, ${unrelated} unrelated (near ${NEAR}, earlier ${EARLIER_LIMITS.near})`);
for (const [name, [right, noise]] of Object.entries(tally)) {
  console.log(`  ${name}: ${right}/${asked} found${name === "notes, by words" ? "" : `, ${noise}/${unrelated} unrelated questions brought something back`}`);
}
if (missed.length) console.log("  missed:", missed.join(" | "));
if (wrong.length) console.log("  noise:", wrong.join(" | "));
