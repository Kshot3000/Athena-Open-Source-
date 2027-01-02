/**
 * INVOICE-1: the page that makes invoices and estimates. The fields on the left,
 * the finished paper on the right (on a phone one after the other), drawn again
 * with every letter from the same plan as the PDF, and the list of all of them.
 */
import { dayText, layoutInvoice, writtenTexts } from "./invoice-layout.mjs";
import { DAYS, LIMITS, cleaned, newLine } from "./invoice-store.mjs";
import { centsOf, gotOf, hasPrice, leftOf, lineTotal, moneyText, readAmount, sumsOf, typedAmount } from "./invoice-sums.mjs";
import { leftText } from "./invoice-source.mjs";
import { createPageCloser } from "./page-closer.mjs";
import { faceRuler, pagePicture, paintPdf, smallPage, strangeLetters } from "./paper-draw.mjs";
import { PAPERS } from "./resume-layout.mjs";

/** What stands on the paper, faintly, while nothing is written. */
const EXAMPLE = Object.freeze({ number: "001", from: "Alex Morgan", reach: "alex@example.com\n555 0100", to: "Sam Rivera", toReach: "12 Garden Street, Springfield", days: 14, note: "Thank you!",
  lines: [{ what: "Mowing the lawn, per hour", many: "3", each: "40" }, { what: "Trimming the hedge", many: "", each: "65" }, { what: "Bags of soil", many: "4", each: "8.5" }] });
