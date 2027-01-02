// APP-ASKS-1: "new chat", "open settings", "say that again", "open YouTube".
// The model cannot press her own buttons, and said it had. Whole sentences
// only, so a question about a chat or a setting still goes to her.
import { RegExp } from "./kept-pattern.mjs";
import { asksPcBrain } from "./pc-brain.mjs";

const LEAD = "(?:(?:hey|ok|okay|hi)[, ]+)?(?:athena[,:]? +)?(?:(?:can|could|would|will) you )?(?:please )?(?:i want to |let me |let's )?";
const TAIL = "(?:,? (?:please|now|for me|athena|thanks))*";
const whole = words => new RegExp(`^${LEAD}(?:${words})${TAIL}$`, "iu");
const CHAT = "(?:chats?|conversations?|sessions?)";
const NEW = whole(`(?:(?:start|open|begin|make|create|have) )?(?:a |an )?(?:new|fresh|another|empty|clean) (?:chat|conversation|session)|clear (?:the |this |my |our )?(?:chat|conversation|screen)`);
const SETTINGS = whole("(?:(?:open|show(?: me)?|go to|see|find|change) )?(?:the |your |my )?(?:settings|preferences|options)(?: (?:page|menu))?|where (?:are|do i find) (?:the |your |my )?settings");
const HOME = whole("(?:go|take me|back|go back|return) (?:to )?(?:the )?(?:home(?: ?(?:screen|page))?|main (?:screen|page))|home ?screen|home|close (?:everything|it all|(?:all|every)(?: of)?(?: the| my| these| open| your)* pages?)");
const OLD = whole(`(?:open|show(?: me)?|see|find|search|look (?:at|through)|go to)(?: (?:in|through))? (?:(?:my|the|our|all|all my|all the) )?(?:(?:old|past|earlier|previous|recent|saved|other) )*(?:${CHAT}|(?:chat )?history)`);
const ABOUT = new RegExp(`^${LEAD}(?:open|show(?: me)?|find|search(?: for)?|look for|go (?:back )?to|bring up) (?:(?:my|the|our|that|a) )?(?:(?:old|past|earlier|previous|last) )*(?:chat|conversation) (?:about|on|where we (?:talked|spoke) about|with) (?:the |my |our |a )?(.{2,60}?)${TAIL}$`, "i"), SEARCH = new RegExp(`^${LEAD}(?:search|look(?: (?:in|through))?|go through) (?:(?:all|my|the|our|old|past|saved) )*(?:chats|conversations|(?:chat )?history) (?:for|about) (?:the |my |our |a )?(.{2,60}?)${TAIL}$`, "i");
// TIDY-CHATS-1: one chat, all of them, or everything she keeps.
const DROP = "(?:delete|remove|erase|trash|throw away|get rid of)";
const DELETE = whole(`${DROP} (?:this|the current|this whole|this entire) (?:chat|conversation|session)`);
const DELETE_ALL = whole(`(?:${DROP}|clear|wipe) (?:all(?: of)? )?(?:(?:my|the|our|your|these) )?(?:(?:old|past|earlier|previous|recent|saved|entire|whole) )*(?:chats|conversations|(?:chat |conversation )?history)`);
const DELETE_SOME = new RegExp(`^${LEAD}${DROP} (?:(?:my|the|our|that) )?(?:(?:old|past|earlier|previous|last) )*(?:chat|conversation) (?:about|on|where we (?:talked|spoke) about) (?:the |my |our )?(.{2,60}?)${TAIL}$`, "iu");
const DELETE_DATA = whole(`(?:${DROP}|clear|wipe) (?:all(?: of)? )?(?:my|our) (?:data|information|info|stuff)|${DROP} everything (?:you (?:know|have|keep|remember|saved|stored)(?: (?:about|on) me)?|about me)`);
const RENAME = new RegExp(`^${LEAD}(?:(?:rename|title|retitle) (?:this|the|my) (?:chat|conversation|session)(?: to| as)?|(?:call|name) (?:this|the) (?:chat|conversation|session)|change (?:the |this )?(?:chat |conversation )?(?:name|title)(?: of (?:this|the) (?:chat|conversation))? to) ["“']?(.{1,60}?)["”']?${TAIL}$`, "iu");
// CHAT-ROW-1: what the "…" of a chat in the list does, by asking.
const THIS_CHAT = "(?:this|the|my|our)(?: whole| entire| full)? (?:chat|conversation)";
const PIN = whole(`pin ${THIS_CHAT}(?: (?:to|at) the top)?|(?:keep|put|leave) ${THIS_CHAT} (?:at|on|to) (?:the )?top`), UNPIN = whole(`unpin ${THIS_CHAT}|(?:don't|do not|stop) (?:keep|keeping) ${THIS_CHAT} (?:at|on) (?:the )?top`);
const CHAT_WORD = whole(`(?:export|download|save) ${THIS_CHAT}(?: (?:as|to|in|into) (?:an? )?(?:word(?: (?:doc(?:ument)?|file))?|document|docx?|file))?|(?:put|turn) ${THIS_CHAT} (?:in|into) (?:an? )?(?:word(?: (?:doc(?:ument)?|file))?|document)`);
const CHAT_PRINT = whole(`print(?: out| off)? ${THIS_CHAT}(?: out| off)?|(?:export|download|save) ${THIS_CHAT} (?:as|to) (?:an? )?pdf(?: file)?`);
const AGAIN = whole("(?:say|repeat|read)(?: me)? (?:that|it|this|your (?:last )?answer|the (?:last )?answer)(?: (?:again|once more|out ?loud|aloud|to me))*|(?:say|read)(?: that| it)? (?:out ?loud|aloud)|what did you (?:just )?say|come again|one more time|(?:i beg your )?pardon(?: me)?|say what|what was that(?: again)?|(?:(?:i'm )?sorry[,.!]* )?i (?:didn't|did not|couldn't) (?:quite |really )?(?:(?:catch|hear) (?:that|you|it|what you said)|get (?:that|what you said))|i missed (?:that|what you said)|(?:repeat|say) the last (?:part|bit|thing|sentence)(?: again)?|what was the last (?:part|bit|thing)(?: you said)?");
// VOICE-ASKS-1: "say that again slower". Only this once, so her usual speed stays.
const AGAIN_AT = whole("(?:(?:say|repeat|read)(?: me)? (?:that|it|this|your (?:last )?answer|the (?:last )?answer)|(?:once more|(?:one more time|again)),?)(?: (?:again|once more|one more time))?,?(?: but)?(?: (?:a )?(?:bit|little|lot|much))? (slower|slowly|more slowly|faster|quicker|more quickly)");
const COPY = whole("copy (?:that|it|this|your (?:last )?answer|the (?:last )?answer)(?: (?:to|on) (?:my |the )?clipboard)?");
const WINDOW = whole("(?:close|quit|exit|minimi[sz]e|maximi[sz]e|shut (?:down|off)|turn (?:yourself )?off|restart|go)(?: (?:yourself|athena|the app|this app|the window|this window|the program))?(?: (?:to )?(?:full ?screen))?|(?:make (?:the window|yourself|it) )?full ?screen|exit full ?screen");

