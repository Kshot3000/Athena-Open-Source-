// SHEET-MUSIC-1: the hymns and carols of the Sheet music page.
//
//   pip install pyarrow
//   python3 -c "import json,sys,pyarrow.parquet as p;json.dump([r['abc'] for r in p.read_table(sys.argv[1]).to_pylist()],open(sys.argv[2],'w'))" train.parquet all.json
//   node scripts/build-songbook.mjs train.parquet all.json
//
// The scores are the Open Hymnal Project's (openhymnal.org, Brian J. Dumont),
// taken from the copy at huggingface.co/datasets/noahtye/openhymnal, revision
// 860c019a313f4ac34339ec780e6aa21a6fcfbb25, checked by the sum below. A score
// is taken only when it says of itself "copyright: public domain" and is named
// in TAKE. TAKE leaves out what may still be protected somewhere: Finlandia
// (Sibelius died in 1957), Vaughan Williams (1958), The Old Rugged Cross
// (Bennard, 1958), and settings printed first in 1931 or later.
//
// ui/assets/songbook/songs.abc is written by hand and only read here.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SUM = "2f31799c629cd365813535a70703557f2a257c564b6e43ed31a0531d0ceacd4f", ui = join(dirname(fileURLToPath(import.meta.url)), "..", "ui"), [pack, all] = process.argv.slice(2);
if (!all) { console.error("usage: node scripts/build-songbook.mjs <parquet> <json>"); process.exit(2); }
if (createHash("sha256").update(readFileSync(pack)).digest("hex") !== SUM) throw new Error("this is not the file the songbook was built from");

