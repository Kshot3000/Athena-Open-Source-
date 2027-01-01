import { kept } from "./kept-pattern.mjs";
/**
 * AR-1: when the owner asks to see Athena in their own room, and what she
 * says about it. The camera waits for "Turn on camera" every time.
 */
export const SIZES = Object.freeze([
  { id: "life", name: "Life-size", tall: 1.75, eye: 1.4, spot: "floor" },
  { id: "small", name: "On a table", tall: 0.34, eye: 0.5, spot: "table" },
].map(Object.freeze));
export const sizeById = id => SIZES.find(s => s.id === id);
export const TROUBLE = Object.freeze({
  NotAllowedError: "The camera was not allowed. You can allow it for Athena in your system's settings.",
  NotFoundError: "No camera was found on this device.",
  NotReadableError: "Another app is using the camera. Close it and try again.",
});

const fold = text => String(text ?? "").toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, " ").trim();
const ROOM = "(?:my|the|this|our) (?:\\w+ )?(?:room|house|home|kitchen|office|bedroom|garden|yard|garage|hallway|apartment|place|world|space)", TABLE = "(?:my|the|this|our) (?:\\w+ )?(?:desk|table|shelf|counter|nightstand)";
/** { size } or null. */
export function parseRoomRequest(content) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 100 || /[\n\r]/.test(raw)) return null;
  const text = fold(raw).replace(/[?.!\s]+$/, "").replace(/^(?:hey |ok |okay )?(?:athena,? )?(?:(?:can|could|would|will) you )?(?:please )?/, "").replace(/ (?:please|with me|for me)$/, ""), is = pattern => kept(`^(?:${pattern})$`).test(text);
  if (/^\/(?:ar|room)\b/.test(text)) return { size: /\b(?:table|desk|small)\b/.test(text) ? "small" : "life" };
  if (is("(?:open|start|show me|turn on|use|try)(?: the)? (?:ar|augmented reality)(?: mode| view)?") || is("(?:show me |let me see )?(?:you|yourself|athena) in (?:ar|augmented reality)")) return { size: "life" };
  for (const [size, where] of [["small", `(?:on|onto) ${TABLE}`], ["life", `(?:in|into|to|inside) ${ROOM}`], ["life", "(?:in front of|next to|beside) me"]])
    if (is(`(?:come |go )?(?:and )?(?:stand|appear|show up|step|materiali[sz]e|be|come) ${where}`) || is(`(?:show|put|place|project) (?:yourself|you|athena) ${where}`) || is(`(?:show me|let me see|i want to see|i'd like to see) (?:you|yourself|athena|what you look like)(?: standing)? ${where}`)) return { size };
  return null;
}
export const roomAnswer = ({ size = "life" } = {}) => `Press Turn on camera, then point it at the ${sizeById(size).spot} and tap where I should stand. The picture stays on this device.`;
