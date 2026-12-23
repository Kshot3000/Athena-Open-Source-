import { deviceStorage } from "./device-storage.mjs";
import { BUILTIN_SKILLS, MAX_CUSTOM_SKILLS, importSkill, normalizeSkill, readCustomSkills } from "./skill-library.mjs";

// SKILL-CHIP-1: pick a way of working and it stays on for the chat, shown beside
// the Ask bar (app.js holds it there). What a skill says is one press away, and a
// changed one is saved as the owner's own.
const byId = id => document.getElementById(id);
const launchers = [byId("nav-skills"), byId("skill-open")];
const dialog = byId("skill-dialog"), choose = byId("skill-choose"), editor = byId("skill-editor"), list = byId("skill-list");
const name = byId("skill-name");
const instructions = byId("skill-instructions");
const status = byId("skill-status");
const attachment = byId("skill-file");
const remove = byId("skill-remove");
const storageKey = "athena.custom-skills.v1";

function load() {
  try { return readCustomSkills(deviceStorage().getItem(storageKey)); }
  catch { return []; }
}
let custom = load(), editing = "";
dialog.addEventListener("athena-forgot", () => { custom = []; });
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
  remove.hidden = !saved;
  saveButton.textContent=saved?"Save changes":skill&&BUILTIN_SKILLS.some(entry=>entry.id===skill.id)?"Save as my own":"Save on this device";
}
/** The list of skills, or one of them open to read and change. */
function edit(id) {
  invalidateImport();
  editing = id; showSkill(find(id));
  choose.hidden = true; editor.hidden = false; status.textContent = "";
}
function showList() {
  invalidateImport();
  choose.hidden = false; editor.hidden = true; status.textContent = "";
  const card = skill => {
    const row = document.createElement("li"), use = document.createElement("button"), title = document.createElement("strong"), line = document.createElement("span"), read = document.createElement("button");
    use.type = read.type = "button"; use.className = "skill-use"; read.className = "skill-read";
    title.textContent = skill.name; line.textContent = skill.line ?? skill.instructions.replace(/\s+/g, " ").slice(0, 120);
    if (!skill.line) line.translate = title.translate = false;
    use.append(title, line); use.addEventListener("click", withStatus(() => useNow(skill)));
    read.textContent = "Read"; read.setAttribute("aria-label", "Read and change " + skill.name);
    read.addEventListener("click", () => { edit(skill.id); name.focus(); });
    row.append(use, read);
    return row;
  };
  list.replaceChildren(...[...custom, ...BUILTIN_SKILLS].map(card));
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
function withStatus(action) {
  return () => {
    try { action(); }
    catch (error) { status.textContent = error.message; }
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
byId("skill-back").addEventListener("click", () => { showList(); byId("skill-new").focus(); });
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
    edit(id);
    status.textContent = "Skill saved on this device.";
  }
}));
remove.addEventListener("click", () => {
  if(importing||!custom.some(skill=>skill.id===editing))return;
  if (save(custom.filter(skill => skill.id !== editing))) {
    showList(); byId("skill-new").focus();
    status.textContent = "Saved skill removed.";
  }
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
    if (version === importVersion && dialog.open) status.textContent = "Import failed. Previous instructions are unchanged. " + error.message;
  } finally { if(version===importVersion)setImporting(false); }
});
