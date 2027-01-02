// DONE-CARD-1: what was asked for is done: it is on the list, in her notes, in
// the family tree. The short line that says so stands on a quiet card with the
// picture of each thing it is about and a small golden tick, so one look is enough.
// The words are not touched at all. A card like this comes many times a day, so
// it is smaller and calmer than one with a figure.
const NAMES = /\s*(?:, and |, | and )\s*/u, MOST = 5;
const QUOTED = /“([^”]{2,200})”/u;
const FORMS = {
  list: [[/^I started a list called .{1,60}? and put (.{2,160}?) on (it)\./u, true], [/^(?:[^.!?]{0,60}[.!] )?I put (.{2,160}?) on (?:your|the) (.{2,40}? list|.{2,40}?)[.,]/u, true], [/^I took (.{2,160}?) off (?:your|the) (.{2,40}? list|.{2,40}?)[.,]/u, false]],
  memory: [[/^I will remember that: /u, true], [/^(?:The|Your) note says: /u, false]],
  family: [[/^(.{2,60}?) (?:is|are) in your family tree now/u, true]],
};
/**
 * Her line as { things: the words each picture is for, done, shopping }, or null.
 * @param {string} text her first paragraph  @param {string} source "list", "memory" or "family"
 */
export function readDone(text, source) {
  if (!Object.hasOwn(FORMS, source ?? "") || text.length > 320) return null;
  for (const [form, done] of FORMS[source]) {
    const found = form.exec(text); if (!found) continue;
    if (source === "memory") { const words = QUOTED.exec(text)?.[1]; return words ? { things: [words], done, shopping: false } : null; }
    return { things: source === "list" ? found[1].split(NAMES).filter(Boolean) : [found[1]], done, shopping: source === "list" && /\bshopping list\b/u.test(found[2]) };
  }
  return null;
}
/**
 * @param {Element} node her answer as it was drawn  @param {string} source
 * @param {{ shop: (words: string) => string, todo: (words: string) => string, told: (words: string) => string }} by the pictures
 * @returns {boolean} whether it is a card now
 */
export function dressDone(node, source, { shop, todo, told }) {
  const first = node.children?.[0], read = first?.tagName === "P" ? readDone(first.textContent, source) : null; if (!read) return false;
  const of = source === "memory" ? told : source === "family" ? () => "./assets/signs/family.webp" : read.shopping ? shop : todo;
  const found = [...new Set(read.things.map(of).filter(Boolean))].slice(0, MOST), document = node.ownerDocument, row = document.createElement("span");
  if (!found.length) found.push("./assets/signs/lists.webp");
  row.className = "done-things"; row.setAttribute("aria-hidden", "true"); if (read.done) row.dataset.done = "true";
  row.append(...found.map(thing => { const each = document.createElement("span"); each.style.setProperty("--thing", `url("${thing}")`); return each; }));
  const words = document.createElement("span"); words.className = "done-words"; words.append(...first.childNodes); first.replaceChildren(row, words); first.classList.add("done-card"); return true;
}
