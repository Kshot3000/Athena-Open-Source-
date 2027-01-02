/**
 * TWO-SIDES-1: pros and cons, dos and don'ts, and what to watch out for. The list under such a heading has the mark
 * of its side (plus, minus, tick, cross, or a warning) where other lists have a star, and two sides that belong
 * together stand next to each other when there is room. Her words stay as they are and in their order.
 */
import { RegExp } from "./kept-pattern.mjs";
const of = words => new RegExp(`^(?:the |main |key |some |common |die |los |las |les |i |gli |os |as )*(?:${words})(?:(?: (?:of|to|for|when|if|in|with|about|von|de|del|di|du|da|do)\\b| \\().{0,40})?$`, "iu");
const SIDES = [
  ["plus", of("pros?|advantages?|benefits?|upsides?|strengths?|good points|the good|vorteile?|stärken|ventajas?|puntos a favor|avantages?|points forts|vantaggi|punti di forza|vantagens?|pontos fortes")],
  ["minus", of("cons?|contras?|contro|disadvantages?|drawbacks?|downsides?|weaknesses|limitations|bad points|the bad|nachteile?|schwächen|desventajas?|inconvenientes?|inconvénients?|points faibles|svantaggi|punti deboli|desvantagens?|pontos fracos")],
  ["tick", of("dos?|do's|do this|what to do|what helps|what works|green flags?|good signs?|das hilft|was hilft|qué hacer|à faire|cosa fare|o que fazer")],
  ["cross", of("don'?ts?|do nots?|don'?t do(?: this)?|what not to do|what to avoid|things to avoid|avoid|mistakes(?: to avoid)?|was du (?:lassen|vermeiden) solltest|vermeiden|qué evitar|evita|à éviter|cosa evitare|da evitare|o que evitar")],
  ["care", of("red flags?|warning signs?|risks?|dangers?|watch out(?: for)?|what to watch(?: out)? for|cautions?|warnsignale|risiken|señales de alerta|riesgos|signaux d'alerte|risques|segnali d'allarme|rischi|sinais de alerta|riscos")],
];
const plain = words => String(words ?? "").replace(/[’‘]/g, "'").replace(/^[^\p{L}]+/u, "").replace(/[\s:.]+$/u, "").trim();
/** Which side a heading names: "plus", "minus", "tick", "cross", "care" or "". */
export const sideOf = words => { const text = plain(words); return text && text.length <= 60 ? SIDES.find(([, form]) => form.test(text))?.[0] ?? "" : ""; };
// A heading of a card needs no colon: it stays in the words (reading aloud, copying) and is only out of sight.
const hush = head => { let last = head; while (last.lastChild) last = last.lastChild; const colon = last.nodeType === 3 && /\s*:\s*$/u.exec(last.data); if (!colon) return; const mark = head.ownerDocument.createElement("span"); mark.className = "money-mark"; mark.append(last.splitText(colon.index)); last.after(mark); };
const PAIRS = { plus: "minus", minus: "plus", tick: "cross", cross: "tick" };
const listAfter = head => { const list = head.nextElementSibling; return list?.matches?.("ul:not(.md-tasks,[data-things],[class])") ? list : null; };
/** @param node an answer of hers in her own words */
export function dressSides(node) {
  const found = [];
  for (const head of node.querySelectorAll(":scope>:is(h1,h2,h3,h4,h5,h6,p)")) {
    const words = head.textContent; if (words.length > 62 || head.tagName === "P" && !(/:\s*$/.test(words) || head.children.length === 1 && head.firstElementChild.tagName === "STRONG" && head.firstElementChild.textContent.length === words.length)) continue;
    const side = sideOf(words), list = side && listAfter(head); if (list) found.push({ side, head, list });
  }
  // The same, as points of one list: "Pros", and under it what they are.
  for (const list of node.querySelectorAll("li>ul:not(.md-tasks,[data-things],[class])")) { const words = [...list.parentElement.childNodes].filter(each => each !== list).map(each => each.textContent).join(""), side = sideOf(words); if (side) list.dataset.side = side; }
  for (const { side, head, list } of found) { const card = node.ownerDocument.createElement("div"); card.className = "side-card"; card.dataset.side = list.dataset.side = side; head.before(card); card.append(head, list); hush(head); }
  for (const { side, head } of found) { const card = head.parentElement, next = card.nextElementSibling; if (card.parentElement !== node || !next?.classList.contains("side-card") || PAIRS[side] !== next.dataset.side) continue; const both = node.ownerDocument.createElement("div"); both.className = "side-pair"; card.before(both); both.append(card, next); }
}
