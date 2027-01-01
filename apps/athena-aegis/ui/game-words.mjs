/**
 * NOW-WORDS-1: the answer to the thing that was asked about a game or a price.
 *
 * Pure module over the facts in now-feeds.mjs. "What channel is it on" gets the
 * channel first, "did they beat them" gets yes or no. What the source does not
 * say is said to be missing, and the game that is meant stands large on the page.
 */
import { aheadWords, called, comingGames, dayTitle, dayWords, direction, gameWords, isTeam, marketOpen, marketsWords, money, priceText, priceWords, teamWords, zoned } from "./now-feeds.mjs";

const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
const midnight = (now, days = 0) => { const at = new Date(now); return new Date(at.getFullYear(), at.getMonth(), at.getDate() + days).getTime(); };
/** The first moment of the day that was named and the first one after it, on this device's calendar. */
export function askedDay({ day, past = false }, now = Date.now()) {
  const today = new Date(now).getDay(), ahead = n => (n - today + 7) % 7;
  const from = { today: 0, tomorrow: 1, yesterday: -1 }[day] ?? (day === "weekend" ? (today === 0 ? -1 : past && today !== 6 ? -1 - today : ahead(6)) : past ? ahead(DAYS.indexOf(day)) - (ahead(DAYS.indexOf(day)) ? 7 : 0) : ahead(DAYS.indexOf(day)));
  return [midnight(now, from), midnight(now, from + (day === "weekend" ? 2 : 1))];
}
/** The same days the way the scoreboard is asked for them: "20270103". */
export function daysToAsk(want, now = Date.now()) {
  const [from, to] = askedDay(want, now), out = [];
  for (let at = from; at < to; at = midnight(at, 1)) { const d = new Date(at); out.push(`${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`); }
  return out;
}
const dayName = (want, now) => { const title = dayTitle(askedDay(want, now)[0], now); return want.day === "weekend" ? (want.past ? "last weekend" : "this weekend") : /,/.test(title) ? `on ${title}` : title.toLowerCase(); };

/** Out of a whole season, the games these words are about: against one team, or on one day. */
export function askedGames(games, want, now = Date.now()) {
  if (!want.against && !want.day) return [];
  const [from, to] = want.day ? askedDay(want, now) : [-Infinity, Infinity];
  return games.filter(g => g.time >= from && g.time < to && (!want.against || g.sides.some(s => isTeam(s, { team: want.against, city: "" }))));
}

const US = ["nfl", "nba", "mlb", "nhl", "wnba"], capital = text => text[0].toUpperCase() + text.slice(1);
const lastOf = games => games.filter(g => g.done).sort((a, b) => b.time - a.time)[0], list = items => new Intl.ListFormat("en").format(items);
const when = (g, now) => `${dayWords(g.time, now)}${g.tbd ? ", time not set" : ` at ${zoned(g.time, { hour: "numeric", minute: "2-digit" })}`}`;
const pairOf = g => `${called(g.sides[0], g)} at ${called(g.sides[1], g)}`;
/** "Won 24, lost 8", in the way each sport counts its third number. */
function recordOf({ record, place, season, league }) {
  const [won, lost, third] = record.split("-").map(Number), some = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
  const soccer = !US.includes(league) && record.split("-").length === 3;
  const parts = soccer ? [some(won, "win"), some(lost, "draw"), some(third, "loss", "losses")] : [some(won, "win"), some(lost, "loss", "losses"), ...(third ? [league === "nhl" ? some(third, "overtime loss", "overtime losses") : some(third, "tie")] : [])];
  return `${list(parts)}${season ? ` in the ${season} season` : " this season"}${place ? `, ${place.replace(/^(\d+\w\w) in (?=[A-Z])/, "$1 in the ")}` : ""}`;
}

