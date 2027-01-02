// OLYMPUS-APP-1: the constellation's entity contract (pure logic, no DOM).
//
// Every orb is something the owner really has: this module turns the app's
// live sources into one typed list and never adds an entry of its own. An
// empty source yields no orbs. The renderer reads this list and nothing else,
// so it stays independent of the agent runtime (docs/OLYMPUS_DESIGN.md).
//
// Opening an entity always goes through gateOlympusOpen first. Files, photos
// and tools use the same Aegis gate as Athena's own tool calls. Sessions,
// apps and memory are the owner's own screens: they are allowed only when the
// entity is in the current list, and anything unknown is refused.

import { gateToolCall } from "./tool-layer.mjs";
import { pickedFilePath } from "./obelisk-scope.mjs";

export const OLYMPUS_CONTRACT = 1;

// Accent colours are Sol's (prototypes/olympus/constellation.html).
export const OLYMPUS_TYPES = Object.freeze({
  file: Object.freeze({ plural: "Files", label: "File", color: "#62e5ff",
    empty: "No files yet. Choose files and they appear here. They stay on this device." }),
  session: Object.freeze({ plural: "Chats", label: "Chat", color: "#b398ff",
    empty: "No chats yet. Ask Athena something and the chat appears here." }),
  app: Object.freeze({ plural: "Apps", label: "App", color: "#e9b36b",
    empty: "No app screens are available." }),
  setting: Object.freeze({ plural: "Settings", label: "Setting", color: "#a9bfe0",
    empty: "No settings are available." }),
  // Things she does when she is asked, with no screen of their own (find-things.mjs).
  say: Object.freeze({ plural: "Just ask her", label: "Just ask", color: "#f3d48a",
    empty: "Nothing to say here." }),
  memory: Object.freeze({ plural: "Memory", label: "Memory", color: "#f18fb7",
    empty: "Nothing remembered yet. Start a message with “remember that” to keep a note." }),
  photo: Object.freeze({ plural: "Photos", label: "Photo", color: "#8ab6ff",
    empty: "No photos yet. Choose photos and they appear here. They stay on this device." }),
  tool: Object.freeze({ plural: "Tools", label: "Tool", color: "#67e6ae",
    empty: "No tools can run in this preview. They appear in the installed app." }),
  // AGENT-TEAM-1: here only while a long job is running (job-team.mjs).
  helper: Object.freeze({ plural: "Helpers", label: "Helper", color: "#f2f7ff",
    empty: "No helpers are out. Ask Athena to research something and her team appears here while it works." }),
});
export const OLYMPUS_TYPE_IDS = Object.freeze(Object.keys(OLYMPUS_TYPES));

