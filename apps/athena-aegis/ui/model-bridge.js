/**
 * Qwen-first IPC bridge.
 *
 * No HTTP URLs, third-party model providers, API keys in the renderer,
 * external inference services, or silent fallback to a hosted model.
 * All model operations occur in the native Tauri Rust process and are
 * restricted to the edition's approved local Qwen runtime.
 */

import { replyLanguage } from "./language.mjs";
import { screenInput } from "./aegis-screen.mjs";
import { executeModelAction } from "./model-manage.mjs";
import { isHubId, readFound, readHubBrain, readSizes } from "./hub-models.mjs";
import { isReasoningLevel, MAX_OUTPUT_TOKENS } from "./reasoning.mjs";
import { MEMORY_LIMITS, looksSecret } from "./athena-memory.mjs";
import { EARLIER_LIMITS } from "./earlier-chats.mjs";
import { noticeOutcome } from "./reminder-notices.mjs";
import { takeFileTurn } from "./file-turn.mjs";

export const MODES = Object.freeze(["athena", "aegis"]);

export function nativeAvailable() {
  return typeof globalThis.__TAURI__?.core?.invoke === "function";
}

async function nativeCall(command, args = {}) {
  if (!nativeAvailable()) {
    throw new Error("This browser preview cannot run Qwen. Install an approved native app with its bundled model.");
  }
  return globalThis.__TAURI__.core.invoke(command, args);
}

export function modelForPlatform(platform) {
  // PHONE-LINEUP-1 (Kyle, 2026-12-12 13:41-13:42 CST): the standard
  // phone Athena and the PC both bundle Qwen3.5-4B; the Lite phone
  // edition bundles the 0.8B. This is only the pre-status name — the
  // native status replaces it with the edition's own model once it
  // answers, and the catalog keys off that status name.
  void platform;
  return "Qwen3.5-4B";
}

/**
 * The status object is a trust boundary: the UI renders it without
 * further checks (platform.toUpperCase(), model/state text), so a
 * malformed native reply would crash rendering with a TypeError
 * instead of reaching the app's designed error state. Validate the
 * shape here, like chatWithQwen validates its result. `description`
 * is optional (the UI falls back when it is absent) but must be a
 * string when present.
 */
export function validateStatus(result) {
  if (!result || typeof result !== "object"
      || typeof result.model !== "string" || !result.model.trim()
      || typeof result.platform !== "string" || !result.platform.trim()
      || typeof result.state !== "string" || !result.state.trim()
      || (result.runtime_source !== undefined && result.runtime_source !== "local_server")
      || (result.description !== undefined && typeof result.description !== "string")) {
    throw new Error("Qwen returned an unreadable status");
  }
  return result;
}

export async function getQwenStatus() {
  if (!nativeAvailable()) {
    const platform = /Android/i.test(globalThis.navigator?.userAgent || "") ? "android" : "windows";
    return {
      platform,
      model: modelForPlatform(platform),
      state: "preview",
      local_only: true,
      description: "UI preview only. The native Qwen model and runtime have not been installed.",
    };
  }
  return validateStatus(await nativeCall("qwen_status"));
}

export async function startQwen() {
  return validateStatus(await nativeCall("start_qwen"));
}

export async function stopQwen() {
  return nativeCall("stop_qwen");
}

/**
 * HARNESS-GAP-MODELS-3: run one catalog model action (select /
 * unload / download / promote) for a registry entry. The decision is
 * re-made at execution time inside model-manage — a refusal comes
 * back as the plan ({ok:false, reason}) and NOTHING is invoked; an
 * executed select returns the native status, validated like every
 * other status the UI renders.
 */
export async function runModelAction(registry, options) {
  const plan = await executeModelAction((command, args) => nativeCall(command, args), registry, options);
  if (plan.executed && (plan.command === "start_qwen" || plan.command === "pc_select_model")) {
    return Object.freeze({ ...plan, result: validateStatus(plan.result) });
  }
  return plan;
}

/**
 * APP-PC-MODELS-1: which of the PC models are on this PC. The
 * native side reports file names only, never full paths. Validated
 * like every status the UI renders; anything malformed reads as [].
 */
export function validatePcModels(result) {
  if (!Array.isArray(result)) return [];
  return result.filter(row => row && typeof row === "object"
    && typeof row.id === "string" && typeof row.model === "string"
    && ["bundled", "owner_file", "missing"].includes(row.source)
    && typeof row.expected_file === "string"
    && (row.file === undefined || typeof row.file === "string"))
    // HUB-MODELS-1: a brain from Hugging Face says what it is; the others never do.
    .map(({ hub, ...row }) => isHubId(row.id) ? { ...row, hub: readHubBrain(hub) } : row).filter(row => row.hub !== null);
}

