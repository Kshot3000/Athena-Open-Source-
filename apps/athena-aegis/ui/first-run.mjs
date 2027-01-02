// FIRST-RUN-1: from a fresh install to a first answer, with one button.
//
// The window looks at the PC or phone (src-tauri/src/pc_check.rs), says in plain words
// what suits it, and works through the downloads with the PACKS-1 calls. What
// it advises comes from file sizes against memory. Nothing here is measured
// on the owner's device, and the words say so.
import { BIG_MODEL_ID, BRAINS, LITE_MODEL_ID, PHONE_MODEL_ID, PRODUCT_MODEL_ID, bestBrain, isUncensored } from "./model-catalog.mjs";
import { createEta, packReady, packThing, percent, progressText, sizeText } from "./packs.mjs";
import { askButton } from "./signs.mjs";
import { plainTrouble } from "./trouble.mjs";

const GB = 1e9, GIB = 1024 ** 3;
const size = value => Number.isSafeInteger(value) && value > 0 ? value : null;

export function readPc(raw) {
  if (!raw || typeof raw !== "object") return null;
  const cards = Array.isArray(raw.cards)
    ? raw.cards.filter(c => typeof c?.name === "string" && c.name.trim() && size(c.bytes))
      .map(c => ({ name: c.name.trim().slice(0, 80), bytes: c.bytes, dedicated: c.dedicated === true }))
      .sort((a, b) => b.dedicated - a.dedicated || b.bytes - a.bytes)
    : null;
  return { memory: size(raw.memory_bytes), free: Number.isSafeInteger(raw.free_bytes) && raw.free_bytes >= 0 ? raw.free_bytes : null, card: cards?.[0] ?? null, asked: cards !== null };
}

/** Memory as it is sold: Windows keeps a little back and reports 15.8 for 16. */
export const memoryText = bytes => `${Math.ceil(bytes / GIB - 0.1)} GB`;

/** The one brain a phone app carries is fixed when the app is built. */
function advisePhone(pc, packs) {
  // The standard app runs three brains, the Lite app only the small one. The
  // native side picks the one to start with (phone_variant.rs brain_of).
  const several = packs.filter(p => p.kind === "model" && !isUncensored(p.id)).length > 1, everyday = packs.some(p => p.id === PHONE_MODEL_ID && p.starter), small = packs.some(p => p.id === LITE_MODEL_ID && p.starter);
  const memory = pc?.memory ?? 0, roomy = memory >= (everyday ? 5 : 7) * GIB;
  const facts = [
    ["Memory (RAM)", memory ? memoryText(memory) : "Could not check"],
    ["Free space", pc && pc.free !== null ? sizeText(pc.free) : "Could not check"],
  ];
  const words = several && small ? "She starts with her small brain here. It needs little memory, but gets more facts wrong. You can get the bigger one in Settings under Models."
    : !small && memory && !roomy ? "This phone has little memory. Her brain may be slow here, or may not start. The small one, in Settings under Models, needs less, but gets more facts wrong."
    : small ? `This is the Lite app for slower phones. Its small brain gets more facts wrong.${roomy ? " This phone should have enough memory for the standard app, which answers better." : ""}`
    : "She thinks on this phone, so longer answers take a while.";
  return { facts, words, bigger: null, note: "" };
}

