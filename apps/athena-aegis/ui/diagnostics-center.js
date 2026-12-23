import { getLocalDiagnostics } from "./diagnostics-bridge.js";

const $ = id => document.getElementById(id);
const open = $("nav-diagnostics");
const dialog = $("diagnostics-dialog");
const close = $("diagnostics-close");
const run = $("diagnostics-run");
const status = $("diagnostics-status");
const details = $("diagnostics-details");
const host = $("diagnostics-device");
const filter = $("diagnostics-filter");
let busy = false, lastReport = null, blockersOnly=false, recheckError="";

function announce(message) { status.textContent = message; }
function createCheck(item) {
  const row = document.createElement("li");
  row.className = "diagnostic-item diagnostic-" + item.status;
  const head = document.createElement("div");
  head.className = "diagnostic-item-heading";
  const name = document.createElement("strong");
  name.textContent = item.name;
  const flag = document.createElement("span");
  flag.textContent = item.status === "pass" ? "Verified" :
    item.status === "blocked" ? "Not ready" : "Information";
  head.append(name, flag);
  const description = document.createElement("p");
  description.textContent = item.detail;
  row.append(head, description);
  return row;
}
function renderReport(result,checkedAt){
  const blocked=result.checks.filter(check=>check.status==="blocked");
  const verified=result.checks.filter(check=>check.status==="pass");
  const informational=result.checks.filter(check=>check.status==="info");
  // The blockers-only reset is part of this render: keep it in a local
  // and publish it only once the swap below has succeeded, so a failed
  // render cannot silently change the view of the previous snapshot.
  const effectiveBlockersOnly=blocked.length?blockersOnly:false;
  // Standard phone: Hexagon checks lead, so one screenshot carries
  // the probe verdict and logs without hunting or scrolling.
  const hexagon=result.checks.filter(check=>check.id.startsWith("hexagon_"));
  const rest=[...blocked,...verified,...informational].filter(check=>!check.id.startsWith("hexagon_"));
  // Build the rows and swap them in before touching any other element:
  // if row construction or the swap throws, the previously displayed
  // report stays fully intact instead of half-updated.
  const rows=(effectiveBlockersOnly?blocked:[...hexagon,...rest]).map(createCheck);
  details.replaceChildren(...rows);
  blockersOnly=effectiveBlockersOnly;
  host.textContent = result.platform.toUpperCase() + " · " + result.model
    + (result.cpu_threads ? " · " + result.cpu_threads + " logical CPU threads" : "");
  filter.disabled=!blocked.length;
  filter.setAttribute("aria-pressed",String(blockersOnly));
  filter.textContent=blockersOnly?"Show all checks":"Show only what is wrong ("+blocked.length+")";
  const server = result.checks.some(check => check.id === "local_server");
  const summary = server ? "See the Qwen runtime banner for the live connection. "
    : result.ready_to_start ? "Verified model files were present at the check. " : "Model setup was not ready at the check. ";
  // The announcement is this render's last step, not part of its
  // success: a broken status element must not turn a fully rendered
  // report into a failed one (or trigger a spurious recheck).
  try {
    announce((recheckError?"Latest recheck failed; showing the previous snapshot. "+recheckError+" ":"")+"Last checked " + new Date(checkedAt).toLocaleString() + " (snapshot, not live). " + blocked.length + " blocked · " + verified.length + " verified · " + informational.length + " information · " + result.checks.length + " total checks. " + summary + result.notice);
  } catch { /* the status element itself failed; the report is shown */ }
}
function tryRender(result,checkedAt){
  try { renderReport(result,checkedAt); return true; }
  catch { return false; }
}
function safeAnnounce(message){
  try { announce(message); } catch { /* the status element itself failed */ }
}
async function perform() {
  if (busy) return;
  busy = true;
  let nativeDone=false;
  try {
    run.disabled = true;
    filter.disabled=true;
    run.setAttribute("aria-busy","true");
    if(!lastReport){details.replaceChildren();host.textContent = "Device information pending";}
    safeAnnounce("Checking local release files. Large model bundles may require a full integrity read."+(lastReport?" Displayed checks are from the previous snapshot.":""));
    const result = await getLocalDiagnostics();
    nativeDone=true;
    const checkedAt = Date.now();
    recheckError="";
    // Publish the snapshot only after it has rendered successfully: a
    // result whose rendering fails must never become the cached
    // snapshot, or every reopen would re-render the same bad result
    // instead of rechecking or showing the previous good one.
    renderReport(result,checkedAt);
    lastReport = {result,checkedAt};
  } catch (error) {
    recheckError=(nativeDone?"Could not display the latest diagnostics: ":"Could not complete native diagnostics: ")+String(error);
    if(lastReport){
      if(!tryRender(lastReport.result,lastReport.checkedAt))safeAnnounce(recheckError);
    }
    else safeAnnounce(recheckError);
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
      safeAnnounce("Could not update the diagnostics display; showing the previous view.");
  }
});
