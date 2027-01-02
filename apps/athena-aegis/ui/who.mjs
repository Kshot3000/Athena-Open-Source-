/**
 * PROFILE-1: who is using Athena.
 *
 * Native code decides (src-tauri/src/profiles.rs) and refuses every other
 * command while a profile is locked. This module asks before anything is
 * read from storage, because device-storage.mjs waits for it: until a locked
 * profile is opened, no note or chat is loaded into the window at all.
 */
import { plainTrouble } from "./trouble.mjs";
export const OWNER = "owner";
const ID = /^(?:owner|[0-9a-f]{12})$/;

export function readPeople(raw) {
  const people = (Array.isArray(raw?.people) ? raw.people : []).filter(p => ID.test(p?.id) && typeof p.name === "string")
    .map(p => Object.freeze({ id: p.id, name: p.name.slice(0, 30), child: p.kind === "child", hasPin: p.has_pin === true, asks: typeof p.asks === "string" ? p.asks : "" }));
  const active = people.find(p => p.id === raw?.active);
  return active && people.some(p => p.id === OWNER) ? Object.freeze({ active, people, locked: raw.locked === true }) : null;
}

/** Without native code, or before anyone made a second profile, there is only the owner. */
export const ALONE = readPeople({ active: OWNER, people: [{ id: OWNER, name: "Me", kind: "adult" }] });

const prefixOf = id => `profile.${id}.`;
/** One person's part of the storage. The owner's names stay as they were before there were profiles. */
export function storageOf(raw, id) {
  if (!raw || id === OWNER) return raw;
  const prefix = prefixOf(id);
  return Object.freeze({
    getItem: key => raw.getItem(prefix + key),
    setItem: (key, value) => raw.setItem(prefix + key, value),
    removeItem: key => raw.removeItem(prefix + key),
  });
}
export function erasePerson(raw, id) {
  if (!raw || id === OWNER || !ID.test(id)) return;
  for (const key of Object.keys(raw)) if (key.startsWith(prefixOf(id))) raw.removeItem(key);
}

const make = (tag, className = "", text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };

const SVG = "http://www.w3.org/2000/svg";
function lock() {
  const svg = document.createElementNS(SVG, "svg"), path = document.createElementNS(SVG, "path");
  svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("aria-hidden", "true"); svg.setAttribute("class", "who-lock");
  path.setAttribute("d", "M8 11V8a4 4 0 0 1 8 0v3M6.5 11h11v8h-11z"); svg.append(path); return svg;
}
/** A round face with the first letter of the name: gold, or light blue for a child. */
export function faceOf(person) {
  const face = make("span", "who-face", [...person.name][0]?.toUpperCase() ?? "?");
  face.setAttribute("aria-hidden", "true"); face.dataset.child = String(person.child);
  return face;
}

/**
 * The people as faces to press. Who has a PIN is asked for it below them.
 * `enter(id, pin)` resolves when native code agreed and throws its words when
 * not. `extra` are more tiles at the end, `asked` is told that a PIN is wanted,
 * `say` puts words into the chosen language where nothing else does.
 */
