/**
 * AGREEMENT-1: nobody uses Athena before pressing "I agree" once.
 *
 * The window stands over everything on the first start, also for people who had
 * her before there was an agreement, and again after a change (VERSION). What
 * is kept is which text was accepted and when, on this device only. Each
 * grown-up's profile is asked; for a child the grown-up has agreed.
 */
import { deviceStorage } from "./device-storage.mjs";

/** The text that must have been accepted. The words and their window are read only when they are shown. */
export const VERSION = "2027-01-01";
export const AGREEMENT_KEY = "athena.agreement.v1";

/** { version, at } of the text this person accepted last, or null. */
export function accepted(storage = deviceStorage()) {
  try {
    const kept = JSON.parse(storage?.getItem(AGREEMENT_KEY) ?? "null");
    return typeof kept?.version === "string" && Number.isFinite(Date.parse(kept.at)) ? { version: kept.version, at: kept.at } : null;
  } catch { return null; }
}
export const mustAsk = (storage = deviceStorage()) => accepted(storage)?.version !== VERSION;

/** `needed`: this person is asked at all. `done` resolves when nothing waits for an answer any more. */
export function mountAgreement(dialog, { needed = true, storage = deviceStorage() } = {}) {
  let waiting = needed && mustAsk(storage), view = null, settle;
  const done = new Promise(resolve => { settle = resolve; });
  const agreed = () => {
    // Without room to keep it, she asks again next time.
    try { storage?.setItem(AGREEMENT_KEY, JSON.stringify({ version: VERSION, at: new Date().toISOString() })); } catch { /* as above */ }
    waiting = false; settle();
  };
  async function open() { const { createAgreementView } = await import("./agreement-view.mjs"); view ??= createAgreementView(dialog, { waiting: () => waiting, agreed }); view.open(); }
  if (waiting) void open(); else settle();
  return Object.freeze({ open, done, waiting: () => waiting });
}