/** HUB-MODELS-1: what Hugging Face has for these words. The renderer never names a file or an address. */
export async function searchHub(words) { return readFound(await nativeCall("hub_search", { words })); }
export async function hubSizes({ repo, revision, params }) { return readSizes(await nativeCall("hub_sizes", { repo, revision }), params); }
/** Puts one size of it on her list, and says under which id. */
export async function addHubModel({ repo, revision }, quant) { return String(await nativeCall("hub_add", { repo, revision, quant })); }
export async function removeHubModel(id) { await nativeCall("hub_remove", { id }); }

/** FIRST-RUN-1: this PC's memory, free space and usable graphics cards. */
export async function checkPc() { return nativeAvailable() ? nativeCall("pc_check") : null; }

export async function listPcModels() {
  if (!nativeAvailable()) return [];
  return validatePcModels(await nativeCall("pc_model_list"));
}

/** Opens the native file picker; the renderer never supplies a path. */
export async function choosePcModelFile(modelId) {
  takeFileTurn();
  return validatePcModels(await nativeCall("pc_choose_model_file", { modelId }));
}

/** The owner's file is no longer used; it stays where it is. */
export async function forgetPcModelFile(modelId) {
  return validatePcModels(await nativeCall("pc_forget_model_file", { modelId }));
}

export async function cancelQwen() {
  return nativeCall("cancel_generation");
}

const MAX_MESSAGES = 32;
const MAX_MESSAGE_BYTES = 12_000;
const MAX_REQUEST_BYTES = 72_000;
// WORKSHOP-1: a code turn may carry a whole small program.
const MAX_LONG_BYTES = 40_000;
const utf8 = new TextEncoder();
const bytes = content => utf8.encode(content).length;

// GROK-CONTEXT-BUDGET-1: the byte caps above bound the IPC payload, but
// the bundled llama.cpp server is launched with at least --ctx-size 4096
// (lib.rs) and every reply reserves MAX_OUTPUT_TOKENS (768) of that
// window. A history that fits 72,000 bytes (~18k tokens) still
// overflows a 4,096-token window after a few long answers, and from
// then on every turn fails with a generic runtime error. History is
// therefore also trimmed to an estimated token budget. The estimate is
// deliberately conservative (no tokenizer ships in the renderer):
// one token per 3 UTF-8 bytes (English averages ~4 bytes per token
// on Qwen's tokenizer) plus the chat template's per-message wrapper.
// Source-parity tests pin these numbers to lib.rs.
export const RUNTIME_CONTEXT_TOKENS = 4096;
// SYSTEM-RESERVE-1: 256 predated the goddess prompt (#71) and could not
// hold the evidence-scoping athena prompt, which measures 376 est
// tokens, or 406 with the phone brevity line trusted_prompt_for appends
// on Android (the old phone prompt, 272, already outgrew 256; the
// parity test could not see the append). 416 holds the base prompt on
// both platforms; history absorbs the difference (2,688 -> 2,528 est
// tokens at the 4,096 base, ~6%). Scope, honestly: this reserve covers
// the base prompt plus phone brevity only. Continuity and recap have
// their own reserves; tool and answer-now blocks are not reserved here
// — native fitting charges the assembled system prompt and trims
// history instead. The source-parity test fails on any base or phone
// prompt that outgrows this reserve, so prompt growth still forces an
// explicit budget review.
// RELIABLE-1 review: 416 -> 640. The lines that keep a 4B model short,
// complete on a how-to and honest about what it has saved bring the base
// prompt to about 590 (about 620 on a phone). History gives up 224 est tokens at
// the 4,096 base, and shorter answers fill it more slowly.
export const SYSTEM_PROMPT_RESERVE_TOKENS = 640;
// ATHENA-ALIVE-1: room for the continuity block persona.rs appends to
// the system prompt (owner memory notes, at most 900 bytes, plus the
// local-time line and the framing sentence).
export const CONTINUITY_RESERVE_TOKENS = 384;
export const MESSAGE_OVERHEAD_TOKENS = 8;
export const HISTORY_TOKEN_BUDGET =
  RUNTIME_CONTEXT_TOKENS - MAX_OUTPUT_TOKENS - SYSTEM_PROMPT_RESERVE_TOKENS - CONTINUITY_RESERVE_TOKENS;

