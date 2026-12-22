import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MODEL_ACTIONS,
  executeModelAction,
  planModelAction,
} from "../ui/model-manage.mjs";

// Same registry shape/values as tests/model-catalog.test.mjs: the
// shipped registry's three entries, so the execution rules are
// pinned against the real catalogue, not invented models.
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

// The native status object names the model the runtime can load.
const WIN = { platform: "windows", statusModelName: "Qwen3.8-27B" };
const ANDROID = { platform: "android", statusModelName: "Qwen3.5-0.8B" };

function recorder(result = { state: "starting" }) {
  const calls = [];
  return {
    calls,
    invoke: async (command, args) => { calls.push([command, args]); return result; },
  };
}

test("the action set is exactly the catalog's four actions", () => {
  assert.deepEqual([...MODEL_ACTIONS], ["select", "unload", "download", "promote"]);
});

test("on PC, each of Kyle's models stages the native PC switch (APP-PC-MODELS-1)", () => {
  for (const targetId of ["glimmer-30b", "qwen3.8-27b", "qwen3.5-4b"]) {
    const plan = planModelAction(REGISTRY, { ...WIN, activeModelId: null, action: "select", targetId });
    assert.equal(plan.ok, true, targetId);
    assert.equal(plan.command, "pc_select_model");
    assert.deepEqual({ ...plan.args }, { modelId: targetId });
  }
  const registry = structuredClone(REGISTRY);
  registry.models.push({ id: "qwen4-35b-a3b", name: "Qwen4 35B-A3B (Q4_K_M)", tier: "local",
    scores: null, status: "compatible" });
  const moe = planModelAction(registry, { ...WIN, activeModelId: "qwen3.5-4b", action: "select", targetId: "qwen4-35b-a3b" });
  assert.equal(moe.ok, true);
  assert.equal(moe.command, "pc_select_model");
  // Android stays on the 4B: the larger editions are refused there.
  const phone = planModelAction(registry, { ...ANDROID, activeModelId: null, action: "select", targetId: "qwen4-35b-a3b" });
  assert.equal(phone.ok, false);
  assert.match(phone.reason, /local tier/);
});

test("selecting the already-active model is refused by the catalog rule", () => {
  const plan = planModelAction(REGISTRY, { ...WIN, activeModelId: "qwen3.8-27b", action: "select", targetId: "qwen3.8-27b" });
  assert.equal(plan.ok, false);
  assert.match(plan.reason, /already the active model/);
});

test("an admissible but non-bundled model cannot be selected: nothing is fetched", () => {
  // A verified, scored, right-tier entry the catalog would allow —
  // but its files are not in this installation.
  const registry = structuredClone(REGISTRY);
  registry.models.push({
    id: "future-9b", name: "Future 9B (Q4_K_M)", tier: "local", licence: "Apache-2.0",
    size: "9.0B", quant: "Q4_K_M", scores: { "main/train": 1.0 }, status: "verified",
  });
  const plan = planModelAction(registry, { ...WIN, activeModelId: "qwen3.8-27b", action: "select", targetId: "future-9b" });
  assert.equal(plan.ok, false);
  assert.match(plan.reason, /not bundled in this installation/);
});

test("catalog-inadmissible selects keep the catalog's own reason", () => {
  const unproven = structuredClone(REGISTRY);
  unproven.models.find((m) => m.id === "glimmer-30b").id = "another-30b";
  const compatible = planModelAction(unproven, { ...WIN, activeModelId: null, action: "select", targetId: "another-30b" });
  assert.equal(compatible.ok, false);
  assert.match(compatible.reason, /compatible only/);
  const product = planModelAction(REGISTRY, {
    ...WIN, statusModelName: "Qwen3.5-4B", activeModelId: null, action: "select", targetId: "qwen3.5-4b",
  });
  assert.equal(product.ok, true); // Windows switches to the bundled Qwen3.5-4B
  assert.equal(product.command, "pc_select_model");
  const registry = structuredClone(REGISTRY);
  registry.models.push({
    id: "phone-only-3b", name: "Phone Only 3B", tier: "phone", licence: "Apache-2.0",
    size: "3.0B", quant: "Q4_K_M", scores: { "main/train": 1.0 }, status: "bundled",
  });
  const wrongTier = planModelAction(registry, { ...WIN, activeModelId: null, action: "select", targetId: "phone-only-3b" });
  assert.equal(wrongTier.ok, false);
  assert.match(wrongTier.reason, /phone tier/);
  // PHONE-LINEUP-1: the Lite status starts its bundled 0.8B
  // (unmeasured, but the only model in that APK) and refuses the
  // 4B; the standard status does the reverse.
  const phoneRegistry = structuredClone(REGISTRY);
  phoneRegistry.models.push({
    id: "qwen3.5-0.8b", name: "Qwen 3.5 0.8B (Q4_K_M)", tier: "phone", licence: "Apache-2.0",
    size: "2.0B", quant: "Q4_K_M", scores: null, status: "compatible",
  });
  const phone = planModelAction(phoneRegistry, { ...ANDROID, activeModelId: null, action: "select", targetId: "qwen3.5-0.8b" });
  assert.equal(phone.ok, true);
  assert.equal(phone.command, "start_qwen");
  const pcOnPhone = planModelAction(phoneRegistry, { ...ANDROID, activeModelId: null, action: "select", targetId: "qwen3.5-4b" });
  assert.equal(pcOnPhone.ok, false);
  const STANDARD = { platform: "android", statusModelName: "Qwen3.5-4B" };
  assert.equal(planModelAction(phoneRegistry, { ...STANDARD, activeModelId: null, action: "select", targetId: "qwen3.5-4b" }).ok, true);
  assert.equal(planModelAction(phoneRegistry, { ...STANDARD, activeModelId: null, action: "select", targetId: "qwen3.5-0.8b" }).ok, false);
});

