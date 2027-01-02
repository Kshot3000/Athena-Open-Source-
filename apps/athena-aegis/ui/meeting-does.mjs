/**
 * MEETING-REAL-1: does what was said about the meeting notes, in the chat, in
 * the question field of the page, and spoken to her while she listens
 * ("Athena, stop taking notes"). meeting-real.mjs reads it.
 */
import { letterOf, meetingReal, swapIn, tasksOf } from "./meeting-real.mjs";
import { clock, meetingWork, nameOf } from "./meeting-source.mjs";
import { row, titleOf } from "./meeting-told.mjs";
import { inWords } from "./list-words.mjs";
import { workMarkdown } from "./studio-source.mjs";

const CALLED = /^(?:(?:hey|hi|ok|okay)[,.! ]+)?ath[ei]na\b[,.!? ]*(.+)$/is, BY_VOICE = new Set(["pause", "finish", "mark", "name", "add"]);

/**
 * @param app {answerLocally, meeting, lately: WeakMap of her messages, lists, letter({subject, text, to}), linked(), print(title, markdown) or null, finish(message, words), ask(content, chat, options, {ask, id})}
 */
export function meetingTalking(app) {
  const { meeting, lately, lists } = app; let onPage = null;
  const given = (held, more) => ({ all: meeting.all, live: meeting.hearing, paused: meeting.paused, seconds: meeting.seconds, planned: app.planned, lately: held, now: new Date(), ...more });
  const byId = id => meeting.all.find(one => one.id === id) ?? null;
  /** The notes as they were, for "undo". While she listens new lines come in, so only the words she changed go back. */
  function keeping(one) { const was = structuredClone({ title: one.title, summary: one.summary, lines: one.lines, items: one.items, read: one.read }), live = one === meeting.hearing; return live ? null : () => { Object.assign(one, was); meeting.touched(one); return `As it was before: ${titleOf(one, new Date())}.`; }; }

  /** Carries out what was read. @returns {{ text, more?, show? }} the answer, and what is known of it for the next sentence */
  function carry(hit, held) {
    const now = new Date(), one = byId(hit.id), after = (text, more = {}) => ({ text, more: { id: hit.id, ...more } });
    if (hit.say && !hit.do) return after(hit.say, hit);
    if (hit.do === "start") { const got = meeting.open({ do: "start", title: hit.title }), live = meeting.hearing; return got && live ? { text: `I'm taking notes${hit.title ? ` of “${hit.title}”` : ""}. Say or press “Finish” when it is over.`, more: { id: live.id, just: "start" } } : { text: meeting.status }; }
    if (hit.do === "pause" || hit.do === "go") { const wrong = meeting.hold(hit.do === "pause"); return after(wrong || hit.say); }
    if (hit.do === "finish") { meeting.open({ do: "stop" }); return after(hit.say); }
    if (hit.do === "undo") { const words = held?.undo?.() ?? "There is nothing to put back."; return after(words, { undo: null }); }
    if (hit.do === "toss") {
      if (!hit.sure) return after(`Delete the notes of ${titleOf(one, now)}? Everything that was written down goes with them. Say “yes”, and they are gone.`, { asking: "toss" });
      if (one === meeting.hearing) { meeting.toss(one); return { text: "The microphone is closed, and nothing was kept." }; }
      const at = meeting.all.indexOf(one), name = titleOf(one, now); meeting.toss(one); return { text: `Deleted: ${name}. Say “undo” if that was a mistake.`, more: { id: "", undo() { meeting.putBack(one, at); return `It is back: ${name}.`; } } };
    }
    if (!one) return { text: "Those notes are gone already." };
    if (hit.do === "mark") { const at = one.lines.length - 1; if (at < 0) return after("Nothing is written down yet that I could mark."); meeting.mark(); return after(one.lines[at].gap ? "Marked. That part could not be heard." : `Marked: “${one.lines[at].text}” (${clock(one.lines[at].t)}).`); }
    const undo = keeping(one), done = (text, more = {}) => { meeting.touched(one); return after(text, { ...more, ...(undo ? { undo } : {}) }); };
    if (hit.do === "name") { one.title = hit.name.slice(0, 90); return done(`It is called “${one.title}” now.`); }
    if (hit.do === "add") { meeting.note(one, hit.item); return done(`It stands in the notes now: “${row(hit.item)}”.`, { about: hit.item.kind }); }
    if (hit.do === "tick") { const names = hit.rows.map(({ text }) => text); for (const item of one.items) if (hit.rows.includes(item)) item.ticked = true; const left = tasksOf(one).length; return done(`Ticked off: ${inWords(names)}. ${left ? `${left} more ${left === 1 ? "thing is" : "things are"} left to do.` : "Nothing is left to do in these notes."}`, { about: "todo" }); }
    if (hit.do === "drop") { one.items = one.items.filter(item => !hit.rows.includes(item)); return done(`Taken out: “${hit.rows[0].text}”. What was said stays under “What was said”.`); }
    if (hit.do === "swap") { swapIn(one, hit); return done(`“${hit.out}” is “${hit.into}” now${hit.count > 1 ? `, in ${hit.count} places` : ""}.`); }
    if (hit.do === "write") { if (!meeting.write(one)) return after("I am still writing the notes of that one. They stand on its page when they are ready."); return { ...after(`The notes of ${titleOf(one, now)} were never finished. I am writing them now, and they stand on its page when they are ready.`), show: () => meeting.open({ id: one.id, show: true }) }; }
    if (hit.do === "tasks") {
      const rows = tasksOf(one, hit.who), got = lists.add("todo", rows.map(row).map(text => text.slice(0, 160))), new1 = got.added.length; if (got.full && !new1) return after("Your to-do list is full.");
      const names = (new1 ? got.added : got.again).map(text => `- ${text}`).join("\n"); return after(new1 ? `I put ${new1 === 1 ? "this" : `these ${new1}`} on your to-do list:\n\n${names}` : `${rows.length === 1 ? "It is" : "They are"} on your to-do list already:\n\n${names}`, { about: "todo", ...(new1 ? { undo: () => lists.undo()?.words ?? "That is no longer possible." } : {}) });
    }
    if (hit.do === "letter") {
      const letter = letterOf(one, now, hit.to); if (!hit.send) return after(`Subject: ${letter.subject}\n\n${letter.text}`, { about: "letter" });
      void app.letter({ ...letter, to: hit.to }); return after(app.linked() ? `The notes are in a letter to ${hit.to} now. Look it over: nothing is sent until you press Send.` : "Link your email once, and the notes open as a letter. Nothing is sent until you press Send.");
    }
    if (hit.do === "copy") { return { ...after(`The notes of ${titleOf(one, now)} are copied. Paste them where you need them.`), later: meeting.copy(one).then(right => (right ? "" : "Copying did not work on this device. Open the notes and mark the words by hand.")) }; }
    if (hit.do === "print" || hit.do === "file" && hit.kind === "pdf") {
      if (!app.print) return after(hit.do === "print" ? "Printing works on the PC. Here I can save the notes as a Word file: say “save it as Word”." : "A PDF is made on the PC. Here I can save the notes as a Word file: say “save it as Word”.");
      app.print(nameOf(one), workMarkdown(meetingWork(one))); return after(hit.do === "print" ? "The print window is open. Choose the printer there and press Print." : "The print window is open. Choose “Save as PDF” there as the printer.");
    }
    if (hit.do === "file") { return { ...after(`I am saving the notes of ${titleOf(one, now)} as a ${hit.kind === "md" ? "text" : "Word"} file.`), later: meeting.store(one, hit.kind) }; }
    if (hit.do === "words") return { ...after(hit.say, { about: "read" }), show: () => meeting.open({ id: one.id, words: true }) };
    if (hit.do === "say") return after(hit.say, { about: hit.about });
    if (hit.do === "open") return { ...after(hit.text, { about: "open" }), show: () => meeting.open({ id: one.id, line: hit.line, show: true }) };
    return null;
  }

  return {
    /** @returns {boolean} whether it was about the meeting notes */
    hear(content, said, chat, options) {
      const last = chat.messages.at(-1), held = lately.get(last) ?? null; let before = null;
      // One sentence for somebody else does not end the talk about a meeting.
      if (!held && !meeting.isOpen) for (const each of chat.messages.slice(-6).reverse()) { if (each.role !== "assistant") continue; before = lately.get(each) ?? null; if (before || each.source) break; }
      if (!held && !before && !meeting.any && !meeting.hearing && !/\b(?:notes?|minutes|listen|write|transcri\w+|meetings?|zoom|call|teams)\b/i.test(content)) return false;
      const here = given(held ?? before, { near: !!(held || before || meeting.isOpen), quiet: !last?.source || last.source === "meeting" });
      const hit = meetingReal(content, here) ?? (said && said !== content ? meetingReal(said, here) : null); if (!hit) return false;
      // Further back, "it" is no longer the meeting.
      if (before && !meeting.hearing && (/\b(?:it|this|them|that(?:'s| is)|that$)\b|\bthat[.?!]*$/i.test(content) && !/\bsum\b/i.test(content) || hit.do === "ask")) return false;
      if (hit.do === "ask") { app.ask(content, chat, options, { ask: hit.question, id: hit.id }); lately.set(chat.messages.at(-1), { ...pass(held), id: hit.id, about: "ask" }); return true; }
      const told = carry(hit, held); if (!told) return false;
      app.answerLocally(chat, content, told.text, "meeting", options); if (told.more) lately.set(chat.messages.at(-1), { ...pass(held), ...told.more }); told.show?.();
      if (told.later) { const message = chat.messages.at(-1); void told.later.then(words => { if (words) app.finish(message, words); }); } return true;
    },
    /** The question field of the page. @returns {string|null} her answer, or null when her model has to look */
    onPage(words, one) {
      if (onPage?.id !== one.id) onPage = { id: one.id }; const hit = meetingReal(words, given(onPage, { near: true, quiet: true, page: true })); if (!hit || hit.do === "ask") return null;
      const told = carry(hit, onPage); if (!told) return null; if (told.more) onPage = { ...pass(onPage), id: one.id, ...told.more }; told.show?.(); return told.text.replace(/^- /gm, "• ");
    },
    /** "Athena, mark that", heard by the open microphone: done, and not written down. */
    byVoice(words) {
      const order = CALLED.exec(words)?.[1]; if (!order) return false; const hit = meetingReal(order, given(null, { near: true, quiet: true })); if (!hit || !BY_VOICE.has(hit.do)) return false;
      carry(hit, null); return true;
    },
  };
  function pass(held) { return held ? { ...(held.listed ? { listed: held.listed } : {}), ...(held.who ? { who: held.who } : {}), ...(held.undo ? { undo: held.undo } : {}) } : {}; }
}
