/**
 * BOXES-1: a list that is a list, and boxes when boxes were asked for.
 *
 * "Packing list for Rome with tick boxes" came twice as one lump from her small
 * model: "-Medicine: insulin -Clothing: layers", with no space after the dash
 * and everything in one paragraph. She is told how to write it, and what still
 * comes as a lump is opened here. No word is changed, only where lines begin.
 */
const BOXES = /\b(?:(?:tick|check)[- ]?(?:box(?:es)?|list)|(?:to|can|i can) (?:tick|check|cross)(?: \w+){0,2} off|(?:with|as|in) boxes|box(?:es)? to (?:tick|check))\b/i;
const ABOUT_ONE = /\b(?:what(?:'s| is| are)|how (?:do|does|can|to)|why|unchecked|excel|word|html|css|react|code|form)\b/i;
/** "With tick boxes", "a checklist for the move". */
export const wantsBoxes = question => { const said = String(question ?? ""); return said.length <= 400 && BOXES.test(said) && !ABOUT_ONE.test(said); };
const HINT = "\n\n(Write it as a list to tick off. Every single thing gets a line of its own that begins with \"- [ ] \", under short headings. No other text except one short line before it.)";
export function withBoxHint(messages, question) {
  const last = messages.at(-1);
  return last?.role === "user" && wantsBoxes(question) ? [...messages.slice(0, -1), { ...last, content: last.content + HINT }] : messages;
}

/** One line that holds three things or more, each with a dash before it, as lines of their own. */
function opened(line) {
  const [, lead, rest] = /^(\s*(?:[^\n]{0,160}?:\s+)?)((?:[-•*]\s?)(?=[\p{Lu}\d*[]).*)$/u.exec(line) ?? []; if (!rest) return line;
  const things = rest.replace(/^[-•*]\s?/, "").split(/\s+[-•*]\s?(?=\*\*\p{Lu}|\p{Lu}|\[[ xX]\] )/u); if (things.length < 3) return line;
  return `${lead.trim() ? `${lead.trimEnd()}\n\n` : ""}${things.map(thing => `- ${thing.trim()}`).join("\n")}`;
}
/** Her answer with every list opened up. With `boxes`, each thing in it gets one. */
export function openLists(answer, { boxes = false } = {}) {
  const text = String(answer ?? ""); if (!/(?:^|\s)[-•*](?=\S)|\s[-•*] /m.test(text)) return text;
  let code = false;
  const lines = text.split("\n").flatMap(line => { if (/^\s*(?:```|~~~)/.test(line)) code = !code; return code ? [{ line, code }] : opened(line).split("\n").map(line => ({ line })); });
  // "-Milk" on a line of its own, more than once, is a list as well.
  const bare = lines.filter(({ line, code }) => !code && /^\s*[-•](?=\p{Lu})/u.test(line)).length > 1;
  return lines.map(({ line, code }) => {
    if (code) return line;
    const item = bare ? line.replace(/^(\s*)[-•](?=\p{Lu})/u, "$1- ") : line;
    return boxes ? item.replace(/^(\s*[-*+•]\s+)(?!\[[ xX]\]\s|\*\*[^*]+\*\*:?\s*$)(?=\S)/, "$1[ ] ") : item;
  }).join("\n");
}
