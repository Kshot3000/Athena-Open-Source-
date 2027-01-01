// AGREEMENT-1: writes docs/USER_AGREEMENT.md, and with a path to the website's
// folder also its terms.html, from ui/agreement-text.mjs.
// Usage: node scripts/write-agreement.mjs [website folder]
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { DATED, SECTIONS, SHORT, TITLE } from "../ui/agreement-text.mjs";

export const markdown = () => [`# ${TITLE}`, DATED, "<!-- Made by apps/athena-aegis/scripts/write-agreement.mjs. Change apps/athena-aegis/ui/agreement-text.mjs, not this page. -->",
  "## In short", SHORT.map(text => `- ${text}`).join("\n"), "These four lines help you read. The whole agreement below is what counts.",
  ...SECTIONS.flatMap(({ title, text, strong }, at) => [`## ${at + 1}. ${title}`, ...text.map(words => strong ? `**${words}**` : words)])].join("\n\n") + "\n";

const safe = text => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"([^"]*)"/g, "“$1”").replace(/'/g, "’");
const linked = text => safe(text).replace(/[\w.]+@[\w.]+\w/g, mail => `<a href="mailto:${mail}">${mail}</a>`);
/** The website's own page around it is legal.html's, so the two always look the same. */
export function webPage(legal) {
  const body = [`<h1>${safe(TITLE)}</h1>`, `<p>${DATED}</p>`, "<h2>In short</h2>", "<ul>", ...SHORT.map(text => `<li>${safe(text)}</li>`), "</ul>", "<p>These four lines help you read. The whole agreement below is what counts.</p>",
    ...SECTIONS.flatMap(({ title, text, strong }, at) => [`<h2>${at + 1}. ${safe(title)}</h2>`, ...text.map(words => strong ? `<p><strong>${linked(words)}</strong></p>` : `<p>${linked(words)}</p>`)])].join("\n");
  return legal.replace(/<title>[^<]*<\/title>/, `<title>${safe(TITLE)}</title>`).replace(/<main class="page">[\s\S]*<\/main>/, () => `<main class="page">\n${body}\n</main>`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(new URL("../../../docs/USER_AGREEMENT.md", import.meta.url), markdown());
  const site = process.argv[2];
  if (site) writeFileSync(join(site, "terms.html"), webPage(readFileSync(join(site, "legal.html"), "utf8")));
}
