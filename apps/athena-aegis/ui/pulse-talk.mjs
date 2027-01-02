/**
 * PULSE-TALK-1: what people say about Last 30 days once it has found something:
 * "what's the biggest one", "tell me about the second", "only this week", "is
 * that true", "what about Mounjaro". Answered from the stories on the page, by
 * fixed rules. They are headlines of strangers, so nothing is made of them that
 * they do not say, and her model is not asked what "people think".
 */
import { RegExp, kept } from "./kept-pattern.mjs";
import { PULSE_SOURCES, dateText, dayNumber, engagementText, pulseSource } from "./pulse-rank.mjs";

const START = /^(?:(?:hey|hi|ok|okay|so|um|uh|well|now|great|and|but|then|oh|wait|no|actually|please|athena|cool|nice|thanks|alright|all right)[,.! ]+)*(?:(?:can|could|would|will) you (?:please )?(?:just )?|please |just )?/i, END = /(?:[,\s]+(?:please|thanks|thank you|athena|for me|now|then|already|yet|so far|again))*[.?!\s]*$/i;
const spell = text => String(text ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim().replace(/\b(what|how|who|where|that|it|let)s\b/gi, "$1's").replace(/\bwhatd\b/gi, "what did").replace(/\bdont\b/gi, "don't").replace(/\bcant\b/gi, "can't").replace(/\b(is|does|did)nt\b/gi, "$1n't").replace(/\bur\b/gi, "your");
/** What was said, without "ok, can you" before it and "please" after it. */
export const plainSaid = text => spell(text).replace(START, "").replace(END, "").trim();

const list = words => words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words.at(-1)}`, whole = text => /[.!?…]$/.test(text) ? text : `${text}.`;
const NUMBERS = { first: 1, top: 1, one: 1, second: 2, two: 2, third: 3, three: 3, fourth: 4, four: 4, fifth: 5, five: 5, sixth: 6, six: 6, seventh: 7, seven: 7, eighth: 8, eight: 8 };
const SMALL = new Set("the a an of on in and or about story stories one ones thing things post posts news article headline that this those these it with for to from is are was were more something anything people said say".split(" "));
const words = text => (String(text).toLowerCase().match(/[\p{L}\d][\p{L}\d'-]*/gu) ?? []).filter(word => !SMALL.has(word)).map(word => word.length > 4 ? word.replace(/(?:ies|es|s|ing|ed)$/, "") : word);
const IT = "(?:it|this|that|them|these|those|the (?:stories|story|posts?|news|headlines?|month|list))";
/** What she looks for on the page, by the name people give it. */
const NAMES = [["hackernews", "hacker ?news|hn"], ["lemmy", "lemmy"], ["googlenews", "google news|news(?: sites| articles)|the press|newspapers|news papers"], ["polymarket", "polymarket|bets|betting|markets?"], ["github", "git ?hub|projects?|code"], ["stackoverflow", "stack ?overflow"], ["podcasts", "podcasts?"], ["dailymotion", "daily ?motion|videos?"]];
const OTHER_SITES = /\b(reddit|twitter|x\.com|facebook|instagram|tik ?tok|youtube|threads|linkedin|quora|discord)\b/i;
/** "What about Mounjaro" is a new topic, "what about 2 pm" and "what about the pdf" are not. */
const NO_TOPIC = /\d|^(?:an?|over|you|me|us|my|your) |^(?:you|me|us)$|\b(?:for|on|in|at|with|after|before|one|ones|now|then|the|this|that|it|them)\b|day\b/i, WEB = /\b(?:web|internet|online|google|amazon|librar(?:y|ies)|folders?|drive|notion|files?|documents?|chats?|lease|invoice|spreadsheet|book)\b/i;
const ELSEWHERE = /\b(?:list|calendar|reminders?|timers?|alarms?|weather|forecast|tonight|tomorrow|dinner|lunch|breakfast|my|me|us|you)\b/i;

const facts = item => [item.source === "googlenews" && item.maker || pulseSource(item.source).label, item.live ? "live market" : dateText(item.date, true), engagementText(item)].filter(Boolean).join(", ");
const line = ({ items: [lead] }, at) => `${at + 1}. ${lead.title} (${facts(lead)})`;
/** One story in full, from what the post itself says. */
export function storyTold(story) {
  const [lead] = story.items, others = story.sources.filter(id => id !== lead.source).map(id => pulseSource(id).label), text = String(lead.text ?? "").trim(), same = text && lead.title.toLowerCase().includes(text.toLowerCase().replace(/[.!?…]+$/, "").slice(0, 60));
  return [`**${lead.title}**`, `${facts(lead)}.${others.length ? ` It also came up on ${list(others)}.` : ""}${text && !same ? `\n\n${whole(text.length > 500 ? `${text.slice(0, 500).replace(/\s\S*$/, "")} …` : text)}` : ""}`, "Say “open it” for the page itself, or “next”."].join("\n\n");
}

/**
 * @param on { topic, stories, statuses, at, read, today } what the page holds; `at` is the story in sight, null for none, `read` her own summary, checked against the posts
 * @returns {{ say: string, show?: number, only?: string } | { do: string } | { search: string } | null}
 */
export function pulseTalk(content, on) {
  const { topic, stories, statuses = [], today } = on, text = plainSaid(content), is = form => kept(`^(?:${form})$`, "i").exec(text); if (!text || text.length > 160 || !topic) return null; let m;
  const at = on.at === null || on.at === undefined ? -1 : stories.findIndex(story => story.id === on.at), tell = nr => stories[nr] ? { say: storyTold(stories[nr]), show: stories[nr].id } : { say: `There are ${stories.length} stories.` };
  if (is(`(?:search|look|try|check|do)(?: ${IT}| for ${IT})?(?: it)?(?: up)? (?:again|once more|one more time)|refresh(?: ${IT})?|update ${IT}|(?:search|try) again`) || /^(?:search|look|try|check) (?:it |that )?again\W*$/i.test(String(content).trim())) return { search: topic };
  const anew = kept("^(?:(?:can you|please|now|ok) )*(?:look|search|check|ask)(?: (?:for|at|up|about|on|into))? (.{2,60}?) again\\W*$", "i").exec(String(content).trim()); if (anew && !WEB.test(text) && !ELSEWHERE.test(anew[1])) return { search: kept(`^${IT}$`, "i").test(anew[1]) ? topic : anew[1] };
  if (!WEB.test(text) && (m = is("search for (.{2,60}?)(?: instead)?|(?:look|search)(?: (?:up|into))? (.{2,60}?) (?:instead|too|as well)|(?:now )?(?:do|try|show me) (.{2,60}?) instead|(?:the same|same thing|and the same) (?:for|with|about) (.{2,60})"))) { const next = m.slice(1).find(Boolean).replace(/^(?:for|at|up|into) /i, ""); return /^(?:it|this|that|them)$/i.test(next) ? { search: topic } : ELSEWHERE.test(next) ? null : { search: next }; }
  const away = OTHER_SITES.exec(text); if (away && is(`(?:and|what about|how about|only|just|search|check|ask|look (?:on|at)|try|(?:is there )?anything (?:on|from)|what(?:'s| is| are| do| does)(?: (?:people|they|everyone))?(?: (?:saying|on|saying on))?|did you (?:check|look on|search)|can you (?:check|look on|search)) ?(?:${away[1]})(?: (?:say|saying|think|too|as well|posts|instead))*|${away[1]}`)) return { say: `I don't look on ${away[1][0].toUpperCase()}${away[1].slice(1)}. I ask eight public sites that need no account: ${list(PULSE_SOURCES.map(source => source.label))}.` };
  if (!stories.length) return is(`(?:so )?(?:what|which|who|how many|tell me|read|open|show|the (?:one|first|biggest|second)|only|just|anything|next|is (?:it|this|that))\\b.{0,40}`) && text.split(" ").length < 8 && !ELSEWHERE.test(text) && !/^(?:what(?:'s| is) the |open (?!it$|that$|this$|the page))|\\btime\\b/i.test(text) ? { say: `There is nothing to go by: the sources had no public story about ${topic} in the last 30 days. Say “search for …” with other words, and I look again.` } : null;
  const total = stories.reduce((n, story) => n + story.items.length, 0), used = [...new Set(stories.flatMap(story => story.sources))];

  if (is(`(?:what(?:'s| is| was)?|which(?: one)?(?: is| was)?|show me|tell me(?: about)?|read(?: me)?|open)?(?: ?(?:the|one))? ?(?:biggest|strongest|top|hottest|main|most (?:important|popular|talked about|discussed|interesting)|number one)(?: (?:one|story|thing|news|post|headline))?(?: (?:right now|there))?|what(?:'s| is) (?:everyone|everybody|people) talking about(?: the)? most`)) return tell(0);
  if (is("(?:which|what)(?: (?:one|story|post))? (?:has|got|had) the most (?:comments|replies|points|likes|upvotes|votes)|(?:the )?most (?:comments|commented|replies|points|upvotes)")) { const key = /comment|repl/i.test(text) ? "comments" : "points", most = Math.max(...stories.map(story => story.items[0].engagement?.[key] ?? 0)); return most ? tell(stories.findIndex(story => story.items[0].engagement?.[key] === most)) : { say: "None of them has a number for that." }; }
  if (is("(?:go |show me |read |tell me )?(?:to )?(?:the )?next(?: (?:one|story|post|please))?|another(?: one)?|what else(?: is there| happened)?|(?:and )?then")) return at + 1 < stories.length ? tell(at + 1) : { say: "That was the last one. Say “the first one” to begin again." };
  if (is("(?:go |show me )?(?:to )?(?:the )?(?:previous|last)(?: (?:one|story))?|(?:one|go) back one|the one before")) return /^(?:the )?last one$/i.test(text) ? tell(stories.length - 1) : at > 0 ? tell(at - 1) : tell(0);
  if (is(`(?:go |zoom )?back(?: (?:to|out)(?: (?:all|the (?:list|stories|month|whole month)))?)?|(?:show|see)(?: me)? (?:all(?: (?:of )?(?:them|the stories|stories))?|everything|the (?:whole|full) (?:month|list))|the whole month|all stories`)) return { do: "whole", say: `Here is the whole month: ${stories.length} ${stories.length === 1 ? "story" : "stories"} about ${topic}.` };
  if (is(`(?:open|go to|visit|show me)(?: (?:${IT}|the (?:page|link|article|site|website|post|source|original)))(?: (?:in the browser|itself))?|(?:read|see) the (?:article|page|post|original|whole (?:thing|story|article))|(?:give|send) me the link|what(?:'s| is) the link`) && stories[Math.max(0, at)]) { const nr = Math.max(0, at); return { do: "page", url: stories[nr].items[0].url, say: `I'm opening the page of “${stories[nr].items[0].title}”, on ${new URL(stories[nr].items[0].url).hostname.replace(/^www\./, "")}.` }; }
  if (m = is("(?:(?:tell me (?:more )?about|open|show(?: me)?|read(?: me)?|what(?:'s| is| about| was)|go to|more (?:about|on)|and) )?(?:the )?(?:(first|top|second|third|fourth|fifth|sixth|seventh|eighth)(?: (?:one|story|post|headline))?|(?:number|story|nr\\.?) (\\d|one|two|three|four|five|six|seven|eight))(?: (?:say|about))?")) return tell((NUMBERS[(m[1] ?? m[2]).toLowerCase()] ?? Number(m[2])) - 1);
  if (is(`(?:tell me )?more(?: (?:about ${IT}|details?))?|tell me (?:more )?about ${IT}|what does (?:it|that|this) (?:say|mean)|what(?:'s| is) (?:it|that|this) about|details?|go on`)) return at >= 0 ? tell(at) : tell(0);
  if (is(`(?:read|tell|walk|take|fly)(?: me)?(?: (?:${IT}|all of (?:it|them)|through (?:${IT}|all|all of them)|around|them all|everything|out loud|aloud|to me))+|(?:start|play|do) the tour|(?:give me )?(?:a |the )?tour|talk me through ${IT}`)) return { do: "tour", say: `I'll take you through the strongest stories about ${topic}. Say “stop” at any time.` };
  if (is(`(?:stop|enough|quiet|be quiet|pause)(?: (?:${IT}|reading|talking|the tour))?`)) return { do: "stop", say: "Okay. The list stays there." };
  if (is(`(?:is|are|was) (?:${IT}|all (?:of )?(?:it|that)|they|any of (?:it|this|that|them)) (?:really |even |all |actually )?(?:true|real|right|correct|accurate|reliable|fake|confirmed)|(?:can|should) i (?:trust|believe) ${IT}|(?:did|have) you (?:check|verif(?:y|ied)|checked)(?: ${IT})?|are you sure|how reliable (?:is|are) ${IT}|is (?:it|that) fake(?: news)?`)) { const one = at >= 0 ? stories[at] : null, where = (one ?? { sources: [] }).sources.length; return { say: `I can't tell. These are headlines and posts of strangers, and nobody checked them.${one ? where > 1 ? ` This one came up on ${where} of the sources, which makes it likelier, not certain.` : ` This one came up on ${pulseSource(one.items[0].source).label} only.` : ""} Open the page to see who says it and what it rests on.` }; }
  if (is(`who (?:said|says|wrote|posted|reported) (?:${IT}|so)|where (?:is|does|did|do|are) (?:${IT}|you (?:get|find) ${IT}|all (?:of )?(?:this|that)) ?(?:come )?(?:from)?|(?:what|which)(?: (?:are|were))?(?: (?:your|the))? (?:sources?|sites?|websites?)(?: (?:did you (?:use|search|check|look at)|are (?:they|these)|do you (?:use|search|check)))?|where did you (?:look|search|get (?:it|this|that))|sources?|says who`)) {
    if (at >= 0 && /^(?:who|says)/i.test(text)) { const [lead] = stories[at].items; return { say: `It stands on ${lead.source === "googlenews" && lead.maker ? `${lead.maker}, found through Google News` : pulseSource(lead.source).label}, from ${dateText(lead.date, true)}. I don't read the names of people who post. Say “open it” for the page.` }; }
    const failed = statuses.filter(status => status.state === "failed").map(status => pulseSource(status.id).label); return { say: `From ${list(used.map(id => pulseSource(id).label))}. I asked ${PULSE_SOURCES.length} public sites: ${list(PULSE_SOURCES.map(source => source.label))}.${failed.length ? ` No answer came from ${list(failed)}.` : ""}` };
  }
  if (is("how many(?: (?:stories|posts|items|articles|results|are there|did you find|is that))*")) return { say: `${total} ${total === 1 ? "post" : "posts"} in ${stories.length} ${stories.length === 1 ? "story" : "stories"}, from ${list(used.map(id => pulseSource(id).label))}.` };
  if (is(`(?:is|are) (?:it|this|that|they|people)(?: mostly| mainly| more)? (?:good|bad|positive|negative|happy|angry|for it|against it)(?: (?:or|news).{0,20})?|what(?:'s| is) the (?:mood|feeling|consensus|general opinion|vibe|gist|takeaway|bottom line)|(?:what|how) do (?:people|they|most people|folks) (?:think|feel|say|like)(?: (?:about|of) .{1,40})?|do (?:people|they) (?:like|hate|love) ${IT}|(?:sum|summarize|wrap) ${IT}(?: up)?|(?:give me )?(?:a |the )?(?:quick |short )?(?:summary|version|overview|gist)|(?:so )?what(?:'s| is| has been) (?:going on|happening|the (?:story|news))|tl;?dr|in short`)) {
    const feel = !/sum|tl|short|overview|version|gist|going on|happening|story|news|takeaway|bottom/i.test(text), top = stories.slice(0, 5).map(line).join("\n");
    return { say: `${feel ? "I can't say how people feel about it: these are headlines and posts, not a survey. What stands out:" : `What stands out about ${topic}:`}\n\n${on.read || top}` };
  }
  if (is("is there (?:anything|something) (?:new|good|interesting)|anything (?:new|good|interesting)|what(?:'s| is) new")) return tell(0);
  // A day, a week.
  const now = today ? dayNumber(today) : 0;
  if (now && (m = is("(?:(?:what (?:happened|came|was posted|was there)|(?:only|just)(?: (?:show|from))?|show(?: me)?|anything|what about|and|from|the ones from|what(?:'s| is| was) (?:new )?)(?: (?:from|in|on))? ?)?(?:the )?(today|yesterday|this week|(?:last|past) (?:7|seven) days|last week|(?:last|past) (?:few|couple of|two|three|2|3) days|newest|latest|most recent)(?: (?:one|ones|story|stories|posts|news))?"))) {
    const word = m[1].toLowerCase(), day = story => now - dayNumber(story.items[0].date), [from, to] = word === "today" ? [0, 0] : word === "yesterday" ? [1, 1] : word === "last week" ? [7, 13] : /week|7|seven/.test(word) ? [0, 6] : /days/.test(word) ? [0, 3] : [0, 31];
    if (/newest|latest|recent/.test(word)) { const nr = stories.reduce((best, story, i) => day(story) < day(stories[best]) ? i : best, 0); return tell(nr); }
    const found = stories.filter(story => day(story) >= from && day(story) <= to); return { say: found.length ? `${found.length === 1 ? "One story" : `${found.length} stories`} from ${word}:\n\n${found.slice(0, 8).map(line).join("\n")}` : `Nothing about ${topic} from ${word}. The newest is from ${dateText(stories.map(story => story.items[0].date).sort().at(-1), true)}.` };
  }
  // One source, or a site that is not among them.
  if (m = is(`(?:(?:only|just|show(?: me)?|filter(?: by)?|what about|how about|and|anything (?:on|from)|what does|what do|what(?:'s| is) on)(?: (?:only|just|the (?:ones|posts|stories) (?:on|from)|on|from))? )?(?:the )?(.{2,24}?)(?: (?:only|say|says|posts|stories))?`)) {
    const site = /^(?:only|just)\b.*\bnews$/i.test(text) && !/hacker|google/i.test(text) ? NAMES[2] : NAMES.find(([, name]) => kept(`^(?:${name})$`, "i").test(m[1])), asked = text !== m[1] || /hacker|lemmy|github|stack|polymarket|motion|podcast/i.test(m[1]);
    if (site && asked) { const found = stories.filter(story => story.sources.includes(site[0])); return found.length ? { only: site[0], say: `${found.length === 1 ? "One story" : `${found.length} stories`} on ${pulseSource(site[0]).label}:\n\n${found.slice(0, 8).map((story, i) => line({ items: [story.items.find(item => item.source === site[0])] }, i)).join("\n")}` } : { say: `Nothing about ${topic} on ${pulseSource(site[0]).label} in the last 30 days.` }; }
  }
  // "The one about hair loss", "anything about side effects", "what about Mounjaro".
  if (m = is("(?:(?:tell me (?:more )?about|open|show(?: me)?|read(?: me)?|what(?:'s| is| about| was)|go to|more (?:about|on)|and) )?the (?:one|story|post|article|headline|thing) (?:about|on|with|that|where) (.{2,60})|(?:is there |did you find )?(?:anything|something|more|what (?:did it say|do they say|does it say)) (?:about|on) (.{2,60})|(?:what|how) about (.{2,40})|and (.{2,30})")) {
    const about = m.slice(1).find(Boolean), all = words(about), found = all.length ? stories.filter(story => { const there = words(story.items.map(item => `${item.title} ${item.text}`).join(" ")); return all.every(word => there.some(other => other === word || word.length > 4 && other.startsWith(word))); }) : [];
    if (found.length === 1 || found.length && m[1]) return tell(stories.indexOf(found[0])); if (found.length) return { say: `${found.length} stories have that:\n\n${found.slice(0, 8).map(line).join("\n")}` };
    if (ELSEWHERE.test(about)) return null; if (m[1] || m[2]) return { say: `None of the ${stories.length} stories is about ${about}. Say “search for ${topic} ${about}”, and I look.` };
    return m[3] && about.split(" ").length <= 4 && !NO_TOPIC.test(about) ? { search: about } : null;
  }
  return null;
}
