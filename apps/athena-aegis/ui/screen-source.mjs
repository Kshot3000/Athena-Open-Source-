// SCREEN-SEE-1: "what's on my screen?" in plain words, and the one picture
// the native side hands back (src-tauri/src/screen_look.rs). She looks only
// when these words are the owner's own; nothing looks again by itself.

/** Offered from the + menu, for an owner who has not typed a question. */
import { RegExp } from "./kept-pattern.mjs";
export const SCREEN_QUESTION = "What is on my screen?";
export const SCREEN_ELSEWHERE = "She can look at your screen on a Windows PC, not on this device.";

const POLITE = /^(?:(?:hey |ok(?:ay)? )?athena[,:! ]+)?(?:(?:please|now|hey|ok(?:ay)?|so)[, ]+)*(?:(?:can|could|would|will) you (?:please )?)?/;
const THING = "(?:screen|display|monitor)";
const PLACE = `(?:(?:my|the|this)(?: (?:whole|entire|current|computer|pc|laptop|other))? ${THING}|(?:my|the|this|that|(?:my |the )?(?:front|open|current|active)) window)`;
const LOOK = "(?:take (?:a |another )?(?:quick |closer )?look at|have (?:a |another )?look at|look (?:again )?at|see|check(?: out)?|view|read|describe|explain|summari[sz]e|translate|analy[sz]e)";
const PATTERNS = [
  new RegExp(`^${LOOK} (?:(?:what(?:'s| is)|everything|the \\w+(?: \\w+)?|whatever(?:'s| is)?) (?:currently )?(?:on|in) )?${PLACE}\\b`),
  new RegExp(`^(?:tell me |show me |do you (?:know|see) )?what(?:'s| is| do you see| can you see|'s showing| does it say)(?: (?:currently|showing|shown|open|this|that|wrong|happening|going on))*(?: (?:\\w+ ){0,3})?(?:on|in|with) ${PLACE}\\b`),
  new RegExp(`^(?:help me|i need help|give me a hand)(?: \\w+){0,6} (?:on|with|in) (?:what(?:'s| is) on )?${PLACE}\\b`),
  new RegExp(`^(?:do you|can you|are you able to) see (?:${PLACE}|what i(?:'m| am) (?:looking at|seeing|doing))\\b`),
  new RegExp(`^(?:what|who|which|where|why|how|is|are|does|do)\\b.{0,160}\\b(?:on|in) (?:my ${THING}|this window)\\b.{0,80}$`),
  /^(?:what am i (?:looking at|seeing)|look at (?:this|what i(?:'m| am) (?:doing|looking at|seeing|working on)))(?: (?:right )?now)?[?.! ]*$/,
];
// The screen as a thing, or as a place to put something.
const OTHER = /\b(?:brightness|resolution|refresh rate|wallpaper|background|screensaver|flicker\w*|crack\w*|broken|clean\w*|protector|record\w*|share|sharing|mirror\w*|turn(?:ed)? (?:on|off)|lock\w*|dim\w*|black screen|blue screen|size|inches|(?:make|get|need|want)\b.*\b(?:bigger|larger|smaller)|screen time|settings?|split|cast(?:ing)?|dark mode|every (?:\d+ )?(?:second|minute|hour)s?)\b/;

/**
 * @returns {{ window: boolean, question: string } | null} window: only the
 * window in front, which she reads much more sharply than a whole screen.
 */
export function parseScreenRequest(content) {
  const said = String(content ?? "").trim();
  const text = said.toLowerCase().replaceAll("’", "'").replace(/\s+/g, " ");
  if (!text || text.length > 600) return null;
  const command = /^\/(screen|window)\b/.exec(text);
  if (command) return { window: command[1] === "window", question: said.slice(command[0].length).trim() || SCREEN_QUESTION };
  // Only the first sentence decides; the rest is the question about it.
  const first = /^.*?(?:[?!](?= |$)|\.(?= |$)|$)/.exec(text)[0], asked = first.replace(POLITE, "");
  if (OTHER.test(first) || !PATTERNS.some(pattern => pattern.test(asked) || pattern.test(first))) return null;
  return { window: /\bwindow\b/.test(first), question: said };
}

/** What she answers when she can't look, and what works instead; null when she can, or when only her brain is still asleep. */
export function screenBlind({ pc, ready, vision, off }) {
  if (!pc) return { id: "screen", answer: "No, I can look at a screen only on a Windows PC. On a phone, take a screenshot and open it under **Photos**: I read the words on it.", show: { card: "nav-photos" } };
  if (!ready || vision || off) return null;
  return { id: "screen", answer: "Not yet: the brain I use can't see pictures. Get **Seeing photos** for it under **Models** in Settings. Then I look at your screen whenever you ask, and never by myself.", show: { card: "nav-model" } };
}

/** The bitmap Windows gave, as a file the photo reader opens. */
export function screenFile(look) {
  const data = typeof look?.image === "string" ? atob(look.image) : "";
  if (!data.startsWith("BM")) throw new Error("The picture of the screen did not arrive. Ask again.");
  const bytes = Uint8Array.from(data, letter => letter.charCodeAt(0));
  const name = look.shows === "window" && look.title ? `Window: ${look.title}` : "Your screen";
  return new File([bytes], name, { type: "image/bmp" });
}
