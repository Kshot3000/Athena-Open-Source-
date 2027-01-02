/**
 * HELLO-1: "hi", "how are you", "I'm home", "bye". Her model had to wake up for the first word of a day, and then said
 * "Good evening. Ready to help with whatever you need." These are her own words: at once, by the hour, and never
 * the same ones twice in a talk. Whole sentences only. Read after everything that knows more about what was said.
 */
import { RegExp } from "./kept-pattern.mjs";
const HI = "(?:hi+|hello+|hey+(?: hey)?|hiya|howdy|yo|greetings|good (?:morning|afternoon|evening|day)|morning|evening)(?: (?:there|again|you|friend|my friend|girl|lady|goddess|everyone))?";
const HOW = "(?:(?:so |and )?how(?:s| is| are| r)? (?:(?:are )?(?:you|u|ya)(?: doing| feeling| holding up)?|it going|it goin|things(?: going)?|everything|your (?:day|night|morning|evening)(?: going| been)?|life)|how (?:have you|you) been|how do you do|how goes it|how you doin|you (?:ok|okay|good|alright)|are you (?:ok|okay|good|well|alright|doing (?:ok|okay|good|well)))(?: (?:today|tonight|this (?:morning|evening|afternoon)|now|so far|lately|these days))?";
const UP = "(?:what ?s (?:up|new|good|happening|going on)(?: with you)?|whats? up|wassup|whassup|sup)";
const HOME = "(?:(?:honey |okay |ok |well |and |so )*(?:im|i am|we are|were) (?:finally |just )?(?:home|back(?: home)?)(?: (?:from (?:work|school|the (?:store|gym))|now|again|finally|at last))?|(?:i )?(?:just |finally )+(?:got|made it|walked) (?:home|back|in)(?: from (?:work|school))?)";
const BYE = "(?:good ?bye|bye+(?: bye)?|bye ?bye|see (?:you|ya)(?: (?:later|soon|tomorrow|around|then|next time))?|(?:ill |i will )?(?:talk|speak) (?:to you |with you )?(?:later|soon|tomorrow)|ttyl|later|take care|(?:i |ive )?(?:gotta|got to|have to|need to|should) (?:go|run)(?: now)?|im (?:off|leaving|heading out|out)(?: now)?|have a (?:good|nice|great) (?:one|day|evening|weekend|night))";
const NIGHT = "(?:good ?night|nighty? night|night night|gnight|nite|sleep (?:well|tight)|sweet dreams|(?:im|i am) (?:going|off|heading|headed) to (?:bed|sleep)|time for bed|i should (?:go to (?:bed|sleep)|sleep))";
const MEET = "(?:(?:its |it is )?(?:so |very )?(?:nice|good|great|lovely) to (?:meet|see|talk to|hear from) you(?: (?:too|again))?|pleased to meet you)";
const PRAISE = "(?:you(?:re| are) (?:(?:so|really|very|just|pretty|such) )*(?:awesome|amazing|the best|great|wonderful|brilliant|smart|helpful|sweet|kind|cool|nice|lovely|a (?:good (?:friend|listener)|sweetheart|lifesaver))|(?:well done|good job|great job|nice work|great work|good girl)|i (?:really )?like (?:you|talking (?:to|with) you))(?: (?:you know(?: that)?|today))?";
const TAIL = "(?: (?:athena|dear|friend|my friend|there|girl|to you(?: too)?|now|everyone))*", FIRST = "(?:(?:oh|well|ok|okay|ah|alright|all right|anyway|thanks|thank you|and|so) )*(?:(?:athena) )?";
const whole = form => new RegExp(`^${FIRST}(?:${form})${TAIL}$`);
const FORMS = [["night", whole(`(?:(?:${BYE}) )?${NIGHT}(?: (?:${BYE}))?`)], ["bye", whole(`${BYE}(?: (?:${BYE}))?`)], ["how", whole(`(?:${HI}(?: athena)? )?(?:${HOW})`)], ["up", whole(`(?:${HI}(?: athena)? )?(?:${UP})`)],
  ["home", whole(`(?:${HI}(?: athena)? )?${HOME}`)], ["meet", whole(`(?:${HI}(?: athena)? )?${MEET}`)], ["praise", whole(PRAISE)], ["hi", whole(`${HI}(?: (?:athena )?${HI})?`)]];

