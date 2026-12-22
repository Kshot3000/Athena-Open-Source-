// ATHENA-WORLD-1: country outlines, centres and name matching, all offline.
//
// Outlines are Natural Earth 1:50m (public domain) as packaged by
// world-atlas. A headline has no coordinates, so a news marker is placed at
// the centre of the first country the headline names, and says so.

// Outline name -> other names a headline or the owner may use. Countries
// whose name is also a common word, a person or a US state (Georgia, Jordan,
// Chad, Turkey) match only by the unambiguous names listed here.
const NAMES = {
  Afghanistan: "Afghan|Kabul|Taliban", Albania: "Albanian", Algeria: "Algerian|Algiers", Angola: "Angolan",
  Argentina: "Argentine|Argentinian|Buenos Aires", Armenia: "Armenian|Yerevan", Australia: "Australian|Sydney|Melbourne|Canberra",
  Austria: "Austrian|Vienna", Azerbaijan: "Azerbaijani|Baku", Bahrain: "Bahraini", Bangladesh: "Bangladeshi|Dhaka",
  Belarus: "Belarusian|Minsk", Belgium: "Belgian|Brussels", Benin: "", Bolivia: "Bolivian|La Paz",
  "Bosnia and Herz.": "Bosnia|Bosnian|Sarajevo", Botswana: "", Brazil: "Brazilian|Brasilia|Sao Paulo|São Paulo|Rio de Janeiro",
  Bulgaria: "Bulgarian|Sofia", "Burkina Faso": "Ouagadougou", Burundi: "", Cambodia: "Cambodian|Phnom Penh",
  Cameroon: "Cameroonian", Canada: "Canadian|Ottawa|Toronto|Vancouver", "Central African Rep.": "Central African Republic",
  Chad: "Chadian", Chile: "Chilean", China: "Chinese|Beijing|Shanghai", Colombia: "Colombian|Bogota|Bogotá",
  "Costa Rica": "Costa Rican", Croatia: "Croatian|Zagreb", Cuba: "Cuban|Havana", Cyprus: "Cypriot|Nicosia",
  Czechia: "Czech|Czech Republic|Prague", "Côte d'Ivoire": "Ivory Coast|Ivorian|Abidjan",
  "Dem. Rep. Congo": "DR Congo|DRC|Congolese|Kinshasa|Democratic Republic of the Congo|Goma", Congo: "Brazzaville",
  Denmark: "Danish|Copenhagen", Djibouti: "", "Dominican Rep.": "Dominican Republic|Santo Domingo", Ecuador: "Ecuadorian|Ecuadorean|Quito",
  Egypt: "Egyptian|Cairo", "El Salvador": "Salvadoran", Eritrea: "Eritrean", Estonia: "Estonian|Tallinn",
  eSwatini: "Eswatini", Ethiopia: "Ethiopian|Addis Ababa|Tigray", Fiji: "", Finland: "Finnish|Helsinki",
  France: "French|Paris|Marseille", Gabon: "", Gambia: "", Georgia: "Tbilisi", Germany: "German|Berlin|Munich|Hamburg",
  Ghana: "Ghanaian|Accra", Greece: "Greek|Athens", Greenland: "Nuuk", Guatemala: "Guatemalan", Guinea: "Conakry", Guyana: "",
  Haiti: "Haitian|Port-au-Prince", Honduras: "Honduran", "Hong Kong": "", Hungary: "Hungarian|Budapest",
  Iceland: "Icelandic|Reykjavik", India: "Indian|New Delhi|Delhi|Mumbai|Kashmir", Indonesia: "Indonesian|Jakarta|Sumatra|Bali",
  Iran: "Iranian|Tehran", Iraq: "Iraqi|Baghdad", Ireland: "Irish|Dublin", Israel: "Israeli|Jerusalem|Tel Aviv",
  Italy: "Italian|Rome|Milan|Sicily", Jamaica: "Jamaican", Japan: "Japanese|Tokyo|Osaka", Jordan: "Jordanian|Amman",
  Kazakhstan: "Kazakh|Astana", Kenya: "Kenyan|Nairobi", Kosovo: "Pristina", Kuwait: "Kuwaiti", Kyrgyzstan: "Kyrgyz|Bishkek",
  Laos: "Vientiane", Latvia: "Latvian|Riga", Lebanon: "Lebanese|Beirut|Hezbollah", Liberia: "Liberian", Libya: "Libyan|Tripoli",
  Lithuania: "Lithuanian|Vilnius", Macedonia: "North Macedonia|Skopje", Madagascar: "Antananarivo", Malawi: "",
  Malaysia: "Malaysian|Kuala Lumpur", Maldives: "", Mali: "Malian|Bamako", Mauritania: "", Mexico: "Mexican|Mexico City",
  Moldova: "Moldovan|Chisinau", Mongolia: "Mongolian|Ulaanbaatar", Montenegro: "", Morocco: "Moroccan|Rabat|Casablanca",
  Mozambique: "Maputo|Cabo Delgado", Myanmar: "Burmese|Yangon|Rohingya", Namibia: "", Nepal: "Nepali|Nepalese|Kathmandu",
  Netherlands: "Dutch|Amsterdam|The Hague", "New Zealand": "Auckland|Wellington", Nicaragua: "Nicaraguan|Managua",
  Niger: "Niamey", Nigeria: "Nigerian|Lagos|Abuja", "North Korea": "North Korean|Pyongyang|DPRK", Norway: "Norwegian|Oslo",
  Oman: "Omani|Muscat", Pakistan: "Pakistani|Islamabad|Karachi|Lahore", Palestine: "Palestinian|Palestinians|Gaza|West Bank|Hamas|Rafah",
  Panama: "Panamanian", "Papua New Guinea": "Port Moresby", Paraguay: "", Peru: "Peruvian|Lima",
  Philippines: "Filipino|Philippine|Manila|Mindanao", Poland: "Polish|Warsaw", Portugal: "Portuguese|Lisbon", "Puerto Rico": "",
  Qatar: "Qatari|Doha", Romania: "Romanian|Bucharest", Russia: "Russian|Moscow|Kremlin", Rwanda: "Rwandan|Kigali",
  "S. Sudan": "South Sudan|South Sudanese|Juba", "Saudi Arabia": "Saudi|Riyadh|Jeddah", Senegal: "Senegalese|Dakar",
  Serbia: "Serbian|Belgrade", "Sierra Leone": "Freetown", Singapore: "", Slovakia: "Slovak|Bratislava", Slovenia: "Ljubljana",
  Somalia: "Somali|Mogadishu|Al-Shabaab|al-Shabab", "South Africa": "South African|Johannesburg|Cape Town|Pretoria",
  "South Korea": "South Korean|Seoul", Spain: "Spanish|Madrid|Barcelona|Catalonia|Valencia", "Sri Lanka": "Sri Lankan|Colombo",
  Sudan: "Sudanese|Khartoum|Darfur|El Fasher", Sweden: "Swedish|Stockholm", Switzerland: "Swiss|Geneva|Zurich",
  Syria: "Syrian|Damascus|Aleppo", Taiwan: "Taiwanese|Taipei", Tajikistan: "Dushanbe", Tanzania: "Tanzanian|Dar es Salaam|Zanzibar",
  Thailand: "Thai|Bangkok", "Timor-Leste": "East Timor", Togo: "", Tunisia: "Tunisian|Tunis",
  Turkey: "Turkish|Türkiye|Turkiye|Ankara|Istanbul", Turkmenistan: "", Uganda: "Ugandan|Kampala",
  Ukraine: "Ukrainian|Kyiv|Kiev|Kharkiv|Odesa|Donetsk|Zelensky|Zelenskyy", "United Arab Emirates": "UAE|Emirati|Dubai|Abu Dhabi",
  "United Kingdom": "UK|Britain|British|England|English Channel|Scotland|Scottish|Wales|London|Northern Ireland",
  "United States of America": "United States|US|U.S.|USA|American|Washington|White House|New York|California|Texas|Florida|Alaska|Hawaii|Trump",
  Uruguay: "Montevideo", Uzbekistan: "Uzbek|Tashkent", Vanuatu: "", Vatican: "Pope", Venezuela: "Venezuelan|Caracas",
  Vietnam: "Vietnamese|Hanoi", Yemen: "Yemeni|Houthi|Houthis|Sanaa", Zambia: "Zambian", Zimbabwe: "Zimbabwean|Harare",
};
const AMBIGUOUS = new Set(["Georgia", "Jordan", "Chad"]);
const SPOKEN = {
  "United States of America": "the United States", "Dem. Rep. Congo": "the Democratic Republic of Congo", "S. Sudan": "South Sudan",
  "Central African Rep.": "the Central African Republic", "Dominican Rep.": "the Dominican Republic", "Bosnia and Herz.": "Bosnia and Herzegovina",
  "United Kingdom": "the United Kingdom", "United Arab Emirates": "the United Arab Emirates", Netherlands: "the Netherlands",
  Philippines: "the Philippines", Macedonia: "North Macedonia", eSwatini: "Eswatini", Maldives: "the Maldives", Gambia: "the Gambia",
};

