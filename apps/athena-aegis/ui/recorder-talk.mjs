/**
 * RECORDING-TALK-1: voice recordings the way people talk about them. "What did
 * I say in my last recording", "find the one about the dentist", "call it Piano
 * lesson", "delete it". Her model cannot see the recordings, so it could only
 * make something up. Everything here is read from this device by fixed rules;
 * only a question about what was said goes on to her model, with the words of
 * that recording beside it. No DOM, no microphone.
 */
import { RegExp } from "./kept-pattern.mjs";
import { dayOf } from "./date-sums.mjs";
import { inWords, stems } from "./list-words.mjs";
import { spanOf } from "./past-asks.mjs";
import { LIMITS, clock, lengthOf, titleOf, wordsOf } from "./recorder-source.mjs";
import { SPAN, spanMs } from "./reminder-times.mjs";

const squeeze = text => String(text ?? "").replace(/\s+/g, " ").trim();
const whole = source => new RegExp(`^(?:${source})$`, "i");
const LEAD = /^(?:(?:hey|hi|ok|okay|oh|so|and|now|then|well|um+|uh+|please|athena)[,.! ]+)*(?:(?:(?:can|could|would|will) (?:you|i|we)|(?:i|we)(?:'d like| would like| want| need)(?: you)? to|help me(?: to)?|let me|please|just) )*(?:(?:tell|remind) me (?=what|when|how|which|where|who|if))?/i;
const TAIL = /(?:,? (?:please|for me|thanks|thank you|athena))*[.?!\s]*$/i;

const KIND = "(?:voice|audio|sound|spoken) ?(?:note|memo|recording|clip)", ONE = `(?:${KIND}|recording)`, MANY = `(?:${KIND}s|recordings)`;
const NEW = "(?:last|latest|newest|most recent)", MADE = "(?: (?:that )?i(?:'ve)? (?:just )?(?:made|did|took|recorded|left))?", TALKED = "(?:where|in which|when) i (?:(?:was )?(?:talk(?:ed|ing)?|sp(?:eak|oke)|speaking)(?: about| of)?|sa(?:y|id)|mention(?:ed)?)|(?:that|which) (?:mentions|talks about|says|has)|mentioning";
const NEWEST = whole(`(?:my|the|that) (?:very )?${NEW} ${ONE}${MADE}|my ${ONE}|what i (?:just )?recorded(?: just now)?`), LAST_ONE = whole(`(?:the|my) ${NEW}(?: one)?`);
const IT = whole(`it|that|this|(?:that|this|the same)(?: one| ${ONE})`), THE = whole(`the ${ONE}`);
const ENDS = whole(`(?:my|the) (?:very )?(first|oldest|earliest|longest|shortest) (?:${ONE}|(one))${MADE}`);
const BEFORE = whole(`(?:my|the) (?:second|next)[ -](?:to[ -])?last (?:${ONE}|one)|(?:my|the) (?:${ONE}|one) before(?: (?:that|it|this)(?: one)?| the last(?: one)?)?|(?:my|the) previous (?:${ONE}|one)`), AFTER = whole(`the (?:next (?:${ONE}|one)|(?:${ONE}|one) after(?: (?:that|it|this))?)`);
const NTH = whole("(?:the )?(?:number )?(first|second|third|fourth|fifth|sixth|seventh|eighth|last|[1-8])(?: one)?"), ORDER = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth"];
const CALLED = whole(`(?:(?:my|the|that) )?(?:(${ONE})|one) (?:called|named|titled|with the name) (.+)`);
const ABOUT = whole(`(?:(?:my|the|that) )?(?:${NEW} )?(?:(?<strong>${KIND})|recording|(?<one>one)) (?:(?<how>(?:that(?:'s| is| was) |which is )?about|regarding|${TALKED})|of|on|with|for|to) (?<words>.+)`);
const FROM = whole(`(?:(?:my|the|that) )?(?:(?<end>first|last) )?(?:${ONE}|(?<one>one))(?: (?:that )?i (?:made|did|took|recorded|left))? (?:(?:from|on|of) )?(?<day>.+)`), DAYS = whole(`(.+?)'s ${ONE}`);
const TITLED = whole(`(?:my|the) (.{2,60}?) (?:(${KIND})|recording)`);

// ---- days ----
const NUMBERS = { a: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
/** "Yesterday", "last week", "on Monday" as { from, to, name }, or null. */
function spanFor(said, now) {
  const text = said.toLowerCase().replace(/^(?:from|on|in|during) /, "").replace(/^last (?=\w+day$)/, ""), known = spanOf(text === "this afternoon" || text === "tonight" || text === "this evening" ? "today" : text, now);
  if (known.name) return /^(?:earlier )?today|^this (?:morning|afternoon|evening|week)|^tonight|^yesterday(?: (?:morning|afternoon|evening|night))?$|^last (?:night|week)$/.test(text) ? { ...known, name: known.name.toLowerCase() } : null;
  const back = /^(\d{1,3}|a|two|three|four|five|six) (day|week)s? ago$/.exec(text), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const month = /^(this|last) month$/.exec(text); if (month) { const first = back => +new Date(now.getFullYear(), now.getMonth() - back, 1); return month[1] === "this" ? { from: first(0), to: first(-1), name: text } : { from: first(1), to: first(0), name: text }; }
  const day = back ? new Date(today.getFullYear(), today.getMonth(), today.getDate() - (Number(back[1]) || NUMBERS[back[1]]) * (back[2] === "week" ? 7 : 1)) : /[a-z]{3}/.test(text) && text.length < 40 ? dayOf(text, now, true) : null; if (!day || +day > +now) return null;
  return { from: +day, to: +new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1), name: `on ${new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric" }).format(day)}` };
}

// ---- which recording ----
const holds = (text, wanted) => { const own = stems(text); return wanted.length > 0 && wanted.every(word => own.includes(word)); };
/** By name first, then by how it begins. */
function named(said, all) {
  const plain = squeeze(said).replace(/^["“”']+|["“”']+$/g, "").toLowerCase(), wanted = stems(plain), same = all.filter(one => titleOf(one).toLowerCase() === plain); if (same.length) return same;
  const byName = all.filter(one => holds(one.name, wanted)); return byName.length ? byName : all.filter(one => holds(one.first, wanted));
}
const ids = list => list.map(({ id }) => id);
/**
 * The recordings some words mean: { ids }, or { ids: [], words | name | day } when they have to be
 * looked for or were not found. Null when the words may well be about something else.
 */
function which(said, all, lately, now) {
  const text = squeeze(said).replace(/ (?:again|now|out loud|aloud)$/i, ""), at = lately ? all.findIndex(({ id }) => id === lately.id) : -1, one = nr => ({ ids: all[nr] ? [all[nr].id] : [], ...(!all[nr] && all.length ? { none: true } : {}) }); let hit;
  if (IT.test(text)) return at >= 0 ? one(at) : null;
  if (lately?.among && (hit = NTH.exec(text))) { const nr = /^last$/i.test(hit[1]) ? lately.among.length - 1 : Number(hit[1]) ? hit[1] - 1 : ORDER.indexOf(hit[1].toLowerCase()), id = lately.among[nr]; return id && all.some(each => each.id === id) ? { ids: [id] } : null; }
  if (THE.test(text)) return one(Math.max(0, at)); if (NEWEST.test(text) || lately && LAST_ONE.test(text)) return one(0);
  if ((hit = ENDS.exec(text)) && (!hit[2] || lately)) { const long = /long|short/i.test(hit[1]) ? [...all].sort((a, b) => heard(b) - heard(a)) : null; return long ? { ids: long.length ? [long.at(/long/i.test(hit[1]) ? 0 : -1).id] : [] } : one(all.length - 1); }
  if (BEFORE.test(text)) return lately || !/before that|before it|before this|previous|before$/i.test(text) ? one(Math.max(0, at) + 1) : null;
  if (AFTER.test(text)) return at > 0 ? one(at - 1) : at === 0 ? { ids: [], none: true } : null;
  if (hit = CALLED.exec(text)) { const found = named(hit[2], all); return found.length ? { ids: ids(found) } : hit[1] ? { ids: [], name: hit[2] } : null; }
  if (hit = FROM.exec(text) ?? DAYS.exec(text)) {
    const { end, one: loose, day } = hit.groups ?? { day: hit[1] }, span = spanFor(day, now), found = span ? all.filter(each => each.at >= span.from && each.at < span.to) : [];
    if (span && (!loose || lately || found.length)) return found.length ? { ids: ids(/last/i.test(end) ? found.slice(0, 1) : /first/i.test(end) ? found.slice(-1) : found) } : { ids: [], day: span.name };
  }
  if (hit = ABOUT.exec(text)) { const { strong, one: loose, how, words } = hit.groups, found = named(words, all); return found.length ? { ids: ids(found), ...(how && { words }) } : (strong || how) && (!loose || lately) ? { ids: [], words } : null; }
  if (hit = TITLED.exec(text)) { const found = named(hit[1], all); return found.length ? { ids: ids(found) } : hit[2] ? { ids: [], words: hit[1] } : null; }
  // A name alone counts only right after she spoke of recordings, or in quotes.
  if (lately || /^["“].+["”]$/.test(text)) { const plain = text.replace(/^["“]|["”]$/g, "").toLowerCase(), found = all.filter(each => titleOf(each) && titleOf(each).toLowerCase().replace(/…$/, "") === plain); if (found.length) return { ids: ids(found) }; }
  return null;
}
const heard = one => lengthOf(one.cuts, 0, one.seconds);

// ---- the sentences ----
const REF = "(.{2,120}?)", WORDS = "(?:words|text|transcript(?:ion)?)";
const PLAY = whole(`(?:play|listen to|hear|replay|start)(?: back)?(?: me)? ${REF}(?: back)?(?: to me)?|play ${REF} back`), OPEN = whole(`(?:open|show|go to|pull up|bring up|see|look at)(?: up)?(?: me)? ${REF}`);
const READ = [`(?:read|transcribe|write (?:down|out|up)|type (?:up|out))(?: me| out| back| aloud)*(?: what (?:i said|is said|was said|'s said) (?:in|on))? ${REF}(?: (?:to me|out loud|out|aloud|back|down|up))*`, `(?:show|give|get|read)(?: me)? (?:the |a )?${WORDS} (?:of|from|for|in) ${REF}`, `(?:turn|convert|change|make|put|get) ${REF} (?:in)?to (?:a |plain )?(?:text|words|writing|written text|transcript)`, `what(?:'s| is| was| does it say| (?:did|do|have) i (?:say|said|talk about|record|mention|leave)| i (?:said|recorded))(?: said)? (?:in|on|during) ${REF}`, `what does ${REF} say`, `(?:the )?${WORDS} (?:of|from) ${REF}`].map(whole);
const LONG = [`how (?:long|short|many (?:minutes|seconds)) (?:is|was|are in|does) ${REF}(?: last)?`, `when (?:did i (?:make|record|do|take)|was|is) ${REF}(?: (?:made|recorded|from|taken))?`, `what(?:'s| is) ${REF} called`].map(whole);
const RENAME = [whole(`(?:rename|retitle|change the name of) ${REF} (?:to|as|into) (.+)`), whole(`(?:call|name|title) (it|that(?: one| ${ONE})?|this(?: one| ${ONE})?|(?:my|the)(?: very)?(?: ${NEW})? ${ONE}) (?!called|named|a day|quits)(.+)`), whole(`give ${REF} the name (.+)`)];
const DELETE = whole(`(?:delete|remove|erase|get rid of|throw (?:away|out)|trash|bin) ${REF}`), EVERY = whole(`all(?: of)? (?:my |the )?${MANY}|all of them|every ${ONE}|my ${MANY}|them all|everything i(?:'ve)? recorded`);
const SOUND = "(?: (?:as|to|into|in) (?:an? |the )?(?:(?:sound |audio )?file|mp3|wav|m4a|sound|audio)(?: file)?)?", SAVE = whole(`(?:save|export|download|keep) (?:(the )?(${WORDS}|sound|audio) (?:of|from) )?${REF}(?: (?:as|to|into|in) (?:an? |the |my )?((?:text|txt|word|sound|audio|mp3|wav|m4a)(?: (?:file|document))?|file|downloads?(?: folder)?|computer|pc|phone|device))?`);
const SEND = whole(`(?:e-?mail|send|share|text|message|forward)(?: me)? ${REF}(?: (?:to|with) (.{2,50}))?(?: (?:by|via|over|in an) (?:e-?mail|whatsapp|text|message))?`), CUT = whole(`(?:trim|cut|shorten|crop|edit)(?: (?:the (?:start|beginning|end|middle)|a (?:part|piece|bit)|something|parts?) (?:of|off|from|out of))? ${REF}(?: shorter| down)?`);
const HOW_MANY = whole(`how many ${MANY} (?:do i have|have i (?:made|got|recorded)|did i (?:make|do|record)|are there|i have)(?: (?:here|now|so far|in total|saved|on (?:here|this (?:phone|pc|computer|device))))*(?: (.{4,30}))?`), DO_I = whole(`(?:do i have|have i got|are there) any (?:saved )?${MANY}(?: (.{4,30}))?`);
const LIST = [whole(`(?:what|which) ${MANY} (?:do i have|have i (?:made|got)|did i (?:make|do)|are there)(?: (.{4,30}))?`), whole(`(?:list|name|read)(?: me)?(?: all)?(?: of)? (?:my|the) ${MANY}(?: (?:from |on )?(.{4,30}))?`), whole(`(?:show|play|open)(?: me)? (?:my|the) ${MANY} (?:from|on) (.{4,30})`), whole(`what (?:did|have) i record(?:ed)? (.{4,30})`)];
const ANY_OF = `(?:(?:any|one|all)(?: of)? )?(?:my|the|these|those) (?:voice )?${MANY}`;
const FIND = [
  [whole(`(?:which|what)(?: of my)? (?:${ONE}|${MANY}|one) (?:mentions?|talks? about|(?:is|was|are) (?:it )?about|says?|has|have|contains?) (.+)`), 1], [whole(`(?:in )?(?:which|what) (?:${ONE}|one) (?:did|do|have) i (?:say|said|mention(?:ed)?|(?:talk(?:ed)?|speak|spoken|speak)(?: about)?) (.+?)(?: in)?`), 1],
  [whole(`(?:search|look (?:in|through)|check|go through) ${ANY_OF} (?:for|and find) (.+)`), 1], [whole(`(?:find|search(?: for)?|look for) (.+) in ${ANY_OF}`), 1],
  [whole(`(?:did|have|where did|when did) i (?:ever )?(?:say|said|mention(?:ed)?|talk(?:ed)? about|record(?:ed)?) (?:anything |something )?(?:about )?(.+) (?:in|on) ${ANY_OF}`), 1], [whole(`what did i say about (.+) in ${ANY_OF}`), 1],
];
const SEEK = whole(`(?:find|search for|look for|where(?:'s| is)|get|which(?: one)? is|do i have|is there)(?: me)? ${REF}`);
/** A question about what is said in one. It goes on to her model with its words. */
const ASKED = /^(?:what|who|when|where|why|how|which|did|do|does|was|were|is|are|have|has|summari[sz]e|sum up|list|give|pull|make|write|get|find|translate|turn|explain)\b/i, INSIDE = /\b(?:in|from|of|on|during|out of) ((?:my|the|that|this) .{4,120}|that|this|it)$/i, GIST = [whole(`(?:summari[sz]e|sum up|translate) ${REF}(?: up)?(?: (?:in|into|to|for|as) .+)?`), whole(`what(?:'s| is| was) ${REF} (?:about|all about)`)];

const VOICE = "(?:(?:a |an |my |the |some |this )*(?:(?:quick|short|new) )?(?:(?:voice|audio|sound|spoken) ?(?:notes?|memos?|recordings?|clips?)|voice|recording|audio|sound)|me|myself)";
const CALL_IT = "(?:,? (?:called|named|titled) (?<name>.{1,80}?))?", TIMED = [whole(`(?:start |begin )?(?:record|recording|make|take|do)(?: ${VOICE})?${CALL_IT} for (?:about |up to )?(?<span>${SPAN})`), whole(`(?:start |begin )?(?:record|make|take|do)(?: me)? (?:a |an )?(?<span>${SPAN}|\\d{1,3}[- ](?:second|minute|hour)|(?:one|two|three|five|ten|fifteen|twenty|thirty)[- ](?:second|minute|hour))(?: long)? (?:of )?${VOICE}${CALL_IT}`)];
const ENDING = whole("(?:stop|finish|end|quit)(?: the| this| my)?(?: (?:voice|audio|sound))? (?:recording(?: me| my voice| now)?|recorder)|(?:i'm|i am|we're) (?:done|finished) recording|done recording"), HOLD = whole("(?:pause|hold)(?: the| this| my)?(?: voice)? recording"), GO_ON = whole("(?:resume|continue|go on(?: with)?|unpause|keep)(?: the| this| my)?(?: voice)? recording");
const YES = /^(?:yes|yeah|yep|yup|sure|ok|okay|do it|go ahead|please do|delete (?:it|them)(?: all)?|yes,? (?:please|do it|go ahead|delete (?:it|them)(?: all)?))$/i, NO = /^(?:no|nope|nah|don't|no,? (?:thanks|thank you|don't|keep (?:it|them))|keep (?:it|them)|cancel|never ?mind|forget it|leave it)$/i, UNDO = /^(?:undo(?: (?:that|it|this))?|take (?:that|it) back|change (?:it|that) back|put (?:it|that) back)$/i;
const NOT_THAT = /\b(?:meeting|screen|video|song|album|band|music|lecture|interview|podcast|movie|tv|show|call|calls|phone|artists?|studio)\b/i;

/** Right after "record my voice", when none was spoken of yet: "stop" is for the recording, and "play it back" is about the one just made. */
export function justRecorded(content) {
  const text = squeeze(String(content ?? "").replace(/[‘’]/g, "'")).replace(TAIL, "").replace(LEAD, ""); if (!text || text.length > 80) return content;
  if (/^(?:stop|stop it|end|end it|finish(?: it)?|(?:that's|that is) (?:it|all|enough)|(?:i'm |i am )?(?:done|finished))$/i.test(text)) return "stop recording";
  if (/^(?:pause(?: it)?|hold on|wait)$/i.test(text)) return "pause recording"; if (/^(?:go on|continue|resume|keep going)$/i.test(text)) return "continue recording";
  return /^(?:play|hear|listen to|save|export|download|delete|send|share|rename|read|transcribe|open|trim|cut) /i.test(text) ? text.replace(/ (?:it|that|this)(?= |$)/i, " my last recording") : content;
}
/**
 * @param all the recordings, newest first  @param lately what her last answer was about, when that was a recording: { id?, among?, wish?, sure?, was? }
 * @param live whether one is being recorded  @returns {{ do: string, ref?, ... } | null}
 */
export function parseRecorderTalk(content, { all = [], lately = null, live = false, now = new Date() } = {}) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 240 || /\n/.test(raw)) return null;
  const full = squeeze(raw.replace(/[‘’]/g, "'")).replace(TAIL, ""), text = full.replace(LEAD, "") || full; let hit;
  if (lately) {
    if (lately.sure) { if (YES.test(full)) return { do: "gone", ids: lately.sure }; if (NO.test(full)) return { do: "stay" }; }
    if (lately.was && UNDO.test(text)) return { do: "back", was: lately.was };
  }
  if (ENDING.test(text)) return { do: live ? "stop" : "idle" }; if (HOLD.test(text)) return { do: live ? "pause" : "idle" }; if (GO_ON.test(text)) return live ? { do: "go" } : null;
  for (const form of TIMED) if (hit = form.exec(text)) { const seconds = Math.round(spanMs(hit.groups.span.replace(/-/g, " ")) / 1000); return seconds >= 1 && seconds <= 86400 ? { do: "record", most: Math.min(seconds, LIMITS.minutes * 60), ...(seconds > LIMITS.minutes * 60 && { over: true }), ...(hit.groups.name && { name: hit.groups.name.replace(/^["“']|["”']$/g, "").slice(0, LIMITS.name) }) } : null; }
  const ref = said => which(said, all, lately, now), day = said => said ? spanFor(said, now) : null;
  // "Which one?" is answered with one of them.
  if (lately?.wish) { const got = ref(text.replace(/^(?:i mean(?:t)? |it's |just )/i, "")); if (got?.ids.length === 1) return { ...lately.wish, ref: got }; }
  for (const form of RENAME) if (hit = form.exec(text)) { const got = ref(hit[1]), name = hit[2].replace(/^["“']|["”']$/g, "").trim(); if (got && name) return { do: "rename", ref: got, name: name.slice(0, LIMITS.name) }; }
  if (hit = DELETE.exec(text)) { if (EVERY.test(hit[1]) && (lately || !/^(?:all of them|them all)$/i.test(hit[1]))) return { do: "delete", ref: { ids: ids(all) }, every: true }; const got = ref(hit[1]); return got ? { do: "delete", ref: got } : null; }
  for (const form of [HOW_MANY, DO_I]) if (hit = form.exec(text)) { const span = day(hit[1]); return hit[1] && !span ? null : { do: "count", span }; }
  for (const form of LIST) if (hit = form.exec(text)) { const span = day(hit[1]); return hit[1] && !span ? null : { do: "list", span }; }
  for (const [form] of FIND) if (hit = form.exec(text)) return { do: "find", ref: { ids: [], words: hit[1].replace(/^(?:the word )?["“']?|["”']$/g, "") } };
  if (hit = PLAY.exec(text)) { const got = ref(hit[1] ?? hit[2]); return got && !(NOT_THAT.test(text) && !got.ids.length) ? { do: "play", ref: got } : null; }
  for (const form of READ) if (hit = form.exec(text)) { const got = ref(hit[1]); if (got) return { do: "read", ref: got }; }
  for (const form of LONG) if (hit = form.exec(text)) { const got = ref(hit[1]); if (got) return { do: "tell", ref: got }; }
  if (hit = SAVE.exec(text)) { const got = ref(hit[3]); if (got) return { do: "save", ref: got, kind: /words|text|transcript|txt|word/i.test(`${hit[2] ?? ""} ${hit[4] ?? ""}`) ? "words" : "sound", ...(/mp3|m4a/i.test(hit[4] ?? "") && { as: hit[4].match(/mp3|m4a/i)[0].toUpperCase() }) }; }
  if (hit = SEND.exec(text)) { const got = ref(hit[1]); if (got) return { do: "send", ref: got, kind: "sound" }; }
  if (hit = CUT.exec(text)) { const got = ref(hit[1]); if (got) return { do: "cut", ref: got }; }
  for (const form of GIST) if (hit = form.exec(text)) { const got = ref(hit[1]); if (got) return { do: "ask", ref: got }; }
  if (hit = SEEK.exec(text)) { const got = ref(hit[1]); if (got && !IT.test(hit[1])) return { do: "find", ref: got }; }
  if (hit = OPEN.exec(text)) { const got = ref(hit[1]); if (got) return { do: "open", ref: got }; }
  // "And the one before that?" does the same with another one.
  if (lately?.again) { const got = ref(text.replace(/^(?:what about|how about) /i, "")); if (got) return { do: lately.again, ref: got }; }
  // The shortest end that names one: "what did I say about the dentist in my last recording".
  if (ASKED.test(text)) for (let at = text.length; at > 0;) { at = text.lastIndexOf(" ", at - 1); hit = at > 0 ? INSIDE.exec(text.slice(at + 1)) : null; const got = hit?.index === 0 ? ref(hit[1]) : null; if (got && !got.words) return { do: "ask", ref: got }; }
  return null;
}

// ---- what she says ----
const NONE = "You have no recordings yet. Say “record a voice note” to make one.", READ_AT_ONCE = 3000, SHOWN = 8;
const long = seconds => { const s = Math.max(1, Math.round(seconds)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, rest = s % 60, say = (n, unit) => n ? [`${n} ${unit}${n === 1 ? "" : "s"}`] : []; return inWords([...say(h, "hour"), ...say(m, "minute"), ...(h ? [] : say(rest, "second"))]); };
export function whenWords(at, now = new Date()) {
  const say = options => new Intl.DateTimeFormat("en-US", options).format(at).replace(/\u202f/g, " "), start = back => +new Date(now.getFullYear(), now.getMonth(), now.getDate() - back), time = say({ hour: "numeric", minute: "2-digit" });
  return `${at >= start(0) ? "today" : at >= start(1) ? "yesterday" : say({ month: "long", day: "numeric", ...(new Date(at).getFullYear() !== now.getFullYear() && { year: "numeric" }) })} at ${time}`;
}
/** Whether everything in it was written down. */
const written = (about, one) => (about?.heard ?? 0) >= one.seconds - .5;
const textLines = about => (about?.lines ?? []).filter(line => line.text);
/** What was said, as something attached to the chat. */
export function recordingDocument(one, about, now = new Date()) {
  const parts = []; for (const line of textLines(about)) { const last = parts.at(-1); if (last && last.text.length + line.text.length < 700) last.text += ` ${line.text}`; else parts.push({ page: null, heading: clock(lengthOf(one.cuts, 0, line.t)), text: line.text }); }
  return { name: titleOf(one).replace(/…$/, "") || `Recording from ${whenWords(one.at, now)}`, kind: "recording", of: one.id, total: 0, unread: [], partial: false, parts };
}

/**
 * @param store createRecordings()  @param hearing why nothing can be written down, or ""
 * @returns {Promise<{ text, lately, open?, save?, document?, act? }>} `open` is for the page, `save` { id, kind } makes a file,
 *   `document` goes to her model with the question, `act` is for the recording that is running
 */
export async function answerRecorderTalk(wish, store, { now = new Date(), lately = null, hearing = "" } = {}) {
  const all = store.all(), about = id => store.sounds.about(id).catch(() => null), told = (text, more = {}) => ({ text, lately: more });
  const called = one => titleOf(one) ? `“${titleOf(one)}”` : `the recording from ${whenWords(one.at, now)}`, Called = one => called(one).replace(/^t/, "T"), from = one => titleOf(one) ? `, from ${whenWords(one.at, now)}` : "", row = one => `${titleOf(one) ? `“${titleOf(one)}”, ` : ""}${clock(heard(one))}, ${whenWords(one.at, now)}`;
  const rows = list => `${list.slice(0, SHOWN).map((one, nr) => `${nr + 1}. ${row(one)}`).join("\n")}${list.length > SHOWN ? `\n\nAnd ${list.length - SHOWN} more, on the page of the Voice recorder.` : ""}`;
  switch (wish.do) {
    case "stop": return { ...told("Done. It is kept."), act: "stop" }; case "pause": return { ...told("Paused. The microphone hears nothing now."), act: "pause" }; case "go": return { ...told("I'm recording again."), act: "go" };
    case "idle": return { ...told("Nothing is being recorded right now."), act: "quiet" };
    case "record": return { ...told(wish.over ? "One recording can be an hour long, so I stop after an hour. Press Done to stop earlier." : `I'm recording for ${long(wish.most)}. Press Done to stop earlier.`), open: { do: "record", name: wish.name ?? "", most: wish.most } };
    case "stay": return told("Okay, nothing is deleted.", { id: lately?.id });
    case "back": { const one = store.find(wish.was.id); if (!one) return told("That recording is not here any more."); store.change(one.id, { name: wish.was.name }); return told(`It is ${called(store.find(one.id))} again.`, { id: one.id }); }
    case "gone": { const there = wish.ids.map(id => store.find(id)).filter(Boolean); if (!there.length) return told("That is deleted already."); const name = Called(there[0]); for (const { id } of there) await store.remove(id); return { ...told(there.length === 1 ? `${name} is deleted.` : `All ${there.length} recordings are deleted.`), gone: ids(there) }; }
    case "count": case "list": {
      const list = wish.span ? all.filter(one => one.at >= wish.span.from && one.at < wish.span.to) : all; if (!all.length) return told(NONE); if (!list.length) return told(`You recorded nothing ${wish.span.name}. Your newest is ${called(all[0])}${from(all[0])}.`, { id: all[0].id, again: "play" });
      const head = `You ${wish.span ? "made" : "have"} ${list.length === 1 ? "one recording" : `${list.length} recordings`}${wish.span ? ` ${wish.span.name}` : ""}, ${long(list.reduce((sum, one) => sum + heard(one), 0))}${list.length > 1 ? " in all" : ""}`;
      if (list.length === 1) return told(`${head}: ${titleOf(list[0]) ? called(list[0]) : "it has no name yet"}, from ${whenWords(list[0].at, now)}.`, { id: list[0].id, among: ids(list), again: "play" });
      return wish.do === "count" ? told(`${head}. The newest is ${called(list[0])}${from(list[0])}.`, { id: list[0].id, among: ids(list), again: "play" }) : told(`${head}:\n\n${rows(list)}`, { id: list[0].id, among: ids(list), again: "play" });
    }
  }
  if (!all.length) return told(NONE);
  const { ref } = wish; let found = ref.ids.map(id => store.find(id)).filter(Boolean), spots = new Map(), silent = 0;
  if (ref.none) return told("There is no other recording there.", { id: lately?.id, again: lately?.again });
  // What was said in them is looked through when no name fits, or when somebody asks for the words.
  if (ref.words && (!found.length || wish.do === "find")) {
    const wanted = stems(ref.words), lines = await Promise.all(all.map(async one => ({ one, about: await about(one.id) })));
    for (const { one, about } of lines) { const said = textLines(about); if (!written(about, one)) silent++; const hit = wanted.length ? said.find(line => holds(line.text, wanted)) ?? said.find((line, nr) => said[nr + 1] && holds(`${line.text} ${said[nr + 1].text}`, wanted)) : null; if (hit) spots.set(one.id, hit); }
    found = all.filter(one => spots.has(one.id) || found.includes(one));
  }
  if (!found.length) {
    const mute = silent ? ` ${all.length === 1 ? "It is" : silent === 1 ? "One of them is" : `${silent} of them are`} not written down yet, so I can't tell for ${silent === 1 ? "that one" : "those"}. Open ${silent === 1 ? "it" : "them"} once and I write down what is said.` : "";
    if (ref.day) return told(`You recorded nothing ${ref.day}. Your newest is ${called(all[0])}${from(all[0])}.`, { id: all[0].id, again: wish.do === "play" ? "play" : undefined });
    if (ref.name) return told(`No recording is called “${ref.name}”. You have:\n\n${rows(all)}`, { among: ids(all), wish });
    return told(`${all.length === 1 ? "Your one recording says" : `None of your ${all.length} recordings says`} ${all.length === 1 ? "nothing about" : "anything about"} “${ref.words ?? ""}”.${mute}`, { among: ids(all) });
  }
  const spot = one => { const line = spots.get(one.id); return line ? { at: line.t, quote: `${clock(lengthOf(one.cuts, 0, line.t))}: “${line.text}”` } : null; };
  if (wish.do === "find") {
    if (found.length === 1) { const [one] = found, hit = spot(one); return told(hit ? `In ${called(one)}${from(one)}, at ${hit.quote}\n\nSay “play it” and I start there.` : `That is ${called(one)}${from(one)}, ${long(heard(one))} long. Say “play it” to hear it.`, { id: one.id, at: hit?.at, again: "play" }); }
    return told(`${found.length} recordings fit:\n\n${found.slice(0, SHOWN).map((one, nr) => { const hit = spot(one); return `${nr + 1}. ${row(one)}${hit ? `, at ${hit.quote}` : ""}`; }).join("\n")}\n\nSay “play the second one” to hear one of them.`, { among: ids(found), spots: Object.fromEntries([...spots].map(([id, line]) => [id, line.t])), wish: { do: "play" } });
  }
  if (wish.do === "delete" && (wish.every || found.length === 1)) return told(found.length === 1 ? `Shall I delete ${called(found[0])}${from(found[0])}, ${long(heard(found[0]))} long? It can't be brought back. Say yes or no.` : `Shall I delete all ${found.length} recordings? They can't be brought back. Say yes or no.`, { id: found[0].id, sure: ids(found) });
  if (found.length > 1) return told(`Which one?\n\n${rows(found)}`, { among: ids(found), wish: { ...wish, ref: undefined }, spots: lately?.spots });
  const [one] = found, { id } = one, here = { id };
  switch (wish.do) {
    case "play": { const at = spots.get(id)?.t ?? (lately?.id === id ? lately.at : undefined) ?? lately?.spots?.[id]; return { ...told(`Here is ${called(one)}${from(one)}.`, { ...here, again: "play" }), open: { do: "one", id, play: true, ...(at !== undefined && { at }) } }; }
    case "open": return { ...told(`Here is ${called(one)}${from(one)}.`, { ...here, again: "open" }), open: { do: "one", id } };
    case "cut": return { ...told("Drag the golden part over what you want to cut. Nothing is lost: you can bring it back."), lately: here, open: { do: "one", id, cut: true } };
    case "tell": return told(`${Called(one)} is ${long(heard(one))} long${titleOf(one) ? `, recorded ${whenWords(one.at, now)}` : ""}.`, { ...here, again: "tell" });
    case "rename": { const was = { id, name: one.name }; return store.change(id, { name: wish.name }) ? told(`It is called “${wish.name}” now.`, { ...here, was }) : told("There is no room on this device to keep the name.", here); }
    case "save": case "send": return { ...told("I'm making the file…", here), save: { id, kind: wish.kind, ...(wish.do === "send" && { send: true }), ...(wish.as && { as: wish.as }) } };
  }
  // Read or asked about: its words are needed.
  const words = await about(id), lines = textLines(words);
  if (!written(words, one)) return hearing ? told(hearing, here) : { ...told(`I haven't written down ${called(one)} yet. I'm doing it now, on its page. Ask me again in a moment.`, here), open: { do: "one", id } };
  if (!lines.length) return told(`I heard no words in ${called(one)}. Say “play it” to listen to it.`, here);
  if (wish.do === "ask") return { ...told("", here), document: recordingDocument(one, words, now) };
  const text = wordsOf(lines).replace(/\n/g, " "), some = text.length > READ_AT_ONCE ? text.slice(0, READ_AT_ONCE).replace(/\s+\S*$/, "…") : text;
  return told(`${Called(one)}${from(one)}:\n\n${some}${some === text ? "" : "\n\nThat is the beginning. Say “open it” for all of it, or “save the words of it” for a file."}`, { ...here, again: "read" });
}
/** After the file was made. `name` is empty when the person closed the window without saving. */
export const savedWords = ({ kind, send, as }, name) => !name ? "It was not saved." : `Saved as ${name}.${as && kind === "sound" ? ` It is a WAV file, because I can't make ${as} files.` : ""}${send ? " I can't send a sound myself yet. Attach that file to your message." : ""}`;
