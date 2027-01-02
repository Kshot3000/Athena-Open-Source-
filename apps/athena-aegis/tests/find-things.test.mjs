// FIND-1: one search for chats, abilities, settings and things to simply ask.
import test from "node:test";
import assert from "node:assert/strict";
import { SAYINGS, dayWords, findThings, isQuestion, oneSlip, rateCards } from "../ui/find-things.mjs";
import { olympusEntities } from "../ui/olympus-entities.mjs";
import { availableTools } from "../ui/tool-library.mjs";
import { careNeeded } from "../ui/care.mjs";
import { routeOf } from "./everyday/route.mjs";

const said = (id, title, ...messages) => ({ id, title, messages: messages.map((content, at) => ({ role: at % 2 ? "assistant" : "user", content, ts: "2026-12-20T10:00:00Z" })) });
const tools = availableTools(true, "windows");
const settings = [["drawer-sounds", "Sounds", "Soft sounds when something happens"], ["drawer-motion", "Motion", "Everything on the screen moves"], ["nav-access", "Accessibility", "Bigger text, captions and contrast"], ["voice-pace", "Speaking speed", "How fast she speaks"], ["nav-language", "Language", "Menus and answers in your language"], ["nav-voice", "Voice", "She reads her answers aloud"]]
  .map(([id, name, description]) => ({ id, name, description, icon: "" }));
const everything = threads => olympusEntities({ threads, settings, sayings: SAYINGS, apps: tools.filter(tool => tool.target && !settings.some(({ id }) => id === tool.target)), tools: tools.filter(tool => tool.runner),
  notes: [{ text: "Prefers tea" }] }).entities;
const names = (query, threads = [], options) => findThings(everything(threads), query, options).map(({ entity }) => entity.name);

test("everyday words lead to the right thing first", () => {
  for (const [query, first] of [["timer", "Timer"], ["weather", "Right now"], ["piano", "Instruments"], ["shopping list", "Lists"], ["print", "Print this chat"], ["louder", "Voice"], ["bigger text", "Accessibility"],
    ["how do i make my text bigger", "Accessibility"], ["turn off animations", "Motion"], ["where do i change the language", "Language"], ["talk slower", "Speaking speed"], ["screenshot", "Screenshot"], ["wifi password", "Wi-Fi password"],
    ["burn", "First aid"], ["tip", "Split a bill"], ["chess", "Chess"], ["recipe", "Cook with me"], ["mute", "Sounds"], ["tea", "Prefers tea"]])
    assert.equal(names(query)[0], first, query);
});

test("a word with one everyday meaning leads there, whatever else has it in its name", () => {
  for (const [query, first] of [["word", "Writer"], ["excel", "Spreadsheets"], ["book", "Library"], ["draw", "Whiteboard"], ["news", "Right now"], ["photo", "Photos"], ["voice", "Voice"], ["change voice", "Voice"], ["games", "Chess"], ["storage", "Free up space"],
    ["notes", "Something to remember"], ["phone", "Send files"], ["translate", "Translator"], ["convert pdf", "PDF pages"], ["notifications", "Reminders"]]) assert.equal(names(query)[0], first, query);
  // A thing's own name still wins, also when it holds such a word.
  for (const name of ["Guess the word", "Meeting notes", "Photo collage", "Voice recorder", "Sheet music"]) assert.equal(names(name.toLowerCase())[0], name);
});

test("what a newcomer types when lost leads to an answer of the app", () => {
  for (const [query, first] of [["help", "What Athena can do"], ["tutorial", "Show me around"], ["feedback", "Report a problem"], ["bug", "Report a problem"], ["delete history", "Delete all my chats"], ["settings", "Settings"], ["trash", "Recycle bin"],
    ["zip", "Zip files"], ["brightness", "Screen brightness"], ["clipboard", "Copy and paste"], ["bluetooth", "Bluetooth"]]) assert.equal(names(query)[0], first, query);
});

