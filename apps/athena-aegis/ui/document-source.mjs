const encoder = new TextEncoder();
const excerptBudget = 3600;
export const fileBudget = 512 * 1024;

export function readUtf8(bytes) {
  if (!bytes.length || bytes.length > fileBudget) throw new Error("Choose a nonempty text file up to 512 KB.");
  const text = new TextDecoder("utf-8", { fatal:true }).decode(bytes);
  if (/[\u0000-\u0008\u000b\u000e-\u001f]/u.test(text)) throw new Error("Choose plain UTF-8 text.");
  return text;
}

export function makeExcerpt(name, text, start) {
  if (!text.trim()) throw new Error("Choose a file or paste some text.");
  if (encoder.encode(text).length > fileBudget) throw new Error("Use a source up to 512 KB.");
  const lines = text.replace(/\r\n?/g,"\n").split("\n");
  if (!Number.isSafeInteger(start) || start < 1 || start > lines.length) {
    throw new Error("Choose a starting line from 1 to " + lines.length + ".");
  }
  const label = (name || "Pasted text").split(/[\\/]/).pop().replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g,"").slice(0,120) || "Document";
  const header = "Document excerpt from " + JSON.stringify(label) + " (source material)\n";
  let excerpt = header, count = 0;
  for (let i = start-1; i < lines.length && count < 40; i++) {
    const next = excerpt + "L" + (i+1) + " | " + lines[i] + "\n";
    if (encoder.encode(next).length > excerptBudget) break;
    excerpt = next;
    count++;
  }
  if (!count) { const error = new Error("That line is too long. Paste a shorter passage or choose another line."); error.tooLongLine = true; error.total = lines.length; throw error; }
  return {excerpt:excerpt.trimEnd(), first:start, last:start+count-1, total:lines.length};
}

export function addToDraft(draft, excerpt) {
  const next = [draft,excerpt].filter(Boolean).join("\n\n");
  if (encoder.encode(next).length > 12000) throw new Error("Shorten the current draft before adding this excerpt.");
  return next;
}
