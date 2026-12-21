// Athena PC hardware-fit assessment (file name kept: the CI workflow check list names ui/lite-tier.mjs) (GROK-LITE-TIER-CLEANUP-1, pure logic).
// Mirrors athena.doctor.assess_pc.
//
// - Kshot, 2026-12-06: the Windows PC app and the phone app both use
//   Qwen3.5 4B, so the old Standard-vs-Lite split (PC-LITE-1) is retired.
//   There is one PC tier ("pc") and one model.
// - What stays meaningful: a RAM floor (~8 GB) and whether a discrete
//   GPU is confirmed (GPU offload vs CPU inference). Advice only.
// - Honest evidence: the 4B's battery ran in the PHONE context; no
//   PC-context battery exists yet.
// - Aegis protection is identical on every PC - gates are code, not model.
// - Malformed hardware throws.

export const PC_TIER_ID = "pc";
export const PC_MODEL_ID = "qwen3.5-4b";
export const PC_MIN_RAM_GB = 8;
export const PC_EVIDENCE =
  "phone-context battery only (PHONE-1: routing 77/80, code-fix 12/14 = 89/94); " +
  "no PC-context battery yet";
export const PC_AEGIS_NOTE = "identical on every PC - the gates are code, not model";

function isFiniteNumber(v) { return typeof v === "number" && Number.isFinite(v); }

export function assessPc(hardware) {
  if (!hardware || typeof hardware !== "object" || Array.isArray(hardware))
    throw new TypeError("pc fit needs a hardware object with ram_gb");
  const ram = hardware.ram_gb;
  if (!isFiniteNumber(ram) || ram <= 0)
    throw new TypeError("hardware ram_gb must be a positive finite number");
  const vram = hardware.vram_gb ?? null;
  if (vram !== null && (!isFiniteNumber(vram) || vram < 0))
    throw new TypeError("hardware vram_gb must be a non-negative finite number or null");
  const gpu = hardware.has_discrete_gpu ?? null;
  if (gpu !== null && typeof gpu !== "boolean")
    throw new TypeError("hardware has_discrete_gpu must be a boolean or null");

  const notes = [];
  const acceleration = gpu === true ? "gpu" : "cpu";
  notes.push(gpu === true
    ? "discrete GPU confirmed - GPU offload possible"
    : "no discrete GPU confirmed - CPU inference (slower, still supported)");
  const belowMinimum = ram < PC_MIN_RAM_GB;
  if (belowMinimum)
    notes.push(`RAM ${ram} GB is below the PC floor (${PC_MIN_RAM_GB} GB) - expect it to be tight`);
  return Object.freeze({
    tier: PC_TIER_ID,
    modelId: PC_MODEL_ID,
    acceleration,
    belowMinimum,
    notes: Object.freeze(notes),
    evidence: PC_EVIDENCE,
    aegis: PC_AEGIS_NOTE,
  });
}
