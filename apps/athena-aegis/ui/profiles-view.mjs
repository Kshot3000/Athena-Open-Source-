/** PROFILE-1: the Profiles page, and what a child's profile leaves out. */
import { OWNER, drawPeople, erasePerson, faceOf, readPeople } from "./who.mjs";
import { plainTrouble } from "./trouble.mjs";

/** Menu buttons a child keeps. A new screen stays closed until it is added here. */
export const CHILD_SCREENS = Object.freeze(["nav-studio", "nav-lessons", "nav-flash", "nav-kids", "nav-coding", "nav-sky", "nav-molecules", "nav-music", "nav-graphs", "nav-chess", "nav-guess", "nav-crossword", "nav-scores", "nav-wheel", "nav-sudoku", "nav-solitaire", "nav-jigsaw", "nav-workout", "nav-tuner", "nav-metronome", "nav-practice", "nav-prompter", "nav-songbook", "nav-books", "nav-solar", "nav-physics", "nav-play", "nav-beats", "nav-places", "nav-water", "nav-draw", "nav-collage", "nav-poster", "nav-roomplan", "nav-writer", "nav-sheet", "nav-cards", "nav-qr", "nav-password", "nav-lists", "nav-habits",
  "find-conversations", "new-chat", "nav-memory", "nav-reminders", "nav-access", "nav-language", "nav-profiles", "nav-voice", "voice-pace", "nav-voices", "nav-skies", "nav-wake", "mic-motion", "drawer-motion", "drawer-sounds"]);
/** Windows inside those screens that are not opened from the menu. */
const CHILD_WINDOWS = Object.freeze(["mic-confirm", "about-dialog"]);
export const CHILD_ANSWER = "I leave that to grown-ups. Shall we look at the stars, play chess or make a story instead?";

/** Another brain or a download. The list of them is not even loaded for a child. */
export const BRAIN_ASKED = /^(?:(?:hey |ok(?:ay)? )?athena,? )?(?:please |can you |could you )?(?:use|switch to|change to|turn on|load|start|get|download|install|remove|delete)\b.*\b(?:glimmer|qwen|gemma|gemini|gpt|chatgpt|openai|claude|copilot|llama|mistral|deepseek|(?:big(?:ger)?|other|small(?:er)?|new|different|better) (?:brain|model)|(?:brain|model)s?)\b|\bhugging ?face\b/i;

export function closeForChild(root, notify) {
  for (const button of root.querySelectorAll(".ability[id],#find-conversations,#new-chat")) if (!CHILD_SCREENS.includes(button.id)) { button.hidden = true; button.disabled = true; }
  for (const id of ["attach-document", "attach-photo", "document-open", "attach-file", "attach-photo-file", "change-brain"]) { const node = root.getElementById(id); if (node) { node.hidden = true; node.disabled = true; } }
  const open = new Set([...CHILD_WINDOWS, ...CHILD_SCREENS.map(id => root.getElementById(id)?.getAttribute("aria-controls")).filter(Boolean)]);
  for (const dialog of root.querySelectorAll("dialog[id]")) if (!open.has(dialog.id)) dialog.showModal = dialog.show = () => notify(CHILD_ANSWER);
}