export function drawPeople(box, state, enter, { extra = [], asked = () => {}, say = text => text } = {}) {
  if (!box.nextElementSibling?.classList.contains("who-ask")) box.after(make("div", "who-ask"));
  const below = box.nextElementSibling, trouble = make("p", "who-trouble"); trouble.setAttribute("role", "alert");
  below.replaceChildren(trouble);
  const tiles = state.people.map(person => {
    const here = person.id === state.active.id && !state.locked, row = make("li", "who-person"), tile = make(here ? "div" : "button", "who-go"), face = faceOf(person);
    if (person.asks && !here) face.append(lock());
    const words = make("span", "who-name"); words.append(make("strong", "", person.name), make("small", "", [person.child ? say("Child") : "", here ? "Using Athena now" : ""].filter(Boolean).join(" · ")));
    tile.append(face, words); row.append(tile);
    if (here) { tile.dataset.here = "true"; return row; }
    tile.type = "button"; tile.setAttribute("aria-label", state.locked ? say(`Open as ${person.name}`) : `Switch to ${person.name}`);
    const attempt = async (pin, field) => {
      const all = [...box.querySelectorAll("button"), ...below.querySelectorAll("button")];
      for (const button of all) button.disabled = true;
      trouble.textContent = "";
      try { await enter(person.id, pin); } catch (error) { trouble.textContent = say(plainTrouble(error)); for (const button of all) button.disabled = false; if (field) { field.value = ""; field.focus(); } else tile.focus(); }
    };
    tile.addEventListener("click", () => {
      asked(person);
      below.replaceChildren(trouble); trouble.textContent = "";
      for (const other of box.querySelectorAll("[data-asked]")) delete other.dataset.asked;
      if (!person.asks) return void attempt("");
      const form = make("form", "who-pin"), label = make("label", "", say(`PIN of ${person.asks}`)), field = make("input"), open = make("button", "", say("Open"));
      field.type = "password"; field.maxLength = 64; field.autocomplete = "off"; label.append(field); form.append(label, open);
      form.addEventListener("submit", event => { event.preventDefault(); void attempt(field.value, field); });
      tile.dataset.asked = "true"; below.prepend(form); field.focus(); form.scrollIntoView({ block: "nearest" });
    });
    return row;
  });
  box.replaceChildren(...tiles, ...extra);
}

/** The page's own `data-motion` says "paused" until the app has started, so only the system's wish counts here. */
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** DOOR-1: the PIN can be looked at before it is sent, because five wrong ones mean a wait. */
function peek(field, say) {
  const button = make("button", "who-peek"), svg = document.createElementNS(SVG, "svg"), path = document.createElementNS(SVG, "path");
  svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("aria-hidden", "true"); path.setAttribute("d", "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12ZM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z"); svg.append(path);
  button.type = "button"; button.setAttribute("aria-label", say("Show the PIN")); button.setAttribute("aria-pressed", "false"); button.append(svg);
  button.addEventListener("click", () => { const shown = field.type === "password"; field.type = shown ? "text" : "password"; button.setAttribute("aria-pressed", String(shown)); field.focus(); });
  return button;
}

/**
 * The app reads its language after the door, so the door brings its own words:
 * the pack that opening.js has already asked for, in the language of the device's owner.
 */
async function doorWords() {
  const english = text => text;
  try {
    let kept = null; try { kept = localStorage.getItem("athena.language.v1"); } catch { /* Then the device's own. */ }
    const codes = ["en", "es", "fr", "de", "it", "pt"], code = codes.includes(kept) ? kept : String(navigator.languages?.[0] ?? "").toLowerCase().split("-")[0];
    if (code === "en" || !codes.includes(code)) return english;
    const pack = (await import(`./lang/${code}.mjs`)).default, open = ["Open as {}", "PIN of {}", "That is not the PIN of {}.", "Type the PIN of {}.", "Too many wrong tries. Try again in {} minutes.", "Too many wrong tries. Try again in {} minute."].map(text => [text.split("{}"), pack[text]]);
    document.documentElement.lang = code;
    return text => {
      if (Object.hasOwn(pack, text)) return pack[text];
      const found = open.find(([[before, after], words]) => words && text.length > before.length + after.length && text.startsWith(before) && text.endsWith(after));
      return found ? found[1].replace("{}", () => text.slice(found[0][0].length, text.length - found[0][1].length)) : text;
    };
  } catch { return english; }
}

/**
 * The locked window: nothing but the people and the PIN. DOOR-1: who has a PIN
 * comes to the middle alone when pressed, so the page asks one thing at a time
 * and fits above a phone's keyboard.
 */
