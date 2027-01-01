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
/** How a work made from an article names where its facts are from. */
export const WIKI = "Wikipedia: ";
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

export const articleUrl = title => `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&redirects=1&format=json&formatversion=2&titles=${encodeURIComponent(title)}`;
/** A long article's answer is cut off after 24 kB, in the middle of its JSON: what came is read up to there. */
export function readWhole(raw) {
  const all = String(raw ?? ""), at = all.indexOf('"extract":"'); if (at < 0) return "";
  let body = all.slice(at + 11), end = /(?<!\\)(?:\\\\)*"/.exec(body); if (end) body = body.slice(0, end.index + end[0].length - 1);
  body = body.replace(/\\(?:u[0-9a-f]{0,3})?$/i, "");
  try { return JSON.parse(`"${body}"`); } catch { return ""; }
}
// Wikipedia's plain text breaks a formula into a dozen lines. Without them the words still read well.
const withoutFormulas = text => text.replace(/\n(?:[^\S\n]*\n|[ \t]+[^\n]*\n)*[^\n]*\{\\displaystyle[^\n]*(?:\n(?:[^\S\n]*(?=\n)|[ \t]+[^\n]*))*/g, "\n");
/** Mathematics is mostly formulas there, and she teaches that better from what she knows. */
const formulas = text => (text.match(/\{\\displaystyle/g) ?? []).length;
const ASIDE = /^(?:see also|references|notes|citations|sources|bibliography|further reading|external links|footnotes|gallery)$/i;
/** The article in its sections, as the passage picker wants them. */
export function sections(text) {
  const parts = [{ page: null, heading: "", text: "" }];
  for (const line of String(text).split("\n")) { const head = /^(={2,5}) *(.+?) *\1$/.exec(line.trim()); if (head) parts.push({ page: null, heading: head[2], text: "" }); else parts.at(-1).text += `${line}\n`; }
  return parts.filter(part => part.text.trim() && !ASIDE.test(part.heading));
}
const MADE = "(?:\\d+[- ]?(?:slides?|pages?|sections?)|(?:power ?point|slide)s?(?: (?:deck|presentation|show|slides?))?|slide ?decks?|deck|presentation|slideshow|report|essay|article|(?:study |how-?to |beginners?'? )?guide|handbook|fact ?sheet|white ?paper|one-?pager|document|word (?:doc|document|file)|lesson|talk|speech)";
const HIS = /\b(?:plan|proposal|invitation|newsletter|flyer|leaflet|brochure|story|poem|party|wedding|sales|pitch|agenda|minutes|policy|contract|resume|portfolio|persuasive|opinion|weekly|monthly|daily|quarter(?:ly)?|q[1-4]|annual|yearly|status|progress|incident|accident|expenses?|budget|revenue|results|marketing|strategy|company|client|customer|meeting|user|book|lab|eulogy|toast|best man|retirement|farewell|thank(?:s| you)|welcome|job|our|we|my (?!(?:\w+ )?(?:class|school|students?|kids?|teacher|homework)))\b/i;
// "Tides", typed on the page itself, is a subject too; "an apology to Sam" is not.
const BARE = /^(?!.*\b(?:to|for|from|letter|note|e-?mail|message|card|apology|list|recipe|menu|schedule|checklist|notes)\b)(?:[\p{L}'-]+ ?){1,4}$/iu;
/** Is a text wanted that tells about a subject? A business plan, an invitation or a story is the owner's own. */
export const isFactual = brief => (new RegExp(`\\b${MADE}\\b`, "i").test(brief) || BARE.test(squeeze(brief))) && !HIS.test(brief);
/** What a wish for a text is about: "make 4 slides about volcanoes for my class" is about volcanoes. "" when it names nothing an encyclopedia has. */
export function subjectOf(brief) {
  const said = squeeze(brief).replace(/[’]/g, "'").replace(/[.!?]+$/, ""), after = new RegExp(`\\b${MADE}\\b(?: (?:that|which) (?:explains?|covers?|is))? (?:about|on|of|to|covering|explaining|introducing) (.+)$`, "i").exec(said)?.[1], before = after ? "" : new RegExp(`^(?:(?:can|could|would|will) you |please |i (?:need|want) )*(?:make|create|build|write|draft|prepare|do|give|put together)?(?: me| us)? ?(?:an? |the |some )?(?:(?:short|quick|simple|brief|nice|good|little) )*(.+?) ${MADE}\\b`, "i").exec(said)?.[1];
  return squeeze(after ?? before ?? said).replace(/,? (?:for|to show|to give|in|with|using|that|so that|suitable|aimed|at) (?:(?:my|our|a|an|the|his|her|their) )?(?:\d+(?:st|nd|rd|th)? ?(?:grade\w*|year\w*(?: olds?)?)?|(?:\w+ )?(?:class|school|kids?|children|students?|teachers?|boss|team|homework|project|beginners?|work|college|university|presentation|assignment|slides?|pages?|words|minutes?|pictures?|simple|plain|easy)\b.*).*$/i, "").replace(/^(?:how|why) (?:do |does |are |is )?/i, "").replace(/ (?:works?|form|happens?|erupt)$/i, "").trim();
}

/** A lesson on a subject, not on a skill of the hands or the head: "volcanoes" and "how volcanoes erupt", not "how to tie a tie" or "to cook rice". */
export const isSubject = brief => !/^(?:how )?to\b|\b(?:math\w*|algebra|geometry|calculus|arithmetic|fractions?|equations?|percent\w*|multipl\w+|division|trigonometry|grammar|vocabulary|spelling|phrases|coding|programming|python|javascript|excel|word|powerpoint)\b/i.test(squeeze(brief)) && !OWN.test(brief);

const figures = text => [...plainly(text).matchAll(/(?<![\d.])\d+(?:\.\d+)?/g)].map(hit => hit[0]).filter(number => number.length > 1);
const plainly = text => String(text ?? "").replace(/(\d),(?=\d{3}(?!\d))/g, "$1");
/** Are there years or sizes in her words that the material does not have? */
export const guessed = (text, known) => { const there = new Set(figures(known)); return figures(text).some(number => !there.has(number)); };
const surely = (text, known) => guessed(text, known) ? text.split(/(?<=[.!?])\s+(?=[\p{Lu}"'(])/u).filter(sentence => !guessed(sentence, known)).join(" ") : text;
/** A slide, a section or the paragraphs of a step without the sentences whose figures nobody gave her. Null when nothing is left. */
export function withoutGuesses(got, known) {
  if (Array.isArray(got)) { const left = got.map(text => surely(text, known)).filter(Boolean); return left.length ? left : null; }
  const sure = { ...got }, points = list => list.filter(point => !guessed(point, known));
  if (got.points) sure.points = points(got.points);
  for (const side of ["left", "right"]) if (got[side]) sure[side] = { ...got[side], points: points(got[side].points) };
  if (got.rows) sure.rows = got.rows.filter((row, i) => !i || !guessed(row.join(" "), known));
  if (got.blocks) sure.blocks = got.blocks.map(block => block.rows ? { ...block, rows: block.rows.filter((row, i) => !i || !guessed(row.join(" "), known)) } : { ...block, text: surely(block.text, known) }).filter(block => block.rows ? block.rows.length > 1 : block.text);
  if (got.notes) sure.notes = surely(got.notes, known);
  return got.line && guessed(got.line, known) || sure.points && !sure.points.length || sure.left && !(sure.left.points.length && sure.right.points.length) || sure.rows && sure.rows.length < 2 || sure.blocks && !sure.blocks.length ? null : sure;
}

/** @param host {invoke(command, args), allowed(url): without asking, fetchText(url), wait?} */
export function createTopicSource(host) {
  async function here(topic) {
    if ((await host.invoke("encyclopedia_state"))?.ready !== true) return null;
    const hit = readHits(await host.invoke("encyclopedia_search", { question: topic })).find(one => isAbout(topic, one.title)), article = hit && readArticle(await host.invoke("encyclopedia_article", { id: hit.id }));
    return article && article.text.length >= ENOUGH ? { title: article.title, text: article.text, whole: article.text } : null;
  }
  async function there(topic) { const url = topicUrl(topic); return host.allowed(url) ? readTopic(await host.fetchText(url), topic) : null; }
  const within = async look => { let late; const limit = new Promise(done => { late = setTimeout(done, host.wait ?? WAIT, null); }); try { return await Promise.race([look().catch(() => null), limit]); } finally { clearTimeout(late); } };
  /**
   * For a text in several parts: {title, plan, pick(question)} or null. `plan` is how the article begins and the names
   * of its sections, `pick` the first lines and the passages that bear on one part. With `title`, the article a text was begun with is opened again.
   */
  async function whole(topic, { budget = 2600, title = "" } = {}) {
    const got = title ? { title } : await find(topic); if (!got) return null;
    const text = got.whole || await within(async () => { const url = articleUrl(got.title); return host.allowed(url) ? readWhole(await host.fetchText(url)) : ""; }) || got.text; if (!text) return null;
    if (formulas(text) > 12) return null;
    const doc = { parts: sections(withoutFormulas(text)), unread: [], partial: false }; if (!doc.parts.length) return null;
    const { pickPassages } = await import("./document-passages.mjs"), opening = upTo(doc.parts[0].text, 800);
    // From passages alone, a deck about volcanoes was planned around mud volcanoes and ice volcanoes.
    const names = doc.parts.map(part => part.heading).filter(Boolean).slice(0, 24);
    return { title: got.title, plan: `${upTo(doc.parts[0].text, 1800)}${names.length ? `\n\nThe article goes on about: ${names.join("; ")}.` : ""}`, pick: question => { const more = pickPassages(doc, question, { budget }).text; return more.includes(opening.slice(0, 200)) ? more : `${opening}\n\n${more}`; } };
  }
  /** {title, text} or null, and never longer than the owner would wait. */
  async function find(topic, room = ROOM) {
    const subject = squeeze(topic).replace(/^(?:(?:the )?(?:basics?|fundamentals|history|main|important)(?: (?:facts )?(?:of|in|about))? |(?:an )?intro(?:duction)? to |(?:key |fun |some )?facts (?:about|on) )(?=.{3})/i, (all) => /history/i.test(all) ? all : ""); if (subject.length < 3 || subject.length > 80 || OWN.test(subject)) return null;
    return within(async () => { for (const place of [here, there]) { const got = await place(subject).catch(() => null); if (got) return { title: got.title, text: upTo(got.text, room), ...(got.whole && { whole: got.whole }) }; } return null; });
  }
  return Object.freeze({ find, whole });
}
