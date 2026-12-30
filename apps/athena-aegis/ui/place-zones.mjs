/**
 * WORLD-TIMES-1: which clock a place goes by. Cities come from the device's own
 * time zone list. Here are the places it files under another name or not at
 * all: countries, states and provinces, and the cities people say most.
 * "What time is it in Florida" had no answer before. Pure data and lookups.
 */
const LIST = Object.freeze({ __proto__: null,
  // ---- North America ----
  "America/New_York": "new york city, new york state, nyc, manhattan, brooklyn, boston, miami, atlanta, washington, washington dc, washington d.c., philadelphia, pittsburgh, orlando, tampa, jacksonville, fort lauderdale, charlotte, raleigh, baltimore, buffalo, cleveland, columbus, cincinnati, savannah, knoxville, richmond, connecticut, delaware, florida, kentucky, maine, maryland, massachusetts, new hampshire, new jersey, north carolina, ohio, pennsylvania, rhode island, south carolina, vermont, virginia, west virginia",
  "America/Detroit": "michigan", "America/Indiana/Indianapolis": "indiana",
  "America/Chicago": "dallas, houston, austin, san antonio, fort worth, nashville, memphis, new orleans, minneapolis, st paul, st louis, st. louis, kansas city, milwaukee, madison, omaha, des moines, oklahoma city, tulsa, birmingham alabama, little rock, alabama, arkansas, illinois, iowa, kansas, louisiana, minnesota, mississippi, missouri, nebraska, north dakota, oklahoma, south dakota, tennessee, texas, wisconsin",
  "America/Denver": "salt lake city, albuquerque, santa fe, el paso, colorado springs, colorado, montana, new mexico, utah, wyoming", "America/Boise": "idaho",
  "America/Phoenix": "arizona, tucson, scottsdale",
  "America/Los_Angeles": "la, l.a., california, san francisco, san jose, san diego, oakland, sacramento, silicon valley, hollywood, las vegas, vegas, reno, seattle, spokane, portland, nevada, oregon, washington state",
  "America/Anchorage": "alaska", "Pacific/Honolulu": "hawaii, maui", "America/Puerto_Rico": "san juan",
  "America/Toronto": "montreal, ottawa, quebec, quebec city, ontario", "America/Winnipeg": "manitoba", "America/Regina": "saskatchewan, saskatoon", "America/Edmonton": "calgary, alberta, banff", "America/Vancouver": "british columbia, victoria bc",
  "America/Halifax": "nova scotia, new brunswick, prince edward island, bermuda", "America/St_Johns": "newfoundland", "America/Whitehorse": "yukon",
  "America/Mexico_City": "mexico, guadalajara, puerto vallarta", "America/Cancun": "tulum, playa del carmen, cozumel", "America/Mazatlan": "cabo, cabo san lucas",
  // ---- Central and South America ----
  "America/Costa_Rica": "san jose costa rica", "America/Havana": "cuba", "America/Santo_Domingo": "the dominican republic, dominican republic, punta cana", "America/Port-au-Prince": "haiti", "America/Nassau": "the bahamas, bahamas",
  "America/Port_of_Spain": "trinidad, trinidad and tobago", "America/Tegucigalpa": "honduras", "America/Managua": "nicaragua", "America/Guayaquil": "ecuador, quito",
  "America/Bogota": "colombia, medellin, cartagena", "America/Caracas": "venezuela", "America/Lima": "peru, cusco, machu picchu", "America/La_Paz": "bolivia", "America/Santiago": "chile", "America/Asuncion": "paraguay", "America/Montevideo": "uruguay",
  "America/Argentina/Buenos_Aires": "argentina, buenos aires", "America/Sao_Paulo": "brazil, rio, rio de janeiro, brasilia",
  // ---- Europe ----
  "Europe/London": "england, the uk, uk, united kingdom, the united kingdom, britain, great britain, scotland, wales, northern ireland, edinburgh, glasgow, manchester, liverpool, belfast, cardiff", "Europe/Dublin": "ireland", "Atlantic/Reykjavik": "iceland",
  "Europe/Lisbon": "portugal, porto", "Atlantic/Canary": "the canary islands, canary islands, tenerife, gran canaria", "Europe/Madrid": "spain, barcelona, valencia, seville, ibiza, mallorca",
  "Europe/Paris": "france, nice, lyon, marseille", "Europe/Brussels": "belgium", "Europe/Amsterdam": "netherlands, the netherlands, holland, rotterdam", "Europe/Berlin": "germany, munich, frankfurt, hamburg, cologne", "Europe/Zurich": "switzerland, geneva", "Europe/Vienna": "austria",
  "Europe/Rome": "italy, milan, venice, naples, florence, sicily", "Europe/Copenhagen": "denmark", "Europe/Oslo": "norway", "Europe/Stockholm": "sweden", "Europe/Helsinki": "finland, lapland", "Europe/Tallinn": "estonia", "Europe/Riga": "latvia", "Europe/Vilnius": "lithuania",
  "Europe/Warsaw": "poland, krakow", "Europe/Prague": "the czech republic, czech republic, czechia", "Europe/Bratislava": "slovakia", "Europe/Budapest": "hungary", "Europe/Ljubljana": "slovenia", "Europe/Zagreb": "croatia, dubrovnik, split croatia", "Europe/Sarajevo": "bosnia", "Europe/Belgrade": "serbia", "Europe/Podgorica": "montenegro", "Europe/Skopje": "north macedonia, macedonia", "Europe/Tirane": "albania, tirana",
  "Europe/Athens": "greece, crete, santorini", "Europe/Bucharest": "romania", "Europe/Sofia": "bulgaria", "Europe/Chisinau": "moldova", "Europe/Kyiv": "ukraine, kyiv, kiev, lviv, odesa, odessa", "Europe/Minsk": "belarus", "Europe/Istanbul": "turkey, ankara, antalya", "Europe/Moscow": "st petersburg, saint petersburg", "Asia/Nicosia": "cyprus",
  // ---- Asia ----
  "Asia/Tokyo": "japan, osaka, kyoto", "Asia/Seoul": "south korea, korea, busan", "Asia/Pyongyang": "north korea", "Asia/Shanghai": "china, beijing, shenzhen, guangzhou, wuhan", "Asia/Hong_Kong": "hong kong", "Asia/Taipei": "taiwan", "Asia/Ulaanbaatar": "mongolia",
  "Asia/Kolkata": "india, mumbai, delhi, new delhi, bangalore, bengaluru, chennai, hyderabad, kolkata, pune, goa", "Asia/Karachi": "pakistan, lahore, islamabad", "Asia/Dhaka": "bangladesh", "Asia/Colombo": "sri lanka", "Asia/Kathmandu": "nepal, kathmandu", "Asia/Thimphu": "bhutan", "Asia/Kabul": "afghanistan", "Asia/Yangon": "myanmar, burma, yangon",
  "Asia/Bangkok": "thailand, phuket, chiang mai", "Asia/Ho_Chi_Minh": "vietnam, hanoi, ho chi minh city, saigon", "Asia/Phnom_Penh": "cambodia", "Asia/Vientiane": "laos", "Asia/Kuala_Lumpur": "malaysia", "Asia/Manila": "philippines, the philippines, cebu", "Asia/Jakarta": "indonesia", "Asia/Makassar": "bali",
  "Asia/Tashkent": "uzbekistan", "Asia/Almaty": "kazakhstan", "Asia/Bishkek": "kyrgyzstan", "Asia/Dushanbe": "tajikistan", "Asia/Ashgabat": "turkmenistan", "Asia/Tbilisi": "tbilisi", "Asia/Yerevan": "armenia", "Asia/Baku": "azerbaijan",
  "Asia/Dubai": "abu dhabi, the uae, uae, united arab emirates, the united arab emirates, oman", "Asia/Riyadh": "saudi arabia, mecca, jeddah, yemen", "Asia/Qatar": "qatar, doha", "Asia/Kuwait": "kuwait", "Asia/Bahrain": "bahrain", "Asia/Tehran": "iran", "Asia/Baghdad": "iraq", "Asia/Jerusalem": "israel, tel aviv", "Asia/Amman": "jordan", "Asia/Beirut": "lebanon", "Asia/Damascus": "syria",
  // ---- Africa ----
  "Africa/Cairo": "egypt", "Africa/Lagos": "nigeria, abuja", "Africa/Accra": "ghana", "Africa/Abidjan": "ivory coast, the ivory coast", "Africa/Dakar": "senegal", "Africa/Casablanca": "morocco, marrakech, marrakesh", "Africa/Algiers": "algeria", "Africa/Tunis": "tunisia", "Africa/Tripoli": "libya", "Africa/Khartoum": "sudan", "Africa/Addis_Ababa": "ethiopia", "Africa/Mogadishu": "somalia",
  "Africa/Nairobi": "kenya", "Africa/Kampala": "uganda", "Africa/Dar_es_Salaam": "tanzania, zanzibar", "Africa/Kigali": "rwanda", "Africa/Lusaka": "zambia", "Africa/Harare": "zimbabwe", "Africa/Maputo": "mozambique", "Africa/Luanda": "angola", "Africa/Windhoek": "namibia", "Africa/Gaborone": "botswana", "Africa/Douala": "cameroon", "Africa/Johannesburg": "south africa, cape town, durban, pretoria", "Indian/Antananarivo": "madagascar", "Indian/Mauritius": "mauritius", "Indian/Maldives": "the maldives, maldives",
  // ---- Oceania ----
  "Australia/Sydney": "new south wales, canberra", "Australia/Melbourne": "victoria australia", "Australia/Brisbane": "queensland, gold coast, the gold coast, cairns", "Australia/Perth": "western australia", "Australia/Adelaide": "south australia", "Australia/Darwin": "northern territory", "Australia/Hobart": "tasmania",
  "Pacific/Auckland": "new zealand, wellington, christchurch, queenstown", "Pacific/Fiji": "fiji", "Pacific/Port_Moresby": "papua new guinea", "Pacific/Apia": "samoa", "Pacific/Tongatapu": "tonga", "Pacific/Tahiti": "tahiti", "Pacific/Guam": "guam",
});
const PLACES = new Map(Object.entries(LIST).flatMap(([zone, names]) => names.split(", ").map(name => [name, zone])));

