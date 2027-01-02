// LIVE-CARD-1: what she looked up just now, as a card in the chat. The weather
// with its sky and large degrees and a line for each day; a price with the way
// it went; markets as a small table; games as a scoreboard. The words are hers,
// letter for letter; joining words are only hidden from the eye.
import { RegExp } from "./kept-pattern.mjs";
const part = (kind, text) => ({ kind, text }), T = "-?\\d+°[CF]?", P = "\\d+%", WET = " chance of rain(?: or snow)?", DAYS = "Today|Tonight|Tomorrow|(?:Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day";
const MONEY = "(?:[A-Z]{0,3}[$€£¥₹₩][\\d,]*\\d(?:\\.\\d+)?|[\\d,]*\\d\\.\\d+%?)", MOVED = "(?:(?:up|down) [\\d.]+%|unchanged)", CLOCK = "\\d{1,2}:\\d\\d [AP]M";
const parts = (kinds, found) => kinds.map((kind, at) => part(kind, found[at + 1] ?? "")).filter(({ text }) => text), way = words => /^up/.test(words ?? "") ? "up" : /^down/.test(words ?? "") ? "down" : "flat";

/** The picture of a sky, from the word for it. */
export function skyPicture(words, day = true) {
  const text = String(words ?? "").toLowerCase();
  return /storm|thunder|hail/.test(text) ? "weather/storm" : /sleet|freez|icy|frost/.test(text) ? "weather/sleet" : /snow/.test(text) ? "weather/snow" : /rain|drizzle|shower|umbrella|wet/.test(text) ? "weather/rain" : /fog|mist/.test(text) ? "weather/fog" : /part|mainly|mostly clear|some cloud/.test(text) ? day ? "weather/partly" : "weather/partlynight" : /cloud|overcast/.test(text) ? "weather/cloud" : /clear|sun|uv\b/.test(text) ? day ? "weather/clear" : "weather/night" : "";
}
const ABOUT = [["now/flower", /pollen/i], ["now/breeze", /\b(?:wind|air quality|breeze|gusts?|calm)\b/i], ["track/water", /humidity/i]];
const about = (text, day) => ABOUT.find(([, words]) => words.test(text))?.[0] || skyPicture(text, day) || "weather/partly";

