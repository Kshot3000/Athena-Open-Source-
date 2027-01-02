// Chat progress states (APP-CHAT-UX-1): the chat must never be a
// silent dead screen while Qwen loads or generates.
//
// This module is pure presentation logic. It produces ONLY staged
// status labels and an elapsed clock — never model output. The Aegis
// property from the PR #25 review holds by construction here: no
// ungated model text can be rendered as (or inside) a progress
// indicator, because this module never receives any. The answer is
// revealed atomically, post-gate, by the caller when it arrives.
//
// Phases:
//   "loading"  — the model is starting / loading on the device
//                (cold start), distinct from generation.
//   "thinking" — the model is generating a reply.
// Stages advance with elapsed time so a long High-reasoning wait
// still reads as alive, and the final stage tells the user they can
// stop the generation instead of staring at a frozen screen.

export const PROGRESS_PHASES = Object.freeze(["loading", "thinking"]);

const STAGES = Object.freeze({
  loading: Object.freeze([
    Object.freeze({ untilMs: 3000, label: "Athena is waking up on your device…" }),
    Object.freeze({ untilMs: 15000, label: "Loading her brain into memory…" }),
    Object.freeze({ untilMs: 45000, label: "Still loading. The first start is the slowest…" }),
    Object.freeze({ untilMs: Infinity, label: "Still loading. A large brain can take a minute at the first start." }),
  ]),
  thinking: Object.freeze([
    Object.freeze({ untilMs: 3000, label: "Thinking on your device…" }),
    Object.freeze({ untilMs: 15000, label: "Working through your request…" }),
    Object.freeze({ untilMs: 45000, label: "Still thinking. Deep questions take longer…" }),
    Object.freeze({ untilMs: Infinity, label: "Still working — you can press Stop at any time." }),
  ]),
});

export function formatElapsed(elapsedMs) {
  const totalSeconds = Math.max(0, Math.floor(Number(elapsedMs) / 1000) || 0);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return minutes + ":" + String(seconds).padStart(2, "0");
}

// progressFor(elapsedMs, phase) -> { phase, stageIndex, label, elapsed }
// Unknown phases fall back to "thinking" (generation is the common
// wait); negative/NaN elapsed clamps to 0.
//
// `step` is what the runtime really reports (RELIABLE-1): counts of prompt
// tokens read or reasoning tokens used, never text. Its share fills the ring
// around the core. Without one, `share` is null and only the stages speak.
const STEPS = Object.freeze({
  reading: share => `Reading everything so far, ${Math.round(share * 100)}%`,
  reasoning: share => `Thinking, ${Math.round(share * 100)}% of its limit used`,
});

export function progressFor(elapsedMs, phase = "thinking", step = null) {
  const phaseName = PROGRESS_PHASES.includes(phase) ? phase : "thinking";
  const elapsed = Math.max(0, Number(elapsedMs) || 0);
  const stages = STAGES[phaseName];
  let stageIndex = stages.findIndex((s) => elapsed < s.untilMs);
  if (stageIndex < 0) stageIndex = stages.length - 1;
  const known = phaseName === "thinking" && Object.hasOwn(STEPS, step?.phase ?? "") && step.total > 0 && step.done >= 0;
  const share = known ? Math.min(1, step.done / step.total) : null;
  return Object.freeze({
    phase: phaseName,
    stageIndex,
    share,
    label: known ? STEPS[step.phase](share) : stages[stageIndex].label,
    elapsed: formatElapsed(elapsed),
  });
}
