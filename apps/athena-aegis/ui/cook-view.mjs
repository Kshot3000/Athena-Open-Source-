/**
 * COOK-1: the kitchen screen. First everything to have ready, then one step at
 * a time in letters that can be read from the stove, with the amounts it needs
 * and its timer. It is worked with one finger, with Enter, or by voice: while
 * it is open, what she hears is about the cooking and nothing else.
 */
import { dishThing } from "./dish-things.mjs";
import { dressSign, titleSign } from "./signs.mjs";
import { withThings } from "./things-later.mjs";
import { safeInside } from "./cooking-times.mjs";
import { amountOf, clock, cookWords, dishSaid, fromRecipe, isForHer, resized, timerName } from "./cook.mjs";
import { asksForSize } from "./recipe-scale.mjs";

/** The small picture of a dish, and the pot for one that has none. */
const signFor = title => { const dish = title ? dishThing(title) : ""; return dish ? `url(${dish})` : titleSign("cook"); };

const STAR = "M12 1.6c.8 6.3 2.3 7.9 10.4 10.4-8.1 2.5-9.6 4.1-10.4 10.4-.8-6.3-2.3-7.9-10.4-10.4 8.1-2.5 9.6-4.1 10.4-10.4z", SVG = "http://www.w3.org/2000/svg";
/** A bell nobody comes to stops after this long. The timer stays gold. */
const RANG_STOP = /^(?:ok(?:ay)?|stop|thanks?|thank you|got it|yes|i(?:'m| am) coming|quiet|enough)\W*(?:athena)?\W*$/i;
const RINGS = 60_000, ELSEWHERE = 9000, EVERY = 4000, SOONEST = 60_000, ROUND = 2 * Math.PI * 54;
/**
 * COOK-END-1: what people want to know when the cooking is done: the words on the button, what stands under them, and
 * the sign. The first two are about leftovers, and the app knows both by itself, from the food safety chart.
 */
export const AFTERWARDS = Object.freeze([
  ["How long do leftovers keep?", "Days in the fridge", "calendar"],
  ["How do I reheat leftovers?", "Hot through, and not dry", "cook"],
  ["What goes well with it?", "She knows what you cooked", "reasoning"],
]);
const EAR = { listening: "Listening", hearing: "Listening", transcribing: "One moment" };

/** "How do I know the chicken is done?" is answered from the chart, and never by a guess. */
export function whenDone(question, needs) {
  if (!/\b(?:done|cooked|safe|raw|pink|undercooked|(?:internal|inside|core) temp(?:erature)?|(?:meat|chicken|turkey|beef|pork|fish|salmon) temp(?:erature)?|temp(?:erature)? (?:for|of|should) (?:the )?(?:meat|chicken|turkey|beef|pork|fish|salmon|burgers?))\b/i.test(question) || /\b(?:oven|pan|skillet|oil|water|grill|when (?:will|does)|how long|pasta|rice|noodles|potato(?:es)?|cake|bread|vegetables|onions?|cookies)\b/i.test(question)) return "";
  const words = question.toLowerCase().match(/[a-z]{4,}/g) ?? [], named = safeInside(needs.filter(need => words.some(word => need.toLowerCase().includes(word)))), list = named.length ? named : safeInside(needs);
  return list.map(each => `${list.length > 1 ? `${each.food}: d` : "D"}one at ${each.inside} in the middle${each.rest ? ", then let it rest for 3 minutes" : ""}.`).join(" ");
}
/**
 * An exact answer of the chat for the line under the step, or "". A sum or a fact in a sentence or two is shown as it is.
 * A whole list (what to take instead of butter) is left to her, who has the recipe in front of her. First aid is shown in full,
 * and so is everything once the cooking is `over`: then there is time to read.
 * @param {{ answer: string, urgent?: boolean }|null|undefined} exact
 */
export function kitchenLine(exact, over = false) {
  const words = String(exact?.answer ?? "").replace(/\*\*|__/g, "").replace(/[ \t]+\n/g, "\n").trim();
  return words && (exact.urgent || over || !words.includes("\n") && words.length <= 320) ? words : "";
}
/** What she is asked while they cook. */
export function kitchenPrompt(recipe, at, question) {
  const step = recipe.steps[at - 1], over = at > recipe.steps.length, safe = safeInside([...recipe.needs, question]).map(each => `${each.food}: ${each.inside} in the middle${each.rest ? ", then 3 minutes of rest" : ""}.`).join(" ");
  return `I am cooking "${recipe.title}" right now${recipe.serves ? `, for ${recipe.serves}` : ""}.\nIngredients:\n${recipe.needs.map(need => `- ${need}`).join("\n")}\nSteps:\n${recipe.steps.map((each, i) => `${i + 1}. ${each.text}`).join("\n")}\n${step ? `I am at step ${at}.` : at ? "I have done every step." : "I have not started yet."}${safe ? `\nSafe to eat at: ${safe}` : ""}\n\nMy question: ${question}\n\nAnswer that question in one or two short sentences, like a calm cook standing beside me.${over ? "" : " Be exact: name the amount, the setting of the stove, the minutes, or what to look for. Do not repeat the step."}`;
}

/**
 * @param {HTMLDialogElement} root
 * @param {object} host `ask(prompt, question)` her model or null, `leave()` stops it, `errands(words)` and `errand(words)` what belongs in the chat, `speak(words)`, `hush()`, `aloud()` whether she reads by herself,
 * `sure(question)` the exact answer the chat has for it as `{ answer, urgent }` or null, `speaking()` whether her voice is heard now, `talk()` and `ear()` the microphone, `recent()` recipes from the chats, `write(dish)` has her write one, `remind(words, due)`
 * and `forget(id)` and `reminded(id)` the reminder behind a timer, `bell()` for a timer and `tick()` for a star, `rang(words)` a timer that
 * ended while this was closed, `voice()` and `canTalk()` what there is, `now()`, `awake(on)` keeps the screen lit
 */
export function createCookView(root, host) {
  const document = root.ownerDocument, ui = Object.fromEntries([...root.querySelectorAll("[data-cook]")].map(node => [node.dataset.cook, node])), now = () => host.now();
  const make = (tag, className = "", text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  // The recipe is in the language it was written in.
  const own = node => { node.translate = false; return node; };
  const button = (text, act, className = "") => { const node = make("button", className, text); node.type = "button"; node.addEventListener("click", act); return node; };
  const star = () => { const svg = document.createElementNS(SVG, "svg"), path = document.createElementNS(SVG, "path"); svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("aria-hidden", "true"); path.setAttribute("d", STAR); svg.append(path); return svg; };
  let recipe = null, at = 0, got = new Set(), aloud = false, timers = [], beat = 0, asking = 0, writing = "", count = 0;
  // KITCHEN-QUIET-1: an order that was typed is answered on the screen. On a real PC "20 seconds,
  // starting now" was said aloud with her voice switched off. Only a spoken order is answered aloud.
  let byVoice = false;
  // "Be quiet" holds for what is said to her too, until she is asked to read again.
  let quiet = false; const loud = spoken => aloud || spoken && !quiet;
  // KITCHEN-KNOWS-1: a look at the ingredients in the middle of cooking keeps the way back.
  let resume = 0;
  // COOK-END-1: the last step is done and something is still in the oven.
  let waiting;
  /** KEEP-WORK-1: a phone closes an app that was put away while the oven is on. The recipe, the step and the timers wait for half a day. */
  const KEEPS = 12 * 3_600_000, keepIt = () => host.work?.changed(() => recipe && (at || got.size) && at <= last() ? { when: now(), recipe, at, got: [...got], timers: timers.filter(({ id, rang }) => id && !rang) } : null);
  function restore() {
    const was = host.work?.read(), texts = list => Array.isArray(list) && list.every(one => typeof one === "string"), kept = was?.recipe; if (!was) return;
    if (!(now() - was.when < KEEPS) || typeof kept?.title !== "string" || !texts(kept.needs) || !Array.isArray(kept.steps) || !kept.steps.length || !kept.steps.every(one => typeof one?.text === "string") || !(was.at >= 0 && was.at <= kept.steps.length)) return host.work.forget();
    recipe = kept; at = Math.floor(was.at); got = new Set(Array.isArray(was.got) ? was.got : []);
    timers = (Array.isArray(was.timers) ? was.timers : []).filter(one => one?.id && typeof one.name === "string" && one.end > now() && one.total > 0).map(one => ({ key: ++count, name: one.name, end: one.end, total: one.total, rang: 0, spoken: !!one.spoken, id: one.id }));
  }
  const last = () => recipe.steps.length, step = () => recipe?.steps[at - 1];

  /** Under a long step, the ingredients or the last page the line can lie below the edge: it is brought into sight, once it is in the owner's language. */
  function say(words, tone = "") { ui.said.textContent = words; ui.said.dataset.tone = tone; if (words) queueMicrotask(() => ui.said.scrollIntoView({ block: "nearest" })); }
  /** Said out loud when she is reading along, shown in any case. */
  function tell(words, { spoken = false } = {}) { say(words); if (loud(spoken)) host.speak(words); }
  function read() {
    if (!recipe) return; const each = step();
    host.speak(each ? each.text : at ? `That was the last step. ${running() ? "A timer is still running." : "Enjoy your meal."}` : `${recipe.title}. First, get everything ready. There are ${recipe.needs.length} things on the screen.`);
  }
  function go(to, { spoken = false } = {}) {
    if (!recipe) return; const next = Math.max(0, Math.min(last() + 1, to)); if (next === at && !spoken) return;
    at = next; if (at) resume = 0; asking++; say(""); render(); ui.step.focus({ preventScroll: true }); ui.stage.scrollTop = 0; ui.step.classList.remove("cook-new"); void ui.step.offsetWidth; ui.step.classList.add("cook-new");
    if (loud(spoken)) read(); else host.hush();
  }
  /** On from here: the first step, or back to the step the ingredients were looked up from. */
  const onward = options => go(at ? at + 1 : resume || 1, options);
  /** The step shows itself again, for a question that was typed. */
  function flash() { ui.step.classList.remove("cook-new"); void ui.step.offsetWidth; ui.step.classList.add("cook-new"); ui.step.focus({ preventScroll: true }); }

  // ── Timers ──────────────────────────────────────────────────
  function start(ms, name, spoken = false) {
    const end = now() + ms, timer = { key: ++count, name, end, total: ms, rang: 0, spoken, id: ms >= SOONEST ? host.remind(`${name} timer`, new Date(end)) : null };
    timers.push(timer); keepIt(); tick(); return timer;
  }
  const running = () => timers.some(each => !each.rang && each.end > now());
  const drop = timer => { if (timer.id) host.forget(timer.id); timers = timers.filter(each => each !== timer); keepIt(); host.hush(); tick(); };
  function more(timer, ms) {
    const { name, spoken } = timer; if (timer.id) host.forget(timer.id); timers = timers.filter(each => each !== timer);
    const next = start(Math.max(0, timer.end - now()) + ms, name, spoken); host.hush(); return next;
  }
  /** "10 min", the same in every language. */
  const brief = ms => { const s = Math.round(ms / 1000), h = Math.floor(s / 3600), m = Math.round(s % 3600 / 60); return s < 60 ? `${s} s` : [h && `${h} h`, m && `${m} min`].filter(Boolean).join(" "); };
  const words = ms => { const s = Math.max(1, Math.round(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), some = (n, unit) => n ? `${n} ${unit}${n === 1 ? "" : "s"}` : ""; return s < 60 ? some(s, "second") : [some(h, "hour"), some(m, "minute")].filter(Boolean).join(" and "); };
  const soonest = name => { const like = name && timers.filter(each => each.name.includes(name) || name.includes(each.name)); return (like?.length ? like : timers).toSorted((a, b) => a.end - b.end)[0]; };
  function tick() {
    // A reminder that was cancelled in the chat, or delivered while this was closed, takes its timer with it.
    timers = timers.filter(each => !each.id || each.rang || host.reminded(each.id));
    for (const each of timers) {
      if (each.end > now()) continue;
      if (!root.open && each.id) continue;
      const done = `The ${each.name} timer is done.`;
      if (!each.rang) {
        each.rang = now(); each.bell = 0; if (each.id) host.forget(each.id); each.id = null;
        // The bell first, then what it is for. KITCHEN-QUIET-2: with reading aloud off she said "The kitchen
        // timer is done." all the same. The bell is the alarm; her voice names the timer only for somebody
        // who has her read along, or who asked for it by voice. Otherwise it stands on the screen.
        if (!root.open) host.rang(`${each.name} timer`, done);
        // Somebody says "stop" the moment it rings: she never starts talking over them, or their word is lost.
        else if (loud(each.spoken)) { const name = () => { if (!root.open || !timers.includes(each)) return; if (/^(?:hearing|transcribing)$/.test(host.ear())) return void setTimeout(name, 300); host.speak(done); }; setTimeout(name, 1300); }
        else say(done);
      }
      if (now() - each.rang < (root.open ? RINGS : ELSEWHERE) && now() - each.bell >= EVERY) { each.bell = now(); host.bell(); }
    }
    if (!root.open) timers = timers.filter(each => !each.rang || now() - each.rang < ELSEWHERE);
    clearTimeout(beat); if (timers.length) beat = setTimeout(tick, 250); drawTimers();
  }
  const orbs = new Map();
  function drawTimers() {
    for (const [key, node] of orbs) if (!timers.some(each => each.key === key)) { node.remove(); orbs.delete(key); }
    for (const each of timers) {
      let node = orbs.get(each.key);
      if (!node) {
        node = make("li", "cook-timer"); const dial = document.createElementNS(SVG, "svg"); dial.setAttribute("viewBox", "0 0 120 120"); dial.setAttribute("aria-hidden", "true");
        for (const name of ["cook-track", "cook-arc"]) { const ring = document.createElementNS(SVG, "circle"); for (const [key, value] of [["cx", 60], ["cy", 60], ["r", 54], ["class", name]]) ring.setAttribute(key, value); dial.append(ring); }
        const acts = make("div", "cook-acts"); acts.append(button("2 more minutes", () => more(each, 120_000), "cook-more"), button("Stop", () => { drop(each); ui.step.focus({ preventScroll: true }); })); acts.lastChild.setAttribute("aria-label", `Stop the ${each.name} timer`);
        const name = make("span", "", each.name); if (!/^(?:cooking|kitchen)$/.test(each.name)) own(name);
        node.append(dial, make("b"), name, acts); orbs.set(each.key, node); ui.timers.append(node);
      }
      const left = each.end - now(), time = left > 0 ? clock(left) : "Done"; if (node.children[1].textContent !== time) node.children[1].textContent = time;
      node.toggleAttribute("data-rang", left <= 0); const arc = node.querySelector(".cook-arc"); arc.style.strokeDasharray = ROUND; arc.style.strokeDashoffset = String(ROUND * (1 - Math.max(0, Math.min(1, left / each.total))));
    }
    for (const node of ui.times.children) node.hidden = timers.some(each => each.name === node.dataset.name && !each.rang);
    ui.times.hidden = ![...ui.times.children].some(node => !node.hidden);
    ui.timers.hidden = !timers.length; root.toggleAttribute("data-timers", timers.length > 0); drawEnd();
  }

  // ── The screen ──────────────────────────────────────────────
  function need(words, i) {
    const row = make("li"), box = button("", () => { if (got.has(i)) got.delete(i); else { got.add(i); host.tick?.(); } box.setAttribute("aria-checked", String(got.has(i))); keepIt(); }, "cook-need");
    box.setAttribute("role", "checkbox"); box.setAttribute("aria-checked", String(got.has(i))); const name = own(make("span", "", words)); withThings(things => things.showThing(name, "", things.foodThing(words))); box.append(star(), name); row.append(box); return row;
  }
  /**
   * COOK-END-1: the last page. It wishes a good meal when there is one: with the cake still in the oven the pot stays on
   * the fire, and the page turns by itself when the last timer is done. Written only when that changes, four times a second.
   */
  function drawEnd() {
    const end = !!recipe && at > last(), next = end ? running() : null; if (next === waiting) return; waiting = next;
    // DISH-3D-1: what it will be stands over the list, and what it became over the last page.
    ui.art.hidden = !recipe || !!at && !end; if (!ui.art.hidden) ui.art.src = waiting ? "./assets/start/cook.webp" : dishThing(recipe.title) || "./assets/start/served.webp";
    for (const part of [ui.after, ui.asks]) part.hidden = !end;
    if (!end) return;
     ui.step.textContent = waiting ? "Nearly there" : "Enjoy your meal.";
    ui.after.textContent = waiting ? "A timer is still running." : "Every step is done.";
    // Nobody has leftovers yet. What goes well with it can still be made.
    [...ui.asks.children].forEach((node, i) => { node.hidden = waiting && i < 2; }); ui.asks.dataset.many = waiting ? "1" : "3";
  }
  function render() {
    keepIt();
    // Before a recipe, what she says stands right under the field it is about.
    const under = recipe ? ui.none : ui.write.parentElement; if (under.nextElementSibling !== ui.said) under.after(ui.said);
    root.dataset.page = !recipe ? "none" : !at ? "ready" : at > last() ? "end" : "step";
    ui.title.textContent = recipe ? recipe.title : "Cook with me"; ui.title.translate = !recipe; root.style.setProperty("--title-sign", signFor(recipe?.title)); ui.form.hidden = ui.go.hidden = !recipe; ui.none.hidden = !!recipe;
    ui.voice.setAttribute("aria-pressed", String(aloud)); ui.voice.hidden = !host.voice() || !recipe; sync();
    for (const part of [ui.where, ui.step]) part.hidden = !recipe;
    ui.question.placeholder = recipe && at > last() ? "Ask about this recipe" : "Can I use oil instead?";
    if (!recipe) { for (const part of [ui.uses, ui.needs, ui.times, ui.changed, ui.unsaid]) part.hidden = true; ui.times.replaceChildren(); drawTimers(); return drawNone(); }
    const each = step();
    // An amount in the words of a step is the one it was written with: said here, beside the list, and at each step that names one.
    ui.changed.hidden = at ? !each?.dated : !recipe.from || recipe.from === recipe.serves; ui.changed.textContent = ui.changed.hidden ? "" : at ? each.uses.length ? "This step names the old amounts. The new ones are under it." : "This step names the old amounts. Say “ingredients” for the new ones." : `The steps were written for ${recipe.from}. Where one names an amount, go by this list.`;
    ui.unsaid.hidden = !!at || !recipe.unsaid; ui.missing.textContent = ui.unsaid.hidden ? "" : `Not in any step: ${recipe.unsaid.join(", ")}.`;
    ui.where.textContent = each ? `Step ${at} of ${last()}` : at ? "" : recipe.serves ? recipe.serves === 1 ? "For 1 person" : `For ${recipe.serves} people` : "";
    ui.step.textContent = each ? each.text : at ? "" : "Get these ready"; waiting = undefined; ui.step.translate = !each; ui.step.dataset.long = !each ? "" : each.text.length > 150 ? "very" : each.text.length > 80 ? "yes" : "";
    ui.uses.hidden = !each?.uses.length; ui.uses.replaceChildren(...(each?.uses ?? []).map(words => { const use = own(make("li", "", words)); withThings(things => things.showThing(use, "", things.foodThing(words))); return use; }));
    ui.needs.hidden = !!at; if (!at) ui.needs.replaceChildren(...recipe.needs.map(need));
    ui.times.replaceChildren(...(each?.times ?? []).map(time => { const name = timerName(each, recipe.needs, time.label, recipe.title), node = button(`Start timer, ${brief(time.ms)}`, () => { start(time.ms, name); ui.step.focus({ preventScroll: true }); }, "cook-start"); node.dataset.name = name; return node; }));
    ui.back.textContent = at ? "Back" : "Another dish"; ui.next.textContent = !at ? resume ? `Back to step ${resume}` : "Start cooking" : at === last() ? "Last step done" : at > last() ? "Close" : "Next step";
    ui.stars.replaceChildren(...recipe.steps.map((_, i) => { const item = make("li"), node = button("", () => go(i + 1), "cook-star"); node.append(star()); node.setAttribute("aria-label", `Step ${i + 1}`); if (i + 1 < (at || resume)) node.dataset.done = ""; if (i + 1 === at) node.setAttribute("aria-current", "step"); item.append(node); return item; }));
    drawTimers();
  }
  function drawNone() {
    ui.write.hidden = ui.ideas.hidden = ui.how.hidden = !!writing; ui.wait.hidden = !writing; ui.wait.textContent = writing ? "She is writing the recipe." : "";
    const before = writing ? [] : host.recent(); ui.recent.replaceChildren(...before.map(each => { const row = make("li"); const node = own(button(each.title, () => open(each), "cook-before")); node.style.setProperty("--thing", signFor(each.title)); row.append(node); return row; })); ui.before.hidden = !before.length;
  }
  function sync() {
    if (!root.open) return; const ear = host.ear(); ui.talk.hidden = !host.canTalk(); ui.talk.setAttribute("aria-pressed", String(!!ear)); ui.talk.textContent = ear ? EAR[ear] ?? "Listening" : "Talk"; ui.talk.dataset.ear = ear;
  }

  // ── What is said and asked ──────────────────────────────────
  async function ask(question, spoken = false) {
    const mine = ++asking; host.hush();
    // A list or a reminder is done in the chat, which also says it aloud.
    if (host.errands(question)) { const done = await host.errand(question); if (mine === asking) say(done); return; }
    if (size(question, spoken)) return;
    const sure = recipe && (whenDone(question, recipe.needs) || fromRecipe(question, recipe, at) || kitchenLine(host.sure?.(question), at > last())); if (sure) return tell(sure, { spoken });
    say("Thinking…", "wait");
    const answer = recipe ? await host.ask(kitchenPrompt(recipe, at, question), question).catch(() => null) : null; if (mine !== asking) return;
    tell(answer?.trim() || "I can't answer that right now. Try again in a moment.", { spoken });
  }
  /** "Double it", "make it for 8": the amounts of the open recipe change where they stand, at whatever step. True when that was asked. */
  function size(words, spoken) {
    const asked = recipe && asksForSize(words), next = asked && resized(recipe, asked); if (!next) return false;
    const changed = next.recipe !== recipe; recipe = next.recipe; if (changed) render(); tell(next.words, { spoken }); return true;
  }
  const DO = {
    next: () => onward({ spoken: byVoice }), back: () => go(!at && resume ? resume : at - 1, { spoken: byVoice }),
    // "Say that again" is read aloud. "What do I do now", typed with her voice off, points at the step.
    again(order) { say(""); if (loud(byVoice) || order.aloud && !quiet) read(); else flash(); },
    where() { const words = !at ? "You have not started yet." : at > last() ? "Every step is done." : `Step ${at} of ${last()}.`; say(words); if (loud(byVoice)) host.speak(step() ? `${words} ${step().text}` : words); else flash(); },
    voice(order) {
      if (order.on && !host.voice()) return tell("My voice is not ready on this device.");
      aloud = order.on; quiet = !order.on; ui.voice.setAttribute("aria-pressed", String(aloud));
      if (aloud) { say(""); read(); } else { host.hush(); say("I will stay quiet. The steps are on the screen.", "quiet"); }
    },
    to: order => order.at > last() ? tell(`This recipe has ${last()} steps.`, { spoken: byVoice }) : go(order.at, { spoken: byVoice }),
    needs() { const from = at; if (at) { go(0); if (from <= last()) { resume = from; render(); } } if (loud(byVoice)) host.speak(`${recipe.needs.join(". ")}.`); }, wait() { host.hush(); },
    timer(order) {
      const time = step()?.times[0], ms = order.ms ?? time?.ms; if (!ms) return tell("For how long?", { spoken: byVoice });
      if (ms > 24 * 3_600_000) return tell("My longest kitchen timer is a day.", { spoken: byVoice });
      start(ms, order.name ?? (time && ms === time.ms ? timerName(step(), recipe.needs, time.label, recipe.title) : "kitchen"), byVoice); render(); tell(`${words(ms)}, starting now.`, { spoken: byVoice });
    },
    left(order) { const running = timers.filter(each => each.end > now()); if (!running.length && !order.timer) return false; tell(running.length ? running.toSorted((a, b) => a.end - b.end).map(each => `${each.name[0].toUpperCase()}${each.name.slice(1)}, ${words(each.end - now())}.`).join(" ") : "No timer is running.", { spoken: byVoice }); },
    more(order) { const timer = soonest(); if (!timer) return DO.timer(order); more(timer, order.ms); tell(`${words(order.ms)} more.`, { spoken: byVoice }); },
    quiet() { const rang = timers.filter(each => each.rang); if (!timers.length) return tell("No timer is running.", { spoken: byVoice }); for (const each of rang.length ? rang : [soonest()]) drop(each); say("The timer is off."); },
    amount(order) { const found = amountOf(order.what, recipe.needs); return found.length ? tell(`${found.join(", and ")}.`, { spoken: byVoice }) : false; },
    close: () => at > last() ? done() : root.close(),
  };
  /**
   * A stop word that is the kitchen's and not the microphone's: a ringing timer is silenced, "be quiet" ends her reading along,
   * "stop" ends what she is saying. The microphone stays open for "next". "Stop listening" and "goodbye" still close it.
   */
  function takesStop(text) {
    if (!root.open || !recipe) return false; const order = cookWords(text);
    return timers.some(each => each.rang) && RANG_STOP.test(String(text).trim()) || order?.do === "voice" || order?.do === "wait" && !!host.speaking?.();
  }
  /** Words from the microphone. True when they were for the kitchen, which everything is while this is open. */
  function hear(text) {
    if (!root.open) return false; const order = cookWords(text), rang = timers.some(each => each.rang);
    if (!recipe) { if (order?.do === "close") root.close(); else { const dish = !order && !writing && dishSaid(text); if (dish) void write(dish); } return true; }
    if (rang && RANG_STOP.test(text.trim())) { DO.quiet(); return true; }
    byVoice = true; try { if (order && DO[order.do](order) !== false) return true; } finally { byVoice = false; }
    // What the recipe answers, a change of its size and first aid are for her however they are said: "are we almost done", "I cut my finger".
    if (order || isForHer(text) || asksForSize(text) || fromRecipe(text, recipe, at) || host.sure?.(text)?.urgent || host.errands(text)) { void ask(text, true); return true; }
    say(`I heard “${text.trim().slice(0, 80)}”. Say “next”, or ask me something.`, "quiet"); return true;
  }
  async function write(dish) {
    dish = dish.trim(); if (!dish || writing) return; writing = dish; say(""); render();
    const wrong = await host.write(dish); writing = ""; if (root.open && !recipe) { render(); if (wrong) { if (!ui.dish.value) ui.dish.value = dish; say(wrong, "error"); } }
  }

  function another() { recipe = null; at = 0; resume = 0; asking++; host.leave(); host.hush(); say(""); render(); ui.dish.focus({ preventScroll: true }); }
  /** Eaten: the next time it asks what to cook. */
  function done() { root.close(); recipe = null; at = 0; host.work?.forget(); }
  /** @param {object} [next] from readRecipe; without one, the recipe that was open goes on */
  function open(next) {
    const sameOne = recipe && next && recipe.title === next.title && recipe.steps.length === next.steps.length && recipe.steps[0].text === next.steps[0].text;
    if (next && !sameOne) { recipe = next; at = 0; resume = 0; got = new Set(); } else if (recipe && at > last()) at = 0;
    writing = ""; asking++; const fresh = !root.open; if (fresh) { aloud = host.voice() && host.aloud(); quiet = false; say(""); root.showModal(); host.awake(true); } render(); if (next || fresh) (recipe ? ui.step : ui.dish).focus({ preventScroll: true });
    if (aloud && recipe) read(); return recipe;
  }
  ui.next.addEventListener("click", () => at > last() ? done() : onward()); ui.back.addEventListener("click", () => at ? go(at - 1) : another());
  ui.voice.addEventListener("click", () => { aloud = !aloud; quiet = false; ui.voice.setAttribute("aria-pressed", String(aloud)); if (aloud) read(); else host.hush(); });
  ui.talk.addEventListener("click", () => { quiet = false; const wrong = host.talk(); if (wrong) say(wrong, "error"); sync(); });
  ui.form.addEventListener("submit", event => { event.preventDefault(); const words = ui.question.value.trim(); if (!words) return; ui.question.value = ""; const order = cookWords(words); if (!order || DO[order.do](order) === false) void ask(words); });
  ui.write.addEventListener("submit", event => { event.preventDefault(); const dish = ui.dish.value; ui.dish.value = ""; void write(dish); });
  // A dish to begin with: one press, and she writes it.
  ui.ideas.addEventListener("click", event => { const dish = event.target.closest(".start-idea")?.querySelector("strong").textContent; if (dish) void write(dish); });
  for (const [words, hint, sign] of AFTERWARDS) {
    const glyph = make("span", "start-glyph"), both = make("span"); dressSign(glyph, sign); both.append(make("strong", "", words), make("small", "", hint));
    // What the app knows is asked in English, the rest with the words on the button, so she answers in the owner's language.
    const node = button("", () => { const exact = kitchenLine(host.sure?.(words), true); if (exact) { asking++; host.leave(); host.hush(); tell(exact); } else void ask(both.firstChild.textContent); }, "start-idea"); node.append(glyph, both); ui.asks.append(node);
  }
  ui.when.addEventListener("click", () => void ask(`When do I add the ${recipe.unsaid.join(" and the ")}?`));
  ui.close.addEventListener("click", () => root.close());
  root.addEventListener("keydown", event => { if (!recipe || event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey || /^(?:INPUT|TEXTAREA|BUTTON)$/.test(event.target.tagName)) return; if (["Enter", " ", "ArrowRight", "PageDown"].includes(event.key)) { event.preventDefault(); onward(); } else if (["ArrowLeft", "PageUp"].includes(event.key)) { event.preventDefault(); go(at - 1); } });
  root.addEventListener("close", () => { asking++; host.awake(false); host.leave(); host.hush(); host.work?.save(); });

  /**
   * COOK-CHAT-1: "next" and "go back a step", written in the chat after the kitchen was closed. It opens again at that
   * step. @returns {{ text: string, open: boolean } | null} null when it is about something else
   */
  function asked(text) {
    if (root.open || !recipe) return null; const order = cookWords(text), known = fromRecipe(text, recipe, at); if (known) return { text: known, open: false };
    if (step() && /^(?:and |so )?how long (?:is|does|for|do i do) ?(?:this|that|it)?(?: step| one)?(?: take)?[?.!]*$/i.test(text.trim())) return { text: "The recipe gives no time for this step.", open: false };
    if (!order || order.do === "again" && !/again|repeat|read/i.test(text)) return null;
    if (order.do === "close") return { text: "Okay. Say “cook with me” and we go on where we stopped.", open: false };
    if (["next", "back", "to", "again", "where", "needs"].includes(order.do)) {
      const want = { next: at + 1, back: at - 1, to: order.at }[order.do] ?? at; if (want > last()) return { text: "Every step is done.", open: false };
      if (order.do === "needs") return { text: `${recipe.needs.join(", ")}.`, open: false };
      at = Math.max(0, want); keepIt(); return { text: at ? `Step ${at} of ${last()}: ${step().text}` : "First get everything ready, then say “next”.", open: true };
    }
    if (order.do === "amount") { const found = amountOf(order.what, recipe.needs); return found.length ? { text: `${found.join(", and ")}.`, open: false } : null; }
    return null;
  }
  restore();
  return { open, hear, asked, takesStop, sync, /** The reminders behind these timers are told here, not in the chat. */ due: tick, get isOpen() { return root.open; }, get recipe() { return recipe; }, get timers() { return timers; }, get cooking() { return root.open && !!recipe; }, light() { host.awake(true); }, /** Nothing is kept of what was cooked. */ forget() { for (const each of [...timers]) drop(each); recipe = null; at = 0; host.work?.forget(); if (root.open) root.close(); } };
}
