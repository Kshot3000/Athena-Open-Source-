/**
 * PAGE-ON-1: the short sentence said over a page that is open. "I drank 2
 * glasses" over the water, "pizza tacos sushi" and "again" over the wheel,
 * "add my mom Ana" after the family tree, "what is the angle" over a molecule.
 * And two that lean on a figure: a rent going up, and a timer made shorter.
 * Read after little-on.mjs. Fixed rules, no model, no DOM.
 */
import { kept } from "./kept-pattern.mjs";
import { namesIn } from "./no-commas.mjs";

const LEAD = /^(?:(?:ok|okay|so|well|athena|hey|now|alright|great|thanks|cool|right|hm+|um|uh|oh|then|yes|yeah|no|please|can you|could you)[, ]+)+/i;
const flat = text => String(text ?? "").replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim().replace(/[.!?]+$/, "").replace(LEAD, "").replace(/ (?:please|for me now|thanks|thank you)$/i, "");
const COUNT = { __proto__: null, a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, ten: 10 }, many = word => COUNT[word.toLowerCase()] ?? Number(word);
const cash = value => `$${value.toLocaleString("en-US", Number.isInteger(value) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, sum = text => Number(text.replace(/,/g, ""));
/** Bond angles as measured (NIST), in degrees. */
const ANGLE = { __proto__: null, water: ["104.5", "bent"], "carbon dioxide": ["180", "straight"], methane: ["109.5", "the same between all four"], ammonia: ["107", "a flat pyramid"], benzene: ["120", "the same all around the ring"], ozone: ["117", "bent"], "sulfur dioxide": ["119", "bent"] };
/** What a family spins for. */
const CHOICE = /^(?:pizza|tacos?|sushi|burgers?|chinese|thai|mexican|italian|indian|greek|korean|japanese|curry|soup|salads?|pasta|spaghetti|ramen|pho|wings|bbq|sandwich(?:es)?|subs?|steaks?|noodles|chicken|fish|leftovers|burritos?|hot ?dogs?|breakfast|movies?|bowling|beach|park|pool|hiking|zoo|museum|mall|red|blue|green|yellow)$/i;
/** A word that can't be a thing on a wheel. */
const NOT_A_CHOICE = /^(?:i|it|is|the|a|an|my|what|who|how|why|when|where|add|take|make|play|stop|start|open|close|show|tell|set|turn|put|no|yes|ok|okay|thanks|thank|you|again|spin|next|back|and|save|print|share|remind|call|help|good|great|nice|new|home|done|same|one|more|got|get|buy|order|mix|remove|not|bring|paid|later|milk|eggs)$/i;

/**
 * @param {string} content the owner's sentence
 * @param {{source?: string, answer?: string, asks?: string[], open?: object[], scoring?: boolean}} on what stands before it
 * @returns {string | {as: string} | {say: string, source: string} | null}
 */
export function pageOn(content, { source = "", answer = "", asks = [], open = [], timerNear = false, scoring = false, onWheel = [] } = {}, now = new Date()) {
  const text = flat(content), hers = String(answer).replace(/\*\*/g, ""), own = asks.map(flat), before = own.slice(-4).join(" . "); if (!text || text.length > 100) return null;
  const is = pattern => kept(`^(?:${pattern})$`, "i").exec(text); let m;

  // ── Water ──
  if (source === "track" && /\bwater\b/i.test(`${hers} ${before}`)) {
    if ((m = is("i(?:'ve| have)? (?:just )?(?:drank|had|drunk) (an?|one|two|three|four|five|\\d{1,2}) (glass|glasses|cups?|bottles?)(?: (?:today|already|so far|this morning))?"))) return { as: `i drank ${m[1]} ${m[2]} of water` };
    if ((m = is("(?:and |plus )?(?:(one|two|three|\\d{1,2}) more(?: glass(?:es)?)?|another(?: one| glass)?)(?: just now)?")) && /\bwater\b/i.test(hers)) return { as: `i drank ${m[1] ?? "one"} more glass${!m[1] || /^(?:one|1)$/i.test(m[1]) ? "" : "es"} of water` };
    if (is("how (?:many|much)(?: glasses)?(?: is (?:that|it)| are (?:that|those)| do i have| did i (?:have|drink)| have i had)?(?: (?:today|so far|now|in all|already))+")) return { as: "how much water did i drink today" };
  }

  // ── The wheel ──
  if (source === "wheel") {
    if (is("(?:and )?(?:spin|again|once more|one more time|another (?:one|spin)|spin (?:it|again|the wheel)(?: again)?|go again|try again)")) return "spin again";
    if ((m = is("(?:take|leave) (?:off|out) (?:the )?(.{2,30})|(?:take|leave) (?:the )?(.{2,30}?) (?:off|out)|remove (?:the )?(.{2,30})|(?:no|not) ([a-z]+)"))) { const thing = (m[1] ?? m[2] ?? m[3] ?? m[4]).toLowerCase(); if (onWheel.some(each => String(each).toLowerCase() === thing)) return `take ${thing} off the wheel`; }
    // Said with commas, or words that are known: "pizza tacos sushi", "Emma Liam Noah". Any other three words are talk.
    const things = /,/.test(text) ? text.split(/,? and |,? or |, /i).map(each => each.trim()).filter(Boolean) : text.replace(/ (?:and|or) /gi, " ").split(" "), known = things.every(each => CHOICE.test(each)) || !/,/.test(text) && !!namesIn(text);
    if (things.length > 1 && things.length < 9 && (known || /, .+ (?:and|or) /i.test(text) && things.length > 2 && things.every(each => each.split(" ").length < 3 && /^[a-z][a-z' -]{1,24}$/i.test(each) && !NOT_A_CHOICE.test(each.split(" ")[0])))) return { as: `make a wheel with ${things.slice(0, -1).join(", ")} and ${things.at(-1)}` };
  }

  // ── A game's score ──
  if ((m = is("(?:score|put down|write down|mark) (\\d{1,4})(?: points?)? (?:for|to) ([a-z]{2,16})|(\\d{1,4}) points? (?:for|to) ([a-z]{2,16})"))) {
    const points = m[1] ?? m[3], who = m[2] ?? m[4]; if (scoring) return m[1] ? { as: `${points} points for ${who}` } : null;
    if (!/^(?:this|that|it|the|what|each|every|one)$/i.test(who)) return { say: `Who is playing? Say “keep score for me and Sam”, then “${points} for ${who}”.`, source: "scores" };
  }

  // ── Family ──
  if (is("(?:what(?:'?s| is)|who(?:'?s| is)) (?:on|in) (?:my|the|our) family tree")) return "who is in my family tree";
  if (/\bfamily tree\b/i.test(before) && (m = is("add (?:my )?(?:mom|mother|dad|father|brother|sister|son|daughter|husband|wife|grandma|grandpa|grandmother|grandfather|uncle|aunt|cousin) [a-z][a-z' ]{1,30}")) && !/\btree\b/i.test(text)) return { as: `${text} to my family tree` };

  // ── A molecule ──
  if (/^[^.]{3,40} \([A-Z][A-Za-z\d₀-₉]*\)\./.test(hers) && is("what(?:'?s| is) (?:the |its )?(?:bond )?angle(?: (?:of it|there|in it|between (?:them|the (?:atoms|bonds))))?|how (?:big|wide) is the angle")) { const name = Object.keys(ANGLE).find(each => hers.toLowerCase().startsWith(each)); if (name) return { say: `In ${name} it is **${ANGLE[name][0]}°**: ${ANGLE[name][1]}.`, source: "" }; }

  // ── Passwords, meetings ──
  if (source === "password" && is("where (?:is|did) (?:it|that|you)(?: (?:saved|stored|kept|save it|put it|keep it|go))?|(?:did|do|will) you (?:save|keep|store|remember) (?:it|that)(?: for me)?|is (?:it|that) saved(?: (?:somewhere|anywhere))?")) return { say: "Nowhere. It is only on the page, and when you close it, it is gone. Copy it and keep it in your password manager, or write it on paper.", source: "password" };
  if (is("(?:summari[sz]e|sum up|recap|give me (?:a|the) (?:summary|recap) of|what (?:was|happened) in) (?:my |our |the )?(?:last|latest|previous) meeting|what happened in (?:my |our |the )?(?:last )?meeting")) return "what did we decide in my last meeting";

  // ── A page to watch ── "This page" is not known here: she asks for it once.
  if (source === "" && (m = is("(?:watch|monitor|keep an eye on|track) (?:this|that|a) (?:web ?page|page|web ?site|site|link)( for .{3,40})?"))) return { say: `Which page is it? Give me its address, and say it like “watch example.com/shoes${m[1] ?? " for a change"}”.`, source: "watch" };
  const told = own.slice(-2).map(each => /^(?:watch|monitor|keep an eye on|track) (?:this|that|a) (?:web ?page|page|web ?site|site|link)( for .{3,40})?$/i.exec(each)).findLast(Boolean);
  if (told && /^Which page is it\?/.test(hers) && is("(?:it'?s |the address is )?(?:https?://)?[a-z0-9-]+(?:\\.[a-z0-9-]+)+(?:/\\S*)?")) return { as: `watch ${text.replace(/^(?:it'?s |the address is )/i, "")}${told[1] ?? ""}` };

  // ── A timer ──
  if (timerNear || source === "reminder" && (/\btimer\b/i.test(hers) || open.some(each => /\btimer\b/i.test(String(each.text))))) {
    if ((m = is("(?:make|set|do) (?:it|that|the timer) (an?|one|two|three|four|five|ten|\\d{1,2}) (minutes?|mins?|seconds?|hours?) (less|shorter|more|longer)"))) return /^[lm]/i.test(m[3]) && /less|shorter/i.test(m[3]) ? `take ${m[1]} ${m[2]} off the timer` : `add ${m[1]} ${m[2]} to the timer`;
    if (is("how (?:long|much)(?: is(?: it)?| time)? now|and now|how long now")) return "how long is left on the timer";
    if ((m = is("(?:tell|warn|remind|alert) me (?:when (?:there(?:'?s| is| are) (?:only )?|it(?:'?s| is) (?:at )?)?)(an?|one|two|three|four|five|ten|\\d{1,2}) (?:minutes?|mins?)(?: is| are)? (?:left|to go|remaining|before(?: it(?:'s| is) (?:done|over|up)| the end)?)"))) {
      const runs = open.filter(each => /\btimer\b/i.test(String(each.text))).map(each => new Date(each.due) - now).filter(left => left > 0); const left = runs.length === 1 ? Math.round(runs[0] / 6e4) - many(m[1]) : 0;
      if (runs.length === 1) return left > 0 ? { as: `remind me in ${left} ${left === 1 ? "minute" : "minutes"} that ${many(m[1])} ${many(m[1]) === 1 ? "minute is" : "minutes are"} left` } : { say: "There is less than that left already.", source: "reminder" };
    }
  }

  // ── A rent, or a price, that goes up ──
  const rise = own.slice(-6).map(each => /\b(?:go(?:es|ing)? up|went up|rais(?:es?|ed|ing)|increas(?:es?|ed|ing)|goes? down)\b.{0,24}?(?:by )?(\d{1,2}(?:\.\d+)?) ?(?:%|percent) (?:from|on) \$?(\d[\d,]*(?:\.\d\d)?)/i.exec(each)).findLast(Boolean);
  if (rise && !/down/i.test(rise[0])) {
    const was = sum(rise[2]), more = Math.round(was * sum(rise[1])) / 100, grown = was + more, rent = /\brent\b/i.test(before) || /\brent\b/i.test(own.join(" ")), each = rent ? " a month" : "";
    if (source !== "exact" || /going up|now/.test(hers) || /\$/.test(hers)) {
      if (is("(?:so )?how much (?:is|will|would) (?:that|it)(?: be)?(?: (?:then|now|more|in all|a month))*|(?:so )?what(?:'?s| is| will| would) (?:that|it|my (?:new )?rent|the new (?:rent|price))(?: be)?(?: then| now)?|what does that (?:make|come to)")) return { say: `**${cash(grown)}**${each}. That is ${cash(more)} more than the ${cash(was)} now.`, source: "exact" };
      if (rent && is("(?:and )?(?:how much (?:is (?:that|it) )?)?(?:per|a|in a|each|over a) year|(?:and )?for the year|(?:and )?yearly")) return { say: `**${cash(Math.round(more * 1200) / 100)}** more a year. In all it is ${cash(Math.round(grown * 1200) / 100)} a year.`, source: "exact" };
      const earns = own.concat(text).map(one => /\b(?:i make|i earn|my income is|i bring home|i get)(?: about| around)? \$?(\d[\d,]*)(?: (?:a|per) month)?$/i.exec(one)?.[1]).findLast(Boolean);
      if (rent && is("(?:so )?(?:can|could) (?:i|we) (?:still )?afford (?:it|that)|is (?:that|it) too much")) return earns ? { say: `${cash(grown)} is **${Math.round(grown / sum(earns) * 100)}%** of ${cash(sum(earns))} a month. A common rule is 30%, which would be ${cash(Math.round(sum(earns) * .3))}. ${grown <= sum(earns) * .3 ? "So it fits." : grown <= sum(earns) * .4 ? "So it is a bit over. Many pay that, but it leaves less for the rest." : "So it is well over, and it gets tight with a car or a surprise."}`, source: "exact" } : { say: `A common rule is 30% of what you bring home. For ${cash(grown)} that is about ${cash(Math.ceil(grown / .3 / 50) * 50)} a month. How much do you make a month?`, source: "exact" };
    }
  }
  // "What's 30 percent of my income if I make 4200".
  if ((m = is("(?:and )?(?:what(?:'?s| is)|how much is) (\\d{1,3}(?:\\.\\d+)?) ?(?:%|percent) of (?:my |the )?(?:income|pay|salary|paycheck|wages|take-?home(?: pay)?) if (?:i|we) (?:make|earn|get|bring home) \\$?(\\d[\\d,]*)(?: (?:a|per) (month|week|year))?"))) return { as: `what is ${m[1]} percent of $${m[2]}` };
  return null;
}