const TAKE = {
  christmas: ["Silent Night", "O Come, All Ye Faithful", "Joy to the World", "Hark! The Herald Angels Sing", "The First Noel", "O Little Town of Bethlehem", "Away In A Manger", "Angels We Have Heard On High", "What Child Is This?", "God Rest Ye Merry Gentlemen", "It Came Upon A Midnight Clear", "O Come O Come Emmanuel", "Angels From the Realms of Glory", "In The Bleak MidWinter", "I Heard The Bells On Christmas Day", "Lo, How A Rose E'er Blooming", "Come, Thou Long-Expected Jesus"],
  hymns: ["Amazing Grace", "Abide With Me", "It Is Well With My Soul", "Blessed Assurance", "What A Friend We Have In Jesus", "Holy, Holy, Holy", "Be Thou My Vision", "Come Thou Fount Of Every Blessing", "A Mighty Fortress Is Our God", "Joyful, Joyful, We Adore Thee", "Rock of Ages", "Nearer, My God, To Thee", "When I Survey the Wondrous Cross", "How Firm A Foundation", "Jesus Loves Me", "Jesus Christ Is Risen Today", "Christ Arose", "Crown Him With Many Crowns", "All Hail The Power Of Jesus' Name", "O For A Thousand Tongues", "O Sacred Head, Now Wounded", "The Church's One Foundation", "Faith of Our Fathers", "For The Beauty Of The Earth", "Beautiful Savior", "Praise To The Lord, The Almighty", "Praise God From Whom All Blessings Flow", "Praise My Soul The King Of Heaven", "Holy God, We Praise Thy Name", "Immortal, Invisible, God Only Wise", "Our God, Our Help In Ages Past", "I Need Thee Every Hour", "Savior, Like A Shepherd Lead Us", "Take My Life And Let It Be", "My Faith Looks Up To Thee", "He Leadeth Me", "Pass Me Not, O Gentle Savior", "Blest Be The Tie That Binds", "To God Be The Glory", "When The Roll Is Called Up Yonder", "I Know Whom I Have Believed", "God Will Take Care of You", "Under His Wings", "More Love to Thee", "Jesus Shall Reign", "The Lord's My Shepherd", "Let All Mortal Flesh Keep Silence", "All Glory, Laud, and Honor", "We Gather Together", "All Praise To Thee, My God, This Night"],
};
const SMALL = /(?<=[^.!?:] )(A|An|The|Of|To|In|On|And|At|With|For|From|O'er)\b/g;
const scores = JSON.parse(readFileSync(all, "utf8")).map(text => { const from = text.indexOf("\nT:"); return text.slice(from + 1).split("\n%%newpage")[0].split(/\n%{20}/)[0]; });
const titled = score => /^T: *(.*)/m.exec(score)?.[1].trim();

/** One score as this page keeps it: plain fields, a number for each voice, and nothing only a printer needs. */
function clean(score, number) {
  const lines = score.split("\n").map(line => line.replace(/(^|[^\\%])%(?!%).*$/, "$1").trimEnd()).filter(Boolean), voices = [...new Set([...score.matchAll(/^\[?V: *([^\s\]]+)/gm)].map(hit => hit[1]))], as = name => voices.indexOf(name) + 1;
  const credit = lines.filter(line => /^C:/.test(line)).map(line => line.slice(2).trim()).join(" ").replace(/\s*copyright: public domain[\s\S]*$/, "").replace(/`/g, "'").replace(/\s+/g, " ").trim();
  const field = name => lines.find(line => line.startsWith(`${name}:`))?.slice(2).trim(), head = [`X:${number}`, `T:${titled(score).replace("MidWinter", "Midwinter").replace(SMALL, word => word.toLowerCase())}`, `C:${credit}`, `M:${field("M")}`, `L:${field("L")}`], key = lines.findIndex(line => line.startsWith("K:"));
  const speed = /\[Q:([^\]]*)\]/.exec(score)?.[1] ?? "1/4=100"; head.push(`Q:${speed.trim()}`);
  const staves = lines.find(line => /^%%staves/.test(line)); if (staves) head.push(staves.replace(/\bS\d(?:V\d)?\b/g, name => as(name)));
  for (const line of lines.slice(0, key)) if (/^V:/.test(line)) { const [, name, rest] = /^V: *(\S+) *(.*)/.exec(line); head.push(`V:${as(name)}${rest ? ` ${rest}` : ""}`); }
  head.push(`K:${lines[key].slice(2).trim()}`);
  const body = lines.slice(key + 1).filter(line => /^(?:\[V:|w:)/.test(line)).map(line => line.replace(/^\[V: *([^\s\]]+)\]\s*/, (_, name) => `[V:${as(name)}]`).replace(/\[Q:[^\]]*\]\s*/g, "").replace(/!(?:sintro|eintro|\(\))!/g, "").replace(/ {2,}/g, " ").trimEnd())
    // Two spellings only the printer of the source understands: a dotted tie, and a mark before a slurred note.
    .map(line => line.startsWith("w:") ? line.replace(/\\-/g, "–") : line.replace(/\.-/g, "-").replace(/\('(?=[A-Ga-g])/g, "("));
  return [...head, ...body].join("\n");
}
const out = []; let number = 100;
for (const titles of Object.values(TAKE)) for (const title of titles) {
  const score = scores.find(one => titled(one) === title && /copyright: public domain/.test(one) && !/19[3-9]\d\./.test(one.match(/^C:.*$/gm).join(" ").replace(/\d+ Revision\./g, "")));
  if (!score) throw new Error(`No public-domain score of ${title}`);
  if (out.length === TAKE.christmas.length) number = 200;
  out.push(clean(score, number++));
}
writeFileSync(join(ui, "assets", "songbook", "hymns.abc"), out.join("\n\n") + "\n");

// The list the page and the chat know without opening a score.
const KINDS = [[1, "songs"], [20, "christmas"], [30, "children"], [40, "classical"], [100, "christmas"], [200, "hymns"]], own = readFileSync(join(ui, "assets", "songbook", "songs.abc"), "utf8").trim().split(/\n\n+(?=X:)/);
const slug = title => title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\(.*\)|['’]/g, "").trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const list = [...own.map(text => ["songs", text]), ...out.map(text => ["hymns", text])].map(([file, text]) => { const field = name => new RegExp(`^${name}:(.*)`, "m").exec(text)[1].trim(), number = Number(field("X")); return { id: slug(field("T")), title: field("T"), kind: KINDS.findLast(([from]) => number >= from)[1], file, number }; });
if (new Set(list.map(({ id }) => id)).size !== list.length) throw new Error("two songs with one name");
writeFileSync(join(ui, "songbook-list.mjs"), `// Written by scripts/build-songbook.mjs from the scores in assets/songbook.\nexport const SONGS = Object.freeze([\n${list.map(song => `  ${JSON.stringify(song)},`).join("\n")}\n].map(Object.freeze));\n`);
console.log(`${list.length} songs, ${out.length} of them hymns and carols`);
