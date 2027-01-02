/**
 * LINK-TALK-1: what is said about linking things: the email, the calendar, the
 * smart home, the phone and the PC, other programs, and add-ons. "Do I need a
 * password", "where do I get it", "is it safe", "is my email connected", "take
 * it off again". No reader knew these, so they went to her model, which made up
 * menus that do not exist and links that were never there.
 *
 * Fixed rules, English. The steps are the ones on the pages themselves
 * (mail-view.mjs, calendar-view.mjs, home-view.mjs). Nothing is ever linked or
 * unlinked from a sentence: both stay a press on the page.
 */
import { kept } from "./kept-pattern.mjs";

const LEAD = /^(?:(?:hey|hi|ok|okay|so|and|but|oh|well|um|uh|wait|actually|now|then|athena)[,.! ]+)*(?:please )?/i, TAIL = /(?:,? (?:please|pls|thanks|thank you|now|ok|okay|athena))*[.!?\s]*$/i;
const plain = text => String(text ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim().replace(/\b(what|how|who|where|when|that|it|there)s\b/gi, "$1's").replace(/\b(does|is|do|did|ca|wo|has|have)nt\b/gi, "$1n't").replace(LEAD, "").replace(TAIL, "");

/** How each service gives out a password of its own, as the pages say it. */
const MAIL = {
  gmail: ["Gmail", "Turn on 2-Step Verification for your Google account, if it is off. Then open myaccount.google.com/apppasswords, make one named Athena, and paste the 16 letters into the page."],
  icloud: ["iCloud", "Open account.apple.com and sign in. Open “App-Specific Passwords”, make one named Athena, and paste it into the page."],
  yahoo: ["Yahoo or AOL", "Open the Security page of your account, make an app password named Athena, and paste it into the page."],
  fastmail: ["Fastmail", "In Fastmail, open Settings, then Privacy & Security. Make an app password that may use mail, and paste it into the page."],
};
const CALENDAR = {
  google: ["Google", "Open Google Calendar on a computer, then Settings. Pick your calendar on the left, then “Integrate calendar”. Copy the “Secret address in iCal format” and paste it into the page. I can read it then, but not change it."],
  outlook: ["Outlook", "Open Outlook on the web, then Settings, Calendar, Shared calendars. Under “Publish a calendar”, pick yours and “Can view all details”. Copy the ICS link and paste it into the page. I can read it then, but not change it."],
  icloud: ["iCloud", "Open account.apple.com and sign in. Open “App-Specific Passwords”, make one named Athena, and paste it into the page."],
  fastmail: ["Fastmail", "In Fastmail, open Settings, then Privacy & Security. Make an app password that may use calendars, and paste it into the page."],
  yahoo: ["Yahoo", "Open the Security page of your Yahoo account, make an app password named Athena, and paste it into the page."],
};
/** Asked how it goes. */
const HOW = "how(?: do i (?:do (?:it|that|this)|set (?:it|that|this|one) up|set up (?:it|that|one)|connect (?:it|that)|link (?:it|that)|start)| does (?:it|that) work| to do (?:it|that))?|what(?: do i)?(?: do| now| next)+|what (?:are the|do i have to do|should i do)(?: steps)?|walk me through it|show me how|help me(?: with (?:it|that))?|i (?:don't|do not) know how";
const SERVICE = [["gmail", /\bg-?mail\b|\bgoogle\b/i], ["icloud", /\bi-?cloud\b|\bapple\b|\bme\.com\b|\bi-?phone\b/i], ["yahoo", /\byahoo\b|\baol\b/i], ["fastmail", /\bfastmail\b/i], ["outlook", /\boutlook\b|\bhotmail\b|\blive\.com\b|\bmicrosoft\b|\bmsn\b|\boffice ?365\b/i]];
/** @returns {string} the service that is named, or "" */
export const serviceIn = (text, calendar = false) => { const id = SERVICE.find(([, form]) => form.test(text))?.[0] ?? ""; return calendar && id === "gmail" ? "google" : id; };
const TOKEN = "Open Home Assistant and press your name at the bottom left. Open Security and scroll to “Long-lived access tokens”. Press “Create token”, name it Athena, copy it, and paste it on my Home page under the address of your Home Assistant.";
const OUTLOOK_MAIL = "Outlook.com and Hotmail can't be linked yet: Microsoft lets in only apps that are registered with them. I can still write the letter here, and you copy it into your mail.";

const KEEPS = {
  mail: "Yes. The app password stays in my settings on this device. The chat and my brain never see it. Your letters go only between this device and your mail service, and nothing is sent until you press Send. You can take the app password back at your mail service at any time.",
  calendar: "Yes. What you paste stays in my settings on this device. Your events go only between this device and your calendar service, and I ask before each change.",
  home: "Yes. The token stays in my settings on this device, and the chat and my brain never see it. Unlocking a door or opening a garage always waits for your yes, and an alarm I never turn off.",
  links: "What a task needs goes to that service, and only when you ask for something there. I stop for your yes before I change anything. Keys stay in my settings on this device, and my brain never sees them. Add only programs you trust.",
  devices: "Yes. Your notes and lists go straight from one device to the other over your own Wi-Fi, encrypted, with no cloud and no account.",
  addons: "Each one runs in a closed box: no files, chats, notes, camera or commands. Before you add it you see what it may do, such as asking my brain a question or reading from a website it names.",
};
const AREA = [["mail", "(?:e-?mails?|inbox|mail(?: account)?|e-?mail account|g-?mail|outlook|hotmail|yahoo mail)"], ["calendar", "(?:(?:google |outlook |apple |icloud |i-?phone |work |yahoo )?calendars?)"], ["home", "(?:smart ?home|home assistant|house|lights|smart lights)"], ["devices", "(?:phone|i-?phone|android|android phone|other (?:device|phone|computer|pc)|pc|computer|tablet)"]];
const areaOf = words => AREA.find(([, form]) => kept(`^(?:my |the |our |your )?${form}$`, "i").test(words))?.[0] ?? "";
const OPEN = { mail: "mail", calendar: "calendar", home: "home", links: "links", devices: "devices", addons: "addons" };
const list = names => names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;

/** What cannot be linked, and what she can do instead. */
const NO_LINK = [
  ["(?:bank|bank account|checking account|credit card|paypal|venmo|cash ?app|zelle|chase|wells fargo|bank of america|capital one)", "No, and a bank password belongs nowhere but at your bank. Tell me what you spend, such as “I spent 40 on gas”, and I keep count of it on this device."],
  ["(?:facebook|instagram|insta|tik ?tok|twitter|x account|snapchat|linkedin|reddit|pinterest)(?: account)?", "No, I have no way into it. I can write the post with you here, and you copy it over."],
  ["(?:whats ?app|messenger|telegram|signal|text messages|messages|imessage|sms)", "No, other apps' messages are closed to me. I can write the message, and you copy it over."],
  ["(?:fitbit|apple watch|garmin|apple health|google fit|samsung health|smart ?watch|watch|strava|my fitness ?pal)", "No, I can't read a watch or a health app. Tell me in a sentence, such as “I ran 3 miles” or “I slept 7 hours”, and I keep count."],
  ["(?:alexa|echo|google home|google nest|nest|siri|home ?kit|hue|philips hue|ring|ring doorbell|wyze|smart ?things|tp-?link|kasa|ecobee|sonos|thermostat|garage(?: door)?|doorbell|roomba)", "Not straight. Home Assistant, a free program that runs at home, joins devices of nearly every brand, and I work with that. Say “connect my smart home”, and I show you how."],
  ["(?:spotify|you ?tube(?: music)?|apple music|pandora|sound ?cloud|amazon music|tidal)(?: account)?", "No, I can't sign in to it or play inside it, but I can open it: say “open Spotify” or “open YouTube”. Free radio and your own music files play right here."],
  ["(?:car|truck|tesla)", "No, I can't reach a car. I can remind you of its service, and keep count of gas and repairs."],
  ["(?:netflix|hulu|disney(?: ?(?:plus|\\+))?|amazon|prime video|uber|doordash|ebay)(?: account)?", "No, I have no link to it. On the PC I can open a website and work in it while you watch, and I stop before anything is bought."],
];

const WHICH = "Your **email** (Gmail, iCloud, Yahoo, AOL, Fastmail and others), your **calendar** (iCloud, Fastmail and Yahoo to read and change, Google and Outlook to read), your **smart home** through Home Assistant, your **phone and your PC** with each other, and **other programs** such as Notion, Linear or GitHub. Say “connect my email”, for example. Nothing is linked until you do it on the page.";

/**
 * @param {string} content
 * @param {object} now
 *   `area`, what was spoken of a moment ago ("mail", "calendar", "home", "links", "devices", "addons", "offline" or "");
 *   `asks`, what the owner said lately, oldest first; `mail`, the linked address; `calendars`, `links`, `devices`, names;
 *   `home`, linked or not; `addons`, those she has; `offered`, those that can be added; `phone`, this is one
 * @returns {{ say: string, open?: string, service?: string, area: string } | string | null} what she says and what page opens, or the sentence for the readers after this one
 */
export function linkTalk(content, { area = "", asks = [], mail = "", calendars = [], home = false, links = [], devices = [], addons = [], offered = [], phone = false } = {}) {
  const text = plain(content); if (!text || text.length > 130) return null; const is = form => kept(`^(?:${form})$`, "i").exec(text); let m;
  const tell = (say, at, open = "", service = "") => ({ say, area: at, ...(open && { open }), ...(service && { service }) });
  const linked = [mail && `your email, ${mail}`, calendars.length && `${calendars.length > 1 ? "the calendars" : "the calendar"} ${list(calendars)}`, home && "your smart home", ...links, devices.length && `notes and lists with ${list(devices)}`].filter(Boolean);
  const has = { mail: !!mail, calendar: calendars.length > 0, home, links: links.length > 0, devices: devices.length > 0, addons: addons.length > 0 };
  const START = { mail: "Say “connect my email”, and I show you how.", calendar: "Say “connect my calendar”, and I show you how.", home: "Say “connect my smart home”, and I show you how.", devices: "Say “connect my phone”, and I show you how.", links: "Say “open connections” to add one." };
  const NAMES = { mail: "your email", calendar: "your calendar", home: "your smart home", devices: phone ? "your PC" : "your phone", links: "another program" };

  // ── What there is ──
  if (is("(?:what|which)(?: (?:all|else|other|things|apps|programs|accounts|services|devices))*(?: things| apps| programs| accounts| services)? (?:can|could) (?:i|you|we) (?:connect|link|hook up|pair)(?: (?:to|with))?(?: (?:you|athena|here|it))?|what(?: else)? (?:can|does|do) (?:you|athena|it) (?:connect|link|hook up|work) (?:to|with)|what (?:connections|links) (?:are there|do you have|can i (?:use|add))") || area && area !== "addons" && is("what else|what else is there|what other ones(?: are there)?")) return tell(`${linked.length ? `Linked now: ${list(linked)}.\n\n` : ""}${WHICH}`, area || "links");
  if (is("what(?:'s| is| are)(?: (?:all|everything))? (?:connected|linked|hooked up)(?: (?:now|here|so far|already|right now))?|what (?:did|have) i (?:already )?(?:connect|link|connected|linked)(?: (?:already|so far))?|what are you (?:connected|linked|hooked up) (?:to|with)|(?:are you|am i) (?:connected|linked) to anything")) return tell(linked.length ? `Linked now: ${list(linked)}.` : "Nothing is linked yet. I work with what is on this device. Say “what can I connect” to hear what there is.", area && area !== "offline" ? area : "links", linked.length ? "links" : "");
  if ((m = is("(?:is|are|did i (?:connect|link|set up)|have i (?:connected|linked|set up)|did) (.{2,30}?)(?: (?:get )?(?:connected|linked|hooked up|set up|paired|synced|on here))?(?: (?:yet|already|right|now|to you|with you|here))*")) && /\b(?:connect|link|hooked|set up|pair|synced)/i.test(text)) {
    const at = areaOf(m[1]) || /^(?:it|that|this|they|we)$/i.test(m[1]) && NAMES[area] && area; if (at) return tell(has[at] ? at === "mail" ? `Yes, ${mail} is linked.` : at === "calendar" ? `Yes: ${list(calendars)}.` : at === "devices" ? `Yes, with ${list(devices)}. Notes and lists go across while both are open on the same Wi-Fi.` : at === "links" ? `Yes: ${list(links)}.` : "Yes, your home is linked." : `No, not yet. ${START[at]}`, at);
  }

  // ── To link one ──
  const LINK = "(?:can you |could you |can i |could i |how (?:do|can|would) (?:i|you) |i want to |i'd like to |i need to |let's |help me |will you |do you )?(?:connect|link|hook up|hook|add|set up|sync|pair|attach|sign in to|sign into|log in to|log into|get into|access|read|see|work)(?: (?:you|yourself|athena|up))?(?: (?:to|with|into))?";
  const WITH = `(?:${LINK}|(?:do|does|can|will) (?:you|it|athena|this) (?:also )?(?:work|talk|connect) (?:with|to)|(?:are|is) (?:you|it|this) compatible with|can i use(?: (?:you|this|it) with)?)`;
  if ((m = is(`${LINK} (?:my |the |our )?(?:(google|g-?mail|outlook|apple|i-?cloud|i-?phone|yahoo|fastmail|work|hotmail|microsoft)(?:'s)? )?calendars?(?: (?:to|with|on|from) (?:my )?(google|g-?mail|outlook|apple|i-?cloud|i-?phone|yahoo|fastmail|you|athena|here))?`)) && !/^(?:add|(?:can (?:you|i) )?(?:read|see|access|work|get into))\b/i.test(text)) { const id = serviceIn(`${m[1] ?? ""} ${m[2] ?? ""}`, true); return CALENDAR[id] ? tell(`${CALENDAR[id][1]} The page is open.`, "calendar", "calendar", id) : tell("I can show the calendar you already use: iCloud, Fastmail and Yahoo to read and change, Google and Outlook to read. Which one is it? Pick it on the page, and it says how.", "calendar", "calendar"); }
  if (is(`${LINK} (?:my |the )?(?:outlook|hotmail|microsoft|office ?365)(?: (?:e-?mail|mail|account|inbox))*(?: (?:to|with) (?:you|athena))?`) && !/calendar/i.test(text)) return tell(OUTLOOK_MAIL, "mail");
  if (!mail && (m = is(`${LINK} (?:my |the )?(g-?mail|i-?cloud|yahoo|aol|fastmail)(?: (?:e-?mail|mail|account|inbox))*(?: (?:to|with) (?:you|athena))?`))) { const id = serviceIn(m[1]); return tell(`${MAIL[id][1]} Your normal password will not work there. The page is open.`, "mail", "mail", id); }
  if ((m = is(`${WITH} (?:my |the |our |an? )?(.{3,30}?)(?: (?:to|with) (?:you|athena|it|this))?`)) || area && area !== "offline" && (m = is("(?:what|how) about (?:my |the |an? )?(.{3,30})|(?:my |the )(.{3,30})|(?:i (?:have|use|got) (?:an? )?)(.{3,30})"))) { const name = m[1] ?? m[2] ?? m[3] ?? "", hit = NO_LINK.find(([form]) => kept(`^(?:${form})$`, "i").test(name)); if (hit && !(m[2] && /^(?:car|truck|tesla|watch|echo|ring|signal|messages)$/i.test(name))) return tell(hit[1], /Home Assistant/.test(hit[1]) ? "home" : area && area !== "offline" ? area : "links"); }

  if ((m = is(`${WITH} (?:my )?(notion|linear|github|home ?assistant|slack|trello|asana|google drive|drive|dropbox|one ?drive|to-?doist|evernote|jira|figma|airtable|discord|microsoft teams|teams|zoom)(?: (?:account|workspace))?(?: (?:to|with) (?:you|athena))?`)) && !links.some(name => name.toLowerCase().includes(m[1].toLowerCase()))) {
    const name = { github: "GitHub", "google drive": "Google Drive", drive: "Google Drive", onedrive: "OneDrive", "one drive": "OneDrive", dropbox: "Dropbox", "microsoft teams": "Teams" }[m[1].toLowerCase()] ?? m[1][0].toUpperCase() + m[1].slice(1).toLowerCase();
    if (/^home ?assistant$/i.test(m[1])) return tell(home ? "Your home is linked already. Say “what's on”, or “turn off the lights”." : `Yes. ${TOKEN}`, "home", home ? "" : "home");
    return tell(/^(?:notion|linear|github)$/i.test(m[1]) ? `Yes. Press ${name} on the page${/github/i.test(m[1]) ? ", and paste a token from your GitHub settings" : " and sign in there"}. Then say, for example, “search ${name} for the lease”. I ask before I change anything.` : `Only if ${name} offers “MCP”, the common language between an AI and other programs. Look for that word on its website, copy the address, and paste it into the box on the page. Ready to add are Notion, Linear and GitHub.`, "links", "links");
  }

  if (is("(?:what|which) mcp servers?(?: (?:can i (?:use|add|connect)|are there|do you (?:have|know|support)))?|(?:do|can) you (?:support|use|do|speak|work with) mcp(?: servers?)?|what(?:'s| is) (?:an? )?mcp(?: servers?)?|connect (?:an? )?mcp servers?")) return tell(`MCP is the common language between an AI and other programs. Ready to add are ${phone ? "GitHub and Home Assistant" : "a folder on this PC, Notion, Linear, GitHub and Home Assistant"}. Anything else whose website offers “MCP” works too: copy its address and paste it into the box on the page.`, "links", "links");
  if (is("can (?:you|i) (?:read|open|import|load|add) (?:my |an? )?(?:i-?cal|\\.?ics)(?:endar)?(?: (?:file|link|address))?")) return tell("A link, yes: paste the address that ends in .ics on the page, and I read that calendar. A file alone I can't take in. It holds only one day's copy, so link the calendar it came from.", "calendar", "calendar");

  // ── Add-ons ──
  if (is("what(?:'s| is| are)(?: an?| the| your)? add[- ]?ons?(?: for)?|what (?:do|does)(?: an?)? add[- ]?ons? do")) return tell(`An add-on is a small screen or skill that somebody else made, such as a focus timer. They are free. You see first what one may do, and it never gets your files or chats.${addons.length ? ` You have ${list(addons)}.` : ""} Say “what add-ons are there” to hear them.`, "addons");
  if (is("(?:what|which) (?:add[- ]?ons?|extensions|plug-?ins)(?: (?:are there|do you have|can i (?:get|add|use)|are available|exist|is there))?|(?:do you have|are there)(?: any)? (?:add[- ]?ons|extensions|plug-?ins)|(?:list|tell me about)(?: the| your)? add[- ]?ons") || area === "addons" && is("(?:give me|show me|like) an example|(?:such as|like) what|for example|(?:which|what) (?:ones?|others?) (?:are there|do you have|can i (?:get|add))|what(?:'s| is) there|add one")) {
    const open = offered.filter(each => !addons.includes(each.name));
    return tell(`${addons.length ? `You have ${list(addons)}. ` : ""}${open.length ? `You can add:\n\n${open.map(each => `- **${each.name}**: ${each.about.replace(/[.]$/, "")}`).join("\n")}\n\nPick one on the page. It shows what it may do before you add it.` : "The page shows those that can be added."} They are free.`, "addons", "addons");
  }
  if (area === "addons") {
    if (is("(?:are|is) (?:they|it|that|add[- ]?ons)(?: all)? free|(?:do|does) (?:they|it|that) cost(?: (?:anything|money|something))?|how much (?:are they|is it|do they cost|does it cost)")) return tell("Yes, add-ons are free.", "addons");
    if ((m = is("(?:can you |could you )?(?:make|build|create|write)(?: me)? (?:one|an add[- ]?on|my own)(?: (?:that|to|which|for) (.{4,90}))?|(?:can i|how do i) (?:make|build|create|write) (?:one|my own|an add[- ]?on)()"))) return m[1] ? `make me an app that ${m[1].replace(/^(?:can|will) /i, "")}` : tell("Yes. Tell me what it should do, such as “make me an app that counts my coffees”. I build it in the Workshop, and there “Share as an add-on” makes a file of it that you can give to others.", "addons");
    if (is("(?:how (?:do|can) i |can i |can you |i want to )?(?:remove|delete|uninstall|get rid of|take off|turn off|undo)(?: (?:it|one|them|that|this|an add[- ]?on))?(?: again| off)?")) return tell(addons.length ? "Press Remove beside it on the page. What it kept goes with it." : "You have added none yet, so there is nothing to remove.", "addons", addons.length ? "addons" : "");
  }

  if (!area) return null;
  if (area === "offline") return is("(?:turn|switch|put) (?:it|that|the internet) (?:back )?on(?: again)?|(?:go )?back on(?:line)?|undo(?: (?:it|that))?|on again|connect(?: again)?|reconnect") ? "go online" : null;

  // ── About the one that was spoken of ──
  const about = [...asks.slice(-4), text].reverse().map(each => serviceIn(each, area === "calendar")).find(Boolean) ?? "";
  if (is("is (?:it|that|this)(?: really| all)? (?:safe|private|secure|ok|okay|risky|dangerous)(?: (?:to do|to use|to do that))?|(?:are|is) (?:they|it) safe|can i trust (?:it|that|this|you)(?: with (?:it|that|my password))?|(?:who|what) (?:can |else can )?sees? (?:it|that|my (?:emails?|mail|password|data|events))|do you (?:keep|store|save|see|read|sell|share) (?:it|that|my (?:password|emails?|mail|data|token)|everything)(?: anywhere)?|where (?:does|do) (?:my |the )?(?:password|token|emails?|data|it|that|they) go|where (?:do you|is it|is that|are they) (?:keep|store|stored|kept|saved)(?: it| that| my password)?|(?:does|will) (?:anyone|anybody|somebody|google|it) (?:else )?(?:see|read|get) (?:it|that|my (?:emails?|mail|data|password))")) return tell(KEEPS[area], area);
  if (!/\boff (?:my|the|our)\b/i.test(text) && is("(?:(?:how (?:do|can|would) i|can i|can you|i want to|please) )?(?:disconnect|unlink|unhook|unpair|remove|take (?:it |that )?off|delete|turn (?:it |that )?off|undo|cancel|sign out(?: of)?|log out(?: of)?|get rid of)(?: (?:it|that|this|them|my (?:e-?mail|account|calendar|home|phone)|the (?:connection|link|account|calendar|phone)))?(?: again| off)?")) return tell(has[area] ? { mail: "Press Unlink beside it, and then “Yes, unlink”. Nothing in your mail is changed.", calendar: "Press Unlink beside it, and then “Yes, unlink”. Nothing in your calendar is changed.", home: "Press Unlink on the Home page. That forgets the token too.", links: "Press it on the page, and then Remove. Its keys go with it.", devices: "Press Remove beside it under Your devices. What is on the other device stays there." }[area] : "Nothing is linked there, so there is nothing to take off.", area, has[area] ? OPEN[area] : "");
  if (area === "mail") {
    const STEPS = MAIL[about]?.[1];
    if (is("(?:i (?:use|have|got|am on)|it's|it is|mine is|that would be|use) (?:an? )?(.{3,30}?)(?: (?:account|e-?mail|mail|address))*|(g-?mail|outlook|hotmail|yahoo|aol|i-?cloud|fastmail)") && serviceIn(text)) { const id = serviceIn(text); return id === "outlook" ? tell(OUTLOOK_MAIL, "mail") : tell(`${MAIL[id][1]} Your normal password will not work there.`, "mail", "mail", id); }
    if (is("(?:do|will) (?:i|you) need (?:a |my |the )?(?:password|log ?in)|(?:which|what) password(?: (?:is it|do i (?:use|need|put(?: in)?|type)|do you (?:need|want)))?|can i (?:use|put in) my (?:normal |regular |own |real )?password|my (?:normal |regular )?password does(?:n't| not) work|why (?:can't i use|not) my (?:normal |regular |own )?password|what(?:'s| is) an? app(?:-specific)? password")) return tell(`An app password: one that your mail service makes for a single app. Your normal password will not work, and you can take this one back at any time. ${STEPS ? "Ask “where do I get it”, and I give you the steps." : "Pick your service on the page, and it says where to make one."}`, "mail");
    if (is("why(?: not| is that|'s that)?|(?:is there|any) another way|what can i do(?: then)?|so what now") && about === "outlook") return tell("Microsoft lets in only apps that are registered with them, and I am not yet. Another address, such as Gmail or iCloud, works. Your Outlook calendar works too, to read: say “connect my Outlook calendar”.", "mail");
    if (is(`(?:${HOW}|(?:where|how) (?:do|can) i (?:get|find|make|create|set up) (?:it|one|that|an? app(?:-specific)? password|the (?:app )?password)|i (?:can't|cannot|don't) (?:find|see|know how|know where)(?: (?:it|that|to (?:get|find|make) (?:it|one)))?)`)) return tell(mail ? `${mail} is linked already. Ask me “any new emails?”.` : STEPS ?? "Pick your mail service on the page. It says where to make an app password, and you paste that there.", "mail", mail ? "" : "mail", mail ? "" : MAIL[about] ? about : "");
    if (is("it (?:does(?:n't| not)|did(?:n't| not)|won't|will not|is(?:n't| not)) (?:work|working|connect|let me(?: in)?|accept (?:it|my password)|take (?:it|my password))|(?:it says )?(?:wrong|bad|invalid|incorrect) (?:password|login)|(?:the )?login failed|it (?:failed|says (?:it )?(?:failed|no))|that did(?:n't| not) work")) return tell(`Most often it is the normal password instead of an app password, or a space too many. ${about === "gmail" ? "For Gmail, 2-Step Verification has to be on first, or Google makes none. " : ""}${about === "outlook" ? OUTLOOK_MAIL : "Make a new app password, and paste it in once more."}`, "mail");
    if (!mail && is("(?:any|anything)(?: new)?(?: (?:e-?mails?|mail|letters?))? from (?!the\\b).{2,30}|(?:any|got any|do i have any) (?:new )?(?:e-?mails?|mail)|what(?:'s| is) new|read (?:it|them)(?: to me)?")) return tell("I can't look yet: no email is linked. Pick your service on the page, and I show you how.", "mail", "mail");
  }
  if (area === "calendar") {
    if (is("(?:i (?:use|have|got)|it's|it is|mine is|the) (?:an? |my )?(?:google|g-?mail|outlook|apple|i-?cloud|i-?phone|yahoo|fastmail|microsoft|hotmail)(?: (?:calendar|one|account))*|google|outlook|i-?cloud|apple|yahoo|fastmail")) { const id = serviceIn(text, true); return tell(CALENDAR[id][1], "calendar", "calendar", id); }
    if (is(`(?:${HOW}|(?:where|how) (?:do|can) i (?:get|find) (?:it|that|the (?:address|link|password))|i (?:can't|cannot|don't) (?:find|see)(?: (?:it|that))?)`)) return tell(CALENDAR[about]?.[1] ?? "Pick the one you use on the page: Google, Outlook, iCloud, Fastmail, Yahoo or another. It says what to copy, and you paste that there.", "calendar", "calendar", CALENDAR[about] ? about : "");
    if (is("why (?:not|can't you (?:change|add(?: to)?|edit) (?:it|that|them)|only read(?: it)?)|can you (?:change|add(?: to)?|edit|write(?: in| to)?) (?:it|that|them)(?: too)?")) return tell("With Google and Outlook I can only read: they allow changes only to apps registered with them. iCloud, Fastmail and Yahoo I can change, after your yes. What you tell me goes into my own calendar here, on this device.", "calendar");
  }
  if (area === "home") {
    if (is(`${HOW}|(?:where|how) (?:do|can) i (?:get|find|make|create) (?:it|one|that|the (?:access )?token|a token)|what(?:'s| is) (?:a|the) (?:access )?token|(?:which|what) token(?: do you (?:need|want))?|it's (?:a )?home assistant|i (?:have|use|got) home assistant`)) return tell(home ? "Your home is linked already. Say “what's on”, or “turn off the lights”." : TOKEN, "home", home ? "" : "home");
    if (is("what(?:'s| is) (?:that|it|home assistant)|what(?:'s| is) home assistant(?: for)?|do i need (?:it|that|home assistant|anything|something)(?: (?:for (?:it|that)|for my lights))?|i (?:don't|do not) have (?:it|that|one|home assistant)|how do i get (?:it|home assistant)|does it cost(?: (?:anything|money))?|is (?:it|that) free")) return tell("Home Assistant is a free program that runs on a small computer at home and joins lights, locks, heating and more, of nearly every brand. I work through it, so it has to be there first. It is at home-assistant.io.", "home");
    if (is("it (?:does(?:n't| not)|did(?:n't| not)|won't|can't) (?:work|connect|find (?:it|my home))|it (?:failed|can't be found)|that did(?:n't| not) work")) return tell("Check two things. This device has to be in the same network as Home Assistant, and the address is the one you open it with in a browser, such as homeassistant.local:8123. Then make a new token and paste it whole: it is very long.", "home");
  }
  if (area === "devices") {
    if (is(`(?:${HOW}|where(?: is (?:it|that)| do i (?:find|see) (?:it|that|the code))?|i (?:can't|cannot|don't) (?:find|see)(?: (?:it|that|the code|a code))?|it does(?:n't| not) show (?:a|the) code|(?:what|which) code|there(?:'s| is) no code)`)) return tell(`Open **Memory** here, go to **Your devices** and press **Show a code**. Then open Memory on ${phone ? "the PC" : "the phone"}, press **Enter a code** and type it. Both have to be in the same Wi-Fi.`, "devices", "devices");
    if (is("it (?:does(?:n't| not)|did(?:n't| not)|won't|can't) (?:work|connect|find (?:it|my phone|my pc|the other one))|that did(?:n't| not) work|it (?:failed|says it can't (?:find it|connect))")) return tell("Check that both are in the same Wi-Fi, not the phone on mobile data or a guest network. Then type the address that stands under the code as well. If Windows asks whether Athena may use private networks, say yes.", "devices");
    if (is("what (?:goes|gets|is) (?:across|over|shared|synced)|what does (?:it|that) (?:do|share|sync)|(?:does it|will it) (?:share|sync|send) (?:my )?(?:chats|photos|everything|files|reminders|calendar)(?: too)?|do i need (?:the )?(?:internet|an account|a cable)")) return tell("Your notes and lists. Chats, photos and files stay where they are. It needs the same Wi-Fi, but no internet, no account and no cable.", "devices");
  }
  if (area === "links") {
    if (is(`${HOW}|how do i (?:add one|use (?:it|them|one))|(?:add|connect) one|my (?:app|program|tool) is(?:n't| not) (?:here|there|on it)`)) return tell(`Pick one on the page${phone ? "" : ", or paste the address or the command its website gives under “MCP”"}. Then say its name in the chat, such as “search Notion for the lease”. I stop for your yes before I change anything.`, "links", "links");
  }
  return null;
}
