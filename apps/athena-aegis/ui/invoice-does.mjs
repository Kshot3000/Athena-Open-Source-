/**
 * BILL-REAL-1: does what was said over an invoice or an estimate, and begins one
 * from a sentence that names no price yet. invoice-real.mjs reads the sentences,
 * the store keeps the invoice, and every sum comes from invoice-sums.mjs. What she
 * still needs she asks for, one thing at a time. An invoice counts as spoken of
 * while her last answer was about it, and a few turns longer for a sentence that
 * can mean nothing else. Read with quick-answers.mjs, after the home screen. In
 * English.
 */
import { dayText } from "./invoice-layout.mjs";
import { billStart, invoiceReal } from "./invoice-real.mjs";
import { answerInvoice, parseInvoiceRequest } from "./invoice-source.mjs";
import { dueDay, lineWritten } from "./invoice-store.mjs";
import { centsOf, gotOf, hasPrice, leftOf, moneyText, numberText, priceText, sumsOf } from "./invoice-sums.mjs";

/** A few turns later only what can be about nothing else is taken for the invoice. */
const SURE = /\b(?:invoice|estimate|paid|owes?|(?:sales )?tax|late fee|deposit|discount|percent off|receipt|due)\b|^(?:(?:can|could|will|would) you |please |now |and |also )*(?:add|charge|take) .*(?:\d|\boff\b)|^(?:his|her|their) (?:name|address|e-?mail|phone)\b|^save it\b/i;
const kept = value => String(Math.round(value * 1e4) / 1e4);