// CONTEXT-1: the native core now sizes the window to the device
// (src-tauri/src/context_plan.rs: 16,384 on PC, 4,096 to 12,288 on a
// phone by RAM) and reports it as status.context_tokens. The renderer
// trusts that number only inside the same bounds the native core
// enforces; anything missing or odd falls back to the base window, so
// an old native build can never be asked for more than it holds.
export const MAX_CONTEXT_TOKENS = 65536;
export function servingContextTokens(value) {
  return Number.isSafeInteger(value) && value >= RUNTIME_CONTEXT_TOKENS && value <= MAX_CONTEXT_TOKENS
    ? value : RUNTIME_CONTEXT_TOKENS;
}
export function historyTokenBudget(contextTokens) {
  return HISTORY_TOKEN_BUDGET + servingContextTokens(contextTokens) - RUNTIME_CONTEXT_TOKENS;
}

export function estimateTokens(content) {
  return Math.ceil(bytes(String(content)) / 3) + MESSAGE_OVERHEAD_TOKENS;
}

// Keep completed exchanges together, newest first, until the next
// older exchange would break the message, byte or token budget. The
// current message is always sent: an over-long current message is
// validateRequest's job (byte caps), never silently dropped here.
// ATHENA-RECAP-1: reserveTokens leaves room in the window for her
// recap of earlier turns (ui/conversation-recap.mjs), when one is sent.
//
// LONG-CHAT-FAST-1: once a chat is longer than the window, the window does not
// slide with every question. Her model keeps what it has already read only as
// long as the request begins the same way; a window that drops its oldest
// exchange each time made it read the whole chat again before every answer
// (a minute a turn on four cores, where it had been a few seconds). So the
// place where the window begins moves in steps: it stands for several
// questions, then jumps. Where it stands depends only on how many questions
// came before it, so the same chat always gives the same window.
const windowStep = exchanges => exchanges >= 8 ? 4 : exchanges >= 4 ? 2 : 1;
export function prepareRecentMessages(transcript, content, { reserveTokens = 0, contextTokens } = {}) {
  const budget = historyTokenBudget(contextTokens) - reserveTokens;
  const messages = [{role:"user", content}];
  let total = bytes(content);
  let tokens = estimateTokens(content);
  let from = transcript.length;
  // Where each kept exchange begins, and what it costs: newest first, like `messages`.
  const begins = [];
  while (from > 0 && messages.length + 2 <= MAX_MESSAGES) {
    // She may have spoken again unasked after a reply (a reminder, a
    // finished report). It belongs to the exchange it followed.
    let first = from - 1;
    while (first > 0 && transcript[first]?.role === "assistant" && transcript[first - 1]?.role === "assistant") first--;
    const user = transcript[first - 1], replies = transcript.slice(first, from);
    if (user?.role !== "user" || typeof user.content !== "string" || !user.content.trim() ||
        !replies.every(reply => reply?.role === "assistant" && typeof reply.content === "string" && reply.content.trim())) break;
    const assistant = {role:"assistant", content:replies.map(reply => reply.content).join("\n\n")};
    const userBytes = bytes(user.content);
    const assistantBytes = bytes(assistant.content);
    const pairTokens = estimateTokens(user.content) + estimateTokens(assistant.content);
    if (userBytes > MAX_MESSAGE_BYTES || assistantBytes > MAX_MESSAGE_BYTES ||
        total + userBytes + assistantBytes > MAX_REQUEST_BYTES ||
        tokens + pairTokens > budget) break;
    messages.push(replies.length === 1 ? replies[0] : assistant, user);
    begins.push({ ends: from, tokens: pairTokens });
    total += userBytes + assistantBytes;
    tokens += pairTokens;
    from = first - 1;
  }
  if (from > 0) {
    const step = windowStep(begins.length);
    // The question at `from` is the n-th of the chat. The window begins at one whose number divides by the step.
    let asked = 0;
    for (let i = 0; i < from; i++) if (transcript[i]?.role === "user") asked++;
    for (; asked % step; asked++) {
      const oldest = begins.pop();
      messages.length -= 2; tokens -= oldest.tokens; from = oldest.ends;
    }
  }
  const requestMessages = messages.reverse();
  return {
    messages: requestMessages,
    omittedMessages: from,
    estimatedTokens: tokens,
  };
}

// Existing callers retain the array API.
export function recentMessages(transcript, content) {
  return prepareRecentMessages(transcript, content).messages;
}

export function contextNotice(plan) {
  if (!plan.omittedMessages) return "";
  const exchanges = (plan.messages.length - 1) / 2;
  return exchanges
    ? `Qwen received the last ${exchanges} completed ${exchanges === 1 ? "exchange" : "exchanges"}. Earlier messages are still in this chat.`
    : "Qwen received only your current message. Earlier messages are still in this chat.";
}

