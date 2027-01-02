/**
 * SAY-ABROAD-1: her ready answers to the everyday asks, in the other five
 * languages. The tools write in English; here each of those sentences has its
 * form in the owner's language, and days, clocks, sums of money, numbers and
 * units are written the local way. Before, "15 % von 80 is 12." came out half
 * translated. A sentence that is not here is null and stays with the packs.
 *
 * {n} a number, {g} degrees, {c} a clock, {d} a day, {D} a date, {m} money,
 * {u} a unit, {s} a sky, {f} a forecast, {p} a place, {w} weekdays, {t} the owner's words.
 */
import { RegExp } from "./kept-pattern.mjs";
import { dueWords, firstDay, repeatWords } from "./due-words.mjs";
import { CITY_WORDS, UNIT_WORDS } from "./units-abroad.mjs";

const LOCALES = { es: "es", fr: "fr", de: "de", it: "it", pt: "pt-BR" };
const WEEK = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"], MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const named = (code, options, date) => new Intl.DateTimeFormat(LOCALES[code], options).format(date), weekday = (code, name) => named(code, { weekday: "long" }, new Date(2023, 0, 1 + WEEK.indexOf(name)));
const row = text => text.split("|");
// es | fr | de | it | pt, everywhere in this file.
const AT = { es: 0, fr: 1, de: 2, it: 3, pt: 4 };
const pick = (texts, code) => row(texts)[AT[code]];

const DAY = {
  today: "hoy|aujourd’hui|heute|oggi|hoje", tomorrow: "mañana|demain|morgen|domani|amanhã", yesterday: "ayer|hier|gestern|ieri|ontem", tonight: "esta noche|ce soir|heute Nacht|stanotte|esta noite",
  "this morning": "esta mañana|ce matin|heute Vormittag|stamattina|esta manhã", "this afternoon": "esta tarde|cet après-midi|heute Nachmittag|questo pomeriggio|esta tarde", "this evening": "esta noche|ce soir|heute Abend|stasera|esta noite", "this weekend": "este fin de semana|ce week-end|am Wochenende|nel fine settimana|neste fim de semana",
  "in the next few hours": "en las próximas horas|dans les prochaines heures|in den nächsten Stunden|nelle prossime ore|nas próximas horas", "in the next hour": "en la próxima hora|dans l’heure qui vient|in der nächsten Stunde|nella prossima ora|na próxima hora", "in the next 7 days": "en los próximos 7 días|dans les 7 prochains jours|in den nächsten 7 Tagen|nei prossimi 7 giorni|nos próximos 7 dias", "right now": "ahora mismo|en ce moment|gerade|adesso|agora",
  "this month": "este mes|ce mois-ci|diesen Monat|questo mese|este mês", "this week": "esta semana|cette semaine|diese Woche|questa settimana|esta semana", "this year": "este año|cette année|dieses Jahr|quest’anno|este ano",
  "the day after tomorrow": "pasado mañana|après-demain|übermorgen|dopodomani|depois de amanhã",
};
const PART = { morning: "por la mañana|matin|Vormittag|mattina|de manhã", afternoon: "por la tarde|après-midi|Nachmittag|pomeriggio|à tarde", evening: "por la noche|soir|Abend|sera|à noite", night: "por la noche|dans la nuit|Nacht|notte|à noite" };
/** "On Friday", "tomorrow morning", "this weekend" as the language says it in the middle of a sentence; null for other words. */
function dayWords(text, code) {
  const low = text.toLowerCase(), plain = Object.keys(DAY).find(each => each === low); if (plain) return pick(DAY[plain], code);
  const m = new RegExp(`^(?:(tomorrow)|(?:on )?(${WEEK.join("|")}))(?: (morning|afternoon|evening|night))?$`, "i").exec(text); if (!m) return null;
  const part = m[3] ? ` ${pick(PART[m[3].toLowerCase()], code)}` : "";
  if (m[1]) return `${pick(DAY.tomorrow, code)}${code === "de" && /Vormittag/.test(part) ? " Vormittag" : part}`;
  const name = weekday(code, m[2].replace(/^./, c => c.toUpperCase()));
  return `${{ es: "el ", fr: "", de: "am ", it: "", pt: /^(?:sáb|dom)/.test(name) ? "no " : "na " }[code]}${name}${code === "de" ? part.replace(" ", "").replace(/^./, c => c.toLowerCase()).replace(/^(?=.)/, "") : part}`;
}
function dateWords(text, code) {
  const m = new RegExp(`^(?:(${WEEK.join("|")}), )?(${MONTHS.join("|")}) (\\d{1,2})(?:, (\\d{4}))?$`).exec(text); if (!m) return null;
  const date = new Date(Number(m[4] ?? 2028), MONTHS.indexOf(m[2]), Number(m[3]));
  const said = firstDay(named(code, { day: "numeric", month: "long", ...(m[4] && { year: "numeric" }) }, date), code); return m[1] ? { es: `${weekday(code, m[1])}, ${said}`, fr: `${weekday(code, m[1])} ${said}`, de: `${weekday(code, m[1])}, ${said}`, it: `${weekday(code, m[1])} ${said}`, pt: `${weekday(code, m[1])}, ${said}` }[code] : said;
}
/** "5 PM" as "17:00", with its article where a language has one: `near` is "sobre LAS 17:00". */
function clockWords(text, code, near = false) {
  const m = /^(\d{1,2})(?::(\d\d))? ([ap])m$/i.exec(text); if (!m) return null;
  const hour = Number(m[1]) % 12 + (m[3].toLowerCase() === "p" ? 12 : 0), minute = m[2] ?? "00", said = `${hour}:${minute}`;
  if (code === "fr") return `${hour} h${minute === "00" ? "" : ` ${minute}`}`; if (code === "de") return `${said} Uhr`;
  return !near ? said : code === "es" ? `${hour === 1 ? "la" : "las"} ${said}` : code === "it" ? `${hour === 1 ? "l’" : "le "}${said}` : `${hour === 1 ? "à" : "às"} ${said}`;
}
const numberWords = (text, code) => { const bare = text.replaceAll(",", ""), digits = /\.(\d+)$/.exec(bare)?.[1].length ?? 0; return Number.isFinite(Number(bare)) ? new Intl.NumberFormat(LOCALES[code], { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: Math.abs(Number(bare)) >= 10000 || text.includes(",") }).format(Number(bare)) : null; };
const SIGNS = { $: "USD", "US$": "USD", "€": "EUR", "£": "GBP", "¥": "JPY", "CA$": "CAD", "A$": "AUD", "R$": "BRL", "MX$": "MXN", CHF: "CHF" };
function moneyWords(text, code) {
  const m = /^((?:US|CA|A|R|MX)?[$€£¥]|CHF) ?(\d[\d,]*(?:\.\d+)?)$/.exec(text); if (!m) return null; const cents = /\.(\d+)$/.exec(m[2])?.[1].length ?? 0;
  return new Intl.NumberFormat(LOCALES[code], { style: "currency", currency: SIGNS[m[1]], ...(m[1] === "$" && { currencyDisplay: "narrowSymbol" }), minimumFractionDigits: cents, maximumFractionDigits: cents }).format(Number(m[2].replaceAll(",", "")));
}
const SKY = { clear: "despejado|dégagé|klar|sereno|céu limpo", "mostly clear": "mayormente despejado|plutôt dégagé|meist klar|per lo più sereno|quase sem nuvens", "partly cloudy": "parcialmente nublado|partiellement nuageux|teils bewölkt|parzialmente nuvoloso|parcialmente nublado", cloudy: "nublado|nuageux|bewölkt|nuvoloso|nublado", fog: "niebla|brouillard|Nebel|nebbia|neblina", drizzle: "llovizna|bruine|Nieselregen|pioviggine|garoa", "freezing drizzle": "llovizna helada|bruine verglaçante|gefrierender Nieselregen|pioviggine gelata|garoa congelante", "light rain": "lluvia ligera|pluie légère|leichter Regen|pioggia leggera|chuva fraca", rain: "lluvia|pluie|Regen|pioggia|chuva", "heavy rain": "lluvia intensa|forte pluie|starker Regen|pioggia intensa|chuva forte", "freezing rain": "lluvia helada|pluie verglaçante|gefrierender Regen|pioggia gelata|chuva congelante",
  "light snow": "nieve ligera|neige légère|leichter Schneefall|neve leggera|neve fraca", snow: "nieve|neige|Schnee|neve|neve", "heavy snow": "nieve intensa|fortes chutes de neige|starker Schneefall|neve intensa|neve forte", showers: "chubascos|averses|Schauer|rovesci|pancadas de chuva", "heavy showers": "chubascos fuertes|fortes averses|kräftige Schauer|forti rovesci|pancadas fortes", "snow showers": "chubascos de nieve|averses de neige|Schneeschauer|rovesci di neve|pancadas de neve", thunderstorms: "tormentas|orages|Gewitter|temporali|trovoadas", "thunderstorms with hail": "tormentas con granizo|orages avec grêle|Gewitter mit Hagel|temporali con grandine|trovoadas com granizo" };
