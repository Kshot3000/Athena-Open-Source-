import { deviceStorage } from "./device-storage.mjs";
import { dressSign } from "./signs.mjs";
import { BUILTIN_SKILLS, MAX_CUSTOM_SKILLS, importSkill, normalizeSkill, readCustomSkills, sameSkill, skillNow } from "./skill-library.mjs";
import { plainTrouble } from "./trouble.mjs";

// SKILL-CHIP-1: pick a way of working and it stays on for the chat, shown beside
// the Ask bar (app.js holds it there). What a skill says is one press away, and a
// changed one is saved as the owner's own.
// SKILLS-LOOK-1: the one that is on is marked and goes off with the same press, and
// a skill opens to be read first; only "Change it" turns it into a form.
const byId = id => document.getElementById(id);
const launchers = [byId("nav-skills"), byId("skill-open")];
const dialog = byId("skill-dialog"), choose = byId("skill-choose"), editor = byId("skill-editor"), reader = byId("skill-reader");
const name = byId("skill-name");
const instructions = byId("skill-instructions");
const status = byId("skill-status");
const attachment = byId("skill-file");
const remove = byId("skill-remove"), undo = byId("skill-undo");
const storageKey = "athena.custom-skills.v1";

function load() {
  try { return readCustomSkills(deviceStorage().getItem(storageKey)); }
  catch { return []; }
}
let custom = load(), editing = "", removed = null;
dialog.addEventListener("athena-forgot", () => { custom = []; removed = null; });
let importVersion = 0, importing = false;
const apply = byId("skill-apply"), saveButton = byId("skill-save"), cancelImport=byId("skill-cancel-import");
function setImporting(value){
  importing=value;
  for(const control of [apply,saveButton,remove])control.disabled=value;
  attachment.setAttribute("aria-busy",String(value));
  cancelImport.hidden=!value;
  cancelImport.disabled=!value;
}
function invalidateImport(){importVersion++;setImporting(false);}
const find = id => [...BUILTIN_SKILLS, ...custom].find(skill => skill.id === id);
function showSkill(skill) {
  name.value = skill?.name ?? "";
  instructions.value = skill?.instructions ?? "";
  const saved=custom.some(entry => entry.id === skill?.id);
  saveButton.textContent=saved?"Save changes":skill&&BUILTIN_SKILLS.some(entry=>entry.id===skill.id)?"Save as my own":"Save on this device";
}
/** Shows one of the three parts: the list, one skill to read, or the form. */
function show(part) {
  invalidateImport();
  for (const each of [choose, reader, editor]) each.hidden = each !== part;
  status.textContent = ""; undo.hidden = remove.hidden = true; dialog.scrollTop = 0;
}
const isOn = skill => sameSkill(skill, skillNow.read());
const USE = "Use it in this chat", STOP = "Turn it off";
function edit(id) { editing = id; showSkill(find(id)); show(editor); }
function read(id) {
  const skill = find(id), own = custom.includes(skill);
  editing = id; show(reader);
  byId("skill-reader-name").textContent = skill.name; byId("skill-reader-name").translate = !own;
  byId("skill-reader-line").textContent = skill.line ?? "";
  byId("skill-told").textContent = skill.instructions;
  byId("skill-reader-use").textContent = isOn(skill) ? STOP : USE;
  remove.hidden = !own;
}
function card(skill) {
  const row = document.createElement("li"), use = document.createElement("button"), glyph = document.createElement("span"), title = document.createElement("strong"), line = document.createElement("small"), look = document.createElement("button"), on = isOn(skill);
  use.type = look.type = "button"; use.className = "skill-use"; look.className = "skill-look";
  glyph.className = "oly-glyph"; dressSign(glyph, skill.sign ?? "skills");
  title.textContent = skill.name; line.textContent = on ? "On in this chat. Press to turn it off." : skill.line ?? skill.instructions.replace(/\s+/g, " ").slice(0, 120);
  if (!skill.line) { title.translate = false; line.translate = on; }
  use.setAttribute("aria-pressed", String(on));
  use.append(glyph, title, line); use.addEventListener("click", withStatus(() => on ? stopNow() : useNow(skill)));
  look.setAttribute("aria-label", "Look inside " + skill.name); look.setAttribute("title", "Look inside");
  look.addEventListener("click", () => { read(skill.id); byId("skill-reader-back").focus(); });
  row.append(use, look);
  return row;
}
function showList() {
  show(choose);
  byId("skill-list").replaceChildren(...BUILTIN_SKILLS.map(card));
  byId("skill-own").replaceChildren(...custom.map(card));
  // What the owner wrote stands first, once there is something.
  const ready = byId("skill-ready"), mine = byId("skill-mine");
  choose.append(...(custom.length ? [mine, ready] : [ready, mine]));
}
function save(next) {
  try {
    deviceStorage().setItem(storageKey, JSON.stringify(next));
    custom = next;
    return true;
  } catch {
    status.textContent = "Skills could not be saved on this device.";
    return false;
  }
}
function useNow(skill) {
  if(importing)throw new Error("Wait for the skill import to finish.");
  const chosen = normalizeSkill(skill.name, skill.instructions);
  dialog.close();
  document.dispatchEvent(new CustomEvent("athena:skill", { detail: chosen }));
}
function stopNow() {
  dialog.close();
  document.dispatchEvent(new CustomEvent("athena:skill", { detail: null }));
}
function withStatus(action) {
  return () => {
    try { action(); }
    catch (error) { status.textContent = plainTrouble(error); }
  };
}
for (const launcher of launchers) {
  launcher.addEventListener("click", () => {
    custom = load();
    showList();
    dialog.showModal();
  });
}
byId("skill-new").addEventListener("click", () => { edit(""); name.focus(); });
for (const id of ["skill-back", "skill-reader-back"]) byId(id).addEventListener("click", () => { showList(); byId("skill-new").focus({ preventScroll: true }); });
byId("skill-change").addEventListener("click", () => { edit(editing); instructions.focus(); });
byId("skill-reader-use").addEventListener("click", withStatus(() => isOn(find(editing)) ? stopNow() : useNow(find(editing))));
for (const field of [name, instructions]) field.addEventListener("input", () => { invalidateImport(); status.textContent=""; });
cancelImport.addEventListener("click",()=>{
  if(!importing)return;
  invalidateImport();
  status.textContent="Import canceled. Previous instructions are unchanged.";
  attachment.focus();
});
byId("skill-close").addEventListener("click", () => dialog.close());
dialog.addEventListener("close", () => { invalidateImport(); attachment.value = ""; });
apply.addEventListener("click", withStatus(() => useNow({ name: name.value, instructions: instructions.value })));
saveButton.addEventListener("click", withStatus(() => {
  if(importing)throw new Error("Wait for the skill import to finish.");
  const skill = normalizeSkill(name.value, instructions.value);
  const existing = custom.find(item => item.id === editing);
  if (!existing && custom.length >= MAX_CUSTOM_SKILLS) throw new Error("You can save up to 30 custom skills.");
  const id = existing?.id ?? "custom-" + crypto.randomUUID();
  const next = existing
    ? custom.map(item => item.id === id ? {id, ...skill} : item)
    : [...custom, {id, ...skill}];
  if (save(next)) {
    read(id); byId("skill-reader-use").focus();
    status.textContent = "Skill saved on this device.";
  }
}));
remove.addEventListener("click", () => {
  const at = custom.findIndex(skill => skill.id === editing), skill = custom[at];
  if (importing || !skill || !save(custom.filter(each => each !== skill))) return;
  removed = { skill, at }; showList();
  status.textContent = "Removed."; undo.hidden = false; undo.focus();
});
undo.addEventListener("click", () => {
  if (!removed) return;
  const { skill, at } = removed, next = [...custom]; next.splice(at, 0, skill);
  if (!save(next)) return;
  removed = null; showList(); byId("skill-new").focus({ preventScroll: true });
  status.textContent = "It is back.";
});
attachment.addEventListener("change", async () => {
  const file = attachment.files[0];
  if (!file) return;
  attachment.value = "";
  const version = ++importVersion;
  setImporting(true);
  status.textContent="Reading Markdown instructions…";
  try {
    if (!/\.md$/i.test(file.name) || file.size > 64 * 1024) throw new Error("Choose a Markdown file up to 64 KB.");
    const bytes = await file.arrayBuffer();
    if (version !== importVersion || !dialog.open) return;
    if (bytes.byteLength > 64 * 1024) throw new Error("Choose a Markdown file up to 64 KB.");
    const markdown = new TextDecoder("utf-8", {fatal:true}).decode(bytes);
    const skill = importSkill(markdown, file.name);
    editing = ""; showSkill(skill);
    status.textContent = "Instructions imported. Review them before using or saving this skill.";
  } catch (error) {
    if (version === importVersion && dialog.open) status.textContent = "Import failed. Previous instructions are unchanged. " + plainTrouble(error);
  } finally { if(version===importVersion)setImporting(false); }
});