/** Nearly all of it has one time; what is told beside it, so nobody in the other part is an hour off. */
const PARTS = Object.freeze({ __proto__: null,
  texas: "The far west of Texas, around El Paso, is an hour behind that.", florida: "The western Panhandle of Florida, around Pensacola, is an hour behind that.", tennessee: "The east of Tennessee, around Knoxville, is an hour ahead of that.", kentucky: "The west of Kentucky, around Bowling Green, is an hour behind that.",
  indiana: "The corners of Indiana around Gary and Evansville are an hour behind that.", nebraska: "The west of Nebraska is an hour behind that.", "south dakota": "The west of South Dakota, around Rapid City, is an hour behind that.", "north dakota": "The southwest of North Dakota is an hour behind that.", idaho: "The north of Idaho, around Coeur d'Alene, is an hour behind that.",
  mexico: "That is Mexico City. Cancún and the northwest have another time.", brazil: "That is São Paulo and Rio. The west, around Manaus, is an hour behind.", indonesia: "That is Jakarta. Bali is an hour ahead.",
  spain: "The Canary Islands are an hour behind that.", portugal: "The Azores are an hour behind that.",
});
const AMERICA = [["Eastern (New York)", "America/New_York"], ["Central (Chicago)", "America/Chicago"], ["Mountain (Denver)", "America/Denver"], ["Pacific (Los Angeles)", "America/Los_Angeles"], ["Alaska", "America/Anchorage"], ["Hawaii", "Pacific/Honolulu"]];
/** Places with several times and no main one: each is told. */
const WIDE = Object.freeze({ __proto__: null, us: AMERICA, usa: AMERICA, "united states": AMERICA, "united states of america": AMERICA, america: AMERICA, states: AMERICA,
  canada: [["Halifax", "America/Halifax"], ["Toronto", "America/Toronto"], ["Winnipeg", "America/Winnipeg"], ["Calgary", "America/Edmonton"], ["Vancouver", "America/Vancouver"]],
  australia: [["Sydney and Melbourne", "Australia/Sydney"], ["Brisbane", "Australia/Brisbane"], ["Adelaide", "Australia/Adelaide"], ["Perth", "Australia/Perth"]],
  russia: [["Moscow", "Europe/Moscow"], ["Yekaterinburg", "Asia/Yekaterinburg"], ["Novosibirsk", "Asia/Novosibirsk"], ["Vladivostok", "Asia/Vladivostok"]],
  georgia: [["Georgia, the state", "America/New_York"], ["Georgia, the country", "Asia/Tbilisi"]],
});
export const wideOf = place => WIDE[plain(place).replace(/^the /, "")] ?? null;
/** The note for "Texas", and for a town there that no list knows; none for Dallas. */
export function partsOf(place) {
  const said = plain(place), last = said.split(/,? /);
  if (PARTS[said]) return PARTS[said];
  if (zoneOf(said) || last.length < 2) return "";
  const region = [1, 2].map(n => last.slice(-n).join(" ")).map(each => SHORT[each] ?? each).find(each => PARTS[each]), town = region && said.replace(/,? [a-z]+$/, "");
  return region && !(zoneOf(town) && sameLand(zoneOf(town), "us") === sameLand(zoneOf(region), "us")) ? PARTS[region] : "";
}
/** Names of places that are names of people too: "call Jordan" is about a person, "call him in Jordan" is not. */
export const PEOPLE = new Set(["jordan", "chad", "georgia", "virginia", "carolina", "victoria", "austin", "madison", "charlotte", "sofia", "florence", "savannah", "adelaide", "santiago"]);

