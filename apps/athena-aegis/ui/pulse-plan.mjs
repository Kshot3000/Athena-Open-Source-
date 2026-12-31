// LAST30-APP-1: whether a topic may be looked up. Apart from the view, so that
// asking costs nothing where the view was never opened.
import { screenInput } from "./aegis-screen.mjs";
import { plainTopic } from "./pulse-rank.mjs";

/** Decide a search before anything leaves the device. */
export function planPulse(topic, { permission, native }) {
  const words = plainTopic(topic);
  if (!words) return { ok: false, reason: "Name a topic to look up." };
  if (words.length > 120) return { ok: false, reason: "Keep the topic under 120 characters." };
  if (screenInput(words).length) return { ok: false, aegis: true, reason: "Aegis blocked this search. The topic was not sent anywhere." };
  if (permission === "deny") return { ok: false, reason: "Web access is set to Deny in Tool permissions, so nothing was searched." };
  if (!native) return { ok: false, reason: "This browser preview cannot search. Open the installed Athena app." };
  return { ok: true, topic: words, ask: permission !== "allow" };
}