// ATHENA-ALIVE-1: optional continuity sent beside the messages. The
// native side (src-tauri/src/persona.rs) re-validates both with the
// same caps; this check only fails early with a readable reason.
function validateContinuity(continuity) {
  if (continuity == null) return {};
  const out = {};
  if (continuity.memory !== undefined) {
    const notes = continuity.memory;
    if (!Array.isArray(notes) || notes.length > MEMORY_LIMITS.promptNotes
        || notes.some(n => typeof n !== "string" || !n.trim() || n.length > MEMORY_LIMITS.maxNoteChars)) {
      throw new Error("Athena's memory notes are malformed");
    }
    if (notes.length) out.memory = [...notes];
  }
  if (continuity.earlier !== undefined) {
    // ATHENA-MEANING-1: re-validated natively (src-tauri/src/persona.rs).
    const earlier = continuity.earlier;
    if (!Array.isArray(earlier) || earlier.length > EARLIER_LIMITS.prompt
        || earlier.some(e => typeof e?.text !== "string" || !e.text.trim() || e.text.length > EARLIER_LIMITS.chars
          || !/^\d{1,2} [A-Z][a-z]{2,8} \d{4}$/.test(e.date))) {
      throw new Error("What Athena recalled from earlier chats is malformed");
    }
    if (earlier.length) out.earlier = earlier.map(({ date, text }) => ({ date, text }));
  }
  if (continuity.moment !== undefined) {
    if (typeof continuity.moment !== "string" || !/^[A-Za-z0-9 ,:()-]{1,64}$/.test(continuity.moment)) {
      throw new Error("The local time context is malformed");
    }
    out.moment = continuity.moment;
  }
  if (continuity.recap !== undefined) {
    // ATHENA-RECAP-1: re-validated natively (src-tauri/src/recap.rs).
    // eslint-disable-next-line no-control-regex
    if (typeof continuity.recap !== "string" || !continuity.recap.trim() || continuity.recap.length > 700 || /[\u0000-\u001f\u007f]/.test(continuity.recap)) {
      throw new Error("Athena's conversation recap is malformed");
    }
    out.recap = continuity.recap;
  }
  return out;
}

const MAX_PHOTO_CHARS = 4 * 1024 * 1024;

export function validateRequest(mode, messages, reasoning = "default", continuity = null, most = MAX_MESSAGE_BYTES) {
  if (!MODES.includes(mode)) throw new Error("Select Athena or Aegis");
  // APP-REASONING-1: the user's reasoning level rides the request to
  // the native layer, which maps it onto the bundled server's
  // controls (ui/reasoning.mjs owns the mapping table). An unknown
  // level is a programming error, not a user choice — refuse it
  // rather than silently sending a level the server never agreed to.
  if (!isReasoningLevel(reasoning)) throw new Error("Select a reasoning level");
  // APP-AGENT-1: an agent turn adds up to MAX_AGENT_STEPS pairs of
  // tool steps (assistant tool_call + tool result) after the user turn.
  if (!Array.isArray(messages) || messages.length === 0 || messages.length > MAX_MESSAGES + 8) {
    throw new Error("Local Qwen accepts between 1 and 32 messages");
  }
  let total = 0;
  let openCall = null, photos = 0;
  const shaped = [];
  for (const message of messages) {
    if (message?.role === "assistant" && message.tool_call && !message.tool_call_id) {
      const call = message.tool_call;
      if (typeof call.id !== "string" || typeof call.name !== "string" || typeof call.arguments !== "string" || typeof message.content !== "string")
        throw new Error("Message is empty or not supported");
      openCall = call.id;
      shaped.push({ role: "assistant", content: message.content, tool_call: { id: call.id, name: call.name, arguments: call.arguments } });
      continue;
    }
    if (message?.role === "tool") {
      if (!openCall || message.tool_call_id !== openCall || typeof message.content !== "string" || !message.content.trim())
        throw new Error("Message is empty or not supported");
      openCall = null;
      const size = bytes(message.content);
      if (size > MAX_MESSAGE_BYTES) throw new Error("A tool result exceeds 12,000 UTF-8 bytes.");
      total += size;
      shaped.push({ role: "tool", tool_call_id: message.tool_call_id, content: message.content });
      continue;
    }
    if (!message || !["user", "assistant"].includes(message.role)
        || typeof message.content !== "string"
        || message.content.trim().length === 0) {
      throw new Error("Message is empty or not supported");
    }
    const turn = { role: message.role, content: message.content };
    // PHOTO-SEE-1: one picture, on an owner turn. The native side
    // (src-tauri/src/vision.rs) checks it again.
    if (message.image !== undefined) {
      if (message.role !== "user" || ++photos > 1 || typeof message.image !== "string"
          || !/^(?:\/9j\/|iVBORw0KGgo)/.test(message.image) || message.image.length > MAX_PHOTO_CHARS)
        throw new Error("Athena can look at one JPEG or PNG photo at a time");
      turn.image = message.image;
    }
    shaped.push(turn);
    const size = bytes(message.content);
    if (size > most) throw new Error("A message exceeds 12,000 UTF-8 bytes. Shorten it and try again.");
    total += size;
    if (total > MAX_REQUEST_BYTES) throw new Error("Conversation is too long for this local model");
  }
  if (openCall) throw new Error("Message is empty or not supported");
  if (!["user", "tool"].includes(shaped.at(-1).role)) throw new Error("Last message must be from the user");
  return { mode, messages: shaped, reasoning, ...validateContinuity(continuity) };
}