const plain = place => String(place ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’‘]/g, "'").toLowerCase().replace(/^in /, "").replace(/\s+/g, " ").trim();
let cities = null;
/** "Europe/London" for "london" or "England", else null. */
export function zoneOf(place) {
  const said = plain(place);
  cities ??= new Map((Intl.supportedValuesOf?.("timeZone") ?? []).filter(zone => /^(?:Africa|America|Asia|Atlantic|Australia|Europe|Indian|Pacific)\//.test(zone)).map(zone => [zone.split("/").at(-1).replaceAll("_", " ").toLowerCase(), zone]));
  return PLACES.get(said) ?? cities.get(said) ?? null;
}

const SHORT = Object.freeze({ __proto__: null, al: "alabama", ak: "alaska", az: "arizona", ar: "arkansas", ca: "california", co: "colorado", ct: "connecticut", de: "delaware", fl: "florida", ga: "georgia", hi: "hawaii", id: "idaho", il: "illinois", in: "indiana", ia: "iowa", ks: "kansas", ky: "kentucky", la: "louisiana", me: "maine", md: "maryland", ma: "massachusetts", mi: "michigan", mn: "minnesota", ms: "mississippi", mo: "missouri", mt: "montana", ne: "nebraska", nv: "nevada", nh: "new hampshire", nj: "new jersey", nm: "new mexico", ny: "new york", nc: "north carolina", nd: "north dakota", oh: "ohio", ok: "oklahoma", or: "oregon", pa: "pennsylvania", ri: "rhode island", sc: "south carolina", sd: "south dakota", tn: "tennessee", tx: "texas", ut: "utah", vt: "vermont", va: "virginia", wa: "washington state", washington: "washington state", wv: "west virginia", wi: "wisconsin", wy: "wyoming" });
/** Regions with a second time: a town with a zone of its own keeps it there. */
const DIVIDED = new Set([...Object.keys(PARTS), "oregon", "kansas", "michigan", "ontario", "british columbia"]);
const LITTLE = /\b(?:in|to|from|at|on|for|my|our|the|and|or|a|an|is|it|when|if|what|time|here|there|right|now)\b/;
/**
 * The same with the state or country behind a town: "Austin, Texas", "Paris
 * Texas", "Springfield Illinois", "Portland OR". The region decides, since
 * there is a Paris in Texas and a Birmingham in Alabama.
 */
export function placeZone(place) {
  const said = plain(place), whole = zoneOf(said);
  if (whole) return whole;
  const comma = /^([a-z .'-]{2,30}), ?([a-z .'-]{2,30})$/.exec(said), words = said.split(" ");
  const cuts = comma ? [[comma[1], comma[2]]] : [1, 2, 3].filter(n => n < words.length).map(n => [words.slice(0, -n).join(" "), words.slice(-n).join(" ")]);
  for (const [town, last] of cuts) {
    if (LITTLE.test(town)) continue;
    const region = SHORT[last] ?? last, own = zoneOf(town);
    // "Cook this with me" is not in Maine: letters alone count behind a comma or a town that is known.
    if (!comma && !own && (SHORT[last] === region && last.length === 2 || town.split(" ").length > 2)) continue;
    const wide = region === "georgia" ? [["", "America/New_York"], ["", "Asia/Tbilisi"]] : wideOf(region);
    // "Sydney, Australia" is one of several; a town that isn't known there could have any of them.
    if (wide) { if (own && (wide.some(([, zone]) => zone === own) || region !== "georgia" && sameLand(own, region))) return own; if (region === "georgia") return "America/New_York"; continue; }
    const zone = zoneOf(region);
    if (!zone) continue;
    return own && DIVIDED.has(region) && ["us", "canada"].some(land => sameLand(own, land) && sameLand(zone, land)) ? own : zone;
  }
  return null;
}
const LANDS = { us: /^(?:America\/(?:New_York|Detroit|Indiana|Kentucky|Chicago|Menominee|North_Dakota|Denver|Boise|Phoenix|Los_Angeles|Anchorage|Juneau|Sitka|Nome)|Pacific\/Honolulu)/, canada: /^America\/(?:Halifax|Toronto|Winnipeg|Regina|Edmonton|Vancouver|St_Johns|Whitehorse|Moncton)/, australia: /^Australia\//, russia: /^(?:Europe\/(?:Moscow|Samara|Volgograd|Kaliningrad)|Asia\/(?:Yekaterinburg|Omsk|Novosibirsk|Krasnoyarsk|Irkutsk|Yakutsk|Vladivostok|Magadan|Kamchatka))/ };
const sameLand = (zone, land) => (LANDS[land] ?? (WIDE[land.replace(/^the /, "")] === AMERICA ? LANDS.us : /^$/)).test(zone);

/** "London", "the UK", "LA", "Austin, Texas". */
export const titled = place => place.replace(/^in /i, "").replace(/(?<![\p{L}'])(?!of\b|the\b|and\b)\p{L}/gu, letter => letter.toUpperCase()).replace(/\b(?:Uk|Nyc|Dc|Usa|Uae|La|Us|Bc)$/, word => word.toUpperCase()).replace(/(, ?| )([A-Z][a-z])$/, (all, gap, two) => SHORT[two.toLowerCase()] ? gap + two.toUpperCase() : all);
