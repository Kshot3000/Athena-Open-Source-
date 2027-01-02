/**
 * GRAPH-TALK-1: graphs as people really talk about them. "Make it steeper",
 * "move it up 3", "where does it cross zero", "what's the slope", "a line with
 * slope 2 through (0, 3)", "make a graph of my weight 180 178 177". Only reads
 * and works out; views-does.mjs draws it. Fixed rules, no model, no page.
 */
import { kept, RegExp } from "./kept-pattern.mjs";
import { areaUnder, features, number, plainMath, readFormula, readFormulas, startValues } from "./graph-source.mjs";
import { lineThrough, readNumber, readNumbers, written } from "./graph-numbers.mjs";
import { crossings } from "./view-next.mjs";

const COURTESY = /^(?:(?:hey|hi|ok|okay|so|um|uh|well|now|please|then|cool|great|nice|thanks|athena|and|also|actually)[,.! ]+)*(?:(?:can|could|would|will) (?:you|we|i) (?:please )?|(?:i want|i'd like|i need|let's) (?:you )?(?:to )?|please )*/i;
export const plain = text => String(text ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim().replace(COURTESY, "").replace(/(?:[,\s]+(?:please|thanks|thank you|athena|for me|now|instead))*[.?!\s]*$/i, "").trim();
const COUNT = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, twenty: 20, hundred: 100, half: .5, "a half": .5 };
const COUNTS = Object.keys(COUNT).join("|"), NUM = `[-−]?\\d+(?:[.,]\\d+)?|(?:negative |minus )?(?:${COUNTS})`, LETTER = /(?<![a-z])x(?![a-z])/g;
const value = text => { const raw = String(text ?? "").toLowerCase().trim().replace("−", "-").replace(",", "."), down = /^(?:negative|minus) /.test(raw), bare = raw.replace(/^(?:negative|minus) /, ""), n = Object.hasOwn(COUNT, bare) ? COUNT[bare] : Number(bare); return down ? -n : n; };
const neat = n => number(Math.abs(n - Math.round(n)) < 1e-6 ? Math.round(n) : Math.round(n * 100) / 100), plainly = n => String(Number(n.toFixed(4)));
const list = parts => parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
/** "Two x plus one" as digits: a word for a number, only where a formula is read. */
const digits = text => text.replace(new RegExp(`\\b(${COUNTS.replace("|a half", "")})\\b(?! (?:of )?(?:curves?|lines?|graphs?)\\b)`, "gi"), word => word.toLowerCase() === "half" ? "0.5" : String(COUNT[word.toLowerCase()])).replace(/\bnegative (?=[\dx])/gi, "-").replace(/\bf of x\b/gi, "y").replace(/\bis equal to\b/gi, "=");
/** a·x² + b·x + c as people write it. */
export function written2(a, b, c) { const part = (n, mark) => !n ? "" : `${n < 0 ? " - " : " + "}${Math.abs(n) === 1 && mark ? "" : plainly(Math.abs(n))}${mark}`, all = `${part(a, "x^2")}${part(b, "x")}${part(c, "")}` || " + 0"; return `y = ${all.startsWith(" - ") ? "-" : ""}${all.slice(3)}`; }
/** The three figures of a line or a parabola, or null for any other curve. */
function simple(f) {
  const c = f(0), up = f(1), down = f(-1); if (![c, up, down].every(Number.isFinite)) return null; const a = (up + down) / 2 - c, b = (up - down) / 2, same = x => Math.abs(f(x) - (a * x * x + b * x + c)) <= 1e-7 * (1 + Math.abs(f(x)));
  return [-7.3, -2.9, .37, 2.6, 5.1, 11.7].every(x => Number.isFinite(f(x)) && same(x)) ? { a: Math.abs(a) < 1e-10 ? 0 : a, b: Math.abs(b) < 1e-10 ? 0 : b, c } : null;
}