test("everyday words that found nothing, or the wrong thing, lead to what she has", () => {
  for (const [query, first] of [["mind map", "Whiteboard"], ["timeline", "Whiteboard"], ["gps", "Maps"], ["rhyme", "Dictionary"], ["agenda", "Calendar"], ["rain sounds", "Music"], ["white noise", "Music"], ["hurricane", "World"], ["party invitation", "Greeting cards"],
    ["cover letter", "Writer"], ["resize photo", "Photos"], ["photo editor", "Photos"], ["pill reminder", "Reminders"], ["mic not working", "Microphone does not work"], ["microphone", "Microphone does not work"], ["no sound", "No sound"], ["lag", "System readiness"],
    ["doctor", "Feeling sick"], ["gift ideas", "Gift ideas"], ["paycheck", "Salary and hourly pay"], ["moon phase", "Moon and eclipses"], ["joke", "A joke"], ["tire", "Around the house"], ["car", "Around the house"]]) assert.equal(names(query)[0], first, query);
});

test("four hundred everyday words were typed: what she can do is found by them (FIND-WORDS-2)", () => {
  for (const [query, first] of Object.entries({ "air quality": "Air quality and pollen", pollen: "Air quality and pollen", sunset: "Sunrise and sunset", iss: "The space station", "restaurant near me": "Places nearby", hotel: "Places nearby", coffee: "Places nearby",
    easter: "Holidays", movies: "Something to watch", tv: "Something to watch", bmi: "BMI", garden: "When to plant", "slow computer": "Slow computer", "my pc is slow": "Slow computer", virus: "Check for a virus", "screen recorder": "Record the screen", printer: "Set up a printer",
    "windows update": "Update Windows", update: "Updates", wallpaper: "Home sky", pomodoro: "Timer", fraction: "Calculator", "lottery numbers": "Flip a coin, roll dice", letter: "Writer", "complaint letter": "Writer", condolence: "Writer", blog: "Writer", code: "Workshop",
    planner: "Calendar", "room planner": "Room planner", vacation: "Calendar", "wake me up": "Reminders", running: "Keep track", weight: "Keep track", "weight loss": "Keep track", banner: "Posters and flyers", funeral: "Greeting cards", slideshow: "Studio", keynote: "Studio", txt: "Files",
    magnifier: "Accessibility", checkers: "Chess", "tic tac toe": "Chess", "periodic table": "Lessons", geometry: "Lessons", grammar: "Lessons", jupiter: "Universe", mars: "Universe", countries: "World", grill: "Cook with me", cocktail: "Cook with me", tabata: "Workouts",
    filter: "Photos", import: "Backup", suicide: "When life feels too heavy", lonely: "When life feels too heavy", "panic attack": "Panic attack", toothache: "Aches and small hurts", pain: "Aches and small hurts", snoring: "Trouble sleeping", "sleep tracker": "Keep track",
    "air fryer": "Cook with me", substitute: "What to use instead", envelope: "Address an envelope", mileage: "Gas for a trip", median: "Calculator", "roman numerals": "Roman numerals and binary", "sew button": "Iron, sew, fold", toilet: "Around the house", portfolio: "Markets", "learn to read": "Kids' corner" })) assert.equal(names(query)[0], first, query);
  // "mars" is no "mar", and three letters in the middle of a word say nothing: "iss" is not in "permissions".
  assert.ok(!names("mars").includes("Markets")); assert.ok(!names("iss").includes("Tool permissions"));
});

test("Explore finds its cards by the same rules, the best first (EXPLORE-FIND-1)", () => {
  const cards = [["nav-calendar", "Calendar", "My day"], ["nav-wallcal", "Wall calendar", "Create"], ["nav-access", "Accessibility", "Bigger text, captions and contrast"], ["nav-chess", "Chess", "Play"], ["nav-reminders", "Reminders", "My day"], ["nav-permissions", "Tool permissions", "Settings"],
    ["nav-writer", "Writer", "Open, change and save Word files"], ["nav-law", "Law", "Letters and your rights"]].map(([id, name, line]) => ({ id, name, line: `${line} ${name}` }));
  const best = query => { const rates = rateCards(cards, query); return cards.map(({ name }, at) => [rates[at], name]).filter(([worth]) => worth).sort((a, b) => b[0] - a[0]).map(([, name]) => name); };
  for (const [query, first] of [["calendar", "Calendar"], ["make text bigger", "Accessibility"], ["wake me up", "Reminders"], ["games", "Chess"], ["letter", "Writer"], ["claendar", "Calendar"], ["letter for my landlord", "Law"]]) assert.ok(best(query).slice(0, 2).includes(first), `${query}: ${best(query)}`);
  assert.equal(best("calendar")[0], "Calendar"); assert.equal(best("letter")[0], "Writer");
  assert.deepEqual(best("iss"), []); assert.equal(rateCards(cards, " "), null);
});

