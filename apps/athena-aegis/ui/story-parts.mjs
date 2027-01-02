/**
 * LONG-STORY-1: a long story is written part by part (see storyInParts in
 * write-it.mjs). What each part is asked for, and how the parts join, is only
 * needed once a story is being written, so it comes with her answers.
 */
import { ONLY_STORY, PART } from "./write-it.mjs";

const END_FROM = 550;
const wordsIn = text => String(text ?? "").trim().split(/\s+/).filter(Boolean).length;
/**
 * What she is asked for next, after `parts` parts that came to `written`: `{ note, last, peak }`. She
 * cannot count words, so the app does: parts follow until the length asked for is near, and the one
 * after that is the end. The caller stops after the part that was asked for as the last, and says
 * with `peaked` that the hardest moment was already asked for.
 */
export function nextPart(tale, written, parts, { peaked = false } = {}) {
  const have = wordsIn(written), left = tale.size - have;
  if (parts < 1 || !have) return null;
  // Measured on her 4B: asked for three paragraphs of about 250 words she writes 275 to 430, now and then
  // 800, and an end comes out half as long again as asked. So the end is asked for while that much is left.
  const last = left <= END_FROM || parts >= Math.ceil(tale.size / PART) + 2, share = have / tale.size;
  // Asked for "about 250 words" alone she wrote 729 and 817: she counts paragraphs far better than words. And
  // words of the note came back in the story ("The trouble was settled, and the story came to its end.", "a
  // quiet picture of two men"), so it names nothing that would read badly there.
  const size = last ? Math.max(150, Math.min(300, Math.round(left * 0.7 / 50) * 50)) : PART, some = `${size < 200 ? "two" : "three"} paragraphs of the story now, about ${size} words in all`, on = "Carry on right after the last sentence above, with the same people and places, tell nothing again that is already told, and look nothing up";
  if (last) return { last, peak: false, note: `Write the last ${some}. In them ${tale.sleepy ? "everything turns out well, and the story closes on a calm last sentence that makes sleepy" : `${peaked ? "" : "the hardest moment comes and passes, "}everything is resolved, and the story closes on a calm last sentence`}. ${on}. ${ONLY_STORY}. ${FOR_HER}.` };
  const peak = !tale.sleepy && share >= 0.52, turn = tale.sleepy ? share < 0.5 ? "a small new thing happens on the way" : "a friend or a good idea helps a little"
    : share < 0.3 ? "things get worse in a new way" : !peak ? "the first try to put it right fails, or something nobody expected happens" : "the hardest moment comes, and then a first sign of a way out";
  return { last, peak, note: `Write the next ${some}. In them ${turn}. ${on}. Stop in the middle of things, because the story goes on after them. ${ONLY_STORY}. ${FOR_HER}.` };
}
const FOR_HER = "This note is for you alone: none of its sentences belong in the story";
const utf8 = new TextEncoder(), MOST_BYTES = 11_000;
/** The story so far as she reads it. One message holds 12,000 bytes, so of a longer one she gets the opening and the newest part. */
export function storySoFar(story) {
  if (utf8.encode(story).length <= MOST_BYTES) return story;
  const pieces = story.split(/\n{2,}/), head = pieces.shift(), tail = [];
  for (let room = MOST_BYTES - 1500 - Math.min(1500, utf8.encode(head).length); pieces.length; ) { const size = utf8.encode(pieces.at(-1)).length + 2; if (size > room) break; room -= size; tail.unshift(pieces.pop()); }
  return [utf8.encode(head).length > 1500 ? `${head.slice(0, 700)} […]` : head, "[…]", ...(tail.length ? tail : [story.slice(-4000)])].join("\n\n");
}
/** Tokens and speed of all the parts as one answer's; how full her window is comes from the last one. */
function joinedStats(all) {
  const had = all.filter(stats => stats && stats.output_tokens > 0 && stats.tokens_per_second > 0), last = had.at(-1);
  if (!last) return all.at(-1);
  const tokens = had.reduce((sum, stats) => sum + stats.output_tokens, 0), seconds = had.reduce((sum, stats) => sum + stats.output_tokens / stats.tokens_per_second, 0);
  return { ...last, output_tokens: tokens, tokens_per_second: tokens / seconds };
}
/**
 * Has the rest of a long story written, after `first`, her answer to its beginning. `ask(messages, plain,
 * onPart)` is one turn of hers, with `plain` one without her tools, and it may call `onPart` with what
 * she has of that part so far; `messages` is what she was asked before. `onStory(text)` gets the story
 * as it stands, before each part and while she writes it. Gives one answer that holds the whole story,
 * or null when `ask` did.
 */
