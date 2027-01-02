/**
 * PRESS-NEXT-1: the next sentence to a game or an instrument, said instead of
 * pressed. "Give me a hint", "undo that", "a new game", "slower", "play it
 * back", "stop". Every page has a button for it already, and only the finger
 * could reach it: the words went to her small model, which cannot press
 * anything and said that it did. Also the looking things: the night sky, the
 * human body, the globe and her word book.
 *
 * Fixed rules, no model, no DOM. `source` is the page her last answer was
 * about; without it nothing here answers.
 */
import { RegExp } from "./kept-pattern.mjs";
import { parseBodyRequest } from "./body-source.mjs";
import { readWords } from "./crossword-source.mjs";
import { parsePhysicsRequest } from "./physics-source.mjs";
import { parseRepsRequest } from "./reps-source.mjs";
import { targetById } from "./sky-math.mjs";
import { parseTunerRequest } from "./tuner-source.mjs";
import { parseWallcalRequest } from "./wallcal-source.mjs";
import { parseWorldCommand } from "./world-brief.mjs";

const COURTESY = /^(?:(?:hey|hi|ok|okay|so|um|uh|well|now|please|then|cool|wow|great|nice|thanks|athena|and)[,.! ]+)*(?:(?:can|could|would|will) (?:you|we|i) (?:please )?|(?:i want|i'd like|let's) (?:you )?(?:to )?|please )*/i;
const tidy = text => String(text ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim().replace(COURTESY, "").replace(/(?:[,\s]+(?:please|thanks|athena|for me|now|again please))*[.?!\s]*$/i, "").trim();
const OTHER = /^(?:(?:hey|ok|okay|so|now)[, ]+)*(?:(?:and|or|now) (?!then$)|(?:and |now )?(?:what|how) about |(?:let's |go |switch |change (?:it )?)(?:to |see |do ))+/i;
const whole = words => new RegExp(`^(?:${words})$`);

// ---- one press ----
const HINT = "(?:(?:give me |i need |show me |another |one more |a |the )*(?:hint|clue|tip)|help(?: me)?|i'm stuck|i am stuck)", UNDO = "undo(?: (?:that|it|the last (?:one|move|step)|my last move))?|take (?:that|it) back|go back(?: (?:one|a move|a step))?";
const FRESH = kind => `(?:start |begin )(?:over|again|a new one|from scratch)|(?:(?:give me |start |deal |play |get )*(?:a |an )?(?:new|another|different|fresh)(?: (?:one|${kind}))?|next (?:one|${kind})|again|one more|play again|once more)`;
const SLOWER = "(?:make it |play it |a (?:bit|little) |go |much |even |more |that's |it's |way |too )*(?:slower|slow|slow (?:it )?down|slowly|fast(?= down)|too fast)(?: down)?(?: a (?:bit|little))?", FASTER = "(?:make it |play it |a (?:bit|little) |go |much |even |that's |it's |way |too )*(?:faster|quicker|speed (?:it )?up|too slow)(?: up)?(?: a (?:bit|little))?";
/** Page by page: what is said, the button for it, her words, and her words when that button is off. The page's own line, if it says one, goes first. */
const PRESSES = {
  solitaire: [[HINT, "hint", "I marked a move for you."], [UNDO, "undo", "Taken back.", "There is nothing to take back yet."], [FRESH("game|deal"), "fresh", "Here is a new game."], ["finish(?: it)?|play the rest", "finish", "Done.", "There is still something to find first."]],
  guess: [[`${HINT}|(?:give|tell|show) me a letter|a letter`, "hint", "I put a letter in for you.", "You have your letter for this word already."]],
  crossword: [[`${HINT}|(?:give|tell|show) me a letter|a letter`, "letter", "There is a letter for you.", "That letter is there already."], ["(?:show|tell|give) me the (?:word|answer)|what(?:'s| is) the (?:word|answer)|(?:show|give)(?: me)? the answers|i give up(?: on (?:this|that) (?:one|word))?|solve (?:it|this one|that one)", "word", "There is the word.", "That word is there already."],
    ["check (?:it|them|my (?:letters|answers|words)|the letters)|(?:is|are) (?:it|that|they|those|my (?:letters|answers)) (?:right|correct)|did i get (?:it|that) right|any mistakes", "check", "I looked it over.", "There is nothing to check yet."], ["(?:the )?next(?: (?:one|clue|word))?|skip(?: (?:it|this one|that one))?", "next", "On to the next clue."], ["(?:the )?(?:previous|last)(?: (?:one|clue|word))|back(?: one)?", "before", "Back to the clue before."], [FRESH("crossword|puzzle|game"), "fresh", "Here is another crossword."]],
  jigsaw: [[HINT, "hint", "I marked a piece and its place."], ["(?:show|let) me (?:see )?the (?:whole |finished )?picture|what (?:is it|does it look like|should it look like)", "look", "There it is."], ["(?:show me |only |just )*(?:the )?(?:edges?|edge pieces|corners|border)(?: (?:pieces|only|first))*", "rims", "Only the edge pieces now."]],
  songbook: [["(?:play|hear)(?: (?:it|that|this|the song|the tune))?|let me hear (?:it|that)|how does it (?:go|sound)", "play", "Here it is.", "", "Hear it"], ["stop(?: (?:it|playing|the music))?|pause(?: it)?|enough|quiet", "play", "Stopped.", "It isn't playing.", "Stop"], [SLOWER, "slower", "Slower.", "That is as slow as it goes."], [FASTER, "faster", "Faster.", "That is as fast as it goes."],
    ["(?:make it |play it |a (?:bit|little) |much |even |that's |it's |too )*(?:higher|too low|up)(?: (?:in|a) (?:key|pitch|half step|step))?|transpose (?:it )?up", "higher", "One step higher.", "That is as high as it goes."], ["(?:make it |play it |a (?:bit|little) |much |even |that's |it's |too )*(?:lower|too high|down)(?: (?:in|a) (?:key|pitch|half step|step))?|transpose (?:it )?down", "lower", "One step lower.", "That is as low as it goes."],
    ["(?:print|save|download) (?:it|that|this|the (?:sheet|song|music))(?: (?:out|as (?:a )?pdf))?", "save", "I'm saving it as a PDF. Open it to print it."], ["(?:show me |with |add |write |put )*(?:the )?(?:note names|names of the notes|letters)(?: (?:on|in|to it))?", "names", "The names of the notes are under them.", "", "off"], ["(?:show me |with |add )*(?:the )?(?:guitar )?(?:tab|tabs|tablature)(?: for (?:the )?guitar)?", "guitar", "There is the guitar tab.", "", "off"]],
  draw: [[UNDO, "undo", "Taken back.", "There is nothing to take back yet."], ["redo(?: (?:it|that))?|put (?:it|that) back|bring (?:it|that) back", "redo", "It is back.", "There is nothing to bring back."], ["save (?:it|that|this|the (?:board|drawing|picture))(?: as (?:a )?(?:picture|image|photo))?", "save", "I'm saving it as a picture.", "The whiteboard is empty already."], ["(?:start |give me |open )*(?:a )?(?:new|fresh|clean|blank|another) (?:one|board|page)", "fresh", "Here is a new board."], ["what (?:do you see|is it|did i draw|do you think)", "look", "Let me look."], ["zoom in|(?:make it )?(?:bigger|larger|closer)", "in", "Larger."], ["zoom out|(?:make it )?smaller", "out", "Smaller."], ["(?:show me |show )?(?:everything|the whole (?:thing|board)|all of it)", "fit", "Here is all of it."]],
  prompter: [[SLOWER, "slower", "Slower.", "That is as slow as it goes."], [FASTER, "faster", "Faster.", "That is as fast as it goes."], ["(?:make (?:it|the (?:text|letters|words)) |a (?:bit|little) |much )*(?:bigger|larger)(?: (?:text|letters|words|print|font))?", "more", "Larger letters.", "Put your words there first."], ["(?:make (?:it|the (?:text|letters|words)) |a (?:bit|little) |much )*smaller(?: (?:text|letters|words|print|font))?", "less", "Smaller letters.", "Put your words there first."], ["(?:start |begin |go )(?:over|again|back to the (?:top|start|beginning))|(?:back to |from )the (?:top|start|beginning)", "top", "Back at the top."], ["mirror(?: (?:it|the text|the words))?|flip (?:it|the text)", "mirror", "Mirrored."],
    ["(?:start|begin|go|roll|roll it|go ahead|start it|start rolling|i'm ready)", "start", "Here we go.", "Put your words there first."], ["(?:stop|pause|hold on|wait|stop (?:it|rolling))", "play", "Stopped.", "The words aren't rolling.", true], ["(?:go on|continue|resume|keep going)", "play", "On we go.", "Press Start first.", false], ["change (?:it|the (?:words|text))|edit(?: (?:it|the (?:words|text)))?", "edit", "Change what you like, then press Start."]],
  reps: [["(?:stop|done|finish|finished|that's (?:it|all)|i'm (?:done|finished)|stop counting|i give up)(?: (?:it|counting))?", "done", "All right, that was it.", "I'm not counting right now."], ["again|once more|another set|(?:do |one )?(?:another|one more|the next) (?:set|round)|next set|same again", "again", "Ready for the next set.", "Finish this one first."], ["(?:a )?(?:different|another|new) (?:one|exercise)|something else", "other", "Pick another exercise."], ["(?:write|note) (?:it|that) down|(?:save|log|keep) (?:it|that)", "log", "I wrote it down in Keep track.", "There is nothing to write down yet."]],
  sheet: [[UNDO, "undo", "Taken back.", "There is nothing to take back yet."], ["redo(?: (?:it|that))?", "redo", "It is back.", "There is nothing to bring back."], ["(?:save|download|export) (?:it|that|this|the (?:sheet|spreadsheet|table))(?: (?:as|to) (?:an? )?(?:excel|xlsx)(?: file)?)?", "save", "I'm saving it as an Excel file."]],
  graph: [["(?:save|download|export|keep) (?:it|that|this|the (?:graph|chart|picture))(?: as (?:an? )?(?:picture|image|photo|png))?", "save", "I'm saving it as a picture."]],
  wallcal: [["(?:start|begin)(?: the| each)?(?: weeks?)? (?:on|with) (?:a )?monday|(?:the )?weeks? (?:should )?starts? (?:on|with) (?:a )?monday", "monday", "The weeks start on Monday now.", "", true], ["(?:start|begin)(?: the| each)?(?: weeks?)? (?:on|with) (?:a )?sunday|(?:the )?weeks? (?:should )?starts? (?:on|with) (?:a )?sunday", "monday", "The weeks start on Sunday now.", "", false], ["(?:show|add|with|put in|put)(?: me)? (?:the )?holidays(?: (?:in|on it|on))?", "holidays", "The holidays are on it.", "", true], ["(?:hide|remove|without|no|leave out|take out|take off)(?: the)? holidays", "holidays", "The holidays are off it.", "", false],
    ["(?:show|add|with|put in|put)(?: me)? (?:the |my )?(?:birthdays|own days|appointments|days)(?: (?:in|on it|on))?", "known", "Your own days are on it.", "I know no birthdays or days of yours for it yet. Write them on the page.", true], ["(?:hide|remove|without|no|leave out|take out|take off)(?: the| my)? (?:birthdays|own days|appointments|days)", "known", "Your own days are off it.", "", false], ["(?:the )?next(?: (?:one|page|month))?", "on", "The next page.", "That was the last page."], ["(?:the )?(?:previous|last)(?: (?:one|page|month))|(?:go )?back(?: (?:one|a page|a month))?", "back", "The page before.", "This is the first page."],
    ["save (?:it|that|this|the calendar) as (?:a |an )?(?:picture|image|photo|jpe?g)", "image", "I'm saving this page as a picture."], ["(?:print|save|download) (?:it|that|this|the calendar|them)(?: (?:out|as (?:a )?pdf))?", "save", "I'm saving it as a PDF. Open it and print it at full size."], ["(?:add|use|put in) (?:my |some |a )?(?:own )?(?:photos?|pictures?)(?: (?:on it|to it|in it))?", "add", "Choose your photos."]],
};
const TABLE = Object.fromEntries(Object.entries(PRESSES).map(([source, rows]) => [source, rows.map(([words, press, say, off = "", want]) => ({ form: whole(words), press, say, off, want }))]));
/** Which button does what was said. `want` is the state a switch should have, or the word a button must show.
 *  @returns {{press: string, say: string, off: string, want?: boolean|string}|null} */
export function pressNext(content, source) {
  const rows = TABLE[source], text = tidy(content).toLowerCase(); if (!rows || !text || text.length > 60) return null;
  const hit = rows.find(({ form }) => form.test(text)); if (!hit) return null; const { form: _, ...rest } = hit; return rest;
}

// ---- pages that take a whole wish ----
/** @param last {scene, world} on the page  @returns {{open: {scene, world}}|{press, say, off}|null} */
export function physicsNext(content, last) {
  const raw = tidy(content), text = raw.toLowerCase(); if (!last?.scene || !text || text.length > 70) return null;
  if (/^(?:(?:start|begin) (?:over|again)|reset(?: it)?|(?:set|build|stack|put) (?:it|them) (?:back )?up(?: again)?|again|rebuild(?: it)?)$/.test(text)) return { press: "reset", say: "It stands again.", off: "Pick one of the scenes and it starts afresh." };
  if (/^(?:turn (?:back )?time(?: back)?|rewind(?: it)?|undo(?: (?:it|that))?|(?:play|run) it backwards?|go back)$/.test(text)) return { press: "back", say: "Time runs backwards.", off: "Nothing has happened yet that could be turned back." };
  if (/^(?:(?:in |play it in )?slow(?: it)?(?: motion| down)|slower|slow-mo)$/.test(text)) return { press: "slow", say: "Slow motion.", off: "", want: true }; if (/^(?:(?:back to )?normal speed|faster|full speed|speed (?:it )?up)$/.test(text)) return { press: "slow", say: "Normal speed.", off: "", want: false };
  if (/^(?:throw|shoot|roll|launch|hit it with) (?:a|the|another|one more) ball(?: (?:at (?:it|them)|too))?$|^(?:knock|push|tip) (?:it|them|the first one)(?: down| over)?$|^(?:lift|let) (?:it|them) (?:go|up)$|^do it(?: again)?$|^go$/.test(text)) return { press: "act", say: "There it goes.", off: "" };
  if (/^(?:turn|switch|take|remove|drop) (?:off |away )?(?:the )?gravity(?: off| away)?$|^(?:no|zero|without)(?: any)? gravity$/.test(text)) return { open: { scene: last.scene, world: "space" } };
  if (/^(?:turn|switch|put|bring) (?:on |back )?(?:the )?gravity(?: back)?(?: on)?$/.test(text)) return { open: { scene: last.scene, world: "earth" } };
  const place = /^(?:(?:what|how) about |try (?:it )?|do it |show (?:me|it) |put it |(?:and|now) )*(?:on |in |with )?(?:the )?(moon|mars|earth|jupiter|deep space|space)(?:'s gravity)?$/.exec(OTHER.test(content) ? tidy(content.replace(OTHER, "")).toLowerCase() : text)?.[1]; if (place) return { open: { scene: last.scene, world: place.replace("deep ", "") } };
  if (/^drop (?:a|the|another) (?:ball|stone|rock)$/.test(text)) return { open: { scene: "race", world: "earth" } };
  const other = OTHER.test(content) && parsePhysicsRequest(`show me the ${tidy(content.replace(OTHER, "")).replace(/^(?:the|a|some) /i, "")}`); return other ? { open: other } : null;
}
/** "It's a ukulele", "now my bass", "drop D": another tuning for the page. The string itself she finds by ear. */
export function tunerNext(content) {
  const raw = tidy(content), text = raw.toLowerCase(); if (!text || text.length > 50) return null;
  if (/^(?:stop|stop (?:it|listening)|(?:that's|that is) (?:it|all|enough)|(?:i'm |i am )?(?:done|finished)|it's in tune|turn off the mic(?:rophone)?)$/.test(text)) return { listen: false }; if (/^(?:start|listen|start (?:again|listening)|listen (?:again|to me)|go on|continue|once more|again)$/.test(text)) return { listen: true };
  if (/^(?:the |now the |and the )?(?:(?:low|high|top|bottom|thick|thin|next|other|first|second|third|fourth|fifth|sixth|last|[a-g](?: ?(?:flat|sharp))?) ?)+(?:string|one)?$/.test(text) && text.length < 24 && !/^(?:next|first|last|other|a)$/.test(text)) return { string: true };
  const named = text.replace(OTHER, "").replace(/^(?:it's |it is |this is |i have |i've got |make it |use |switch to |for )+/, "").replace(/^(?:(?:a|an|my|the|on|to) )+/, ""), wish = parseTunerRequest(/^(?:drop d|half (?:a )?step down|e flat|standard)$/.test(named) ? `tune my guitar to ${named === "standard" ? "standard tuning" : named === "half a step down" ? "half step down" : named}` : `tune my ${named}`); return wish && !wish.look ? { open: wish } : null;
}
/** @param last {move, goal}  @returns {{open: {move, goal}, sets?: number}|null} */
export function repsNext(content, last) {
  const raw = tidy(content), text = raw.toLowerCase().replace(/^(?:do|count|make it|only|just|up to|to) /, ""); if (!last || !text || text.length > 50) return null;
  const sets = /^(\d|two|three|four|five) sets? of (\d{1,3}|ten|twelve|fifteen|twenty)$/.exec(text), many = sets ? sets[2] : /^(\d{1,3}|ten|twelve|fifteen|twenty)(?: (?:of them|reps|times|this time))?$/.exec(text)?.[1];
  if (many && last.move) { const goal = Number(many) || { ten: 10, twelve: 12, fifteen: 15, twenty: 20 }[many]; return goal > 0 && goal <= 500 ? { open: { move: last.move, goal }, ...(sets && { sets: Number(sets[1]) || { two: 2, three: 3, four: 4, five: 5 }[sets[1]] }) } : null; }
  const other = OTHER.test(content) ? parseRepsRequest(`count my ${tidy(content.replace(OTHER, "")).toLowerCase().replace(/^(?:my|the|some) /, "")}`) : null; return other?.move ? { open: { move: other.move, goal: other.goal || last.goal || 0 } } : null;
}
const MONTHS = "january|february|march|april|may|june|july|august|september|october|november|december";
/** @param last {start, count} of the calendar  @returns a whole wish for the page, or null */
export function wallcalNext(content, last, now = new Date()) {
  const text = tidy(content).toLowerCase(), year = last?.start?.year; if (!year || !text || text.length > 60) return null; let m;
  const ask = when => parseWallcalRequest(`make a wall calendar for ${when}`, { now });
  if (m = new RegExp(`^(?:only |just |for |what about |how about |make it |print |show me |do )*(${MONTHS})(?: only)?(?: (\\d{4}))?$`).exec(text)) return ask(`${m[1]} ${m[2] ?? year}`);
  if (m = /^(?:for |what about |how about |make it |do |the one for )*(20\d\d)$/.exec(text)) return ask(m[1]);
  if (/^(?:for |make it |do )*next year$/.test(text)) return ask(String(year + 1));
  if (/^(?:show me |make it |print |do )*(?:the )?(?:whole|full|entire) year(?: again)?$/.test(text)) return ask(String(year));
  return null;
}
/** Boards of jigsaw pieces: the next larger or smaller number she cuts. */
export function jigsawNext(content, count, sizes) {
  const text = tidy(content).toLowerCase(); if (!text || text.length > 50) return null;
  if (new RegExp(`^(?:${FRESH("picture|puzzle|jigsaw|game")}|(?:change|switch) (?:the )?picture)$`).test(text)) return { unknown: true };
  const step = /^(?:make it |with |i want |give me |even |a (?:bit|little) |much )*(?:(more|bigger|harder|tougher|too easy)|(fewer|less|easier|simpler|too (?:hard|many)))(?: pieces)?$|^(?:it's |that's )?too (?:(easy|few)|(hard|difficult|many))(?: pieces)?$/.exec(text), exact = /^(?:make it |with |give me |i want |try |do )*(\d{2,3}) pieces$/.exec(text);
  if (exact) return { unknown: true, count: Number(exact[1]) }; if (!step) return null; const at = Math.max(0, sizes.indexOf(count)); return { unknown: true, count: sizes[Math.max(0, Math.min(sizes.length - 1, at + (step[1] ?? step[3] ? 1 : -1)))] };
}
/** CROSS-OWN-1: "one about space", "print it", and with one of their own on the page "add poodle", "take out cat", "another one". Undefined when it is nothing of that. */
function ownCrosswordNext(content, kind, about) {
  const raw = tidy(content), text = raw.toLowerCase(); if (!text || raw.length > 300) return undefined;
  if (/^print (?:it|that|this|(?:the|this|my) (?:crossword|puzzle))(?: out)?$/.test(text)) return { print: true };
  const topic = /^(?:(?:now |and |then )?(?:make|do|give me|write|try|let's do|what about|how about)? ?(?:it|(?:a |an |another |a new |the next )?(?:one|crossword|puzzle))|(?:change|switch) (?:it|the (?:subject|topic|theme)) to|(?:make|do) (?:it|one) on) ?(?:about |on |with )?(.{2,60})$/i.exec(raw), named = topic && /\b(?:about|on|subject|topic|theme)\b/i.test(raw.slice(0, raw.length - topic[1].length)) ? topic[1].trim() : "";
  if (named && !/^(?:it|this|that|paper|the (?:phone|pc|computer|screen|tablet))$/i.test(named)) return /^(?:my|our)\b/i.test(named) ? { own: true } : { topic: named };
  if (/^(?:(?:use|with|from|i want to use) )?(?:my|our) own words$/.test(text)) return { own: true };
  if (kind !== "own") return undefined;
  if (/^(?:change|edit|show(?: me)?|see|fix|let me (?:see|change|edit)) (?:the |my |all the )?(?:words|clues|words and (?:the )?clues|list)$/.test(text)) return { own: true };
  if (new RegExp(`^(?:${FRESH("crossword|puzzle|game")})$`).test(text)) return about ? { topic: about } : { again: true };
  const put = /^(?:add|put in|include)(?: the)?(?: words?)? (.+?)(?: (?:to|in|into) (?:it|the (?:crossword|puzzle|list)|there))?$/i.exec(raw), out = /^(?:take out|remove|leave out|drop|delete)(?: the)?(?: words?)? (.+?)(?: (?:from|out of) (?:it|the (?:crossword|puzzle|list)))?$/i.exec(raw), words = readWords((put ?? out)?.[1] ?? "").words;
  if (words.length && words.every(({ said }) => said.split(" ").length < 3) && !/^(?:it|that|this|all|everything|a|an|the)\b/i.test((put ?? out)[1])) return put ? { add: words } : { drop: words };
  // Harder and larger are kinds of the app's own crosswords.
  return /^(?:make it |much |even |too )*(?:bigger|larger|smaller|harder|easier)$/.test(text) ? about ? { topic: about, size: /^(?:.* )?(?:bigger|larger|harder)$/.test(text) ? "large" : "small" } : { own: true } : undefined;
}
/** "Make it easier", "a small one", and another one while today's is on the page, which has no button for that. */
export function crosswordNext(content, kind, about = "") {
  const own = ownCrosswordNext(content, kind, about); if (own !== undefined) return own;
  const text = tidy(content).toLowerCase(), sizes = ["small", "medium", "large"]; if (!text || text.length > 50) return null;
  const step = /^(?:make it |give me |do |try |a |an |something |one |much |even |(?:bit|little) |that's |it's )*(?:(harder|bigger|larger|too (?:easy|small))|(easier|smaller|simpler|shorter|too (?:hard|big|difficult)))(?: (?:one|crossword|puzzle))?$/.exec(text), named = /^(?:make it |give me |do |try |a |the |now )*(small|medium|large|big|today's)(?: (?:one|crossword|puzzle))?$/.exec(text)?.[1];
  if (named) return { kind: { big: "large", "today's": "today" }[named] ?? named }; if (step) return { kind: sizes[Math.max(0, Math.min(2, (kind === "today" ? 1 : sizes.indexOf(kind)) + (step[1] ? 1 : -1)))] };
  return kind === "today" && new RegExp(`^(?:${FRESH("crossword|puzzle|game")})$`).test(text) ? { kind: "medium" } : null;
}
/** "Is it crane", "try crane", and giving up. @returns {{word}|{give: true}|{kind}|null} */
export function guessNext(content, letters) {
  const text = tidy(content).toLowerCase(); if (/^(?:i give up|(?:tell|show) me(?: the (?:word|answer))?|what(?:'s| is| was) (?:it|the (?:word|answer)))$/.test(text)) return { give: true };
  const step = /^(?:make it |give me |a |an |something |one )*(harder|longer|easier|shorter|simpler)(?: (?:one|word))?$/.exec(text); if (step) return { kind: String(Math.max(4, Math.min(6, letters + (/^(?:harder|longer)$/.test(step[1]) ? 1 : -1)))) };
  if (new RegExp(`^(?:${FRESH("word|game|round")}|(?:skip|change) (?:it|this one|the word))$`).test(text)) return { skip: true };
  const said = /^(?:is it |my (?:first |next )?(?:guess|word) is |i(?:'ll| will)? (?:guess|say|try) |try |guess |how about |what about )["“]?([a-z]+)["”]?$/.exec(text)?.[1] ?? (/^[a-z]+$/.test(text) && text.length === letters && !/^(?:hello|thanks|great|again|sorry|close|pause|start|right|music|today|never|maybe|okay|sure|help|stop|back|next|cool|nice|quit|exit|done|undo|thank)$/.test(text) ? text : ""); return said && said.length === letters ? { word: said } : null;
}

// ---- things that are looked at ----
/** "Draw a circle", "add a square", "clear it", while she has the whiteboard out. */
export function boardNext(content) {
  const raw = tidy(content); if (!raw || raw.length > 120) return null;
  if (/^(?:clear|wipe|erase|empty) (?:it|that|everything|all(?: of it)?|the (?:board|whole thing))$/i.test(raw)) return { action: "clear", about: "" };
  const about = /^(?:now )?(?:draw|sketch|doodle|add|put)(?: (?:me|in|on it))?(?: also)? ((?:an?|the|some|another|two|three|my) [\p{L}\d][\p{L}\d' -]{1,80})$/iu.exec(raw)?.[1];
  return about && !/\b(?:list|calendar|reminder|timer|alarm|note|event|appointment|meeting|card|graph|chart|chat|email|tree|bill|habit)s?\b(?!.*\bboard\b)/i.test(about.replace(/\btrees?\b/i, "")) ? { action: "sketch", about: about.replace(/ (?:on|to|onto) (?:it|the (?:white)?board)$/i, "") } : null;
}
/** @param last the request the sky answered  @returns the whole question, or null */
export function skyNext(content, last) {
  const text = tidy(content).toLowerCase(), target = last?.target && targetById(last.target); if (!last || last.ask === "station" || !text || text.length > 60) return null;
  if (/^(?:what(?:'s| is)|which(?: one)? is) the brightest(?: (?:one|star|thing|of them))?$/.test(text)) return "what is the brightest star in the sky tonight"; if (!target) return null;
  const name = target.kind === "moon" ? "the moon" : target.kind === "sun" ? "" : `${target.kind === "constellation" ? "the constellation " : ""}${target.name}`; if (!name) return null; const IT = "(?:it|that|she|he|this|that one)";
  const time = new RegExp(`^(?:when|what time|at what time|how long) (?:does|will|is|until) ${IT} (?:(rise|come up|be up|get up)|(?:go(?:ing)? down|set|disappear|gone|sets))$|^(?:until when|how long)(?: (?:is|can i see|will i see) ${IT})?(?: up)?$`).exec(text); if (time) return `when does ${name} ${time[1] ? "rise" : "set"}`;
  if (new RegExp(`^(?:when|what time|what's the best time)(?: (?:can|should) i (?:see|look(?: at| for)?)| to (?:see|look(?: at| for)?)) ${IT}(?: best)?$`).test(text)) return `when can i see ${name}`;
  return new RegExp(`^where (?:do|should|can) i (?:look|find ${IT}|see ${IT})(?: for ${IT})?$|^(?:where|which (?:way|direction)) (?:is ${IT}|exactly)(?: exactly)?$|^(?:which|what) (?:way|direction)(?: do i look)?$|^(?:can i see ${IT}|is ${IT} up)$`).test(text) ? `where is ${name} in the sky` : null;
}
/** @param last what the body showed  @param stops STOPS of body-source.mjs  @returns {{answer}|{open}|null} */
export function bodyNext(content, last, stops) {
  const raw = tidy(content), text = raw.toLowerCase(); if (!last || !text || text.length > 70) return null; const part = last.stop && stops.find(({ id }) => id === last.stop);
  if (OTHER.test(content) || /^(?:show me|where (?:is|are)) (?:the|my) /.test(text)) { const name = tidy(content.replace(OTHER, "")).replace(/^(?:show me |where (?:is|are) )?(?:the |my |a )?/i, ""), open = parseBodyRequest(`show me the ${name}`) ?? parseBodyRequest(`show me the human ${name}`), sure = open && (open.stop || open.look || !parseBodyRequest(`show me the human ${name}`)?.name || parseBodyRequest(`show me the ${name}`)); if (sure) return { open }; }
  if (part && /^(?:what (?:does|do) (?:it|they|that|those) do|what(?:'s| is| are) (?:it|they|that|those)(?: for)?|how (?:does|do) (?:it|they|that) work|what (?:is|are) (?:it|they) (?:good )?for|tell me (?:more )?about (?:it|them|that)|why do (?:we|i) (?:have|need) (?:it|them|one|that))$/.test(text)) return { answer: `${part.name}: ${part.about}` };
  if (/^(?:take|pull) (?:it|the body) apart$/.test(text)) return { open: { look: "whole", apart: true } }; return /^(?:show me |back to )*the whole (?:body|thing)$/.test(text) ? { open: { look: "whole" } } : null;
}
const TO = /^(?:(?:fly|take) (?:me )?to|show me|go to|fly over|brief me on) (.{2,40})$/i;
/** @param last the command World carried out  @returns {{ask}|{command}|null} `ask` is a whole question for the rest of the app */
export function worldNext(content, last) {
  const raw = tidy(content), text = raw.toLowerCase(), place = last?.place ?? TO.exec(last?.text ?? "")?.[1]; if (!last || !text || text.length > 70) return null;
  if (OTHER.test(content)) { const name = content.trim().replace(OTHER, "").replace(/[.?!\s]+$/, "").replace(/^(?:to|in) /, ""); if (/^\p{Lu}[\p{L} .,'-]{1,40}$/u.test(name) && place) return { command: `fly me to ${name}`, place: name }; }
  if (place) {
    if (/^(?:what(?:'s| is) the weather(?: like)?|how(?:'s| is) the weather|is it (?:raining|cold|hot|warm|sunny|snowing))(?: (?:there|in that city|over there|like there|right now))*$/.test(text)) return { ask: `what's the weather in ${place}` };
    if (/^what(?:'s| is)? (?:the )?time(?: is it)?(?: (?:there|over there|right now))*$/.test(text)) return { ask: `what time is it in ${place}` };
    if (/^how far(?: away)? is (?:it|that|that from here|it from here)$/.test(text)) return { ask: `how far is ${place}` };
    if (/^(?:what(?:'s| is) (?:going on|happening|the news|new)|any news)(?: (?:there|over there))?$/.test(text)) return { command: `brief me on ${place}`, place };
  }
  const plan = /^(?:closer|zoom|go closer|back|farther|further|stop|home|show (?:me )?(?:the )?(?:satellite|map|clouds|night|whole)|spin|go live|live|satellite)/.test(text) && parseWorldCommand(raw); return plan && plan.action !== "find" && plan.action !== "ask" ? { command: raw, place } : null;
}
/** @returns {{do: "look"|"pause"|"resume"|"often"|"begin"}|{every}|null} for the page she watches */
export function watchNext(content) {
  const text = tidy(content).toLowerCase(); if (!text || text.length > 70) return null;
  if (/^(?:(?:check|look at) (?:it|the page)(?: right)?(?: again)?|look (?:again|right now|now)|check(?: again)?|anything new|(?:is there )?anything new(?: there)?|did (?:it|anything|the page) change|has (?:it|anything|the page) changed)$/.test(text)) return { do: "look" };
  if (/^(?:stop(?: (?:it|that|watching(?: (?:it|that|the page))?))?|pause(?: it)?|don't watch (?:it|that)(?: any ?more)?)$/.test(text)) return { do: "pause" }; if (/^(?:(?:go on|continue|keep|resume|start) watching(?: (?:it|again))*|resume(?: it)?)$/.test(text)) return { do: "resume" };
  if (/^(?:how often (?:do you|will you|are you going to) (?:check|look)(?: (?:at )?(?:it|the page))?|how often)$/.test(text)) return { do: "often" }; if (/^(?:yes|watch it|start|do it|go ahead|yes,? watch it)$/.test(text)) return { do: "begin" };
  const every = /^(?:check|look|make it|watch|do)?(?: (?:it|at it))? ?(?:(hourly|every hour|once an hour)|(every (?:6|six) hours)|(daily|every day|once a day))$/.exec(text); return every ? { every: every[1] ? "hour" : every[2] ? "six" : "day" } : null;
}
