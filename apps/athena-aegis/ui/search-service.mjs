// SEARCH-REFUSED-1: the web search, and what happens when it says no.
//
// DuckDuckGo needs no key, but it shows programs that search a lot a check
// for a person ("bots use DuckDuckGo too"). That is a no. She does not answer
// the check, look for another door to the same service, or ask again at once.
// She says so, leaves the service alone for half an hour, and asks
// Wikipedia, which offers its search to programs.

export const REFUSED = "The web search service refused this search, because it wants to see a person.";
const REST = 30 * 60_000;
const SEARCH = /^https:\/\/html\.duckduckgo\.com\/html\/?\?/;
/** The answer is the check for a person and not a list of results. */
export const turnedAway = html => /class="anomaly-modal|bots use duckduckgo too|confirm this search was made by a human/i.test(String(html ?? "")) && !/class="[^"]*\bresult__a\b/.test(String(html));

/** One gate for every search she makes, in the chat and in long jobs. */
export function createSearchGate(now = () => Date.now()) {
  let until = -Infinity;
  return Object.freeze({
    get resting() { return now() < until; },
    /** When the service may be asked again, in milliseconds, or 0. */
    get until() { return now() < until ? until : 0; },
    async fetch(address, ask) {
      if (!SEARCH.test(address)) return ask();
      if (now() < until) throw new Error(REFUSED);
      const got = await ask();
      if (turnedAway(got?.text)) { until = now() + REST; throw new Error(REFUSED); }
      return got;
    },
  });
}

export const webSearchUrl = search => `https://html.duckduckgo.com/html/?q=${encodeURIComponent(search)}`;
/** The same search on the page a person uses, for the owner to open. */
export const ownSearchUrl = search => `https://duckduckgo.com/?q=${encodeURIComponent(search)}`;
export const wikipediaSearchUrl = search => `https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=4&srsearch=${encodeURIComponent(search)}`;
const SMALL = new Set("the and for with from what which how does are is of in on to a an best good top review reviews comparison compared price prices cost test tests problems new near under over".split(" "));
const stems = text => new Set((String(text).toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? []).filter(word => !SMALL.has(word) && !/^\d+$/.test(word)).map(word => word.replace(/(?:e?s)$/, "")));
// An encyclopedia has no prices and no tests of this year's products.
const SHOPPING = /\b(?:best|top|cheap\w*|afford\w*|prices?|costs?|buy|deals?|reviews?|\w+est (?=\w+ \d{4}))\b/i;
/** Does Wikipedia's answer fit the search? "quiet fans" also finds Quiet Riot,
 * so most of the words have to be there, and nothing to shop for is asked. */
export function fits(search, { title, snippet }) {
  if (SHOPPING.test(search)) return false;
  const want = [...stems(search)], there = stems(`${title} ${snippet}`);
  return !want.length || want.filter(word => there.has(word)).length >= Math.max(1, Math.ceil(want.length * 0.6));
}
/** Results of Wikipedia's own search, in the shape of the web results. */
export function wikipediaHits(raw) {
  try {
    return JSON.parse(raw).query.search.slice(0, 4).map(({ title, snippet }) => ({
      url: `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`, title: `${title}, Wikipedia`.slice(0, 200),
      snippet: String(snippet).replace(/<[^>]*>/g, "").replace(/&quot;/g, '"').replace(/&amp;/g, "&").slice(0, 300),
    }));
  } catch { return []; }
}
// SEARCH-NEWS-1: an encyclopedia has nothing of this year, so "what are the
// best board games of 2026" got no answer at all when the web search said no.
// On a real PC that was 10 of 11 searches in two test rounds. Then a news
// search is asked that offers its results to programs as a feed, the one the
// Right now and Last 30 days views already read. That feed is there to show
// its headlines to the person who asked, so she shows them as they stand:
// site, day and headline, with the link. Nobody opens the articles, and she
// does not say what is in them.
export const newsSearchUrl = search => `https://news.google.com/rss/search?q=${encodeURIComponent(search)}&hl=en-US&gl=US&ceid=US:en`;
const plainText = text => String(text).replace(/<!\[CDATA\[([^]*?)\]\]>/g, "$1").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/<[^>]*>/g, "")
  .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
/** The headlines of the feed that fit the search, in its own order: {url, title, site, day}. */
export function newsHits(raw, search, most = 5) {
  const want = [...stems(search)], hits = [];
  for (const [, item] of String(raw ?? "").matchAll(/<item>([^]*?)<\/item>/g)) {
    const part = name => plainText(new RegExp(`<${name}\\b[^>]*>([^]*?)</${name}>`).exec(item)?.[1] ?? "");
    const site = part("source").slice(0, 60), when = new Date(part("pubDate")), url = part("link");
    const title = (site && part("title").endsWith(` - ${site}`) ? part("title").slice(0, -site.length - 3) : part("title")).slice(0, 160);
    // Only an article of that feed, with a name, a site and a day.
    if (!title || !site || Number.isNaN(when.getTime()) || !/^https:\/\/news\.google\.com\/rss\/articles\/[\w-]{20,400}(?:\?oc=5)?$/.test(url)) continue;
    const there = stems(title);
    if (want.length && want.filter(word => there.has(word)).length < Math.ceil(want.length / 2)) continue;
    hits.push({ url, title, site, day: when.toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) });
    if (hits.length === most) break;
  }
  return hits;
}
/** A page that would not open, after a search that worked: the lines of the search are still there to answer from. */
export const pageClosed = (text, tool, before) => tool === "web_fetch" && before.some(step => step.call.name === "web_fetch" && step.state === "done" && /^Untrusted data fetched from the web[^\n]*\nSearch snippets only/.test(step.text))
  ? `${text} The search results above are still yours to use: answer from them, name the site they are from, and say that its page would not open.` : text;
