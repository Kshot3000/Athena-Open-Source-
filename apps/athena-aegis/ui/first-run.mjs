// FIRST-RUN-1: from a fresh install to a first answer, with one button.
//
// The window looks at the PC or phone (src-tauri/src/pc_check.rs), says in plain words
// what suits it, and works through the downloads with the PACKS-1 calls. What
// it advises comes from file sizes against memory. Nothing here is measured
// on the owner's device, and the words say so.
import { createEta, packReady, percent, progressText, sizeText } from "./packs.mjs";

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
  const lite = packs.some(p => p.id === "qwen3.5-0.8b"), memory = pc?.memory ?? 0, roomy = memory >= 7 * GIB;
  const facts = [
    ["Memory (RAM)", memory ? memoryText(memory) : "Could not check"],
    ["Free space", pc && pc.free !== null ? sizeText(pc.free) : "Could not check"],
  ];
  const words = lite ? `This is the Lite app for slower phones. Its small brain gets more facts wrong.${roomy ? " This phone should have enough memory for the standard app, which answers better." : ""}`
    : memory && !roomy ? "This phone has little memory. Her brain may be slow here, or may not start. The Lite app needs less, but gets more facts wrong."
    : "She thinks on this phone, so longer answers take a while.";
  return { facts, words, bigger: null };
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
  // The file has to sit in the card's own memory, or for the one built to be
  // split, across the card and plenty of ordinary memory.
  const extra = video >= 22 * GIB ? bigger("glimmer-30b") : video >= 11 * GIB && memory >= 60 * GIB ? bigger("qwen4-35b-a3b") : null;
  if (video >= 22 * GIB && packs.some(p => p.kind === "model" && p.model === "glimmer-30b" && packReady(p)))
    facts.push(["Glimmer, a bigger brain", "Already on this PC. Once she is awake, pick it in the menu under Models. Its maker, Meta, says it is not for anyone under 18."]);
  return { facts, words, bigger: extra };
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

export const FIRST_ASKS = ["What can you do?", "What's going on in the world?", "Help me write a short thank-you note"];

/**
 * The window. `awake()` says whether her brain is loaded, `failed()`
 * why it could not, and `wake()` tries again; `changed` runs
 * for each finished pack, `ask` puts a first question in the message box.
 */
