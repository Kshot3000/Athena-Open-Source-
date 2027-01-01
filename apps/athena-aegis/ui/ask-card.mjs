/**
 * ASK-CARD-1: one question before something that can't be taken back at once,
 * on a card of her own: the thing it is about, the question, two buttons.
 * Before, the system's grey box asked, with the address of a page on top.
 * The careful answer has the keyboard, and Escape or a press beside the card
 * means no.
 */
export function askCard(text, { more = "", yes = "Delete", no = "Keep it", thing = "./assets/olympus/aegis.webp", lit = false, document: doc = globalThis.document } = {}) {
  const make = (tag, name = "", words = "") => Object.assign(doc.createElement(tag), { className: name, textContent: words });
  const card = make("dialog", "about-dialog ask-card"), picture = make("img"), question = make("p", "", text), after = more ? make("p", "ask-card-more", more) : null, row = make("div", "ask-card-row"), keep = make("button", "oly-button", no), go = make("button", lit ? "oly-button ask-card-lit" : "oly-button ask-card-gone", yes);
  question.id = "ask-card-words"; card.setAttribute("role", "alertdialog"); card.setAttribute("aria-labelledby", question.id);
  picture.src = thing; picture.alt = ""; keep.type = go.type = "button"; keep.autofocus = true; row.append(keep, go); card.append(picture, question, ...(after ? [after] : []), row);
  return new Promise(tell => {
    let said = false;
    go.addEventListener("click", () => { said = true; card.close(); }); keep.addEventListener("click", () => card.close());
    card.addEventListener("click", event => { if (event.target === card) card.close(); });
    card.addEventListener("close", () => { card.remove(); tell(said); }, { once: true });
    doc.body.append(card); card.showModal();
  });
}
