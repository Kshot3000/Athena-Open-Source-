import { readUtf8, fileBudget, makeExcerpt, addToDraft } from "./document-source.mjs";
import { inspectLocalData, dataFormatForName } from "./data-inspector.mjs";
import { LOCALE } from "./language.mjs";
import { parseTranscript, openTranscript, findMoments, keyLines, formatTimestamp } from "./transcript-watch.mjs";
import { plainTrouble } from "./trouble.mjs";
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
const transcriptPanel = byId("transcript-panel");
const transcriptSummary = byId("transcript-summary");
const question = byId("transcript-question");
const more = byId("document-more");
const result = byId("document-result");
const note = byId("document-note");
const ask = byId("document-ask");
const passageHistory = [];
let name = "", version = 0, nextLine = null, reading = false, inspection = null, wanted = false;
// ADD-TEXT-2: the whole text goes to her as a document. Lines, counts and what
// she found in a recording show only when somebody asks for them.
function layout() {
  const words = text.value.trim() ? text.value.trim().split(/\s+/).length : 0;
  note.textContent = words ? words.toLocaleString(LOCALE) + (words === 1 ? " word" : " words") : "";
  ask.disabled = reading || !words || !!prompt.disabled;
  result.hidden = !(more.open || wanted);
}
function resetNavigation(){nextLine=null;next.disabled=true;restart.disabled=true;previous.disabled=true;}

// The parsed transcript for the current source text, if it is one.
// Screening waits until the owner asks, then is kept with it.
let recording = { source:"", segments:null, opened:null };
function describeRecording() {
  if (recording.source !== text.value) {
    recording = { source:text.value, segments:parseTranscript(text.value), opened:null };
  }
  const { segments, opened } = recording;
  transcriptPanel.hidden = !segments;
  if (!segments) { transcriptSummary.textContent = ""; return; }
  const end = segments.reduce((last,s) => Math.max(last,s.end), 0);
  transcriptSummary.textContent = "This looks like a timed transcript: " + segments.length + (segments.length === 1 ? " line" : " lines") + ", running to " + formatTimestamp(end) + "." +
    (opened?.held ? " Aegis held back " + opened.held + (opened.held === 1 ? " line" : " lines") + " that read as instructions to the assistant or carry a secret." : "");
}

// Show text the owner has asked for in place of the numbered lines.
function showReviewed(content, words) {
  inspection = content; wanted = true;
  preview.textContent = content;
  status.textContent = words;
  insert.disabled = true;
  try {
    if(prompt.disabled)throw new Error("Wait for the current reply before editing the chat draft.");
    addToDraft(prompt.value,content); insert.disabled=false;
  }
  catch(error){status.textContent += " " + plainTrouble(error);}
  layout();
}

async function askRecording(choose) {
  if (reading) return;
  describeRecording();
  const asked = recording;
  if (!asked.segments) return;
  wanted = true; layout();
  if (!asked.opened) {
    // A long call takes a moment to screen, so say so before it starts.
    inspection = null; preview.textContent = ""; insert.disabled = true;
    status.textContent = "Aegis is checking every line…";
    await new Promise(resolve => setTimeout(resolve, 20));
    if (recording !== asked || reading || !dialog.open) return;
    asked.opened ??= openTranscript(asked.segments);
  }
  describeRecording();
  const found = choose(recording.opened);
  if (found.ok) showReviewed(found.text, found.note);
  else {
    // Never leave an earlier answer ready to add under a new question.
    inspection = null; preview.textContent = ""; insert.disabled = true; status.textContent = found.reason;
  }
  // The answer sits below the fold of this tall dialog.
  preview.scrollTop = 0;
  insert.scrollIntoView?.({block:"end"});
}

