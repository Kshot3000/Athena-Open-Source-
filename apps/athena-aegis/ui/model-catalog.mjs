/**
 * In-app model catalog for the native app (HARNESS-GAP-MODELS).
 *
 * This module DECIDES, it never executes — the same build order as
 * ui/tool-layer.mjs. It turns registry data (the athena/models.json
 * shape: {version, default, models: [...]}) plus the runtime's active
 * model into the rows a Models surface renders, and for each row it
 * states which management actions are admissible and why:
 *
 *   select   — switch the active model to this entry. Admissible only
 *              when the entry's tier matches this platform (PC serves
 *              the "local" tier, phone the "phone" tier), its status
 *              is "bundled" or "verified", and it carries logged eval
 *              scores. A "compatible" entry (endpoint works, battery
 *              not logged) is listed honestly and can never be
 *              selected as an upgrade. The one exception is the model
 *              this installation actually bundles (PHONE-LINEUP-1:
 *              the standard phone 4B, or the Lite 0.8B whose scores
 *              are still null and named unmeasured): refusing to start
 *              the only model on the device would brick the app, and
 *              starting it promotes nothing.
 *   unload   — admissible only for the currently active model.
 *   download — admissible only when the registry entry itself carries
 *              a download source. The shipped registry carries none
 *              (models arrive with product updates, per MODEL_POLICY),
 *              so today every row reports the honest reason instead of
 *              inventing a URL.
 *   promote  — NEVER admissible from the app. Promotion to a registry
 *              default stays eval-gated per docs/MODEL_POLICY.md; the
 *              catalog exposes the refusal so no future UI can wire a
 *              "make default" button around the gate by accident.
 *
 * Execution wiring is HARNESS-GAP-MODELS-3, shipped in
 * ui/model-manage.mjs: it re-runs this catalog at execution time and
 * maps the admissible decisions onto the native runtime's existing
 * switch/unload commands (start_qwen / stop_qwen) — select only for
 * the one model the native runtime can load, unload only for the
 * active model; download and promote stay refused there with their
 * reasons, exactly as decided here. The sidebar Models UI
 * (HARNESS-GAP-MODELS-2) renders these rows from the bundled
 * registry snapshot (ui/model-registry.json — a display projection
 * of athena/models.json, pinned equal by
 * tests/test_app_registry_snapshot.py).
 */

export const MODEL_STATUSES = Object.freeze(["bundled", "verified", "compatible"]);

/** Registry tier this platform's app serves. */
export function tierForPlatform(platform) {
  return platform === "android" ? "phone" : "local";
}

/** Registry default / PC product model (Kshot, 2026-12-06). */
export const PRODUCT_MODEL_ID = "qwen3.5-4b";

export const LITE_MODEL_ID = "qwen3.5-0.8b";

/**
 * The model this installation bundles (PHONE-LINEUP-1). Android has
 * two editions of one binary — standard Qwen3.5-4B on Hexagon and
 * Lite Qwen3.5-0.8B on CPU — so only the NATIVE status name can say
 * which one this APK carries; without it the standard phone Athena
 * is the default. Windows bundles the 4B. Mirrors phone_variant.rs.
 */
export function bundledModelIdFor(platform, statusModelName = null) {
  if (platform === "android" && typeof statusModelName === "string"
      && nameKey(statusModelName) === nameKey("Qwen3.5-0.8B")) {
    return LITE_MODEL_ID;
  }
  return PRODUCT_MODEL_ID;
}

/**
 * APP-PC-MODELS-1 (Kyle, 2026-12-08): the PC app lets the owner choose
 * among exactly these brains. The 4B ships with the app; the others are
 * a download or the owner's own GGUF (src-tauri pc_models.rs). Glimmer
 * is the recommended big one (GLIMMER-APP-1, lineup of 2026-12-21). Per Kyle (2026-12-06, docs/MODEL_POLICY.md) these PC
 * editions need no separate eval battery, so on Windows the
 * "compatible only" gate does not apply to them. Their scores stay
 * null and are never claimed. Android stays on the 4B.
 */
