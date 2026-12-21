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
  if (!result) return "Preview · No license saved on this device.";
  if (result.ok) {
    // The v1 plan field is a historical identifier, not a billing schedule.
    const until = new Date(result.payload.exp * 1000).toLocaleString();
    return "License verified offline · Token valid until " + until;
  }
  return ({
    no_key: "Activation is unavailable in this preview build.",
    unavailable: "Offline verification could not finish. Try again.",
    expired: "This token has expired.",
    not_yet_valid: "This token is not active yet. Check your device clock.",
    wrong_product: "This token is for a different product.",
    bad_signature: "The signature could not be verified. Check the original token.",
  })[result.reason] || "Check that you copied the complete license token.";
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
    row.textContent = status.textContent = "License storage is unavailable on this device.";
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
  status.textContent = "Verify the token before saving it on this device.";
});
remove.addEventListener("click", () => {
  ++revision;
  try { localStorage.removeItem(storageKey); }
  catch {
    status.textContent = "The saved token could not be removed.";
    return;
  }
  tokenField.value = "";
  void refresh();
});
activate.addEventListener("click", async () => {
  const ticket = ++revision;
  const token = readStoredToken(tokenField.value);
  if (!token) {
    status.textContent = "Paste the complete token from your purchase email.";
    return;
  }
  status.textContent = "Verifying offline…";
  const result = await check(token);
  if (ticket !== revision || !dialog.open || token !== readStoredToken(tokenField.value)) return;
  if (!result.ok) {
    status.textContent = describe(result) + " No changes were saved.";
    return;
  }
  try { localStorage.setItem(storageKey, token); }
  catch {
    status.textContent = "The verified token could not be saved on this device.";
    return;
  }
  tokenField.value = "";
  remove.hidden = false;
  row.textContent = status.textContent = describe(result);
});

void refresh();
