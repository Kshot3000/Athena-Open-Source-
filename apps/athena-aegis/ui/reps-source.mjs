/**
 * REP-COUNT-1: when somebody wants their exercises counted, and what she says.
 * "How many push-ups should I do" is a question for her model, and "I did 20
 * push-ups" is no wish at all.
 */
import { RegExp } from "./kept-pattern.mjs";
import { moveById } from "./reps-count.mjs";

export const MOST = 500;
const NUMBERS = { five: 5, ten: 10, twelve: 12, fifteen: 15, twenty: 20, "twenty-five": 25, "twenty five": 25, thirty: 30, forty: 40, fifty: 50, sixty: 60, "a hundred": 100, "one hundred": 100, hundred: 100 };
const N = `(?:\\d{1,3}|${Object.keys(NUMBERS).sort((a, b) => b.length - a.length).join("|")})`;
// Every word is a whole one, in the languages of the app.
const WORDS = [
  ["chair", "chair (?:squats?|stands?|raises?|rises?)|sit[- ]to[- ]stands?|stand[- ]?ups? from (?:a|the|my) chair|times i (?:stand|get) up"],
  ["squat", "squats?|air squats?|knee bends?|sentadillas?|kniebeugen?|agachamentos?|accosciate"],
  ["lunge", "lunges?|zancadas?|ausfallschritte?|fentes?|affondi|affondo|afundos?"],
  ["pushup", "(?:knee )?push[- ]?ups?|press[- ]?ups?|flexiones|lagartijas|pompes?|liegestützen?|flessioni|piegamenti|flexões"],
  ["situp", "sit[- ]?ups?|ab(?:dominal)?s|abdominales|abdos?|abdominaux|addominali|abdominais"],
  ["jacks", "(?:jumping )?jacks|star jumps?|jumping jack|hampelmänner|hampelmann|saltos de tijera|polichinelos?|saltelli"],
  ["plank", "planks?|plancha|planche|unterarmstütz|prancha"],
];
const MOVE = WORDS.map(([, words]) => words).join("|"), IDLE = "(?: (?:for me|with me|please|now|out loud|aloud|today|as i do them|while i do them|(?:with|using|through) (?:the|my) camera))*";
const COUNT = "(?:count|keep count of|keep track of|track|tally|time|hold the time for)", MINE = "(?:(?:my|the|some|our|a|these) )?";
const FORMS = [
  `(?:${COUNT}) ${MINE}(?:(?<n>${N}) )?(?<move>${MOVE}|reps?|repetitions?|exercises)${IDLE}`,
  `(?:count|tell me|see|check|watch|test|let'?s see|show me) (?:how many )(?<move>${MOVE}|reps?|repetitions?)(?: (?:i|we) (?:can )?(?:do|manage|did|am doing|make))${IDLE}`,
  `(?:count|see|check) how many (?<move>times i (?:stand|get) up) from (?:a|the|my) chair${IDLE}`,
  `(?:count|time)(?: for)? me (?:while i |as i |when i )?(?:do(?:ing)? )?(?:(?<n>${N}) )?(?<move>${MOVE})${IDLE}`,
  `(?:(?:let'?s|i want to|i wanna|i'?ll|i'd like to|i'm going to|i'm gonna|help me|watch me) )?(?:do|doing) (?<n>${N}) (?<move>${MOVE})(?: (?:with me|together|and count(?: them)?|and you count(?: them)?))+${IDLE}`,
  `(?:let'?s|watch me|i want to|i'm going to|i'm gonna) do (?:(?<n>${N}) |some |my )?(?<move>${MOVE})${IDLE}`,
  `(?:open|show me|start|use) (?:the |your )?(?<move>rep(?:etition)?s?)[- ]?count(?:er|ing)`, `(?<move>rep)[- ]?count(?:er|ing)`,
  // Spanish, French, German, Italian, Portuguese.
  `(?:cuenta|cuéntame|cronometra) (?:mis |mi |la |las )?(?:(?<n>\\d{1,3}) )?(?<move>${MOVE}|repeticiones)(?: por favor)?`,
  `(?:compte|chronomètre)(?:-moi)? (?:mes |ma |les |la )?(?:(?<n>\\d{1,3}) )?(?<move>${MOVE}|répétitions)`,
  `(?:zähle?|stoppe?) (?:mir )?(?:meine |meinen |die |den )?(?:(?<n>\\d{1,3}) )?(?<move>${MOVE}|wiederholungen)(?: (?:mit|für mich))?`,
  `(?:conta|contami|cronometra) (?:le mie |i miei |la mia |il mio |le |i )?(?:(?<n>\\d{1,3}) )?(?<move>${MOVE}|ripetizioni)`,
  `(?:conte|conta|cronometre) (?:as minhas |os meus |a minha |minhas |meus |minha )?(?:(?<n>\\d{1,3}) )?(?<move>${MOVE}|repetições)`,
].map(form => new RegExp(`^${form}$`, "u"));
const EACH = WORDS.map(([id, words]) => [id, new RegExp(`^(?:${words})$`, "u")]);

/** @returns {{ move: string | null, goal: number } | null} */
export function parseRepsRequest(content) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 100 || /\n/.test(raw)) return null;
  const text = raw.toLowerCase().replace(/[‘’]/g, "'").replace(/\s+/g, " ").replace(/^[¡¿]/, "").replace(/[?.!\s]+$/, "").replace(/^(?:(?:hey|hi|ok|okay),? )?(?:athena,? )?(?:(?:can|could|would|will) you )?(?:please )?/, "").replace(/,? (?:please|por favor|bitte|s'il te plaît|per favore)$/u, "");
  if (text === "/reps") return { move: null, goal: 0 };
  const hit = FORMS.map(form => form.exec(text)).find(Boolean); if (!hit) return null;
  const { move, n } = hit.groups, id = EACH.find(([, words]) => words.test(move))?.[0] ?? null, goal = n ? Number(n) || NUMBERS[n] || 0 : 0;
  // "Keep track of my exercises" is for Keep track, "watch me do some exercises" is nothing to count.
  if (!id && /^exercises$/.test(move) && !/^count /.test(text)) return null;
  // "Time my squats" has no meaning here, "count my plank" does.
  return { move: id, goal: Math.min(MOST, goal) };
}
export const COUNTING = "Press Turn on camera, step back until I see all of you, and begin.";
export const repsAnswer = ({ move, goal }) => {
  if (!move) return `I can count for you. Pick an exercise. ${COUNTING}`;
  if (moveById(move).hold) return `I will time your plank. ${COUNTING}`;
  return `${goal ? `I will count to ${goal}.` : "I will count for you."} ${COUNTING}`;
};
