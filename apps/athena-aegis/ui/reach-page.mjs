/**
 * OFFLINE-3: the page that stands in Right now, Sports and Markets while nothing comes from the internet.
 * One picture, one title, why, and three things that need no connection.
 */
import { WITHOUT, reachWords } from "./now-reach.mjs";
import { startPage } from "./start-page.mjs";

/**
 * @param gap what reachOf found
 * @param go opens another tool by the id of its button; the page that calls closes itself there
 * @param title for a page with reasons of its own, such as a name that is on no stock market: that is nothing other tools could help with
 */
export function reachPage(document, gap, go, title = "") {
  const page = reachWords(gap), own = gap.kind === "same" && title, more = [];
  if (gap.kind === "stay") {
    const row = document.createElement("div"), open = document.createElement("button"); row.className = "pulse-actions"; open.type = "button"; open.className = "now-gold"; open.textContent = "Open Privacy";
    open.addEventListener("click", () => go("nav-privacy")); row.append(open); more.push(row);
  }
  return startPage(document, { picture: page.picture, title: own || page.title, words: page.words, ask: false, more, ideas: own ? [] : WITHOUT.map(({ id, ...idea }) => ({ ...idea, act: () => go(id) })) });
}
/** With nothing to read out, looking again is the one thing to do: it turns gold, and the button that reads aloud goes. */
export function frameReach(root, { brief, refresh }, gap) {
  if (gap) root.dataset.gap = gap.kind; else delete root.dataset.gap;
  brief.hidden = Boolean(gap); refresh.classList.toggle("now-gold", Boolean(gap) && gap.kind !== "stay");
}
