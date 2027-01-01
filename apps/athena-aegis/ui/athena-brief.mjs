import { deviceStorage } from "./device-storage.mjs";

// ATHENA-PROACTIVE-2: a daily brief on open, and follow-ups on threads
// she left waiting. Pure logic plus a thin storage adapter; no DOM and
// no clock of its own (the caller passes `now`).
//
// A living presence takes the first step, inside rules the owner
// controls. Two moments, both built only from stored facts:
//
// 1. Follow-ups. When Athena's last word in a chat was a question and
//    the owner never answered, she points back to it: the chat's title
//    and her own question, quoted exactly. Nothing is guessed or
//    summarised by a model. App-authored replies (memory, reminders)
//    and Aegis verdicts never count. The owner can dismiss one, and a
//    dismissed follow-up stays dismissed on this device.
// 2. The daily brief. On the first open of each local day she lists the
//    reminders that come due today and the open follow-ups. Later opens
//    that day show only the follow-ups, so she does not repeat herself.
//
// Voice per docs/VOICE.md: measured, full stops, never an exclamation
// mark. This text is the app speaking for Athena from known facts, not
// Qwen output.

import { dueLabel } from "./athena-reminders.mjs";

export const BRIEF_DAY_KEY = "athena.briefDay";
export const DISMISSED_KEY = "athena.followUpsDismissed.v1";
export const BRIEF_LIMITS = Object.freeze({
  maxFollowUps: 2,
  maxReminders: 3,
  maxDismissed: 60,
  followUpWindowMs: 14 * 24 * 60 * 60 * 1000,
  maxQuestionChars: 140,
  maxTitleChars: 48,
});