export const PC_MODEL_IDS = Object.freeze(["qwen3.5-4b", "glimmer-30b", "qwen3.8-27b", "qwen4-35b-a3b"]);

/** The big brain the PC app recommends, and what the owner should know first. */
export const BIG_MODEL_ID = "glimmer-30b";
export const BIG_MODEL_NOTE = "Her recommended big brain. It needs a graphics card with 24 GB of memory to answer quickly, and it always thinks a little before it speaks. Its maker, Meta, says it is not for anyone under 18.";

/** What each brain is like, for someone choosing one. */
export const MODEL_NOTES = Object.freeze({
  "qwen3.5-4b": "Comes with Athena. Small and quick.",
  "qwen3.5-0.8b": "The smallest one, for a phone with little memory.",
  [BIG_MODEL_ID]: BIG_MODEL_NOTE,
  "qwen3.8-27b": "Another big brain, for a strong graphics card.",
  "qwen4-35b-a3b": "The largest one. For a PC with 64 GB of memory and a graphics card with 12 GB.",
});

/** The PC's own brains first, everyday one on top; the rest as registered. */
export function pcFirst(rows) {
  const rank = (row) => (PC_MODEL_IDS.indexOf(row.id) + 1) || PC_MODEL_IDS.length + 1;
  return [...rows].sort((a, b) => rank(a) - rank(b));
}

/** True when the owner may choose this entry on the PC. */
export function isPcChoice(entryId, platform) {
  return platform !== "android" && PC_MODEL_IDS.includes(entryId);
}

function serves(entry, platform, bundledId) {
  // The bundled models serve only the installation carrying them:
  // the 0.8B is not in the standard APK or the PC installer, and
  // the 4B is not in the Lite APK.
  if (entry.id === LITE_MODEL_ID || entry.id === PRODUCT_MODEL_ID) {
    return entry.id === bundledId;
  }
  return entry.tier === tierForPlatform(platform);
}

/** True when this catalog entry may run in this installation. */
export function entryServesPlatform(entry, platform, statusModelName = null) {
  return serves(entry, platform, bundledModelIdFor(platform, statusModelName));
}

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/**
 * Validate one registry entry the way model-bridge validates the
 * native status object: the UI renders these fields without further
 * checks, so a malformed entry must fail here, loudly, not render as
 * a half-true model row.
 */
export function validateRegistryEntry(entry) {
  if (!isPlainObject(entry)
      || typeof entry.id !== "string" || !entry.id.trim()
      || typeof entry.name !== "string" || !entry.name.trim()
      || typeof entry.tier !== "string" || !entry.tier.trim()
      || !MODEL_STATUSES.includes(entry.status)
      || !(entry.scores === null || entry.scores === undefined || isPlainObject(entry.scores))) {
    throw new Error("Registry entry is unreadable");
  }
  if (isPlainObject(entry.scores)) {
    for (const value of Object.values(entry.scores)) {
      if (typeof value !== "number" || Number.isNaN(value) || value < 0 || value > 1) {
        throw new Error("Registry entry is unreadable");
      }
    }
  }
  return entry;
}

/** Summarise a scores map ({split: fraction}) for display. */
export function scoreSummary(scores) {
  if (!isPlainObject(scores)) return null;
  const values = Object.values(scores);
  if (values.length === 0) return null;
  const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
  return Object.freeze({
    splits: values.length,
    perfect: values.filter((v) => v === 1).length,
    mean: Math.round(mean * 1000) / 1000,
  });
}

function action(allowed, reason) {
  return Object.freeze({ allowed, reason });
}

function nameKey(value) {
  return String(value).toLowerCase().replace(/[^a-z0-9]+/g, "");
}