/** "Invoice 001, Sam Rivera", without anything a file name may not hold. */
export const invoiceFile = (word, number, to) => { const plain = text => String(text ?? "").replace(/[<>:"/\\|?*\p{C}]/gu, " ").replace(/\s+/g, " ").replace(/^[\s.]+|[\s.]+$/g, "").trim(); return [`${word} ${plain(number)}`.trim(), plain(to).slice(0, 60).trim()].filter(Boolean).join(", "); };

/**
 * @param host.invoices the store, `host.save(name, bytes)` resolves to the file's name or null when the owner changed their mind
 * @param host.translate the app's language, `host.locale` for numbers and days, `host.paper` "letter" or "a4"
 * @param host.moneys the codes to choose from, `host.ownerName()` as she knows it
 */
export function createInvoiceView(root, host) {
  const document = root.ownerDocument, view = document.defaultView, ui = Object.fromEntries([...root.querySelectorAll("[data-iv]")].map(node => [node.dataset.iv, node])), translate = host.translate ?? (text => text), { invoices, locale } = host;
  const fields = [...root.querySelectorAll("[data-iv-field]")], ways = [...root.querySelectorAll("[data-iv-way]")], kinds = [...root.querySelectorAll("[data-iv-kind]")], fieldOf = name => fields.find(input => input.dataset.ivField === name);
  let ruler = null, wanted = 0, undo = null, busy = false, kept = true, missing = "";
  const now = () => invoices.now, make = (tag, name, text) => { const node = document.createElement(tag); if (name) node.className = name; if (text) node.textContent = text; return node; }, own = (tag, name, text) => { const node = make(tag, name, text); node.translate = false; return node; };
  const button = (text, name, act) => { const node = make("button", name, text); node.type = "button"; node.addEventListener("click", act); return node; };

  function say(text = "", { tone = "", back = null } = {}) { ui.said.textContent = text; ui.said.parentElement.dataset.tone = tone; ui.said.parentElement.dataset.empty = String(!text); undo = back; ui.back.hidden = !back; if (!text) missing = ""; }
  function noRoom(could) { if (!could && kept) say("There is no room left to keep this. Save it as a file before you close Athena.", { tone: "error" }); kept = could; }
  /** Every change goes through here: kept at once, and the paper is drawn again. */
  function write(change) { noRoom(invoices.change(change)); if (missing && !lacking(missing)) say(); refresh(); later(); }

  // ── The paper ──
  function drawPaper() {
    wanted = 0; if (!root.open || !ruler) return; const one = now(), empty = !one || invoices.isBlank(one), base = one ?? cleaned({}, { today: invoices.today });
    const shown = empty ? { ...base, ...EXAMPLE, taxName: "", tax: "", pay: "", kind: base.kind, note: translate(EXAMPLE.note), lines: EXAMPLE.lines.map(line => ({ ...line, what: translate(line.what) })) } : base;
    const pages = layoutInvoice(shown, { paper: host.paper, measure: ruler, words: translate, locale, hints: !empty });
    ui.paper.replaceChildren(...pages.map((ops, at) => pagePicture(document, ops, { size: PAPERS[host.paper], label: empty ? "An example of a finished page" : pages.length > 1 ? `Page ${at + 1} of ${pages.length}` : base.kind === "estimate" ? "Your estimate" : "Your invoice" })));
    ui.seal.hidden = empty || base.kind === "estimate" || !base.paid;
    if (empty) ui.paper.append(make("p", "iv-example", "An example. Yours appears here as you write.")); ui.paper.dataset.empty = String(empty);
  }
  const later = () => { wanted ||= view.requestAnimationFrame(drawPaper); };
  async function measure() { ruler ??= await faceRuler("sans").catch(() => null); if (ruler) { later(); drawSmall(); } else say("The page could not be drawn. Close it and open it again.", { tone: "error" }); }

  // ── The fields ──
  const LACKS = { to: ["Write who it is for first.", one => !one.to.trim()], price: ["Write what it costs first.", one => !hasPrice(one)], from: ["Write your own name first.", one => !one.from.trim()], number: ["One of the numbers can't be read yet.", () => !!ui.form.querySelector("[aria-invalid=true]")] };
  const lacking = what => LACKS[what][1](now());
  /** The parts that follow from the others: sums beside the lines, and which buttons make sense. */
  function refresh() {
    const one = now(); if (!one) return; const sums = sumsOf(one), estimate = one.kind === "estimate", twin = invoices.twin(one), blank = invoices.isBlank(one);
    [...ui.lines.children].forEach((card, at) => { const total = one.lines[at] && lineTotal(one.lines[at], one.money); card.querySelector(".iv-sum").textContent = total === null || total === undefined ? "" : moneyText(total, one.money, locale); });
    const price = hasPrice(one) ? moneyText(sums.total, one.money, locale) : "–";
    if (ui.total.textContent !== price) {
      ui.total.textContent = price;
      if (root.open && document.documentElement.dataset.motion === "running" && !view.matchMedia("(prefers-reduced-motion:reduce)").matches)
        ui.total.animate([{ color: "#fff4d5", textShadow: "0 0 12px #ffca6d99" }, { color: "var(--a-gold)", textShadow: "none" }], { duration: 360 });
    }
    ui.addLine.disabled = one.lines.length >= LIMITS.lines;
    ui.twin.textContent = twin ? estimate ? "Another estimate has this number." : "Another invoice has this number." : ""; ui.daysName.textContent = estimate ? "How long it holds" : "When it is to be paid"; ui.payLine.hidden = estimate;
    for (const kind of kinds) kind.setAttribute("aria-pressed", String(kind.dataset.ivKind === one.kind)); for (const node of ui.days.options) if (node.value === "0") node.textContent = estimate ? "No limit" : "On receipt";
    ui.gotLine.hidden = estimate || !!one.paid; ui.left.textContent = !ui.gotLine.hidden && gotOf(one) > 0n && hasPrice(one) ? `Left to pay: ${moneyText(leftOf(one), one.money, locale)}` : ""; ui.again.hidden = ui.remove.hidden = blank; ui.paid.hidden = estimate || blank; ui.paid.textContent = one.paid ? "Mark as unpaid" : "Mark as paid"; ways.find(way => way.dataset.ivWay === "all").hidden = !invoices.begun;
  }
  function numberField(label, value, on, { name = "", ...more } = {}) {
    const line = make("label", `iv-line ${name}`), input = document.createElement("input"), note = make("span", "iv-bad"); Object.assign(input, { value: typedAmount(value, locale), inputMode: "decimal", maxLength: 20, autocomplete: "off", ...more }); note.setAttribute("role", "status");
    input.addEventListener("input", () => { const got = readAmount(input.value, locale); input.setAttribute("aria-invalid", String(got === null)); if (got !== null) note.textContent = ""; on(got ?? ""); });
    // Only once the field is left, for "12," is a number on its way.
    input.addEventListener("blur", () => { note.textContent = readAmount(input.value, locale) === null ? "That is not a number." : ""; });
    line.append(make("span", "", label), input, note); return line;
  }
  function card(at) {
    const one = now().lines[at], box = make("fieldset", "iv-card"), on = field => value => write({ lines: now().lines.map((line, n) => n === at ? { ...line, [field]: value } : line) });
    const what = make("label", "iv-line iv-what"), text = document.createElement("input"); Object.assign(text, { value: one.what, maxLength: LIMITS.line, autocapitalize: "sentences", enterKeyHint: "next" }); text.addEventListener("input", () => on("what")(text.value)); what.append(make("span", "", "What"), text);
    const out = button("×", "iv-out", () => { const was = now(); invoices.change({ lines: was.lines.filter((_, n) => n !== at) }); drawLines(); later(); refresh(); say("The line is gone.", { back: () => { invoices.change({ lines: was.lines }); drawLines(); } }); ui.addLine.focus({ preventScroll: true }); }); out.setAttribute("aria-label", `Remove line ${at + 1}`);
    box.append(make("legend", "iv-sr", `Line ${at + 1}`), what, out, numberField("How many", one.many, on("many"), { placeholder: "1", enterKeyHint: "next" }), numberField("Price each", one.each, on("each"), { enterKeyHint: "next" }), own("output", "iv-sum")); return box;
  }
  function drawLines() { if (!now().lines.length) invoices.change({ lines: [newLine()] }); ui.lines.replaceChildren(...now().lines.map((_, at) => card(at))); refresh(); }
  function fill() {
    const one = now(); if (!one) return;
    for (const input of fields) { const name = input.dataset.ivField; input.value = name === "tax" ? typedAmount(one.tax, locale) : name === "days" ? String(one.days) : one[name]; input.removeAttribute("aria-invalid"); }
    offerDays(one.days); ui.got.value = typedAmount(Number(gotOf(one)) ? String(Number(gotOf(one)) / 10 ** centsOf(one.money)) : "", locale); ui.got.removeAttribute("aria-invalid"); ui.taxBad.textContent = ""; ui.people.replaceChildren(...invoices.people.map(name => { const node = own("option"); node.value = name; return node; })); drawLines(); later();
  }
  /** The usual times to pay, and the one that was told in words. */
  function offerDays(told = 14) { ui.days.replaceChildren(...[...new Set([...DAYS, told])].sort((a, b) => a - b).map(days => { const node = make("option", "", days ? `Within ${days} days` : now()?.kind === "estimate" ? "No limit" : "On receipt"); node.value = String(days); return node; })); ui.days.value = String(told); }
  function offerMoneys() {
    const names = (() => { try { return new Intl.DisplayNames(locale, { type: "currency" }); } catch { return null; } })(), codes = [...new Set([...host.moneys, now()?.money].filter(Boolean))].map(code => [code, names?.of(code) ?? code]).sort((a, b) => a[1].localeCompare(b[1], locale));
    fieldOf("money").replaceChildren(...codes.map(([code, name]) => { const node = own("option", "", name === code ? code : `${name} (${code})`); node.value = code; return node; }));
  }

  // ── All of them ──
  /** DESK-3D-1: each row shows the top of its own page. A few at a time, so that a long list is there at once. */
  function drawSmall(rows = [...ui.list.querySelectorAll(".iv-thumb:empty")]) {
    if (!ruler || !root.open || !rows.length) return;
    for (const spot of rows.splice(0, 8)) { const one = invoices.list.find(each => each.id === spot.closest(".iv-row")?.dataset.ivId); if (one) spot.replaceChildren(smallPage(document, layoutInvoice(one, { paper: host.paper, measure: ruler, words: translate, locale })[0], { size: PAPERS[host.paper], part: .92, name: "iv-mini" })); }
    if (rows.length) view.requestAnimationFrame(() => drawSmall(rows));
  }
  function drawAll() {
    const list = invoices.list, open = invoices.unpaid, today = invoices.today; ui.owed.textContent = !list.some(one => one.kind === "invoice") ? "" : open.length ? `Still to come: ${leftText(open, locale)}` : "Every invoice is paid.";
    // A long list begins with what is still to come; what is paid stands below it.
    const settled = one => one.kind === "invoice" && !!one.paid, apart = list.length > 8 && list.some(settled) && !list.every(settled), head = words => { const line = make("li", "iv-part"); line.append(make("h3", "", words)); return line; };
    const drawn = one => {
      const row = make("li", "iv-row"), pick = button("", "iv-pick", () => { invoices.pick(one.id); offerMoneys(); fill(); say(); show("write"); fieldOf("to").focus({ preventScroll: true }); ui.form.scrollTop = 0; }), estimate = one.kind === "estimate", late = invoices.isLate(one);
      const state = make("span", "iv-state", estimate ? "Estimate" : one.paid ? "Paid" : late ? "Late" : "Unpaid"); state.dataset.state = estimate ? "estimate" : one.paid ? "paid" : late ? "late" : "open";
      const thumb = make("span", "iv-thumb"), sign = make("img", "iv-sign"); thumb.setAttribute("aria-hidden", "true"); Object.assign(sign, { src: `./assets/shelves/bill-${state.dataset.state}.webp`, alt: "", decoding: "async", draggable: false });
      pick.append(thumb, sign, one.to.trim() ? own("strong", "", one.to) : make("strong", "", "No name yet"), own("b", "", hasPrice(one) ? moneyText(sumsOf(one).total, one.money, locale) : "–"), own("span", "iv-when", [one.number.trim(), dayText(one.date, locale)].filter(Boolean).join(" · ")), state);
      row.append(pick); if (!estimate) { const paid = button(one.paid ? "Mark as unpaid" : "Mark as paid", "iv-quiet", () => { invoices.change({ paid: one.paid ? "" : today }, one.id); drawAll(); refresh(); later(); ui.list.querySelector(`[data-iv-id="${one.id}"] .iv-quiet`)?.focus({ preventScroll: true }); }); row.append(paid); }
      row.dataset.ivId = one.id; return row;
    };
    ui.list.replaceChildren(...apart ? [...list.filter(one => !settled(one)).map(drawn), head("Paid"), ...list.filter(settled).map(drawn)] : list.map(drawn)); drawSmall();
  }
  function show(way) { if (way === "all" && !invoices.begun) way = "write"; if (way !== root.dataset.way) closer.whole(); root.dataset.way = way; for (const one of ways) one.setAttribute("aria-pressed", String(one.dataset.ivWay === way)); if (way === "all") drawAll(); if (way === "see") later(); }
  function begin(fields = {}) { const one = invoices.start(fields); if (!one) { say("There is no room for more invoices. Delete one you no longer need.", { tone: "error" }); return false; } if (!one.from) invoices.change({ from: host.ownerName?.() ?? "" }); offerMoneys(); fill(); return true; }

  async function save() {
    const one = now(); if (busy || !one) return; const what = Object.keys(LACKS).find(lacking);
    if (what) { show("write"); say(LACKS[what][0]); missing = what; (what === "number" || what === "price" ? ui.form.querySelector("[aria-invalid=true]") ?? ui.lines.querySelectorAll(".iv-card input")[2] : fieldOf(what)).focus(); return; }
    const strange = strangeLetters(writtenTexts(one)); if (strange.length) return say(`A PDF from here cannot hold these letters: ${strange.slice(0, 8).join(" ")}`, { tone: "error" });
    busy = true; ui.pdf.disabled = true; const title = invoiceFile(translate(one.kind === "estimate" ? "Estimate" : "Invoice"), one.number, one.to);
    try { const bytes = await paintPdf(layoutInvoice(one, { paper: host.paper, measure: await faceRuler("sans"), words: translate, locale }), { size: PAPERS[host.paper], title }), name = await host.save(`${title}.pdf`, bytes); if (name) say("Saved. This is the file to send."); }
    catch { say("That could not be saved.", { tone: "error" }); } finally { busy = false; ui.pdf.disabled = false; }
  }

  const closer = createPageCloser(root, ui.paper, { button: ui.closer, width: () => PAPERS[host.paper][0], moves: () => document.documentElement.dataset.motion === "running" && !view.matchMedia("(prefers-reduced-motion:reduce)").matches });
  ui.days = fieldOf("days"); offerDays();
  // What was paid of it already: typed here it is one sum, whatever days it came on.
  ui.got.addEventListener("input", () => { const got = readAmount(ui.got.value, locale); ui.got.setAttribute("aria-invalid", String(got === null)); if (got !== null) write({ got: got && Number(got) > 0 ? [{ on: invoices.today, sum: got }] : [] }); else ui.left.textContent = ""; });
  ui.got.addEventListener("blur", () => { if (ui.got.getAttribute("aria-invalid") === "true") ui.left.textContent = "That is not a number."; });
  for (const input of fields) input.addEventListener("input", () => {
    const name = input.dataset.ivField, { value } = input;
    if (name === "tax") { const got = readAmount(value.replace(/%/g, ""), locale); input.setAttribute("aria-invalid", String(got === null)); if (got !== null) ui.taxBad.textContent = ""; return write({ tax: got ?? "" }); }
    if (name === "date") { if (value) write({ date: value }); return; }
    // Somebody who had an invoice before keeps their address.
    if (name === "to" && !now().toReach.trim()) { const before = invoices.lastTo(value); if (before) { fieldOf("toReach").value = before.toReach; return write({ to: value, toReach: before.toReach }); } }
    write({ [name]: name === "days" ? Number(value) : value });
  });
  fieldOf("tax").addEventListener("blur", () => { ui.taxBad.textContent = fieldOf("tax").getAttribute("aria-invalid") === "true" ? "That is not a number." : ""; });
  fieldOf("date").addEventListener("blur", () => { fieldOf("date").value = now().date; });
  for (const one of kinds) one.addEventListener("click", () => { const kind = one.dataset.ivKind; if (kind === now().kind) return; const number = invoices.nextNumber(kind, now().id); write({ kind, number, paid: "", date: invoices.today }); fieldOf("number").value = number; fieldOf("date").value = now().date; });
  for (const one of ways) one.addEventListener("click", () => { say(); show(one.dataset.ivWay); });
  ui.addLine.addEventListener("click", () => { write({ lines: [...now().lines, newLine()] }); drawLines(); ui.lines.lastElementChild.querySelector("input").focus(); });
  ui.fresh.addEventListener("click", () => { say(); if (begin()) { show("write"); ui.form.scrollTop = 0; fieldOf("to").focus({ preventScroll: true }); } });
  ui.again.addEventListener("click", () => { const { to, toReach, lines, kind } = now(); if (begin({ to, toReach, lines, kind })) { say(`This is a new one, number ${now().number}.`); ui.form.scrollTop = 0; fieldOf("to").focus({ preventScroll: true }); } });
  ui.remove.addEventListener("click", () => { const gone = invoices.remove(now().id); if (invoices.list.length) { invoices.pick(invoices.list[0].id); fill(); show("all"); } else { begin(); show("write"); } say(gone.one.kind === "estimate" ? "The estimate is deleted." : "The invoice is deleted.", { back: () => { invoices.putBack(gone); show("write"); } }); });
  ui.paid.addEventListener("click", () => { const paid = now().paid ? "" : invoices.today; write({ paid }); say(paid ? "Marked as paid. The page says so too." : "It counts as unpaid again."); if (root.dataset.way === "all") drawAll(); });
  ui.back.addEventListener("click", () => { if (!undo) return; undo(); fill(); if (root.dataset.way === "all") drawAll(); say("It is back."); });
  ui.pdf.addEventListener("click", save); ui.form.addEventListener("submit", event => event.preventDefault()); ui.close.addEventListener("click", () => root.close()); root.addEventListener("close", () => say());

  return {
    get isOpen() { return root.open; }, save,
    /** What she changed by being told, drawn again while the page is open. */
    refresh() { if (!root.open) return; if (now()) { say(); fill(); show(root.dataset.way); } else if (begin()) show("write"); },
    forget() { invoices.forget(); if (root.open) { begin(); show("write"); } },
    /** @param way "write" or "all"; an invoice with a price on it already is shown finished on a phone */
    open({ way = invoices.begun ? "all" : "write", made = null } = {}) {
      say(); if (!root.open) root.showModal(); if (made || now() || begin()) { if (!now().from) invoices.change({ from: host.ownerName?.() ?? "" }); if (invoices.isBlank(now())) invoices.change({ date: invoices.today }); offerMoneys(); fill(); }
      show(made && hasPrice(made) ? "see" : way); ui.form.scrollTop = 0; root.querySelector("h2").focus({ preventScroll: true }); void measure();
    },
  };
}
