// PLANNED-3D-1: the small real thing that stands beside an entry of the
// Calendar and a reminder: a tooth for the dentist, a cake for a birthday. Her
// words decide, in the six languages of the app. Pure, no DOM.
// The first line that fits wins. A sad or solemn day gets no picture, and what
// no line knows gets none either: nothing is better than a wrong one.
import { dressWritten } from "./written.mjs";
import { SHELVES, aisleOf } from "./list-aisles.mjs";
import { dishThing } from "./dish-things.mjs";
import { foodThing } from "./food-things.mjs";
import { dressMoney } from "./money-answer.mjs";
import { dressSum } from "./sum-answer.mjs";
import { dressWay } from "./way-answer.mjs";
import { dressOffline } from "./offline-answer.mjs";
import { dressLive } from "./live-answer.mjs";
import { dressLaw } from "./law-answer.mjs";
import { dressSmall } from "./small-answer.mjs";
import { dressScale } from "./scale-answer.mjs";
import { dressTrack } from "./track-answer.mjs";
import { dressExact } from "./exact-answer.mjs";
import { dressTables } from "./table-things.mjs";
import { dressKeys, dressPair, dressSides } from "./two-sides.mjs";
import { dressPicks, dressRows, dressTime } from "./time-line.mjs";
import { dressWords } from "./word-answer.mjs";
import { dressSky } from "./sky-answer.mjs";
import { dressGame } from "./game-answer.mjs";
import { dressHelp } from "./help-answer.mjs";
import { dressKitchen } from "./kitchen-answer.mjs";
import { dressSet } from "./set-answer.mjs";
import { dressOwn } from "./own-answer.mjs";
import { dressCan } from "./can-answer.mjs";
export { arrive } from "./arrive.mjs";
import { dressBrief } from "./brief-answer.mjs";
import { dressMath } from "./math-answer.mjs";
import { dressDone } from "./done-answer.mjs";
import { dressHouse } from "./house-answer.mjs";
import { dressChord } from "./chord-answer.mjs";
export { foodThing };
// Read behind the start as well (things-later.mjs): how letters look in an answer.
export { dressLetters } from "./mail-answer.mjs";
const plan = name => `plan/${name}`;
const THINGS = [
  // Nothing cheerful beside these. Faith is the owner's own matter: she draws nothing for it.
  ["", "funeral\\w*|memorial|burial|cremat\\w*|hospice|cancer|chemo\\w*|oncolog\\w*|onkolog\\w*|divorce|court (?:date|hearing)|in court|cemetery|grave(?:yard)?|died|death|passed away|surgery|biopsy|miscarriage|ashes|funerailles|enterrement|obseques|cimetiere|divorcio|entierro|cementerio|tribunal|cirugia|beerdigung|friedhof|trauerfeier|scheidung|gericht|operation|chirurgie|funerale|cimitero|divorzio|velorio|enterro|cemiterio|church|mass|synagogue|mosque|temple|prayer|bible|christmas|easter|ramadan|yoga|third party"],
  [plan("tooth"), "dentist\\w*|dental|orthodont\\w*|teeth|tooth|braces|root canal|zahn\\w*|kieferortho\\w*|dentiste|dentaire|dents?|dientes?|dentale|denti|dente|dentes|igiene dentale"],
  [plan("cake"), "birthdays?|bday|b-day|cake|geburtstag\\w*|cumple\\w*|anniversaire|compleanno|aniversario de|aniversario d[ao]|torta|kuchen|torte"],
  [plan("rings"), "weddings?|anniversary|(?:wedding|engagement|pick up the|pick up my) rings?|bridal|engagement party|hochzeit\\w*|jahrestag|boda|mariage|noces|matrimonio|nozze|casamento"],
  ["near/box", "gifts?|presents?|geschenk\\w*|regalos?|cadeaux?|regal[oi]|presentes?"],
  [plan("party"), "party|parties|bbq|barbecue|celebration|baby shower|housewarming|feier|grillen|fiesta|fete|festa|churrasco"],
  ["toys/dog", "dogs?|puppy|hund\\w*|gassi|perros?|chiens?|cani|(?:il|col|al) cane|cachorros?|caes"],
  ["toys/cat", "cats?|kitten|kitty|litter box|katzen?\\w*|gatos?|chats? (?:chez|au)|gatt[oi]"],
  ["track/medicine", "meds?|medicines?|medication|pills?|vitamins?|antibiotics?|prescriptions?|insulin|pharmacy|tablette\\w*|medikament\\w*|apotheke\\w*|pastillas?|medicinas?|medicamentos?|farmacia|medicaments?|pilules?|pharmacie|pillol[ae]|medicin[ae]|remedios?|comprimidos?"],
  ["toys/eye", "eye (?:doctor|exam|test|appointment)|optician|optometrist|ophthalmolog\\w*|augenarzt\\w*|optiker|oculista|ophtalmo\\w*|oftalmolog\\w*"],
  [plan("scissors"), "haircuts?|hair (?:appointment|salon|cut|dresser)|hairdresser|barber\\w*|friseur\\w*|frisor\\w*|haare schneiden|peluquer\\w*|corte de pelo|coiffeu\\w*|parrucchier\\w*|cabeleireir\\w*|cortar o cabelo"],
  [plan("care"), "doctors?|dr(?=\\.? [a-z])|physician|check-?up|physical(?! therap)|clinic|hospital|vaccin\\w*|flu shot|blood test|dermatolog\\w*|cardiolog\\w*|pediatric\\w*|physical therapy|physio\\w*|vet|arzt\\w*|arztin|hausarzt\\w*|kinderarzt\\w*|impf\\w*|krankenhaus|tierarzt\\w*|medico|medica|doctora?|hospital|vacuna|medecin|docteur|vaccin|veterinair\\w*|dottore|dottoressa|ospedale|vaccino|consulta"],
  ["shelves/remind-call", "call|ring (?:mom|mum|dad|up|back|the)|phone (?:mom|mum|dad|call|the|back)|telephone|facetime|zoom call|phone call|call back|anrufen|telefonieren|anruf|llamar|llamada|appeler|appel|telephoner|chiamare|telefonare|ligar para|telefonar"],
  ["toys/airplane", "flights?|fly to|airport|boarding|plane|flug\\w*|fliegen|flughafen|vuelo|aeropuerto|vol (?:a|pour|de|vers)|aeroport|avion|volo|aereo|aeroporto|voo|aviao"],
  ["toys/train", "train (?:to|from|at|station|ticket|leaves)|the train|subway|zug (?:nach|um)|bahnhof|tren|gare|treno|stazione|trem"],
  [plan("car"), "car|oil change|mechanic|tires?|car wash|gas station|driving (?:lesson|test)|dmv|(?:das|ins|dem) auto|auto (?:waschen|repair|shop)|au garage|reifen\\w*|werkstatt|tuv|coche|taller|voiture|macchina|gommista|carro|oficina"],
  [plan("suitcase"), "pack(?:ing)?(?! (?:\\w+ )?(?:lunch|lunches))|suitcase|vacation|holidays?|trip|travel|hotel|passport|visa (?:appointment|application)|urlaub\\w*|reise\\w*|koffer|reisepass|vacaciones|viaje|maleta|pasaporte|vacances|voyage|valise|passeport|vacanz[ae]|viaggio|valigia|passaporto|ferias|viagem|mala"],
  [plan("toast"), "drinks|happy hour|wine|cocktails?|champagne|beers?|aperitif|aperitivo|apero|umtrunk|copas|degustazione|vinho"],
  ["shelves/remind-break", "coffee|tea|(?:take a|lunch|screen) break|break time|kaffee\\w*|(?:tee|kuchen) trinken|pause|cafe|descanso|(?:un|du) the|pausa|intervalo"],
  ["shelves/bakery", "bread|bakery|brot|backerei|(?:comprar|el|del) pan|panaderia|(?:du|le) pain|boulangerie|il pane|comprare pane|panetteria|panificio|pao|padaria"],
  ["shelves/produce", "groceries|grocery|supermarket|farmers'? market|shopping|einkaufen|einkauf|supermarkt|supermercado|compras?|(?:faire |les )courses|supermarche|marche|spesa|supermercato|mercado"],
  [plan("plate"), "breakfast|lunch|brunch|dinner|supper|restaurant|cook|cooking|bake|oven|eat|potluck|pizza|book a table|reservation|abendessen|mittagessen|fruhstuck\\w*|essen|kochen|ofen|desayuno|almuerzo|comida|cena|cenar|cocinar|dejeuner|diner|cuisiner|pranzo|colazione|cucinare|almoco|jantar|cozinhar"],
  [plan("cap"), "graduation|school|class|lessons?|exams?|homework|study|college|university|tutor\\w*|course|parent.?teacher|schule|unterricht|prufung\\w*|hausaufgaben|klausur|kurs|elternabend|escuela|clase|examen|deberes|estudiar|universidad|ecole|cours|devoirs|scuola|lezione|esame|compiti|escola|aula|prova|licao"],
  ["now/soccer", "soccer|fussball\\w*|futbol|calcio|futebol|foot(?:ing)?"], ["now/basketball", "basketball|baloncesto|basket|pallacanestro|basquete"], ["now/baseball", "baseball|softball|t-?ball|little league|beisbol"], ["now/football", "football|super bowl"],
  ["track/exercise", "gym|work ?out|exercise|(?:weight|strength) training|weights|crossfit|pilates|personal trainer|fitness\\w*|fitnessstudio|gimnasio|entrenar|entrenamiento|salle de sport|musculation|palestra|allenamento|academia|treino"],
  ["toys/shoe", "(?:go for a |morning |evening |long |park)run|jog\\w*|marathon|hik(?:e|ing)|walk(?!-)|5k|10k|laufen|joggen|wandern|spaziergang|correr|caminar|paseo|courir|marcher|randonnee|promenade|correre|camminare|passeggiata|escursione|caminhada|caminhar"],
  [plan("ticket"), "concerts?|theat(?:er|re)|musical|opera|comedy show|festival|museum|tickets?|konzert\\w*|eintrittskarten?|concierto|teatro|entradas|billets?|concerto|biglietti|show|ingressos?"],
  ["signs/movie", "movies?|cinema|film|kino|pelicula|cine"],
  ["signs/instruments", "piano|guitar|violin|drums?|choir|band practice|recital|klavier\\w*|gitarre\\w*|chor|guitarra|guitare|chitarra|pianoforte|violao"],
  [plan("wash"), "laundry|washing machine|dryer|wash (?:the )?(?:clothes|sheets|towels)|wasche|waschen|lavadora|lavar la ropa|lessive|lavatrice|bucato|lavar (?:a )?roupa|roupa"],
  ["link/bin", "trash|garbage|recycling|rubbish|bins?|mull|altpapier|basura|reciclaje|poubelles?|ordures|spazzatura|immondizia|lixo"],
  [plan("broom"), "clean(?:ing|er|ers)?|vacuum|tidy|sweep|mop|chores|putzen|aufraumen|staubsaugen|limpiar|limpieza|menage|nettoyer|ranger|pulire|pulizie|limpar|faxina|limpeza"],
  ["now/flower", "(?:water|repot|plant) (?:the |my |our )?(?:\\w+ )?(?:plants?|flowers?|garden|roses|tomatoes)|plants|garden(?:ing)?|blumen|pflanzen|gart\\w*|plantas|flores|regar|jardin\\w*|plantes|fleurs|arroser|piante|fiori|giardin\\w*|jardim"],
  ["toys/leaf", "mow|lawn|rake|rasen\\w*|cesped|pelouse|prato|grama"],
  ["shelves/bill-open", "pay|bills?|rent|mortgage|invoices?|tax(?:es)?|insurance|bezahlen|uberweisen|miete|rechnung\\w*|steuer\\w*|pagar|alquiler|facturas?|impuestos|payer|loyer|factures?|impots|pagare|affitto|bollett[ae]|tasse|aluguel|contas?|boleto"],
  ["track/money", "bank|budget|payday|savings|atm|sparkasse|banco|banque|banca"],
  [plan("wrench"), "plumber|electrician|repair\\w*|fix|install\\w*|maintenance|handyman|contractor|inspection|klempner|elektriker|reparier\\w*|reparatur|handwerker|fontanero|electricista|arreglar|plombier|electricien|reparer|idraulico|elettricista|riparare|encanador|eletricista|consertar"],
  ["shelves/baby", "baby ?sit\\w*|daycare|nappies|diapers|baby|kita|kindergarten|guarderia|creche|asilo|bebe"],
  ["near/box", "packages?|parcels?|delivery|paket\\w*|lieferung|paquete|colis|livraison|pacco|consegna|encomenda"],
  ["signs/mail", "e-?mails?|letters?|post office|mail|postamt|brief\\w*|correos?|carta|courrier|lettre|posta|lettera|correio"],
  [plan("case"), "meetings?|interviews?|work|stand-?up|shift|client|presentation|conference|deadline|office|team|besprechung|arbeit\\w*|vorstellungsgesprach|termin mit|schicht|reunion|entrevista|trabajo|turno|travail|entretien|riunione|colloquio|lavoro|reuniao|trabalho"],
  ["signs/books", "books?|library|book club|read(?:ing)?|buch\\w*|bibliothek|lesen|libros?|biblioteca|leer|livres?|bibliotheque|lire|libr[oi]|leggere|livros?|ler"],
  ["track/water", "drink (?:some |more )?water|water|wasser trinken|beber agua|boire|bere acqua"],
  ["track/sleep", "bed|bedtime|sleep|nap|schlafen|dormir|dormire|sonno"],
  ["toys/key", "keys?|schlussel|llaves|cles|chiavi|chaves"],
  ["toys/house", "house|apartment|realtor|open house|moving|landlord|wohnung\\w*|umzug|haus|piso|mudanza|casa|appartement|demenagement|maison|appartamento|trasloco|apartamento|mudanca"],
  ["toys/laptop", "computer|laptop|back ?up|update|password"],
];
// What is paid for by the month, before the lines above: "car insurance" and "water" mean something else here.
const PAID = [
  ["near/phone", "(?:cell|mobile|smart)? ?phones?|phone bill|verizon|t-?mobile|at ?& ?t|mint mobile|cricket|vodafone|o2|handy\\w*|mobilfunk|telefon\\w*|telefonos?|movil|celular|portable|forfait mobile|telephone|cellulare|telefono"],
  [plan("router"), "internet\\w*|wi-?fi|broadband|fib(?:er|re)|dsl|xfinity|comcast|spectrum|starlink|cox|wlan|glasfaser|fibra|box internet"],
  ["house/tvon", "netflix|hulu|disney ?(?:\\+|plus)?|hbo(?: max)?|paramount ?(?:\\+|plus)?|peacock|apple tv ?\\+?|prime video|youtube(?: premium| tv)?|cable(?: tv)?|tv|television|streaming|dazn|crunchyroll|rundfunk\\w*|gez|fernseh\\w*|televisi\\w*|canone rai"],
  ["music/phones", "spotify|apple music|amazon music|tidal|deezer|pandora|audible|siriusxm|music|musik|musica|musique"],
  [plan("pad"), "x ?box(?: game pass)?|game pass|playstation(?: plus)?|ps ?(?:plus|n|5)|nintendo(?: switch)?(?: online)?|steam|games?|gaming|spiele|juegos|jeux|giochi|jogos"],
  ["weather/cloud", "i ?cloud|dropbox|google (?:one|drive)|one ?drive|cloud(?: storage)?|backup|nube|nuage|nuvem"],
  ["house/power", "electric(?:ity|al)?(?: bill)?|power|energy|utilit(?:y|ies)|solar|strom\\w*|energie|electricidad|luz|electricite|edf|elettricita|enel|luce|eletricidade|energia"],
  [plan("flame"), "gas|natural gas|propane|heating|heat|heating oil|gas\\w*|heizung\\w*|heizol|calefaccion|chauffage|gaz|riscaldamento|aquecimento"],
  [plan("tap"), "waters?|sewer|sewage|water bill|wasser\\w*|abwasser|agua|alcantarillado|eau|acqua|esgoto"],
  ["now/heart", "health ?insurance|health|medicare|dental insurance|doctor|hospital|krankenkasse|krankenversicherung|seguro (?:medico|de salud)|mutuelle|assurance (?:maladie|sante)|assicurazione sanitaria|plano de saude"],
  [plan("car"), "car (?:insurance|payment|loan|lease)|auto (?:insurance|loan)|car|vehicle|leasing|kfz\\w*|auto|autoversicherung|autokredit|coche|carro|voiture|macchina|parking|garage|parkplatz|stellplatz|aparcamiento"],
  ["toys/dog", "pet insurance|dog\\w*|pets?|hunde\\w*"],
  ["now/shield", "insurance|home warranty|security|alarm|vpn|\\w*versicherung\\w*|seguros?|assurances?|assicurazion\\w*"],
  [plan("cap"), "student loans?|tuition|school|college|university|bafog|lessons?|duolingo|schule|studium|escuela|universidad|ecole|scuola|escola|faculdade"],
  [plan("broom"), "clean(?:ing|ers?)|house ?cleaner|maid|putz\\w*|limpieza|menage|pulizie|limpeza"],
  ["toys/house", "rent|mortgage|hoa|landlord|lease|house|apartment|condo|property tax|home loan|miete|hypothek|baufinanzierung|grundsteuer|nebenkosten|alquiler|hipoteca|renta|loyer|prets? immobilier|affitto|mutuo|condominio|aluguel|aluguer"],
  [plan("card"), "credit cards?|visa|master ?card|amex|american express|discover|capital one|chase|citi|card|kreditkarte|tarjeta\\w*|carte(?: bancaire| de credit)?|carta di credito|cartao(?: de credito)?"],
  ["now/paper", "news ?papers?|magazines?|new york times|nyt|washington post|zeitung\\w*|periodico|journal|giornale|jornal|patreon|substack"],
  ["near/box", "(?:amazon )?prime|amazon|costco|walmart ?\\+?|storage(?: unit)?|lager\\w*|trastero"],
  ["now/heart", "donations?|charity|red cross|spende\\w*|donacion|donazione|doacao"],
  ["now/chip", "chat ?gpt|claude|copilot|microsoft 365|office 365|adobe(?: \\w+)*|software|apps?|canva|notion"],
  ["toys/leaf", "lawn(?: care)?|gardener|landscap\\w*"],
  ["track/money", "loans?|debt|savings?|taxes|tax|irs|installments?|kredit|darlehen|steuer\\w*|sparen|prestamo|impuestos|pret|credit|impots|prestito|tasse|emprestimo|impostos"],
];
// What she is asked to remember. The first lines go before the ones of a day, the last ones after them.
const TOLD = [
  ["shelves/memory-name", "(?:my|the owner'?s) (?:full |first |last |middle )?name|(?:call|calls) me|i am called|i'?m called|nickname|ich heisse|mein name|nenn mich|me llamo|mi nombre|je m'?appelle|mon nom|mi chiamo|il mio nome|me chamo|meu nome"],
  ["shelves/memory-answers", "answers?|repl(?:y|ies)|explain\\w*|(?:talk|speak|write) to me|antwort\\w*|respuestas?|responde|reponses?|rispost[ae]|respostas?"],
  [plan("router"), "wi-?fi|wlan|router|internet"],
  ["shelves/lock-shield", "passwords?|pin|code|combination|passwort|contrasena|mot de passe|senha"],
];
const ALSO = [
  ["track/medicine", "allerg\\w*|alerg\\w*|intoleran\\w*|blood type|blutgruppe"],
  ["near/phone", "(?:phone|cell|mobile) number|number is|telefonnummer|numero"],
  ["signs/language", "learning|lerne|aprendiendo|apprends|imparando|aprendendo"],
  ["shelves/memory-place", "(?:is|are|keep|kept|put|left|parked) (?:\\w+ ){0,4}(?:in|on|under|behind|at|by|next to)|liegt|liegen|esta en|estan en|guardo|(?:est|sont) (?:dans|sous|sur)|si trova|fica"],
  ["toys/shape_heart", "favou?rite|i (?:really )?(?:love|like|prefer|enjoy)|liebling\\w*|ich (?:liebe|mag)|favorit[oa]s?|me gusta|me encanta|prefere\\w*|j'?aime|mi piace|adoro|gosto"],
  ["signs/family", "sisters?|brothers?|mom|mum|mother|dad|father|parents|son|daughter|wife|husband|kids?|children|grand\\w+|aunt|uncle|cousins?|nieces?|nephews?|friends?|schwester|bruder|mutter|vater|sohn|tochter|frau|mann|kinder|oma|opa|herman[oa]s?|madre|padre|hij[oa]s?|soeur|frere|mere|pere|fils|fille|sorella|fratello|figli[oa]?|irma|irmao|mae|pai|filh[oa]s?"],
  [plan("car"), "(?:i|we) drive (?:an?|the|my)|license plate|kennzeichen"],
  ["toys/house", "moved? to|lives? (?:in|on|at|near)|address|wohn[et]\\w*|adresse|vivo en|habite|vivo a|moro em"],
];
const formed = new Map(); // Made when the first entry is drawn, not when the app starts.
const made = list => formed.get(list) ?? formed.set(list, list.map(([thing, words]) => [thing, new RegExp(`(?<![\\p{L}\\d])(?:${words})(?![\\p{L}\\d])`, "u")])).get(list);
const plain = words => String(words ?? "").normalize("NFD").replace(/\p{M}/gu, "").replace(/ß/g, "ss").replace(/[’‘]/g, "'").toLowerCase();

