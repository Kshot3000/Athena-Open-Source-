import { kept } from "./kept-pattern.mjs";
/**
 * DRAW-1: what somebody wants of the whiteboard, in their words. It is read at the
 * start; the drawings themselves (draw-source.mjs) come with the page.
 */
const fold = text => String(text ?? "").toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, " ").trim();
const BOARD = "(?:the |my |your |a |our )?(?:white ?board|drawing board|sketch ?board|board)";

const READY = [["mind", "mind ?map"], ["week", "week(?:ly)? plan(?:ner)?|plan (?:for|of) (?:my|the) week"], ["todo", "to-?do (?:board|list)|kanban board|task board"], ["sides", "(?:list of )?pros and cons(?: list)?|for and against(?: list)?"], ["time", "time ?line"], ["family", "family tree"]];
/** { action: "open" | "new" | "find" | "start" | "note" | "sketch" | "look" | "clear", about } or null. */
export function parseDrawRequest(content) {
  const raw = String(content ?? "").replace(/\s+/g, " ").trim(); if (!raw || raw.length > 400) return null;
  const plain = raw.replace(/[?.!\s]+$/, "").replace(/^(?:hey |ok |okay )?(?:athena,? )?(?:(?:can|could|would|will) you )?(?:please )?/i, "").replace(/ (?:please|for me)$/i, "").replace(/[’]/g, "'"), text = fold(plain);
  const is = pattern => kept(`^(?:${pattern})$`).test(text), part = pattern => kept(`^(?:${pattern})$`, "i").exec(plain)?.slice(1).find(Boolean)?.trim();
  if (is(`(?:open|show me|show|start|go to) ${BOARD}|/(?:draw|board|whiteboard)|(?:let's|let us|i want to) (?:draw|sketch|doodle)(?: (?:something|together))?`)) return { action: "open", about: "" };
  if (is(`(?:look at|see|read|check|explain) (?:${BOARD}|what i (?:drew|have drawn|sketched)(?: on ${BOARD})?|my (?:drawing|sketch|doodle))|what (?:did i draw|do you see on ${BOARD}|is on ${BOARD}|have i drawn)`)) return { action: "look", about: "" };
  if (is(`(?:clear|wipe|empty|erase) ${BOARD}`)) return { action: "clear", about: "" };
  if (is(`(?:open|start|make|create|give me|get|take|use)(?: me)? (?:a )?(?:new|fresh|clean|blank|another|empty) (?:whiteboard|drawing board|sketch ?board)`)) return { action: "new", about: "" };
  const ready = READY.find(([, words]) => is(`(?:open|start|make|create|set up|put|draw)(?: me)? (?:an? |my )?(?:empty |blank |new )?(?:${words}) (?:on|onto) ${BOARD}`)); if (ready) return { action: "start", about: ready[0] };
  const note = part(`(?:add|put|stick|write|leave|make|pin)(?: me)? (?:an? )?(?:sticky |quick )?note (?:on|onto|to) ${BOARD}(?:,|:)? ?(?:that says |saying |which says |with |to say |that )?(.+)`) ?? part(`(?:write|note down|jot down|jot|pin) (.+?) (?:on|onto|to) ${BOARD}`); if (note) return { action: "note", about: note.replace(/^["“'](.+)["”']$/, "$1") };
  const find = part("(?:open|show me|show|go to|find) (?:the |my )?(?:whiteboard|drawing board) (?:about|called|named|with|on|for) (.+)"); if (find) return { action: "find", about: find };
  const about = part("/(?:draw|board|whiteboard) (.+)") ?? part(`(?:draw|sketch|doodle|show|explain|put|map out) (?:me )?(.+?) (?:on|onto) ${BOARD}`) ?? part("(?:sketch|doodle)(?: me)?(?: out)? (.+)");
  // "Sketch a plan for my essay" is writing, "a sketch in Python" is code.
  return about && !/^(?:(?:a |the |an )?(?:plan|outline|draft|story|poem|letter|email|scene|code|program|script)\b|(?:something|anything|it|that|this)$)|\b(?:code|python|javascript|html)\b/i.test(about) ? { action: "sketch", about: about.replace(/^(?:how|what) /i, m => m.toLowerCase()) } : null;
}
