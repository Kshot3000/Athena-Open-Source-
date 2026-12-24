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
/** PHONE-2B-1: the brain a phone starts with (phone_variant.rs). */
export const PHONE_MODEL_ID = "qwen3.5-2b";

/**
 * The model this installation bundles (PHONE-LINEUP-1). Android has
 * two editions of one binary — standard Qwen3.5-4B on Hexagon and
 * Lite Qwen3.5-0.8B on CPU — so only the NATIVE status name can say
 * which one this APK carries; without it the standard phone Athena
 * is the default. Windows bundles the 4B. Mirrors phone_variant.rs.
 */
export function bundledModelIdFor(platform, statusModelName = null) {
  if (platform === "android" && typeof statusModelName === "string"
      && nameKey(statusModelName).startsWith(nameKey("Qwen3.5-0.8B"))) {
    return LITE_MODEL_ID;
  }
  return PRODUCT_MODEL_ID;
}

/** Any other GGUF file of the owner's (pc_models.rs OWN_ID). */
export const OWN_MODEL_ID = "own-model";
export const OWN_MODEL_NAME = "Your own model";

/** How the id of a brain from Hugging Face begins (hub.rs). */
const HUB = "hub-";

/** The big brain the PC app recommends for a strong PC. */
export const BIG_MODEL_ID = "glimmer-30b";

/**
 * APP-PC-MODELS-1 (Kyle, 2026-12-08), MODEL-CHOICE-1 (2026-12-23): the
 * brains the owner of a PC can choose, and what someone choosing should
 * know. The 4B ships with the app; the others are a pinned download or the
 * owner's own GGUF (src-tauri pc_models.rs). Per Kyle (2026-12-06,
 * docs/MODEL_POLICY.md) these PC editions need no separate eval battery, so
 * on Windows the "compatible only" gate does not apply to them. Their scores
 * stay null and are never claimed. Android stays on the 4B.
 *
 * `hers`: in the line-up Kyle chose; the others stand apart from it.
 * `split`: built so that a graphics card and ordinary memory share the work.
 * `phone`: what to say about it on a phone.
 */
const MADE = {
  "qwen3.5-4b": { name: "Qwen3.5 4B", maker: "Alibaba", hers: true, note: "Small and quick. She starts with this one.", phone: "The largest one for a phone, and the slowest." },
  "qwen3.5-9b": { name: "Qwen3.5 9B", maker: "Alibaba", note: "A step up from the 4B, for an everyday graphics card." },
  "gemma-4-12b": { name: "Gemma 4 12B", maker: "Google", note: "Google's open model, for a graphics card with 10 GB or more." },
  "gpt-oss-20b": { name: "gpt-oss 20B", maker: "OpenAI", split: true, note: "OpenAI's open model. It always thinks a little before it speaks." },
  [BIG_MODEL_ID]: { name: "Muse Glimmer 1.5 30B", maker: "Meta", hers: true, note: "Her recommended big brain, for a graphics card with 24 GB. It always thinks a little before it speaks. Meta says it is not for anyone under 18." },
  "qwen3.8-27b": { name: "Qwen3.8 27B", maker: "Alibaba", hers: true, note: "Another big brain, for a graphics card with 24 GB." },
  "qwen4-35b-a3b": { name: "Qwen4 35B-A3B", maker: "Alibaba", hers: true, split: true, note: "The largest one, for a PC with 64 GB of memory." },
  [OWN_MODEL_ID]: { name: OWN_MODEL_NAME, maker: "", note: "Nobody has tried this one with Athena, so it may answer oddly or miss her tools." },
  [PHONE_MODEL_ID]: { name: "Qwen3.5 2B", maker: "Alibaba", hers: true, note: "Her everyday brain on a phone. Smaller than the 4B, so she answers sooner." },
  "qwen3.5-0.8b": { name: "Qwen3.5 0.8B", maker: "Alibaba", hers: true, note: "The smallest one, for an older phone or one with little memory. It gets more facts wrong." },
};

/**
 * UNCENSORED-1 (Kyle, 2026-12-24): the best version of each brain with its
 * refusals taken out, by who changed it. Always the owner's own pick: never
 * pointed out, never a default, and not there for a child.
 */
const CHANGED_BY = { "glimmer-30b": "synthetic0x", "qwen3.8-27b": "OrcaRouter", "qwen4-35b-a3b": "SC117", "gemma-4-12b": "OS-Software", "gpt-oss-20b": "p-e-w", "qwen3.5-9b": "hletrd", "qwen3.5-4b": "hletrd", "qwen3.5-2b": "hletrd", "qwen3.5-0.8b": "saidutta69" };
const FREE = "-uncensored";
export const isUncensored = id => String(id).endsWith(FREE);
export const BRAINS = Object.freeze({ ...MADE, ...Object.fromEntries(Object.entries(CHANGED_BY).map(([id, from]) =>
  [id + FREE, { name: `${MADE[id].name} uncensored`, maker: MADE[id].maker, split: MADE[id].split, from, note: "It refuses almost nothing. It knows no more than the original does." }])) });

export const PC_MODEL_IDS = Object.freeze(Object.keys(BRAINS).filter(id => ![LITE_MODEL_ID, PHONE_MODEL_ID].includes(id.replace(FREE, ""))));