function door(state, invoke, say) {
  return new Promise(done => {
    const dialog = make("dialog", "who-door"), title = make("h1", "", say("Who is there?")), list = make("ul", "who-list"), others = make("button", "who-others", say("Someone else"));
    title.id = "who-door-title"; dialog.setAttribute("aria-labelledby", title.id); others.type = "button"; others.hidden = true;
    dialog.append(title, list); let finished = false, asked = null;
    const back = () => {
      if (!asked || others.disabled) return;
      const tile = asked; asked = null; delete dialog.dataset.asking; delete tile.dataset.asked; tile.inert = false; others.hidden = true; title.textContent = say("Who is there?");
      dialog.querySelector(".who-pin")?.remove(); dialog.querySelector(".who-trouble").textContent = ""; tile.focus();
    };
    others.addEventListener("click", back);
    dialog.addEventListener("cancel", event => { event.preventDefault(); if (state.people.length > 1) back(); });
    // Chrome closes on a second Escape whatever `cancel` says.
    dialog.addEventListener("close", () => { if (!finished) dialog.showModal(); });
    drawPeople(list, state, async (id, pin) => {
      others.disabled = true;
      try {
        const now = readPeople(await invoke("profile_switch", { id, pin }));
        if (!now || now.locked) throw new Error("That did not work. Try again.");
        finished = true; dialog.close(); dialog.remove(); done(now);
      } catch (error) {
        others.disabled = false;
        if (!still()) dialog.querySelector(".who-pin")?.animate?.({ translate: ["0", "-7px", "6px", "-4px", "2px", "0"] }, { duration: 340, easing: "ease-out" });
        // The face above says whose PIN it is, and "the PIN of Me" is no English.
        const words = String(error?.message ?? error), own = asked && state.people.some(p => p.id === id && p.asks === p.name);
        throw own && /^That is not the PIN of /.test(words) ? new Error("That is not the right PIN.") : own && /^Type the PIN of /.test(words) ? new Error("Type your PIN first.") : error;
      }
    }, { say });
    list.nextElementSibling.after(others);
    // Before the press is answered: where the face stood. After it: the one face glides from there to the middle.
    let from = null;
    list.addEventListener("click", event => { from = event.target.closest(".who-go")?.querySelector(".who-face").getBoundingClientRect() ?? null; }, true);
    list.addEventListener("click", event => {
      const tile = event.target.closest(".who-go[data-asked]"), form = dialog.querySelector(".who-pin"); if (!tile || !form) return;
      const person = state.people[[...list.children].indexOf(tile.parentElement)], field = form.querySelector("input"), label = form.querySelector("label"), face = tile.querySelector(".who-face");
      if (person.asks === person.name) label.firstChild.data = say("Your PIN");
      label.after(peek(field, say)); asked = tile; tile.inert = true; dialog.dataset.asking = "true"; others.hidden = state.people.length < 2; title.textContent = say("Welcome back."); field.focus();
      const to = face.getBoundingClientRect(); if (!from?.width || still()) return;
      face.animate?.({ translate: [`${from.x + from.width / 2 - to.x - to.width / 2}px ${from.y + from.height / 2 - to.y - to.height / 2}px`, "0 0"], scale: [String(from.width / to.width), "1"] }, { duration: 380, easing: "cubic-bezier(.2,.8,.2,1)" });
      for (const node of [title, form, others]) node.animate?.({ opacity: [0, 1] }, { duration: 380, easing: "ease-out" });
    });
    document.body.append(dialog); dialog.showModal();
    // By finger nobody is marked before anyone was pressed.
    const first = list.querySelector("button"); if (matchMedia("(pointer: coarse)").matches) { dialog.tabIndex = -1; dialog.focus(); } else first?.focus();
    if (state.people.length === 1) first?.click(); // Alone, there is nothing to choose.
  });
}

export async function findOut(core = globalThis.__TAURI__?.core) {
  if (typeof core?.invoke !== "function") return ALONE;
  let state = null;
  try { state = readPeople(await core.invoke("profile_list")); } catch { /* Native code still refuses what it must. */ }
  if (!state) return ALONE;
  return state.locked ? door(state, (name, args) => core.invoke(name, args), await doorWords()) : state;
}

/** Who is using this window; it reloads when that changes. */
export const who = await findOut();