const skyWords = (text, code) => { const one = text.toLowerCase().replace(/^mostly (?!clear)/, "").replace(/ skies$/, ""); return Object.hasOwn(SKY, one) ? pick(SKY[one], code) : null; };
const WET = "{} de probabilidad de lluvia o nieve|{} de risque de pluie ou de neige|{} Wahrscheinlichkeit für Regen oder Schnee|{} di probabilità di pioggia o neve|{} de chance de chuva ou neve";
const percent = (number, code) => code === "fr" || code === "de" || code === "es" ? `${number}\u00a0%` : `${number}%`;
/** "cloudy, high 13°, low -1°, 5% chance of rain or snow", piece by piece; a weekday may stand before it. */
function forecastWords(text, code) {
  const day = new RegExp(`^(${WEEK.join("|")}) (?=\\p{Ll})`, "u").exec(text), out = [];
  for (const piece of text.slice(day?.[0].length ?? 0).split(", ")) {
    let m; const sky = skyWords(piece, code);
    if (sky) out.push(sky);
    else if ((m = /^high (-?\d+°[CF]?)$/.exec(piece))) out.push(`${pick("máxima|max.|Höchstwert|massima|máxima", code)} ${m[1]}`);
    else if ((m = /^low (-?\d+°[CF]?)$/.exec(piece))) out.push(`${pick("mínima|min.|Tiefstwert|minima|mínima", code)} ${m[1]}`);
    else if ((m = /^between (-?\d+°[CF]?) and (-?\d+°[CF]?)$/.exec(piece))) out.push(pick("entre {} y {}|entre {} et {}|zwischen {} und {}|tra {} e {}|entre {} e {}", code).replace("{}", m[1]).replace("{}", m[2]));
    else if ((m = /^(-?\d+°[CF]?)$/.exec(piece))) out.push(m[1]);
    else if ((m = /^(?:with )?(?:an? )?(\d+)% chance of rain or snow$/.exec(piece))) out.push(pick(WET, code).replace("{}", percent(m[1], code)));
    else return null;
  }
  return `${day ? `${weekday(code, day[1])} ` : ""}${out.join(", ")}`;
}
/** What to put on: the clothes, a layer for the evening, something for the rain. */
const WEAR = { "Light clothes and something against the sun": "Ropa ligera y algo contra el sol|Des vêtements légers et une protection contre le soleil|Leichte Kleidung und etwas gegen die Sonne|Vestiti leggeri e qualcosa contro il sole|Roupas leves e algo contra o sol", "A T-shirt is enough by day": "De día basta una camiseta|Un t-shirt suffit en journée|Tagsüber reicht ein T-Shirt|Di giorno basta una maglietta|De dia basta uma camiseta", "Take a jacket": "Lleva una chaqueta|Prenez une veste|Nimm eine Jacke mit|Prendi una giacca|Leve um casaco", "Wear a warm coat": "Ponte un abrigo|Mettez un manteau chaud|Zieh einen warmen Mantel an|Metti un cappotto caldo|Use um casaco quente", "Wear a warm coat, a hat and gloves": "Ponte abrigo, gorro y guantes|Mettez un manteau chaud, un bonnet et des gants|Zieh einen warmen Mantel, Mütze und Handschuhe an|Metti un cappotto caldo, berretto e guanti|Use casaco quente, gorro e luvas" };
function wearWords(text, code) {
  const m = /^(.+?)(, with a layer for when it cools down)?(, and take something for the rain or snow)?$/.exec(text); if (!m || !WEAR[m[1]]) return null;
  return `${pick(WEAR[m[1]], code)}${m[2] ? pick(", y algo más para cuando refresque|, et une couche de plus pour la fraîcheur du soir|, und etwas zum Überziehen, wenn es kühler wird|, e qualcosa in più per quando rinfresca|, e mais uma camada para quando esfriar", code) : ""}${m[3] ? pick(", y algo para la lluvia o la nieve|, et de quoi vous protéger de la pluie ou de la neige|. Denk auch an etwas gegen Regen oder Schnee|, e qualcosa per la pioggia o la neve|, e algo para a chuva ou a neve", code) : ""}`;
}
/** "Milk, bread and eggs": only the last word between them is hers. */
const thingsWords = (text, code) => text.replace(/,? and (?=[^,]+$)/, ` ${pick("y|et|und|e|e", code)} `);
/** "Berlin, Germany" with the land's own name. A town that has a name of its own in that language gets it. */
const lands = new Map();
function landIn(code, name) {
  if (!lands.size) { const english = new Intl.DisplayNames("en", { type: "region", fallback: "none" }); for (let a = 65; a < 91; a++) for (let b = 65; b < 91; b++) { const two = String.fromCharCode(a, b), said = english.of(two); if (said && !lands.has(said)) lands.set(said, two); } }
  return lands.has(name) ? new Intl.DisplayNames(LOCALES[code], { type: "region" }).of(lands.get(name)) : name;
}
const placeWords = (text, code) => text.split(", ").map((part, i) => i ? landIn(code, part) : CITY_WORDS[part] ? pick(CITY_WORDS[part], code) : part).join(", ");
const weekWords = (text, code) => { const days = text.split(/, (?:and )?| and /); return days.every(day => WEEK.includes(day)) ? new Intl.ListFormat(LOCALES[code]).format(days.map(day => weekday(code, day))) : null; };
const everyWords = (text, code) => {
  const day = new RegExp(`^(${WEEK.join("|")})$`).exec(text)?.[1]; if (day) { const name = weekday(code, day); return { es: `todos los ${name.replace(/(?<!s)$/, "s")}`, fr: `tous les ${name}s`, de: `jeden ${name}`, it: `ogni ${name}`, pt: `${/^(?:sáb|dom)/.test(name) ? "todo" : "toda"} ${name}` }[code]; }
  const row = { day: "todos los días|tous les jours|jeden Tag|ogni giorno|todo dia", weekday: "de lunes a viernes|du lundi au vendredi|von Montag bis Freitag|dal lunedì al venerdì|de segunda a sexta", morning: "todas las mañanas|tous les matins|jeden Morgen|ogni mattina|toda manhã", evening: "todas las noches|tous les soirs|jeden Abend|ogni sera|toda noite" }[text]; return row ? pick(row, code) : null;
};
const SPENT = { Food: "Comida|Alimentation|Essen|Cibo|Comida", Health: "Salud|Santé|Gesundheit|Salute|Saúde", "Getting around": "Transporte|Transports|Unterwegs|Trasporti|Transporte", "Home and bills": "Casa y facturas|Maison et factures|Haus und Rechnungen|Casa e bollette|Casa e contas", Clothes: "Ropa|Vêtements|Kleidung|Vestiti|Roupas", Fun: "Ocio|Loisirs|Freizeit|Svago|Lazer", Other: "Otros|Autres|Sonstiges|Altro|Outros", "Everything else": "Lo demás|Le reste|Alles andere|Tutto il resto|O resto" };