/**
 * Resolve the native runtime's display name (qwen_status reports
 * e.g. "Qwen3.5-4B") to a registry id, so the catalog can mark the
 * active row. Matching is on the punctuation-insensitive name: the
 * status name must be a prefix of the entry's display name
 * ("qwen3827b" prefixes "qwen3827bq4km"). Returns null when nothing
 * matches — an unknown active model marks no row, never a wrong one.
 */
export function activeModelIdFor(registry, statusModelName) {
  if (!isPlainObject(registry) || !Array.isArray(registry.models)) {
    throw new Error("Registry is unreadable");
  }
  if (typeof statusModelName !== "string" || !statusModelName.trim()) return null;
  const key = nameKey(statusModelName);
  for (const raw of registry.models) {
    const entry = validateRegistryEntry(raw);
    if (nameKey(entry.name).startsWith(key)) return entry.id;
  }
  return null;
}

/**
 * Build the catalog rows for one platform.
 *
 * `registry` is the parsed registry object; `activeModelId` is the id
 * the native runtime currently has loaded (from qwen_status), or null
 * when nothing is loaded. Rows preserve registry order.
 */
export function catalogView(registry, { platform = "windows", activeModelId = null, statusModelName = null } = {}) {
  if (!isPlainObject(registry) || !Array.isArray(registry.models)) {
    throw new Error("Registry is unreadable");
  }
  // The native status name names the edition; an active phone model
  // is the same evidence when a caller has only that.
  const bundledId = statusModelName
    ? bundledModelIdFor(platform, statusModelName)
    : platform === "android" && [PRODUCT_MODEL_ID, LITE_MODEL_ID].includes(activeModelId)
      ? activeModelId
      : bundledModelIdFor(platform);
  return registry.models.map((raw) => {
    const entry = validateRegistryEntry(raw);
    const isDefault = registry.default === entry.id;
    const isActive = activeModelId !== null && activeModelId === entry.id;
    const scores = scoreSummary(entry.scores);

    let select;
    if (isActive) {
      select = action(false, "already the active model");
    } else if (isPcChoice(entry.id, platform)) {
      select = action(true, entry.id === PRODUCT_MODEL_ID
        ? "bundled with this app"
        : "PC edition, loads from a download or your own GGUF file");
    } else if (!serves(entry, platform, bundledId)) {
      select = action(false, platform === "android"
          && [PRODUCT_MODEL_ID, LITE_MODEL_ID].includes(entry.id)
        ? "not in this edition — standard carries the 4B on Hexagon, Lite the 0.8B on CPU"
        : `belongs to the ${entry.tier} tier, not this platform`);
    } else if (entry.id === bundledId) {
      select = action(true, scores === null
        ? "bundled in this installation — its eval battery has not been logged"
        : `${entry.status} with logged eval scores`);
    } else if (entry.status === "compatible") {
      select = action(false, "compatible only — its eval battery has not been logged");
    } else if (scores === null) {
      select = action(false, "no eval scores logged for this model");
    } else {
      select = action(true, `${entry.status} with logged eval scores`);
    }

    const unload = isActive
      ? action(true, "the active model can be unloaded")
      : action(false, "only the active model can be unloaded");

    const download = typeof entry.download === "string" && entry.download.trim()
      ? action(true, "the registry entry carries a download source")
      : action(false, "no download source in the registry entry — models ship with product updates");

    const promote = isDefault
      ? action(false, "already the registry default")
      : action(false, "promotion to a default stays eval-gated per MODEL_POLICY — never from the app");

    return Object.freeze({
      id: entry.id,
      name: entry.name,
      tier: entry.tier,
      status: entry.status,
      licence: typeof entry.licence === "string" ? entry.licence : "",
      size: typeof entry.size === "string" ? entry.size : "",
      quant: typeof entry.quant === "string" ? entry.quant : "",
      scores,
      isDefault,
      isActive,
      actions: Object.freeze({ select, unload, download, promote }),
    });
  });
}