const escape = text => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const lookup = new Map();
for (const [country, others] of Object.entries(NAMES)) {
  const all = others ? others.split("|") : [];
  if (!AMBIGUOUS.has(country)) all.push(country);
  for (const name of all) lookup.set(name, country);
}
const alternatives = [...lookup.keys()].sort((a, b) => b.length - a.length).map(escape).join("|");
// Case-sensitive on purpose: "us" and "polish" are words, "US" and "Polish" are not.
const mention = new RegExp(`(?<![\\p{L}\\p{N}])(?:${alternatives})(?![\\p{L}\\p{N}])`, "u");
const spokenLookup = new Map([...lookup].map(([name, country]) => [name.toLowerCase(), country]));
for (const name of AMBIGUOUS) spokenLookup.set(name.toLowerCase(), name);
for (const [name, country] of [["america", "United States of America"], ["burma", "Myanmar"], ["bosnia", "Bosnia and Herz."]]) spokenLookup.set(name, country);

/** The first country a headline names, or null. */
export function countryIn(text) {
  const hit = mention.exec(String(text ?? ""));
  return hit ? lookup.get(hit[0]) : null;
}
/** The country the owner typed ("japan", "the UK"), or null. */
export function countryNamed(text) {
  const name = String(text ?? "").trim().toLowerCase().replace(/^the\s+/, "").replace(/[?.!]+$/, "");
  return spokenLookup.get(name) ?? null;
}
const ALSO = new Set(["uk", "britain", "us", "u.s.", "usa", "united states", "america", "uae", "drc", "dr congo", "democratic republic of the congo", "ivory coast", "czech republic", "dominican republic",
  "north macedonia", "south sudan", "east timor", "türkiye", "turkiye", "dprk", "eswatini", "burma", "bosnia", "bosnia and herzegovina", "central african republic"]);
