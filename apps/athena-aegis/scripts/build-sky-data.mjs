// Rebuilds ui/vendor/sky from the published packages:
//   npm pack astronomy-engine@2.1.19 d3-celestial@0.7.35   (unpack each)
//   node scripts/build-sky-data.mjs <d3-celestial dir> <tz dir with zone.tab and tzdata.zi>
//   npx esbuild@0.28.2 scripts/sky-astronomy.entry.mjs --bundle --minify --format=esm --legal-comments=none --outfile=ui/vendor/sky/astronomy.min.js
// then put the licence banner back on line 1 of astronomy.min.js.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [celestial, tz] = process.argv.slice(2);
const read = name => JSON.parse(readFileSync(join(celestial, "data", name), "utf8"));
const round = (n, places) => Number(Number(n).toFixed(places));

const names = read("starnames.json");
const stars = read("stars.6.json").features.sort((a, b) => a.properties.mag - b.properties.mag);
// ra, dec (degrees, J2000), magnitude, colour index B-V; brightest first.
const catalogue = stars.flatMap(({ geometry: { coordinates: [ra, dec] }, properties: { mag, bv } }) =>
  [round((ra + 360) % 360, 2), round(dec, 2), round(mag, 2), round(bv || 0.6, 2)]);
const named = [];
stars.forEach((star, index) => {
  const known = names[star.id];
  if (known?.name && star.properties.mag < 3.6) named.push([index, known.name, known.c]);
});

const figures = {};
for (const { id, geometry } of read("constellations.lines.json").features)
  (figures[id] ??= []).push(...geometry.coordinates.map(line => line.flatMap(([ra, dec]) => [round((ra + 360) % 360, 2), round(dec, 2)])));
const constellations = {};
for (const { id, properties } of read("constellations.json").features)
  constellations[id] ??= { name: properties.name.replace(/ (Caput|Cauda)$/, ""), en: properties.en, rank: Number(properties.rank), lines: figures[id] ?? [] };

// One city per time zone, and the older zone names that point at it.
const degrees = text => {
  const [, sign, digits] = /^([+-])(\d+)$/.exec(text);
  const whole = digits.length % 2 ? 3 : 2, d = Number(digits.slice(0, whole)), m = Number(digits.slice(whole, whole + 2)), s = Number(digits.slice(whole + 2) || 0);
  return round((sign === "-" ? -1 : 1) * (d + m / 60 + s / 3600), 2);
};
const zones = {};
for (const line of readFileSync(join(tz, "zone.tab"), "utf8").split("\n")) {
  if (!line || line.startsWith("#")) continue;
  const [, at, zone] = line.split("\t"), [, lat, lon] = /^([+-]\d+)([+-]\d+)$/.exec(at);
  zones[zone] = [degrees(lat), degrees(lon)];
}
const aliases = {};
for (const line of readFileSync(join(tz, "tzdata.zi"), "utf8").split("\n")) {
  const [kind, target, alias] = line.split(" ");
  if (kind === "L" && zones[target] && !zones[alias]) aliases[alias] = target;
}
// Only the pages that draw a sky read the stars; the names and cities are read at every start.
writeFileSync(new URL("../ui/vendor/sky/star-data.mjs", import.meta.url),
  "/* Stars, four numbers each: right ascension and declination in degrees, magnitude, B-V color. d3-celestial 0.7.35, Copyright (c) 2015 Olaf Frohn, BSD-3-Clause, see LICENSE. Built by scripts/build-sky-data.mjs. */\n" + `export const STARS=${JSON.stringify(catalogue)};\n`);
writeFileSync(new URL("../ui/vendor/sky/sky-data.mjs", import.meta.url),
  "/* Names of stars and figures: d3-celestial 0.7.35, Copyright (c) 2015 Olaf Frohn, BSD-3-Clause, see LICENSE. Cities: IANA tz zone.tab, public domain. Built by scripts/build-sky-data.mjs. */\n" +
  Object.entries({ NAMED_STARS: named.map(([at, ...rest]) => [at, ...rest, ...catalogue.slice(at * 4, at * 4 + 3)]), CONSTELLATIONS: constellations, ZONES: zones, ZONE_ALIASES: aliases })
    .map(([key, value]) => `export const ${key}=${JSON.stringify(value)};\n`).join(""));
console.log(stars.length, named.length, Object.keys(constellations).length, Object.keys(zones).length, Object.keys(aliases).length);
