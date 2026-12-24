// HUB-MODELS-1: what is read from Hugging Face, in which order it is shown and which size is offered.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { fewSizes, firstSize, inOrder, isHubId, readFound, readHubBrain, readSizes, usualSize, warnings } from "../ui/hub-models.mjs";
import { activeModelIdFor, withOwnModel } from "../ui/model-catalog.mjs";
import { planModelAction } from "../ui/model-manage.mjs";
import { validatePcModels } from "../ui/model-bridge.js";
import { brainRows } from "../ui/models-page.mjs";
import { describeVisit } from "../ui/privacy.mjs";
import { BRAIN_ASKED } from "../ui/profiles-view.mjs";
import { readPc } from "../ui/first-run.mjs";
import { makeTranslator } from "../ui/language.mjs";

const read = path => readFile(new URL(path, import.meta.url), "utf8");
const answers = JSON.parse(await read("./fixtures/hub-answers.json")), registry = JSON.parse(await read("../ui/model-registry.json"));
const GIB = 1024 ** 3, pc = (memory, video) => readPc({ memory_bytes: Math.round(memory * GIB), free_bytes: 412e9, cards: video ? [{ name: "Card", bytes: Math.round(video * GIB), dedicated: true }] : [] });
const ID = "hub-0123456789ab", ABOUT = { repo: "someone/Tiny-1B-GGUF", name: "Tiny 1B", quant: "Q4_K", license: "mit", tools: true, unguarded: false };
const added = (id, quant, over = {}) => ({ id, model: `Tiny 1B (someone ${quant})`, bundled: false, active: false, source: "owner_file", picked: false, expected_file: "", hub: { ...ABOUT, quant }, ...over });

test("only answers that are whole are shown", () => {
  const { hits, leftOut } = readFound(answers.found); assert.equal(hits.length, answers.found.hits.length); assert.equal(leftOut, 4);
  const bad = change => ({ hits: [{ ...answers.found.hits[0], ...change }], left_out: -1 });
  for (const change of [{ repo: "../../x" }, { repo: "a/b/c" }, { revision: "main" }, { name: "" }, { params: "24B" }, { tools: undefined }]) assert.deepEqual(readFound(bad(change)), { hits: [], leftOut: 0 });
  for (const raw of [null, {}, { hits: "x" }]) assert.deepEqual(readFound(raw), { hits: [], leftOut: 0 });
  assert.deepEqual(readSizes([{ quant: "Q4_K_M", bytes: 5e9, photo_bytes: 1e9, known: null }, { quant: "Q8_0", bytes: 0, photo_bytes: 0 }, null]), [{ quant: "Q4_K_M", bytes: 6e9, photos: true, known: null }]);
  assert.deepEqual(readSizes([{ quant: "Q8_0", bytes: 3.2e9, photo_bytes: 0 }], 27.3e9), [], "a drafter is not the model");
});

test("what runs quickly here comes first, a second page of the same model later, and no safety training last", () => {
  const order = inOrder(readFound(answers.found).hits, pc(32, 8)), at = part => order.findIndex(h => h.repo.includes(part));
  assert.ok(at("Ministral-3-8B") < at("unsloth/Mistral-Small-3.2")); assert.ok(at("unsloth/Mistral-Small-3.2") < at("bartowski/mistralai_Mistral-Small-3.2"));
  const first = order.findIndex(h => h.unguarded); assert.ok(first > 0 && order.slice(first).every(h => h.unguarded));
  assert.equal(inOrder(readFound(answers.found).hits, null)[0], order.find(h => h.repo.startsWith("unsloth/Mistral-Small-3.2")), "as Hugging Face sorts them when the PC is unknown");
});

test("a few sizes to choose from, and one this PC can hold", () => {
  const sizes = readSizes(answers.sizes["unsloth/Mistral-Small-3.2-24B-Instruct-2506-GGUF"]), few = fewSizes(sizes);
  assert.deepEqual(few.map(s => s.quant), ["Q2_K", "Q3_K_M", "Q4_K_M", "Q5_K_M", "Q6_K", "Q8_0"]);
  assert.equal(usualSize(few).quant, "Q4_K_M"); assert.equal(firstSize(few, pc(32, 8)).quant, "Q4_K_M"); assert.equal(firstSize(few, pc(16)).quant, "Q2_K"); assert.equal(firstSize(few, pc(8)).quant, "Q2_K", "too big in every size, and the page says so");
  const known = [{ quant: "Q4_K_S", bytes: 1, photos: false, known: "qwen3.5-9b" }, { quant: "Q4_K_M", bytes: 2, photos: false, known: null }]; assert.equal(fewSizes(known).length, 2, "the one that is on her list stays");
  const odd = [{ quant: "IQ1_M", bytes: 58e9, photos: false, known: null }]; assert.deepEqual([fewSizes(odd), usualSize(odd)], [odd, odd[0]]); assert.equal(firstSize([], null), null);
});