/** A country by its own name, so that "Tokyo" stays a city. */
export function countryCalled(text) {
  const name = String(text ?? "").trim().toLowerCase().replace(/^the\s+/, ""), country = countryNamed(name);
  return country && (ALSO.has(name) || country.toLowerCase() === name) ? country : null;
}
// The map shortens the names of islands and territories; people don't.
const LONGER = [[/^S\. Geo\. and the Is\.$/, "South Georgia and the South Sandwich Islands"], [/^St\. Vin\. and Gren\.$/, "Saint Vincent and the Grenadines"], [/^Fr\. S\. Antarctic Lands$/, "the French Southern and Antarctic Lands"],
  [/^Br\. Indian Ocean Ter\.$/, "the British Indian Ocean Territory"], [/^Indian Ocean Ter\.$/, "the Australian Indian Ocean Territories"], [/^Heard I\. and/, "Heard Island and"],
  [/^Fr\. /, "French "], [/^N\. /, "Northern "], [/^Eq\. /, "Equatorial "], [/^W\. /, "Western "], [/^St\. /, "Saint "], [/ Barb\.$/, " Barbuda"], [/ Is\.$/, " Islands"]];
export const spokenCountry = country => SPOKEN[country] ?? LONGER.reduce((name, [short, long]) => name.replace(short, long), country).replace(/^(?=.* Islands$)(?!the |.* and )/, "the ");

