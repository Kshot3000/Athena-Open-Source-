/**
 * SITE-READ-1: "read the whole website docs.example.com". She goes through
 * the pages of the one site the owner named and has them beside the chat like
 * an attached document, so any question about them is answered from their own
 * words, with the page each came from (document-passages.mjs).
 *
 * She keeps to that site, leaves alone what its robots.txt closes to programs,
 * asks for two pages at a time and stops at forty. The idea of mapping a site
 * first and then reading it comes from Firecrawl (AGPL); no code of it is here.
 */
import { RegExp } from "./kept-pattern.mjs";
import { gateToolCall } from "./tool-layer.mjs";
import { screenInput } from "./aegis-screen.mjs";
import { looksSecret } from "./athena-memory.mjs";
import { documentWords } from "./document-passages.mjs";
import { pageAddress, siteOf } from "./watch-source.mjs";

export const READ_LIMITS = Object.freeze({ pages: 40, chars: 600_000, atOnce: 2, pause: 250, tries: 70 });
const flat = text => String(text ?? "").replace(/\s+/g, " ").trim();

const LEAD = "(?:(?:hey|ok|okay),? )?(?:athena,? )?(?:(?:can|could|would|will) you )?(?:please )?";
const ADDRESS = "((?:https?:\\/\\/)?(?:[a-z\\d-]+\\.)+[a-z]{2,}(?:\\/[^\\s,;]*)?)";
const WHOLE = "(?:(?:all|every page|everything|the whole thing|the entirety) (?:of |on |in |from )?|(?:the |this |that )?(?:whole|entire|complete|full) (?:(?:web ?)?site|website|docs|documentation|blog|wiki|help cent(?:er|re))?,? ?(?:of |on |at |from )?|(?:all )?(?:of )?(?:the )?pages (?:of|on|at|from) )(?:the (?:web ?)?site )?";
const FORM = new RegExp(`^${LEAD}(?:read|go through|study|learn|scan|crawl|look through|load|take in)(?: through| over)? ${WHOLE}${ADDRESS}(?:[,;:]? +(?:and |then |and then |to )?(.+))?[?.! ]*$`, "i");
/** {address, question} when the owner wants a whole site read, else null. */
export function parseSiteRead(content) {
  const whole = String(content ?? "").trim();
  if (!whole || whole.length > 1700 || /[\n\r]/.test(whole)) return null;
  const found = FORM.exec(flat(whole).replace(/[’]/g, "'"));
  if (!found) return null;
  const address = pageAddress(found[1].replace(/[?.!,;:)]+$/, ""));
  if (!address) return null;
  const question = flat(found[2]).replace(/^(?:tell me|let me know|answer(?: me)?|explain(?: to me)?|find out)[:,]? (?=(?:what|how|who|when|where|why|which|whether|if)\b)/i, "");
  return { address, question: /[\p{L}]{2}/u.test(question) && !/^(?:for me|please|thanks|thank you|now)[.!]*$/i.test(question) ? question.charAt(0).toUpperCase() + question.slice(1) : "" };
}