// LISTS-2: "put my shopping list on my phone", "sync my phone and PC".
const DEVICE = "(?:(?:my|our|the|this|your|both|all) )*(?:other )?(?:phone|mobile|tablet|pc|computer|laptop|desktop|devices?)(?: too| as well)?", KEPT = "(?:(?:my|our|the|all) )*(?:(?:shopping|grocery|to-?do) )?(?:lists?|notes|memory)(?: and (?:my )?(?:lists?|notes))?";
const HOW = "(?:(?:how )?(?:can|do|could|would) i )?";
const DEVICES = whole(`${HOW}(?:connect|link|pair|sync)(?: up)?(?: (?:to|with))? ${DEVICE}(?: (?:and|to|with) (?:${DEVICE}|you|athena|each other))?|${HOW}(?:sync|share|put|send|get|copy|see|keep|have|use|open|move)(?: up)? ${KEPT} (?:to|with|on|onto|between|across) ${DEVICE}(?: and ${DEVICE})?|(?:is|are|do i have|will i have) ${KEPT} (?:also )?on ${DEVICE}|sync ${KEPT}|(?:show|open)(?: me)? (?:my|your) (?:connected )?devices`);

/** "Text mom", with no word of what it should say. */
const TEXT_WHO = /^(?:(?:hey|ok|okay|so|please|athena)[, ]+)*(?:(?:can|could|will|would) you (?:please )?|i (?:want|need) to )?(?:[Tt]ext|[Mm]essage|[Ss]end (?:an? )?(?:text|sms|message)(?: message)? to) (?:(?:my )?(?:mom|mum|dad|mother|father|wife|husband|brother|sister|son|daughter|boss|friend|girlfriend|boyfriend|grandma|grandpa|neighbou?r|landlord|roommate|partner)|\p{Lu}[\p{L}'-]+(?: \p{Lu}[\p{L}'-]+)?)(?: (?:back|now|for me|please))*$/u;
const CALL = whole("(?:call|phone|ring|dial) (?!me\\b|it\\b|this\\b|that\\b|the function|a (?:function|day|meeting))(?:up )?(?:my |the )?[\\p{L}][\\p{L}'. ]{1,30}");
const TEXT = new RegExp(`^${LEAD}(?:text|message|sms|send a (?:text|message) to) (?:my )?(?!me\\b|the\\b|a\\b|in\\b)[\\p{L}]{2,20},? (?:(?:that|saying|and say|to say|and tell (?:him|her|them)(?: that)?),? |(?=(?:i'm|i'll|i|we|we'll|we're|can you|could you|please|happy|running|on my|be there|see you)\\b))(.{3,90}?)${TAIL}$`, "iu");