/** What a routine does by itself, by the labels of PARTS in routines.mjs. */
const PART_WORDS = { "the weather": "el tiempo|la météo|das Wetter|il meteo|o tempo", "your calendar": "tu calendario|votre agenda|dein Kalender|il tuo calendario|seu calendário", "your new email": "tu correo nuevo|vos nouveaux e-mails|deine neuen E-Mails|le tue nuove email|seus novos e-mails", "your reminders": "tus recordatorios|vos rappels|deine Erinnerungen|i tuoi promemoria|seus lembretes", "your to-do list": "tu lista de tareas|votre liste de tâches|deine Aufgabenliste|la tua lista di cose da fare|sua lista de tarefas", "your shopping list": "tu lista de la compra|votre liste de courses|deine Einkaufsliste|la tua lista della spesa|sua lista de compras", "the news": "las noticias|les actualités|die Nachrichten|le notizie|as notícias", "world events": "lo que pasa en el mundo|ce qui se passe dans le monde|was in der Welt geschieht|cosa succede nel mondo|o que acontece no mundo", "the scores": "los resultados|les scores|die Ergebnisse|i risultati|os placares", "the markets": "los mercados|les marchés|die Märkte|i mercati|os mercados", "the sky tonight": "el cielo de esta noche|le ciel de ce soir|der Himmel heute Nacht|il cielo di stanotte|o céu desta noite", "your bills": "tus facturas|vos factures|deine Rechnungen|le tue bollette|suas contas", "your habits": "tus hábitos|vos habitudes|deine Gewohnheiten|le tue abitudini|seus hábitos", "the bitcoin price": "el precio del bitcoin|le cours du bitcoin|der Bitcoin-Kurs|il prezzo del bitcoin|o preço do bitcoin", "a joke": "un chiste|une blague|ein Witz|una barzelletta|uma piada", "a fun fact": "un dato curioso|une anecdote|etwas Erstaunliches|una curiosità|uma curiosidade" };
const partWords = (text, code) => {
  const all = text.split(/, and |, | and /).map(part => { const place = /^the weather in (.+)$/.exec(part)?.[1]; return place ? `${pick("el tiempo en|la météo à|das Wetter in|il meteo a|o tempo em", code)} ${place}` : PART_WORDS[part] ? pick(PART_WORDS[part], code) : null; });
  return all.includes(null) ? null : new Intl.ListFormat(LOCALES[code]).format(all);
};

