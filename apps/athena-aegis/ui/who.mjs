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
 * not. `extra` are more tiles at the end, `asked` is told that a PIN is wanted.
 */
export function drawPeople(box, state, enter, { extra = [], asked = () => {} } = {}) {
  if (!box.nextElementSibling?.classList.contains("who-ask")) box.after(make("div", "who-ask"));
  const below = box.nextElementSibling, trouble = make("p", "who-trouble"); trouble.setAttribute("role", "alert");
  below.replaceChildren(trouble);
  const tiles = state.people.map(person => {
    const here = person.id === state.active.id && !state.locked, row = make("li", "who-person"), tile = make(here ? "div" : "button", "who-go"), face = faceOf(person);
    if (person.asks && !here) face.append(lock());
    const words = make("span", "who-name"); words.append(make("strong", "", person.name), make("small", "", [person.child ? "Child" : "", here ? "Using Athena now" : ""].filter(Boolean).join(" · ")));
    tile.append(face, words); row.append(tile);
    if (here) { tile.dataset.here = "true"; return row; }
    tile.type = "button"; tile.setAttribute("aria-label", state.locked ? `Open as ${person.name}` : `Switch to ${person.name}`);
    const attempt = async (pin, field) => {
      const all = [...box.querySelectorAll("button"), ...below.querySelectorAll("button")];
      for (const button of all) button.disabled = true;
      trouble.textContent = "";
      try { await enter(person.id, pin); } catch (error) { trouble.textContent = plainTrouble(error); for (const button of all) button.disabled = false; if (field) { field.value = ""; field.focus(); } else tile.focus(); }
    };
    tile.addEventListener("click", () => {
      asked(person);
      below.replaceChildren(trouble); trouble.textContent = "";
      for (const other of box.querySelectorAll("[data-asked]")) delete other.dataset.asked;
      if (!person.asks) return void attempt("");
      const form = make("form", "who-pin"), label = make("label", "", `PIN of ${person.asks}`), field = make("input"), open = make("button", "", "Open");
      field.type = "password"; field.maxLength = 64; field.autocomplete = "off"; label.append(field); form.append(label, open);
      form.addEventListener("submit", event => { event.preventDefault(); void attempt(field.value, field); });
      tile.dataset.asked = "true"; below.prepend(form); field.focus(); form.scrollIntoView({ block: "nearest" });
    });
    return row;
  });
  box.replaceChildren(...tiles, ...extra);
}

/** The locked window: nothing but the people and the PIN. */
function door(state, invoke) {
  return new Promise(done => {
    const dialog = make("dialog", "who-door"), title = make("h1", "", "Who is there?"), list = make("ul", "who-list");
    title.id = "who-door-title"; dialog.setAttribute("aria-labelledby", title.id);
    dialog.append(title, list); dialog.addEventListener("cancel", event => event.preventDefault());
    // Chrome closes on a second Escape whatever `cancel` says.
    dialog.addEventListener("close", () => { if (!finished) dialog.showModal(); });
    let finished = false;
    drawPeople(list, state, async (id, pin) => {
      const now = readPeople(await invoke("profile_switch", { id, pin }));
      if (!now || now.locked) throw new Error("That did not work. Try again.");
      finished = true; dialog.close(); dialog.remove(); done(now);
    });
    document.body.append(dialog); dialog.showModal();
    const first = list.querySelector("button"); first?.focus();
    if (state.people.length === 1) first?.click(); // Alone, there is nothing to choose.
  });
}

export async function findOut(core = globalThis.__TAURI__?.core) {
  if (typeof core?.invoke !== "function") return ALONE;
  let state = null;
  try { state = readPeople(await core.invoke("profile_list")); } catch { /* Native code still refuses what it must. */ }
  if (!state) return ALONE;
  return state.locked ? door(state, (name, args) => core.invoke(name, args)) : state;
}

/** Who is using this window; it reloads when that changes. */
export const who = await findOut();
