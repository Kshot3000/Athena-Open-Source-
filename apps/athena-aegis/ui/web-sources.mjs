/**
 * WEB-SOURCES-1: where an answer from the web came from, and what she did on
 * the way to it, in words.
 *
 * Only what she was really given counts: the pages she opened, or the search
 * results she read. Their names were written by strangers, so they are shown as
 * plain text, and a link asks first, like every link (open-page.mjs).
 */
import { pageAddress } from "./open-page.mjs";
import { wholeCharacters } from "./chat-title.mjs";

export const SOURCE_LIMITS = Object.freeze({ most: 4, title: 110, url: 500 });
const KINDS = new Set(["read", "found"]);

export const siteName = url => pageAddress(url)?.hostname.replace(/^(?:www|m)\./, "") ?? "";
const flat = text => String(text ?? "").replace(/\s+/g, " ").trim();
/** Two addresses of one page: with and without www, the last slash, or what stands behind "#". */
const same = url => { const at = pageAddress(url); return at ? siteName(url) + at.pathname.replace(/\/$/, "") + at.search : ""; };

/** The name a page gives itself, or "". */
export function pageTitle(raw) {
  if (typeof document === "undefined") return "";
  const template = document.createElement("template");
  template.innerHTML = String(raw ?? "").slice(0, 200_000);
  return wholeCharacters(flat(template.content.querySelector("title")?.textContent).slice(0, SOURCE_LIMITS.title));
}

/** One source as it is kept: an https page, its name, and whether she opened it or read it as a search result. */
export function cleanSource(source) {
  const at = typeof source?.url === "string" && source.url.length <= SOURCE_LIMITS.url ? pageAddress(source.url) : null;
  if (!at || at.protocol !== "https:") return null;
  return { url: at.href, title: wholeCharacters(flat(source.title).slice(0, SOURCE_LIMITS.title)), kind: KINDS.has(source.kind) ? source.kind : "found" };
}

/**
 * The sources to show under an answer, at most four. Pages she opened come
 * first, then results the answer names. When it names none and she opened
 * nothing, the first results she read are shown, because that is all she had.
 */
export function webSources(given, answer = "", question = "") {
  const pages = new Map(), said = String(answer).toLowerCase();
  for (const raw of given ?? []) {
    const source = cleanSource(raw); if (!source) continue;
    // What stands behind "?" in an address she made up herself can hold the owner's words. Such a part is
    // kept only when the search gave the address, or the owner did.
    if (source.kind === "read" && !pages.has(same(source.url)) && !String(question).includes(raw.url)) source.url = source.url.replace(/[?#].*$/, "");
    const key = same(source.url), before = pages.get(key);
    // The result she opened keeps the name and the full address the search gave it.
    pages.set(key, before ? { ...before, title: before.title || source.title, kind: before.kind === "read" ? "read" : source.kind } : source);
  }
  const all = [...pages.values()], named = source => said.includes(siteName(source.url));
  const read = all.filter(source => source.kind === "read"), cited = all.filter(source => source.kind === "found" && named(source));
  const chosen = read.length || cited.length ? [...read, ...cited] : all;
  return chosen.slice(0, SOURCE_LIMITS.most);
}

const SEALS = ["blue", "gold", "dark"];
/** Under the answer: one button for each page. */
export function sourcesRow(document, sources, open) {
  const box = document.createElement("div"), head = document.createElement("span"), row = document.createElement("div");
  box.className = "web-sources"; head.className = "web-sources-head"; row.className = "web-sources-row";
  head.textContent = sources.some(source => source.kind === "read") ? "She read this on the web" : "From these search results";
  for (const source of sources) {
    const button = document.createElement("button"), site = document.createElement("strong"), title = document.createElement("span");
    button.type = "button"; button.className = "web-source"; button.translate = false;
    site.textContent = siteName(source.url); title.textContent = source.title;
    // SOURCE-SEAL-1: each site has its seal with its first letter. Nothing is asked of the site for it.
    const name = site.textContent; button.dataset.letter = (/[\p{L}\p{N}]/u.exec(name)?.[0] ?? "").toUpperCase(); button.dataset.seal = SEALS[[...name].reduce((sum, sign) => sum + sign.codePointAt(0), 0) % SEALS.length];
    button.append(site); if (source.title && source.title !== site.textContent) button.append(title);
    button.addEventListener("click", () => open(source.url)); row.append(button);
  }
  box.append(head, row);
  return box;
}

/** An answer with its sources at the end, for a document or a printed page. `heading` is "Sources" in the owner's language. */
export function withSources(text, sources, heading = "Sources") {
  if (!sources?.length) return text;
  // A page's own name must not turn into marks here.
  const plain = title => title.replace(/[\\`*_[\]<>#|~]/g, " ").replace(/\s+/g, " ").trim();
  return `${String(text).trimEnd()}\n\n## ${heading}\n\n${sources.map(source => `- ${plain(source.title) || siteName(source.url)}: ${source.url}`).join("\n")}`;
}

/**
 * What she did, for the line over an answer: the steps by name, each once and
 * at most two, and how many more there were. `went` is false for a step that
 * did not work, so the line never claims it did.
 */
export function stepWords(steps) {
  const names = [];
  for (const step of steps) if (!names.some(name => name.label === step.label && name.state === step.state)) names.push({ label: step.label, state: step.state, went: step.state === "done" });
  const shown = names.slice(0, names.length === 3 ? 3 : 2);
  return { shown, more: names.length - shown.length };
}
