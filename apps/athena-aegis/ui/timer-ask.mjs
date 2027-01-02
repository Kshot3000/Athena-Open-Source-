/**
 * TIMER-ASK-1: "start a timer for the pasta" names no time. Her model said
 * that it runs, and no timer did. She asks how long, and "10 minutes" or a
 * bare "10" is the answer.
 */
import { RegExp } from "./kept-pattern.mjs";
import { parseReminderCommand } from "./athena-reminders.mjs";
import { lengthOf } from "./timer-words.mjs";
import { completeRepeat } from "./routines.mjs";
import { bareReminder, completeReminder, reminderQuestion } from "./remind-ask.mjs";

const LEAD = "(?:(?:hey|hi|ok|okay|so)[, ]+)*(?:athena[, ]+)?(?:(?:can|could|would|will) you |please |pls |i need |i want |i'd like )?(?:please )?";
const START = "(?:set|start|create|make|give me|run|put on|open|bring up|pull up)(?: me)?(?: up)?";
const TIMER = new RegExp(`^${LEAD}(?:${START} )?(?:an? |the |my )?(?:([a-z][\\w'-]*(?: [a-z][\\w'-]*){0,2}) )?timer(?: (?:for|on|to) (?:the |my |some |a |an )?([a-z][\\w' -]{1,40}))?(?: please| pls| thanks)?[.!? ]*$`, "i");
const ALARM = new RegExp(`^${LEAD}(?:${START} (?:an? |the |my )?alarm|wake me(?: up)?)(?: (?:for )?(tomorrow(?: morning)?|in the morning|tonight))?(?: please| pls| thanks)?[.!? ]*$`, "i");
// "What is a timer", "stop the timer", "the kitchen timer is broken".
/** "Open the timer" shows the ones that run, if any do. */
export const opensTimer = text => /^\W*(?:(?:hey|ok|okay|athena|please|can you|could you)[, ]+)*(?:open|bring up|pull up)\b/i.test(String(text ?? ""));
const NOT_A_START = /^(?:what|how|why|where|which|is|are|was|does|do|did|stop|cancel|delete|remove|turn|show|end|pause|check|add|my|the)\b/i, NO_NAME = /^(?:set|start|create|make|give|run|new|quick|short|another|visual|egg timer|countdown)$/i;

const EVERYDAY = /^(?:(?:soft|hard)[ -]boiled egg|eggs?|tea|coffee|pasta|rice|pizza|bread|cookies?|cake|steak|chicken|oven|kitchen|cooking|nap|laundry|washer|dryer|workout|exercise|plank|homework|study|focus|reading|break|shower|screen time|toothbrush(?:ing)?|meditation)$/i;
/** { kind: "timer" | "alarm" | "reminder", what } for one that names no time, else null. */
export function leftOpen(text) {
  const reminder = bareReminder(text); if (reminder) return reminder;
  const said = String(text ?? "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim();
  if (!said || said.length > 90 || NOT_A_START.test(said) || /\d/.test(said)) return null;
  const alarm = ALARM.exec(said);
  if (alarm) return { kind: "alarm", what: (alarm[1] ?? "").toLowerCase() };
  const m = TIMER.exec(said);
  // "Egg timer" is an order by itself; "bomb timer" needs its verb.
  if (m?.[1] && !m[2] && EVERYDAY.test(m[1])) return { kind: "timer", what: m[1].replace(/^(?:kitchen|cooking)$/i, "").toLowerCase() };
  // "Timer for" with only a word before it, as in "bomb timer", needs an order.
  if (!m || m[1] && !new RegExp(`^${LEAD}${START} `, "i").test(said)) return null;
  const name = (m[2] ?? (NO_NAME.test(m[1] ?? "") ? "" : m[1]) ?? "").replace(/,? (?:please|pls|thanks)$/i, "").trim();
  if (/^(?:when|if|after|before|until|till|as|how|whatever|me|us|it|that|this)\b/i.test(name)) return { kind: "timer", what: "" };
  return { kind: "timer", what: name };
}
export const openQuestion = open => open.kind === "reminder" ? reminderQuestion(open) : open.kind === "alarm" ? `For what time${open.what ? ` ${open.what}` : ""}?` : `How long should ${open.what ? `the ${open.what} timer` : "it"} run?`;
const DROP = /^(?:(?:ok|oh|ah)[, ]+)?(?:never ?mind|nvm|forget (?:it|about it)|cancel(?: it| that)?|no(?:pe| thanks| thank you)?|skip it|leave it|don't bother)[.! ]*$/i;
/** The whole order once the time is said, "drop" when they changed their mind, null when it is about something else. */
export function completeOpen(open, text, now = new Date()) {
  const said = String(text ?? "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim().replace(/[.!?]+$/, "").replace(/^(?:(?:um|uh|ok|okay|make it|let's say|for|about|like|maybe|say)[, ]+)+/i, "").replace(/(?:,? (?:please|pls|thanks|should do))+$/i, "");
  if (DROP.test(said)) return "drop";
  // Asked for the thing, "set a timer for 5 minutes" is an order of its own.
  if (open.kind === "reminder") return !open.what && (parseReminderCommand(text, now) || leftOpen(text)) ? null : completeReminder(open, text, now);
  if (open.kind === "repeat" && open.ask === "thing") {
    const thing = !(parseReminderCommand(text, now) || leftOpen(text)) && completeReminder({ what: "", when: "" }, text, now)?.replace(/^remind me:? /, "");
    return thing ? `${open.order} ${/^(?:to|about|that|of) /i.test(thing) ? thing : `to ${thing}`}` : null;
  }
  if (open.kind === "repeat") return completeRepeat(open, text);
  if (open.kind === "alarm") {
    const day = open.what && !/tomorrow|morning|tonight|evening|today/i.test(said) ? ` ${open.what}` : "";
    return /^(?:at )?(?:\d{1,2}(?:[:.]\d{2})?(?: ?[ap]\.?m\.?)?|noon|midnight|(?:half past|quarter (?:past|to)) \w+|(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)(?: ?(?:am|pm|o'clock|thirty))?)(?: (?:tomorrow(?: morning)?|in the morning|tonight|today))?$/i.test(said) ? `set an alarm for ${said.replace(/^at /i, "")}${day}` : null;
  }
  const span = lengthOf(said);
  return span && `set a timer for ${span}${open.what ? ` for the ${open.what}` : ""}`;
}
