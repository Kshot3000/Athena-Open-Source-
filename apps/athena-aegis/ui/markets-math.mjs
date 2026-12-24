/**
 * MARKETS-1: the sums of technical analysis, and what they say in plain words.
 *
 * Pure module: no DOM, no network, no model. A bar is {time, open, high, low,
 * close, volume}, oldest first. A value that needs more bars than there are is
 * null, never a guess. Nothing here is a forecast: every sentence describes
 * prices that have already happened.
 */
const nulls = n => Array(n).fill(null);
const mean = list => list.reduce((sum, value) => sum + value, 0) / list.length;

/** Simple moving average. */
export function sma(values, n) {
  const out = nulls(values.length); let sum = 0;
  values.forEach((value, i) => { sum += value; if (i >= n) sum -= values[i - n]; if (i >= n - 1) out[i] = sum / n; });
  return out;
}
/** Exponential moving average, started from the first n values' mean. Leading nulls are skipped. */
export function ema(values, n) {
  const out = nulls(values.length), first = values.findIndex(value => value !== null), start = first + n - 1, k = 2 / (n + 1);
  if (first < 0 || start >= values.length) return out;
  out[start] = mean(values.slice(first, start + 1));
  for (let i = start + 1; i < values.length; i++) out[i] = values[i] * k + out[i - 1] * (1 - k);
  return out;
}
/** Relative strength index with Wilder's smoothing. */
export function rsi(values, n = 14) {
  const out = nulls(values.length); if (values.length <= n) return out;
  let up = 0, down = 0;
  const point = () => down === 0 ? (up === 0 ? 50 : 100) : 100 - 100 / (1 + up / down);
  for (let i = 1; i < values.length; i++) {
    const step = values[i] - values[i - 1], gain = Math.max(step, 0), loss = Math.max(-step, 0);
    if (i <= n) { up += gain / n; down += loss / n; } else { up = (up * (n - 1) + gain) / n; down = (down * (n - 1) + loss) / n; }
    if (i >= n) out[i] = point();
  }
  return out;
}
export function macd(values, fast = 12, slow = 26, smooth = 9) {
  const quick = ema(values, fast), calm = ema(values, slow), line = values.map((_, i) => quick[i] === null || calm[i] === null ? null : quick[i] - calm[i]), signal = ema(line, smooth);
  return { line, signal, gap: line.map((value, i) => value === null || signal[i] === null ? null : value - signal[i]) };
}
/** Bollinger bands: the average, and two standard deviations either side. */
export function bands(values, n = 20, wide = 2) {
  const middle = sma(values, n), spread = middle.map((m, i) => m === null ? null : wide * Math.sqrt(mean(values.slice(i - n + 1, i + 1).map(value => (value - m) ** 2))));
  return { middle, upper: middle.map((m, i) => m === null ? null : m + spread[i]), lower: middle.map((m, i) => m === null ? null : m - spread[i]) };
}
/** Average true range: how far the price usually travels in one bar. */
export function atr(bars, n = 14) {
  const out = nulls(bars.length); if (bars.length <= n) return out;
  const range = bars.map((bar, i) => i ? Math.max(bar.high - bar.low, Math.abs(bar.high - bars[i - 1].close), Math.abs(bar.low - bars[i - 1].close)) : bar.high - bar.low);
  out[n] = mean(range.slice(1, n + 1));
  for (let i = n + 1; i < bars.length; i++) out[i] = (out[i - 1] * (n - 1) + range[i]) / n;
  return out;
}

/** Prices where it turned round more than once, nearest first: `below` and `above` the last close. */
export function levels(bars, { reach = 5, last = 260, most = 2 } = {}) {
  const recent = bars.slice(-last); if (recent.length < reach * 4) return { below: [], above: [] };
  const usual = atr(bars).at(-1) ?? 0, price = recent.at(-1).close, near = Math.max(usual * 0.75, price * 0.006), turns = [];
  for (let i = reach; i < recent.length - reach; i++) {
    const around = recent.slice(i - reach, i + reach + 1);
    if (around.every(bar => bar.high <= recent[i].high)) turns.push(recent[i].high);
    if (around.every(bar => bar.low >= recent[i].low)) turns.push(recent[i].low);
  }
  const groups = [];
  for (const turn of turns.sort((a, b) => a - b)) { const group = groups.at(-1); if (group && turn - mean(group) <= near) group.push(turn); else groups.push([turn]); }
  const found = groups.filter(group => group.length > 1).map(group => ({ price: mean(group), times: group.length }));
  return { below: found.filter(level => level.price < price - near / 3).sort((a, b) => b.price - a.price).slice(0, most), above: found.filter(level => level.price > price + near / 3).sort((a, b) => a.price - b.price).slice(0, most) };
}

