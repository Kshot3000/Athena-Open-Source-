/**
 * THIS-PC-1: what an owner asks of the computer itself. "Read this pdf",
 * "print this", "set the volume to 50", "why is my computer so slow", "what is
 * my IP address". Her model has no tool for any of it and said it can't, so
 * the app hears these and does them. Every figure is measured when asked.
 */
import { RegExp } from "./kept-pattern.mjs";
const LEAD = "(?:(?:hey|ok|okay|hi)[, ]+)?(?:athena[,:]? +)?(?:(?:(?:can|could|would|will) you|i want to|i need to|let me|how (?:do|can) i) )?(?:please )?(?:just )?";
const TAIL = "(?:,? (?:please|now|for me|athena|thanks|thank you|a bit|a little|a little bit|right now|today))*";
const whole = words => new RegExp(`^${LEAD}(?:${words})${TAIL}$`, "i");
const PC = "(?:computer|pc|laptop|machine|desktop|windows)", MY = `(?:my |the |this |our )?`;

const DOC = "(?:pdfs?|documents?|docs?|word (?:doc(?:ument)?|file)s?|text files?|excel(?: (?:file|sheet))?s?|spreadsheets?|powerpoints?|contracts?|lease|manual|ebook)";
const FILE = whole(`(?:read|open|look at|check|summari[sz]e|sum up|explain|go (?:over|through)|review|load|upload|attach|add) (?:me )?(?:this|a|an|my|some)? ?${DOC}(?: (?:file|to me|aloud|out loud|to you|with you|i (?:have|got)|here))?|(?:ask (?:you )?|question )about (?:this|a|an|my) ${DOC}`);
const TEXT = "(?:answer|text|letter|recipe|essay|story|poem|note|e-?mail|message|plan|summary|page|instructions|directions|worksheet|quiz|itinerary|invitation|report|whole thing)";
const PRINT = whole(`print(?: out| off)?(?: (?:that|this|it|(?:that|this|the|your|my)(?: last)? ${TEXT}))?(?: out| off)?(?: on paper)?|(?:put|get) (?:that|this|it) on paper`);
// "Print this chat", "save this conversation as a Word file", "print my notes".
const TALK = "(?:this|the|our|my)(?: whole| entire| full)? (?:chat|conversation)", CHAT_PRINT = whole(`print(?: out| off)? ${TALK}(?: out| off)?`), CHAT_SAVE = whole(`(?:save|export|download|keep|e-?mail|send|share|turn)(?: me)? ${TALK}(?: (?:as|to|in|into) (?:an? |my )?(?:word(?: document| file| doc)?|pdf|document|file|text file|computer|pc|disk))?(?: to (?:me|my \\w+|(?!be\\b|a\\b|an\\b|the\\b)[a-z][\\w@.-]*))?`), NOTES_PRINT = whole("print(?: out| off)? (?:all )?(?:of )?my notes(?: out| off)?");
const PRINT_LIST = whole("print(?: out| off)? (?:my |the |our )?(.{2,40}? list|to-?dos?|shopping|groceries)(?: out| off)?");
const SOUND = `(?:(?:${PC}(?:'?s)?|system|speakers?|master) )?(?:volume|sound|speakers?)(?: level)?(?: (?:on|of) ${MY}${PC})?`;
const LEVEL = whole(`(?:(?:set|put|turn|change|make|bring) )?(?:the |my )?${SOUND}(?: (?:up|down))?(?: (?:to|at))? (\\d{1,3}) ?(?:%|percent)?`);
const UP = whole(`(?:turn|crank|put|bring) (?:the |my )?${SOUND} up|(?:turn|crank) up (?:the |my )?${SOUND}|(?:the )?${SOUND} up|(?:raise|increase) (?:the |my )?${SOUND}|(?:make|turn) ${MY}${PC} (?:louder|up)`);
const DOWN = whole(`(?:turn|put|bring) (?:the |my )?${SOUND} down|turn down (?:the |my )?${SOUND}|(?:the )?${SOUND} down|(?:lower|reduce|decrease) (?:the |my )?${SOUND}|(?:make|turn) ${MY}${PC} (?:quieter|down)`);
const MUTE = whole(`(?:mute|silence)(?: (?:the |my )?(?:${SOUND}|${PC}|audio|everything))?|(?:turn|switch|shut) (?:the |my )?(?:${SOUND}|audio) off|(?:turn|switch|shut) off (?:the |my )?(?:${SOUND}|audio)`);
const UNMUTE = whole(`unmute(?: (?:the |my )?(?:${SOUND}|${PC}|audio|everything))?|(?:turn|switch) (?:the |my )?(?:${SOUND}|audio)(?: back)? on|(?:turn|switch) on (?:the |my )?(?:${SOUND}|audio)`);
const HOW_LOUD = whole(`(?:what(?:'s| is)|how (?:high|loud) is|check) (?:the |my )?${SOUND}(?: (?:at|set to|on))?`);
const NAMES_PC = new RegExp(`\\b${PC}\\b`, "i");

