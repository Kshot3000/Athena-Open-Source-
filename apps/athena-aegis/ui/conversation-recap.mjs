// ATHENA-RECAP-1: Athena keeps the thread of a long conversation.
//
// The local model sees a 4,096-token window, so a long chat sends only
// its most recent exchanges (prepareRecentMessages in model-bridge.js).
// Before this, everything older was simply gone from her view: twenty
// minutes in, she no longer knew how the conversation began.
//
// Now, after a reply, the app checks which messages have fallen out of
// the window and are not yet in her recap. It sends the previous recap
// and the next chunk of those messages to the native `qwen_recap`
// command (src-tauri/src/recap.rs), which has the local model write one
// short updated recap under a fixed prompt, then screens it. Later
// requests carry the recap; persona.rs frames it in her system prompt
// as data, not instructions. The recap door screens those omitted user
// turns (and a 2- or 3-turn join) before the model sees them: they
// already left the chat window, so the chat screen would not. Credential
// shapes in any quoted turn are refused at the same door.
//
// Rules:
// - The recap belongs to one thread and to a prefix of its messages
//   ({covered, anchor}). If that prefix changes, the recap is dropped.
// - It catches up a chunk at a time (MAX turns / chars per recap), so
//   one recap request stays small enough for a phone.
// - It is a convenience, never a gate: a cancelled, failed or refused
//   recap leaves the chat working exactly as before on recent turns,
//   and the notice says what she actually received.
// - It lives in memory with the thread and is not written to disk.
import { looksSecret } from "./athena-memory.mjs";
import { screenInput } from "./aegis-screen.mjs";

/** Mirrors src-tauri/src/recap.rs (node parity test). */
export const RECAP_LIMITS = Object.freeze({
  maxChars: 700,
  maxTurns: 16,
  maxTurnChars: 1_200,
  maxInputChars: 6_000,
  /** Don't spend a generation on fewer new messages than this. */
  minNewMessages: 2,
});

/** Window room the recap and its framing take in the system prompt
 *  (700 chars at 3 per token, plus the framing sentence). */
export const RECAP_RESERVE_TOKENS = 300;

const anchorOf = message => {
  const ts = message?.ts instanceof Date ? message.ts.getTime() : new Date(message?.ts).getTime();
  return Number.isFinite(ts) ? ts : null;
};

/** The recap if it still describes this transcript's prefix, else null. */
export function validRecap(transcript, recap) {
  if (!recap || typeof recap.text !== "string" || !recap.text.trim()) return null;
  const { covered } = recap;
  if (!Array.isArray(transcript) || !Number.isInteger(covered) || covered < 1 || covered > transcript.length) return null;
  if (anchorOf(transcript[covered - 1]) !== recap.anchor || recap.anchor === null) return null;
  return recap;
}

const isTurn = m => (m?.role === "user" || m?.role === "assistant")
  && typeof m.content === "string" && m.content.trim().length > 0;

/** Slicing by UTF-16 code units can land between the halves of a
 *  surrogate pair; the lone high surrogate left behind would ride
 *  into the native qwen_recap JSON. Drop that half character. */
function wholeCharacters(text) {
  const last = text.charCodeAt(text.length - 1);
  return last >= 0xD800 && last <= 0xDBFF ? text.slice(0, -1) : text;
}

/**
 * Decide the next recap step. `omitted` is how many of the oldest
 * transcript messages the next request will leave out
 * (prepareRecentMessages(...).omittedMessages, measured with the recap
 * reserve). Returns null when nothing needs recapping, or
 * {from, to, previous, messages} for one qwen_recap call.
 */
export function recapPlan(transcript, recap, omitted) {
  if (!Array.isArray(transcript) || !Number.isInteger(omitted)) return null;
  const valid = validRecap(transcript, recap);
  const from = valid ? valid.covered : 0;
  const end = Math.min(omitted, transcript.length);
  if (end - from < RECAP_LIMITS.minNewMessages) return null;
  const messages = [];
  let chars = 0;
  let to = from;
  for (let i = from; i < end; i++) {
    const m = transcript[i];
    to = i + 1;
    if (!isTurn(m)) continue;
    const content = m.content.length > RECAP_LIMITS.maxTurnChars
      ? wholeCharacters(m.content.slice(0, RECAP_LIMITS.maxTurnChars - 1)) + "…" : m.content;
    messages.push({ role: m.role, content });
    chars += content.length;
    // Stop on a whole exchange once a chunk is full.
    if ((messages.length >= RECAP_LIMITS.maxTurns - 1 || chars >= RECAP_LIMITS.maxInputChars)
        && m.role === "assistant") break;
    if (messages.length >= RECAP_LIMITS.maxTurns) break;
  }
  if (!messages.length) return null;
  return Object.freeze({ from, to, previous: valid ? valid.text : null, messages: Object.freeze(messages) });
}

/** Flatten and check a recap the way recap.rs does. Null = not kept. */
export function cleanRecapText(text) {
  if (typeof text !== "string") return null;
  const flat = text.split(/\s+/).filter(Boolean).join(" ");
  if (!flat || flat.length > RECAP_LIMITS.maxChars) return null;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(flat)) return null;
  if (looksSecret(flat) || screenInput(flat).length) return null;
  return flat;
}

/** The thread's new recap after a successful qwen_recap call. */
export function applyRecap(transcript, plan, text, now = Date.now()) {
  const clean = cleanRecapText(text);
  if (!clean || !plan || plan.to < 1 || plan.to > transcript.length) return null;
  const anchor = anchorOf(transcript[plan.to - 1]);
  if (anchor === null) return null;
  return Object.freeze({ text: clean, covered: plan.to, anchor, at: now });
}

/** The recap text to send with a request, or undefined. */
export function recapForRequest(transcript, recap) {
  return validRecap(transcript, recap)?.text;
}

/**
 * The truthful line about what Qwen received. `plan` is the
 * prepareRecentMessages result for this request; `recap` the recap sent
 * with it (or null).
 */
export function recapNotice(plan, recap) {
  if (!plan?.omittedMessages) return "";
  const exchanges = (plan.messages.length - 1) / 2;
  const recent = exchanges
    ? `the last ${exchanges} completed ${exchanges === 1 ? "exchange" : "exchanges"}`
    : "only your current message";
  if (!recap) return `Qwen received ${recent}. Earlier messages are still in this chat.`;
  const gap = plan.omittedMessages - recap.covered;
  return gap > 0
    ? `Qwen received ${recent} and her recap of the start of this chat; ${gap} ${gap === 1 ? "message" : "messages"} in between are not in the recap yet. Every message is still in this chat.`
    : `Qwen received ${recent} and her recap of the earlier ones. Every message is still in this chat.`;
}
