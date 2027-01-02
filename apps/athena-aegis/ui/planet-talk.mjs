/**
 * PLANET-TALK-1: what people say while the Solar system page is what they talk
 * about: "which one is the hottest", "zoom in on it", "can people live there",
 * "what are the rings made of", "go to the next one", "speed it up". The facts are
 * planet-answers.mjs; here "it" and "there" get the name of the world meant.
 */
import { kept } from "./kept-pattern.mjs";
import { planetAnswer } from "./planet-answers.mjs";
import { BODIES, TOUR, bodyById } from "./solar-source.mjs";
import { plain } from "./sky-talk.mjs";

const is = (form, said) => kept(`^(?:${form})$`).test(said), NAMES = BODIES.map(b => b.id).join("|"), NAMED = new RegExp(`\\b(${NAMES})\\b`);
/** The world an answer is about, for the "it" that comes next. */
const worldIn = text => NAMED.exec(text.toLowerCase())?.[1];

/**
 * @param held { body } the world shown or spoken of last
 * @returns {{say, body?}|{open}|{zoom}|{rate}|{tour: true}|null}
 */
export function planetMore(content, held, now = new Date()) {
  const text = plain(content); if (!text || text.length > 100) return null; const id = held?.body ?? "", b = id && bodyById(id);
  if (is("(?:zoom|move|go|get|come|fly|take me|take us)(?: in)?(?: closer| in)?(?: (?:on|to|at|into))? (?:it|that|that one|there)|(?:show me|let me see|lets see|can i see|show) (?:it|that|that one)(?: (?:up close|closer|from up close|from close))?|take me there|lets go there", text)) return id ? { open: { body: id, sizes: false }, close: /zoom|close/.test(text) } : /zoom|close/.test(text) ? { zoom: 1.6 } : null;
  if (is("zoom in(?: (?:more|closer|further|again))*|(?:go |get |come |move )?closer|(?:make it |show it )?bigger", text)) return { zoom: 1.6 };
  if (is("zoom (?:back )?out(?: (?:more|further|again))*|(?:go |move )?(?:farther|further) (?:away|out|back)|(?:make it )?smaller", text)) return { zoom: 1 / 1.6 };
  if (is("(?:(?:show me|go (?:back )?to|back to|show|see) )?(?:them all|all of them|(?:the )?(?:whole|entire) (?:thing|solar system|system)|everything)(?: again)?|zoom all the way out", text)) return { open: { body: null, sizes: false } };
  if (is("(?:show (?:me )?|line |put )?them (?:all )?(?:up )?(?:next to|beside) each other|(?:show (?:me )?|put |see )?them (?:all )?side by side|(?:show (?:me )?|compare )?(?:their|the) (?:real |true )?sizes|line them up|compare (?:them|their size)|how big are they(?: compared to each other)?", text)) return { open: { body: null, sizes: true } };
  const step = /^(?:(?:go|fly|take me|move|show me|whats|what is) (?:on )?(?:to )?)?(?:the )?(next|previous|last)(?: (?:one|planet|world))?$/.exec(text)?.[1] ?? (/^(?:go back|back)(?: one)?$/.test(text) ? "previous" : null);
  if (step) { const at = TOUR.indexOf(id), to = step === "next" ? at < 0 ? 1 : at + 1 : at - 1; if (at < 0 && step !== "next") return { open: { body: null, sizes: false } }; return TOUR[to] ? { open: { body: TOUR[to], sizes: false } } : { say: step === "next" ? "That was the last one. Say “show me all of them” to go back." : "That is where it starts, at the Sun." }; }
  if (is("(?:speed|hurry) (?:it|them|things|time|this) up|(?:make (?:it|them) )?(?:go |move |spin |turn )?faster|(?:make|let) (?:it|them|the planets) (?:move|spin|turn|go(?: around)?)|(?:show me|can i see) (?:how )?(?:they|them|it) (?:move|moving|go around|going around)|run time(?: faster)?|speed up(?: time)?|even faster", text)) return { rate: "up" };
  if (is("slow (?:it|them|down|it down|them down)(?: a (?:bit|little))?|(?:go |move )?slower|not so fast", text)) return { rate: "down" };
  if (is("(?:stop|freeze|pause) (?:it|them|time|that|moving|the planets)|(?:back to )?(?:now|today|real time|normal speed)|normal", text)) return { rate: "now" };
  if (is("(?:start|give me|take me on|lets do|do|show me|can i have) (?:the|a) tour(?: (?:of (?:it|them|the (?:planets|solar system))))?|tour|guide me(?: through)?|walk me through(?: (?:it|them))?|tell me about (?:them|all of them|each(?: one)?)", text)) return { tour: true };
  // Names and figures: the same answers a question with the name in it gets.
  const tell = asked => { const say = planetAnswer(asked, [], now); return say ? { say, body: NAMED.exec(asked)?.[1] ?? worldIn(say) ?? id } : null; };
  const direct = tell(text); if (direct) return direct;
  if (is("(?:whats|what is|in what|what|which) (?:the )?order(?: (?:are|do) (?:they|the planets) (?:in|go(?: in)?|come(?: in)?))?|(?:name|list|say|tell me) (?:them|all of them|the planets)(?: all)?(?: in order)?|how many (?:are there|planets(?: are there)?)", text)) return { ...tell("what are the planets in order"), body: id };
  const best = /^(?:and )?(?:(?:what|which)(?: one| planet)?(?:s| is)? |whats )?the (\w+est)(?: one| planet)?$/.exec(text)?.[1]; if (best) { const got = tell(`which planet is the ${best}`); if (got) return got; }
  if (/^what(?:s| is| are) (?:the|its|those|these) rings(?: made (?:out )?(?:of|from))?$|^what are (?:they|the rings) made (?:out )?of$/.test(text) && (b && b.kind === "planet" || !id)) return tell(`what are the rings of ${id || "saturn"} made of`);
  if (!id) return null;
  const there = text.replace(/\b(?:up|over|out) there$/, "there").replace(/^(is|are) there (any |a )?(\w+)$/, `$1 there $2$3 on ${id}`).replace(/ on (?:it|there)$/, ` on ${id}`).replace(/\bto get there$/, `to get to ${id}`).replace(/ to there$/, ` to ${id}`)
    .replace(/^(.*) there$/, (_, before) => `${before} ${/ (?:go|been|be|gone|get|fly|travel|move)$/.test(before) ? "to" : "on"} ${id}`);
  // "How cold is it there" has its "it" already.
  return tell(there !== text ? there : text.replace(/\bits\b/g, id).replace(/\b(?:it|that|this|that one|this one|this planet|that planet|the planet|she|he)\b(?! (?:true|all|is))/, id));
}
