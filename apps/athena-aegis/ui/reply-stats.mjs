// PERF-STATS-1: how fast an answer ran and how much of the context
// window it used, shown in small type under each answer. The numbers
// are llama-server's own timings, checked natively (lib.rs
// reply_stats) and checked again here, so a malformed status can
// never put a wrong or absurd number on screen. They stay in memory
// for this session only (conversation-store.mjs keeps role, text,
// mode and time).

const MAX_TOKENS = 1_000_000;
const MAX_RATE = 100_000;
const MIN_CONTEXT = 4096, MAX_CONTEXT = 65536;

const count = v => Number.isSafeInteger(v) && v >= 0 && v <= MAX_TOKENS ? v : null;
const rate = v => typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= MAX_RATE ? v : null;

export function replyStats(raw) {
  if (!raw || typeof raw !== "object") return null;
  const output = count(raw.output_tokens), speed = rate(raw.tokens_per_second);
  const context = raw.context_tokens;
  if (!output || speed === null || !Number.isSafeInteger(context) ||
      context < MIN_CONTEXT || context > MAX_CONTEXT) return null;
  return Object.freeze({
    outputTokens: output,
    tokensPerSecond: speed,
    promptTokens: count(raw.prompt_tokens) ?? 0,
    cachedTokens: count(raw.cached_tokens) ?? 0,
    promptPerSecond: rate(raw.prompt_per_second) ?? 0,
    contextTokens: context,
  });
}

const n = v => v.toLocaleString("en-US");
const r = v => v >= 100 ? String(Math.round(v)) : v.toFixed(1);

/** { text, title, usedPercent } for a checked stats object. */
export function formatReplyStats(stats) {
  const used = Math.min(stats.cachedTokens + stats.promptTokens + stats.outputTokens, stats.contextTokens);
  const usedPercent = Math.round(used / stats.contextTokens * 100);
  const text = `${r(stats.tokensPerSecond)} tok/s · ${n(stats.outputTokens)} tokens · ` +
    `context ${n(used)} / ${n(stats.contextTokens)} (${usedPercent}%)`;
  const read = stats.promptTokens
    ? `Read ${n(stats.promptTokens)} new prompt tokens at ${r(stats.promptPerSecond)} tok/s`
    : "Read no new prompt tokens";
  const reused = stats.cachedTokens ? `, reused ${n(stats.cachedTokens)} from the prompt cache` : "";
  const title = `${read}${reused}. Wrote ${n(stats.outputTokens)} tokens at ${r(stats.tokensPerSecond)} tok/s. ` +
    `This chat uses ${usedPercent}% of the ${n(stats.contextTokens)}-token window on this device.`;
  return { text, title, usedPercent };
}