/** What people call them, as whole phrases. */
const SAID = Object.entries({
  [BIG_MODEL_ID]: "(?:muse )?glimmer(?: ?1\\.5)?(?: ?30b)?|meta's",
  "gemma-4-12b": "(?:google's )?gemma(?: ?4)?(?: ?12b)?|google's(?: open)?",
  "gpt-oss-20b": "(?:openai's )?gpt[- ]?oss(?:[- ]?20b)?|openai's(?: open)?",
  "qwen3.5-9b": "qwen ?(?:3\\.5)?[- ]?9b|9b",
  "qwen3.5-4b": "qwen ?(?:3\\.5)?[- ]?4b|4b",
  "qwen3.8-27b": "qwen ?3\\.8(?:[- ]?27b)?|(?:qwen )?27b",
  "qwen4-35b-a3b": "qwen ?4(?:[- ]?35b)?(?:[- ]?a3b)?|(?:qwen )?35b",
  [PHONE_MODEL_ID]: "qwen ?(?:3\\.5)?[- ]?2b|2b",
  [LITE_MODEL_ID]: "qwen ?(?:3\\.5)?[- ]?0?\\.8b|0?\\.8b",
  [OWN_MODEL_ID]: "my(?: own)?",
}).map(([id, words]) => [id, new RegExp(`^(?:the )?(?:${words})(?: (?:ai |language )?(?:model|brain)(?: file)?)?$`, "i")]);
/** The brain someone means by "gemma" or "Google's model", or null. */
export function brainNamed(words) {
  const text = String(words ?? "").replace(/[’]/g, "'").trim();
  const plain = text.replace(/ ?\b(?:uncensored|unfiltered|unrestricted|abliterated)\b/i, "").trim();
  const id = /^my(?: own)?$/i.test(plain) ? null : SAID.find(([, form]) => form.test(plain))?.[0] ?? null;
  return plain === text || !id ? id : BRAINS[id + FREE] ? id + FREE : null;
}

const GIB = 1024 ** 3;
/** Beside its file a brain needs room for the conversation, and Windows for itself. */
const TALK_ROOM = 1.5e9, PC_ROOM = 4e9;

/**
 * How a brain of this many bytes sits on this PC (`pc` from readPc in
 * first-run.mjs): "card" in the graphics card's own memory, "near" when most
 * of it does, "shared" between the card and ordinary memory, "slow" on ordinary
 * memory, "big" when it does not fit at all, "" when the PC could not be
 * asked. From file sizes, not from a speed test.
 */
export function fitOf(id, bytes, pc) {
  const video = pc?.card?.dedicated ? pc.card.bytes : 0, memory = pc?.memory ?? 0, need = bytes + TALK_ROOM;
  if (!memory && !video) return "";
  if (video >= need) return "card";
  if (memory && memory + (BRAINS[id]?.split ? video : 0) < need + PC_ROOM) return "big";
  if (BRAINS[id]?.split && video >= need / 3) return "shared";
  return video >= need * .7 ? "near" : "slow";
}

/** The one brain to point out for this PC. */
export function bestBrain(pc) {
  const video = pc?.card?.dedicated ? pc.card.bytes : 0, memory = pc?.memory ?? 0;
  return video >= 22 * GIB ? BIG_MODEL_ID
    : video >= 11 * GIB && memory >= 60 * GIB ? "qwen4-35b-a3b"
    : video >= 7.5 * GIB ? "qwen3.5-9b" : PRODUCT_MODEL_ID;
}

/**
 * The registry with the owner's own file in it, once they picked one, and the
 * brains they added from Hugging Face (HUB-MODELS-1). The shipped list cannot
 * name them; every gate below then treats them like the rest.
 */
export function withOwnModel(registry, pcModels = []) {
  if (!isPlainObject(registry) || !Array.isArray(registry.models)) return registry;
  const models = registry.models.filter(m => m.id !== OWN_MODEL_ID && !m.id.startsWith(HUB)), add = (id, name) => models.push({ id, name, tier: "local", status: "compatible", licence: "", size: "", quant: "", scores: null, roles: null });
  if (pcModels.some(m => m.id === OWN_MODEL_ID && m.source === "owner_file")) add(OWN_MODEL_ID, OWN_MODEL_NAME);
  for (const m of pcModels) if (m.id.startsWith(HUB)) add(m.id, m.model);
  return { ...registry, models };
}

/**
 * MODEL-CHOICE-1 on a phone: `registry` with the brains this phone app can run
 * (pc_model_list). The standard app runs three, the Lite app only its own.
 */
export function withPhoneChoices(registry, models = []) {
  return isPlainObject(registry) ? { ...registry, phone_choices: models.map(m => m.id) } : registry;
}
const isPhoneChoice = (registry, id, platform) => platform === "android" && registry.phone_choices?.length > 1 && registry.phone_choices.includes(id);
/** True when the native side can switch to this entry on this device. */
export const isChoice = (registry, id, platform) => isPcChoice(id, platform) || isPhoneChoice(registry, id, platform);

/** True when the owner may choose this entry on the PC. */
export function isPcChoice(entryId, platform) {
  return platform !== "android" && (PC_MODEL_IDS.includes(entryId) || entryId.startsWith(HUB));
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
  // Two sizes of one added model can differ by their last letter only.
  const same = registry.models.find(m => m?.id?.startsWith?.(HUB) && nameKey(m.name) === key);
  if (same) return validateRegistryEntry(same).id;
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
        : "For a PC, from a download or a model file of your own");
    } else if (isPhoneChoice(registry, entry.id, platform)) {
      select = action(true, "one of the brains this phone app can run");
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