/** One page has many addresses: with and without "www", a slash at the end. */
const same = address => { const url = new URL(address); return `${url.hostname.replace(/^www\./, "")}${url.pathname.replace(/\/(?:index\.\w+)?$/, "")}${url.search}`.toLowerCase(); };
// Pages with nothing to read, or that are only for the person who is signed in.
const EMPTY = /\/(?:log-?in|sign-?(?:in|up|out)|register|account|cart|basket|checkout|search|tag|tags|category|author|feed|rss|print|share|wp-(?:admin|json|login)[^/]*|cdn-cgi)(?:[/.]|$)/i;
/** Whether robots.txt closes this address: a path, with * for anything and $ for the end. */
export function closedTo(rules, address) {
  const url = new URL(address), path = url.pathname + url.search;
  return rules.some(rule => new RegExp(`^${rule.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*+/g, ".*").replace(/\$(?!$)/g, "\\$")}`).test(path));
}
/** The order to read in: what the question is about, then near the start, then short. */
export function rank(addresses, { start, question = "" }) {
  const home = new URL(start), under = home.pathname.replace(/[^/]*$/, ""), wanted = new Set(documentWords(question));
  const score = address => {
    const url = new URL(address), words = documentWords(decodeSafe(url.pathname).replace(/[-_/.]+/g, " ")), depth = url.pathname.split("/").filter(Boolean).length;
    const tongue = /^\/([a-z]{2})(?:-[a-z]{2})?(?:\/|$)/i.exec(url.pathname)?.[1];
    return words.filter(word => wanted.has(word)).length * 12 + (url.pathname.startsWith(under) ? 6 : 0) - depth - (url.search ? 4 : 0) - (/\/\d{4}\/\d{2}\//.test(url.pathname) ? 3 : 0) - (tongue && !home.pathname.startsWith(`/${tongue}`) && tongue !== "en" ? 20 : 0);
  };
  return addresses.map((address, at) => ({ address, at, score: score(address) })).sort((a, b) => b.score - a.score || a.at - b.at).map(each => each.address);
}
const decodeSafe = path => { try { return decodeURIComponent(path); } catch { return path; } };

/** Menus and small print stand on every page. Said once is enough. */
export function withoutRepeats(pages) {
  if (pages.length < 4) return pages;
  const count = new Map();
  for (const { text } of pages) for (const line of new Set(text.split("\n"))) count.set(line, (count.get(line) ?? 0) + 1);
  const often = Math.max(3, Math.ceil(pages.length * .5)), told = new Set();
  return pages.map(page => ({ ...page, text: page.text.split("\n").filter(line => (count.get(line) ?? 0) < often || !told.has(line) && told.add(line)).join("\n") })).filter(page => page.text.trim());
}

/** The pages as one document beside the chat. */
export function siteDocument(address, pages) {
  return { name: siteOf(address), kind: "site", count: pages.length, total: 0, unread: [], partial: false,
    parts: withoutRepeats(pages).map(page => ({ page: null, heading: `${page.title ? `${page.title} · ` : ""}${decodeSafe(new URL(page.url).pathname)}`.slice(0, 160), text: page.text })) };
}

/**
 * @param host {site(url), page(url), permissions(), wait(ms), progress(count, title)}
 * @param stop {stopped} is set by the owner's press
 * @returns {pages, more, reason}: `more` is how many addresses were left unread
 */
export async function readSite({ address, question = "" }, host, stop = {}) {
  const allowed = url => gateToolCall("web-fetch", { url }, host.permissions()).decision !== "deny";
  if (!allowed(address)) return { pages: [], more: 0, reason: "Web access is set to Deny in Tool permissions. Turn it on first." };
  let map; try { map = await host.site(address); } catch (error) { return { pages: [], more: 0, reason: String(error?.message ?? error) }; }
  if (closedTo(map.closed, address)) return { pages: [], more: 0, reason: `${siteOf(address)} asks programs not to read this part of it, so I leave it alone.` };
  const known = new Set(), pages = [], texts = new Set(); let waiting = [], chars = 0, tried = 0, reason = "";
  const site = siteOf(address);
  const add = list => { for (const url of list) if (pageAddress(url) && siteOf(url) === site && !known.has(same(url)) && !EMPTY.test(new URL(url).pathname) && !closedTo(map.closed, url)) { known.add(same(url)); waiting.push(url); } };
  async function visit(url) {
    tried++;
    let page; try { page = await host.page(url); } catch (error) { reason ||= String(error?.message ?? error); return; }
    // A redirect may lead to another site. That is not the one that was named.
    if (stop.stopped || siteOf(page.url) !== site) return;
    add(page.links ?? []);
    const title = flat(page.title).slice(0, 120), start = page.text.slice(0, 2000);
    if (texts.has(start) || pages.length >= READ_LIMITS.pages) return;
    texts.add(start);
    // Each line is screened, so one bad comment does not cost the page.
    const text = page.text.split("\n").filter(line => !screenInput(line).length && !looksSecret(line)).join("\n").slice(0, READ_LIMITS.chars - chars);
    if (!text.trim()) return;
    chars += text.length; pages.push({ url: page.url, title: screenInput(title).length || looksSecret(title) ? "" : title, text });
    host.progress(pages.length, title);
  }
  known.add(same(address)); await visit(address);
  if (pages.length) add(map.pages);
  while (waiting.length && !stop.stopped && pages.length < READ_LIMITS.pages && chars < READ_LIMITS.chars && tried < READ_LIMITS.tries) {
    waiting = rank(waiting, { start: address, question });
    await Promise.all(waiting.splice(0, Math.min(READ_LIMITS.atOnce, READ_LIMITS.pages - pages.length)).map(visit));
    await host.wait(READ_LIMITS.pause);
  }
  return { pages, more: waiting.length, reason: pages.length ? "" : reason || "There was nothing to read on that page." };
}
const plural = n => n === 1 ? "one page" : `${n} pages`;
export function readWords(address, { pages, more, reason }, stopped = false) {
  if (!pages.length) return stopped ? "I stopped reading. Nothing is kept." : `I could not read ${siteOf(address)}. ${reason}`;
  return `${stopped ? "I stopped after" : "I have read"} ${plural(pages.length)} of ${siteOf(address)}. Ask me anything about ${pages.length === 1 ? "it" : "them"}.${more && !stopped ? " The site has more pages than I read." : ""}`;
}