// The home screen can be read by anyone who walks past, so what someone says
// about their heart, health, family or money is never offered there.
const PRIVATE = /\b(?:(?:i|im|ive|i'm|i've|we|me|my|hes|he's|shes|she's)\b.{0,60}\b(?:alone|lonely|sad|depress\w*|anxi\w*|panic\w*|hopeless|worthless|ashamed|scared|afraid|crying|cried|hate|heartbr\w+|overwhelmed|suicid\w*|abus\w+|hits? me|hurts? (?:me|myself)|cheat\w*|affair|divorc\w*|break(?:ing)? up|broke up|pregnan\w*|miscarr\w*|period|sex\w*|gay|trans|drunk|drinking|addict\w*|rehab|therap\w+|cancer|hiv|std|diagnos\w*|symptoms?|rash|fired|laid off|lost my job|broke|debts?|evict\w*|bankrupt\w*|owe|scammed|arrested|died|dying|funeral|grie\w+)|suicid\w*|self[- ]harm|overdose|birth control|std|erectile)\b/i;
// What happened to them on their worst day (emergencies.mjs).
const WORST = /\b(?:blackmail\w*|sextort\w*|extort\w*|nudes?|naked|(?:private|intimate) (?:pics?|pictures?|photos?|videos?)|threat\w* to (?:post|share|send|leak|hurt|kill)|stranger\w* online|dementia|alzheimer'?s|gun ?shots?|shooter|(?:is|are|went) missing|too (?:much|many) (?:tylenol|acetaminophen|paracetamol|ibuprofen|advil|benadryl|pills|medicine)|hit (?:his|her|my) head|bleeding|burst pipe|car (?:accident|crash)|hit by a car|see (?:the|a|any) point|disappear)\b/i;
// A present on the home screen is no surprise any more.
const HUSH = /\b(?:dont|don't|do not|doesnt|doesn't|never) (?:\w+ ){0,3}(?:want|let|tell) (?:\w+ ){0,4}(?:to )?(?:know|find out|tell|see)|\b(?:dont|don't|do not|never) tell\b|\bbetween (?:us|you and me)\b|\bsecret(?:ly)?\b(?! santa)|\bsurprise\b|\b(?:gifts?|presents?|engagement ring|propose|proposal|get|buy) (?:\w+ ){0,4}(?:for|to|my) (?:my |our )?(?:wife|husband|girlfriend|boyfriend|partner|mom|mum|dad|son|daughter|sister|brother|kids?|grand\w+|friend|boss|fianc\w+|her|him)\b/i;
// "Pick up “cancel it”" says nothing to anyone.
const THROWN = /^(?:(?:please|ok|okay|and|now|just|can you|no|actually)[, ]+)*(?:(?:cancel|delete|remove|stop|undo|do|make|put|change|move|add|save|send|read|fix|print|open) (?:it|that|this|them)\b.{0,14}|nvm|never ?mind|ok(?:ay)?|yes|no|thanks?(?: you)?|again|shorter|longer|cancel|stop|undo)[.!?]*$/i;
/** One line of this kind, for what is looked through line by line (earlier-chats.mjs). */
export const privateLine = text => PRIVATE.test(text) || WORST.test(text) || HUSH.test(text);
export const isPrivate = thread => [thread.title ?? "", ...thread.messages.filter(m => m.role === "user").map(m => String(m.content ?? "").slice(0, 600))].some(text => PRIVATE.test(text) || WORST.test(text) || HUSH.test(text)) || thread.messages.some(m => m.care || m.source === "track");

const APP_SOURCES = new Set(["memory", "reminder"]);

/** Local calendar day as YYYY-MM-DD (the owner's own day, not UTC). */
export function dayKey(now) {
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) throw new Error("now must be a Date");
  const pad = n => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

const flat = s => String(s ?? "").replace(/\s+/g, " ").trim();
const clip = (s, n) => (s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s);

// "How can I help you this evening?" is good manners, not an open question.
const OFFER = /\b(?:how (?:can|may|could) I (?:help|assist|be of)|what can I (?:do|help)|(?:can|may) I help (?:you )?with|anything else|something else I can|what(?:'|’)s on your mind|what would you like to (?:do|talk about|explore|know))\b/i;

/**
 * Her closing question, quoted exactly, or null when the reply does not
 * end on a question. Code blocks, lists and tables are not questions.
 */
export function closingQuestion(content) {
  const text = String(content ?? "").trim();
  if (!text || /```\s*$/.test(text)) return null;
  const lastLine = text.split(/\n/).map(l => l.trim()).filter(Boolean).pop() ?? "";
  if (/^(?:[-*+]\s|[>|#]|\d+[.)]\s)/.test(lastLine)) return null;
  const line = lastLine.replace(/[*_`]+/g, "").replace(/["'”’)\]]+$/, "").trim();
  if (!line.endsWith("?")) return null;
  // The last sentence of that line: after the final . ! ? that ends an
  // earlier sentence.
  const sentences = line.match(/[^.!?]+(?:[.!?]+|$)/g) ?? [line];
  const question = flat(sentences[sentences.length - 1]);
  if (question.length < 8 || !/\p{L}/u.test(question) || OFFER.test(question)) return null;
  return clip(question, BRIEF_LIMITS.maxQuestionChars);
}

export const followUpKey = (threadId, ts) => `${threadId}@${new Date(ts).toISOString()}`;

/**
 * Chats where her last reply asked something and the owner has not
 * answered. Newest first, capped. Nothing private.
 * @param {Array} threads app threads ({id,title,messages})
 * @param {Date} now
 * @param {{excludeId?:string, dismissed?:Set<string>}} [opts]
 */
export function openFollowUps(threads, now, { excludeId = "", dismissed = new Set() } = {}) {
  const out = [];
  for (const t of threads ?? []) {
    if (!t || t.id === excludeId || !Array.isArray(t.messages) || !t.messages.length) continue;
    const last = t.messages[t.messages.length - 1];
    if (last?.role !== "assistant" || last.mode === "aegis" || APP_SOURCES.has(last.source)) continue;
    const ts = last.ts instanceof Date ? last.ts : new Date(last.ts);
    if (Number.isNaN(ts.getTime())) continue;
    const age = now - ts;
    if (age < 0 || age > BRIEF_LIMITS.followUpWindowMs) continue;
    const question = closingQuestion(last.content);
    if (!question || isPrivate(t) || THROWN.test(flat(t.title))) continue;
    const key = followUpKey(t.id, ts);
    if (dismissed.has(key)) continue;
    out.push({ key, threadId: t.id, title: clip(flat(t.title) || "Conversation", BRIEF_LIMITS.maxTitleChars), question, ts });
  }
  out.sort((a, b) => b.ts - a.ts);
  return out.slice(0, BRIEF_LIMITS.maxFollowUps);
}

// Same clock words as the reminder replies ("5:00 pm").
const clockLabel = (due, now) => dueLabel(due, now).replace(/^today at /, "");

/** Reminders still to come today, soonest first. */
export function remindersToday(reminders, now) {
  const today = dayKey(now);
  return (reminders ?? [])
    .map(r => ({ text: flat(r.text), due: new Date(r.due) }))
    .filter(r => r.text && !Number.isNaN(r.due.getTime()) && r.due > now && dayKey(r.due) === today)
    .sort((a, b) => a.due - b.due);
}

/**
 * What she says on open.
 * @param {object} facts
 * @param {Date} facts.now
 * @param {string|null} facts.lastBriefDay  stored day key of the last brief
 * @param {Array} facts.followUps           from openFollowUps
 * @param {Array} facts.reminders           the app's reminder list
 * @param {number} facts.review             lesson questions due, listed by the caller
 * @returns {{daily:boolean, day:string, heading:string, lines:string[], followUps:Array}}
 */
export function briefPlan({ now, lastBriefDay = null, followUps = [], reminders = [], review = 0, agenda = "" }) {
  const day = dayKey(now);
  const daily = lastBriefDay !== day;
  const lines = [];
  if (daily) {
    const today = remindersToday(reminders, now);
    if (today.length) {
      const shown = today.slice(0, BRIEF_LIMITS.maxReminders)
        .map(r => `${clockLabel(r.due, now)}, ${clip(r.text, 60)}`);
      const more = today.length - shown.length;
      lines.push(`Due today: ${shown.join("; ")}${more ? `; and ${more} more` : ""}.`);
    } else if (!followUps.length && !review && !agenda) {
      lines.push("Nothing is waiting on you today.");
    }
    if (agenda) lines.unshift(agenda);
  }
  // What she asked and what there is to review stand on one button, so they need no sentence.
  const heading = lines.length ? "Your day" : "";
  return { daily, day, heading, lines, followUps };
}

// ---- storage (local to this device) ----
export function loadBriefDay(storage = deviceStorage()) {
  try {
    const raw = storage?.getItem(BRIEF_DAY_KEY);
    return typeof raw === "string" && /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : null;
  } catch { return null; }
}

export function saveBriefDay(day, storage = deviceStorage()) {
  try { storage.setItem(BRIEF_DAY_KEY, day); return true; } catch { return false; }
}

export function loadDismissed(storage = deviceStorage()) {
  try {
    const data = JSON.parse(storage?.getItem(DISMISSED_KEY) ?? "[]");
    return new Set(Array.isArray(data) ? data.filter(k => typeof k === "string" && k.length <= 120) : []);
  } catch { return new Set(); }
}

/** Keeps the newest keys only, so the list stays bounded. */
export function saveDismissed(set, storage = deviceStorage()) {
  const keys = [...set].slice(-BRIEF_LIMITS.maxDismissed);
  try { storage.setItem(DISMISSED_KEY, JSON.stringify(keys)); return true; } catch { return false; }
}