test("when no thing has all the words, those with one of them are shown, never a chat (FIND-PART-1)", () => {
  assert.ok(names("translate photo").slice(0, 3).includes("Photos"));
  const thread = said("a", "Photo of the garden", "x", "y");
  assert.ok(!findThings(everything([thread]), "translate photo").some(({ entity }) => entity.type === "session"), "a chat with half of it is not what was looked for");
  assert.deepEqual(names("qwzx photo vbnk plmf wsxq rfvt yhnu"), [], "one word out of many is chance");
  assert.ok(!names("tic tac toe").includes("Law"), "the beginning of a word is not enough");
});

test("a word typed with one slip is found when nothing else is, and nonsense finds nothing", () => {
  assert.equal(names("chesss")[0], "Chess"); assert.equal(names("claendar")[0], "Calendar"); assert.equal(names("wether")[0], "Right now");
  assert.deepEqual(names("zzzz"), []);
  assert.ok(oneSlip("word", "wrod") && oneSlip("word", "words") && oneSlip("word", "work") && !oneSlip("word", "wards"));
});

test("chats are found by every word in them, and the place is shown", () => {
  const threads = [said("a", "Dinner for six", "what do i cook", "Roast a **chicken** with lemon and thyme for ninety minutes, then let it rest."), said("b", "Chicken coop", "how big", "Four square feet each."), said("c", "Café in Zürich", "where", "Near the lake.")];
  const [name, inside] = findThings(everything(threads).filter(({ type }) => type === "session"), "chicken");
  assert.deepEqual([name.entity.name, name.said], ["Chicken coop", null], "a name comes before what was said");
  assert.equal(inside.entity.name, "Dinner for six");
  assert.deepEqual([inside.said.at, inside.said.before + inside.said.hit + inside.said.after], [1, "Roast a chicken with lemon and thyme for ninety minutes, then let it rest."], "without her marks for bold");
  const only = query => findThings(everything(threads), query).filter(({ entity }) => entity.type === "session").map(({ entity }) => entity.name);
  assert.deepEqual(only("cafe zurich"), ["Café in Zürich"], "accents may be left out");
  assert.deepEqual(only("dinner thyme"), ["Dinner for six"], "part in the name, part in what was said");
  assert.deepEqual(only("hicken"), ["Chicken coop"], "the middle of a word counts in a name only");
});

test("a long answer is shown from just before the words, and a changed one is read again", () => {
  const thread = said("a", "Notes", "tell me", `${"word ".repeat(200)}needle ${"after ".repeat(50)}`), look = query => findThings(everything([thread]), query).find(({ entity }) => entity.type === "session")?.said;
  const place = look("needle");
  assert.match(place.before, /^…(?:word ){3,7}$/); assert.equal(place.hit, "needle"); assert.ok(place.after.length <= 90);
  thread.messages[1].content = "Something else.";
  assert.equal(look("needle"), undefined);
});

test("names in the owner's language are found as well as the English ones", () => {
  const inLanguage = text => ({ Calendar: "Kalender" })[text] ?? text;
  assert.equal(names("kalender", [], { inLanguage })[0], "Calendar"); assert.equal(names("calendar", [], { inLanguage })[0], "Calendar");
});

