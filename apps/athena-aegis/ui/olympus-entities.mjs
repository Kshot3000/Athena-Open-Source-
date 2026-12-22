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
    empty: "No files yet. Choose files and they appear here as orbs. They stay on this device." }),
  session: Object.freeze({ plural: "Sessions", label: "Session", color: "#b398ff",
    empty: "No conversations yet. Ask Athena something and the session appears here." }),
  tool: Object.freeze({ plural: "Tools", label: "Tool", color: "#67e6ae",
    empty: "No tools can run in this preview. They appear in the installed app." }),
  app: Object.freeze({ plural: "Apps", label: "App", color: "#e9b36b",
    empty: "No app screens are available." }),
  memory: Object.freeze({ plural: "Memory", label: "Memory", color: "#f18fb7",
    empty: "Nothing remembered yet. Start a message with “remember that” to keep a note." }),
  photo: Object.freeze({ plural: "Photos", label: "Photo", color: "#8ab6ff",
    empty: "No photos yet. Choose photos and they appear here as orbs. They stay on this device." }),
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
  "nav-mail": "mail",
  "nav-physics": "physics",
  "nav-play": "instruments",
  "nav-wiki": "wiki",
  "nav-map": "map",
  "nav-draw": "draw",
  "nav-room": "room",
  "find-conversations": "sessions", "new-chat": "new-session", "nav-photos": "photos", "nav-files": "files",
  "nav-workshop": "workshop",
  "nav-links": "links",
  "nav-home": "home",
  "nav-addons": "addons",
  "nav-folders": "folders", "document-open": "document", "attach-document": "read", "nav-skills": "skills", "nav-memory": "memory", "nav-privacy": "privacy", "nav-access": "access", "nav-backup": "backup", "nav-profiles": "profiles", "nav-language": "language",
  "nav-pulse": "pulse", "nav-world": "world", "nav-now": "now", "nav-sky": "sky", "nav-molecules": "molecules", "nav-music": "music", "nav-graphs": "graphs", "nav-chess": "chess", "nav-hands": "hands", "nav-jobs": "jobs", "nav-sites": "sites", "nav-pc": "pc", "nav-studio": "studio", "nav-solar": "solar", "nav-voice": "voice", "mic-motion": "mic", "tool-permissions": "permissions", "nav-model": "models",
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
 * @param {object[]} [s.notes]       remembered notes ({text})
 * @param {object[]} [s.reminders]   reminders ({text, when})
 * @param {object[]} [s.routines]    what she does by herself ({text, when})
 * @param {object[]} [s.helpers]     helpers out on a long job ({key, name, detail, job, checks})
 * @param {object}   [s.permissions] the owner's tool permissions
 * @returns {{entities: object[], withheld: number, disabled: number}}
 *   withheld counts picks Aegis refused (never named); disabled counts picks
 *   hidden because the owner turned file reading off.
 */
export function olympusEntities({ files = [], folders = [], threads = [], tools = [], apps = [],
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
      add("session", thread.id, thread.title, plural(thread.messages.length, "message"), Object.freeze({ kind: "session", thread }));
  for (const tool of tools)
    add("tool", tool.runner, tool.name, tool.description, Object.freeze({ kind: "tool", tool }));
  for (const app of apps)
    add("app", app.target, app.name, app.description, Object.freeze({ kind: "app", app }));
  // Notes and reminders have no stored id; their text is unique in the store.
  for (const note of notes) add("memory", `note/${note.text}`, note.text, "Remembered note", Object.freeze({ kind: "memory" }));
  for (const item of reminders)
    add("memory", `reminder/${item.when}/${item.text}`, item.text, `Reminder · ${item.when}`, Object.freeze({ kind: "memory" }));
  for (const item of routines)
    add("memory", `routine/${item.when}/${item.text}`, item.text, `Routine · ${item.when}`, Object.freeze({ kind: "memory" }));
  return Object.freeze({ entities: Object.freeze(entities), withheld, disabled });
}

export function filterOlympus(entities, { type = "all", query = "" } = {}) {
  const terms = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  return entities.filter(entity => {
    if (type !== "all" && entity.type !== type) return false;
    const text = `${entity.name} ${entity.detail} ${OLYMPUS_TYPES[entity.type].label}`.toLowerCase();
    return terms.every(term => text.includes(term));
  });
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
    case "session": case "app": case "memory": case "helper": return verdictOf("allow");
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

const PER_ORBIT = 10;

/**
 * One seat per entity, grouped so each kind keeps its own orbits. The same
 * list always gives the same places. Orbits are {type, radius, roll, lean,
 * speed}; a seat is a phase on one of them.
 */
export function olympusOrbits(entities) {
  const groups = OLYMPUS_TYPE_IDS.map(type => entities.filter(entity => entity.type === type)).filter(group => group.length);
  const total = groups.reduce((sum, group) => sum + Math.ceil(group.length / PER_ORBIT), 0);
  const orbits = [], seats = new Map();
  for (const group of groups) {
    const parts = Math.ceil(group.length / PER_ORBIT);
    for (let part = 0; part < parts; part++) {
      const index = orbits.length, members = group.filter((_, i) => i % parts === part);
      orbits.push(Object.freeze({
        type: group[0].type,
        radius: total === 1 ? .95 : 1 - .42 * index / (total - 1),
        // Alternate rolls cross like the hoops of an armillary sphere.
        roll: total === 1 ? -.14 : (index % 2 ? 1 : -1) * (.16 + .5 * ((index * .618) % 1)),
        lean: .16 * Math.cos(index * 2.4),
        // Inner orbits run faster, as real ones do.
        speed: 1 + 1.1 * index / total,
      }));
      members.forEach((entity, i) =>
        seats.set(entity.id, Object.freeze({ orbit: index, phase: 2 * Math.PI * i / members.length + index * .9 })));
    }
  }
  return { orbits, seats };
}

/** The camera turn that brings a phase on an orbit to the front. */
export const frontYaw = (orbit, phase, time = 0) => Math.PI / 2 - phase - time * orbit.speed;

/**
 * Perspective projection of a phase on an orbit. depth runs from 0 (far) to
 * 1 (near) and scale is the size factor at that depth.
 */
export function projectOrbit(orbit, phase, { yaw, pitch, roll = 0, radius, stretch = 1, time = 0 }) {
  const turn = phase + yaw + time * orbit.speed, open = pitch + orbit.lean, lie = orbit.roll + roll;
  const across = Math.cos(turn) * orbit.radius, along = Math.sin(turn) * orbit.radius;
  // Open the flat orbit towards the viewer, then roll it in the picture plane.
  const rise = along * Math.sin(open), z = along * Math.cos(open);
  const x = across * Math.cos(lie) - rise * Math.sin(lie), y = across * Math.sin(lie) + rise * Math.cos(lie);
  const scale = 2.7 / (2.7 - z);
  return { x: x * radius * stretch * scale, y: y * radius * scale, scale, depth: (z + 1) / 2 };
}