export async function tellInParts(tale, first, messages, ask, { onStory = () => {}, stopped = () => false } = {}) {
  let story = partText(first.content), cut = first.cut === true, peaked = false;
  const stats = [first.stats];
  for (let parts = 1; story && !cut; parts++) {
    const next = nextPart(tale, story, parts, { peaked });
    if (!next) break;
    if (stopped()) throw new Error("Generation cancelled");
    onStory(`${story}\n\n`);
    const asked = [...messages, { role: "assistant", content: storySoFar(story) }, { role: "user", content: next.note }];
    const before = story, told = toldSoFar(story), fresh = (raw, done) => freshPart(partText(raw, next.last), told, done), show = raw => onStory(`${before}\n\n${fresh(raw, false)}`);
    let part;
    // A part that fails does not take the parts before it along: they stay, and "Go on" carries on.
    try {
      part = await ask(asked, false, show);
      // On her 4B one part was a search of Wikipedia for the pirates instead of the story. Such a part is asked for again, without tools.
      if (part?.tool_call) { if (stopped()) throw new Error("Generation cancelled"); onStory(`${story}\n\n`); part = await ask(asked, true, show); }
    } catch (error) { if (stopped()) throw error; part = { content: "" }; }
    if (!part) return null;
    const text = part.tool_call ? "" : fresh(part.content, true);
    if (text) { story += `\n\n${text}`; stats.push(part.stats); peaked ||= next.peak; }
    cut = !text || part.cut === true;
    if (next.last) break;
  }
  return { ...first, content: story || first.content, stats: joinedStats(stats), ...(cut ? { cut: true } : {}) };
}
// One part of the first six stories began by telling the part before it again, word for word, and only then
// went on: 14 sentences twice in a story of 2,087 words. In the stories she wrote, a new sentence shares under
// six in ten of its runs of three words with what is told, and one told again more than eight in ten.
const wordsOf = text => String(text).toLowerCase().replace(/[^\p{L}\p{N}' ]+/gu, " ").split(/\s+/).filter(Boolean), threes = words => words.slice(2).map((_, i) => `${words[i]} ${words[i + 1]} ${words[i + 2]}`);
const SENTENCES = /(?<=[.!?]["”’)]?)\s+/, asWhole = sentence => `=${wordsOf(sentence).join(" ")}`;
/** What the story has told: its runs of three words, and each sentence as a whole. */
export const toldSoFar = story => new Set([...threes(wordsOf(story)), ...String(story).split(/\n+/).flatMap(line => line.split(SENTENCES)).map(asWhole)]);
/**
 * A part without the sentences the story already has. A long sentence goes when most of it is told;
 * a short one only beside such a sentence, so a refrain stays. While she writes (`done` false), the
 * sentence she is in is left out until it has four whole words and most of its runs of three are
 * new, so that a sentence told again does not show up and go away.
 */
export function freshPart(text, told, done = true) {
  const paragraphs = String(text ?? "").split(/\n{2,}/).map((paragraph, at, all) => {
    const sentences = paragraph.split(SENTENCES).filter(Boolean), open = !done && at === all.length - 1 && !/[.!?]["”’)]?\s*$/.test(paragraph) ? sentences.pop() ?? "" : "";
    return { paragraph, sentences, open };
  });
  // Her newest word may be half there, and half a word is always new. Once it was new enough to show, it stays.
  let known = 0;
  const open = paragraphs.at(-1).open, shown = !!open && threes(wordsOf(open).slice(0, -1)).some((run, i) => { known += told.has(run); return i >= 1 && known < (i + 1) / 2; });
  // 2: told again. 1: a short one the story has, word for word.
  const marks = paragraphs.flatMap(each => each.sentences).map(sentence => { const words = wordsOf(sentence), runs = threes(words); return words.length > 8 ? runs.filter(run => told.has(run)).length >= runs.length * 0.7 ? 2 : 0 : words.length >= 3 && told.has(asWhole(sentence)) ? 1 : 0; });
  const gone = marks.map(mark => mark === 2);
  for (let i = 1; i < marks.length; i++) if (marks[i] === 1 && gone[i - 1]) gone[i] = true;
  for (let i = marks.length - 2; i >= 0; i--) if (marks[i] === 1 && gone[i + 1]) gone[i] = true;
  // What comes after the short ones at the end is not known yet, so they wait for it.
  if (!done && !shown) for (let i = marks.length - 1; i >= 0 && marks[i] === 1; i--) gone[i] = true;
  let at = 0;
  return paragraphs.map(each => {
    const kept = each.sentences.filter(() => !gone[at++]), tail = each.open && shown;
    if (kept.length === each.sentences.length) return tail || !each.open ? done ? each.paragraph : each.paragraph.trimEnd() : each.paragraph.slice(0, each.paragraph.length - each.open.length).trimEnd();
    return [...kept, ...(tail ? [each.open] : [])].join(" ");
  }).filter(paragraph => paragraph.trim()).join("\n\n");
}
/** One part as it joins the story: a heading or a line about the part that she put in front goes, and so does "The End" before the end. */
export function partText(text, last = false) {
  let part = String(text ?? "").trim().replace(HEADING, "");
  if (!last) part = part.replace(/\n+[*_ ]*(?:the end|to be continued)[.!…]*[*_ ]*$/i, "");
  return part.replace(/\n+[*_ ]*the end[.!]*[*_ ]*$/i, "").replace(/(?<=[.!?]["”]?)\s+[^.!?\n]*\bthe story (?:came|comes|had come|has come) to (?:its|an) end[^.!?\n]*[.!?]$/i, "").trim();
}
const HEADING = /^(?:(?:#{1,4} *|[*_]{1,3})?(?:(?:part|chapter) (?:\d+|[ivx]+|one|two|three|four|five|six|seven|eight|nine|ten)\b[^\n]{0,60}|(?:the )?(?:beginning|next part|last part|final part|end(?:ing)?)[:.]?)[*_]{0,3}[ \t]*\n+|(?:here(?: is|'s)|sure|certainly|okay|of course)\b[^\n]{0,80}:[ \t]*\n+|-{3,}[ \t]*\n+)+/i;