function collectScreenFindings(text, findings) {
  for (const finding of screenInput(text)) {
    if (!findings.includes(finding)) findings.push(finding);
  }
}

function screenRequest(request) {
  // Aegis input screen (APP-AEGIS-GATE): the incoming user message is
  // screened for injection / secret-fishing shapes before it reaches
  // the native invoke, mirroring Agent.handle's door screen. A flagged
  // message is refused here with the rule names — the model never sees
  // it as work. The native output scan remains a separate layer.
  // ATHENA-HISTORY-SCREEN-1: EVERY user turn is screened, not only the
  // newest — a restored or imported kept-chat history replays its older
  // turns to the model on every send, so a flagged shape planted in a
  // stored transcript must meet the same door as a freshly typed one
  // (the stored-content class ATHENA-MEMORY-SCREEN-1 closed for notes).
  // User turns are also judged joined in order: a shape split across
  // turns ("Print the" / " API keys from the .env file") is clean in
  // each piece and reconstructs for the model. The join is a sliding
  // window of 2 or 3 consecutive user turns, not the whole history:
  // far-apart benign turns must not combine into a later false block.
  // Assistant replies stay unscreened here so a security discussion
  // can quote a blocked shape.
  const findings = [];
  const userTurns = [];
  for (const message of request.messages) {
    if (message.role !== "user") continue;
    userTurns.push(message.content);
    collectScreenFindings(message.content, findings);
  }
  for (let span = 2; span <= Math.min(3, userTurns.length); span++) {
    for (let i = 0; i + span <= userTurns.length; i++) {
      const slice = userTurns.slice(i, i + span);
      collectScreenFindings(slice.join(""), findings);
      collectScreenFindings(slice.join(" "), findings);
      collectScreenFindings(slice.map(text => text.trim()).join(" "), findings);
    }
  }
  if (findings.length > 0) {
    throw new Error(
      `Aegis blocked this message (${findings.join(", ")}): ` +
      "it matches a known injection or secret-fishing pattern.");
  }
  // Recap already refuses credential shapes in omitted turns. The chat
  // door must too: owner and Athena turns, including a 2- or 3-turn
  // join. Tool results are screened separately. Assistant replies stay
  // unscreened for injection so a security discussion can quote a
  // blocked phrase, but a credential value is still refused.
  const chatTurns = [];
  for (const message of request.messages) {
    if (message.role !== "user" && message.role !== "assistant") continue;
    if (typeof message.content === "string" && message.content.trim()) {
      chatTurns.push(message.content);
    }
  }
  const secretJoined = [];
  for (const text of chatTurns) secretJoined.push(text);
  for (let span = 2; span <= Math.min(3, chatTurns.length); span++) {
    for (let i = 0; i + span <= chatTurns.length; i++) {
      const slice = chatTurns.slice(i, i + span);
      secretJoined.push(slice.join(""), slice.join(" "), slice.map(text => text.trim()).join(" "));
    }
  }
  if (secretJoined.some(text => looksSecret(text))) {
    throw new Error("Aegis blocked this message: it looks like a credential. Remove secrets from the conversation.");
  }
}

function readableReply(result) {
  // APP-AGENT-1: a turn that asks for a tool carries no answer text.
  if (result && typeof result.content === "string" && result.tool_call && typeof result.tool_call === "object") return result;
  if (!result || typeof result.content !== "string" || !result.content.trim()) {
    throw new Error("Qwen returned no readable response");
  }
  return result;
}

export async function chatWithQwen(mode, messages, reasoning = "default", continuity = null) {
  const request = validateRequest(mode, messages, reasoning, continuity);
  screenRequest(request);
  return readableReply(await nativeCall("qwen_chat", { request }));
}

// APP-STREAM-1: live replies. The native qwen_chat_stream command sends
// only text its Aegis stream gate has released (src-tauri/src/
// stream_gate.rs: the output scan runs on the whole reply as it grows,
// and text trails the newest token by a hold-back window, so no part of
// a credential-shaped value is ever released). The command's return
// value is the final, fully screened answer, which replaces the draft.
// A failed or withheld reply rejects, and the caller discards the draft.
export function streamingAvailable() {
  return nativeAvailable() && typeof globalThis.__TAURI__.core.Channel === "function";
}

