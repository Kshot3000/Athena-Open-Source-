/** Explicit local diagnostics only; no HTTP, URLs, telemetry or file access. */
export function validateDiagnostics(value) {
  if (!value || typeof value !== "object" || !["windows", "android"].includes(value.platform)
      || typeof value.model !== "string" || !value.model.trim()
      || typeof value.ready_to_start !== "boolean"
      || !(value.cpu_threads === null || (Number.isInteger(value.cpu_threads) && value.cpu_threads > 0))
      || typeof value.notice !== "string" || !Array.isArray(value.checks)
      || value.checks.length > 24) {
    throw new Error("System diagnostic response is invalid");
  }
  const ids = new Set();
  for (const check of value.checks) {
    if (!check || typeof check !== "object"
        || typeof check.id !== "string" || !/^[a-z_]+$/.test(check.id)
        || ids.has(check.id)
        || typeof check.name !== "string" || check.name.length > 120
        || typeof check.detail !== "string" || check.detail.length > 600
        || !["pass", "blocked", "info"].includes(check.status)) {
      throw new Error("System diagnostic result contains malformed checks");
    }
    ids.add(check.id);
  }
  if (value.ready_to_start && !["model","runtime"].every(id => value.checks.some(c => c.id === id && c.status === "pass"))) {
    throw new Error("System diagnostic cannot claim model readiness without verified artifacts");
  }
  return value;
}
export async function getLocalDiagnostics() {
  const invoke = globalThis.__TAURI__?.core?.invoke;
  if (typeof invoke !== "function") {
    throw new Error("Diagnostics require the native application; the browser preview cannot inspect your computer.");
  }
  return validateDiagnostics(await invoke("local_diagnostics"));
}
