import assert from "node:assert/strict";
import test from "node:test";
import { PC_EVIDENCE, PC_MODEL_ID, PC_TIER_ID, assessPc } from "../ui/lite-tier.mjs";
import * as mod from "../ui/lite-tier.mjs";

test("every machine gets the one PC tier and the 4B product model", () => {
  assert.equal(PC_MODEL_ID, "qwen3.5-4b");
  for (const hw of [
    { ram_gb: 64, vram_gb: 24, has_discrete_gpu: true },
    { ram_gb: 8, has_discrete_gpu: false }, { ram_gb: 64 }, { ram_gb: 4 },
  ]) {
    const r = assessPc(hw);
    assert.equal(r.tier, PC_TIER_ID);
    assert.equal(r.modelId, PC_MODEL_ID);
  }
});

test("the old Standard/Lite split is gone", () => {
  for (const k of ["recommendLiteTier", "STANDARD_MODEL_ID", "LITE_MODEL_ID",
    "STANDARD_MIN_RAM_GB", "STANDARD_MIN_VRAM_GB", "LITE_MIN_RAM_GB", "LITE_EVIDENCE"])
    assert.equal(k in mod, false, k);
});

test("GPU acceleration only when a discrete GPU is confirmed", () => {
  assert.equal(assessPc({ ram_gb: 32, has_discrete_gpu: true }).acceleration, "gpu");
  assert.equal(assessPc({ ram_gb: 32 }).acceleration, "cpu");
  assert.equal(assessPc({ ram_gb: 32, has_discrete_gpu: false }).acceleration, "cpu");
});

test("below the RAM floor is flagged honestly", () => {
  const r = assessPc({ ram_gb: 4 });
  assert.equal(r.belowMinimum, true);
  assert.ok(r.notes.some(s => s.includes("below the PC floor")));
  assert.equal(assessPc({ ram_gb: 8 }).belowMinimum, false);
});

test("evidence is the phone-context battery", () => {
  const r = assessPc({ ram_gb: 16 });
  assert.equal(r.evidence, PC_EVIDENCE);
  assert.ok(r.evidence.includes("phone-context") && r.evidence.includes("89/94"));
  assert.ok(r.aegis.includes("identical"));
});

test("results are frozen and malformed input throws", () => {
  const r = assessPc({ ram_gb: 16 });
  assert.ok(Object.isFrozen(r) && Object.isFrozen(r.notes));
  assert.throws(() => assessPc(null), /hardware object/);
  assert.throws(() => assessPc({}), /ram_gb/);
  assert.throws(() => assessPc({ ram_gb: -1 }), /ram_gb/);
  assert.throws(() => assessPc({ ram_gb: 16, vram_gb: "24" }), /vram_gb/);
  assert.throws(() => assessPc({ ram_gb: 16, has_discrete_gpu: "yes" }), /has_discrete_gpu/);
});