/** What was asked about one team, and the game it is about. `standing` is the team's record, when the source gave it. */
export function gameAnswer(want, games, { standing = null, now = Date.now() } = {}) {
  const the = US.includes(games[0]?.league ?? want.leagues[0]) ? `the ${want.team}` : want.team, The = capital(the), other = want.against ? (US.includes(games[0]?.league ?? want.leagues[0]) ? `the ${want.against}` : want.against) : "";
  const meant = want.against || want.day ? games.filter(g => g.asked) : games;
  const live = meant.find(g => g.live), last = lastOf(meant), [next] = comingGames(meant, now), sameDay = g => g && midnight(g.time) === midnight(now);
  const ahead = () => aheadWords(want.team, games, { now }), nextLine = () => { const text = ahead(); return /^Next game/.test(text) ? ` ${text}` : ""; };
  const none = () => want.day ? `No ${want.team}${want.against ? ` and ${want.against}` : ""} game ${dayName(want, now)}.` : want.against ? `I found no game between ${the} and ${other} in this season's schedule.` : `I found no recent or coming ${want.team} game.`;
  const say = (words, game = null) => ({ words, game });

  if (want.about === "record") {
    if (!standing?.record) return say(`The source gives no record for ${the} right now. ${teamWords(want.team, games, now)}`);
    return say(`${The} have ${recordOf(standing)}.`, live ?? next ?? lastOf(games));
  }
  if (want.about === "schedule") {
    const coming = comingGames(games, now).slice(0, 5); if (!coming.length) return say(`I found no coming ${want.team} game.`);
    return say(`Next for ${the}: ${coming.slice(0, 3).map(g => `${pairOf(g)}, ${when(g, now)}`).join("; ")}.`, coming[0]);
  }
  if (want.about === "lead") {
    if (live) {
      const [a, b] = live.sides, detail = live.detail ? ` (${live.detail})` : ""; if (a.score === null || b.score === null) return say(gameWords(live, now), live);
      const [up, down] = a.score >= b.score ? [a, b] : [b, a];
      return say(a.score === b.score ? `It's tied ${a.score}–${b.score} between ${called(a, live)} and ${called(b, live)}${detail}.` : `${capital(called(up, live))} lead ${called(down, live)} ${up.score}–${down.score}${detail}.`, live);
    }
    if (sameDay(last)) return say(`That game is over. ${gameWords(last, now)}`, last);
    return say(`No ${want.team} game is on right now.${next ? ` Next game: ${pairOf(next)}, ${when(next, now)}.` : ""}`, next);
  }
  if (want.about === "state") {
    if (live) return say(`It's on now. ${gameWords(live, now).replace(/^Live now: /, "")}`, live);
    if (sameDay(last)) return say(`It's over. ${gameWords(last, now)}`, last);
    if (sameDay(next)) return say(`It hasn't started yet: ${pairOf(next)}, ${when(next, now)}.`, next);
    return say(`No ${want.team} game is on today.${last ? ` ${gameWords(last, now)}` : ""}${next ? ` Next game: ${pairOf(next)}, ${when(next, now)}.` : ""}`, next ?? last);
  }
  if (want.about === "tv") {
    const g = live ?? next; if (!g) return say(want.day || want.against ? `${none()}${nextLine()}` : `I found no coming ${want.team} game.`);
    const place = `${pairOf(g)}, ${live ? "on now" : when(g, now)}`;
    if (g.tv.length) return say(`It's on ${list(g.tv)} in the US: ${place}.`, g);
    if (g.local?.length) return say(`No national channel is listed. In the teams' own areas it's on ${list(g.local)}: ${place}.`, g);
    return say(`ESPN lists no TV channel for it yet: ${place}.`, g);
  }
  // From here on the words name another team, a day, or both.
  if (want.about === "beat" && last) {
    const mine = last.sides.find(s => isTeam(s, want)), theirs = last.sides.find(s => s !== mine), drew = !last.sides.some(s => s.won) && mine?.score === theirs?.score;
    const won = mine?.won || !theirs?.won && mine?.score > theirs?.score;
    return say(`${live ? `${gameWords(live, now)} Before that: ` : ""}${drew ? "Neither." : Boolean(want.lost) !== Boolean(won) ? "Yes," : "No,"} ${drew ? gameWords(last, now) : gameWords(last, now).replace(/^The /, "the ")}${next ? ` They meet again ${when(next, now)}.` : ""}`, live ?? last);
  }
  if (live) return say(gameWords(live, now), live);
  const forward = want.ahead || want.day && !want.past;
  if (forward) {
    if (next) return say(`${want.day ? "Yes: " : "Next game: "}${pairOf(next)}, ${when(next, now)}.`, next);
    if (want.day && last) return say(gameWords(last, now), last);
    return say(want.day ? `${none()}${nextLine()}` : last ? `No other game between them is on the schedule. ${gameWords(last, now)}` : none(), last);
  }
  if (last) return say(`${gameWords(last, now)}${want.against && next ? ` They meet again ${when(next, now)}.` : ""}`, sameDay(next) ? next : last);
  if (next) return say(`They haven't played${want.day ? ` ${dayName(want, now)}` : " each other yet this season"}: ${pairOf(next)} is ${when(next, now)}.`, next);
  const before = lastOf(games);
  return say(`${none()}${want.day && before ? ` The last one: ${gameWords(before, now).replace(/^The /, "the ")}` : ""}`, want.day ? before : null);
}
/** Whether these words need more than how the last game went. */
export const asksMore = want => Boolean(want.about || want.against || want.day);
/** A name two leagues share is one team at a time for these: the one that plays now, or soonest. */
export const oneLeague = want => ["lead", "state", "tv"].includes(want.about) || Boolean(want.day);
export const nearestLeague = (games, now = Date.now()) => [...games].filter(g => !g.off).sort((a, b) => Number(b.live) - Number(a.live) || Number(b.asked ?? 0) - Number(a.asked ?? 0) || Math.abs(a.time - now) - Math.abs(b.time - now))[0]?.league ?? "";

