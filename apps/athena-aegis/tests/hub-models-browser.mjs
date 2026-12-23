// HUB-MODELS-1 browser proof: finding another brain on Hugging Face, on the
// Models page and by asking for it in the chat.
// Usage: NODE_PATH=$(npm root -g) node tests/hub-models-browser.mjs [folder]
// The PC and the downloads are stand-ins; what Hugging Face says is what it
// answered on 2026-12-23 (fixtures/hub-answers.json). The native rules have their own
// tests (cargo test hub).
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PHONE, launch, tooWide } from "./view-harness.mjs";

const answers = JSON.parse(await readFile(new URL("./fixtures/hub-answers.json", import.meta.url), "utf8"));
const shipped = JSON.parse(await readFile(new URL("../src-tauri/packs.json", import.meta.url), "utf8")).packs;
const HERS = ["qwen3.5-4b", "vision-qwen3.5-4b", "voice-kokoro"];
const list = shipped.filter(p => !p.phone_only).map(p => {
  const total = p.files.reduce((n, f) => n + f.bytes, 0), here = HERS.includes(p.id);
  return { id: p.id, kind: p.kind, title: p.title, model: p.model ?? null, starter: p.starter, license: p.license, state: here ? "ready" : "missing", bytes_done: here ? total : 0, bytes_total: total, active: false };
});
// A PC with an 8 GB graphics card. A download waits for `rig.go()` or `rig.stop()`.
const init = ([list, answers]) => {
  const core = globalThis.__TAURI__.core, GIB = 1024 ** 3, rig = globalThis.rig = { active: "qwen3.5-4b", added: [], calls: [], wrong: null };
  const invoke = core.invoke, find = id => list.find(p => p.id === id), nameOf = id => rig.added.find(b => b.id === id)?.model ?? { "qwen3.5-4b": "Qwen3.5-4B" }[id];
  const source = id => find(id)?.state === "ready" ? "owner_file" : "missing";
  core.invoke = async (command, args) => {
    if (/^hub_|^pack_(?!list)|^pc_select/.test(command)) rig.calls.push([command, ...Object.values(args ?? {}).filter(v => typeof v === "string" && !/^[0-9a-f]{40}$/.test(v))].join(" "));
    if (command === "qwen_status" || command === "start_qwen") return { ...await invoke("qwen_status", {}), model: nameOf(rig.active) };
    if (command === "pack_list") return structuredClone(list);
    if (command === "pc_check") return { memory_bytes: Math.round(31.8 * GIB), free_bytes: 412e9, cards: [{ name: "NVIDIA GeForce RTX 4060", bytes: Math.round(7.99 * GIB), dedicated: true }] };
    if (command === "pc_model_list") return [{ id: "qwen3.5-4b", model: "Qwen3.5-4B", bundled: true, active: rig.active === "qwen3.5-4b", source: "bundled", picked: false, expected_file: "" }, ...rig.added.map(b => ({ ...b, active: b.id === rig.active, source: source(b.id) }))];
    if (command === "pc_select_model") { rig.active = args.modelId; return { ...await invoke("qwen_status", {}), model: nameOf(rig.active) }; }
    if (command === "hub_search") {
      if (rig.wrong) throw rig.wrong;
      return /mistral/i.test(args.words) ? structuredClone(answers.found) : { hits: [], left_out: 0 };
    }
    if (command === "hub_sizes") return structuredClone(answers.sizes[args.repo]);
    if (command === "hub_add") {
      const hit = answers.found.hits.find(h => h.repo === args.repo), size = answers.sizes[args.repo].find(s => s.quant === args.quant), id = "hub-0123456789ab";
      rig.added.push({ id, model: `${hit.name} (${hit.maker} ${size.quant})`, bundled: false, picked: false, expected_file: "", hub: { repo: hit.repo, name: hit.name, quant: size.quant, license: hit.license, tools: hit.tools, unguarded: hit.unguarded } });
      const pack = (id, kind, title, total) => list.push({ id, kind, title, model: "hub-0123456789ab", starter: false, license: hit.license, state: "missing", bytes_done: 0, bytes_total: total, active: false });
      pack(id, "model", hit.name, size.bytes); if (size.photo_bytes) pack(`vision-${id}`, "vision", `Seeing photos, with ${hit.name}`, size.photo_bytes);
      return id;
    }
    if (command === "hub_remove") { rig.added = rig.added.filter(b => b.id !== args.id); for (let at = list.length; at--;) if (list[at].model === args.id) list.splice(at, 1); return null; }
    if (command === "pack_pause") { rig.stop(); return null; }
    if (command === "pack_download") {
      const pack = find(args.id);
      args.onProgress.onmessage({ id: pack.id, phase: "downloading", bytes_done: Math.ceil(pack.bytes_total * .42), bytes_total: pack.bytes_total });
      const whole = await new Promise(done => { rig.go = () => done(true); rig.stop = () => done(false); });
      Object.assign(pack, whole ? { state: "ready", bytes_done: pack.bytes_total } : { state: "partial", bytes_done: Math.ceil(pack.bytes_total * .42) });
      return { ...pack };
    }
    return invoke(command, args);
  };
};
const app = await launch(process.argv[2] ?? "/tmp/hub-models", { answer: () => "Understood." });
const start = async (options, storage = {}) => {
  const opened = await app.open(options, { storage });
  await opened.context.addInitScript(init, [list, answers]); await opened.page.reload(); await opened.page.waitForTimeout(1200);
  const { page } = opened;
  await page.evaluate(() => document.querySelector("#first-run[open]")?.close());
  const card = repo => page.locator(`[data-hub="${repo}"]`), look = async words => { await page.fill(".hub-form input", words); await page.keyboard.press("Enter"); };
  const settled = () => page.waitForFunction(() => { const cards = [...document.querySelectorAll("[data-hub]")]; return cards.length && cards.every(c => c.dataset.state !== "asking"); });
  return { ...opened, card, look, settled, cards: () => page.evaluate(() => [...document.querySelectorAll("[data-hub]")].map(c => c.dataset.hub)), calls: () => page.evaluate(() => rig.calls.splice(0)) };
};
const FIRST = "unsloth/Mistral-Small-3.2-24B-Instruct-2506-GGUF", SMALL = "mistralai/Ministral-3-8B-Instruct-2512-GGUF";
try {
  const { page, errors, card, look, settled, cards, calls, shot, say, lastReply } = await start({ viewport: { width: 1396, height: 889 }, reducedMotion: "reduce" });
  await page.evaluate(() => document.getElementById("nav-model").click()); await page.waitForSelector(".brain-pc");
  assert.deepEqual(await calls(), [], "nothing is asked before somebody searches");
  await look("mistral"); await settled();
  // What this PC can hold comes first, a second page of the same model later, and models without safety training last.
  const shown = await cards(); assert.equal(shown.length, 6); assert.match(await card(shown[0]).textContent(), /Fits your graphics card/); assert.ok(shown.includes(FIRST)); assert.ok(!shown.some(repo => /uncensored|heretic/i.test(repo)));
  assert.deepEqual(await calls(), ["hub_search mistral", ...shown.map(repo => `hub_sizes ${repo}`)], "files are read only of what is on the screen");
  assert.match(await card(FIRST).textContent(), /from unsloth.*163K downloads a month.*Sees photos.*Licence: apache-2\.0/);
  assert.match(await page.textContent(".hub-end"), /4 more cannot be used here/);
  assert.deepEqual(await tooWide(page, "#model-hub, #model-hub *"), []);
  await page.locator("#model-hub").evaluate(node => node.scrollIntoView()); await shot("found");
  await page.getByRole("button", { name: "Show more" }).click(); await settled(); const all = await cards();
  assert.equal(all.length, answers.found.hits.length); assert.match(all.at(-1), /uncensored|heretic/i); assert.match(await card(all.at(-1)).textContent(), /took its safety training out/);
  await card(all.at(-1)).scrollIntoViewIfNeeded(); await shot("last");

  // Another size, then the download, seen where it was found and on her list.
  const pick = card(SMALL).getByRole("combobox"); assert.match(await pick.evaluate(s => s.selectedOptions[0].textContent), /^Usual size/);
  await pick.selectOption({ index: await pick.evaluate(s => s.options.length - 1) }); assert.equal(await pick.getAttribute("title"), "Q8_0"); assert.match(await pick.evaluate(s => s.selectedOptions[0].textContent), /^Finer/);
  await pick.selectOption({ index: 0 }); await calls();
  await card(SMALL).getByRole("button", { name: /^Download/ }).click(); await card(SMALL).getByRole("progressbar").waitFor();
  assert.deepEqual(await calls(), [`hub_add ${SMALL} Q4_K_M`, "pack_download hub-0123456789ab"]);
  assert.equal(await card(FIRST).getByRole("button", { name: /^Download/ }).isDisabled(), true); await card(SMALL).scrollIntoViewIfNeeded(); await shot("downloading");
  const row = page.locator('[data-brain="hub-0123456789ab"]'); assert.match(await row.textContent(), /Added by you.*42%/); assert.match(await row.locator("xpath=..").textContent(), /^Found on Hugging Face/);
  await row.getByRole("button", { name: /^Pause/ }).click(); await card(SMALL).getByRole("button", { name: /^Carry on/ }).click();
  await page.waitForTimeout(100); await page.evaluate(() => rig.go()); await page.waitForTimeout(200); await page.evaluate(() => rig.go());
  await row.getByRole("button", { name: /^Use/ }).click(); await page.waitForFunction(() => /In use/.test(document.querySelector("[data-brain^=hub]").textContent));
  assert.match(await card(SMALL).textContent(), /In use/); await row.scrollIntoViewIfNeeded(); await shot("in-use");
  assert.equal(await page.textContent("#settings-models .brain-now"), "In use"); assert.equal(await page.locator("#settings-models .oly-gold:visible").count(), 1, "the one for this PC's best brain");

  // Words that find nothing, and a connection that is gone.
  await look("zzzz"); await page.waitForFunction(() => /Nothing found for “zzzz”/.test(document.querySelector(".hub-said").textContent));
  await page.evaluate(() => { rig.wrong = "Hugging Face could not be reached. Try again in a moment."; }); await look("mistral"); await page.waitForFunction(() => /could not be reached/.test(document.querySelector(".hub-said.brain-trouble")?.textContent)); await page.evaluate(() => { rig.wrong = null; });

  // In the chat: the search leaves this PC only when its button is pressed.
  const ask = async (words, answer) => { await page.keyboard.press("Escape"); await say(words); await page.waitForFunction(part => [...document.querySelectorAll("#messages .message .message-content")].at(-1)?.textContent.includes(part), answer); };
  await calls(); await ask("switch to Mistral Small", "Mistral Small is not on my list. I can look for it on Hugging Face"); assert.deepEqual(await calls(), []); await shot("asked");
  await page.getByRole("button", { name: "Search Hugging Face" }).click(); await settled(); assert.equal((await calls())[0], "hub_search Mistral Small"); assert.equal(await page.inputValue(".hub-form input"), "Mistral Small");
  await ask("find me a coding model", "I can look for “coder” on Hugging Face"); await ask("switch to Qwen3.5 4B", "I am changing my brain."); await page.waitForFunction(() => rig.active === "qwen3.5-4b");
  await ask("switch to Ministral 3 8B", "I am changing my brain."); await page.waitForFunction(() => rig.active === "hub-0123456789ab"); await ask("switch to Qwen3.5 4B", "I am changing my brain."); await page.waitForFunction(() => rig.active === "qwen3.5-4b");
  await ask("delete Ministral 3 8B", "You can delete Ministral 3 8B Instruct 2512 under Models in Settings."); await page.getByRole("button", { name: "Open Models" }).click();
  page.once("dialog", box => { assert.match(box.message(), /Delete Ministral 3 8B Instruct 2512\? This frees/); void box.accept(); });
  await calls(); await row.getByRole("button", { name: /^Delete/ }).click(); await row.waitFor({ state: "detached" }); assert.deepEqual(await calls(), ["hub_remove hub-0123456789ab"]);
  await card(SMALL).getByRole("button", { name: /^Download/ }).waitFor(); assert.deepEqual(errors, []); assert.ok(await lastReply());

  // The smallest window, in German: nothing cut off, nothing left in English.
  const small = await start({ viewport: { width: 850, height: 610 }, reducedMotion: "reduce" }, { "athena.language.v1": "de" });
  await small.page.evaluate(() => document.getElementById("nav-model").click()); await small.page.waitForSelector(".brain-pc"); await small.look("mistral"); await small.settled();
  await small.page.locator("#model-hub button").last().click(); await small.settled(); await small.page.waitForTimeout(400);
  const words = await small.page.evaluate(() => document.querySelector("#model-hub").innerText.replace(/\n/g, " ")); await small.page.locator("#model-hub").evaluate(node => node.scrollIntoView()); await small.shot("small-german");
  assert.doesNotMatch(words, /\b(?:the|with|your|this|she|her|from|size|photos|downloads a)\b/i, words); assert.deepEqual(await tooWide(small.page, "#model-hub, #model-hub *"), []); assert.deepEqual(small.errors, []);

  // A phone has none of this.
  const phone = await start({ ...PHONE, reducedMotion: "reduce" });
  await phone.page.evaluate(() => document.getElementById("nav-model").click()); await phone.page.waitForSelector(".brain"); assert.equal(await phone.page.locator("#model-hub").isVisible(), false); assert.deepEqual(phone.errors, []);
  console.log("Another brain is found on Hugging Face, downloaded, used and removed.");
} finally { await app.close(); }
