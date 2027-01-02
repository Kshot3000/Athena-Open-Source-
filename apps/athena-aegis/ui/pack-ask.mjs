// FIRST-RUN-1: "Athena, download Glimmer". Whole sentences only, and only for
// files on the pinned list, so "download this report" stays a question.
import { packReady, percent, sizeText } from "./packs.mjs";
import { WIKI_FULL, WIKI_PACK } from "./wiki-source.mjs";
import { BIG_MODEL_ID, brainNamed, isUncensored } from "./model-catalog.mjs";

// Everyday names, by pack id. A pack is also found by the first part of its
// title, and a brain by what people call it (brainNamed).
const NAMES = {
  "qwen3.5-4b": ["brain", "everyday brain", "small brain", "qwen", "qwen3.5", "qwen 3.5"],
  "glimmer-30b": ["big brain", "bigger brain"],
  "voice-kokoro": ["voice"],
  "hearing-whisper": ["hearing", "ears"],
  "hearing-parakeet": ["sharper hearing", "better hearing", "sharper ears", "better ears", "parakeet"],
  "vision-qwen3.5-4b": ["eyes", "photo file", "photo eyes"],
  "vision-glimmer-30b": ["glimmer's eyes"],
  "pictures-flux2-klein": ["picture maker", "picture painter", "painter", "painting"],
  "blender": ["blender", "3d program", "3d maker"],
  "video-editor": ["video editor", "ffmpeg", "video program", "sound editor"],
  "videos-fastwan22": ["video maker", "film maker", "videos"],
  "languages-whisper-small": ["languages", "other languages", "more languages", "translator", "translator languages"],
  "wikipedia-simple": ["wikipedia", "offline wikipedia", "encyclopedia"],
};
const plain = text => text.toLowerCase().replace(/[’]/g, "'").trim();
/** The title without its explanation: "Muse Glimmer 1.5 30B". */
export const shortTitle = pack => pack.title.split(",")[0];
const namesOf = pack => [...(NAMES[pack.id] ?? []), plain(shortTitle(pack))];

/** { action: "list" } or { action: "get", pack }, or null when it is about something else. */
export function parsePackRequest(content, list = []) {
  // UNCENSORED-1: those are downloaded on the Models page, which asks for a grown-up first.
  const packs = list.filter(p => !isUncensored(p.id));
  const text = plain(String(content)).replace(/[.!?]+$/, "").replace(/^(?:hey |ok(?:ay)? )?athena,? /, "").replace(/^(?:please |can you |could you |i want you to |i want to )+/, "").replace(/,? please$/, "");
  if (!packs.length) return null;
  if (/^(?:what (?:else )?can (?:you|i|we) download|what (?:downloads|extras) (?:are there|do you have)|(?:show|open)(?: me)?(?: the| your)? (?:downloads|extras))$/.test(text)) return { action: "list" };
  const name = /^(?:download|install)(?: me)? (?:(?:the|your|a) )?(.+?)$/.exec(text)?.[1];
  const brain = brainNamed(name), pack = name && (packs.find(p => namesOf(p).includes(name)) ?? packs.find(p => brain && p.kind === "model" && (p.model ?? p.id) === brain));
  // WIKI-FULL-1: with the small one here, the Wikipedia page offers all of it, sizes first.
  if (pack?.id === WIKI_PACK && packReady(pack) && packs.some(p => p.id === WIKI_FULL && !packReady(p))) return null;
  return pack && pack.id !== WIKI_FULL ? { action: "get", pack } : null;
}

/** What is still to come for one ask: a larger brain brings its own photo file. */
export function packsFor(pack, packs) {
  return [pack, ...packs.filter(p => pack.kind === "model" && p.kind === "vision" && p.model === pack.model)].filter(p => !packReady(p));
}

export function packReply(request, packs, busy = false) {
  if (request.action === "list") {
    const rows = packs.filter(p => !packReady(p) && !isUncensored(p.id));
    return rows.length ? `These can still be downloaded:\n\n${rows.map(p => `- ${p.title}: ${sizeText(p.total)}${p.done ? `, ${percent(p.done, p.total)}% here` : ""}`).join("\n")}\n\nSay “download” and the name, or get it in Settings under Models.`
      : "Everything on my list is already here.";
  }
  const { pack } = request, left = packsFor(pack, packs);
  if (!left.length) return `${shortTitle(pack)} is already here.`;
  if (busy) return "One download is running already. Ask me again when it is done; you can watch it in Settings under Models.";
  const size = sizeText(left.reduce((sum, p) => sum + p.total - p.done, 0));
  return `I am downloading ${shortTitle(pack)}: ${size}${left.length > 1 ? ", with its file for seeing photos" : ""}. You can keep talking to me. Watch or pause it in Settings under Models; if it is cut off, it carries on from the same place.${pack.model === BIG_MODEL_ID ? " Its maker, Meta, says it is not for anyone under 18." : ""}${pack.kind === "model" && !pack.starter ? ` When it is here, say “switch to ${shortTitle(pack)}”.` : ""}`;
}
