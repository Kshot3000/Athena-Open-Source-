// MODEL-CHOICE-1: which brains the Models page shows, in which order, and what it offers for each.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { BRAINS, LITE_MODEL_ID, OWN_MODEL_ID } from "../ui/model-catalog.mjs";
import { GROWN_UP, brainRows, fitText, pcLine, stillToCome } from "../ui/models-page.mjs";
import { brainThing, packThing, readPack } from "../ui/packs.mjs";
import { readPc } from "../ui/first-run.mjs";
import { makeTranslator } from "../ui/language.mjs";

const GIB = 1024 ** 3;
const shipped = JSON.parse(await readFile(new URL("../src-tauri/packs.json", import.meta.url), "utf8")).packs;
const packs = (...ready) => shipped.map(p => { const total = p.files.reduce((n, f) => n + f.bytes, 0); return readPack({ ...p, state: ready.includes(p.id) ? "ready" : "missing", bytes_done: ready.includes(p.id) ? total : 0, bytes_total: total }); });
const pc = (memory, video) => readPc({ memory_bytes: Math.round(memory * GIB), free_bytes: 412e9, cards: video ? [{ name: "NVIDIA GeForce RTX 4060", bytes: Math.round(video * GIB), dedicated: true }] : [] });
const HERS = ["qwen3.5-4b", "vision-qwen3.5-4b"], ids = rows => rows.map(r => r.id);

test("what is here comes first, then her own line-up with the best one on top, then the others", () => {
  const rows = brainRows({ packs: packs(...HERS), pc: pc(32, 24), model: { id: "qwen3.5-4b", state: "ready" } });
  assert.deepEqual(ids(rows.mine), ["qwen3.5-4b"]);
  assert.deepEqual(ids(rows.more), ["glimmer-30b", "qwen3.8-27b", "qwen4-35b-a3b"]);
  assert.deepEqual(ids(rows.other), ["qwen3.5-9b", "gemma-4-12b", "gpt-oss-20b"]);
  assert.equal(rows.gold, "glimmer-30b");
  const small = brainRows({ packs: packs(...HERS), pc: pc(16, 7.99), model: { id: "qwen3.5-4b", state: "ready" } });
  assert.equal(small.more[0].id, "qwen3.5-9b"); assert.equal(small.more[0].best, true); assert.equal(small.gold, "qwen3.5-9b");
  for (const id of ["glimmer-30b", "qwen3.8-27b", "qwen4-35b-a3b"]) assert.ok(ids(small.more).includes(id), `${id} is always offered`);
});

test("uncensored versions stand apart, and none is pointed out", () => {
  const rows = brainRows({ packs: packs(...HERS), pc: pc(32, 24), model: { id: "qwen3.5-4b", state: "ready" } });
  assert.equal(rows.free.length, 5); assert.ok(rows.free.every(r => r.free && !r.best && r.id !== rows.gold));
  assert.deepEqual(ids(stillToCome(rows.free.find(r => r.id === "glimmer-30b-uncensored"))), ["glimmer-30b-uncensored", "vision-glimmer-30b-uncensored"]);
  const here = brainRows({ packs: packs(...HERS, "gemma-4-12b-uncensored"), pc: pc(32, 24), model: { id: "qwen3.5-4b", state: "ready" } });
  assert.ok(ids(here.mine).includes("gemma-4-12b-uncensored")); assert.equal(here.free.length, 4);
});

test("only one button on the page is gold", () => {
  const all = { packs: packs(...HERS, "qwen3.5-9b", "gemma-4-12b"), pc: pc(16, 7.99) };
  assert.equal(brainRows({ ...all, model: { id: "qwen3.5-4b", state: "off" } }).gold, "qwen3.5-4b", "switching her on comes first");
  assert.equal(brainRows({ ...all, model: { id: "qwen3.5-4b", state: "ready" }, fresh: "gemma-4-12b" }).gold, "gemma-4-12b", "then the one that has just arrived");
  assert.equal(brainRows({ ...all, model: { id: "qwen3.5-4b", state: "ready" } }).gold, "qwen3.5-9b");
  assert.equal(brainRows({ ...all, model: { id: "qwen3.5-9b", state: "ready" } }).gold, null);
  assert.equal(brainRows({ packs: packs(...HERS), pc: null, model: { id: "qwen3.5-4b", state: "ready" } }).gold, null, "no advice for a PC nobody looked at");
});

test("a new PC is offered her first brain, not a switch for one that is not there", () => {
  const rows = brainRows({ packs: packs(), pc: pc(16), model: { id: "qwen3.5-4b", state: "off" } });
  assert.deepEqual([ids(rows.mine), rows.more[0].id, rows.gold], [[], "qwen3.5-4b", "qwen3.5-4b"]);
});

test("a brain arrives with its file for photos, and a missing one can follow later", () => {
  const { more, mine } = brainRows({ packs: packs("qwen3.5-4b"), pc: pc(32, 24), model: { id: "qwen3.5-4b", state: "ready" } });
  assert.deepEqual(ids(stillToCome(more.find(r => r.id === "glimmer-30b"))), ["glimmer-30b", "vision-glimmer-30b"]);
  assert.deepEqual(ids(stillToCome(more.find(r => r.id === "qwen3.8-27b"))), ["qwen3.8-27b"]);
  assert.deepEqual(ids(stillToCome(mine[0])), ["vision-qwen3.5-4b"]);
});

