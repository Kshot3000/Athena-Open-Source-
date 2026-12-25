/** PROFILE-1: the Profiles page, and what a child's profile leaves out. */
import { OWNER, drawPeople, erasePerson, readPeople } from "./who.mjs";

/** Menu buttons a child keeps. A new screen stays closed until it is added here. */
export const CHILD_SCREENS = Object.freeze(["nav-studio", "nav-lessons", "nav-kids", "nav-sky", "nav-molecules", "nav-music", "nav-graphs", "nav-chess", "nav-guess", "nav-sudoku", "nav-solitaire", "nav-workout", "nav-tuner", "nav-books", "nav-solar", "nav-physics", "nav-play", "nav-places", "nav-water", "nav-draw", "nav-qr", "nav-password", "nav-lists",
  "find-conversations", "new-chat", "nav-memory", "nav-reminders", "nav-access", "nav-language", "nav-profiles", "nav-voice", "voice-pace", "nav-wake", "mic-motion", "drawer-motion", "drawer-sounds"]);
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

/** "Switch profile", "who is using you?", "add a profile for my daughter". Whole sentences only. */
export function parseProfileRequest(content) {
  const text = String(content).trim().toLowerCase().replace(/[.!?]+$/, "").replace(/^(?:hey |ok(?:ay)? )?athena,? /, "").replace(/^(?:please |can you |could you |i want to )+/, "").replace(/ please$/, "");
  return /^(?:switch|change|open|show|manage)(?: me)?(?: the| my)? (?:profiles?|users?)(?: page)?$|^(?:(?:add|make|create|set up|i need|i'd like|i want) )?(?:a|another|a new|new) (?:child(?:'s)? |kids?(?:'s?)? )?profile(?: for .{1,40})?$|^(?:turn|switch) on (?:the )?kids'? mode$|^\/profiles?$/.test(text);
}

export function createProfiles(root, host) {
  const ui = Object.fromEntries([...root.querySelectorAll("[data-profiles]")].map(node => [node.dataset.profiles, node]));
  let state = host.who, sure = "", timer = 0;
  const say = (text, tone = "") => { ui.status.textContent = text; ui.status.dataset.tone = tone; };
  const mine = () => state.active, owner = () => mine().id === OWNER;
  async function ask(name, args, after) {
    try {
      const now = readPeople(await host.call(name, args));
      if (now) state = now;
      draw(); after?.();
    } catch (error) { say(String(error?.message ?? error), "error"); }
  }
  function draw() {
    drawPeople(ui.list, state, async (id, pin) => { const busy = host.busy(); if (busy) throw new Error(busy); host.settle(); await host.call("profile_switch", { id, pin }); host.restart(); }, {
      more(person) {
        if (!owner() || person.id === OWNER) return [];
        const remove = document.createElement("button"); remove.type = "button"; remove.className = "who-remove"; if (sure === person.id) remove.dataset.sure = "true";
        remove.textContent = sure === person.id ? "Delete for good?" : "Remove"; remove.setAttribute("aria-label", sure === person.id ? `Delete ${person.name} and everything Athena keeps for them` : `Remove ${person.name}`);
        remove.addEventListener("click", () => {
          clearTimeout(timer);
          if (sure !== person.id) { sure = person.id; timer = setTimeout(() => { sure = ""; draw(); }, 5000); draw(); [...ui.list.querySelectorAll(".who-remove")].find(b => b.dataset.sure)?.focus(); return; }
          sure = "";
          void ask("profile_remove", { id: person.id }, () => { erasePerson(host.storage(), person.id); host.removed?.(person.id); say(`${person.name}'s profile, notes and chats are gone.`); ui.title.focus(); });
        });
        return [remove];
      },
    });
    ui.manage.hidden = !owner() || !host.available; ui.mypin.hidden = mine().child || !host.available;
    ui.current.closest("label").hidden = !mine().hasPin; ui.clear.hidden = !mine().hasPin;
    ui.pinhead.textContent = mine().hasPin ? "Change your PIN" : "Lock your profile with a PIN";
    ui.childhint.hidden = !ui.child.checked; ui.needpin.hidden = !ui.child.checked || mine().hasPin;
  }
  ui.child.addEventListener("change", draw);
  ui.add.addEventListener("submit", event => {
    event.preventDefault(); const name = ui.name.value, kind = ui.child.checked ? "child" : "adult";
    void ask("profile_add", { name, kind }, () => { ui.name.value = ""; ui.child.checked = false; draw(); say(`${name.trim()} has a profile now.`); });
  });
  const savePin = pin => ask("profile_pin", { current: ui.current.value, pin }, () => { ui.current.value = ui.pin.value = ui.again.value = ""; say(pin ? "Your PIN is set. Athena asks for it when she opens." : "Your PIN is gone."); });
  ui.pinform.addEventListener("submit", event => {
    event.preventDefault();
    if (!ui.pin.value) return say("Type a new PIN first.", "error");
    if (ui.pin.value !== ui.again.value) return say("The two PINs are not the same.", "error");
    void savePin(ui.pin.value);
  });
  ui.clear.addEventListener("click", () => void savePin(""));
  ui.close.addEventListener("click", () => root.close());
  root.addEventListener("close", () => { clearTimeout(timer); sure = ""; for (const field of [ui.current, ui.pin, ui.again]) field.value = ""; say(""); });
  return Object.freeze({ open() { if (!root.open) root.showModal(); draw(); if (!host.available) say("Profiles need the installed Athena app."); } });
}
