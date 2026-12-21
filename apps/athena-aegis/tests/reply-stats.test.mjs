// PERF-STATS-1: the speed and context line under each answer.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { replyStats, formatReplyStats } from "../ui/reply-stats.mjs";

const raw = { output_tokens: 312, tokens_per_second: 14.25, prompt_tokens: 1520,
  cached_tokens: 300, prompt_per_second: 95.5, context_tokens: 16384 };

test("native stats become a short line and a full tooltip", () => {
  const f = formatReplyStats(replyStats(raw));
  assert.equal(f.text, "14.3 tok/s · 312 tokens · context 2,132 / 16,384 (13%)");
  assert.equal(f.usedPercent, 13);
  assert.match(f.title, /Read 1,520 new prompt tokens at 95\.5 tok\/s, reused 300 from the prompt cache\./);
  assert.match(f.title, /Wrote 312 tokens at 14\.3 tok\/s\./);
  assert.match(f.title, /13% of the 16,384-token window/);
});

test("fast rates drop the decimal; a cached-only prompt says so", () => {
  const f = formatReplyStats(replyStats({ ...raw, tokens_per_second: 152.7, prompt_tokens: 0 }));
  assert.match(f.text, /^153 tok\/s/);
  assert.match(f.title, /^Read no new prompt tokens, reused 300/);
});

test("context use never reads above 100%", () => {
  const f = formatReplyStats(replyStats({ ...raw, prompt_tokens: 900_000 }));
  assert.equal(f.usedPercent, 100);
  assert.match(f.text, /context 16,384 \/ 16,384 \(100%\)/);
});

test("anything malformed shows nothing, never a wrong number", () => {
  for (const bad of [null, undefined, "fast", 7, {},
    { ...raw, output_tokens: 0 }, { ...raw, output_tokens: -1 }, { ...raw, output_tokens: 1.5 },
    { ...raw, tokens_per_second: Infinity }, { ...raw, tokens_per_second: "14" },
    { ...raw, tokens_per_second: 1e9 }, { ...raw, context_tokens: 1024 },
    { ...raw, context_tokens: 1 << 20 }, { ...raw, context_tokens: undefined }]) {
    assert.equal(replyStats(bad), null, JSON.stringify(bad));
  }
  const partial = replyStats({ ...raw, prompt_tokens: "x", cached_tokens: -3, prompt_per_second: NaN });
  assert.deepEqual([partial.promptTokens, partial.cachedTokens, partial.promptPerSecond], [0, 0, 0]);
  assert.ok(Object.isFrozen(partial));
});

test("app.js keeps checked stats on the reply and renders them as text", () => {
  const app = readFileSync(new URL("../ui/app.js", import.meta.url), "utf8");
  assert.match(app, /const stats=replyStats\(answer\.stats\);/);
  assert.match(app, /\.\.\.\(stats\?\{stats\}:\{\}\)/);
  assert.match(app, /line\.textContent=f\.text;line\.title=f\.title;/);
  // Stats are session-only: the stored message shape is unchanged.
  const store = readFileSync(new URL("../ui/conversation-store.mjs", import.meta.url), "utf8");
  assert.doesNotMatch(store, /stats/);
});