/** Decode the TopoJSON arcs into [lon, lat] lines. */
export function decodeArcs(topology) {
  const { scale, translate } = topology.transform;
  return topology.arcs.map(arc => {
    let x = 0, y = 0;
    return arc.map(([dx, dy]) => {
      x += dx; y += dy;
      return [x * scale[0] + translate[0], y * scale[1] + translate[1]];
    });
  });
}

/** Coast lines belong to one country, borders to two. */
export function outlines(topology) {
  const uses = new Map();
  const count = arcs => { for (const arc of arcs) Array.isArray(arc) ? count(arc) : uses.set(arc < 0 ? ~arc : arc, (uses.get(arc < 0 ? ~arc : arc) ?? 0) + 1); };
  for (const shape of topology.objects.countries.geometries) count(shape.arcs ?? []);
  const lines = decodeArcs(topology), coast = [], border = [];
  lines.forEach((line, index) => (uses.get(index) > 1 ? border : coast).push(line));
  return { coast, border };
}

/** One ring of the map in one piece. */
export function ringOf(ids, arcs) {
  const ring = [];
  for (const id of ids) {
    const line = id < 0 ? [...arcs[~id]].reverse() : arcs[id];
    ring.push(...(ring.length ? line.slice(1) : line));
  }
  // A ring that crosses 180 degrees jumps from one edge of the map to the
  // other; carry the turn along so the shape stays in one piece.
  let turn = 0;
  const whole = ring.map(([lon, lat], i) => {
    const step = i ? lon - ring[i - 1][0] : 0;
    if (step > 180) turn -= 360; else if (step < -180) turn += 360;
    return [lon + turn, lat];
  });
  // Antarctica goes all the way round, so it closes at the pole.
  const first = whole[0], last = whole.at(-1);
  return Math.abs(last[0] - first[0]) > 300 ? [...whole, [last[0], -90], [first[0], -90], first] : whole;
}
function centroid(ring) {
  let area = 0, x = 0, y = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const cross = ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
    area += cross; x += (ring[j][0] + ring[i][0]) * cross; y += (ring[j][1] + ring[i][1]) * cross;
  }
  return { area: Math.abs(area / 2), lon: area ? x / (3 * area) : ring[0][0], lat: area ? y / (3 * area) : ring[0][1] };
}

/** Map of country -> { lat, lon, span } at the centre of its largest part. */
export function countryCentres(topology) {
  const arcs = decodeArcs(topology), centres = new Map();
  for (const shape of topology.objects.countries.geometries) {
    const polygons = shape.type === "Polygon" ? [shape.arcs] : shape.type === "MultiPolygon" ? shape.arcs : [];
    // Every ring, because Antarctica's coast is stored as its second one.
    const best = polygons.flat().map(ring => centroid(ringOf(ring, arcs))).sort((a, b) => b.area - a.area)[0];
    if (best) centres.set(shape.properties.name, { lat: best.lat, lon: ((best.lon + 540) % 360) - 180, span: Math.sqrt(best.area) });
  }
  return centres;
}
