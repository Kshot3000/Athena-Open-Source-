// MODEL-CHOICE-1 browser proof: choosing, downloading, switching and removing
// her brain, on a PC and on a phone, with a mouse and by asking.
// Usage: NODE_PATH=$(npm root -g) node tests/models-page-browser.mjs [folder]
// The PC, its files and the downloads are stand-ins; the native rules have
// their own tests (cargo test pc_models packs phone_variant).
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PHONE, launch, tooWide } from "./view-harness.mjs";

const shipped = JSON.parse(await readFile(new URL("../src-tauri/packs.json", import.meta.url), "utf8")).packs;
const listFor = (phone, ...ready) => shipped.filter(p => phone ? ["qwen3.5-4b", "qwen3.5-2b", "qwen3.5-0.8b", "voice-kokoro"].includes(p.id.replace(/-uncensored$/, "")) : !p.phone_only).map(p => {
  const total = p.files.reduce((n, f) => n + f.bytes, 0), here = ready.includes(p.id);
  return { id: p.id, kind: p.kind, title: p.title, model: p.model ?? null, starter: p.starter, license: p.license, state: here ? "ready" : "missing", bytes_done: here ? total : 0, bytes_total: total, active: false };
});
const HERS = ["qwen3.5-4b", "vision-qwen3.5-4b", "voice-kokoro"];
// A PC with an 8 GB graphics card, or a phone. A download waits for `rig.go()`.
const init = ([list, brains]) => {
  const core = globalThis.__TAURI__.core, GIB = 1024 ** 3, rig = globalThis.rig = { active: "qwen3.5-4b", own: null, calls: [], go: null };
  const NAMES = { "qwen3.5-4b": "Qwen3.5-4B", "qwen3.5-2b": "Qwen3.5-2B", "qwen3.5-0.8b": "Qwen3.5-0.8B", "glimmer-30b": "Muse Glimmer 1.5 30B", "qwen3.5-9b": "Qwen3.5-9B", "gemma-4-12b": "Gemma 4 12B", "gpt-oss-20b": "gpt-oss 20B", "qwen3.8-27b": "Qwen3.8-27B", "qwen4-35b-a3b": "Qwen4-35B-A3B", "own-model": "Your own model" };
  for (const id of Object.keys(NAMES)) NAMES[`${id}-uncensored`] = `${NAMES[id]} uncensored`;
  const invoke = core.invoke, find = id => list.find(p => p.id === id);
  const models = () => brains.map(id => ({ id, model: NAMES[id], bundled: id === "qwen3.5-4b", active: id === rig.active, expected_file: "",
    source: id === "own-model" ? rig.own ? "owner_file" : "missing" : find(id)?.state === "ready" ? id === "qwen3.5-4b" ? "bundled" : "owner_file" : "missing", picked: id === "own-model" && !!rig.own, ...(rig.own && id === "own-model" ? { file: rig.own } : {}) }));
  core.invoke = async (command, args) => {
    rig.calls.push(args?.modelId ? `${command} ${args.modelId}` : args?.id ? `${command} ${args.id}` : command);
    if (command === "qwen_status" || command === "start_qwen") return { ...await invoke("qwen_status", {}), model: NAMES[rig.active] };
    if (command === "pack_list") return structuredClone(list);
    if (command === "pc_check") return { memory_bytes: Math.round(31.8 * GIB), free_bytes: 412e9, cards: [{ name: "NVIDIA GeForce RTX 4060", bytes: Math.round(7.99 * GIB), dedicated: true }] };
    if (command === "pc_model_list") return models();
    if (command === "pc_choose_model_file") { rig.own = "mistral-small-q4.gguf"; return models(); }
    if (command === "pc_forget_model_file") { rig.own = null; return models(); }
    if (command === "pc_select_model") { rig.active = args.modelId; return { ...await invoke("qwen_status", {}), model: NAMES[rig.active] }; }
    const pack = find(args?.id);
    if (command === "pack_remove") { Object.assign(pack, { state: "missing", bytes_done: 0 }); return { ...pack }; }
    if (command === "pack_pause") { rig.stop(); return null; }
    if (command === "pack_download") {
      const say = part => args.onProgress.onmessage({ id: pack.id, phase: "downloading", bytes_done: Math.ceil(pack.bytes_total * part), bytes_total: pack.bytes_total });
      say(.42);
      const whole = await new Promise(done => { rig.go = () => done(true); rig.stop = () => done(false); });
      Object.assign(pack, whole ? { state: "ready", bytes_done: pack.bytes_total } : { state: "partial", bytes_done: Math.ceil(pack.bytes_total * .42) });
      return { ...pack };
    }
    return invoke(command, args);
  };
};
const PC = ["qwen3.5-4b", "glimmer-30b", "qwen3.5-9b", "gemma-4-12b", "gpt-oss-20b", "qwen3.8-27b", "qwen4-35b-a3b", "own-model"], FREE = ["qwen3.5-4b", "glimmer-30b", "qwen3.5-9b", "gemma-4-12b", "qwen3.8-27b"].map(id => `${id}-uncensored`);
const app = await launch(process.argv[2] ?? "/tmp/models", { answer: () => "Understood." });
const start = async (options, list, brains, storage = {}) => {
  const opened = await app.open(options, { storage });
  // The stand-in goes in before the page's own code.
  await opened.context.addInitScript(init, [list, brains]); await opened.page.reload(); await opened.page.waitForTimeout(1200);
  const { page } = opened;
  await page.evaluate(() => document.querySelector("#first-run[open]")?.close());
  const groups = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll(".brain-group")].map(g => [g.querySelector("h3").textContent, [...g.querySelectorAll(".brain")].map(b => b.dataset.brain)])));
  const row = id => page.locator(`[data-brain="${id}"]`), press = (id, name) => row(id).getByRole("button", { name }).click();
  const gold = () => page.locator("#settings-models .oly-gold:visible").count();
  return { ...opened, groups, row, press, gold, told: () => page.evaluate(() => rig.calls.filter(c => /^pc_select|^pack_(?!list)|^pc_forget/.test(c))) };
};
try {
  const { page, errors, groups, row, press, gold, told, shot, say, lastReply } = await start({ viewport: { width: 1396, height: 889 }, reducedMotion: "reduce" }, listFor(false, ...HERS), [...PC, ...FREE]);
  // The way in from the message box.
  await page.click("#oly-more > summary"); await page.click("#change-brain"); await page.waitForSelector(".brain-pc");
  assert.equal(await page.textContent(".brain-pc"), "This PCNVIDIA GeForce RTX 4060, 8 GB32 GB of memory412 GB of free space");
  const { "Uncensored versions": apart, ...shown } = await groups(); assert.deepEqual(apart.toSorted(), FREE.toSorted()); assert.equal(await row(FREE[0]).isVisible(), false, "closed until it is asked for");
  assert.deepEqual(shown, { "On this PC": ["qwen3.5-4b"], "More to download": ["qwen3.5-9b", "glimmer-30b", "qwen3.8-27b", "qwen4-35b-a3b"], "Other models she can use": ["gpt-oss-20b", "gemma-4-12b"] });
  assert.equal(await gold(), 1); assert.match(await row("qwen3.5-9b").textContent(), /Best for this PC.*Fits your graphics card/);
  assert.match(await row("glimmer-30b").textContent(), /not for anyone under 18.*Too big for your graphics card/);
  assert.equal(await row("qwen3.5-4b").getByRole("button", { name: /Delete/ }).count(), 0, "the one in use cannot be deleted");
  assert.deepEqual(await tooWide(page, "#model-catalog, #model-catalog *"), []); await shot("pc");
  // MODELS-LOOK-1: the one in use is lit, and the bars tell quick, slower and slow apart.
  const paint = id => row(id).evaluate(node => getComputedStyle(node).backgroundColor), bars = id => row(id).locator(".brain-fit").evaluate(node => getComputedStyle(node, "::before").backgroundImage);
  assert.notEqual(await paint("qwen3.5-4b"), await paint("qwen3.5-9b")); assert.equal(await bars("qwen3.5-4b"), await bars("qwen3.5-9b"));
  assert.equal(new Set([await bars("qwen3.5-9b"), await bars("gemma-4-12b"), await bars("glimmer-30b")]).size, 3);

  // One press fetches the brain and its file for photos, and one download runs at a time.
  await press("qwen3.5-9b", /^Download/); assert.match(await row("qwen3.5-9b").textContent(), /42% · 2\.4 GB of 5\.7 GB/);
  assert.equal(await row("glimmer-30b").getByRole("button").isDisabled(), true); await shot("downloading");
  await press("qwen3.5-9b", /^Pause/); await page.waitForFunction(() => /Paused at 36%/.test(document.querySelector("#model-catalog").textContent));
  await press("qwen3.5-9b", /^Carry on/); await page.waitForTimeout(100); await page.evaluate(() => rig.go()); await page.waitForTimeout(300); await page.evaluate(() => rig.go());
  await row("qwen3.5-9b").getByRole("button", { name: /^Use/ }).waitFor(); assert.deepEqual((await groups())["On this PC"], ["qwen3.5-4b", "qwen3.5-9b"]); assert.equal(await gold(), 1);
  await press("qwen3.5-9b", /^Use/); await page.waitForFunction(() => /In use/.test(document.querySelector('[data-brain="qwen3.5-9b"]').textContent));
  assert.deepEqual((await groups())["On this PC"], ["qwen3.5-9b", "qwen3.5-4b"]); assert.equal(await gold(), 0); await shot("switched");

  // A model file of the owner's own.
  await page.getByRole("button", { name: "Choose a file…" }).click(); await row("own-model").waitFor(); assert.match(await row("own-model").textContent(), /mistral-small-q4\.gguf/);
  await press("own-model", /^Forget/); await row("own-model").waitFor({ state: "detached" });

  // An uncensored one: asked for in chat, opened, and downloaded only by a grown-up.
  await page.locator(".brain-free summary").click(); const own = row("qwen3.5-9b-uncensored"); await own.scrollIntoViewIfNeeded(); assert.match(await own.textContent(), /Qwen3\.5 9B uncensored.*It refuses almost nothing.*by Alibaba.*changed by hletrd/); await shot("uncensored");
  assert.deepEqual(await tooWide(page, "#model-catalog, #model-catalog *"), []);
  let asked = ""; const before = (await told()).length;
  await press("qwen3.5-9b-uncensored", /^Download/); const card = page.locator("dialog.ask-card[open]"); await card.waitFor(); asked = await card.textContent(); assert.equal(await card.locator("button:focus").textContent(), "Cancel"); await shot("ask-grown"); await page.keyboard.press("Escape"); await card.waitFor({ state: "detached" }); assert.match(asked, /only if you are 18 or older/); assert.equal((await told()).length, before, "nothing is fetched after a no");
  await press("qwen3.5-9b-uncensored", /^Download/); await card.getByRole("button", { name: "Download" }).click(); await page.waitForFunction(() => rig.calls.includes("pack_download qwen3.5-9b-uncensored")); assert.equal(await own.isVisible(), true, "it stays open while one comes");
  await page.evaluate(() => rig.stop()); await page.waitForTimeout(100); await page.evaluate(() => { rig.calls = rig.calls.filter(c => !c.includes("uncensored")); });

  // In plain words: switch, ask for one that is not here, download, and one that never runs here.
  const ask = async (words, answer) => { await page.keyboard.press("Escape"); await say(words); await page.waitForFunction(part => [...document.querySelectorAll("#messages .message .message-content")].at(-1)?.textContent.includes(part), answer); };
  await ask("switch to Qwen3.5 4B", "I am changing my brain."); await page.waitForFunction(() => rig.active === "qwen3.5-4b");
  await ask("switch to Glimmer1.5 30B", "Muse Glimmer 1.5 30B is not on this PC yet.");
  await page.getByRole("button", { name: "Download · 17.4 GB" }).click(); await page.waitForFunction(() => /I am downloading Muse Glimmer 1\.5 30B: 17\.4 GB, with its file for seeing photos/.test(document.querySelector("#messages").textContent)); await shot("asked"); await page.evaluate(() => rig.stop());
  await ask("download Qwen4 35B A3B", "I am downloading Qwen4 35B-A3B: 35.2 GB."); await page.evaluate(() => rig.go());
  await page.waitForFunction(() => /Say “switch to Qwen4 35B-A3B”/.test(document.body.innerText)); await ask("switch to Qwen4 35B-A3B", "I am changing my brain."); await page.waitForFunction(() => rig.active === "qwen4-35b-a3b");
  await ask("download uncensored gemma", "The uncensored versions are under Models in Settings. They are for adults only."); assert.equal(await page.getByRole("button", { name: /^Download · / }).filter({ visible: true }).count(), 0);
  await ask("use ChatGPT instead", "ChatGPT runs only on its maker's computers"); assert.match(await lastReply(), /gpt-oss 20B is by the same maker/);
  await ask("which model is best for my pc?", "Qwen3.5 9B suits this PC best."); await ask("delete the 9b", "You can delete Qwen3.5 9B under Models in Settings."); await page.getByRole("button", { name: "Open Models" }).click();
  await press("qwen3.5-9b", /^Delete/); await card.waitFor(); assert.match(await card.textContent(), /Delete Qwen3\.5 9B\? This frees 6\.6 GB/); await shot("ask-delete"); await card.getByRole("button", { name: "Delete" }).click(); await page.waitForFunction(() => /More to download/.test(document.querySelector('[data-brain="qwen3.5-9b"]').closest(".brain-group").textContent));
  assert.deepEqual(await told(), ["pack_download qwen3.5-9b", "pack_pause", "pack_download qwen3.5-9b", "pack_download vision-qwen3.5-9b", "pc_select_model qwen3.5-9b", "pc_forget_model_file own-model", "pc_select_model qwen3.5-4b", "pack_download glimmer-30b", "pack_download qwen4-35b-a3b", "pc_select_model qwen4-35b-a3b", "pack_remove qwen3.5-9b", "pack_remove vision-qwen3.5-9b"]);
  assert.deepEqual(errors, []);

  // The smallest window, in German: nothing cut off, nothing left in English.
  const small = await start({ viewport: { width: 850, height: 610 }, reducedMotion: "reduce" }, listFor(false, ...HERS), [...PC, ...FREE], { "athena.language.v1": "de" });
  await small.page.evaluate(() => document.getElementById("nav-model").click()); await small.page.waitForSelector(".brain-pc"); await small.page.waitForTimeout(400); await small.page.locator(".brain-free summary").click();
  const words = await small.page.evaluate(() => document.querySelector("#settings-models").innerText); await small.shot("small-german");
  assert.doesNotMatch(words, /\b(?:the|with|your|this|she|her|download a|free space)\b/i, words); assert.deepEqual(await tooWide(small.page, "#model-catalog, #model-catalog *"), []); assert.deepEqual(small.errors, []);

  // A phone has the two brains made for it, and switches between them.
  const phone = await start({ ...PHONE, reducedMotion: "reduce" }, listFor(true, "qwen3.5-4b", "voice-kokoro"), ["qwen3.5-2b", "qwen3.5-0.8b", "qwen3.5-4b", "qwen3.5-4b-uncensored"]);
  await phone.page.evaluate(() => document.getElementById("nav-model").click()); await phone.row("qwen3.5-0.8b").waitFor(); await phone.page.locator(".brain-free").waitFor();
  const { "Uncensored versions": freed, ...plain } = await phone.groups(); assert.deepEqual(freed.toSorted(), ["qwen3.5-4b-uncensored"]);
  assert.deepEqual(plain, { "On this phone": ["qwen3.5-4b"], "More to download": ["qwen3.5-2b", "qwen3.5-0.8b"] }); assert.equal(await phone.page.locator(".brain-pc, .brain-own, .brain-fit").count(), 0);
  await phone.press("qwen3.5-0.8b", /^Download/); await phone.page.waitForTimeout(100); await phone.page.evaluate(() => rig.go()); await phone.press("qwen3.5-0.8b", /^Use/); await phone.page.waitForFunction(() => /In use/.test(document.querySelector('[data-brain="qwen3.5-0.8b"]').textContent)); await phone.shot("phone");
  await phone.press("qwen3.5-4b", /^Use/); await phone.page.waitForFunction(() => rig.active === "qwen3.5-4b"); assert.deepEqual(await phone.told(), ["pack_download qwen3.5-0.8b", "pc_select_model qwen3.5-0.8b", "pc_select_model qwen3.5-4b"]);
  await phone.page.locator(".brain-free summary").click(); await phone.page.locator(".brain-free").scrollIntoViewIfNeeded(); await phone.page.locator(".brain-free").evaluate(e => e.scrollIntoView()); await phone.shot("phone-uncensored");
  assert.deepEqual(await tooWide(phone.page, "#model-catalog, #model-catalog *"), []); assert.deepEqual(phone.errors, []);
  console.log("Her brain is chosen, downloaded, switched and removed, on a PC and on a phone.");
} finally { await app.close(); }
