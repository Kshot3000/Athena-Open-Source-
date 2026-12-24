import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  BIG_MODEL_ID,
  BRAINS,
  LITE_MODEL_ID,
  MODEL_STATUSES,
  OWN_MODEL_ID,
  PC_MODEL_IDS,
  PHONE_MODEL_ID,
  activeModelIdFor,
  bestBrain, isUncensored,
  brainNamed,
  catalogView,
  fitOf,
  scoreSummary,
  tierForPlatform,
  validateRegistryEntry,
  withOwnModel,
  withPhoneChoices,
} from "../ui/model-catalog.mjs";

// Mirrors the shipped athena/models.json shape and values (ids,
// tiers, statuses, score presence) so the catalog rules are pinned
// against the real registry's three entries, not invented ones.
const REGISTRY = {
  version: 1,
  default: "qwen3.8-27b",
  models: [
    {
      id: "qwen3.8-27b",
      name: "Qwen 3.8 27B (Q4_K_M)",
      tier: "local",
      licence: "Apache-2.0",
      size: "27.3B",
      quant: "Q4_K_M",
      scores: { "main/train": 1.0, "adversarial/train": 0.833 },
      status: "bundled",
    },
    {
      id: "glimmer-30b",
      name: "Muse Glimmer 30B (KQuant Q4_K_M)",
      tier: "local",
      licence: "Apache-2.0",
      size: "27.9B",
      quant: "Q4_K_M",
      scores: null,
      status: "compatible",
    },
    {
      id: "qwen3.5-4b",
      name: "Qwen 3.5 4B (Q4_K_M)",
      tier: "phone",
      licence: "Apache-2.0",
      size: "4.0B",
      quant: "Q4_K_M",
      scores: { "main/train": 1.0, "triage/train": 1.0 },
      status: "bundled",
    },
  ],
};

test("platforms map to the registry tiers the app serves", () => {
  assert.equal(tierForPlatform("windows"), "local");
  assert.equal(tierForPlatform("android"), "phone");
  assert.deepEqual([...MODEL_STATUSES], ["bundled", "verified", "compatible"]);
});

test("the catalog lists every registry entry in order, with default and active marked", () => {
  const rows = catalogView(REGISTRY, { platform: "windows", activeModelId: "qwen3.8-27b" });
  assert.deepEqual(rows.map((r) => r.id), ["qwen3.8-27b", "glimmer-30b", "qwen3.5-4b"]);
  assert.equal(rows[0].isDefault, true);
  assert.equal(rows[0].isActive, true);
  assert.equal(rows[1].isDefault, false);
  assert.equal(rows[2].isActive, false);
});

test("on PC the product 4B is selectable, and other phone-tier models are not", () => {
  const registry = {
    ...REGISTRY,
    models: [...REGISTRY.models, {
      id: "phone-only-3b", name: "Phone Only 3B", tier: "phone",
      licence: "Apache-2.0", size: "3.0B", quant: "Q4_K_M",
      scores: { "main/train": 1.0 }, status: "bundled",
    }],
  };
  const rows = catalogView(registry, { platform: "windows" });
  assert.equal(rows[0].actions.select.allowed, true);
  assert.equal(rows[2].actions.select.allowed, true); // qwen3.5-4b, the PC bundle
  assert.equal(rows[3].actions.select.allowed, false);
  assert.match(rows[3].actions.select.reason, /phone tier/);
});

test("each Android edition selects only the model it carries", () => {
  // PHONE-LINEUP-1: standard carries the 4B, Lite the 0.8B (startable
  // though its battery is unlogged — named as such, promoted
  // nowhere). The native status name says which edition this is.
  const registry = {
    ...REGISTRY,
    models: [...REGISTRY.models, {
      id: "qwen3.5-0.8b", name: "Qwen 3.5 0.8B (Q4_K_M)", tier: "phone",
      licence: "Apache-2.0", size: "2.0B", quant: "Q4_K_M",
      scores: null, status: "compatible",
    }],
  };
  const standard = catalogView(registry, { platform: "android", statusModelName: "Qwen3.5-4B" });
  assert.equal(standard[2].actions.select.allowed, true); // the 4B phone Athena
  assert.equal(standard[3].actions.select.allowed, false);
  assert.match(standard[3].actions.select.reason, /not in this edition/);
  assert.equal(catalogView(registry, { platform: "android" })[2].actions.select.allowed, true); // no status yet: standard default
  const rows = catalogView(registry, { platform: "android", statusModelName: "Qwen3.5-0.8B" });
  assert.equal(rows[3].actions.select.allowed, true);
  assert.match(rows[3].actions.select.reason, /bundled in this installation.*not been logged/);
  assert.equal(rows[3].actions.promote.allowed, false);
  assert.equal(rows[2].actions.select.allowed, false); // 4B not in the Lite APK
  assert.match(rows[2].actions.select.reason, /not in this edition/);
  assert.equal(rows[0].actions.select.allowed, false);
  assert.match(rows[0].actions.select.reason, /local tier/);
});