export function mountFirstRun(dialog, { api, check, changed = () => {}, finished = () => {}, awake = () => false, failed = () => "", wake = () => {}, draft = () => "", ask = () => {}, place = "PC" }) {
  const $ = id => dialog.querySelector(`[data-first="${id}"]`);
  const make = (tag, text, className) => {
    const node = dialog.ownerDocument.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  };
  const phone = place === "phone";
  let shown = "", packs = [], pc = null, advice = advise(null, [], place), running = null, pausing = false, trouble = "", line = "", opened = false;
  const chosen = new Set();

  const mood = () => `${awake()}${failed()}`;
  function draw() {
    shown = mood();
    const why = awake() ? "" : failed();
    const queue = setupOrder(packs, [...chosen]), left = bytesLeft(queue), short = running ? 0 : spaceShort(pc, left);
    // Everything she needs is here, whether it came with the app or not.
    const whole = packs.some(p => p.starter) && packs.every(p => !p.starter || packReady(p)) && !running;
    dialog.dataset.step = whole ? "done" : running ? "loading" : "start";
    $("title").textContent = whole ? awake() ? "Athena is awake" : why ? "Athena did not wake up" : "Athena is waking up" : running ? "Getting Athena ready" : "Let's wake Athena";
    // A question already typed is the first question.
    const waiting = whole && !why && !!draft();
    $("intro").textContent = waiting ? "Your question is still in the message box. Close this and press Ask."
      : whole && why ? why
      : whole ? awake() ? `Everything she needs is on this ${place}, and there is no account to make. Try one of these:`
        : `Everything she needs is on this ${place}. She is loading her brain, which can take a minute. Pick a first question while you wait:`
      : running && awake() && !phone ? "She is awake, so you can close this window and talk to her. The rest keeps arriving."
      : running && phone ? "Keep Athena on the screen. If you switch away, Android may stop the download. It carries on from the same place."
      : running ? "You can close this window. The download carries on while Athena is open."
      : `She lives on this ${place}. What is missing is downloaded once, and then she answers without the internet.${phone ? " Use Wi-Fi for this." : ""}`;
    $("pc").hidden = !!running;
    $("facts").replaceChildren(...advice.facts.flatMap(([name, value]) => [make("dt", name), make("dd", value)]));
    $("advice").textContent = advice.words;
    const rows = packs.filter(p => p.starter ? !whole : running ? queue.includes(p) : chosen.has(p.id) && !packReady(p) || p === advice.bigger).map(pack => {
      const eyes = !pack.starter && !running ? eyesOf(packs, pack) : null;
      const total = pack.total + (eyes && !packReady(eyes) ? eyes.total : 0), done = pack.done + (eyes && !packReady(eyes) ? eyes.done : 0);
      const row = make(pack.starter || running ? "div" : "label", undefined, "first-pack");
      row.dataset.state = packReady(pack) ? "ready" : running === pack.id ? "loading" : "waiting";
      if (!pack.starter && !running) {
        const box = make("input");
        box.type = "checkbox";
        box.checked = chosen.has(pack.id);
        box.addEventListener("change", () => { if (box.checked) chosen.add(pack.id); else chosen.delete(pack.id); draw(); dialog.querySelector(`input[value="${pack.id}"]`)?.focus(); });
        box.value = pack.id;
        row.append(box);
      } else row.append(make("span", undefined, "first-dot"));
      const words = make("span", pack.title);
      if (!pack.starter && pack.kind === "model") words.append(make("small", `Extra. Deeper answers, slower to load${eyesOf(packs, pack) ? "" : ", and no photos"}.${pack.model === "glimmer-30b" ? " Its maker, Meta, says it is not for anyone under 18." : ""} Pick it in the menu under Models.`));
      row.append(words, make("span", packReady(pack) ? "Ready" : done ? `${percent(done, total)}% of ${sizeText(total)}` : sizeText(total), "first-size"));
      return row;
    });
    $("packs").replaceChildren(...rows);
    $("progress").hidden = !running;
    $("line").textContent = line;
    $("trouble").textContent = short ? `This ${phone ? "phone" : "drive"} needs ${sizeText(short)} more free space${chosen.size ? ", or fewer extras" : ""}.` : trouble;
    $("trouble").hidden = !$("trouble").textContent;
    const go = $("go"), begun = queue.some(p => p.done > 0);
    const waking = whole && !!why && !queue.length;
    go.hidden = !queue.length && !waking || !!running;
    go.disabled = !waking && !queue.length;
    go.dataset.short = short > 0;
    go.textContent = waking ? "Wake her again" : short ? "I made room, check again" : trouble ? "Try again" : begun ? `Carry on, ${sizeText(left)} left` : `Download ${sizeText(left)}${whole ? "" : " and wake her"}`;
    $("pause").hidden = !running;
    $("pause").disabled = pausing;
    $("later").textContent = whole || running ? "Close" : "Not now";
    $("asks").hidden = !whole || waiting || !!why;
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
    const extras = [...chosen];
    for (let pack; !pausing && (pack = setupOrder(packs, extras)[0]);) {
      const eta = createEta();
      running = pack.id;
      line = "Connecting…";
      draw();
      const bar = $("bar");
      bar.max = pack.total;
      bar.value = pack.done;
      try {
        const result = await api.download(pack.id, event => {
          line = progressText(event, eta(event));
          $("line").textContent = line;
          bar.value = event.done;
        });
        await list();
        if (!packReady(result)) break;
        changed(result);
      } catch (error) {
        trouble = String(error?.message ?? error);
        await list();
        break;
      }
    }
    running = null;
    pausing = false;
    line = "";
    draw();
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
    try { await api.pause(); } catch (error) { trouble = String(error?.message ?? error); draw(); }
  });
  for (const id of ["later", "close"]) $(id).addEventListener("click", () => dialog.close());
  $("asks").append(...FIRST_ASKS.map(text => {
    const button = make("button", text);
    button.type = "button";
    button.addEventListener("click", () => { dialog.close(); ask(text); });
    return button;
  }));
  return Object.freeze({
    open, refresh: async () => { if (!running) await refresh(); else draw(); },
    /** Open by itself on the first launch, and while she has no brain at all. */
    async offer({ first = false } = {}) { await list(); if (brainMissing(packs) || first && packs.length) await open(); },
    needed: () => brainMissing(packs),
    /** Her brain may have just loaded, or stopped. */
    woke() { if (dialog.open && mood() !== shown) draw(); },
  });
}
