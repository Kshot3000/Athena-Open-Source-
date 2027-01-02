/**
 * FAMILY-TALK-1: the family tree filled in by talking. "My mom is Linda Cole",
 * "she was born in 1950", "I have two brothers, Tim and Mark", "Tim's wife is
 * Ann", "how old is Emma", "take Mark out", "undo that". Such words are
 * ordinary talk anywhere else, so they count only while the page is open or
 * right after she spoke of the tree.
 *
 * Pure logic, no DOM and no model. She says back what went in, so a name heard
 * wrongly shows at once, and "undo that" takes back the whole sentence.
 */
import { RegExp } from "./kept-pattern.mjs";
import { isFirstName } from "./proper.mjs";
import { dayWords, lifeYears, readDay, yearOf } from "./family-dates.mjs";
import { GROUP, KIN_WORDS, START, STEPS, answerFamily, closer, groupOf } from "./family-source.mjs";
import { kinOf, kinWords, nameOf } from "./family-tree.mjs";

const flat = text => String(text ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim();
const LEAD = /^(?:(?:actually|sorry|oh|also|then|now|yes|yeah|no|wait|her name is|his name is)[, ]+)*/i, END = /(?:,? (?:please|thanks|thank you|too|as well|also))*[.!?\s]*$/i;
const listed = names => names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`, small = word => word[0].toLowerCase() + word.slice(1);
const MANY = { mothers: "mother", fathers: "father", parents: "parent", moms: "mom", dads: "dad", sisters: "sister", brothers: "brother", siblings: "sibling", daughters: "daughter", sons: "son", children: "child", kids: "kid", grandparents: "grandparent", grandmothers: "grandmother", grandmas: "grandma", grandfathers: "grandfather", grandpas: "grandpa", aunts: "aunt", uncles: "uncle", nieces: "niece", nephews: "nephew", grandchildren: "grandchild", grandkids: "grandkid", grandsons: "grandson", granddaughters: "granddaughter" };
const KINS = `(?:(?:older|younger|oldest|youngest|big|little|late|other|middle|twin|only) )?(?<kin>${KIN_WORDS}|${Object.keys(MANY).sort((a, b) => b.length - a.length).join("|")})`;
const WHO = `(?:(?<me>my|our) |(?<her>her|his|their) |(?<of>[\\p{L}][\\p{L}'. -]{0,50}?)'s )(?<chain>(?:(?:${KIN_WORDS})'s )*)${KINS}`;
const COUNT = "(?:(?:an?|one|two|three|four|five|six|seven|eight|nine|ten|\\d{1,2}|several|some) )?";
const BORN = "(?:[,.;]? *\\(?(?:(?:and|who|he|she|they) )*(?:(?:was|is|were) )?(?:born|b\\.) (?:in |on )?(?<born>[\\p{L}\\d][\\p{L}\\d ,./-]{2,30}?)\\)?)?", DIED = "(?:[,.;]? *(?:(?:and|who|he|she|they) )*(?:died|passed away) (?:in |on )?(?<died>[\\p{L}\\d][\\p{L}\\d ,./-]{2,30}?))?";
const form = (source, flags = "iu") => new RegExp(`^${source}$`, flags);
const TREE = "(?: (?:to|in|into|on) (?:(?:my|our|the) )?(?:family )?tree)?";
const ADDS = [
  form(`${WHO}(?:'s)?(?: names?)?(?: is| are| was| were|(?<bare>'s))(?: called| named)? (?<names>.{2,160}?)${BORN}${DIED}`),
  form(`(?:add|put|enter|include|write)(?: down| in)? ${WHO}(?: named| called|,|:)? (?<names>.{2,160}?)${BORN}${DIED}${TREE}`),
  form(`(?:add|put in|enter|include) (?<names>.{2,60}?)(?: as|,) ${WHO}${BORN}${DIED}${TREE}`),
  form(`(?<names>.{2,160}?) (?:is|are|was|were) ${WHO}${BORN}${DIED}`),
];
const HAS = form(`(?:(?<i>i|we)(?:'ve got| have| had|'ve)|(?<she>she|he|they)(?:'s got| has| had| have)|(?<who>[\\p{L}][\\p{L}'. -]{0,50}?) (?:has|had|have)) ${COUNT}(?:(?:older|younger|big|little|late|twin) )?(?<kin>${KIN_WORDS}|${Object.keys(MANY).join("|")})(?:,|:| -)?(?: named| called| (?:her|his|their|the|whose) names? (?:is|are))?:? (?<names>.{2,160}?)${BORN}${DIED}`);
const ME = form(`(?:my name(?:'s| is)|i am|i'm|start with me,?|start with|this is|me:?)(?: called)? (?<names>.{2,60}?)${BORN}`);
const FACT = form(`(?:(?<who>i|she|he|they|[\\p{L}][\\p{L}'. -]{0,50}?) )?(?:was |were |is |am |'s )?(?<what>born|died|passed away)(?: in| on)? (?<day>[\\p{L}\\d][\\p{L}\\d ,./-]{2,30}?)`), BIRTHDAY = form("(?:(?<who>my|her|his|their|[\\p{L}][\\p{L}'. -]{0,50}?'s) )(?:birthday|date of birth|birth ?date)(?:'s| is| was)(?: on)? (?<day>[\\p{L}\\d][\\p{L}\\d ,./-]{2,30}?)");
const OUT = form(`(?:delete|remove|take out|drop|erase|get rid of|take) (?<who>.{1,60}?)(?: out| off)?(?: (?:of|from) (?:(?:my|our|the) )?(?:family )?tree| out)?`);
const RENAME = [form("(?:change|correct|fix|update) (?<who>her|his|their|my|.{1,50}?'s) (?:last |first |full )?name to (?<name>.{2,60})"), form("(?:rename|change) (?<who>.{1,50}?) to (?<name>.{2,60})"), form("(?:it's|it is|that's|i meant|i said) (?:spelled )?(?<name>[\\p{Lu}].{1,60})", "u")];
const BACK = /^(?:undo|undo (?:that|it|this)|take (?:that|it) back|scratch that|put (?:it|that|him|her|them) back)$/i;
const ABOUT = form(`(?:who(?:'s| is| was)|tell me about|show(?: me)?|what about) (?<who>.{1,60}?)`), OLD = form("(?:how old (?:is|was|am|are) (?<who>.{1,60}?)|what(?:'s| is) (?<his>.{1,60}?)'s age)(?: now)?");
const THEIRS = form(`(?:who (?:is|are|was|were)|what (?:is|are)(?: the names of)?) (?:(?<me>my) |(?<her>her|his|their) |(?<of>.{1,60}?)'s )(?<kin>wife|husband|partner|spouse|${GROUP})`), COUNTS = /^how (?:many|big)(?: people)?(?: are| is| do i have)?(?: (?:in|on))?(?: (?:it|there|that|(?:my|the|our) (?:family )?tree))?(?: now| so far)?$/i, EXTREME = /^who(?:'s| is| was) the (oldest|youngest)(?: (?:one|person|of us|in (?:it|(?:my|the|our) (?:whole |entire )?(?:family(?: ?tree)?|tree))))?$/i;
const HER = /^(?:she|he|they|her|him|them|his|their|it|that|that one|this one)$/i, SIDE = /^(?:(?:on |from )?(?:my |the |our )?(.{2,40}?)(?:'s|s')?(?: side)?)$/i;

/** Names as they are written, or null when the words are no names: "my mom is very sick". */
const NO_NAME = /^(?:an?|the|my|our|your|his|her|their|very|really|so|too|not|no|never|always|still|also|here|there|at|in|on|of|for|from|to|with|over|out|off|up|down|sick|ill|old|older|young|younger|dead|gone|alive|well|fine|ok|okay|great|nice|good|bad|happy|sad|tired|mad|angry|busy|home|away|late|single|married|divorced|both|all|twins|who|what|when|where|why|how|that|this|it|i|we|he|she|they|you|is|are|was|were|be|been|will|would|can|could|has|have|had|do|does|did|if|but|because|as|like|than|now|today|\p{Ll}+ing)$/iu;
/** "Uncle Steve" among the children of a grandmother: Steve is the name, and uncle says he is a son. */
const TITLE = new RegExp(`^(?:(?:my|our) )?(${KIN_WORDS}|cousin) (?=\\p{L})`, "iu"), sexOf = piece => STEPS.get(TITLE.exec(piece)?.[1].toLowerCase())?.at(-1).sex;
const LINKS = /^(?:de|del|della|di|da|dos|von|van|der|den|la|le|bin|al|ten|ter|jr\.?|sr\.?|ii|iii)$/i;
const piecesOf = text => flat(text).split(/\s*(?:,\s*and\s+|,\s*|\s+and\s+|\s*&\s*)/i).filter(Boolean);
function namesIn(text) {
  const pieces = piecesOf(text).map(piece => piece.replace(TITLE, "")); if (!pieces.length || pieces.length > 12) return null; const out = [];
  for (const piece of pieces) {
    const words = piece.split(" "); if (words.length > 5 || words.some(word => !/^[\p{L}][\p{L}'.-]*$/u.test(word) || NO_NAME.test(word))) return null;
    out.push(words.map((word, at) => at && LINKS.test(word) || /^\p{Lu}/u.test(word) ? word : word[0].toUpperCase() + word.slice(1)).join(" "));
  }
  return out;
}
// "George and Helen Baker" are both Bakers: said of two parents or grandparents, not of a brother and a sister.
const COUPLE = /^(?:parent|grandparent|great-?grandparent)$/, bothNamed = (kin, names) => COUPLE.test(kin) && names.length === 2 && !names[0].includes(" ") && names[1].includes(" ") ? [`${names[0]} ${names[1].slice(names[1].indexOf(" ") + 1)}`, names[1]] : names;

/** "1931 in Ohio", "Denver": the day, or "" without one, and the place. Null when it is neither. */
function dayAndPlace(said) {
  const day = readDay(said, "en-US"); if (day) return { day, said, place: "" };
  const PLACE = "(\\p{L}[\\p{L}'. -]*(?:, ?\\p{L}[\\p{L}'. -]*)*)", after = new RegExp(`^(?:(.*?\\d.*?),? (?:in|at) )?${PLACE}$`, "u").exec(said), before = after ? null : new RegExp(`^${PLACE},? (?:in|on) (.*\\d.*)$`, "u").exec(said), when = after?.[1] ?? before?.[2] ?? "", place = after?.[2] ?? before?.[1] ?? "";
  if (!place || !when && !/^\p{Lu}/u.test(place) || /^(?:the|a|an|my|our|his|her)\b/i.test(place)) return null;
  const kept = when ? readDay(when, "en-US") : ""; return kept === null ? null : { day: kept, said: when, place: place.replace(/(^|[ -])\p{Ll}(?=\p{L}{2})/gu, letter => letter.toUpperCase()) };
}
/** "My mom has a brother Steve and a sister Carol": two sentences with one beginning. */
const HEAD = /^((?:i|we|she|he|they|\p{L}[\p{L}'. -]{0,50}?)(?:'ve got|'s got| have got| has got| have| has| had)) (.+)$/iu, NEXT_KIN = new RegExp(`(?:,? and|,) (?=(?:an?|one|two|three|four|five|six|\\d) (?:(?:older|younger|big|little|late|twin|baby) )?(?:${KIN_WORDS}|${Object.keys(MANY).join("|")})\\b)`, "i");
/** A kid called "uncle Steve" is a son. */
const kidOf = (kin, piece) => { const sex = sexOf(piece ?? ""); return !sex ? kin : /^(?:child|kid|baby)$/.test(kin) ? sex === "f" ? "daughter" : "son" : kin === "sibling" ? sex === "f" ? "sister" : "brother" : kin === "parent" ? sex === "f" ? "mother" : "father" : kin; };
const WED = /^(.+? married .+?) (?:in|on) (?:[\p{L}]+ )?[\p{L}\d][\p{L}\d ,./-]*\d[\p{L}\d ,./-]*$/iu;
const SET_DAY = form("(?:change|correct|fix|update|set) (?<who>her|his|their|my|.{1,50}?'s) (?<what>birth ?(?:year|day|date)|year of birth|date of birth|(?:death|dying) (?:year|date|day)|(?:year|date|day) of death) to (?<day>[\\p{L}\\d][\\p{L}\\d ,./-]{2,30})");
const WHEN = form("(?:when (?:was|were) (?<who>.{1,60}?) born|when did (?<gone>.{1,60}?) (?:die|pass away)|where (?:was|were) (?<from>.{1,60}?) born)");
const AND_MY = new RegExp(`^(?:(?:and|plus) )+(?=(?:[Mm]y|[Oo]ur) (?:${KIN_WORDS}|${GROUP}) \\p{Lu}[\\p{L}'.-]*(?:(?:,| and)? \\p{Lu}[\\p{L}'.-]*)*(?:,? (?:who was |was )?born .+| too| as well| also)?[.!]*$)`, "u");
/**
 * What a sentence says about the tree she just spoke of, or null.
 * @param {object} family from createFamily()
 * @param {{ person?: string, pending?: object, steps?: number }|null} lately what her last answer about the tree was
 */
export function parseFamilyTalk(content, family, lately) {
  if (!lately || !family) return null;
  const raw = flat(content); if (!raw || raw.length > 260 || /\?\s*$/.test(raw) && !/^(?:who|how|what|when|tell)/i.test(raw.replace(START, ""))) return null;
  // "And my dad Robert", after somebody else was put in.
  const small = /^(?:(?:and|plus|also|then) )*(?=(?:my|our) )/i.exec(raw), named = small && new RegExp(`^(?:my|our) (?:${KIN_WORDS}) (\\p{L}+)(?:,? (?:who was |was )?born .+| too| as well| also)?[.!]*$`, "iu").exec(raw.slice(small[0].length));
  // "And my dad peter": a first name needs no capital here.
  const plain = (named && isFirstName(named[1]) ? `add ${raw.slice(small[0].length)}` : raw).replace(AND_MY, "add ").replace(START, "").replace(LEAD, "").replace(END, "").trim(); const wed = WED.exec(plain), text = closer(wed ? wed[1] : plain); if (!text) return null;
  if (wed) { const got = parseFamilyTalk(text, family, lately); return got?.do === "adds" ? { ...got, wed: true } : null; }
  const head = HEAD.exec(text), more = head?.[2].split(NEXT_KIN); if (more?.length > 1 && more.length < 7) { const all = more.map(one => parseFamilyTalk(`${head[1]} ${one}`, family, lately)); if (all.every(one => one?.do === "adds")) return { ...all[0], rows: all.flatMap(({ rows }) => rows) }; }
  // "My mom is Anna and my dad is Peter" is two sentences.
  const both = text.split(/(?:,? and|,) (?=(?:my|our|his|her) )/i); if (both.length > 1 && both.length < 7) {
    // "My brother is Tom and his wife is Sara": his is the brother's.
    for (let at = 1; at < both.length; at++) if (/^(?:his|her) /i.test(both[at])) { const before = new RegExp(`^(?:add )?my ((?:(?:${KIN_WORDS})'s )*(?:${KIN_WORDS}))\\b`, "i").exec(both[at - 1])?.[1]; if (!before) return null; both[at] = both[at].replace(/^(?:his|her) /i, `my ${before}'s `); }
    const all = both.map(one => parseFamilyTalk(one, family, lately)), [first, ...more] = all; if (all.every(Boolean) && more.every(({ do: how }) => how === "adds") && ["adds", "me"].includes(first.do)) return { ...first, rows: all.flatMap(({ rows = [] }) => rows) };
  }
  const { read, me } = family, last = read.person(lately.person) ? lately.person : ""; let m;
  /** One person by name or by "she": an id, null for several, undefined for nobody. */
  const who = words => { const said = flat(words).replace(/'s$/i, ""); if (/^(?:me|i|myself|my)$/i.test(said)) return me || undefined; if (HER.test(said)) { const sex = /^(?:she|her)$/i.test(said) ? "f" : /^(?:he|him|his)$/i.test(said) ? "m" : ""; const near = [...new Set([last, ...lately.recent ?? []])].filter(id => { const one = read.person(id); return one && (!sex || !one.sex || one.sex === sex); }); return near.find(id => id === last || read.person(id).sex === sex) ?? near[0]; } const kin = new RegExp(`^(?:my |our )?(${GROUP}|wife|husband|partner|spouse)$`, "i").exec(said), found = (kin ? relatives(family, me, kin[1]) : called(family, me, said)).map(({ id }) => id); return found.length === 1 ? found[0] : found.length ? null : undefined; };
  const day = said => said === undefined ? "" : readDay(said.replace(/[,.; ]+$/, ""), "en-US");

  if (lately.pending?.sides) { const said = SIDE.exec(text)?.[1], ids = lately.pending.sides.ids, hit = said && ids.filter(id => read.named(said).some(one => one.id === id) || new RegExp(`^(?:${{ f: "mom|mother|mum|maternal|mama", m: "dad|father|paternal|papa" }[read.person(id).sex] ?? "(?!)"})$`, "i").test(said)); if (hit?.length === 1) return { do: "adds", rows: lately.pending.rows.map(row => ({ ...row, side: hit[0] })) }; }
  if (lately.pending?.rows && !family.size) { m = ME.exec(text); const names = namesIn(m ? m.groups.names : text); if (names?.length === 1 && (m || lately.pending.rows.length || isFirstName(names[0].split(" ")[0]) || /^\p{Lu}\S* (?:\S+ )*\p{Lu}\S*$/u.test(text)) && (m || !/^(?:delete|remove|cancel|undo|stop|clear|erase|start|open|close|show|help|never|skip|forget|add|put|make|play|what|who|why|nothing|nobody|no|yes)\b/i.test(text))) return { do: "me", name: names[0], born: day(m?.groups.born) ?? "", rows: lately.pending.rows }; }
  // Nobody is in the tree before the owner is, so what was said so far waits with her question.
  if (lately.pending?.rows?.length && !family.size) {
    const rows = lately.pending.rows, gone = OUT.exec(text)?.groups.who.toLowerCase();
    if (BACK.test(text)) return { do: "waits", rows: rows.slice(0, -1) };
    if (gone && rows.some(row => row.name.toLowerCase().split(" ").includes(gone.split(" ")[0]))) return { do: "waits", rows: rows.filter(row => !row.name.toLowerCase().split(" ").includes(gone.split(" ")[0])) };
    if (gone && namesIn(gone)?.length === 1 && /^\p{Lu}/u.test(OUT.exec(text).groups.who)) return { do: "nobody", name: OUT.exec(text).groups.who };
    if (COUNTS.test(text) || EXTREME.test(text)) return { do: "adds", rows: [] };
  }
  if (BACK.test(text)) return family.canUndo && lately.steps ? { do: "undo", steps: lately.steps } : null;

  if (COUNTS.test(text) && family.size) return { do: "count" };
  if ((m = EXTREME.exec(text)) && family.size) return { do: "extreme", which: m[1].toLowerCase() };
  if ((m = OLD.exec(text))) { const id = who(m.groups.who ?? m.groups.his); return id ? { do: "age", id } : HER.test(m.groups.who ?? m.groups.his) ? { do: "who" } : null; }
  if ((m = THEIRS.exec(text))) { const { me: mine, her, of, kin } = m.groups, id = mine ? me : who(her ?? of); return id ? { do: "theirs", id, kin } : null; }
  if ((m = WHEN.exec(text))) { const { who: born, gone, from } = m.groups, id = who(born ?? gone ?? from); return id ? { do: "when", id, field: from ? "place" : gone ? "died" : "born" } : null; }
  if ((m = ABOUT.exec(text))) { const id = who(m.groups.who); return id ? { do: "about", id } : null; }
  if (/^(?:who|how|what|when|where|why|which|is|are|does|do|did|can|could|tell|show)\b/i.test(text)) return null;

  if ((m = SET_DAY.exec(text))) { const id = who(m.groups.who), kept = readDay(m.groups.day, "en-US"); if (id && kept !== undefined) return kept ? { do: "fact", id, field: /death|dying/i.test(m.groups.what) ? "died" : "born", day: kept } : { do: "no_day", id }; }
  if ((m = BIRTHDAY.exec(text)) ?? (m = FACT.exec(text.replace(/\b(was|were|is) (?:actually|really) (?=born)/i, "$1 ")))) {
    const { who: said, what = "born", day: when } = m.groups, id = said ? who(said) : last, both = dayAndPlace(when), kept = both ? both.day : null;
    // "My son Ben was born in 2009", and there is no Ben yet.
    const fresh = id === undefined && both && new RegExp(`^(?:add )?((?:my|our) (?:${KIN_WORDS}) \\p{L}[\\p{L}'. -]*)$`, "iu").exec(said ?? "")?.[1];
    if (fresh) { const got = parseFamilyTalk(`add ${fresh}${kept ? `, ${what} ${both.said}` : ""}`, family, lately); if (got?.do === "adds") return both.place ? { ...got, rows: got.rows.map((row, at) => at ? row : { ...row, place: both.place }) } : got; }
    if (id && both?.place && /^born$/i.test(what)) return { do: "fact", id, field: "born", day: kept, place: both.place };
    if (!id && kept && (!said || HER.test(said))) return { do: "who" };
    if (id && kept) return { do: "fact", id, field: /^born$/i.test(what) ? "born" : "died", day: kept };
    if (id && kept === null && /\d|birthday/i.test(when + text) && /\d/.test(when)) return { do: "no_day", id };
  }
  if (!family.size && (m = ME.exec(text))) { const names = namesIn(m.groups.names), born = day(m.groups.born); if (names?.length === 1 && born !== null) return { do: "me", name: names[0], born, rows: [] }; }
  for (const [at, shape] of RENAME.entries()) if ((m = shape.exec(text))) { const id = at === 2 ? last : who(m.groups.who), names = namesIn(m.groups.name); if (id && names?.length === 1) return { do: "rename", id, name: names[0], part: /\blast name\b/i.test(text) ? "last" : /\bfirst name\b/i.test(text) ? "first" : "" }; }
  if ((m = OUT.exec(text))) { const id = who(m.groups.who); if (id) return { do: "out", id }; if (id === null) return { do: "several" }; return id === undefined && family.size && /^\p{Lu}/u.test(m.groups.who) && namesIn(m.groups.who)?.length === 1 ? { do: "nobody", name: m.groups.who } : null; }

  // A cousin hangs from an aunt or uncle, so the tree has to know from which.
  if (family.size && (m = form("(?:add|put in|include|enter) (?:my|our) cousin(?: named| called|,)? (?<name>.{2,60}?)").exec(text)) && namesIn(m.groups.name)?.length === 1) return { do: "cousin", name: namesIn(m.groups.name)[0] };

  for (const shape of [HAS, ...ADDS]) {
    if (!(m = shape.exec(text))) continue;
    const got = m.groups, names = namesIn(got.names), one = got.kin.toLowerCase(), kin = MANY[one] ?? one, born = day(got.born), died = day(got.died); if (!names || got.bare && !names.every(name => got.names.includes(name)) || !STEPS.has(kin) || names.length > 1 && (!MANY[one] || got.born || got.died)) continue;
    const word = got.her ?? got.she ?? got.of ?? got.who, chain = (got.chain ?? "").toLowerCase().match(new RegExp(KIN_WORDS, "g")) ?? [];
    let of = me; if (word && !/^(?:my|our)$/i.test(word)) { of = who(word); if (of === null) return { do: "several" }; if (of === undefined) { const kinless = new RegExp(`^(?:my|our) (${KIN_WORDS})$`, "i").test(word); if (kinless || HER.test(word)) continue; return family.size && namesIn(word) ? { do: "nobody", name: word } : null; } }
    if (born === null || died === null) return { do: "no_day", id: "" };
    return { do: "adds", rows: [...bothNamed(kin, names).map((name, nr) => ({ do: "add", at: of, of: "", chain, kin: kidOf(kin, piecesOf(got.names)[nr]), name, born: got.born ?? "", died: got.died ?? "" })), ...(lately.waiting ?? []).map(row => ({ ...row, late: true }))] };
  }
  return null;
}
/** "Grandma Rose", "my uncle Bill", "Rose Miller": the word for the relative picks the right Rose, where there are two. */
function called(family, me, said) {
  const { read } = family, kin = TITLE.exec(said)?.[1].toLowerCase(), all = read.named(said.replace(/^(?:my|our) (?=\p{Lu})/u, "")); if (!kin || all.length) return all;
  const found = read.named(said.replace(TITLE, "")), own = found.filter(({ id }) => relatives(family, me, kin).some(one => one.id === id)); return own.length ? own : found;
}
function relatives(family, id, word) {
  const { read } = family, at = { read, me: id, tree: family.tree }; if (!/^(?:wife|husband|partner|spouse)$/i.test(word)) return groupOf(at, word);
  const sex = /^wife$/i.test(word) ? "f" : /^husband$/i.test(word) ? "m" : ""; return read.partnersOf(id).map(read.person).filter(one => nameOf(one) && (!sex || !one.sex || one.sex === sex));
}

/** "In 1950", "on March 3, 1948". */
const on = (kept, locale) => `${/-\d\d-\d\d$/.test(kept) ? "on" : "in"} ${dayWords(kept, locale)}`;
const years = one => yearOf(one.born) && yearOf(one.died) ? lifeYears(one) : yearOf(one.born) ? `born ${dayWords(one.born.replace(/^(~?\d{4}).*/, "$1"), "en-US")}` : yearOf(one.died) ? `died ${yearOf(one.died)}` : "";
/** How old somebody is or was, as a sentence. */
function ageOf(person, me, locale, now) {
  const name = person.id === me ? "You" : nameOf(person), born = yearOf(person.born), died = yearOf(person.died), was = person.id === me ? "were" : "was"; if (!born) return `The tree does not say when ${name === "You" ? "you were" : `${name} was`} born. Tell me, for example “${name === "You" ? "I was" : `${person.first ?? name} was`} born in 1950”.`;
  const [, y, mo, d] = /(\d{4})-(\d\d)-(\d\d)$/.exec(person.born) ?? [], today = person.died ? /(\d{4})-(\d\d)-(\d\d)$/.exec(person.died)?.slice(1).map(Number) : [now.getFullYear(), now.getMonth() + 1, now.getDate()];
  const exact = d && today && !person.born.startsWith("~") ? today[0] - y - (today[1] < +mo || today[1] === +mo && today[2] < +d ? 1 : 0) : null, end = died ?? now.getFullYear();
  if (person.gone) return died ? `${name} ${was} born ${on(person.born, locale)} and died ${on(person.died, locale)}, at ${exact ?? `about ${end - born}`}.` : `${name} ${was} born ${on(person.born, locale)}. The tree does not say when ${name} died.`;
  return exact !== null ? `${name} ${person.id === me ? "are" : "is"} ${exact}, born ${on(person.born, locale)}.` : `${name} ${was} born ${on(person.born, locale)}, so ${end - born ? `${end - born - 1} or ${end - born}` : "not one yet"}. With the whole birthday I can say it exactly.`;
}

/** Questions change nothing, so "undo that" after one is still about the last change. */
const ASKS = new Set(["when", "count", "extreme", "age", "theirs", "about", "nobody", "several", "who", "no_day"]);
/**
 * Does it. `lately` in the answer is what the next sentence may lean on.
 * @returns {{ text: string, person: string, lately: object }}
 */
export function answerFamilyTalk(wish, family, { locale = "en-US", owner = "", now = new Date(), lately = null } = {}) {
  const recent = [...new Set([lately?.person, ...lately?.recent ?? []])].filter(Boolean).slice(0, 6), told = (text, person = "", more = {}) => ({ text, person, lately: { person, recent, ...(lately?.steps && ASKS.has(wish.do) ? { steps: lately.steps } : {}), ...(lately?.pending?.rows && !family.size ? { pending: lately.pending } : {}), ...more } }), name = id => id === family.me ? "you" : nameOf(family.read.person(id)), room = () => family.kept ? "" : " There is no room to keep this. It is gone when you close Athena.";
  switch (wish.do) {
    case "undo": { let done = 0; while (done < wish.steps && family.undo()) done++; return told("Taken back.", ""); }
    case "waits": return { ...told(wish.rows.length ? "Taken back. What is your name? Then I put the others in." : "Taken back."), lately: { person: "", pending: { rows: wish.rows } } };
    case "several": return told("There is more than one person with that name in your family tree. Say the whole name.");
    case "who": return told("Who do you mean? Say the name.");
    case "cousin": return told(`Whose child is ${wish.name}? Say it like “${wish.name} is Bill's son”.`);
    case "nobody": return told(`I found nobody called ${wish.name} in your family tree.`);
    case "no_day": return told("I could not read that day. Say it like “March 12, 1932”, or only the year.", wish.id);
    case "count": { const people = family.tree.people.filter(one => nameOf(one)).length; return told(people === 1 ? "One person, you." : `${people} people, you among them.`); }
    case "extreme": { const dated = family.tree.people.filter(one => nameOf(one) && yearOf(one.born)).sort((a, b) => a.born.replace("~", "").localeCompare(b.born.replace("~", ""))); if (dated.length < 2) return told("The tree knows too few birthdays to say. Tell me some, for example “my mom was born in 1950”."); const one = wish.which === "oldest" ? dated[0] : dated.at(-1), without = family.tree.people.filter(each => nameOf(each)).length - dated.length; return told(`${one.id === family.me ? "You, " : `${nameOf(one)}, `}born ${on(one.born, locale)}.${without ? ` For ${without} of the others there is no birthday in the tree.` : ""}`, one.id); }
    case "age": return told(ageOf(family.read.person(wish.id), family.me, locale, now), wish.id);
    case "when": { const person = family.read.person(wish.id), name_ = wish.id === family.me ? "you were" : wish.field === "died" ? nameOf(person) : `${nameOf(person)} was`, kept = person[wish.field]; return told(!kept ? `The tree does not say ${wish.field === "place" ? "where" : "when"} ${name_} ${wish.field === "died" ? "died" : "born"}.` : `${name_[0].toUpperCase()}${name_.slice(1)} ${wish.field === "died" ? "died" : "born"} ${wish.field === "place" ? `in ${kept}` : on(kept, locale)}.`, wish.id); }
    case "theirs": { const found = relatives(family, wish.id, wish.kin), whose = wish.id === family.me ? "your" : `${nameOf(family.read.person(wish.id))}'s`; return found.length ? told(`${listed(found.map(one => [nameOf(one), years(one) && `(${years(one)})`].filter(Boolean).join(" ")))}.`, found.length === 1 ? found[0].id : "") : told(`The tree does not know ${whose} ${wish.kin.toLowerCase()} yet.`, wish.id); }
    case "about": {
      const { read, me } = family, person = read.person(wish.id), kin = wish.id === me ? "you" : kinOf(read, me, wish.id), life = [person.born && `born ${on(person.born, locale)}`, person.died ? `died ${on(person.died, locale)}` : ""].filter(Boolean).join(", ");
      const mates = read.partnersOf(wish.id).map(read.person).filter(nameOf).map(nameOf), kids = read.childrenOf(wish.id).map(read.person).filter(nameOf).map(nameOf);
      return told(`${nameOf(person)} ${kin === "you" ? "is you" : !kin ? "is in your family tree" : kin.kind === "marriage" ? "is related to you by marriage" : `is your ${small(kinWords(kin, person.sex))}`}${life ? `, ${life}` : ""}.${mates.length ? ` Partner: ${listed(mates)}.` : ""}${kids.length ? ` Children: ${listed(kids)}.` : ""}`, wish.id);
    }
    case "fact": { const person = family.read.person(wish.id); if (wish.place) { family.change(wish.id, { place: wish.place, ...(wish.day ? { born: wish.day } : {}) }); return told(`${wish.id === family.me ? "You were" : `${nameOf(person)} was`} born ${wish.day ? `${on(wish.day, locale)} ` : ""}in ${wish.place}. That is in your family tree now.${room()}`, wish.id, { steps: 1 }); } if (wish.field === "died" && yearOf(person.born) > yearOf(wish.day) || wish.field === "born" && person.died && yearOf(person.died) < yearOf(wish.day)) return told(`That can't be right: ${nameOf(person)} ${wish.field === "died" ? `was born ${on(person.born, locale)}` : `died ${on(person.died, locale)}`}.`, wish.id); family.change(wish.id, { [wish.field]: wish.day }); return told(`${wish.id === family.me ? "You were" : `${nameOf(person)}${wish.field === "born" ? " was" : ""}`} ${wish.field} ${on(wish.day, locale)}. That is in your family tree now.${room()}`, wish.id, { steps: 1 }); }
    case "rename": { const old = family.read.person(wish.id), before = nameOf(old), words = split(wish.name, old), fields = wish.part === "last" ? { last: wish.name } : wish.part === "first" ? { first: wish.name } : words; family.change(wish.id, fields); return told(`Changed: ${before} is ${nameOf(family.read.person(wish.id))} now.${room()}`, wish.id, { steps: 1 }); }
    case "out": { if (wish.id === family.me) return told("The tree hangs from you, so you stay in it. To begin again, open the page and choose New tree.", wish.id); const was = nameOf(family.read.person(wish.id)), how = family.remove(wish.id); return told(how === "blank" ? `${was} is out. An empty place stays, because it holds others together.` : `${was} is out of your family tree.`, "", { steps: 1 }); }
    case "me": { const words = split(wish.name), id = family.start({ ...words, ...(wish.born ? { born: wish.born } : {}) }); if (!wish.rows.length) return told(`Your family tree begins with you, ${words.first}. Now tell me about the others, for example “my mom is Linda Cole, born 1950”.${room()}`, id, { steps: 1 }); const next = addAll(wish.rows.map(row => ({ ...row, at: id })), 1); return { ...next, text: `It begins with you, ${words.first}. ${next.text}` }; }
    default: {
      if (family.size) { const got = addAll(wish.rows, 0); return wish.wed ? { ...got, text: `${got.text} It keeps no wedding days.` } : got; }
      // The first one hangs from the owner, so the tree needs their name before.
      // Two people said one after the other both wait for that name.
      const waits = lately?.pending?.sides ? [] : lately?.pending?.rows ?? [], rows = [...waits.filter(row => !wish.rows.some(one => one.name === row.name && one.kin === row.kin)), ...wish.rows];
      const mine = split(flat(owner)); if (!mine.first) return { ...told("First I need you in the tree. What is your name?"), lately: { person: "", pending: { rows } } };
      const id = family.start(mine); return addAll(rows.map(row => ({ ...row, at: id })), 1);
    }
  }
  function addAll(rows, before) {
    const added = [], late = [], notes = [], waiting = []; let stuck = null, more = 0;
    for (const row of rows) {
      const there = row.chain.length ? null : relatives(family, row.at, row.kin).find(one => nameOf(one).toLowerCase() === row.name.toLowerCase()); if (there) { notes.push(`${nameOf(there)} is in your family tree already.`); continue; }
      const got = answerFamily(row, seenFrom(family, row.at), { locale });
      if (got.added && row.place) { family.change(got.added, { place: row.place }); more++; }
      if (got.added) { added.push(got.added); if (row.late) late.push(got.added); } else if (got.missing) { waiting.push(row); notes.push(`To put ${row.name} in I have to know who stands between you. Tell me that one first, for example “my mom is Linda Cole”, and ${row.name} follows by itself.`); } else if (got.sides) { stuck = { rows: rows.slice(rows.indexOf(row)), sides: got.sides }; notes.push(got.text); break; } else notes.push(got.text);
    }
    const steps = before + added.length + more, fresh = added.filter(id => !late.includes(id)), person = fresh.length === 1 ? fresh[0] : "", names = added.map(name), kin = added.map(id => kinOf(family.read, family.me, id)), words = kin.map((one, at) => one && one.kind !== "marriage" ? small(kinWords(one, family.read.person(added[at]).sex)) : ""), same = new Set(words).size === 1 && words[0];
    const what = !added.length ? "" : added.length === 1 ? `${names[0]} is in your family tree now${words[0] ? `, as your ${words[0]}` : ""}.` : same || !words.some(Boolean) ? `${listed(names)} are in your family tree now${same ? `, each as your ${same}` : ""}.` : `In your family tree now: ${listed(names.map((one, at) => words[at] ? `${one} as your ${words[at]}` : one))}.`;
    return { text: `${[what, ...new Set(notes)].filter(Boolean).join(" ")}${room()}`, person, lately: { person, recent: [...fresh.reverse(), ...late, ...recent], ...(steps ? { steps } : {}), ...(stuck ? { pending: stuck } : {}), ...(waiting.length ? { waiting } : {}) } };
  }
}
/* "How old is my grandmother", asked out of the blue: answered when the tree holds who was meant, and what was asked. */
const KIN_ASKED = `(?<chain>(?:(?:${KIN_WORDS})'s )*)(?<kin>${GROUP}|wife|husband|partner|spouse)`, FIRST_BORN = /^(?:who (?:in|from|of) (?:my|our) (?:whole |entire )?family (?:was born first|is (?:the )?oldest)|who(?:'s| is| was) the (oldest|youngest)(?: (?:person|one|member|relative))? (?:in|of) (?:my|our) (?:whole |entire )?family)$/i;
const AGES = form(`how old (?:is|are|was|were) (?:my|our) ${KIN_ASKED}(?: now)?`, "iu"), MANY_OF = form(`how many (?<what>${GROUP}) (?:does|do|did|has|have) (?:my|our) ${KIN_ASKED}(?: have| had| got)?`, "iu"), THE_DAY = form(`(?:when (?:was|were) (?:my|our) ${KIN_ASKED} born|when did (?:my|our) ${KIN_ASKED.replace("<chain>", "<chain2>").replace("<kin>", "<kin2>")} (?:die|pass away))`, "iu");
const THEIR_NAME = form(`what(?:'s| is| was| are| were) (?:(?:the names? of (?:my|our) ${KIN_ASKED})|(?:(?:my|our) ${KIN_ASKED.replace("<chain>", "<chain2>").replace("<kin>", "<kin2>")}'s? names?))`, "iu"), THE_PLACE = form(`where (?:was|were|is|are) (?:my|our) ${KIN_ASKED} (?:born|from)`, "iu");
export function askFamily(content, family, { locale = "en-US", now = new Date() } = {}) {
  if (!family?.size) return null; const text = flat(content).replace(START, "").replace(LEAD, "").replace(END, ""), { read, me } = family, told = (answer, person = "") => ({ text: answer, person }); let m;
  if ((m = FIRST_BORN.exec(text))) return family.tree.people.filter(one => nameOf(one) && yearOf(one.born)).length > 1 ? answerFamilyTalk({ do: "extreme", which: (m[1] ?? "oldest").toLowerCase() }, family, { locale, now }) : null;
  /** "My mom's sister": everybody the words fit. */
  const meant = ({ chain, kin }) => { let from = [me]; for (const word of [...(chain ?? "").toLowerCase().match(new RegExp(KIN_WORDS, "g")) ?? [], kin]) from = [...new Set(from.flatMap(id => relatives(family, id, word).map(one => one.id)))]; return from.map(read.person); };
  const row = (one, words) => `- ${nameOf(one)}: ${words}`, several = rows => rows.length > 12 ? null : told(`${rows.length} in your family tree:\n\n${rows.join("\n")}`);
  if ((m = AGES.exec(text))) { const all = meant(m.groups), dated = all.filter(one => yearOf(one.born)); return !dated.length ? null : all.length === 1 ? told(ageOf(all[0], me, locale, now), all[0].id) : several(all.map(one => yearOf(one.born) ? `- ${ageOf(one, me, locale, now).replace(/ With the whole birthday.*$/, "")}` : row(one, "no birthday in the tree"))); }
  if ((m = MANY_OF.exec(text))) { const all = meant(m.groups); if (!all.length) return null; const has = one => { const found = relatives(family, one.id, m.groups.what); return found.length ? `${found.length}: ${listed(found.map(nameOf))}` : "none"; }; return all.length === 1 ? told(`In your family tree, ${nameOf(all[0])} has ${has(all[0])}.`, all[0].id) : several(all.map(one => row(one, has(one)))); }
  if ((m = THEIR_NAME.exec(text))) { const { chain, kin, chain2, kin2 } = m.groups, all = meant(kin ? { chain, kin } : { chain: chain2, kin: kin2 }); return all.length && all.length < 13 ? told(`In your family tree: ${listed(all.map(nameOf))}.`, all.length === 1 ? all[0].id : "") : null; }
  if ((m = THE_PLACE.exec(text))) { const all = meant(m.groups).filter(one => one.place); return !all.length ? null : all.length === 1 ? told(`Your family tree says ${all[0].place} for ${nameOf(all[0])}.`, all[0].id) : several(all.map(one => row(one, one.place))); }
  if ((m = THE_DAY.exec(text))) { const { chain, kin, chain2, kin2 } = m.groups, field = kin ? "born" : "died", all = meant(kin ? { chain, kin } : { chain: chain2, kin: kin2 }); if (!all.some(one => one[field])) return null; const say = one => one[field] ? `${field === "born" ? "was born" : "died"} ${on(one[field], locale)}` : field === "born" ? "no birthday in the tree" : "no day in the tree"; return all.length === 1 ? told(`${nameOf(all[0])} ${say(all[0])}.`, all[0].id) : several(all.map(one => row(one, say(one).replace(/^was /, "")))); }
  return null;
}
/** "Linda Cole" as first and last, "Lynda" alone keeps the last name there was. */
function split(said, old = null) {
  const words = flat(said).split(" ").filter(Boolean), cut = words.findIndex((word, at) => at && /^\p{Ll}/u.test(word)), at = cut > 0 ? cut : Math.max(1, words.length - 1);
  return { first: words.slice(0, at).join(" "), last: words.slice(at).join(" ") || old?.last || "" };
}
/** The same tree seen from somebody else, for "Tim's wife". */
const seenFrom = (family, me) => ({ me, get read() { return family.read; }, get tree() { return family.tree; }, get size() { return family.size; }, get kept() { return family.kept; }, refuses: family.refuses, add: family.add });