test("an added brain is a row like any other, and can be chosen on a PC only", () => {
  const pcModels = validatePcModels([added(ID, "Q4_K_M"), added("hub-aaaaaaaaaaaa", "Q4_K", { source: "missing" }), added("hub-bbbbbbbbbbbb", "Q8_0", { hub: null }), added("hub-x", "Q8_0")]);
  assert.deepEqual(pcModels.map(m => m.id), [ID, "hub-aaaaaaaaaaaa", "hub-x"]); assert.equal(pcModels[2].hub, undefined, "an id of another shape says nothing about itself"); pcModels.pop();
  const all = withOwnModel(withOwnModel(registry, pcModels), pcModels); assert.equal(all.models.filter(m => m.id === ID).length, 1);
  assert.equal(activeModelIdFor(all, "Tiny 1B (someone Q4_K)"), "hub-aaaaaaaaaaaa", "not the size whose name begins the same"); assert.equal(activeModelIdFor(all, "Tiny 1B (someone Q4_K_M)"), ID);
  const plan = platform => planModelAction(all, { platform, statusModelName: "Qwen3.5-4B", activeModelId: "qwen3.5-4b", action: "select", targetId: ID });
  assert.deepEqual([plan("windows").command, plan("windows").args], ["pc_select_model", { modelId: ID }]); assert.equal(plan("android").ok, false);
  assert.ok(!withOwnModel(all, []).models.some(m => m.id === ID), "gone when it is taken off the list");
  const pack = { id: "hub-aaaaaaaaaaaa", kind: "model", model: "hub-aaaaaaaaaaaa", state: "partial", done: 1e9, total: 2e9 };
  const rows = brainRows({ ids: ["qwen3.5-4b", ID, "hub-aaaaaaaaaaaa"], pcModels, packs: [pack], pc: pc(32, 8), model: { id: "qwen3.5-4b", state: "ready" } });
  assert.deepEqual([rows.mine.map(r => r.id), rows.found.map(r => [r.id, r.state]), rows.more, rows.other], [["qwen3.5-4b", ID], [["hub-aaaaaaaaaaaa", "partial"]], [], []]);
  assert.match(rows.mine[1].note[0], /Nobody has tried it/); assert.equal(readHubBrain({ ...ABOUT, repo: "x" }), null); assert.ok(isHubId(ID) && !isHubId("hub-../x"));
});

test("a search is named on the privacy page with its words, and a child cannot start one", () => {
  const visit = address => describeVisit({ host: "huggingface.co", address, first: 1, last: 1, times: 1 });
  assert.deepEqual((({ site, why, words }) => [site, why, words])(visit("https://huggingface.co/api/models?expand%5B%5D=gguf&search=mistral+small&limit=40")), ["Hugging Face", "Looking for another brain", "mistral small"]);
  assert.match(visit("https://huggingface.co/unsloth/x/resolve/abc/x.gguf").why, /^Download/);
  assert.ok(BRAIN_ASKED.test("search hugging face for mistral") && !BRAIN_ASKED.test("give me a hug"));
});

test("everything the search says is there in all her languages", async () => {
  const [page, native] = [await read("../ui/hub-models.mjs"), await read("../src-tauri/src/hub.rs")];
  const says = new Set([...warnings({ tools: false, unguarded: true }), ...[...page.matchAll(/"([A-Z][^"]*[a-z…] ?[^"]*)"/g)].map(m => m[1]).filter(s => !/^Q\d|_|^(?:Usual size|Finer)$/.test(s)), ...[...page.matchAll(/`(from|Licence|Size|Download|Nothing|\$\{(?:leftOut|short))([^`]*)`/g)].map(m => (m[1] + m[2]).replace(/\$\{[^}]*\}+/g, "7")),
    "Usual size · 5.0 GB", "Smaller · 5.0 GB", "Finer · 5.0 GB", "Search Hugging Face", "Added by you. Nobody has tried it with Athena, so it may answer oddly.", "Found on Hugging Face", "Looking for another brain", "7 downloads a month",
    ...[...native.split("#[cfg(test)]\nmod tests")[0].matchAll(/"([A-Z][a-z][^"]*\.)"/g)].map(m => m[1])].filter(s => s !== "Other models from Hugging Face are for a PC."));
  assert.ok(says.size > 30, `${says.size}`);
  for (const code of ["es", "fr", "de", "it", "pt"]) {
    const inTongue = makeTranslator((await import(`../ui/lang/${code}.mjs`)).default);
    assert.deepEqual([...says].filter(text => inTongue(text) === null), [], code);
  }
});