/** "How late is Mike": one of them by its name. */
const LATE = /^(?:how (?:many days )?(?:late|overdue) is (?:mr\.? |mrs\.? |ms\.? )?([\p{L}'-]+)(?: \p{L}+)?|is ([\p{L}'-]+) (?:late|overdue))[.?! ]*$/iu;
/** @param {object} app what the app lends: the invoices and their page, how an answer is written down, and what it knows of the owner */
export function billTalking(app) {
  const { invoices: book, view, answerLocally, lately, locale } = app, held = new WeakMap(), dayOf = when => dayText(when, locale), cash = (sum, one) => moneyText(sum, one.money, locale), total = one => cash(sumsOf(one).total, one);
  const find = id => book.find(id);
  /** Her answer, which invoice it was about, and what she asked for in it. */
  function tell(t, content, text, options, one = null, keep = {}) { answerLocally(t, content, text, "invoice", options); const last = t.messages.at(-1); lately.set(last, one?.id ?? ""); held.set(last, { tries: 0, ...keep }); return true; }
  const change = (one, fields) => { book.act(() => { book.pick(one.id); book.change(fields); }); return find(one.id); };
  const show = (one, way = "write") => { if (view.isOpen) view.refresh(); else view.open({ way, made: one }); }, redraw = () => { if (view.isOpen) view.refresh(); };

  /** The invoice that is meant, and whether it was spoken of just now. */
  function meant(t) {
    const last = t.messages.at(-1); if (!last) return null; if (last.source === "invoice") { const one = find(lately.get(last)) ?? (view.isOpen ? book.now : null); return one ? { one, near: true } : null; }
    const before = t.messages.slice(view.isOpen ? -8 : -5).reverse().find(message => message.source === "invoice" && find(lately.get(message))); return before ? { one: find(lately.get(before)), near: false } : null;
  }
  /** What is still missing, as one short question. */
  function asks(one) {
    const lines = one.lines.filter(lineWritten); if (one.paid) return ["", ""]; if (!lines.length) return [" What did you do, and what does it cost?", "work"];
    if (lines.some(({ what }) => !what.trim())) return [" What is it for?", "work"]; const open = lines.filter(({ each }) => !each); if (open.length === lines.length) return [open.length > 1 ? ` What does this cost: ${open[0].what}?` : hourly(open[0]) ? " What do you charge an hour?" : " What does it cost?", "price"];
    return one.to.trim() ? ["", ""] : [" Who is it for?", "name"];
  }
  const hourly = ({ what }) => /, per hour$/i.test(what), comes = one => hasPrice(one) ? ` It comes to ${total(one)} now${sumsOf(one).tax ? ", with tax" : ""}.` : "", told = (line, one) => hourly(line) && line.many && !line.each ? `${line.what.replace(/, per hour$/i, "")}, ${numberText(line.many, locale)} ${line.many === "1" ? "hour" : "hours"}` : [line.what, line.each && (line.many && line.many !== "1" ? `${numberText(line.many, locale)} × ${priceText(line.each, one.money, locale)}` : priceText(line.each, one.money, locale))].filter(Boolean).join(", ");

  /** @returns true when it was answered, or null */
  function hear(content, said, t, options) {
    if (content.length > 300 || app.urgent(content)) return null; const at = meant(t), kept = held.get(t.messages.at(-1)) ?? {}, first = billStart(content);
    if (first && !(at?.near && !first.make && at.one.lines.some(lineWritten) && !first.plain)) return begin(first, content, t, options);
    const who = LATE.exec(content)?.slice(1).find(Boolean)?.toLowerCase(), whose = who && !/^(?:it|he|she|they|this|that)$/.test(who) ? book.list.find(each => !each.paid && each.kind !== "estimate" && each.to.toLowerCase().split(" ").includes(who)) : null; if (whose) return on(whose, "how late is it", t, options, {}, content);
    if (!at || !at.near && !SURE.test(content)) return null; return on(at.one, content, t, options, at.near ? kept : {});
  }

  // ---- the first one ----
  function begin(wish, content, t, options) {
    if (wish.plain) return tell(t, content, wish.say, options, meant(t)?.one ?? null);
    const fields = wish.make ?? { kind: wish.kind }, made = book.act(() => book.start(fields)); if (!made) return tell(t, content, "There is no room for more invoices. Delete one you no longer need.", options);
    show(made); const one = find(made.id) ?? made; if (wish.blank) return tell(t, content, wish.say, options, one, { asked: wish.asked, work: wish.work });
    const lines = one.lines.filter(lineWritten), [question, asked] = asks(one), word = one.kind === "estimate" ? "estimate" : "invoice";
    return tell(t, content, `Here is the ${word}${one.to.trim() ? ` for ${one.to.trim()}` : ""}${!lines.length ? "." : hasPrice(one) ? `: ${lines.map(line => told(line, one)).join("; ")}. In all ${total(one)}${sumsOf(one).tax ? `, with ${numberText(one.tax, locale)}% tax as on your last one` : ""}.` : `: ${lines.map(({ what }) => what.replace(/^\p{Lu}(?=\p{Ll})/u, letter => letter.toLowerCase())).join(", ")}.`}${question || " Check it, then say “save it” for a PDF."}`, options, one, { asked });
  }

  // ---- over one ----
  function on(one, said, t, options, before, content = said) {
    const here = { book, lately: true, here: true, about: one.id }, wish = invoiceReal(said, { one, asked: before.asked ?? "", work: t.messages.slice(-12).map(message => held.get(message)?.work).findLast(Boolean), offer: before.offer, service: before.service, change: before.change, last: before.last, today: book.today, owner: app.owner(), phone: app.phone() });
    if (!wish) { if (before.asked === "count" && /^\d+(?:\.\d+)?$/.test(content.trim())) return count(one, { at: before.at, many: Number(content.trim()), unit: "" }, content, t, options); return before.asked === "whole" ? whole(one, before, content, t, options) : null; }
    const say = (text, keep = {}, about = find(one.id) ?? one) => tell(t, content, text, options, about, keep), paidBefore = !!one.paid && (wish.set || wish.price || wish.count || wish.split || wish.free || wish.bare || wish.date || wish.fee); if (paidBefore) return say("That one is paid already, so I left it as it is.");
    /** The change, what it comes to, and what is still missing. */
    const done = (made, text, last = before.last) => { redraw(); const [question, asked] = asks(made); return say(`${text}${comes(made)}${question}`, { asked, last }, made); };
    const swap = (at, line, more = []) => { const made = change(one, { lines: [...one.lines.map((old, n) => n === at ? { ...old, ...line } : old).filter(lineWritten), ...more] }); return made; };

    if (wish.ask) { const older = parseInvoiceRequest(wish.ask, here); return older ? obey(older) : null; }
    if (wish.wish) return obey(wish.wish, wish.tail);
    if (wish.set) { change(one, wish.set); redraw(); return say(wish.say, { asked: wish.asked }); }
    if (wish.say) { if (wish.page) show(one); return say(wish.say, { asked: wish.asked, service: wish.service, change: wish.change }); }
    if (wish.bare) { const unit = /(?:per|an?) (\p{L}+)$/iu.exec(wish.per ?? "")?.[1]?.toLowerCase() ?? "", made = change(one, { lines: [...one.lines.filter(lineWritten), { what: unit ? `Work, per ${unit}` : "", many: "", each: wish.bare }] }); redraw(); return unit ? say(`${priceText(wish.bare, one.money, locale)} ${unit === "hour" ? "an" : "a"} ${unit}. How many ${unit}s?`, { asked: "count", at: made.lines.length - 1 }, made) : done(made, ""); }
    if (wish.price) {
      const { at, each, many, unit, what } = wish.price, was = one.lines[at], name = what ?? (unit && !/ per \p{L}+$/u.test(was.what) ? `${was.what.trim() || "Work"}, per ${unit}` : was.what), made = swap(at, { each, many, what: name }); redraw();
      if (unit && !many) return say(`${priceText(each, one.money, locale)} ${/^(?:hour|[aeiou])/.test(unit) ? "an" : "a"} ${unit}. How many ${unit}s?`, { asked: "count", at }, made); return done(made, `${told(made.lines[at], made)}.`, at);
    }
    if (wish.count) return count(one, wish.count, content, t, options);
    if (wish.split) { const { at, take, each } = wish.split, was = one.lines[at], rest = Number(was.many) - take, made = swap(at, { many: kept(rest) }, [{ what: was.what, many: take > 1 ? String(take) : "", each }]); return done(made, `That makes ${numberText(kept(rest), locale)} × ${priceText(was.each, one.money, locale)} and ${take} × ${priceText(each, one.money, locale)}.`); }
    if (wish.free) { const { at, what } = wish.free, was = one.lines[at], made = swap(at, { many: kept(Number(was.many) - 1) }, [{ what, many: "", each: "0" }]); return done(made, `${told(made.lines[at], made)}, and the free one stands below it.`); }
    if (wish.got) {
      if (wish.got === "none") { change(one, { got: [] }); redraw(); return say("All right, nothing counts as paid of it now."); } if (!hasPrice(one)) return say("What does it cost in all? Then I can write down what was paid.", { asked: "price" });
      const whole = Number(sumsOf(one).total), part = { half: 2, third: 3, quarter: 4 }[wish.got], digits = 10 ** centsOf(one.money); return obey({ action: "talk", do: "paid", ids: [one.id], ...(typeof wish.got === "number" ? { sum: wish.got } : part && { sum: Math.round(whole / part) / digits }) });
    }
    if (wish.halves) { if (!hasPrice(one)) return say("What does it cost in all? Then I can halve it.", { asked: "price" }); const all = sumsOf(one).total, second = all / 2n, now = all - second, note = `Half now (${cash(now, one)}), the rest when it is done (${cash(second, one)}).`; return say(`Half of ${total(one)} is ${cash(now, one)}${now === second ? "" : `, and ${cash(second, one)} is left`}. Shall I write this at the bottom: “${note}”`, { asked: "note", offer: note }); }
    if (wish.fee !== undefined) { if (!hasPrice(one)) return say("There is no price on it yet, so a percent of it is nothing. Say a sum, such as 10 dollars.", { asked: "fee" }); const digits = centsOf(one.money), fee = kept(Math.round(Number(sumsOf(one).total) * wish.fee / 100) / 10 ** digits); return obey({ action: "talk", do: "add", ids: [one.id], lines: [{ what: `Late fee, ${wish.fee}%`, many: "", each: fee }], sign: "" }); }
    if (wish.date) { const made = change(one, { date: wish.date }); redraw(); return say(`It is dated ${dayOf(made.date)} now${made.kind === "invoice" ? `, and due on ${dayOf(dueDay(made))}` : ""}.`); }
    if (wish.due) return say(`It says ${one.days ? `${dayOf(dueDay(one))}, ${one.days} days from its date` : "on receipt, which means at once"}. For small jobs 7 to 14 days is usual. Say “make it due in 7 days” or “make it due on receipt” to change it.`);
    if (wish.late) { if (one.kind === "estimate") return say("That is an estimate, so nothing is owed on it yet."); if (one.paid) return obey({ action: "talk", do: "owes", ids: [one.id], did: true }); const days = Math.round((Date.parse(book.today) - Date.parse(dueDay(one))) / 864e5), many = Math.abs(days), word = many === 1 ? "day" : "days"; return say(days > 0 ? `${many} ${word} late: it was due on ${dayOf(dueDay(one))}. ${hasPrice(one) ? `${cash(leftOf(one), one)} is open. ` : ""}Say “write a reminder” for words to send.` : days ? `Not yet. It is due on ${dayOf(dueDay(one))}, in ${many} ${word}.` : "Not yet. It is due today."); }
    if (wish.that) return that(one, content, t, options, here);
    if (wish.look) {
      show(one, hasPrice(one) ? "see" : "write"); const lines = one.lines.filter(lineWritten), owner = app.owner(), lacks = [!one.to.trim() && "who it is for", !hasPrice(one) && "what it costs", !(one.from.trim() || owner) && "your name or business"].filter(Boolean);
      return say(`${one.to.trim() ? `For ${one.to.trim()}: ` : ""}${lines.length ? `${lines.map(line => told(line, one)).join("; ")}.` : "There is nothing on it yet."}${hasPrice(one) ? ` In all ${total(one)}${sumsOf(one).tax ? ", with tax" : ""}.${gotOf(one) > 0n && !one.paid ? ` ${cash(gotOf(one), one)} of that is paid, ${cash(leftOf(one), one)} is left.` : ""}` : ""}${one.paid ? ` Paid on ${dayOf(one.paid)}.` : ""} ${lacks.length ? `Still missing: ${app.listed(lacks)}.` : "It has all it needs. Say “save it” for a PDF."}`);
    }
    if (wish.receipt) { if (one.kind === "estimate") return say("That is an estimate. Say “make it an invoice” first, and once it is paid it works as a receipt."); const who = one.to.trim(); if (!one.paid) return say(`It is not marked as paid yet. Say “${who || "the customer"} paid”, and the page says “Paid on ${dayOf(book.today)}”, which makes it the receipt.${gotOf(one) > 0n ? ` It already says that ${cash(gotOf(one), one)} of it is paid.` : ""}`); book.pick(one.id); show(one, "see"); return say(`It says “Paid on ${dayOf(one.paid)}”, so it works as a receipt. Say “save it”, and send that file.`); }
    if (wish.remind) return remind(one, say);
    if (wish.again !== undefined) { const made = book.act(() => book.start({ kind: one.kind, to: wish.again, lines: one.lines.filter(lineWritten), ...(one.tax && { tax: one.tax }) })); if (!made) return say("There is no room for more invoices. Delete one you no longer need."); show(made); return say(`Here is the same ${made.kind} again${made.to ? ` for ${made.to}` : ""}, number ${made.number}${hasPrice(made) ? `, ${total(made)}` : ""}.`, {}, made); }
    return null;

    /** What the older part of it knows how to do. */
    function obey(older, tail = "") {
      // What was asked about and had no words of its own yet gets them now.
      if (older.do === "add" && older.lines.length === 1 && one.lines.filter(lineWritten).length === 1 && !one.lines.some(line => line.what.trim())) { const made = change(one, { lines: [{ ...one.lines.find(lineWritten), what: older.lines[0].what, ...(older.lines[0].each && { each: older.lines[0].each, many: older.lines[0].many }) }] }); return done(made, `${told(made.lines[0], made)}.`); }
      const answer = answerInvoice(older, book, { locale, words: app.words, listed: app.listed, fromName: app.owner() }), now = find(answer.about) ?? find(one.id), [question, asked] = now && /^(?:add|name|set|from|reach|tax)$/.test(older.do ?? "") ? asks(now) : ["", ""];
      // "I was there 4 hours": how many is known, and not yet for how much.
      const counted = older.do === "add" && older.lines.length === 1 && !older.lines[0].each && older.lines[0].many ? / per (\p{L}+)$/u.exec(older.lines[0].what)?.[1] : ""; if (counted) { redraw(); return tell(t, content, `${numberText(older.lines[0].many, locale)} ${counted}${older.lines[0].many === "1" ? "" : "s"}. What do you charge ${counted === "hour" ? "an" : "a"} ${counted}?`, options, now, { asked: "price" }); }
      // It can't be saved without a name at the top, so that is asked for first.
      if (answer.save && !answer.made) { const own = /your own name/.test(answer.text), [needs, what] = own ? ["First your own name or business. What should stand at the top?", "from"] : [`First this:${asks(now)[0]}`, asks(now)[1]]; show(now); return tell(t, content, needs, options, now, { asked: what }); }
      if (answer.still) redraw(); else view.open(answer); tell(t, content, `${question ? answer.text.replace(/ Write what it costs\.$/, "") : answer.text}${tail}${question}`, options, now, { asked, ...(older.do === "add" && { last: now.lines.length - 1 }) }); if (answer.save && answer.made) void view.save(); return true;
    }
  }

  function count(one, { at, many, unit }, content, t, options) {
    const was = one.lines[at]; if (!was) return null;
    // "I was there 2 days", over a line that counts hours: 2 would be the wrong number.
    const per = / per (\p{L}+)$/u.exec(was.what)?.[1]; if (unit && per && unit !== per) { const article = /^(?:[aeiou]|hour)/.test(per) ? "an" : "a", last = t.messages.at(-1); return tell(t, content, `That line counts ${per}s${was.each ? `, at ${priceText(was.each, one.money, locale)} ${article} ${per}` : ""}. How many ${per}s were the ${numberText(String(many), locale)} ${unit}${many === 1 ? "" : "s"}? Say it as “it was 12 ${per}s”.`, options, one, last ? held.get(last) ?? {} : {}); }
    const free = one.lines.filter((line, n) => n !== at && line.each === "0" && /, free$/.test(line.what)).length, flat = !!was.each && (!was.many || was.many === "1") && !/ per \p{L}+$/u.test(was.what), price = was.each && priceText(was.each, one.money, locale);
    // "3 hours", under one price: that may be for all of them.
    if (flat && /^(?:hour|day|week|month)$/.test(unit)) return tell(t, content, `Is ${price} for all of it, or for each ${unit}?`, options, one, { asked: "whole", at, many, unit });
    const rest = many - free, what = unit && !/ per \p{L}+$/u.test(was.what) && was.what.trim() && !was.what.toLowerCase().includes(unit) ? `${was.what}, per ${unit}` : was.what; if (rest <= 0) return null;
    const made = change(one, { lines: one.lines.map((line, n) => n === at ? { ...line, many: kept(rest), what } : line) }); redraw(); const [question, asked] = asks(made), word = unit ? `${unit === "class" ? "classe" : unit === "box" ? "boxe" : unit}s` : "times";
    return tell(t, content, `${free ? `${many} ${word}, ${free} of them free: ` : ""}${told(made.lines[at], made)}.${comes(made)}${flat ? ` If ${price} was for all of it, say “${price} in total”.` : ""}${question}`, options, made, { asked, at });
  }
  function whole(one, { at, many, unit }, content, t, options) {
    const was = one.lines[at]; if (!was) return null; if (/\b(?:each|every|per|an? (?:hour|day|week|month)|the second)\b/i.test(content)) return change(one, { lines: one.lines.map((line, n) => n === at ? { ...line, many: kept(many), what: was.what.trim() ? `${was.what}, per ${unit}` : `Work, per ${unit}` } : line) }), redraw(), tell(t, content, `${told(find(one.id).lines[at], one)}.${comes(find(one.id))}${asks(find(one.id))[0]}`, options, find(one.id), { asked: asks(find(one.id))[1] });
    if (/\b(?:all|total|everything|whole|altogether|both|flat|the first)\b/i.test(content)) { const made = change(one, { lines: one.lines.map((line, n) => n === at ? { ...line, what: `${was.what.trim() || "Work"}, ${numberText(kept(many), locale)} ${unit}${many === 1 ? "" : "s"}` } : line) }); redraw(); return tell(t, content, `${told(made.lines[at], made)}.${comes(made)}${asks(made)[0]}`, options, made, { asked: asks(made)[1] }); }
    return null;
  }
  /** "Put that on the invoice": what was just said, when it did not get there by itself. */
  function that(one, content, t, options, here) {
    const last = t.messages.at(-1), before = t.messages.filter(({ role }) => role === "user").at(-1)?.content ?? "", tell2 = text => tell(t, content, text, options, one); if (last?.source === "invoice" && !held.get(last)?.asked && !/^Tell me|^However/.test(last.content)) return tell2("That stands on it already.");
    const again = before && !/^\s*(?:add|put|write|include) (?:that|this|it)\b/i.test(before) ? invoiceReal(before, { one, asked: "", today: book.today, owner: app.owner(), phone: app.phone() }) : null, older = again?.wish ?? (again?.set ? null : before ? parseInvoiceRequest(before, here) : null);
    if (again?.set) { change(one, again.set); redraw(); return tell2(again.say); } if (older?.action === "talk") { const answer = answerInvoice(older, book, { locale, words: app.words, listed: app.listed, fromName: app.owner() }); redraw(); return tell2(answer.text); }
    return tell2("Tell me the words for it, such as “add a note: thank you”, or “add $20 for gas”.");
  }
  /** Words to send to somebody who has not paid: she sends nothing herself. */
  function remind(one, say) {
    if (one.kind === "estimate") return say("That is an estimate, so nothing is owed on it yet."); if (one.paid) return say(`${one.to.trim() || "That one"} paid on ${dayOf(one.paid)}, so there is nothing to ask for.`); if (!hasPrice(one)) return say("What does it cost? Then I can write the words.", { asked: "price" });
    const to = one.to.trim(), name = !to ? "" : /^(?:the|mr|mrs|ms|miss|dr)\b/i.test(to) || !/^\p{L}+ \p{L}+$/u.test(to) ? to : to.split(" ")[0], late = book.isLate(one), got = gotOf(one) > 0n, from = one.from.trim() || app.owner();
    return say(["Here are words to send:", `Hi${name ? ` ${name}` : ""},`, `this is a friendly reminder about invoice ${one.number.trim()}. ${got ? `Thank you for the ${cash(gotOf(one), one)} so far. ${cash(leftOf(one), one)} is still open` : `${total(one)} is still open`}, and it ${late ? "was" : "is"} due ${one.days || late ? `on ${dayOf(dueDay(one))}` : "now"}.`, ...(one.pay.trim() ? [one.pay.trim()] : []), `Thank you!${from ? `\n${from}` : ""}`].join("\n\n"));
  }
  return { hear };
}