/** One of those games, without the day said again: "the Saints at the Falcons at 12:00 PM". */
export const underDay = (g, now = Date.now()) => gameWords(g, now).replace(` ${dayWords(g.time, now)}`, "").replace(/ is(?= at \d|, time not set)/, "");
/** What belongs to the day asked about. "Sunday night football" is the late game, by the clock it is played on. */
export function onAskedDay(games, want, now = Date.now()) {
  const [from, to] = askedDay(want, now), late = g => Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone: "America/New_York" }).format(g.time)) >= 18;
  return games.filter(g => (g.live || g.time >= from && g.time < to) && (!want.night || late(g)));
}
/** The games of a day in a sentence: "NFL on Sunday, January 3". */
export const dayHeading = (label, want, now = Date.now()) => `${label} ${dayName(want, now)}`;

// ---- Prices ---------------------------------------------------------------
/** "Is Tesla up today": yes or no first, then the figure. */
export function moveWords(q, moved, now = Date.now()) {
  const way = direction(q.change); if (q.change === null) return priceWords(q, now);
  if (q.kind === "quote" && q.time && midnight(q.time) !== midnight(now)) return `There has been no trading today. ${priceWords(q, now)}`;
  return `${moved === "which" ? "" : way === moved ? "Yes. " : way === "flat" ? "It has hardly moved. " : "No. "}${priceWords(q, now)}`;
}
export function marketsMoved(quotes, moved, now = Date.now()) {
  const main = quotes.filter(q => q.type === "INDEX" && q.symbol !== "^TNX" && q.change !== null), ways = new Set(main.map(q => direction(q.change))); if (!main.length) return `Markets. ${marketsWords(quotes.slice(0, 3))}`;
  const way = ways.size === 1 ? [...ways][0] : "mixed", old = main[0].time && midnight(main[0].time) !== midnight(now);
  const lead = way === "mixed" ? "It's mixed." : way === "flat" ? "Stocks have hardly moved." : moved === "which" || old ? `Stocks ${old ? "closed" : "are"} ${way}.` : way === moved ? `Yes, stocks are ${way}.` : `No, stocks are ${way}.`;
  return `${old ? "There has been no trading today. At the last close: " : ""}${lead} ${marketsWords(main)}`;
}
/** "Is the stock market open": from the session times and the last trade, because a holiday has session times too. */
export function hoursWords(q, now = Date.now()) {
  const usual = "Its regular hours are 9:30 AM to 4:00 PM in New York, Monday to Friday, except on holidays.", at = ms => zoned(ms, { hour: "numeric", minute: "2-digit" });
  if (!q.period) return `The source did not say whether the US stock market is open. ${usual}`;
  const [start, end] = q.period, trading = q.time >= start || now - start < 20 * 60_000;
  if (marketOpen(q, now)) return trading ? `Yes, the US stock market is open until ${at(end)} your time. ${usual}` : `It looks closed today: the last trade was ${dayWords(q.time, now)}. ${usual}`;
  if (now < start) return `No, the US stock market is closed. It should open ${dayWords(start, now)} at ${at(start)} your time. ${usual}`;
  return `No, the US stock market is closed. It ${midnight(end) === midnight(now) ? `closed today at ${at(end)} your time` : `last closed ${dayWords(end, now)}`}. ${usual}`;
}
/** "up 1.45%", for a sentence that names the thing itself. */
export const changeWords = q => { const way = direction(q.change); return way === "flat" ? "unchanged" : `${way} ${Math.abs(q.change).toFixed(2)}%`; };
const unitOf = (q, n) => q.kind === "coin" ? q.name : `share${n === 1 ? "" : "s"} of ${q.name}`, counted = (n, most = 8) => n.toLocaleString("en-US", { maximumFractionDigits: most });
/** "If I put in 500 dollars, how much would I get". */
export function spendWords(q, sum) {
  const n = sum / q.price, amount = n >= 100 ? counted(n, 2) : counted(Number(n.toPrecision(4)));
  return `${money(sum, q.currency)} buys about ${amount} ${unitOf(q, n)} at ${priceText(q)} each, before any fees.`;
}
/** "I bought 10 shares at 200, how much have I made". `many` is 0 when they did not say. */
export function gainWords(q, many, paid) {
  const part = (q.price / paid - 1) * 100, way = Math.abs(part) < .005 ? "even" : part > 0 ? "up" : "down", share = `${Math.abs(part).toFixed(2)}%`;
  const now = `${q.name} is at ${priceText(q)} now`;
  if (way === "even") return `${now}, the same as you paid, so you're even.`;
  if (!many) return `${now}. Bought at ${money(paid, q.currency)}, you're ${way} ${share}, which is ${money(Math.abs(q.price - paid), q.currency)} on each one, before fees and taxes.`;
  return `You're ${way} ${money(Math.abs(q.price - paid) * many, q.currency)}, or ${share}, before fees and taxes. ${counted(many)} ${unitOf(q, many)} cost you ${money(paid * many, q.currency)} and ${many === 1 && q.kind !== "coin" ? "is" : q.kind === "coin" ? "is" : "are"} worth ${money(q.price * many, q.currency)} at ${priceText(q)} each.`;
}
/** "How much is 0.5 bitcoin", "10 shares of Apple". */
export function amountWords(q, amount) {
  const n = amount.toLocaleString("en-US", { maximumFractionDigits: 8 });
  return `${n} ${q.kind === "coin" ? q.name : `${q.name} share${amount === 1 ? "" : "s"}`} ${amount > 1 && q.kind !== "coin" ? "are" : "is"} worth ${money(q.price * amount, q.currency)}, at ${priceText(q)} each.`;
}