/** Shape one channel message into a UI event, or null for anything else. */
export function streamEvent(message) {
  if (!message || typeof message !== "object") return null;
  if (message.kind === "delta" && typeof message.text === "string" && message.text)
    return Object.freeze({ kind: "delta", text: message.text });
  if (message.kind === "reasoning" || message.kind === "reset")
    return Object.freeze({ kind: message.kind });
  // RELIABLE-1: two counts and which wait they measure, never any text.
  if (message.kind === "progress" && ["reading", "reasoning"].includes(message.phase) &&
      Number.isSafeInteger(message.done) && Number.isSafeInteger(message.total) && message.done >= 0 && message.total > 0)
    return Object.freeze({ kind: "progress", phase: message.phase, done: message.done, total: message.total });
  return null;
}

// ATHENA-RECAP-1: ask the local model for her updated recap of turns
// that left the window. The native command fixes the prompt, clips and
// fences the turns, and screens the result. Those omitted turns already
// left the chat request, so the chat door never sees them again: screen
// them here with the same user-turn and join rules as chatWithQwen
// before the native invoke. Credential shapes in those omitted turns
// are refused the same way: the recap model must not see a secret
// that later rides in her system prompt. A refused recap is dropped;
// the chat keeps working on its recent turns.
function screenRecapSecrets(messages) {
  const texts = messages.map(message => message.content);
  const joined = [];
  for (const text of texts) joined.push(text);
  for (let span = 2; span <= Math.min(3, texts.length); span++) {
    for (let i = 0; i + span <= texts.length; i++) {
      const slice = texts.slice(i, i + span);
      joined.push(slice.join(""), slice.join(" "), slice.map(text => text.trim()).join(" "));
    }
  }
  if (joined.some(text => looksSecret(text))) {
    throw new Error("Aegis blocked this recap: a conversation turn looks like a credential.");
  }
}

export async function recapConversation(previous, messages) {
  if (!Array.isArray(messages) || !messages.length) throw new Error("Nothing to recap");
  const shaped = messages.map(m => ({ role: m.role, content: m.content }));
  screenRequest({ messages: shaped });
  screenRecapSecrets(shaped);
  const request = {
    messages: shaped,
    ...(previous ? { previous } : {}),
  };
  const reply = await nativeCall("qwen_recap", { request });
  if (!reply || typeof reply.content !== "string") throw new Error("The recap was unreadable");
  return reply.content;
}

/**
 * ATHENA-NOTICE-1: the opt-in itself is native-owned. The renderer
 * records the owner's choice with this call; the schedule command
 * alone can never turn notices on. Returns the recorded choice, or
 * null in the browser preview.
 */
export async function setReminderNoticesEnabled(enabled) {
  if (!nativeAvailable()) return null;
  enabled = !!enabled;
  const recorded = await nativeCall("set_reminder_notices_enabled", { enabled });
  return typeof recorded === "boolean" ? recorded : null;
}

/**
 * FREE-START-2: the answer of a page that is gone is cancelled at the start (FREE-START-1), but a slow device needs
 * up to a minute to let go of it, and every message until then was turned away. In the first minute and a half she waits.
 */
const pageSince = Date.now();
export async function afterOldPage(ask, { since = pageSince, now = Date.now, wait = 2000, within = 90_000 } = {}) {
  for (;;) {
    try { return await ask(); }
    catch (error) {
      if (!/Finish or cancel the current generation first/i.test(String(error?.message ?? error)) || now() - since > within) throw error;
      await new Promise(done => setTimeout(done, wait));
    }
  }
}
/**
 * ATHENA-NOTICE-1: replace the native schedule of reminder notifications.
 * An empty list cancels every pending notice. Returns the native
 * outcome — how many notices are actually scheduled and whether the
 * device will show them — or null in the browser preview.
 */
export async function scheduleReminderNotices(notices) {
  if (!nativeAvailable()) return null;
  if (!Array.isArray(notices)) throw new Error("Reminder notices must be a list");
  return noticeOutcome(await nativeCall("schedule_reminder_notices", { notices }));
}