/** What she can run here, in words, and the larger brain that would fit. */
export function advise(pc, packs, place = "PC") {
  if (place === "phone") return advisePhone(pc, packs);
  const bigger = id => packs.find(p => p.kind === "model" && p.model === id && !packReady(p)) ?? null;
  const video = pc?.card?.dedicated ? pc.card.bytes : 0, memory = pc?.memory ?? 0;
  const facts = [
    ["Memory (RAM)", pc?.memory ? memoryText(pc.memory) : "Could not check"],
    ["Graphics card", pc?.card ? `${pc.card.name}${pc.card.dedicated ? `, ${memoryText(pc.card.bytes)}` : ""}` : pc?.asked ? "None found" : "Could not check"],
    ["Free space", pc && pc.free !== null ? sizeText(pc.free) : "Could not check"],
  ];
  let words;
  if (memory && memory < 7 * GIB) words = "This PC has little memory. Her everyday brain may be slow here, or may not start.";
  else if (video >= 6 * GIB) words = "Her everyday brain should run well on this PC's graphics card.";
  else if (memory) words = "Her everyday brain fits this PC. She will think on the processor, so longer answers take a while.";
  else words = "Start with her everyday brain. It is the smallest.";
  const best = bestBrain(pc), extra = best === PRODUCT_MODEL_ID ? null : bigger(best);
  const here = best !== PRODUCT_MODEL_ID && packs.some(p => p.kind === "model" && p.model === best && packReady(p));
  const note = !here ? "" : best === BIG_MODEL_ID
    ? "Glimmer, a bigger brain, is already on this PC. Pick it in Settings under Models once she is awake. Its maker, Meta, says it is not for anyone under 18."
    : `${BRAINS[best].name}, a bigger brain, is already on this PC. Pick it in Settings under Models once she is awake.`;
  return { facts, words, bigger: extra, note };
}

/** A larger brain's own photo file, which arrives with it. */
const eyesOf = (packs, brain) => packs.find(p => p.kind === "vision" && !p.starter && p.model === brain.model) ?? null;

/** Brain first, so she wakes while the rest arrives. */
export function setupOrder(packs, extras = []) {
  const rank = { model: 0, voice: 1, hearing: 2, vision: 3, meaning: 4 };
  const wanted = new Set(packs.filter(p => extras.includes(p.id)).flatMap(p => [p, eyesOf(packs, p)]));
  return packs.filter(p => !packReady(p) && (p.starter || wanted.has(p)))
    .sort((a, b) => b.starter - a.starter || (rank[a.kind] ?? 5) - (rank[b.kind] ?? 5));
}

export const brainMissing = packs => packs.some(p => p.kind === "model" && p.starter && !packReady(p));
export const bytesLeft = packs => packs.reduce((sum, p) => sum + p.total - p.done, 0);
/** The downloader keeps 1 GiB of the drive free. */
export const spaceShort = (pc, bytes) => pc?.free != null && bytes > 0 && pc.free < bytes + GIB ? bytes + GIB - pc.free : 0;

const HELLO = /^(?:hi|hello|hey|hiya|howdy|yo|good (?:morning|afternoon|evening)|hallo|hola|bonjour|salut|ciao|ol[aá]|oi)(?:[ ,]+(?:there|athena))*[ .!?]*$/iu;
const WHO = /^(?:so )?(?:who|what) (?:are|r) (?:you|u)(?: athena)?[ .!?]*$|^(?:who|what) is athena[ .!?]*$|^(?:tell me about|introduce) yourself[ .!?]*$/iu;
const WHEN = /^(?:are you (?:there|ready|awake|up|working|alive|online|here)|when (?:will|are) you (?:be )?(?:ready|awake|done|here)|how (?:long|much longer)(?: is it)? (?:until|till|before) (?:you|this|it)(?: are|re| is|s)? (?:ready|awake|done|here)|how (?:long|much longer)(?: will| does| is)? (?:this|it|that|the download|your brain)(?: going to)? take|how(?: is|s| far is) (?:the|your) (?:download|brain)(?: going| coming along)?)(?: yet| now| still)?[ .!?]*$/iu;
/** "Hello", and nothing more. */
export const isHello = text => HELLO.test(String(text).trim());
/**
 * What she says while her brain is on its way: a hello gets a hello, and not the window about the
 * download again. `later`: this needs her brain, and is answered when it is here.
 */