test("people who read another language find things by their own everyday words (FIND-OWN-1)", async () => {
  const FIRST = {
    "de": {
        "grammatik": "Lessons",
        "lupe": "Accessibility",
        "urlaub": "Calendar",
        "beileid": "Greeting cards",
        "grillen": "Cook with me",
        "filter": "Photos",
        "wecker": "Reminders",
        "einkaufsliste": "Lists",
        "landkarte": "Maps",
        "termin": "Calendar",
        "brief": "Writer",
        "bild": "Photos",
        "anwalt": "Law",
        "mindmap": "Whiteboard",
        "wie kann ich meine miete": "Bills",
        "möbel": "Room planner",
        "mobel": "Room planner"
    },
    "es": {
        "geometría": "Lessons",
        "lupa": "Accessibility",
        "vacaciones": "Calendar",
        "filtro": "Photos",
        "traducir": "Translator",
        "lista de la compra": "Lists",
        "terremoto": "World",
        "trabajo": "Resume maker",
        "mapa mental": "Whiteboard",
        "voz": "Voice",
        "matematicas": "Lessons"
    },
    "fr": {
        "grammaire": "Lessons",
        "loupe": "Accessibility",
        "vacances": "Calendar",
        "filtre": "Photos",
        "réveil": "Reminders",
        "reveil": "Reminders",
        "liste de courses": "Lists",
        "carte": "Maps",
        "avocat": "Law",
        "jeu": "Chess",
        "programmer": "Coding blocks"
    },
    "it": {
        "grammatica": "Lessons",
        "vacanze": "Calendar",
        "filtro": "Photos",
        "sveglia": "Reminders",
        "lista della spesa": "Lists",
        "tradurre": "Translator",
        "calcio": "Sports and odds",
        "voce": "Voice"
    },
    "pt": {
        "gramática": "Lessons",
        "lupa": "Accessibility",
        "férias": "Calendar",
        "filtro": "Photos",
        "remédio": "Reminders",
        "convite": "Greeting cards",
        "rota": "Maps",
        "carta": "Writer",
        "futebol": "Sports and odds"
    }
};
  // None of these may find nothing.
  const SOME = {
    "de": "wecker|einkaufsliste|rezept|backen|wetter|nachrichten|aktien|landkarte|weg|stadtplan|wörterbuch|synonym|reim|übersetzen|dolmetscher|brief|bewerbung|lebenslauf|rechnung|tabelle|excel|präsentation|folien|bild|foto|foto bearbeiten|hintergrund entfernen|scannen|unterschreiben|pdf|passwort|qr code|schach|spiel|rätsel|kreuzworträtsel|klavier|gitarre|stimmgerät|musik|aufnahme|diktieren|termin|kalender|erinnerung|tabletten|gewicht|ausgaben|blutdruck|geld|gewohnheit|sport|training|liegestütze|bücher|hörbuch|lernen|mathe|hausaufgaben|vokabeln|kinder|alphabet|sterne|mond|planeten|erdbeben|flugzeug|anatomie|chemie|stammbaum|geburtstagskarte|einladung|plakat|flyer|einrichten|möbel|video|website|größere schrift|sprache|stimme|sicherung|datenschutz|löschen|update|dateien senden|handy|vertrag|anwalt|miete|notizen|gedächtnis|schlafen|entspannen|atmen|fußball|ergebnisse|glücksrad|metronom|noten|lieder|licht|heizung|programmieren|mindmap|recherche",
    "es": "alarma|lista de la compra|receta|cocinar|tiempo|clima|noticias|acciones|mapa|ruta|diccionario|sinónimo|rima|traducir|intérprete|carta|currículum|trabajo|factura|hoja de cálculo|excel|presentación|diapositivas|imagen|foto|editar foto|quitar fondo|escanear|firmar|pdf|contraseña|código qr|ajedrez|juego|crucigrama|piano|guitarra|afinador|música|grabar|dictar|cita|calendario|recordatorio|pastillas|peso|gastos|dinero|hábito|ejercicio|entrenamiento|libros|aprender|matemáticas|deberes|niños|estrellas|luna|planetas|terremoto|avión|anatomía|química|árbol genealógico|tarjeta de cumpleaños|invitación|cartel|muebles|video|letra más grande|idioma|voz|copia de seguridad|privacidad|borrar|enviar archivos|teléfono|contrato|abogado|alquiler|notas|memoria|dormir|relajar|fútbol|resultados|partitura|luz|programar|mapa mental",
    "fr": "réveil|liste de courses|recette|cuisine|météo|actualités|bourse|carte|itinéraire|dictionnaire|synonyme|rime|traduire|lettre|cv|emploi|facture|tableur|excel|présentation|diapositives|image|photo|modifier photo|supprimer fond|scanner|signer|pdf|mot de passe|qr|échecs|jeu|mots croisés|piano|guitare|accordeur|musique|enregistrer|dicter|rendez-vous|calendrier|rappel|médicaments|poids|dépenses|argent|habitude|sport|entraînement|livres|apprendre|maths|devoirs|enfants|étoiles|lune|planètes|séisme|avion|anatomie|chimie|arbre généalogique|carte anniversaire|invitation|affiche|meubles|vidéo|texte plus grand|langue|voix|sauvegarde|confidentialité|effacer|envoyer fichiers|téléphone|contrat|avocat|loyer|notes|mémoire|dormir|détente|foot|résultats|partition|lumière|programmer",
    "it": "sveglia|lista della spesa|ricetta|cucinare|meteo|notizie|borsa|mappa|percorso|dizionario|sinonimo|rima|tradurre|lettera|curriculum|lavoro|fattura|foglio di calcolo|excel|presentazione|immagine|foto|modificare foto|togliere sfondo|scansionare|firmare|pdf|password|qr|scacchi|gioco|cruciverba|pianoforte|chitarra|accordatore|musica|registrare|dettare|appuntamento|calendario|promemoria|medicine|peso|spese|soldi|abitudine|ginnastica|allenamento|libri|imparare|matematica|compiti|bambini|stelle|luna|pianeti|terremoto|aereo|anatomia|chimica|albero genealogico|biglietto di auguri|invito|volantino|mobili|video|testo più grande|lingua|voce|backup|privacy|cancellare|inviare file|telefono|contratto|avvocato|affitto|note|memoria|dormire|rilassarsi|calcio|risultati|spartito|luce|programmare",
    "pt": "alarme|lista de compras|receita|cozinhar|tempo|clima|notícias|ações|mapa|rota|dicionário|sinônimo|rima|traduzir|carta|currículo|emprego|fatura|planilha|excel|apresentação|imagem|foto|editar foto|remover fundo|digitalizar|assinar|pdf|senha|qr|xadrez|jogo|palavras cruzadas|piano|violão|afinador|música|gravar|ditar|compromisso|calendário|lembrete|remédio|peso|gastos|dinheiro|hábito|exercício|treino|livros|aprender|matemática|lição de casa|crianças|estrelas|lua|planetas|terremoto|avião|anatomia|química|árvore genealógica|cartão de aniversário|convite|cartaz|móveis|vídeo|texto maior|idioma|voz|backup|privacidade|apagar|enviar arquivos|celular|contrato|advogado|aluguel|notas|memória|dormir|relaxar|futebol|resultados|partitura|luz|programar"
};
  const ids = new Set([...tools.map(tool => tool.target), ...settings.map(({ id }) => id)]), pages = await (await import("node:fs/promises")).readFile(new URL("../ui/index.html", import.meta.url), "utf8");
  for (const [code, first] of Object.entries(FIRST)) {
    const { default: pack } = await import(`../ui/lang/${code}.mjs`), own = await import(`../ui/findwords/${code}.mjs`);
    for (const id of [...Object.keys(own.WORDS), ...Object.keys(own.MEANT)]) assert.ok(ids.has(id) || pages.includes(`id="${id}"`), `${code}: ${id} is something she has`);
    const look = query => findThings(olympusEntities({ threads: [], settings, sayings: own.ASKS, apps: tools.filter(tool => tool.target && !settings.some(({ id }) => id === tool.target)), tools: tools.filter(tool => tool.runner), notes: [] }).entities, query,
      { inLanguage: text => pack[text] ?? text, ownWords: () => own }).map(({ entity }) => entity.name);
    for (const [query, name] of Object.entries(first)) assert.equal(look(query)[0], name, `${code}: ${query}`);
    for (const query of SOME[code].split("|")) assert.ok(look(query).length, `${code}: ${query} finds something`);
    assert.deepEqual(look("qwzxv"), [], code);
  }
});