test("unload stages stop_qwen only for the active model", () => {
  const active = planModelAction(REGISTRY, { ...WIN, activeModelId: "qwen3.8-27b", action: "unload", targetId: "qwen3.8-27b" });
  assert.equal(active.ok, true);
  assert.equal(active.command, "stop_qwen");
  const idle = planModelAction(REGISTRY, { ...WIN, activeModelId: "qwen3.8-27b", action: "unload", targetId: "glimmer-30b" });
  assert.equal(idle.ok, false);
  assert.match(idle.reason, /only the active model/);
});

test("download and promote never stage a command", () => {
  for (const targetId of ["qwen3.8-27b", "glimmer-30b", "qwen3.5-4b"]) {
    for (const action of ["download", "promote"]) {
      const plan = planModelAction(REGISTRY, { ...WIN, activeModelId: "qwen3.8-27b", action, targetId });
      assert.equal(plan.ok, false, `${action} ${targetId}`);
      assert.equal(plan.command, undefined);
    }
  }
  // Even an entry carrying its own download source is not fetched:
  // the app has no native download runner by design.
  const registry = structuredClone(REGISTRY);
  registry.models[1].download = "https://example.invalid/glimmer.gguf";
  const plan = planModelAction(registry, { ...WIN, activeModelId: null, action: "download", targetId: "glimmer-30b" });
  assert.equal(plan.ok, false);
  assert.match(plan.reason, /ship with product updates/);
});

test("unknown targets and actions are refused, not executed", () => {
  assert.equal(planModelAction(REGISTRY, { ...WIN, action: "select", targetId: "nope" }).ok, false);
  assert.equal(planModelAction(REGISTRY, { ...WIN, action: "delete", targetId: "qwen3.8-27b" }).ok, false);
});

test("execution invokes exactly the staged command, once", async () => {
  const fake = recorder();
  const plan = await executeModelAction(fake.invoke, REGISTRY,
    { ...WIN, activeModelId: null, action: "select", targetId: "qwen3.8-27b" });
  assert.equal(plan.executed, true);
  assert.deepEqual(fake.calls, [["pc_select_model", { modelId: "qwen3.8-27b" }]]);
  assert.deepEqual(plan.result, { state: "starting" });
});

test("a refusal invokes nothing", async () => {
  const fake = recorder();
  const plan = await executeModelAction(fake.invoke, REGISTRY,
    { ...WIN, activeModelId: "qwen3.8-27b", action: "promote", targetId: "glimmer-30b" });
  assert.equal(plan.ok, false);
  assert.equal(plan.executed, false);
  assert.deepEqual(fake.calls, []);
});

test("execution re-checks at call time: a stale render-time decision does not execute", async () => {
  // Render-time world: qwen3.8-27b idle, select admissible.
  const rendered = planModelAction(REGISTRY, { ...WIN, activeModelId: null, action: "select", targetId: "qwen3.8-27b" });
  assert.equal(rendered.ok, true);
  // By click time the model is already active — the executor plans
  // against the CURRENT state and refuses instead of re-invoking.
  const fake = recorder();
  const plan = await executeModelAction(fake.invoke, REGISTRY,
    { ...WIN, activeModelId: "qwen3.8-27b", action: "select", targetId: "qwen3.8-27b" });
  assert.equal(plan.ok, false);
  assert.match(plan.reason, /already the active model/);
  assert.deepEqual(fake.calls, []);
});