// ---- the first sentence ----
const SHOWS = "(?:draw|sketch|show(?: me)?|plot|graph|chart|make|create|give me|put)(?: me)?", POINT = "\\(? ?(-?\\d+(?:\\.\\d+)?) ?(?:,|and|comma| ) ?(-?\\d+(?:\\.\\d+)?) ?\\)?";
/** "My weight 180 178 177", "5 apples 3 oranges and 7 bananas": numbers that stand beside words. @returns {numbers}|null */
function counted(body) {
  const row = body.replace(/\s+(?:and|&)\s+/gi, ", ").replace(/,\s*,/g, ",").trim(), bare = /^(?:(?:my|the|our|this|these|some) )?((?:[\p{L}'-]+ ){0,4}?)(?:(?:of|was|were|is|are|from|for|the|last|past|week|days?|weeks?|months?) )*[:=,-]? ?((?:[$€£]?\d+(?:\.\d+)?k?%?(?:[,\s]+|$)){3,})$/iu.exec(row);
  if (bare) return { numbers: bare[2].trim().split(/[,\s]+/).filter(Boolean).join(", ") };
  const pairs = [...row.matchAll(/(?:^|,\s*|\s+)([$€£]?\d+(?:\.\d+)?)\s+(\p{L}[\p{L}'-]*(?: \p{L}[\p{L}'-]*)?)(?=,|\s+[$€£]?\d|$)/gu)];
  return pairs.length > 1 && pairs.map(hit => hit[0]).join("").replace(/\s/g, "") === row.replace(/\s/g, "") ? { numbers: pairs.map(hit => `${hit[2]}: ${hit[1]}`).join("\n"), lines: true } : null;
}
/** What opens the page in words its own readers do not know. @returns {{formula}|{numbers, look?}|{say, asked: true}|null} */
export function graphStart(content) {
  const text = plain(content), low = text.toLowerCase(); if (!text || text.length > 220 || /\n/.test(text)) return null;
  if (/^(?:(?:make|draw|create|show|build|give)(?: me)? |i need |i want )?(?:a|an|the|some)? ?(?:bar |line |simple |nice )*(?:graph|chart|plot)s?$/.test(low) && /\b(?:a|an)\b|^(?:make|draw|create|build)/.test(low)) return { say: "Of what? Tell me the numbers with their names, such as “rent 1200, food 500, gas 150”, or a formula, such as “y = 2x + 1”.", asked: true };
  const line = `(?:${SHOWS} )?(?:a |the )?(?:straight )?line`;
  const tilt = new RegExp(`^${line} (?:with|that has|which has|of)(?: a| the)? slope (?:of |= ?)?(-?\\d+/\\d+|${NUM})(.*)$`).exec(low);
  if (tilt) {
    const [over, under] = tilt[1].split("/"), m = under ? Number(over) / Number(under) : value(over), rest = tilt[2], at = new RegExp(`(?:y[- ]?intercept|crosses y|crossing y) (?:of |at |= ?|is )?(${NUM})`).exec(rest), by = new RegExp(`(?:through|at|point)(?: the)?(?: point)? ${POINT}`).exec(rest);
    if (Number.isFinite(m)) return { formula: written2(0, m, at ? value(at[1]) : by ? Number(by[2]) - m * Number(by[1]) : 0) };
  }
  const two = new RegExp(`^${line} (?:(?:that |which )?(?:goes|going|passes|passing|runs|running) )?(?:through|between|from)(?: the)?(?: points?)? ${POINT} ?(?:,|and|to) ?${POINT}$`).exec(low);
  if (two) { const [x1, y1, x2, y2] = two.slice(1).map(Number); return x1 === x2 ? y1 === y2 ? { say: "Those are the same point. A line needs two different ones." } : { formula: `x = ${x1}` } : { formula: written2(0, (y2 - y1) / (x2 - x1), y1 - x1 * (y2 - y1) / (x2 - x1)) }; }
  const round = new RegExp(`^(?:${SHOWS} )?(?:a |the )?circle (?:with|of)(?: a)? radius (?:of )?(${NUM})(?: (?:on|as) (?:a |the )?graph)?$`).exec(low); if (round && /graph|plot/.test(low)) return { formula: `x^2 + y^2 = ${plainly(value(round[1]) ** 2)}` };
  const told = new RegExp(`^(?:${SHOWS} )?(?:(?:a |the )?(?:graph|plot|curve|line|function|equation|parabola)(?: of| for| is)? )?(.+)$`, "i").exec(text)[1], ordered = new RegExp(`^${SHOWS} `, "i").test(text), sum = digits(told);
  // A formula with a letter in it: "draw y = x squared", "y equals two x plus one". A bare "x = 5" may be a sum to solve.
  if (/(?:=|\bequals\b|\^|²|³|\bsquared\b|\bcubed\b|\b(?:sin|cos|tan|sqrt|log)\b|(?:\d ?x|x) (?:plus|minus|times) \d)/i.test(sum) && /(?<![a-z])[xy](?![a-wz])/i.test(sum) && (ordered || /^y ?(?:=|equals).*x/i.test(sum)) && !/\b(?:solve|what|why|how|when|find)\b/i.test(sum)) try { if (readFormulas(sum).every(g => g.kind !== "level" || /y/i.test(sum))) return { formula: sum }; } catch { /* Not a formula after all. */ }
  const named = kept("^(?:(?:make|draw|show|create|give)(?: me)? |put |turn |plot |graph |chart )(?:a |an |the |these |this |my )*(?:simple |nice )?(bar |line |column )?(?:graph|chart|plot)?(?: (?:of|for|with|from|showing|out of))? ?(.+)$", "i").exec(text) ?? null;
  const later = /^(.*?\d.*?),? (?:(?:and |then )?(?:can you |please )?(?:graph|plot|chart) (?:it|that|them|this|those)|(?:make|draw) (?:a|me a) (bar |line )?(?:graph|chart)(?: of (?:it|that|them|this|those))?)$/i.exec(text);
  const body = later ? later[1].replace(/^(?:i|we|it|he|she|they) (?:weighed|weigh|ran|walked|spent|sold|made|got|slept|had|was|were|earned|drove|paid|saved|used) /i, "") : named && /^(?:make|draw|show|create|give|put|turn).*\b(?:graph|chart|plot)\b|^(?:graph|plot|chart)\b/i.test(text) ? named[2].replace(/^(?:graph|chart|plot) (?:of |for )?/i, "") : ""; if (!body || /[=^*/()]/.test(body) || /\b(?:times|plus|minus|divided)\b/i.test(body)) return null;
  const got = counted(body), kind = (later?.[2] ?? named?.[1] ?? "").trim().toLowerCase(); return got ? { ...got, ...(kind && { look: kind === "line" ? "line" : "bars" }) } : null;
}
/** The numbers, said after she asked what the graph is of. */
export function graphAnswered(content) { const text = plain(content); if (!/\d/.test(text) && !/x/i.test(text)) return null; return graphStart(`graph ${text}`) ?? (readNumbers(text)?.values?.length > 1 ? { numbers: text } : null); }

// ---- the next sentence about a formula ----
const IT = "(?:it|that|this|the (?:line|curve|graph|parabola|function|wave|circle|whole thing))";
const PENS = "Each curve has its own color here so they can be told apart, and I can't change that.";
/** The zeros, looked for well beyond what is on the page. */
function zerosOf(f) {
  const own = simple(f);
  if (own) { const { a, b, c } = own; if (!a) return b ? { at: [-c / b] } : { at: [], flat: c === 0 }; const d = b * b - 4 * a * c; if (Math.abs(d) < 1e-12) return { at: [-b / (2 * a)], touch: true }; return d < 0 ? { at: [], never: true } : { at: [(-b - Math.sqrt(d)) / (2 * a), (-b + Math.sqrt(d)) / (2 * a)].sort((p, q) => p - q) }; }
  const found = features(f, -50, 50, 6000); return { at: found.zeros.map(({ x }) => x).sort((p, q) => p - q), near: true };
}
/** A few of many: the ones closest to the middle. */
const closest = (at, most = 4) => at.length <= most ? at : at.toSorted((a, b) => Math.abs(a) - Math.abs(b)).slice(0, most).sort((a, b) => a - b);
/** @param last {formula} on the page  @returns {{open: {formula}, say?}|{answer}|{window: [number, number], say}|{letter, value, say}|{clear: true}|null} */
export function graphTalk(content, last) {
  const raw = plain(content), text = raw.toLowerCase(); if (!last?.formula || !raw || raw.length > 140) return null; let graphs; try { graphs = readFormulas(last.formula); } catch { return null; }
  const is = form => new RegExp(`^(?:${form.replaceAll("IT", IT)})$`).test(text), get = form => new RegExp(`^(?:${form.replaceAll("IT", IT)})$`).exec(text), k = startValues(graphs), curves = graphs.filter(g => g.kind === "curve");
  if (is("(?:can you )?(?:change|make|turn|paint|color) (?:IT|the color|them|the (?:first|second|other) (?:one|line|curve))(?: of IT)?(?: to| in)?(?: (?:a )?(?:different |another |new )?(?:color|red|blue|green|yellow|orange|purple|pink|white|black|gold|gr[ae]y))?|(?:a )?(?:different|another) color") && /\b(?:color|red|blue|green|yellow|orange|purple|pink|white|black|gold|gr[ae]y)\b/.test(text)) return { answer: PENS };
  if (is("print (?:IT|a copy)(?: out)?")) return { answer: "I can't print from here. Say “save it” and it becomes a picture, which you can print." };
  const clear = is("(?:start (?:over|again)|clear (?:IT|everything|the page)|(?:a |draw a |make a )?new (?:graph|one)|erase IT|delete IT|get rid of IT)"); if (clear) return { clear: true };
  // ---- one of several
  const which = get("(?:remove|delete|take (?:off|away|out)|get rid of|hide|drop|erase|lose) (?:the )?(first|second|third|fourth|last|other|new)(?: (?:one|line|curve|graph|formula))?|(?:remove|delete|take (?:off|away|out)|get rid of|hide|drop|erase) (.+)|(?:only|just|keep only|keep just|only keep)(?: show)? (?:the )?(first|second|third|fourth|last)(?: (?:one|line|curve|graph))?");
  if (which && graphs.length > 1) {
    const order = { first: 0, second: 1, third: 2, fourth: 3, last: graphs.length - 1, other: graphs.length - 1, new: graphs.length - 1 }, only = which[3]; let at = order[which[1] ?? only];
    if (which[2]) { let sought = ""; try { sought = readFormula(digits(which[2].replace(/^the (?:line |curve )?/, ""))).label; } catch { const kind = /\b(line|parabola)\b/.exec(which[2])?.[1], fits = g => { const own = g.kind === "curve" && simple(x => g.f(x, k)); return own && (kind === "line" ? !own.a : !!own.a); }; if (kind && graphs.filter(fits).length === 1) sought = graphs.find(fits).label; } at = graphs.findIndex(g => g.label === sought); if (at < 0) return null; }
    if (at >= graphs.length) return { answer: `There are only ${graphs.length} of them.` };
    return { open: { formula: graphs.filter((_, n) => only ? n === at : n !== at).map(g => g.source).join(", ") } };
  }
  const window = get(`(?:show (?:me |it )?|zoom (?:in |out )?(?:to )?|go |look at it |draw it |make it go |only |just )?(?:x )?(?:from|between) (?:x ?= ?)?(${NUM}) (?:to|and) (${NUM})`); if (window) { const a = value(window[1]), b = value(window[2]); return b > a ? { window: [a, b], say: `It goes from x = ${neat(a)} to x = ${neat(b)} now.` } : null; }
  const set = get(`(?:make|set|let|put|what if|change|try|with|if|when) ([a-wz]) (?:is|be|=|equals|to|as|at)? ?(${NUM})|([a-wz]) ?= ?(${NUM})`), letter = set?.[1] ?? set?.[3]; if (letter && Object.hasOwn(k, letter)) return { letter, value: value(set[2] ?? set[4]), say: `${letter} is ${neat(value(set[2] ?? set[4]))} now.` };
  if (!curves.length || curves.some(g => g.sliders.length)) return null;
  const g = curves.at(-1), f = x => g.f(x, k), own = simple(f), name = curves.length > 1 ? g.label : "It", rest = graphs.filter(other => other !== g), body = `(${plainMath(g.source).replace(/^(?:y|f ?\( ?x ?\)) ?= ?/, "").replace(/ ?= ?y$/, "")})`;
  /** Put a changed curve in the place of the newest one. */
  const redraw = (formula, say) => { try { const now = readFormula(formula); return { open: { formula: [...rest.map(other => other.source), formula].join(", ") }, say: `${say} Now it is ${now.label}.` }; } catch { return null; } };
  const poly = (a, b, c, say) => redraw(written2(a, b, c), say);
  // ---- its shape
  const much = "(?:a (?:bit|little|lot) |much |way |even |some )?", steep = get(`(?:make IT |can it be |draw it |go )?${much}(steeper|sharper|narrower|skinnier|thinner|tighter|taller|higher waves|stronger|flatter|wider|shallower|less steep|gentler|shorter|fatter)`);
  if (steep) { const more = /^(?:steep|sharp|narrow|skinn|thin|tight|tall|higher|strong)/.test(steep[1]), by = more ? 2 : .5, words = more ? "It rises twice as fast." : "It rises half as fast."; if (!own) return /^(?:wider|fatter|narrower|skinnier|thinner|tighter)$/.test(steep[1]) ? redraw(`y = ${body.replace(LETTER, `(${by}*x)`)}`, more ? "It is half as wide." : "It is twice as wide.") : redraw(`y = ${by}*${body}`, more ? "It is twice as tall." : "It is half as tall."); if (own.a) { const h = -own.b / (2 * own.a), low = f(h), a = own.a * by; return poly(a, -2 * a * h, a * h * h + low, /^(?:wid|fat|narrow|skinn|thin|tight)/.test(steep[1]) ? more ? "It is narrower." : "It is wider." : more ? "It is twice as steep." : "It is half as steep."); } return own.b ? poly(0, own.b * by, own.c, words) : { answer: "It is flat, so there is nothing to make steeper. Say “slope 2” and I tilt it." }; }
  const tilt = own && !own.a && get(`(?:make |change |set )?(?:the )?slope(?: (?:to|be|is|of|=))? ?(${NUM})`); if (tilt) return poly(0, value(tilt[1]), own.c, "");
  const push = get(`(?:move|shift|slide|push|bring|pull|raise|lower|nudge) IT(?: (up|down|left|right|to the left|to the right|over))?(?: by)?(?: (${NUM}))?(?: (?:units?|steps?|spaces?|squares?))?(?: (up|down|left|right|to the left|to the right))?|(${NUM})(?: (?:units?|steps?|spaces?))? (up|down|higher|lower|left|right|to the left|to the right)|(?:a (?:bit|little) )?(up|down|higher|lower)(?: (?:by )?(${NUM}))?`);
  if (push) {
    const way = (push[1] && push[1] !== "over" ? push[1] : push[3] ?? push[5] ?? push[6] ?? (/^raise/.test(text) ? "up" : /^lower/.test(text) ? "down" : "")).replace(/^to the /, "").replace("higher", "up").replace("lower", "down"), n = push[2] ?? push[4] ?? push[7] ? value(push[2] ?? push[4] ?? push[7]) : 1; if (!way) return { answer: "Which way? Say “up 3”, “down 2”, “left 1” or “right 4”." };
    const dx = way === "left" ? -n : way === "right" ? n : 0, dy = way === "up" ? n : way === "down" ? -n : 0, say = `I moved it ${way} by ${neat(n)}.`;
    return own ? poly(own.a, own.b - 2 * own.a * dx, own.a * dx * dx - own.b * dx + own.c + dy, say) : redraw(`y = ${dx ? body.replace(LETTER, `(x${dx > 0 ? "-" : "+"}${Math.abs(dx)})`).slice(1, -1) : body.slice(1, -1)}${dy ? `${dy < 0 ? "-" : "+"}${Math.abs(dy)}` : ""}`, say);
  }
  if (is("(?:flip|turn|mirror|reflect) IT(?: (?:over|upside down|around|the other way(?: (?:around|up))?|over the x[- ]?axis|in the x[- ]?axis|across the x[- ]?axis))?|(?:make IT )?(?:go |point |open )?(?:upside down|(?:the other way|downwards?)(?: up| around)?)")) return own ? poly(-own.a, -own.b, -own.c, "I turned it upside down.") : redraw(`y = -${body}`, "I turned it upside down.");
  if (is("(?:flip|mirror|reflect) IT (?:sideways|left to right|(?:over|in|across) the y[- ]?axis)")) return own ? poly(own.a, -own.b, own.c, "I mirrored it left to right.") : redraw(`y = ${body.replace(LETTER, "(-x)")}`, "I mirrored it left to right.");
  // ---- what is true of it
  const lead = curves.length > 1 ? `${g.label}: it` : "It";
  if (is("(?:where|when|at what points?) (?:does|do|will|is) IT (?:cross(?:es)?|hit|touch|meet|reach|equal to|equal|go through|at)? ?(?:the )?(?:zero|0|x[- ]?axis|the bottom line)|(?:what(?:'s| is| are) |find |give me )?(?:the |its )?(?:zeros?|zeroes|roots?|solutions?|x[- ]?intercepts?)(?: of IT)?|(?:when|where) is (?:IT|y) (?:zero|0)|solve IT(?: for x)?|what(?:'s| is) x(?: (?:when|if) y is (?:zero|0))?")) {
    const { at, touch, never, near, flat } = zerosOf(f); if (flat) return { answer: `${lead} is zero everywhere.` }; if (!at.length) return { answer: near ? `${lead} doesn't cross zero between x = −50 and x = 50.` : never ? `${lead} never crosses zero.` : `${lead} never crosses zero. It is flat.` };
    const shown = closest(at); return { answer: `${lead} ${touch ? "touches" : "crosses"} zero at ${list(shown.map(x => `x = ${neat(x)}`))}.${shown.length < at.length ? " It does so many more times. These are the ones nearest the middle." : ""}${shown.some(x => Math.abs(x * 100 - Math.round(x * 100)) > 1e-4) ? " Rounded to two places." : ""}` };
  }
  if (is("(?:what(?:'s| is) |find )?(?:the |its )?y[- ]?intercept(?: of IT)?|where does IT (?:start|begin|cross (?:the )?y(?:[- ]?axis)?|hit (?:the )?y(?:[- ]?axis)?)")) { const y = f(0); return { answer: Number.isFinite(y) ? `${lead} crosses the y axis at ${neat(y)}.` : `${lead} doesn't meet the y axis.` }; }
  const spot = get(`(?:what(?:'s| is) |find |how steep is IT|tell me )?(?:the |its )?(?:slope|gradient|steepness)?(?: of IT)?(?: (?:at|when|where) (?:x (?:=|is|equals) ?)?(${NUM}))?`); if (spot && /slope|gradient|steep/.test(text)) {
    if (own && !own.a) return { answer: own.b ? `The slope is ${neat(own.b)}. For every step to the right, it goes ${own.b > 0 ? "up" : "down"} ${neat(Math.abs(own.b))}.` : "The slope is 0. It is flat." };
    const at = spot[1] === undefined ? null : value(spot[1]), rise = x => (f(x + 1e-5) - f(x - 1e-5)) / 2e-5; if (at !== null) { const m = rise(at); return { answer: Number.isFinite(m) ? `At x = ${neat(at)} the slope is ${neat(m)}.` : `At x = ${neat(at)} it has no slope.` }; }
    return { answer: `It is a curve, so the slope changes along the way.${g.slope ? ` Its formula is ${g.slope}.` : ""} At x = 1 it is ${neat(rise(1))}. Ask for any other x.` };
  }
  if (is("(?:what(?:'s| is) |find |give me )?(?:the |its )?(?:derivative|slope formula)(?: of IT)?")) return g.slope ? { answer: `Its derivative is ${g.slope}.` } : null;
  const peak = get("(?:what(?:'s| is)|where(?:'s| is| are)|find|how (?:high|low) does IT (?:go|get)|show me)? ?(?:the |its )?(highest|lowest|maximum|minimum|max|min|top|bottom|vertex|peaks?|turning points?|dips?)?(?: (?:point|value|spot|part))?s?(?: of IT)?"); if (peak && (peak[1] || /how (?:high|low)/.test(text))) {
    const word = peak[1] ?? (/how high/.test(text) ? "highest" : "lowest"), up = /^(?:high|max|top|peak)/.test(word), down = /^(?:low|min|bottom|dip)/.test(word);
    if (own) { if (!own.a) return { answer: own.b ? "A straight line has no highest or lowest point. It goes on both ways." : `It is flat, so it is ${neat(own.c)} everywhere.` }; const x = -own.b / (2 * own.a), opens = own.a > 0; if (up && opens) return { answer: `It has no highest point, because it goes up forever. Its lowest is (${neat(x)}, ${neat(f(x))}).` }; if (down && !opens) return { answer: `It has no lowest point, because it goes down forever. Its highest is (${neat(x)}, ${neat(f(x))}).` }; return { answer: `Its ${opens ? "lowest" : "highest"} point is (${neat(x)}, ${neat(f(x))}).` }; }
    const found = features(f, -20, 20, 4000), said = [[found.highs, "high"], [found.lows, "low"]].filter(([, kind]) => kind === "high" ? !down : !up).map(([all, kind]) => { const at = closest(all.map(({ x }) => x), 3); return at.length ? `It has a ${kind} point at ${list(at.map(x => `(${neat(x)}, ${neat(f(x))})`))}${all.length > at.length ? ", and more further out" : ""}.` : ""; }).filter(Boolean).join(" "); return { answer: said || `I found no ${down ? "low" : up ? "high" : "turning"} point between x = −20 and x = 20.` };
  }
  const level = get(`(?:where|when|for what x|at what x|what x makes|what x gives)(?: (?:does|is|will))?(?: (?:IT|y))?(?: (?:equal|equals|reach|hit|be|get to|become|=|is|at))* ?(${NUM})`); if (level) { const goal = value(level[1]), at = crossings(f, () => goal); return { answer: at.length ? `${lead} is ${neat(goal)} at ${list(closest(at).map(x => `x = ${neat(x)}`))}.` : `${lead} is never ${neat(goal)} between x = −100 and x = 100.` }; }
  if (is("(?:make |give |show |write )?(?:me )?(?:a |the )?(?:(?:little |small )?table(?: of (?:values|points|numbers))?|(?:some |a few )?(?:points|values|coordinates)(?: on IT)?)(?: for IT)?|what are some points(?: on IT)?")) return { answer: `| x | y |\n| --- | --- |\n${[-3, -2, -1, 0, 1, 2, 3].map(x => `| ${neat(x)} | ${Number.isFinite(f(x)) ? neat(f(x)) : "no value"} |`).join("\n")}` };
  const area = get(`(?:what(?:'s| is) |find |how much is )?(?:the )?area (?:under|below) (?:IT|there)(?: (?:from|between) (?:x ?= ?)?(${NUM}) (?:to|and) (${NUM}))?`); if (area) { if (!area[1]) return { answer: "From where to where? Say “the area under it from 0 to 3”." }; const a = value(area[1]), b = value(area[2]), sum = areaUnder(f, a, b); return Number.isFinite(sum) && b > a ? { answer: `From x = ${neat(a)} to x = ${neat(b)} the area is about ${neat(sum)}.${sum < 0 ? " It is below zero because the curve runs under the axis." : ""}` } : null; }
  if (is("what (?:kind|type|sort) of (?:graph|line|curve|function|shape|thing) is (?:IT|this)|what(?:'s| is) (?:IT|this shape) called|is IT (?:a )?(?:straight line|parabola|linear|quadratic|curve|straight)")) return own ? { answer: own.a ? "It is a parabola, the curve of every formula with x squared in it." : own.b ? "It is a straight line." : "It is a flat line." } : null;
  return null;
}

// ---- the next sentence about the owner's numbers ----
const PLACE = { first: 0, second: 1, third: 2, fourth: 3, fifth: 4, sixth: 5, seventh: 6, eighth: 7, ninth: 8, tenth: 9 }, PLACES = Object.keys(PLACE).join("|");
/** What chart-talk.mjs does not know. @param seen {typed, look} the numbers as they stand  @returns {{say, typed?}|{clear: true}|null} */
export function numbersTalk(content, { typed }) {
  const raw = plain(content), text = raw.toLowerCase(), data = readNumbers(typed); if (data?.kind !== "list" || !raw || raw.length > 200) return null; const { names, values, sign, named } = data, n = values.length, is = form => new RegExp(`^(?:${form})$`).test(text), get = form => new RegExp(`^(?:${form})$`).exec(text), put = value => `${/[$€£¥]/.test(sign) ? sign : ""}${value}${sign === "%" ? "%" : ""}`;
  const lines = (who, what) => what.map((v, i) => who ? `${who[i]}: ${put(v)}` : put(v)).join("\n"), own = named ? names : null, asked = ["the chart", "the graph", "it", "that", "the bars", "the line", "the color", "the colors"].join("|");
  if (is(`(?:change|make|turn|paint|color) (?:${asked})(?: (?:to|in|of (?:it|the (?:bars|line|chart|graph))))*(?: (?:a )?(?:different |another )?(?:color|red|blue|green|yellow|orange|purple|pink|white|black|gold|gr[ae]y))?|(?:a )?(?:different|another) color`) && /\b(?:colors?|red|blue|green|yellow|orange|purple|pink|white|black|gold|gr[ae]y)\b/.test(text)) return { say: "The chart keeps its own colors. In a spreadsheet or the Studio you can choose them." };
  if (is("print (?:it|that|the (?:chart|graph))(?: out)?")) return { say: "I can't print from here. Say “save it” and it becomes a picture, which you can print." };
  if (is("start (?:over|again)|clear (?:it|that|everything|the (?:chart|graph))|(?:make |start )?(?:a )?new (?:chart|graph|one)|delete (?:it|that|the (?:chart|graph))")) return { clear: true };
  if (is("(?:make (?:it|the (?:chart|graph|bars)) )?(?:bigger|larger|smaller|taller|wider)")) return { say: "The chart fills its page already. Say “save it” and you can make the picture any size." };
  const go = /^(?:add|put in|include|plus|and|then|also)? ?(?:another |one more )?([$€£]?[-−]?\d[\d.,]*(?:(?:,? and |, | )[$€£]?[-−]?\d[\d.,]*)*)(?: (?:to it|at the end|too|more|for (?:today|this week|this month)))*$/.exec(text);
  if (go && !named && /^(?:add|put|include|plus|and|then|also)|too$|at the end$/.test(text) || go && !named && /^\W*(?:and|plus|also|then)\b/i.test(content)) { const more = go[1].split(/,? and |, | /).map(readNumber).filter(Number.isFinite); return more.length ? { say: "It is in the chart now.", typed: lines(null, [...values, ...more]) } : null; }
  const at = word => word === "last" ? n - 1 : PLACE[word] ?? Number(word) - 1, drop = get(`(?:remove|delete|take (?:off|out|away)|drop|get rid of|erase) (?:the )?(${PLACES}|last)(?: (?:one|number|bar|value|entry))?`); if (drop) { const i = at(drop[1]); if (!(i < n)) return { say: `There are only ${n} of them.` }; if (n < 3) return { say: "A chart needs at least two numbers, so I left it." }; return { say: `${named ? names[i] : written(values[i], sign)} is out.`, typed: lines(own && own.filter((_, j) => j !== i), values.filter((_, j) => j !== i)) }; }
  const change = get(`(?:change|make|set|correct|fix) (?:the )?(${PLACES}|last)(?: (?:one|number|bar|value|entry))?(?: to| be| is)? ([$€£]?[-−]?\\d[\\d.,]*)|(?:the )?(${PLACES}|last)(?: (?:one|number|bar|value|entry))? (?:is|was|should be) ([$€£]?[-−]?\\d[\\d.,]*)`); if (change) { const i = at(change[1] ?? change[3]), next = readNumber(change[2] ?? change[4]); if (!(i < n)) return { say: `There are only ${n} of them.` }; return Number.isFinite(next) ? { say: `${named ? names[i] : `Number ${i + 1}`} is ${written(next, sign)} now.`, typed: lines(own, values.map((v, j) => j === i ? next : v)) } : null; }
  const label = /^(?:label|name|call) (?:them|these|those|the (?:bars|numbers|points)|it)(?: as)?:? (.+)$|^(?:those|these|they) are(?: for)? (.+)$|^(?:put|write) (.+?) (?:under|below|on) (?:them|it|the bars)$|^(?:the )?(?:names|labels|days|months|weeks) are (.+)$/i.exec(raw), words = label?.slice(1).find(Boolean); if (words) { const said = words.includes(",") ? words.split(/,\s*(?:and\s+)?|\s+and\s+/) : words.replace(/\s+and\s+/g, " ").split(/\s+/), list = said.map(w => w.trim()).filter(Boolean); if (/\b(?:a|an|the|is|are|of|on|our|her|his|some|what|own)\b/i.test(words)) return null; if (list.length !== n) return /\d/.test(words) || list.length < 2 || !/^(?:label|name) (?:them|these|those)\b/i.test(raw) ? null : { say: `I need ${n} names, one for each number, and I heard ${list.length}.` }; return { say: "The names are on it now.", typed: lines(list.map(w => w[0].toUpperCase() + w.slice(1)), values) }; }
  const from = values[0], to = values[n - 1], move = to - from, far = written(Math.abs(move), sign);
  if (is("(?:how much|what) (?:did|have|has) (?:i|it|we|that|they)?(?: (?:lose|lost|gain|gained|go up|go down|gone up|gone down|change|changed|grow|grown|drop|dropped|improve|improved))(?: (?:by|in total|so far|overall|all together))?|(?:what(?:'s| is) )?the (?:total )?(?:change|difference)(?: (?:between|from) the first (?:one )?(?:and|to) the last(?: one)?)?|how much (?:less|more|lower|higher) is (?:the last|it now)(?: one)?")) return { say: move ? `From the first to the last it went ${move > 0 ? "up" : "down"} by ${far}, from ${written(from, sign)} to ${written(to, sign)}.` : `The first and the last are the same, ${written(from, sign)}.` };
  if (is("(?:is|are|am) (?:it|i|they|that|the numbers|we) (?:going|getting|moving|trending)? ?(?:up|down|higher|lower|losing|gaining|up or down|down or up)(?: or (?:up|down|worse|better|lower|higher))?|(?:what(?:'s| is) )?the trend|what(?:'s| is) the (?:trend|direction)|which way is it going")) { const { slope, share } = lineThrough(values.map((_, i) => i), values); return { say: n < 3 ? `It went ${move > 0 ? "up" : move < 0 ? "down" : "nowhere"}${move ? ` by ${far}` : ""}.` : share < .25 || !slope ? "It goes up and down without a clear direction." : `It is going ${slope > 0 ? "up" : "down"}, by about ${written(Math.abs(slope), sign)} each time.` }; }
  if (is("what(?:'s| is| will| would)(?: be)? (?:the )?next(?: one)?(?: be)?|what comes next|(?:can you )?(?:predict|guess|estimate) (?:the )?next(?: one)?|what will it be next(?: (?:week|month|time|day|year))?")) { const { slope, at0, share } = lineThrough(values.map((_, i) => i), values); return { say: n > 3 && share >= .5 ? `If it goes on like this, about ${written(at0 + slope * n, sign)}. That is only a straight line through the numbers, not a promise.` : "These numbers don't follow a clear line, so any guess would be made up." }; }
  if (!named && is("(?:what(?:'s| is) )?(?:the )?(?:total|sum)(?: of (?:them|it|all))?|(?:how much is (?:it|that)|add (?:them|it) up|what are they)(?: (?:all )?together| in total| altogether)|add (?:them|it)(?: all)? up|what do they (?:add up to|make)")) return { say: `Together they make ${written(values.reduce((a, b) => a + b, 0), sign)}.` };
  if (is("how many(?: (?:numbers|entries|are there|values))*")) return { say: `There are ${n}.` };
  const than = get("how many (?:are|were) (over|above|more than|under|below|less than) ([$€£]?[-−]?\\d[\\d.,]*)"); if (than) { const edge = readNumber(than[2]), over = /^(?:over|above|more)/.test(than[1]), hit = values.filter(v => over ? v > edge : v < edge).length; return { say: `${hit || "None"} of ${n} ${hit === 1 ? "is" : "are"} ${over ? "over" : "under"} ${written(edge, sign)}.` }; }
  return null;
}
