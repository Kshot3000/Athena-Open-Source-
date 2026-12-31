/**
 * NOT-AGAIN-1: somebody whose dog had died that morning was asked three times in a
 * row if they got to say goodbye, and heard "I'm so sorry, Sam" before each.
 *
 * Her model leans on its own last lines. The engine's setting against repeats
 * was tried on the real 4B (2026-12-31) and made it worse: kept from her usual
 * words she called the owner by the dog's name. So she writes as she does, and
 * in plain talk the app leaves out a question she has just asked and a
 * "sorry" she has just said. Only whole sentences go, never all of an answer,
 * and nothing outside plain talk is touched: a recipe or a list may repeat.
 */
const LITTLE = new Set(("a an the and or but so to of for in on at with about from it its this that these those is are was were be been am do does did have has had can could will would "
  + "i i'm im you you're your he she him her his they them their we me my just now right today really very still all any some there then what how get got getting want like time chance able manage managed properly yet doing feeling going").split(" "));
const flat = text => text.toLowerCase().replace(/[’‘]/g, "'").replace(/[^\p{L}\p{N}' ]+/gu, " ").replace(/\s+/g, " ").trim();
const meant = text => new Set(flat(text).split(" ").filter(word => word && !LITTLE.has(word)).map(word => word.replace(/(?:'s|ing|ed|es|s)$/, "").replace(/^goodbye$|^goodby$/, "goodbye")));
const core = text => flat(text).replace(/\bi am\b/g, "i'm").replace(/\bhow's\b/g, "how is").replace(/ (?:right now|now|today|at the moment|doing|then)$/g, "").replace(/ (?:right now|now|today|at the moment|doing|then)$/g, "");
const SORRY = /^(?:oh,? )?i(?:'m| am) (?:so |very |really |truly |so very )*sorry\b/i;

const sentences = text => text.match(/[^.!?]+(?:[.!?]+["”')]*\s*|$)/g) ?? [];
const asks = sentence => /\?["”')]*\s*$/.test(sentence);

/** Is this sentence one of those she has just said? */
function saidBefore(sentence, before) {
  const words = core(sentence);
  if (!words) return false;
  if (before.some(old => core(old) === words)) return true;
  if (asks(sentence)) {
    const mine = meant(sentence); if (mine.size < 2) return false;
    return before.some(old => {
      if (!asks(old)) return false;
      const other = meant(old), same = [...mine].filter(word => other.has(word)).length;
      return same >= 2 && same / Math.min(mine.size, other.size) >= 0.75;
    });
  }
  return SORRY.test(sentence.trim().replace(/[’]/g, "'")) && words.split(" ").length <= 9 && before.some(old => SORRY.test(old.trim().replace(/[’]/g, "'")));
}

/**
 * Her answer without what she said in her last lines (`before`, her answers in
 * this chat). While she writes (`done` false) a sentence that begins like an
 * earlier one waits until it is whole, so nothing is shown and taken back.
 */
export function notAgain(text, before = [], { done = true } = {}) {
  const whole = String(text ?? "");
  const old = before.slice(-3).filter(line => typeof line === "string" && line.length < 600).flatMap(sentences);
  if (!old.length || whole.length > 600 || /\n\s*(?:[-*•\d#|]|```)/.test(whole)) return whole;
  const parts = sentences(whole), open = !done && parts.length && !/[.!?]["”')]*\s*$/.test(parts.at(-1)) ? parts.pop() : null;
  const kept = parts.filter(part => !saidBefore(part, old));
  // With nothing else to say she says it again: an empty answer is worse.
  if (done && !kept.length) return whole;
  if (open !== null) {
    const begun = flat(open).split(" ").slice(0, 2).join(" ");
    if (!old.some(line => flat(line).startsWith(begun))) kept.push(open);
  }
  const left = kept.join("");
  return left === whole ? whole : done ? left.trim() : left.replace(/^\s+/, "");
}
