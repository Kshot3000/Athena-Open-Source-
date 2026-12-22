// PHONE-SPEED-1 (Kyle, 2026-12-12: the 0.8B was far too slow on his
// Fold7). The audit found every phone turn carried the web tool
// schemas plus the template's tool boilerplate (~900 prompt tokens
// before the owner's words), because weather/web permissions default
// to "ask" and the app offered tools whenever a grant existed.
//
// On the phone, tools are now offered only when the message itself
// asks for something a tool does: weather, a URL or web page, a
// shared folder/file, writing a file, or an explicit tool request.
// A short follow-up to a turn that really used a tool keeps them
// ("and tomorrow?"). Ordinary chat sends no schemas at all. The PC
// path is unchanged. This gate only decides whether schemas are
// OFFERED; grants, per-call approval and the native scope checks
// still govern anything that runs.

const TOOL_INTENT = [
  // Current facts and spoken lookup requests often omit the word "web".
  /\b(latest|breaking news|current(ly)?|today['’]?s|last night|yesterday|right now|recent news|look up|google|fact.check)\b/i,
  /\b(who|what|when|where|how|is|are|did|does)\b.*\b(today|tonight|this week|this month|now)\b/i,
  /\b(on sale|in stock|store hours|near me|nearby|open now|restaurant|best price|how much does .* cost)\b/i,
  // Weather / forecast.
  /\b(weather|forecast|temperature|rain|raining|snow|snowing|storm|sunny|cloudy|humid|wind chill|heat index)\b/i,
  /\bhow (hot|cold|warm)\b/i,
  // A URL, a named page, or fetching the web.
  /https?:\/\/\S+/i,
  /\bwww\.\S+/i,
  /\b(fetch|open|check|read|look at|summari[sz]e)\b[^.]{0,60}\b(website|web ?page|site|url|link|page)\b/i,
  /\b(web ?fetch|online|internet|web)\b[^.]{0,40}\b(check|fetch|look|read|search|find)\b/i,
  /\b(check|fetch|look|read|search|find)\b[^.]{0,40}\b(online|internet|the web)\b/i,
  // Shared folders and files.
  /\b(folder|folders|directory|shared files?)\b/i,
  /\b(read|open|search|list|find|check|look in|look at)\b[^.]{0,60}\b(file|files|document|documents|notes?\.|txt|md|csv|json)\b/i,
  /\b[\w.-]+\.(txt|md|csv|json|log|py|js|mjs|rs|toml|ya?ml)\b/i,
  // Writing a real file (not "write a poem").
  /\b(write|save|create|make)\b[^.]{0,60}\b(file|note|document)\b/i,
  // Something better seen than told (SHOW-VIEW-1).
  /\b(molecules?|molecular|constellations?|night sky|full moon|eclipse|meteor shower)\b/i,
  /\b(plot|graph|curve|parabola|sine wave)\b/i,
  /\bshow me\b/i,
  // Explicit.
  /\b(use|using|call)\b[^.]{0,30}\btools?\b/i,
  /\btool call\b/i,
];

export function phoneToolIntent(text, { previousUsedTools = false } = {}) {
  const message = String(text ?? "").trim();
  if (!message) return false;
  if (TOOL_INTENT.some(pattern => pattern.test(message))) return true;
  // A brief follow-up to a real tool turn probably needs the tool
  // again; a long new topic does not get schemas on that excuse.
  return previousUsedTools && message.length <= 120;
}

// The native layer returns the server's own timings for the turn
// (llama.cpp `timings`: prompt_n processed + cache_n reused,
// prompt_per_second, predicted_per_second) plus a natively measured
// first-token time. Render only what was actually measured; never
// invent a speed. Returns "" when nothing was measured.
export function formatTurnTimings(timings) {
  if (!timings || typeof timings !== "object") return "";
  const num = value => (Number.isFinite(value) && value > 0 ? value : null);
  const processed = num(timings.prompt_tokens);
  const cached = Number.isFinite(timings.cached_tokens) && timings.cached_tokens >= 0
    ? timings.cached_tokens : null;
  const parts = [];
  if (processed !== null || cached) {
    const total = (processed ?? 0) + (cached ?? 0);
    parts.push(`prompt ${total} tokens${cached ? ` (${cached} cached)` : ""}`);
  }
  const promptSpeed = num(timings.prompt_per_second);
  if (promptSpeed) parts.push(`prompt ${Math.round(promptSpeed)} tok/s`);
  const decode = num(timings.predicted_per_second);
  if (decode) parts.push(`decode ${decode >= 10 ? Math.round(decode) : decode.toFixed(1)} tok/s`);
  const ttft = num(timings.first_token_ms);
  if (ttft) parts.push(`first token ${(ttft / 1000).toFixed(1)}s`);
  return parts.length ? `Last turn: ${parts.join(" · ")}.` : "";
}