// n: ", Kyle" or "". h: the hour.
const WORDS = {
  hi: ({ n, h }) => h < 5 ? [`Hello${n}. You're up late. What's keeping you awake?`, `Hey${n}. It's the middle of the night. Can't sleep?`, `Hello, night owl. What's on your mind?`]
    : h < 11 ? [`Good morning${n}. Did you sleep well?`, `Morning${n}. What's the plan for today?`, `Good morning${n}. Coffee first, or straight to it?`]
    : h < 17 ? [`Hello${n}. How's your day going?`, `Hi${n}. What are you up to?`, `Hey${n}. Good to see you. What's going on?`]
    : h < 22 ? [`Good evening${n}. How was your day?`, `Hello${n}. Long day, or a good one?`, `Hey${n}. What kind of day was it?`]
    : [`Hello${n}. Still up? What's on your mind?`, `Hey${n}. Late one tonight?`, `Good evening${n}. How did the day treat you?`],
  again: () => ["Hi again. What's next?", "Hello again. Where were we?", "Hey. I'm still here. What's on your mind?"],
  how: () => ["Can't complain. How about you?", "I'm good, thank you for asking. And you?", "Doing well. It's quiet in here, and I like that. How are you?"],
  up: () => ["Not much. What's up with you?", "All quiet here. What's new with you?", "Nothing much. I'd rather hear about you."],
  home: ({ n, h }) => h >= 15 || h < 4 ? [`Welcome home${n}. How was it out there?`, `There you are. Shoes off first. How was your day?`, `Welcome back${n}. Good day or bad day?`] : [`Welcome back${n}. How was it?`, `There you are. How did it go?`],
  bye: ({ h }) => h >= 21 || h < 4 ? ["Bye. Get some rest.", "See you. Sleep well when you get there."] : ["Bye for now. I'll be here.", "See you. Take care of yourself.", "Talk soon. Have a good one."],
  night: () => ["Good night. Sleep well.", "Good night. Tomorrow's a new one.", "Sleep well. Whatever's left can wait until morning."],
  meet: () => ["Nice to meet you too. What should I know about you?", "Likewise. So, what's going on in your world?"],
  praise: () => ["That's kind of you. Thank you.", "Well, now you've made my day.", "Thank you. You're not so bad yourself."],
  sad: { hi: "Hey. I'm here. How are you holding up?", how: "I'm all right, thank you. How are you holding up?", up: "I'm here. How are you holding up?", home: "Welcome back. How are you holding up?", bye: "Take care of yourself. I'm here, whenever you want to talk.", night: "Good night. If the night gets long, I'm here.", meet: "I'm glad you're here.", praise: "Thank you. I'm glad you're talking to me about it." },
};

// The same few words in the other five languages she speaks.
const H = "(?: athena)?", abroad = (...forms) => Object.fromEntries(["hi", "how", "bye", "night", "thanks"].map((kind, i) => [kind, [new RegExp(`^(?:${forms[i * 2]})${H}$`), forms[i * 2 + 1]]]));
const ABROAD = {
  de: abroad("hallo|servus|moin(?: moin)?|guten (?:morgen|tag|abend)|grüß (?:gott|dich)", h => h < 11 && h > 3 ? "Guten Morgen. Gut geschlafen?" : h < 17 && h > 3 ? "Hallo. Wie läuft dein Tag?" : "Guten Abend. Wie war dein Tag?",
    "(?:(?:hallo|hey|hi) (?:athena )?)?(?:(?:und )?wie gehts?(?: es)?(?: (?:dir|ihnen))?|alles (?:gut|klar))(?: heute)?", () => "Mir geht's gut, danke. Und dir?",
    "tschüss?|tschau|auf wiedersehen|bis (?:bald|später|morgen|dann)", () => "Bis bald. Pass auf dich auf.", "gute nacht|schlaf gut", () => "Gute Nacht. Schlaf gut.", "(?:(?:super|toll|perfekt|gut|ok|okay) )?(?:danke(?: (?:dir|schön|sehr|ihnen))?|vielen dank|dankeschön)", () => "Gern."),
  es: abroad("hola|buenos d[ií]as|buenas(?: tardes)?", h => h < 12 && h > 3 ? "Buenos días. ¿Dormiste bien?" : h < 20 && h > 3 ? "Hola. ¿Cómo va tu día?" : "Buenas noches. ¿Qué tal tu día?",
    "(?:hola (?:athena )?)?(?:c[oó]mo est[aá]s|qu[eé] tal|c[oó]mo te va)(?: hoy)?", () => "Muy bien, gracias. ¿Y tú?",
    "adi[oó]s|hasta (?:luego|mañana|pronto)|nos vemos", () => "Hasta pronto. Cuídate.", "buenas noches|que descanses", () => "Buenas noches. Que descanses.", "(?:(?:perfecto|genial|vale|ok|okay) )?(?:muchas |mil )?gracias", () => "De nada."),
  fr: abroad("bonjour|bonsoir|salut|coucou", h => h < 17 && h > 3 ? "Bonjour. Comment se passe votre journée ?" : "Bonsoir. Comment s'est passée votre journée ?",
    "(?:(?:bonjour|bonsoir|salut) (?:athena )?)?(?:comment (?:[çc]a va|allez vous|vas tu|vous allez|tu vas)|[çc]a va)", () => "Je vais bien, merci. Et vous ?",
    "au revoir|[àa] (?:bient[oô]t|demain|plus(?: tard)?)", () => "À bientôt. Prenez soin de vous.", "bonne nuit", () => "Bonne nuit. Dormez bien.", "(?:(?:super|parfait|génial|ok|okay|d accord|daccord) )?merci(?: (?:beaucoup|bien))?", () => "Avec plaisir."),
  it: abroad("salve|buon ?giorno|buona ?sera", h => h < 17 && h > 3 ? "Buongiorno. Come va la giornata?" : "Buonasera. Com'è andata la giornata?",
    "(?:ciao (?:athena )?)?(?:come (?:stai|va|sta)|tutto bene)(?: oggi)?", () => "Sto bene, grazie. E tu?",
    "arrivederci|a (?:presto|domani|dopo)|ci vediamo", () => "A presto. Abbi cura di te.", "buona ?notte", () => "Buonanotte. Dormi bene.", "(?:(?:perfetto|ottimo|ok|okay|va bene) )?(?:grazie(?: (?:mille|tante))?|ti ringrazio)", () => "Prego."),
  pt: abroad("ol[aá]|oi|bom dia|boa tarde", h => h < 12 && h > 3 ? "Bom dia. Dormiu bem?" : h < 18 && h > 3 ? "Olá. Como vai o seu dia?" : "Boa noite. Como foi o seu dia?",
    "(?:(?:ol[aá]|oi) (?:athena )?)?(?:tudo (?:bem|bom)|como (?:vai|est[aá]s?)(?: voc[eê])?)(?: hoje)?", () => "Tudo bem, obrigada. E você?",
    "tchau|at[eé] (?:logo|amanh[aã]|mais|breve)", () => "Até logo. Cuide-se.", "boa noite", () => "Boa noite. Durma bem.", "(?:(?:perfeito|ótimo|otimo|ok|okay) )?(?:muito )?obrigad[oa]|valeu", () => "De nada."),
};
// "Ciao" is hello and goodbye, and so is "salut": the first word of a talk is a hello.
const CIAO = /^ciao(?: athena)?$/, OPEN = new RegExp("^(?:later|morning|evening|im (?:off|leaving|heading out|out)(?: now)?|you (?:ok|okay|good|alright))$");

