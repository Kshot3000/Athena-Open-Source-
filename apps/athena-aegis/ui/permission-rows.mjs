// PERMISSIONS-LOOK-1: the Tool permissions page. One row for each thing she can
// be allowed, sorted by what it touches, and under its name what the choice
// means right now. It only draws: the gate (tool-layer.mjs) and the rule for
// what always waits for a yes (agent-tools.mjs) decide, as before.
import { TOOLS } from "./tool-layer.mjs";
import { ALWAYS_ASK } from "./agent-tools.mjs";

export const PERMISSION_GROUPS = Object.freeze([
  ["On the internet", ["web-fetch", "weather"], "Words from your question may go to DuckDuckGo, Wikipedia or Google, or to Tavily if you saved a search key of your own."],
  ["Your files", ["file-read", "file-write", "file-move", "app-open"]],
  ["In Athena", ["encyclopedia", "show-view"]],
]);
const SIGNS = Object.freeze({ "web-fetch": "web", weather: "weather", "file-read": "read", "file-write": "write", "file-move": "folders", "app-open": "pc", encyclopedia: "wiki", "show-view": "explore" });

const SAYS = Object.freeze({
  "web-fetch": { deny: "She looks nothing up: no searches, no news, no live World.", ask: "She shows you each search first and waits for your yes.", allow: "She searches by herself. A page you name still waits for your yes." },
  weather: { deny: "She does not ask the US weather service.", ask: "She waits for your yes before each forecast." },
  "file-read": { deny: "She opens no files or photos, not even ones you add to a chat.", ask: "She waits for your yes before she looks for a file or opens one.", allow: "She finds and reads files by herself." },
  "file-write": { deny: "She writes nothing into your folders.", ask: "She shows you the whole text and waits for your yes." },
  "file-move": { deny: "She moves no files.", ask: "She shows you the whole plan and waits for your yes." },
  "app-open": { deny: "She opens nothing on this PC.", ask: "She waits for your yes before anything opens." },
  encyclopedia: { deny: "She does not look anything up in it.", ask: "She waits for your yes before she looks something up in it.", allow: "She looks things up in it by herself. Nothing leaves this device." },
  "show-view": { deny: "She opens none by herself. You still can.", ask: "She waits for your yes before she opens one.", allow: "She opens one when it fits what you ask. Last 30 days still waits for your yes." },
});
const OFFLINE = "Stay offline is on under Privacy, so she looks nothing up.", WORDS = Object.freeze({ deny: "Deny", ask: "Ask", allow: "Allow" });

/** The choices that make a difference: where she always waits for a yes, Allow would change nothing. */
export const choicesFor = id => ALWAYS_ASK.has(id) && id !== "web-fetch" ? ["deny", "ask"] : ["deny", "ask", "allow"];
/** The choice that is in force. An Allow kept by an earlier version is Ask where she always asks. */
export const choiceOf = (id, permission) => choicesFor(id).includes(permission) ? permission : "ask";
/** What the choice means, in one line. */
export const saysOf = (id, permission, offline = false) => offline && TOOLS[id].risk === "network" ? OFFLINE : SAYS[id][choiceOf(id, permission)];

const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text) node.textContent = text; return node; };

/**
 * Draw the page into `box`.
 * @param {{ permissions: object, windows: boolean, offline: boolean, choose: (id: string, permission: string) => void }} host
 */
export function drawPermissions(box, { permissions, windows, offline, choose }) {
  const row = id => {
    const line = make("div", "tool-row"), sign = make("span", "oly-glyph"), copy = make("div", "tool-copy"), name = make("strong", "", TOOLS[id].label), says = make("small"), choice = make("div", "oly-choice");
    sign.style.setProperty("--icon", `url(./assets/olympus/app-${SIGNS[id]}.svg)`); sign.setAttribute("aria-hidden", "true");
    name.id = `tool-perm-${id}`; says.id = `tool-says-${id}`; says.setAttribute("aria-live", "polite");
    choice.setAttribute("role", "radiogroup"); choice.setAttribute("aria-labelledby", name.id); choice.setAttribute("aria-describedby", says.id);
    const show = permission => { line.dataset.choice = permission; says.textContent = saysOf(id, permission, offline); };
    for (const permission of choicesFor(id)) {
      const label = make("label"), pick = make("input");
      Object.assign(pick, { type: "radio", name: name.id, value: permission, checked: choiceOf(id, permissions[id]) === permission });
      pick.addEventListener("change", () => { choose(id, permission); show(permission); });
      label.append(pick, make("span", "", WORDS[permission])); choice.append(label);
    }
    show(choiceOf(id, permissions[id])); copy.append(name, says); line.append(sign, copy, choice);
    return line;
  };
  box.replaceChildren(...PERMISSION_GROUPS.map(([title, ids, note]) => {
    const group = make("section", "tool-group"), card = make("div", "oly-pref");
    // Tidying files and opening apps are there on a PC only.
    card.append(...ids.filter(id => windows || !["file-move", "app-open"].includes(id)).map(row));
    if (note) card.append(make("small", "tool-note", note));
    group.append(make("h3", "", title), card);
    return group;
  }));
}
