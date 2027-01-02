// FAMILY-TREE-1: a family that grows, who is what to whom, days as people write
// them, files of other programs, and what is said about it all.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import test from "node:test";
import { dayWords, lifeYears, readDay, yearsBetween } from "../ui/family-dates.mjs";
import { bend, boughs, cornersOf } from "../ui/family-boughs.mjs";
import { EXAMPLE } from "../ui/family-example.mjs";
import { gedcomText } from "../ui/family-file.mjs";
import { answerFamily, parseFamilyRequest } from "../ui/family-source.mjs";
import { closestFirst, closestOf, FAMILY_KEY, MOST_PEOPLE, cleanTree, createFamily, gedcomOf, kinOf, kinWords, modelOf, nameOf, readTree, treeOfModel } from "../ui/family-tree.mjs";
import { makeTranslator } from "../ui/language.mjs";
import { KEPT, countKept } from "../ui/privacy.mjs";
import { CHILD_SCREENS } from "../ui/profiles-view.mjs";
import { createModelGraph, gedcomToModel } from "../ui/vendor/topola/topola.min.js";
import { routeOf } from "./everyday/route.mjs";

const read = path => readFileSync(new URL(path, import.meta.url)), NOW = new Date(2026, 11, 25);
const store = (first = {}, room = Infinity) => { const map = new Map(Object.entries(first)); return { map, getItem: key => map.get(key) ?? null, setItem(key, value) { if (value.length > room) throw new Error("full"); map.set(key, value); }, removeItem: key => map.delete(key) }; };
/** Kim, both parents, Ann's mother Rose and brother Tom with Ida and Zoe, and Bo's son Hal with somebody else. */
function millers(storage = null) {
  const family = createFamily({ storage }), id = {}; id.Kim = family.start({ first: "Kim", last: "Miller" }); id.Ann = family.add("parent", id.Kim, { first: "Ann", last: "Miller", maiden: "Park", sex: "f", born: "1960-03-12", place: "Oslo", note: `She sang @ home. ${"la ".repeat(150)}\nSecond line` }); id.Bo = family.add("parent", id.Kim, { first: "Bo", last: "Miller", sex: "m" });
  id.Rose = family.add("parent", id.Ann, { first: "Rose", last: "Park", sex: "f", born: "~1932", died: "2010-05" }); id.Tom = family.add("sibling", id.Ann, { first: "Tom", last: "Park", sex: "m" }); id.Zoe = family.add("child", id.Tom, { first: "Zoe", last: "Park", sex: "f" }); id.Ida = family.add("partner", id.Tom, { first: "Ida", last: "Lund", sex: "f" }, { pair: family.read.couplesOf(id.Tom)[0].id }); id.Hal = family.add("child", id.Bo, { first: "Hal", last: "Miller", sex: "m" }, { pair: "new" });
  return { family, id };
}
test("who is what to whom", () => {
  const { family, id } = millers(), kin = (from, to) => kinWords(kinOf(family.read, id[from], id[to]), family.read.person(id[to]).sex);
  for (const [to, word] of Object.entries({ Kim: "You", Ann: "Mother", Bo: "Father", Rose: "Grandmother", Tom: "Uncle", Zoe: "Cousin", Ida: "Aunt", Hal: "Half-brother" })) assert.equal(kin("Kim", to), word, to);
  for (const [from, to, word] of [["Rose", "Kim", "Grandchild"], ["Bo", "Rose", "Mother-in-law"], ["Rose", "Bo", "Son-in-law"], ["Bo", "Tom", "Brother-in-law"], ["Ida", "Ann", "Sister-in-law"], ["Ann", "Hal", "Stepson"], ["Hal", "Ann", "Stepmother"], ["Tom", "Ida", "Wife"], ["Zoe", "Hal", "Related by marriage"], ["Zoe", "Ann", "Aunt"], ["Ann", "Zoe", "Niece"]]) assert.equal(kin(from, to), word, `${to} is to ${from}`);
  const royal = readTree(EXAMPLE), to = (from, other) => kinWords(kinOf(royal, from, other), royal.person(other).sex);
  assert.equal(to("elizabeth2", "victoria"), "Great-great-grandmother"); assert.equal(to("george5", "wilhelm"), "Cousin"); assert.equal(to("elizabeth2", "wilhelm"), "Cousin twice removed"); assert.equal(to("george6", "alix"), "Cousin once removed"); assert.equal(to("edward8", "beatrice"), "Great-aunt"); assert.equal(to("elizabeth2", "beatrice"), "Great-great-aunt"); assert.equal(to("victoria", "margaret"), "Great-great-granddaughter"); assert.equal(to("elizabeth2", "george3"), "Distant ancestor"); assert.equal(to("beatrice", "beatrice"), "You");
});
test("parents are two, an empty place is filled first, and every step can be undone", () => {
  const { family, id } = millers(); assert.equal(family.refuses("parent", id.Kim), "parents"); assert.equal(family.add("parent", id.Kim, { first: "X" }), null);
  const sue = family.add("sibling", id.Bo, { first: "Sue", sex: "f" }), blank = family.read.parentsOf(sue)[0]; assert.equal(nameOf(family.read.person(blank)), ""); assert.deepEqual(family.read.siblingsOf(sue), [id.Bo]); const many = family.size; assert.equal(family.add("parent", sue, { first: "Olga", sex: "f" }), blank, "the empty place becomes Olga"); assert.equal(family.size, many); assert.deepEqual(family.read.parentsOf(id.Bo), [blank]);
  // Whom others hang from leaves a place; whom nobody needs is gone.
  assert.equal(family.remove(family.me), null); assert.equal(family.remove(id.Tom), "blank"); assert.ok(family.read.reach(family.me).has(id.Zoe)); assert.equal(family.remove(id.Zoe), "gone"); assert.ok(family.undo()); assert.ok(family.undo()); assert.equal(family.read.person(id.Tom).first, "Tom"); assert.equal(family.read.person(id.Zoe).first, "Zoe");
  while (family.undo()); assert.equal(family.size, 0); assert.equal(family.canUndo, false);
});
test("it is kept on the device, named on the Privacy page, and forgotten", () => {
  const storage = store(), { family, id } = millers(storage); family.change(id.Zoe, { photo: "data:image/jpeg;base64,/9j/AAAA", gone: false }); const later = createFamily({ storage }); assert.deepEqual(later.tree, family.tree); assert.equal(later.read.person(id.Zoe).photo, "data:image/jpeg;base64,/9j/AAAA");
  const kind = KEPT.find(({ id }) => id === "family"); assert.deepEqual(kind.keys, [FAMILY_KEY]); assert.equal(countKept(kind, storage), 8); later.forget(); assert.equal(storage.map.size, 0);
  const small = createFamily({ storage: store({}, 200) }); const me = small.start({ first: "Kim" }); assert.ok(small.kept); small.add("parent", me, { first: "Ann", note: "x".repeat(400) }); assert.equal(small.kept, false); assert.equal(small.size, 2, "the page goes on all the same");
  assert.ok(!CHILD_SCREENS.includes("nav-family"));
});
test("a broken or foreign store does no harm", () => {
  for (const kept of ["{", "null", "[]", '{"people":5}', '{"people":[]}', '{"people":[{"first":"No id"}]}']) { const family = createFamily({ storage: store({ [FAMILY_KEY]: kept }) }); assert.equal(family.size, 0, kept); assert.ok(family.unread, kept); }
  const odd = cleanTree({ me: "zz", people: [{ id: 1, first: " A\u0000 b ", born: "tomorrow", photo: "https://example.com/x.jpg", sex: "?" }, { id: 2, first: "B", photo: "data:image/svg+xml;base64,AAAA" }, { id: 3, first: "C" }], couples: [{ id: "x", a: 1, b: 1, children: [2, 2, 9, 1] }, { id: "y", a: 3, children: [2] }, null] });
  assert.deepEqual(odd, { me: "1", people: [{ id: "1", first: "A b" }, { id: "2", first: "B" }, { id: "3", first: "C" }], couples: [{ id: "x", a: "1", b: "", children: ["2"] }] });
  // A file may say that somebody is their own grandfather; nothing may turn in circles.
  const loop = readTree(cleanTree({ people: [{ id: "a", first: "A" }, { id: "b", first: "B" }], couples: [{ id: 1, a: "a", children: ["b"] }, { id: 2, a: "b", children: ["a"] }] })); assert.equal(loop.above("a").size, 2); assert.ok(kinWords(kinOf(loop, "a", "b")));
});
test("days as people write them", () => {
  for (const [typed, locale, kept] of [["1932", "en-US", "1932"], ["March 12, 1932", "en-US", "1932-03-12"], ["12 march 1932", "en-US", "1932-03-12"], ["3/12/1932", "en-US", "1932-03-12"], ["12/3/1932", "es-ES", "1932-03-12"], ["25/3/1932", "en-US", "1932-03-25"], ["12. März 1932", "de-DE", "1932-03-12"], ["1er mai 1920", "fr-FR", "1920-05-01"], ["5 de fevereiro de 1950", "pt-BR", "1950-02-05"], ["Mar 1932", "en-US", "1932-03"], ["about 1900", "en-US", "~1900"], ["um 1900", "de-DE", "~1900"], ["29 Feb 2024", "en-US", "2024-02-29"], ["", "en-US", ""]]) assert.equal(readDay(typed, locale, NOW), kept, typed);
  for (const typed of ["soon", "30 feb 1932", "29 feb 2023", "13/13/1932", "2090", "December 26, 2026", "12 march 32", "March", "12 1932 1933 may"]) assert.equal(readDay(typed, "en-US", NOW), null, typed);
  // What is shown can be written back in every language of the app.
  for (const locale of ["en-US", "es-ES", "fr-FR", "de-DE", "it-IT", "pt-BR"]) for (const kept of ["1932", "~1932", ...Array.from({ length: 12 }, (_, at) => `1932-${String(at + 1).padStart(2, "0")}`), "1932-05-01", "~1932-08-31"]) assert.equal(readDay(dayWords(kept, locale), locale, NOW), kept, `${locale} ${dayWords(kept, locale)}`);
  assert.equal(yearsBetween("1932-03-12", "2010-03-11"), 77); assert.equal(yearsBetween("1932", "2010-03-11"), null); assert.deepEqual([{ born: "1932", died: "2010-05" }, { born: "~1932", gone: true }, { born: "1932" }, { died: "2010" }, {}].map(lifeYears), ["1932 – 2010", "~1932 – ?", "* 1932", "† 2010", ""]);
});
test("a GEDCOM file says all of it, and comes back as it was", () => {
  const { family } = millers(), text = gedcomOf(family.tree, NOW); for (const line of text.split("\r\n")) assert.ok(line.length <= 255, line.length); assert.match(text, /1 NAME Ann \/Miller\/\r\n1 NAME Ann \/Park\/\r\n2 TYPE maiden/); assert.match(text, /2 DATE ABT 1932/);
  const back = cleanTree(treeOfModel(gedcomToModel(gedcomText(new TextEncoder().encode(text))))), bare = tree => tree.people.map(({ id, ...rest }) => rest).sort((a, b) => a.first.localeCompare(b.first)); assert.deepEqual(bare(back), bare(family.tree)); assert.equal(nameOf(readTree(back).person(back.me)), "Kim Miller", "who the tree belongs to comes first");
  const both = [family.read, readTree(back)].map(read => { const me = read.named("Kim")[0].id; return [...read.people.values()].map(person => `${person.first} ${kinWords(kinOf(read, me, person.id), person.sex)}`).sort(); }); assert.deepEqual(both[0], both[1]); assert.deepEqual(createModelGraph(modelOf(back)).problems, []);
});
test("old letters are read, other files are not", () => {
  const bytes = (...parts) => Uint8Array.from(parts.flatMap(part => typeof part === "string" ? [...part].map(sign => sign.charCodeAt(0)) : part)), head = kind => `0 HEAD\n1 CHAR ${kind}\n0 @I1@ INDI\n1 NAME `, tail = "\n0 TRLR";
  assert.match(gedcomText(bytes(head("ANSEL"), "J", [0xE8], "urgen /Stra", [0xCF], "e/", tail)), /Jürgen \/Straße\//); assert.match(gedcomText(bytes(head("ANSI"), "J", [0xFC], "rgen", tail)), /Jürgen/); assert.match(gedcomText(new TextEncoder().encode(`\uFEFF${head("UTF-8")}Jürgen${tail}`)), /^0 HEAD[^]*Jürgen/);
  const wide = `${head("UNICODE")}Jürgen${tail}`, two = [0xFF, 0xFE, ...[...wide].flatMap(sign => [sign.charCodeAt(0) & 255, sign.charCodeAt(0) >> 8])]; assert.match(gedcomText(Uint8Array.from(two)), /Jürgen/); for (const text of ["", "hello", "%PDF-1.7", "{}"]) assert.equal(gedcomText(new TextEncoder().encode(text)), null, text);
});
test("asked for in plain words", () => {
  for (const ask of ["my family tree", "Open my family tree", "Hey Athena, can you show me my family tree please?", "help me make my family tree", "make a family tree", "I want to start a family tree", "create a family tree of my family", "open a gedcom file", "abre mi árbol genealógico", "ouvre mon arbre généalogique", "Öffne meinen Stammbaum", "apri il mio albero genealogico", "abra minha árvore genealógica"]) assert.deepEqual(parseFamilyRequest(ask), { do: "open" }, ask);
  for (const ask of ["make a family tree of the greek gods", "make a family tree of the Tudors", "put a family tree on my whiteboard", "what is a family tree", "how do I trace my family tree back to Ireland", "my family tree is wrong", "is a banana plant a tree", "remind me to work on my family tree", "add milk to my list", "who are my cousins", "how is Zoe related to me", ""]) assert.equal(parseFamilyRequest(ask), null, ask);
  for (const ask of ["open my family tree", "make a family tree", "Add my grandmother Rose Miller to my family tree, born 1932"]) assert.equal(routeOf(ask), "family", ask); assert.equal(routeOf("make a family tree of the greek gods"), "diagram");
});
test("added by asking, where it is clear where they belong", () => {
  const { family, id } = millers(), ask = words => { const wish = parseFamilyRequest(words, family); assert.equal(wish?.do, "add", words); return answerFamily(wish, family); }, last = out => family.read.person(out.person), kin = out => kinWords(kinOf(family.read, id.Kim, out.person), last(out).sex);
  let out = ask("Add my mother's sister Eva Park to my family tree, born March 3, 1964"); assert.match(out.text, /^Eva Park is in your family tree now/); assert.equal(kin(out), "Aunt"); assert.equal(last(out).born, "1964-03-03");
  out = ask("add my son Max to my family tree"); assert.equal(kin(out), "Son"); assert.equal(nameOf(last(out)), "Max Miller", "a child has the name of the family"); out = ask("Please add my wife Lea Maria Holm, born in 1990, to the family tree."); assert.equal(kin(out), "Wife"); assert.equal(last(out).first, "Lea Maria"); assert.deepEqual(family.read.parentsOf(family.read.named("Max")[0].id).sort(), [id.Kim, out.person].sort(), "she is the other parent of Max");
  out = ask("Add Zoe's daughter Mia to my family tree"); assert.equal(kin(out), "Cousin once removed"); out = ask("add Olga van der Berg as my grandmother to our family tree, she was born about 1930 and died in 2001"); assert.equal(kin(out), "Grandmother"); assert.deepEqual([last(out).first, last(out).last, last(out).born, last(out).died], ["Olga", "van der Berg", "~1930", "2001"]); assert.deepEqual(family.read.childrenOf(out.person), [id.Bo], "his mother was the missing one");
  out = ask("add my nephew Ben to my family tree"); assert.deepEqual(family.read.parentsOf(out.person), [id.Hal]);
  // Where it is not clear, nothing is guessed.
  const many = family.size; for (const [words, told] of [["add my mother Eve to my family tree", /Both parents/], ["add my uncle Jim to my family tree", /the side of/], ["add Bert's son Al to my family tree", /nobody called Bert/], ["add my son Max to my family tree", /already/], ["add my daughter Pia to my family tree, born someday", /Write a day/]]) { assert.match(ask(words).text, told, words); assert.equal(family.size, many, words); }
  const none = createFamily(); assert.match(answerFamily(parseFamilyRequest("add my son Max to my family tree", none), none).text, /still empty/); assert.equal(none.size, 0);
});
test("asked out of the tree, and silent where it does not know", () => {
  const { family, id } = millers(), tell = words => { const wish = parseFamilyRequest(words, family); return wish && answerFamily(wish, family); };
  for (const [ask, text] of [["How is Zoe related to me?", "In your family tree, Zoe Park is your cousin."], ["how am I related to Ida Lund", "In your family tree, Ida Lund is your aunt."], ["who are my cousins?", "In your family tree: Zoe Park."], ["who is my grandmother", "In your family tree: Rose Park (~1932 – 2010)."], ["who are my aunts and uncles", "In your family tree: Tom Park and Ida Lund."], ["how many brothers do I have in my family tree", "Your family tree knows 1: Hal Miller."], ["when was Ann born in my family tree", "Ann Miller was born on March 12, 1960."], ["when did my grandmother die", "Rose Park died in May 2010."], ["how are Zoe and Tom related", "In your family tree, Zoe Park is this to Tom Park: daughter."]]) assert.equal(tell(ask)?.text, text, ask); assert.equal(tell("who is my grandmother").person, id.Rose);
  for (const ask of ["how is weather related to me", "who are my nieces", "when was Ann born", "when was Napoleon born", "how is Bitcoin related to gold", "who is the king", "who is Tom Cruise", "who is my doctor"]) assert.equal(tell(ask), null, ask); assert.match(tell("who are my nieces in my family tree").text, /does not say/);
});
test("the example is a real family, and holds together", () => {
  const clean = cleanTree(EXAMPLE), tree = readTree(clean); assert.equal(clean.people.length, EXAMPLE.people.length); assert.equal(tree.reach("victoria").size, clean.people.length); assert.equal(tree.childrenOf("victoria").length, 9); for (const person of clean.people) { assert.ok(person.born < person.died, person.id); for (const parent of tree.parentsOf(person.id)) assert.ok(tree.person(parent).born.slice(0, 4) < person.born.slice(0, 4), person.id); }
});
test("who belongs closest to somebody, and the whole family from there outwards", () => {
  const tree = readTree(cleanTree(EXAMPLE)); assert.deepEqual(closestOf(tree, "george5"), ["edward7", "alexandra", "mary", "edward8", "george6"]); assert.deepEqual(closestOf(tree, "margaret"), ["george6", "elizabeth", "elizabeth2"]);
  const all = closestFirst(tree, "victoria"); assert.equal(all.length, EXAMPLE.people.length); assert.equal(new Set(all).size, all.length); assert.equal(all[0], "victoria"); assert.ok(all.indexOf("albert") < all.indexOf("george5") && all.indexOf("george5") < all.indexOf("margaret"));
  // An empty place is nobody, and somebody no line leads to still stands at the end.
  const loose = readTree(cleanTree({ me: "a", people: [{ id: "z", first: "Zed" }, { id: "a", first: "Al" }, { id: "b", first: "Bo" }, { id: "x" }], couples: [{ id: "c", a: "x", children: ["a", "b"] }] })); assert.deepEqual(closestOf(loose, "a"), ["b"]); assert.deepEqual(closestFirst(loose, "a"), ["a", "b", "z"]);
});
test("a large family is read at once", () => {
  const people = Array.from({ length: MOST_PEOPLE + 5 }, (_, id) => ({ id: `n${id}`, first: `P${id}` })), couples = []; for (let at = 0; 2 * at + 2 < people.length; at++) couples.push({ id: `c${at}`, a: `n${at}`, children: [`n${2 * at + 1}`, `n${2 * at + 2}`] }); const family = createFamily({ storage: store() }), begun = performance.now(); assert.equal(family.take({ people, couples }), MOST_PEOPLE); assert.equal(family.add("child", "n0", { first: "X" }), null); assert.ok(kinOf(family.read, "n1500", "n2900")); assert.ok(performance.now() - begun < 2000);
});
test("Topola is the file that was checked, loaded only by the page, and named", () => {
  const { files } = JSON.parse(read("../ui/vendor/topola/manifest.json")); for (const [name, hash] of Object.entries(files)) assert.equal(createHash("sha256").update(read(`../ui/vendor/topola/${name}`)).digest("hex"), hash, name); const code = read("../ui/vendor/topola/topola.min.js").toString(); assert.doesNotMatch(code, /\b(?:fetch|XMLHttpRequest|WebSocket|sendBeacon|eval)\b/);
  assert.match(read("../ui/vendor/topola/LICENSE").toString(), /Apache License[^]*Mike Bostock[^]*Robert Penner/); assert.match(read("../../../THIRD_PARTY_NOTICES.md").toString(), /Topola 4\.4\.1/); assert.match(read("../ui/family-chart.mjs").toString(), /import\("\.\/vendor\/topola\/topola\.min\.js"\)/); assert.doesNotMatch(read("../ui/app.js").toString(), /vendor\/topola/);
});
test("the words for relatives are there in every language", async () => {
  const words = new Set(); for (const sex of ["f", "m", ""]) { for (const kind of ["self", "partner", "marriage", "step-parent", "step-child", "step-sibling", "parent-in-law", "child-in-law", "sibling-in-law"]) words.add(kinWords({ kind }, sex)); for (let up = 0; up < 5; up++) for (let down = 0; down < 5; down++) if (up + down && up + down < 6) words.add(kinWords({ kind: "blood", up, down }, sex)); words.add(kinWords({ kind: "blood", up: 1, down: 1, half: true }, sex)); }
  for (const code of ["es", "fr", "de", "it", "pt"]) { const translate = makeTranslator((await import(`../ui/lang/${code}.mjs`)).default); assert.deepEqual([...words].filter(word => !translate(word)), [], code); for (const family of [createFamily(), millers().family]) assert.ok(translate(answerFamily({ do: "open" }, family).text), code); assert.ok(translate("The other parent") && translate("Add a child of Kim Miller").includes("Kim Miller")); }
});

test("OLIVE-1: the boughs run where the lines run, bent at the corners, with the same leaves every time", () => {
  assert.deepEqual(cornersOf("M10,0L10,26L200,26L200,52"), [[10, 0], [10, 26], [200, 26], [200, 52]]); assert.deepEqual(cornersOf("M10 0V26H200V52"), cornersOf("M10,0L10,26L200,26L200,52")); assert.deepEqual(cornersOf("M5,0L5,26L5,26L5,52"), [[5, 0], [5, 26], [5, 52]]);
  const way = bend([[10, 0], [10, 26], [200, 26], [200, 52]]); assert.match(way, /^M10 0L/); assert.match(way, /L200 52$/); assert.equal(way.match(/Q/g).length, 2);
  const lines = [[[300, 0], [300, 26], [100, 26], [100, 52]], [[300, 0], [300, 26], [200, 26], [200, 52]]], [wood, , , dark, lit] = boughs(lines), again = boughs(lines), at = [...`${dark}${lit}`.matchAll(/M(-?[\d.]+) (-?[\d.]+)/g)].map(found => [Number(found[1]), Number(found[2])]);
  assert.equal(wood.match(/M/g).length, 2); assert.ok(at.length > 12 && at.length < 30, String(at.length)); assert.ok(at.every(([x, y]) => x > 95 && x < 305 && y > 0 && y < 52), JSON.stringify(at)); assert.deepEqual(boughs(lines), again); assert.equal(boughs([[[0, 0], [0, 52]]])[0], "M0 0L0 52");
});
