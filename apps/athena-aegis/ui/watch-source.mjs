/**
 * PAGE-WATCH-1: "keep an eye on this page and tell me when the price drops".
 * What a watch is and when it has news, with no clock, network or page here.
 *
 * Fixed rules compare the page, never her model, so a page can neither talk
 * her into anything nor invent news. The idea comes from OpenClaw's
 * blogwatcher skill (MIT); no code of it is here.
 */
import { kept as keptForm, RegExp } from "./kept-pattern.mjs";
import { screenInput } from "./aegis-screen.mjs";
import { looksSecret } from "./athena-memory.mjs";
import { deviceStorage } from "./device-storage.mjs";

export const WATCH_LIMITS = Object.freeze({ watches: 12, lines: 600, line: 300, events: 10, shown: 6, words: 60, name: 120, path: 60 });
export const WATCH_STORAGE_KEY = "athena.watches.v1";
/** What she waits for. */
export const WATCH_KINDS = Object.freeze(["any", "price", "stock", "says"]);
export const EVERY = Object.freeze({ hour: 3_600_000, six: 6 * 3_600_000, day: 24 * 3_600_000 });
export const GIVE_UP = 5;

const flat = text => String(text ?? "").replace(/\s+/g, " ").trim();
export const siteOf = address => { try { return new URL(address).hostname.replace(/^www\./, ""); } catch { return ""; } };

