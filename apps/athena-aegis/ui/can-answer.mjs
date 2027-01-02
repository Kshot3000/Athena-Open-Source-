// CAN-CARD-1: "what can you do?" is what most people ask first. Each thing she
// names is a card with the picture of its tool, and pressing it says the
// example, so nobody has to type it. The words stay hers, letter for letter.
import { signOfLine } from "./what-can-you-do.mjs";

const OPENS = /^(?:Quite a lot, and it stays on this device|Lots of things! You can say:|You can also say:|Bastante, y se queda en|Pas mal de choses, et tout reste|Eine ganze Menge, und es bleibt|Parecchio, e resta su|Bastante coisa, e fica)/u;
/** The same seven things in the other languages, in their order (CAN in answer-abroad.mjs). */
export const ABROAD = Object.freeze(["write", "reminders", "lists", "now", "graphs", "calendar", "chess"]);
/** One line as [what, the words between, the examples with what stands between them], or null. */
export function readCan(what, rest) {
  const says = [...rest.matchAll(/([^“„«]*)([“„«][^”“»]+[”“»])/gu)].map(([, before, say]) => ({ before, say })), used = says.map(({ before, say }) => before + say).join("");
  return what && says.length && used === rest ? { what, says } : null;
}
/** What an example asks, without its quotation marks. */
export const askOf = say => say.replace(/^[“„«][\s\u00a0]*|[\s\u00a0]*[”“»]$/gu, "");

/** @param {Element} node her answer as it was drawn  @param {{ ask?: (words: string) => void }} @returns {boolean} whether it is cards now */
export function dressCan(node, { ask = null } = {}) {
  const [intro, list] = node.children ?? [], document = node.ownerDocument; if (!OPENS.test(intro?.textContent ?? "") || list?.tagName !== "UL") return false;
  const english = /^(?:Quite|Lots|You can)/.test(intro.textContent), rows = [...list.children].map((item, nr) => { const strong = item.firstElementChild; if (strong?.tagName !== "STRONG" || strong.nextElementSibling) return null; const read = readCan(strong.textContent, item.textContent.slice(strong.textContent.length)), sign = english ? signOfLine(strong.textContent.replace(/:$/, "")) : ABROAD[nr]; return read && sign ? { item, read, sign } : null; });
  if (!rows.length || rows.includes(null)) return false;
  const make = (tag, name, words) => { const made = document.createElement(tag); made.className = name; made.textContent = words; return made; };
  for (const { item, read: { what, says }, sign } of rows) {
    const end = /[\s\u00a0]?:$/u.exec(what)?.[0] ?? "";
    item.replaceChildren(make("span", "can-what", what.slice(0, what.length - end.length)), ...(end ? [make("span", "money-mark", end)] : []), ...says.flatMap(({ before, say }) => {
      const button = make("button", "can-say", say); button.type = "button"; button.addEventListener("click", () => ask?.(askOf(say))); return [...(before ? [make("span", "money-mark", before)] : []), button];
    }));
    item.classList.add("can-row"); item.toggleAttribute("data-one", says.length === 1); item.style.setProperty("--thing", `url("./assets/signs/${sign}.webp")`);
  }
  list.classList.add("can-list"); return true;
}
