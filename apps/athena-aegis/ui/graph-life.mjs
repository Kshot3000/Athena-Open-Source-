/**
 * GRAPH-2: graphs of everyday things. Savings, a loan, two offers, a ball in the
 * air, coffee wearing off. Each is a formula with names people use, and what she
 * says about it is worked out from the same numbers. No drawing, no model.
 */
import { LOCALE, inLanguage, language } from "./language.mjs";
import { home } from "./money-abroad.mjs";

// Who reads English in Sydney measures in meters. Britain drives in miles.
const REGION = globalThis.navigator?.language ?? "", FEET = LOCALE === "en-US" && !/-(?!US|LR|MM)[A-Z]{2}\b/.test(REGION), MILES = FEET || LOCALE === "en-US" && /-GB\b/.test(REGION);
const CURRENCY = home.code || ({ en: "USD", pt: "BRL" }[language] ?? "EUR"), FOOT = 0.3048, MILE = 1609.344, GRAVITY = 9.80665;
const cents = new Intl.NumberFormat(LOCALE, { style: "currency", currency: CURRENCY }), whole = new Intl.NumberFormat(LOCALE, { style: "currency", currency: CURRENCY, maximumFractionDigits: 0 }), count = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 1 });
export const money = (value, exact = false) => (exact || Math.abs(value) < 10 && value % 1 ? cents : whole).format(value), figure = value => count.format(value);
const years = months => { const y = Math.floor(months / 12), m = months % 12, parts = []; if (y) parts.push(`${y} ${y === 1 ? "year" : "years"}`); if (m || !y) parts.push(`${m} ${m === 1 ? "month" : "months"}`); return inLanguage(parts.join(" and ")); };
export const clock = hour => { const h = ((hour % 24) + 24) % 24, at = new Date(2024, 0, 1, Math.floor(h), Math.round(h % 1 * 60)); return new Intl.DateTimeFormat(LOCALE, h % 1 ? { hour: "numeric", minute: "2-digit" } : { hour: "numeric" }).format(at); };

/** What is there after `t` years, interest added every month. */
export function saved({ start, monthly, rate }, t) { const r = rate / 1200, n = t * 12, grown = (1 + r) ** n; return start * grown + (r ? monthly * (grown - 1) / r : monthly * n); }
/** Month by month until nothing is owed: { months, interest, left } or null when it never ends. */
export function paidOff({ owed, rate, pay }) { const r = rate / 1200, left = [owed]; let interest = 0, now = owed; if (pay <= owed * r + 1e-9) return null; while (now > 0.005 && left.length < 1300) { const due = now * r; interest += due; now = Math.max(0, now + due - pay); left.push(now); } return { months: left.length - 1, interest, left }; }
/** A baseball: 0.145 kg, 7.3 cm across, held back by the air. Points along its way. */
export function throwPath({ speed, angle }, air = true) {
  const a = angle * Math.PI / 180, drag = air ? 0.5 * 1.225 * 0.35 * Math.PI * 0.0365 ** 2 / 0.145 : 0, dt = 0.004, out = [{ x: 0, y: 0, t: 0 }]; let x = 0, y = 0, vx = Math.cos(a) * speed, vy = Math.sin(a) * speed, t = 0;
  const pull = (vx, vy) => { const v = Math.hypot(vx, vy); return [-drag * v * vx, -GRAVITY - drag * v * vy]; };
  while (y >= 0 && t < 60) { const [ax, ay] = pull(vx, vy), [bx, by] = pull(vx + ax * dt / 2, vy + ay * dt / 2); x += (vx + ax * dt / 2) * dt; y += (vy + ay * dt / 2) * dt; vx += bx * dt; vy += by * dt; t += dt; out.push({ x, y, t }); }
  const b = out.at(-1), c = out.at(-2); if (b && c && b.y < 0) { const k = c.y / (c.y - b.y); out[out.length - 1] = { x: c.x + (b.x - c.x) * k, y: 0, t: c.t + dt * k }; } return out;
}
/** A list of points as a curve; nothing outside of it. */
const through = points => x => { if (x < points[0].x || x > points.at(-1).x) return NaN; let lo = 0, hi = points.length - 1; while (hi - lo > 1) { const m = lo + hi >> 1; if (points[m].x <= x) lo = m; else hi = m; } const a = points[lo], b = points[hi]; return b.x === a.x ? a.y : a.y + (b.y - a.y) * (x - a.x) / (b.x - a.x); };
const kept = make => { let was = "", value; return k => { const now = JSON.stringify(k); if (now !== was) { was = now; value = make(k); } return value; }; };
const flight = kept(k => ({ air: throwPath(k), none: throwPath(k, false) })), debt = kept(paidOff);
const far = metres => FEET ? `${Math.round(metres / FOOT)} feet` : `${figure(Math.round(metres * 10) / 10)} m`, fast = v => MILES ? `${Math.round(v * 3600 / MILE)} mph` : `${Math.round(v * 3.6)} km/h`, length = FEET ? FOOT : 1;

