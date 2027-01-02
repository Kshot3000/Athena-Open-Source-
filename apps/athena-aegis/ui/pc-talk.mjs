/**
 * PC-REAL-2: the computer, the way people talk about it. pc-real.mjs reads what
 * is said about the files just found; this reads the rest:
 *
 *   "my computer is full", then "what can I delete", "is that a lot"
 *   "sort them by size", "zip it", "make it a pdf", "how much is it"
 *   "turn the volume up", then "a bit more", "mute it"
 *   "close Spotify", "what should I close", "shut it down in 30 minutes"
 *
 * Pure logic, no DOM and no model. Figures come from what the PC reported. What
 * she can't do is said, with the way to do it. The steps are those of Windows 11
 * from Microsoft's support pages, read 2027-01-02.
 */
import { RegExp, kept } from "./kept-pattern.mjs";
import { pcReal } from "./pc-real.mjs";
import { describeFind, fileSign, pick, sizeOf } from "./pc-work.mjs";

const LEAD = /^(?:(?:hey|hi|ok|okay|so|well|um+|uh|hmm+|and|but|oh|yes|yeah|no|now|then|please|athena|actually|sorry|thanks|great|cool|perfect|alright|all right|wait)[, ]+)+/, POLITE = /^(?:(?:can|could|would|will) you (?:please |just |maybe |also )?|(?:can|could|should) i (?:just )?(?=delete|close|unplug)|i (?:want|need|would like|d like) (?:you )?to |lets |please |just )+/;
const flat = text => String(text ?? "").toLowerCase().replace(/[’‘']/g, "").replace(/[“”"]/g, "").replace(/\s+/g, " ").trim().replace(/[?.!\s]+$/, "").replace(/,? (?:please|for me|thanks|thank you|athena)$/, "");
const PC = "(?:(?:my|the|this|our) )?(?:computer|pc|laptop|machine)", DISK = "(?:(?:my|the|this) )?(?:hard drive|hard disk|drive|c drive|ssd|disk|storage)";
const whole = body => kept(`^(?:${body})$`, ""), quote = file => `“${file.name}”`, where = file => (file.folder ? ` in ${file.folder}` : ""), list = files => files.map(file => `“${file.name}”`).join(", ").replace(/, ([^,]*)$/, " and $1");
const ONE = "(?:it|this|that|this one|that one|(?:the|this|that) (?:file|document|pdf|photo|picture|video|folder|one|spreadsheet)|them|those|these|them all|all of them)";
const GB = 1024 ** 3, READS = /\.(?:pdf|docx?|rtf|txt|md|csv|log)$/i, PICTURE = /\.(?:jpe?g|png|webp|bmp|heic|gif|tiff?)$/i, SETUP = /\.(?:exe|msi|msix)$/i, SOUND = /\.(?:mp3|wav|flac|m4a|ogg|aac|wma)$/i, FILM = /\.(?:mp4|mov|mkv|avi|wmv|webm|m4v)$/i;
const TASKS = "**Ctrl + Shift + Esc** opens Task Manager";

// ---- the room on the disk ----
const FULL = whole(`(?:${PC}|${DISK}) (?:is|s|says (?:its|it is)|says) (?:almost |nearly |completely |totally |so |too |getting )?full|(?:im|i am|${PC} is|were) (?:almost |nearly |running )?(?:out of|low on) (?:space|storage|disk space|room)(?: on ${PC})?|(?:i have|theres|there is|i got) (?:no|not enough|almost no|hardly any|very little) (?:space|storage|room|disk space)(?: left)?(?: on (?:${PC}|${DISK}))?|it says (?:my |the )?(?:disk|storage|drive|memory|computer) is (?:almost |nearly )?full|(?:(?:${PC}|windows|it) (?:says|shows|warns me about|keeps saying) )?(?:im |i have )?low (?:disk space|storage)(?: warning)?|(?:is )?my storage (?:is )?full`);
const HOGS = whole(`(?:so )?(?:what|which files?|which things)(?:s| is| are|re)? (?:all )?(?:tak(?:es|e|ing)|us(?:es|e|ing)|eat(?:s|ing)?|fill(?:s|ing)?|hogging)(?: up)? (?:(?:up|all|so|the|my|too|that|most|much|a lot of|of) )*(?:space|storage|room|disk|memory on (?:my|the) disk)(?: (?:on|in) (?:${PC}|${DISK}|here|there|it))?|where (?:did|has) all (?:my |the )?(?:space|storage) (?:go|gone)|what(?:s| is) (?:so big|making it (?:so )?full)|(?:show me |what are )?(?:the |my )?(?:biggest|largest) (?:things|stuff|ones)(?: on ${PC})?`);
const MAY_GO = whole(`what (?:can|could|should|may) (?:i|we) (?:safely )?(?:delete|remove|throw (?:away|out)|get rid of|clear|clean(?: up| out)?)(?: (?:from|on|off) (?:there|it|${PC}|${DISK}|my downloads))?|what(?:s| is) safe to (?:delete|remove)|what do(?:nt i| i not) need(?: any ?more)?|how (?:do|can) i (?:make|get) (?:some |more )*(?:space|room)(?: then)?|what now`);
const SAFE = whole(`(?:is it (?:safe|ok|okay|fine|bad) (?:to|if i) )?(?:can i |should i )?(?:delete|remove|throw away|get rid of) (${ONE}|the (?:first|second|third|fourth|last)(?: one)?|(?:the|my) [^,]{2,40}?)(?: safely)?`), ASKED_SAFE = /\b(?:is it (?:safe|ok|okay|fine|bad)|can i|should i|do i need)\b/, NEED = whole(`do i (?:still )?(?:really )?need (${ONE})`);
const A_LOT = whole("(?:is|was) (?:that|this|it) (?:a lot|much|enough|plenty|good|bad|ok|okay|normal|fine|little|low|not much|a problem)(?: (?:or not|for (?:a |my )?(?:computer|pc|laptop)|space|memory|storage))?|(?:do|will) i (?:need|have) (?:more|enough)(?: (?:space|memory|ram|storage))?|should i (?:worry|be worried)(?: about (?:that|it))?");
const LEFT_NOW = whole("(?:so )?(?:how much(?: (?:space|room|storage))?|what (?:space|room|storage)) (?:do i have|have i got|is (?:left|free|there)|did (?:that|it) (?:free|give))(?: (?:left|free|up|now|me))*|(?:did (?:that|it) help|is (?:that|it) (?:better|enough)(?: now)?|(?:check|measure|look)(?: it)? again|and now)");
const CLEARED = whole("(?:i )?(?:have )?(?:just )?(?:emptied|deleted|removed|cleaned(?: up| out)?|uninstalled|threw away|got rid of) (?:the |my |some |a few |a lot of |all |those |these |two |three |a |old |of )*(?:recycle bin|trash|bin|downloads?(?: folder)?|files?|stuff|programs?|apps?|games?|videos?|films?|movies|photos|pictures|installers?|them|it|that|those|these|everything)(?: (?:now|all|already|too))*");
// ---- what runs ----
const CLOSE = whole(`what (?:should|can|could) i (?:close|quit|shut|stop|turn off)|(?:what|which)(?: (?:program|app|one|programs|apps)(?: of them)?)?(?:s| is| are)? (?:us(?:es|ing)|tak(?:es|ing)|eat(?:s|ing)|slowing|hogging)(?: up)? .{0,20}?\\b(?:memory|ram|cpu|${PC}(?: down)?|it down|the most)|(?:what|which)(?: programs| apps| things)?(?:s| is| are|re) (?:running|open)(?: (?:right now|on ${PC}|in the background))?`);
const SHUT = kept("^(?:close|quit|exit|shut|kill|end)(?: down)? (?:the |my )?(.{2,40}?)(?: (?:app|program|window|again|now))*$", ""), NOT_A_PROGRAM = /\b(?:chat|conversation|page|this|tabs?|list|notes?|game|timer|alarm|garage|door|window|windows|blinds|curtains|book|studio|music|radio|account|deal|meeting|recorder|metronome|athena|you|menu|settings|world|globe|map|everything|all|lid|eyes?|mouth|gap|loop|valve|water|gas|store|shop)\b/;
const APPS_HERE = whole(`(?:what|which) (?:apps|programs|software|applications)(?: (?:do i have|have i got|are (?:there|installed|on ${PC})|can you open|is (?:installed|on ${PC})))(?: (?:installed|on ${PC}|here))*|(?:show(?: me)?|list)(?: all)? (?:my |the )?(?:installed )?(?:apps|programs|software)(?: on ${PC})?|whats (?:installed|on) (?:on )?${PC}`);
const INSTALL = kept(`^(?:(?:download and )?install|download|get me|put) (?:the |an? |some )?(.{2,40}?)(?: (?:app|program))?(?: (?:for me|on ${PC}|again|then))*$`, ""), PROGRAM = /^(?:it|that|this|photoshop|google chrome|chrome|firefox|zoom|spotify|discord|steam|word|excel|powerpoint|(?:microsoft )?office|whatsapp|telegram|vlc|itunes|skype|teams|slack|minecraft|roblox|fortnite|obs|gimp|blender|audacity|adobe(?: reader| acrobat)?|acrobat|netflix|notion|dropbox|onedrive|google drive|libreoffice|openoffice|notepad\+\+|7-?zip|winrar|python|java|brave|opera|edge|signal|messenger|epic games?(?: launcher)?)$/;
const BROWSER = whole("(?:open|start|launch)(?: up)? (?:my |the |a |your )?(?:web ?)?(?:browser|internet|web)(?: browser| explorer)?|(?:go|get me|take me) (?:on|to|on to|onto) the (?:internet|web)");
// ---- the PC itself ----
const AGE = whole(`how old is (?:${PC})|(?:when (?:was|did) (?:${PC}|i (?:buy|get) (?:${PC}))(?: made| built| bought)?|what (?:year|age) is (?:${PC}))(?: from)?`);
const PARTS = whole(`(?:what|which) (?:(?:version of )?windows(?: version)?|processor|cpu|graphics card|gpu|video card|model|kind of (?:computer|pc|laptop)|(?:computer|pc|laptop)|motherboard)(?: (?:do i have|have i got|is (?:this|it|that|${PC}|in (?:${PC}|it|here))|am i (?:on|running|using)|does (?:${PC}) have))?|(?:what are |show me )?(?:the |my )?(?:specs|system information)(?: of (?:${PC}))?|(?:do i have|am i (?:on|running|using)|is this) windows (?:10|11)`);
const GUARD = whole(`do i (?:really |still |even )?need (?:an? |any )?(?:anti-?virus|virus (?:protection|scanner|software)|norton|mcafee)(?: (?:program|software|on ${PC}))?|(?:is (?:${PC}) (?:safe|protected|secure)|am i protected(?: from viruses)?|(?:what|which) anti-?virus (?:should i (?:get|use|have)|do i have))`);
const SLEEP = whole(`(?:put|send) (?:it|${PC}|this)(?: back)? (?:to|into) sleep|make (?:it|${PC}) (?:go to )?sleep`), RESTART = whole("(?:restart|reboot|shut ?down|turn off) it(?: (?:now|again))?|shut it (?:down|off)(?: now)?|turn it off(?: now)?"), LOCK = whole("lock it(?: (?:now|up))?");
const LATER = kept(`^(?:shut(?: ?down)?|turn off|switch off|power off|restart) (?:it|${PC}|the whole thing)?(?: (?:down|off))? ?(?:in|after) (an?|one|half an|two|three|four|\\d{1,3}) (minutes?|mins?|hours?)$`, ""), LATER_AT = kept(`^(?:shut(?: ?down)?|turn off|switch off|power off|restart) (?:it|${PC})(?: (?:down|off))? (?:at|when|once|after|tonight) .{1,30}$`, "");
const USB_SAFE = whole("(?:is (?:it|my (?:usb|stick|usb stick|flash drive|thumb drive|drive)) safe to|can i(?: just)?|is it (?:ok|okay|safe) to) (?:pull|take|unplug|remove)(?: (?:it|out|my|the|usb|stick|flash|thumb|drive|sd card))*");
// ---- volume ----
const MORE = whole("(?:(?:make (?:it|that) |turn (?:it|that) |go |put it )?(?:up |even |still |just )?)?(?:(?:a )?(?:bit|little|tiny bit|touch)(?: bit)? )?(?:more|louder|higher|up|up more)(?: (?:please|again|still|a bit|a little|more))*|(?:its |thats |it is |still |i |way )*(?:still )?(?:too (?:quiet|low|soft)|cant hear(?: (?:it|anything|you))?|not loud enough)(?: still)?|again"), LESS = whole("(?:(?:make (?:it|that) |turn (?:it|that) |go |put it )?(?:even |still |just )?)?(?:(?:a )?(?:bit|little|tiny bit|touch)(?: bit)? )?(?:less|quieter|lower|softer|down|down more)(?: (?:please|again|still|a bit|a little|more))*|(?:its |thats |it is |still |way )*(?:too (?:loud|high|much)|not so loud)(?: now)?");
const MUTED = whole("(?:mute|silence)(?: (?:it|that))?|(?:turn|switch) (?:it|that) off|no sound|off|sound off|all the way down"), LOUD = whole("unmute(?: (?:it|that))?|(?:turn|switch) (?:it|that)(?: back)? on|(?:sound )?back on|on again|sound on"), LEVEL = kept("^(?:(?:set|put|turn|make|bring) (?:it|that) (?:(?:up|down) to |to |at )?|to |at (?=\\d{1,3} ?(?:%|percent)))?(?:(\\d{1,3}) ?(?:%|percent)?|(half|halfway|max|maximum|full(?: volume| blast)?|all the way(?: up)?|the max))$", "");
// ---- files just found ----
const SORT = whole(`(?:sort|order|arrange|list|put|show)(?: me)? (?:${ONE} )?(?:(?:in order )?(?:by|of) |from )?(?:the )?(?:(size|biggest(?: (?:first|to smallest))?|largest(?: first)?|smallest(?: (?:first|to biggest))?)|(date|newest(?: (?:first|to oldest))?|latest(?: first)?|oldest(?: (?:first|to newest))?|day|time)|(name|alphabetically|alphabetical(?: order)?|a to z))(?: order)?|(?:the )?(?:(biggest|largest|smallest)|(newest|latest|oldest)) (?:ones? )?first`);
const COPY = whole(`(?:make|create) (?:me )?(?:a |another )?(?:copy|duplicate)(?: of ${ONE})?|(?:copy|duplicate) (?:${ONE})`), ZIP = whole(`zip(?: up)? (?:${ONE})(?: up)?|(?:compress|pack) (?:it|them|that|those|these|this)(?: up)?|make (?:${ONE}) a zip(?: file)?|put (?:${ONE}) in a zip(?: file)?`), TO_PDF = whole(`(?:make|turn|convert|save|change|export) (${ONE}) (?:(?:in)?to |as )?(?:a )?pdf(?: file)?`), TO_WORD = whole(`(?:make|turn|convert|save|change) (${ONE}) (?:(?:in)?to |as )?(?:a )?word(?: (?:file|document|doc))?`);
const WALL = whole(`(?:use|set|make|put) (${ONE}|one(?: of (?:them|these|those))?|the .{2,40}?) (?:(?:as|to|on) )?(?:my |the )?(?:wallpaper|(?:desktop |screen )?background|desktop picture|lock ?screen)`), BIGGER = whole("(?:make|show)(?: me)? (?:them|it|the pictures|the photos) (?:bigger|larger|in (?:big|large))|(?:can|let) (?:i|me) see (?:them|the pictures|the photos|what they look like)|show me (?:the )?(?:thumbnails|previews?)");
const FROM = whole(`where (?:did|does) (${ONE}) come from|who (?:sent|made|wrote|put) (${ONE})(?: (?:to me|there|here))?|how did (${ONE}) get (?:there|here)`), RIGHT = whole("(?:(?:thats|that is|its|this is|yes thats|there) (?:it|the one|the right one|what i (?:was looking for|need|needed|wanted|meant))|(?:thats|this is) the one i (?:need|want|meant|was looking for)|i found it|you found it|bingo)(?: (?:great|thanks|perfect))?");
const FOLDER = whole(`(?:open|show(?: me)?|take me to|go to) (?:up )?(?:the|that|its|this) (?:folder|location|place)(?: (?:it(?:s| is) in|where it is|with it|please))?|show (?:me )?(?:${ONE}) in (?:the|its) folder|(?:take me|go) there`), GROUP = kept("^(?:move|put|copy|drag|gather|collect) (?:them|those|these|all of them|them all|all of those|everything)(?: all)? (?:in|into|to|on|onto) (?:an? |one |the |my |another )?(?:new |same |one )?(.{2,40})$", "");
const WAS_A = kept("^(?:i think |i believe |maybe |probably )?(?:it|the file|that one)(?:s| is| was| must be| should be| has to be| might be) (?:an? |one of (?:my|the) )?((?:word|excel|pdf|text|power ?point|picture|photo|image|video|spreadsheet|presentation|sound)s?(?: (?:document|doc|file|one|sheet|presentation)s?)?)$", "");
const INSIDE = whole("how much (?:is|was|does|did) (?:it|that|this|that one|this one|the (?:last|first|second|third|newest|latest) one)(?: (?:for|cost|altogether|in total|say|come to))?|(?:whats|what is|what was) (?:the |its )(?:total|amount|price|rent|balance|due date|deadline|address|phone number|account number|invoice number|sum|deposit|end date|start date)(?: (?:on|in|of) (?:it|that|there))?|when (?:is|was|does|do|did) (?:it|that|this|i) (?:due|end|expire|run out|start|begin|have to (?:pay|move out))|who (?:signed|wrote|is|sent|made) (?:it|that) ?(?:from|for|by|to|signed by)?|how (?:long|many pages) (?:is|does|has) (?:it|that)(?: (?:last|run|go|have|for))?|am i allowed to .{3,60}|(?:whats|what is) the (?:main|important) (?:point|part|thing)s?(?: (?:of|in) (?:it|that))?|does it (?:say|mention) .{2,60}|what does it say(?: .{2,60})?");
// ---- beginning a search ----
const PAPERS = "(?:rental |car |apartment |house |work |employment |phone )?(?:lease|contract|birth certificate|marriage certificate|tax (?:return|papers|forms?)|taxes|w-?2s?|1099s?|insurance (?:papers|policy|card)|bank statements?|warranty|title deed|deed|diploma|transcripts?|medical records|vaccination (?:card|record)|passport (?:scan|copy|photo)|receipts?|boarding pass|pay ?stubs?|payslips?|manual)", NEED_PAPER = whole(`(?:i need|i want|get me|give me|wheres|where is|do i have|i cant find|pull up) (?:to (?:find|see) )?(?:my |our |a copy of my )(${PAPERS}(?: (?:from|for) .{2,30})?)`);
const PICTURES = kept("^(?:find|look for|search for)(?: me)? (?:all )?(?:(?:the|my|some|our) )?(?:photos?|pictures?|pics|images?|videos?) (?:of|from|with|at|taken (?:at|in)) ((?:the|my|our|me|us|last|this|yesterday|today|christmas|easter|thanksgiving|halloween|new years)\\b.{0,40})$", ""), OLD_ONES = whole("(?:find|show(?: me)?|what are|list|are there(?: any)?) (?:me )?(?:the |my |any )?(?:old|unused|useless|unneeded) (?:files|stuff|things|junk|downloads|documents)(?: (?:i|that i|which i) .{3,40}| on .{3,20})?|(?:find|show)(?: me)? (?:files|things|stuff) i (?:dont|no longer|never) (?:need|use|open)(?: any ?more)?|(?:find|show)(?: me)? (?:the )?files i havent (?:used|opened|touched) in .{3,20}");
const DOUBLES = whole("(?:do i have|are there|find|show me|look for|delete|remove|get rid of) (?:all )?(?:any |the |my )?(?:duplicates?|doubles?|copies of the same (?:file|photo|picture)s?)"), DELETE_ONE = kept("^(?:delete|remove|trash|erase|get rid of) (?:the|my|that|this|all the) (.{2,40}?) (?:file|folder|pdf|document|photo|picture|video|installer|download|program file)s?$", "");
const OPEN_DOCS = whole("open (?:up )?(?:my |the )documents(?: folder)?"), HERE_FOLDER = kept("^(?:make|create|add|start)(?: me)? (?:an? |another )?(?:new )?(?:sub)?folder(?: (?:in|on) (?:there|it|here))?(?: (?:called|named|for) (.{1,40}?))?(?: (?:in|on) (?:there|it|here))?$", "");
// ---- after steps she gave ----
const DO_IT = whole("(?:(?:can|could|cant|will|why dont|would) you )?(?:do (?:it|that)|press (?:it|that|them)|change (?:it|that))(?: (?:for me|yourself|then|instead))*|you do it"), LOST = whole("(?:i (?:dont|cant|do not) (?:see|find) (?:it|that|them|any of (?:it|that))|(?:its|thats|it is) not there|where is that(?: exactly)?|i cant find (?:the (?:page|setting|button)|it there)|(?:that|it) (?:looks|is) different (?:here|on mine))(?: anywhere)?"), WENT = whole("(?:so )?where (?:did|does|do) (?:it|they|that|the (?:picture|screenshot|video|recording|file)) (?:go|end up|get saved|land)|where (?:is|are) (?:it|they|that|the (?:picture|screenshot|video|recording)|my screenshots?)(?: saved| stored| now)?|where do i find (?:it|them|that)");

const number = word => ({ a: 1, an: 1, one: 1, "half an": .5, two: 2, three: 3, four: 4 })[word] ?? Number(word);
const share = (free, all) => free / all;
const CLEAN = { order: "how do i free up space" };
/** What may go and what may not, with the files she just found named where they fit. */
function mayGo(here) {
  const rows = here?.all ?? [], setups = rows.filter(file => SETUP.test(file.name)).slice(0, 3), films = rows.filter(file => FILM.test(file.name) && file.size > 2e8).slice(0, 3);
  return `Look at these first:\n\n1. The **Recycle Bin**. What lies in it still takes up room.\n2. **Installers** in Downloads (.exe and .msi), once the program is installed.${setups.length ? ` Of what I found: ${list(setups)}.` : ""}\n3. **Films and big videos** you have seen, or keep somewhere else.${films.length ? ` Of what I found: ${list(films)}.` : ""}\n4. Programs you no longer use: Settings, Apps, Installed apps.\n\nSettings, System, Storage, **Cleanup recommendations** shows large and unused files and programs, and how much room each would give back. Leave the folders *Windows*, *Program Files* and *AppData* alone. I never delete anything myself.`;
}
/** Whether that one file can go, from its kind alone. */
function fine(file) {
  const is = `${quote(file)}${where(file)} is ${sizeOf(file.size)}.`;
  return SETUP.test(file.name) ? `${is} It is an installer. Once its program is installed you can delete it, and get it again from the same website.` : PICTURE.test(file.name) || FILM.test(file.name) ? `${is} Nothing in Windows needs it, so only you can say. If it is the only copy you have, save it somewhere else first.` : `${is} Nothing in Windows needs a file like this. Whether you do, I can't tell: open it once before you decide.`;
}
const HOW_TO_DELETE = " To delete it, say “open its folder”, click it once and press the Delete key.";
/** "Is that a lot", of what was just measured. */
function much({ about, s }) {
  if (about === "space" && s?.disk_bytes && s.disk_free_bytes !== null) { const part = share(s.disk_free_bytes, s.disk_bytes), free = s.disk_free_bytes / GB; return free < 15 || part < .1 ? "It is little. Windows wants some room for updates and gets slow without it. Keep 20 GB or more free. Say “what’s taking up space” and we look at the biggest files." : free < 50 ? "It is enough for everyday use, but large games or videos fill it soon." : "It is plenty. Nothing has to go."; }
  if (about === "memory" && s?.memory_bytes) { const all = Math.round(s.memory_bytes / GB); return all < 7 ? `${all} GB in all is little today. A few browser tabs fill it. Close what you don't use.` : all < 15 ? `${all} GB in all is enough for the web, letters and videos. With many tabs or a game it gets tight.` : `${all} GB in all is good for nearly everything.`; }
  if (about === "battery" && s?.battery_percent != null) return s.battery_percent < 25 && !s.plugged_in ? "It is low. Plug it in soon." : "It is fine for now.";
  if (about === "since" && s?.up_seconds) return s.up_seconds > 7 * 86400 ? "It is long. A restart once a week keeps Windows quick." : "It is fine. Once a week is enough.";
  return "";
}

/**
 * @param {string} said
 * @param {{ here: object|null, told: object|null, now?: Date }} ctx `here`: the files still spoken of, as for pcReal; `told`: what her last answer about the PC was: { kind: "state", about, s } | { kind: "volume" } | { kind: "howto", asked, page } | { kind: "tidy" } | { kind: "app", name }
 * @returns {null | { reply, file?, files?, keep?, page? } | { request } | { read } | { pc } | { order }}
 *   an answer, a search or an opening, a file to read, something measured or set (this-pc.mjs), or a question for pc-howto.mjs
 */
export function pcTalk(said, { here = null, told = null, now = new Date() } = {}) {
  const line = flat(said).replace(LEAD, ""), text = line.replace(POLITE, ""); if (!text || text.length > 140 || /\n/.test(String(said).trim())) return null;
  return (told && afterAnswer(text, line, told, here, said)) || (here?.found.length && aboutFiles(text, line, said, here, now)) || anyTime(text, line, here, now, told?.kind === "room" || told?.kind === "state" && /^(?:space|slow|health)$/.test(told.about) || here?.sought === "biggest files");
}

function afterAnswer(text, line, told, here, raw) {
  let m;
  if (told.kind === "volume" && !told.back && !/^(?:and \d|(?:cool|calm) down|no more)/.test(flat(raw))) {
    const small = /\b(?:bit|little|tiny|touch)\b/.test(text) ? 6 : 12;
    if (m = LEVEL.exec(text)) { const to = m[1] ? Number(m[1]) : /half/.test(m[2]) ? 50 : 100; return to <= 100 ? { pc: { do: "volume", to } } : null; }
    // "A bit more", after she turned it down, is a bit more down.
    if (/^(?:and |even |still |just )?(?:(?:a )?(?:bit|little|tiny bit|touch)(?: bit)? )?more$/.test(text) || text === "again" && told.by) return { pc: { do: "volume", by: told.by < 0 ? -small : small } };
    if (MORE.test(text)) return { pc: { do: "volume", by: small } }; if (LESS.test(text)) return { pc: { do: "volume", by: -small } };
    if (MUTED.test(text)) return { pc: { do: "volume", mute: true } }; if (LOUD.test(text)) return { pc: { do: "volume", mute: false } };
  }
  if (["state", "room"].includes(told.kind) && (told.kind === "room" || /^(?:space|slow|health)$/.test(told.about)) && (CLEARED.test(text) || LEFT_NOW.test(text))) return { pc: { do: "state", about: "space" } };
  if (told.kind === "state" && /^(?:slow|health|since)$/.test(told.about) && /^i (?:have )?(?:just )?(?:restarted|rebooted)(?: (?:it|my (?:computer|pc|laptop)|the (?:computer|pc|laptop)))?(?: already)?$/.test(text)) return { pc: { do: "state", about: "slow" } };
  if (told.kind === "state") {
    if (A_LOT.test(text)) { const reply = much(told); if (reply) return { reply, keep: true }; }
    if (/^(?:why|how come|what(?:s| is) using (?:it|so much|all (?:of )?(?:it|that))|what(?:s| is) in it)$/.test(text) && told.about === "space") return { request: HOG_SEARCH };
    if (/^(?:still slow|its still slow|that didnt help|what else(?: can i do)?|and (?:now|then)|i did (?:that|all that)(?: already)?)$/.test(text) && /^(?:slow|health)$/.test(told.about)) return { reply: `Then look for the one program that takes it all:\n\n1. ${TASKS}. Click **CPU**, then **Memory**: the busiest stands at the top.\n2. Programs that start with Windows slow it down all day. Settings, Apps, **Startup** switches them off.\n3. Settings, **Windows Update**: a half-finished update works in the background until you restart.`, page: "startup" };
  }
  if (["state", "howto"].includes(told.kind) && (told.kind === "state" || /\b(?:computer|pc|laptop|sleep|restart|shut|lock)\b/.test(told.asked ?? ""))) {
    if (SLEEP.test(text)) return { order: "how do i put my computer to sleep" }; if (RESTART.test(text)) return { order: "how do i restart my computer" }; if (LOCK.test(text)) return { order: "how do i lock my computer" };
  }
  if (told.kind === "howto") {
    if (WENT.test(text)) { if (/screen ?shot|print ?screen|snip/.test(told.asked)) return { reply: "It is in **Pictures**, in the folder **Screenshots**. It is copied as well, so **Ctrl + V** puts it into a letter or an email. Say “show my last screenshot”, and I look for it.", keep: true }; if (/record|film/.test(told.asked)) return { reply: "It is in **Videos**, in the folder **Screen Recordings**.", keep: true }; }
    if (DO_IT.test(text)) return { reply: told.page ? "Windows lets only you change that. I can bring you to the page: say “open it”." : "I can't press keys or buttons for you, so nothing happens behind your back. Take it one step at a time, and tell me where you get stuck.", keep: true };
    if (LOST.test(text) && told.page) return { reply: "Say “open it”, and I open the page for you. Then look for the words I gave you, a little further down if need be.", keep: true };
  }
  if (told.kind === "tidy" && /^(?:where (?:did|are) (?:they|my files|everything|it all)(?: go| now| gone)?|what did you (?:do|move)|where is everything)$/.test(text)) return { reply: `They are in the same folder as before, one level down, in folders named after their kind or month. Say “open my ${(told.folder ?? "downloads").toLowerCase()}” to see them, or “undo that tidy” and everything goes back.`, keep: true };
  if (told.kind === "tidy" && /^what (?:did|will|would|do) you (?:delete|remove|throw (?:away|out))(?:d)?$|^(?:did|do|will) you delete (?:anything|something|any of (?:it|them))$/.test(text)) return { reply: "Nothing. I only move files into folders, and I never delete any.", keep: true };
  if (told.kind === "missing" && /^(?:(?:download|install|get) (?:it|that)|(?:where|how) (?:do|can) i (?:get|download|install) (?:it|that))(?: (?:then|now))?$/.test(text)) return { reply: getIt(told.name), keep: true };
  if (told.kind === "place" && (m = HERE_FOLDER.exec(text))) return newFolder(m);
  if (told.kind === "app" && /^(?:close|quit|exit|shut) (?:it|that)(?: (?:again|down|now))?$/.test(text)) return { reply: shutWords(told.name), keep: true };
  return null;
}
const getIt = name => `I can't install programs. Get ${title(name)} from its maker's own website, or from the **Microsoft Store** on your PC: press **Start**, type *Store*, open it and search for it there. Stay away from other download pages, they often add things you don't want. Once it is installed, “open ${title(name)}” works here.`;
const newFolder = m => ({ reply: `I can't make an empty folder. In the folder window press **Ctrl + Shift + N**, type ${m[1] ? title(m[1].trim()) : "its name"} and press Enter.`, keep: true });
/** What she says when a program she knows by name is not on this PC. "" for words that may be ordinary chat. */
export const notHere = what => { const name = flat(what).replace(/^(?:the|my) /, "").replace(/ (?:app|program)$/, ""); return PROGRAM.test(name) && !/^(?:it|that|this)$/.test(name) ? `I can't find ${title(name)} on this PC. If it goes by another name, tell me that one. If it isn't installed yet, say “install it”, and I tell you where to get it.` : ""; };
/**
 * A question about the plan that waits for a yes. The card stays, and nothing is
 * done. "" for everything else, which still counts as a no.
 */
export function planAsked(said, look) {
  const text = flat(said).replace(LEAD, ""); if (!look || text.length > 80) return "";
  if (look.groups && /^(?:what|which)(?: files?| ones| things)? (?:will|would|do|are|did) you (?:going to )?(?:move|do|delete|moving)|^what (?:happens|goes where)|^where (?:will|do|are) they go/.test(text)) return "It is all on the card: each file, under the folder it goes to. Nothing moves before you press the button.";
  if (look.groups && /\b(?:deleted?|lose|lost|gone|safe)\b/.test(text) && /^(?:will|do|does|is|are|can|what)\b/.test(text)) return "Nothing is deleted. The files only move into folders, and “undo that tidy” puts them all back.";
  if (look.groups && /^(?:can|could) (?:i|you) (?:undo|take back|put back|reverse) (?:it|that|them|this)(?: back)?(?: (?:later|again|after(?:wards)?))?$/.test(text)) return "Yes. Say “undo that tidy” afterwards, and every file goes back where it was.";
  if (/^(?:what|why) (?:is|do you need|does) (?:this|that|it)|^what do i (?:do|press)(?: now)?$|^(?:why|what now|what does (?:this|that|it) mean)$/.test(text)) return look.groups ? "This is my plan for the folder. I move the files when you press the button, or leave everything as it is when you say no." : `I open ${look.open} when you press the button. Nothing else happens.`;
  return "";
}
/** The file that was opened by its name, as the search gives it, so that "what does it say" and "where is it" know it. Looks only where she may look already. */
export async function openedRow(invoke, look) {
  const found = await invoke("tool_find_files", { request: (({ loose, over, ...search }) => search)(describeFind(look.open.replace(/\.[^.]+$/, ""))) });
  return found?.files?.find(file => file.name === look.open && file.folder === look.place) ?? null;
}
const HOG_SEARCH = { action: "find", description: "biggest files" };
const title = name => name.replace(/\b[a-z]/g, letter => letter.toUpperCase());
const shutWords = name => `I can open programs, but not close them. Click the X at the top right of ${name ? `${title(name.replace(/^(?:the|my) /i, ""))}, or click its window and press **Alt + F4**` : "its window, or press **Alt + F4** while it is in front"}.\n\nIf it does not react: ${TASKS}. Click it there, then **End task**. What was not saved is lost then.`;

const NOT_THAT = /^not (?:that|this)(?: one)?,? (?:but |i mean )?(?=the |my )/, WHAT_OF = /^(?:what|how) about (?:the |that |this |my )((?:[\w-]+ ?){1,4})$/;
/** The files a word or a kind picks out of those she found. */
const fitting = (what, files, now) => { const want = describeFind(what, now), words = flat(what).split(" ").filter(word => word.length > 2); const named = files.filter(file => words.some(word => word !== "day" && file.name.toLowerCase().split(/[^\p{L}\p{N}]+/u).some(part => part.startsWith(word)))); return named.length ? named : want.types.length ? files.filter(file => want.types.includes(fileSign(file.name).letters.toLowerCase())) : []; };
function aboutFiles(text, line, said, here, now) {
  let m;
  if (NOT_THAT.test(line)) { const rest = line.replace(NOT_THAT, ""); return pcReal(rest, here, now) ?? pcReal(rest.replace(/^the newer/, "the newest").replace(/^the older/, "the oldest").replace(/^the bigger/, "the biggest").replace(/^the smaller/, "the smallest").replace(/^(?:the )?other one$/, "the second one"), here, now); } const file = here.file ?? here.found[0], several = here.all.length > 1, all = here.all, every = /\b(?:them|those|these|all)\b/.test(text) && several;
  if (m = SORT.exec(text)) { m[1] ??= m[4]; m[2] ??= m[5];
    if (!several) return { reply: `There is only one: ${quote(file)}.`, file };
    const small = /small/.test(m[1] ?? "") && !/to small/.test(m[1]), old = /^old/.test(m[2] ?? ""), rows = [...all].sort((a, b) => (m[1] ? (small ? a.size - b.size : b.size - a.size) : m[2] ? (old ? 1 : -1) * ((a.came ?? a.modified) - (b.came ?? b.modified)) : a.name.localeCompare(b.name, undefined, { numeric: true })));
    return { reply: `${m[1] ? (small ? "The smallest" : "The biggest") : m[2] ? (old ? "The oldest" : "The newest") : "From A to Z"}${m[3] ? "" : " first"}.${here.total > all.length ? ` These are ${all.length} of ${here.total}.` : ""}`, files: rows, sought: here.sought };
  }
  if (RIGHT.test(line) || RIGHT.test(text)) return { reply: `Good. ${quote(file)} is${where(file)}. Say “open it”${READS.test(file.name) ? ", “what does it say”" : ""} or “open its folder”.`, file };
  if (FOLDER.test(text) && file.folder) return { request: { action: "open", what: file.folder, sure: true } };
  if (several && ((m = WAS_A.exec(text)) || (m = WHAT_OF.exec(text)))) { const left = fitting(m[1], all, now); if (left.length && left.length < all.length) return left.length === 1 ? { reply: `That is ${quote(left[0])}${where(left[0])}, ${sizeOf(left[0].size)}. Say “open it” to see it.`, file: left[0], show: true } : { reply: `${left.length} of them.`, files: left, sought: here.sought }; }
  if (COPY.test(text) && !here.read) return { reply: `I can't copy files. Say “open its folder”, click ${quote(file)} once, then press **Ctrl + C** and **Ctrl + V**. The copy stands beside it.`, file };
  if (ZIP.test(text) && !/folder/.test(text) && !(/^compress/.test(text) && /\.pdf$/i.test(file.name) | PICTURE.test(file.name))) return { reply: `I can't pack files myself. Say “open its folder”, ${every ? "mark the files with **Ctrl** held down, then click one of them" : `click ${quote(file)}`} with the right mouse button: **Show more options**, **Send to**, **Compressed (zipped) folder**. The zip file appears beside it.`, file };
  if (TO_PDF.test(text) && !here.read) return /\.pdf$/i.test(file.name) ? { reply: `${quote(file)} is a PDF already.`, file } : { reply: `Say “open it”, then press **Ctrl + P** in the program that shows it and choose **Microsoft Print to PDF** as the printer. You pick the name and the folder after that.`, file };
  if (TO_WORD.test(text) && !here.read && /\.pdf$/i.test(file.name)) return { reply: `I can make a Word file out of a PDF, once it is in our chat. Press + beside the Ask box, then “Ask about a document”, choose ${quote(file)}${where(file)}, and say “turn it into a Word file”.`, file };
  if ((m = WALL.exec(text)) && all.some(each => PICTURE.test(each.name))) { const at = all[pick(m[1].replace(/^one.*/, "the first one"), all.length, all.indexOf(file))], one = PICTURE.test(at?.name ?? "") ? at : PICTURE.test(file.name) ? file : all.find(each => PICTURE.test(each.name)); return { reply: `Say “open its folder”, click ${quote(one)} with the right mouse button and choose **Set as desktop background**.`, file: one }; }
  if (/^(?:play|watch|listen to|start|run) (?:it|that|this|the (?:video|song|film|movie|clip))$/.test(text) && (FILM.test(file.name) || SOUND.test(file.name))) return { request: { action: "open", what: file.path, sure: true } };
  if (/^how long (?:is|does) (?:it|that|the (?:video|song|film|movie|clip))(?: (?:last|go|run))?$/.test(text) && (FILM.test(file.name) || SOUND.test(file.name))) return { reply: `That I can't see from outside. ${quote(file)} is ${sizeOf(file.size)}. Say “open it”, and the player shows how long it runs.`, file };
  if (/^how many(?: in all| total)?$/.test(text)) return { reply: `${Math.max(here.total ?? 0, all.length)} file${Math.max(here.total ?? 0, all.length) === 1 ? "" : "s"}.`, keep: true };
  if (/^(?:is|are) (?:it|that|this|they|the file|that file|this file)(?: file| one)? (?:an? )?(?:virus|safe(?: to open)?|dangerous|ok to open|okay to open|malware|infected|clean)(?: or not)?$/.test(text)) return { reply: `I can't look inside for that. Windows can: say “open its folder”, click ${quote(file)} with the right mouse button and choose **Scan with Microsoft Defender**. You may find it under *Show more options*.${SETUP.test(file.name) ? " It is a program, so open it only if you know where it came from." : ""}`, file };
  if (BIGGER.test(text) && PICTURE.test(file.name)) return { reply: "Say “open its folder”. There **Ctrl** and the mouse wheel makes the pictures as large as you like. Or say “open the first one”.", file };
  if (FROM.test(text)) return { reply: `That I can't see. What I know: ${quote(file)} is${where(file)}, ${sizeOf(file.size)}, last changed on ${new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric" }).format(file.modified)}.${/^Downloads/.test(file.folder ?? "") ? " It lies in Downloads, so it most likely came from a website or an email." : ""}`, file };
  if ((m = SAFE.exec(text)) && ASKED_SAFE.test(line) || (m = NEED.exec(text))) { const at = new RegExp(ONE).test(m[1]) ? file : all.find(each => m[1].split(" ").filter(word => word.length > 3).some(word => each.name.toLowerCase().includes(word))) ?? file; return { reply: fine(at) + HOW_TO_DELETE, file: at }; }
  if ((m = GROUP.exec(text)) && several && !/[:,]/.test(text) && /\b(?:folders?|documents|downloads|desktop|pictures|videos|music|usb|stick|drive|sd card|onedrive|dropbox|called|named)\b/.test(text)) {
    const places = [...new Set(all.map(each => each.folder))];
    return { reply: `I can't move files I picked one by one. Say “open its folder”, hold **Ctrl** and click each one, press **Ctrl + X**, open the other folder and press **Ctrl + V**.${places.length > 1 ? ` They lie in ${places.length} folders.` : ""}\n\nA whole kind I can move for you: say “put the PDFs in my downloads into a Taxes folder”.`, keep: true };
  }
  // What stands in the file is read by her model, out of the file itself.
  if (!here.read && INSIDE.test(text) && READS.test(file.name) && (!several || here.file)) return { read: { path: file.path, question: String(said).slice(0, 300) }, file };
  if (!here.read && INSIDE.test(text) && several && !here.file && /\b(?:it|that|one)\b/.test(text)) return { reply: `Which one do you mean? Say “the first one”, or a word from its name.`, keep: true };
  return null;
}

const LOOK_IN = kept("^(?:look|search|check|try)(?: (?:in|on|through))? (?:my |the )?(downloads|documents|desktop|pictures|videos|music)(?: folder)?(?: (?:too|as well|instead|also))?$", ""), DID_I = kept("^(?:what|which) (files?|documents?|photos?|pictures?|pdfs?|spreadsheets?|videos?|things) (?:did i|have i) (?:change|edit|work on|open|save|download|make|create|take|changed|edited|worked on|opened|saved|downloaded|made|created|taken)(?: on)? (.{3,30})$", "");
const JUST_GOT = whole("(?:find|show(?: me)?|whats|what is|where is|get)(?: me)? (?:the )?(?:newest|latest|last|most recent) (?:thing|file|one|stuff) (?:that )?i(?: have)? (?:just )?(?:downloaded|got|saved)"), FOLDER_NAMED = kept("^(?:put|move|gather|collect|sort) (?:all |every )?(?:of )?(?:(?:my|the) )?(pdfs?|photos?|pictures?|videos?|documents?|spreadsheets?|word (?:files|documents)|installers|songs|music|.{2,20} files) (?:in|into|to) (?:an? |one |the )?(?:new )?folder (?:called|named) (.{1,40})$", "");
function anyTime(text, line, here, now, roomy) {
  let m;
  if (here?.sought != null && (m = LOOK_IN.exec(text))) return { request: { action: "find", description: `${here.sought.replace(/^my (?:downloads|documents|desktop|pictures|videos|music)$/, "").replace(/ (?:in|on) (?:my |the )?(?:downloads|documents|desktop|pictures|videos|music)\b.*/i, "")} in my ${m[1]}`.trim().replace(/^in /, "") } };
  if (m = DID_I.exec(text)) { const description = `${m[1] === "things" ? "files" : m[1]} from ${m[2]}`, want = describeFind(description, now); if (want.after || want.before) return { request: { action: "find", description } }; }
  if (JUST_GOT.test(text)) return { request: { action: "find", description: "the newest file in my downloads" } };
  if (/^how many files (?:do i have|are there|have i got)(?: (?:in all|in total|on (?:my|the|this) (?:computer|pc|laptop)))*$/.test(text)) return { reply: "Tell me which ones, and I count them: “how many PDFs do I have”, “how many photos from last year”, “how many files in my downloads”." };
  if (m = FOLDER_NAMED.exec(text)) return { reply: `Where are they now? Say “put the ${m[1].replace(/^pdf/, "PDF")} in my downloads into a ${title(m[2])} folder”. It works in Documents, Pictures and on the Desktop too. I show you the whole list before anything moves.` };
  if (FULL.test(text) || FULL.test(line)) return { pc: { do: "state", about: "space" } };
  if (HOGS.test(text)) return { request: HOG_SEARCH };
  if (MAY_GO.test(text) && (/\b(?:delete|computer|pc|laptop|drive|disk|downloads)\b/.test(text) || roomy)) return { reply: mayGo(here), page: "cleanup", room: true };
  if (CLOSE.test(text)) return { reply: `I can't see which programs are running. ${TASKS}: click **Memory** or **CPU**, and the one that takes the most stands at the top. Close browser tabs first, they add up. Leave names you don't know alone.` };
  if (/^(?:close|quit|shut|exit|end)(?: down)? (?:all|every)(?: (?:of )?(?:my|the))? ?(?:open )?(?:programs?|apps?|windows?|applications?|tabs?|everything)?(?: (?:now|at once|on (?:my|the) (?:computer|pc)))*$/.test(text)) return { reply: "I can't close programs. **Windows + D** puts all windows out of sight at once, and nothing is lost. To really close them, click each one on the taskbar with the right mouse button and choose **Close all windows**. A restart closes everything." };
  if ((m = kept("^(?:do i have|have i got|is(?: there)?) (.{2,30}?)(?: (?:app|program))?(?: (?:installed|on (?:this|my|the) (?:computer|pc|laptop)|here))+$", "").exec(text)) && PROGRAM.test(m[1].replace(/^(?:an? |the |microsoft )/, ""))) { const name = title(m[1].replace(/^(?:an? |the |microsoft )/, "")); return { reply: `Say “open ${name}”. If it is here, I ask you and open it, and if not, I say so. Settings, Apps, **Installed apps** lists everything.`, page: "apps" }; }
  if (APPS_HERE.test(text)) return { reply: "Settings, Apps, **Installed apps** lists them all, with their size. To open one, just say its name: “open Word”.", page: "apps" };
  if (BROWSER.test(text)) return { reply: "Tell me which one: “open Chrome”, “open Edge” or “open Firefox”. Or name the website, such as “go to youtube.com”, and it opens in the browser you always use." };
  if (AGE.test(text)) return { reply: "Windows does not say when it was bought. This comes close: press **Windows + R**, type *msinfo32* and press Enter. Beside *BIOS Version/Date* stands a date, and most PCs were built around then. A receipt or the sticker on the back is surer." };
  if (PARTS.test(text)) return { order: "what version of windows do i have" };
  if (GUARD.test(text)) return { reply: "Windows has one built in, and it is on by itself: *Windows Security*. It costs nothing, and for most people it is enough as long as Windows gets its updates. Two scanners at once slow a PC down.\n\nTo look at it: press **Start**, type *Windows Security* and open it. A green check mark means that all is well." };
  if (USB_SAFE.test(text) && /usb|stick|flash|thumb|drive|sd card/.test(text)) return { order: "how do i eject a usb stick" };
  if (SLEEP.test(text) && !/ it /.test(` ${text} `)) return { order: "how do i put my computer to sleep" };
  if (m = LATER.exec(text)) { const minutes = Math.round(number(m[1]) * (/hour/.test(m[2]) ? 60 : 1)), seconds = minutes * 60, off = /^restart/.test(text) ? "/r" : "/s"; return minutes ? { reply: `I can't switch it off for you, but Windows can do it by the clock. Press **Windows + R**, type *shutdown ${off} /t ${seconds}* and press Enter: that is ${minutes} minute${minutes === 1 ? "" : "s"}. Save your work before then, because open programs are closed without asking. *shutdown /a* calls it off.` } : null; }
  if (LATER_AT.test(text)) return { reply: "I can't switch it off for you, but Windows can do it after so many seconds. Press **Windows + R**, type *shutdown /s /t 3600* and press Enter: that is one hour. Save your work before then, because open programs are closed without asking. *shutdown /a* calls it off." };
  if ((m = SHUT.exec(text)) && PROGRAM.test(m[1]) && !NOT_A_PROGRAM.test(m[1]) && !/^(?:it|that|this)$/.test(m[1])) return { reply: shutWords(m[1]) };
  if ((m = INSTALL.exec(text)) && PROGRAM.test(m[1]) && !/^(?:it|that|this)$/.test(m[1])) return { reply: getIt(m[1]) };
  if (/^(?:zip|compress)(?: up)? (?:my|the) .{2,40}(?:folder|files?|photos?|pictures?)(?: up)?$/.test(text)) return { order: "how do i zip a folder" };
  if (OPEN_DOCS.test(text)) return { request: { action: "open", what: "Documents", sure: false, place: true } };
  if (here && (m = HERE_FOLDER.exec(text))) return newFolder(m);
  if (m = NEED_PAPER.exec(text)) return { request: { action: "find", description: `my ${m[1]}` } };
  if ((m = PICTURES.exec(text)) && !/\b(?:online|internet|web|google|pinterest|phone|album|olympics|news)\b/.test(m[1])) return { request: { action: "find", description: text.replace(/^(?:find|look for|search for|get)(?: me)? /, "") } };
  if (OLD_ONES.test(text)) return { request: { action: "find", description: `${/\b(downloads|documents)\b/.exec(text)?.[1] ?? "files"} older than a year`, lead: "These are more than a year old. I never delete anything: press Folder beside one to do it there." } };
  if (DOUBLES.test(text) && (here || /\b(?:files?|photos?|pictures?|computer|pc)\b/.test(text))) return pcReal("do i have duplicate files", null, now);
  if ((m = DELETE_ONE.exec(text)) && !/\b(?:from|of|off|in|on|out|to|this|that|these|background|watermark|hiss|noise)\b/.test(m[1]) && !/\b(?:chat|note|reminder|list|event|last|memory|profile)\b/.test(m[1])) return { request: { action: "find", description: m[1], lead: "I never delete files myself. Press Folder beside it to delete it there." } };
  return null;
}

// ---- the same on a phone: what she can't do there, and where it stands. Android's own help pages, read 2027-01-02 ----
const MINE = "(?:(?:my|the|this|our) )?(?:phone|android|device|cell ?phone)", NOT_PC = /\b(?:computer|pc|laptop|windows|hard drive)\b/;
const PHONE = [
  [whole(`(?:${MINE}|my storage|(?:my |the )?memory) (?:is|says (?:its|it is)) (?:almost |nearly |completely )?full|(?:im|i am) (?:almost |nearly |running )?(?:out of|low on) (?:space|storage)(?: on ${MINE})?|(?:what|which)(?:s| is| are| apps?| apps is)? (?:taking|takes?|using|uses?|eating)(?: up)? (?:(?:all|so|the|my|up|most|much|of) )*(?:space|storage|room)(?: on ${MINE})?|what can i (?:safely )?delete(?: (?:from|on) ${MINE})?`),
    "Open **Settings**, **Storage** (on a Samsung it is under *Device care*). It shows what takes the most, and **Free up space** helps you clear it. Videos and apps you no longer use give back the most. Keep about a tenth free, or the phone gets slow. I can't delete anything there myself."],
  [whole(`(?:close|quit|shut|exit|stop)(?: down)? (?:all|every)(?: (?:of )?(?:my|the))? ?(?:open )?apps?(?: (?:on|running on) ${MINE})?`), "I can't close other apps. Swipe up from the bottom edge, hold for a moment and let go. Then swipe to the right as far as it goes and tap **Clear all**. There is no need to do it often: Android puts them to rest by itself."],
  [whole(`(?:what|which) apps (?:do i have|are (?:installed|on ${MINE}))(?: (?:installed|on ${MINE}))?|(?:show(?: me)?|list)(?: all)? my apps`), "Swipe up on the home screen, and there they all are. **Settings**, **Apps** lists them with their size."],
  [whole(`how old is ${MINE}|(?:what|which) (?:version of android|android(?: version)?|phone|model)(?: (?:do i have|have i got|is (?:this|my phone)|am i (?:on|using)))?`), "Open **Settings**, **About phone**. The model and the **Android version** stand there. The year it came out is easy to find with the model's name."],
  [whole(`do i (?:really |still )?need (?:an? |any )?(?:anti-?virus|virus (?:protection|scanner))(?: (?:app|on ${MINE}))*`), "For most people, no. **Google Play Protect** is built in and checks your apps by itself. To look at it: open the Play Store, tap your picture at the top right, then **Play Protect**. Get apps from the Play Store only."],
  [whole(`(?:what|which)(?: apps?)?(?:s| is)? (?:uses?|using|drain(?:s|ing)?|eat(?:s|ing)?|kill(?:s|ing)?)(?: up)? (?:(?:the|my|all|most|so|much|of) )*battery(?: the most)?|(?:${MINE}|my) battery (?:dies|drains|runs out|is (?:dying|draining))(?: (?:so|too|very|really))? (?:fast|quickly)`), "Open **Settings**, **Battery**, then **Battery usage**: the app that takes the most stands at the top. The screen usually takes a lot too, so turning down the brightness helps at once. *Battery saver* is on the same page."],
  [whole("(?:so )?where (?:did|does|do) (?:my |the |that )?screen ?shots? go|where (?:is|are) (?:my |the |that )?screen ?shots?"), "In your Photos or Gallery app, in the album *Screenshots*."],
];
/** What is asked about the phone itself. "" for anything else. */
export function phoneTalk(said) {
  const text = flat(said).replace(LEAD, "").replace(POLITE, ""); if (!text || text.length > 120 || NOT_PC.test(text)) return "";
  for (const [words, answer] of PHONE) if (words.test(text)) return answer;
  let m = SHUT.exec(text); const name = word => title(word);
  if (m && PROGRAM.test(m[1]) && !NOT_A_PROGRAM.test(m[1]) && !/^(?:it|that|this)$/.test(m[1])) return `I can't close other apps. Swipe up from the bottom edge, hold for a moment and let go. Then swipe ${name(m[1])} up and away.`;
  m = INSTALL.exec(text);
  return m && PROGRAM.test(m[1]) && !/^(?:it|that|this)$/.test(m[1]) ? `I can't install apps. Open the **Play Store**, search for *${name(m[1])}* and tap **Install**. Look at the maker's name below it, because there are copies.` : "";
}