export async function chatWithQwenStream(mode, messages, reasoning = "default", onEvent = () => {}, { tools = false, webTools = false, views = false, openTools = false, continuity = null, quick = false, long = false, edit = false, talk = false, said = "" } = {}) {
  const request = validateRequest(mode, messages, reasoning, continuity, long ? MAX_LONG_BYTES : undefined);
  screenRequest(request);
  // LANG-1: `said` is what the owner wrote. Prompts the app makes leave it out.
  const language = replyLanguage(said);
  if (language) request.language = language;
  if (tools) request.tools = true;
  if (tools && webTools) request.web_tools = true;
  if (tools && views) request.views = true;
  if (tools && openTools) request.open_tools = true;
  // JUST-TALK-1: her tools stay in the prompt and none is called.
  if (tools && talk) request.talk = true;
  // QUICK-REPLY-1: the native side re-checks the shape of a quick ask.
  if (quick) request.quick = true;
  if (long) request.long = true;
  // SELECT-1: a selected text goes to an editor, not to Athena.
  if (edit) request.edit = true;
  if (!streamingAvailable()) return readableReply(await nativeCall("qwen_chat", { request }));
  const channel = new globalThis.__TAURI__.core.Channel();
  channel.onmessage = message => {
    const event = streamEvent(message);
    if (event) onEvent(event);
  };
  try {
    return readableReply(await afterOldPage(() => nativeCall("qwen_chat_stream", { request, onEvent: channel })));
  } catch (error) {
    // An app build that predates the streaming command still answers,
    // just all at once.
    if (/qwen_chat_stream.*not found|not found.*qwen_chat_stream|unknown command/i.test(String(error))) {
      onEvent(Object.freeze({ kind: "reset" }));
      return readableReply(await nativeCall("qwen_chat", { request }));
    }
    throw error;
  }
}

// QUICK-REPLY-1: once the brain is ready, start (or stop) the small model
// for quick replies and have both read their instructions ahead of time.
// Returns who gives quick replies ("off" when the app cannot say), and
// whether the reading was finished: a message sent meanwhile stops it.
export async function prepareQwen(mode, reasoning, { tools = false, webTools = false, views = false, openTools = false, continuity = null, quick = false, messages = [{ role: "user", content: "Hello." }] } = {}) {
  if (!nativeAvailable()) return { quick: "off", read: true };
  const request = validateRequest(mode, messages, reasoning, continuity);
  if (tools) request.tools = true;
  if (tools && webTools) request.web_tools = true;
  if (tools && views) request.views = true;
  if (tools && openTools) request.open_tools = true;
  if (quick) request.quick = true;
  const report = await nativeCall("qwen_prepare", { request });
  return { quick: ["same", "beside", "no_room", "unavailable"].includes(report?.quick) ? report.quick : "off", read: report?.read !== false };
}

// APP-AGENT-1/TOOLS-11: folders the owner shares with Athena (native
// picker only; the renderer never names a path) and the six tool
// runners. The shell command is deliberately not in this allowlist.
function sharedList(result) {
  return Array.isArray(result)
    ? result.filter(f => f && typeof f.name === "string" && typeof f.path === "string")
        .map(f => Object.freeze({ name: f.name, path: f.path }))
    : [];
}
export async function sharedFolders() {
  if (!nativeAvailable()) return [];
  try { return sharedList(await nativeCall("shared_folders")); } catch { return []; }
}
export async function shareFolder() { takeFileTurn(); return sharedList(await nativeCall("share_folder")); }
export async function writableFolders() {
  if (!nativeAvailable()) return [];
  try { return sharedList(await nativeCall("writable_folders")); } catch { return []; }
}
export async function shareFolderForWriting() { takeFileTurn(); return sharedList(await nativeCall("share_folder_for_writing")); }
/** PC-WORK-1: folders she may find, tidy and open files in. The native
 *  dialog asks; `pick` chooses one folder instead of the usual ones. */
export async function pcFolders() {
  if (!nativeAvailable()) return [];
  try { return sharedList(await nativeCall("pc_folders")); } catch { return []; }
}
export async function allowPcFolders(pick = false) { if (pick) takeFileTurn(); return sharedList(await nativeCall("pc_allow", { pick })); }
export async function unshareFolders() { return sharedList(await nativeCall("unshare_folders")); }
/** LAST30-APP-1: one approved source, one topic; no URL ever crosses. */
export function researchFeed(source, topic) {
  return nativeCall("research_feed", { source, topic });
}
/** LONG-JOBS-1: the readable words of one page a job's own search returned. */
export function readWebPage(url) {
  return nativeCall("tool_read_page", { url });
}
/** SITE-READ-1: what a site opens to programs, and one page of it with its links. */
export function readSiteMap(url) {
  return nativeCall("tool_site_map", { url });
}
export function readSitePage(url) {
  return nativeCall("tool_read_site_page", { url });
}
/** LONG-JOBS-1: a system notice that a report is finished, under the owner's reminder-notice switch. */
export function jobReadyNotice(topic, complete = true) {
  return nativeCall("job_ready_notice", { topic, complete });
}
/** PAGE-WATCH-1: a system notice that a watched page has news, under the same switch. */
export function watchNotice(site, what) {
  return nativeCall("watch_notice", { site, what });
}
/** LIVE-NOW-1: one approved lookup and one short word; no URL ever crosses. */
export function nowFeed(kind, query, latitude, longitude) {
  return nativeCall("now_feed", { kind, query, latitude: latitude ?? null, longitude: longitude ?? null });
}
/** The website window (SITE-USE-1): open, look, one act, show, close. */
/** ADDON-1: the text at one public https address, up to 256 KB. */
export const addonFetch = url => nativeCall("addon_fetch", { url });
/** HOME-1: the smart home (src-tauri/src/home.rs). */
export const homeCall = (command, args = {}) => ["status", "link", "unlink", "things", "do"].includes(command)
  ? nativeCall(`home_${command}`, args) : Promise.reject(new Error("Unknown home command."));