// ASKS-ABROAD-1: a row that is pressed must get its answer from the app, not from her model.
test("what can simply be asked in another language is really understood there", async () => {
  const { inEnglish } = await import("../ui/say-abroad.mjs"), { reminderInTongue } = await import("../ui/reminder-tongues.mjs"), { careAbroad } = await import("../ui/care-abroad.mjs"), sizes = new Set();
  for (const code of ["de", "es", "fr", "it", "pt"]) {
    const { ASKS } = await import(`../ui/findwords/${code}.mjs`); sizes.add(ASKS.length);
    for (const { name, ask, words } of ASKS) { const english = inEnglish(ask, code); assert.ok(english ? routeOf(english) || /stopwatch/.test(english) : reminderInTongue(ask, new Date(), code) || careAbroad(ask), `${code} ${name}: ${ask}`); assert.ok(words.includes(" "), `${code} ${name}`); }
  }
  assert.equal(sizes.size, 1, "every language has the same ones");
});

test("without a search the chats come first and the technical tools last", () => {
  const types = findThings(everything([said("a", "Trip", "x", "y")])).map(({ entity }) => entity.type);
  assert.equal(types[0], "session"); assert.equal(types.at(-1), "tool");
  assert.deepEqual(names("the"), names("the"), "small words alone do not break it");
});

