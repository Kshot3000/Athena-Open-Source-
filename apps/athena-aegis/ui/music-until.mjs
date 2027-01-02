/**
 * MUSIC-ASK-1: when the music is to stop. "Play rain for 30 minutes", "stop
 * the music at 11", "sleep timer 45 minutes". Pure words and clock sums; the
 * player does the stopping. Unlike a timer nothing rings: it is meant for
 * somebody who may be asleep by then.
 */
import { RegExp } from "./kept-pattern.mjs";
import { CLOCK_WORDS, SPAN, parseClock, spanMs } from "./reminder-times.mjs";
import { lengthOf } from "./timer-words.mjs";

const MINUTE = 60_000, HOUR = 60 * MINUTE;
/** The longest she plays for a set time, and what "until I fall asleep" comes to. */
export const LONGEST = 24 * HOUR, DOZE = 45 * MINUTE, SLEEP = 30 * MINUTE;
/** The music grows softer this long before it stops. */
export const FADE = 20_000;

const THING = "(?:the |this |that |my |any |all )?(?:music|songs?|tunes?|playlist|playback|piece|sounds?|audio)";
const NOISE = "(?:the |this |that )?(?:rain(?: sounds?)?|waves?|sea|ocean(?: sounds?)?|(?:white |brown |fan )?noise)";
const OFF = thing => `(?:(?:stop|end|pause|kill|cut|(?:turn|switch|shut) off|fade out) (?:playing )?(?:${thing})|(?:turn|switch|shut|fade) (?:${thing}) (?:off|out)|stop playing|have (?:${thing}) (?:stop|end)|let (?:${thing}) (?:stop|end))`;
const WHEN = `(?:(?:in|after) (?:about |around )?(${SPAN})|(${SPAN}) from now|(?:at|around|by) (${CLOCK_WORDS}))`;
const TAIL = new RegExp(`^(.+?)(?: for (?:about |around |the next |only |just )?(${SPAN})|,? (?:until|till|til) (?:about |around |it's |it is )?(${CLOCK_WORDS})|,? (?:until|till|til) i(?:'m| am|'ve| have)? (?:fall(?:ing)?|fallen|am|go(?: to)?)? ?(asleep|sleep)|,?(?: and| but)?(?: then)? (?:${OFF(`it|${THING}|${NOISE}`)}|stop|end) ${WHEN})$`, "i");

// CUE-FIRST-1: what every end of the music has in it. "For my friends" is no length of time.
const END_CUE = /\b(?:until|till|til)\b|\bfor\b.*(?:min|sec|hour|hr|half|quarter|day|week|month)|\b(?:stop|end|pause|kill|cut|off|out)\b/i;
export const cuedEnds = () => [[END_CUE, TAIL]];

export const tidy = said => String(said ?? "").trim().replace(/[’]/g, "'").replace(/\s+/g, " ").replace(/[?.!\s]+$/, "").replace(/^(?:hey |ok |okay )?(?:athena,? )?(?:(?:can|could|would|will) you )?(?:please )?/i, "").replace(/,? please$/i, "");

/** The next time a clock shows this. "Until 11" said at nine in the evening is
 *  eleven at night; a clock without am or pm is whichever comes first. */
export function nextClock(words, now) {
  const clock = parseClock(words); if (!clock) return null;
  const hours = clock.explicit ? [clock.hour] : [clock.hour % 12, clock.hour % 12 + 12];
  const times = hours.flatMap(hour => [0, 1].map(day => new Date(now.getFullYear(), now.getMonth(), now.getDate() + day, hour, clock.minute).getTime()));
  return Math.min(...times.filter(at => at > now.getTime()));
}
const inTime = (span, now) => { const long = spanMs(span); return long >= 5000 && long <= LONGEST ? now.getTime() + long : null; };

/** "play rain for 30 minutes" as { rest: "play rain", until }, or null when no
 *  end is named. `doze` when it is for falling asleep. */
