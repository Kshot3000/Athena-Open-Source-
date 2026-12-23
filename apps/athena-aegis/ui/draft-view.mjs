// WRITING-1: an answer while she writes it.
//
// Each piece of an answer changes only its last paragraph, so only that one is
// built again; finished paragraphs, formulas and tables stay as they are. New
// words come up softly out of the dark, and a small light stands where she
// writes. Nothing here waits: every word is in the page the moment it arrives.
import { parseMarkdown, renderBlocks } from "./markdown.mjs";

/** How long a new word takes to come up, in milliseconds. */
export const FADE = 420;
const FIXED = "code,pre,.md-math,.md-formula,button";

/** Wrap what stands from character `from` to `to` of a paragraph, except in code and formulas. */
function wrap(doc, node, from, to, age) {
  const walk = doc.createTreeWalker(node, 4 /* text */), found = [];
  for (let at = 0, text = walk.nextNode(); text && at < to; text = walk.nextNode()) {
    const start = at; at += text.length;
    if (at > from && !text.parentElement.closest(FIXED)) found.push([text, Math.max(0, from - start), Math.min(text.length, to - start)]);
  }
  for (const [text, start, end] of found) {
    if (end <= start) continue;
    const part = start ? text.splitText(start) : text;
    if (end - start < part.length) part.splitText(end - start);
    const span = doc.createElement("span");
    span.className = "fresh"; span.style.animationDelay = `${-Math.round(age)}ms`;
    part.replaceWith(span); span.append(part);
  }
}

/** Where the light stands: at the end of the last line, inside a list or a block of code too. */
function endOf(text) {
  let at = text.lastElementChild;
  if (!at) return text;
  if (at.matches(".md-code")) return at.querySelector("code") ?? text;
  while (/^(?:UL|OL|LI)$/.test(at.tagName) && at.lastElementChild && /^(?:UL|OL|LI|P)$/.test(at.lastElementChild.tagName)) at = at.lastElementChild;
  return /^(?:P|LI|H[1-6]|BLOCKQUOTE)$/.test(at.tagName) ? at : text;
}

/** One answer being written into `text`. show() takes all of it so far. */
export function createDraft(doc, text, now = () => performance.now()) {
  const light = doc.createElement("span");
  light.className = "stream-light"; light.setAttribute("aria-hidden", "true");
  // A screen reader waits for the finished answer instead of hearing every piece.
  text.setAttribute("aria-busy", "true");
  let blocks = [];
  return {
    text,
    show(source) {
      const time = now(), before = blocks;
      light.remove();
      blocks = parseMarkdown(source, { rich: true }).map((block, i) => {
        const key = JSON.stringify(block), old = before[i];
        if (old?.key === key) return old;
        const node = renderBlocks(doc, [block]).firstElementChild, long = node?.textContent.length ?? 0;
        // Which characters came when, as far back as they are still coming up.
        const came = (old?.came ?? []).filter(piece => time - piece.time < FADE && piece.from < long);
        const known = Math.min(old?.long ?? 0, long);
        if (long > known) came.push({ from: known, time });
        came.forEach((piece, k) => { if (node) wrap(doc, node, piece.from, came[k + 1]?.from ?? long, time - piece.time); });
        return { key, node, long, came };
      });
      const nodes = blocks.map(block => block.node).filter(Boolean), stay = new Set(nodes);
      for (const old of [...text.children]) if (!stay.has(old)) old.remove();
      nodes.forEach((node, at) => { if (text.children[at] !== node) text.insertBefore(node, text.children[at] ?? null); });
      endOf(text).append(light);
    },
  };
}
