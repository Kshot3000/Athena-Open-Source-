import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { advise, brainMissing, memoryText, readPc, setupOrder, spaceShort } from "../ui/first-run.mjs";
import { readPack } from "../ui/packs.mjs";

const GIB = 1024 ** 3;
const shipped = JSON.parse(await readFile(new URL("../src-tauri/packs.json", import.meta.url), "utf8")).packs;
const packs = (ready = []) => shipped.map(p => readPack({ ...p, state: ready.includes(p.id) ? "ready" : "missing", bytes_done: 0, bytes_total: p.files.reduce((n, f) => n + f.bytes, 0) }));
const pc = (memory, ...cards) => readPc({ memory_bytes: Math.round(memory * GIB), free_bytes: 200e9, cards: cards.map(([name, gib, dedicated = true]) => ({ name, bytes: Math.round(gib * GIB), dedicated })) });

test("the advice names only what fits", () => {
  const bigger = (...args) => advise(pc(...args), packs()).bigger?.model ?? null;
  assert.equal(bigger(15.8, ["RTX 3060", 12]), "qwen3.5-9b");
  assert.equal(bigger(15.8, ["RTX 4060", 7.99]), "qwen3.5-9b");
  assert.equal(bigger(15.8, ["RTX 2060", 6]), null);
  assert.equal(bigger(31.8, ["RTX 4090", 23.99]), "glimmer-30b");
  assert.equal(bigger(63.7, ["RTX 4070", 11.99]), "qwen4-35b-a3b");
  assert.equal(bigger(63.7), null);
  assert.equal(bigger(63.7, ["Intel UHD", 31, false]), null, "built-in graphics share the PC's memory");
  assert.equal(advise(pc(31.8, ["RTX 4090", 24]), packs(["glimmer-30b"])).bigger, null, "already here");
  const told = (vram, ...ready) => advise(pc(31.8, ["RTX 4090", vram]), packs(ready)).note.includes("Glimmer");
  assert.equal(told(24, "glimmer-30b"), true, "a copy another app brought is mentioned");
  assert.equal(told(24), false);
  assert.equal(told(8, "glimmer-30b"), false, "too big for this card");
  assert.match(advise(pc(15.8, ["RTX 4060", 7.99]), packs(["qwen3.5-9b"])).note, /^Qwen3\.5 9B, a bigger brain, is already on this PC/);
  assert.match(advise(pc(5.8), packs()).words, /little memory/);
  assert.match(advise(pc(15.8), packs()).words, /on the processor/);
  assert.match(advise(pc(15.8, ["RTX 3060", 12]), packs()).words, /should run well/);
});

test("the facts are shown as sold, and a failed check says so", () => {
  assert.deepEqual([15.8, 31.75, 7.9, 23.99, 16].map(g => memoryText(g * GIB)), ["16 GB", "32 GB", "8 GB", "24 GB", "16 GB"]);
  assert.deepEqual(advise(pc(15.8), packs()).facts.map(f => f[1]), ["16 GB", "None found", "200.0 GB"]);
  for (const bad of [null, "x", {}, { memory_bytes: -1, cards: "x", free_bytes: "9" }])
    assert.deepEqual(advise(readPc(bad), packs()).facts.map(f => f[1]), ["Could not check", "Could not check", "Could not check"]);
});

test("her brain comes first and extras only when ticked", () => {
  assert.deepEqual(setupOrder(packs()).map(p => p.kind), ["model", "voice", "hearing", "vision", "meaning"]);
  const extras = ["glimmer-30b"];
  assert.deepEqual(setupOrder(packs(["qwen3.5-4b"]), extras).map(p => p.id), ["voice-kokoro", "hearing-whisper", "vision-qwen3.5-4b", "meaning-minilm", "glimmer-30b", "vision-glimmer-30b"]);
  assert.equal(setupOrder(packs(), ["qwen3.8-27b"]).filter(p => p.kind === "vision").length, 1, "no photo file for a brain without one");
  assert.equal(brainMissing(packs()), true);
  assert.equal(brainMissing(packs(["qwen3.5-4b"])), false);
  assert.equal(brainMissing([]), false, "an app that cannot download offers nothing");
});

test("a short drive is caught before the download, as the native side does", () => {
  assert.equal(spaceShort({ free: 3e9 }, 3e9), GIB);
  assert.equal(spaceShort({ free: 3e9 + GIB }, 3e9), 0);
  assert.equal(spaceShort(null, 3e9), 0);
  assert.equal(spaceShort({ free: 0 }, 0), 0);
});

test("a phone hears about its own brains, and nothing about graphics cards", () => {
  // The native list says which brain a phone starts with (packs.rs starter).
  const phonePacks = (start, ...ids) => packs().filter(p => p.kind !== "model" || ids.includes(p.id)).map(p => p.kind === "model" ? { ...p, starter: p.id === start } : p);
  const ask = (memory, list) => advise(readPc({ memory_bytes: Math.round(memory * GIB), free_bytes: 90e9, cards: null }), list, "phone");
  const phone = (memory, id) => ask(memory, phonePacks(id, id)), BOTH = ["qwen3.5-4b", "qwen3.5-0.8b"];
  assert.match(ask(11.2, phonePacks("qwen3.5-4b", ...BOTH)).words, /^She thinks on this phone/);
  assert.match(ask(5.5, phonePacks("qwen3.5-0.8b", ...BOTH)).words, /small brain here.*bigger one in Settings under Models/);
  assert.match(ask(5.5, phonePacks("qwen3.5-4b", ...BOTH)).words, /little memory.*small one, in Settings under Models/);
  const THREE = [...BOTH, "qwen3.5-2b"];
  assert.match(ask(11.2, phonePacks("qwen3.5-2b", ...THREE)).words, /^She thinks on this phone/);
  assert.match(ask(5.5, phonePacks("qwen3.5-2b", ...THREE)).words, /^She thinks on this phone/, "the 2B fits a 6 GB phone");
  assert.deepEqual(setupOrder(phonePacks("qwen3.5-2b", ...THREE)).filter(p => p.kind === "model").map(p => p.id), ["qwen3.5-2b"]);
  assert.deepEqual(setupOrder(phonePacks("qwen3.5-0.8b", ...BOTH)).filter(p => p.kind === "model").map(p => p.id), ["qwen3.5-0.8b"], "one brain to start with, not both");
  const standard = phone(11.2, "qwen3.5-4b");
  assert.deepEqual(standard.facts, [["Memory (RAM)", "12 GB"], ["Free space", "90.0 GB"]]);
  assert.match(standard.words, /thinks on this phone/); assert.equal(standard.bigger, null);
  assert.match(phone(5.5, "qwen3.5-4b").words, /little memory.*small one, in Settings under Models/);
  assert.match(phone(5.5, "qwen3.5-0.8b").words, /gets more facts wrong\.$/);
  assert.match(phone(11.2, "qwen3.5-0.8b").words, /standard app, which answers better/);
  assert.match(advise(null, packs().filter(p => p.id === "qwen3.5-4b"), "phone").words, /thinks on this phone/);
});
