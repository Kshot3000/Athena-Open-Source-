// SITE-FIRST-1: the steps on a website that need no thinking. On real shops
// the small model got lost before it reached a product: it wandered through
// menus, or pressed the wrong thing on a cookie notice. What the owner is
// looking for goes straight into the site's own search instead.

const flat = text => String(text ?? "").replace(/\s+/g, " ").trim();
const LEAD = "(?:hey |ok |okay )?(?:athena,? )?(?:(?:can|could|would) you )?(?:please )?(?:i (?:want|need) (?:you )?to )?";
const SITE = "(?:the )?(?:website |site )?(?:https?://)?(?:[a-z0-9-]+\\.)+[a-z]{2,}(?:/\\S*)?|amazon|ebay|walmart|etsy|best buy|costco|ikea|home depot|target";
const START = new RegExp(`^${LEAD}(?:(?:go to|visit|open|use|check|look on|search|try) (?:${SITE})(?:,| and| to| for)+ )?(?:(?:find|look (?:for|up)|search(?: for)?|show|get|buy|order|purchase|check|compare|tell me|see|what(?:'s| is| are)|how much (?:is|are|does|do|for))(?: me| us)? )*`, "i");
const WHERE = new RegExp(` (?:on|at|from|in|with|using|via) (?:${SITE})(?=$|[ ,;:.?!]).*$`, "i");
const AFTER = /(?:,| and| then|,? and then)+ (?:then )?(?:tell|say|show|give|read|let|compare|check|see|find out|report|write|list|name|pick|choose|put|add|buy|order|sort|what|how)\b.*$/i;
const PRICE = /^(?:the |its |their )?(?:(?:best|lowest|cheapest|current|exact) )?(?:prices?|costs?) (?:of|for|on) /i;
const LIMIT = / (?:(?:for |that costs? )?(?:under|below|less than|up to|at most|cheaper than|over|around|about)|for) (?:[$€£] ?)?\d[\d.,]*(?: ?(?:dollars|euros?|pounds|usd|bucks|[€£$]))?\b.*$/i;
const PRAISE = /^(?:(?:a|an|the|some|any|one|me|my|good|nice|great|decent|best|cheap|cheapest|lowest|lowest-priced|affordable|most popular|top|\d+) )+/i;
const NOT_A_THING = /^(?:flights?|hotels?|rooms?|tables?|tickets?|trains?|bus(?:es)?|appointments?|rental|weather|forecast|scores?)\b|^(?:it|this|that|them|something|anything|stuff|news|headlines?|hours|opening hours|phone number|address|my .+|account|order|orders)$/i;

