/**
 * REMIND-OFFER-1: "I need to water the plants every Sunday" is no order, so her
 * model answers it. But it has a day in it, and a reminder is what most people
 * want next. This reads such a sentence and gives the order behind the button
 * *Remind me* under her answer, or null. Nothing is set until it is pressed.
 */
import { parseReminderCommand } from "./athena-reminders.mjs";
import { parseRoutineCommand } from "./routines.mjs";

const START = /^(?:(?:oh|so|and|also|ugh|well|okay|ok|hey|athena|plus|today|tomorrow)[, ]+)*/i;
const DUTY = /^(?:i|we)(?:'ve| have)? (?:(?:really|also|still|just|definitely|probably|always|only) )*(?:need|have|got|gotta|must|should|ought|am supposed|are supposed)(?: to)? (?:(?:remember|not forget) to )?(.{4,90})$/i, MODAL = /^(?:i|we)(?:'ve| have)? (?:\w+ )*?(?:need to|have to|got to|gotta|must|should|ought to|supposed to) /i;
const DUE = /^(?:my|our|the) (.{2,40}?) (?:is|are|comes?) (?:always )?due (?:again )?(.{3,50})$/i;
// A thought that goes on is for a talk, not for a reminder.
const MORE = /[?;,]|:(?!\d)|\b(?:but|because|if|unless|since|although|though|which|what|why|how|or else|so that|wish|instead)\b/i;
// What nobody wants to be reminded of: what the body does, what fills every day, and the hard days.
const BODY = /\b(?:pee|poop|poo|piss|shit|bathroom|toilet|restroom|throw up|vomit|puke|cough|sneeze|cry|scream|sleep|nap|lie down|sit down|breathe|think|die|kill|hurt|baby|period)\b/i;
const DAILY = /^(?:be|work|go to (?:work|school|bed|sleep)|wake up|get up|commute|drive to work|deal with|live|wait|sit|stand|eat|say goodbye|bury)\b/i, HARD = /\b(?:funeral|memorial|burial|hospice|chemo(?:therapy)?|radiation|surgery|biopsy|dialysis|court|custody|divorce|rehab|abortion|put (?:my|our|the) \w+ (?:down|to sleep))\b/i;

/** The order behind the button, "remind me to water the plants every Sunday", or null. */
export function remindOffer(content, now = new Date()) {
  const said = String(content ?? "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim().replace(/[.!]+$/, ""), text = said.replace(START, "");
  if (text.length < 14 || text.length > 130 || MORE.test(text) || BODY.test(text) || HARD.test(text)) return null;
  const due = DUE.exec(text), duty = due || !MODAL.test(text) ? null : DUTY.exec(text), day = /^(?:.*, )?(today|tomorrow) (?=i |we )/i.exec(said)?.[1];
  if (!due && (!duty || DAILY.test(duty[1]))) return null;
  const order = due ? `remind me ${due[2]} about my ${due[1]}` : `remind me to ${duty[1]}${day ? ` ${day.toLowerCase()}` : ""}`;
  const again = parseRoutineCommand(order, now);
  if (again) return again.action === "add" && again.kind === "say" && [undefined, "ok", "which_day"].includes(again.reason) && again.text ? order : null;
  const once = parseReminderCommand(order, now);
  // "Leave by 4" has a time, and she asks how long before.
  return once?.action === "set" && once.text && (once.due && Date.parse(once.due) > +now || once.reason === "no_time" && /\bby (?:\d|noon|midnight)/i.test(order)) ? order : null;
}
/** "Yes, remind me", said instead of pressing it. */
export const takesOffer = said => /^(?:(?:yes|yeah|yep|sure|ok|okay|please|good idea)[,.! ]+)*(?:(?:can|could|would) you )?(?:please )?remind me(?: (?:of|about) (?:that|it|this))?(?:,? (?:then|please|thanks))*[.!?]*$/i.test(String(said ?? "").trim());
