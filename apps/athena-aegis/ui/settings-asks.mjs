/**
 * SETTINGS-WORDS-1: her settings in plain words. "Turn off the sounds",
 * "speak slower", "use light graphics". Her model cannot press a switch, and
 * said it had. Whole sentences only, so a question about a setting still goes
 * to her. Pure logic, no DOM.
 */
import { RegExp } from "./kept-pattern.mjs";
import { parseSkyAsk, skyNamed } from "./skies.mjs";
import { parseVoiceAsk, voiceOf } from "./her-voices.mjs";
import { BRAINS, brainNamed, isUncensored } from "./model-catalog.mjs";

const LEAD = "(?:(?:hey|ok|okay|hi)[, ]+)?(?:athena[,:]? +)?(?:(?:can|could|would|will) you )?(?:please |just )*(?:i want you to |i'd like you to |i want to |let me )?(?:please )?";
const TAIL = "(?:,? (?:please|now|again|for me|athena|thanks|from now on|for now))*";
const whole = words => new RegExp(`^${LEAD}(?:${words})${TAIL}$`, "iu");
const tidy = text => String(text ?? "").trim().replace(/[’]/g, "'").replace(/\s+/g, " ").replace(/[?.!\s]+$/, "");

/** "turn off X", "X off", "disable X", "no more X" */
const ON = "(?:(?:turn|switch|put) on|enable|activate|start|use|unmute)", OFF = "(?:(?:turn|switch) off|disable|deactivate|stop|mute|silence|no more|get rid of)", THE = "(?:(?:all )?(?:the|your|my|those|these) |all )?";
const flip = names => [whole(`${ON} ${THE}(?:${names})|(?:turn|switch|put) ${THE}(?:${names}) (?:back )?on|${THE}(?:${names}) on`), whole(`${OFF} ${THE}(?:${names})|(?:turn|switch|put) ${THE}(?:${names}) off|${THE}(?:${names}) off`)];
// CUE-FIRST-1: before each pattern stands the word it cannot do without. Building all of these patterns took a
// phone half a second at every start, for sentences that had nothing to do with them.
const SWITCHES = [
  ["sounds", /sound|click|beep|chime/i, ...flip("(?:(?:app|button|click|interface|ui) )?(?:sounds|sound effects?|clicks|clicking sounds?|beeps|beeping|chimes)")],
  ["contrast", /contrast/i, ...flip("(?:the )?high(?:er)? contrast(?: mode)?")],
  ["captions", /caption|subtitle/i, ...flip("captions|subtitles")],
  ["quick", /quick|fast/i, ...flip("(?:quick|fast) (?:replies|answers)")],
  ["wake", /wake|athena|hands|listening/i, ...flip("(?:the )?(?:wake ?word|hey athena|hands[- ]?free(?: (?:mode|listening|talking))?|listening for (?:your|her) name)")],
  ["notices", /noti|pop-?up/i, ...flip("(?:(?:reminder|reminders|windows|desktop) )?(?:notifications?|notices|pop-?ups)")],
  ["aloud", /voice|speech|reading/i, ...flip("(?:your )?(?:voice|speech|reading (?:your answers |answers |everything )?(?:out loud|aloud))")],
];
const PICTURE = word => `(?:use |set |switch to |turn on |give me )?(?:the )?(?:${word}) graphics(?: (?:mode|quality|settings?))?|(?:turn|set|switch|change|put) (?:the |your )?graphics(?: quality)? (?:to|on) (?:${word})`;
const SWAP = "(?:use|switch (?:back )?to|change (?:back )?to|go (?:back )?to|run|load) (?:an?|the|your)?(?: ?muse(?= glimmer))?";
const SAID = [
  ["aloud", true, /read|aloud|loud|answer|replies|messages|(?:talk|speak)|unmute|voice/i, "(?:always )?(?:read|say|speak)(?: me)? (?:your|the|all(?: your)?|every) (?:answers?|replies|messages)(?: to me)?(?: (?:out loud|aloud))?|(?:talk|speak) to me(?: (?:out loud|aloud))|(?:answer|reply)(?: me)? (?:out loud|aloud|with your voice)|(?:(?:you can )?(?:start )?(?:talk|speak|talking|speaking)|start reading)(?: to me)?(?: (?:out loud|aloud))? again|unmute yourself|(?:turn|switch) your voice back on"],
  ["aloud", false, /stop|don't|do not|quit|mute|silen|quiet|hush|shush|shut/i, "(?:stop|don't|do not|quit) (?:reading|read|speaking|speak|saying|say)(?: me)?(?:(?: (?:your|the|all(?: your)?|every) (?:answers?|replies|messages)| everything)(?: to me)?(?: (?:out loud|aloud))?| (?:out loud|aloud))|mute yourself|(?:stay|be|keep) (?:silent|quiet)|stop talking(?: to me)?|(?:don't|do not) talk(?: to me)?|hush(?: now)?|shush|shut up|quiet|silence"],
  ["wake", true, /listen|wait|wake/i, "(?:listen|wait) for (?:your name|hey athena|the wake word)|wake up when i (?:say|call) your name"],
  ["wake", false, /stop|don't/i, "(?:stop|don't) listen(?:ing)? (?:for your name|for the wake word|all the time)"],
  ["keep", true, /chat|conversation/i, "(?:keep|save|store|remember) (?:all )?(?:my|our|the|these) (?:chats|conversations|chat history)(?: (?:after|when) (?:closing|(?:i|you) close(?: you| the app| athena)?)| on this (?:device|pc|computer))?"],
  ["keep", false, /chat|conversation/i, "(?:don't|do not|stop) (?:keep|keeping|save|saving|store|storing|remember|remembering) (?:all )?(?:my|our|the|these|any) (?:chats|conversations|chat history)"],
  ["think", "high", /think|take .*time/i, "(?:always )?think (?:longer|harder|more|deeper|more (?:carefully|deeply))(?: (?:before|when) (?:you )?answer(?:ing)?| about (?:your|the) answers?)?|take (?:more|your) time(?: (?:before|when) (?:you )?answer(?:ing)?| to think)"],
  ["think", "low", /think|answer|reply/i, "(?:think|answer|reply) (?:less|shorter|faster|quicker|more quickly)|(?:don't|do not|stop) think(?:ing)? (?:so|that) (?:long|much|hard)|(?:stop|don't) overthink(?:ing)?"],
  ["think", "off", /think|reason/i, "(?:turn|switch) off (?:the |your )?(?:thinking|reasoning)|(?:turn|switch) (?:the |your )?(?:thinking|reasoning) off|(?:don't|stop) think(?:ing)?(?: before (?:you )?answer(?:ing)?)?"],
  ["think", "default", /think|reason/i, "think (?:normally|as usual|like before|as before)|(?:turn|switch) (?:the |your )?(?:thinking|reasoning) (?:back )?on|(?:turn|switch) on (?:the |your )?(?:thinking|reasoning)|(?:set )?(?:the |your )?thinking (?:to |on )?automatic"],
  ["graphics", "light", /graphics/i, `${PICTURE("light|lighter|low|lower|lowest|less|fewer|simple|simpler|minimal|minimum|basic")}|(?:turn|bring) (?:down (?:the |your )?graphics|(?:the |your )?graphics down)|(?:lower|reduce) (?:the |your )?graphics(?: quality)?`],
  ["graphics", "ultra", /graphics/i, `${PICTURE("ultra|best|high|higher|highest|full|max|maximum|better|more")}|(?:turn|bring|crank) (?:up (?:the |your )?graphics|(?:the |your )?graphics up)|(?:raise|increase|max out) (?:the |your )?graphics(?: quality)?`],
  ["graphics", "auto", /graphics/i, PICTURE("automatic|auto|normal|default")],
  ["slow", "", /slow|lag|chop|sluggish|stutter|jerk|faster|smoother|quicker/i, "(?:the app|this app|athena|the (?:screen|picture|animation|window)) (?:is|feels|runs|gets) (?:(?:really|so|too|very|a bit|kind of|pretty) )*(?:slow|laggy|lagging|choppy|sluggish|stuttering|jerky|slowly)|make (?:yourself|the app|this app|athena|everything) (?:run )?(?:faster|smoother|quicker)|why (?:are you|is athena|is the app|is this app) (?:so|this) (?:slow|laggy|choppy|sluggish)"],
  ["pace", -1, /slow|fast|quick/i, "(?:talk|speak|read) (?:(?:a )?(?:bit|little|lot|much) )?(?:slower|more slowly|slowly)|(?:you (?:talk|speak|read|are (?:talking|speaking|reading))|you're (?:talking|speaking|reading)) (?:way )?too (?:fast|quick|quickly)|slow down your (?:voice|speech)|(?:slower|slow) voice"],
  ["pace", 1, /fast|quick|slow|speed/i, "(?:talk|speak|read) (?:(?:a )?(?:bit|little|lot|much) )?(?:faster|quicker|more quickly)|(?:you (?:talk|speak|read|are (?:talking|speaking|reading))|you're (?:talking|speaking|reading)) (?:way )?too (?:slow|slowly)|speed up your (?:voice|speech)|(?:faster|fast) voice"],
  ["pace", 0, /normal|usual|speed/i, "(?:talk|speak|read) (?:at (?:a |your )?normal speed|normally|at your usual speed)|normal (?:speaking|talking|reading|voice) speed|(?:reset|normal) (?:your )?(?:speaking |talking |voice )?speed"],
  ["volume", 1, /loud|speak up|quiet|hear you/i, "(?:talk|speak|be) (?:(?:a )?(?:bit|little|lot|much) )?louder|speak up|(?:you're|you are) too quiet|i can't hear you(?: (?:well|very well|so well))?"],
  ["volume", -1, /quiet|soft|loud|lower/i, "(?:talk|speak|be) (?:(?:a )?(?:bit|little|lot|much) )?(?:quieter|softer|more quietly|more softly|less loud)|lower your voice|(?:you're|you are) too loud"],
  ["voice", "", /voice|sound/i, "(?:change|pick|choose|switch) (?:your|her|the) voice|(?:use|try|get|give me|switch to|have|pick|choose|change to) (?:an?|some) (?:other|different|new|male|female|man's|woman's|deeper|better)(?: \\p{L}+)? voice|another voice|do you have (?:any )?(?:an)?(?:other|different|more) voices?|(?:can you )?sound (?:different|like a (?:man|woman|robot|child))"],
  ["who", "", /made|make|built|build|creat|develop|program|design|cod|invent|author|behind/i, "who (?:made|built|created|developed|programmed|designed|coded|invented) (?:you|athena|this app|this program|this)|who(?:'s| is| are) your (?:maker|creator|developer|designer|author|programmer|inventor|builder)s?|who is behind (?:you|athena|this app)|(?:what|which) (?:company|person) (?:made|built|created) (?:you|athena|this app)"],
  ["brain", "", /model|brain|llm|ai\b|running|based/i, "(?:what|which) (?:(?:ai|language|local|llm) )?(?:model|brain|llm|ai)(?: (?:are you(?: (?:using|running(?: on)?|based on|on))?|do you (?:use|run on|have|think with)|is (?:this|that|running|loaded)|powers you|runs you))|what are you (?:running|based) on|what(?:'s| is) your (?:model|brain|llm)"],
  ["brain", "not", /are you/i, "are you (?:really )?(?:chat ?gpt|gpt|gemini|claude|copilot|siri|alexa|grok|deepseek|openai|made by (?:openai|google|anthropic|microsoft|apple))"],
  ["version", "", /version|up to date|outdated/i, "(?:what|which) version(?: of (?:athena|you|this app))? (?:are you|is this|do i have|am i (?:on|using|running)|is (?:installed|running))|what(?:'s| is) (?:your|the) version(?: number)?|are you (?:up to date|the (?:latest|newest) version|outdated)|do i have the (?:latest|newest) version"],
  ["models", "big", /brain|model|glimmer/i, `${SWAP} ?(?:(?:big|bigger|biggest|better|smarter|smartest|strong|stronger) (?:brain|model)|(?:muse )?glimmer(?: brain| model)?)`],
  ["models", "small", /brain|model|qwen/i, `${SWAP} ?(?:(?:small|smaller|smallest|fast|faster|fastest|quick|quicker|normal|default|standard|usual) (?:brain|model)|qwen(?: brain| model)?)`],
  ["models", "free", /uncensored/i, `(?:${SWAP}|(?:download|install|get|add|try|show me|find|do you have|are there)(?: me)?(?: an?| any| the| your)?) ?uncensored (?:qwen |versions? of (?:your|the) )?(?:ai )?(?:model|brain|version|one|llm)s?|(?:be|become|go) uncensored`],
  ["models", "", /model|brain|llm/i, `${SWAP} ?(?:(?:other|new|different) )?(?:brain|model)|(?:change|swap|switch|pick|choose|select|download|get|install|add|use|try) (?:(?:your|her|the|an?|another|some) )?(?:(?:other|new|different|more) )?(?:(?:ai|language|local) )?(?:brain|model|llm)s?|(?:what|which) (?:(?:other|more|ai|local|language) )*(?:model|brain|llm)s(?: (?:can (?:you|i|we) (?:use|run|choose|pick|download|get|have|switch to)|do you (?:have|support|offer)|(?:are|is) (?:there|available|on (?:my|this) (?:pc|computer))))|(?:show|open|see|list)(?: me)? (?:(?:the|your|my|all) )*(?:(?:ai|local) )?(?:models|brains)|(?:which|what)(?:'s| is)?(?: the)? (?:(?:best|right) )?(?:ai )?(?:model|brain) (?:(?:is |should i use |fits |suits |runs |works )?(?:the )?(?:best )?)(?:for |on )?(?:my|this) (?:pc|computer|laptop|machine)(?: best)?`],
  ["rename", "", /title|name/i, "(?:rename|retitle) (?:this|the|my) (?:chat|conversation)|give (?:this|the) (?:chat|conversation) (?:a|another) (?:(?:new|better|different) )?(?:name|title)"],
].map(([set, to, cue, words]) => ({ set, to, cue, form: whole(words) }));

/** Each pattern with the word it waits for, for the test that no sentence is lost. */
export const cued = () => [...SWITCHES.flatMap(([, cue, on, off]) => [[cue, on], [cue, off]]), ...SAID.map(({ cue, form }) => [cue, form])];

/** "Switch to Gemma", "use ChatGPT", "delete gpt-oss": a brain by its name. */
const NAMED = whole("(?:use|switch(?: back)? to|change(?: back)? to|go(?: back)? to|swap to|run|load|try|think with) (.{2,40}?)(?: instead)?"), GONE = whole("(?:delete|remove|uninstall) (.{2,40}?)(?: from (?:my|this) (?:pc|computer))?");
/** Brains that only run on their makers' own computers, and one by the same maker that runs here. */
const FAR = { "chatgpt": ["ChatGPT", "gpt-oss-20b"], "gpt": ["GPT", "gpt-oss-20b"], "gemini": ["Gemini", "gemma-4-12b"], "claude": ["Claude"], "copilot": ["Copilot"] };
const UNLISTED = /^(?:llama|mistral|mixtral|ministral|deepseek|grok|kimi|nemotron|smollm|olmo|(?:phi|gemma|qwen|granite|falcon|glm)(?=[- ]?\d)|(?:gemma|qwen)(?= (?:coder|math))|gpt[- ]?oss(?=[- ]?120))(?:[- ]?(?:v?[\d.]+|r\d|small|large|medium|nemo|mini|coder|math|instruct))*(?:[- ]?\d+b)?$/i;
/** HUB-MODELS-1: a search of Hugging Face, by its name or for one of her "brains" of a kind. "Find me a model train" is about something else. */
const SITE = "(?:the )?hugging ?face(?: hub| website)?", KIND = "(?:(?:ai|language|local|open(?:[- ]source)?) )*(?:models?|brains?|llms?)", TOPIC = "coding|programming|maths?|writing|story|storytelling|roleplay|medical|translation|reasoning|creative writing";
const HUB = [
  `(?:search|browse|look (?:on|in|through)|check|open|go to|look at) ${SITE}(?: (?:for|to find) (?:an? |the |some )?(.{2,60}?))?`,
  `(?:find|get|download|install|show|search(?: for)?|look for|look up|add)(?: me)? (?:an? |the |some )?(.{2,60}?) (?:on|from|in) ${SITE}`,
  `(?:find|get|download|search for|look for|i (?:need|want))(?: me)? (?:an? |some )?((?:${TOPIC}) )(?:models?|brains?|llms?)`,
  `(?:find|search for|look for)(?: me)? (?:an? |some |more |other |another )+(?:ai|language|local) (?:models?|brains?|llms?)(?: for (.{2,40}?))?`,
].map(whole);
/** "A coding model" is found as "coder": the names on those pages are what is searched. */
const wanted = words => (words ?? "").trim().replace(new RegExp(`^${KIND} (?:for|about|called|named) `, "i"), "").replace(new RegExp(` ?\\b${KIND}$`, "i"), "").replace(/^(?:coding|programming|code)$/i, "coder").replace(/^maths$/i, "math").replace(/^(?:writing|creative writing|storytelling)$/i, "story");
const GET = whole("(?:download|install|get|add) (?:me )?(.{2,40}?)");
const bones = name => name.toLowerCase().replace(/[^a-z0-9]+/g, "");
/** "ministral", "ministral 3" or "Ministral-3 8B" is the beginning of "Ministral 3 8B Instruct 2512", and "mini" is not. */
const begins = (name, start) => name.split(/[^\p{L}\p{N}]+/u).some((_, at, words) => bones(words.slice(0, at + 1).join("")) === start);
function brainAsk(text, added) {
  for (const form of HUB) { const found = form.exec(text); if (found) return { set: "models", to: "hub", name: wanted(found[1]) }; }
  const gone = GONE.exec(text)?.[1], get = GET.exec(text)?.[1], name = (gone ?? get ?? NAMED.exec(text)?.[1])?.replace(/^(?:the |an? )/i, ""), id = brainNamed(name);
  if (!name) return null;
  // One the owner added, by its name or the beginning of it.
  const start = bones(name.replace(/ (?:ai |language )?(?:brain|model)$/i, "")), mine = id ? null : start.length > 3 && added.find(brain => begins(brain.name, start));
  if (mine) return { set: "models", to: gone ? "delete" : mine.id, name: mine.name };
  if (id && get && isUncensored(id)) return { set: "models", to: "free", name: id };
  if (id) return get ? null : { set: "models", to: gone ? "delete" : id, name: id };
  if (gone) return null;
  const bare = name.replace(/ (?:ai |language )?(?:brain|model)$/i, ""), far = FAR[bare.toLowerCase().replace(/^chat gpt/, "chatgpt").replace(/^gpt-?[\d.]+o?$/, "gpt")];
  return far && !get ? { set: "models", to: "far", name: far[0], kin: far[1] ?? "" } : UNLISTED.test(bare) ? { set: "models", to: "unlisted", name: bare[0].toUpperCase() + bare.slice(1) } : null;
}

const TONGUE = whole("(?:change|switch|set) (?:the |your |my )?(?:app(?:'s)? |menu |display )?(?:language|menus?)(?: of (?:the app|athena|this app))?(?: (?:to|into) (\\p{L}+))?|(?:other|different|more) languages|(?:put|show) (?:the )?(?:menus?|app|everything) in (\\p{L}+)|(?:switch|change|set|turn) (?:the )?(?:menus?|app|everything|athena|yourself) (?:in)?to (english|spanish|french|german|italian|portuguese)");
const CODES = { english: "en", spanish: "es", español: "es", espanol: "es", french: "fr", français: "fr", francais: "fr", german: "de", deutsch: "de", italian: "it", italiano: "it", portuguese: "pt", português: "pt", portugues: "pt", brazilian: "pt" };
/** Settings a child's own profile may change by asking. */
export const FOR_A_CHILD = new Set(["sounds", "contrast", "captions", "aloud", "pace", "volume", "voice", "sky", "graphics", "slow", "who", "brain", "rename"]);

/**
 * Which setting the owner means, and what it should be: { set, to }, or null.
 * `added`: the brains they added from Hugging Face, { id, name }.
 */
export function parseSettingAsk(content, added = []) {
  const text = tidy(content);
  if (text.length < 4 || text.length > 100) return null;
  for (const [set, cue, on, off] of SWITCHES) { if (!cue.test(text)) continue; if (off.test(text)) return { set, to: false }; if (on.test(text)) return { set, to: true }; }
  const voice = parseVoiceAsk(text); if (voice) return voice;
  const sky = parseSkyAsk(text); if (sky) return sky;
  for (const { set, to, cue, form } of SAID) if (cue.test(text) && form.test(text)) return { set, to };
  const brain = brainAsk(text, added);
  if (brain) return brain;
  const tongue = TONGUE.exec(text);
  if (tongue) { const name = (tongue[1] ?? tongue[2] ?? tongue[3] ?? "").toLowerCase(); return { set: "language", to: CODES[name] ?? "", name }; }
  return null;
}

// How fast she speaks. 1 is her natural pace. Which voice it is: her-voices.mjs.
export const PACES = Object.freeze([.75, .87, 1, 1.15, 1.3]);
export const PACE_NAMES = Object.freeze(["Much slower", "Slower", "Normal", "Faster", "Much faster"]);
export const paceAt = rate => PACES.reduce((best, pace, at) => Math.abs(pace - rate) < Math.abs(PACES[best] - rate) ? at : best, 2);
/** One step slower or faster, or back to normal: { rate, end }, where `end` says that it was already there. */
export function nextPace(rate, step) {
  const at = paceAt(rate), to = step ? Math.min(PACES.length - 1, Math.max(0, at + step)) : 2;
  return { rate: PACES[to], end: Boolean(step) && to === at };
}

const WAYS_BACK = " Say “think normally” to go back.";
const SAYS = {
  sounds: ["My sounds are on.", "My sounds are off."],
  quick: ["Quick replies are on. Greetings and simple facts are answered at once.", "Quick replies are off. Every message gets my full brain."],
  notices: ["I show a notice when a reminder comes due and my window is in the background.", "I show no more notices. Reminders still appear in the chat while Athena is open."],
  aloud: ["I read my answers aloud from now on.", "I don't read my answers aloud any more. Press Listen under one to hear it."],
  wake: ["I listen for my name now. Say “Athena” any time.", "The microphone no longer listens for my name."],
  think: { high: `I think longer before I answer from now on.${WAYS_BACK}`, low: `I think only briefly before I answer from now on.${WAYS_BACK}`, off: `I answer without thinking first from now on. Hard questions may come out worse.${WAYS_BACK}`, default: "I decide for myself again how long I think." },
  graphics: { light: "The graphics are light now. Everything is drawn more simply.", ultra: "The graphics are on ultra now. Everything is drawn as richly as I can.", auto: "The graphics follow what this device can do again." },
};
const CHOICES = new Set(["sounds", "quick", "notices", "think", "graphics"]);
/** What she says of a new speed, given what nextPace gave for this step. */
export function paceReply(next, step) {
  if (next.end) return step < 0 ? "This is as slow as my voice stays clear." : "This is as fast as my voice stays clear.";
  // At the last step there is no "again".
  const last = next.rate === PACES[0] || next.rate === PACES.at(-1);
  return !step ? "I speak at my normal speed again." : next.rate === 1 ? "I speak at my normal speed now." : step < 0 ? `I speak slower now. ${last ? "This is as slow as my voice stays clear." : "Say “speak slower” again for even slower."}` : `I speak faster now. ${last ? "This is as fast as my voice stays clear." : "Say “speak faster” again for even faster."}`;
}
/**
 * Does it and gives the words for it. `host` holds the app's own switches, so
 * what she says is read from what the switch shows afterwards.
 */
export async function answerSetting({ set, to, name = "", kin = "" }, host) {
  if (host.child && !FOR_A_CHILD.has(set) && !["wake", "language"].includes(set)) return host.childAnswer;
  if (CHOICES.has(set)) {
    const refused = host.choose(set, to); if (refused) return refused;
    // "Think normally" goes back to what the owner had, which need not be automatic.
    const back = set === "think" && to === "default" ? host.thinking?.() : null;
    if (back && back.level !== "default") return `My thinking is back on ${back.name}, where you had it.`;
    return typeof to === "boolean" ? SAYS[set][to ? 0 : 1] : SAYS[set][to];
  }
  const brain = () => { const { model, server } = host.brain(); return !model ? "" : server ? `I think with ${model}, on the model server this app was started with.` : `I think with ${model}, and it runs on this device.`; };
  switch (set) {
    case "contrast": case "captions": return host.access({ action: set, on: to });
    case "aloud": {
      const silent = to && host.voiceProblem(); if (silent) return silent;
      host.aloud(to); return SAYS.aloud[to ? 0 : 1];
    }
    case "wake": {
      const refused = await host.wake(to); return refused || SAYS.wake[to ? 0 : 1];
    }
    case "pace": {
      const silent = host.voiceProblem(); if (silent) return silent;
      const next = nextPace(host.pace(), to); host.setPace(next.rate);
      return paceReply(next, to);
    }
    case "voice": {
      const silent = host.voiceProblem(); if (silent) return silent;
      if (!to || to === "none") { host.voices(); return `${to ? "All my voices are women's voices. " : ""}Press a voice here to hear it. I speak in the one you leave marked.`; }
      const { name } = voiceOf(to), same = host.voiceNow() === to; host.setVoice(to);
      return same ? `I speak with ${name}'s voice already.` : `I speak with ${name}'s voice now. Say “change your voice” to hear the others.`;
    }
    case "sky": {
      const without = host.skyProblem(); if (without) return without;
      if (!to) { host.skies(); return "Press a sky here to put it behind the temple."; }
      host.setSky(to); return to === "outside" ? "The sky on the home screen follows your real day again." : `The sky on the home screen is “${skyNamed(to).name}” now. Say “change the sky” to see the others.`;
    }
    case "keep": {
      const kept = host.keepsChats();
      if (to && kept) return "I keep your chats on this device already.";
      if (to) { const problem = host.keepChats(); return problem || "I keep your chats on this device from now on."; }
      if (!kept) return "I don't keep them. Your chats go when Athena closes.";
      host.showKeep(); return "Turning that off also deletes the chats kept on this device, so I leave that to you. The switch is here in Memory.";
    }
    case "slow": return `A smaller brain answers faster. You choose it under Models in Settings. ${host.graphics() === "light" ? "The graphics are light already." : "Say “use light graphics”, and this screen is drawn more simply."}`;
    case "brain": return [to === "not" ? "I am Athena." : "", brain() || "My brain is not running yet.", host.child || to === "not" ? "" : "You can choose another one under Models in Settings."].filter(Boolean).join(" ");
    case "who": return ["Kshot3000 built me. The links to GitHub and X are beside “Built by”.", brain()].filter(Boolean).join(" ");
    case "version": host.updates(); return "The Updates page is open. It shows which version you have, and “Check for updates” looks for a newer one.";
    case "rename": return "Tell me the name too, like this: call this chat Garden.";
    case "models": {
      if (to === "delete") return host.toModels(`You can delete ${BRAINS[name]?.name ?? name} under Models in Settings.`);
      if (to === "free") return host.toModels("The uncensored versions are under Models in Settings. They are for adults only.");
      if (to === "far") return host.toModels(kin && !host.phone ? `${name} runs only on its maker's computers, so I can't think with it. ${BRAINS[kin].name} is by the same maker and runs on this device.` : `${name} runs only on its maker's computers, so I can't think with it. The ones that run on this device are under Models in Settings.`);
      if (to === "unlisted") return host.phone ? host.toModels(`${name} does not run in this phone app.`) : host.toModels(`${name} is not on my list. I can look for it on Hugging Face, where people share free models.`, null, name);
      if (to === "hub") return host.phone ? host.toModels("Looking for more models works on a PC. The brains for this phone are under Models in Settings.")
        : name ? host.toModels(`I can look for “${name}” on Hugging Face, where people share free models.`, null, name) : host.toModels("I can look on Hugging Face, where people share free models. You type what you want there.", null, "");
      return host.useBrain(to);
    }
    case "language": {
      host.languages();
      return to ? `Choose ${host.languageName(to)} here. Athena starts again in it.` : name && !["other", "different", "more", "another", "something", "my"].includes(name) ? "I don't have menus in that language yet. These are the ones I have." : "Choose a language here. Athena starts again in it.";
    }
    default: return null;
  }
}
