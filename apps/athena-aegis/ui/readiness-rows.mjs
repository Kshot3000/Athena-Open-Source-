// READINESS-LOOK-1: what the System readiness window says. The native side
// sends its checks in technical words (diagnostics.rs); here each one gets a
// plain name, a plain line and, where something is missing, the page that
// mends it. Nothing is judged here: pass, blocked and info stay as they came,
// and what has no words of its own is shown as it was sent.
const row = (name, says, icon, more = {}) => Object.freeze({ name, says: Object.freeze(says), icon, ...more });
const ROWS = Object.freeze({
  model: row("Her brain", { pass: "Complete, and exactly the file that belongs to her.", blocked: "It is missing or damaged. Get it again under Models." }, "models", { mend: "nav-model", press: "Open Models" }),
  chosen_brain: row("The brain you chose", { pass: "It is on this PC and is a file she can read.", blocked: "It is missing, or she cannot read the file. Get it again under Models." }, "models", { mend: "nav-model", press: "Open Models" }),
  runtime: row("The program that runs her brain", { pass: "Complete, and exactly the one that belongs to this version.", blocked: "It is missing or damaged. Install Athena again to mend it." }, "pc"),
  // BRAIN-CARD-1: her files can be complete while she has stopped answering.
  last_answer: row("Her last answer", { blocked: "Her brain stopped by itself and has not started again. Press Wake her up on the main screen." }, "readiness"),
  graphics_card: row("Your graphics card", { blocked: "It gave out, so she runs on the processor, which is slower. Close what else uses the card, then close Athena and open her again.", info: "One card gave out, so she runs without it until you open Athena again. Another program may have filled it." }, "pace"),
  hexagon_last_result: row("Your phone's AI chip", { pass: "It worked the last time she used it.", blocked: "It did not start the last time. A smaller brain runs without it.", info: "It has not been used yet, or it did not start the last time." }, "pace", { mend: "nav-model", press: "Open Models" }),
  phone_variant: row("This copy of Athena", { blocked: "It does not say which phones it is made for. Install Athena again to mend it." }, "files"),
  local_server: row("Her brain", { info: "She answers through the model server this app was started with." }, "models"),
  aegis_tools: row("She asks first", { info: "Before she changes a file or opens a program, she waits for your yes." }, "permissions"),
  aegis_output: row("Secrets are held back", { info: "What she writes is checked for passwords and keys. The check can miss some." }, "privacy"),
  memory: row("Your chats", { info: "They are cleared when she closes, unless you keep them under Memory." }, "sessions"),
  updates: row("Updates", { pass: "A new version must carry Athena's signature, or it does not go in.", android: "Android checks the signature of a new version and asks you before it goes in." }, "updates"),
});
const KEPT = "They stay on this device after she closes.";
// Only for those who help with a problem: these stand under the technical details.
const TECHNICAL = /^(?:runner_log|hexagon_(?!last_result$))/;

/** The checks to show, what is missing first. `kept` is the owner's own switch for keeping chats. */
export function readinessRows(result, { kept = false } = {}) {
  const order = { blocked: 0, pass: 1, info: 2 };
  return result.checks.filter(check => !TECHNICAL.test(check.id) || check.status === "blocked").map(check => {
    const own = ROWS[check.id], says = own?.says[check.id === "updates" && result.platform === "android" ? "android" : check.status];
    const plain = says ? { name: own.name, says: check.id === "memory" && kept ? KEPT : says } : { name: own?.name ?? check.name, says: check.detail };
    return { id: check.id, status: check.status, icon: own?.icon ?? "readiness", ...plain, ...(check.status === "blocked" && own?.mend && { mend: own.mend, press: own.press }) };
  }).sort((a, b) => order[a.status] - order[b.status]);
}

/** The answer in one line. */
export function verdictOf(result) {
  const missing = result.checks.filter(check => check.status === "blocked").length;
  if (missing) return missing === 1 ? "One thing needs a look" : `${missing} things need a look`;
  return result.ready_to_start ? "Everything she needs is here" : "Nothing is missing on this device";
}

/** Everything as it was sent, for someone who helps with a problem. */
export const technicalText = result => [`${result.platform} · ${result.model}${result.cpu_threads ? ` · ${result.cpu_threads} logical CPU threads` : ""}`,
  ...result.checks.map(check => `[${check.status}] ${check.name}: ${check.detail}`), result.notice].join("\n");