const SLOWLY = "(?:slow(?:ly|er)?|sluggish|laggy|lagging|freezing(?: up)?|hanging|crawling|taking forever|running (?:so |really |very )?(?:slow|slowly|hot))";
const SLOW = whole(`why(?:'s| is| does| do) ${MY}${PC} (?:always |suddenly |getting |running |run |being )?(?:so |really |very |this )?${SLOWLY}|${MY}${PC} (?:is|has been|keeps|gets|runs) (?:always |suddenly |getting |running |being )?(?:so |really |very |super |kinda |a bit )?${SLOWLY}(?: today| lately)?(?:,? (?:why|what (?:do|can|should) i do|help|any ideas))?|(?:speed up|make) ${MY}${PC}(?: faster)?|what(?:'s| is) slowing (?:down )?${MY}${PC}(?: down)?`);
const HEALTH = whole(`is ${MY}${PC} (?:ok|okay|fine|healthy|good|all right|alright|running (?:ok|okay|fine|well)|doing (?:ok|okay|fine|well))|how(?:'s| is) ${MY}${PC}(?: doing| running| holding up)?|(?:check|test|look at|scan|do a (?:check|check-?up) (?:on|of)) ${MY}${PC}(?:'s)?(?: health| status| out| over| up)?|(?:run a )?(?:pc|computer) (?:health )?check(?:-?up)?|what(?:'s| is) wrong with ${MY}${PC}`);
const ROOM = "(?:(?:disk|hard drive|drive|storage|free) ?)?(?:space|storage|room)";
const SPACE = whole(`how much (?:free )?${ROOM}(?: (?:is|do i have|have i got|does ${MY}${PC} have))?(?: (?:left|free|available|remaining))?(?: (?:on|in) ${MY}(?:${PC}|c drive|c|hard drive|disk|drive|ssd))?|(?:am i|is ${MY}${PC}) (?:running )?(?:low on|out of|running out of) ${ROOM}|is ${MY}(?:hard drive|disk|drive|c drive|ssd|${PC}) (?:almost |nearly )?full|(?:free|disk) space`);
const MEMORY = whole(`how much (?:ram|memory) (?:do i have|have i got|is (?:left|free|used|in use)|(?:does|has) ${MY}${PC}(?: have| got)?|is in ${MY}${PC})(?: (?:left|free))?`);
const SINCE = whole(`(?:how long has|when was|when did i(?: last)?) ${MY}${PC} (?:been (?:on|running|up)|last (?:restarted|rebooted|started|turned on))|when did i last (?:restart|reboot) ${MY}${PC}`);
const BATTERY = whole(`(?:how much |what(?:'s| is) (?:my |the )?)(?:battery|charge)(?: (?:life|level|percentage))?(?: (?:do i have|is|have i got))?(?: (?:left|at|remaining))?(?: (?:on|in) ${MY}${PC})?|how(?:'s| is) (?:my |the )?battery(?: doing)?|battery(?: level| status)?|is ${MY}${PC} (?:charging|plugged in)`);
const ADDRESS = whole(`(?:what(?:'s| is)|show(?: me)?|find|tell me|get) (?:my |the |this ${PC}(?:'s)? |my ${PC}(?:'s)? )?(?:local |home |own )?ip(?: ?v4)?(?: (?:address|number))?(?: (?:of|on|for) ${MY}${PC})?|my ip(?: address)?`);

const tidy = text => String(text ?? "").trim().replace(/[’]/g, "'").replace(/\s+/g, " ").replace(/[?.!\s]+$/, "").replace(/\bwhats\b/gi, "what's").replace(/\bhows\b/gi, "how's").replace(/\bwhys\b/gi, "why's");
/**
 * What is asked of this computer: { do, ... } or null.
 * `playing`: her own music is on, so "turn the volume down" means the music.
 */
export function parseThisPc(content, { playing = false } = {}) {
  const text = tidy(content);
  if (!text || text.length > 110) return null;
  if (FILE.test(text)) return { do: "file" };
  if (PRINT.test(text)) return { do: "print" };
  if (CHAT_PRINT.test(text)) return { do: "print", chat: true }; if (CHAT_SAVE.test(text)) return { do: "chat" }; if (NOTES_PRINT.test(text)) return { do: "print", notes: true };
  let m = PRINT_LIST.exec(text);
  if (m) return { do: "print", list: m[1].replace(/ list$/i, "") };
  if (!playing || NAMES_PC.test(text)) {
    m = LEVEL.exec(text);
    if (m) return Number(m[1]) <= 100 ? { do: "volume", to: Number(m[1]) } : null;
    // What people call a bit or a lot is one or three presses of the key.
    if (UP.test(text) || DOWN.test(text)) return { do: "volume", by: (UP.test(text) ? 1 : -1) * (/\ba (?:bit|little)\b/i.test(text) ? 6 : 16) };
    if (MUTE.test(text)) return { do: "volume", mute: true };
    if (UNMUTE.test(text)) return { do: "volume", mute: false };
    if (HOW_LOUD.test(text)) return { do: "volume" };
  }
  for (const [about, pattern] of [["slow", SLOW], ["health", HEALTH], ["space", SPACE], ["memory", MEMORY], ["since", SINCE], ["battery", BATTERY], ["address", ADDRESS]]) if (pattern.test(text)) return { do: "state", about };
  return null;
}