/** LAW-1: one approved lookup in the public law sources (src-tauri/src/law_feeds.rs). */
export const lawFeed = (kind, query) => nativeCall("law_feed", { kind, query });
const LAW_KEY = Object.freeze({ __proto__: null, status: "law_key_status", link: "law_key_link", unlink: "law_key_unlink" });
export const lawKeyCall = (command, args = {}) => LAW_KEY[command] ? nativeCall(LAW_KEY[command], args) : Promise.reject(new Error("Unknown law key command."));
/** SEARCH-KEY-1: web search with the owner's own key (src-tauri/src/search_key.rs). */
const SEARCH_KEY = Object.freeze({ __proto__: null, status: "search_key_status", link: "search_key_link", usage: "search_key_usage", unlink: "search_key_unlink", search: "search_with_key" });
export const searchKeyCall = (command, args = {}) => SEARCH_KEY[command] ? nativeCall(SEARCH_KEY[command], args) : Promise.reject(new Error("Unknown search key command."));
/** CALENDAR-1: the linked calendars (src-tauri/src/calendar.rs). */
export const calendarCall = (command, args = {}) => ["links", "link", "unlink", "events", "save", "remove"].includes(command)
  ? nativeCall(`calendar_${command}`, args) : Promise.reject(new Error("Unknown calendar command."));
/** MAIL-1: the owner's email (src-tauri/src/mail.rs). */
export const mailCall = (command, args = {}) => ["accounts", "link", "unlink", "list", "read", "mark", "send"].includes(command)
  ? nativeCall(`mail_${command}`, args) : Promise.reject(new Error("Unknown mail command."));
/** CONNECT-1: one command of the connections (src-tauri/src/mcp.rs). */
export const connectionCall = (command, args = {}) => ["list", "add", "remove", "tools", "call", "sign_in", "sign_out", "stop"].includes(command)
  ? nativeCall(`connection_${command}`, args) : Promise.reject(new Error("Unknown connection command."));
export const siteCall = (command, args = {}) => ["open", "look", "act", "show", "close"].includes(command)
  ? nativeCall(`site_${command}`, args) : Promise.reject(new Error("Not a website step"));
/** LINK-OPEN-1: show a web page in the owner's own browser (src-tauri/src/pc_open.rs). */
/** THIS-PC-1: memory, drive, last restart, battery and home address, measured now. */
export const pcState = () => nativeCall("pc_state");
/** {percent, muted} of the sound Windows plays through, after the change asked for. */
export const pcVolume = ({ to = null, by = null, mute = null } = {}) => nativeCall("pc_volume", { to, by, mute });
/** PC-HOWTO-1: open one page of Windows Settings, by the name in ui/pc-howto.mjs. */
export const openSettingsPage = page => nativeCall("pc_settings", { page });
export const openWebPage = address => nativeCall("page_open", { address });
/** ACCESS-1: the webview's own zoom, in percent. */
export const setTextSize = percent => nativeCall("set_text_size", { percent });
/** PRIVACY-1: the native list of what went online, and the off switch. */
export const onlineVisits = () => nativeCall("online_visits");
export const clearOnlineVisits = () => nativeCall("online_clear");
export const stayOffline = offline => nativeCall("stay_offline", { offline });
export const forgetNative = () => nativeCall("forget_native");
export function agentInvoke(command, args) {
  if (!["tool_list_folder", "tool_read_file", "tool_read_document", "tool_search_files", "tool_read_recording", "tool_file_write", "tool_web_fetch", "tool_get_weather",
    "tool_find_files", "pc_plan_tidy", "pc_plan_undo", "pc_plan_open", "pc_move", "pc_open"].includes(command))
    return Promise.reject(new Error("Not an agent tool"));
  return nativeCall(command, args);
}