const NOW = new RegExp(`^(It's )(${T})( )(in .+? with (.+?)(?:, and it feels like ${T})?)(\\.)(?= |$)`, "u"), TODAY = new RegExp(`^(Today)('s high is )(${T})( and the low is )(${T})(?:(, )(${P})(${WET}))?(\\.)(?= |$)`, "u");
const DAY = new RegExp(`^(${DAYS})(?:( in )([^:]+?)(: )|(: )| )([^.:,]+)(, high )(${T})(, low )(${T})(?:(, )(${P})(${WET}))?(\\.)(?= |$)`, "u"), HEAD = new RegExp("^(This weekend)( in )([^:]+)(:)(?= )", "u"), SOURCE = /^Source: .+\.$/u, SENTENCE = new RegExp("^.+?[.!?](?<!\\b(?:St|Mt|Ft|Dr|vs|U\\.S)\\.)(?= [\\p{Lu}\\d]|$)", "su");
/** Weather and air as blocks { look, thing?, parts }, in the order she says them. */
function readWeather(text, day) {
  const blocks = []; let rest = text, sky = "";
  while (rest) {
    const gap = /^ +/.exec(rest)?.[0]; if (gap) { blocks.push({ look: "mark", parts: [part("mark", gap)] }); rest = rest.slice(gap.length); continue; }
    let found = NOW.exec(rest);
    if (found) { sky = found[5]; blocks.push({ look: "hero", thing: skyPicture(sky, day) || "weather/partly", parts: [part("mark", found[1]), part("most", found[2]), part("mark", found[3]), part("rest", found[4]), part("mark", found[6])] }); rest = rest.slice(found[0].length); continue; }
    if ((found = TODAY.exec(rest))) { blocks.push({ look: "day", thing: skyPicture(sky) || "weather/partly", parts: parts(["name", "mark", "high", "mark", "low", "mark", "wet", "mark", "mark"], found) }); rest = rest.slice(found[0].length); continue; }
    if ((found = DAY.exec(rest))) {
      const gap = found[2] || found[5] ? [] : [part("mark", " ")], [, name, , town, , colon, its, high, top, low, bottom, comma, wet, chance, stop] = found;
      blocks.push({ look: town ? "asked" : "day", thing: skyPicture(its) || "weather/partly", parts: [part("name", name), ...(town ? [part("mark", found[2]), part("town", town), part("mark", found[4])] : colon ? [part("mark", colon)] : gap), part("sky", its), part("mark", high), part("high", top), part("mark", low), part("low", bottom), ...(wet ? [part("mark", comma), part("wet", wet), part("mark", chance)] : []), part("mark", stop)] });
      rest = rest.slice(found[0].length); continue;
    }
    if ((found = HEAD.exec(rest))) { blocks.push({ look: "head", parts: parts(["name", "mark", "town", "mark"], found) }); rest = rest.slice(found[0].length); continue; }
    if (SOURCE.test(rest)) { blocks.push({ look: "source", parts: [part("", rest)] }); break; }
    const said = SENTENCE.exec(rest)?.[0] ?? rest, first = !blocks.length;
    blocks.push({ look: first ? "say" : "note", ...(first && { thing: about(said, day) }), parts: said.split(new RegExp(`(${T}|${P}|\\b\\d+(?:\\.\\d+)? (?:mph|km/h|inch(?:es)?|cm|mm)\\b|\\b${CLOCK}\\b|\\b\\d+(?= on the US index))`, "u")).map((words, at) => part(at % 2 ? "figure" : "", words)).filter(({ text }) => text) }); rest = rest.slice(said.length);
  }
  return blocks;
}
const PRICE = new RegExp(`^(.+? (?:is at|last traded at|is))( )(${MONEY})(?:(, )(${MOVED})( [^,.]+)?)?(, as of [^.]+)?(\\.)( .*)?$`, "su"), EXCHANGE = new RegExp("^(\\d[\\d,.]* [\\p{L} .]+? is(?: about)?)( )(\\d[\\d,.]* [\\p{L} .]+?)(?:(, )(.+?))?(\\.)( .*)?$", "su"), TABLE = new RegExp("^(.*?)(\\b(?:Markets|Crypto, change over 24 hours)|)(: |)([^:]+; .+)(\\.)$", "su"), ROW = new RegExp(`^(.+?)( )(${MONEY})(?:(, )(${MOVED}))?$`, "u"), SUM = new RegExp(`^(.*?)(${MONEY})(.*)$`, "su");
const spaced = (text, kind = "rest") => { const gap = /^\s*/.exec(text ?? "")[0]; return [part("mark", gap), part(kind, (text ?? "").slice(gap.length))].filter(({ text }) => text); };
const priceBlock = (found, from) => ({ look: "hero", state: way(found[5]), thing: /CoinGecko|Coinbase|in the last 24 hours/.test(from) ? "now/coin" : found[5] ? { up: "now/up", down: "now/down", flat: "now/bars" }[way(found[5])] : "now/bars", parts: [part("lead", found[1]), part("mark", found[2]), part("most", found[3]), ...parts(["mark", "moved"], ["", found[4], found[5]]), ...spaced(found[6]), ...(found[7] ? [part("mark", ", "), part("rest", found[7].slice(2))] : []), part("mark", found[8]), ...spaced(found[9], "aside")] });
/** A price, an exchange rate, what shares are worth, or a list of markets. */
function readPrice(text, from) {
  const end = / Source: [^;]+\.$/u.exec(text), said = end ? text.slice(0, end.index) : text, source = end ? [{ look: "mark", parts: [part("mark", " ")] }, { look: "source", parts: [part("", end[0].slice(1))] }] : [], coin = /CoinGecko|Coinbase/.test(from);
  const table = said.includes("; ") && TABLE.exec(said), rows = table && table[4].split("; ").map(each => ROW.exec(each));
  if (table && rows.every(Boolean)) return [...(table[1].trim() ? [{ look: "say", parts: [part("", table[1].trimEnd())] }, { look: "mark", parts: [part("mark", table[1].slice(table[1].trimEnd().length))] }] : []), ...(table[2] ? [{ look: "head", parts: [part("name", table[2]), part("mark", table[3])] }] : table[3] ? [{ look: "mark", parts: [part("mark", table[3])] }] : []),
    ...rows.flatMap((found, at) => [...(at ? [{ look: "mark", parts: [part("mark", "; ")] }] : []), { look: "row", state: way(found[5]), parts: parts(["name", "mark", "price", "mark", "moved"], found) }]), { look: "mark", parts: [part("mark", table[5])] }, ...source];
  let found = PRICE.exec(said);
  if (found) return [priceBlock(found, from), ...source];
  if (!coin && !/^Yes|^No/.test(said) && (found = EXCHANGE.exec(said))) return [{ look: "hero", thing: "now/coins", parts: [part("lead", found[1]), part("mark", found[2]), part("most", found[3]), ...parts(["mark", "rest"], ["", found[4], found[5]]), part("mark", found[6]), ...spaced(found[7], "aside")] }, ...source];
  if ((found = SUM.exec(said)) && found[1].trim()) return [{ look: "hero", thing: "now/coins", parts: [part("lead", found[1].trimEnd()), part("mark", found[1].slice(found[1].trimEnd().length)), part("most", found[2]), ...(/^, /.test(found[3]) ? [part("mark", ", "), part("rest", found[3].slice(2))] : found[3] === "." ? [part("mark", ".")] : spaced(found[3]))] }, ...source];
  return null;
}
const WHEN = "today|tomorrow|yesterday|on [^.:]+?", GAMES = [
  [new RegExp("^(Live now)(: )(.+?)( )(\\d+)(, )(.+?)( )(\\d+)(?:( \\()([^)]*)(\\)))?(\\.)$", "u"), ["state", "mark", "one", "mark", "oneof", "mark", "two", "mark", "twoof", "mark", "when", "mark", "mark"], "live"],
  [new RegExp("^(.+?)( beat )(.+?)( )(\\d+)(–)(\\d+)(?:( )([^.]+))?(\\.)$", "u"), ["one", "mark", "two", "mark", "oneof", "mark", "twoof", "mark", "when", "mark"], "won"],
  [new RegExp("^(.+?)( and )(.+?)( drew )(\\d+)(–)(\\d+)(?:( )([^.]+))?(\\.)$", "u"), ["one", "mark", "two", "mark", "oneof", "mark", "twoof", "mark", "when", "mark"], "drew"],
  [new RegExp(`^(?:(Next game|Next|Yes|First)(: ))?(.+?)( at )(.+?)(?:( is |, )(${WHEN}))?(?:( at |, )(${CLOCK}|time not set))?(\\.)$`, "u"), ["state", "mark", "one", "mark", "two", "mark", "when", "mark", "clock", "mark"], "coming"],
  [new RegExp(`^(.+?)( at )(.+?)(?:( )(${WHEN}))?(: )([^.]+)(\\.)$`, "u"), ["one", "mark", "two", "mark", "when", "mark", "clock", "mark"], "off"],
];
const BALLS = [["basketball", /\bW?NBA\b|basketball/i], ["football", /\bNFL\b|college football|Super Bowl/i], ["baseball", /\bMLB\b|baseball|World Series/i], ["puck", /\bNHL\b|hockey|Stanley Cup/i], ["soccer", /League|Liga|Serie A|MLS|Ligue|soccer|World Cup/i]];
/** One game out of one sentence, or null. */
export function readGame(text) {
  for (const [form, kinds, state] of GAMES) { const found = form.exec(text); if (!found || state === "coming" && !found[7] && !found[9]) continue; return { look: "game", state, parts: parts(kinds, found) }; }
  return null;
}
function readGames(text) {
  const end = / Source: ESPN\b.*\.$/u.exec(text), said = end ? text.slice(0, end.index) : text, each = said.split(/(?<=\.) (?=Next: |Live now: |\p{Lu})/u).map(readGame); if (!each.every(Boolean)) return null;
  return [...each.flatMap((game, at) => [...(at ? [{ look: "mark", parts: [part("mark", " ")] }] : []), game]), ...(end ? [{ look: "mark", parts: [part("mark", " ")] }, { look: "source", parts: [part("", end[0].slice(1))] }] : [])];
}
// ODDS-CARD-1: a chance is a bar as long as it is likely, a game stands on its board, and the signs of a chart are beads.
const CHANCE = /^(The odds give them|Polymarket gives them|ESPN's forecast says)( )([\d.]+%)$/iu, RUNNER = /^(.+)( at )((?:under |over )?[\d.]+%)$/u, RACE = new RegExp("^(To win .+?, Polymarket has)( )(.+ at .+%)(\\.)$", "u"), SIGNS = new RegExp("^(\\d+) of (\\d+) signs leans? (up|down)(?: and \\d+ leans? (?:up|down))?\\.$", "u"), SMALL = /^(?:These are prices, not advice|This describes past prices|It is not a forecast|Source: )/u;
const FIGURES = new RegExp(`(${MONEY}|[\\d.]+%|[+−]\\d[\\d,]*|\\b\\d+(?:\\.\\d+)?(?= points?\\b)|(?<=total is )[\\d.]+)`, "u"), gold = words => words.split(FIGURES).map((each, at) => part(at % 2 ? "figure" : "", each)).filter(({ text }) => text);
const gapOf = text => ({ look: "mark", parts: [part("mark", text)] }), ballOf = text => { const ball = BALLS.find(([, league]) => league.test(text))?.[0]; return ball ? `now/${ball}` : ""; };
const shares = (text, form) => { const each = text.split(/(, and |, | and )(?=the |[A-Z])/u), rows = each.map((words, at) => at % 2 ? words : form.exec(words)); return rows.every(Boolean) && rows.map((found, at) => at % 2 ? gapOf(found) : { look: "share", share: Math.min(1, Number.parseFloat(found[3].replace(/^\D+/, "")) / 100), parts: parts(["name", "mark", "figure"], found) }); };
/** Sports odds and the chart of a share: sentence by sentence. */
function readChances(text, source) {
  const blocks = []; let rest = text, head = "";
  while (rest) {
    const gap = /^ +/.exec(rest)?.[0]; if (gap) { blocks.push(gapOf(gap)); rest = rest.slice(gap.length); continue; }
    const said = SENTENCE.exec(rest)?.[0] ?? rest; rest = rest.slice(said.length); let found;
    if (SMALL.test(said)) { blocks.push({ look: "source", parts: [part("", said)] }); continue; }
    if (source === "markets") {
      if (!blocks.length && (found = PRICE.exec(said))) { blocks.push(priceBlock(found, text)); continue; }
      if ((found = SIGNS.exec(said))) { const [, many, all, side] = found; blocks.push({ look: "signs", beads: [side === "up" ? Number(many) : Number(all) - Number(many), Number(all)], parts: gold(said) }); continue; }
    } else {
      const game = readGame(said); if (game) { blocks.push(game); continue; }
      const last = said.slice(0, -1), bars = CHANCE.test(last.split(/, and |, | and /u)[0]) && shares(last, CHANCE); if (bars) { blocks.push(...bars, gapOf(said.slice(-1))); continue; }
      found = RACE.exec(said); const race = found && shares(found[3], RUNNER); if (race) { const thing = ballOf(found[1]); blocks.push({ look: "say", ...(thing && { thing }), parts: [part("", found[1])] }, gapOf(found[2]), ...race, gapOf(found[4])); continue; }
    }
    const first = !blocks.length; if (first) head = source === "markets" ? /\bis down\b/.test(said) ? "now/down" : /\bis up\b/.test(said) ? "now/up" : "now/bars" : /^\S+ at \S+ pays /.test(said) ? "now/coins" : ballOf(said); blocks.push({ look: first ? "say" : "note", ...(first && head && { thing: head }), parts: gold(said) });
  }
  return blocks;
}
/** One paragraph of an answer about what is so right now, as blocks in the order she says them, or null. */
export function readLive(text, day = true, source = "now") {
  if (text.length > 900 || text.includes("\n")) return null; const from = / Source: (.+)\.$/u.exec(text)?.[1] ?? "";
  const blocks = source !== "now" ? /(?:not advice|financial advice\..*)\.?$|^\S+ at [+−]\d[\d,]* pays /u.test(text) ? readChances(text, source) : null : /^Open-Meteo/.test(from) ? readWeather(text, day) : /^(?:Yahoo Finance|CoinGecko|Coinbase)/.test(from) ? readPrice(text, from) : /^ESPN/.test(from) ? readGames(text) : null;
  return blocks && wholeLive(blocks) === text ? blocks : null;
}
export const wholeLive = blocks => blocks.map(({ parts }) => parts.map(({ text }) => text).join("")).join("");

/**
 * @param {Element} node her answer as it was drawn
 * @param {string} source "now" for what comes from live sources
 * @param {{ say?: (text: string) => string, day?: boolean }} by the owner's language, and whether the sun is up there
 * @returns {boolean} whether it looks different now
 */
export function dressLive(node, source, { say = text => text, day = true } = {}) {
  if (source !== "now" && source !== "odds" && source !== "markets") return false; const [first, list, more] = node.children ?? [], document = node.ownerDocument; if (first?.tagName !== "P" || first.children.length || more) return false;
  const text = first.textContent; if (say(text) !== text) return false;
  const make = (name, words = "") => { const made = document.createElement("span"); made.className = name; made.textContent = words; made.translate = false; return made; };
  const lay = (box, { look, thing, state, share, beads, parts }) => { const made = parts.map(({ kind, text }) => kind ? make(kind === "mark" ? "money-mark" : `live-${kind}`, text) : document.createTextNode(text)); if (look === "mark") return box.append(...made); const block = make(`live-${look}`); block.append(...made); if (state) block.dataset.state = state; if (look === "hero" && parts.find(({ kind }) => kind === "most").text.length > 13) block.dataset.long = "true"; if (share !== undefined) block.style.setProperty("--part", String(share)); if (beads) { const row = make("live-beads"); row.setAttribute("aria-hidden", "true"); row.append(...Array.from({ length: Math.min(12, beads[1]) }, (_, at) => { const bead = make("live-bead"); bead.dataset.state = at < beads[0] ? "up" : "down"; return bead; })); block.prepend(row); } if (thing) { block.dataset.thing = "true"; block.style.setProperty("--thing", `url("./assets/${thing}.webp")`); } box.append(block); };
  if (!list) { const blocks = readLive(text, day, source); if (!blocks) return false; first.replaceChildren(); first.classList.add("live-card"); for (const block of blocks) lay(first, block); return true; }
  // Headlines are a numbered list; who wrote each stands under it.
  const top = list.tagName === "OL" && /^((?:The latest|News|Top stories|\S.*?)[^.]*?)(, )(from Google News\. .+)$/su.exec(text), lines = top && [...list.children].map(row => row.children.length ? null : /^(.+)( \()([^()]+)(\))$/su.exec(row.textContent));
  if (lines && lines.every(Boolean)) {
    first.classList.add("live-title"); first.replaceChildren(make("live-name", top[1]), make("money-mark", top[2]), make("live-from", top[3])); list.classList.add("live-news");
    for (const [at, row] of [...list.children].entries()) { const [, title, open, paper, close] = lines[at]; row.classList.add("live-headline"); row.replaceChildren(make("live-story", title), make("money-mark", open), make("live-paper", paper), make("money-mark", close)); } return true;
  }
  const head = /^(.+)(, )(from ESPN)(:)$/u.exec(text), games = head && list.tagName === "UL" && [...list.children].map(row => row.children.length ? null : readGame(row.textContent)); if (!games || !games.every(Boolean)) return false;
  first.classList.add("live-title"); first.replaceChildren(make("live-name", head[1]), make("money-mark", head[2]), make("live-from", head[3]), make("money-mark", head[4])); const ball = BALLS.find(([, league]) => league.test(head[1]))?.[0]; if (ball) { first.dataset.thing = "true"; first.style.setProperty("--thing", `url("./assets/now/${ball}.webp")`); } list.classList.add("live-list");
  for (const [at, row] of [...list.children].entries()) { row.replaceChildren(); row.classList.add("live-item"); lay(row, games[at]); } return true;
}
