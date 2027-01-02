/**
 * TRANSLATE-1: two people, two languages, Athena between them. Each half of
 * the screen is written in one person's language and can face that person.
 *
 * TRANSLATE-LOOK-1: whoever speaks, types or presses does it in their own half,
 * so the language is never asked for twice.
 *
 * TRANSLATE-TALK-1: what one person said and what the other one hears are two
 * cards. Beside each other on a PC, they stand at one height and scroll together.
 *
 * She listens while the view is open and started, works out which of the two
 * languages was spoken, translates it and says it aloud. While she speaks,
 * what the microphone hears is dropped, so she never translates herself.
 */
import { LANGUAGES, LIMITS, loadPair, packSound, readTranslation, sameFigures, savePair, settlePair, speechParts, talkWork, translatePrompt } from "./translate-source.mjs";
import { ORB, createOrb } from "./light-orb.mjs";
import { CORE_LOOKS, blendLook } from "./olympus-state.mjs";
import { makeFile } from "./studio-files.mjs";
import { fileName } from "./studio-source.mjs";
import { plainTrouble, troubleNext } from "./trouble.mjs";

export function createTranslator(root, host) {
  const document = root.ownerDocument, window = document.defaultView;
  const make = (tag, className = "", text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const ui = Object.fromEntries([...root.querySelectorAll("[data-translate]")].map(node => [node.dataset.translate, node]));
  const sides = [...root.querySelectorAll("[data-side]")].map(node => Object.fromEntries([["root", node], ...[...node.querySelectorAll("[data-part]")].map(part => [part.dataset.part, part])]));
  let pair = loadPair(host.storage()), turns = [], began = 0, can = { ready: false, hears: [], speaks: [], reason: "" };
  let ear = null, only = null, work = Promise.resolve(), job = 0, waiting = 0, doing = "", flow = null, now = null, aloud = true, saving = false, lock = null, before = null;

  const other = code => pair[0] === code ? pair[1] : pair[0];
  function say(text, tone = "", back = null) { before = back; ui.undo.hidden = !back; ui.status.textContent = text; ui.status.dataset.tone = tone; root.toggleAttribute("data-tells", !!text); renderGet(); }
  /** What is missing is offered for as long as the line about it stands. */
  function renderGet() { ui.get.hidden = ui.meanwhile.hidden = can.ready || !/Downloads/.test(can.reason) || ui.status.textContent !== can.reason; root.toggleAttribute("data-needs", !ui.get.hidden); }

  // ── One thing said ──────────────────────────────────────────
  /** In turn: hear it, translate it, say it. Newer words wait. */
  function next(task) { const mine = job; waiting++; work = work.then(async () => { try { if (mine === job) await task(() => mine === job); } catch (error) { if (mine === job) say(plainTrouble(error), "error"); } finally { waiting--; if (mine === job) { doing = ""; flow = now = null; renderState(); renderFoot(); } } }); return work; }
  function heard(bytes) {
    const codes = only ? [only] : pair; if (only) { only = null; renderState(); }
    void next(async still => {
      const got = await host.hear(packSound(codes, bytes)); if (!still() || !got?.text || !pair.includes(got.lang)) return;
      await turn(got.text.slice(0, LIMITS.words), got.lang, still);
    });
  }
  async function turn(words, from, still, old = null) {
    const to = other(from), entry = old ?? { from, to, words, other: "" };
    if (old) Object.assign(old, { words, other: "" }); else { if (!turns.length) began = Date.now(); turns.push(entry); if (turns.length > LIMITS.turns) turns.shift(); }
    doing = "translating"; flow = { from, to }; now = entry; say(""); draw(); renderState(); renderFoot();
    const at = turns.indexOf(entry), prompt = translatePrompt(words, from, to, turns.slice(Math.max(0, at - 3), at).filter(t => t.other));
    let reply = null;
    while (still() && reply === null) { if (!host.modelReady()) { say("Her brain is not loaded yet. The translation waits for it."); await host.wait(1500); continue; } reply = await host.ask(prompt); if (reply === null) await host.wait(700); }
    if (!still()) return;
    entry.other = readTranslation(reply, to); if (!entry.other) { entry.failed = true; draw(); throw new Error("She could not translate that. Say it another way."); }
    entry.failed = false; entry.check = !sameFigures(words, entry.other); say(""); draw();
    if (aloud) await speak(entry.other, to, still);
  }
  async function speak(text, code, still) {
    if (!can.speaks.includes(code)) return;
    doing = "speaking"; flow = { from: other(code), to: code }; renderState();
    // Another way of listening starts afresh: her own words are forgotten.
    ear?.open("over");
    try { await host.speak(speechParts(text), code); if (still()) await host.wait(250); } catch { if (still()) say("Her voice stopped working, so read the words instead.", "error"); }
    ear?.open("name");
  }
  function again(entry, code) { const text = entry.from === code ? entry.words : entry.other; if (text) void next(still => { now = entry; return speak(text, code, still); }); }
  function fix(entry, words) { void next(still => turn(words, entry.from, still, entry)); }
  function typed(words, from) { void next(still => turn(words.slice(0, LIMITS.words), from, still)); }

  // ── The microphone ──────────────────────────────────────────
  async function start(code = null) {
    if (ear) { only = only === code ? null : code; renderState(); return; }
    if (!can.ready) { say(can.reason, "error"); return; }
    const reason = host.cannotListen(); if (reason) return say(reason, "error");
    host.quiet(); only = code; say("");
    ear = host.openEar({ speech() { if (doing !== "speaking") root.dataset.hearing = ""; }, utterance(bytes) { delete root.dataset.hearing; if (doing !== "speaking") heard(bytes); }, failed(message) { ear = null; stop(); say(message, "error"); } });
    void host.warm(true); void window.navigator.wakeLock?.request("screen").then(got => { if (ear) lock = got; else void got.release(); }, () => {});
    renderState(); renderFoot(); tick();
  }
  function stop() {
    job++; work = Promise.resolve(); if (doing === "translating") host.stopAsking(); host.hush();
    ear?.close(); ear = null; only = null; doing = ""; flow = now = null; delete root.dataset.hearing; void lock?.release().catch(() => {}); lock = null;
    for (const entry of turns) if (!entry.other) entry.failed = true; renderState(); renderFoot(); draw(); host.changed?.();
  }

  // ── Drawing ─────────────────────────────────────────────────
  function draw() {
    sides.forEach((side, i) => {
      const code = pair[i], log = side.log; log.replaceChildren(); log.lang = code;
      for (const entry of turns) {
        const own = entry.from === code, text = own ? entry.words : entry.other, row = make("li"); row.dataset.own = own; row.toggleAttribute("data-long", text.length > 90);
        if (own) {
          // Their own words can be put right; she then translates them again.
          const words = make("span", "", text); words.contentEditable = "plaintext-only"; if (words.contentEditable !== "plaintext-only") words.contentEditable = "true"; words.setAttribute("role", "textbox"); words.setAttribute("aria-label", "Correct these words");
          words.addEventListener("keydown", e => { e.stopPropagation(); if (e.key === "Enter" && !e.isComposing || e.key === "Escape") { e.preventDefault(); if (e.key === "Escape") words.textContent = text; words.blur(); } });
          words.addEventListener("blur", () => { const now = words.textContent.replace(/\s+/g, " ").trim(); if (now && now !== text) fix(entry, now); else words.textContent = text; });
          const mend = make("button", "translate-mend"); mend.type = "button"; mend.setAttribute("aria-label", "Correct these words"); mend.addEventListener("click", () => { words.focus(); const all = document.createRange(); all.selectNodeContents(words); all.collapse(false); const at = window.getSelection(); at.removeAllRanges(); at.addRange(all); }); row.append(words, mend);
        } else {
          row.append(make("span", text ? "" : entry.failed ? "translate-soon translate-lost" : "translate-soon", text || (entry.failed ? "…" : LANGUAGES[code].translating)));
          if (text && can.speaks.includes(code)) { const play = make("button", "translate-play"); play.type = "button"; play.setAttribute("aria-label", `Say again: ${text}`); play.addEventListener("click", () => again(entry, code)); row.append(play); }
          if (entry.check) row.append(make("small", "", "Check the numbers"));
        }
        log.append(row);
      }
    });
    root.toggleAttribute("data-said", turns.length > 0); align(); showLast(); renderNow();
  }
  const beside = () => { const [a, b] = sides.map(side => side.room.getBoundingClientRect()); return a.width > 0 && b.width > 0 && (a.right <= b.left || b.right <= a.left); };
  /** Side by side, a sentence and its translation stand at one height. */
  function align() {
    const [a, b] = sides.map(side => [...side.log.children]); for (const row of [...a, ...b]) row.style.minHeight = "";
    if (!a.length || a.length !== b.length || !beside()) return;
    const tall = a.map((row, i) => Math.max(row.getBoundingClientRect().height, b[i].getBoundingClientRect().height));
    tall.forEach((height, i) => { a[i].style.minHeight = b[i].style.minHeight = `${Math.ceil(height)}px`; });
  }
  /** The newest words from their beginning, also when they are longer than the half. */
  function showLast() { for (const { log } of sides) { const last = log.lastElementChild; if (last) log.scrollTop = Math.min(log.scrollHeight, last.offsetTop - log.clientHeight * .06); } }
  /** What she is working on or saying right now is lit, in both halves. */
  function renderNow() { const at = now ? turns.indexOf(now) : -1; for (const { log } of sides) [...log.children].forEach((row, i) => row.toggleAttribute("data-now", i === at)); }
  function renderState() {
    root.toggleAttribute("data-on", !!ear); root.dataset.doing = doing;
    // Before anything is said, each side greets in its language, so two empty panels show whose side is whose.
    sides.forEach((side, i) => { const l = LANGUAGES[pair[i]]; side.log.lang = l.code; side.type.placeholder = l.type; side.type.lang = l.code; side.speak.textContent = l.speak; side.speak.lang = l.code; side.speak.setAttribute("aria-label", `${l.speak} (${l.name})`); side.speak.setAttribute("aria-pressed", String(only === l.code)); side.root.dataset.flow = flow?.to === l.code ? "in" : flow?.from === l.code ? "out" : "";
      side.state.textContent = !ear && !doing ? "" : doing === "translating" ? l.translating : doing === "speaking" ? "" : only && only !== l.code ? "" : l.listening; side.state.lang = l.code; side.silent.hidden = !can.ready || can.speaks.includes(l.code); });
    renderNow();
    ui.start.textContent = ear ? "Stop listening" : "Start listening"; ui.start.setAttribute("aria-pressed", String(!!ear));
  }
  function renderFoot() { ui.aloud.setAttribute("aria-pressed", String(aloud)); ui.aloud.textContent = aloud ? "Voice on" : "Voice off"; for (const name of ["save", "clear"]) { ui[name].hidden = !turns.length; ui[name].disabled = saving || name === "clear" && !!doing; } }
  function renderPair() {
    sides.forEach((side, i) => { side.language.replaceChildren(...Object.values(LANGUAGES).map(l => { const option = make("option", "", l.name === l.own ? l.name : `${l.own} (${l.name})`); option.value = l.code; option.selected = l.code === pair[i]; return option; })); });
    // An empty half greets the person it belongs to and offers what people need first, in their language.
    sides.forEach((side, i) => {
      const l = LANGUAGES[pair[i]], hello = make("p", "translate-hello", l.hello), ideas = make("div", "translate-ideas"); side.none.lang = l.code;
      ideas.append(...l.first.map(words => { const idea = make("button", "translate-idea", words); idea.type = "button"; idea.addEventListener("click", () => { typed(words, l.code); tick(); }); return idea; }));
      side.none.replaceChildren(hello, ideas);
    });
  }
  /** WAY-BACK-1: a talk that was emptied can be put back until something else is said. */
  const talk = () => ({ turns, pair: [...pair] });
  function offer(was) { if (was.turns.length && !turns.length) say("The conversation is cleared.", "", was); }
  function putBack() {
    if (!before || doing) return; ({ turns, pair } = before); savePair(pair, host.storage());
    say(""); renderPair(); renderState(); renderFoot(); draw(); ui.clear.focus({ preventScroll: true });
  }
  function choose(i, code) {
    const was = talk(); if (code === pair[1 - i]) pair = [pair[1], pair[0]]; else pair[i] = code;
    // What was said before stays readable only in the languages it was said in.
    if (turns.some(entry => !pair.includes(entry.from) || !pair.includes(entry.to))) { if (doing) stop(); turns = []; }
    only = null; savePair(pair, host.storage()); renderPair(); renderState(); renderFoot(); draw(); offer(was);
  }

  // Light runs from the one who spoke to the one who listens.
  let frame = 0, sparks = [], dots, orb, look = CORE_LOOKS.standby, seconds = 0, heat = 0;
  // The same orb as on the first screen listens, thinks and speaks between them.
  // On a phone there is no room for it, and a soft light stands there.
  const between = () => { const [a, b] = sides.map(side => side.root.getBoundingClientRect()); return Math.max(24, a.right <= b.left ? b.left - a.right : b.right <= a.left ? a.left - b.right : Math.max(b.top - a.bottom, a.top - b.bottom)); };
  function drawOrb(dt, loud) {
    const state = doing === "speaking" ? "speaking" : doing ? "thinking" : ear ? "listening" : "standby";
    look = host.motion() ? blendLook(look, CORE_LOOKS[state], 1 - Math.exp(-dt / 260)) : CORE_LOOKS[state];
    if (host.motion()) { seconds += dt / 1000 * (1 + look.swirl * .8); heat += dt / 1000 * look.churn; }
    orb.draw({ ...look, size: ui.orb.clientWidth, seconds, heat, sound: loud, level: Math.min(1, look.level + loud * look.voice * .4) });
  }
  // Words go into her as blue light, narrowing toward the orb, and come out of
  // it as gold light that opens toward the one who listens.
  const dot = tone => { const c = root.ownerDocument.createElement("canvas"); c.width = c.height = 32; const g = c.getContext("2d"), light = g.createRadialGradient(16, 16, 0, 16, 16, 16); light.addColorStop(0, "#fff"); light.addColorStop(.16, `rgba(${tone},.9)`); light.addColorStop(.45, `rgba(${tone},.22)`); light.addColorStop(1, `rgba(${tone},0)`); g.fillStyle = light; g.fillRect(0, 0, 32, 32); return c; };
  function drawSparks(g, cx, cy, upright, half, ball) {
    if (!sparks.length) return;
    dots ??= [dot("98,229,255"), dot("243,206,128")];
    for (const s of sparks) for (let k = 0; k < 6; k++) {
      const t = s.t - k * .014; if (t <= 0 || t >= 1) continue;
      const way = t * 2 - 1, far = Math.abs(way), along = way * half * s.sign, aside = s.off * half * (.22 + 1.5 * far ** 1.7);
      const shown = Math.min(1, (1 - far) * 7) * (ball ? Math.min(1, Math.max(0, (Math.hypot(along, aside) - ball * .8) / (ball * .25))) : 1);
      if (shown <= 0) continue;
      const size = (13 - k * 1.5) * (.7 + .3 * (1 - far)) * Math.min(1, .3 + half / 80), x = cx + (upright ? aside : along), y = cy + (upright ? along : aside);
      g.globalAlpha = shown * (1 - k / 6) ** 1.6; g.drawImage(dots[way < 0 ? 0 : 1], x - size / 2, y - size / 2, size, size);
    }
    g.globalAlpha = 1;
  }
  function tick() {
    window.cancelAnimationFrame(frame); let last = 0;
    const go = now => {
      const wide = root.open && ui.orb.clientWidth > 0 && (orb ??= createOrb(ui.orb)) && !orb.lost;
      if (!root.open || !wide && !ear && !doing && !sparks.length) { ui.light.getContext("2d").clearRect(0, 0, 9999, 9999); return; }
      frame = window.requestAnimationFrame(go); if (now - last < (host.motion() ? 30 : 400)) return; const dt = Math.min(60, now - last); last = now;
      const canvas = ui.light, ratio = Math.min(2, window.devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight; if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) { canvas.width = Math.round(w * ratio); canvas.height = Math.round(h * ratio); }
      const g = canvas.getContext("2d"), upright = h > w; g.setTransform(ratio, 0, 0, ratio, 0, 0); g.clearRect(0, 0, w, h); g.globalCompositeOperation = "lighter";
      const loud = ear && doing !== "speaking" ? Math.min(1, ear.level * 9) : doing === "speaking" ? .3 + host.voiceLevel() : 0, cx = w / 2, cy = h / 2, r = Math.min(20 + loud * 30, between() / 4.8), glow = g.createRadialGradient(cx, cy, 0, cx, cy, r * 2.4);
      const gold = doing === "speaking" ? "243,210,140" : "98,229,255"; glow.addColorStop(0, `rgba(255,255,255,${.5 + loud * .5})`); glow.addColorStop(.25, `rgba(${gold},.55)`); glow.addColorStop(1, `rgba(${gold},0)`); if (wide) drawOrb(dt, loud); else { g.fillStyle = glow; g.fillRect(cx - r * 3, cy - r * 3, r * 6, r * 6); }
      if (flow && host.motion() && sparks.length < 90) for (let k = 0; k < 2; k++) sparks.push({ t: 0, sign: pair.indexOf(flow.from) === (upright ? 1 : 0) ? 1 : -1, off: Math.random() * 2 - 1, v: .5 + Math.random() * .6 });
      sparks = !host.motion() ? [] : sparks.filter(s => (s.t += s.v * dt / 1300) < 1.1);
      drawSparks(g, cx, cy, upright, between() / 2, wide ? ui.orb.clientWidth * ORB.share / 2 : 0);
      g.globalCompositeOperation = "source-over";
    };
    frame = window.requestAnimationFrame(go);
  }

  async function store() {
    saving = true; renderFoot(); const file = talkWork(turns.filter(entry => entry.other), pair, began);
    try { const saved = await host.save(fileName(file, "docx"), await makeFile(file, "docx")); say(saved ? `Saved ${saved}.` : "Not saved."); } catch (error) { say(`The file could not be saved. ${troubleNext(error)}`, "error"); }
    saving = false; renderFoot();
  }
  async function refresh() { try { can = await host.languages(); } catch { can = { ready: false, hears: [], speaks: [], reason: "Live translation works in the Athena app." }; } if (!can.ready) say(can.reason); else if (ui.status.textContent === can.reason) say(""); renderState(); draw(); }
  function open(request = null) {
    if (request) { const wanted = settlePair(request.pair, pair); if (wanted.join() !== pair.join()) { const was = talk(); stop(); pair = wanted; turns = []; savePair(pair, host.storage()); offer(was); } }
    if (!root.open) root.showModal(); renderPair(); renderState(); renderFoot(); draw(); tick(); ui.title.focus(); void refresh(); tick();
    return pair.map(code => LANGUAGES[code].name);
  }

  let leaving = 0;
  const wide = () => { window.clearTimeout(leaving); for (const node of [root, ...sides.map(side => side.root)]) delete node.dataset.typing; };
  sides.forEach((side, i) => { side.language.addEventListener("change", () => choose(i, side.language.value)); side.speak.addEventListener("click", () => void start(pair[i]));
    // With words in the field the arrow stands where Speak was.
    const filled = () => { const some = !!side.type.value.trim(); side.go.hidden = !some; side.speak.hidden = some; };
    side.type.addEventListener("input", filled);
    side.form.addEventListener("submit", e => {
      e.preventDefault(); const words = side.type.value.trim(); if (!words) return;
      if (host.screen(words)) return say("Aegis stopped those words. They look like a password or key.", "aegis");
      side.type.value = ""; filled(); if (host.phone) { side.type.blur(); wide(); } typed(words, pair[i]); tick();
    });
    // Under a phone's keyboard there is room for one half only: the one being written in.
    // The other half comes back a moment later, or a button would move away under the finger that takes the focus to it.
    side.root.addEventListener("focusin", e => { if (e.target.matches("input,[contenteditable]")) { wide(); root.dataset.typing = ""; side.root.dataset.typing = ""; } });
    side.root.addEventListener("focusout", () => { window.clearTimeout(leaving); leaving = window.setTimeout(wide, 300); });
  });
  sides.forEach((side, i) => side.log.addEventListener("scroll", () => { const other = sides[1 - i].log; if (Math.abs(other.scrollTop - side.log.scrollTop) > 1 && beside()) other.scrollTop = side.log.scrollTop; }, { passive: true }));
  // Another width breaks the lines elsewhere. Only a change of width counts: a row that grows while it is corrected must not move.
  let across = 0; new window.ResizeObserver(([box]) => { if (Math.abs(box.contentRect.width - across) < 1) return; across = box.contentRect.width; align(); showLast(); }).observe(sides[0].room);
  ui.start.addEventListener("click", () => ear ? stop() : void start());
  ui.aloud.addEventListener("click", () => { aloud = !aloud; if (!aloud && doing === "speaking") host.hush(); renderFoot(); });
  ui.turn.addEventListener("click", () => { const on = root.toggleAttribute("data-facing"); ui.turn.setAttribute("aria-pressed", String(on)); });
  ui.save.addEventListener("click", () => void store());
  ui.clear.addEventListener("click", () => { const was = talk(); turns = []; draw(); renderFoot(); offer(was); ui.undo.focus({ preventScroll: true }); });
  ui.undo.addEventListener("click", putBack);
  ui.get.addEventListener("click", () => { root.close(); host.downloads(); });
  ui.close.addEventListener("click", () => { stop(); root.close(); });
  // The microphone is open only while this view is on screen.
  root.addEventListener("close", () => { stop(); void host.warm(false); });
  if (host.phone) root.setAttribute("data-facing", ""); ui.turn.setAttribute("aria-pressed", String(host.phone));
  renderPair(); renderState(); renderFoot();
  return Object.freeze({ open, stop, get listening() { return !!ear; }, get isOpen() { return root.open; }, get status() { return ui.status.textContent; } });
}
