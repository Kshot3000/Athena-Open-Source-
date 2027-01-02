/**
 * BODY-1: the "Human body" view. Every piece can be tapped for its name,
 * shown alone, or pulled apart from the rest. BODY-2: names under the
 * pointer, a lens that looks inside, four journeys and a quiz. Works offline,
 * uses no model.
 */
import { CREDIT, LAYER_NAMES, LOOKS, SCOPE, STOPS, belongsTo, bodyAnswer, bodyTour, findInBody, layName, lookById, partsOf, readingBody, sizeOf } from "./body-source.mjs";
import { createBodyScene } from "./body-scene.mjs";
import { JOURNEYS, journeyOf, quizFor, quizOf } from "./body-paths.mjs";
import { PICTURES } from "./body-pictures.mjs";
import { inSteps } from "./pieces.mjs";
import { restWhenClosed, takeBack } from "./rest.mjs";
import { beside } from "./view-frame.mjs";

const readingTime = text => Math.max(2800, text.split(/\s+/).length * 330);
/** The two files of the model, unpacked by the browser itself. */
async function load() {
  const get = async name => { const answer = await fetch(new URL(`./vendor/body/${name}`, import.meta.url)); if (!answer.ok) throw new Error(`Missing ${name}`); return answer; };
  const [book, packed] = await Promise.all([get("body.json").then(r => r.json()), get("body.bin").then(r => r.blob())]);
  return inSteps(readingBody(book, new Uint8Array(await new Response(packed.stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer())));
}

export function createBody(root, host) {
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (text, act) => { const node = make("button", "", text); node.type = "button"; node.addEventListener("click", act); return node; };
  const ui = Object.fromEntries(["canvas", "form", "find", "names", "status", "list", "detail", "caption", "line", "looks", "apart", "inside", "lens", "tip", "browse", "close"].map(name => [name, root.querySelector(`[data-body="${name}"]`)]));
  let body = null, scene = null, pending = null, look = "whole", only = null, picked = null, asked = null, tour = 0, touring = false, inside = 0, trip = null, quiz = null;
  const talk = button("Talk me through it", () => touring ? endTour() : void tell(only?.about ? [{ text: only.about }] : bodyTour(), true)); talk.dataset.body = "tour";

  /** SAID-1: on a phone her words stand in the card, not over the picture. body.css shows one of the two. */
  const said = make("div", "body-said"), saidLine = make("p"); said.hidden = true; said.append(root.querySelector(".pulse-caption img").cloneNode(), saidLine);

  ui.looks.replaceChildren(...LOOKS.map(l => { const node = button(l.name, () => { endTour(); setLook(l.id); }); node.dataset.look = l.id; return node; }));
  const rowFor = (id, name, act, kind = "") => { const row = make("li"), pick = button("", act); pick.className = `pulse-story ${kind}`.trim(); pick.dataset.id = id; const face = make("span", "body-face"), n = PICTURES.ids.indexOf(id); face.style.backgroundPosition = `${n % PICTURES.across / (PICTURES.across - 1) * 100}% ${Math.floor(n / PICTURES.across) / (PICTURES.down - 1) * 100}%`; pick.append(face, make("strong", "", name)); row.append(pick); return row; };
  ui.list.replaceChildren(...JOURNEYS.map(j => rowFor(j.id, j.name, () => void walk(j.id), "body-journey")), make("li", "body-rule"), ...STOPS.map(s => rowFor(s.id, s.name, () => { endTour(); go({ stop: s.id }); })));

  function browse(on) { root.toggleAttribute("data-browse", on); ui.browse.textContent = on ? "Back" : "Browse"; ui.browse.setAttribute("aria-pressed", String(on)); }
  function ready() {
    pending ??= load().then(async read => {
      await takeBack(ui.canvas); const made = await createBodyScene(ui.canvas, read, { phone: host.phone, onPick: tap, onHover: tip, onLens: ring }); body = read; scene = made;
      ui.names.replaceChildren(...[...new Set([...STOPS.map(s => s.name), ...body.parts.filter(p => /^(?:left|right) /i.test(p.name) ? /^left /i.test(p.name) && p.layer !== "arteries" && p.layer !== "veins" : p.layer === "bones").map(p => p.name.replace(/^Left (\w)/, (_, c) => c.toUpperCase()))])].map(name => { const o = make("option"); o.value = name; return o; }));
      delete root.dataset.busy;
    });
    return pending;
  }
  /** Keep the body clear of the panels on a wide window. */
  function panels() {
    const wide = root.clientWidth > 760, side = root.querySelector(".pulse-side"), foot = root.querySelector(".pulse-foot"), bar = root.querySelector(".pulse-bar"), left = side.offsetWidth ? side.offsetWidth + 18 : 0, right = beside(root, ui.detail) + 18;
    root.style.setProperty("--foot", `${foot.offsetHeight}px`);
    root.style.setProperty("--free-left", `${left + 18}px`); root.style.setProperty("--free-right", `${right + 18}px`); const low = ui.caption.offsetHeight ? ui.caption : foot;
    scene?.setPanels(wide ? { left, right, top: bar.offsetTop + bar.offsetHeight + 6, bottom: root.clientHeight - low.offsetTop + 8 } : { left: 0, right: 0, top: 0, bottom: 0 });
  }
  /** The name of whatever lies under the pointer. Not while she asks for it. */
  function tip(id, x, y) { const text = id === null || quiz ? "" : body.parts[id].name; ui.tip.hidden = !text; if (!text) return; if (ui.tip.textContent !== text) ui.tip.textContent = text; const right = x > root.clientWidth - 260; ui.tip.style.transform = `translate(${Math.round(x + (right ? -16 : 16))}px,${Math.round(y + 18)}px)${right ? " translateX(-100%)" : ""}`; }
  function ring(at) { ui.lens.hidden = !at; if (at) { ui.lens.style.width = ui.lens.style.height = `${Math.round(at.r * 2)}px`; ui.lens.style.transform = `translate(${(at.x - at.r + ui.canvas.offsetLeft).toFixed(1)}px,${(at.y - at.r + ui.canvas.offsetTop).toFixed(1)}px)`; } }
  const skin = () => body.parts.filter(p => p.layer === "skin").map(p => p.id), bones = () => body.parts.filter(p => p.layer === "bones").map(p => p.id);
  function setApart(value) { ui.apart.value = value; scene?.setApart(value / 100); }

  /** What the lens cuts through: 1 the muscles, 2 the bones as well. */
  function setInside(cuts) { inside = cuts && look !== "muscles" ? 2 : cuts; root.toggleAttribute("data-inside", Boolean(inside)); scene?.setLens(inside); ui.inside.textContent = ["Look inside", "Look deeper", "Close the lens"][inside]; ui.inside.setAttribute("aria-pressed", String(Boolean(inside))); panels(); }
  function setLook(id, { apart = false, lens = inside } = {}) {
    // The lens needs something to look through.
    if (lens && !["muscles", "whole"].includes(id)) { if (inside) lens = 0; else id = "whole"; }
    look = id; only = picked = trip = null; browse(false); status(lookById(id).name); if (!scene) return; scene.send(null); setInside(lens);
    const layers = new Set([...lookById(id).layers, ...lens ? lookById("whole").layers : []]), pulled = Number(ui.apart.value) > 0 && apart || apart; setApart(pulled ? 70 : 0);
    scene.show({ items: body.parts.filter(p => layers.has(p.layer)).map(p => p.id), ghosts: pulled ? [] : skin() }); draw();
  }
  /** Muscles of the back are looked at from the back. */
  const sideOf = items => { const all = items.map(i => body.parts[i]).filter(p => p.layer === "muscles"); return all.length > items.length / 2 && all.reduce((sum, p) => sum + p.middle[2], 0) / all.length < -0.028 ? Math.PI + 0.35 : 0.35; };
  /** Show some pieces alone, with the rest as a glass outline around them. */
  /** `where`: "where is my appendix" shows it in its place, with everything around it faint. */
  function single(found, where = false) {
    only = found; picked = found.items.length === 1 ? found.items[0] : null; trip = null; browse(false); setApart(0); setInside(0); scene.send(null);
    const own = new Set(found.items), wide = Math.max(...found.items.map(i => body.parts[i].to[1])) - Math.min(...found.items.map(i => body.parts[i].from[1]));
    if (where) { const around = new Set(["bones", ...lookById("organs").layers]); scene.show({ items: found.items, ghosts: skin(), faint: body.parts.filter(p => around.has(p.layer) && !own.has(p.id)).map(p => p.id), focus: found.items, near: 0.5, turn: sideOf(found.items) }); scene.mark(found.items); } else scene.show({ items: found.items, ghosts: skin(), faint: wide > 0.05 ? bones().filter(i => !own.has(i)) : [], focus: found.items, turn: sideOf(found.items) }); status(found.name); draw();
  }
  function tap(id) {
    if (id === null) return; if (quiz) { guess(id); return; } endTour(); picked = id; scene.mark([id]); browse(false); status(body.parts[id].name); draw();
  }
  const status = text => { ui.status.textContent = text; };
  const facts = rows => { const table = make("dl", "sky-facts"); for (const [name, value] of rows) table.append(make("dt", "", name), make("dd", "", value[0].toUpperCase() + value.slice(1))); return table; };
  /** Her words come right after the name, and after "1 of 7" where there is one. */
  const lead = parts => parts.splice(parts.findLastIndex(node => node.matches("h3,.body-count")) + 1, 0, said);
  function draw() {
    for (const node of ui.looks.children) node.setAttribute("aria-pressed", String(!only && !trip && node.dataset.look === look));
    for (const node of ui.list.querySelectorAll("button")) node.setAttribute("aria-pressed", String(node.dataset.id === (trip?.id ?? only?.id)));
    talk.textContent = touring ? "Stop" : "Talk me through it"; root.toggleAttribute("data-quiz", Boolean(quiz));
    if (!body) return; if (quiz) { drawQuiz(); return; } const parts = [], actions = make("div", "pulse-actions"), ask = name => button("Ask Athena about this", () => { close(); host.draft(`Tell me about the ${name.toLowerCase()} in the human body.`); });
    if (trip && picked === null) {
      parts.push(make("h3", "", trip.name), make("p", "body-count", `${trip.at + 1} of ${trip.stops.length}`), ...touring ? [] : [make("p", "", trip.stops[trip.at].text)]);
      if (trip.at) actions.append(button("Back", () => void walk(trip.id, trip.at - 1))); if (trip.at + 1 < trip.stops.length) actions.append(button("Next", () => void walk(trip.id, trip.at + 1))); else if (!touring) actions.append(button("Once more", () => void walk(trip.id)));
      actions.append(button("Show the whole body", () => { endTour(); setLook("whole"); }));
    } else if (picked !== null) {
      const p = body.parts[picked], lay = layName(p), rows = [["Kind", LAYER_NAMES[p.layer]], ["Size", sizeOf(body, [p.id])], ...belongsTo(body, p.id).map((name, i) => [i ? "" : "Part of", name])];
      parts.push(make("h3", "", p.name), ...(lay ? [make("p", "", `Also called the ${lay}.`)] : []), ...(only?.about && only.items.length === 1 ? [make("p", "", only.about)] : []), facts(rows));
      if (!only || only.items.length > 1) actions.append(button("Show only this", () => single({ id: null, name: p.name, about: "", items: [p.id] })));
      actions.append(ask(p.name));
    } else if (only) { parts.push(make("h3", "", only.name), ...(only.about ? [make("p", "", only.about)] : []), facts([["Size", sizeOf(body, only.items)]])); actions.append(ask(only.name)); }
    else parts.push(make("h3", "", lookById(look).name), make("p", "", lookById(look).tell), make("p", "", "Tap any piece for its name."));
    if (only) actions.append(button("Show the whole body", () => { endTour(); setLook(look); }));
    if (!trip && (picked === null || touring)) { actions.prepend(talk); if (!only && !touring) actions.append(button("Quiz me", () => startQuiz(quizFor(look)))); }
    if (actions.children.length) parts.push(actions); if (!trip) parts.push(make("p", "pulse-note", `${SCOPE} ${CREDIT}`)); lead(parts); ui.detail.replaceChildren(...parts); ui.detail.scrollTop = 0;
  }
  const caption = text => { ui.caption.hidden = !text; ui.line.textContent = text; said.hidden = !text; saidLine.textContent = text; panels(); };
  function endTour() { tour++; if (touring) { host.hush(); touring = false; } quiz = null; caption(""); draw(); }
  async function tell(steps, aloud) {
    endTour(); const mine = tour; touring = true; draw(); let speaking = aloud;
    for (const step of steps) {
      if (step.look) setLook(step.look); caption(step.text); const spoken = speaking ? await host.speak(step.text) : "silent"; if (mine !== tour) return; if (spoken === "stopped") break;
      if (spoken === "silent") { speaking = false; await host.wait(readingTime(step.text)); if (mine !== tour) return; }
    }
    touring = false; caption(""); draw();
  }
  /** One of the four ways through the body, from stop `at` on. */
  async function walk(id, at = 0) {
    endTour(); if (!scene) return; const mine = tour, plan = trip?.id === id ? trip : journeyOf(body, id, scene.grain); if (!plan) return; let speaking = host.autoSpeak();
    only = null; browse(false); setApart(0); setInside(0); trip = plan; status(plan.name); touring = true; trip.at = at; caption(plan.stops[at].text); // the picture is framed with her words in place
    for (; trip === plan && plan.at < plan.stops.length; plan.at++) {
      const stop = plan.stops[plan.at], text = stop.text, time = readingTime(text); picked = null; caption(text);
      scene.show({ items: [...new Set([...plan.items, ...stop.lit])], ghosts: skin(), focus: stop.lit, near: stop.near, turn: stop.turn ?? 0.35 }); scene.mark(stop.lit, 0.3); scene.send(stop.way, Math.min(6, time / 1400)); draw();
      const spoken = speaking ? await host.speak(text) : "silent"; if (mine !== tour) return; if (spoken === "stopped") break;
      if (spoken === "silent") { speaking = false; await host.wait(time + 900); if (mine !== tour) return; }
      if (plan.at + 1 === plan.stops.length) break;
    }
    touring = false; caption(""); draw();
  }

  // --- The quiz: she names a thing, you tap it --------------------------------
  function startQuiz(kind) {
    endTour(); if (!scene) return; if (inside) setInside(0); const round = quizOf(body, kind); setLook(round.look); quiz = { ...round, at: 0, right: 0, misses: 0, done: false, said: "" }; ask();
  }
  const ask = () => { const q = quiz.questions[quiz.at]; Object.assign(quiz, { misses: 0, done: false, said: "" }); scene.mark([]); status("Quiz"); caption(`Find: ${q.name}`); draw(); if (host.autoSpeak()) void host.speak(`Find: ${q.name}`); };
  function guess(id) {
    if (quiz.done || quiz.at >= quiz.questions.length) return; const q = quiz.questions[quiz.at];
    if (q.items.includes(id)) { quiz.done = true; if (!quiz.misses) quiz.right++; quiz.said = "Right."; scene.mark(q.items); caption(""); }
    else if (++quiz.misses > 2) reveal(); else { quiz.said = `Not that one. This is: ${body.parts[id].name}`; scene.mark([id]); }
    draw();
  }
  function reveal() { const q = quiz.questions[quiz.at]; quiz.done = true; quiz.misses ||= 1; quiz.said = "Here it is."; scene.mark(q.items); scene.show({ items: body.parts.filter(p => lookById(look).layers.includes(p.layer)).map(p => p.id), ghosts: skin(), focus: q.items, near: 0.5, turn: sideOf(q.items) }); scene.mark(q.items); caption(""); draw(); }
  function drawQuiz() {
    const over = quiz.at >= quiz.questions.length, q = quiz.questions[quiz.at], parts = [], actions = make("div", "pulse-actions"), stop = button("Stop", () => { endTour(); setLook(look); });
    if (over) { parts.push(make("h3", "", "Quiz"), make("p", "body-score", `${quiz.right} of ${quiz.questions.length} at the first try`)); actions.append(button("Once more", () => startQuiz(quiz.kind)), stop); }
    else {
      parts.push(make("h3", "", quiz.done ? q.name : "Quiz"), make("p", "body-count", `${quiz.at + 1} of ${quiz.questions.length}`), make("p", "", quiz.said || "Tap it on the body. Drag to turn it round.")); if (quiz.done && q.about) parts.push(make("p", "", q.about));
      actions.append(quiz.done ? button("Next", () => { quiz.at++; if (quiz.at < quiz.questions.length) { setLookFor(); ask(); } else { scene.mark([]); setLookFor(); draw(); } }) : button("Show me", reveal), stop);
    }
    parts.push(actions); lead(parts); ui.detail.replaceChildren(...parts); ui.detail.scrollTop = 0;
  }
  /** Back to the whole body between two questions, with the quiz going on. */
  function setLookFor() { const kept = quiz; setLook(look); quiz = kept; }

  /** Go to what a request asks for. False when the body has no such thing. */
  function go(request) {
    asked = request; if (!scene) return true; if (request.journey) { void walk(request.journey); return true; } if (request.quiz) { startQuiz(request.quiz === "any" ? "organs" : request.quiz); return true; }
    const stop = STOPS.find(s => s.id === request.stop), found = stop ? { id: stop.id, name: stop.name, about: stop.about, items: partsOf(body, stop) } : request.name ? findInBody(body, request.name, { loose: true }) : null;
    if (request.name && !found) { if (!only) setLook(look); status(bodyAnswer({ unknown: request.name })); if (root.clientWidth <= 760) browse(true); return false; } // on a phone the answer stands above the list
    if (found) single(found, request.where); else setLook(request.look ?? look, { apart: Boolean(request.apart) }); return true;
  }
  /** Open on a request from parseBodyRequest; returns the words that stay
   * in the conversation. */
  function open(request = {}, { tell: aside = false, aloud = host.autoSpeak() } = {}) {
    if (!root.open) root.showModal(); endTour(); asked = request; const words = bodyAnswer(request);
    if (!scene) { root.dataset.busy = ""; status("Opening the body…"); }
    ready().then(() => { if (!root.open) return; panels(); scene.start({ motion: host.motion, voice: host.voiceLevel }); const there = go(asked); if (aside && there && !request.name && !request.journey && !request.quiz) void tell([{ text: words }], aloud); })
      .catch(() => { root.dataset.scene = "off"; pending = null; delete root.dataset.busy; status("This device could not draw the body."); });
    return words;
  }
  function close() { if (root.open) root.close(); }

  ui.form.addEventListener("submit", e => { e.preventDefault(); const name = ui.find.value.trim().slice(0, 60); if (!name) return; endTour(); if (go({ name })) { ui.find.value = ""; ui.find.blur(); } });
  ui.apart.addEventListener("input", () => { if (Number(ui.apart.value) > 0 && !only && scene && !root.hasAttribute("data-apart")) { const layers = new Set(lookById(look).layers); scene.show({ items: body.parts.filter(p => layers.has(p.layer)).map(p => p.id) }); } root.toggleAttribute("data-apart", Number(ui.apart.value) > 0); scene?.setApart(Number(ui.apart.value) / 100); });
  ui.inside.addEventListener("click", () => { endTour(); const cuts = (inside + 1) % 3; if (cuts === 2) { setInside(2); return; } if (cuts && (only || trip || !["muscles", "whole"].includes(look))) look = "muscles"; if (!cuts) inside = 0; setLook(look, { lens: cuts }); });
  ui.browse.addEventListener("click", () => browse(!root.hasAttribute("data-browse")));
  ui.close.addEventListener("click", close);
  root.addEventListener("cancel", e => { if (touring || picked !== null || only || trip || quiz || inside) { e.preventDefault(); const left = touring || quiz; endTour(); if (!left || trip || quiz) setLook(look, { lens: 0 }); } });
  root.addEventListener("keydown", e => {
    if (/^(?:INPUT|TEXTAREA)$/.test(e.target.tagName) || !scene) return; const by = { ArrowLeft: [-0.2, 0], ArrowRight: [0.2, 0], ArrowUp: [0, -0.15], ArrowDown: [0, 0.15] }[e.key];
    if (by) { scene.swing(...by); e.preventDefault(); } else if (e.key === "+" || e.key === "=") scene.zoomBy(1.2); else if (e.key === "-") scene.zoomBy(1 / 1.2);
  });
  root.addEventListener("close", () => { endTour(); tip(null); scene?.stop(); });
  addEventListener("resize", panels); new ResizeObserver(panels).observe(root.querySelector(".pulse-foot"));
  restWhenClosed(root, ui.canvas, () => { if (!scene) return false; scene.dispose(); scene = pending = trip = null; inside = 0; ring(null); root.removeAttribute("data-inside"); ui.inside.textContent = "Look inside"; ui.inside.setAttribute("aria-pressed", "false"); return true; });
  /** BODY-TALK-1: turned and brought nearer by saying it. `shown` is what to open when the page is closed. */
  function move({ turn = 0, zoom = 0 }, shown = {}) { const shut = !root.open; if (shut) open(shown); void ready().then(() => host.wait(shut ? 900 : 0)).then(() => { if (!root.open || !scene) return; if (turn) scene.swing(turn, 0); if (zoom) scene.zoomBy(zoom); }); }
  /** What was said during the quiz. @returns her words, or "" when no quiz is going on */
  function inQuiz(what) {
    if (!quiz) return ""; if (what === "stop") { const { right, at } = quiz; endTour(); setLook(look); return at ? `We stop here. ${right} right at the first try.` : "We stop here."; } if (what === "score") return `${quiz.right} of ${quiz.at + (quiz.done ? 1 : 0)} at the first try so far.`;
    if (quiz.at >= quiz.questions.length) return "That was the last one. Say “quiz me” for another round."; if (what === "show" && !quiz.done) { const name = quiz.questions[quiz.at].name; reveal(); return `Here it is: ${name}. Say “next” to go on.`; }
    quiz.at++; if (quiz.at >= quiz.questions.length) { scene.mark([]); setLookFor(); draw(); return `That was the last one. ${quiz.right} of ${quiz.questions.length} at the first try.`; } setLookFor(); ask(); return `Find: ${quiz.questions[quiz.at].name}`;
  }
  return Object.freeze({ open, close, move, inQuiz, go, tap, walk, startQuiz, get quiz() { return quiz; }, get trip() { return trip; }, get isOpen() { return root.open; }, get only() { return only; }, get body() { return body; }, get scene() { return scene; } });
}
