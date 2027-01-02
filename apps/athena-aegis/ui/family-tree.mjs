/**
 * FAMILY-TREE-1: the owner's family. People, and the couples they belong to:
 * a couple is one or two people and their children. Everything the page and the
 * chat do to the tree is done here, so it can be undone and is kept the same way.
 */
import { gedcomDay, dayOfRecord, isDay } from "./family-dates.mjs";

export const FAMILY_KEY = "athena.family.v1";
/** More than a chart can show at once, few enough to keep beside everything else. */
export const MOST_PEOPLE = 3000;
const FIELDS = { first: 80, last: 80, maiden: 80, place: 120, note: 2000 }, MOST_PHOTO = 60_000, STEPS = 20;
const tidy = (text, most) => String(text ?? "").replace(/[\p{Cc}\p{Cf}]+/gu, sign => sign.includes("\n") ? "\n" : " ").trim().slice(0, most);
const EMPTY = Object.freeze({ me: "", people: [], couples: [] });

/** Only what is known here goes in, whoever wrote it. */
function cleanPerson(raw) {
  const person = { id: String(raw.id) }; for (const [field, most] of Object.entries(FIELDS)) { const text = tidy(raw[field], most); if (text) person[field] = field === "note" ? text.replace(/[^\S\n]+\n/g, "\n") : text.replace(/\s+/g, " "); }
  if (raw.sex === "m" || raw.sex === "f") person.sex = raw.sex; for (const day of ["born", "died"]) if (raw[day] && isDay(raw[day])) person[day] = raw[day];
  if (raw.gone || person.died) person.gone = true; if (typeof raw.photo === "string" && raw.photo.length < MOST_PHOTO && /^data:image\/jpeg;base64,[\w+/=]+$/.test(raw.photo)) person.photo = raw.photo; return person;
}
/** A tree in which every couple names people that exist and nobody has two pairs of parents. Null when there is nobody in it. */
export function cleanTree(raw) {
  const people = new Map(); for (const one of Array.isArray(raw?.people) ? raw.people : []) if (one && typeof one === "object" && one.id && people.size < MOST_PEOPLE) people.set(String(one.id), cleanPerson(one));
  if (!people.size) return null; const placed = new Set(), couples = [];
  for (const one of Array.isArray(raw.couples) ? raw.couples : []) {
    if (!one || typeof one !== "object") continue; const known = id => people.has(String(id)) ? String(id) : ""; let [a, b] = [known(one.a), known(one.b)]; if (a === b) b = "";
    const children = [...new Set((Array.isArray(one.children) ? one.children : []).map(known))].filter(id => id && id !== a && id !== b && !placed.has(id)); if ((a ? 1 : 0) + (b ? 1 : 0) + children.length < 2) continue;
    for (const id of children) placed.add(id); couples.push({ id: String(one.id), a, b, children });
  }
  const me = people.has(String(raw.me)) ? String(raw.me) : people.keys().next().value; return { me, people: [...people.values()], couples };
}