const SLOT = {
  n: ["-?\\d[\\d,]*(?:\\.\\d+)?", numberWords], g: ["-?\\d+°[CF]?", text => text], c: ["\\d{1,2}(?::\\d\\d)? [APap][Mm]", clockWords], m: ["(?:[A-Z]{0,2}[$€£¥]|CHF ?)\\d[\\d,]*(?:\\.\\d+)?", moneyWords],
  d: ["(?:[Tt]o(?:day|morrow|night)|[Yy]esterday|[Tt]his \\p{L}+|[Ii]n the next (?:few hours|hour|7 days)|[Tt]he day after tomorrow|right now|(?:[Oo]n )?(?:[MTWFS]\\p{L}+day))(?: (?:morning|afternoon|evening|night))?", dayWords], D: ["(?:\\p{L}+day, )?\\p{L}+ \\d{1,2}(?:, \\d{4})?", dateWords],
  u: ["[a-zA-Z][a-zA-Z ]{0,24}", (text, code) => UNIT_WORDS[text.toLowerCase()] ? pick(UNIT_WORDS[text.toLowerCase()], code) : null], s: ["[\\p{L} ]{3,40}?", skyWords], f: [".{3,200}", forecastWords], p: ["\\p{L}.{1,90}?", placeWords], w: ["[\\p{L}, ]{5,90}?", weekWords], e: ["\\p{L}+", everyWords],
  a: ["(?:Light |A T-|Take |Wear ).{5,120}", wearWords], i: [".{1,400}?", thingsWords], t: [".{1,400}?", text => text], l: [".{1,80}?", (text, code) => text === "shopping" ? pick("de la compra|de courses|Einkaufsliste|della spesa|de compras", code) : text === "to-do" ? pick("de tareas|de tâches|Aufgabenliste|delle cose da fare|de tarefas", code) : code === "de" ? `Liste ${text}` : text], k: ["\\p{L}[\\p{L} ]{2,30}", (text, code) => SPENT[text] ? pick(SPENT[text], code) : null],
};
// A capital in a template's gap ({1^}) begins a sentence, {1+} is a clock with its article.
const RULES = [
  // Sums
  ["{n}% of {n} is {n}.", "El {1}% de {2} es {3}.|{1} % de {2} font {3}.|{1} % von {2} sind {3}.|Il {1}% di {2} fa {3}.|{1}% de {2} é {3}."],
  ["{n} {o} {n} is {n}.", "{1} {2} {3} = {4}|{1} {2} {3} = {4}|{1} {2} {3} = {4}|{1} {2} {3} = {4}|{1} {2} {3} = {4}"],
  ["The square root of {n} is {n}.", "La raíz cuadrada de {1} es {2}.|La racine carrée de {1} est {2}.|Die Wurzel aus {1} ist {2}.|La radice quadrata di {1} è {2}.|A raiz quadrada de {1} é {2}."],
  ["{n} {u} (?:is|are) about {n} {u}.", "{1} {2} son unos {3} {4}.|{1} {2} font environ {3} {4}.|{1} {2} sind etwa {3} {4}.|{1} {2} sono circa {3} {4}.|{1} {2} são cerca de {3} {4}."],
  ["{n} {u} (?:is|are) {n} {u}.", "{1} {2} son {3} {4}.|{1} {2} font {3} {4}.|{1} {2} sind {3} {4}.|{1} {2} sono {3} {4}.|{1} {2} são {3} {4}."],
  ["{n} {u} is {n} {u}, or {n} {u}.", "{1} {2} son {3} {4}, o {5} {6}.|{1} {2} font {3} {4}, soit {5} {6}.|{1} {2} sind {3} {4} oder {5} {6}.|{1} {2} sono {3} {4}, cioè {5} {6}.|{1} {2} são {3} {4}, ou {5} {6}."],
  // Clocks and days
  ["It is {c}.", "Son {1+}.|Il est {1}.|Es ist {1}.|Sono {1+}.|São {1}."], ["It is {c} in {p}.", "En {2} son {1+}.|Il est {1} à {2}.|In {2} ist es {1}.|A {2} sono {1+}.|Em {2} são {1}."],
  ["It is {c} on {y} in {p}.", "En {3} son {1+} del {2}.|Il est {1} à {3}, {2}.|In {3} ist es {1}, {2}.|A {3} sono {1+} di {2}.|Em {3} são {1}, {2}."],
  ["It is {D}.", "Hoy es {1}.|Nous sommes le {1}.|Heute ist {1}.|Oggi è {1}.|Hoje é {1}."],
  ["{n} days.", "{1} días.|{1} jours.|{1} Tage.|{1} giorni.|{1} dias."], ["1 day.", "1 día.|1 jour.|1 Tag.|1 giorno.|1 dia."], ["It falls on {D}.", "Cae en {1}.|C’est le {1}.|Das ist {1}.|Cade {1}.|É {1}."],
  ["{D}, {n} days from now.", "{1^}, dentro de {2} días.|{1^}, dans {2} jours.|{1^}, in {2} Tagen.|{1^}, tra {2} giorni.|{1^}, daqui a {2} dias."],
  ["Heads.", "Cara.|Face.|Kopf.|Testa.|Cara."], ["Tails.", "Cruz.|Pile.|Zahl.|Croce.|Coroa."], ["You rolled {n}.", "Ha salido {1}.|Vous avez fait {1}.|Gewürfelt: {1}.|È uscito {1}.|Saiu {1}."],
  ["You rolled {n} with an? {n}-sided die.", "Ha salido {1} con un dado de {2} caras.|Vous avez fait {1} avec un dé à {2} faces.|Gewürfelt mit {2} Seiten: {1}.|È uscito {1} con un dado a {2} facce.|Saiu {1} com um dado de {2} lados."],
  ["You rolled {t}: {n} in all.", "Han salido {1}: {2} en total.|Vous avez fait {1} : {2} en tout.|Gewürfelt: {1}, zusammen {2}.|Sono usciti {1}: {2} in tutto.|Saíram {1}: {2} no total."],
  // Weather
  ["It's {g} in {p} with {s}(?: skies)?, and it feels like {g}.", "Ahora en {2}: {1}, {3}, sensación de {4}.|En ce moment à {2} : {1}, {3}, ressenti {4}.|Gerade in {2}: {1}, {3}, gefühlt {4}.|Adesso a {2}: {1}, {3}, percepiti {4}.|Agora em {2}: {1}, {3}, sensação de {4}."],
  ["It's {g} in {p} with {s}(?: skies)?.", "Ahora en {2}: {1}, {3}.|En ce moment à {2} : {1}, {3}.|Gerade in {2}: {1}, {3}.|Adesso a {2}: {1}, {3}.|Agora em {2}: {1}, {3}."],
  ["Today's high is {g} and the low is {g}, {n}% chance of rain or snow.", "Hoy, máxima {1} y mínima {2}, con un {3} % de probabilidad de lluvia o nieve.|Aujourd’hui, entre {2} et {1}, {3} % de risque de pluie ou de neige.|Heute zwischen {2} und {1}, {3} % Wahrscheinlichkeit für Regen oder Schnee.|Oggi massima {1} e minima {2}, {3}% di probabilità di pioggia o neve.|Hoje, máxima {1} e mínima {2}, {3}% de chance de chuva ou neve."],
  ["Today's high is {g} and the low is {g}.", "Hoy, máxima {1} y mínima {2}.|Aujourd’hui, entre {2} et {1}.|Heute zwischen {2} und {1}.|Oggi massima {1} e minima {2}.|Hoje, máxima {1} e mínima {2}."],
  ["Right now it's {g}.", "Ahora mismo, {1}.|En ce moment, {1}.|Gerade sind es {1}.|Adesso {1}.|Agora, {1}."],
  ["{d}: {f}.", "{1^}: {2}.|{1^} : {2}.|{1^}: {2}.|{1^}: {2}.|{1^}: {2}."], ["{d} in {p}: (?:mostly )?{f}.", "{1^} en {2}: {3}.|{1^} à {2} : {3}.|{1^} in {2}: {3}.|{1^} a {2}: {3}.|{1^} em {2}: {3}."], ["{a}.", "{1}.|{1}.|{1}.|{1}.|{1}."], ["{f}.", "{1^}.|{1^}.|{1^}.|{1^}.|{1^}."],
  ["Over the next {n} days the warmest is {w} at {g} and the coldest night is {w} at {g}.", "En los próximos {1} días, lo más cálido: {2} con {3}; la noche más fría: {4} con {5}.|Sur les {1} prochains jours, le plus chaud : {2} avec {3} ; la nuit la plus froide : {4} avec {5}.|In den nächsten {1} Tagen am wärmsten: {2} mit {3}; die kälteste Nacht: {4} mit {5}.|Nei prossimi {1} giorni il più caldo: {2} con {3}; la notte più fredda: {4} con {5}.|Nos próximos {1} dias, o mais quente: {2} com {3}; a noite mais fria: {4} com {5}."],
  ["Rain or snow is likely on {w}.", "Lluvia o nieve probable: {1}.|Pluie ou neige probable : {1}.|Regen oder Schnee wahrscheinlich: {1}.|Pioggia o neve probabile: {1}.|Chuva ou neve provável: {1}."], ["No day has a 50% chance of rain or snow.", "Ningún día llega al 50 % de probabilidad de lluvia o nieve.|Aucun jour n’atteint 50 % de risque de pluie ou de neige.|An keinem Tag liegt die Wahrscheinlichkeit für Regen oder Schnee bei 50 %.|Nessun giorno arriva al 50% di probabilità di pioggia o neve.|Nenhum dia chega a 50% de chance de chuva ou neve."],
  ["Yes, {r} (?:is|are) likely in {p} {d}: {n}% at its highest, around {c}.", "Sí, es probable que haya {1} en {2} {3}: hasta un {4} %, hacia {5+}.|Oui, {1} probable à {2} {3} : jusqu’à {4} %, vers {5}.|Ja, {1} ist in {2} {3} wahrscheinlich: bis zu {4} %, gegen {5}.|Sì, {1} probabile a {2} {3}: al massimo {4}%, verso {5+}.|Sim, {1} provável em {2} {3}: até {4}%, por volta das {5}."],
  ["There is a chance of {r} in {p} {d}: {n}% at its highest, around {c}.", "Puede haber {1} en {2} {3}: hasta un {4} %, hacia {5+}.|Risque de {1} à {2} {3} : jusqu’à {4} %, vers {5}.|{1^} ist in {2} {3} möglich: bis zu {4} %, gegen {5}.|Possibile {1} a {2} {3}: al massimo {4}%, verso {5+}.|Pode haver {1} em {2} {3}: até {4}%, por volta das {5}."],
  ["Probably not in {p} {d}: {n}% at its highest, around {c}.", "Probablemente no en {1} {2}: como mucho un {3} %, hacia {4+}.|Probablement pas à {1} {2} : au plus {3} %, vers {4}.|In {1} {2} wahrscheinlich nicht: höchstens {3} %, gegen {4}.|Probabilmente no a {1} {2}: al massimo {3}%, verso {4+}.|Provavelmente não em {1} {2}: no máximo {3}%, por volta das {4}."],
  ["Maybe.", "Quizá.|Peut-être.|Vielleicht.|Forse.|Talvez."], ["No {r} expected in {p} {d}: the chance stays at {n}% or less.", "No se espera {1} en {2} {3}: la probabilidad no pasa del {4} %.|Pas de {1} à {2} {3} : le risque ne dépasse pas {4} %.|In {2} wird {3} kein {1} erwartet: höchstens {4} %.|Niente {1} a {2} {3}: la probabilità non supera il {4}%.|Sem {1} em {2} {3}: a chance não passa de {4}%."],
  ["No {r} in the forecast for {p} {d}.", "No hay {1} en la previsión para {2} {3}.|Pas de {1} prévue à {2} {3}.|Für {2} ist {3} kein {1} vorhergesagt.|Nessuna {1} prevista a {2} {3}.|Sem {1} na previsão para {2} {3}."],
  ["It looks more like snow than rain in {p} {d}, {n}% at its highest around {c}.", "Parece más nieve que lluvia en {1} {2}: hasta un {3} %, hacia {4+}.|Plutôt de la neige que de la pluie à {1} {2} : jusqu’à {3} %, vers {4}.|In {1} sieht es {2} eher nach Schnee als nach Regen aus: bis zu {3} %, gegen {4}.|A {1} {2} più neve che pioggia: al massimo {3}%, verso {4+}.|Em {1} {2} parece mais neve que chuva: até {3}%, por volta das {4}."],
  ["It could start around {c}.", "Podría empezar hacia {1+}.|Cela pourrait commencer vers {1}.|Es könnte gegen {1} anfangen.|Potrebbe iniziare verso {1+}.|Pode começar por volta das {1}."], ["(?:Yes, t|T)he report has {s} in {p} right now.", "Ahora mismo en {2}: {1}.|En ce moment à {2} : {1}.|Gerade in {2}: {1}.|Adesso a {2}: {1}.|Agora em {2}: {1}."],
  ["It should be over by {c}.", "Debería parar hacia {1+}.|Cela devrait s’arrêter vers {1}.|Gegen {1} sollte es vorbei sein.|Dovrebbe finire verso {1+}.|Deve parar por volta das {1}."], ["It should be over by {c} {d}.", "Debería parar {2} hacia {1+}.|Cela devrait s’arrêter {2} vers {1}.|Es sollte {2} gegen {1} vorbei sein.|Dovrebbe finire {2} verso {1+}.|Deve parar {2} por volta das {1}."], ["More is likely from about {c}.", "Es probable que vuelva desde {1+}.|Cela pourrait reprendre vers {1}.|Ab etwa {1} ist mehr wahrscheinlich.|Potrebbe riprendere da {1+}.|Deve voltar a partir das {1}."], ["The forecast shows no clear break yet.", "La previsión aún no muestra una pausa clara.|La prévision ne montre pas encore d’accalmie.|Eine klare Pause ist noch nicht in Sicht.|Le previsioni non mostrano ancora una pausa.|A previsão ainda não mostra uma trégua."],
  ["Yes, take an umbrella.", "Sí, lleva paraguas.|Oui, prenez un parapluie.|Ja, nimm einen Schirm mit.|Sì, prendi l’ombrello.|Sim, leve guarda-chuva."], ["An umbrella is worth taking, just in case.", "Lleva paraguas, por si acaso.|Prenez un parapluie, au cas où.|Nimm zur Sicherheit einen Schirm mit.|Prendi l’ombrello, per sicurezza.|Leve um guarda-chuva, por via das dúvidas."], ["You don't need an umbrella.", "No necesitas paraguas.|Pas besoin de parapluie.|Du brauchst keinen Schirm.|Non ti serve l’ombrello.|Você não precisa de guarda-chuva."],
  // Lists
  ["Your {l} list has {n} things:", "Tu lista {1} tiene {2} cosas:|Votre liste {1} compte {2} choses :|Deine {1} hat {2} Einträge:|La tua lista {1} ha {2} cose:|Sua lista {1} tem {2} itens:"], ["Your {l} list has (?:one|1) thing:", "Tu lista {1} tiene una cosa:|Votre liste {1} compte une chose :|Deine {1} hat einen Eintrag:|La tua lista {1} ha una cosa:|Sua lista {1} tem um item:"],
  ["I (?:put|added) {i} (?:on|to) your {l} list.", "He añadido {1} a tu lista {2}.|J’ai ajouté à votre liste {2} : {1}.|Ich habe {1} auf deine {2} gesetzt.|Ho aggiunto {1} alla tua lista {2}.|Adicionei {1} à sua lista {2}."], ["I started a list called {t} and put {i} on it.", "He creado la lista {1} con {2}.|J’ai créé la liste {1} avec : {2}.|Ich habe die Liste {1} angelegt, mit {2}.|Ho creato la lista {1} con {2}.|Criei a lista {1} com {2}."],
  ["I can't find {i} on your {l} list.", "No encuentro {1} en tu lista {2}.|Je ne trouve pas sur votre liste {2} : {1}.|Ich finde {1} nicht auf deiner {2}.|Non trovo {1} nella tua lista {2}.|Não encontro {1} na sua lista {2}."], ["I took {i} off your {l} list.", "He quitado {1} de tu lista {2}.|J’ai retiré de votre liste {2} : {1}.|Ich habe {1} von deiner {2} gestrichen.|Ho tolto {1} dalla tua lista {2}.|Tirei {1} da sua lista {2}."],
  ["Your {l} list is empty.", "Tu lista {1} está vacía.|Votre liste {1} est vide.|Deine {1} ist leer.|La tua lista {1} è vuota.|Sua lista {1} está vazia."], ["That was the last thing on your {l} list.", "Era lo último de tu lista {1}.|C’était la dernière chose de votre liste {1}.|Das war der letzte Eintrag auf deiner {1}.|Era l’ultima cosa della tua lista {1}.|Era o último item da sua lista {1}."], ["{i} (?:was|were) already on your {l} list.", "{1^} ya estaba en tu lista {2}.|Déjà sur votre liste {2} : {1}.|{1^} stand schon auf deiner {2}.|{1^} era già nella tua lista {2}.|{1^} já estava na sua lista {2}."],
  ["{i}: back on your {l} list.", "{1^} está otra vez en tu lista {2}.|De nouveau sur votre liste {2} : {1}.|Wieder auf deiner {2}: {1}.|{1^} è di nuovo nella tua lista {2}.|{1^} está de novo na sua lista {2}."],
  // Calendar
  ["It is on your calendar: {t}, {d} from {c} to {c}.", "Está en tu calendario: {1}, {2} de {3} a {4}.|C’est dans votre agenda : {1}, {2} de {3} à {4}.|Steht in deinem Kalender: {1}, {2} von {3} bis {4}.|È nel tuo calendario: {1}, {2} dalle {3} alle {4}.|Está no seu calendário: {1}, {2} das {3} às {4}."],
  ["It is on your calendar: {t}, {D} from {c} to {c}.", "Está en tu calendario: {1}, {2}, de {3} a {4}.|C’est dans votre agenda : {1}, {2}, de {3} à {4}.|Steht in deinem Kalender: {1}, {2}, von {3} bis {4}.|È nel tuo calendario: {1}, {2}, dalle {3} alle {4}.|Está no seu calendário: {1}, {2}, das {3} às {4}."], ["It is on your calendar: {t}, {d}, all day.", "Está en tu calendario: {1}, {2}, todo el día.|C’est dans votre agenda : {1}, {2}, toute la journée.|Steht in deinem Kalender: {1}, {2}, ganztägig.|È nel tuo calendario: {1}, {2}, tutto il giorno.|Está no seu calendário: {1}, {2}, o dia todo."],
  ["You have {n} things {d}:", "Tienes {1} cosas {2}:|Vous avez {1} choses {2} :|Du hast {2} {1} Termine:|Hai {1} impegni {2}:|Você tem {1} compromissos {2}:"], ["You have one thing {d}:", "Tienes una cosa {1}:|Vous avez une chose {1} :|Du hast {1} einen Termin:|Hai un impegno {1}:|Você tem um compromisso {1}:"],
  ["{c} to {c}: {t}", "{1}–{2}: {3}|{1} – {2} : {3}|{1}–{2}: {3}|{1}–{2}: {3}|{1}–{2}: {3}"], ["All day: {t}", "Todo el día: {1}|Toute la journée : {1}|Ganztägig: {1}|Tutto il giorno: {1}|O dia todo: {1}"], ["{d} at {c}, {t}", "{1} a {2+}: {3}|{1} à {2} : {3}|{1} um {2}: {3}|{1} alle {2}: {3}|{1} {2+}: {3}"], ["{D} at {c}, {t}", "{1} a {2+}: {3}|{1} à {2} : {3}|{1} um {2}: {3}|{1} alle {2}: {3}|{1} {2+}: {3}"],
  ["Nothing is on your calendar {d}.", "No tienes nada en el calendario {1}.|Rien dans votre agenda {1}.|In deinem Kalender steht {1} nichts.|Non hai niente in calendario {1}.|Você não tem nada no calendário {1}."],
  ["It is off your calendar(?: again)?: {t}, {d} from {c} to {c}.", "Ya no está en tu calendario: {1}, {2} de {3} a {4}.|Retiré de votre agenda : {1}, {2} de {3} à {4}.|Nicht mehr in deinem Kalender: {1}, {2} von {3} bis {4}.|Tolto dal tuo calendario: {1}, {2} dalle {3} alle {4}.|Tirado do seu calendário: {1}, {2} das {3} às {4}."],
  ["It is off your calendar(?: again)?: {t}, {D} from {c} to {c}.", "Ya no está en tu calendario: {1}, {2}, de {3} a {4}.|Retiré de votre agenda : {1}, {2}, de {3} à {4}.|Nicht mehr in deinem Kalender: {1}, {2}, von {3} bis {4}.|Tolto dal tuo calendario: {1}, {2}, dalle {3} alle {4}.|Tirado do seu calendário: {1}, {2}, das {3} às {4}."],
  ["Changed back.", "Como estaba.|Comme avant.|Wieder wie vorher.|Come prima.|Como estava."], ["Put back.", "Está de vuelta.|Remis en place.|Wieder da.|Rimesso a posto.|Está de volta."],
  // Notes, and where a clock stands (SAY-WHOLE-1)
  ["I hold 1 note, kept on this device:", "Guardo 1 nota en este dispositivo:|Je garde 1 note sur cet appareil :|Ich habe 1 Notiz auf diesem Gerät:|Ho 1 nota su questo dispositivo:|Guardo 1 nota neste aparelho:"], ["I hold {n} notes, kept on this device:", "Guardo {1} notas en este dispositivo:|Je garde {1} notes sur cet appareil :|Ich habe {1} Notizen auf diesem Gerät:|Ho {1} note su questo dispositivo:|Guardo {1} notas neste aparelho:"],
  ["I hold {n} notes, kept on this device.", "Guardo {1} notas en este dispositivo.|Je garde {1} notes sur cet appareil.|Ich habe {1} Notizen auf diesem Gerät.|Ho {1} note su questo dispositivo.|Guardo {1} notas neste aparelho."], ["The newest {n}:", "Las {1} más recientes:|Les {1} plus récentes :|Die neuesten {1}:|Le {1} più recenti:|As {1} mais recentes:"], ["The other {n} are in the Memory panel.", "Las otras {1} están en Memoria.|Les {1} autres sont dans Mémoire.|Die anderen {1} stehen unter Gedächtnis.|Le altre {1} sono in Memoria.|As outras {1} estão em Memória."],
  ["You also told me in our chats:", "También me has contado en nuestros chats:|Vous m’avez aussi dit dans nos discussions :|Du hast mir in unseren Chats auch erzählt:|Mi hai detto anche nelle nostre chat:|Você também me contou nas nossas conversas:"],
  ["I hold nothing yet.", "Todavía no guardo nada.|Je ne garde encore rien.|Ich habe noch nichts notiert.|Non ho ancora niente.|Ainda não guardo nada."],
  ["Stopped at {x}.", "Parado en {1}.|Arrêté à {1}.|Angehalten bei {1}.|Fermato a {1}.|Parado em {1}."], ["It stands at {x}.", "Marca {1}.|Il indique {1}.|Sie steht bei {1}.|Segna {1}.|Marca {1}."], ["That is {n} in all.", "Son {1} en total.|Cela fait {1} en tout.|Zusammen sind das {1}.|In tutto fa {1}.|São {1} no total."], ["You rolled {i}.", "Han salido {1}.|Vous avez fait {1}.|Gewürfelt: {1}.|Sono usciti {1}.|Saíram {1}."],
  ["Next: {t}, {d} from {c} to {c}, at {t}.", "Lo siguiente: {1}, {2} de {3} a {4}, {5}.|Ensuite : {1}, {2} de {3} à {4}, {5}.|Als Nächstes: {1}, {2} von {3} bis {4}, {5}.|Il prossimo impegno: {1}, {2} dalle {3} alle {4}, {5}.|O próximo: {1}, {2} das {3} às {4}, {5}."],
  ["Next: {t}, {d} from {c} to {c}.", "Lo siguiente: {1}, {2} de {3} a {4}.|Ensuite : {1}, {2} de {3} à {4}.|Als Nächstes: {1}, {2} von {3} bis {4}.|Il prossimo impegno: {1}, {2} dalle {3} alle {4}.|O próximo: {1}, {2} das {3} às {4}."],
  ["Next: {t}, {d}, all day.", "Lo siguiente: {1}, {2}, todo el día.|Ensuite : {1}, {2}, toute la journée.|Als Nächstes: {1}, {2}, ganztägig.|Il prossimo impegno: {1}, {2}, tutto il giorno.|O próximo: {1}, {2}, o dia todo."],
  ["Next: {t}, {D} from {c} to {c}, at {t}.", "Lo siguiente: {1}, {2}, de {3} a {4}, {5}.|Ensuite : {1}, {2}, de {3} à {4}, {5}.|Als Nächstes: {1}, {2}, von {3} bis {4}, {5}.|Il prossimo impegno: {1}, {2}, dalle {3} alle {4}, {5}.|O próximo: {1}, {2}, das {3} às {4}, {5}."],
  ["Next: {t}, {D} from {c} to {c}.", "Lo siguiente: {1}, {2}, de {3} a {4}.|Ensuite : {1}, {2}, de {3} à {4}.|Als Nächstes: {1}, {2}, von {3} bis {4}.|Il prossimo impegno: {1}, {2}, dalle {3} alle {4}.|O próximo: {1}, {2}, das {3} às {4}."],
  ["Next: {t}, {D}, all day.", "Lo siguiente: {1}, {2}, todo el día.|Ensuite : {1}, {2}, toute la journée.|Als Nächstes: {1}, {2}, ganztägig.|Il prossimo impegno: {1}, {2}, tutto il giorno.|O próximo: {1}, {2}, o dia todo."],
  ["{d}, {c} to {c}: {t}", "{1^}, {2}–{3}: {4}|{1^}, {2} – {3} : {4}|{1^}, {2}–{3}: {4}|{1^}, {2}–{3}: {4}|{1^}, {2}–{3}: {4}"], ["{d}, all day: {t}", "{1^}, todo el día: {2}|{1^}, toute la journée : {2}|{1^}, ganztägig: {2}|{1^}, tutto il giorno: {2}|{1^}, o dia todo: {2}"],
  ["{D}, {c} to {c}: {t}", "{1^}, {2}–{3}: {4}|{1^}, {2} – {3} : {4}|{1^}, {2}–{3}: {4}|{1^}, {2}–{3}: {4}|{1^}, {2}–{3}: {4}"], ["{D}, all day: {t}", "{1^}, todo el día: {2}|{1^}, toute la journée : {2}|{1^}, ganztägig: {2}|{1^}, tutto il giorno: {2}|{1^}, o dia todo: {2}"],
  ["{m} {d}: {t}, {d}.", "{1} {2}: {3}, {4}.|{1} {2} : {3}, {4}.|{1} {2}: {3}, {4}.|{1} {2}: {3}, {4}.|{1} {2}: {3}, {4}."], ["{m} {d}: {t}, {D}.", "{1} {2}: {3}, {4}.|{1} {2} : {3}, {4}.|{1} {2}: {3}, {4}.|{1} {2}: {3}, {4}.|{1} {2}: {3}, {4}."],
  ["Say “add milk and eggs to my shopping list”.", "Di “añade leche y huevos a mi lista de la compra”.|Dites « ajoutez du lait et des œufs à ma liste de courses ».|Sag „setz Milch und Eier auf meine Einkaufsliste“.|Di’ “aggiungi latte e uova alla mia lista della spesa”.|Diga “adicione leite e ovos à minha lista de compras”."], ["Say “add call Sam to my to-do list”.", "Di “añade llamar a Sam a mi lista de tareas”.|Dites « ajoutez appeler Sam à ma liste de tâches ».|Sag „setz Sam anrufen auf meine Aufgabenliste“.|Di’ “aggiungi chiamare Sam alla mia lista delle cose da fare”.|Diga “adicione ligar para o Sam à minha lista de tarefas”."],
  ["That makes {m} {d}.", "Con eso van {1} {2}.|Cela fait {1} {2}.|Damit sind es {2} {1}.|In totale {1} {2}.|Com isso são {1} {2}."], ["{m} {d}.", "{1} {2}.|{1} {2}.|{1} {2}.|{1} {2}.|{1} {2}."],
  ["{d}: {m} for {t}", "{1^}: {2} en {3}|{1^} : {2} pour {3}|{1^}: {2} für {3}|{1^}: {2} per {3}|{1^}: {2} em {3}"], ["{D}: {m} for {t}", "{1^}: {2} en {3}|{1^} : {2} pour {3}|{1^}: {2} für {3}|{1^}: {2} per {3}|{1^}: {2} em {3}"],
  ["Say “remember that” followed by what I should keep, and it stays on this device.", "Di “recuerda que” y lo que debo guardar, y se queda en este dispositivo.|Dites « retenez que » suivi de ce que je dois garder, et cela reste sur cet appareil.|Sag „merk dir, dass“ und was ich behalten soll, und es bleibt auf diesem Gerät.|Di’ “ricorda che” e quello che devo tenere a mente, e resta su questo dispositivo.|Diga “lembre que” e o que devo guardar, e fica neste aparelho."],
  // Money spent
  ["Taken out again: {m} for {t}.", "Borrado: {1} en {2}.|Effacé : {1} pour {2}.|Wieder gestrichen: {1} für {2}.|Tolto: {1} per {2}.|Apagado: {1} em {2}."],
  ["Written down: {m} for {t}.", "Anotado: {1} en {2}.|C’est noté : {1} pour {2}.|Aufgeschrieben: {1} für {2}.|Annotato: {1} per {2}.|Anotado: {1} em {2}."], ["{m} {d}, in {n} entries.", "{1} {2}, en {3} anotaciones.|{1} {2}, en {3} entrées.|{1} {2}, in {3} Einträgen.|{1} {2}, in {3} voci.|{1} {2}, em {3} registros."], ["{m} {d}, in (?:one|1) entry.", "{1} {2}, en una anotación.|{1} {2}, en une entrée.|{1} {2}, in einem Eintrag.|{1} {2}, in una voce.|{1} {2}, em um registro."],
  ["{k}: {m}", "{1}: {2}|{1} : {2}|{1}: {2}|{1}: {2}|{1}: {2}"], ["Nothing is written down(?: yet)?(?: {d})?.", "No hay nada anotado.|Rien n’est noté.|Es ist nichts aufgeschrieben.|Non c’è niente di annotato.|Não há nada anotado."],
  // Reminders that come back
  ["Every {e} at {c} I will remind you: {t}.", "{1^} a {2+} te recordaré: {3}.|{1^} à {2}, je vous rappellerai : {3}.|{1^} um {2} erinnere ich dich: {3}.|{1^} alle {2} ti ricorderò: {3}.|{1^} {2+} vou te lembrar: {3}."], ["The first time is {d} at {c}.", "La primera vez, {1} a {2+}.|La première fois, {1} à {2}.|Das erste Mal {1} um {2}.|La prima volta {1} alle {2}.|A primeira vez, {1} {2+}."],
  ["{h} I will do this by myself: {j}.", "{1^} haré esto por mi cuenta: {2}.|{1^}, je ferai ceci de moi-même : {2}.|{1^} mache ich das von allein: {2}.|{1^} farò questo da sola: {2}.|{1^} vou fazer isto por conta própria: {2}."], ["{h}: {j}", "{1^}: {2}|{1^} : {2}|{1^}: {2}|{1^}: {2}|{1^}: {2}"],
  ["Cancelled. I will no longer do this {h}: {j}.", "Ya no haré esto {1}: {2}.|Je ne ferai plus ceci {1} : {2}.|Das mache ich nicht mehr {1}: {2}.|Non farò più questo {1}: {2}.|Não vou mais fazer isto {1}: {2}."], ["Cancelled. I will no longer do this {h}: {t}.", "Ya no haré esto {1}: {2}.|Je ne ferai plus ceci {1} : {2}.|Das mache ich nicht mehr {1}: {2}.|Non farò più questo {1}: {2}.|Não vou mais fazer isto {1}: {2}."],
  ["I do that already.", "Eso ya lo hago.|Je le fais déjà.|Das mache ich schon.|Lo faccio già.|Já faço isso."], ["It ends by itself then.", "Después termina solo.|Ensuite, cela s’arrête tout seul.|Dann endet es von selbst.|Poi finisce da solo.|Depois termina sozinho."], ["After that it ends by itself.", "Después termina solo.|Ensuite, cela s’arrête tout seul.|Danach endet es von selbst.|Poi finisce da solo.|Depois termina sozinho."],
  ["To stop it sooner, say “cancel the routine”.", "Para pararlo antes, di “cancela la rutina”.|Pour l’arrêter plus tôt, dites « annule la routine ».|Um es früher zu beenden, sag „beende die Routine“.|Per fermarlo prima, di’ “annulla la routine”.|Para parar antes, diga “cancele a rotina”."],
  ["You have (?:1|one) routine, kept on this device:", "Tienes una rutina, guardada en este dispositivo:|Vous avez une routine, gardée sur cet appareil :|Du hast eine Routine, gespeichert auf diesem Gerät:|Hai una routine, salvata su questo dispositivo:|Você tem uma rotina, guardada neste aparelho:"], ["You have {n} routines, kept on this device:", "Tienes {1} rutinas, guardadas en este dispositivo:|Vous avez {1} routines, gardées sur cet appareil :|Du hast {1} Routinen, gespeichert auf diesem Gerät:|Hai {1} routine, salvate su questo dispositivo:|Você tem {1} rotinas, guardadas neste aparelho:"],
  ["That would end before its first time.", "Terminaría antes de la primera vez.|Cela finirait avant la première fois.|Das würde vor dem ersten Mal enden.|Finirebbe prima della prima volta.|Terminaria antes da primeira vez."], ["Tell me a later day.", "Dime un día posterior.|Dites-moi un jour plus tard.|Nenn mir einen späteren Tag.|Dimmi un giorno più tardi.|Diga um dia mais tarde."],
  ["{h} I will remind you: {t}.", "{1^} te recordaré: {2}.|{1^}, je vous rappellerai : {2}.|{1^} erinnere ich dich: {2}.|{1^} ti ricorderò: {2}.|{1^} vou te lembrar: {2}."], ["{h} I will do this by myself: {t}.", "{1^} haré esto por mi cuenta: {2}.|{1^}, je ferai ceci de moi-même : {2}.|{1^} mache ich das von allein: {2}.|{1^} farò questo da sola: {2}.|{1^} vou fazer isto por conta própria: {2}."],
  ["Cancelled. I will no longer remind you {h}: {t}.", "Ya no te recordaré {1}: {2}.|Je ne vous rappellerai plus {1} : {2}.|Ich erinnere dich nicht mehr {1}: {2}.|Non ti ricorderò più {1}: {2}.|Não vou mais te lembrar {1}: {2}."], ["{h}: {t}", "{1^}: {2}|{1^} : {2}|{1^}: {2}|{1^}: {2}|{1^}: {2}"],
  ["Cancelled: your timer, the one until {c}.", "Cancelado: tu temporizador, el que iba hasta {1+}.|Annulé : votre minuteur, celui jusqu’à {1}.|Gestrichen: dein Timer, der bis {1}.|Annullato: il tuo timer, quello fino alle {1}.|Cancelado: seu temporizador, o que ia até {1+}."],
  ["Cancelled. I will no longer remind you every {e} at {c}: {t}.", "Ya no te recordaré {1} a {2+}: {3}.|Je ne vous rappellerai plus {1} à {2} : {3}.|Ich erinnere dich nicht mehr {1} um {2}: {3}.|Non ti ricorderò più {1} alle {2}: {3}.|Não vou mais te lembrar {1} {2+}: {3}."],
  ["To end it, say “cancel the routine”.", "Para terminarlo, di “cancela la rutina”.|Pour arrêter, dites « annule la routine ».|Zum Beenden sag „beende die Routine“.|Per terminare, di’ “annulla la routine”.|Para encerrar, diga “cancele a rotina”."],
  ["Reminders appear while Athena is open; if the app is closed then, I will tell you when you next open it.", "Los recordatorios salen con Athena abierta; si está cerrada, te lo diré cuando la abras.|Les rappels s’affichent quand Athena est ouverte ; sinon, je vous le dirai à la prochaine ouverture.|Erinnerungen erscheinen, solange Athena offen ist; sonst sage ich es dir beim nächsten Öffnen.|I promemoria compaiono con Athena aperta; se è chiusa, te lo dico alla prossima apertura.|Os lembretes aparecem com a Athena aberta; se estiver fechada, aviso quando você abrir."],
];
SLOT.x = ["\\d+(?:\\.\\d+)? (?:hour|minute|second)s?(?:(?:,? and|,)? \\d+ (?:minute|second)s?){0,2}", (text, code) => dueWords(text, code)];
SLOT.o = ["[+−×÷-]", text => text]; SLOT.y = [WEEK.join("|"), (text, code) => weekday(code, text)];
SLOT.j = ["(?:the|your|a|world) .{3,300}?", partWords]; SLOT.h = ["(?:[Ee]very|[Oo]n the|[Tt]oday at) .{3,190}?", repeatWords];
SLOT.r = ["rain|snow|thunderstorms", (text, code) => pick({ rain: "lluvia|pluie|Regen|pioggia|chuva", snow: "nieve|neige|Schnee|neve|neve", thunderstorms: "tormentas|orages|Gewitter|temporali|trovoadas" }[text], code)];
/** What she can do, with sentences that work in the language itself. */
const CAN = {
  es: "Bastante, y se queda en este dispositivo salvo que pidas algo de internet. Por ejemplo:\n\n- **Responder, escribir y explicar:** “ayúdame a escribir una nota de agradecimiento”\n- **Recordarte cosas:** “recuérdame a las 5 llamar a Sam”\n- **Llevar tus listas:** “añade leche a la lista de la compra”\n- **El tiempo y la hora:** “¿qué tiempo hará mañana?”\n- **Cuentas y medidas:** “¿cuánto es el 15 % de 80?”\n- **Tu calendario y tus gastos:** “¿qué tengo mañana?”, “he gastado 20 euros en comida”\n- **Abrir un juego o una herramienta:** “abre el ajedrez”",
  fr: "Pas mal de choses, et tout reste sur cet appareil sauf si vous demandez quelque chose en ligne. Par exemple :\n\n- **Répondre, écrire et expliquer :** « aidez-moi à écrire un mot de remerciement »\n- **Vous rappeler des choses :** « rappelez-moi à 17 h d’appeler Sam »\n- **Tenir vos listes :** « ajoutez du lait à la liste de courses »\n- **La météo et l’heure :** « quel temps fera-t-il demain ? »\n- **Calculs et mesures :** « combien font 15 % de 80 ? »\n- **Votre agenda et vos dépenses :** « qu’est-ce que j’ai demain ? », « j’ai dépensé 20 euros en essence »\n- **Ouvrir un jeu ou un outil :** « ouvrez les échecs »",
  de: "Eine ganze Menge, und es bleibt auf diesem Gerät, außer du fragst nach etwas aus dem Internet. Zum Beispiel:\n\n- **Antworten, schreiben und erklären:** „hilf mir, eine kurze Dankeskarte zu schreiben“\n- **Dich erinnern:** „erinnere mich um 17 Uhr daran, Sam anzurufen“\n- **Deine Listen führen:** „setz Milch auf die Einkaufsliste“\n- **Wetter und Uhrzeit:** „wie wird das Wetter morgen?“\n- **Rechnen und umrechnen:** „was sind 15 Prozent von 80?“\n- **Kalender und Ausgaben:** „was steht morgen an?“, „ich habe 20 Euro für Essen ausgegeben“\n- **Ein Spiel oder Werkzeug öffnen:** „öffne Schach“",
  it: "Parecchio, e resta su questo dispositivo, a meno che tu non chieda qualcosa da internet. Per esempio:\n\n- **Rispondere, scrivere e spiegare:** “aiutami a scrivere un biglietto di ringraziamento”\n- **Ricordarti le cose:** “ricordami alle 17 di chiamare Sam”\n- **Tenere le tue liste:** “aggiungi il latte alla lista della spesa”\n- **Il tempo e l’ora:** “che tempo farà domani?”\n- **Conti e misure:** “quanto fa il 15% di 80?”\n- **Calendario e spese:** “cosa ho domani?”, “ho speso 20 euro per la cena”\n- **Aprire un gioco o uno strumento:** “apri gli scacchi”",
  pt: "Bastante coisa, e fica neste aparelho, a menos que você peça algo da internet. Por exemplo:\n\n- **Responder, escrever e explicar:** “me ajude a escrever um bilhete de agradecimento”\n- **Lembrar você das coisas:** “me lembre às 17h de ligar para o Sam”\n- **Cuidar das suas listas:** “adicione leite à lista de compras”\n- **O tempo e a hora:** “como vai estar o tempo amanhã?”\n- **Contas e medidas:** “quanto é 15% de 80?”\n- **Calendário e gastos:** “o que eu tenho amanhã?”, “gastei 20 reais em comida”\n- **Abrir um jogo ou uma ferramenta:** “abra o xadrez”",
};

