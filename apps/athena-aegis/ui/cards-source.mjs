/**
 * CARDS-1: when somebody wants a card made, and what she says. Every word of
 * the sentence must be known here: "write a card" and "what do I write in a
 * card" are answered in the chat with the words alone. What they tell about the
 * person ("who loves gardening") goes into the words or the picture of the card.
 */
import { RegExp } from "./kept-pattern.mjs";
import { POLITE, WHO } from "./card-words.mjs";
import { kindOfDay } from "./cards-words.mjs";
import { isFirstName } from "./proper.mjs";

const START = /^(?:(?:hey|hi|ok|okay|so|um|uh|well|now|please|and|athena)[,.! ]+)*/i;
const END = /(?:[,\s]+(?:please|thanks|thank you|athena|for me|today|now|quickly|real quick))*[.?!\s]*$/i;
const WISH = "(?:(?:can|could|would|will) (?:you|we|i)(?: please)?(?: help me)?(?: to)? |(?:i|we)(?:'d like| would like| want| need| wanna)(?: you)? to |help me (?:to )?|let's |let us |please )?";
const MAKE = `(?:${WISH}(?:make|create|design|build|prepare|put together)|(?:i|we)(?:'d like| would like| want| need)|(?:can|could|may) (?:i|we) (?:have|get)|give(?= me| us))`;
const LOOKS = "(?:(?:nice|pretty|beautiful|lovely|cute|sweet|cool|great|good|simple|quick|big|little|special|personal|new|warm|heartfelt|short|funny|silly|humorous|printable|folding|foldable|digital|homemade|custom) )*";
const OCCASIONS = [
  ["sympathy", "sympathy|condolences?|bereavement|sorry for your loss"], ["getwell", "get[- ]?well(?: soon)?|feel better"], ["wedding", "wedding"], ["graduation", "graduation"], ["retirement", "retirement"], ["baby", "(?:new )?baby(?: shower)?|newborn"],
  ["anniversary", "(?:wedding )?anniversary"], ["mother", "mother'?s'? day"], ["father", "father'?s'? day"], ["love", "love|valentine'?s?(?: day)?"], ["newyear", "(?:happy )?new year'?s?(?: day| eve)?"], ["easter", "easter"],
  ["christmas", "(?:merry )?christmas|xmas|holiday"], ["thanks", "thank[- ]?you|thanks|appreciation"], ["congrats", "congratulations?|congrats"], ["thinking", "thinking of you|just because"], ["luck", "good[- ]?luck|best of luck|break a leg"], ["goodbye", "good[- ]?bye|farewell|going[- ]away|leaving|we'?ll miss you|miss you|bon voyage"], ["sorry", "sorry|i'm sorry|apology"], ["birthday", "(?:happy )?(?:\\d{1,3}(?:st|nd|rd|th) )?(?:birthday|b-?day)"],
].sort((a, b) => b[1].length - a[1].length);
const ANY = OCCASIONS.map(([, words]) => words).join("|"), CARD = "(?:greetings? |folded )?cards?";
const PEOPLE = Object.keys(WHO).join("|").concat("|friend's mom|family|husband|wife|mate|roommate|couple");
const ONE = `(?:(?:my|our|the|his|her|a) )?(?:\\d{1,3}[- ]years?[- ]old )?(?:(?:dear|best|little|big|older|younger|lovely|sweet|good|old|great) )*(?:${PEOPLE})(?:'s (?:${PEOPLE}))?`;
const PART = "\\p{L}(?:[\\p{L}-]|'(?!s\\b))*", NAME = `(?!and )${PART}(?:(?: and| &)? ${PART}){0,2}?`;
const NOT_NAMES = /\b(?:whose|whom|because|as|he|she|they|he's|she's|a|an|the|my|me|us|it|this|that|these|those|him|her|them|you|your|who|which|with|without|about|from|to|of|in|on|for|is|are|was|has|loves?|likes?|free|sale|work|school|business|game|games|today|tomorrow|tonight|someone|somebody|everyone|everybody|anyone|christmas|halloween|thanksgiving|easter|summer|website|store|shop|table|wallet|computer|pc|phone|project|class|church|event|party|invitation)\b/i;
const ASK = new RegExp(`^(?:${MAKE}(?: (?:me|us))?(?: (?<early>${ONE}))? (?:an? |some |the |my |another )?|(?:an? )?(?=(?:${ANY})[^.]*\\bfor ))(?<looks>${LOOKS})(?<kind>${ANY})?(?: ?${LOOKS.trim()})? ?${CARD}(?<rest>(?: .*)?)$`, "iu");
const REST = [
  ["who", new RegExp(`^(?:for|to) (?<who>${ONE})(?: (?<named>(?!(?:turning|whose|whom|who|because|and|as|on|that|with|from|to|for|is|he|she|they|they're)\\b)${NAME}))?(?=$|'s | turning| who| whose| because| and (?:he|she|they)\\b| he\\b| she\\b| they\\b| on | that| with| from| to | for| is|,)`, "iu")],
  ["day", new RegExp(`^(?:'s|(?:for|on) (?:his|her|their|the|a|my|our|your))? ?(?:upcoming )?(?:(?<age>\\d{1,3})(?:st|nd|rd|th) )?(?<kind>${ANY})(?=$| )`, "iu")],
  // "Good luck on her driving test", "for Anna's exam": what the luck is for.
  ["aim", /^(?:'s|(?:for|on|with|in|at|before) (?:his|her|their|the|a|an|my|our))? ?(?:upcoming )?(?<aim>(?:\p{L}+ )??(?:\p{L}+ )??(?:tests?|exams?|finals|interviews?|auditions?|races?|marathon|competition|contest|recital|presentation|tryouts?|big day|first day(?: (?:of|at) \p{L}+(?: \p{L}+)?)?|new (?:job|school|home)))(?=$|[ ,.])/iu],
  ["age", /^(?:and )?(?:(?:who|he|she)(?:'s| is| are)? |is )?(?:turning|turns|will be) (?<age>\d{1,3})(?: years old)?(?=$|[ ,])/iu], ["age", /^(?:and )?(?:who|he|she)(?:'s| is) (?<age>\d{1,3})(?: years old)?(?: (?:today|tomorrow|soon|this week|this month))?(?=$|[ ,])/iu],
  ["likes", /^(?:(?:and|because|as) )*(?:(?:who|that|he|she|they) )?(?:(?:really|just|also|absolutely) )*(?:loves?|likes?|enjoys?|adores?|(?:(?:who|he|she)?'s |is |are )?(?:(?:really|very|so) )?(?:into|crazy about|mad about|nuts about|(?:a|an) (?:(?:big|huge|real) )?(?:fan of|lover of))) (?<likes>(?!(?:me|us|him|her|you|them|it|this|that|when|how|what)\b)[^.,;]{2,40}?)(?=$|[,.;]| and (?:he|she|they|is|are|loves?|likes?|has|turn\p{L}*|just|who)\b| from (?:me|us|the|all|\p{Lu}))/iu],
  ["deed", /^(?:to (?:thank|say thank you to) (?:her|him|them)|(?:and )?say thank you)(?: for (?<deed>\p{L}[^.;]{2,80}?))?(?=$|[.;]| from (?:me|us|the|all|\p{Lu}))/iu], ["deed", /^for (?:always )?(?<deed>(?!(?:being|having) (?:a )?(?:birthday|party))\p{L}+ing(?: \p{L}[^.,;]{1,70}?|(?= so))(?: so much)?)(?=$|[,.;]| from (?:me|us|the|all|\p{Lu}))/iu],
  ["photo", /^with (?:a|my|our|her|his|the) (?:own )?(?:photo|picture)s?(?: (?:on it|on the front|in it))?(?=$| )/iu],
  ["way", /^(?:(?:that )?(?:i|we) can |to |for )(?:print(?:ing)?(?: out| and fold)?|send(?:ing)?|fold(?:ing)?|e-?mail|text)(?=$| )/iu],
  ["from", new RegExp(`^from (?<from>me|us|(?!(?:my|a|an|the|scratch)\\b)${NAME})(?=$| to | that | with )`, "iu")], ["from", /^from (?<from>(?:(?:the|our|my) \p{L}+(?:[- ]\p{L}+)? family|the (?!(?:store|shop|internet|web)\b)\p{L}+s|(?:all|everyone|everybody|the (?:whole|entire))(?: (?:of us|(?:the|my|our) \p{L}+|family|team|class|office|at [^,]{2,30}))?)(?:,? (?:and|&) [^,]{2,30})?)(?=$| to | that )/iu],
  ["group", /^(?:for|to) (?:all )?(?:the|our|my) (?:\p{L}+ )?(?:\p{L}+s|team|staff|crew|class|church|office|department)(?: (?:at|in|of|from) (?!me\b|us\b)[^,]{2,40}?)?(?=$|,| for | who | from (?:me|us|all|the|\p{Lu}))/iu],
  ["says", /^(?:(?:that|which) (?:says|reads|should say)|saying|to say|with the words?)[: ]+["“]?(?<says>[^"“”]{2,200}?)["”]?$/iu],
  // Something else about the person. It is not on the card, and she says so.
  ["told", /^(?:(?:and|but|because|since|as) )*(?:who|whose|he|she|they|he's|she's|they're|we|we're|i|it's|it)\b[^.;]{2,100}$/iu],
  ["named", new RegExp(`^(?:for|to) (?<named>${NAME})(?=$|'s | turning| who| because| and (?:he|she|they)\\b| he\\b| she\\b| they\\b| to thank| that| with| from| on | for | before |,)`, "iu")],
];
/** "Because she got a new job": the news says which card it is. */
const NEWS = [["sympathy", /\b(?:died|passed away|lost (?:his|her|their))\b/i], ["getwell", /\b(?:sick|ill|hospital|surgery|operation|broke|hurt|accident)\b/i], ["retirement", /\bretir/i], ["graduation", /\bgraduat/i], ["wedding", /\b(?:married|marrying|wedding)\b/i], ["baby", /\b(?:had (?:a|her|their) baby|gave birth|new baby)\b/i], ["goodbye", /\b(?:moving away|(?:is|'s|are|'re) (?:leaving|moving)|last day)\b/i], ["luck", /\b(?:(?:has|have|having|got|taking|takes?) (?:a |an |her |his |their |the )?(?:big |driving |job |final |important )*(?:test|exam|interview|finals|audition|race)|starts? (?:a |her |his )?new (?:job|school))\b/i], ["congrats", /\b(?:new job|promoted|promotion|passed|won|got into|got accepted|new (?:house|home)|engaged|made the team)\b/i]];
const OPEN = /^(?:open|show(?: me)?|start|go to|pull up) (?:the |your |my )?(?:greeting cards?|card maker|cards(?: page| tool)?)$/i;
/** What a text for a card is about, by the words in it. */
export const occasionIn = text => OCCASIONS.find(([, words]) => new RegExp(`(?<!\\p{L})(?:${words})(?!\\p{L})`, "iu").test(String(text)))?.[0] ?? "thinking";
const kindOf = text => OCCASIONS.find(([, words]) => new RegExp(`^(?:${words})$`, "i").test(text))?.[0] ?? "";
const upper = text => text.replace(/^\p{Ll}/u, letter => letter.toUpperCase());
const capital = text => text.replace(/(^|[ -])(?!and )\p{L}/gu, letter => letter.toUpperCase());
/** What a relation is called on a card: "my mother" is Mom, "aunt" is nothing without her name. */
function calls(who) {
  const people = [...who.toLowerCase().matchAll(new RegExp(`\\b(?:${PEOPLE})\\b`, "g"))].map(hit => hit[0]), last = people.at(-1) ?? "";
  return { name: people.length > 1 ? "" : Object.entries(WHO).find(([words]) => new RegExp(`^(?:${words})$`).test(last))?.[1] ?? "", polite: POLITE.test(last), title: /^(?:aunt|auntie|uncle|grandma|grandpa|nana|granny|gran|oma|opa)$/.test(last) ? capital(last) : "", many: /^(?:couple|parents|grandparents|friends|family|neighbou?rs)$/.test(last) };
}

/** The five other languages, in their short forms: [verb and article, card, occasions, "for", relations]. */
const day = pairs => pairs.map(([kind, words]) => [kind, new RegExp(`^(?:${words})$`, "iu")]);
const TONGUES = [
  { ask: /^(?:por favor,? )?(?:(?:puedes |podrías |quiero |quisiera |necesito |me gustaría )?(?:hacer(?:me)?|haz(?:me)?|crear?|créame|diseñar?|preparar?|prepárame)|quiero|necesito) (?:una|la|otra) (?:tarjeta|felicitación)(?: (?:de |por (?:el |su )?|para (?:el |la )?)(?<kind>cumpleaños|navidad|agradecimiento|gracias|amor|san valentín|aniversario|boda|nacimiento|felicitación|graduación|jubilación|día de la madre|día del padre|pascua|año nuevo|condolencias|pésame|ánimo|disculpas?|felicitaciones))?(?: para (?<who>(?:mi |mis |el |la )?[\p{L}]+(?: [\p{L}]+)?))?$/iu,
    kinds: day([["birthday", "cumpleaños"], ["christmas", "navidad"], ["thanks", "agradecimiento|gracias"], ["love", "amor|san valentín"], ["anniversary", "aniversario"], ["wedding", "boda"], ["baby", "nacimiento"], ["congrats", "felicitación|felicitaciones"], ["graduation", "graduación"], ["retirement", "jubilación"], ["mother", "día de la madre"], ["father", "día del padre"], ["easter", "pascua"], ["newyear", "año nuevo"], ["sympathy", "condolencias|pésame"], ["getwell", "ánimo"], ["sorry", "disculpas?"]]), mine: /^(?:mis?|el|la) /i, names: { "madre|mamá": "Mamá", "padre|papá": "Papá", abuela: "Abuela", abuelo: "Abuelo" } },
  { ask: /^(?:s'il (?:te|vous) plaît,? )?(?:(?:peux-tu |tu peux |je veux |je voudrais |j'aimerais )?(?:faire|fais(?:-moi)?|cré(?:e|er)(?:-moi)?|prépare(?:r|-moi)?)|je veux|je voudrais|il me faut) (?:une|la) carte(?: (?:de |d'|pour )(?<kind>anniversaire de mariage|anniversaire|noël|remerciements?|merci|amour|(?:la )?saint[- ]valentin|mariage|naissance|félicitations|retraite|(?:la )?fête des mères|(?:la )?fête des pères|pâques|bonne année|vœux|condoléances|bon rétablissement|rétablissement|excuses))?(?: pour (?<who>(?:ma |mon |mes |la |le )?[\p{L}]+(?: [\p{L}]+)?))?$/iu,
    kinds: day([["anniversary", "anniversaire de mariage"], ["birthday", "anniversaire"], ["christmas", "noël"], ["thanks", "remerciements?|merci"], ["love", "amour|(?:la )?saint[- ]valentin"], ["wedding", "mariage"], ["baby", "naissance"], ["congrats", "félicitations"], ["retirement", "retraite"], ["mother", "(?:la )?fête des mères"], ["father", "(?:la )?fête des pères"], ["easter", "pâques"], ["newyear", "bonne année|vœux"], ["sympathy", "condoléances"], ["getwell", "(?:bon )?rétablissement"], ["sorry", "excuses"]]), mine: /^(?:ma|mon|mes|la|le) /i, names: { "mère|maman": "Maman", "père|papa": "Papa", "grand-mère|mamie": "Mamie", "grand-père|papi|papy": "Papi" } },
  { ask: /^(?:bitte )?(?:(?:kannst du |könntest du )?(?:mir )?(?:mach(?:e)?|erstell(?:e)?|gestalte|bastel|bastle)(?: mir)?|ich (?:möchte|brauche|will|hätte gern)|kannst du(?: mir)?) (?:eine|die|noch eine) (?<kind>geburtstags|weihnachts|dankes|liebes|valentins|hochzeitstags|hochzeits|baby|glückwunsch|abschluss|muttertags|vatertags|oster|neujahrs|trauer|beileids|genesungs|entschuldigungs|gruß|gruss)?karte(?: (?:für|an) (?<who>(?:meine[nr]?|mein|den|die|das) ?[\p{L}]+(?: [\p{L}]+)?|[\p{L}]+))?(?: (?:machen|erstellen|gestalten|basteln))?$/iu,
    kinds: day([["birthday", "geburtstags"], ["christmas", "weihnachts"], ["thanks", "dankes"], ["love", "liebes|valentins"], ["anniversary", "hochzeitstags"], ["wedding", "hochzeits"], ["baby", "baby"], ["congrats", "glückwunsch"], ["graduation", "abschluss"], ["mother", "muttertags"], ["father", "vatertags"], ["easter", "oster"], ["newyear", "neujahrs"], ["sympathy", "trauer|beileids"], ["getwell", "genesungs"], ["sorry", "entschuldigungs"]]), mine: /^(?:meine[nr]?|mein|den|die|das) /i, names: { "mutter|mama": "Mama", "vater|papa": "Papa", "oma|großmutter": "Oma", "opa|großvater": "Opa" } },
  { ask: /^(?:per favore,? )?(?:(?:puoi |potresti |voglio |vorrei )?(?:far(?:e|mi)|fa(?:i|mmi)|crea(?:re|mi)?|prepara(?:re|mi)?)|voglio|vorrei|mi serve) (?:un|una|il) (?:biglietto|cartolina)(?: d'auguri| di auguri)?(?: (?:di |d'|per (?:il |la )?)(?<kind>compleanno|natale|ringraziamento|amore|san valentino|anniversario|matrimonio|nozze|nascita|congratulazioni|laurea|pensione|festa della mamma|festa del papà|pasqua|buon anno|condoglianze|pronta guarigione|scuse))?(?: per (?<who>(?:mi[ao] |la |il )?[\p{L}]+(?: [\p{L}]+)?))?$/iu,
    kinds: day([["birthday", "compleanno"], ["christmas", "natale"], ["thanks", "ringraziamento"], ["love", "amore|san valentino"], ["anniversary", "anniversario"], ["wedding", "matrimonio|nozze"], ["baby", "nascita"], ["congrats", "congratulazioni"], ["graduation", "laurea"], ["retirement", "pensione"], ["mother", "festa della mamma"], ["father", "festa del papà"], ["easter", "pasqua"], ["newyear", "buon anno"], ["sympathy", "condoglianze"], ["getwell", "pronta guarigione"], ["sorry", "scuse"]]), mine: /^(?:mi[ao]|la|il) /i, names: { "madre|mamma": "Mamma", "padre|papà": "Papà", nonna: "Nonna", nonno: "Nonno" } },
  { ask: /^(?:por favor,? )?(?:(?:você pode |pode |quero |queria |preciso )?(?:fazer|faça|faz|criar?|crie|preparar?|prepare)(?: para mim)?|quero|queria|preciso de) (?:um|o) cartão(?: (?:de |do |para o )(?<kind>aniversário de casamento|aniversário|natal|agradecimento|amor|dia dos namorados|casamento|nascimento|parabéns|formatura|aposentadoria|dia das mães|dia dos pais|páscoa|ano novo|condolências|pêsames|melhoras|desculpas?))?(?: para (?<who>(?:a |o )?(?:minha |meu )?[\p{L}]+(?: [\p{L}]+)?))?$/iu,
    kinds: day([["anniversary", "aniversário de casamento"], ["birthday", "aniversário"], ["christmas", "natal"], ["thanks", "agradecimento"], ["love", "amor|dia dos namorados"], ["wedding", "casamento"], ["baby", "nascimento"], ["congrats", "parabéns"], ["graduation", "formatura"], ["retirement", "aposentadoria"], ["mother", "dia das mães"], ["father", "dia dos pais"], ["easter", "páscoa"], ["newyear", "ano novo"], ["sympathy", "condolências|pêsames"], ["getwell", "melhoras"], ["sorry", "desculpas?"]]), mine: /^(?:(?:a|o) )?(?:minha |meu )|^(?:a|o) /i, names: { "mãe|mamãe": "Mãe", "pai|papai": "Pai", "avó|vovó": "Vovó", "avô|vovô": "Vovô" } },
];
function inTongue(text, now) {
  for (const { ask, kinds, mine, names } of TONGUES) {
    const got = ask.exec(text)?.groups;
    // "Ich brauche eine Karte" may be a ticket or a map.
    if (!got || !got.kind && !got.who) continue;
    const who = got.who ?? "", bare = who.replace(mine, ""), related = Object.entries(names).find(([words]) => new RegExp(`^(?:${words})$`, "iu").test(bare))?.[1];
    // Somebody's relation without a name we know ("mi hermana") leaves the line empty.
    return { kind: got.kind ? kinds.find(([, words]) => words.test(got.kind))?.[0] ?? kindOfDay(now) : kindOfDay(now), name: related ?? (mine.test(who) ? / (\p{Lu}\p{L}+)$/u.exec(bare)?.[1] ?? "" : capital(bare)), age: 0, tone: "warm", polite: false, photo: false };
  }
  return null;
}

// CUE-FIRST-1: none of these patterns does without one of these words, and building them takes time.
const CUE = /card|tarjeta|felicitaci|carte|karte|biglietto|cartolina|cartão/iu;
export const cuedCards = () => [OPEN, ASK, ...TONGUES.map(({ ask }) => ask)].map(form => [CUE, form]);

/** @returns {{kind?: string, name?: string, age?: number, tone?: string, polite?: boolean, from?: string, photo?: boolean} | null} */
export function parseCardRequest(content, now = new Date()) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 300 || /\n/.test(raw)) return null;
  const text = raw.replace(START, "").replace(/[’‘]/g, "'").replace(/\b(he|she)s\b/gi, "$1's").replace(/\btheyre\b/gi, "they're").replace(/\s+/g, " ").replace(END, "");
  if (!CUE.test(text)) return null;
  if (OPEN.test(text)) return {};
  const got = ASK.exec(text)?.groups; if (!got) return inTongue(text, now);
  const out = { kind: got.kind ? kindOf(got.kind) : "", name: "", age: Number(/\d+/.exec(got.kind ?? "")?.[0] ?? 0), tone: /funny|silly|humorous/i.test(got.looks) ? "funny" : /short/i.test(got.looks) ? "short" : "warm", polite: false, photo: false };
  const person = (who, named) => { const { name, polite, title, many } = calls(who); if (named) { if (NOT_NAMES.test(named)) return false; out.name = `${title ? `${title} ` : ""}${capital(named)}`; } else out.name = many ? "" : name; if (many) out.couple = true; if (/\b(?:wife|husband|girlfriend|boyfriend|fiancee?|fiancée?|partner)$/iu.test(who)) out.mine = true; out.polite = polite; if (/teacher/i.test(who)) out.teacher = true; return true; };
  if (got.early && !person(got.early)) return null;
  let rest = got.rest.trim();
  for (let i = 0; rest && i < 9; i++) {
    let found = null;
    for (const [part, form] of REST) {
      const hit = form.exec(rest); if (!hit) continue; const g = hit.groups ?? {};
      if (part === "who") { if (!person(g.who, g.named)) return null; }
      else if (part === "named") { if (!g.named || out.name || NOT_NAMES.test(g.named)) { const kind = kindOf(g.named ?? ""); if (!kind || out.kind) return null; out.kind = kind; } else if (kindOf(g.named)) out.kind ||= kindOf(g.named); else out.name = capital(g.named); }
      else if (part === "day") { const kind = kindOf(g.kind); if (out.kind && out.kind !== kind) return null; out.kind = kind; out.age ||= Number(g.age ?? /\d+/.exec(g.kind)?.[0] ?? 0); }
      else if (part === "aim") { const sure = /(?:test|exam|interview|audition|final|tryout|race|marathon|recital|competition|contest|presentation)s?$/i.test(g.aim); if (!out.kind && /^new /i.test(g.aim)) out.kind = "congrats"; else { if (out.kind ? out.kind !== "luck" : !sure) continue; out.kind = "luck"; out.aim = g.aim.toLowerCase(); } }
      else if (part === "age") { out.age = Number(g.age); out.kind ||= "birthday"; }
      else if (part === "photo") out.photo = true;
      else if (part === "likes") { if (!out.likes) out.likes = g.likes.trim(); }
      else if (part === "deed") { if (out.kind && out.kind !== "thanks") out.told = true; else { out.kind = "thanks"; if (g.deed) out.deed = g.deed.trim(); } }
      else if (part === "group") { if (/\b(?:wallet|website|store|shop|games?|class|phone|computer|party|parties)\b/i.test(hit[0])) return null; }
      else if (part === "told") { out.kind ||= NEWS.find(([, words]) => words.test(rest))?.[0] ?? ""; if (!out.kind) return null; out.told = true; }
      else if (part === "says") {
        const sign = /^(.+?),? (?:love|from|love from),? (\p{L}[^,.!]{0,30})$/iu.exec(g.says), kind = OCCASIONS.find(([, words]) => new RegExp(`(?<!\\p{L})(?:${words})(?!\\p{L})`, "iu").test(g.says))?.[0]; let said = upper(sign ? sign[1] : g.says.trim());
        const last = / (\p{L}+)$/u.exec(said)?.[1] ?? ""; if (!out.name && /^(?:happy|merry|congratulations|thank|good ?luck|good ?bye|farewell)/i.test(said) && (isFirstName(last) || /^(?:mom|dad|grandma|grandpa)$/i.test(last))) { out.name = capital(last); said = said.replace(/,? \p{L}+$/u, ""); }
        if (sign) out.from = capital(sign[2]); out.kind ||= kind ?? "thinking"; out.says = said;
      }
      else if (part === "from") { if (!/^(?:me|us)$/i.test(g.from)) out.from = /^(?:all|everyone|everybody|the|our|my)\b/i.test(g.from) ? upper(/ family$/i.test(g.from) ? capital(g.from).replace(/Family$/, "family") : g.from) : capital(g.from); }
      found = hit[0]; break;
    }
    if (!found) return null;
    rest = rest.slice(found.length).replace(/^[, ]+/, "");
  }
  if (rest) return null;
  out.kind ||= out.name || out.polite ? now.getMonth() === 11 && now.getDate() < 27 ? "christmas" : "birthday" : kindOfDay(now);
  if (out.age > 120) out.age = 0;
  // "My sister's wedding" is a card for two.
  if (out.kind === "wedding" && !/ (?:and|&) /.test(out.name)) out.name = "";
  return out;
}
/** What she says while the page opens. */
export const cardAnswer = ({ kind, photo, told } = {}) => !kind ? "Here are the greeting cards. Pick what it is for, and I put a card together."
  : photo ? "Here is your card. Press Your photo to put a picture on the front. Then save it to send, or print it and fold it."
  : told ? "Here is your card, with words inside. They are general ones, so tell me what else it should say, like “add see you soon to the card”."
  : "Here is your card, with words inside. Change what you like, then save it to send, or print it and fold it.";