/** The address the owner means, whole, or "". "example.com/pan" is one too. */
export function pageAddress(typed) {
  const text = flat(typed).replace(/^[<("']+|[>)"',.!?]+$/g, "");
  if (!text || /\s/.test(text)) return "";
  let url; try { url = new URL(/^[a-z][a-z\d+.-]*:/i.test(text) ? text : `https://${text}`); } catch { return ""; }
  if (url.protocol === "http:") url.protocol = "https:";
  if (url.protocol !== "https:" || url.username || url.password || url.port || !/^[^.]+(?:\.[^.]+)*\.[a-z\u00a1-\uffff-]{2,}$/i.test(url.hostname) || url.href.length > 1500) return "";
  url.hash = "";
  return url.href;
}

const LEAD = "(?:(?:hey|ok|okay),? )?(?:athena,? )?(?:(?:can|could|would|will) you )?(?:please )?";
const ADDRESS = /(?:https?:\/\/)?(?:[a-z\d-]+\.)+[a-z]{2,}(?:\/[^\s]*)?/i;
const FILE = /^[^/]+\.(?:pdf|docx?|xlsx?|txt|png|jpe?g|csv|zip|mp[34])$/i;
/** What a message asks of the page watch, or null when it is ordinary talk. */
export function parseWatchRequest(content) {
  const whole = String(content ?? "").trim();
  if (!whole || whole.length > 1700 || /[\n\r]/.test(whole)) return null;
  const text = flat(whole).replace(/[’]/g, "'"), bare = text.replace(/[?.!\s]+$/, "");
  if (keptForm(`^${LEAD}(?:(?:show|open|see|list|go to)(?: me)? (?:my |the )?(?:page ?watch(?:er)?|watched pages|pages you(?:'re| are) watching)|(?:what|which) (?:web ?)?(?:pages|websites|sites) (?:are you|do you) watch(?:ing)?(?: for me)?|(?:watch|keep an eye on) (?:a|this|some) (?:web ?)?(?:page|site|website)(?: for me)?)$`, "i").test(bare)) return { action: "open" };
  const address = ADDRESS.exec(text)?.[0].replace(/[?.!,;:)]+$/, "") ?? "", url = address && !FILE.test(address) ? pageAddress(address) : "";
  if (!url) return null;
  const rest = flat(text.replace(address, " PAGE ")).replace(/[?.!,\s]+$/, "");
  const asks = new RegExp(`^${LEAD}(?:(?:watch|monitor|track|keep (?:an eye on|watching|checking|track of)|follow)\\b.*PAGE|(?:tell|let|notify|alert|ping|warn) me (?:know )?(?:when|if|as soon as|once)\\b.*PAGE|(?:check|look at) PAGE\\b.*\\b(?:every|each|daily|hourly)\\b)`, "i").test(rest);
  if (!asks) return null;
  return { action: "watch", address: url, ...wish(rest) };
}
const AMOUNT = "(?:(?:[$€£]|usd|eur) ?)?(\\d[\\d,]*(?:\\.\\d{1,2})?)(?: ?(?:[$€£]|dollars?|bucks|euros?|pounds?))?";
/** What to wait for, from the owner's words. */
export function wish(text) {
  const every = /\b(?:every|each) hour\b|\bhourly\b/i.test(text) ? "hour" : /\b(?:every|each) (?:day|morning|evening|night)\b|\bdaily\b|\bonce a day\b/i.test(text) ? "day" : "six";
  const price = new RegExp(`\\b(?:under|below|less than|cheaper than|down to|drops? to|falls? to|at most)(?: about)? ${AMOUNT}`, "i").exec(text);
  if (price) return { kind: "price", below: Number(price[1].replace(/,/g, "")), every };
  if (/\bprices?\b.*\b(?:drops?|falls?|goes down|changes?|lower|down)\b|\b(?:on sale|cheaper|discount(?:ed)?)\b|\btrack the price\b|\bprice (?:of|on|for)\b/i.test(text)) return { kind: "price", below: 0, every };
  if (/\b(?:back )?in stock\b|\bavailable\b|\brestock(?:s|ed)?\b|\b(?:can|could) (?:be )?(?:buy|order|bought|ordered)\b/i.test(text)) return { kind: "stock", every };
  const says = /\b(?:says?|shows?|mentions?|contains?|has the words?)\s+["“']?([^"”']{2,60}?)["”']?(?: (?:on|at) PAGE)?$/i.exec(text.replace(/^PAGE | PAGE$/g, " ").trim());
  if (says && !/\bPAGE\b/.test(says[1])) return { kind: "says", words: flat(says[1]), every };
  return { kind: "any", every };
}

// ── What a page says ──────────────────────────────────────────
const MONEY = /(?:[$€£¥]|\b(?:usd|eur|gbp|cad|aud)\b)\s?(\d[\d.,]*\d|\d)|(\d[\d.,]*\d|\d)\s?(?:[€£]|\b(?:usd|eur|gbp|cad|aud)\b)/gi;
/** "1,299.00" and "1.299,00" are the same amount. */
export function amount(text) {
  const raw = String(text).replace(/[^\d.,]/g, ""), cents = /[.,](\d{1,2})$/.exec(raw);
  return Number(raw.slice(0, cents ? -cents[0].length : undefined).replace(/[.,]/g, "") + (cents ? `.${cents[1]}` : ""));
}
export const prices = line => [...String(line).matchAll(MONEY)].map(m => ({ said: m[0].trim(), value: amount(m[1] ?? m[2]) })).filter(each => each.value > 0);
/** A line with its amounts taken out: the place on the page where a price stands. */
const place = line => line.replace(MONEY, "#").toLowerCase();

// What is different at every look and is no news: a clock, "3 minutes ago", a count of visitors.
const TICKING = /\b\d{1,2}:\d{2}(?::\d{2})?(?: ?[ap]\.?m\.?)?\b|\b(?:\d+|an?|one|two|few) ?(?:s|sec|secs|seconds?|m|min|mins|minutes?|h|hrs?|hours?|d|days?|w|weeks?|months?|years?) ago\b|\bjust now\b|\b[\d.,]+[km]? (?:views?|visitors?|online|watching|viewing|likes?|comments?|shares?|followers?|sold|in (?:the last|carts?).*)\b/gi;
const steady = line => line.toLowerCase().replace(TICKING, "~").replace(/\s+/g, " ").trim();
export const linesOf = text => String(text ?? "").split("\n").map(line => flat(line).slice(0, WATCH_LIMITS.line)).filter(Boolean).slice(0, WATCH_LIMITS.lines);

/** Lines that came and lines that went, as they stand on the page. */
export function compare(before, after) {
  const count = lines => { const all = new Map(); for (const line of lines) { const key = steady(line); if (key.replace(/[~\W_]/gu, "") || /[^\x00-\x7f]/.test(key)) all.set(key, (all.get(key) ?? 0) + 1); } return all; };
  const old = count(before), now = count(after), only = (lines, other) => { const seen = new Set(); return lines.filter(line => { const key = steady(line); return key && !other.has(key) && !seen.has(key) && seen.add(key); }); };
  return { added: only(after, old).filter(line => now.has(steady(line))), removed: only(before, now).filter(line => old.has(steady(line))) };
}

const GONE = /\b(?:out of stock|sold out|(?:currently|temporarily) (?:unavailable|out)|not (?:currently )?available|unavailable|no longer available|notify me when (?:it(?:'s| is) )?(?:available|back)|back ?ordered|coming soon)\b/i;
const HERE = /\b(?:in stock|add to (?:cart|basket|bag)|buy (?:it )?now|available now|ships (?:today|tomorrow|within))\b/i;
/** true, false, or null when the page does not say. */
export function inStock(page) {
  if (typeof page.offer?.in_stock === "boolean") return page.offer.in_stock;
  const lines = linesOf(page.text);
  if (lines.some(line => line.length < 120 && GONE.test(line))) return false;
  return lines.some(line => line.length < 120 && HERE.test(line)) ? true : null;
}
/** The prices on a page to choose from; what the shop itself says comes first. */
export function pricesOn(page) {
  const out = [];
  if (page.offer?.price) out.push({ place: "offer", value: page.offer.price, said: money(page.offer.price, page.offer.currency), line: "" });
  linesOf(page.text).forEach((line, i, all) => { for (const { said, value } of prices(line)) if (out.length < 12 && !out.some(each => each.value === value)) out.push({ place: place(line), value, said, line: line.length > said.length + 2 ? line.slice(0, 90) : (all[i - 1] ?? "").slice(0, 90) }); });
  return out;
}
export function money(value, currency = "") {
  try { return new Intl.NumberFormat("en-US", currency ? { style: "currency", currency } : { minimumFractionDigits: value % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(value); } catch { return String(value); }
}
/** The watched price as it is now, or null when it is not to be found. */
export function priceNow(watch, page) {
  if (watch.place === "offer") return page.offer?.price ? { value: page.offer.price, said: money(page.offer.price, page.offer.currency) } : null;
  // The same words around it: with several, the one nearest to where it was.
  const same = linesOf(page.text).map((line, at) => ({ line, at })).filter(({ line }) => place(line) === watch.place && prices(line).length);
  // A bare price has no words of its own, so its count on the page has to be the same.
  if (!same.length || !/[\p{L}]/u.test(watch.place) && same.length !== watch.twins) return null;
  const { line } = same[Math.min(watch.nth ?? 0, same.length - 1)], { said, value } = prices(line)[0];
  return { value, said };
}

/** Why this cannot be watched, or "". */
export function watchProblem(watch) {
  if (!pageAddress(watch.address)) return "Paste the whole address of the page, starting with https.";
  if (looksSecret(watch.address)) return "Aegis blocked this address. It looks like it holds a secret.";
  if (watch.kind === "says") {
    const words = flat(watch.words);
    if (words.length < 2) return "Write the words to wait for.";
    if (words.length > WATCH_LIMITS.words) return `Keep the words under ${WATCH_LIMITS.words} characters.`;
  }
  if (watch.kind === "price" && !(watch.price > 0)) return "I see no price on this page. Choose something else to wait for.";
  if (watch.kind === "price" && !(watch.below >= 0 && Number.isFinite(watch.below))) return "Write the price as a number.";
  return "";
}
export const nameOf = page => { const title = flat(page.title).slice(0, WATCH_LIMITS.name); return title && !screenInput(title).length && !looksSecret(title) ? title : siteOf(page.url); };

/** WATCH-TALK-1: "tell me when it goes up", "when it changes at all", and what the owner calls it. Versions up to 0.1.8 pass over these. */
const ways = ({ kind, above, move, called }) => ({ ...(kind === "price" && above > 0 && { above: Number(above) }), ...(kind === "price" && ["up", "any"].includes(move) && { move }), ...(called && !looksSecret(called) && !screenInput(called).length && { called: flat(called).slice(0, 60) }) });
/** A watch from the page as it is now and what the owner chose. */
export function makeWatch(page, choice, { id, now }) {
  const lines = linesOf(page.text), picked = choice.kind === "price" ? pricesOn(page)[choice.pick ?? 0] : null;
  const same = picked && picked.place !== "offer" ? lines.filter(line => place(line) === picked.place && prices(line).length) : [];
  return { id, address: page.url || choice.address, name: nameOf(page), kind: choice.kind, every: EVERY[choice.every] ? choice.every : "six", created: now.toISOString(), looked: now.toISOString(), state: "on", reason: "", failed: 0, lines,
    words: choice.kind === "says" ? flat(choice.words) : "", place: picked?.place ?? "", nth: picked && same.length ? Math.max(0, same.findIndex(line => prices(line)[0].value === picked.value)) : 0, twins: same.length,
    price: picked?.value ?? 0, said: picked?.said ?? "", below: choice.kind === "price" ? Number(choice.below) || 0 : 0, ...ways(choice), stock: choice.kind === "stock" ? inStock(page) : null, had: choice.kind === "says" ? has(lines, choice.words) : false, unread: false, events: [], ...(picked && { path: [{ at: now.toISOString(), value: picked.value, said: picked.said }] }) };
}
/**
 * WATCH-LOOK-1: the prices she has read, oldest first, one for each time it was
 * a different one. Up to 0.1.7 only the drops were kept, so an older watch
 * begins where those join up, and never with a price nobody has seen.
 */
export function pathOf(watch) {
  if (watch.kind !== "price") return [];
  if (watch.path?.length) return watch.path;
  const drops = [...watch.events].reverse(), path = [];
  drops.forEach(({ at, was, is }, i) => {
    if (!i && drops.length < WATCH_LIMITS.events) path.push({ at: watch.created, value: amount(was), said: was });
    else if (path.at(-1)?.said !== was) path.length = 0;
    path.push({ at, value: amount(is), said: is });
  });
  if (!drops.length || path.at(-1).value !== watch.price) path.splice(0, Infinity, { at: watch.looked, value: watch.price, said: watch.said });
  return path;
}
const has = (lines, words) => { const wanted = flat(words).toLowerCase(); return lines.some(line => line.toLowerCase().includes(wanted)); };

/**
 * One more look at the page. Brings the watch up to date and returns the news,
 * or null when there is none. What was waited for is told once: when it goes
 * away and comes again, that is news again.
 */
export function look(watch, page, now) {
  const lines = linesOf(page.text), at = now.toISOString();
  Object.assign(watch, { looked: at, failed: 0, reason: "" });
  const tell = event => { const news = { at, was: "", is: "", added: [], removed: [], ...event }; watch.events = [news, ...watch.events].slice(0, WATCH_LIMITS.events); watch.unread = true; return news; };
  if (watch.kind === "price") {
    const found = priceNow(watch, page);
    if (!found) { watch.reason = "I can't find the price on the page any more."; return null; }
    const was = { value: watch.price, said: watch.said }, path = pathOf(watch);
    watch.path = found.value === path.at(-1).value ? path : [...path.slice(1 - WATCH_LIMITS.path), { at, value: found.value, said: found.said }];
    Object.assign(watch, { price: found.value, said: found.said });
    // WATCH-TALK-1: a price that is waited for upwards, or that may move either way.
    if (watch.above) return found.value >= watch.above && was.value < watch.above ? tell({ was: was.said, is: found.said }) : null;
    if (watch.move && found.value !== was.value && (watch.move === "any" || found.value > was.value)) return tell({ was: was.said, is: found.said });
    if (watch.move === "any" || watch.move === "up") return null;
    if (found.value >= was.value || watch.below && (found.value > watch.below || was.value <= watch.below)) return null;
    return tell({ was: was.said, is: found.said });
  }
  if (watch.kind === "stock") {
    const is = inStock(page), was = watch.stock;
    if (is === null) { watch.reason = "The page does not say whether it is in stock."; return null; }
    watch.stock = is;
    return is && was !== true ? tell({ is: "in stock" }) : null;
  }
  if (watch.kind === "says") {
    const is = has(lines, watch.words), was = watch.had;
    watch.had = is;
    return is && !was ? tell({ is: watch.words, added: lines.filter(line => line.toLowerCase().includes(watch.words.toLowerCase())).slice(0, 2) }) : null;
  }
  const { added, removed } = compare(watch.lines, lines);
  watch.lines = lines;
  return added.length || removed.length ? tell({ added: added.slice(0, WATCH_LIMITS.shown), removed: removed.slice(0, WATCH_LIMITS.shown), more: Math.max(0, added.length - WATCH_LIMITS.shown) + Math.max(0, removed.length - WATCH_LIMITS.shown) }) : null;
}
/** A look that did not work. After a few in a row she stops and says why. */
export function missed(watch, reason, now) {
  Object.assign(watch, { looked: now.toISOString(), failed: watch.failed + 1, reason: flat(reason).slice(0, 300) });
  if (watch.failed >= GIVE_UP) watch.state = "paused";
}
export const dueWatch = (watches, now) => watches.filter(watch => watch.state === "on" && now.getTime() - Date.parse(watch.looked) >= EVERY[watch.every]).sort((a, b) => a.looked < b.looked ? -1 : 1)[0] ?? null;

/** An amount written the way the page writes its own: "$49.99" gives "$40". */
export const inKind = (said, value) => /\d/.test(said) ? said.replace(/\d[\d.,]*/, money(value)) : money(value);
/** What she waits for, in a few words. */
export function waitsFor(watch) {
  if (watch.kind === "price") return watch.below ? `The price at ${inKind(watch.said, watch.below)} or less` : watch.above ? `The price at ${inKind(watch.said, watch.above)} or more` : watch.move === "up" ? "A higher price" : watch.move === "any" ? "A different price" : "A lower price";
  if (watch.kind === "stock") return "Back in stock";
  if (watch.kind === "says") return `The words “${watch.words}”`;
  return "Any change";
}
/** What she says in the chat. The page's own words stay out of it: they would go on to her model. */
export function newsWords(watch, news) {
  const site = siteOf(watch.address);
  if (watch.kind === "price") return `The price on ${site} went ${amount(news.is) > amount(news.was) ? "up" : "down"} from ${news.was} to ${news.is}.`;
  if (watch.kind === "stock") return `What you are waiting for on ${site} is in stock.`;
  if (watch.kind === "says") return `The page on ${site} now says “${watch.words}”.`;
  return `The page you watch on ${site} has changed.`;
}

// ── Kept on this device ───────────────────────────────────────
const text = (value, max) => typeof value === "string" && value.length <= max, list = (value, max, each) => Array.isArray(value) && value.length <= max && value.every(each), day = value => text(value, 40) && !Number.isNaN(Date.parse(value));
const validEvent = event => event && day(event.at) && text(event.was, 80) && text(event.is, 80) && [event.added, event.removed].every(lines => list(lines, WATCH_LIMITS.shown, line => text(line, WATCH_LIMITS.line)));
const validPath = path => list(path, WATCH_LIMITS.path, step => step && day(step.at) && Number.isFinite(step.value) && step.value > 0 && text(step.said, 80));
function validWatch(watch) {
  return watch && text(watch.id, 40) && watch.id && text(watch.address, 1500) && pageAddress(watch.address) === watch.address && text(watch.name, WATCH_LIMITS.name) && WATCH_KINDS.includes(watch.kind) && Object.hasOwn(EVERY, watch.every)
    && day(watch.created) && day(watch.looked) && ["on", "paused"].includes(watch.state) && text(watch.reason, 300) && Number.isSafeInteger(watch.failed) && list(watch.lines, WATCH_LIMITS.lines, line => text(line, WATCH_LIMITS.line))
    && text(watch.words, WATCH_LIMITS.words) && text(watch.place, WATCH_LIMITS.line) && [watch.price, watch.below, watch.nth, watch.twins].every(Number.isFinite) && text(watch.said, 80) && list(watch.events, WATCH_LIMITS.events, validEvent);
}
export function decodeWatches(raw) {
  if (!raw) return { watches: [], problem: "" };
  try {
    const kept = JSON.parse(raw);
    if (kept?.v !== 1 || !Array.isArray(kept.watches)) throw new Error();
    const watches = kept.watches.slice(0, WATCH_LIMITS.watches).filter(validWatch);
    // A line of prices that can't be read is left out, never the page.
    for (const watch of watches) {
      if (watch.path && !validPath(watch.path)) delete watch.path;
      if (watch.above !== undefined && !(Number.isFinite(watch.above) && watch.above > 0)) delete watch.above;
      if (watch.move !== undefined && !["up", "any"].includes(watch.move)) delete watch.move;
      if (watch.called !== undefined && !text(watch.called, 60)) delete watch.called;
    }
    return { watches, problem: watches.length < kept.watches.length ? "Some watched pages could not be read and were left out." : "" };
  } catch { return { watches: [], problem: "Your watched pages could not be read." }; }
}
export const encodeWatches = watches => JSON.stringify({ v: 1, watches });
export function loadWatches(storage = deviceStorage()) { try { return decodeWatches(storage?.getItem(WATCH_STORAGE_KEY)); } catch { return { watches: [], problem: "Your watched pages could not be read." }; } }
export function saveWatches(watches, storage = deviceStorage()) { try { storage.setItem(WATCH_STORAGE_KEY, encodeWatches(watches)); return true; } catch { return false; } }