export function whileArriving(text, arriving) {
  const said = String(text).replace(/[’']/g, ""), share = Math.round((arriving?.share ?? 0) * 100);
  const [, span, count, unit] = /\b(less than a minute|about (\d+) (minute|hour)s?) left$/.exec(arriving?.line ?? "") ?? [];
  const left = !span ? "" : !count ? " Less than a minute left." : count === "1" ? ` About one ${unit} left.` : ` About ${count} ${unit}s left.`;
  const way = (share ? `My brain is still on its way here: ${share}% has arrived.` : "My brain is still on its way here.") + left;
  const meanwhile = "Until then I can do sums, tell you the time anywhere, set reminders and open every page.";
  if (WHO.test(said)) return { text: `I am Athena, your own assistant, and I live on this device. ${way} ${meanwhile}`, later: false };
  if (HELLO.test(said)) return { text: `Hello! I am Athena. ${way} ${meanwhile}`, later: false };
  if (WHEN.test(said)) return { text: `${way} ${meanwhile}`, later: false };
  return { text: `I will answer that. ${way} Leave me open, and the answer comes by itself.`, later: true };
}

export const FIRST_ASKS = ["What can you do?", "What's going on in the world?", "Help me write a short thank-you note"];

/**
 * The window. `awake()` says whether her brain is loaded, `failed()`
 * why it could not, and `wake()` tries again; `changed` runs
 * for each finished pack, `ask` puts a first question in the message box, and
 * `moved` hears each new percent, so the home screen can show it too.
 */
export function mountFirstRun(dialog, { api, check, moved = () => {}, changed = () => {}, finished = () => {}, awake = () => false, failed = () => "", wake = () => {}, draft = () => "", ask = () => {}, tour = () => {}, place = "PC" }) {
  const $ = id => dialog.querySelector(`[data-first="${id}"]`);
  const make = (tag, text, className) => {
    const node = dialog.ownerDocument.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  const phone = place === "phone";
  let shown = "", packs = [], pc = null, advice = advise(null, [], place), running = null, pausing = false, trouble = "", line = "", allLine = "", opened = false, got = 0, told = "";
  const chosen = new Set();

  const mood = () => `${awake()}${failed()}`;
  function draw() {
    shown = mood();
    const why = awake() ? "" : failed();
    const queue = setupOrder(packs, [...chosen]), left = bytesLeft(queue), short = running ? 0 : spaceShort(pc, left);
    // Everything she needs is here, whether it came with the app or not.
    const whole = packs.some(p => p.starter) && packs.every(p => !p.starter || packReady(p)) && !running;
    const step = whole ? "done" : running ? "loading" : "start";
    // The files are listed while they arrive, and on request before that.
    if (dialog.dataset.step !== step) $("files").open = step === "loading";
    dialog.dataset.step = step;
    $("files").hidden = whole;
    $("title").textContent = whole ? awake() ? "Athena is awake" : why ? "Athena did not wake up" : "Athena is waking up" : running ? "Getting Athena ready" : awake() ? "Finish setting up Athena" : "Let's wake Athena";
    // A question already typed is the first question.
    const waiting = whole && !why && !!draft();
    $("intro").textContent = waiting ? "Your question is still in the message box. Close this and press Ask."
      : whole && why ? why
      : whole ? awake() ? `Everything she needs is on this ${place}, and there is no account to make. Try one of these:`
        : `Everything she needs is on this ${place}. She is loading her brain, which can take a minute. Pick a first question while you wait:`
      : running && awake() && !phone ? "She is awake, so you can close this window and talk to her. The rest keeps arriving."
      : running && phone ? "Keep Athena on the screen. If you switch away, Android may stop the download. It carries on from the same place."
      : running ? "You can close this window. The download carries on while Athena is open."
      // Her brain is here and something else is not: nothing in this window wakes her.
      : awake() ? `She is awake and answers already. What is still missing is downloaded once.${phone ? " Use Wi-Fi for this." : ""}`
      : `She lives on this ${place}. What is missing is downloaded once, and then she answers without the internet.${phone ? " Use Wi-Fi for this." : ""}`;
    $("pc").hidden = !!running || whole && awake();
    $("note").textContent = running ? "" : advice.note;
    $("note").hidden = !$("note").textContent;
    $("facts").replaceChildren(...advice.facts.map(([name, value]) => { const fact = make("div"); fact.append(make("dt", name), make("dd", value)); return fact; }));
    $("advice").textContent = advice.words;
    const row = pack => {
      const eyes = !pack.starter && !running ? eyesOf(packs, pack) : null;
      const total = pack.total + (eyes && !packReady(eyes) ? eyes.total : 0), done = (running === pack.id ? Math.max(got, pack.done) : pack.done) + (eyes && !packReady(eyes) ? eyes.done : 0);
      const line = make(pack.starter || running ? "div" : "label", undefined, "first-pack");
      line.style.setProperty("--thing", `url("${packThing(pack)}")`);
      line.dataset.state = packReady(pack) ? "ready" : running === pack.id ? "loading" : "waiting";
      if (!pack.starter && !running) {
        const box = make("input");
        box.type = "checkbox";
        box.checked = chosen.has(pack.id);
        box.addEventListener("change", () => { if (box.checked) chosen.add(pack.id); else chosen.delete(pack.id); draw(); dialog.querySelector(`input[value="${pack.id}"]`)?.focus(); });
        box.value = pack.id;
        line.append(box);
      } else line.append(make("span", undefined, "first-dot"));
      const words = make("span", pack.title);
      if (!pack.starter && pack.kind === "model") words.append(make("small", `Extra. Deeper answers, slower to load${eyesOf(packs, pack) ? "" : ", and no photos"}.${pack.model === BIG_MODEL_ID ? " Its maker, Meta, says it is not for anyone under 18." : ""} Pick it in Settings under Models.`));
      line.append(words, make("span", packReady(pack) ? "Ready" : done ? `${percent(done, total)}% of ${sizeText(total)}` : sizeText(total), "first-size"));
      return line;
    };
    $("packs").replaceChildren(...packs.filter(p => p.starter ? !whole : running && queue.includes(p)).map(row));
    $("extras").replaceChildren(...packs.filter(p => !running && !p.starter && (chosen.has(p.id) && !packReady(p) || p === advice.bigger)).map(row));
    $("progress").hidden = !running;
    $("line").textContent = allLine;
    $("trouble").textContent = short ? `This ${phone ? "phone" : "drive"} needs ${sizeText(short)} more free space${chosen.size ? ", or fewer extras" : ""}.` : trouble;
    $("trouble").hidden = !$("trouble").textContent;
    const go = $("go"), begun = queue.some(p => p.done > 0);
    const waking = whole && !!why && !queue.length;
    go.hidden = !queue.length && !waking || !!running;
    go.disabled = !waking && !queue.length;
    go.dataset.short = short > 0;
    go.textContent = waking ? "Wake her again" : short ? "I made room, check again" : trouble ? "Try again" : begun ? `Carry on, ${sizeText(left)} left` : `Download ${sizeText(left)}${whole || awake() ? "" : " and wake her"}`;
    $("pause").hidden = !running;
    $("pause").disabled = pausing;
    $("later").textContent = whole || running ? "Close" : "Not now";
    $("asks").hidden = !whole || waiting || !!why;
    // The way around needs no brain, so it fills the wait.
    $("tour").hidden = !running && $("asks").hidden;
  }
  /** How much of her brain is here, while it is not all here. */
  function arriving() {
    const brain = packs.find(p => p.kind === "model" && p.starter && !packReady(p));
    if (!brain) return null;
    const here = running === brain.id;
    return { running: here, share: percent(here ? Math.max(got, brain.done) : brain.done, brain.total) / 100, line: here ? line : trouble };
  }
  function tell() {
    const now = arriving(), key = now && `${now.running}${now.share}${now.line.replace(/ · .*/, "")}`;
    if (key !== told) { told = key; moved(); }
  }
  async function refresh() {
    try { packs = await api.list(); } catch { packs = []; }
    advice = advise(pc, packs, place);
    draw();
  }
  async function run() {
    if (running || go().disabled) return;
    if (!setupOrder(packs, [...chosen]).length) { wake(); return; }
    if (go().dataset.short === "true") { trouble = ""; await look(); return; }
    trouble = "";
    pausing = false;
    const extras = [...chosen], asked = setupOrder(packs, extras), sum = asked.reduce((all, p) => all + p.total, 0);
    const whole = createEta();
    // The button pressed goes away: the keyboard and a screen reader go to the name, which says what happens now.
    const pressed = dialog.ownerDocument.activeElement === go();
    for (let pack; !pausing && (pack = setupOrder(packs, extras)[0]);) {
      const eta = createEta();
      running = pack.id;
      line = allLine = "Connecting…";
      // ONE-BAR-1: the bar and the time left are for everything she gets, the number on the button, not for one part of it.
      const before = packs.filter(p => p.id !== pack.id && asked.some(a => a.id === p.id)).reduce((all, p) => all + (packReady(p) ? p.total : p.done), 0);
      got = pack.done;
      draw();
      if (pressed && pack === asked[0]) $("title").focus({ preventScroll: true });
      tell();
      const bar = $("bar");
      bar.max = sum;
      bar.value = before + pack.done;
      try {
        const result = await api.download(pack.id, event => {
          line = progressText(event, eta(event));
          const all = { ...event, done: before + event.done, total: sum };
          $("line").textContent = allLine = progressText(all, whole(all));
          const part = $("packs").querySelector("[data-state=loading] .first-size");
          if (part) part.textContent = `${percent(event.done, event.total)}% of ${sizeText(event.total)}`;
          bar.value = all.done;
          got = event.done;
          tell();
        });
        await list();
        if (!packReady(result)) break;
        changed(result);
      } catch (error) {
        trouble = plainTrouble(error);
        await list();
        break;
      }
    }
    running = null;
    pausing = false;
    line = allLine = "";
    draw();
    tell();
    // What is left of the drive has changed.
    if (dialog.open) void look();
    finished();
  }
  const go = () => $("go");
  async function list() { try { packs = await api.list(); } catch { /* keep what is known */ } }
  async function open() {
    if (dialog.open) return;
    dialog.showModal();
    if (!opened) $("advice").textContent = `Looking at this ${place}…`;
    opened = true;
    await look();
  }
  /** Again each time: the owner may have just freed some space. */
  async function look() {
    if (running) return draw();
    try { pc = readPc(await check()); } catch { pc = null; }
    if (!running) await refresh();
  }
  dialog.ownerDocument.defaultView.addEventListener("focus", () => { if (dialog.open && spaceShort(pc, bytesLeft(setupOrder(packs, [...chosen])))) void look(); });
  $("go").addEventListener("click", () => void run());
  $("pause").addEventListener("click", async () => {
    pausing = true;
    $("pause").disabled = true;
    try { await api.pause(); } catch (error) { trouble = plainTrouble(error); draw(); }
  });
  for (const id of ["later", "close"]) $(id).addEventListener("click", () => dialog.close());
  $("tour").addEventListener("click", () => { dialog.close(); tour(); });
  $("asks").append(...FIRST_ASKS.map(text => {
    const button = askButton(dialog.ownerDocument, text);
    button.addEventListener("click", () => { dialog.close(); ask(text); });
    return button;
  }));
  return Object.freeze({
    open, refresh: async () => { if (!running) await refresh(); else draw(); },
    /** Open by itself on the first launch, and while she has no brain at all. `first` is asked at the last
     *  moment: her brain may have taken a while to load, and the welcome never opens over a chat that has begun. */
    async offer({ first = () => false } = {}) { await list(); if (brainMissing(packs) || packs.length && first()) await open(); },
    needed: () => brainMissing(packs),
    arriving,
    /** On with a paused download, without the window unless something is in the way. */
    async carryOn() { await look(); if (spaceShort(pc, bytesLeft(setupOrder(packs, [...chosen])))) return open(); return run(); },
    /** Her brain may have just loaded, or stopped. */
    woke() { if (dialog.open && mood() !== shown) draw(); },
  });
}