test("a compatible model with no logged battery can never be selected", () => {
  const registry = structuredClone(REGISTRY);
  registry.models[1].id = "another-30b";
  const rows = catalogView(registry, { platform: "windows" });
  assert.equal(rows[1].actions.select.allowed, false);
  assert.match(rows[1].actions.select.reason, /compatible only/);
  assert.equal(rows[1].scores, null);
});

test("a verified-status model without scores is still not selectable", () => {
  const registry = {
    default: null,
    models: [{ id: "m", name: "M", tier: "local", scores: null, status: "verified" }],
  };
  const rows = catalogView(registry, { platform: "windows" });
  assert.equal(rows[0].actions.select.allowed, false);
  assert.match(rows[0].actions.select.reason, /no eval scores/);
});

test("the active model cannot be re-selected, and only it can be unloaded", () => {
  const rows = catalogView(REGISTRY, { platform: "windows", activeModelId: "glimmer-30b" });
  assert.equal(rows[1].actions.select.allowed, false);
  assert.match(rows[1].actions.select.reason, /already the active model/);
  assert.equal(rows[1].actions.unload.allowed, true);
  assert.equal(rows[0].actions.unload.allowed, false);
});

test("download needs a source carried by the registry entry itself", () => {
  const rows = catalogView(REGISTRY, { platform: "windows" });
  for (const row of rows) {
    assert.equal(row.actions.download.allowed, false);
    assert.match(row.actions.download.reason, /product updates/);
  }
  const withSource = {
    default: null,
    models: [{
      id: "m", name: "M", tier: "local", status: "verified",
      scores: { "main/train": 1.0 }, download: "https://example.com/m.gguf",
    }],
  };
  assert.equal(catalogView(withSource, {})[0].actions.download.allowed, true);
});

test("promotion to a default is never offered from the app", () => {
  const rows = catalogView(REGISTRY, { platform: "windows" });
  for (const row of rows) assert.equal(row.actions.promote.allowed, false);
  assert.match(rows[1].actions.promote.reason, /eval-gated/);
  assert.match(rows[0].actions.promote.reason, /already the registry default/);
});

test("score summaries count splits and average honestly", () => {
  assert.equal(scoreSummary(null), null);
  assert.equal(scoreSummary({}), null);
  assert.deepEqual(scoreSummary({ a: 1.0, b: 0.5 }), { splits: 2, perfect: 1, mean: 0.75 });
  const rows = catalogView(REGISTRY, {});
  assert.deepEqual(rows[0].scores, { splits: 2, perfect: 1, mean: 0.917 });
});

test("malformed registry data fails loudly instead of rendering", () => {
  assert.throws(() => catalogView(null), /Registry is unreadable/);
  assert.throws(() => catalogView({ models: "nope" }), /Registry is unreadable/);
  assert.throws(
    () => catalogView({ models: [{ id: "m", name: "M", tier: "local", status: "mystery" }] }),
    /Registry entry is unreadable/,
  );
  assert.throws(
    () => validateRegistryEntry({ id: "m", name: "M", tier: "local", status: "bundled", scores: { a: 2 } }),
    /Registry entry is unreadable/,
  );
});

