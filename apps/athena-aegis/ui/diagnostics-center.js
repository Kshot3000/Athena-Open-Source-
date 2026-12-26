import { getLocalDiagnostics } from "./diagnostics-bridge.js";
import { readinessRows, technicalText, verdictOf } from "./readiness-rows.mjs";

const $ = id => document.getElementById(id);
const open = $("nav-diagnostics");
const dialog = $("diagnostics-dialog");
const close = $("diagnostics-close");
const run = $("diagnostics-run");
const status = $("diagnostics-status");
const verdict = $("diagnostics-verdict");
const answer = $("diagnostics-answer");
const details = $("diagnostics-details");
const technical = $("diagnostics-technical");
const plainText = $("diagnostics-text");
const filter = $("diagnostics-filter");
let busy = false, lastReport = null, blockersOnly=false, recheckError="", lastError="";

function announce(state, headline, line) {
  answer.dataset.state = state;
  verdict.textContent = headline;
  status.textContent = line;
}
const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text) node.textContent = text; return node; };
function createCheck(item) {
  const row = make("li", "diagnostic-item diagnostic-" + item.status);
  const sign = make("span", "oly-glyph");
  sign.setAttribute("style", `--icon:url(./assets/olympus/app-${item.icon}.svg)`);
  sign.setAttribute("aria-hidden", "true");
  const words = make("div", "diagnostic-words");
  words.append(make("strong", "", item.name), make("p", "", item.says));
  row.append(sign, words);
  if (item.mend) {
    const press = make("button", "primary", item.press);
    press.type = "button";
    press.addEventListener("click", () => { dialog.close(); $(item.mend).click(); });
    row.append(press);
  }
  else if (item.status !== "info") {
    const flag = make("span", "diagnostic-flag", item.status === "pass" ? "Fine" : "Needs a look");
    row.append(flag);
  }
  return row;
}
/** "3:25 PM", with the day once it is no longer today. */
function timeOf(at) {
  const then = new Date(at), today = then.toDateString() === new Date().toDateString();
  return then.toLocaleString(document.documentElement?.lang || undefined, { ...(!today && { month: "long", day: "numeric" }), hour: "numeric", minute: "2-digit" });
}
function renderReport(result,checkedAt){
  const blocked=result.checks.filter(check=>check.status==="blocked");
  // The blockers-only reset is part of this render: keep it in a local
  // and publish it only once the swap below has succeeded, so a failed
  // render cannot silently change the view of the previous snapshot.
  const effectiveBlockersOnly=blocked.length?blockersOnly:false;
  // Build the rows and swap them in before touching any other element:
  // if row construction or the swap throws, the previously displayed
  // report stays fully intact instead of half-updated.
  const items=readinessRows(result,{kept:!!$("keep-conversations")?.checked});
  const rows=items.filter(item=>!effectiveBlockersOnly||item.status==="blocked").map(createCheck);
  details.replaceChildren(...rows);
  blockersOnly=effectiveBlockersOnly;
  plainText.textContent=(lastError?lastError+"\n":"")+technicalText(result);
  technical.hidden=false;
  filter.disabled=!blocked.length;
  filter.hidden=!blocked.length;
  filter.setAttribute("aria-pressed",String(blockersOnly));
  filter.textContent=blockersOnly?"Show all checks":"Show only what is wrong";
  // The announcement is this render's last step, not part of its
  // success: a broken status element must not turn a fully rendered
  // report into a failed one (or trigger a spurious recheck).
  const time=timeOf(checkedAt);
  safeAnnounce(blocked.length?"blocked":"pass",verdictOf(result),recheckError
    ?`${recheckError} What you see was checked at ${time}.`
    :`Checked at ${time}, on this device only.`);
}
function tryRender(result,checkedAt){
  try { renderReport(result,checkedAt); return true; }
  catch { return false; }
}
function safeAnnounce(state,headline,line){
  try { announce(state,headline,line); } catch { /* the status element itself failed */ }
}
async function perform() {
  if (busy) return;
  busy = true;
  let nativeDone=false;
  try {
    run.disabled = true;
    filter.disabled=true;
    run.setAttribute("aria-busy","true");
    if(!lastReport)details.replaceChildren();
    safeAnnounce("busy","Looking her over",lastReport?"What you see is from the check before.":"She reads the whole file of her brain. This can take a minute.");
    const result = await getLocalDiagnostics();
    nativeDone=true;
    const checkedAt = Date.now();
    recheckError=lastError="";
    // Publish the snapshot only after it has rendered successfully: a
    // result whose rendering fails must never become the cached
    // snapshot, or every reopen would re-render the same bad result
    // instead of rechecking or showing the previous good one.
    renderReport(result,checkedAt);
    lastReport = {result,checkedAt};
  } catch (error) {
    lastError=String(error);
    recheckError=nativeDone?"The new check could not be shown.":"The new check did not finish.";
    if(!lastReport||!tryRender(lastReport.result,lastReport.checkedAt)){
      safeAnnounce("failed",nativeDone?"The check could not be shown":"The check did not finish","Nothing was changed. Try it again in a moment.");
      try { plainText.textContent=lastError; technical.hidden=false; } catch { /* the answer above says enough */ }
    }
  } finally {
    busy = false;
    // A failed render never re-enabled the filter; restore it from the
    // snapshot that is actually published, blocked checks or not.
    filter.disabled=!(lastReport&&lastReport.result.checks.some(check=>check.status==="blocked"));
    try { run.disabled = false; run.setAttribute("aria-busy","false"); } catch { /* busy is already cleared */ }
  }
}
open.addEventListener("click", () => {
  dialog.showModal();
  if(busy)return;
  if(lastReport){
    // A snapshot that no longer renders is not shown stale: recheck.
    if(!tryRender(lastReport.result,lastReport.checkedAt))void perform();
  }
  else void perform();
});
close.addEventListener("click", () => dialog.close());
run.addEventListener("click", () => void perform());
filter.addEventListener("click",()=>{
  if(busy||!lastReport||filter.disabled)return;
  const previous=blockersOnly;
  blockersOnly=!blockersOnly;
  if(!tryRender(lastReport.result,lastReport.checkedAt)){
    blockersOnly=previous;
    if(!tryRender(lastReport.result,lastReport.checkedAt))
      safeAnnounce("failed","The list could not be changed","What you see is from the check before.");
  }
});