export const nameOf = person => [person?.first, person?.last].filter(Boolean).join(" ");
const plain = text => String(text ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** Reading a tree. Built again after every change. */
export function readTree(tree) {
  const people = new Map(tree.people.map(person => [person.id, person])), born = new Map(), pairs = new Map(tree.people.map(({ id }) => [id, []]));
  for (const couple of tree.couples) { for (const id of couple.children) born.set(id, couple); for (const id of [couple.a, couple.b]) if (id) pairs.get(id)?.push(couple); }
  const read = {
    people, person: id => people.get(id) ?? null, parentsOf: id => { const couple = born.get(id); return couple ? [couple.a, couple.b].filter(Boolean) : []; }, homeOf: id => born.get(id) ?? null, couplesOf: id => pairs.get(id) ?? [],
    partnersOf: id => (pairs.get(id) ?? []).map(({ a, b }) => a === id ? b : a).filter(Boolean), childrenOf: id => (pairs.get(id) ?? []).flatMap(({ children }) => children),
    siblingsOf: id => { const mine = read.parentsOf(id); return [...new Set([...(born.get(id)?.children ?? []), ...mine.flatMap(read.childrenOf)])].filter(other => other !== id); },
    /** How many steps up each ancestor is, the person themself at 0. */
    above(id) { const steps = new Map([[id, 0]]); for (const next of steps.keys()) for (const parent of read.parentsOf(next)) if (!steps.has(parent)) steps.set(parent, steps.get(next) + 1); return steps; },
    /** Everybody who can be reached from one person, without passing through another. */
    reach(id, without = "") { const seen = new Set([id]); for (const next of seen) for (const other of [...read.parentsOf(next), ...read.partnersOf(next), ...read.childrenOf(next), ...(born.get(next)?.children ?? [])]) if (other !== without) seen.add(other); return seen; },
    /** Everybody the words fit: a whole name first, then a first name, then a part of it. */
    named(words) {
      const wanted = plain(words); if (!wanted) return []; const all = tree.people.filter(person => nameOf(person)), exact = all.filter(person => [nameOf(person), person.maiden && `${person.first ?? ""} ${person.maiden}`, person.first].some(name => name && plain(name) === wanted)); if (exact.length) return exact;
      const pieces = wanted.split(" "); return all.filter(person => { const own = plain([person.first, person.last, person.maiden].filter(Boolean).join(" ")).split(" "); return pieces.every(piece => own.includes(piece)); });
    },
  };
  return read;
}

/**
 * How `to` is related to `from`, as {kind, up, down, half, degree, removed}, or null.
 * `up` is how many steps from `from` to the ancestor they share, `down` from there to `to`.
 */
export function kinOf(read, from, to) {
  if (!read.person(from) || !read.person(to)) return null; if (from === to) return { kind: "self" }; if (read.partnersOf(from).includes(to)) return { kind: "partner" };
  const blood = bloodOf(read, from, to); if (blood) return blood;
  for (const partner of read.partnersOf(to)) { const kin = bloodOf(read, from, partner); if (!kin) continue; const { up, down } = kin; if (up === 1 && down === 0) return { kind: "step-parent" }; if (up === 0 && down === 1) return { kind: "child-in-law" }; if (up === 1 && down === 1) return { kind: "sibling-in-law" }; if (up === 2 && down === 1) return { kind: "blood", up, down }; }
  for (const partner of read.partnersOf(from)) { const kin = bloodOf(read, partner, to); if (!kin) continue; const { up, down } = kin; if (up === 1 && down === 0) return { kind: "parent-in-law" }; if (up === 0 && down === 1) return { kind: "step-child" }; if (up === 1 && down === 1) return { kind: "sibling-in-law" }; }
  for (const parent of read.parentsOf(from)) for (const other of read.partnersOf(parent)) if (!read.parentsOf(from).includes(other) && read.childrenOf(other).includes(to)) return { kind: "step-sibling" };
  return read.reach(from).has(to) ? { kind: "marriage" } : null;
}
function bloodOf(read, from, to) {
  const mine = read.above(from), theirs = read.above(to); let best = null; for (const [id, up] of mine) if (theirs.has(id) && (!best || up + theirs.get(id) < best.up + best.down)) best = { kind: "blood", up, down: theirs.get(id) };
  if (!best && read.homeOf(from) && read.homeOf(from) === read.homeOf(to)) best = { kind: "blood", up: 1, down: 1 };
  if (best?.up === 1 && best.down === 1 && read.homeOf(from) !== read.homeOf(to)) best.half = true; return best;
}
const GREAT = ["", "", "Great-", "Great-great-", "Great-great-great-"], TIMES = ["", "", " twice removed", " three times removed", " four times removed"], NTH = ["", "", "Second ", "Third ", "Fourth ", "Fifth "];
/** "Grandmother", "Second cousin once removed": how somebody is related, in one English word or a few. */
export function kinWords(kin, sex) {
  if (!kin) return ""; const by = (woman, man, either) => sex === "f" ? woman : sex === "m" ? man : either, small = word => word.toLowerCase();
  switch (kin.kind) {
    case "self": return "You"; case "partner": return by("Wife", "Husband", "Partner"); case "marriage": return "Related by marriage"; case "step-parent": return by("Stepmother", "Stepfather", "Stepparent"); case "step-child": return by("Stepdaughter", "Stepson", "Stepchild"); case "step-sibling": return by("Stepsister", "Stepbrother", "Stepsibling");
    case "parent-in-law": return by("Mother-in-law", "Father-in-law", "Parent-in-law"); case "child-in-law": return by("Daughter-in-law", "Son-in-law", "Child-in-law"); case "sibling-in-law": return by("Sister-in-law", "Brother-in-law", "Sibling-in-law");
  }
  const { up, down } = kin, old = steps => GREAT[steps] ?? null;
  if (!down || !up) { const steps = up || down, word = up ? by("mother", "father", "parent") : by("daughter", "son", "child"); if (steps === 1) return word[0].toUpperCase() + word.slice(1); const great = steps === 2 ? "" : old(steps - 1); return great === null ? up ? "Distant ancestor" : "Distant descendant" : great ? `${great}grand${word}` : `Grand${word}`; }
  if (up === 1 && down === 1) return kin.half ? by("Half-sister", "Half-brother", "Half-sibling") : by("Sister", "Brother", "Sibling");
  if (down === 1 || up === 1) { const steps = Math.max(up, down) - 1, word = down === 1 ? by("Aunt", "Uncle", "Aunt or uncle") : by("Niece", "Nephew", "Niece or nephew"), great = old(steps); return great === null ? "Distant relative" : great ? great + small(word) : word; }
  const degree = Math.min(up, down) - 1, removed = Math.abs(up - down), nth = NTH[degree], times = removed === 1 ? " once removed" : TIMES[removed]; if (nth === undefined || times === undefined) return "Distant cousin"; return degree === 1 ? `Cousin${times}` : `${nth}cousin${times}`;
}

/** TREE-LOOK-1: who belongs closest to somebody: parents, partners, children, then brothers and sisters. Empty places are nobody. */
export const closestOf = (read, id) => [...new Set([...read.parentsOf(id), ...read.partnersOf(id), ...read.childrenOf(id), ...read.siblingsOf(id)])].filter(other => nameOf(read.person(other)));
/** Everybody with a name, the closest to `id` first, and at the end those no line leads to. */
export const closestFirst = (read, id) => [...new Set([...read.person(id) ? read.reach(id) : [], ...read.people.keys()])].filter(other => nameOf(read.person(other)));

/** The tree on this device. `storage` may be null: then it lasts as long as the window. */
export function createFamily({ storage = null, random = () => Math.random().toString(36).slice(2, 8) } = {}) {
  let tree = EMPTY, kept = true, unread = false; const back = [];
  try { const raw = storage?.getItem(FAMILY_KEY); if (raw) { tree = cleanTree(JSON.parse(raw)) ?? EMPTY; unread = tree === EMPTY; } } catch { unread = true; }
  let read = readTree(tree); const fresh = taken => { let id; do id = `p${random()}`; while (taken.has(id)); return id; };
  function keep(next) { tree = next; read = readTree(tree); try { if (tree.people.length) storage?.setItem(FAMILY_KEY, JSON.stringify({ v: 1, me: tree.me, people: tree.people, couples: tree.couples })); else storage?.removeItem(FAMILY_KEY); kept = true; } catch { kept = false; } return kept; }
  /** Every change works on a copy, so the one before is there to go back to. */
  function change(work) { const next = structuredClone({ me: tree.me, people: tree.people, couples: tree.couples }), out = work(next); if (out === null || out === undefined) return null; back.push(tree); if (back.length > STEPS) back.shift(); keep(next); return out; }
  const couple = (next, a, b = "", children = []) => { const made = { id: fresh(new Set(next.couples.map(({ id }) => id))), a, b, children }; next.couples.push(made); return made; };
  const enter = (next, fields) => { if (next.people.length >= MOST_PEOPLE) return null; const person = cleanPerson({ ...fields, id: fresh(new Set(next.people.map(({ id }) => id))) }); next.people.push(person); return person.id; };
  const at = (next, id) => next.couples.find(one => one.id === id);
  const family = {
    get tree() { return tree; }, get read() { return read; }, get me() { return tree.me; }, get size() { return tree.people.length; }, get kept() { return kept; }, get canUndo() { return back.length > 0; }, get unread() { return unread; },
    start: fields => change(next => { next.people = []; next.couples = []; const id = enter(next, fields); next.me = id; return id; }),
    /** Why a relative cannot be added, or "". */
    refuses(relation, id) { if (!read.person(id)) return "nobody"; if (tree.people.length >= MOST_PEOPLE) return "full"; if (relation === "parent" && read.parentsOf(id).filter(parent => nameOf(read.person(parent))).length > 1) return "parents"; return ""; },
    /** @param relation "parent", "partner", "child" or "sibling" of the person `id`
     *  @param pair for a child the couple it belongs to, for a partner the couple with an empty place they fill */
    add(relation, id, fields, { pair = "" } = {}) {
      if (family.refuses(relation, id)) return null;
      return change(next => {
        if (relation === "parent") {
          const home = next.couples.find(({ children }) => children.includes(id)), blank = nameOf(fields) && home && [home.a, home.b].filter(Boolean).find(parent => !nameOf(read.person(parent)) && !(fields.sex && read.person(parent).sex && read.person(parent).sex !== fields.sex));
          if (blank) { const person = next.people.find(one => one.id === blank), photo = person.photo; Object.assign(person, cleanPerson({ ...person, ...fields, id: blank })); if (photo && !person.photo) person.photo = photo; return blank; }
          if (home?.a && home.b) return null; const made = enter(next, fields); if (home) home[home.a ? "b" : "a"] = made; else couple(next, made, "", [id]); return made;
        }
        const made = enter(next, fields); if (!made) return null;
        if (relation === "partner") { const open = at(next, pair); if (open && (open.a === id && !open.b || open.b === id && !open.a)) open[open.a ? "b" : "a"] = made; else couple(next, id, made); return made; }
        if (relation === "child") { const own = pair === "new" ? null : at(next, pair) ?? next.couples.find(one => one.a === id || one.b === id); (own && (own.a === id || own.b === id) ? own : couple(next, id)).children.push(made); return made; }
        // A brother or sister needs parents to hang from; an empty place holds them until they are known.
        const home = next.couples.find(({ children }) => children.includes(id)); if (home) home.children.push(made); else { const blank = enter(next, {}); if (!blank) return null; couple(next, blank, "", [id, made]); } return made;
      });
    },
    change: (id, fields) => change(next => { const index = next.people.findIndex(one => one.id === id); if (index < 0) return null; next.people[index] = cleanPerson({ ...next.people[index], ...fields, id }); return id; }),
    iAm: id => read.person(id) ? change(next => { next.me = id; return id; }) : null,
    /** Somebody the others hang from leaves an empty place, so nobody else is lost. @returns "gone", "blank" or null */
    remove(id) {
      if (!read.person(id) || id === tree.me) return null; const others = [...read.people.keys()].filter(other => other !== id && read.reach(tree.me).has(other)), left = read.reach(tree.me, id), holds = others.some(other => !left.has(other)) || read.childrenOf(id).length > 0 && !read.partnersOf(id).length && read.homeOf(read.childrenOf(id)[0])?.children.length > 1;
      return change(next => {
        if (holds) { next.people = next.people.map(one => one.id === id ? { id } : one); return "blank"; }
        next.people = next.people.filter(one => one.id !== id); for (const one of next.couples) { if (one.a === id) one.a = ""; if (one.b === id) one.b = ""; one.children = one.children.filter(child => child !== id); } next.couples = next.couples.filter(one => (one.a ? 1 : 0) + (one.b ? 1 : 0) + one.children.length > 1); return "gone";
      });
    },
    /** Another tree in the place of this one, from a file. */
    take(raw) { const next = cleanTree(raw); return next ? change(now => { Object.assign(now, next); return next.people.length; }) : null; },
    /** Everybody out, with a way back. */
    clear: () => change(next => { next.people = []; next.couples = []; next.me = ""; return true; }),
    /** Several changes as one step back. Where `work` says no, nothing was changed. */
    together(work) { const was = tree, before = [...back], put = list => { back.length = 0; back.push(...list.slice(-STEPS)); }; let done; try { done = work(); } finally { if (!done) { put(before); if (tree !== was) keep(was); } } if (done && tree !== was) put([...before, was]); return done; },
    undo() { const last = back.pop(); if (!last) return false; keep(last); return true; },
    forget() { back.length = 0; unread = false; keep(EMPTY); },
  };
  return family;
}

/** What Topola draws. */
export function modelOf(tree) {
  const read = readTree(tree); return { indis: tree.people.map(({ id }) => ({ id, ...read.homeOf(id) ? { famc: read.homeOf(id).id } : {}, fams: read.couplesOf(id).map(({ id }) => id) })), fams: tree.couples.map(({ id, a, b, children }) => ({ id, ...a ? { husb: a } : {}, ...b ? { wife: b } : {}, children })) };
}
/** A family out of a file, as Topola read it. */
export function treeOfModel({ indis = [], fams = [] }) {
  const people = indis.map(one => ({ id: one.id, first: one.firstName, last: one.lastName, maiden: one.maidenName !== one.lastName ? one.maidenName : "", sex: one.sex === "F" ? "f" : one.sex === "M" ? "m" : "", born: dayOfRecord(one.birth), died: dayOfRecord(one.death), gone: !!one.death, place: one.birth?.place, note: (one.notes ?? []).join("\n") }));
  return { me: indis[0]?.id, people, couples: fams.map(one => ({ id: one.id, a: one.husb ?? "", b: one.wife ?? "", children: one.children ?? [] })) };
}
/** The tree as a GEDCOM 5.5.1 file, which every family tree program reads. Photos do not go along. */
export function gedcomOf(tree, now = new Date()) {
  const read = readTree(tree), lines = ["0 HEAD", "1 SOUR Athena", "1 GEDC", "2 VERS 5.5.1", "2 FORM LINEAGE-LINKED", "1 CHAR UTF-8", `1 DATE ${gedcomDay(now.toISOString().slice(0, 10))}`, "1 SUBM @U1@"], safe = text => String(text).replace(/@/g, "@@"), slash = text => safe(text).replaceAll("/", " ");
  const order = [read.person(tree.me), ...tree.people.filter(({ id }) => id !== tree.me)], I = new Map(order.map(({ id }, index) => [id, `@I${index + 1}@`])), F = new Map(tree.couples.map(({ id }, index) => [id, `@F${index + 1}@`]));
  for (const person of order) {
    lines.push(`0 ${I.get(person.id)} INDI`); const named = last => `1 NAME ${slash(person.first ?? "")} /${slash(last ?? "")}/`.replace("  ", " "); if (nameOf(person)) lines.push(named(person.last)); if (person.maiden) lines.push(named(person.maiden), "2 TYPE maiden");
    if (person.sex) lines.push(`1 SEX ${person.sex.toUpperCase()}`); if (person.born || person.place) { lines.push("1 BIRT"); if (person.born) lines.push(`2 DATE ${gedcomDay(person.born)}`); if (person.place) lines.push(`2 PLAC ${safe(person.place)}`); } if (person.gone) { lines.push(person.died ? "1 DEAT" : "1 DEAT Y"); if (person.died) lines.push(`2 DATE ${gedcomDay(person.died)}`); }
    // A line may hold 255 letters, and a piece may not begin or end with a space.
    for (const [row, text] of (person.note ? person.note.split("\n") : []).entries()) { let rest = [...safe(text)], first = true; do { let cut = Math.min(200, rest.length); while (cut < rest.length && (rest[cut] === " " || rest[cut - 1] === " " || rest[cut] === "@" || rest[cut - 1] === "@") && cut > 1) cut--; lines.push(`${first ? row ? "2 CONT" : "1 NOTE" : "2 CONC"} ${rest.slice(0, cut).join("")}`.trimEnd()); rest = rest.slice(cut); first = false; } while (rest.length); }
    if (read.homeOf(person.id)) lines.push(`1 FAMC ${F.get(read.homeOf(person.id).id)}`); for (const { id } of read.couplesOf(person.id)) lines.push(`1 FAMS ${F.get(id)}`);
  }
  for (const { id, a, b, children } of tree.couples) { const wife = read.person(a)?.sex === "f" && read.person(b)?.sex !== "f" || !a, [one, two] = wife ? [b, a] : [a, b]; lines.push(`0 ${F.get(id)} FAM`); if (one) lines.push(`1 HUSB ${I.get(one)}`); if (two) lines.push(`1 WIFE ${I.get(two)}`); for (const child of children) lines.push(`1 CHIL ${I.get(child)}`); }
  lines.push("0 @U1@ SUBM", "1 NAME Athena", "0 TRLR"); return `\uFEFF${lines.join("\r\n")}\r\n`;
}
/**
 * FAMILY-DAYS-1: the birthdays in the tree, for "whose birthday is next" and "when is Ben's birthday", as a calendar
 * would give them. Only whole days, and only of those who live. A mother-in-law goes by her name, or she would be "my mother".
 */
export function familyDays(family) {
  const { read, me, tree } = family; if (!family.size) return [];
  return tree.people.flatMap(one => {
    const [, y, m, d] = /^(\d{4})-(\d\d)-(\d\d)$/.exec(one.born ?? "") ?? []; if (!y || one.died || one.gone || !nameOf(one)) return [];
    const kin = one.id === me ? null : kinOf(read, me, one.id), word = kin && kin.kind !== "marriage" ? kinWords(kin, one.sex).toLowerCase() : "";
    return [{ text: one.id === me ? "My birthday" : `${/^[a-z]+$/.test(word) ? `My ${word} ` : ""}${nameOf(one)}'s birthday`, ts: 0, date: new Date(+y, m - 1, +d) }];
  });
}
