/**
 * SAY-ABROAD-1: the everyday asks in Spanish, French, German, Italian and
 * Portuguese, for the same tools that read them in English. "Setz Milch auf die
 * Einkaufsliste" went to her small model, which can put nothing on a list.
 *
 * Nothing is translated here but the few fixed words of an order, its days and
 * its units. The owner's own words (what to buy, what to note, a town) go on
 * letter for letter. What no rule reads is "" and goes to her model as before.
 *
 * Patterns are matched against small letters without accents, like the
 * reminders in reminder-tongues.mjs, and groups are cut from the owner's text.
 */
import { kept, RegExp } from "./kept-pattern.mjs";
import { familiar } from "./polite-asks.mjs";
import { clockAlone, fold, momentInEnglish, timeAndThing } from "./reminder-tongues.mjs";

const flat = text => String(text ?? "").normalize("NFC").replace(/[’´`]/g, "'").replace(/\s+/g, " ").trim();
const words = rows => new Map(rows.split(";").flatMap(row => { const [to, from] = row.split("="); return from.split("|").map(word => [word.trim(), to.trim()]); }));

// ── Words that mean the same everywhere ───────────────────────
const UNITS = words("centimeters=zentimeter|centimetros|centimetro|centimetres|centimetre|centimetri|cm;meters=meter|metros|metro|metres|metre|metri|m;kilometers=kilometer|kilometros|kilometro|kilometres|kilometre|chilometri|chilometro|quilometros|quilometro|km;millimeters=millimeter|milimetros|millimetres|millimetri|mm;feet=fus|pies|pie|pieds|pied|piedi|piede|pes|pe;inches=zoll|pulgadas|pulgada|pouces|pouce|pollici|pollice|polegadas|polegada;miles=meilen|meile|millas|milla|miles|mile|miglia|miglio|milhas|milha;yards=yards|yard|yardas;pounds=pfund|libras|libra|livres|livre|libbre|libbra;kilograms=kilogramm|kilo|kilos|kilogramos|kilogrammes|chili|chilo|chilogrammi|quilos|quilo|quilogramas|kg;grams=gramm|gramos|gramo|grammes|gramme|grammi|grammo|gramas|grama|g;ounces=unzen|unze|onzas|onza|onces|once|oncia|oncas|onca;liters=liter|litros|litro|litres|litre|litri|l;milliliters=milliliter|mililitros|millilitres|millilitri|ml;gallons=gallonen|gallone|galones|galon|gallons|gallon|galloni|galoes|galao;cups=tassen|tasse|tazas|taza|tasses|tazze|tazza|xicaras|xicara;tablespoons=essloffel|cucharadas|cuilleres a soupe|cucchiai|colheres de sopa;teaspoons=teeloffel|cucharaditas|cuilleres a cafe|cucchiaini|colheres de cha;fahrenheit=fahrenheit|grad fahrenheit|grados fahrenheit|degres fahrenheit|gradi fahrenheit|graus fahrenheit;celsius=celsius|grad celsius|grados celsius|grados centigrados|degres celsius|gradi celsius|graus celsius;minutes=minuten|minute|minutos|minuto|minutes|minuti;seconds=sekunden|segundos|secondes|secondi;hours=stunden|stunde|horas|hora|heures|heure|ore|ora;days=tage|tag|dias|dia|jours|jour|giorni|giorno;weeks=wochen|semanas|semaines|settimane");
const MONEY = words("euros=euro|euros|eur|€;dollars=dollar|dollars|dolar|dolares|dollari|dollaro|usd|$;pounds=britische pfund|libras esterlinas|livres sterling|sterline|sterlina|gbp|£;swiss francs=franken|schweizer franken|francos suizos|francs suisses|franchi svizzeri|francos suicos|chf;yen=yen|yenes|ienes|jpy;reais=real|reais|reales|brl;mexican pesos=pesos|pesos mexicanos|peso|pesos messicani");
// A name here is for the clock and the weather service, which know the English one.
const TOWNS = words("Tokyo=tokio|toquio;London=londres|londra;New York=nueva york|nova york|nova iorque;Munich=munchen|munich|monaco di baviera|munique;Cologne=koln|colonia;Rome=rom|roma;Milan=mailand|milano|milao;Venice=venedig|venecia|venise|venezia|veneza;Florence=florenz|florencia|firenze|florenca;Naples=neapel|napoles|napoli;Turin=torino|turim;Vienna=wien|viena|vienne;Geneva=genf|ginebra|geneve|ginevra|genebra;Zurich=zurich|zurigo|zurique;Lisbon=lissabon|lisboa|lisbonne|lisbona;Seville=sevilla|sevilha;Paris=paris|parigi;Berlin=berlino|berlim;Brussels=brussel|bruselas|bruxelles|bruxelas;Copenhagen=kopenhagen|copenhague|copenaghen;Athens=athen|atenas|athenes|atene;Moscow=moskau|moscu|moscou|mosca|moscovo;Prague=prag|praga;Warsaw=warschau|varsovia|varsovie|varsavia;Beijing=peking|pekin|pechino|pequim;Cairo=kairo|el cairo|le caire|il cairo;Mexico City=mexiko stadt|ciudad de mexico|mexico|citta del messico|cidade do mexico;Singapore=singapur|singapour|singapura;Sydney=sidney");
const FEASTS = words("christmas=weihnachten|navidad|noel|natale|natal;christmas eve=heiligabend|heilig abend|nochebuena|la vigilia di natale|vespera de natal;new year=neujahr|ano nuevo|nouvel an|le nouvel an|capodanno|ano novo;new year's eve=silvester|nochevieja|la saint-sylvestre|san silvestro|reveillon;easter=ostern|pascua|paques|pasqua|pascoa|semana santa;halloween=halloween;valentine's day=valentinstag|san valentin|la saint-valentin|san valentino|dia dos namorados;mother's day=muttertag|dia de la madre|la fete des meres|festa della mamma|dia das maes;father's day=vatertag|dia del padre|la fete des peres|festa del papa|dia dos pais");

const N = "(?:\\d+(?:[.,]\\d+)*)";
/** "1.500,50" and "15,5" as English writes them. */
export const numberHere = text => { const said = String(text); return /^\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(said) ? said.replaceAll(".", "").replace(",", ".") : /^\d{1,3}(?:,\d{3})+\.\d+$/.test(said) ? said.replaceAll(",", "") : said.replace(",", "."); };

// ── Each language ─────────────────────────────────────────────
// LIST is a list and its name, REST the day and the town of a weather question, BOOK the calendar.
const SAY = {
  es: {
    hello: "(?:hola|oye|ok|vale|por favor|porfa|athena|puedes|podrias|quiero que|me puedes|me podrias)", thanks: "(?:por favor|porfa|gracias)",
    the: "(?:el|la|los|las|un|una|unos|unas|mas) ", and: " (?:y|e) ", own: "(?:compras?|super|supermercado|mercado|mandado)", todo: "(?:tareas|pendientes|cosas (?:que|por) hacer|quehaceres)",
    LIST: "(?:la |mi |una |nuestra )?lista(?: de (?:la |las |los |el )?(?<list>[^,]{2,40}?))?",
    add: ["(?:pon|ponme|ponle|anade|anademe|agrega|agregame|apunta|apuntame|mete|incluye|suma|anota|anotame) (?<items>.+?) (?:en|a) LIST"],
    show: ["(?:que (?:hay|tengo|falta|queda)|que cosas (?:hay|tengo)) en LIST", "(?:muestra|muestrame|ensena|ensename|lee|leeme|dime|ver) LIST"],
    take: ["(?:quita|quitame|borra|elimina|saca|tacha) (?<items>.+?) de LIST"],
    note: ["(?:recuerda|acuerdate de|no olvides|guarda|apunta) que (?<note>.+)"], jot: ["(?:anota|apunta|toma nota|nota|escribe una nota)(?: esto)? ?[:,] ?(?<note>.+)"], notes: ["(?:cuales son|muestra|muestrame|ensename|dime|lee) mis notas", "que (?:notas tengo|has anotado)"],
    weather: ["(?:que|como (?:es|esta|estara|sera|va a estar)|cual es) (?:el )?(?:tiempo|clima)(?: (?:hace|hara|va a hacer|tendremos|habra|esta haciendo|se espera))?REST", "(?:el )?(?:tiempo|clima|pronostico)(?: del tiempo)?REST"],
    rain: ["(?:va a llover|llovera|llueve|esta lloviendo|habra lluvia)REST"], snow: ["(?:va a nevar|nevara|nieva|esta nevando)REST"], umbrella: ["(?:necesito|necesitare|tengo que llevar|debo llevar|me llevo|llevo) (?:el |un )?paraguasREST"],
    warm: ["(?:que|cual es la) temperatura(?: (?:hace|hara|hay|habra|tendremos))?REST", "cuantos grados (?:hace|hara|hay|habra)REST"],
    at: "(?:en|para|por) ", days: [["(?:este |el |para el )?(?:fin de semana|finde)", "this weekend"], ["(?:esta|la|para la|durante la) semana|(?:los )?proximos dias", "this week"], ["ahora(?: mismo)?", "now"], ["la proxima semana|la semana que viene", "next week"]],
    ask: "(?:cuanto (?:es|son|da|hace)|calcula|calculame|que es)", percent: "(?:el |un )?(?<a>N) ?(?:%|por ?ciento) de (?<b>N)", ops: [["mas|\\+", "+"], ["menos|-", "-"], ["por|multiplicado por|x|\\*|×", "times"], ["entre|dividido (?:por|entre)|/|÷", "/"]], root: "(?:(?:cual es )?la )?raiz cuadrada de (?<a>N)",
    many: ["cuant[oa]s (?<to>UNIT) (?:son|hay en|tienen?|equivalen a) (?<a>N|un|una) (?<from>UNIT)", "(?<a>N) (?<from>UNIT) (?:en|a) (?<to>UNIT)"], money: ["(?<a>N) (?<from>CASH) (?:en|a) (?<to>CASH)"],
    clock: ["que hora es(?: ahora)?(?: en (?<town>.+))?"], date: ["que (?:dia|fecha) es(?: hoy)?", "a (?:que|cuanto) (?:dia )?estamos(?: hoy)?", "(?:cual es )?la fecha(?: de hoy)?"],
    until: ["(?:cuantos dias|cuanto) (?:falta|faltan|queda|quedan) (?:para|hasta) (?<day>.+)"], feast: ["cuando es (?<day>.+)", "que dia cae (?<day>.+)"],
    coin: ["(?:lanza|tira|echa) una moneda", "cara o cruz"], die: ["(?:lanza|tira) (?:un|el) dado", "(?:lanza|tira) (?<a>\\d+|dos|tres) dados"],
    watch: ["(?:inicia|arranca|pon|empieza|activa) (?:el |un )?cronometro"], halt: ["(?:para|deten|detiene) el cronometro"], music: ["(?:pon|toca|reproduce)(?:me)?(?: algo de| un poco de)? musica"], hush: ["(?:para|quita|deten|apaga) la musica"],
    news: ["(?:que hay de nuevo|que (?:esta pasando|pasa|ocurre)) en el mundo", "(?:dame |cuales son )?las noticias(?: de hoy)?"], can: ["que (?:puedes|sabes) hacer", "como me puedes ayudar", "en que me puedes ayudar"],
    BOOK: "(?:el |mi )?(?:calendario|agenda)", book: ["(?:pon|ponme|anade|agrega|apunta|anota|crea|mete|programa) (?<event>.+) en BOOK"], day: ["que (?:tengo|hay)(?: en BOOK)?(?<when>.*?)(?: en BOOK)?", "(?:muestra|muestrame|ensename) BOOK(?: de| para)?(?<when>.*)"], next: ["(?:cual|cuando) es mi (?:proxima|siguiente) cita"],
    spent: ["(?:he gastado|gaste|he pagado|pague) (?<a>N) ?(?<money>CASH) (?:en|por) (?<what>.+)"], total: ["cuanto (?:he gastado|gaste|llevo gastado)(?: (?<span>este mes|esta semana|hoy|ayer|este ano))?"],
    often: "(?:cada|todos los|todas las) (?<each>dia|manana|noche|tarde|lunes|martes|miercoles|jueves|viernes|sabados?|domingos?)s?|(?<week>de lunes a viernes|entre semana|cada dia laborable)", remind: "(?:recuerda|recuerdame|recordarme|recuerdeme|avisame)", join: "(?:de que|que|de|a|para|lo de)",
    more: "(?:y|y que tal|y para|y en)",
  },
  fr: {
    hello: "(?:bonjour|salut|dis|ok|s'il (?:te|vous) plait|stp|svp|athena|(?:est-ce que )?(?:tu peux|vous pouvez|tu pourrais)|peux-tu|pouvez-vous|pourrais-tu)", thanks: "(?:s'il (?:te|vous) plait|stp|svp|merci)",
    the: "(?:de la |de l'|du |des |de |les |le |la |l'|une |un |d')", and: " et ", own: "(?:courses?|achats?|supermarche)", todo: "(?:taches|choses a faire)",
    LIST: "(?:la |ma |une |notre )?(?:liste(?: (?:de la |de l'|des |du |de |d')(?<list>[^,]{2,40}?))?|to-?do ?list)",
    add: ["(?:ajoute|ajoutez|ajouter|mets|mettez|mettre|note|inscris|rajoute)(?:-moi)? (?<items>.+?) (?:a|sur|dans) LIST"],
    show: ["(?:qu'est-ce qu'il y a|qu'y a-t-il|il y a quoi|qu'est-ce que j'ai|quoi) (?:sur|dans) LIST", "(?:montre|affiche|lis)(?:-moi)? LIST"],
    take: ["(?:enleve|retire|supprime|raye|efface|ote) (?<items>.+?) de LIST"],
    note: ["(?:retiens|souviens-toi|rappelle-toi|n'oublie pas|note) (?:que |qu')(?<note>.+)"], jot: ["(?:note|prends note|prends en note)(?: ceci| ca)? ?[:,] ?(?<note>.+)"], notes: ["(?:quelles sont|montre(?:-moi)?|affiche|lis(?:-moi)?) mes notes"],
    weather: ["quel temps (?:fait-il|fera-t-il|il fait|il fera|va-t-il faire|il va faire|fait|fera)REST", "(?:quelle est |c'est quoi |donne-moi )?(?:la |les )?(?:meteo|previsions(?: meteo)?)REST", "(?:comment|quel) (?:est|sera) le tempsREST"],
    rain: ["(?:va-t-il pleuvoir|(?:est-ce qu'il |il )(?:va pleuvoir|pleut|pleuvra)|pleut-il|pleuvra-t-il)REST"], snow: ["(?:va-t-il neiger|(?:est-ce qu'il |il )(?:va neiger|neige|neigera)|neige-t-il)REST"], umbrella: ["(?:ai-je besoin|est-ce que j'ai besoin|j'ai besoin|faut-il|il me faut|est-ce qu'il me faut|dois-je prendre|je prends)(?: d'| de prendre)? ?(?:un |mon )?parapluieREST"],
    warm: ["(?:quelle (?:est la )?|la )temperature(?: (?:fait-il|fera-t-il|il fait|il fera))?REST", "combien de degres (?:fait-il|fera-t-il|il fait)REST"],
    at: "(?:a|en|au|aux|pour|sur) ", days: [["(?:ce |le |pour le )?week[- ]?end", "this weekend"], ["cette semaine|(?:les )?prochains jours|pour la semaine", "this week"], ["maintenant|en ce moment", "now"], ["la semaine prochaine", "next week"]],
    ask: "(?:combien (?:font|fait)|ca fait combien|calcule|c'est quoi)", percent: "(?<a>N) ?(?:%|pour ?cents?) de (?<b>N)", ops: [["plus|\\+", "+"], ["moins|-", "-"], ["fois|multiplie par|x|\\*|×", "times"], ["divise par|sur|/|÷", "/"]], root: "(?:(?:quelle est )?la )?racine (?:carree )?de (?<a>N)",
    many: ["combien (?:de |d')(?<to>UNIT) (?:font|fait|dans|y a-t-il dans|il y a dans|en) (?<a>N|un|une) (?<from>UNIT)", "(?<a>N) (?<from>UNIT) en (?<to>UNIT)"], money: ["(?<a>N) (?<from>CASH) en (?<to>CASH)"],
    clock: ["(?:quelle heure est-il|il est quelle heure|quelle heure il est)(?: (?:a|au|en) (?<town>.+))?"], date: ["(?:quel jour|on est quel jour|quelle date)(?: (?:sommes-nous|est-on|on est|est-ce|est-il))?(?: aujourd'hui)?", "quelle est la date(?: d'aujourd'hui| du jour)?"],
    until: ["(?:dans )?combien de jours (?:avant|jusqu'a|jusqu'au|reste-t-il (?:avant|jusqu'a)|il reste (?:avant|jusqu'a)|d'ici) (?<day>.+)"], feast: ["(?:quand est|c'est quand|quand tombe) (?<day>.+)"],
    coin: ["(?:lance|tire) une piece", "pile ou face"], die: ["(?:lance|jette) (?:un|le) de", "(?:lance|jette) (?<a>\\d+|deux|trois) des"],
    watch: ["(?:lance|demarre|mets) (?:le |un )?chronometre", "(?:lance|demarre) le chrono"], halt: ["(?:arrete|stoppe) le chrono(?:metre)?"], music: ["(?:mets|joue|lance)(?:-moi)? (?:de la|un peu de|la) musique"], hush: ["(?:arrete|coupe) la musique"],
    news: ["(?:que se passe-t-il|qu'est-ce qui se passe|quoi de neuf) dans le monde", "(?:donne-moi |quelles sont )?les (?:nouvelles|infos|actualites)(?: du jour)?"], can: ["(?:que (?:peux|sais)-tu faire|qu'est-ce que tu (?:peux|sais) faire|tu sais faire quoi)", "comment peux-tu m'aider"],
    BOOK: "(?:le |mon |l'|au )?(?:calendrier|agenda)", book: ["(?:ajoute|mets|note|inscris|cree|programme)(?:-moi)? (?<event>.+) (?:dans|a|sur) BOOK", "(?:ajoute|mets|note|inscris)(?:-moi)? (?<event>.+) au (?:calendrier|agenda)"], day: ["(?:qu'est-ce que j'ai|qu'ai-je|j'ai quoi|qu'est-ce qu'il y a|qu'y a-t-il)(?: (?:dans|a|sur) BOOK)?(?<when>.*?)(?: (?:dans|a|sur) BOOK)?", "(?:montre|affiche)(?:-moi)? BOOK(?: de| pour)?(?<when>.*)"], next: ["(?:quel|quand) est mon prochain rendez-vous"],
    spent: ["j'ai (?:depense|paye) (?<a>N) ?(?<money>CASH) (?:en|pour|dans|chez|de|au|a la) (?<what>.+)"], total: ["(?:combien (?:ai-je|j'ai|est-ce que j'ai) depense|j'ai depense combien)(?: (?<span>ce mois(?:-ci)?|cette semaine|aujourd'hui|hier|cette annee))?"],
    often: "(?:chaque|tous les|toutes les) (?<each>jour|matin|soir|lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)s?|(?<week>en semaine|du lundi au vendredi)", remind: "(?:rappelle[sz]?-moi|rappelle moi|me rappeler|previens-moi)", join: "(?:de|d'|que|qu'|a propos de)",
    more: "(?:et|et pour|et a|et en)",
  },
  de: {
    hello: "(?:hallo|hey|hi|ok|okay|bitte|athena|(?:kannst|konntest|wurdest) du(?: mir)?(?: bitte)?)", thanks: "(?:bitte|danke)",
    the: "(?:die|der|das|den|dem|eine|einen|ein|noch|etwas|bitte) ", and: " (?:und|&) ", own: "(?:einkaufs?|einkaufe|supermarkt|shopping)", todo: "(?:to-?do|aufgaben)",
    LIST: "(?:die |der |den |dem |das |meine[rnms]? |unsere[rnms]? |eine[rnm]? )?(?:(?<list>\\p{L}[\\p{L}-]{1,38}?)[- ]?(?:liste|zettel)|liste (?<list2>[^,]{2,40}?)|(?<list3>to-?dos?))",
    add: ["(?:setze?|schreibe?|packe?|tue?|nimm|notiere?|stelle?)(?: mir)?(?: bitte)?(?: noch)? (?<items>.+?) (?:mit )?(?:auf|in) LIST(?: drauf)?", "(?:fuge?|fuege|gib) (?<items>.+?) (?:zu|zur|zum|auf) LIST(?: hinzu| dazu)?", "(?:fuge?|fuege) (?:zu|zur|zum) LIST (?<items>.+?) hinzu", "(?<items>.+?) (?:auf|zur) LIST (?:setzen|schreiben|packen|hinzufugen)"],
    show: ["was (?:steht|ist|habe ich|fehlt)(?: (?:alles|noch))* (?:auf|in) LIST", "(?:zeige?|lies|nenne?)(?: mir)?(?: bitte)? LIST(?: vor| an)?"],
    take: ["(?:streiche?|nimm|losche?|entferne?|nehme) (?<items>.+?) (?:von|aus) LIST(?: runter| herunter)?"],
    note: ["(?:merke? dir|vergiss nicht|denk dran|notiere?)(?: bitte)?,? dass (?<note>.+)"], jot: ["(?:notiere?|notiz|schreib auf|merke? dir)(?: bitte| mir| dir)? ?[:,] ?(?<note>.+)"], notes: ["(?:was sind|zeige?(?: mir)?|lies) meine notizen", "welche notizen (?:habe ich|hast du)"],
    weather: ["wie (?:wird|ist|sieht)(?: denn)?(?<front>.*?) das wetterREST(?: aus)?", "wetter(?:bericht|vorhersage)?REST", "was sagt (?:der|die) wetter(?:bericht|vorhersage)REST"],
    rain: ["(?:regnet es|wird es regnen|gibt es regen|kommt(?: noch)? regen)REST", "(?:wird|soll) es(?<front>.*?) regnen"], snow: ["(?:schneit es|wird es schneien|gibt es schnee)REST", "(?:wird|soll) es(?<front>.*?) schneien"], umbrella: ["brauche? ich(?<front>.*?) (?:einen )?(?:regen)?schirmREST", "muss ich(?<front>.*?) (?:einen )?(?:regen)?schirm mitnehmen"],
    warm: ["wie (?:warm|kalt|heis) (?:ist|wird) esREST", "(?:wie (?:ist|wird)|was ist) die temperaturREST", "wie viel grad (?:hat|sind|haben wir|wird) ?(?:es)?REST"],
    at: "(?:in|fur|am|an) ", days: [["(?:am |dieses |ubers |das )?wochenende", "this weekend"], ["diese woche|die nachsten tage|in den nachsten tagen|(?:fur )?die woche", "this week"], ["jetzt|gerade|momentan", "now"], ["nachste woche", "next week"]],
    ask: "(?:was (?:sind|ist|ergibt|macht|gibt)|wie ?viel (?:ist|sind|macht|ergibt)|rechne|berechne)", percent: "(?<a>N) ?(?:%|prozent) (?:von|aus) (?<b>N)", ops: [["plus|und|\\+", "+"], ["minus|weniger|-", "-"], ["mal|x|\\*|×", "times"], ["geteilt durch|durch|/|÷|:", "/"]], root: "(?:die )?(?:quadrat)?wurzel (?:aus|von) (?<a>N)",
    many: ["wie ?viele? (?<to>UNIT) (?:sind|hat|haben|ergeben|entsprechen)(?: in)? (?<a>N|ein|eine|einem) (?<from>UNIT)", "(?<a>N) (?<from>UNIT) in (?<to>UNIT)"], money: ["(?<a>N) (?<from>CASH) in (?<to>CASH)"],
    clock: ["(?:wie (?:spat|viel uhr)|wieviel uhr) ist es(?: (?:jetzt|gerade))?(?: in (?<town>.+))?", "uhrzeit(?: in (?<town2>.+))?"], date: ["(?:welcher tag|welches datum|der wievielte) (?:ist|haben wir)(?: heute)?", "welchen tag haben wir(?: heute)?", "was ist (?:heute )?(?:fur ein tag|das datum)(?: heute)?", "welches datum ist heute"],
    until: ["(?:wie ?viele tage|wie lange)(?: sind es| ist es| dauert es)?(?: noch)? bis(?: zu| zum| zur)? (?<day>.+)"], feast: ["(?:wann ist|wann sind|auf welchen tag fallt) (?<day>.+)"],
    coin: ["(?:wirf|werfe) (?:mir )?(?:eine|mal eine) munze", "kopf oder zahl"], die: ["(?:wurfle|wurfel|wirf einen wurfel)(?: mal| fur mich)?", "(?:wirf|wurfle|wurfel|rolle?)(?: mit)? (?<a>\\d+|zwei|drei) wurfeln?"],
    watch: ["(?:starte?|stelle?) (?:die |eine )?stoppuhr"], halt: ["(?:stoppe?|halte?) die stoppuhr(?: an)?"], music: ["(?:mache?|spiele?|starte?)(?: mir)?(?: bitte)?(?: etwas| ein bisschen| die)? musik(?: an| ab)?"], hush: ["(?:mach|stopp|stoppe|schalte?) die musik(?: aus)?", "musik (?:aus|stopp)"],
    news: ["was (?:gibt es neues|ist los|passiert)(?: gerade)? (?:in|auf) der welt", "(?:was sind die |zeig mir die |die )?nachrichten(?: von heute)?"], can: ["was kannst du(?: alles)?(?: tun| machen)?", "wie kannst du mir helfen", "wobei kannst du(?: mir)? helfen"],
    BOOK: "(?:den |dem |meinen |meinem |im |ins )?kalender", book: ["(?:trage?|setze?|schreibe?|mache?|stelle?)(?: mir)? (?<event>.+) in BOOK(?: ein)?", "(?:fuge?) (?<event>.+) (?:zu|zum)(?: meinem)? kalender hinzu", "(?<event>.+) in BOOK eintragen"], day: ["was (?:steht|habe ich|ist)(?<front>.*?) (?:in|im|auf) BOOK(?<when>.*)", "was (?:steht|habe ich)(?<when>.*?)(?: vor)?(?: an)?", "(?:zeige?)(?: mir)? BOOK(?: fur| von)?(?<when>.*)", "welche termine (?:habe ich|gibt es)(?<when>.*)"], next: ["(?:was|wann) ist mein nachster termin"],
    spent: ["ich habe (?<a>N) ?(?<money>CASH) (?:fur|bei|im|beim|in) (?<what>.+) (?:ausgegeben|bezahlt)", "(?<a>N) ?(?<money>CASH) fur (?<what>.+) ausgegeben"], total: ["wie ?viel (?:geld )?habe ich(?: (?<span>diesen monat|diese woche|heute|gestern|dieses jahr))? ausgegeben"],
    often: "(?:jede[nrsm]?|immer am) (?<each>tag|morgen|abend|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonnabend|sonntag)|(?<daily>taglich)|(?<week>werktags|von montag bis freitag|an jedem werktag)", remind: "(?:erinnere?(?: mich)?|mich)", join: "(?:daran,?|dass|an den|an die|an das|ans|an)",
    more: "(?:und|und wie ist es|und in|und fur)",
  },
  it: {
    hello: "(?:ciao|ehi|ok|per favore|per piacere|athena|puoi|potresti|mi puoi)", thanks: "(?:per favore|per piacere|grazie)",
    the: "(?:dell'|della |delle |dello |degli |dei |del |il |lo |la |i |gli |le |l'|un'|una |uno |un |altro |altra )", and: " (?:e|ed) ", own: "(?:spesa|acquisti|supermercato)", todo: "(?:cose da fare|attivita|faccende)",
    LIST: "(?:mia |la mia |la |una |nostra )?lista(?: (?:della |delle |dello |dei |degli |del |di |dell')(?<list>[^,]{2,40}?))?",
    add: ["(?:aggiungi|aggiungimi|metti|mettimi|scrivi|segna|inserisci) (?<items>.+?) (?:alla|nella|sulla|in|a) LIST"],
    show: ["(?:(?:che )?cosa|che) (?:c'e|ho|manca) (?:sulla|nella) LIST", "(?:mostra|mostrami|leggi|leggimi|fammi vedere|dimmi) LIST", "(?:che )?cosa devo comprare"],
    take: ["(?:togli|rimuovi|cancella|elimina|leva) (?<items>.+?) (?:dalla|da) LIST"],
    note: ["(?:ricorda|ricordati|non dimenticare|tieni a mente|segna) che (?<note>.+)"], jot: ["(?:annota|prendi nota|nota|segna|appunta)(?: questo)? ?[:,] ?(?<note>.+)"], notes: ["(?:quali sono|mostra|mostrami|leggi|leggimi) (?:le mie note|i miei appunti)"],
    weather: ["che tempo (?:fa|fara|c'e|ci sara)REST", "com(?:e|'e|e'|e e) il tempoREST", "come sara il tempoREST", "(?:(?:il |le )?meteo|(?:le )?previsioni(?: (?:del tempo|meteo))?)REST"],
    rain: ["(?:piove|piovera|sta piovendo|deve piovere|ci sara pioggia)REST"], snow: ["(?:nevica|nevichera|sta nevicando)REST"], umbrella: ["(?:mi serve|ho bisogno (?:di|dell')|devo (?:prendere|portare)|serve|prendo) ?(?:un |l')?ombrelloREST"],
    warm: ["(?:che|qual e la) temperatura(?: (?:c'e|fa|ci sara|fara))?REST", "quanti gradi (?:ci sono|fa|ci saranno|fara)REST"],
    at: "(?:a|ad|in|per|nel) ", days: [["(?:questo |nel |per il |il )?(?:fine settimana|weekend)", "this weekend"], ["questa settimana|(?:i )?prossimi giorni", "this week"], ["adesso|ora", "now"], ["la prossima settimana|la settimana prossima", "next week"]],
    ask: "(?:quanto (?:fa|fanno|e)|quant'e|calcola)", percent: "(?:il |l')?(?<a>N) ?(?:%|per ?cento) di (?<b>N)", ops: [["piu|\\+", "+"], ["meno|-", "-"], ["per|moltiplicato per|x|\\*|×", "times"], ["diviso(?: per)?|/|÷|:", "/"]], root: "(?:(?:qual e )?la )?radice quadrata di (?<a>N)",
    many: ["quant[ie] (?<to>UNIT) (?:sono|ci sono in|fanno|ha) (?<a>N|un|una) (?<from>UNIT)", "(?<a>N) (?<from>UNIT) in (?<to>UNIT)"], money: ["(?<a>N) (?<from>CASH) in (?<to>CASH)"],
    clock: ["(?:che ore sono|che ora e)(?: adesso| ora)?(?: a (?<town>.+))?"], date: ["che giorno e(?: oggi)?", "(?:qual e|che) (?:la )?data (?:di oggi|e oggi|oggi)", "quanti ne abbiamo(?: oggi)?"],
    until: ["quanti giorni (?:mancano|ci sono|restano) (?:al |alla |all'|fino a |a )(?<day>.+)", "quanto manca (?:al |alla |all'|a )(?<day>.+)"], feast: ["(?:quando e|che giorno cade) (?<day>.+)"],
    coin: ["(?:lancia|tira) una moneta", "testa o croce"], die: ["(?:lancia|tira) (?:un|il) dado", "(?:lancia|tira) (?<a>\\d+|due|tre) dadi"],
    watch: ["(?:avvia|fai partire|inizia|metti) (?:il |un )?cronometro"], halt: ["(?:ferma|stoppa) il cronometro"], music: ["(?:metti|suona|riproduci|fammi sentire)(?: un po' di| della| la)? musica"], hush: ["(?:ferma|spegni|togli) la musica"],
    news: ["(?:cosa|che cosa|che) (?:succede|sta succedendo|c'e di nuovo) nel mondo", "(?:dammi |quali sono )?le notizie(?: di oggi)?"], can: ["(?:che )?cosa (?:sai|puoi) fare", "come (?:mi puoi|puoi) aiutar(?:e|mi)"],
    BOOK: "(?:il |mio |il mio |la mia )?(?:calendario|agenda)", book: ["(?:aggiungi|metti|segna|inserisci|scrivi|crea) (?<event>.+) (?:al|nel|sul|in|a|nella|sulla) BOOK"], day: ["(?:che )?cosa (?:ho|c'e)(?: (?:in|nel|nella|sul) BOOK)?(?<when>.*?)(?: (?:in|nel|nella|sul) BOOK)?", "(?:mostra|mostrami) BOOK(?: di| per)?(?<when>.*)", "che impegni ho(?<when>.*)"], next: ["(?:qual|quando) e il mio prossimo appuntamento"],
    spent: ["ho (?:speso|pagato) (?<a>N) ?(?<money>CASH) (?:per|in|da|al|di|dal) (?<what>.+)"], total: ["quanto ho speso(?: (?<span>questo mese|questa settimana|oggi|ieri|quest'anno))?"],
    often: "(?:ogni|tutti i|tutte le) (?<each>giorno|giorni|mattina|mattine|sera|sere|lunedi|martedi|mercoledi|giovedi|venerdi|sabato|domenica|domeniche)|(?<week>nei giorni feriali|dal lunedi al venerdi)", remind: "(?:ricordami|ricordarmi|avvisami)", join: "(?:di|che|del|della)",
    more: "(?:e|e per|e a|e in)",
  },
  pt: {
    hello: "(?:ola|oi|ei|ok|por favor|athena|(?:voce )?(?:pode|poderia)|quero que(?: voce)?)", thanks: "(?:por favor|obrigad[oa])",
    the: "(?:o|a|os|as|um|uma|uns|umas|mais) ", and: " e ", own: "(?:compras?|mercado|supermercado|feira)", todo: "(?:tarefas|afazeres|coisas (?:a|para) fazer)",
    LIST: "(?:minha |a minha |a |uma |nossa )?lista(?: (?:de |do |da |das |dos )(?<list>[^,]{2,40}?))?",
    add: ["(?:adiciona|adicione|coloca|coloque|poe|ponha|bota|bote|inclui|inclua|acrescenta|acrescente|anota|anote) (?<items>.+?) (?:na|a|em|pra|para a|para|no) LIST"],
    show: ["(?:o que|que) (?:tem|ha|esta|falta|tenho) (?:na|em) LIST", "(?:mostra|mostre|le|leia|me mostra|me mostre)(?:-me)? LIST"],
    take: ["(?:tira|tire|remove|remova|apaga|apague|risca|risque|retira|retire) (?<items>.+?) (?:da|de) LIST"],
    note: ["(?:lembra|lembre|lembre-se|lembra-te|nao (?:esqueca|esquece)|guarda|guarde)(?: de)? que (?<note>.+)"], jot: ["(?:anota|anote|toma nota|nota)(?: isso| ai)? ?[:,] ?(?<note>.+)"], notes: ["(?:quais sao|mostra|mostre|me mostre|le|leia) (?:as )?minhas notas"],
    weather: ["como (?:esta|vai estar|fica|vai ficar|sera|estara) o (?:tempo|clima)REST", "(?:(?:qual )?(?:e )?a )?previsao(?: do tempo)?REST", "(?:que|qual o) tempo (?:vai fazer|faz|fara)REST", "(?:o )?(?:tempo|clima)REST"],
    rain: ["(?:vai chover|chove|esta chovendo|chovera|vai ter chuva)REST"], snow: ["(?:vai nevar|neva|esta nevando)REST"], umbrella: ["(?:preciso|vou precisar|precisarei)(?: de| levar| de levar)? (?:um |o )?guarda-chuvaREST", "(?:levo|devo levar) (?:o |um )?guarda-chuvaREST"],
    warm: ["(?:qual (?:e )?a|que) temperatura(?: (?:faz|vai fazer|esta))?REST", "quantos graus (?:faz|esta|estao|vai fazer|vai estar)REST"],
    at: "(?:em|no|na|para|nos|nas) ", days: [["(?:este |neste |no |o |para o )?(?:fim de semana|fim-de-semana)", "this weekend"], ["(?:esta|nesta|essa) semana|(?:nos )?proximos dias", "this week"], ["agora", "now"], ["(?:na )?(?:semana que vem|proxima semana)", "next week"]],
    ask: "(?:quanto (?:e|sao|da|fica)|calcula|calcule)", percent: "(?<a>N) ?(?:%|por ?cento) de (?<b>N)", ops: [["mais|\\+", "+"], ["menos|-", "-"], ["vezes|multiplicado por|x|\\*|×", "times"], ["dividido por|/|÷", "/"]], root: "(?:(?:qual (?:e )?)?a )?raiz quadrada de (?<a>N)",
    many: ["quant[oa]s (?<to>UNIT) (?:sao|tem em|ha em|tem|equivalem a) (?<a>N|um|uma) (?<from>UNIT)", "(?<a>N) (?<from>UNIT) em (?<to>UNIT)"], money: ["(?<a>N) (?<from>CASH) em (?<to>CASH)"],
    clock: ["que horas sao(?: agora)?(?: em (?<town>.+))?"], date: ["que dia (?:e|estamos)(?: hoje)?", "(?:qual (?:e )?a |que )data(?: (?:de hoje|e hoje|hoje))?", "hoje e que dia"],
    until: ["quantos dias (?:faltam|falta|ha) (?:para|ate)(?: o| a)? (?<day>.+)", "quanto falta (?:para|ate)(?: o| a)? (?<day>.+)"], feast: ["(?:quando (?:e|sera)|que dia cai)(?: o| a)? (?<day>.+)"],
    coin: ["(?:joga|jogue|lanca|lance|tira) uma moeda", "cara ou coroa"], die: ["(?:joga|jogue|lanca|lance|rola|role) (?:um|o) dado", "(?:joga|jogue|lanca|lance|rola|role) (?<a>\\d+|dois|tres) dados"],
    watch: ["(?:inicia|inicie|comeca|comece|liga|ligue) (?:o |um )?cronometro"], halt: ["(?:para|pare) o cronometro"], music: ["(?:toca|toque|coloca|coloque|poe|bota)(?: uma| alguma| um pouco de)? musica"], hush: ["(?:para|pare|desliga|desligue) a musica"],
    news: ["o que (?:esta acontecendo|acontece|ha de novo) no mundo", "(?:quais sao )?as noticias(?: de hoje)?"], can: ["o que (?:voce|tu) (?:pode|sabe|podes|sabes) fazer", "como voce pode me ajudar"],
    BOOK: "(?:o |a |meu |minha |no meu |na minha )?(?:calendario|agenda)", book: ["(?:adiciona|adicione|coloca|coloque|poe|ponha|anota|anote|marca|marque|cria|crie) (?<event>.+) (?:no|na|ao|em|a) BOOK"], day: ["(?:o )?que (?:eu )?(?:tenho|ha|tem)(?: (?:no|na) BOOK)?(?<when>.*?)(?: (?:no|na) BOOK)?", "(?:mostra|mostre)(?:-me)? BOOK(?: de| para)?(?<when>.*)"], next: ["(?:qual|quando) e (?:o )?(?:meu|minha) proxim[oa] (?:compromisso|consulta)"],
    spent: ["(?:eu )?(?:gastei|paguei) (?<a>N) ?(?<money>CASH) (?:em|com|no|na|de|por) (?<what>.+)"], total: ["quanto (?:eu )?(?:gastei|ja gastei)(?: (?<span>este mes|esse mes|esta semana|essa semana|hoje|ontem|este ano))?"],
    often: "(?:cada|tod[oa]s? (?:os |as |o |a )?)(?<each>dias?|manhas?|noites?|segundas?(?:-feiras?)?|tercas?(?:-feiras?)?|quartas?(?:-feiras?)?|quintas?(?:-feiras?)?|sextas?(?:-feiras?)?|sabados?|domingos?)|(?<week>de segunda a sexta|dias uteis)", remind: "(?:me lembr[ae]|lembr[ae]-me|me avis[ae]|lembre)", join: "(?:de|que|do|da)",
    more: "(?:e|e para|e em|e no|e na)",
  },
};
const EACH = words("day=dia|jour|tag|giorno|giorni|dias;morning=manana|matin|morgen|mattina|mattine|manha|manhas;evening=noche|tarde|soir|abend|sera|sere|noite|noites;monday=lunes|lundi|montag|lunedi|segunda;tuesday=martes|mardi|dienstag|martedi|terca;wednesday=miercoles|mercredi|mittwoch|mercoledi|quarta;thursday=jueves|jeudi|donnerstag|giovedi|quinta;friday=viernes|vendredi|freitag|venerdi|sexta;saturday=sabado|samedi|samstag|sonnabend|sabato;sunday=domingo|dimanche|sonntag|domenica|domeniche");
const SPAN = [[/^(?:est[ea]|ce|diese[nrs]?|quest[oa']+|ess[ea]) ?(?:mes|mois|monat|mese)/, "this month"], [/semana|semaine|woche|settimana/, "this week"], [/^(?:hoy|aujourd|heute|oggi|hoje)/, "today"], [/^(?:ayer|hier|gestern|ieri|ontem)/, "yesterday"], [/ano$|annee|jahr|anno/, "this year"]];
const COUNT = words("2=dos|deux|zwei|due|dois;3=tres|trois|drei|tre");

const some = list => [...list].map(word => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).sort((a, b) => b.length - a.length).join("|");
const UNIT = `(?:${some(UNITS.keys())})`, CASH = `(?:${some(MONEY.keys())})`;
/** The patterns of a language, made when it is first needed. */
const made = new Map();
function patterns(code) {
  if (made.has(code)) return made.get(code);
  const L = SAY[code], fill = source => source.replaceAll("LIST", L.LIST).replaceAll("BOOK", L.BOOK).replaceAll("REST", "(?<rest>(?: .{1,80})?)").replaceAll("UNIT", UNIT).replaceAll("CASH", CASH).replace(/(?<![\w\\])N(?![\w\\])/g, N);
  const P = {}; for (const [name, value] of Object.entries(L)) if (Array.isArray(value) && typeof value[0] === "string") P[name] = value.map(source => kept(`^(?:${fill(source)})$`, "du"));
  const op = L.ops.map(([source]) => source).join("|");
  P.percent = [kept(`^(?:${L.ask} )?${fill(L.percent)}$`, "du")]; P.root = [kept(`^(?:${L.ask} )?${fill(L.root)}$`, "du")];
  P.money = P.money.map(shape => kept(shape.source.replace(/^\^/, `^(?:${L.ask} )?`), "du")); P.sum = kept(`^(?:${L.ask} )?(${N}(?: ?(?:${op}) ?${N}){1,6})$`, "u"); P.asked = kept(`^${L.ask} `, "u"); P.op = kept(` ?(${op}) ?(?=\\d)`, "gu");
  P.often = kept(`(?:^|(?<=[\\s,]))(?:${L.often})(?=$|[\\s,.])`, "u"); P.remind = kept(`^${L.remind} `, "u"); P.more = kept(`^${L.more}(?: |,? )(.{2,40})$`, "du");
  P.polite = kept(`^(?:${L.hello}[,!]? )+(?=\\S)`, "u"); P.thanks = kept(`[, ]+${L.thanks}$`, "u");
  made.set(code, P); return P;
}

/** The day and the town of a question: "manana en Madrid" as " tomorrow in Madrid"; null when there is something else in it. */
function dayAndTown(code, own) {
  const L = SAY[code]; let left = own.replace(/^[\s,]+|[\s,]+$/g, ""), when = ""; if (!left) return "";
  const day = text => { const low = fold(text).replace(kept(`^(?:de|del|di|von|pour|para|per|fur|da|do) `, "u"), ""); return L.days.find(([source]) => kept(`^(?:${source})$`, "u").test(low))?.[1] ?? (momentInEnglish(low, code) || ""); };
  const bits = left.split(" ");
  // The longest run of words that is a day, at the front or at the end.
  for (let n = Math.min(7, bits.length); n && !when; n--) for (const at of [0, bits.length - n]) { const found = day(bits.slice(at, at + n).join(" ")); if (found) { when = found; bits.splice(at, n); left = bits.join(" "); break; } }
  const town = left.replace(/^[\s,]+|[\s,]+$/g, ""); if (!town) return when ? ` ${when}` : "";
  const place = kept(`^${L.at}(\\p{L}[\\p{L}' .-]{1,40})$`, "u").exec(fold(town)) ?? (/^\p{Lu}/u.test(town) ? [town, fold(town)] : null); if (!place || /\d/.test(town)) return null;
  const named = town.slice(-place[1].length);
  return `${when ? ` ${when}` : ""} in ${TOWNS.get(fold(named)) ?? named.replace(/^./, c => c.toUpperCase())}`;
}
/** "El 4 de julio", "Navidad": a day to count to, in English. */
function dayNamed(code, text) {
  const low = fold(text).replace(/^(?:el |la |le |l'|il |lo |o |a |den |dem |der |die |das )/, ""), feast = FEASTS.get(low) ?? FEASTS.get(fold(text)); if (feast) return feast;
  const when = momentInEnglish(text, code) || momentInEnglish(low, code); return when && !/^at |^in /.test(when) ? when.replace(/^on /, "") : "";
}
const things = (code, own) => {
  const L = SAY[code], low = fold(own), cuts = [...low.matchAll(kept(`,?${L.and}(?=\\S)|, ?`, "gu"))];
  let from = 0; const out = []; for (const hit of [...cuts, { index: own.length, 0: "" }]) { out.push(own.slice(from, hit.index)); from = hit.index + hit[0].length; }
  return out.map(each => { let one = each.trim(); for (let i = 0; i < 2; i++) one = one.replace(new RegExp(`^${L.the}(?=\\S{2})`, "i"), ""); return one; }).filter(Boolean);
};
const joined = list => list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")} and ${list.at(-1)}`;
function listName(code, g) {
  const L = SAY[code], own = (g.list ?? g.list2 ?? g.list3 ?? "").trim(), low = fold(own).replace(/-$/, "");
  if (!own || /^(?:die|der|den|dem|das|meine[rnms]?|unsere[rnms]?|diese[rnms]?|eine[rnms]?)$/.test(low)) return "";   // "auf die Liste": the one they were at
  return kept(`^${L.own}$`, "u").test(low) ? "my shopping list" : g.list3 || kept(`^${L.todo}$`, "u").test(low) ? "my to-do list" : `my ${own.replace(/-$/, "").replace(/^./, c => c.toUpperCase())} list`;
}
const unit = text => UNITS.get(text), one = text => /^\d/.test(text) ? numberHere(text) : "1";

/** "Dass mein Schlüssel unter dem Topf liegt" is kept as "mein Schlüssel liegt unter dem Topf". What is not sure stays as it was said. */
const SAYER = /^(ich|du|er|sie|es|wir|ihr|(?:mein|dein|sein|ihr|unser|euer|eure|ein|der|die|das|meine|deine|seine|ihre|unsere|eine) (?:\p{Ll}+[ersn] )?\p{Lu}[\p{L}-]+|\p{Lu}[\p{L}-]+(?! \p{Lu})) ((?!(?:und|oder|der|des|von|vom|meine[rs]|deine[rs]|seine[rs]|ihre[rs]|unsere[rs]) )[^,;:]+) (\p{Ll}+)$/u;
const SPLITS = /^(?:ab|an|auf|aus|bei|ein|fest|fort|her|hin|los|mit|nach|statt|teil|vor|weg|zu|zurück|weiter)\p{L}{3,}$/u;
export function plainOrder(text) {
  const hit = SAYER.exec(text.replace(/^(?:der|die|das|mein|ein|dein|unser)e? /i, all => all.toLowerCase())); if (!hit) return text;
  const [, who, rest, verb] = hit; return SPLITS.test(verb) || !/(?:t|en|st|ß|e|mag|will|war|kann|muss|darf|soll|weiß|bin|sind|hat)$/.test(verb) ? text : `${who} ${verb} ${rest}`;
}

// "Zeig mir den Kalender", with no day, is for the page itself.
const SHOW_IT = /^(?:zeig|montre|affiche|muestra|ensena|mostra|mostre|apri|fammi vedere)/;
/** What is built from what was heard. `g` holds the groups in the owner's letters, `f` the same folded. */
const BUILD = {
  spent: (g, f) => `I spent ${numberHere(g.a)} ${MONEY.get(f.money)} on ${g.what}`, total: (g, f) => `how much have I spent ${f.span ? SPAN.find(([shape]) => shape.test(f.span))?.[1] ?? "this month" : "this month"}`,
  book: (g, f, code) => { const { when, thing } = timeAndThing(code === "pt" ? g.event.replace(/(?<!\b(?:na|-) ?)\b(segunda|ter[cç]a|quarta|quinta|sexta)(-feira)?(?= [aà]s? \d)/i, "na $1$2") : g.event, code), what = things(code, thing)[0] ? thing.replace(new RegExp(`^${SAY[code].the}(?=\\S{2})`, "i"), "") : ""; return when && what ? `add ${what} to my calendar ${when}` : ""; },
  next: () => "what's my next appointment",
  add: (g, f, code) => { const list = things(code, g.items); return list.length ? `add ${joined(list)} to ${listName(code, g) || "the list"}` : ""; },
  take: (g, f, code) => { const list = things(code, g.items); return list.length ? `take ${joined(list)} off ${listName(code, g) || "the list"}` : ""; },
  show: (g, f, code) => `what's on ${listName(code, g) || "the list"}`,
  note: (g, f, code) => `remember that ${code === "de" ? plainOrder(g.note) : g.note}`, jot: g => `take a note: ${g.note}`, notes: () => "what are my notes",
  rain: (g, f, code) => sky("will it rain", g, code), snow: (g, f, code) => sky("will it snow", g, code), umbrella: (g, f, code) => sky("do I need an umbrella", g, code), warm: (g, f, code) => sky("what's the temperature", g, code), weather: (g, f, code) => sky("what's the weather", g, code),
  percent: g => `what is ${numberHere(g.a)}% of ${numberHere(g.b)}`, root: g => `what is the square root of ${numberHere(g.a)}`,
  money: (g, f) => `how much is ${numberHere(g.a)} ${MONEY.get(f.from)} in ${MONEY.get(f.to)}`, many: (g, f) => f.to === f.from ? "" : `how many ${unit(f.to)} are in ${one(f.a)} ${unit(f.from)}`,
  clock: (g, f) => { const town = g.town ?? g.town2; return town ? `what time is it in ${TOWNS.get(fold(town)) ?? town}` : "what time is it"; }, date: () => "what day is it today",
  until: (g, f, code) => { const day = dayNamed(code, g.day); return day && `how many days until ${day}`; }, feast: (g, f) => { const day = FEASTS.get(f.day) ?? FEASTS.get(f.day.replace(/^(?:la |le |el |il |o |a )/, "")); return day ? `when is ${day}` : ""; },
  coin: () => "flip a coin", die: (g, f) => f.a ? `roll ${COUNT.get(f.a) ?? f.a} dice` : "roll a dice", watch: () => "start the stopwatch", halt: () => "stop the stopwatch", music: () => "play music", hush: () => "stop the music",
  news: () => "what's happening in the world", can: () => "what can you do",
  day: (g, f, code) => { const when = [g.front, g.when].filter(Boolean).join(" ").trim(), at = when ? dayAndTown(code, when) : ""; return at === null || / in /.test(at ?? "") ? "" : !when && !new RegExp("kalender|calend|agenda|termine|impegni").test(f[0]) || !when && SHOW_IT.test(f[0]) ? "" : `what's on my calendar${at || " today"}`; },
};
const sky = (ask, g, code) => { const at = dayAndTown(code, [g.front, g.rest].filter(Boolean).join(" ")); return at === null ? "" : `${ask}${at}`; };
// The calendar before the lists and the notes: "pon dentista el viernes en el calendario".
const ORDER = ["spent", "total", "book", "next", "add", "take", "show", "note", "jot", "notes", "umbrella", "rain", "snow", "warm", "weather", "percent", "root", "money", "many", "clock", "date", "until", "feast", "coin", "die", "watch", "halt", "music", "hush", "news", "can", "day"];

/** "Jeden Montag um 9 den Müll": a reminder that comes back, in English, or "". */
function everyTime(code, own, P) {
  const low = fold(own), asked = P.remind.exec(low), hit = asked && P.often.exec(low); if (!hit) return "";
  const g = hit.groups, each = g.week ? "weekday" : g.daily ? "day" : EACH.get(g.each) ?? EACH.get(g.each.replace(/(?:-feiras?|s)$/, "").replace(/s$/, "")); if (!each) return "";
  let left = `${own.slice(asked[0].length, hit.index)} ${own.slice(hit.index + hit[0].length)}`.replace(/\s+/g, " ").trim();
  // "An jeden Montag um 9": the clock is read by the reminders' own rules.
  const { when, thing } = timeAndThing(left, code); if (when && !when.startsWith("at ")) return "";
  let what = thing.replace(/^mich /i, ""); for (let i = 0; i < 2; i++) { const join = kept(`^${SAY[code].join}(?:(?<=')| )(?=\\S)`, "u").exec(fold(what)); if (join) what = what.slice(join[0].length); }
  what = what.replace(/ (?:zu )?erinnern$/i, "").trim();
  return what ? `remind me every ${each}${when ? ` ${when}` : ""} to ${what}` : "";
}

/** The words of an ask without "hola", "bitte" and the marks around it. */
function bare(text, P, code) {
  let own = flat(text).replace(/^[¿¡\s]+/, "").replace(/[?!.…\s]+$/, ""); if (own.length > 300 || fold(own).length !== own.length) return "";
  // "Pouvez-vous", then "s'il vous plaît, ajoutez": what is polite stands before the ask, and in its verb.
  own = familiar(own, code); own = familiar(own.slice(P.polite.exec(fold(own))?.[0].length ?? 0), code); const end = P.thanks.exec(fold(own)); if (end?.index > 0) own = own.slice(0, end.index);
  return own;
}

/** The ask in English for the tools that do it, with the owner's own words in it, or "". */
export function inEnglish(text, code) {
  const P = SAY[code] && patterns(code), own = P ? bare(text, P, code) : ""; if (!own) return "";
  const low = fold(own), often = everyTime(code, own, P); if (often) return often;
  for (const name of ORDER) for (const shape of P[name] ?? []) {
    const hit = shape.exec(low); if (!hit) continue;
    const g = {}, f = { 0: hit[0] }; for (const [key, place] of Object.entries(hit.indices.groups ?? {})) { g[key] = place ? own.slice(...place) : undefined; f[key] = place ? low.slice(...place) : undefined; }
    const english = BUILD[name](g, f, code); if (english) return english;
  }
  const sum = P.sum.exec(low);
  if (sum && (P.asked.test(low) || /[+*×÷/]|\D{3,}/.test(sum[1]) || /\d ?- ?\d/.test(sum[1]))) { const L = SAY[code]; return `what is ${sum[1].replace(P.op, (_, op) => ` ${L.ops.find(([source]) => kept(`^(?:${source})$`, "u").test(op))[1]} `).split(" ").map(bit => /^\d/.test(bit) ? numberHere(bit) : bit).join(" ")}`; }
  return "";
}

// Right after one of her answers. UNDO takes it back, GONE ends what she just set, DROP takes a thing off the
// list, LATER gives it another time, TOO is a word at the end that adds nothing.
const NEXT = {
  es: { undo: "deshaz(?:lo|er)?(?: eso)?|deshacer|anula(?:lo| eso)|no,? dejalo como estaba", gone: "(?:cancela|borra|elimina|quita|anula)(?:l[oa]|(?: (?:el|la|ese|esa|mi))? (?:recordatorio|rutina|cita|evento|temporizador|alarma))", drop: "(?:quita|borra|elimina|saca|tacha) (.+)", later: "(?:mejor|cambial[oa]|muevel[oa]|ponl[oa]|que sea|no,)(?: para)? (.+)", too: "tambien|otra vez|de nuevo|de la lista" },
  fr: { undo: "annule(?:r|z)?(?: (?:ca|cela))?|defais(?: (?:ca|cela))?", gone: "(?:annule|supprime|efface|enleve|arrete)(?:z)?(?:-l[ea]| (?:le|la|ce|cette|mon|ma) (?:rappel|routine|rendez-vous|rdv|evenement|minuteur|alarme))", drop: "(?:enleve|retire|supprime|raye|efface|ote) (.+)", later: "(?:plutot|mets(?:-l[ea])?|deplace(?:-l[ea])?|change(?:-l[ea])?|non,)(?: pour)? (.+)", too: "aussi|de la liste|a nouveau" },
  de: { undo: "ruckgangig|(?:mach|mache) (?:das|es) (?:wieder )?ruckgangig|nimm (?:das|es) zuruck", gone: "(?:streiche?|losche?|beende|storniere|entferne) (?:(?:die|den|das|diese[nsr]?|meine?n?) (?:erinnerung|routine|termin|timer|wecker|eintrag)|ihn|sie|es|das)(?: wieder)?|(?:sag|sage) (?:den termin|ihn|es) (?:wieder )?ab", drop: "(?:streiche?|nimm|losche?|entferne) (.+)", later: "(?:lieber|doch lieber|nein,?|(?:verschiebe?|leg|lege|mach|mache|setz) (?:ihn|sie|es|das|den termin|die erinnerung)(?: lieber)?)(?: auf)? (.+)", too: "auch|noch|wieder|dazu|bitte|runter|weg|raus|von der liste" },
  it: { undo: "annulla(?: (?:questo|tutto))?|disfa(?:re)?", gone: "(?:annulla|cancella|elimina|togli|ferma)(?:l[oa]| (?:il |la |lo |l'|quel |quella )(?:promemoria|routine|appuntamento|evento|timer|sveglia))", drop: "(?:togli|rimuovi|cancella|elimina|leva) (.+)", later: "(?:meglio|spostal[oa]|cambial[oa]|mettil[oa]|facciamo|no,) (.+)", too: "anche|di nuovo|dalla lista" },
  pt: { undo: "desfa(?:z|ca|zer)(?: isso)?", gone: "(?:cancel[ae]|apagu?[ae]|remov[ae]|tir[ae]|exclu[ai])(?:-[oa]|(?: (?:o|a|esse|essa|meu|minha))? (?:lembrete|rotina|compromisso|evento|consulta|temporizador|alarme))", drop: "(?:tir[ae]|remov[ae]|apagu?[ae]|risc[ae]|risque|retir[ae]) (.+)", later: "(?:melhor|mud[ae](?:-[oa])?|pass[ae](?:-[oa])?|coloqu?[ae](?:-[oa])?|nao,)(?: para)? (.+)", too: "tambem|de novo|da lista" },
};
/**
 * "¿Y mañana?", "und Zucker", "annule", right after one of her answers, as the English the tools go on with, or "".
 * @param {string} [source] the tool her last answer came from; "todo" is the to-do list.
 * @param {boolean} [weather] whether the last questions were about the weather.
 */
export function goesOn(text, code, source = "", weather = false) {
  const L = NEXT[code], P = L && patterns(code); let own = P ? bare(text, P, code) : ""; if (!own || own.length > 90) return "";
  // "Und was steht auf der Liste?" is a whole ask behind its "and".
  const behind = P.more.exec(fold(own)) && inEnglish(own.slice(own.indexOf(" ") + 1), code); if (behind) return behind; if (!source && !weather) return "";
  const exactly = shape => kept(`^(?:${shape})$`, "du").exec(fold(own)), dated = source === "reminder" || source === "routine" || source === "calendar";
  if (exactly(L.undo)) return "undo";
  if (dated && exactly(L.gone)) return source === "routine" ? "cancel the routine" : "cancel it";
  for (let end; (end = kept(` (?:${L.too})$`, "u").exec(fold(own)));) own = own.slice(0, end.index);
  const more = P.more.exec(fold(own)), rest = more ? own.slice(...more.indices[1]) : "", tail = more ? own.slice(own.indexOf(" ") + 1) : "";
  if (source === "todo") {
    const off = more ? null : exactly(L.drop), chore = /\?\s*$/.test(text) ? "" : more ? tail : off ? own.slice(...off.indices[1]) : "";
    return !chore ? "" : more ? `add ${chore} to my to-do list` : `take ${chore} off my to-do list`;
  }
  if (source === "list") {
    // "Und warum?" asks her something, it is not a thing to buy.
    if (/\?\s*$/.test(text)) return "";
    const off = more ? null : exactly(L.drop), list = things(code, more ? tail : off ? own.slice(...off.indices[1]) : "");
    return list.length ? more ? `and ${joined(list)}` : `take ${joined(list)} off the list` : "";
  }
  if (more) {
    const at = dayAndTown(code, rest) ?? dayAndTown(code, tail); if (at) return `and${at}`;
    const figure = new RegExp(`^(?:(?:el|le|il|o|die) |l')?(${N}) ?(%|\\p{L}+(?: \\p{L}+)?)?$`, "u").exec(tail); if (!figure || source !== "exact") return "";
    const unit = figure[2] && (/^(?:%|prozent|p[eo]u?r ?c[ei]e?nto?s?)$/.test(fold(figure[2])) ? "%" : UNITS.get(fold(figure[2])) ?? MONEY.get(fold(figure[2])));
    return figure[2] && !unit ? "" : `and ${numberHere(figure[1])}${unit === "%" ? "%" : unit ? ` ${unit}` : ""}`;
  }
  const to = dated && exactly(L.later), hour = to ? own.slice(...to.indices[1]) : "", moment = to ? momentInEnglish(hour, code) || clockAlone(hour, code) : "";
  return moment ? `make it ${moment.replace(/^at /, "")}` : "";
}