test("the native status display name resolves to the active registry id", () => {
  assert.equal(activeModelIdFor(REGISTRY, "Qwen3.8-27B"), "qwen3.8-27b");
  assert.equal(activeModelIdFor(REGISTRY, "Qwen3.5-4B"), "qwen3.5-4b");
  assert.equal(activeModelIdFor(REGISTRY, "Some Other Model"), null);
  assert.equal(activeModelIdFor(REGISTRY, ""), null);
  assert.equal(activeModelIdFor(REGISTRY, null), null);
  assert.throws(() => activeModelIdFor(null, "Qwen3.8-27B"), /Registry is unreadable/);
});

test("the bundled registry snapshot renders through the real catalog rules", () => {
  // ui/model-registry.json is the snapshot the sidebar ships; the
  // repo-level python test pins it equal to athena/models.json.
  const snapshot = JSON.parse(readFileSync(new URL("../ui/model-registry.json", import.meta.url), "utf8"));
  const rows = catalogView(snapshot, {
    platform: "windows",
    activeModelId: activeModelIdFor(snapshot, "Qwen3.5-4B"),
  });
  assert.deepEqual(rows.map((r) => r.id), ["qwen4-35b-a3b", "qwen3.8-27b", "glimmer-30b", "qwen3.5-4b", "qwen3.5-2b", "qwen3.5-0.8b", "qwen3.5-9b", "gemma-4-12b", "gpt-oss-20b",
    ...["qwen4-35b-a3b", "qwen3.8-27b", "glimmer-30b", "qwen3.5-9b", "gemma-4-12b", "gpt-oss-20b", "qwen3.5-4b", "qwen3.5-2b", "qwen3.5-0.8b"].map(id => `${id}-uncensored`)]);
  for (const row of rows.slice(6, -2)) { assert.equal(row.actions.select.allowed, true, row.id); assert.equal(row.scores, null); }
  assert.equal(rows[0].isDefault, false); // Qwen4 stays listed; product model is Qwen3.5 4B (Kshot 2026-12-06)
  assert.equal(rows[0].isActive, false);
  // APP-PC-MODELS-1 (Kyle 2026-12-08): on PC the owner may choose Qwen4
  // 35B-A3B, Qwen3.8 27B and Glimmer (own GGUF or download); scores stay null and unclaimed.
  assert.equal(rows[0].actions.select.allowed, true);
  assert.match(rows[0].actions.select.reason, /model file of your own/);
  assert.equal(rows[0].scores, null);
  assert.equal(rows[1].isDefault, false);
  assert.equal(rows[1].isActive, false);
  assert.equal(rows[1].actions.select.allowed, true);
  assert.equal(rows[2].actions.select.allowed, true); // GLIMMER-APP-1: the recommended big brain
  assert.equal(rows[2].id, BIG_MODEL_ID);
  assert.equal(rows[2].scores, null); // still unclaimed (issue #116)
  assert.equal(rows[3].isDefault, true);
  assert.equal(rows[3].isActive, true);
  assert.equal(rows[3].actions.select.allowed, false); // already active
  assert.equal(rows[3].actions.unload.allowed, true);
  const idle = catalogView(snapshot, { platform: "windows", activeModelId: null });
  assert.equal(idle[3].actions.select.allowed, true); // 4B is the product model on PC too
  for (const row of rows) assert.equal(row.actions.promote.allowed, false);
  // PHONE-LINEUP-1 (Kyle, 2026-12-12 13:41-13:42 CST): the 4B is the
  // standard phone Athena; the 0.8B is the Lite bundle, registered
  // honestly — compatible, battery not logged, never the default.
  assert.equal(rows[4].status, "compatible");
  assert.equal(rows[4].scores, null);
  assert.equal(rows[4].isDefault, false);
  assert.equal(rows[4].actions.select.allowed, false); // not in the PC installer
  const phoneIdle = catalogView(snapshot, { platform: "android", activeModelId: null, statusModelName: "Qwen3.5-4B" });
  assert.equal(phoneIdle[3].actions.select.allowed, true); // standard 4B
  assert.equal(phoneIdle[4].actions.select.allowed, false);
  const liteIdle = catalogView(snapshot, { platform: "android", activeModelId: null, statusModelName: "Qwen3.5-0.8B" });
  assert.equal(liteIdle[5].actions.select.allowed, true);
  assert.match(liteIdle[5].actions.select.reason, /not been logged/);
  assert.equal(liteIdle[3].actions.select.allowed, false); // 4B not in the Lite APK
  const phoneRows = catalogView(snapshot, { platform: "android", activeModelId: "qwen3.5-0.8b" });
  assert.equal(phoneRows[5].isActive, true);
  assert.equal(phoneRows[5].actions.unload.allowed, true);
  assert.equal(phoneRows[3].isActive, false);
  assert.deepEqual(snapshot.models[0].roles, ["pc"]);
  assert.deepEqual(snapshot.models[3].roles, ["pc-lite", "phone"]);
  assert.deepEqual(snapshot.models[4].roles, ["phone"]);
  assert.deepEqual(snapshot.models[5].roles, ["phone-fallback"]);
  assert.equal(phoneRows[3].isDefault, true); // registry default stays the 4B
  assert.equal(phoneRows[0].actions.select.allowed, false); // local tier on phone
  assert.equal(activeModelIdFor(snapshot, "Qwen3.5-0.8B"), "qwen3.5-0.8b");
  assert.equal(phoneRows[1].actions.select.allowed, false); // Android stays on the 4B
});