test("a file of the owner's shows with its name, and goes when it is forgotten", () => {
  const model = { id: "qwen3.5-4b", state: "ready" }, own = file => ({ id: OWN_MODEL_ID, source: file ? "owner_file" : "missing", picked: !!file, file });
  const row = brainRows({ packs: packs(...HERS), pcModels: [own("mine.gguf")], model }).mine.find(r => r.id === OWN_MODEL_ID);
  assert.equal(row.file, "mine.gguf"); assert.equal(row.picked, true); assert.equal(row.fit, "");
  assert.ok(!ids(brainRows({ packs: packs(...HERS), pcModels: [own(null)], model }).mine).includes(OWN_MODEL_ID));
  const glimmer = brainRows({ packs: packs(...HERS), pcModels: [{ id: "glimmer-30b", source: "owner_file", picked: true, file: "g.gguf" }], model }).mine;
  assert.ok(ids(glimmer).includes("glimmer-30b"), "a copy the owner picked needs no download");
});

test("a phone shows its brains and nothing about graphics cards", () => {
  const phone = shipped.filter(p => ["qwen3.5-4b", "qwen3.5-2b", LITE_MODEL_ID].includes(p.id)), both = [{ id: "qwen3.5-2b", source: "missing" }, { id: "qwen3.5-4b", source: "bundled" }, { id: LITE_MODEL_ID, source: "missing" }];
  const rows = brainRows({ ids: both.map(m => m.id), packs: packs("qwen3.5-4b").filter(p => phone.some(f => f.id === p.id)), pcModels: both, pc: pc(8, 24), model: { id: "qwen3.5-4b", state: "ready" }, phone: true });
  assert.deepEqual([ids(rows.mine), ids(rows.more), ids(rows.other), rows.gold], [["qwen3.5-4b"], ["qwen3.5-2b", LITE_MODEL_ID], [], null]);
  assert.equal(rows.mine[0].fit, ""); assert.match(rows.mine[0].note, /slowest/); assert.match(rows.more[0].note, /everyday brain on a phone/); assert.match(rows.more[1].note, /more facts wrong/);
});

test("the line about this PC says what was found, and what was not", () => {
  assert.deepEqual(pcLine(pc(31.8, 7.99)), ["NVIDIA GeForce RTX 4060, 8 GB", "32 GB of memory", "412 GB of free space"]);
  assert.deepEqual(pcLine(pc(16)), ["No graphics card found", "16 GB of memory", "412 GB of free space"]);
  assert.deepEqual(pcLine(null), []);
});

test("everything the page says is there in all her languages", async () => {
  const source = await readFile(new URL("../ui/models-page.mjs", import.meta.url), "utf8");
  const says = new Set([...pcLine(pc(16)), ...["card", "near", "shared", "slow", "big"].flatMap(fit => [fitText(fit, true), fitText(fit, false)]), ...Object.values(BRAINS).flatMap(b => [b.note, b.phone].filter(Boolean)), BRAINS[OWN_MODEL_ID].name, GROWN_UP, "Glimmer uncensored", "changed by hletrd",
    ...[...source.matchAll(/(?<=[(:?] ?|, )"([A-Z][a-z][^"]+)"/g)].map(m => m[1]), ...[...source.matchAll(/`((?:Add|Carry|Download|Paused|by)[^`]*)`/g)].map(m => m[1].replace(/\$\{[^}]*\}/g, "7")),
    "Change her brain", "Pick or download an AI model", "Gemma is here. Press Use to think with it.", "Gemma can see photos now."]);
  assert.ok(says.size > 45, `${says.size}`);
  for (const code of ["es", "fr", "de", "it", "pt"]) {
    const inTongue = makeTranslator((await import(`../ui/lang/${code}.mjs`)).default);
    assert.deepEqual([...says].filter(text => inTongue(text) === null), [], code);
  }
});

test("the brain she uses stays on the list where no download is known", () => {
  const { mine, more, other } = brainRows({ model: { id: "qwen3.5-4b", state: "off" } });
  assert.deepEqual([mine.map(r => [r.id, r.active, r.state]), more, other], [[["qwen3.5-4b", true, "off"]], [], []]);
});

test("a brain is a crystal cluster that grows with its size, and every download has its picture", async () => {
  const of = (name, more = {}) => brainThing({ name, ...more }).replace(/^\.\/assets\/brain\/|\.webp$/g, "");
  for (const [name, want] of Object.entries({ "Qwen3.5 0.8B": "1", "Qwen3.5 2B": "2", "Qwen3.5 4B": "3", "Qwen3.5 9B": "4", "Gemma 4 12B": "5", "gpt-oss 20B": "5", "Muse Glimmer 1.5 30B": "6", "Qwen4 35B-A3B": "6", "gemma-3n-E4B-it": "3", "Mistral 7B uncensored": "free4", "Some model": "3" })) assert.equal(of(name), want, name);
  assert.equal(of("Some model", { bytes: 17e9 }), "6", "no size in the name: the file tells");
  assert.equal(of("x", { id: OWN_MODEL_ID }), "own");
  const { packs: list } = JSON.parse(await readFile(new URL("../src-tauri/packs.json", import.meta.url), "utf8"));
  for (const pack of list) { const thing = packThing({ ...pack, total: 1e9 }); assert.notEqual(thing, "./assets/near/box.webp", `${pack.kind} has a picture of its own`); await readFile(new URL(`../ui/${thing.slice(2)}`, import.meta.url)); }
});