const first = (words, ...lists) => { const text = plain(words).slice(0, 200); for (const list of text ? lists : []) { const line = made(list).find(([, form]) => form.test(text)); if (line) return line[0] && `./assets/${line[0]}.webp`; } return ""; };

/** The picture of what is planned, as the page finds it, or "". */
// Somebody of the family, when nothing else is told: "Grandma visits".
const FAMILY = [["signs/family", "sisters?|brothers?|mom|mum|mother|dad|father|parents|daughter|wife|husband|kids?|children|grand\\w+|aunt|uncle|cousins?|nieces?|nephews?|family|schwester|bruder|mutter|vater|tochter|kinder|oma|opa|familie|herman[oa]s?|abuel[oa]s?|hij[oa]s?|familia|soeur|frere|famille|sorella|fratello|nonn[oa]|famiglia|irmao|filh[oa]s?"]];
export const thingFor = words => first(words, THINGS, FAMILY);
/** The picture of what is paid for. A name that says nothing is an envelope. */
export const paidThing = words => first(words, PAID, THINGS) || "./assets/shelves/bill-open.webp";
// SPENT-3D-1: what money went to, or what was done for exercise, as it was written down in Keep track.
const SPENT = [
  [plan("plate"), "eating out|eat out|dining(?: out)?|take ?-?(?:out|away)|fast food|restaurants?"],
  ["map/fuel", "gas|gas station|fuel|petrol|diesel|charging|tanken|benzin|gasolina|essence|benzina|combustivel"], ["map/parking", "parking|parkplatz|parken|estacionamiento|parcheggio|estacionamento"],
  ["map/bus", "bus|metro|subway|tolls?|transit|fahrkarte|autobus|onibus"], [plan("car"), "uber|lyft|taxi|cab|bolt"], ["toys/shoe", "shoes?|sneakers|boots|sandals|schuhe|zapatos|chaussures|scarpe|sapatos"],
  ["toys/pants", "pants|jeans|shorts|trousers|socks|hose|pantalon(?:es|i)?"], ["toys/jacket", "clothes|clothing|shirts?|t-?shirts?|jackets?|coats?|dress(?:es)?|sweaters?|hoodie|hats?|kleidung|ropa|vetements|vestiti|roupas?"],
  ["toys/flower", "flowers|bouquet|blumen|flores|fleurs|fiori"], [plan("wash"), "laundromat|dry cleaning|laundry"], ["toys/ball", "toys?|lego|spielzeug|juguetes|jouets|giocattoli|brinquedos"],
];
export const spentThing = words => made(THINGS)[0][1].test(plain(words)) ? "" : first(words, SPENT, PAID) || foodThing(words, false) || first(words, THINGS) || "./assets/map/bag.webp";
const MOVED = [["map/bike", "bik\\w*|cycl\\w*|rad\\w*|bici\\w*|velo"], ["toys/shoe", "r[ua]n\\w*|walk\\w*|jog\\w*|steps|hik\\w*|stairs|treadmill|elliptical"]];
export const movedThing = (words, other = "./assets/track/exercise.webp") => first(words, MOVED) || other;
// HABIT-THING-1: what a habit is about, on its row, its page and the ideas for a new one; a star where nothing says it.
const KEPT = [["sounds/guitar", "guitar\\w*|gitarre|chitarra|violao"], ["sounds/violin", "violin\\w*|fiddle|geige|violon"], ["sounds/cello", "cell[oi]s?"], ["sounds/ukulele", "ukulele\\w*"], ["music/piano", "pianos?|klavier"], ["sounds/bass", "bass"], ["plan/tooth", "floss\\w*|teeth|tooth\\w*|zahn\\w*|dientes|hilo dental|dents|denti|dentes|fio dental"], ["house/alarm", "wake up|get up|up (?:early|at|by)|aufstehen|despertar\\w*|levantar\\w*|me lever|alzarmi|acordar"], ["track/sleep", "sleep\\w*|(?:to|in|make the|make my) bed|schlaf\\w*|dormir|dormire|cama|letto"],
  ["track/journal", "journal\\w*|diary|gratitude|tagebuch|diario|journal intime"], ["shelves/snacks", "sugar|sweets|cand(?:y|ies)|snack\\w*|chocolate|dessert\\w*|zucker|azucar|sucre|zucchero|acucar"], ["track/money", "sav(?:e|ing) (?:money|\\$?\\d+\\w*)|spend\\w*|sparen|ahorrar|economiser|risparmiare|economizar"],
  ["signs/water", "meditat\\w*|breath\\w*|mindful\\w*|meditier\\w*|respir\\w*"], ["plan/care", "skin ?care|sunscreen|moisturi\\w*|wash my face|cream|hautpflege"], ["track/exercise", "stretch\\w*|yoga|pilates|push-?ups?|sit-?ups?|squats?|planks?|pull-?ups?|dehnen|estirar\\w*|etir\\w*|stretching|alongar\\w*"]];