const GIB = 1024 ** 3;
const pc = (memory, video = 0, dedicated = true) => ({ memory: memory * GIB, free: 500e9, card: video ? { name: "Card", bytes: video * GIB, dedicated } : null, asked: true });

test("the native list and this one name the same brains", () => {
  const rust = readFileSync(new URL("../src-tauri/src/pc_models.rs", import.meta.url), "utf8");
  const ids = [...rust.split("pub const PC_MODELS")[1].split("\n];")[0].matchAll(/\bid: (?:"([^"]+)"|(\w+))/g)].map(m => m[1] ?? new RegExp(`${m[2]}: &str = "([^"]+)"`).exec(rust)[1]);
  assert.deepEqual([...PC_MODEL_IDS].sort(), ids.sort());
  // Kyle's line-up, 2026-12-23: four for a PC, two for a phone, then the 2B for the phone (PHONE-2B-1).
  assert.deepEqual(Object.keys(BRAINS).filter(id => BRAINS[id].hers).sort(), ["glimmer-30b", "qwen3.5-0.8b", "qwen3.5-2b", "qwen3.5-4b", "qwen3.8-27b", "qwen4-35b-a3b"]);
});

test("the standard phone app switches between its brains, the Lite app has one", () => {
  const snapshot = JSON.parse(readFileSync(new URL("../ui/model-registry.json", import.meta.url), "utf8"));
  const allowed = (registry, statusModelName) => catalogView(registry, { platform: "android", activeModelId: activeModelIdFor(registry, statusModelName), statusModelName })
    .filter(r => r.actions.select.allowed).map(r => r.id);
  const both = withPhoneChoices(snapshot, [{ id: PHONE_MODEL_ID }, { id: LITE_MODEL_ID }, { id: "qwen3.5-4b" }]), lite = withPhoneChoices(snapshot, [{ id: LITE_MODEL_ID }]);
  assert.deepEqual(allowed(both, "Qwen3.5-4B"), [PHONE_MODEL_ID, LITE_MODEL_ID]);
  assert.deepEqual(allowed(both, "Qwen3.5-0.8B"), ["qwen3.5-4b", PHONE_MODEL_ID]);
  assert.deepEqual(allowed(both, "Qwen3.5-2B"), ["qwen3.5-4b", LITE_MODEL_ID]);
  assert.deepEqual(allowed(lite, "Qwen3.5-0.8B"), []);
  assert.equal(snapshot.phone_choices, undefined, "the shipped list is not changed");
});

test("how a brain fits a PC comes from its size and the memory there", () => {
  const nine = 6.6e9, gemma = 7.2e9, oss = 12.1e9;
  assert.equal(fitOf("qwen3.5-9b", nine, pc(16, 8)), "card");
  assert.equal(fitOf("gemma-4-12b", gemma, pc(16, 7.9)), "near");
  assert.equal(fitOf("gpt-oss-20b", oss, pc(32, 8)), "shared");
  assert.equal(fitOf("glimmer-30b", 17.4e9, pc(32, 8)), "slow");
  assert.equal(fitOf("glimmer-30b", 17.4e9, pc(16, 8)), "big");
  assert.equal(fitOf("qwen3.5-9b", nine, pc(16)), "slow");
  assert.equal(fitOf("qwen3.5-9b", nine, pc(16, 8, false)), "slow", "built-in graphics share the PC's memory");
  assert.equal(fitOf("qwen3.5-9b", nine, null), "");
});

test("one brain is pointed out for each PC", () => {
  assert.deepEqual([pc(32, 24), pc(64, 12), pc(16, 12), pc(16, 7.99), pc(16, 6), pc(64), null].map(bestBrain),
    [BIG_MODEL_ID, "qwen4-35b-a3b", "qwen3.5-9b", "qwen3.5-9b", "qwen3.5-4b", "qwen3.5-4b", "qwen3.5-4b"]);
});

test("a brain is known by what people call it", () => {
  for (const [said, id] of [["Glimmer", "glimmer-30b"], ["Glimmer 1.5 30B", "glimmer-30b"], ["Muse Glimmer 1.5 30B", "glimmer-30b"], ["Qwen4", "qwen4-35b-a3b"], ["Qwen4 35B-A3B", "qwen4-35b-a3b"], ["Qwen4 35B A3B", "qwen4-35b-a3b"], ["Glimmer1.5 30B", "glimmer-30b"],
    ["Qwen3.8 27B", "qwen3.8-27b"], ["qwen 3.8", "qwen3.8-27b"], ["Qwen3.5 4B", "qwen3.5-4b"], ["Qwen3.5 0.8B", LITE_MODEL_ID], ["Qwen3.5 2B", PHONE_MODEL_ID], ["the 2B model", PHONE_MODEL_ID], ["Qwen3.5 9B", "qwen3.5-9b"], ["gemma", "gemma-4-12b"], ["the Google model", null], ["Google\u2019s model", "gemma-4-12b"],
    ["gpt-oss 20B", "gpt-oss-20b"], ["GPT OSS", "gpt-oss-20b"], ["my own model", OWN_MODEL_ID], ["my", null], ["qwen", null], ["gemstone", null], ["", null]]) assert.equal(brainNamed(said), id, said);
  for (const id of Object.keys(BRAINS)) if (id !== OWN_MODEL_ID) assert.equal(brainNamed(BRAINS[id].name), id, "each goes by the name on its row");
});

test("the owner's own file joins the list only while there is one", () => {
  const own = withOwnModel(REGISTRY, [{ id: OWN_MODEL_ID, source: "owner_file" }]);
  assert.equal(own.models.at(-1).id, OWN_MODEL_ID);
  assert.equal(catalogView(own, { platform: "windows" }).at(-1).actions.select.allowed, true);
  assert.equal(activeModelIdFor(own, "Your own model"), OWN_MODEL_ID);
  assert.equal(withOwnModel(own, [{ id: OWN_MODEL_ID, source: "missing" }]).models.length, REGISTRY.models.length);
});

test("an uncensored brain is only ever picked by its owner", () => {
  const snapshot = JSON.parse(readFileSync(new URL("../ui/model-registry.json", import.meta.url), "utf8")), free = Object.keys(BRAINS).filter(isUncensored);
  assert.equal(free.length, 9);
  for (const id of free) {
    const own = id.replace("-uncensored", "");
    assert.ok(BRAINS[own] && BRAINS[id].from && !BRAINS[id].hers && BRAINS[id].split === BRAINS[own].split, id);
    assert.equal(brainNamed(`uncensored ${BRAINS[own].name}`), id);
  }
  for (const memory of [8, 16, 32, 64, 128]) for (const video of [0, 8, 12, 24, 48]) assert.equal(isUncensored(bestBrain(pc(memory, video))), false);
  // The name the app reports finds the row of the version that runs, not of the other one.
  for (const [name, id] of [["Qwen3.5-4B", "qwen3.5-4b"], ["Qwen3.5-4B uncensored", "qwen3.5-4b-uncensored"], ["Muse Glimmer 1.5 30B uncensored", "glimmer-30b-uncensored"], ["Qwen3.5-0.8B uncensored", "qwen3.5-0.8b-uncensored"]]) assert.equal(activeModelIdFor(snapshot, name), id);
  assert.equal(brainNamed("my uncensored model"), null); assert.equal(brainNamed("uncensored"), null);
});
