// OFFLINE-CARD-1: nothing came from the internet. A plug out of its socket says
// so before the words are read. Her words are not touched, and what went wrong
// for another reason stays a sentence.
const FORM = /^((?:(?:I'm sorry, |Sorry, )?I can't reach the internet right now|There is no internet right now|I could not reach the internet)[^.]{0,80}\.)( )?(.*)$/su, ASKED = /^(I couldn't get that\.)( )(.*\b(?:internet|connection|did not answer|not answering|could not be reached)\b.*)$/su;
/** Her sentence as { first, gap, rest }, or null. */
export function readOffline(text) { const found = text.length < 300 && !text.includes("\n") && (FORM.exec(text) ?? ASKED.exec(text)); return found ? { first: found[1], gap: found[2] ?? "", rest: found[3] } : null; }
/** @returns {boolean} whether it is a card now */
export function dressOffline(node, { say = text => text } = {}) {
  const first = node.children?.[0]; if (first?.tagName !== "P" || node.children.length > 1 || first.children.length) return false;
  const text = first.textContent, read = say(text) === text ? readOffline(text) : null; if (!read) return false;
  const make = (name, words = "") => { const made = node.ownerDocument.createElement("span"); made.className = name; made.textContent = words; return made; };
  const wire = make("offline-wire"), words = make("offline-words"); wire.setAttribute("aria-hidden", "true"); wire.append(make("offline-plug"), make("offline-socket"));
  words.append(make("offline-first", read.first), ...(read.gap ? [make("money-mark", read.gap)] : []), ...(read.rest ? [make("offline-rest", read.rest)] : [])); first.classList.add("offline-card"); first.replaceChildren(wire, words); return true;
}
