// WORLD-SEAS-1: oceans, seas, deserts and mountain ranges by name. The place
// search knows towns, so "the Red Sea" came back as "Red Sea Hills". These are
// the well-known ones, with the middle of each and how high to stand above it.

/** name | latitude | longitude | height in thousands of km | other names */
const REGIONS = `
Pacific Ocean|0|-155|17
Atlantic Ocean|8|-32|16
Indian Ocean|-18|78|14
Arctic Ocean|82|0|8
Southern Ocean|-65|60|11|antarctic ocean
Mediterranean Sea|36|17|4.6|mediterranean
Red Sea|20.3|38.4|3
Black Sea|43.2|34.5|1.9
Caspian Sea|41.6|50.8|2
Dead Sea|31.5|35.5|.25
Baltic Sea|58.5|20|2.4
North Sea|56|3.2|1.9
Caribbean Sea|15|-75|4.6|caribbean
Gulf of Mexico|25|-90|3.2|gulf of america
Persian Gulf|26.7|51.8|1.9|arabian gulf
Gulf of Aden|12.3|47.8|1.9
Arabian Sea|15|64|5
Bay of Bengal|14.5|88|4.4
South China Sea|13|114.5|4.6
East China Sea|29.5|125|3
Yellow Sea|36|123|2.4
Sea of Japan|40|135|3|east sea
Sea of Okhotsk|54|149|3.4
Bering Sea|58|-178|4.2
Coral Sea|-18|155|4.6
Tasman Sea|-39|161|4.6
Great Barrier Reef|-18.6|147.8|2.4
Adriatic Sea|43|15.2|1.6
Aegean Sea|38.6|25|1.3
Ionian Sea|37.8|18.8|1.5
Tyrrhenian Sea|40|12.2|1.5
Irish Sea|53.8|-5|.8
Norwegian Sea|68|3|3.2
Barents Sea|74|37|3.2
Hudson Bay|60|-86|3.2
English Channel|50.2|-1|1|the channel
Bay of Biscay|45.2|-4.5|1.7
Strait of Gibraltar|36|-5.6|.25
Strait of Hormuz|26.5|56.4|.6
Bosphorus|41.1|29.05|.12|bosporus
Suez Canal|30.6|32.4|.4
Panama Canal|9.1|-79.7|.2
Great Lakes|45|-83.5|2.6|the great lakes
Lake Superior|47.6|-87.6|1.1
Lake Michigan|43.9|-87|1.1
Lake Victoria|-1.1|33|.8
Lake Baikal|53.6|108.2|1.4
Great Salt Lake|41.1|-112.5|.4
Sahara|23.5|11|6.5|sahara desert
Gobi Desert|42.6|103.5|2.8|gobi
Kalahari Desert|-23.5|22|2.2|kalahari
Namib Desert|-23.6|15|1.7|namib
Atacama Desert|-24|-69.2|1.8|atacama
Mojave Desert|35|-116|.9|mojave
Arabian Desert|21.5|48.5|3.4|empty quarter|rub al khali
Himalayas|29.2|84.5|3|himalaya|the himalaya mountains
Alps|46.4|9.6|1.4|swiss alps
Andes|-19|-68.5|6.5|andes mountains
Rocky Mountains|43.5|-110|4|rockies
Appalachian Mountains|38.6|-79.5|2.4|appalachians
Ural Mountains|60|59.5|3.4|urals
Pyrenees|42.7|.7|.8
Carpathian Mountains|47.4|24.5|1.6|carpathians
Caucasus Mountains|42.9|44|1.5|caucasus
Atlas Mountains|32|-4.5|1.8
Amazon Rainforest|-4.5|-62.5|4.6|amazon|the amazon jungle|amazon jungle
Congo Rainforest|0|23|3.4|congo basin
Siberia|63|105|7
Scandinavia|64|16|3.6
Antarctica|-84|20|9|south pole
Arctic|84|0|8|north pole
Polynesia|-16|-155|7.5
Middle East|29|45|5.4
Sahel|15|8|6
Patagonia|-46|-71|3.4
Bermuda Triangle|26|-70|3.4
Galapagos Islands|-.6|-90.7|.8|galapagos
Hawaii|20.6|-157|1.2|hawaiian islands
`.trim().split("\n").map(line => { const [title, lat, lon, height, ...also] = line.split("|"); return { title, lat: Number(lat), lon: Number(lon), height: Number(height) * 1e6, names: [title.toLowerCase(), ...also] }; });
const plain = name => String(name ?? "").toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/^the /, "").replace(/\s+/g, " ").trim();

const WITH_THE = /\b(?:Ocean|Sea|Gulf|Strait|Canal|Lakes|Desert|Mountains|Rainforest|Triangle|Reef|Islands|Channel)\b|^(?:Bay of|Himalayas|Alps|Andes|Pyrenees|Sahara|Sahel|Arctic|Middle East|Bosphorus)/;
/** {title, named, lat, lon, height} of a sea, desert or range, or null. `named` is how she says it. */
export function regionCalled(name) {
  const said = plain(name), found = said && REGIONS.find(region => region.names.some(known => plain(known) === said));
  return found ? { title: found.title, named: `${WITH_THE.test(found.title) ? "the " : ""}${found.title}`, lat: found.lat, lon: found.lon, height: found.height } : null;
}
export const regionNames = () => REGIONS.map(region => region.title);
