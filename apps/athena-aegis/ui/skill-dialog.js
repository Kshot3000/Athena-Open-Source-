import { deviceStorage } from "./device-storage.mjs";
import { addToDraft } from "./document-source.mjs";
import { BUILTIN_SKILLS, MAX_CUSTOM_SKILLS, importSkill, normalizeSkill, readCustomSkills } from "./skill-library.mjs";

const byId = id => document.getElementById(id);
const launchers = [byId("nav-skills"), byId("skill-open")];
const dialog = byId("skill-dialog");
const select = byId("skill-select");
const name = byId("skill-name");
const instructions = byId("skill-instructions");
const status = byId("skill-status");
const attachment = byId("skill-file");
const remove = byId("skill-remove");
const composer = byId("prompt");
const storageKey = "athena.custom-skills.v1";

function load() {
  try { return readCustomSkills(deviceStorage().getItem(storageKey)); }
  catch { return []; }
}
let custom = load();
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
  saveButton.textContent=saved?"Update saved skill":skill&&BUILTIN_SKILLS.some(entry=>entry.id===skill.id)?"Save a custom copy":"Save on this device";
}
function render(selected) {
  select.replaceChildren(new Option("New skill", ""));
  for (const [label, skills] of [["Built in", BUILTIN_SKILLS], ["Saved on this device", custom]]) {
    if (!skills.length) continue;
    const group = document.createElement("optgroup");
    group.label = label;
    for (const skill of skills) group.append(new Option(skill.name, skill.id));
    select.append(group);
  }
  select.value = selected;
  showSkill(find(selected));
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
function addToChat() {
  if(importing)throw new Error("Wait for the skill import to finish.");
  if (composer.disabled) throw new Error("Wait for the current reply before editing the chat draft.");
  const skill = normalizeSkill(name.value, instructions.value);
  composer.value = addToDraft(composer.value, "Skill: " + skill.name + "\n" + skill.instructions);
  composer.dispatchEvent(new Event("input", {bubbles:true}));
  dialog.close();
  if (document.body.classList.contains("menu-open")) byId("mobile-menu").click();
  composer.focus();
}
function withStatus(action) {
  return () => {
    try { action(); }
    catch (error) { status.textContent = error.message; }
  };
}
for (const launcher of launchers) {
  launcher.addEventListener("click", () => {
    invalidateImport();
    custom = load();
    render(BUILTIN_SKILLS[0].id);
    status.textContent = "";
    dialog.showModal();
  });
}
select.addEventListener("change", () => {
  invalidateImport();
  showSkill(find(select.value));
  status.textContent = "";
});
for (const field of [name, instructions]) field.addEventListener("input", () => { invalidateImport(); status.textContent=""; });
cancelImport.addEventListener("click",()=>{
  if(!importing)return;
  invalidateImport();
  status.textContent="Import canceled. Previous instructions are unchanged.";
  attachment.focus();
});
byId("skill-close").addEventListener("click", () => dialog.close());
dialog.addEventListener("close", () => { invalidateImport(); attachment.value = ""; });
byId("skill-apply").addEventListener("click", withStatus(addToChat));
byId("skill-save").addEventListener("click", withStatus(() => {
  if(importing)throw new Error("Wait for the skill import to finish.");
  const skill = normalizeSkill(name.value, instructions.value);
  const existing = custom.find(item => item.id === select.value);
  if (!existing && custom.length >= MAX_CUSTOM_SKILLS) throw new Error("You can save up to 30 custom skills.");
  const id = existing?.id ?? "custom-" + crypto.randomUUID();
  const next = existing
    ? custom.map(item => item.id === id ? {id, ...skill} : item)
    : [...custom, {id, ...skill}];
  if (save(next)) {
    render(id);
    status.textContent = "Skill saved on this device.";
  }
}));
remove.addEventListener("click", () => {
  if(importing)return;
  const selected = select.value;
  if(!custom.some(skill=>skill.id===selected))return;
  if (save(custom.filter(skill => skill.id !== selected))) {
    render("");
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
    render("");
    showSkill(skill);
    status.textContent = "Instructions imported. Review them before using or saving this skill.";
  } catch (error) {
    if (version === importVersion && dialog.open) status.textContent = "Import failed. Previous instructions are unchanged. " + error.message;
  } finally { if(version===importVersion)setImporting(false); }
});
