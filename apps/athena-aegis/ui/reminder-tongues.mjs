/**
 * REMIND-TONGUES-1: "recuérdame mañana a las 9 llamar al banco". Reminders,
 * timers and alarms asked for in Spanish, French, German, Italian and
 * Portuguese, read by fixed local rules.
 *
 * Only the TIME is turned into English, for the one place that reads times
 * (reminder-times.mjs). The thing itself stays letter for letter as the owner
 * wrote it. What these rules can't read is null and goes to her model, which
 * can set nothing and is held to saying so (true-done-words.mjs). A sentence
 * about every day or every week is left alone too: set once, it would be wrong.
 *
 * Patterns are matched against small letters without accents ("manana"), since
 * many people type them that way. That copy has the length of the original, so
 * a place found in it is the same place in the owner's words.
 */
import { familiar } from "./polite-asks.mjs";
import { kept } from "./kept-pattern.mjs";
import { parseReminderCommand } from "./athena-reminders.mjs";
import { WEEKDAYS } from "./reminder-times.mjs";

const flat = text => String(text ?? "").normalize("NFC").replace(/[’´`]/g, "'").replace(/\s+/g, " ").trim();
/** One letter for each letter: "Mañana, größer" as "manana, groser". */
export const fold = text => [...text].map(letter => {
  const bare = letter === "ß" ? "s" : letter.normalize("NFD")[0].toLowerCase();
  return bare.length === letter.length ? bare : letter;
}).join("");

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const named = (words, values) => new Map(words.split(" ").map((word, i) => [word, values[i]]));
const counted = (first, tens) => new Map([...first.split(" ").map((word, i) => [word.replace(/_/g, " "), i + 1]), ...tens.map(([word, n]) => [word, n])]);
const any = list => [...list].sort((a, b) => b.length - a.length).join("|");

/**
 * What each language needs. In `clock`, H is an hour, N a number of minutes and
 * M two digits. `parts` are the words after a clock, `days` whole phrases, and
 * `of` the small words that tie a day to a thing: "the meeting OF tomorrow".
 */
const TONGUES = {
  es: {
    numbers: counted("un dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciseis diecisiete dieciocho diecinueve veinte", [["una", 1], ["veinticinco", 25], ["treinta", 30], ["cuarenta y cinco", 45], ["cuarenta", 40], ["cincuenta", 50], ["media", .5]]),
    units: [["segundos?|segs?", "seconds"], ["minutos?|mins?", "minutes"], ["horas?|hs?", "hours"], ["dias?", "days"], ["semanas?", "weeks"]], half: " y media", and: "(?: y |, | )",
    span: "(?:en|dentro de|de aqui a) (?:unos |unas |mas o menos )?",
    clock: ["(?:a|sobre|hacia) (?:las?|eso de las?) (?<h>H)(?:(?::|\\.|h)(?<m>M)h?| y (?<half>media)| y (?<quarter>cuarto)| y (?<n>N)| menos (?<toq>cuarto)| menos (?<to>N))?(?: ?h(?:oras?|s)?\\b| en punto)?"],
    noon: "a(?:l)? medio ?dia", midnight: "a (?:la )?medianoche",
    parts: [["(?:de|por) la (?:manana|madrugada)|a\\.? ?m\\b\\.?", "am"], ["(?:de|por) la (?:tarde)|p\\.? ?m\\b\\.?", "pm"], ["(?:de|por) la noche", "night"]],
    days: [["pasado manana (?:por|en|a) la manana", "the day after tomorrow morning"], ["pasado manana (?:por|en|a) la tarde", "the day after tomorrow afternoon"], ["pasado manana (?:por|en|a) la noche", "the day after tomorrow night"], ["pasado manana", "the day after tomorrow"], ["hoy", "today"], ["esta noche", "tonight"], ["manana(?: por| en| a)? la manana|manana (?:temprano|a primera hora)", "tomorrow morning"], ["manana(?: por| en| a)? la tarde", "tomorrow afternoon"], ["manana(?: por| en| a)? la noche", "tomorrow night"], ["manana", "tomorrow"], ["esta manana", "this morning"], ["esta tarde", "this afternoon"], ["(?:por|en) la manana", "in the morning"], ["(?:por|en) la tarde", "in the afternoon"], ["(?:por|en) la noche", "in the night"], ["(?:este|el) fin de semana", "this weekend"]],
    weekdays: named("domingo lunes martes miercoles jueves viernes sabado", WEEKDAYS), weekday: "(?:(?<next>el proximo|proximo) |el |este )(?<day>D)(?<next2> (?:que viene|proximo))?(?: (?:por|en|a) la (?<part>manana|tarde|noche))?", part: { manana: "morning", tarde: "afternoon", noche: "night" },
    months: named("enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre setiembre", [...MONTH_NAMES, "September"]), date: "(?:el (?:D )?)?(?<d>\\d{1,2}) de (?<month>MM)(?: del? (?<y>20\\d\\d))?|el (?:dia )?(?<alone>\\d{1,2})(?=$|,| a las? )",
    later: "(?:la|el) (?:semana|mes|ano|finde) (?:que viene|proxim[oa])|(?:la|el) proxim[oa] (?:semana|mes|ano)", repeats: "cada|todos los|todas las|diariamente|a diario|semanalmente|mensualmente|entre semana|los (?:lunes|martes|miercoles|jueves|viernes|sabados|domingos)",
    please: "(?:hola|oye|ey|ok|vale|por favor|porfa|athena|puedes|podrias|quiero que|necesito que|me)",
    remind: "recuerda(?:me|lo|melo)|recordar(?:me|melo)|recordame|recuerdeme|recuerdes|recordarias|acuerdame|avisa(?:me)|avisar(?:me)|avises|no (?:me )?dejes? que (?:me |se me )?olvide|no me dejes olvidar",
    noun: "(?:(?:pon|ponme|pone|poneme|haz|hazme|crea|creame|anade|agrega|programa|configura|necesito|quiero) )?(?:un (?:nuevo )?)?recordatorio", join: "de que|que|de|para|:", order: "\\p{L}+(?:ar|er|ir)(?:l[aeo]s?|me|te|se|nos)?",
    asks: "^(?:qué|quién|quien|cómo|como|cuándo|cuando|dónde|donde|cuál|cual|cuánto|cuanto|por qué|por que|si)(?![\\p{L}])",
    start: "(?:(?:pon|ponme|pone|poneme|poner|inicia|iniciar|crea|creame|activa|empieza|programa|configura|arranca|necesito|quiero) )?(?:(?:un|el|una|la) )?", timer: "temporizador|cuenta atras|cuenta regresiva|timer", alarm: "alarma|despertador", wake: "despierta(?:me)|despertar(?:me)|despiertame|despiertes", tie: "de|para|por|a|en|con", named: "para (?:el |la |los |las )?",
    stop: "cancela|cancelar|anula|elimina|borra|quita|para|deten|apaga|desactiva", all: "tod[oa]s (?:los|las|mis) ", mine: "(?:el|la|los|las|mi|mis|ese|esa)", reminder: "recordatorio", about: "(?:de(?:l)?|para|sobre) (?:que |el |la |los |las |mi )?",
    which: "(?:que|cuales son|cuales|muestra(?:me)?|ensena(?:me)?|dime|lista|ver|hay|tengo) ?(?:mis |los |las |algun |alguna |el |la )?(?:KS?)(?: (?:tengo|hay|pendientes?|puestas?|puestos?|activ[oa]s?|programad[oa]s?|en marcha))*|mis KS?",
    left: "cuanto(?: tiempo)?(?: le| me)? (?:queda|falta)(?: (?:al?|en el|del?|para(?: que (?:suene|termine|acabe))?|en) ?(?:el |la |mi )?K)", when: "(?:a que hora|cuando)(?: es| esta| suena| sonara| tengo)?(?: puest[oa])? (?:el |la |mi )K(?: puesta)?",
    undo: "(?:cancela|borra|quita|anula|elimina)(?:lo|la|melo)|(?:cancela|borra|quita|anula|elimina) eso|deshacer|deshaz(?:lo)?", drop: "olvida(?:lo)?|dejalo|da igual|nada|no importa|no(?: gracias)?|cancela(?:r|lo)?", is: "es|son|empieza|comienza|sale|abre|cierra|termina|llega",
  },
  fr: {
    numbers: counted("un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize dix-sept dix-huit dix-neuf vingt", [["une", 1], ["vingt-cinq", 25], ["trente", 30], ["quarante-cinq", 45], ["quarante", 40], ["cinquante", 50], ["une demi", .5], ["une demie", .5]]),
    units: [["secondes?|secs?", "seconds"], ["minutes?|mins?|mn", "minutes"], ["heures?|h", "hours"], ["jours?", "days"], ["semaines?", "weeks"]], half: " et demie?", and: "(?: et |, | )",
    span: "(?:dans|d'ici) (?:environ )?",
    clock: ["(?:a|vers) (?<h>H)(?: ?h(?:eures?)?\\b ?(?:(?<m>M)|et (?<half>demie?)|et (?<quarter>quart)|moins le (?<toq>quart)|moins (?<to>N)|(?<n>N)(?! ?h))?| ?h(?<m2>M)|:(?<m3>M))(?: pile)?"],
    noon: "a midi", midnight: "a minuit",
    parts: [["du matin", "am"], ["de l'apres[- ]midi", "pm"], ["du soir", "pm"]],
    days: [["apres[- ]demain", "the day after tomorrow"], ["aujourd'hui", "today"], ["ce soir|cette nuit", "tonight"], ["demain(?: au)? matin", "tomorrow morning"], ["demain(?: dans l')? ?apres[- ]midi", "tomorrow afternoon"], ["demain(?: au)? soir", "tomorrow evening"], ["demain", "tomorrow"], ["ce matin", "this morning"], ["cet(?:te)? apres[- ]midi", "this afternoon"], ["ce week[- ]?end", "this weekend"]],
    weekdays: named("dimanche lundi mardi mercredi jeudi vendredi samedi", WEEKDAYS), weekday: "(?:ce )?(?<day>D)(?<next2> prochain)?(?: (?<part>matin|apres[- ]midi|soir))?", part: { matin: "morning", "apres-midi": "afternoon", "apres midi": "afternoon", soir: "evening" },
    months: named("janvier fevrier mars avril mai juin juillet aout septembre octobre novembre decembre", MONTH_NAMES), date: "(?:le )?(?:D )?(?:le )?(?<d>\\d{1,2})(?:er)? (?<month>MM)(?: (?<y>20\\d\\d))?|le (?<alone>\\d{1,2})(?=$|,| a \\d)",
    later: "(?:la semaine|le mois|l'annee) prochaine?|le week[- ]?end prochain", repeats: "chaque|tous les|toutes les|quotidiennement|hebdomadaire|mensuel(?:lement)?|en semaine|le (?:lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)",
    please: "(?:bonjour|salut|dis|ok|s'il (?:te|vous) plait|stp|svp|athena|(?:est-ce que )?(?:tu peux|vous pouvez|tu pourrais|vous pourriez)|peux-tu|pouvez-vous|pourrais-tu|pourriez-vous|je veux que tu|je voudrais que tu)",
    remind: "rappelle[sz]?[- ](?:le[- ])?moi|rappele[sz]?[- ]moi|rapelle[- ]moi|me rappell?er?s?|previens[- ]moi|prevenez[- ]moi|me prevenir|avertis[- ]moi|ne me laisse pas oublier|fais[- ]moi penser", noun: "(?:(?:mets|mets-moi|cree|cree-moi|creer|ajoute|ajoute-moi|programme|fais|fais-moi|il me faut|je veux|j'ai besoin d') ?)?(?:un (?:nouveau )?)?rappel", join: "de|d'|que|qu'|a|pour|:", order: "(?!)", join0: "de |d'|que |qu'|a ",
    asks: "^(?:comment|pourquoi|qui|où|quand|quel|quelle|quels|quelles|combien|ce que|ce qui|si)(?![\\p{L}])",
    start: "(?:(?:mets|mets-moi|mettre|lance|lancer|demarre|regle|programme|cree|active|fais|je veux|il me faut) )?(?:(?:un|une|le|la|l'|mon) ?)?", timer: "minuteur|minuterie|timer|compte a rebours", alarm: "alarme|reveil", wake: "reveille[sz]?[- ]moi|me reveiller", tie: "de|d'|pour|sur|a", named: "pour (?:le |la |les |l')?",
    stop: "annule|annuler|supprime|efface|enleve|arrete|arreter|coupe|desactive", all: "tou(?:s|tes) (?:les|mes) ", mine: "(?:le|la|les|l'|mon|ma|mes|ce|cet|cette)", reminder: "rappel", about: "(?:de|du|des|pour|sur|d') ?(?:le |la |les |l'|mon |ma )?",
    which: "(?:quels? sont|quelles? sont|quels?|quelles?|montre(?:-moi)?|liste|affiche|ai-je|j'ai|est-ce que j'ai|y a-t-il) ?(?:mes |les |un |une |des )?KS?(?: (?:ai-je|j'ai|est-ce que j'ai|en cours|prevus?|actifs?|actives?|y a-t-il))*|mes KS?",
    left: "(?:combien de temps|il) (?:reste|il reste|reste-t-il|est-ce qu'il reste)(?: combien de temps)?(?: (?:sur|au|avant|pour|a|dans) ?(?:le |la |l'|mon |ma )?K)", when: "(?:a quelle heure|quand)(?: est| sonne)? (?:le |la |l'|mon |ma ) ?K",
    undo: "annule[sz]?(?:[- ](?:le|la|ca|cela))?|supprime[sz]?[- ](?:le|la|ca)|efface[sz]?[- ](?:le|la|ca)", drop: "laisse(?: tomber)?|oublie(?: ca)?|rien|non(?: merci)?|annule(?:r)?|tant pis|peu importe", is: "est|sont|commence|part|ouvre|ferme|finit|arrive",
  },
  de: {
    numbers: counted("ein zwei drei vier funf sechs sieben acht neun zehn elf zwolf dreizehn vierzehn funfzehn sechzehn siebzehn achtzehn neunzehn zwanzig", [["eins", 1], ["eine", 1], ["einer", 1], ["einem", 1], ["funfundzwanzig", 25], ["dreisig", 30], ["funfundvierzig", 45], ["vierzig", 40], ["funfzig", 50], ["anderthalb", 1.5], ["eineinhalb", 1.5], ["einer halben", .5], ["eine halbe", .5]]),
    units: [["sekunden?|sek", "seconds"], ["minuten?|min", "minutes"], ["stunden?|std", "hours"], ["tag(?:en?)?", "days"], ["wochen?", "weeks"]], half: "(?!)", and: "(?: und |, | )",
    span: "in (?:etwa |ungefahr |circa |ca\\.? )?",
    clock: ["(?:um|gegen|ab) (?:(?<halfto>halb) (?<h>H)|(?<q>viertel) (?<qw>vor|nach) (?<h2>H)|(?<n>N)(?: minuten)? (?<nw>vor|nach) (?<h3>H)|(?<h4>H)(?:[:.](?<m>M))?(?: uhr(?: (?<m2>M|N)\\b)?)?)(?: uhr)?", "(?<h5>\\d{1,2})(?:[:.](?<m5>M))? uhr(?: (?<m6>M)\\b)?"],
    noon: "um zwolf uhr mittags|mittags|heute mittag(?= )", midnight: "um mitternacht",
    parts: [["(?:heute |in der )?(?:morgens|fruh|vormittags|am morgen|am vormittag)", "am"], ["nachmittags|am nachmittag|mittags", "pm"], ["abends|am abend", "pm"], ["nachts|in der nacht", "night"]],
    days: [["ubermorgen (?:fruh|vormittag)", "the day after tomorrow morning"], ["ubermorgen nachmittag", "the day after tomorrow afternoon"], ["ubermorgen abend", "the day after tomorrow evening"], ["ubermorgen", "the day after tomorrow"], ["heute (?:abend|nacht)", "tonight"], ["heute (?:nachmittag|mittag)", "this afternoon"], ["heute (?:morgen|fruh|vormittag)", "this morning"], ["heute", "today"], ["morgen (?:fruh|vormittag)", "tomorrow morning"], ["morgen (?:nachmittag|mittag)", "tomorrow afternoon"], ["morgen abend", "tomorrow evening"], ["morgen nacht", "tomorrow night"], ["morgen", "tomorrow"], ["am morgen|am vormittag", "in the morning"], ["am nachmittag", "in the afternoon"], ["am abend", "in the evening"], ["(?:am|dieses) wochenende", "this weekend"]],
    weekdays: named("sonntag montag dienstag mittwoch donnerstag freitag samstag sonnabend", [...WEEKDAYS, "saturday"]), weekday: "(?:(?<next>(?:am )?nachste[nr]?) |am (?:kommenden )?|diesen |kommenden )?(?<day>D)(?: ?(?<part>morgen|vormittag|nachmittag|abend|fruh))?", part: { morgen: "morning", vormittag: "morning", fruh: "morning", nachmittag: "afternoon", abend: "evening" },
    months: named("januar februar marz april mai juni juli august september oktober november dezember janner", [...MONTH_NAMES, "January"]), date: "(?:am )?(?:D,? )?(?:den |dem )?(?<d>\\d{1,2})\\. ?(?<month>MM)(?: (?<y>20\\d\\d))?|am (?<alone>\\d{1,2})\\.(?=$|,| um )",
    later: "(?:in der )?nachste[nrs]? (?:woche|monat|jahr|wochenende)|kommende[nrs]? (?:woche|monat|wochenende)", repeats: "jede[nrsm]?|taglich|wochentlich|monatlich|werktags|alle|immer|(?:montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)s|unter der woche",
    please: "(?:hallo|hey|hi|ok|bitte|athena|(?:kannst|konntest|wurdest) du|ich (?:mochte|will),? dass du)",
    remind: "erinner[en]?(?: sie)? mich|mich|benachrichtige mich|sag mir bescheid|gib mir bescheid|lass mich nicht vergessen", noun: "(?:(?:erstell|erstelle|setz|setze|stell|stelle|mach|mache|leg|lege|richte|ich brauche)(?: mir)? )?(?:eine (?:neue )?)?erinnerung", join: "daran|dass|ans|an|zum|zur|zu|fur|:", order: "(?:.*\\S )?(?:zu \\p{L}+en|\\p{L}+(?:ein|aus|an|ab|auf|mit|zuruck|weg|hin|vor|nach|um|los)zu\\p{L}+n)", join0: "daran|dass |an |ans ",
    asks: "^(?:wer|was|wie|warum|wo|wann|welche[rsnm]?|wieso|wohin|ob|wie viel)(?![\\p{L}])",
    start: "(?:(?:stell|stelle|starte|start|setz|setze|mach|mache|aktiviere|ich brauche)(?: mir)?(?: bitte)? )?(?:(?:einen|ein|den|die|eine|meinen) )?", timer: "timer|kurzzeitwecker|kuchentimer|countdown|eieruhr", alarm: "wecker|alarm|weckruf", wake: "weck(?:e|en sie)? mich|mich", tie: "auf|fur|von|uber|um|mit", named: "fur (?:die |den |das )?",
    stop: "stopp|stoppe|stop|beende|losche|losch|entferne|storniere|brich|schalte?|abbrechen|lösche", all: "all(?:e|en)? (?:meine )?", mine: "(?:den|die|das|meinen?|diesen?)", reminder: "erinnerung", about: "(?:an|fur|zum|zur|mit|ans) ?(?:die |den |das |dem |der )?",
    which: "(?:welche|zeig(?:e)?(?: mir)?|was sind|habe ich|gibt es|liste) ?(?:meine |alle |einen |eine |die )?KS?(?: (?:habe ich|gibt es|sind (?:gestellt|gesetzt|aktiv)|laufen|lauft|gestellt|gesetzt|auf|offen))*|meine KS?",
    left: "wie (?:lange|viel zeit)(?: lauft| ist| hat| bleibt| habe ich)?(?: noch)?(?: (?:auf|fur|bis|bei))? ?(?:der|den|dem|mein|die)? ?K(?: noch)?(?: (?:ubrig|lauft|noch))?", when: "(?:wann|um wie viel uhr) (?:klingelt|ist|geht) (?:der|mein) K(?: gestellt)?",
    undo: "(?:losch|losche|storniere|entferne|streich|streiche) (?:das|es|sie|ihn)(?: wieder)?|abbrechen|ruckgangig(?: machen)?", drop: "vergiss (?:es|das)|egal|schon gut|nein(?: danke)?|abbrechen|lass (?:es|gut sein)|nichts", is: "ist|sind|beginnt|anfangt|startet|abfahrt|losgeht|schliest|offnet",
  },
  it: {
    numbers: counted("un due tre quattro cinque sei sette otto nove dieci undici dodici tredici quattordici quindici sedici diciassette diciotto diciannove venti", [["una", 1], ["uno", 1], ["un'", 1], ["venticinque", 25], ["trenta", 30], ["quarantacinque", 45], ["quaranta", 40], ["cinquanta", 50], ["mezz'", .5], ["mezza", .5]]),
    units: [["second[oi]|sec", "seconds"], ["minut[oi]|min", "minutes"], ["or[ae]|h", "hours"], ["giorn[oi]", "days"], ["settiman[ae]", "weeks"]], half: " e mezz[ao]", and: "(?: e |, | )",
    span: "(?:tra|fra) (?:circa )?",
    clock: ["(?:(?:alle|verso le|per le) (?:ore )?|all')(?<h>H)(?:[:.](?<m>M)| e (?<half>mezz[ao])| e un (?<quarter>quarto)| e (?<n>N)| meno un (?<toq>quarto)| meno (?<to>N))?(?: in punto)?"],
    noon: "a mezzogiorno", midnight: "a mezzanotte",
    parts: [["(?:di|del|della) mattin[ao]", "am"], ["del pomeriggio|di pomeriggio", "pm"], ["di sera|della sera", "pm"], ["di notte", "night"]],
    days: [["dopodomani|dopo domani", "the day after tomorrow"], ["oggi pomeriggio|questo pomeriggio", "this afternoon"], ["oggi", "today"], ["stasera|questa sera|stanotte", "tonight"], ["domani mattina|domattina", "tomorrow morning"], ["domani pomeriggio", "tomorrow afternoon"], ["domani sera", "tomorrow evening"], ["domani notte", "tomorrow night"], ["domani", "tomorrow"], ["stamattina|questa mattina", "this morning"], ["di mattina|la mattina", "in the morning"], ["questo (?:fine settimana|weekend)|nel (?:fine settimana|weekend)", "this weekend"]],
    weekdays: named("domenica lunedi martedi mercoledi giovedi venerdi sabato", WEEKDAYS), weekday: "(?:(?<next>(?:il )?prossim[oa]) |questo |questa )?(?<day>D)(?<next2> prossim[oa])?(?: (?<part>mattina|pomeriggio|sera))?", part: { mattina: "morning", pomeriggio: "afternoon", sera: "evening" },
    months: named("gennaio febbraio marzo aprile maggio giugno luglio agosto settembre ottobre novembre dicembre", MONTH_NAMES), date: "(?:(?:il |l')?(?:D )?)?(?<d>\\d{1,2})°? (?<month>MM)(?: (?<y>20\\d\\d))?|il (?<alone>\\d{1,2})(?=$|,| alle )",
    later: "(?:la )?(?:settimana prossima|prossima settimana)|(?:il )?(?:mese prossimo|prossimo mese|anno prossimo|prossimo anno|prossimo (?:fine settimana|weekend))", repeats: "ogni|tutti i|tutte le|quotidianamente|settimanalmente|mensilmente|nei giorni feriali|(?:il|di) (?:lunedi|martedi|mercoledi|giovedi|venerdi|sabato|domenica)",
    please: "(?:ciao|ehi|ok|per favore|per piacere|athena|puoi|potresti|voglio che|vorrei che|mi)",
    remind: "ricorda(?:mi|melo)|ricordar(?:mi|melo)|ricordi|avvisa(?:mi)|avvisar(?:mi)|avvisi|avverti(?:mi)|non farmi dimenticare|fammi ricordare", noun: "(?:(?:metti|mettimi|crea|creami|imposta|aggiungi|fai|fammi|voglio|vorrei|mi serve|ho bisogno di) )?(?:un (?:nuovo )?)?promemoria", join: "di|d'|che|per|:", order: "(?!)", join0: "di |d'|che ",
    asks: "^(?:chi|cosa|che cosa|come|perché|perche|dove|dov'è|quando|quale|quali|quanto|quanti|se)(?![\\p{L}])",
    start: "(?:(?:imposta|impostami|metti|mettimi|avvia|fai partire|crea|creami|attiva|punta|voglio|mi serve|mettere|impostare) )?(?:(?:un|il|una|la) |(?:un'|l'))?", timer: "timer|conto alla rovescia|contaminuti", alarm: "sveglia|allarme", wake: "sveglia(?:mi)|svegliar(?:mi)", tie: "di|da|per|a", named: "per (?:il |la |i |le |l'|lo |gli )?",
    stop: "annulla|cancella|elimina|rimuovi|togli|ferma|spegni|disattiva|stoppa", all: "tutt[ie] (?:i|le) (?:miei |mie )?", mine: "(?:il|la|i|le|l'|questo|questa)(?: mi[oa]| miei| mie)?", reminder: "promemoria", about: "(?:di|del|della|dell'|per|sul|sulla) ?(?:il |la |i |le |l')?",
    which: "(?:quali sono|quali|che|mostra(?:mi)?|elenca|fammi vedere|ho|ci sono) ?(?:i |le |la |miei |mie |i miei |le mie |un |una |dei )?KS?(?: (?:ho|ci sono|attiv[oiea]|impostat[oiea]|in corso))*|i miei KS?|le mie KS?",
    left: "quanto(?: tempo)? (?:manca|resta|rimane)(?: ancora)?(?: (?:al|alla|sul|per il|nel|per la) ?K)", when: "(?:a che ora|quando)(?: e| suona)? (?:il |la |il mio |la mia )K",
    undo: "(?:annulla|cancella|elimina|togli)(?:lo|la)|annulla(?: tutto)?|cancella (?:questo|quello)", drop: "lascia (?:stare|perdere)|niente|non importa|fa niente|no(?: grazie)?|annulla", is: "e|sono|inizia|comincia|parte|apre|chiude|finisce|arriva",
  },
  pt: {
    numbers: counted("um dois tres quatro cinco seis sete oito nove dez onze doze treze quatorze quinze dezesseis dezessete dezoito dezenove vinte", [["uma", 1], ["duas", 2], ["catorze", 14], ["vinte e cinco", 25], ["trinta", 30], ["quarenta e cinco", 45], ["quarenta", 40], ["cinquenta", 50], ["meia", .5]]),
    units: [["segundos?|segs?", "seconds"], ["minutos?|mins?", "minutes"], ["horas?|h", "hours"], ["dias?", "days"], ["semanas?", "weeks"]], half: " e mei[ao]", and: "(?: e |, | )",
    span: "(?:em|daqui a|dentro de) (?:uns |umas |cerca de )?",
    clock: ["(?:as?|pelas|la pelas) (?<h>H)(?:(?::|h)(?<m>M)| ?h(?:oras?)?\\b(?: e (?<half2>meia)| e (?<n2>N))?| e (?<half>meia)| e (?<n>N))?(?: em ponto)?", "(?:as )?(?<n3>N)(?: minutos)? para (?:as?|o) (?<hto>H)"],
    noon: "ao meio[- ]dia", midnight: "a meia[- ]noite",
    parts: [["da (?:manha|madrugada)", "am"], ["da tarde", "pm"], ["da noite", "night"]],
    days: [["depois de amanha", "the day after tomorrow"], ["hoje a noite|esta noite|hoje de noite", "tonight"], ["hoje a tarde|hoje de tarde|esta tarde", "this afternoon"], ["hoje de manha|hoje cedo|esta manha", "this morning"], ["hoje", "today"], ["amanha (?:de|pela) manha|amanha cedo", "tomorrow morning"], ["amanha (?:a|de|pela) tarde", "tomorrow afternoon"], ["amanha (?:a|de) noite", "tomorrow night"], ["amanha", "tomorrow"], ["(?:de|pela) manha", "in the morning"], ["(?:a|de) tarde", "in the afternoon"], ["a noite", "in the night"], ["(?:n?este|no) fim de semana", "this weekend"]],
    weekdays: named("domingo segunda-feira terca-feira quarta-feira quinta-feira sexta-feira sabado segunda terca quarta quinta sexta", [...WEEKDAYS, ...WEEKDAYS.slice(1, 6)]), weekday: "(?:(?<next>n?a proxima|no proximo) |n[oa] |n?est[ea] )(?<day>D)(?<next2> que vem)?(?: (?:de|a|pela) (?<part>manha|tarde|noite))?", part: { manha: "morning", tarde: "afternoon", noite: "night" },
    months: named("janeiro fevereiro marco abril maio junho julho agosto setembro outubro novembro dezembro", MONTH_NAMES), date: "(?:(?:n?o )?dia |em )?(?<d>\\d{1,2}) de (?<month>MM)(?: de (?<y>20\\d\\d))?|(?:n?o )?dia (?<alone>\\d{1,2})(?=$|,| as )",
    later: "(?:n?a )?(?:semana que vem|proxima semana)|(?:n?o )?(?:mes que vem|proximo mes|ano que vem|proximo ano|proximo fim de semana)", repeats: "cada|tod[oa]s?(?: os| as)? (?:dias?|manhas?|noites?|tardes?|semanas?|mes(?:es)?|segundas?|tercas?|quartas?|quintas?|sextas?|sabados?|domingos?|horas?)|diariamente|semanalmente|mensalmente|(?:as|aos) (?:segundas|tercas|quartas|quintas|sextas|sabados|domingos)|dias uteis|a cada",
    please: "(?:ola|oi|ei|ok|por favor|athena|(?:voce )?(?:pode|poderia)|quero que(?: voce)?|preciso que(?: voce)?)",
    remind: "me lembr(?:a|e|ar)|lembr(?:a|e|ar)-me|lembre|me avis(?:a|e|ar)|avis(?:a|e|ar)-me|nao me deix[ae] esquecer", noun: "(?:(?:cria|crie|coloca|coloque|ponha|poe|bota|adiciona|adicione|define|defina|faz|faca|quero|preciso de) )?(?:um (?:novo )?)?lembrete", join: "de que|de|do|da|que|para|pra|:", order: "\\p{L}+(?:ar|er|ir)(?:-(?:l?[ao]s?|me|se))?",
    asks: "^(?:quem|o que|como|quando|onde|qual|quais|quanto|por que|por quê|se)(?![\\p{L}])",
    start: "(?:(?:coloca|coloque|ponha|poe|bota|inicia|inicie|cria|crie|define|defina|programa|programe|ativa|ative|liga|ligue|comeca|comece|configura|configure|quero|preciso de) )?(?:(?:um|o|uma|a) )?", timer: "timer|temporizador|contagem regressiva", alarm: "alarme|despertador", wake: "me acord(?:a|e|ar)|acord(?:a|e)-me", tie: "de|para|pra|por|com|em", named: "(?:para|pra|do|da) (?:o |a |os |as )?",
    stop: "cancela|cancele|cancelar|apaga|apague|exclui|exclua|remove|remova|tira|tire|para|pare|desliga|desligue|desativa|desative", all: "tod[oa]s (?:os|as) (?:meus |minhas )?", mine: "(?:os?|as?|esse|essa|este|esta)(?: meus?| minhas?)?|meus?|minhas?", reminder: "lembrete", about: "(?:de|do|da|dos|das|para|pra|sobre) (?:o |a |os |as |que )?",
    which: "(?:quais sao|quais|que|mostra|mostre|me mostra|me mostre|lista|liste|tenho|ha|tem) ?(?:os |as |meus |minhas |os meus |as minhas |algum |o |a )?KS?(?: (?:eu )?(?:tenho|ha|ativ[oa]s?|definid[oa]s?|programad[oa]s?|marcad[oa]s?))*|(?:os )?meus KS?",
    left: "quanto(?: tempo)?(?: ainda)? (?:falta|resta)(?: (?:no|ao|para o|do|pro|para) ?K)", when: "(?:a que horas|que horas|quando)(?: e| toca| esta)? (?:o |a |meu |o meu )K",
    undo: "(?:cancela|cancele|apaga|apague|remove|remova|tira|exclui)(?: isso| esse)|cancela|cancele|desfaz(?:er)?|desfaca", drop: "deixa(?: pra la| para la)?|esquece|esqueca|nada|nao(?: obrigad[oa])?|tanto faz|cancela", is: "e|sao|comeca|sai|abre|fecha|termina|chega",
  },
};

/** "1h30": an hour and a half, everywhere. */
const SHORT = "\\d{1,2} ?h ?[0-5]\\d\\b";
/** The tables as patterns, made once a language is first needed. */
const made = new Map();
function grammar(code) {
  if (made.has(code)) return made.get(code);
  const L = TONGUES[code], words = any(L.numbers.keys()), wholes = any([...L.numbers].filter(([, n]) => Number.isInteger(n)).map(([word]) => word));
  const hour = `(?:[01]?\\d|2[0-4]|(?:${any([...L.numbers].filter(([, n]) => Number.isInteger(n) && n <= 12).map(([word]) => word))})\\b)`;
  const fill = source => source.replace(/\bM\b(?!M)/g, "[0-5]\\d").replace(/\bH\b/g, hour).replace(/(?<![\w\\])N\b/g, `(?:[0-5]?\\d|(?:${wholes})\\b)`).replace(/(?<![\w\\])D\b/g, `(?:${any(L.weekdays.keys())})`).replace(/\bMM\b/g, any(L.months.keys()));
  const unit = L.units.map(([source]) => source).join("|"), piece = `(?:\\d{1,3}(?:[.,]\\d)?|(?:${words}))(?: ?|-)(?:${unit})\\b(?:${L.half}\\b)?`;
  const span = `(?:${SHORT}|${piece}(?:${L.and}${piece})?)`, bare = source => source.replace(/\(\?<\w+>/g, "(?:");
  const clock = `(?:(?:${L.noon}|${L.midnight})\\b|(?:${L.clock.map(each => bare(fill(each))).join("|")})(?!\\w)(?:,? (?:${L.parts.map(([source]) => source).join("|")}))?)`;
  const day = `(?:${[...L.days.map(([source]) => source), bare(fill(L.weekday)), bare(fill(L.date))].join("|")})(?!\\w)`;
  const G = {
    code, L, span, clock, day, piece: kept(piece, "gu"),
    count: kept(`^(\\d{1,3}(?:[.,]\\d)?|(?:${words}))(?: ?|-)(${unit})\\b(${L.half}\\b)?`, "u"),
    clocks: L.clock.map(each => kept(`^(?:${fill(each)})(?!\\w)`, "u")), weekday: kept(`^(?:${fill(L.weekday)})$`, "u"), date: kept(`^(?:${fill(L.date)})$`, "u"),
    time: `(?:${L.span}(?:${span})|${day}(?:,? ${clock})?|${clock}(?:,? ${day})?)`,
  };
  made.set(code, G);
  return G;
}

const numberIn = (L, word) => (/^\d/.test(word) ? Number(word.replace(",", ".")) : L.numbers.get(word));
/** "2 horas y 15 minutos" as "135 minutes". Seconds stay seconds. */
function spanInEnglish(G, text) {
  const short = /^(\d{1,2}) ?h ?(\d\d)$/.exec(text);
  let seconds = short ? short[1] * 3600 + short[2] * 60 : 0;
  for (const [piece] of short ? [] : text.matchAll(G.piece)) {
    const [, count, unit, half] = G.count.exec(piece), name = G.L.units.find(([source]) => kept(`^(?:${source})$`, "u").test(unit))[1];
    seconds += (numberIn(G.L, count) + (half ? .5 : 0)) * { seconds: 1, minutes: 60, hours: 3600, days: 86400, weeks: 604800 }[name];
  }
  if (!(seconds > 0)) return "";
  if (seconds % 86400 === 0) return `${seconds / 86400} days`;
  const minutes = Math.floor(seconds / 60), rest = Math.round(seconds % 60);
  if (minutes > 999) return `${Math.floor(minutes / 60)} hours${minutes % 60 ? ` and ${minutes % 60} minutes` : ""}`;
  return [minutes && `${minutes} minutes`, rest && `${rest} seconds`].filter(Boolean).join(" and ");
}
/** "a las nueve y media de la noche" as "at 9:30 pm". */
function clockInEnglish(G, text) {
  const { L } = G;
  if (kept(`^(?:${L.noon})$`, "u").test(text)) return "at noon";
  if (kept(`^(?:${L.midnight})$`, "u").test(text)) return "at midnight";
  const m = G.clocks.map(each => each.exec(text)).find(Boolean); if (!m) return "";
  const g = m.groups, said = g.h ?? g.h2 ?? g.h3 ?? g.h4 ?? g.h5 ?? g.hto;
  const num = word => (word === undefined ? undefined : numberIn(L, word));
  let hour = num(said), minute = num(g.m ?? g.m2 ?? g.m3 ?? g.m5 ?? g.m6 ?? g.n2) ?? 0;
  if (g.half || g.half2) minute = 30; else if (g.quarter) minute = 15;
  else if (g.toq) minute = -15; else if (g.to || g.n3) minute = -num(g.to ?? g.n3);
  else if (g.halfto) minute = -30; else if (g.q) minute = g.qw === "vor" ? -15 : 15;
  else if (g.n) minute = g.nw === "vor" ? -num(g.n) : num(g.n);
  if (!Number.isInteger(hour) || !Number.isInteger(minute) || hour > 24 || Math.abs(minute) > 59) return "";
  if (minute < 0) { minute += 60; hour = hour === 0 ? 23 : hour === 1 ? 12 : hour - 1; }
  if (hour === 24) hour = 0;
  const after = text.slice(m[0].length).replace(/^,? /, ""), half = after && L.parts.find(([source]) => kept(`^(?:${source})$`, "u").test(after))?.[1];
  const ap = !half || hour > 12 || hour === 0 ? "" : half === "night" ? (hour === 12 || hour < 5 ? " am" : " pm") : ` ${half}`;
  // "05:30" is the morning, as in English.
  return `at ${/^0\d/.test(said) ? said : hour}:${String(minute).padStart(2, "0")}${ap}`;
}
function dayInEnglish(G, text) {
  const { L } = G, plain = L.days.find(([source]) => kept(`^(?:${source})$`, "u").test(text)); if (plain) return plain[1];
  let m = G.weekday.exec(text);
  if (m) return `${m.groups.next || m.groups.next2 ? "next " : ""}${L.weekdays.get(m.groups.day)}${m.groups.part ? ` ${L.part[m.groups.part]}` : ""}`;
  m = G.date.exec(text); if (!m) return "";
  if (m.groups.alone) return `on the ${m.groups.alone}th`;
  return `on ${m.groups.d} ${L.months.get(m.groups.month)}${m.groups.y ? ` ${m.groups.y}` : ""}`;
}
/** A whole time phrase in English, or "". */
function phraseInEnglish(G, text) {
  if (kept(`^${G.L.span}(?:${G.span})$`, "u").test(text)) { const span = spanInEnglish(G, text.replace(kept(`^${G.L.span}`, "u"), "")); return span && `in ${span}`; }
  for (const [first, second] of [[G.day, G.clock], [G.clock, G.day]]) {
    const m = kept(`^(${first})(?:,? (${second}))?$`, "u").exec(text); if (!m) continue;
    const parts = m.slice(1).filter(Boolean).map(each => (kept(`^${G.clock}$`, "u").test(each) ? clockInEnglish(G, each) : dayInEnglish(G, each)));
    if (parts.every(Boolean)) return parts.sort(a => (a.startsWith("at ") ? 1 : -1)).join(" ");
  }
  return "";
}

const PLEASE = /[, ]+(?:por favor|porfa|s'il (?:te|vous) plait|stp|svp|bitte|per favore|gracias|merci|danke|grazie|obrigad[oa])[!. ]*$/;
/** What stands before a clock, and before a day, when only the time is said. */
const BEFORE = { es: ["a las ", "el "], fr: ["a "], de: ["um "], it: ["alle "], pt: ["as ", "na "] };
const NOTIFY = "\\b(?:avis|prev|avert|avvis|avvert|bescheid|benachrichtig)";
const CODES = Object.keys(TONGUES), order = code => (TONGUES[code] ? [code, ...CODES.filter(each => each !== code)] : CODES);
const START = "(?:^|(?<=[\\s,]))", END = "(?=$|[\\s,.;:])";
const tidy = text => text.replace(/^[\s,;:.–-]+|[\s,;:.!?–-]+$/g, "").replace(/\s+([,.])/g, "$1").replace(/\s+/g, " ");

/** The time in an order and the words without it: { when, thing }. `when` is "" without a time. */
function split(G, body) {
  const { L } = G, low = fold(body), found = [...low.matchAll(kept(`${START}${G.time}${END}`, "gu"))];
  const cut = (...hits) => hits.sort((a, b) => b.index - a.index).reduce((text, hit) => `${text.slice(0, hit.index)} ${text.slice(hit.index + hit[0].length)}`, body);
  // "La reunión de mañana" is which meeting, not when to speak up.
  // The Italian "è" is a verb, not the "e" that joins two things.
  const tied = hit => !/[èé] $/i.test(body.slice(0, hit.index)) && /(?:^|[\s'])(?:de|del|des|du|d|do|da|di|della|von|vom|fur|para|pra|pour|per|desde|hasta|bis|jusqu|fino|ate|y|e|et|und)[ ']$/.test(low.slice(0, hit.index)) && hit.index > 0;
  const free = found.filter(hit => !tied(hit)), at = hit => phraseInEnglish(G, hit[0]);
  if (!found.length) return { when: "", thing: body };
  // A day this can't pin down beside a clock would be set for today.
  if (kept(`\\b(?:${L.later})\\b`, "u").test(low) || free.length > 2 || free.length !== found.length && found.length > 1) return { when: "", thing: body };
  if (free.length === 2) {
    // "Mañana llamar al banco a las 9": the day stands first and the hour last.
    const [one, two] = free.map(at), clock = [one, two].filter(each => each.startsWith("at ")), days = [one, two].filter(each => !/^(?:at|in \d)/.test(each) && !/ at /.test(each));
    return clock.length === 1 && days.length === 1 ? { when: `${days[0]} ${clock[0]}`, thing: cut(...free) } : { when: "", thing: body };
  }
  if (!free.length) return { when: "", thing: body };
  const [hit] = free, before = low.slice(0, hit.index).trim(), after = low.slice(hit.index + hit[0].length).trim(), is = `(?:${L.is})`;
  // "Que la reunión es a las 3" keeps its own time in the words.
  const own = kept(`\\s${is}$`, "u").test(` ${before}`) && before.includes(" ") || kept(`^${is}$`, "u").test(after) && before.includes(" ");
  const when = at(hit);
  return { when, thing: own || !when ? body : cut(hit) };
}

const said = (L, source, tail = "") => kept(`^(?:(?:${L.please})[,!]? )*(?:${source})(?![\\p{L}])${tail}`, "u");
/** The words after the order, cut from the owner's own text. */
const after = (m, own) => own.slice(m[0].length);
const timed = (when, now, order = `remind me ${when} to zzzz`) => parseReminderCommand(order, now);

function remind(G, own, low, now) {
  const { L } = G, m = said(L, L.remind).exec(low), noun = m ? null : said(L, L.noun).exec(low); if (!m && !noun) return null;
  let order = own.replace(/[?!.\s]+$/, "");
  // "Mich" begins the German order only with its verb at the end: "kannst du mich um 5 erinnern".
  if (m && /(?:^|(?:du|dass du|bitte|athena),? )mich$/.test(m[0])) {
    const verb = / (?:erinnern|erinnerst|benachrichtigen|benachrichtigst)$/i.exec(order); if (!verb) return null;
    order = order.slice(0, verb.index);
  }
  let body = after(m ?? noun, order).trim();
  body = body.replace(/^bitte /i, "");
  if (kept(L.asks, "iu").test(body)) return null;
  // "Un recordatorio para las 5: dentista", "un promemoria per le 5".
  if (noun) body = body.replace(/^(?:para|pra|pour|für|per) /i, "").replace(/^(?=las? \d)/i, "a ").replace(/^as (?=\d)/i, "às ").replace(/^le (?=\d{1,2}(?:[:.]\d\d)?(?:[\s:]|$))/i, L === TONGUES.it ? "alle " : "$&");
  const joined = kept(`^(?:${L.join0 ?? L.join}|:)`, "u").test(fold(body)) || !!noun;
  const { when, thing } = split(G, body);
  const strip = text => { let out = tidy(text); for (let i = 0; i < 3; i++) { const j = kept(`^(?:${L.join})(?:(?<=')|[ ,]+)(?=\\S)|^(?:daran)$`, "u").exec(fold(out)); if (!j) break; out = tidy(out.slice(j[0].length)); } return out; };
  const text = strip(thing);
  if (!when) {
    // Only an order: "recuérdame el nombre de mi médico" asks her to say it again.
    if (!text || !joined && !kept(`^(?:${L.order})(?![\\p{L}])`, "u").test(fold(text))) return noun && !text ? { open: { kind: "reminder", what: "" } } : null;
    return { command: { action: "set", text, due: null, reason: "no_time", said: `to ${text}`, own: true } };
  }
  // "Avísame a las 5" is an alarm, "recuérdame a las 5" lacks the thing.
  if (!text) return noun || !kept(NOTIFY, "u").test(low) ? { command: { action: "set", text: "", due: null, reason: "no_text", said: when, own: true } } : { command: timed(when, now, when.startsWith("in ") && /^in \d/.test(when) ? `set a timer for ${when.slice(3)}` : `ping me ${when}`) };
  const read = timed(when, now); if (read?.action !== "set") return null;
  return { command: { ...read, text, own: true, ...(read.due ? {} : { said: `to ${text} ${when}` }) } };
}

function clockwork(G, own, low, now) {
  const { L } = G, tie = `(?:(?:${L.tie})(?:(?<=')| ))?`;
  let m = said(L, `${L.start}(?:${L.timer})`).exec(low), rest = m && low.slice(m[0].length).replace(/[?!.\s]+$/, "").trim();
  if (m) {
    const long = kept(`^${tie}(${G.span})(?: ${L.named}(.{1,40}))?$`, "u").exec(rest) ?? kept(`^(?:${L.named}(.{1,40}?) )${tie}(${G.span})$`, "u").exec(rest);
    if (long) {
      const [length, name] = kept(`^${G.span}$`, "u").test(long[1]) ? [long[1], long[2]] : [long[2], long[1]], start = own.trimEnd().replace(/[?!.\s]+$/, ""), at = name ? fold(start).lastIndexOf(name) : -1;
      return finish(`set a timer for ${spanInEnglish(G, length)}`, name && at >= 0 ? start.slice(at, at + name.length) : "");
    }
    const called = kept(`^(?=\\S+ )${L.named}(.{2,40})$`, "u").exec(rest);
    if (called) return { open: { kind: "timer", what: own.replace(/[?!.\s]+$/, "").slice(-called[1].length) } };
    // The article alone, "el temporizador", is about one that runs.
    return !rest && /^(?:\S+ )/.test(m[0]) ? { open: { kind: "timer", what: "" } } : null;
  }
  // "Stell einen 10-Minuten-Timer".
  m = said(L, `${L.start}(?<span>${G.span})(?:-| |)(?:${L.timer})`, "$").exec(low.replace(/[?!.\s]+$/, "")) ?? null;
  if (m) return finish(`set a timer for ${spanInEnglish(G, m.groups.span)}`, "");
  m = said(L, L.wake).exec(low); const wake = !!m;
  if (m && /mich$/.test(m[0]) && !/weck\S*(?: sie)? mich$/.test(m[0]) && !/ wecken[?!. ]*$/.test(low)) return null;
  m ??= said(L, `${L.start}(?:${L.alarm})`).exec(low); if (!m) return null;
  rest = low.slice(m[0].length).replace(/[?!.\s]+$/, "").replace(/^ (?:bitte )?/, "").replace(/ (?:wecken|stellen|por favor|bitte|per favore|s'il te plait)$/, "").trim();
  if (!rest) return /^\S+ /.test(m[0]) || wake ? { open: { kind: "alarm", what: "" } } : null;
  const when = [rest, rest.replace(/^(?:para|por) (?=las? )/, "a "), rest.replace(/^(?:para|pra) (?=as? )/, ""), rest.replace(/^(?:para|pra|por|pour|per|fur|de|di|d') ?(?:le (?=\d))?/, all => (/le $/.test(all) ? "alle " : "")), rest.replace(/^(?:pour|sur) (?=\d|\S+ h)/, "a "), rest.replace(/(^|\s)auf (?=\S)/, "$1um ").replace(/^fur (?=\d|halb|viertel)/, "um "), BEFORE[G.code][0] + rest.replace(/^(?:para|pra|por|pour|per|fur|auf) /, "")]
    .map(each => phraseInEnglish(G, each)).find(Boolean) ?? "";
  if (!when) return null;
  const read = wake ? parseReminderCommand(`wake me up ${when}`, now) : parseReminderCommand(`set an alarm for ${when.replace(/^(?:at|in) (?=\d)/, all => (all === "in " ? "" : all))}`, now);
  return read?.action === "set" ? { command: read } : null;
  function finish(ask, name) {
    const command = parseReminderCommand(ask, now);
    return command?.action === "set" ? { command: name ? { ...command, text: `your ${name.trim()} timer`, own: true } : command } : null;
  }
}

function about(G, own, low) {
  const { L } = G, bare = low.replace(/[?!.\s]+$/, ""), kinds = [["reminder", L.reminder], ["timer", L.timer], ["alarm", L.alarm]];
  for (const [kind, noun] of kinds) {
    const K = `(?:${noun})`, plural = kind === "reminder" || kind === "alarm" ? "(?:s|en|e|i|es)?" : "(?:s|es|en|e|i)?", put = source => source.replace(/KS\?/g, `${K}${plural}`).replace(/\bK\b/g, K);
    const each = kind === "alarm" && L === TONGUES.it ? put(L.which).replace(K, "(?:svegli[ae]|allarm[ei])") : put(L.which);
    if (said(L, each, "$").test(bare)) return { command: { action: "list", ...(kind === "reminder" ? {} : { kind, query: "" }) } };
    if (kind !== "reminder" && (said(L, put(L.left), "$").test(bare) || said(L, put(L.when), "$").test(bare))) return { command: { action: "list", kind, query: "" } };
    const all = said(L, `(?:${L.stop}) (?:${L.all}|(?:mis|mes|meine|i miei|le mie|(?:os )?meus|(?:as )?minhas) )${K}${plural}`, "$").exec(bare);
    if (all) return { command: { action: "cancel_all", ...(kind === "reminder" ? {} : { kind }) } };
    const one = said(L, `(?:${L.stop}) (?:${L.mine})(?:(?<=')| )${K}(?: (?:ab|aus))?`, `(?: ${L.about}(.{1,80}))?$`).exec(bare);
    if (one) { const name = one[1] ? own.replace(/[?!.\s]+$/, "").slice(-one[1].length) : ""; return { command: { action: "cancel", query: name, kind } }; }
  }
  return null;
}

/**
 * An order about reminders, timers or alarms in one of the five languages, the
 * chosen one tried first: { code, command } for the reminder rules, or
 * { code, open } for what she still has to ask. Null for anything else.
 */
export function reminderInTongue(text, now, code = "en") {
  const found = asSaid(text, now, code); if (found) return found;
  // "Mettez un minuteur", "ponga una alarma": VOUS-ASK-1.
  const own = flat(text).replace(/^[¿¡\s]+/, "");
  for (const each of order(code)) { const plain = familiar(own, each), polite = plain !== own && asSaid(plain, now, each); if (polite) return polite; }
  return null;
}
function asSaid(text, now, code) {
  let own = flat(text).replace(/^[¿¡\s]+/, "").replace(/^((?:sag|gib) mir) (.+) (bescheid)(?=[.!]*$)/i, "$1 $3 $2");
  const polite = PLEASE.exec(fold(own)); if (polite?.index) own = own.slice(0, polite.index);
  const low = fold(own);
  if (!own || own.length > 300 || low.length !== own.length) return null;
  for (const each of order(code)) {
    const G = grammar(each), asked = about(G, own, low);
    if (!asked && kept(`(?:^|\\s)(?:${G.L.repeats})(?![\\p{L}])`, "u").test(low) && said(G.L, `${G.L.remind}|${G.L.noun}|${G.L.start}(?:${G.L.timer}|${G.L.alarm})|${G.L.wake}`).test(low)) return null;
    const found = asked ?? clockwork(G, own, low, now) ?? remind(G, own, low, now);
    // "Lembre que minha chave está no vaso" names no time: that is a note to keep.
    if (each === "pt" && (found?.open || found?.command?.reason === "no_time") && /^lembr[ae] que /.test(low)) return null;
    if (found && (found.command || found.open)) return found.open ? { code: each, open: { ...found.open, own: true, code: each } } : { code: each, command: { ...found.command, code: each } };
  }
  return null;
}

/** "Mañana a las 9", "10 minutos", "olvídalo": what answers her question, in English for completeOpen. An alarm is told its clock before its day. */
export function answerInTongue(text, code, kind = "") {
  if (!TONGUES[code]) return "";
  const G = grammar(code), { L } = G, low = fold(flat(text)).replace(/^[¿¡\s]+|[?!.\s]+$/g, "").replace(/^(?:ok|vale|si|oui|ja|si,|sim)[, ]+/, "");
  if (kept(`^(?:${L.drop})$`, "u").test(low)) return "never mind";
  // "7h" is a clock, but as an answer to "how long" it is seven hours.
  const clock = kind !== "timer" && /^\d{1,2} ?h/.test(low) && !/hora/.test(low) ? phraseInEnglish(G, BEFORE[code][0] + low) : "";
  if (!clock && kept(`^(?:${G.span})$`, "u").test(low)) return spanInEnglish(G, low);
  const when = [low, ...BEFORE[code].map(each => each + low)].map(each => phraseInEnglish(G, each)).find(Boolean) ?? "";
  return kind === "alarm" ? when.replace(/^(tomorrow(?: morning)?|today|tonight) (at .+)$/, "$2 $1") : when;
}
/** "Cancélalo", "annule", "deshacer", right after one was set. */
export function undoInTongue(text, code) {
  const low = fold(flat(text)).replace(/^[¿¡\s]+|[?!.\s]+$/g, "");
  if (!TONGUES[code] || !kept(`^(?:${TONGUES[code].undo})$`, "u").test(low)) return "";
  return /^(?:desha[cz]|ruckgang|desfa)/.test(low) ? "undo" : "cancel that";
}

/** SAY-ABROAD-1: for the other tools. A day, a clock or both in English ("el viernes a las 10" as "friday at 10:00"), or "". */
export const momentInEnglish = (text, code) => { const low = fold(flat(text)).trim(); return TONGUES[code] && low ? phraseInEnglish(grammar(code), low) : ""; };
/** A sentence's time and the words without it, in the owner's letters: { when, thing }. */
export const timeAndThing = (text, code) => { const { when, thing } = split(grammar(code), flat(text)); return { when, thing: tidy(thing) }; };
/** The same, told as a clock on its own: "9", "9 uhr", "18h30". */
export const clockAlone = (text, code) => { const low = fold(flat(text)).trim(); return BEFORE[code].map(before => phraseInEnglish(grammar(code), before + low)).find(when => when.startsWith("at ")) ?? ""; };