const HEAVY = /\b(?:died|dead|death|dying|passed away|funeral|cancer|tumou?r|hospice|suicid\w*|miscarr\w+|divorc\w+|cheated|broke up|left me|abus\w+|scared|afraid|lonely|alone|depress\w*|cry(?:ing)?|hopeless|worthless|fired|laid off|want to die|put (?:my|our) \w+ (?:down|to sleep)|miss (?:him|her|them) so)\b/i;

/** Her own hello, or "". `said`: what the owner said before this, `hers`: her own last answers, newest last. */
export function helloSaid(text, { now = new Date(), name = "", said = [], hers = [], tongue = "en", heavy = false } = {}) {
  const raw = String(text ?? ""); if (raw.length > 80 || /[\r\n]/.test(raw)) return "";
  const line = raw.toLowerCase().replace(/[’‘'`]/g, "").replace(/[-,.!?…¿¡:;)(]+/g, " ").replace(/\s+/g, " ").trim(), h = now.getHours();
  const last = hers.at(-1) ?? "", sad = heavy || said.slice(-4).some(before => HEAVY.test(before));
  // "Later" and "morning", where she has just asked "now or later?", are answers.
  if (/\?\W*$/.test(last) && OPEN.test(line)) return "";
  if (CIAO.test(line)) return hers.length ? ABROAD.it.bye[1](h) : ABROAD.it.hi[1](h);
  for (const own of Object.values(ABROAD)) for (const [kind, [form, words]] of Object.entries(own)) if (form.test(line)) return kind === "thanks" && !hers.length ? "" : kind === "thanks" ? words(h) : sad || last === words(h) ? "" : words(h);
  const kind = FORMS.find(([, form]) => form.test(line))?.[0]; if (!kind) return "";
  // "Hi" on a screen in German is answered in German.
  if (tongue !== "en") return sad || !ABROAD[tongue]?.[kind] ? "" : ABROAD[tongue][kind][1](h);
  if (sad) return WORDS.sad[kind];
  // "Long day, or a good one?" was her hello: coming home gets no second "how was your day".
  if (kind === "home" && /\bday\b[^?]*\?\W*$|how did .*\?\W*$/i.test(last)) return "Welcome home. Shoes off, sit down a minute, and then tell me.";
  const first = !hers.length, n = first && /^\p{L}[\p{L}' -]{0,24}$/u.test(name) ? `, ${name.split(" ")[0]}` : "", choices = WORDS[kind === "hi" && !first ? "again" : kind]({ n, h });
  const fresh = choices.filter(words => !hers.slice(-12).includes(words)), from = fresh.length ? fresh : choices;
  return from[Math.floor(now.getTime() / 60000) % from.length];
}
