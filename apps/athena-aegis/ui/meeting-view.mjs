/**
 * MEETING-1: live meeting notes. The microphone stays open until the owner
 * pauses or finishes; each thing said is written down on this device and its
 * sound is dropped. While the meeting goes on Athena reads what was said, a
 * part at a time, and picks out decisions, things to do and open questions.
 *
 * Whenever the microphone is open there is something on screen that says so:
 * this view's own bar, or the badge over any other screen.
 */
import { ghostLines } from "./ghost-lines.mjs";
import { ITEMS, LIMITS, LIVE_WORDS, addItems, askPrompt, clock, endPrompt, lasted, loadMeetings, meetingWork, nameOf, newMeeting, partEnd, partPrompt, readAnswer, readEnd, readPart, saveMeetings, unread } from "./meeting-source.mjs";
import { makeFile } from "./studio-files.mjs";
import { fileName, workMarkdown } from "./studio-source.mjs";
import { undoBeside } from "./undo-line.mjs";
import { troubleNext } from "./trouble.mjs";

const RETRY_MS = 4000;
const joined = pieces => { const all = new Uint8Array(pieces.reduce((sum, p) => sum + p.length, 0)); let at = 0; for (const p of pieces) { all.set(p, at); at += p.length; } return all; };

export function createMeeting(root, badge, host) {
  const document = root.ownerDocument, window = document.defaultView, home = badge.parentElement;
  const make = (tag, className = "", text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (text, act, className = "", label = "") => { const node = make("button", className, text); node.type = "button"; if (label) node.setAttribute("aria-label", label); node.addEventListener("click", act); return node; };
  const ui = Object.fromEntries([...root.querySelectorAll("[data-meeting]")].map(node => [node.dataset.meeting, node])), taken = undoBeside(ui.status);
  const tag = name => badge.querySelector(`[data-badge=${name}]`);
  let meetings = loadMeetings(host.storage()), work = null, saving = false;
  // The meeting being heard: `live` until it is finished, `ear` while open.
  let live = null, ear = null, since = 0, hearing = false, sound = [], began = 0, waiting = 0, line = Promise.resolve(), lock = null;
  let thinking = null, job = 0, drawn = 0, drawnFor = null, answer = null, asking = 0;

  const keep = () => { if (!saveMeetings(meetings, host.storage())) say("This device has no room left to keep this meeting. Save it as a file before closing.", "error"); };
  function say(text, tone = "") { taken.off(); ui.status.textContent = text; ui.status.dataset.tone = tone; }
  const elapsed = () => live ? live.seconds + (ear ? (Date.now() - since) / 1000 : 0) : work?.seconds ?? 0;

  // ── Hearing ─────────────────────────────────────────────────
  function openEar() {
    hearing = false; sound = []; since = Date.now();
    ear = host.openEar({
      speech() { hearing = true; began = elapsed(); sound = []; root.dataset.hearing = ""; },
      sound(bytes) { sound.push(bytes); },
      utterance(bytes) { const at = began; hearing = false; sound = []; delete root.dataset.hearing; hear(bytes, at); },
      failed(message) { bank(); ear = null; say(`${message} What was said so far is kept.`, "error"); host.info(message); render(); },
    });
    void window.navigator.wakeLock?.request("screen").then(got => { if (ear) lock = got; else void got.release(); }, () => {});
  }
  /** Add the time since the microphone opened to the meeting's length. */
  function bank() { if (live && since) live.seconds += (Date.now() - since) / 1000; since = 0; void lock?.release().catch(() => {}); lock = null; }
  function closeEar() {
    if (!ear) return;
    // Someone is mid-sentence: what they said so far still counts.
    if (hearing && sound.length) hear(joined(sound), began);
    bank(); ear.close(); ear = null; hearing = false; sound = []; delete root.dataset.hearing;
  }
  /** One thing said, written down in turn. The sound is dropped either way. */
  function hear(bytes, t) {
    // Her own voice is not part of the meeting.
    if (host.speaking()) return;
    const meeting = live; waiting++; renderBar();
    line = line.then(async () => {
      let entry = null;
      try { const text = String(await host.transcribe(bytes)).trim().slice(0, LIMITS.line); if (text) entry = { t, text }; }
      catch { entry = { t, text: "", gap: true }; }
      waiting--;
      // "Athena, mark that" is meant for her and not for the notes.
      if (entry?.text && meeting === live && host.order?.(entry.text)) entry = null;
      if (entry && meetings.includes(meeting)) {
        // Two lost stretches in a row are one gap.
        if (!(entry.gap && meeting.lines.at(-1)?.gap) && meeting.lines.length < LIMITS.lines) meeting.lines.push(entry);
        keep(); if (work === meeting) drawLines(); void think(meeting);
      }
      renderBar();
    });
  }

  // ── Her notes ───────────────────────────────────────────────
  /** One question to the model, asked again while it is busy elsewhere. */
  async function ask(prompt, still) {
    for (;;) {
      if (!still()) return null;
      const reply = host.modelReady() ? await host.ask(prompt) : null;
      if (!still()) return null;
      if (reply !== null) return reply;
      if (!live) say(host.modelReady() ? "Waiting for her to finish something else…" : "Her notes wait until her brain is loaded.");
      await host.wait(RETRY_MS);
    }
  }
  async function think(meeting) {
    if (thinking || meeting !== live && !meeting.closing || meeting === live && unread(meeting) < LIVE_WORDS) return;
    const mine = ++job, still = () => mine === job && meetings.includes(meeting); thinking = meeting; render();
    try {
      while (still() && meeting.read < meeting.lines.length && (meeting !== live || unread(meeting) >= LIVE_WORDS)) {
        if (meeting !== live) say(`Reading the meeting: ${clock(meeting.lines[meeting.read].t)} of ${clock(meeting.seconds)}`);
        const end = partEnd(meeting), reply = await ask(partPrompt(meeting, end), still);
        if (reply === null) return;
        addItems(meeting, readPart(reply, meeting, end)); meeting.read = end; keep(); if (work === meeting) { drawNotes(); drawTime(); }
      }
      if (still() && meeting !== live) {
        say("Writing the summary…");
        const reply = await ask(endPrompt(meeting), still); if (reply === null) return;
        const { title, summary } = readEnd(reply);
        if (summary) meeting.summary = summary; if (title && !meeting.title) meeting.title = title;
        meeting.done = true; keep(); say(summary ? "Your notes are ready. Change any words you like." : "Her notes are ready, without a summary. Press Write notes again to have her try once more.");
        host.finished?.(meeting);
      }
    } catch (error) { if (still()) say(`She could not finish the notes. ${troubleNext(error)}`, "error"); }
    finally { if (mine === job) { thinking = null; delete meeting.closing; render(); } }
  }
  function write(meeting) { if (thinking || live) return false; meeting.closing = true; meeting.done = false; void think(meeting); return true; }
  function again(meeting) { if (thinking || live) return; meeting.read = 0; meeting.items = meeting.items.filter(item => item.ticked); meeting.summary = ""; write(meeting); }
  function halt() { if (!thinking) return; job++; delete thinking.closing; thinking = null; host.stopAsking(); say("Stopped. What was said is kept."); render(); }

  // ── Start, pause, finish ────────────────────────────────────
  function start(meeting = null, title = "") {
    if (live) { show(live); return false; }
    const reason = host.cannotHear(); if (reason) { say(reason, "error"); render(); return false; }
    if (thinking) halt(); root.removeAttribute("data-more");
    if (!meeting) { meeting = newMeeting(Date.now(), window.crypto.randomUUID()); meetings.unshift(meeting); meetings = meetings.filter((m, i) => i < LIMITS.meetings); }
    if (title) meeting.title = title.slice(0, LIMITS.title);
    live = meeting; live.done = false; answer = null; host.quiet(); void host.warm();
    openEar(); show(live); say("Listening. Let everyone know that notes are being taken."); render(); tick(); return true;
  }
  function pause() { if (!live) return; if (ear) { closeEar(); say("Paused. The microphone is closed."); } else { const reason = host.cannotHear(); if (reason) return say(reason, "error"); host.quiet(); openEar(); say("Listening."); } keep(); render(); }
  /** Close the microphone, wait for the last words, then write the notes. */
  async function finish() {
    if (!live) return; const meeting = live;
    closeEar(); live = null; if (thinking) { job++; host.stopAsking(); thinking = null; } meeting.closing = true; say("Writing down the last words…"); keep(); render();
    await line;
    if (!meetings.includes(meeting)) return;
    if (!meeting.lines.length) { meetings = meetings.filter(m => m !== meeting); if (work === meeting) work = null; keep(); say("Nobody was heard, so there is nothing to keep."); render(); return; }
    // The owner may have carried on with it meanwhile.
    if (live === meeting) { delete meeting.closing; return; }
    void think(meeting); render();
  }
  function mark() { if (!live) return; const at = Math.max(0, live.lines.length - 1); if (!live.lines.length || live.marks.includes(at)) return; live.marks.push(at); keep(); if (work === live) { ui.lines.children[at]?.setAttribute("data-mark", ""); drawTime(); } say(`Marked ${clock(live.lines[at].t)}.`); }
  function remove(meeting) { if (meeting === live) return; if (thinking === meeting) halt(); meetings = meetings.filter(m => m !== meeting); if (work === meeting) work = meetings[0] ?? null; keep(); say("Deleted."); render(); }
  /** What was said about the notes in the chat changes them: kept, and drawn again. */
  function touched(meeting) { keep(); if (work === meeting) drawnFor = null; render(); }
  /** Something the owner adds: it stands in the notes, and as a note of theirs among what was said. */
  function note(meeting, item) { meeting.lines.push({ t: meeting === live ? elapsed() : meeting.seconds, text: `Note: ${item.who ? `${item.who}: ` : ""}${item.text}`.slice(0, LIMITS.line) }); if (meeting.read === meeting.lines.length - 1) meeting.read++; meeting.items.push({ ...item, text: item.text.slice(0, LIMITS.item), line: meeting.lines.length - 1 }); }
  /** @returns {string} what is in the way, or nothing */
  function hold(yes) { if (!live || yes === !ear) return ""; if (!yes) { const reason = host.cannotHear(); if (reason) return reason; } pause(); return ""; }
  function toss(meeting) { if (meeting === live) { closeEar(); live = null; if (thinking) halt(); } remove(meeting); }
  function putBack(meeting, at) { meetings = meetings.toSpliced(at, 0, meeting); keep(); render(); }
  function forget() { if (live || waiting) return false; if (thinking) halt(); meetings = []; work = null; render(); return true; }

  // ── Drawing ─────────────────────────────────────────────────
  function editable(node, label, put) {
    node.contentEditable = "plaintext-only"; if (node.contentEditable !== "plaintext-only") node.contentEditable = "true";
    node.setAttribute("role", "textbox"); node.setAttribute("aria-label", label); const before = node.textContent;
    node.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Enter" && !e.isComposing || e.key === "Escape") { e.preventDefault(); if (e.key === "Escape") node.textContent = before; node.blur(); } });
    node.addEventListener("blur", () => { const words = node.textContent.replace(/\s+/g, " ").trim(); if (words === before) return; if (!words && label !== "Who" && label !== "By when") { node.textContent = before; return; } put(words); keep(); });
    return node;
  }
  const jump = at => { root.dataset.show = "words"; renderTabs(); const node = ui.lines.children[at]; if (!node) return; node.scrollIntoView({ block: "center", behavior: host.motion() ? "smooth" : "auto" }); for (const old of ui.lines.querySelectorAll("[data-here]")) old.removeAttribute("data-here"); node.setAttribute("data-here", ""); };
  const moment = at => button(clock(work.lines[at]?.t ?? 0), () => jump(at), "meeting-when", `Go to ${clock(work.lines[at]?.t ?? 0)} in what was said`);
  function drawLines() {
    if (drawnFor !== work) { ui.lines.replaceChildren(); drawn = 0; drawnFor = work; }
    const box = ui.lines, low = box.scrollHeight - box.scrollTop - box.clientHeight < 90, meeting = work;
    for (; meeting && drawn < meeting.lines.length; drawn++) {
      const entry = meeting.lines[drawn], node = make("li"); node.toggleAttribute("data-mark", meeting.marks.includes(drawn)); node.append(make("time", "", clock(entry.t)));
      if (entry.gap) { node.append(make("span", "meeting-gap", "This could not be heard.")); } else node.append(editable(make("span", "", entry.text), `Said at ${clock(entry.t)}`, words => { entry.text = words.slice(0, LIMITS.line); }));
      box.append(node);
    }
    if (low && live === work) box.scrollTop = box.scrollHeight;
    ui.quiet.hidden = !!work?.lines.length; drawTime();
  }
  /** NO-SLIP-1: one line of the notes goes, and one press has it back where it stood. */
  function takeOut(meeting, item) {
    const at = meeting.items.indexOf(item), draw = () => { keep(); drawNotes(); drawTime(); }; meeting.items = meeting.items.filter(i => i !== item); draw(); say("Taken out.");
    taken.offer(() => { if (!meetings.includes(meeting)) return; meeting.items = meeting.items.toSpliced(at, 0, item); say(""); draw(); });
  }
  function drawNotes() {
    if (ui.notes.contains(document.activeElement) && document.activeElement.isContentEditable) { document.activeElement.addEventListener("blur", () => drawNotes(), { once: true }); return; }
    ui.notes.replaceChildren(); if (!work) return; const meeting = work;
    const title = editable(make("h3", "", nameOf(meeting)), "Title", words => { meeting.title = words.slice(0, LIMITS.title); renderList(); });
    ui.notes.append(title, make("p", "meeting-date", `${new Date(meeting.at).toLocaleString(undefined, { dateStyle: "long", timeStyle: "short" })}${meeting === live ? "" : `, ${lasted(meeting.seconds)}`}`));
    if (answer?.meeting === meeting) {
      const box = make("section", "meeting-answer"), words = make("p"); box.append(make("strong", "", answer.question), words); box.setAttribute("role", "status");
      if (!answer.parts) words.textContent = "Looking through what was said…"; else for (const part of answer.parts) words.append(typeof part === "string" ? part : moment(part.line));
      box.append(button("×", () => { answer = null; asking++; drawNotes(); }, "meeting-drop", "Close this answer")); ui.notes.append(box);
    }
    if (meeting.summary) ui.notes.append(editable(make("p", "meeting-summary", meeting.summary), "Summary", words => { meeting.summary = words.slice(0, LIMITS.summary); }));
    else if (thinking === meeting && meeting !== live) ui.notes.append(ghostLines(document, "few"));
    for (const [kind, name] of Object.entries(ITEMS)) {
      const items = meeting.items.filter(item => item.kind === kind); if (!items.length) continue;
      const list = make("ul"); list.dataset.kind = kind;
      for (const item of items) {
        const row = make("li"), body = make("div");
        if (kind === "todo") { const tick = make("input"); tick.type = "checkbox"; tick.checked = item.ticked; tick.setAttribute("aria-label", `Done: ${item.text}`); tick.addEventListener("change", () => { item.ticked = tick.checked; keep(); }); row.append(tick); }
        body.append(editable(make("span", "", item.text), name, words => { item.text = words.slice(0, LIMITS.item); }));
        if (kind === "todo") { const more = make("small"); if (item.who) more.append(editable(make("b", "", item.who), "Who", words => { item.who = words.slice(0, 60); })); if (item.when) more.append(make("i", "", "by "), editable(make("b", "", item.when), "By when", words => { item.when = words.slice(0, 60); })); if (more.childNodes.length) body.append(more); }
        row.append(body, moment(item.line), button("×", () => takeOut(meeting, item), "meeting-drop", `Remove: ${item.text}`)); list.append(row);
      }
      const head = make("h4", "", name); head.dataset.kind = kind; ui.notes.append(head, list);
    }
    if (!meeting.items.length && !meeting.summary) ui.notes.append(make("p", "meeting-none", meeting === live ? "Decisions, things to do and open questions appear here while you talk." : thinking === meeting || meeting.closing ? "She is reading what was said." : meeting.done ? "She found nothing that needed noting." : "She has not written notes for this meeting yet."));
    // NOTES-3D-1: while nothing is noted yet, the sheet shows what it waits for.
    if (!meeting.items.length && !meeting.summary && !meeting.done) { const wait = make("ul", "meeting-await"); wait.setAttribute("aria-hidden", "true"); for (const kind of ["decision", "todo", "question"]) { const row = make("li", "", ITEMS[kind]); row.dataset.kind = kind; wait.append(row); } ui.notes.append(wait); }
  }
  /** Put the list of meetings away on a narrow screen. */
  function shut() { root.removeAttribute("data-browse"); ui.browse.setAttribute("aria-pressed", "false"); }
  function renderList() {
    ui.list.replaceChildren(...meetings.map(meeting => {
      const item = make("li"), open = button("", () => { show(meeting); shut(); }, "pulse-story");
      open.setAttribute("aria-pressed", String(meeting === work)); open.append(make("strong", "", nameOf(meeting)), make("small", "", meeting === live ? ear ? "Listening now" : "Paused" : `${new Date(meeting.at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}, ${lasted(meeting.seconds)}`));
      item.append(open); return item;
    }));
    ui.none.hidden = meetings.length > 0;
  }
  function renderTabs() { for (const name of ["notes", "words"]) ui[`tab-${name}`].setAttribute("aria-pressed", String((root.dataset.show ?? "notes") === name)); }
  function renderBar() {
    const time = clock(elapsed()), state = !live ? "" : ear ? "Taking notes" : "Notes paused";
    ui.time.textContent = time; ui.behind.textContent = waiting > 1 ? `Writing down ${waiting} more` : "";
    tag("state").textContent = state; tag("time").textContent = time; badge.dataset.on = ear ? "" : "off"; if (!ear) delete badge.dataset.on;
  }
  /** A phone shows what comes next, and the rest behind this button. */
  function more() { const node = button("More", () => node.setAttribute("aria-expanded", String(root.toggleAttribute("data-more"))), "meeting-more"); node.setAttribute("aria-expanded", String(root.hasAttribute("data-more"))); return node; }
  function renderFoot() {
    const mine = work && work === live;
    ui.live.hidden = !mine; ui.live.dataset.on = ear ? "" : "off";
    ui.tools.replaceChildren(...(mine
      ? [button("Mark this", mark), button(ear ? "Pause" : "Go on listening", pause), button("Finish", () => void finish(), "meeting-gold")]
      : !work ? [] : [
        ...(thinking === work || work.closing ? [button("Stop", halt)] : [work.done ? button("Write notes again", () => again(work), "meeting-rest") : button("Write notes", () => write(work), "meeting-gold")]),
        button("Carry on listening", () => start(work), "meeting-rest"), button("Copy", () => void copy()), more(), button("Save as text", () => void store("md"), "meeting-rest"), button("Save as Word", () => void store("docx"), work.done ? "meeting-gold" : "meeting-rest"), button("Delete", sure, "meeting-rest")]));
    for (const node of ui.tools.children) if (saving || live && !mine && /^(?:Write|Carry)/.test(node.textContent)) node.disabled = true;
  }
  /** Deleting cannot be undone, so it asks once. */
  function sure(event) { const node = event.currentTarget; if (node.dataset.sure !== undefined) return remove(work); node.dataset.sure = ""; node.textContent = "Delete for good?"; node.addEventListener("blur", renderFoot, { once: true }); }
  function render() {
    root.toggleAttribute("data-live", !!live && work === live); root.toggleAttribute("data-open-ear", !!ear);
    ui.welcome.hidden = !!work; ui.stage.hidden = ui.foot.hidden = !work; ui.ask.disabled = ui.send.disabled = !work;
    renderList(); renderTabs(); renderFoot(); renderBar(); drawLines(); drawNotes(); place(); host.changed?.();
  }
  // The meeting as one line of starlight: a bar for each thing said, gold
  // where something was decided or is to be done.
  let frame = 0;
  function drawTime() {
    const canvas = ui.canvas, meeting = work; if (!root.open || !meeting) return;
    const ratio = Math.min(2, window.devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight; if (!w) return;
    if (canvas.width !== Math.round(w * ratio)) canvas.width = Math.round(w * ratio); if (canvas.height !== Math.round(h * ratio)) canvas.height = Math.round(h * ratio);
    const g = canvas.getContext("2d"), long = Math.max(60, elapsed()) * (meeting === live ? 1.04 : 1), x = t => 6 + t / long * (w - 12), base = h * .6;
    g.setTransform(ratio, 0, 0, ratio, 0, 0); g.clearRect(0, 0, w, h);
    g.fillStyle = "#62e5ff30"; g.fillRect(6, base, w - 12, 1);
    // NOTES-3D-1: bars of blue glass, lit from above, each with its reflection under the line.
    const rise = g.createLinearGradient(0, 6, 0, base), fall = g.createLinearGradient(0, base, 0, h); rise.addColorStop(0, "#e6fbff"); rise.addColorStop(.35, "#6fdcff"); rise.addColorStop(1, "#1f6dff"); fall.addColorStop(0, "#3f9dff80"); fall.addColorStop(1, "#3f9dff00");
    const wide = Math.max(2.4, Math.min(w > 500 ? 7 : 4.5, (w - 12) / Math.max(1, meeting.lines.length) * .34));
    const step = Math.max(1, Math.ceil(meeting.lines.length / w * 2));
    meeting.lines.forEach((entry, i) => {
      if (i % step) return; const size = entry.gap ? 3 : 8 + Math.min(1, entry.text.length / 90) * (base - 26), at = x(entry.t);
      g.fillStyle = entry.gap ? "#8fa3b1b0" : rise; g.beginPath(); g.roundRect(at, base - size, wide, size, [wide / 2, wide / 2, 0, 0]); g.fill();
      if (!entry.gap) { g.fillStyle = fall; g.beginPath(); g.roundRect(at, base + 2, wide, size * .5, [0, 0, wide / 2, wide / 2]); g.fill(); }
    });
    const star = (at, size, color) => { g.fillStyle = color; g.shadowColor = color; g.shadowBlur = 9; g.beginPath(); for (let k = 0; k < 8; k++) { const r = k % 2 ? size * .34 : size, a = k * Math.PI / 4; g.lineTo(at + Math.sin(a) * r, 9 - Math.cos(a) * r); } g.fill(); g.shadowBlur = 0; };
    for (const item of meeting.items) if (item.kind !== "point") star(x(meeting.lines[item.line].t), 6.5, item.kind === "question" ? "#9fdcff" : "#f3d28c");
    for (const at of meeting.marks) if (meeting.lines[at]) star(x(meeting.lines[at].t), 7.5, "#ffffff");
    if (meeting === live && ear) {
      const now = x(elapsed()), loud = Math.min(1, ear.level * 9), reach = Math.min(12 + loud * 24, h - base), glow = g.createRadialGradient(now, base, 0, now, base, reach);
      glow.addColorStop(0, "#ffffff"); glow.addColorStop(.18, "#9ff0ff"); glow.addColorStop(1, "#62e5ff00"); g.fillStyle = glow; g.fillRect(now - 40, 0, 80, h);
    }
  }
  /** While the microphone is open the clock and the light move. */
  function tick() {
    window.cancelAnimationFrame(frame); let last = 0;
    const go = now => { if (!live) return; if (now - last > (host.motion() ? 45 : 500)) { last = now; if (root.open && work === live) { drawTime(); ui.live.style.setProperty("--loud", ear ? Math.min(1, ear.level * 9).toFixed(2) : "0"); } renderBar(); } frame = window.requestAnimationFrame(go); };
    frame = window.requestAnimationFrame(go);
  }
  // An open view makes the rest of the page inert, so the badge moves into it.
  function place() {
    const open = [...document.querySelectorAll("dialog[open]")], over = open.at(-1);
    badge.hidden = !live || root.open && over === root && work === live; badge.ownerDocument.documentElement.toggleAttribute?.("data-noting", !badge.hidden);
    const parent = over ?? home; if (badge.parentElement !== parent) parent.append(badge);
    badge.dataset.over = over ? "view" : "home";
  }
  new window.MutationObserver(() => { if (live) place(); }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ["open"] });

  // ── Files and questions ─────────────────────────────────────
  async function store(ext) {
    if (!work) return; saving = true; renderFoot(); say("Making the file…"); const file = meetingWork(work);
    try { const saved = await host.save(fileName(file, ext), await makeFile(file, ext)); say(saved ? `Saved ${saved}.` : "Not saved."); }
    catch (error) { say(`The file could not be saved. ${troubleNext(error)}`, "error"); }
    saving = false; renderFoot(); return ui.status.textContent;
  }
  async function copy() { const file = meetingWork(work); try { await host.copy(workMarkdown({ ...file, pieces: file.pieces.slice(0, -1) })); say("Copied the notes."); return true; } catch { say("Copying did not work here.", "error"); return false; } }
  /** Answer from one meeting. Resolves to plain words for the chat. */
  async function question(words, meeting = work) {
    if (!meeting?.lines.length) return "Nothing has been written down yet.";
    const mine = ++asking, box = { meeting, question: words, parts: null }, still = () => mine === asking && meetings.includes(meeting); answer = box; if (work === meeting) drawNotes();
    try {
      const reply = await ask(askPrompt(meeting, words), still); if (reply === null) return null;
      box.parts = readAnswer(reply, meeting);
    } catch (error) { box.parts = [`She could not answer. ${troubleNext(error)}`]; }
    if (work === meeting) drawNotes();
    return box.parts.map(part => typeof part === "string" ? part : ` (${clock(meeting.lines[part.line].t)})`).join("");
  }

  function show(meeting) { if (work !== meeting) { work = meeting; root.removeAttribute("data-more"); if (!live) say(""); } render(); }
  function open(request = null) {
    if (!root.open) root.showModal();
    if (!work || live || request?.ask || request?.id) work = request?.id && meetings.find(one => one.id === request.id) || live || meetings[0] || null;
    if (request?.ask) { if (live !== work) say(""); render(); return question(request.ask); }
    render(); ui.title.focus(); drawTime();
    if (request?.words || request?.line >= 0) { root.dataset.show = "words"; renderTabs(); if (request.line >= 0) jump(request.line); }
    else if (request?.show) { root.dataset.show = "notes"; renderTabs(); }
    if (request?.do === "start") return start(null, request.title);
    if (request?.do === "stop") { void finish(); }
    return null;
  }
  /** What can be read out of the notes, or done with them, needs no model. */
  function byRule(words) { const meeting = work; if (!thinking && !live) say(""); const text = host.hear?.(words, meeting); if (!text) return false; asking++; if (work !== meeting || !meetings.includes(meeting)) { say(text); return true; } // The time behind what was said goes to that place, as in an answer of hers.
    const parts = text.split(/(?<=” )\((\d+:\d\d(?::\d\d)?)\)/).map((part, at) => { const line = at % 2 ? meeting.lines.findIndex(({ t, gap }) => !gap && clock(t) === part) : -1; return at % 2 ? (line < 0 ? `(${part})` : { line }) : part; });
    answer = { meeting, question: words, parts }; drawNotes(); return true; }
  ui.start.addEventListener("click", () => start()); ui.fresh.addEventListener("click", () => { shut(); start(); });
  ui.form.addEventListener("submit", e => { e.preventDefault(); const words = ui.ask.value.trim(); if (!words || !work) return; shut(); if (host.screen(words)) return say("Aegis stopped that question. Ask it another way.", "aegis"); ui.ask.value = ""; root.dataset.show = "notes"; renderTabs(); if (!byRule(words)) void question(words); ui.notes.scrollTop = 0; });
  for (const name of ["notes", "words"]) ui[`tab-${name}`].addEventListener("click", () => { root.dataset.show = name; renderTabs(); });
  ui.browse.addEventListener("click", () => ui.browse.setAttribute("aria-pressed", String(root.toggleAttribute("data-browse"))));
  ui.close.addEventListener("click", () => root.close());
  ui.canvas.addEventListener("click", e => { if (!work?.lines.length) return; const box = ui.canvas.getBoundingClientRect(), t = (e.clientX - box.left - 6) / (box.width - 12) * Math.max(60, elapsed()); let near = 0; work.lines.forEach((entry, i) => { if (Math.abs(entry.t - t) < Math.abs(work.lines[near].t - t)) near = i; }); jump(near); });
  new window.ResizeObserver(() => drawTime()).observe(ui.canvas);
  // Its buttons take one row or two: the sheets end where they begin.
  new window.ResizeObserver(() => { if (ui.foot.offsetHeight) root.style.setProperty("--foot-h", `${ui.foot.offsetHeight}px`); }).observe(ui.foot);
  tag("open").addEventListener("click", () => { for (const node of document.querySelectorAll("dialog[open]")) if (node !== root) node.close(); open(); });
  render();
  return Object.freeze({
    open, forget, question, touched, note, hold, toss, putBack, mark, write: meeting => write(meeting),
    copy(meeting) { show(meeting); return copy(); }, store(meeting, ext) { show(meeting); return store(ext); },
    /** The meeting being heard, also while it is paused. */
    get hearing() { return live; }, get paused() { return !!live && !ear; }, get seconds() { return elapsed(); }, get listening() { return !!ear; }, get live() { return !!live; }, get any() { return meetings.some(m => m.lines.length); }, get all() { return meetings; }, get latest() { return live ?? meetings[0] ?? null; }, get isOpen() { return root.open; }, get status() { return ui.status.textContent; } });
}