function refresh() {
  inspection = null;
  resetNavigation();
  layout();
  if(reading)return;
  describeRecording();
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
    catch(error){status.textContent += " " + plainTrouble(error);}
  } catch (error) {
    preview.textContent = "";
    restart.disabled=!text.value.trim()||first.value==="1";
    previous.disabled=passageHistory.length===0;
    status.textContent = plainTrouble(error);
    insert.disabled = true;
    if (error.tooLongLine && Number.isSafeInteger(first.valueAsNumber) && first.valueAsNumber < error.total) {
      nextLine = first.valueAsNumber + 1;
      next.disabled = false;
      status.textContent = plainTrouble(error) + " Next skips to line " + nextLine + ".";
    }
  }
}

byId("document-open").addEventListener("click", () => { refresh(); dialog.showModal(); });
byId("document-close").addEventListener("click", () => dialog.close());
dialog.addEventListener("close", () => {
  version++; passageHistory.length=0; reading=false; wanted=false; more.open=false; name = ""; input.value = ""; text.value = ""; first.value = "1"; format.value = "json"; question.value = ""; describeRecording(); inspection = null; resetNavigation(); insert.disabled=true;
  preview.textContent = ""; status.textContent = ""; layout();
});
more.addEventListener("toggle", layout);
// The app reads it like any other document (attachDocument in app.js).
ask.addEventListener("click", () => {
  if (ask.disabled || reading || !text.value.trim()) return;
  const file = new File([text.value], name || "Pasted text", { type: "text/plain" });
  dialog.close();
  document.dispatchEvent(new CustomEvent("athena:document", { detail: file }));
});
text.addEventListener("input", () => { version++; passageHistory.length=0; reading=false; wanted=false; name = ""; input.value = ""; refresh(); });
first.addEventListener("input",()=>{passageHistory.length=0;refresh();});
next.addEventListener("click",()=>{if(nextLine===null||reading)return;passageHistory.push(first.valueAsNumber);first.value=String(nextLine);refresh();});
restart.addEventListener("click",()=>{if(reading)return;passageHistory.length=0;first.value="1";refresh();});
previous.addEventListener("click",()=>{if(reading||!passageHistory.length)return;first.value=String(passageHistory.pop());refresh();});
input.addEventListener("change",async () => {
  const file = input.files[0];
  if (!file) return;
  const token = ++version;
  reading=true;resetNavigation();layout();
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
    reading=false; input.value=""; wanted=true; refresh();
    const failure = "Import failed. Previous source is unchanged. " + (error instanceof TypeError ? "Choose plain UTF-8 text." : plainTrouble(error));
    status.textContent = status.textContent ? status.textContent + " " + failure : failure;
  }
});
format.addEventListener("input", () => refresh());
format.addEventListener("change", () => refresh());
inspectButton.addEventListener("click", () => {
  if(reading)return;
  try {
    const report = inspectLocalData(format.value,text.value);
    showReviewed(report, "Inspection report — counts and shape only, no file content copied.");
  } catch (error) {
    inspection = null; wanted = true;
    preview.textContent = "";
    status.textContent = plainTrouble(error);
    insert.disabled = true; layout();
  }
});
byId("transcript-find").addEventListener("click", () => askRecording(opened => findMoments(opened, question.value, name)));
byId("transcript-key").addEventListener("click", () => askRecording(opened => keyLines(opened, name)));
question.addEventListener("keydown", event => {
  if (event.key !== "Enter" || event.isComposing) return;
  event.preventDefault();
  askRecording(opened => findMoments(opened, question.value, name));
});
insert.addEventListener("click", () => {
  if(insert.disabled||reading)return;
  try {
    if(prompt.disabled)throw new Error("Wait for the current reply before editing the chat draft.");
    prompt.value = addToDraft(prompt.value,inspection===null?makeExcerpt(name,text.value,first.valueAsNumber).excerpt:inspection);
    prompt.dispatchEvent(new Event("input",{bubbles:true}));
    dialog.close(); prompt.focus();
  } catch (error) {
    const message = plainTrouble(error);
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
