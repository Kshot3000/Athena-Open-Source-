/**
 * PC-REAL-1: files asked for the way people talk. After a search the next
 * sentence is about what was found ("how big is it", "the older one", "only the
 * PDFs", "no, that's not it", "what does it say about pets"), and a search may
 * begin without a description. What she never does (delete, rename, copy) is
 * said, with the way to do it. Every figure comes from what the PC reported.
 * Searches, opening and reading go through the same steps and cards as before.
 */
import { RegExp } from "./kept-pattern.mjs";
import { dayOf, describeFind, fileSign, parsePcRequest, pick, refineFind, sizeOf } from "./pc-work.mjs";

const RUN_UP = /^(?:(?:hey|hi|ok|okay|so|well|um+|uh|hmm+|and|but|oh|yes|yeah|now|then|please|athena|actually|sorry|thanks|great|cool|perfect)[, ]+)+/;
const POLITE = /^(?:(?:can|could|would|will) you (?:please |just |maybe )?|i (?:want|need|would like|d like) (?:you )?to |please |just )+/;
const flat = text => String(text ?? "").toLowerCase().replace(/[’‘']/g, "").replace(/[“”"]/g, "").replace(/\s+/g, " ").trim().replace(/[?.!\s]+$/, "")
  .replace(/,? (?:please|for me|thanks|thank you|athena)$/, "");
const quote = file => `“${file.name}”`, where = file => file.folder ? ` in ${file.folder}` : "";
const files = count => `${count} file${count === 1 ? "" : "s"}`;

const ONE = "(?:it|this|that|this one|that one|(?:the|this|that) (?:file|document|pdf|photo|picture|video|one|spreadsheet)|them|those)";
// "The pdf", "the older one", "the one from March", "number 2", "the boarding pass".
const REF = `(?:${ONE}|(?:the |my )[^,]{2,60}?|number \\d{1,2})`;
const whole = body => new RegExp(`^(?:${body})$`), IS_ONE = whole(ONE);
const SIZE = whole(`what size (?:is|are|was) (${REF})|how (?:big|large) (?:is|are|was) (${REF})|what(?:s| is) the (?:file )?size of (${REF})|(?:what(?:s| is) )?(its|the) (?:file )?size|how much (?:space|room) does (${REF}) take(?: up)?`);
const WHEN = whole(`when (?:did|have) i (?:last |first )?(?:chang|edit|sav|mak|made|creat|writ|wrot|download|us|open|work on|touch)\\w*(?: on)? (${REF})(?: last)?|when (?:is|was|were) (${REF}) (?:last )?(?:from|made|saved|changed|edited|written|downloaded|taken|created|opened|modified)|how old (?:is|are) (${REF})|what(?:s| is| was) the date (?:on|of) (${REF})|what(?:s| is) (its) date|what (?:date|day|year) (?:is|was) (${REF}) from`);
const KIND = whole(`what (?:kind|type|sort) of (?:file|document|thing) is (${REF})|is (${ONE}) an? (pdf|photo|picture|video|word document|word doc|spreadsheet|excel file)`);
const NAME = whole(`what(?:s| is) (${REF}) called|what(?:s| is) (?:the )?(?:full |file ?)?name(?: of (${REF}))?`);
const READ = whole(`what does (${REF}) say(?: .+)?|(?:read|summari[sz]e|sum up|explain)(?: me)? (${REF})(?: (?:to me|for me|out loud|aloud|out))*|sum (${ONE}) up|(?:tell me )?what(?:s| is) in (${REF})|(?:tell me )?what(?:s| is) (${REF}) about|(?:does|do) (${ONE}) (?:say|mention|have|talk about) .+|(?:look|check) (?:in|inside) (${REF})(?: (?:for|if) .+)?|who(?:s| is) (${ONE}) (?:from|to|by)`);
const OPEN = whole(`(?:open|show me|pull up|bring up|start|play) (?:up )?(${REF}|(?:the )?(?:first|second|third|fourth|fifth|sixth|seventh|eighth|last)(?: one| file)?)(?: up)?(?: (?:in|with|using) (?:word|excel|adobe|acrobat|chrome|edge|notepad|paint|powerpoint|photos|its program))?`);
const ALL = /^(?:open|show me|read) (?:them|all|both|all of (?:them|those)|both of (?:them|those)|every one)(?: all| both)?$/;
const WHERE = whole(`where (?:is|was|are) (${REF})(?: saved| stored| at)?|(?:what|which) folder (?:is|was) (${REF}) in`);
const DELETE = whole(`(?:delete|remove|erase|trash|get rid of|throw away|bin) (${REF}|all of them|both|them all)`);
const RENAME = whole(`(?:rename|change the name of) (${REF})(?: (?:to|as) .+)?|call (${ONE}) (?!a day|off|in|up\\b|back).+`);
const MOVE = whole(`(?:move|put|copy|save|drag) (${REF}) (?:to|into|in|on|onto) (?:my |the |a |an |another )?((?:\\w+ )?(?:folder|desktop|documents|downloads|pictures|videos|music|usb|stick|(?:flash |thumb |hard )?drive|disk|sd card|onedrive|dropbox|icloud|cloud|phone|computer|pc|laptop)(?: .{1,30})?)|(?:make|create) a copy of (${REF})`);
const SEND = whole(`(?:e-?mail|send|text|share|forward|attach) (${REF})(?: (?:to|with|in) .+)?|(?:send|e-?mail|text) (?:my |the )?\\w+ (${ONE})`);
const PRINT = whole(`print (?:out |off )?(${REF})(?: out| off)?(?: on paper)?`);
const COUNT = /^how many (?:(?:files |of them |ones )?(?:are there|did you find|is that|are those|were there|do i have)|files|(?:is|are) (?:that|it|they))(?: in total| altogether)?$/;
const NOT_IT = /^(?:(?:no|nope|nah)[, ]*)?(?:(?:thats|that is|its|it is|those are|theyre|these are|this is) not (?:it|right|them|the (?:right )?(?:one|file|ones)|what i (?:want|need|mean|meant|was looking for|am looking for))|(?:thats|its) the wrong (?:one|file)|(?:its |it is )?not (?:that|those|these|any of (?:those|these|them))(?: one| ones)?|none of (?:those|these|them|that)|(?:its|it is|thats) not (?:in )?(?:there|here|on the list|in the list)|wrong (?:one|file|ones)|i dont see it(?: there| here)?|neither(?: of (?:them|those))?)$/;
const AGAIN = /^(?:(?:go )?back to (?:the )?(?:list|results|others)|show (?:me )?(?:them|the (?:list|results|files)|those)(?: again)?|(?:show |see )?(?:me )?the (?:list|results)(?: again)?)$/;
// What narrows a list, or says more about a file that was not in it.
const NARROW = /^(?:no[, ]+)?(?:(?:i (?:mean|meant|want|wanted|need)|show(?: me)?|give me|list|find(?: me)?|what about|how about|is there|are there|do you have|do i have)[, ]+)?(?:(?:only|just) (.+)|((?:the|that|any|an?) .*?\bones?\b.*)|(?:the )?ones? ((?:from|in|on|about|with|called|named|that|i) .+))$/;
const MORE = new RegExp(`^(?:no[, ]+|not there[, ]+)?(?:(?:maybe|perhaps|i think|i believe|probably|it might be) )?(?:${[
  "(?:try|search for|look for|check for|try searching for) ((?!again|harder|to\\b|it\\b|that\\b|this\\b|a different|something).+)", "(?:(?:it|that|the file|the name)(?:s| is| was| has| had| might be| could be| may be| must be| might have been| must have been)?|its) (?:(?:maybe|probably|definitely) )?(?:something |somewhere |sometime )?((?:about|from|for|with|on|in|before|after|around|during) .+)",
  "(?:something|somewhere|sometime) ((?:about|from|for|with|like|in|on|before|after|around|during) .+)"].join("|")})$`);
// "It's a PDF", "last summer", "what about 2024": only a kind, a day or a place counts here.
const SURELY = /^(?:no[, ]+|not there[, ]+)?(?:(?:maybe|perhaps|i think|i believe|probably) )?(?:(?:what about|how about|look in|check|search in|try) |(?:(?:it|that|the file)(?:s| is| was| might be| could be| may be| must have been)?|its) (?:(?:maybe|probably|definitely) )?)?(.+)$/;
const NAMED = /^(?:no[, ]+)?(?:(?:maybe|perhaps|i think|probably) )?(?:(?:its|it is|it was|it might be|it could be|the file is|the file was|it may be) )?(?:called|named|saved as|under the name) (.{2,60})$/;
const SAYS = /\b(?:i|you|he|she|her|him|we|they|me|that|put|make|made|did|do|open|save|should|would|what|when|is|are|was|tell|called|touched|and|new|something)\b/;
/** One to three words, said when she asked for a word: "insurance", "boiler letter". Asked last of all, when no other tool knows them. */
const BARE = /^(?:(?:the|a|my|some) )?[\p{L}\d-]+(?: [\p{L}\d-]+){0,2}$/u, NO_NAME = /^(?:i|im|ill|ive|you|he|she|we|they|it|its|hi|hello|hey|good|thanks?|thank|thats?|this|no|nope|nah|yes|yeah|yep|ok|okay|sure|never|nevermind|forget|stop|cancel|nothing|help|why|whats?|who|how|when|where|tell|show|say|play|open|make|give|go|do|did|can|could|is|are|am|was|love|lol|haha|wow|cool|great|nice|perfect|sorry|bye|goodbye|not|dont|idk|maybe|please|hmm|anyway|skip|quit|leave|later|done|found|got|all|both|one|sing|write|turn|set|add|call|remind|more|again|next|shut|be|my god|oh|damn|ugh|really|seriously|wait|hang|hold|just|let|look|find|search|try|read|delete)\b/;
const SUPERLATIVE = /\b(newest|latest|most recent|newer|last changed|oldest|older|earliest|first version|biggest|largest|bigger|smallest|smaller)\b/;
const EXTREME = /^(?:(?:which|what)(?: one| file| of (?:them|those))?(?:s| is| was)? (?:the |my )?(newest|latest|most recent|oldest|biggest|largest|smallest|newer|older|bigger|larger|smaller)(?: one| file| of (?:them|those))?|is (?:it|this|that)(?: one)? the (newest|latest|most recent|oldest|biggest|largest)(?: one| version)?|(?:is there|do i have|are there) (?:a |an |any )?(newer|older|more recent)(?: one| ones| version| versions)?)$/;

const TEXTS = /\.(?:pdf|docx?|rtf|txt|md|csv|log|json)$/i;
const TELL_MORE = "Tell me one more thing about it: a word from its name, what kind of file it is, or roughly when you used it.";
const AS_TYPE = { pdf: "pdf", photo: "picture", picture: "picture", video: "film", "word document": "word", "word doc": "word", spreadsheet: "sheet", "excel file": "sheet" };
const CALLED = { picture: "a picture", pdf: "a PDF", sheet: "a spreadsheet", slides: "a presentation", film: "a video", sound: "a sound file", box: "a packed file or an installer" };
const kindOf = file => /\.docx?$/i.test(file.name) ? "word" : fileSign(file.name).family;
const calledKind = file => kindOf(file) === "word" ? "a Word document" : /\.(?:txt|md)$/i.test(file.name) ? "a plain text file" : CALLED[kindOf(file)] ?? `a .${fileSign(file.name).letters.toLowerCase() || "nameless"} file`;
const time = file => file.came ?? file.modified, tokens = text => text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
/** "The Word one" and "only word" both mean Word documents. */
const plain = words => words.replace(/\bword(?= ones?\b|$)/g, "word documents").replace(/\b(?:the |any |that |an? )?ones?\b/g, " ").replace(/\bwith (.+?) in (?:the|its) (?:name|title)\b/, "$1").replace(/\s+/g, " ").trim();

/** Those of `list` that fit the words, or null when the words say nothing about a file. */
function fitting(list, words, now) {
  const want = describeFind(plain(words), now);
  if (!want.words.length && !want.types.length && want.after === null && want.before === null && !want.place) return null;
  let left = list.filter(file => {
    const has = tokens(`${file.folder} ${file.name}`), ending = fileSign(file.name).letters.toLowerCase(), at = time(file), named = want.year && file.name.includes(want.year);
    return (!want.types.length || want.types.includes(ending)) && (!want.place || want.loose || file.folder.split(/[\\/]/)[0] === want.place)
      && (named || (want.after === null || at >= want.after) && (want.before === null || at < want.before))
      && want.words.every(set => set.some(word => has.some(each => each.startsWith(word))));
  });
  // "The 2024 one" is the one with 2024 in its name, before any that was changed that year.
  if (want.year && left.some(file => file.name.includes(want.year))) left = left.filter(file => file.name.includes(want.year));
  return left;
}
function extreme(list, word) {
  const by = /big|larg|small/.test(word) ? file => file.size : time, last = /old|earl|first|small/.test(word);
  return [...list].sort((a, b) => last ? by(a) - by(b) : by(b) - by(a))[0];
}
/** The file a few words point at: { file }, { many } when several fit, { none } when none does, or null. */
function meant(words, here, now) {
  const ref = (words ?? "it").trim(), list = here.found;
  if (!list.length) return null;
  // "The video", when what she spoke of last is no video, is the one among them that is.
  if (/^(?:the|that|this) (?:video|photo|picture|pdf|spreadsheet)$/.test(ref) && here.all.length > 1) { const some = fitting(here.all, ref, now); if (some?.length && !some.includes(here.file ?? list[0])) return some.length === 1 ? { file: some[0] } : { many: some }; }
  if (IS_ONE.test(ref) || ref === "its" || ref === "the") return { file: here.file ?? list[0] };
  const at = pick(ref, list.length); if (at >= 0) return { file: list[at] };
  const near = here.file ?? list[0];
  if (/^(?:the )?other (?:one|file)$/.test(ref)) return here.all.length > 1 ? { file: here.all[(here.all.indexOf(near) + 1) % here.all.length] } : { only: true };
  const side = /^(?:the )?one (before|after) (?:that|it|this)(?: one)?$/.exec(ref)?.[1];
  if (side) { const line = [...here.all].sort((a, b) => time(b) - time(a)), next = line[line.indexOf(near) + (side === "before" ? 1 : -1)]; return next ? { file: next } : { only: true }; }
  const most = SUPERLATIVE.exec(ref)?.[1], rest = ref.replace(SUPERLATIVE, " "), some = fitting(here.all, rest, now);
  if (most && !describeFind(plain(rest), now).words.length) return { file: extreme(some?.length ? some : here.all, most) };
  if (!some) return null;
  return some.length === 1 ? { file: some[0] } : some.length ? { many: some } : { none: true };
}

/** A first sentence about files that says nothing of the file yet, or asks for what she does not do. */
const LOST = /^(?:(?:help me )?(?:find|look for|search for|locate)|i(?:ve| have)? (?:lost|misplaced|cant find|cannot find|cant seem to find)|i(?:m| am) (?:looking for|trying to find)|wheres|where is) (?:a|an|one of my|some of my|some|my|this) ((?:missing |lost |certain )?(?:file|document|doc|files|documents|paper)s?)(?: (?:on|in) (?:my|this|the) (?:computer|pc|laptop))?(?:[, ]+(.+))?$/;
const DOUBLES = /\b(?:duplicates?|duplicated|double|identical)\b/, ABOUT_FILES = /\b(?:files?|documents?|photos?|pictures?|downloads?|pdfs?|videos?|folders?|(?:my|this) (?:computer|pc|laptop))\b/;
const CLEAR = /^(?:delete|remove|erase|get rid of|trash|throw away|clear|clean out) (?:all )?(?:of )?(?:my |the |those |these |some )?((?:\w+ ){0,2}?(?:downloads?(?: folder)?|files|documents|pdfs|screenshots|installers|videos|photos|pictures)(?: .+)?)$/;
const RENAMES = /^rename (?:all )?(?:of )?(?:my |the |some |a )?(?:\w+ )?(?:files?|photos?|pictures?|documents?|pdfs?|folders?|screenshots?)(?: .+)?$/;
const FOLDER = /^(?:make|create|add|start) (?:me )?(?:an? |the )?(?:new |empty )*folder(?: (?:on|in) (?:my |the )?(?:desktop|documents|downloads|pictures|computer|pc))?(?: (?:called|named|for) (.{1,40}))?(?: (?:on|in) (?:my |the )?(?:desktop|documents|downloads|pictures|computer|pc))?$/;
const MANY = /^how many ((?:\w+ )?(?:files|documents|pdfs|spreadsheets|photos|pictures|videos|screenshots|presentations|word documents|word docs|downloads))(?: (?:do i have|are there|have i got|are))?(?: ((?:on|in) (?:my|this|the) .+))?$/;

/**
 * @param {string} said
 * @param {object|null} here what she last found: { found: the files shown, all:
 *   every file kept, file: the one just spoken of, read: her last answer was read out of it, sought: the words it was
 *   looked for with, total, hidden }, or null
 * @param {boolean} late no other tool knew the sentence, so a bare word may be the name of a file
 * @returns {null | { reply, file?, files?, sought? } | { request } | { read }}
 */
export function pcReal(said, here = null, now = new Date(), late = false) {
  const line = flat(said).replace(RUN_UP, ""), text = line.replace(POLITE, "");
  if (!text || text.length > 160 || /\n/.test(String(said).trim())) return null;
  if (late) return here && !here.found.length && here.sought !== null && BARE.test(line) && !NO_NAME.test(line) && tells(line, now) ? { request: { action: "find", description: refineFind(here.sought, line, here.add ? "add" : "swap", now) } } : null;
  return here && after(text, line, said, here, now) || fresh(text, line, now);
}

function after(text, line, said, here, now) {
  let m;
  const first = m => m.slice(1).find(Boolean), to = ref => meant(ref, here, now);
  const which = some => ({ reply: `${some.length} of them fit that. Which one do you mean?`, files: some, sought: here.sought });
  const tell = (ref, say) => { const hit = to(ref); return hit?.file ? { reply: say(hit.file), file: hit.file } : hit?.many ? which(hit.many) : null; };
  const open = file => ({ request: { action: "open", what: file.path, sure: true } });
  const search = (words, how) => { const description = refineFind(here.sought ?? "", words, how, now); return { request: { action: "find", description } }; };
  if (here.found.length) {
    if (m = SIZE.exec(text)) return tell(first(m), file => `${quote(file)} is ${sizeOf(file.size)}.`);
    if (m = WHEN.exec(text)) return tell(first(m), file => `${quote(file)} was last changed ${on(file.modified, now)}.${file.came ? ` It came into ${file.folder} ${on(file.came, now)}.` : ""}${/\b(?:open|us)(?:e|ed)?\b/.test(text.replace(/\bused to\b/, "")) ? " I can't see when it was last opened." : ""}`);
    if ((m = KIND.exec(text)) && m[3]) return tell(m[2], file => `${kindOf(file) === AS_TYPE[m[3]] ? "Yes" : "No"}, ${quote(file)} is ${calledKind(file)}.`);
    if (m) return tell(m[1], file => `${quote(file)} is ${calledKind(file)}.`);
    if (m = NAME.exec(text)) return tell(first(m), file => `It is called ${quote(file)}.`);
    if (COUNT.test(text)) { const n = Math.max(here.total ?? 0, here.all.length); return { reply: `${files(n)}.${here.hidden > 0 ? " Say “show me the rest” to see more of them." : ""}`, files: null, keep: true }; }
    if (ALL.test(text) && here.found.length > 1) return { reply: "I open one at a time, so that you see each name first. Say “open the first one”, or press Open beside it.", keep: true };
    if (m = WHERE.exec(text)) return tell(first(m), file => `${quote(file)} is${where(file)}. Say “open its folder” to see it there.`);
    if (m = EXTREME.exec(text)) {
      const word = first(m), best = extreme(here.all, word);
      if (here.all.length < 2) return { reply: `${quote(best)} is the only one I found.`, file: best };
      if (m[2]) { const file = here.file ?? here.found[0]; return file === best ? { reply: `Yes, of the ${here.all.length} I found ${quote(file)} is the ${m[2]}.`, file } : { reply: `No, the ${m[2]} is ${quote(best)}${where(best)}, ${fact(best, word, now)}.`, file: best }; }
      if (m[3]) { const file = here.file ?? here.found[0], newer = /^old/.test(word) ? best && time(best) < time(file) : best && time(best) > time(file); return newer ? { reply: `Yes: ${quote(best)}${where(best)}, ${fact(best, word, now)}.`, file: best } : { reply: `No, of what I found ${quote(file)} is the ${/^old/.test(word) ? "oldest" : "newest"}.`, file }; }
      return { reply: `The ${word} is ${quote(best)}${where(best)}, ${fact(best, word, now)}. Say “open it” to see it.`, file: best };
    }
    if (!here.read && (m = PRINT.exec(text))) return tell(m[1], file => `I can't print ${quote(file)} from here. Say “open it”, then press Ctrl + P in the program that shows it.`);
    if ((m = DELETE.exec(text)) && !/\b(?:from|page|pages|password|name|line|words?)\b/.test(m[1])) return tell(/^(?:all|both|them all)/.test(m[1]) ? "it" : m[1], file => `I never delete files, so nothing of yours goes by mistake. Say “open its folder”, click ${quote(file)} once and press the Delete key. It goes to the Recycle Bin, and you can get it back from there.`);
    if (m = RENAME.exec(text)) return tell(first(m), file => `I can't rename files. Say “open its folder”, click ${quote(file)} once, press F2 and type the new name.`);
    if (!here.read && (m = SEND.exec(text))) return tell(first(m), file => /\bphone\b/.test(text) ? `Say “send files to my phone”, and choose ${quote(file)} there. It is${where(file)}.` : `I can't attach a file to a message from here. ${quote(file)} is${where(file)}: in your email press the paper clip and choose it there, or say “open its folder” and drag it in.`);
    if ((m = MOVE.exec(text)) && !(/^(?:them|those|these|all)/.test(m[1] ?? "") && here.all?.length > 1)) return tell(m[1] ?? m[3], file => `I can't move or copy a single file to another folder. Say “open its folder”, click ${quote(file)} once, press Ctrl + ${/^(?:move|put|drag)/.test(text) ? "X" : "C"}, open the other folder and press Ctrl + V.`);
    // After she has read from it, "read it to me" and "explain that" mean her own words.
    if ((m = READ.exec(text)) && !(here.read && /^(?:read|summ|sum|explain)/.test(text))) {
      const hit = to(first(m)); if (hit?.many) return which(hit.many); if (!hit?.file) return null;
      if (TEXTS.test(hit.file.name)) return { read: { path: hit.file.path, question: String(said).slice(0, 300) }, file: hit.file };
      const kind = kindOf(hit.file);
      return { file: hit.file, reply: kind === "picture" || kind === "sheet" ? `I can't look into ${quote(hit.file)} from here. Add it to our chat with the + beside the Ask box, and then ask me about it. It is${where(hit.file)}.` : `${quote(hit.file)} is ${calledKind(hit.file)}, and I can't read what is in it. Say “open it” to see it.` };
    }
    if (m = OPEN.exec(text)) { const hit = to(first(m)); if (hit?.file) return open(hit.file); if (hit?.many) return which(hit.many); }
    if (/^(?:the )?(?:next|other) (?:one|file)(?: please)?$/.test(text)) return tell("the other one", file => `The next one is ${quote(file)}${where(file)}, changed ${on(file.modified, now)}. Say “open it” to see it.`);
    if (AGAIN.test(text)) return { reply: here.all.length === 1 ? "Here it is again." : "Here they are again.", files: here.all, sought: here.sought };
  }
  if (NOT_IT.test(text) || NOT_IT.test(line)) return here.found.length || here.sought !== null ? { reply: `${here.hidden > 0 ? `There are ${here.hidden} more: say “show me the rest”. Or tell` : "All right. Tell"}${TELL_MORE.slice(4)}`, files: [], sought: here.sought, add: true } : null;
  // A few words that only make sense as a description: "only the PDFs", "the older one", "from last year", "in my documents".
  const bare = /^(?:no[, ]+)?((?:from|in|on|about|called|named|with|before|after|since) .+|(?:an? |the )?(?:pdf|word|excel|spreadsheet|photo|picture|video)s?(?: (?:file|document|doc)s?)?|(?:19|20)\d\d)$/.exec(text)?.[1];
  const words = NARROW.exec(text)?.slice(1).find(Boolean) ?? bare;
  // "It has 311 in the name", "it was from last summer": more about a file she may not have found yet.
  const told = /^(?:no[, ]+)?(?:i think |maybe )?(?:it|the (?:file|name)|that one)(?:s| is| was| has| had| says| must be| might be)? (?:(?:called|named|saved as) (.+)|(?:has |had )?(.+?) in (?:the|its) (?:name|title)|((?:from|in|on|before|after) .+))$/.exec(text)?.slice(1).find(Boolean);
  if (told && here.found.length && tells(told, now, !/called|named|saved as|name$|title$/.test(text)) && (here.sought !== null || fitting(here.all, told, now)?.length)) {
    const some = fitting(here.all, told, now);
    return some?.length ? some.length === 1 ? { reply: `Then it is ${quote(some[0])}${where(some[0])}, changed ${on(some[0].modified, now)}. Say “open it” to see it.`, file: some[0], show: true } : { reply: `${some.length} of them.`, files: some, sought: refineFind(here.sought ?? "", told, "keep", now) } : search(told, "swap");
  }
  const short = words && words.split(" ").length <= 8;
  if (short && here.found.length) {
    if (/^(?:the |an? )?(?:right|wrong|good|nice|best|same|only) ones?$/.test(words)) return null;
    const hit = meant(words, here, now), all = here.total > here.all.length;
    if (hit?.only) return here.all.length > 1 ? { reply: "That was the last of them.", keep: true } : { reply: `That is the only one I found. ${TELL_MORE}`, files: [], sought: here.sought, add: true };
    if (hit?.file) return { reply: `That is ${quote(hit.file)}${where(hit.file)}, changed ${on(hit.file.modified, now)}. Say “open it” to see it.`, file: hit.file, show: true };
    if (hit?.many && !all) return { reply: `${hit.many.length} of them.`, files: hit.many, sought: refineFind(here.sought ?? "", plain(words), "keep", now) };
    // Nothing on the card fits. A kind, a day, a place or a name is worth a new look at the PC; other words may be about anything.
    const called = /\bones? (?:called|named|about) (.+)$/.exec(text)?.[1];
    return here.sought !== null && (called || tells(plain(words), now, true)) ? search(called ?? plain(words), "add") : null;
  }
  if (!here.found.length && here.sought !== null && text.split(" ").length <= 12) {
    const folder = /^(?:no[, ]+)?(?:maybe )?(?:try|look in|check|what about|how about|search(?: in)?) (?:my |the )?(desktop|downloads|documents|pictures|videos|music)(?: folder)?$/.exec(text)?.[1]; if (folder) return search(`in my ${folder}`, "add");
    const name = NAMED.exec(text)?.[1]; if (name && tells(name, now)) return search(name, "swap");
    const sure = plain(SURELY.exec(text)?.[1] ?? ""); if (sure && sure.split(" ").length <= 7 && !SAYS.test(sure) && tells(sure, now, true)) return search(sure, "add");
    const more = MORE.exec(text)?.slice(1).find(Boolean); if (more && !/^(?:in|on) (?:here|there|an?|the (?:house|kitchen|car)|time|\d)\b/.test(more) && tells(plain(more), now)) return search(plain(more), here.add ? "add" : "swap");
  }
  return null;
}
const on = (ms, now) => { const day = dayOf(ms, now); return /^\d/.test(day) ? `on ${day}` : day; };
const fact = (file, word, now) => /big|larg|small/.test(word) ? sizeOf(file.size) : `changed ${on(file.modified, now)}`;
/** Words that say something of a file. With `sure`, only a kind, a day or a place counts. */
function tells(words, now, sure = false) {
  const find = describeFind(words, now);
  return sure ? !find.words.length && (find.types.length > 0 || find.after !== null || find.before !== null || !!find.place) : find.words.length > 0 || find.types.length > 0 || find.after !== null || find.before !== null || !!find.place;
}

function fresh(text, line, now) {
  let m = LOST.exec(text) ?? LOST.exec(line);
  if (m) {
    const rest = (m[2] ?? "").replace(/^(?:can you help(?: me)?(?: find it)?|help(?: me)?|please|and .*|but .*|where .*)$/, "");
    if (rest && tells(rest, now)) return { request: { action: "find", description: `${m[1]} ${rest}` } };
    return { reply: `Gladly. ${TELL_MORE}`, files: [], sought: "" };
  }
  if (FOLDER.test(text) && !/\b(?:chats?|notes?|songs?|music|bookmarks?)\b/.test(text)) {
    const name = FOLDER.exec(text)[1]?.replace(/^(?:all )?(?:my|the|our) /, "")?.replace(/ (?:on|in) (?:my |the )?(?:desktop|documents|downloads|pictures|computer|pc)$/, "") ?? "", title = name ? name[0].toUpperCase() + name.slice(1) : "";
    return { reply: `I can't make an empty folder. On the desktop or in a folder press Ctrl + Shift + N${title ? `, type ${title}` : ", type its name"} and press Enter.\n\nI do make one when files go into it: say “put the PDFs in my downloads into a ${title || "Taxes"} folder”.` };
  }
  if (/^open (?:up )?(?:the |my )?(?:last|latest|newest|most recent) (?:file|document|doc|pdf|spreadsheet|presentation|photo|picture)s? i (?:just |last )?(?:work|was working|open|sav|download|had open|edit|us)/.test(text)) return { request: parsePcRequest(text, {}, now) };
  if (RENAMES.test(text)) return { reply: "I can't rename files. Click one once, press F2 and type its new name. Mark several first, and Windows numbers them all.\n\nI can find them for you, and sort them into folders: say “tidy my downloads”." };
  if (DOUBLES.test(text) && ABOUT_FILES.test(text) && /^(?:find|delete|remove|do i have|are there|get rid of|look for|search for|show|list|check|clean)/.test(text)) return { reply: "I can't tell which files are doubles yet. What I can do is show what takes up the most room: say “what's taking up space on my computer”. Doubles often stand next to each other there, with the same size." };
  if (m = CLEAR.exec(text)) {
    if (/\b(?:from|in|on|off) (?:the |this |our |my )?(?:chat|conversation|app|athena|studio|recorder|phone)\b|\bfor\b|\bvideos? (?:game|call)/.test(m[1])) return null;
    const words = m[1].replace(/^(?:unused|unneeded|unwanted|useless)\b/, "old"), old = /^old\b/.test(words);
    const ask = /^(?:photos|pictures|videos)$/.test(words) ? null : old ? words.replace(/^old (photos|pictures|videos)/, "$1 older than a year") : words;
    return ask ? { request: { action: "find", description: ask, lead: `I never delete files myself. Press Folder beside one to delete it there.${old ? " These are more than a year old." : ""}` } } : null;
  }
  if ((m = MANY.exec(text)) && !/^how many files(?: (?:do i have|are there|have i got))?(?: on (?:my|this|the) (?:computer|pc|laptop|hard drive))?$/.test(text)) return /\b(?:phone|album|chat)\b/.test(text) ? null : { request: { action: "find", description: `all my ${m[1]}${m[2] ? ` ${m[2].replace(/^(?:on|in) (?:my|this|the) (?:computer|pc|laptop|hard drive)$/, "")}` : ""}`.trim(), count: true } };
  return null;
}

// What people ask of a phone that no app may do for them. Android's own help pages, read 2027-01-01.
const SWIPE = "Swipe down from the top of the screen with two fingers, and tap";
const PHONE = [
  [/^(?:(?:how (?:do|can) (?:i|you)|how to) )?(?:take|make|get|do) (?:a |an )?screen ?shots?(?: (?:on|of|with) (?:my |the |this )?(?:phone|screen|android))?$/, "Press the **power** and **volume down** buttons at the same moment. The picture is in your Photos app, under *Screenshots*.\n\nIf nothing happens, hold the power button for a few seconds and tap *Screenshot*."],
  [/^(?:(?:how (?:do|can) i|how to) )?(?:restart|reboot|turn off|shut down|switch off|power off) (?:my |the |this )?(?:phone|android|device)$/, "Hold the **power** button. If nothing comes up, press **power** and **volume up** together. Then tap *Restart* or *Power off*."],
  [/^(?:(?:how (?:do|can) i|how to) )?(?:(?:turn|switch|put) (?:on|off) (?:my |the )?(wi-?fi|bluetooth|flash ?light|torch|airplane mode|flight mode|mobile data|hotspot|location|battery saver)|(?:turn|switch|put) (?:my |the )?(wi-?fi|bluetooth|flash ?light|torch|airplane mode|flight mode|mobile data|hotspot|location|battery saver) (?:on|off))(?: (?:on|of) (?:my |the |this )?phone)?$/, m => `I can't switch that for you. ${SWIPE} **${{ wifi: "Wi-Fi", "wi-fi": "Wi-Fi", bluetooth: "Bluetooth", "flight mode": "Airplane mode", torch: "Flashlight" }[m[1] ?? m[2]] ?? (m[1] ?? m[2]).replace(/flash light/, "flashlight").replace(/^./, c => c.toUpperCase())}**. Another tap turns it back.`],
  [/^(?:(?:how (?:do|can) i|how to|help me) )?(?:(?:free|clear|clean) up|make|get|need) (?:some |more )*(?:space|storage|room)(?: on (?:my |the |this )?phone)?$|^(?:my |the )?phone is (?:almost |nearly )?full$/, "I can't delete anything on your phone. Its own Files app shows what can go: open *Files by Google*, tap the menu and then *Clean*. It lists large files, doubles and old downloads, and what you pick goes to the Trash first.\n\nOn some phones the app is called *My Files*."],
];
/** On the phone: the buttons to press, and that she reaches no files. "" for anything else. */
export function phoneReal(said, now = new Date()) {
  const text = flat(said).replace(RUN_UP, "").replace(POLITE, "");
  if (!text || text.length > 120) return "";
  for (const [words, answer] of PHONE) { const m = words.exec(text); if (m) return typeof answer === "function" ? answer(m) : answer; }
  const ask = fresh(text, text, now), own = parsePcRequest(said, {}, now);
  if (ask?.request?.count || ask?.reply && !LOST.test(text) && !FOLDER.test(text) && !RENAMES.test(text) && !DOUBLES.test(text)) return "";
  return ask || own?.place ? "I can't reach the files on this phone. Its own Files app finds them by name, shows your downloads, and can rename or delete them. I can read a file you add to our chat." : "";
}
