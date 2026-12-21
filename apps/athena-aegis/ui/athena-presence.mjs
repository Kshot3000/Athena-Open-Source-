// ATHENA-ALIVE-2: one presence state from what is REALLY happening —
// pure logic, no DOM, no clock of its own.
//
// Until now each subsystem stamped its own presence hint on its own
// element (voice-in on the composer, speech on the message list,
// busy on the sidebar) and the stage figure followed none of them.
// This module folds the real signals into the single activity the
// stage renders, so her body reacts to the actual event:
//
//   blocked   > an Aegis verdict is up (until the owner dismisses it)
//   speaking  > approved audio is actually playing (speech-stream)
//   listening > the microphone or camera session is open
//   thinking  > a model request is in flight
//   idle      > nothing is running; `attentive` marks the owner
//               composing a message (draft text + focus), so she can
//               turn toward you without claiming to be working.
//
// Never inferred from a timer or a decorative loop
// (docs/ATHENA_GODDESS_PRESENCE_DESIGN.md). Activities are the
// goddess-presence set, so every renderer reads the same words.

import { GODDESS_ACTIVITIES, GODDESS_STATE_LABELS } from "./goddess-presence.mjs";
import { voiceInPresenceActivity } from "./voice-in.mjs";
import { visionLookPresenceActivity } from "./vision-look.mjs";
import { speechStreamPresenceActivity } from "./speech-stream.mjs";

// Highest first. Each subsystem's own presence mapping is reused, so
// this module never re-derives what a voice or camera state means.
export const PRESENCE_PRIORITY = Object.freeze(["blocked", "speaking", "listening", "thinking", "idle"]);

/**
 * @param {object} s
 * @param {boolean} [s.busy]            a model request is in flight
 * @param {string}  [s.speechStream]    speech-stream state (speaking only while audio plays)
 * @param {string}  [s.voiceIn]         voice-in session state
 * @param {string}  [s.visionLook]      vision-look session state
 * @param {boolean} [s.aegisBlocked]    an Aegis verdict is showing
 * @param {boolean} [s.composing]       owner has draft text in a focused composer
 * @returns {{activity:string,label:string,attentive:boolean}}
 */
export function resolvePresence(s = {}) {
  const candidates = [
    s.aegisBlocked ? "blocked" : "idle",
    s.busy ? "thinking" : "idle",
    speechStreamPresenceActivity(s.speechStream ?? "idle"),
    voiceInPresenceActivity(s.voiceIn ?? "off"),
    visionLookPresenceActivity(s.visionLook ?? "off"),
  ];
  const activity = PRESENCE_PRIORITY.find(a => candidates.includes(a)) ?? "idle";
  if (!GODDESS_ACTIVITIES.includes(activity)) throw new Error(`unknown activity ${activity}`);
  const attentive = activity === "idle" && !!s.composing;
  return Object.freeze({ activity, label: GODDESS_STATE_LABELS[activity], attentive });
}

/** True when the presence changed in a way the stage must re-render. */
export function presenceChanged(prev, next) {
  return !prev || prev.activity !== next.activity || prev.attentive !== next.attentive;
}