export function takeUntil(said, now = new Date()) {
  const text = tidy(said), hit = END_CUE.test(text) ? TAIL.exec(text) : null; if (!hit) return null;
  const [, rest, span, clock, sleep, after, later, at] = hit;
  if (sleep) return { rest, until: now.getTime() + DOZE, doze: true };
  const long = span ?? after ?? later, until = long ? inTime(long, now) : nextClock(clock ?? at, now);
  return until ? { rest, until } : null;
}

// "In 20 minutes turn off the music" says the same the other way round.
const FIRST = new RegExp(`^(${WHEN.replace(/\((?!\?)/g, "(?:")}),? (.+)$`, "i");
const whole = pattern => new RegExp(`^(?:${pattern})$`, "i");
const STOP_THE = whole(`${OFF(THING)} ${WHEN}`), STOP_IT = whole(`(?:${OFF(`it|this|${NOISE}`)}|stop) ${WHEN}`);
const TIMER = whole(`(?:(?:set|start|put on|give me|add|make) )?(?:a |an |the |my )?(?:(${SPAN}) )?(?:sleep|music) timer(?: (?:for|of|to|at|in))?(?: (?:(${SPAN})|(${CLOCK_WORDS})))?`);
const STAY = whole(`(?:cancel|remove|delete|clear|(?:turn|switch) off|stop|forget) (?:the |my )?(?:sleep|music) timer|(?:turn|switch) (?:the |my )?(?:sleep|music) timer off|(?:don't|do not|never mind,? don't) (?:stop|turn off) (?:${THING}|${NOISE}|it|playing)|(?:keep|go on) playing|(?:keep|leave) (?:${THING}|${NOISE}|it) (?:on|playing|going|running)|no sleep timer`);
const LEFT = whole(`when (?:will|does|is|do) (?:${THING}|${NOISE}|it) (?:stop|end|going to stop|turn off|go off)|how (?:long|much time|much longer)(?: is left)?(?: until| till| before|,? is left(?: on)?| on| will| does)? (?:${THING}|${NOISE}|it|(?:the |my )?(?:sleep|music) timer)(?: (?:stops|ends|turns off|goes off|play|plays|keep playing|has left|left))?`);

/** What is asked about the end of the music that plays now:
 *  { control: "until", until }, { control: "stay" }, { control: "left" } or
 *  null. `playing` is whether there is a song and `until` when it stops.
 *  Words that could mean something else count only while music plays. */
export function parseMusicStop(said, { playing = false, until = null, now = new Date() } = {}) {
  const text = tidy(said).replace(FIRST, "$2 $1"); if (!text || text.length > 90 || /[\n\r]/.test(String(said).trim())) return null;
  const hit = STOP_THE.exec(text) ?? (playing ? STOP_IT.exec(text) : null);
  if (hit) { const long = hit[1] ?? hit[2], at = long ? inTime(long, now) : nextClock(hit[3], now); return at ? { control: "until", until: at } : null; }
  if (!playing) return null;
  if (until && STAY.test(text)) return { control: "stay" };
  if (LEFT.test(text)) return { control: "left" };
  const timer = TIMER.exec(text); if (!timer) return null;
  const long = timer[1] ?? timer[2] ?? (/ (?:at|to) \S+$/i.test(text) ? null : lengthOf(/^(?:\d{1,3}|[a-z]+(?:[ -][a-z]+)?)$/i.test(timer[3] ?? "") ? timer[3] : "")), at = long ? inTime(long, now) : timer[3] ? nextClock(timer[3], now) : now.getTime() + SLEEP;
  return at ? { control: "until", until: at } : null;
}

/** "10:45 pm", the way the app writes a clock (ui/due-words.mjs says it in the other languages). */
export function clockWords(at) { const d = new Date(at), h = d.getHours(); return `${h % 12 || 12}:${String(d.getMinutes()).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`; }
/** How loud it still is, from 1 to 0, `now` milliseconds into the day. A short time has a short fade. */
export const fadeAt = (now, until, set = until - 3 * FADE) => until === null ? 1 : Math.max(0, Math.min(1, (until - now) / Math.max(1, Math.min(FADE, (until - set) / 3))));
