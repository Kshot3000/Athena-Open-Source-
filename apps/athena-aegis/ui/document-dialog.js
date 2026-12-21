import { readUtf8, fileBudget, makeExcerpt, addToDraft } from "./document-source.mjs";
import { inspectLocalData, dataFormatForName } from "./data-inspector.mjs";
const byId = id => document.getElementById(id);
const dialog = byId("document-dialog");
const input = byId("document-file");
const text = byId("document-text");
const first = byId("document-first");
const preview = byId("document-preview");
const status = byId("document-status");
const insert = byId("document-insert");
const prompt = byId("prompt");
const next = byId("document-next");
const restart = byId("document-restart");
const previous = byId("document-previous");
const format = byId("document-format");
const inspectButton = byId("document-inspect");
const passageHistory = [];
let name = "", version = 0, nextLine = null, reading = false, inspection = null;
function resetNavigation(){nextLine=null;next.disabled=true;restart.disabled=true;previous.disabled=true;}

function refresh() {
  inspection = null;
  resetNavigation();
  if(reading)return;
  try {
    const source = makeExcerpt(name,text.value,first.valueAsNumber);
    preview.textContent = source.excerpt;
    status.textContent = "Lines "+source.first+"–"+source.last+" of "+source.total+".";
    insert.disabled = true;
    nextLine=source.last<source.total?source.last+1:null;
    next.disabled=nextLine===null;
    restart.disabled=source.first===1;
    previous.disabled=passageHistory.length===0;
    try {
      if(prompt.disabled)throw new Error("Wait for the current reply before editing the chat draft.");
      addToDraft(prompt.value,source.excerpt); insert.disabled=false;
    }
    catch(error){status.textContent += " " + error.message;}
  } catch (error) {
    preview.textContent = "";
    restart.disabled=!text.value.trim()||first.value==="1";
    previous.disabled=passageHistory.length===0;
    status.textContent = error.message;
    insert.disabled = true;
    if (error.tooLongLine && Number.isSafeInteger(first.valueAsNumber) && first.valueAsNumber < error.total) {
      nextLine = first.valueAsNumber + 1;
      next.disabled = false;
      status.textContent = error.message + " Next skips to line " + nextLine + ".";
    }
  }
}

byId("document-open").addEventListener("click", () => { refresh(); dialog.showModal(); });
byId("document-close").addEventListener("click", () => dialog.close());
dialog.addEventListener("close", () => {
  version++; passageHistory.length=0; reading=false; name = ""; input.value = ""; text.value = ""; first.value = "1"; format.value = "json"; inspection = null; resetNavigation(); insert.disabled=true;
  preview.textContent = ""; status.textContent = "";
});
text.addEventListener("input", () => { version++; passageHistory.length=0; reading=false; name = ""; input.value = ""; refresh(); });
first.addEventListener("input",()=>{passageHistory.length=0;refresh();});
next.addEventListener("click",()=>{if(nextLine===null||reading)return;passageHistory.push(first.valueAsNumber);first.value=String(nextLine);refresh();});
restart.addEventListener("click",()=>{if(reading)return;passageHistory.length=0;first.value="1";refresh();});
previous.addEventListener("click",()=>{if(reading||!passageHistory.length)return;first.value=String(passageHistory.pop());refresh();});
input.addEventListener("change",async () => {
  const file = input.files[0];
  if (!file) return;
  const token = ++version;
  reading=true;resetNavigation();
  insert.disabled = true; status.textContent = "Reading file… Existing source is preserved until the import succeeds.";
  try {
    if (file.size > fileBudget) throw new Error("Choose a text file up to 512 KB.");
    const content = readUtf8(new Uint8Array(await file.arrayBuffer()));
    if (token !== version || !dialog.open) return;
    reading=false; passageHistory.length=0; name = file.name; text.value = content; first.value = "1";
    const detected = dataFormatForName(file.name); if (detected) format.value = detected;
    refresh();
  } catch (error) {
    if (token !== version || !dialog.open) return;
    reading=false; input.value=""; refresh();
    const failure = "Import failed. Previous source is unchanged. " + (error instanceof TypeError ? "Choose plain UTF-8 text." : error.message);
    status.textContent = status.textContent ? status.textContent + " " + failure : failure;
  }
});
format.addEventListener("input", () => refresh());
format.addEventListener("change", () => refresh());
inspectButton.addEventListener("click", () => {
  if(reading)return;
  try {
    const report = inspectLocalData(format.value,text.value);
    inspection = report;
    preview.textContent = report;
    status.textContent = "Inspection report — counts and shape only, no file content copied.";
    insert.disabled = true;
    try {
      if(prompt.disabled)throw new Error("Wait for the current reply before editing the chat draft.");
      addToDraft(prompt.value,report); insert.disabled=false;
    }
    catch(error){status.textContent += " " + error.message;}
  } catch (error) {
    inspection = null;
    preview.textContent = "";
    status.textContent = error.message;
    insert.disabled = true;
  }
});
insert.addEventListener("click", () => {
  if(insert.disabled||reading)return;
  try {
    if(prompt.disabled)throw new Error("Wait for the current reply before editing the chat draft.");
    prompt.value = addToDraft(prompt.value,inspection===null?makeExcerpt(name,text.value,first.valueAsNumber).excerpt:inspection);
    prompt.dispatchEvent(new Event("input",{bubbles:true}));
    dialog.close(); prompt.focus();
  } catch (error) {
    const message = error.message;
    if (inspection !== null) {
      // Keep the reviewed report on screen: refresh() would silently swap
      // the preview (and a retry's payload) back to the excerpt.
      if (!status.textContent.includes(message)) status.textContent = status.textContent ? status.textContent + " " + message : message;
      try {
        if(prompt.disabled)throw new Error("Wait for the current reply before editing the chat draft.");
        addToDraft(prompt.value,inspection); insert.disabled=false;
      } catch { insert.disabled=true; }
    } else {
      refresh(); if (!status.textContent.includes(message)) status.textContent = status.textContent ? status.textContent + " " + message : message;
    }
  }
});
