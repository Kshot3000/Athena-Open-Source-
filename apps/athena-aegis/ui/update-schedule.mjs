// Automatic update CHECK scheduling for AUTO-UPDATE-2.
//
// The Update Center was manual-only (AUTO-UPDATE-1): a signed feed and
// an install path existed, but nothing ever looked at the feed unless
// the user opened the dialog and pressed Check. This module adds the
// check side only:
//
//   - on launch, and once every 24 hours after that, IF the native
//     updater capability is enabled, ask the bridge for a signed-update
//     check and remember the outcome;
//   - an available update is surfaced as state (the sidebar badge in
//     update-center.js renders it) — never as an install.
//
// There is deliberately NO install function in this module and it does
// not import installSignedUpdate: the automatic path cannot install
// anything. Installation stays behind the Update Center's explicit
// confirm flow, exactly as AUTO-UPDATE-2 requires. No telemetry: the
// only persisted state is the last-check time and the available
// version string, in local storage on this device. When the capability
// is disabled (browser preview, Android, unsigned dev builds) nothing
// is checked and nothing is scheduled — no polling.

export const UPDATE_CHECK_STATE_KEY = "athena.updates.check.v1";
export const DAILY_CHECK_INTERVAL_MS = 24 * 60 * 60 * 1000;
// How often a long-running session re-evaluates whether the daily
// check is due. Re-evaluating is local arithmetic only; the native
// check runs at most once per DAILY_CHECK_INTERVAL_MS.
export const REEVALUATE_INTERVAL_MS = 60 * 60 * 1000;

const VERSION_RE = /^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/;

function defaultStorage() {
  try { return globalThis.localStorage; } catch { return undefined; }
}

export function defaultCheckState() {
  return { lastCheckAt: null, availableVersion: null };
}

function cleanState(value) {
  if (!value || typeof value !== "object") return defaultCheckState();
  const last = Number(value.lastCheckAt);
  return {
    lastCheckAt: Number.isFinite(last) && last > 0 ? last : null,
    availableVersion:
      typeof value.availableVersion === "string" && VERSION_RE.test(value.availableVersion)
        ? value.availableVersion
        : null,
  };
}

export function loadCheckState(storage = defaultStorage()) {
  try {
    const raw = storage?.getItem(UPDATE_CHECK_STATE_KEY);
    if (!raw) return defaultCheckState();
    return cleanState(JSON.parse(raw));
  } catch {
    return defaultCheckState();
  }
}

export function saveCheckState(state, storage = defaultStorage()) {
  const clean = cleanState(state);
  try { storage?.setItem(UPDATE_CHECK_STATE_KEY, JSON.stringify(clean)); } catch { /* storage unavailable */ }
  return clean;
}

/**
 * The whole scheduling rule, pure: an automatic check is due only when
 * the native capability is enabled and either no check has ever been
 * recorded or the last one is at least a day old. A clock that moved
 * backwards (lastCheckAt in the future) is not due — it waits.
 */
export function shouldAutoCheck(capabilities, state, now = Date.now()) {
  if (!capabilities || capabilities.enabled !== true) return false;
  const clean = cleanState(state);
  if (clean.lastCheckAt === null) return true;
  return now - clean.lastCheckAt >= DAILY_CHECK_INTERVAL_MS;
}

/**
 * Fold a bridge check result into the persisted state. Only a result
 * with available === true and a well-formed version marks an update as
 * available; any other completed check clears the mark. The check time
 * always advances, so a failed-to-find check still spaces the next
 * automatic one a day out.
 */
export function recordCheckResult(state, result, now = Date.now()) {
  const available =
    result && result.available === true &&
    typeof result.version === "string" && VERSION_RE.test(result.version);
  return {
    lastCheckAt: now,
    availableVersion: available ? result.version : null,
  };
}

/** Clear the available mark after an install (or a dismissing check). */
export function recordInstalled(state) {
  return { ...cleanState(state), availableVersion: null };
}

export function hasAvailableUpdate(state) {
  return cleanState(state).availableVersion !== null;
}

/** Sidebar badge text for a state, or null when there is nothing to show. */
export function badgeLabel(state) {
  const { availableVersion } = cleanState(state);
  return availableVersion ? `Update ${availableVersion} available` : null;
}

/**
 * Run one automatic check if one is due. Dependencies are injected so
 * tests drive the whole flow with fakes; production passes the
 * update-bridge functions. Returns a small outcome record:
 *   {checked:false, reason:"disabled"|"not-due"} — nothing was called
 *   {checked:true, available, version} — the bridge was asked once
 * Errors from the bridge propagate to the caller (the UI surfaces
 * them); state is only advanced on a completed check, so a failed
 * check is retried at the next launch instead of being spaced a day
 * out by a failure.
 */
export async function runAutoCheck({ getCapability, checkUpdate, storage, now = Date.now() } = {}) {
  const capabilities = await getCapability();
  const state = loadCheckState(storage);
  if (!capabilities || capabilities.enabled !== true) {
    return { checked: false, reason: "disabled", state };
  }
  if (!shouldAutoCheck(capabilities, state, now)) {
    return { checked: false, reason: "not-due", state };
  }
  const result = await checkUpdate();
  const next = saveCheckState(recordCheckResult(state, result, now), storage);
  return {
    checked: true,
    available: hasAvailableUpdate(next),
    version: next.availableVersion,
    state: next,
  };
}