/** The pages people ask for by name; the name is all they said, so the address is ours. */
const SITES = new Map(Object.entries({
  youtube: "https://www.youtube.com/", google: "https://www.google.com/", gmail: "https://mail.google.com/", "google mail": "https://mail.google.com/", "google maps": "https://www.google.com/maps", "google drive": "https://drive.google.com/", "google docs": "https://docs.google.com/", "google calendar": "https://calendar.google.com/",
  outlook: "https://outlook.live.com/", "yahoo mail": "https://mail.yahoo.com/", yahoo: "https://www.yahoo.com/", bing: "https://www.bing.com/", duckduckgo: "https://duckduckgo.com/",
  amazon: "https://www.amazon.com/", ebay: "https://www.ebay.com/", etsy: "https://www.etsy.com/", walmart: "https://www.walmart.com/", target: "https://www.target.com/", "best buy": "https://www.bestbuy.com/", ikea: "https://www.ikea.com/", craigslist: "https://www.craigslist.org/",
  netflix: "https://www.netflix.com/", hulu: "https://www.hulu.com/", "disney plus": "https://www.disneyplus.com/", twitch: "https://www.twitch.tv/", spotify: "https://open.spotify.com/", "apple music": "https://music.apple.com/", soundcloud: "https://soundcloud.com/",
  facebook: "https://www.facebook.com/", instagram: "https://www.instagram.com/", twitter: "https://x.com/", tiktok: "https://www.tiktok.com/", reddit: "https://www.reddit.com/", pinterest: "https://www.pinterest.com/", linkedin: "https://www.linkedin.com/", whatsapp: "https://web.whatsapp.com/", discord: "https://discord.com/app", telegram: "https://web.telegram.org/",
  wikipedia: "https://www.wikipedia.org/", github: "https://github.com/", imdb: "https://www.imdb.com/", bbc: "https://www.bbc.com/", "bbc news": "https://www.bbc.com/news", cnn: "https://www.cnn.com/", espn: "https://www.espn.com/", "new york times": "https://www.nytimes.com/", "weather channel": "https://weather.com/",
}));
const PAGE = new RegExp(`^${LEAD}(?:open|go to|launch|start|pull up|bring up|take me to|show me|visit)(?: up)? (?:the )?(.{2,60}?)(?: (?:website|site|web ?page|page|\\.com))?(?: (?:in|on|with) (?:my|the|a) (?:web )?browser)?${TAIL}$`, "i");
const DOMAIN = /^(?:https?:\/\/)?((?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:com|org|net|gov|edu|io|co|tv|info|news|app|dev|ai|me|us|uk|co\.uk|ca|de|fr|es|it|nl|eu|at|ch|au|com\.au|pt|br|com\.br|mx|in|ie|nz|se|no|dk|fi|pl|jp))((?:\/[\w./%~-]*)?)$/i;