/** "Switch profile", "add a profile for my daughter". Whole sentences only. Says which step to open: "add", "child", "open", or "" for something else. */
export function parseProfileRequest(content) {
  const text = String(content).trim().toLowerCase().replace(/[.!?]+$/, "").replace(/^(?:hey |ok(?:ay)? )?athena,? /, "").replace(/^(?:please |can you |could you |i want to )+/, "").replace(/ please$/, "");
  if (/^(?:turn|switch) on (?:the )?kids'? mode$/.test(text)) return "child";
  const add = /^(?:(?:add|make|create|set up|i need|i'd like|i want) )?(?:a|another|a new|new) (child(?:'s)? |kids?(?:'s?)? )?profile(?: for .{1,40})?$/.exec(text);
  if (add) return add[1] ? "child" : "add";
  return /^(?:switch|change|open|show|manage)(?: me)?(?: the| my)? (?:profiles?|users?)(?: page)?$|^\/profiles?$/.test(text) ? "open" : "";
}

/** One thing at a time: the faces, and below them the one step that was opened. */
export function createProfiles(root, host) {
  const ui = Object.fromEntries([...root.querySelectorAll("[data-profiles]")].map(node => [node.dataset.profiles, node]));
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; if (tag === "button") node.type = "button"; return node; };
  let state = host.who, step = "", leaving = "", adder = null;
  const mine = () => state.active, owner = () => mine().id === OWNER, others = () => state.people.filter(p => p.id !== OWNER);
  // Each sentence is a text of its own, so that it can be translated.
  const say = (texts, tone = "") => {
    ui.status.replaceChildren(...[texts].flat().filter(Boolean).flatMap((text, i) => i ? [" ", make("span", "", text)] : [make("span", "", text)])); ui.status.dataset.tone = tone;
    if (texts.length && root.open) ui.status.scrollIntoView({ block: "nearest" });
  };
  const wrong = (text, field) => { say(text, "error"); field?.focus(); return false; };
  const empty = () => { for (const field of [ui.name, ui.firstpin, ui.firstagain, ui.current, ui.pin, ui.again]) field.value = ""; ui.child.checked = false; leaving = ""; };
  async function ask(name, args) {
    try {
      const now = readPeople(await host.call(name, args));
      if (now) state = now;
      return true;
    } catch (error) { say(plainTrouble(error), "error"); return false; }
  }
  function show(next, { child = false } = {}) {
    step = next; empty(); say(""); ui.child.checked = child; draw();
    ({ add: ui.name, pin: mine().hasPin ? ui.current : ui.pin, leave: ui.leave.querySelector("button") })[step]?.focus();
  }
  /** The step is done or given up: the keyboard goes back to where it came from. */
  function shut(back) { step = ""; empty(); draw(); (back?.() ?? ui.title)?.focus(); }
  function draw() {
    const mayAdd = owner() && host.available;
    adder = null;
    const extra = [];
    if (mayAdd) {
      const row = make("li", "who-person"), face = make("span", "who-face who-plus", "+"), words = make("span", "who-name"); adder = make("button", "who-go");
      face.setAttribute("aria-hidden", "true"); words.append(make("strong", "", "Add a person")); adder.append(face, words); row.append(adder); extra.push(row);
      adder.setAttribute("aria-expanded", String(step === "add")); adder.setAttribute("aria-controls", "profiles-add");
      adder.addEventListener("click", () => step === "add" ? shut(() => adder) : show("add"));
    }
    drawPeople(ui.list, state, async (id, pin) => { const busy = host.busy(); if (busy) throw new Error(busy); host.settle(); await host.call("profile_switch", { id, pin }); host.restart(); }, { extra, asked() { step = ""; empty(); say(""); steps(); } });
    steps();
  }
  function steps() {
    adder?.setAttribute("aria-expanded", String(step === "add"));
    ui.manage.hidden = step !== "add"; ui.mypin.hidden = step !== "pin"; ui.leave.hidden = step !== "leave";
    ui.pinrow.hidden = mine().child || !host.available; ui.leaverow.hidden = !owner() || !host.available || !others().length;
    ui.pinrow.setAttribute("aria-expanded", String(step === "pin")); ui.leaverow.setAttribute("aria-expanded", String(step === "leave"));
    ui.current.closest("label").hidden = !mine().hasPin; ui.clear.hidden = !mine().hasPin;
    ui.pinhead.textContent = mine().hasPin ? "Change your PIN" : "Lock your profile with a PIN"; ui.pinstate.textContent = mine().hasPin ? "On" : "Off";
    ui.childhint.hidden = !ui.child.checked; ui.needpin.hidden = !ui.child.checked || mine().hasPin;
    if (step === "leave") drawLeaving();
  }
  /** Which one, and then what goes with them. Nothing is deleted by the first press. */
  function drawLeaving() {
    const list = others(), person = list.find(p => p.id === leaving) ?? (list.length === 1 ? list[0] : null);
    if (!person) {
      const box = make("div", "who-pick");
      for (const one of list) { const button = make("button", "", ""); button.append(faceOf(one), make("span", "", one.name)); button.setAttribute("aria-label", `Remove ${one.name}`); button.addEventListener("click", () => { leaving = one.id; drawLeaving(); ui.leave.querySelector("button").focus(); }); box.append(button); }
      ui.leave.replaceChildren(make("p", "", "Who should go?"), box); return;
    }
    const end = make("div", "who-end"), stay = make("button", "", "Cancel"), go = make("button", "who-remove", `Delete for good: ${person.name}`);
    stay.addEventListener("click", () => shut(() => ui.leaverow));
    go.addEventListener("click", async () => {
      go.disabled = true;
      if (!await ask("profile_remove", { id: person.id })) { go.disabled = false; return; }
      erasePerson(host.storage(), person.id); host.removed?.(person.id); shut(); say(`${person.name}'s profile, notes and chats are gone.`);
    });
    end.append(stay, go);
    ui.leave.replaceChildren(make("p", "", `Everything Athena keeps for ${person.name} goes too: notes, chats, lists and settings. It cannot be brought back.`), end);
  }
  ui.child.addEventListener("change", steps);
  for (const form of [ui.add, ui.pinform]) form.addEventListener("input", () => { if (ui.status.dataset.tone === "error") say(""); });
  ui.stop.addEventListener("click", () => shut(() => adder));
  ui.add.addEventListener("submit", async event => {
    event.preventDefault();
    const name = ui.name.value.trim(), kind = ui.child.checked ? "child" : "adult", first = kind === "child" && !mine().hasPin, button = ui.add.querySelector("[type=submit]");
    if (button.disabled) return;
    // Looked at here too, so that no PIN is set for a person who then cannot be added.
    if (!name) return void wrong("Type a name first.", ui.name);
    if (state.people.some(p => p.name.toLowerCase() === name.toLowerCase())) return void wrong("There is already a profile with that name.", ui.name);
    if (first && !ui.firstpin.value) return void wrong("Choose your PIN first.", ui.firstpin);
    if (first && ui.firstpin.value !== ui.firstagain.value) return void wrong("The two PINs are not the same.", ui.firstagain);
    button.disabled = true;
    try {
      if (first) { if (!await ask("profile_pin", { current: "", pin: ui.firstpin.value })) return; ui.firstpin.value = ui.firstagain.value = ""; steps(); }
      if (!await ask("profile_add", { name, kind })) { if (first) say([ui.status.textContent, "Your PIN is set. Athena asks for it when she opens."], "error"); return; }
      const added = state.people.findIndex(p => p.name.toLowerCase() === name.toLowerCase());
      shut(() => ui.list.children[added]?.querySelector("button"));
      say([`${name} has a profile now.`, first && "Your PIN is set. Athena asks for it when she opens."], "good");
    } finally { button.disabled = false; }
  });
  const savePin = async pin => { if (await ask("profile_pin", { current: ui.current.value, pin })) { shut(() => ui.pinrow); say(pin ? "Your PIN is set. Athena asks for it when she opens." : "Your PIN is gone.", "good"); } };
  ui.pinform.addEventListener("submit", event => {
    event.preventDefault();
    if (!ui.pin.value) return void wrong("Type a new PIN first.", ui.pin);
    if (ui.pin.value !== ui.again.value) return void wrong("The two PINs are not the same.", ui.again);
    void savePin(ui.pin.value);
  });
  ui.clear.addEventListener("click", () => void savePin(""));
  ui.pinrow.addEventListener("click", () => step === "pin" ? shut(() => ui.pinrow) : show("pin"));
  ui.leaverow.addEventListener("click", () => step === "leave" ? shut(() => ui.leaverow) : show("leave"));
  ui.close.addEventListener("click", () => root.close());
  root.addEventListener("close", () => { step = ""; empty(); say(""); draw(); });
  return Object.freeze({
    /** `asked` is what parseProfileRequest said: "add" and "child" open that step. */
    open(asked = "open") {
      if (!root.open) root.showModal();
      if (!host.available) { draw(); say("Profiles need the installed Athena app."); return; }
      if (asked !== "open" && owner()) show("add", { child: asked === "child" }); else draw();
    },
  });
}
