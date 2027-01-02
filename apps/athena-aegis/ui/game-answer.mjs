// SKY-CARD-1: teams drawn by chance stand side by side, an order by chance is
// a list with numbers, and the score of a game is a small table with the best
// at its top. She says the same words as before, letter for letter; what fits
// no form stays a sentence.
import { RegExp } from "./kept-pattern.mjs";
const part = (kind, text) => ({ kind, text }), names = text => text.split(/(, | and )/);

/** "Team 1: Dana, Finn and Ben. Team 2: ..." as [{ head, join, names, stop }], or null. */
export function readTeams(text) {
  const sides = text.split(/ (?=Team \d+: )/); if (sides.length < 2) return null;
  const read = sides.map((side, at) => { const found = /^(Team (\d+))(: )(.+)(\.)$/su.exec(side); return found && Number(found[2]) === at + 1 ? { head: found[1], join: found[3], names: names(found[4]), stop: found[5] } : null; });
  return read.includes(null) ? null : read;
}
/** "In random order: Dana, Ben and Anna." */
export function readOrder(text) { const found = /^(In random order)(: )(.+)(\.)$/su.exec(text); return found && { head: found[1], join: found[2], names: names(found[3]), stop: found[4] }; }

const SUM = "-?\\d[\\d,]*", TABLE = new RegExp(`^(.*?)(The score: )((?:.+? ${SUM}, )+.+? ${SUM})(\\.)(.*)$`, "su"), ONE = new RegExp(`^(The score of [^:.]+|Your score)(: )(${SUM})(\\.)(.*)$`, "su"), NOW = new RegExp(`^((?:You have|.{1,40} has) )(${SUM} now)( and leads?\\.|\\. ?)(.*)$`, "su");
/**
 * What she says about the score: { before, head, rows, stop, after } for all of them, { parts } for one, or null.
 * A row is { place, name, sum }; who has as much as the one before has the same place.
 */
export function readScore(text) {
  const all = TABLE.exec(text);
  if (all) {
    const rows = all[3].split(", ").map(each => { const cut = each.lastIndexOf(" "); return { name: each.slice(0, cut), sum: each.slice(cut + 1) }; }); if (rows.some(({ name, sum }) => !name || !new RegExp(`^${SUM}$`).test(sum))) return null;
    rows.forEach((row, at) => { row.place = at && rows[at - 1].sum === row.sum ? rows[at - 1].place : at + 1; });
    return { before: all[1], head: all[2], rows, stop: all[4], after: all[5] };
  }
  const single = ONE.exec(text); if (single) return { parts: [part("lead", single[1]), part("mark", single[2]), part("most", single[3]), part("mark", single[4]), part("rest", single[5])] };
  const now = NOW.exec(text); if (!now) return null; const leads = / and leads?\./.exec(now[3])?.[0];
  return { parts: [part("lead", now[1]), part("most", now[2]), ...(leads ? [part("rest", leads + now[4])] : [part("mark", now[3]), part("rest", now[4])])] };
}

/**
 * @param {Element} node her answer as it was drawn
 * @param {string} source "chance" or "scores"
 * @param {{ say?: (text: string) => string, face?: (name: string) => { thing: string, tone: string } | null }} by the owner's language: a sentence it has words for is left to it; and the toy a player has on the page
 * @returns {boolean} whether it looks different now
 */
export function dressGame(node, source, { say = text => text, face = () => null } = {}) {
  const document = node.ownerDocument, [first, more] = node.children ?? []; if (!first || more || first.tagName !== "P" || first.children.length) return false;
  const text = first.textContent; if (text.length > 900 || say(text) !== text) return false;
  const make = (name, text = "", kids = []) => { const made = document.createElement("span"); if (name) made.className = name; if (kids.length) made.append(...kids); else made.textContent = text; made.translate = false; return made; }, mark = text => make("money-mark", text);
  const spoken = text => { const gap = /^\s*/.exec(text)[0], words = text.slice(gap.length).trimEnd(), end = text.slice(gap.length + words.length); return [gap && mark(gap), words && make("game-said", words), end && mark(end)].filter(Boolean); };
  const people = list => list.flatMap((name, at) => at % 2 ? [] : [make("game-name", "", [make("", name), ...(list[at + 1] ? [mark(list[at + 1])] : [])])]);
  if (source === "chance") {
    const teams = readTeams(text), order = teams ? null : readOrder(text); if (!teams && !order) return false;
    first.classList.add(teams ? "game-teams" : "game-order");
    if (teams) first.replaceChildren(...teams.flatMap((team, at) => [...(at ? [mark(" ")] : []), make("game-team", "", [make("game-head", team.head), mark(team.join), ...people(team.names), mark(team.stop)])]));
    else first.replaceChildren(make("game-head", order.head), mark(order.join), ...people(order.names), mark(order.stop));
    return true;
  }
  const read = readScore(text); if (!read) return false;
  if (read.parts) {
    first.classList.add("figure-card"); const toy = face(/^(.+) has $|^The score of (.+)$/su.exec(read.parts[0].text)?.slice(1).find(Boolean) ?? ""); first.style.setProperty("--thing", `url("${toy?.thing ?? "./assets/start/scores.webp"}")`);
    first.replaceChildren(...read.parts.filter(({ text }) => text).flatMap(({ kind, text }) => { const gap = kind === "rest" ? /^\s*/.exec(text)[0] : ""; return [...(gap ? [mark(gap)] : []), make(kind === "mark" ? "money-mark" : `figure-${kind}`, text.slice(gap.length))]; }));
    first.toggleAttribute("data-beside", read.parts.some(({ kind, text }) => kind === "rest" && text && text.length < 13)); return true;
  }
  first.classList.add("game-score");
  first.replaceChildren(...spoken(read.before), mark(read.head), ...read.rows.flatMap(({ name, sum, place }, at) => { const row = make("game-row", "", [make("game-name", name), mark(" "), make("game-sum", sum)]); row.dataset.place = place; const toy = face(name); if (toy) { row.dataset.face = "true"; row.style.setProperty("--thing", `url("${toy.thing}")`); row.style.setProperty("--tone", toy.tone); } return at ? [mark(", "), row] : [row]; }), mark(read.stop), ...spoken(read.after));
  return true;
}