const tidy = text => String(text ?? "").trim().replace(/[’]/g, "'").replace(/\s+/g, " ").replace(/[?.!\s]+$/, "");
/** "Put my list on my phone" is about her devices, not a thing for a list. */
export const asksDevices = content => { const text = tidy(content); return text.length <= 110 && DEVICES.test(text); };
/** What the owner asks of the app itself: {do, about?}, or null. */
export function parseAppRequest(content) {
  const text = tidy(content);
  if (!text || text.length > 110) return null;
  if (NEW.test(text)) return { do: "new" };
  if (SETTINGS.test(text)) return { do: "settings" };
  if (HOME.test(text)) return { do: "home" };
  if (DELETE.test(text)) return { do: "delete" };
  if (DELETE_ALL.test(text)) return { do: "deleteAll" };
  if (DELETE_DATA.test(text)) return { do: "privacy" };
  const name = RENAME.exec(text);
  if (name) return { do: "rename", title: name[1] };
  if (PIN.test(text)) return { do: "pin" };
  if (UNPIN.test(text)) return { do: "unpin" };
  if (CHAT_WORD.test(text)) return { do: "chatWord" };
  if (CHAT_PRINT.test(text)) return { do: "chatPrint" };
  const about = ABOUT.exec(text) ?? SEARCH.exec(text) ?? DELETE_SOME.exec(text);
  if (about) return { do: "chats", about: about[1] };
  if (OLD.test(text)) return { do: "chats", about: "" };
  if (AGAIN.test(text)) return { do: "again" };
  const at = AGAIN_AT.exec(text);
  if (at) return { do: "again", pace: /slow/i.test(at[1]) ? -1 : 1 };
  if (COPY.test(text)) return { do: "copy" };
  // "Go" and "restart" alone are said to her, not to the window.
  const sms = TEXT.exec(text);
  if (sms) return { do: "text", words: `${sms[1].charAt(0).toUpperCase()}${sms[1].slice(1)}.` };
  if (TEXT_WHO.test(text)) return { do: "textWho" };
  if (asksPcBrain(text)) return { do: "pcBrain" };
  if (asksDevices(text)) return { do: "devices" };
  if (CALL.test(text)) return { do: "call" };
  if (WINDOW.test(text) && !/^(?:go|restart|shut (?:down|off)|turn (?:yourself )?off)$/i.test(text)) return { do: "window" };
  return null;
}
/** YouTube's own search page for these words, which are the owner's. */
export const videoSearch = words => ({ name: "YouTube", address: `https://www.youtube.com/results?search_query=${encodeURIComponent(words)}`, known: true });
const VIDEOS = "(?:you ?tube)(?: videos?)?", FOR_VIDEO = new RegExp(`^${LEAD}(?:(?:search|look(?: on)?|check|browse) ${VIDEOS} for|you ?tube) (.{2,80}?)${TAIL}$`, "i"), ON_VIDEO = new RegExp(`^${LEAD}(?:play|find|search(?: for)?|look(?: up| for)|watch|show(?: me)?|open|put on|get|listen to)(?: me| us)? (.{2,80}?) (?:on|in|from) ${VIDEOS}${TAIL}$`, "i");
/** {name, address, known} for "open YouTube" or "go to bbc.com", or null. */
export function parsePageRequest(content) {
  const text = tidy(content), video = text.length <= 110 && (FOR_VIDEO.exec(text) ?? ON_VIDEO.exec(text))?.[1].replace(/^(?:some|a|an|the) (?=(?:videos?|music|songs?)\b)/i, "").replace(/[“”"]/g, "");
  if (video && !/^(?:it|this|that|them|something|anything|a video|videos?|music|songs?|channel|premium|shorts|tv|kids|history|my .*|what's .*|not .*)$/i.test(video) && !/^(?:is|was|has|won't|isn't|doesn't|keeps|channel|premium|account)\b/i.test(video)) return videoSearch(video);
  const said = text.length <= 110 && PAGE.exec(text)?.[1].toLowerCase();
  if (!said) return null;
  const known = SITES.get(said) ?? SITES.get(said.replace(/\.com$/, ""));
  if (known) return { name: said.replace(/\.com$/, "").replace(/(?:^| )[a-z]/g, letter => letter.toUpperCase()).replace(/^(?:Bbc|Cnn|Espn|Imdb)/, word => word.toUpperCase()).replace("Youtube", "YouTube").replace("Ebay", "eBay").replace("Tiktok", "TikTok").replace("Linkedin", "LinkedIn").replace("Whatsapp", "WhatsApp").replace("Github", "GitHub").replace("Duckduckgo", "DuckDuckGo"), address: known, known: true };
  const domain = DOMAIN.exec(said);
  return domain ? { name: domain[1], address: `https://${domain[1]}${domain[2] || "/"}`, known: false } : null;
}