test("everything that can simply be asked is really answered by the app", () => {
  for (const { name, ask } of SAYINGS) assert.ok(routeOf(ask) || careNeeded(ask), `${name}: ${ask}`);
  assert.equal(new Set(SAYINGS.map(({ name }) => name)).size, SAYINGS.length);
});

test("questions go to her first; a word or two is a search", () => {
  assert.ok(isQuestion("how do i make my text bigger") && isQuestion("wifi password?")); assert.ok(!isQuestion("shopping list") && !isQuestion("trip to rome"));
});

test("a chat says when it was last used", () => {
  const now = new Date(2026, 11, 23, 9), at = (...date) => dayWords(new Date(...date), now);
  assert.deepEqual([at(2026, 11, 23, 1), at(2026, 11, 22, 23), at(2026, 11, 20), at(2026, 11, 3), at(2025, 11, 3), dayWords(undefined, now)], ["Today", "Yesterday", "Sunday", "Dec 3", "Dec 3, 2025", ""]);
  assert.equal(dayWords(new Date(2026, 11, 22), now, "de"), "Gestern");
});

test("a card in Settings without a line or a sign does not stop the app", async () => {
  // An add-on put such a card there, and "Add it" then ended in an error: every change asks Find for its list.
  const app = await (await import("node:fs/promises")).readFile(new URL("../ui/app.js", import.meta.url), "utf8"), cards = app.slice(app.indexOf("const settingCards="), app.indexOf("const settingCards=") + 700);
  assert.match(cards, /querySelector\("\.ability-line"\)\?\./); assert.match(cards, /querySelector\("\.oly-sign,\.oly-glyph"\)\?\./); assert.match(cards, /filter\(card=>card\.name\)/);
});

test("two hundred kept chats need three writers of dates, not two hundred", () => {
  // Making one took as long as a hundred dates, and a new chat waited a third of a second for them on a phone (2026-12-31).
  const { DateTimeFormat, RelativeTimeFormat } = Intl, now = new Date("2026-12-31T12:00:00"); let made = 0;
  const counted = Kind => function (...args) { made++; return new Kind(...args); };
  Intl.DateTimeFormat = counted(DateTimeFormat); Intl.RelativeTimeFormat = counted(RelativeTimeFormat);
  try { for (let day = 0; day < 200; day++) dayWords(new Date(+now - day * 864e5 * 2), now, "en-GB"); } finally { Object.assign(Intl, { DateTimeFormat, RelativeTimeFormat }); }
  assert.ok(made > 0 && made <= 4, String(made));
  assert.deepEqual([0, 1, 3, 10, 400].map(day => dayWords(new Date(+now - day * 864e5), now, "en-US")), ["Today", "Yesterday", "Monday", "Dec 21", "Nov 26, 2025"]);
});

test("from letter to letter a thing is put together once, and a changed one again", () => {
  let asked = 0; const inLanguage = text => { asked++; return text === "Remembered note" ? "Gemerkte Notiz" : text; }, notes = Array.from({ length: 50 }, (_, at) => ({ id: "memory:" + at, type: "memory", name: "Note " + at, detail: "Remembered note", ref: { kind: "memory" } }));
  const names = (query, list = notes, more = {}) => findThings(list, query, { inLanguage, ...more }).map(({ entity }) => entity.name);
  assert.equal(names("gemerkte").length, 50); const once = asked; names("gemerkte n"); names("note 7"); assert.equal(asked, once, "nothing is translated again");
  assert.deepEqual(names("lamp", [{ ...notes[0], name: "Lamp" }, ...notes.slice(1)]), ["Lamp"]); assert.ok(asked <= once + 2);
  const app = { id: "app:x", type: "app", name: "Chess", detail: "", ref: { kind: "app", app: { target: "nav-chess" } } }; assert.deepEqual(names("schach", [app]), []);
  const own = { WORDS: { "nav-chess": "schach" }, MEANT: {}, SMALL: "" }; assert.deepEqual(names("schach", [app], { ownWords: () => own }), ["Chess"], "words that arrive later count");
});
