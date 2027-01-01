/**
 * READ-FIRST-1: what an encyclopedia says about a subject, for a tool that lets
 * her small model write about it. From what she remembers, two or three of
 * twelve cards on the French Revolution were wrong; from the first part of the
 * Wikipedia article, none was made up (real 4B, 2027-01-01).
 *
 * The Wikipedia on this device first, then the one on the internet, and that
 * only when the owner lets her use the web without asking. Nothing found, no
 * internet or a topic of the owner's own life: null, and she writes as before.
 */
import { readArticle, readHits } from "./wiki-source.mjs";

export const ROOM = 3600, ENOUGH = 500;
const WAIT = 9000, squeeze = words => String(words ?? "").replace(/\s+/g, " ").trim();
// "My coworkers", "our family" and a name with a number in it are nobody's article.
const OWN = /\b(?:my|our|his|her|their|i|we|me|us|mine|ours)\b|@|\d{5,}/i;
const words = text => (squeeze(text).toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? []).filter(word => !/^(?:the|and|for|with|about|basics?|facts?|history|introduction|intro|beginners?|main|important)$/.test(word)).map(word => word.replace(/(?:es|s)$/, ""));
/** Is the article about the subject itself, and not only a place where its words stand? */
export function isAbout(topic, title) {
  const want = words(topic), there = words(title.replace(/\s*\(.*\)$/, "")); if (!want.length || !there.length) return false;
  return want.every(word => there.includes(word)) && there.length <= want.length + 1 || there.every(word => want.includes(word)) && there.length >= Math.ceil(want.length / 2);
}
export const topicUrl = topic => `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrlimit=3&prop=extracts%7Cpageprops&ppprop=disambiguation&exintro=1&explaintext=1&exlimit=3&redirects=1&format=json&formatversion=2&gsrsearch=${encodeURIComponent(topic)}`;
/** The best article of Wikipedia's answer: {title, text} or null. */
export function readTopic(raw, topic) {
  let pages; try { pages = JSON.parse(raw).query.pages; } catch { return null; }
  const found = (Array.isArray(pages) ? pages : []).filter(page => page && !page.pageprops && typeof page.title === "string" && typeof page.extract === "string" && page.extract.length >= ENOUGH && isAbout(topic, page.title));
  // Wikipedia's own order: "the civil war" is the American one there, and "Civil war" comes third.
  const best = found.sort((a, b) => (a.index ?? 9) - (b.index ?? 9))[0]; return best ? { title: best.title.slice(0, 120), text: best.extract } : null;
}
/** Cut at the end of a sentence, so no card is made from half of one. */
export const upTo = (text, room = ROOM) => { const all = String(text ?? "").replace(/\n{2,}/g, "\n").trim(); if (all.length <= room) return all; const cut = all.slice(0, room), end = cut.lastIndexOf(". "); return end > room / 2 ? cut.slice(0, end + 1) : cut; };

/** @param host {invoke(command, args), allowed(url): without asking, fetchText(url), wait?} */
export function createTopicSource(host) {
  async function here(topic) {
    if ((await host.invoke("encyclopedia_state"))?.ready !== true) return null;
    const hit = readHits(await host.invoke("encyclopedia_search", { question: topic })).find(one => isAbout(topic, one.title)), article = hit && readArticle(await host.invoke("encyclopedia_article", { id: hit.id }));
    return article && article.text.length >= ENOUGH ? { title: article.title, text: article.text } : null;
  }
  async function there(topic) { const url = topicUrl(topic); return host.allowed(url) ? readTopic(await host.fetchText(url), topic) : null; }
  /** {title, text} or null, and never longer than the owner would wait. */
  return async function find(topic, room = ROOM) {
    const subject = squeeze(topic).replace(/^(?:(?:the )?(?:basics?|fundamentals|history|main|important)(?: (?:facts )?(?:of|in|about))? |(?:an )?intro(?:duction)? to |(?:key |fun |some )?facts (?:about|on) )(?=.{3})/i, (all) => /history/i.test(all) ? all : ""); if (subject.length < 3 || subject.length > 80 || OWN.test(subject)) return null;
    let late; const limit = new Promise(done => { late = setTimeout(done, host.wait ?? WAIT, null); });
    const look = (async () => { for (const place of [here, there]) { const got = await place(subject).catch(() => null); if (got) return { title: got.title, text: upTo(got.text, room) }; } return null; })();
    try { return await Promise.race([look, limit]); } finally { clearTimeout(late); }
  };
}
