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

// SEARCH-KEY-1: on a real PC the service turned her away 10 of 11 times in
// two test rounds, so the owner chose a field for a key of their own
// (src-tauri/src/search_key.rs). With a key, a search goes to Tavily, a search
// service made for programs. When that says no, she searches as before.
export const KEY_SERVICE = "Tavily", KEY_HOST = "api.tavily.com";
export const KEYED_SUMMARY = "Searched the web with your own key";
const KEYED = "athena-search-with-key\n";
let ownKey = false;
/** Whether the owner's own key is in use. Every text that says where a search goes asks here. */
export const searchKey = Object.freeze({ get linked() { return ownKey; }, set(value) { ownKey = value === true; } });
/** Where a search goes, in the owner's words, for the texts that tell them. */
export const searchGoesTo = () => ownKey ? `${KEY_SERVICE}, the search service of your own key, or to DuckDuckGo and Wikipedia if it does not answer` : "DuckDuckGo, or to Wikipedia if it does not answer";
/** The results of a search with the owner's key, as the text of one answer. */
export const keyedText = hits => KEYED + JSON.stringify(hits);
/** The results in such a text, checked once more: {url, title, snippet}. null when it is any other page. */
export function keyedHits(raw, most = 5) {
  if (typeof raw !== "string" || !raw.startsWith(KEYED)) return null;
  const hits = [], line = text => typeof text === "string" ? text.replace(/\s+/g, " ").trim() : "";
  try {
    for (const each of JSON.parse(raw.slice(KEYED.length))) {
      let url; try { url = new URL(each?.url); } catch { continue; }
      const title = line(each.title);
      if (url.protocol !== "https:" || url.username || url.password || url.href.length > 500 || !title || hits.some(hit => hit.url === url.href)) continue;
      hits.push({ url: url.href, title: title.slice(0, 110), snippet: line(each.snippet).slice(0, 300) });
      if (hits.length === most) break;
    }
  } catch { return []; }
  return hits;
}

/** One gate for every search she makes, in the chat and in long jobs.
 * @param keyed async words => hits, the search with the owner's key. It throws "NO_KEY" when none is kept. */
export function createSearchGate(now = () => Date.now(), keyed = null) {
  let until = -Infinity, keyRests = -Infinity, trouble = "";
  return Object.freeze({
    get resting() { return now() < until; },
    /** When the service may be asked again, in milliseconds, or 0. */
    get until() { return now() < until ? until : 0; },
    /** Why the owner's key did not work the last time, or "". */
    get keyTrouble() { return trouble; },
    /** A new key, or none: nothing of the old one counts. */
    keyChanged() { keyRests = -Infinity; trouble = ""; },
    async fetch(address, ask) {
      if (!SEARCH.test(address)) return ask();
      if (keyed && ownKey && now() >= keyRests) {
        try {
          const hits = await keyed(new URL(address).searchParams.get("q") ?? "");
          trouble = "";
          return { text: keyedText(hits), summary: KEYED_SUMMARY, target: KEY_HOST };
        } catch (error) {
          // The way she searched before. When the service itself said no (a wrong
          // key, a used-up month), it is not asked again for half an hour.
          const said = String(error?.message ?? error).replace(/^Error: /, "");
          if (said === "NO_KEY") ownKey = false;
          else if (/\bTavily\b|\bkey\b/.test(said)) { trouble = said.slice(0, 200); keyRests = now() + REST; }
        }
      }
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
