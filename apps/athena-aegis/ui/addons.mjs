/**
 * ADDON-1: add-ons other people make. An add-on is one file: a web page with
 * a description block (a new screen), or a Markdown file with a header (a new
 * skill). This file reads and checks them; nothing here runs one.
 */
import { screenInput } from "./aegis-screen.mjs";
import { admitData } from "./workshop.mjs";

export const ADDON_LIMITS = Object.freeze({ file: 200_000, skill: 6_000, installed: 24, total: 1_500_000, asks: 40, ask: 4_000, gets: 60, get: 200_000 });
export const ADDON_STORAGE_KEY = "athena.addons.v1";
export const CATALOG = "https://raw.githubusercontent.com/Kshot3000/Athena-Open-Source-/main/apps/athena-aegis/ui/addons/";
const bytes = text => new TextEncoder().encode(text).length;
const flat = text => String(text ?? "").replace(/\s+/g, " ").trim();
const refuse = why => { throw new Error(why); };
const BLOCK = /<script\b[^>]*\bid\s*=\s*["']?athena-addon["']?[^>]*>([\s\S]*?)<\/script>/i;
const HOST = /^(?=.{4,100}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/;

/** The header of a skill: "name: Plain words", one per line, between ---. */
function header(text) {
  const found = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(text);
  if (!found) refuse("This Markdown file has no header with a name, so it is not an add-on.");
  const about = {};
  for (const line of found[1].split(/\r?\n/)) { const each = /^([a-z]+):\s*(.*)$/.exec(line.trim()); if (each) about[each[1]] = each[2].replace(/^(["'])(.*)\1$/, "$2"); }
  return { about: { ...about, say: (about.say ?? "").split(",") }, body: found[2].trim() };
}
/** Read one add-on file. Throws words the owner can act on. */
export function readAddon(text, taken = []) {
  const source = String(text ?? "");
  if (!source.trim()) refuse("That file is empty.");
  if (bytes(source) > ADDON_LIMITS.file) refuse("That file is over 200 KB, the most an add-on can be.");
  let about, kind, body = source;
  const block = BLOCK.exec(source);
  if (block) { kind = "view"; try { about = JSON.parse(block[1]); } catch { refuse("Its description block is not valid JSON."); } }
  else if (/^\uFEFF?---\r?\n/.test(source)) { kind = "skill"; ({ about, body } = header(source)); }
  else refuse("That is not an Athena add-on. It has no description block.");
  if (!about || typeof about !== "object") refuse("Its description block is empty.");
  const name = flat(about.name), told = flat(about.about), author = flat(about.author), version = flat(about.version), license = flat(about.license), id = flat(about.id);
  if (!/^[a-z0-9][a-z0-9-]{1,39}$/.test(id)) refuse("Its id must be 2 to 40 small letters, digits and dashes.");
  if (!name || name.length > 40 || !/^[\p{L}\p{N}][\p{L}\p{N} '&.-]*$/u.test(name)) refuse("Its name must be 1 to 40 letters and digits.");
  if (taken.some(each => each.toLowerCase() === name.toLowerCase())) refuse(`Athena already has something called ${name}, so an add-on cannot use that name.`);
  if (!told || told.length > 160) refuse("It needs a description of up to 160 characters.");
  if (!author || author.length > 60) refuse("It does not say who made it.");
  if (!/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(version)) refuse("Its version must look like 1.0.0.");
  if (!license || license.length > 40) refuse("It does not name a license.");
  if (screenInput(`${name}. ${told}. ${author}`).length) refuse("Aegis stopped this add-on: its description reads like orders to Athena.");
  const say = [...new Set((Array.isArray(about.say) ? about.say : []).map(each => flat(each).toLowerCase()).filter(each => /^[\p{L}\p{N}][\p{L}\p{N} '-]{2,39}$/u.test(each) && !taken.some(name => name.toLowerCase() === each)))].slice(0, 5);
  const wants = about.uses && typeof about.uses === "object" ? about.uses : {}, web = Array.isArray(wants.web) ? wants.web.map(host => flat(host).toLowerCase()) : [];
  if (web.length > 5 || web.some(host => !HOST.test(host))) refuse("It may name up to 5 websites, such as api.example.org.");
  if (kind === "skill") {
    if (!body || bytes(body) > ADDON_LIMITS.skill) refuse("A skill needs instructions of up to 6,000 bytes.");
    if (screenInput(body).length) refuse("Aegis stopped this skill: its instructions try to get around Athena's rules.");
  }
  return Object.freeze({ id, name, about: told, author, version, license, kind, say: Object.freeze(say), uses: Object.freeze({ mind: kind === "view" && wants.mind === true, web: Object.freeze(kind === "view" ? web : []) }), source: kind === "skill" ? body : source });
}
/** What it may do, for the owner to agree to: a sign and the words. */
export function abilitySigns(addon) {
  if (addon.kind === "skill") return [["read", "Instructions she follows when you use it. It runs no code."]];
  return [["privacy", "Runs in a closed box: no files, chats, notes, camera or commands"],
    addon.uses.mind ? ["reasoning", "Can ask Athena's own brain questions. It never sees your chats"] : null,
    ...addon.uses.web.map(host => ["web", `Can read from ${host}, and what you type in it can go there`]),
    addon.uses.web.length ? null : ["offline", "Cannot go online"]].filter(Boolean);
}
export const abilityWords = addon => abilitySigns(addon).map(([, line]) => line);
const KNOWN = { "best-hour": "weather", "flash-cards": "flash", "focus-timer": "pace", "kind-no": "mail", "plain-words": "words" };
/** The picture of an add-on in lists: its own for the ones on Athena's list, else one for its kind. */
export const addonSign = ({ id, kind }) => Object.hasOwn(KNOWN, id) ? KNOWN[id] : kind === "skill" ? "skills" : "float";
const numbers = version => version.split(".").map(Number);
export function newer(a, b) { const [x, y] = [numbers(a), numbers(b)]; for (let at = 0; at < 3; at++) if (x[at] !== y[at]) return x[at] > y[at]; return false; }
/** Does an update want something the owner has not agreed to? */
export const wantsMore = (now, next) => next.kind !== now.kind || next.uses.mind && !now.uses.mind || next.uses.web.some(host => !now.uses.web.includes(host));

/** An address of a file, also when it is GitHub's page about that file. */
export function addonAddress(text) {
  let url; try { url = new URL(String(text ?? "").trim()); } catch { return null; }
  if (url.protocol !== "https:" || url.username || url.password) return null;
  const page = url.hostname === "github.com" && /^\/([^/]+\/[^/]+)\/(?:blob|raw)\/(.+)$/.exec(url.pathname);
  if (page) return `https://raw.githubusercontent.com/${page[1]}/${page[2]}`;
  return /\.(?:html?|md)$/i.test(url.pathname) ? url.href : null;
}
/** One line of the public list. */
export function readCatalog(raw) {
  let list; try { list = typeof raw === "string" ? JSON.parse(raw) : raw; } catch { return []; }
  return (Array.isArray(list?.addons) ? list.addons : []).slice(0, 300).filter(each => each && /^[a-z0-9][a-z0-9-]{1,39}$/.test(each.id) && /^[a-z0-9-]+\.(?:html|md)$/.test(each.file) && /^[0-9a-f]{64}$/.test(each.sha256) && /^\d+\.\d+\.\d+$/.test(each.version))
    .map(each => ({ id: each.id, file: each.file, sha256: each.sha256, version: each.version, kind: each.kind === "skill" ? "skill" : "view", name: flat(each.name).slice(0, 40), about: flat(each.about).slice(0, 160), author: flat(each.author).slice(0, 60) }));
}
export async function sha256(text) { return [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))].map(byte => byte.toString(16).padStart(2, "0")).join(""); }

const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** "open focus timer", "use plain words on: …", "open my add-ons", or null. */
export function parseAddonRequest(content, addons = []) {
  const whole = String(content ?? "").trim(), text = flat(whole);
  if (!text) return null;
  if (/^(?:(?:open|show(?: me)?|manage|browse|find|get) (?:my |the |your |some |more )?add-?ons|\/add-?ons)[.!?]?$/i.test(text)) return Object.freeze({ action: "list" });
  const lead = "^(?:hey |ok |okay )?(?:athena,? )?(?:(?:can|could|would) you )?(?:please )?";
  for (const addon of addons) for (const said of [addon.name, ...addon.say].sort((a, b) => b.length - a.length)) {
    const name = `(?:my |the |a )?${escape(said)}`;
    if (addon.kind === "view") { if (new RegExp(`${lead}(?:open|start|show(?: me)?|launch|play|use|run)(?: up)? ${name}(?: (?:add-?on|app))?(?: please)?[.!?]?$`, "i").test(text)) return Object.freeze({ action: "open", id: addon.id }); }
    else {
      const found = new RegExp(`${lead}(?:use|apply|run) ${name}(?: skill)?(?:\\s*[:,]\\s*|\\s+(?:on|for|to|with)\\b\\s*:?\\s*|[.!?]?$)`, "i").exec(whole);
      if (found) return Object.freeze({ action: "use", id: addon.id, text: whole.slice(found[0].length).trim() });
    }
  }
  return null;
}
/** What goes in the chat when a skill is used, in full, so the owner sees it. */
export const skillDraft = (addon, text) => `Skill: ${addon.name}\n${addon.source}${text ? `\n\n${text}` : ""}`;

/** Turn an app from the Workshop into a file anyone can add. */
export function packAddon(code, { name, about, author, license = "MIT" }) {
  const id = flat(name).toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40).replace(/-+$/, "");
  const block = `<script type="application/json" id="athena-addon">\n${JSON.stringify({ id: id.length > 1 ? id : `${id || "app"}-1`, name: flat(name), version: "1.0.0", author: flat(author), license, about: flat(about), say: [], uses: {} }, null, 2).replace(/</g, "\\u003c")}\n</script>\n`;
  const page = code.replace(BLOCK, "").trimStart(), head = /<head\b[^>]*>\s*(?:<meta\s+charset[^>]*>)?\n?/i.exec(page) ?? /<!doctype[^>]*>\n?/i.exec(page);
  const file = head ? page.slice(0, head.index + head[0].length) + block + page.slice(head.index + head[0].length) : block + page;
  readAddon(file);
  return file;
}

export function decodeAddons(raw) {
  try {
    const stored = JSON.parse(raw ?? "null"); if (stored?.v !== 1 || !Array.isArray(stored.addons)) return [];
    // Checked again on the way in: what is on disk may have been changed.
    return stored.addons.slice(0, ADDON_LIMITS.installed).flatMap(each => { try { return [{ ...readAddon(each.file), file: each.file, from: flat(each.from).slice(0, 300), data: admitData(each.data) }]; } catch { return []; } });
  } catch { return []; }
}
export const encodeAddons = addons => JSON.stringify({ v: 1, addons: addons.map(({ file, from, data }) => ({ file, from, data })) });