export const habitThing = name => first(name, KEPT) || thingFor(name) || movedThing(name, "./assets/toys/shape_star.webp");
/** The picture of each sort money goes to (bySort in track.mjs). */
export const sortThing = name => `./assets/${{ Food: plan("plate"), "Getting around": plan("car"), "Home and bills": "toys/house", Health: "now/heart", "Fun and gifts": plan("ticket"), Clothes: "toys/jacket" }[name] ?? "map/bag"}.webp`;
/** The picture of something compared in a table. */
export const comparedThing = words => foodThing(words, false) || first(words, THINGS);
/** The picture of something to do, in a list that is not for the shop. */
export const todoThing = words => first(words, THINGS) || foodThing(words, false);
/** The picture of a note in her memory. What no line knows, and what is sad, is a sheet of paper. */
export const toldThing = words => first(words, TOLD, THINGS, ALSO) || "./assets/near/paper.webp";
/** Lays a picture on an entry of a list: its rule reads --thing, and data-thing says there is one. "none" keeps its place free. */
export function showThing(node, words, thing = thingFor(words)) { if (thing) { node.dataset.thing = "true"; node.style.setProperty("--thing", thing === "none" ? thing : `url("${thing}")`); } return Boolean(thing); }
/** Every picture a line names, for the test that looks whether each is there. */
export const plannedThings = () => [...new Set([...THINGS, ...PAID, ...TOLD, ...ALSO, ...SPENT, ...MOVED].map(([thing]) => thing).filter(Boolean))];