const escaped = text => text.replace(/[.*+$^[\]\\]/g, "\\$&");
/** A sign never stands alone at the start of a line: "15 %", "« oui »". */
const tight = text => text.replace(/ (?=[:?!;»%])|(?<=«) /g, "\u00a0");
let made = null;
const shapes = () => made ??= RULES.map(([english, texts]) => {
  const types = []; const source = english.split(/(\{\w\}|\(\?:[^)]*\)\??)/).map(part => /^\{\w\}$/.test(part) ? (types.push(part[1]), `(${SLOT[part[1]][0]})`) : part.startsWith("(?:") ? part : escaped(part).replace(/\?$/, "\\?")).join("");
  return { shape: new RegExp(`^${source.replace("(?: {d})?", "(?: (?:this|last|to|yes)[a-z ]+)?")}$`, "u"), types, texts: row(texts).map(tight) };
});
/** One sentence or line, or null. What she wrote in bold is bold in the other language too. */
function one(raw, code) {
  if (raw.length > 700) return null;
  const strong = [...raw.matchAll(/\*\*(.+?)\*\*/g)].map(m => m[1]), text = strong.length ? raw.replaceAll("**", "") : raw;
  const bold = (from, to) => strong.some(part => part !== text && part.includes(from)) ? `**${to}**` : to, all = strong[0] === text;
  for (const { shape, types, texts } of shapes()) {
    const hit = shape.exec(text); if (!hit) continue;
    const said = types.map((type, i) => SLOT[type][1](hit[i + 1], code)); if (said.some(word => word === null)) continue;
    const big = text => text.replace(/^(\**)(\p{Ll})/u, (_, stars, c) => stars + c.toUpperCase());
    const out = texts[AT[code]].replace(/\{(\d)([+^]?)\}/g, (_, n, how) => { const word = bold(hit[n], how === "+" ? clockWords(hit[n], code, true) : said[n - 1]); return how === "^" ? big(word) : word; })
      // "Es la 1:05", "È l’1:05", "É 1:05": one o'clock is one.
      .replace(/\b([Ss])on (\**la 1:)/, (_, s, rest) => `${s === "S" ? "Es" : "es"} ${rest}`).replace(/\b([Ss])ono (\**l’1:)/, (_, s, rest) => `${s === "S" ? "È" : "è"} ${rest}`).replace(/(^|\s)[Ss]ão (\**1:)/, (_, before, rest) => `${before}${before ? "é" : "É"} ${rest}`).replaceAll("** **", " ").replace(/ Uhr(?=(?:–| bis )\d)/g, "");
    return all ? `**${big(out)}**` : big(out);
  }
  return null;
}
/** A whole answer, line by line and sentence by sentence; what has no form here goes to `rest` (the packs). Null when nothing here knows any of it. */
export function answerAbroad(text, code, rest = () => null) {
  if (!AT.hasOwnProperty(code) || typeof text !== "string" || text.length > 6000) return null;
  if (text.startsWith("Quite a lot, and it stays on this device")) return tight(CAN[code]);
  let known = 0;
  const lines = text.split("\n").map(line => {
    const [, lead, words, tail] = /^(\s*(?:[-*•] |\*\*)?)(.*?)(\*{0,2}\s*)$/.exec(line); if (!words) return line;
    const bits = words.split(/(?<=[.?!”]) (?=[\p{Lu}\d])/u), said = bits.map(bit => { const here = one(bit, code); if (here !== null) known++; return here ?? rest(bit); });
    // Two or three sentences that the packs know only together.
    for (let at = 0; at < bits.length; at++) for (let many = 3; said[at] === null && many > 1; many--) {
      const run = at + many <= bits.length && said.slice(at, at + many).every(bit => bit === null) ? rest(bits.slice(at, at + many).join(" ")) : null;
      if (run !== null) { said[at] = run; bits.splice(at + 1, many - 1); said.splice(at + 1, many - 1); }
    }
    // The owner's words may hold a full stop themselves: then the line is read as a whole.
    if (bits.length > 1 && said.some(bit => bit === null)) { const whole = one(words, code); if (whole !== null) { known++; return lead + whole + tail; } }
    // A line of a list she does not know is the owner's own: "2 pounds of ground beef" is not hers to turn.
    if (/^\s*[-*•]/.test(lead) && said.every((bit, i) => bit === rest(bits[i]) )) return line;
    return lead + said.map((bit, i) => bit ?? bits[i]).join(" ") + tail;
  });
  return known ? lines.join("\n") : null;
}