// Each app screen and tool has its own mark; anything new falls back to its
// kind's mark until one is drawn (assets/olympus/app-*.svg).
const MARKS = Object.freeze({
  "nav-places": "places",
  "nav-body": "body",
  "nav-lessons": "lessons",
  "nav-water": "water",
  "nav-meeting": "meeting",
  "nav-translate": "translate",
  "nav-calendar": "calendar",
  "nav-lists": "lists",
  "nav-cook": "cook",
  "nav-track": "track",
  "nav-workout": "workout",
  "nav-reps": "reps",
  "nav-tuner": "tuner",
  "nav-metronome": "metronome",
  "nav-wheel": "wheel",
  "nav-recorder": "recorder",
  "nav-mail": "mail",
  "nav-physics": "physics",
  "nav-play": "instruments",
  "nav-wiki": "wiki",
  "nav-map": "map",
  "nav-draw": "draw",
  "nav-collage": "collage",
  "nav-poster": "poster",
  "nav-wallcal": "wallcal",
  "nav-roomplan": "roomplan",
  "nav-beats": "beats",
  "nav-movie": "movie",
  "nav-programs": "programs",
  "nav-habits": "habits",
  "nav-bills": "bills",
  "nav-prompter": "prompter",
  "nav-practice": "practice",
  "nav-near": "near",
  "nav-writer": "writer",
  "nav-sheet": "sheet",
  "nav-cards": "cards",
  "nav-songbook": "songbook",
  "nav-qr": "qr",
  "nav-watch": "watch",
  "nav-password": "password",
  "nav-words": "words",
  "nav-guess": "guess",
  "nav-sudoku": "sudoku",
  "nav-crossword": "crossword",
  "nav-scores": "scores",
  "nav-resume": "resume",
  "nav-invoice": "invoice",
  "nav-flash": "flash",
  "nav-solitaire": "solitaire",
  "nav-jigsaw": "jigsaw",
  "nav-family": "family",
  "nav-kids": "kids",
  "nav-coding": "coding",
  "nav-books": "books", "nav-law": "law",
  "nav-pdf": "pdf",
  "nav-scan": "scan",
  "nav-room": "room",
  "find-conversations": "sessions", "new-chat": "new-session", "nav-photos": "photos", "nav-files": "files",
  "nav-workshop": "workshop",
  "nav-links": "links",
  "nav-home": "home",
  "nav-addons": "addons",
  "nav-folders": "folders", "document-open": "document", "attach-document": "read", "nav-skills": "skills", "nav-memory": "memory", "nav-reminders": "reminders", "nav-privacy": "privacy", "nav-access": "access", "nav-backup": "backup", "nav-profiles": "profiles", "nav-language": "language",
  "nav-pulse": "pulse", "nav-world": "world", "nav-now": "now", "nav-sports": "sports", "nav-markets": "markets", "nav-sky": "sky", "nav-molecules": "molecules", "nav-music": "music", "nav-graphs": "graphs", "nav-chess": "chess", "nav-hands": "hands", "nav-jobs": "jobs", "nav-sites": "sites", "nav-pc": "pc", "nav-anywhere": "anywhere", "nav-dictate": "dictate", "nav-stay": "stay", "nav-studio": "studio", "nav-solar": "solar", "nav-voice": "voice", "mic-motion": "mic", "nav-permissions": "permissions", "nav-model": "models",
  "reasoning-select": "reasoning", "nav-diagnostics": "readiness", "nav-updates": "updates",
  get_weather: "weather", web_fetch: "web", show_on_globe: "world", list_folder: "list", read_file: "read", search_files: "search",
  watch_recording: "recording", write_file: "write",
});
/** The entity's own mark, or "" for its kind's. */
export const olympusMark = ({ ref }) => MARKS[ref.app?.target ?? ref.tool?.runner] ?? (ref.app?.target?.startsWith("nav-addon-") ? "addons" : null) ?? (ref.kind === "folder" ? "folders" : ref.checks ? "checker" : "");

/** Orbs drawn at once. The stationary list always holds every match. */
export const OLYMPUS_MAX_ORBS = 48;

const IMAGE = /^image\/(?:jpeg|png|webp)$/;
const AEGIS_REASON = "aegis action gate";
const clip = text => {
  const line = String(text).replace(/\s+/g, " ").trim();
  return line.length > 80 ? line.slice(0, 79).trimEnd() + "…" : line;
};
const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

/**
 * The live entity list.
 * @param {object} s
 * @param {File[]}   [s.files]       handles the owner picked in a system picker
 * @param {object[]} [s.folders]     folders shared with Athena ({name, path})
 * @param {object[]} [s.threads]     conversations ({id, title, messages})
 * @param {object[]} [s.tools]       tools this build can run ({name, description, runner})
 * @param {object[]} [s.apps]        app screens ({name, description, target})
 * @param {object[]} [s.settings]    the rows of Settings ({id, name, description, icon})
 * @param {object[]} [s.sayings]     things to ask her ({name, ask, words})
 * @param {function} [s.day]         when a conversation was last used, in words
 * @param {object[]} [s.notes]       remembered notes ({text})
 * @param {object[]} [s.reminders]   reminders ({text, when})
 * @param {object[]} [s.routines]    what she does by herself ({text, when})
 * @param {object[]} [s.helpers]     helpers out on a long job ({key, name, detail, job, checks})
 * @param {object}   [s.permissions] the owner's tool permissions
 * @returns {{entities: object[], withheld: number, disabled: number}}
 *   withheld counts picks Aegis refused (never named); disabled counts picks
 *   hidden because the owner turned file reading off.
 */