/** "desk lamp" for "find me a cheap desk lamp under $40 on ikea.com and tell me the price", or "". */
export function lookedFor(task) {
  let text = flat(task).replace(/[’]/g, "'").replace(/[?.!\s]+$/, "");
  const said = START.exec(text)?.[0] ?? "";
  if (!/\b(?:find|look|search|show|get|buy|order|purchase|check|compare|see|what|how much)\b/i.test(said)) return "";
  text = text.slice(said.length).replace(WHERE, "").replace(AFTER, "").replace(/ (?:costs?|there)$/i, "").replace(PRICE, "").replace(LIMIT, "").replace(PRAISE, "").replace(/^["“'](.*)["”']$/, "$1").trim();
  return text.length < 2 || text.split(" ").length > 7 || NOT_A_THING.test(text) || !/\p{L}{2}/u.test(text) ? "" : text;
}

const COOKIES = /\bcookies?\b|\bconsent\b|your privacy|tracking technolog/i;
const NO_COOKIES = /^(?:reject|decline|refuse|deny|disagree)(?: (?:all|them|optional|non-essential|additional|unnecessary|other))*(?: cookies)?(?: and close)?$|^(?:(?:accept|allow|use|keep|only) )*(?:only )?(?:strictly )?(?:necessary|essential|required|functional)(?: cookies)?(?: only)?$|^continue without (?:accepting|agreeing|consent)$|^no,? thanks?(?: you)?$/i;
const YES_COOKIES = /^(?:accept|allow|agree|ok(?:ay)?|got it|i (?:accept|agree|understand)|yes)\b/i;
/** The button that turns optional cookies down, when a notice about them is showing. */
export function cookieRefusal(page) {
  if (!COOKIES.test(page.text.slice(0, 3000)) && !page.controls.some(c => COOKIES.test(c.label))) return null;
  return page.controls.find(c => c.kind === "button" && NO_COOKIES.test(c.label)) ?? null;
}
/** Is this the button that lets a site track the owner? */
export const allowsCookies = (control, page) => control?.kind === "button" && YES_COOKIES.test(control.label) && (/\bcookies?\b/i.test(control.label) || COOKIES.test(page.text.slice(0, 3000)));

const NAMES = { US: ["United States", "USA", "US", "United States of America"], GB: ["United Kingdom", "UK", "Great Britain"], AE: ["United Arab Emirates", "UAE"] };
/** On a page that only asks which country, the owner's own one, by the language their device is set to. */
export function ownCountry(page, tag, search) {
  const code = /^[a-z]{2,3}(?:-[a-z]{4})?-([a-z]{2})\b/i.exec(String(tag ?? ""))?.[1]?.toUpperCase();
  if (!code || search) return null;
  const names = NAMES[code] ?? []; try { names.push(new Intl.DisplayNames(["en"], { type: "region" }).of(code)); } catch { return null; }
  const links = page.controls.filter(c => c.kind === "link"), others = ["Canada", "Germany", "France", "Spain", "Italy", "Australia", "Japan", "Sweden", "Netherlands", "Poland", "United Kingdom", "United States"];
  if (others.filter(name => links.some(c => c.label.toLowerCase().startsWith(name.toLowerCase()))).length < 4 && !/\b(?:choose|select|pick) (?:your |a )?(?:country|region|location|store|market)\b/i.test(page.text.slice(0, 2000))) return null;
  const starts = (label, name) => label.toLowerCase() === name.toLowerCase() || label.toLowerCase().startsWith(`${name.toLowerCase()} `) && !/island|territor|minor/i.test(label);
  const mine = links.filter(c => names.some(name => starts(c.label, name)));
  return mine.find(c => /english/i.test(c.label)) ?? mine[0] ?? null;
}
/** The link from a company's front page into its shop. */
export const wayIn = page => page.controls.find(c => /^(?:link|button)$/.test(c.kind) && /^(?:go shopping|start shopping|shop (?:now|online|at \S+)|(?:enter|go to|visit) (?:the |our )?(?:site|store|shop|online shop))\b/i.test(c.label)) ?? null;

/** Only to be told about it, not to have it ordered, booked or put in a basket. */
export const onlyLooking = task => !/\b(?:buy|order|purchase|add|put|book|reserve|rent|basket|cart|bag|check ?out|sign|log ?in|register|submit|send|apply)\b/i.test(task);
/** What only gets in the way while she looks: cookie buttons, and four buttons for every product. */
export function usefulControls(page, looking) {
  const wall = page.text.length < 600;
  return page.controls.filter(c => !(allowsCookies(c, page) && !wall) && !(looking && c.kind !== "link" && /^(?:add|save|remove)\b.*\b(?:cart|bag|basket|list|favou?rites|wishlist)\b|^add to\b|^reviews?:|^rated\b|^compare\b|\bproduct comparison\b|^highly rated\b/i.test(c.label)));
}
const MONEY = /(?:[$€£¥₹]|\b(?:USD|EUR|GBP|CAD|AUD|CHF)) ?\d|\d(?:[.,]\d\d)? ?(?:€|£|zł|kr\b|EUR\b|USD\b)/g;
/** Products with prices are on the page. */
export const sells = text => (String(text).match(MONEY) ?? []).length > 1;
const CLUTTER = /^(?:compare|best ?seller|new|more options|options?:.*|reviews?:.*|\(?[\d,.]+\)?|price ?[$€£].*|add to (?:cart|bag|basket)|save.*|sponsored|show (?:more|less)|sort.*|filter.*|skip to.*|color|type|features|size|price|category|material|availability|base|accept|reject|cookie settings|your privacy choices|sign (?:in|up)|log ?in.*|footer|menu)$/i;
// "$89.99 reg $179.99 Sale": the crossed-out price is not what it costs.
const BEFORE = /[,;(]?\s*(?:\b(?:reg(?:ular(?:ly)?)?|was|orig(?:inal(?:ly)?)?|list(?: price)?|msrp|rrp|before|(?:lowest )?previous(?: price)?|comp(?:are)?(?:\.| at)?)\b[.:]?\s*(?:price)?:?\s*)(?:[$€£¥₹]|USD |EUR |GBP )\s?\d[\d.,]*(?:\s*-\s*[$€£]?\d[\d.,]*)?\)?/gi;
/** The list of results without its buttons, from where the products begin. */
export function resultLines(text, thing, room) {
  const lines = String(text).split("\n").map(line => flat(line.replace(BEFORE, ""))).filter(line => line && !CLUTTER.test(line)).filter((line, i, all) => line !== all[i - 1]), words = thing.toLowerCase().split(" ").filter(word => word.length > 2);
  const about = line => words.some(word => line.toLowerCase().includes(word));
  // The heading says what was searched for; before it stand the shop's own offers.
  const head = lines.findIndex(line => /\b(?:results?|items?|products?|found)\b/i.test(line) && about(line)), from = head >= 0 ? head : Math.max(0, lines.findIndex(about) - 1);
  let out = "";
  for (const line of lines.slice(from)) { if (out.length + line.length + 1 > room) break; out += `${line}\n`; }
  return out.trim();
}
/** The product a name stands for, so its page can be opened. */
export function linkNamed(name, controls) {
  const said = flat(name).toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) ?? [], score = c => said.filter(word => c.label.toLowerCase().includes(word)).length;
  const best = controls.filter(c => c.kind === "link").sort((a, b) => score(b) - score(a))[0];
  return said.length && best && score(best) >= Math.max(1, said.length * .6) ? best : null;
}
/** The products an answer names, in the order it names them. */
export function linksIn(answer, controls) {
  const said = flat(answer).toLowerCase(), at = c => { const name = /[\p{L}\p{N}&' -]{4,}/u.exec(c.label)?.[0].trim().toLowerCase() ?? ""; return name ? said.indexOf(name.split(" ").length > 4 ? name.split(" ").slice(0, 4).join(" ") : name) : -1; };
  const found = controls.filter(c => c.kind === "link").map(c => [at(c), c]).filter(([i]) => i >= 0).sort((a, b) => a[0] - b[0]).map(([, c]) => c);
  return found.filter((c, i) => found.findIndex(each => each.to === c.to) === i);
}
