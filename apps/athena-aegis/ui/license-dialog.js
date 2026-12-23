import { readStoredToken, verifyLicense } from "./license.mjs";

const byId = id => document.getElementById(id);
const launcher = byId("nav-license");
const dialog = byId("license-dialog");
const tokenField = byId("license-token");
const status = byId("license-status");
const row = byId("license-row");
const remove = byId("license-remove");
const activate = byId("license-activate");
const storageKey = "athena.license.token.v1";
let revision = 0;

function describe(result) {
  if (!result) return "You don't need one";
  if (result.ok) {
    // The v1 plan field is a historical identifier, not a billing schedule.
    const until = new Date(result.payload.exp * 1000).toLocaleString();
    return "Your license is good until " + until;
  }
  return ({
    no_key: "This version cannot check licenses yet.",
    unavailable: "It could not be checked just now. Try again.",
    expired: "This license has run out.",
    not_yet_valid: "This license starts later. Check the clock of this device.",
    wrong_product: "This license is for something else.",
    bad_signature: "This is not a license made for Athena. Check that you copied all of it.",
  })[result.reason] || "Check that you copied all of it.";
}

async function check(token) {
  try { return await verifyLicense(token); }
  catch { return {ok:false, reason:"unavailable"}; }
}

async function refresh() {
  const ticket = ++revision;
  let token;
  try { token = readStoredToken(localStorage.getItem(storageKey)); }
  catch {
    remove.hidden = true;
    row.textContent = status.textContent = "This device does not let Athena save a license.";
    return;
  }
  remove.hidden = !token;
  const result = token ? await check(token) : null;
  if (ticket !== revision) return;
  row.textContent = status.textContent = describe(result);
}

launcher.addEventListener("click", () => {
  tokenField.value = "";
  status.textContent = "Checking this device…";
  dialog.showModal();
  void refresh();
});
byId("license-close").addEventListener("click", () => dialog.close());
dialog.addEventListener("close", () => {
  if (dialog.open) return;
  ++revision;
  tokenField.value = "";
});
tokenField.addEventListener("input", () => {
  ++revision;
  status.textContent = "Press Check and save when it is complete.";
});
remove.addEventListener("click", () => {
  ++revision;
  try { localStorage.removeItem(storageKey); }
  catch {
    status.textContent = "The license could not be removed.";
    return;
  }
  tokenField.value = "";
  void refresh();
});
activate.addEventListener("click", async () => {
  const ticket = ++revision;
  const token = readStoredToken(tokenField.value);
  if (!token) {
    status.textContent = "Paste your license first.";
    return;
  }
  status.textContent = "Checking it on this device…";
  const result = await check(token);
  if (ticket !== revision || !dialog.open || token !== readStoredToken(tokenField.value)) return;
  if (!result.ok) {
    status.textContent = describe(result) + " Nothing was saved.";
    return;
  }
  try { localStorage.setItem(storageKey, token); }
  catch {
    status.textContent = "It is good, but this device did not save it.";
    return;
  }
  tokenField.value = "";
  remove.hidden = false;
  row.textContent = status.textContent = describe(result);
});

void refresh();