export function olympusEntities({ files = [], folders = [], threads = [], tools = [], apps = [], settings = [], sayings = [], day,
  notes = [], reminders = [], routines = [], helpers = [], permissions } = {}) {
  const entities = [], seen = new Set();
  let withheld = 0, disabled = 0;
  const add = (type, key, name, detail, ref, group = null) => {
    const id = `${type}:${key}`;
    if (!clip(name) || seen.has(id)) return;
    seen.add(id);
    entities.push(Object.freeze({ v: OLYMPUS_CONTRACT, id, type, name: clip(name), detail, group, ref }));
  };
  // First, so a team at work is always among the orbs that are drawn.
  for (const helper of helpers)
    add("helper", helper.key, helper.name, helper.detail, Object.freeze({ kind: "helper", job: helper.job, checks: !!helper.checks }));
  for (const folder of folders)
    add("file", `shared/${folder.path}`, folder.name, "Shared folder", Object.freeze({ kind: "folder", folder }));
  const counted = new Set();
  for (const file of files) {
    const path = pickedFilePath(file);
    if (!path || counted.has(path)) continue;
    counted.add(path);
    const verdict = gateToolCall("file-read", { path }, permissions);
    if (verdict.decision === "deny") {
      if (verdict.reasons.some(reason => reason.startsWith(AEGIS_REASON))) withheld++; else disabled++;
      continue;
    }
    const cut = path.lastIndexOf("/");
    const photo = IMAGE.test(file.type);
    add(photo ? "photo" : "file", path, path.slice(cut + 1), cut < 0 ? "Chosen by you" : `In ${path.slice(0, cut)}`,
      Object.freeze({ kind: photo ? "photo" : "file", file, path }), cut < 0 ? null : path.slice(0, cut));
  }
  for (const thread of threads)
    if (thread.messages.length)
      add("session", thread.id, thread.title, day?.(thread) || plural(thread.messages.length, "message"), Object.freeze({ kind: "session", thread }));
  for (const tool of tools)
    add("tool", tool.runner, tool.name, tool.description, Object.freeze({ kind: "tool", tool }));
  for (const app of apps)
    add("app", app.target, app.name, app.description, Object.freeze({ kind: "app", app }));
  for (const setting of settings)
    add("setting", setting.id, setting.name, setting.description, Object.freeze({ kind: "setting", setting }));
  for (const say of sayings)
    add("say", say.name, say.name, say.said ?? `“${say.ask}”`, Object.freeze({ kind: "say", say }));
  // Notes and reminders have no stored id; their text is unique in the store.
  for (const note of notes) add("memory", `note/${note.text}`, note.text, "Remembered note", Object.freeze({ kind: "memory" }));
  for (const item of reminders)
    add("memory", `reminder/${item.when}/${item.text}`, item.text, `Reminder · ${item.when}`, Object.freeze({ kind: "memory" }));
  for (const item of routines)
    add("memory", `routine/${item.when}/${item.text}`, item.text, `Routine · ${item.when}`, Object.freeze({ kind: "memory" }));
  return Object.freeze({ entities: Object.freeze(entities), withheld, disabled });
}

/** Every type with its real count, zeros included, in contract order. */
export function olympusCounts(entities) {
  return OLYMPUS_TYPE_IDS.map(type => ({ type, count: entities.filter(entity => entity.type === type).length }));
}

/** Lines are drawn only between files that really share a folder. */
export function olympusLinks(entities) {
  const last = new Map(), links = [];
  for (const { id, group } of entities) {
    if (!group) continue;
    if (last.has(group)) links.push(Object.freeze([last.get(group), id]));
    last.set(group, id);
  }
  return links;
}

const verdictOf = (decision, reason = "", security = false) => Object.freeze({ decision, reason, security });

/**
 * May this entity open now? `toolIdFor` maps a runner to its permission id.
 * `security` marks a real Aegis refusal, which raises his shield; a switch
 * the owner turned off is a plain refusal.
 */
export function gateOlympusOpen(entity, { entities, permissions, toolIdFor }) {
  if (!entity || entity.v !== OLYMPUS_CONTRACT || !entities.includes(entity))
    return verdictOf("deny", "This item is no longer available.");
  const { ref } = entity;
  let toolId, args = {};
  switch (ref.kind) {
    case "file": case "photo": toolId = "file-read"; args = { path: ref.path }; break;
    case "folder": toolId = "file-read"; args = { path: ref.folder.name }; break;
    case "tool": toolId = toolIdFor(ref.tool.runner); break;
    case "session": case "app": case "memory": case "helper": case "setting": case "say": return verdictOf("allow");
    default: return verdictOf("deny", "Athena does not know how to open this item.");
  }
  const { decision, reasons } = gateToolCall(toolId, args, permissions);
  if (decision === "allow") return verdictOf("allow");
  // The folder and tool dialogs show the exact request and ask there.
  if (decision === "ask") return ref.kind === "tool" || ref.kind === "folder"
    ? verdictOf("allow") : verdictOf("ask", `Allow Athena to open ${entity.name} once?`);
  return reasons.some(reason => reason.startsWith(AEGIS_REASON))
    ? verdictOf("deny", "Aegis refused to open this item because it looks like a credential or a harmful action. Nothing was read.", true)
    : verdictOf("deny", "This is turned off in Tool permissions. Turn it on there to open it.");
}