/** `curves` are drawn, the first one filled. `x`, `y` say how a number is written. */
export const LIFE = Object.freeze([
  { id: "savings", name: "Money that grows", line: "Savings with interest", axes: ["Years", "Money"], x: v => figure(v), y: v => money(v),
    sliders: [["start", "To start with", 0, 50000, 500, 1000, money], ["monthly", "Every month", 0, 2000, 25, 200, money], ["rate", "Interest a year", 0, 12, 0.25, 5, v => `${figure(v)} %`], ["years", "For how long", 1, 50, 1, 30, v => years(v * 12)]],
    curves: [["What you have", (t, k) => t < 0 || t > k.years ? NaN : saved(k, t)], ["What you put in", (t, k) => t < 0 || t > k.years ? NaN : k.start + k.monthly * 12 * t]],
    frame: k => ({ x0: 0, x1: k.years, y0: 0, y1: Math.max(1, saved(k, k.years)) }),
    facts(k) { const end = saved(k, k.years), put = k.start + k.monthly * 12 * k.years, out = [`After ${years(k.years * 12)} you have ${money(end)}.`]; if (k.rate > 0) out.push(`You put in ${money(put)}. The other ${money(end - put)} is interest.`, `Left alone, money at this rate doubles in ${years(Math.ceil(Math.log(2) / Math.log(1 + k.rate / 1200)))}.`); return out; },
    note: "Interest is added once a month. Real rates change, and prices rise too." },
  { id: "loan", name: "Paying off a loan", line: "When it ends and what it costs", axes: ["Years", "Money"], x: v => figure(v), y: v => money(v),
    sliders: [["owed", "You owe", 1000, 400000, 1000, 20000, money], ["rate", "Interest a year", 0, 30, 0.25, 7, v => `${figure(v)} %`], ["pay", "You pay a month", 20, 5000, 10, 400, money]],
    curves: [["What you still owe", (t, k) => { const d = debt(k), m = t * 12; if (!d) return t < 0 ? NaN : k.owed * (1 + k.rate / 1200) ** m - k.pay * ((1 + k.rate / 1200) ** m - 1) / (k.rate / 1200); if (m < 0 || m > d.months) return NaN; const i = Math.min(d.months - 1, Math.floor(m)); return d.left[i] + (d.left[i + 1] - d.left[i]) * (m - i); }]],
    frame(k) { const d = debt(k); return { x0: 0, x1: d ? d.months / 12 : 30, y0: 0, y1: d ? k.owed : this.curves[0][1](30, k) }; },
    facts(k) { const d = debt(k), due = k.owed * k.rate / 1200; if (!d) return [`The interest alone is ${money(due, true)} a month. With ${money(k.pay)} the loan never gets smaller.`]; const out = [`It is paid off after ${years(d.months)}.`, `You pay ${money(d.interest)} in interest on top.`], step = Math.max(10, Math.round(k.pay / 100) * 10), more = paidOff({ ...k, pay: k.pay + step }); if (more && more.months < d.months) out.push(`With ${money(step)} more a month you are done ${years(d.months - more.months)} sooner and save ${money(d.interest - more.interest)}.`); return out; },
    note: "Fees are not in it. Your bank's own plan is the one that counts." },
  { id: "offers", name: "Two offers", line: "From when on the other is cheaper", axes: ["How many", "Money"], x: v => figure(v), y: v => money(v, v % 1 !== 0),
    sliders: [["a", "First: fixed price", 0, 200, 1, 20, money], ["b", "First: each one", 0, 5, 0.01, 0.15, v => money(v, true)], ["c", "Second: fixed price", 0, 200, 1, 35, money], ["d", "Second: each one", 0, 5, 0.01, 0.05, v => money(v, true)]],
    curves: [["The first", (x, k) => x < 0 ? NaN : k.a + k.b * x], ["The second", (x, k) => x < 0 ? NaN : k.c + k.d * x]],
    frame(k) { const at = (k.c - k.a) / (k.b - k.d), x1 = Number.isFinite(at) && at > 0 ? at * 2 : 300; return { x0: 0, x1, y0: 0, y1: Math.max(1, k.a + k.b * x1, k.c + k.d * x1) }; },
    facts(k) { const at = (k.c - k.a) / (k.b - k.d); if (!Number.isFinite(at) || at <= 0) { const cheap = k.a + k.b * 100 - k.c - k.d * 100; return [Math.abs(cheap) < 1e-9 ? "They cost the same." : cheap < 0 ? "The first is cheaper, however many you take." : "The second is cheaper, however many you take."]; } return [`At ${figure(at)} they cost the same: ${money(k.a + k.b * at, true)}.`, k.a < k.c ? "Below that the first is cheaper, above it the second." : "Below that the second is cheaper, above it the first."]; },
    meet: k => { const x = (k.c - k.a) / (k.b - k.d); return Number.isFinite(x) && x > 0 ? [{ x, y: k.a + k.b * x }] : []; }, note: "For phone plans, copy shops, tickets, delivery: anything with a fixed price and a price for each." },
  { id: "throw", name: "A ball in the air", line: "How far, how high, how long", axes: ["How far", "How high"], even: true, unit: length, x: v => far(v * length), y: v => far(v * length),
    sliders: [["speed", "How fast", 3, 50, 0.5, 27, fast], ["angle", "How steep", 5, 85, 1, 45, v => `${v}°`]],
    curves: [["A baseball, in air", (x, k) => { const y = through(flight(k).air)(x * length); return y / length; }], ["Without air", (x, k) => { const y = through(flight(k).none)(x * length); return y / length; }]],
    frame: k => { const { none } = flight(k), x = none.at(-1).x / length, y = Math.max(...none.map(p => p.y)) / length; return { x0: 0, x1: x, y0: 0, y1: y }; },
    facts(k) { const { air, none } = flight(k), end = air.at(-1), top = air.reduce((a, b) => b.y > a.y ? b : a); return [`It lands ${far(end.x)} away, after ${figure(end.t)} seconds.`, `At its highest it is ${far(top.y)} up.`, `Without air it would fly ${far(none.at(-1).x)}.`]; },
    note: "Thrown from the ground, without spin or wind." },
  { id: "coffee", name: "Coffee wearing off", line: "What is left of it at bedtime", axes: ["Time of day", "Caffeine, mg"], x: v => clock(v), y: v => figure(v), hours: true,
    sliders: [["cup", "Caffeine", 20, 400, 5, 95, v => `${v} mg`], ["at", "You drink it at", 6, 22, 0.5, 15, clock], ["half", "Halves every", 2, 10, 0.5, 5, v => `${figure(v)} hours`]],
    curves: [["Still in you", (h, k) => h < k.at ? NaN : k.cup * 0.5 ** ((h - k.at) / k.half)]],
    frame: k => ({ x0: k.at, x1: k.at + 18, y0: 0, y1: k.cup }),
    facts(k) { const bed = k.at < 23 ? 23 : 24, left = k.cup * 0.5 ** ((bed - k.at) / k.half); return [`At ${clock(bed)} about ${Math.round(left)} mg is still in you.`, `Half of it is gone at ${clock(k.at + k.half)}, three quarters at ${clock(k.at + 2 * k.half)}.`]; },
    note: "A mug has about 95 mg. Five hours is usual for a grown-up, but it can be anything from two to ten." },
].map(story => Object.freeze({ ...story, sliders: story.sliders.map(([id, name, min, max, step, value, words]) => Object.freeze({ id, name, min, max, step, value, words })) })));
export const lifeById = id => LIFE.find(story => story.id === id) ?? null;
export const lifeStart = story => Object.fromEntries(story.sliders.map(s => [s.id, s.value]));