/** The last time one line went through another: {at, up}, or null. */
export function lastCross(a, b) {
  for (let i = a.length - 1; i > 0; i--) {
    if ([a[i], b[i], a[i - 1], b[i - 1]].includes(null)) return null;
    if (a[i] > b[i] !== a[i - 1] > b[i - 1]) return { at: i, up: a[i] > b[i] };
  }
  return null;
}

const percent = (value, digits = 1) => `${Math.abs(value).toFixed(digits)}%`;
const day = time => new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }).format(time);
/**
 * What the daily chart shows. `signs` each lean "up", "down" or "even" by one
 * fixed rule; `facts` only describe. `explain` says what the measure is.
 * @param bars daily bars, two years when there are that many
 * @param price writes one price
 * @param whole false while today's bar is still being made: its volume is not compared
 * @param coin a coin trades every day, so its year has 365 bars
 */
export function chartRead(bars, { price = String, whole = true, coin = false } = {}) {
  const signs = [], facts = [], closes = bars.map(bar => bar.close), now = closes.at(-1), year = coin ? 365 : 252;
  if (bars.length < 30) return { signs, facts, levels: { below: [], above: [] }, up: 0, down: 0, even: 0 };
  const add = (id, title, lean, value, words, explain) => signs.push({ id, title, lean, value, words, explain });
  const fact = (id, title, value, words, explain) => facts.push({ id, title, value, words, explain });
  const mid = sma(closes, 50), long = sma(closes, 200);
  for (const [id, title, line, n] of [["long", "Long trend", long.at(-1), 200], ["middle", "Middle trend", mid.at(-1), 50]]) {
    if (line === null) continue;
    const gap = (now / line - 1) * 100, lean = Math.abs(gap) < 1 ? "even" : gap > 0 ? "up" : "down";
    add(id, title, lean, `${percent(gap)} ${gap >= 0 ? "above" : "below"}`, lean === "even" ? `The price is about level with its ${n}-day average, ${price(line)}.` : `The price is ${percent(gap)} ${gap > 0 ? "above" : "below"} its ${n}-day average, ${price(line)}.`,
      `The average closing price of the last ${n} days. A price above it has been rising against its own ${n === 200 ? "long" : "recent"} past, and one below it has been falling.`);
  }
  if (mid.at(-1) !== null && long.at(-1) !== null) {
    const up = mid.at(-1) > long.at(-1), cross = lastCross(mid, long);
    add("cross", "The two averages", up ? "up" : "down", up ? "50 over 200" : "50 under 200", `The 50-day average is ${up ? "above" : "below"} the 200-day average${cross ? `, since ${day(bars[cross.at].time)}` : ""}.`,
      "When the 50-day average rises through the 200-day average people call it a golden cross, and the other way a death cross. It comes late, because averages follow the price.");
  }
  const m = macd(closes);
  if (m.gap.at(-1) !== null) {
    const up = m.gap.at(-1) > 0, cross = lastCross(m.line, m.signal);
    add("macd", "MACD", up ? "up" : "down", up ? "above its signal" : "below its signal", `MACD is ${up ? "above" : "below"} its signal line${cross ? `, since ${day(bars[cross.at].time)}` : ""}, so the move has lately been getting ${up ? "stronger" : "weaker"}.`,
      "MACD is the gap between a 12-day and a 26-day average. The signal line is the 9-day average of that gap. It shows whether a move is gaining or losing pace.");
  }
  const strength = rsi(closes).at(-1);
  if (strength !== null) {
    const hot = strength >= 70, cold = strength <= 30, lean = hot || cold ? "even" : strength >= 55 ? "up" : strength <= 45 ? "down" : "even";
    add("rsi", "RSI", lean, `${strength.toFixed(0)} of 100`, hot ? `RSI is ${strength.toFixed(0)}. Above 70 is called overbought: it has risen fast, and a pause is common, though not certain.` : cold ? `RSI is ${strength.toFixed(0)}. Below 30 is called oversold: it has fallen fast, and a bounce is common, though not certain.`
      : `RSI is ${strength.toFixed(0)}, ${lean === "up" ? "so the gains have outweighed the losses lately" : lean === "down" ? "so the losses have outweighed the gains lately" : "near the middle, with gains and losses about equal"}.`,
      "The relative strength index compares the gains and the losses of the last 14 days on a scale from 0 to 100.");
  }
  const b = bands(closes);
  if (b.upper.at(-1) !== null && b.upper.at(-1) > b.lower.at(-1)) {
    const at = (now - b.lower.at(-1)) / (b.upper.at(-1) - b.lower.at(-1));
    fact("bands", "Bollinger bands", at > 1 ? "above the band" : at < 0 ? "below the band" : at > 0.8 ? "near the top" : at < 0.2 ? "near the bottom" : "in the middle", at > 1 || at < 0 ? `The price is ${at > 1 ? "above the upper" : "below the lower"} band, further from its 20-day average than usual.` : `The price is inside its usual range of ${price(b.lower.at(-1))} to ${price(b.upper.at(-1))}.`,
      "Two lines drawn two standard deviations above and below the 20-day average. They widen when the price swings and draw together when it is calm.");
  }
  const usual = atr(bars).at(-1);
  if (usual !== null) fact("swing", "Usual daily move", percent(usual / now * 100), `It usually travels about ${price(usual)}, or ${percent(usual / now * 100)}, in a day.`, "The average true range over 14 days: how far apart the high and the low of a day usually are, counting any gap from the day before.");
  const span = bars.slice(-year), high = Math.max(...span.map(bar => bar.high)), low = Math.min(...span.map(bar => bar.low));
  if (bars.length >= year * 0.9 && high > low) fact("year", "In its year", `${percent((1 - now / high) * 100)} under the high`, `Over the last year it has been between ${price(low)} and ${price(high)}. It is ${percent((1 - now / high) * 100)} below that high and ${percent((now / low - 1) * 100)} above that low.`, "Where the price stands between the highest and the lowest price of the last 52 weeks.");
  const done = whole ? bars : bars.slice(0, -1), before = done.slice(-21, -1), traded = done.at(-1).volume;
  if (before.length === 20 && traded > 0 && before.every(bar => bar.volume > 0)) {
    const times = traded / mean(before.map(bar => bar.volume));
    fact("volume", "Volume", `${times.toFixed(1)}× usual`, `On ${whole ? "the last day" : "the last full day"}, trading was ${times >= 1.25 ? `busier than usual, ${times.toFixed(1)} times the average` : times <= 0.8 ? `quieter than usual, ${times.toFixed(1)} times the average` : "about as busy as usual"} of the 20 days before.`, "How much was traded, against the 20 days before. A move on high volume had more people behind it.");
  }
  const count = lean => signs.filter(sign => sign.lean === lean).length;
  return { signs, facts, levels: levels(bars), up: count("up"), down: count("down"), even: count("even") };
}
/** "4 of 5 signs lean up and 1 leans down." */
export function readSummary({ signs, up, down }) {
  if (!signs.length) return "There is not enough price history here to read a trend.";
  const lead = up > down ? "up" : down > up ? "down" : "", n = lead === "up" ? up : down, other = lead === "up" ? down : up;
  if (!lead) return `The ${signs.length} signs are split: ${up} lean${up === 1 ? "s" : ""} up and ${down} lean${down === 1 ? "s" : ""} down.`;
  return `${n} of ${signs.length} signs lean${n === 1 ? "s" : ""} ${lead}${other ? ` and ${other} lean${other === 1 ? "s" : ""} ${lead === "up" ? "down" : "up"}` : ""}.`;
}