// ANSWER-THINGS-1: what stands in a list of an answer about the owner's own day shows what it is about.
const OF_ANSWER = { calendar: thingFor, reminder: thingFor, routine: thingFor, memory: words => first(words, TOLD, THINGS, ALSO), bills: paidThing, shop: words => { const shelf = aisleOf(words), food = foodThing(words); return food || (shelf < 0 ? first(words, THINGS) : `./assets/shelves/${SHELVES[shelf]}.webp`); } };
/** A list with pictures, and the line that leads to it. */
const led = list => { list.dataset.things = "true"; const lead = list.previousElementSibling; if (lead?.tagName === "P") lead.classList.add("things-lead"); };
// FOOD-3D-1: what goes into a dish, in whatever she writes: a list most of whose lines name a food, one thing a line.
const COOKS = new Set(["", "exact", "cook"]);
export function dressFood(node, least = 3) {
  for (const list of node.querySelectorAll("ul:not(.md-tasks,[data-things])")) {
    const lines = [...list.children]; if (lines.length < least || list.querySelector("ul,ol,p,pre")) continue;
    const found = lines.map(item => { const words = item.textContent; return words.length < 110 ? foodThing(words) : ""; });
    if (found.filter(Boolean).length < lines.length * .6) continue;
    led(list); lines.forEach((item, at) => showThing(item, "", found[at]));
    // DISH-3D-1: what a recipe makes stands beside its name.
    const name = node.querySelector("h1,h2,h3,h4"); if (name && node.querySelector("ol") && name.compareDocumentPosition(list) & 4) showThing(name, "", dishThing(name.textContent));
  }
}
// MONEY-CHAT-1: a bill is what it is paid for, spending its sort or the thing itself. A file holds anything: only what a line knows.
const SORTS = new Set(["Food", "Getting around", "Home and bills", "Health", "Fun and gifts", "Clothes", "Other", "Everything else"]);
const moneyThing = ({ kind, name }, source) => source === "bills" ? paidThing(name) : source === "invoice" ? "" : source === "table" ? first(name, SPENT, PAID, THINGS) : kind === "budget" && name === "Everything" ? "./assets/track/money.webp" : SORTS.has(name) ? sortThing(name) : spentThing(name);
// KITCHEN-CARD-1: what is a dish of its own, or has been cooked, is shown done; everything else as it is bought.
const AS_BOUGHT = /\/(?:roast|steak|fish|eggs)\.webp$/;
export const kitchenThing = (words, cooked) => { if (/\bham\b/i.test(words)) return "./assets/shelves/meat.webp"; const dish = dishThing(words); return dish && (cooked || !AS_BOUGHT.test(dish)) ? dish : foodThing(words, false) || dish || foodThing(words); };
// SUM-CARD-1: what the one figure of a sentence is for; a file of the owner's holds anything, so there the sheet stands for it.
const sumThing = (name, source) => source === "bills" ? paidThing(name) : source === "track" ? moneyThing({ kind: "", name: name.replace(/^./u, letter => letter.toUpperCase()) }, source) : name && first(name, SPENT, PAID) || "./assets/signs/sheet.webp";
/**
 * @param say turns a sentence of the app into the owner's language
 * @param {{ asked?: () => object | null, south?: () => boolean, care?: string }} more what was asked, for an answer that names no source, which kind of help it is, and whether the owner lives south of the equator
 */
