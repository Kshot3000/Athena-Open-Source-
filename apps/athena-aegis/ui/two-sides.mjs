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

// KEY-LINE-1: the sentence an answer comes down to ("In short: …") and a tip or a caution beside it.
const KEYS = [
  ["short", new RegExp("^(?:in (?:short|a nutshell|summary|brief)|(?:the )?short (?:version|answer)|(?:the )?bottom line|(?:the |my |one )?(?:key |main )?(?:takeaway|point)|tl;?dr|to sum up|(?:the )?(?:final )?(?:answer|result|solution)|ergebnis|lösung|antwort|resultado|respuesta|réponse|résultat|risposta|risultato|resposta|summary|kurz gesagt|fazit|en resumen|en resumidas cuentas|en bref|en résumé|in breve|in sintesi|em resumo|resumindo) ?:", "iu")],
  ["tip", new RegExp("^(?:(?:a |one |quick |pro |bonus |extra |helpful |small )*tip|good to know|tipp|gut zu wissen|consejo|astuce|conseil|bon à savoir|consiglio|suggerimento|buono a sapersi|dica) ?:", "iu")],
  ["care", new RegExp("^(?:important(?: note)?|careful|caution|warning|watch out|safety(?: note| first)?|wichtig|achtung|vorsicht|importante|cuidado|attention|attenzione|atenção) ?:", "iu")],
];
/** What a paragraph is that begins with such words: "short", "tip", "care" or "". */
export const keyOf = words => { const text = String(words ?? "").trim(); return text.length <= 420 ? KEYS.find(([, form]) => form.test(text) && !/:\s*$/u.test(text))?.[0] ?? "" : ""; };

const nameOf = (words, longest) => { const text = words.trim(); return text.length > 1 && text.length <= longest && !/[.!?]$/u.test(text) && !keyOf(`${text.replace(/:$/u, "")}: x`); };
/** The parts of an answer that have a name of their own: a bold line over its words, or a heading and what follows it. */
function namedParts(node) {
  const parts = []; let open = null;
  for (const each of node.children) {
    if (each.matches("h1,h2,h3,h4,h5,h6,p.md-label")) { parts.push(open = { head: each, body: [] }); continue; }
    const first = each.tagName === "P" && each.firstChild, after = first?.nodeName === "STRONG" && first.nextSibling;
    if (after && (after.nodeName === "BR" || after.nodeType === 3 && /^\s*\n/u.test(after.data))) { parts.push({ line: each, head: first, body: [each] }); open = null; }
    else if (open && each.matches("p,ul") && !keyOf(each.textContent)) open.body.push(each); else open = null;
  }
  return parts;
}
/** PAIR-CARDS-1: an answer that sets exactly two things beside each other has them on two cards. Every word stays, in its order. */
export function dressPair(node) {
  const parts = namedParts(node); if (parts.length !== 2 || node.querySelector(":scope>:is(ol,table,.side-pair,.side-card)")) return;
  const [a, b] = parts, last = a.line ?? a.body.at(-1), size = part => part.body.reduce((sum, each) => sum + each.textContent.length, 0);
  // Words after a heading may belong to the whole answer, so the second one takes only what the first one has.
  if (!b.line) b.body.length = Math.min(b.body.length, a.body.length || 1);
  if (!a.line !== !b.line || !last || last.nextElementSibling !== (b.line ?? b.head) || parts.some(part => !part.body.length || part.body.length > 2 || !nameOf(part.head.textContent, 34) || size(part) > 420) || a.body.map(each => each.tagName).join() !== b.body.map(each => each.tagName).join()) return;
  const document = node.ownerDocument, both = document.createElement("div"); both.className = "side-pair"; (a.line ?? a.head).before(both);
  for (const [at, part] of parts.entries()) {
    const card = document.createElement("div"); card.className = "side-card"; card.dataset.side = at ? "second" : "first"; both.append(card);
    if (part.line) { const head = document.createElement("p"); head.append(part.head); hush(head); const gap = part.line.firstChild; if (gap.nodeType === 3) gap.splitText(/^\s*/u.exec(gap.data)[0].length); head.append(gap); card.append(head, part.line); } else { card.append(part.head, ...part.body); hush(part.head); }
  }
}
export function dressKeys(node) { for (const line of node.querySelectorAll(":scope>p")) { const key = keyOf(line.textContent); if (key) { line.classList.add("key-line"); line.dataset.key = key; } }
  // The one thing that was asked for, in quotes and bold on a line of its own: how a greeting goes in Spanish, a name, a slogan.
  const alone = [...node.querySelectorAll(":scope>p")].filter(line => line.childElementCount === 1 && line.firstElementChild.tagName === "STRONG" && /^["“„«][^"“”„«»]{2,140}["”“»][.!?]?$/u.test(line.textContent.trim()) && line.firstElementChild.textContent.length >= line.textContent.trim().length - 3);
  if (alone.length === 1) { const lead = alone[0].previousElementSibling; if (lead?.tagName === "P") lead.classList.remove("md-heading", "md-label"); alone[0].classList.remove("md-heading", "md-label"); alone[0].classList.add("key-line", "key-said"); } }
