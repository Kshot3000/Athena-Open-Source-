/**
 * PRINT-1: "print this". What she said, or a list, alone on a white page.
 * Windows' own print window opens, and nothing prints until the owner presses
 * Print there.
 */
let sheet = null, named = null;
export function dropSheet() { sheet?.remove(); sheet = null; if (named) { named.page.title = named.title; named = null; } }
/** `body` is a node made for the sheet; `print` is a stand-in for tests. */
export function printSheet(title, body, { page = document, print = () => globalThis.print() } = {}) {
  dropSheet();
  sheet = page.createElement("section"); sheet.id = "print-sheet"; sheet.hidden = true;
  // A recipe that starts with its own name needs no second one above it.
  if (title && !/^H[1-3]$/.test((body.querySelector?.("h1, h2, h3, h4, p, ul, ol, table, pre") ?? body).nodeName)) { const head = page.createElement("h1"); head.textContent = title; sheet.append(head); }
  // Buttons, pictures of buttons and ids belong to the screen.
  body.querySelectorAll?.("button, input, [aria-hidden=true]:not(.katex-html), script, audio, video").forEach(node => node.remove());
  body.querySelectorAll?.("[id]").forEach(node => node.removeAttribute("id"));
  sheet.append(body); page.body.append(sheet);
  // The print window writes the page's title at the top of the paper.
  if (title) { named = { page, title: page.title }; page.title = title; }
  globalThis.addEventListener?.("afterprint", dropSheet, { once: true });
  print();
}
/** Finished pages, each on a sheet of its own size (WRITER-1). Sizes are in inches. */
export function printPages(pages, { title = "", width, height }, { page = document, print = () => globalThis.print() } = {}) {
  dropSheet();
  sheet = page.createElement("section"); sheet.id = "print-sheet"; sheet.className = "print-pages docx-editor"; sheet.hidden = true;
  const size = page.createElement("style"); size.textContent = `@media print{@page{size:${width}in ${height}in;margin:0}}`;
  for (const one of pages) { one.removeAttribute("id"); one.querySelectorAll("[id]").forEach(node => node.removeAttribute("id")); }
  sheet.append(size, ...pages); page.body.append(sheet);
  if (title) { named = { page, title: page.title }; page.title = title; }
  globalThis.addEventListener?.("afterprint", dropSheet, { once: true });
  print();
}
/** A list with a box to tick in front of each thing. */
export function listNode(things, page = document) {
  const list = page.createElement("ul"); list.className = "print-list";
  for (const thing of things) { const row = page.createElement("li"); row.textContent = thing; list.append(row); }
  return list;
}
