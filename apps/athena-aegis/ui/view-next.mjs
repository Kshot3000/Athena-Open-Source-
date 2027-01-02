/**
 * VIEW-NEXT-1: the next sentence about a graph, a planet, a molecule, a price or
 * a sudoku. "And y = 2x + 1", "where do they cross", "how big is it", "what about
 * Jupiter", "and Tesla", "give me a hint". The page answered the first sentence;
 * the second one matched nothing and went to her small model, which made up
 * figures the app knows exactly. Fixed rules, no model, no DOM. `last` is what
 * the page showed; without it nothing here answers.
 */
import { GraphError, number, plainMath, readFormulas, startValues } from "./graph-source.mjs";
import { named, parseMarketsRequest } from "./markets-ask.mjs";
import { countAtoms, elementName, findMolecule, isProtein, moleculeById } from "./molecule-source.mjs";
import { parseNowRequest } from "./now-ask.mjs";
import { bodyById, distanceAU, findBody, kilometres, lightTime, sizeWords, the } from "./solar-source.mjs";

const COURTESY = /^(?:(?:hey|hi|ok|okay|so|um|uh|well|now|please|then|cool|wow|great|nice|thanks|athena)[,.! ]+)*(?:(?:can|could|would|will) (?:you|we|i) (?:please )?|(?:tell|show) me |do you know |please )*/i;
const tidy = text => String(text ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim().replace(COURTESY, "").replace(/(?:[,\s]+(?:please|thanks|athena|instead|for me))*[.?!\s]*$/i, "").trim();
const start = text => text[0].toUpperCase() + text.slice(1), list = parts => parts.length < 2 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`;
const OTHER = /^(?:(?:and|or) |(?:and |or )?(?:what|how) about |(?:let's |go |switch |change (?:it )?)(?:back )?(?:to |see |do ))+/i;

// ---- sudoku ----
const LEVELS = ["easy", "medium", "hard", "expert"];
/** @param last {level} of the puzzle  @returns {{level}|{do: "hint"|"undo"|"another"}|null} */
export function parseSudokuNext(content, last) {
  const text = tidy(content).toLowerCase(); if (!last || !text || text.length > 60) return null; const at = LEVELS.indexOf(last.level);
  if (/^(?:(?:give me |i need |another |one more |a |the )*(?:hint|clue)|help(?: me)?|i'm stuck|i am stuck|what(?:'s| is) (?:the )?next(?: (?:move|number))?|where (?:do|should|can) i (?:look|go)(?: next)?)$/.test(text)) return { do: "hint" };
  if (/^(?:undo(?: (?:that|it|the last (?:one|number)))?|take (?:that|it) back|go back)$/.test(text)) return { do: "undo" };
  if (/^(?:(?:start|begin) (?:over|again|a new one)|(?:(?:give me |start |i want )?(?:a )?(?:new|another|different)(?: (?:one|puzzle|game))?))$/.test(text)) return { do: "another" };
  const step = /^(?:make it |give me |a |an |something |one |much |a bit |a little )*(harder|more difficult|tougher|easier|simpler)(?: (?:one|puzzle))?$|^(?:it's |this is |that's )?too (hard|difficult|easy)(?: for me)?$/.exec(text);
  if (step) { const up = /^(?:hard|more|tough)/.test(step[1] ?? "") || step[2] === "easy"; return { level: LEVELS[Math.min(3, Math.max(0, (at < 0 ? 1 : at) + (up ? 1 : -1)))] }; }
  const level = /^(?:make it |give me |try |let's (?:try|do) |switch to |an? |the )*(easy|medium|hard|expert)(?: (?:one|puzzle|level))?$/.exec(text)?.[1]; return level ? { level } : null;
}

// ---- the solar system ----
const RINGS = { saturn: "Yes. Saturn's rings are the brightest there are, and they are mostly water ice.", jupiter: "Yes, but they are thin and made of dark dust, so they are very hard to see.", uranus: "Yes. Uranus has 13 known rings, narrow and dark.", neptune: "Yes. Neptune has a few faint rings of dark dust." };
const IT = "(?:it|that|this|that one|the (?:planet|moon|sun))";
/** @param last {body} shown last  @returns {{answer, body}|{open: {body, sizes}}|null} */
export function solarNext(content, last, date = new Date()) {
  const raw = tidy(content), text = raw.toLowerCase().replace(/^and /, ""); if (!last?.body || !text || text.length > 80) return null;
  const go = OTHER.test(raw) ? raw.replace(OTHER, "") : "", other = go && /^(?:the )?(?:planet )?\p{L}{2,}$/iu.test(go) ? findBody(go) : null; if (other && other.name.toLowerCase() === go.toLowerCase().replace(/^(?:the )?(?:planet )?/, "")) return { open: { body: other.id, sizes: false } };
  // "How big is Mars" names another one of them.
  const said = /\b(sun|mercury|venus|earth|moon|mars|jupiter|io|europa|ganymede|callisto|saturn|uranus|neptune|pluto)\b/.exec(text.replace(/ (?:from|to) (?:the )?(?:earth|sun|us|here)$/, "").replace(/ (?:compared|next) to .+$/, "")), b = said ? bodyById(said[1]) : bodyById(last.body), it = said ? `(?:the )?${said[1]}` : IT, is = form => new RegExp(`^(?:${form.replaceAll("IT", it)})$`).test(text), name = start(the(b)), tell = answer => ({ answer, body: b.id });
  if (is("how (?:big|large|wide) is IT(?: (?:compared to|next to) (?:the )?earth)?|what(?:'s| is) (?:its size|the (?:size|diameter) of IT|its diameter)|is IT (?:bigger|smaller|larger) than (?:the )?earth")) return tell(`${name} is ${sizeWords(b)}.`);
  if (b.id !== "sun" && is("how far(?: away)? is IT from the sun|how far from the sun(?: is IT)?")) return tell(`${name} is ${kilometres(b.of ? distanceAU(b.of, "sun", date) : distanceAU(b.id, "sun", date))} from the Sun right now.`);
  if (is("how far(?: away)? is IT(?: from (?:here|us|(?:the )?earth))?(?: right now| now)?|how far away|what(?:'s| is) the distance(?: to IT)?|how long (?:does|would) (?:its |the )?light take(?: to (?:get|reach) (?:here|us))?")) { if (b.id === "earth") return null; const au = distanceAU(b.id, "earth", date); return tell(`${name} is ${kilometres(au)} from Earth right now. Its light takes ${lightTime(au)} to reach us.`); }
  if (is("(?:does|has) IT (?:have|got)(?: any)? rings?|how many rings does IT have")) return tell(RINGS[b.id] ?? "No. Of the planets, Jupiter, Saturn, Uranus and Neptune have rings.");
  if (b.moons && is("how many moons(?: does IT have| are there)?|(?:does|has) IT (?:have|got)(?: any| a)? moons?|what are its moons")) return tell(`${name} has ${b.moons === "none" ? "no moons" : b.moons === "one" ? "one moon" : /^two, /.test(b.moons) ? b.moons.replace("two,", "two moons,") : /known$/.test(b.moons) ? b.moons.replace("known", "known moons") : `${b.moons} moons`}.`);
  if (is("how (?:hot|cold|warm) (?:is IT|does IT get|is it there)(?: there)?|what(?:'s| is) the (?:temperature|weather)(?: (?:there|like|on IT|like there))*")) return tell(`The temperature on ${the(b)}: ${b.heat}.`);
  if (b.year && !b.of && is("how long is (?:a|its|the) year(?: (?:there|on IT))?|how long does IT take to (?:go|orbit|get|travel)(?: around)?(?: the sun)?")) return tell(`One year on ${the(b)} lasts ${b.year.replace(/ around .*/, "")}.`);
  if (b.day && is("how long is (?:a|its|the) day(?: (?:there|on IT))?|how fast does IT (?:spin|turn|rotate)")) return tell(b.id === "sun" ? `The Sun turns once in ${b.day}.` : `One day on ${the(b)} lasts ${b.day}.`);
  return null;
}

// ---- molecules ----
/** @param last {id} shown last  @returns {{answer, id}|{open: {id}}|null} */
export function moleculeNext(content, last) {
  const raw = tidy(content), text = raw.toLowerCase().replace(/^and /, ""), m = last?.id && moleculeById(last.id); if (!m || !text || text.length > 80) return null;
  if (OTHER.test(raw)) { const other = findMolecule(raw.replace(OTHER, "")); if (other && other.id !== m.id) return { open: { id: other.id } }; }
  const count = countAtoms(m), tell = answer => ({ answer, id: m.id });
  if (count.length && /^(?:what(?:'s| is) (?:it|that|this) made (?:of|from|out of)|what(?:'s| is) in (?:it|that)|(?:what|which) (?:atoms|elements)(?: (?:does it have|are (?:in )?(?:it|there|that)|is it made of))?|how many atoms(?: (?:does it have|are (?:in it|there|in that)))?)$/.test(text)) {
    // A crystal goes on without end: only its elements can be told.
    if (m.kind === "Crystals and carbon") return tell(`${m.name} is made of ${list(count.map(([symbol]) => elementName(symbol)))}.`);
    const all = count.reduce((sum, [, n]) => sum + n, 0); return tell(`One molecule of ${/^(?:DEET|DHA|GABA|THC)/.test(m.name) ? m.name : m.name.toLowerCase()} has ${all} atoms: ${list(count.map(([symbol, n]) => `${n} ${elementName(symbol)}`))}.`);
  }
  if (!isProtein(m) && m.formula && /^what(?:'s| is) (?:its|the)(?: chemical)? formula(?: (?:of|for) (?:it|that))?$/.test(text)) return tell(`The formula of ${m.name.toLowerCase()} is ${m.formula}.`);
  if (/^(?:what (?:is|does) (?:it|that)(?: (?:for|do|used for))?|what(?:'s| is) (?:it|that) (?:for|used for|good for))$/.test(text)) return tell(m.about);
  return null;
}

// ---- prices ----
/** @param last the request the page answered  @returns a request for the page, or null */
export function marketsNext(content, last) {
  const raw = tidy(content); if (!["chart", "compare"].includes(last?.kind) || !raw || raw.length > 60) return null;
  if (OTHER.test(raw)) {
    const name = raw.replace(OTHER, ""), whole = parseMarketsRequest(`${name} chart`) ?? parseMarketsRequest(`${name} stock chart`), found = whole?.kind === "chart" ? whole : named(name);
    // A name alone may be a new subject: only one the page knows counts.
    if (found?.symbol) return { kind: "chart", ...(last.range && { range: last.range }), ...found };
  }
  if (last.kind === "compare") return null;
  const span = /^(?:and |what about |how about |how did (?:it|that) do |how has (?:it|that) done |how was (?:it|that) )*((?:over|in|for|during) .+|this year|all time|today|(?:the |last |past )+(?:\w+ )?(?:day|week|month|year|months|years))$/i.exec(raw), known = last.symbol ?? last.name;
  if (span && known) { const asked = parseMarketsRequest(`${known} chart ${span[1]}`) ?? parseMarketsRequest(`${known} stock chart ${span[1]}`); if (asked?.range) return { ...last, range: asked.range }; }
  if (last.symbol) { const versus = /^(?:compare (?:it|that) (?:to|with|and|against)|(?:it )?(?:versus|vs\.?)|how does (?:it|that) compare (?:to|with)) (.+)$/i.exec(raw), side = versus && named(versus[1], true); if (side?.symbol && side.symbol !== last.symbol) return { kind: "compare", symbol: last.symbol, other: side.symbol, ...(last.range && { range: last.range }) }; }
  return null;
}

const PRICE = /^(?:company|coin|quote)$/;
/** The same after a price on Right now. @param last what was looked up  @returns {{now}|{markets}|null} */
export function priceNext(content, last) {
  if (!PRICE.test(last?.kind ?? "")) return null; const raw = tidy(content), name = OTHER.test(raw) ? raw.replace(OTHER, "") : "", sure = name && named(name);
  // Only a name the app knows: "and my mom" is about something else.
  if (sure?.symbol) { const asked = parseNowRequest(/-USD$/.test(sure.symbol) ? `price of ${name}` : `how is ${name} stock doing`); if (PRICE.test(asked?.kind ?? "")) return { now: asked }; }
  const shown = last.kind === "coin" ? named(last.id ?? "") : last.symbol ? { symbol: last.symbol } : named(last.name ?? "", true), next = shown && marketsNext(content, { kind: "chart", ...shown }); return next ? { markets: next } : null;
}

// ---- books and lessons ----
const PLACES = { first: 1, "1st": 1, top: 1, second: 2, "2nd": 2, third: 3, "3rd": 3, fourth: 4, "4th": 4, fifth: 5, "5th": 5, one: 1, two: 2, three: 3, four: 4, five: 5 };
/** @param last {found: true} after a search, {read: true} after a book  @returns {{pick, aloud?}|{aloud: true}|{by: "page"|"chapter", step}|null} */
export function booksNext(content, last) {
  const text = tidy(content).toLowerCase(); if (!last || !text || text.length > 60) return null;
  const pick = last.found && (/^(open|read|get|take|start|show|i(?:'ll| will) take|i want|download)(?: (?:me|us))? (?:the |number )*(first|1st|top|second|2nd|third|3rd|fourth|4th|fifth|5th|one|two|three|four|five|[1-5])(?: (?:one|book|result))?( to (?:me|us)| aloud| out loud)?$/.exec(text) ?? /^()(?:the )?(first|second|third|fourth|fifth|top) one()$/.exec(text));
  if (pick) return { pick: PLACES[pick[2]] ?? Number(pick[2]), ...(pick[3] && { aloud: true }) };
  if (!last.read) return null; if (/^(?:read (?:it|this|that|on|the book|me the book)(?: (?:to (?:me|us)|aloud|out loud|on))*|(?:start|keep|go on) reading(?: (?:it|to me|aloud))*|read to me)$/.test(text)) return { aloud: true };
  const turn = /^(?:(?:go to |turn to |show |open )?(?:the )?(next|previous|last) (page|chapter)|(turn) the page|go (back|forward) (?:a|one) (page|chapter))$/.exec(text); return turn ? { by: turn[2] ?? turn[5] ?? "page", step: /previous|last|back/.test(turn[1] ?? turn[4] ?? "") ? -1 : 1 } : null;
}
/** @returns {"again"|"next"|"read"|null} */
export function lessonNext(content) {
  const text = tidy(content).toLowerCase(); if (!text || text.length > 70) return null;
  if (/^(?:(?:sorry,? )?i (?:still )?(?:don't|do not|didn't) (?:understand|get)(?: (?:it|that|this))?|i'm (?:lost|confused)|explain (?:it|that|this)(?: to me)?(?: (?:again|another way|differently|(?:more )?simply|simpler|better|in simpler words|like i'm (?:five|5|a kid)))*|(?:say|put) (?:it|that) (?:another way|differently|more simply|simpler)|(?:make it |a bit |an? |give me )*(?:easier|simpler)(?: (?:one|explanation|words))?|(?:that's |it's |this is )?too (?:hard|difficult)|what does that mean)$/.test(text)) return "again";
  if (/^(?:next(?: (?:step|one|part))?|(?:let's )?(?:go on|keep going|continue|move on)(?: (?:with|to) (?:the )?(?:lesson|next step))?|(?:i )?(?:got it|understand|understood|get it)(?:,? (?:next|go on))?)$/.test(text)) return "next";
  return /^read (?:it|this|that|the step)(?: (?:to me|aloud|out loud))?$/.test(text) ? "read" : null;
}

// ---- graphs ----
const FORMULA = /=|\d\s*[xy]\b|[xy]\s*[\^²³]|\b(?:sin|cos|tan|log|ln|sqrt|exp)\b/i, REACH = 100, MANY = 6;
/** Where two curves meet between -100 and 100: changes of sign, and touches. A pole changes sign too and is no meeting. */
export function crossings(f, g) {
  const gap = x => f(x) - g(x), found = [], step = .02, add = x => { const y = f(x); if (Number.isFinite(y) && Math.abs(gap(x)) < 1e-6 * (1 + Math.abs(y)) && !found.some(at => Math.abs(at - x) < 1e-4)) found.push(Math.abs(x) < 1e-9 ? 0 : x); };
  let before = NaN, last = NaN;
  for (let i = 0; i <= 2 * REACH / step; i++) {
    const x = -REACH + i * step, d = gap(x); if (d === 0) add(x);
    else if (before * d < 0) { let a = x - step, b = x; for (let n = 0; n < 60; n++) { const mid = (a + b) / 2; if (gap(a) * gap(mid) <= 0) b = mid; else a = mid; } add((a + b) / 2); }
    // A touch without a change of sign: the gap was smallest one step ago.
    if (Number.isFinite(last) && Math.abs(before) < Math.abs(last) && Math.abs(before) < Math.abs(d) && last * d > 0) { let a = x - 2 * step, b = x; for (let n = 0; n < 90; n++) { const p = a + (b - a) / 3, q = b - (b - a) / 3; if (Math.abs(gap(p)) < Math.abs(gap(q))) b = q; else a = p; } add((a + b) / 2); }
    last = before; before = d;
  }
  return found.sort((a, b) => a - b);
}
const neat = value => number(Math.abs(value - Math.round(value)) < 1e-6 ? Math.round(value) : Math.round(value * 100) / 100);
/** @param last {formula} on the page  @returns {{open: {formula}}|{answer}|{zoom: number}|null} */
export function graphNext(content, last) {
  const raw = tidy(content); if (!last?.formula || !raw || raw.length > 160) return null; const text = raw.toLowerCase(); let graphs, all; try { graphs = readFormulas(last.formula); } catch { return null; }
  if (/^(?:zoom (?:out|back)|(?:show )?more of it|wider|further out)(?: (?:a (?:bit|little)|more))?$/.test(text)) return { zoom: 1 / 2 }; if (/^(?:zoom in|closer)(?: (?:a (?:bit|little)|more|on it))?$/.test(text)) return { zoom: 2 };
  const curves = graphs.filter(g => g.kind === "curve"), k = startValues(graphs), label = g => g.label.replace(/^y = /, "");
  if (/^(?:where|when|at what points?) (?:do|does|will) (?:they|the (?:two|lines|curves|graphs|two (?:lines|curves|graphs))|these|those|it) (?:cross|meet|intersect|touch)(?: each other)?$|^(?:what(?:'s| is| are) |find )?(?:the |their )?(?:intersections?|crossing points?|points? of intersection)$|^do (?:they|the (?:lines|curves)) (?:ever )?(?:cross|meet|intersect)$/.test(text)) {
    if (curves.length !== 2 || graphs.length !== 2 || curves.some(g => g.sliders.length)) return null;
    const [f, g] = curves.map(curve => x => curve.f(x, k)), at = crossings(f, g), names = `${curves[0].label} and ${curves[1].label}`;
    if (!at.length) return { answer: `${names} don't meet between x = −${REACH} and x = ${REACH}.` };
    if (at.length > MANY) { const near = at.toSorted((a, b) => Math.abs(a) - Math.abs(b)).slice(0, 3).sort((a, b) => a - b); return { answer: `They meet many times. Nearest to the middle: ${list(near.map(x => `(${neat(x)}, ${neat(f(x))})`))}.` }; }
    return { answer: `${names} meet at ${list(at.map(x => `(${neat(x)}, ${neat(f(x))})`))}.${at.some(x => [x, f(x)].some(v => Math.abs(v * 100 - Math.round(v * 100)) > 1e-4)) ? " Rounded to two places." : ""}` };
  }
  const value = /^(?:and )?(?:what(?:'s| is) )?(?:(?:y|it|the value|f) )?(?:when|at|if|for|where) x (?:is|=|equals) ?([-−]?\d+(?:\.\d+)?)$/.exec(text);
  if (value && curves.length && !graphs.some(g => g.sliders.length)) { const x = Number(value[1].replace("−", "-")); return { answer: curves.map(curve => { const y = curve.f(x, k); return Number.isFinite(y) ? `At x = ${neat(x)}, ${curves.length > 1 ? label(curve) : "y"} is ${neat(y)}.` : `At x = ${neat(x)}, ${curves.length > 1 ? label(curve) : "y"} has no value.`; }).join(" ") }; }
  const add = /^(?:and|add|plus|also|now add|also add|also draw|draw|with)(?: also)?(?: (?:the|an?|another) (?:line|curve|graph|parabola)(?: of)?)? (.+)$/i.exec(raw), change = /^(?:(?:what|how) about|change (?:it|that) to|make (?:it|that)|try|now|replace it with) (.+)$/i.exec(raw), formula = (add ?? change)?.[1];
  if (!formula || !FORMULA.test(plainMath(formula))) return null;
  try { all = readFormulas(formula); if (!all.length) return null; } catch { return null; }
  const whole = add ? `${last.formula}, ${formula}` : formula; try { readFormulas(whole); } catch (error) { return error instanceof GraphError ? { answer: error.message } : null; }
  return { open: { formula: whole } };
}
