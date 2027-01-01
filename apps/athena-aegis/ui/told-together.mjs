/**
 * TOLD-TOGETHER-1: "my car battery died", "I have jumper cables", "how do I do it". The app knows the steps for "my car
 * battery died, how do I jump it", but people tell a thing in two or three short lines, and the bare question at the end
 * went to her model, which got the order of the clamps wrong (4B, 2027-01-01). About a third of such questions had an
 * answer waiting. So a bare question is read once more together with what was told just before it.
 */
import { longAgo } from "./long-ago.mjs";
const plain = text => String(text ?? "").toLowerCase().replace(/[’‘']/g, "").replace(/[?!.]+$/, "").replace(/\s+/g, " ").trim();
const IT = "(?:it|this|that|him|her|them)", NOW = "(?: (?:now|first|today|then|about (?:it|this|that)))*";
const BARE = new RegExp(`^(?:(?:so|but|and|ok|okay|oh no|omg|well|now|please|help) )*(?:${[
  `what (?:do|should|can|could|am|would) (?:i|we) (?:even )?(?:do|supposed to do)${NOW}`, "what now", "help(?: me)?(?: please)?", "what helps", "what can help", "what would help", "any (?:advice|tips|ideas|suggestions)",
  `how (?:do|can|should) (?:i|we) (?:do|fix|stop|handle|clean|treat|start|use) ?(?:${IT})?${NOW}`, `should (?:i|we) (?:worry|be worried|do (?:something|anything)|(?:call|see|go to) (?:a|the|my) (?:doctor|vet|dentist|plumber|mechanic|er|hospital)|wait)${NOW}`,
  `is (?:it|this|that) (?:bad|dangerous|serious|safe|ok|okay|normal|an emergency|contagious|legal|urgent)(?: to .{3,20})?`, `can (?:it|this|that) wait(?: .{3,15})?`, `can i (?:still )?(?:drive|use|eat|drink) ?(?:${IT})?(?: home| like this)?`, "am i (?:ok|okay|in trouble)", "will (?:he|she|it|they) be (?:ok|okay|fine|alright)",
].join("|")})$`);
// A question about something else ends the story, and so does a wish for a tool.
const OTHER = /\?\s*$|^(?:(?:so|but|and|ok) )*(?:can|is|are|was|were|did|does|do|turn|skip|stop|find|give|explain|what|whats|how|when|where|who|why|which|can you|could you|play|open|show|set|remind|tell me|write|make me|search|add|call|thanks|thank you|never ?mind|ok|okay|yes|no|nope|yeah)\b/;

/**
 * The answer the app has for the whole story, or "". `read`: what the app answers to one line alone.
 * What was said already for a line of it isn't said again.
 */
export function toldTogether(text, earlier, read) {
  const ask = plain(text); if (!BARE.test(ask)) return "";
  const story = [];
  for (const line of earlier.slice(-4).reverse()) { const said = plain(line); if (!said || said.length > 110 || OTHER.test(said) || /\?\s*$/.test(line)) break; story.unshift(said); }
  // Long over, or a goodbye: nobody asks for first steps there.
  if (story.some(line => longAgo(line) || /\b(?:years?|months?) ago\b|\blast (?:year|month|spring|summer|fall|winter)\b|\bput (?:\w+ ){1,3}(?:down|to sleep)\b|\bpassed away\b|\bsold out\b/.test(line) || /\broad\b/.test(line) && !/\b(?:snow\w*|ice|icy|salt|freez\w*)\b/.test(line))) return "";
  // Mold on a wall isn't mold on bread.
  const home = story.some(line => /\b(?:mold|mould|mildew)\b/.test(line) && !/\b(?:bread|cheese|food|jam|fruit|berr\w*|strawberr\w*|leftovers|coffee|loaf|pizza)\b/.test(line)); if (home) return "";
  // A film night, a training plan and a good wish are no trouble that needs a way out.
  if (!story.length || story.some(line => /\b(?:movies?|films?|workouts?|happy|merry|jokes?|songs?|games?)\b/.test(line))) return "";
  const given = new Set(story.map(line => read(line)).filter(Boolean)), ways = new Set([`${story.at(-1)} ${ask}`, `${story.slice(-2).join(" ")} ${ask}`, `${story[0]} ${ask}`, `${story.join(", ")}, ${ask}`]);
  for (const way of ways) {
    const answer = way.length <= 200 && read(way); if (!answer) continue;
    if (given.has(answer)) return ""; if (typeof answer !== "string" || !/^(?:what|how|any|help)\b/.test(ask)) return answer;
    // "What should I do" isn't a yes or no question.
    const rest = answer.replace(/^(?:Yes|No)[,.:] +/, ""); return rest[0].toUpperCase() + rest.slice(1);
  }
  return "";
}