const GB = 1024 ** 3;
const size = bytes => bytes >= 1000 * GB ? `${(bytes / 1024 / GB).toFixed(1).replace(/\.0$/, "")} TB` : bytes >= 10 * GB ? `${Math.round(bytes / GB)} GB` : `${(bytes / GB).toFixed(1).replace(/\.0$/, "")} GB`;
function since(seconds) {
  const minutes = Math.round(seconds / 60), hours = Math.round(seconds / 3600), days = Math.floor(seconds / 86400);
  return minutes < 60 ? `${Math.max(1, minutes)} minute${minutes > 1 ? "s" : ""}` : hours < 36 ? `${hours} hour${hours === 1 ? "" : "s"}` : `${days} day${days === 1 ? "" : "s"}`;
}
/** What was measured, in words. `s` is what pc_state gave. */
export function stateReply(about, s) {
  const disk = s.disk_bytes && s.disk_free_bytes !== null ? `${size(s.disk_free_bytes)} of ${size(s.disk_bytes)} is free on the drive Windows is on.` : "", memory = s.memory_bytes && s.memory_free_bytes !== null ? `${size(s.memory_free_bytes)} of ${size(s.memory_bytes)} of memory is free right now.` : "",
    up = s.up_seconds ? `It was last restarted ${since(s.up_seconds)} ago.` : "", battery = s.battery_percent === null || s.battery_percent === undefined ? "" : `The battery is at ${s.battery_percent}%${s.plugged_in ? " and plugged in" : ""}.`;
  const none = "Windows did not tell me that.";
  const fullDisk = s.disk_bytes && s.disk_free_bytes !== null && (s.disk_free_bytes < s.disk_bytes * .1 || s.disk_free_bytes < 15 * GB), fullMemory = s.memory_bytes && s.memory_free_bytes !== null && (s.memory_free_bytes < s.memory_bytes * .12 || s.memory_free_bytes < 1.5 * GB);
  if (about === "address") return s.address ? `On your home network this computer is ${s.address}. The address websites see belongs to your router, and I would have to ask a website for that one.` : "This computer is not on a network right now.";
  if (about === "space") return disk ? `${disk}${fullDisk ? " That is little, and Windows gets slow when it runs out. Empty the Recycle Bin and remove what you no longer need. Say “what’s taking up space” to see the biggest files, or “what can I delete”." : " That is plenty."}` : none;
  if (about === "memory") return memory ? `${memory} My own model uses part of it while I am open.` : none;
  if (about === "since") return up || none;
  if (about === "battery") return battery || "This computer has no battery that Windows knows of.";
  const why = [];
  if (fullMemory) why.push("The memory is nearly full. Close programs and browser tabs you are not using. I use part of it myself while I am open.");
  if (fullDisk) why.push("The drive is nearly full. Empty the Recycle Bin and remove what you no longer need.");
  if (s.up_seconds > 7 * 86400) why.push(`It has not been restarted for ${since(s.up_seconds)}. A restart often helps.`);
  if (battery && !s.plugged_in && s.battery_percent < 25) why.push("The battery is low, and Windows slows down to save it. Plug it in.");
  const facts = [disk, memory, up, battery].filter(Boolean).map(line => `- ${line}`).join("\n");
  if (!facts) return none;
  const last = "To see which program is busiest, press Ctrl+Shift+Esc and click CPU.";
  if (about === "slow") return why.length ? `This is what I would do first:\n${why.map((line, i) => `${i + 1}. ${line}`).join("\n")}\n\nWhat I measured:\n${facts}\n\n${last}` : `Memory, drive and time since the last restart don't explain it:\n${facts}\n\n${last}`;
  return why.length ? `Mostly. One thing to look at:\n${why.map(line => `- ${line}`).join("\n")}\n\nWhat I measured:\n${facts}`.replace(/^Mostly\. One thing/, why.length > 1 ? "Mostly. These are things" : "Mostly. One thing") : `Nothing I can measure looks wrong:\n${facts}\n\nI can't check it for viruses or worn parts. Windows Security does the first.`;
}
export const volumeReply = ({ percent, muted }) => muted ? `The sound is off. It was at ${percent}%.` : `The volume is at ${percent}%.`;