const NAMING = /\bnam(?:es?|ing)\b|\bcall (?:him|her|it|them|my)\b|\bfunn(?:y|ier)\b/i;
export function dressAnswer(node, source, say, more = {}) {
  dressLook(node, source, say, more);
  if (!source && node.querySelector?.("ul,ol") && !node.querySelector("[class^=help-]")) { dressSides(node); dressTime(node); }
  // Her own words, and the letters that stand ready for an ask; what a tool reads out keeps the tool's look.
  if (!source && node.querySelector?.("p,blockquote")) dressWritten(node);
  // After those: a letter keeps its own lines "To:" and "Subject:".
  if (!source && node.querySelector?.("p") && !node.querySelector("[class^=help-],.written")) { dressPair(node); dressKeys(node); dressRows(node); dressTime(node); dressPicks(node); }
  if (node.querySelector?.(".md-table")) dressTables(node, { thing: comparedThing, show: showThing });
  // SIGN-LINE-1: a short answer of one of her tools, still a plain line, carries the picture of that tool. Her own talk never does.
  const [only, second] = node.children ?? [], words = only?.textContent ?? "", sign = signOf(source ?? "", words) || !source && openedSign(more.opened?.(/^(.{2,40}) is open\.$/.exec(words)?.[1] ?? "") ?? "");
  if (sign && !second && only?.tagName === "P" && !only.className && words.length <= 170) { only.classList.add("sign-line"); only.style.setProperty("--thing", `url("./assets/${sign}.webp")`); }
}
const SAME = "access studio photos pc books world map resume memory cook workshop wheel roomplan qr prompter poster now meeting mail family crossword cards calendar bills writer wiki water watch wallcal translate track sudoku solitaire solar sheet settings scores scan room reps recorder privacy places physics pdf password near markets law kids jigsaw invoice home hands habits guess flash draw collage coding chess body backup";
// The settings have one source for many things, so there the words say which.
const SET_BY = [["signs/settings", /^(?:Windows )?Settings (?:is|are) open/], ["signs/updates", /\bupdates?\b/i], ["signs/models", /\bQwen|\bGlimmer|\bmodels?\b/i], ["signs/voice", /\baloud\b|\bvoice\b|\blouder\b|\bquieter\b|\bvolume\b|\bsilent\b/i], ["signs/privacy", /\bprivacy\b/i]];
/** "Updates is open.": the sign of the page with this button (nav-updates), or "". */
export const openedSign = target => !/^nav-(?!addon-)/.test(target) ? "" : `signs/${{ "nav-diagnostics": "readiness", "nav-model": "models", "nav-music": "songbook", "nav-play": "sounds" }[target] ?? target.slice(4)}`;
/** The picture for a short answer of a source, or "". */
export const signOf = (source, words) => ["access", "app", "settings"].includes(source) && SET_BY.find(([, form]) => form.test(words))?.[0] || (Object.hasOwn(SIGN_OF, source) ? SIGN_OF[source] : "");
/** The sign of the tool an answer comes from. */
export const SIGN_OF = Object.freeze({ __proto__: null, ...Object.fromEntries(SAME.split(" ").map(name => [name, `signs/${name}`])), profile: "signs/profiles", reminder: "signs/reminders", routine: "shelves/remind-bell", list: "signs/lists", ticks: "signs/lists", task: "signs/jobs", job: "signs/jobs", siteread: "signs/sites", site: "signs/sites", last30: "signs/pulse", connection: "signs/links", table: "signs/sheet", packs: "signs/offline", odds: "signs/sports", music: "music/phones", molecule: "signs/molecules", lesson: "signs/lessons", graph: "signs/graphs", clock: "clock/watch", addon: "signs/addons" });
function dressLook(node, source, say, more) {
  // CAN-CARD-1: what she can do, each with the picture of its tool.
  if (!source && dressCan(node, more)) return;
  // HELP-CARD-1: who to call, when to get help, and how much of a medicine.
  // OFFLINE-CARD-1: nothing came from the internet, whoever asked there.
  if (dressOffline(node, { say })) return;
  // LIVE-CARD-1: the weather, prices, games and headlines she looked up.
  if (dressLive(node, source, { say, day: more.day?.() ?? true })) return;
  // LAW-CHAT-1: a case, an amendment, and the laws an answer leans on.
  if (dressLaw(node, source)) return;
  // SCALE-CARD-1: blood pressure, pulse, oxygen, fever, sugar and the BMI stand on their scale; who to call stays below it.
  if (source === "care" || source === "exact" || !source) { const helped = dressHelp(node, source, { ...more, say }), first = node.firstElementChild; if (first && !/help-/.test(first.className) && dressScale(first, { say }) || helped) return; }
  // SUM-CARD-1: the figure of the sentence stands large, above its list as well.
  const listed = dressMoney(node, source, { thing: moneyThing, show: showThing, say }); if ((listed || node.children?.length === 1) && dressSum(node.firstElementChild, source, { thing: sumThing, say }) || listed) return;
  // BODY-CHAT-1: every other answer out of Keep track. Spending was dressed above.
  if (source === "track") return void dressTrack(node, { thing: (kind, words) => kind === "exercise" ? movedThing(words) : `./assets/track/${kind}.webp`, show: showThing });
  // CHORD-CARD-1: how a chord is played, and the chords of a key.
  if (dressChord(node, { say })) return;
  // SMALL-CARD-1: what the owner told her, the next birthday, a joke, a fact, the timers that are running.
  if (dressSmall(node, source ?? "", { asked: more.asked, told: toldThing, show: showThing, timer: words => foodThing(words, false), say })) return;
  // DONE-CARD-1: put on a list, kept as a note, added to the family tree.
  if (dressDone(node, source, { shop: OF_ANSWER.shop, todo: todoThing, told: toldThing })) return;
  // HOUSE-CARD-1: what was done in the home, and where the wheel stopped.
  if (dressHouse(node, source, { thing: words => dishThing(words) || thingFor(words), say })) return;
  // SET-CARD-1: a timer, a reminder, a day in the calendar and the stopwatch.
  if (dressSet(node, source, { thing: words => thingFor(words) || foodThing(words, false), say })) return;
  // OWN-CARD-1: a timer that is over, what came due, a habit and its days, how good a password is.
  if (dressOwn(node, source, { thing: words => source === "habits" ? thingFor(words) || movedThing(words, "") : foodThing(words, false) && /timer/i.test(words) ? foodThing(words, false) : thingFor(words) || foodThing(words, false), say })) return;
  // BRIEF-CARD-1: what she does by herself every morning, and its greeting.
  if (dressBrief(node, source, { thing: words => thingFor(words) || foodThing(words, false), say })) return;
  // KITCHEN-CARD-1: how long food keeps, whether it is still good, and how long it takes in the oven.
  const kitchen = (source === "exact" || source === "cook") && dressKitchen(node, { thing: kitchenThing, say, ...more }); if (kitchen && kitchen !== "list") return;
  // MATH-CARD-1: an equation with its steps, a shape, a grade average.
  if (dressMath(node, source, { ...more, say })) return;
  // WAY-CARD-1: two clocks, the way between two cities, a drive, a loan, sleep and water.
  if (!kitchen && dressWay(node.firstElementChild, { say })) return;
  // EXACT-CARD-1: a coin, dice, a sum, a time or a date the app worked out itself.
  if (!kitchen && (source === "exact" || source === "chance") && dressExact(node, source, { say })) return;
  // WORD-CARD-1: words, rhymes, spellings and phrases in other languages. A spelling may come without a source.
  if (!kitchen && (source === "words" || source === "sayin" || source === "exact" || !source) && dressWords(node, source)) return;
  // SKY-CARD-1: the Sun, the Moon and the planets; teams, an order by chance and the score.
  if ((source === "chance" || source === "scores") && dressGame(node, source, { say, face: more.face })) return;
  if ((source === "sky" || source === "solar" || !source) && dressSky(node, source, { say, ...more })) return;
  // NAME-TAG-1: names to choose from, each on a tag of its own.
  if (!source && NAMING.test(more.asked?.()?.text ?? "")) { const [list, another] = node.querySelectorAll("ul:not(.md-tasks)"), all = [...list?.children ?? []]; if (!another && all.length > 2 && all.every(item => /^\p{Lu}[^\d:,.;]{1,27}$/u.test(item.textContent.trim()) && !item.querySelector("ul,ol,p"))) { list.classList.add("name-tags"); return; } }
  if (COOKS.has(source ?? "")) return dressFood(node);
  const of = source === "list" ? /shopping list/i.test(node.textContent) ? OF_ANSWER.shop : todoThing : Object.hasOwn(OF_ANSWER, source) && OF_ANSWER[source]; if (!of) return;
  for (const list of node.querySelectorAll("ul:not(.md-tasks)")) {
    // "Friday, 3 pm to 4 pm: Dentist" is about what stands behind the time.
    const found = [...list.children].map(item => { const words = item.textContent; return [item, of(words.slice(words.indexOf(": ") + 1))]; });
    if (!found.some(([, thing]) => thing)) continue;
    led(list); for (const [item, thing] of found) showThing(item, "", thing);
  }
}
