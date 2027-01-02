/**
 * FAMILY-REAL-1: the words for relatives, as steps. "My grandma" is a parent and
 * then a mother, "my mother in law" a partner and then a mother. Whoever stands
 * between may be missing in the tree: then an empty place is made for them, so
 * nobody has to be told in a certain order. Pure logic, no DOM and no model.
 */
import { RegExp } from "./kept-pattern.mjs";
import { kinWords, nameOf } from "./family-tree.mjs";

const P = "parent", S = "sibling", C = "child", B = "partner", at = (rel, sex = "", more = {}) => ({ rel, sex, ...more });
const ROWS = [
  ["mother|mom|mum|mommy|mummy|mama|momma", [at(P, "f")]], ["father|dad|daddy|papa|pops?", [at(P, "m")]], ["parent", [at(P)]],
  ["sister|sis", [at(S, "f")]], ["brother|bro", [at(S, "m")]], ["sibling", [at(S)]], ["daughter", [at(C, "f")]], ["son", [at(C, "m")]], ["child|kid|baby", [at(C)]],
  ["wife", [at(B, "f")]], ["husband|hubby", [at(B, "m")]], ["partner|spouse|fiancée?", [at(B)]], ["girlfriend", [at(B, "f")]], ["boyfriend", [at(B, "m")]], ["ex[- ]wife", [at(B, "f", { ex: true })]], ["ex[- ]husband", [at(B, "m", { ex: true })]],
  ["grandmother|grandma|granny|grandmom|nana|nan|nanna|grammy|gran|oma|abuela", [at(P), at(P, "f")]], ["grandfather|grandpa|granddad|grandad|gramps|opa|abuelo|papaw", [at(P), at(P, "m")]], ["grandparent", [at(P), at(P)]],
  ["great[- ]?(?:grandmother|grandma|granny|nana)", [at(P), at(P), at(P, "f")]], ["great[- ]?(?:grandfather|grandpa|granddad|grandad)", [at(P), at(P), at(P, "m")]], ["great[- ]?grandparent", [at(P), at(P), at(P)]],
  ["great[- ]?great[- ]?(?:grandmother|grandma)", [at(P), at(P), at(P), at(P, "f")]], ["great[- ]?great[- ]?(?:grandfather|grandpa)", [at(P), at(P), at(P), at(P, "m")]],
  ["granddaughter", [at(C), at(C, "f")]], ["grandson", [at(C), at(C, "m")]], ["grandchild|grandkid|grandbaby", [at(C), at(C)]], ["great[- ]?granddaughter", [at(C), at(C), at(C, "f")]], ["great[- ]?grandson", [at(C), at(C), at(C, "m")]], ["great[- ]?(?:grandchild|grandkid)", [at(C), at(C), at(C)]],
  ["aunt|auntie|aunty|tia", [at(P), at(S, "f")]], ["uncle|tio", [at(P), at(S, "m")]], ["great[- ]?aunt", [at(P), at(P), at(S, "f")]], ["great[- ]?uncle", [at(P), at(P), at(S, "m")]], ["niece", [at(S), at(C, "f")]], ["nephew", [at(S), at(C, "m")]],
  ["cousin|first cousin", [at(P), at(S), at(C)]], ["second cousin", [at(P), at(P), at(S), at(C), at(C)]],
  ["mother[- ]in[- ]law", [at(B), at(P, "f")]], ["father[- ]in[- ]law", [at(B), at(P, "m")]], ["son[- ]in[- ]law", [at(C), at(B, "m")]], ["daughter[- ]in[- ]law", [at(C), at(B, "f")]], ["sister[- ]in[- ]law", [at(B), at(S, "f")]], ["brother[- ]in[- ]law", [at(B), at(S, "m")]],
  ["step[- ]?(?:mother|mom|mum)", [at(P, "m"), at(B, "f", { fresh: true })]], ["step[- ]?(?:father|dad)", [at(P, "f"), at(B, "m", { fresh: true })]], ["step[- ]?daughter", [at(B), at(C, "f", { fresh: true })]], ["step[- ]?son", [at(B), at(C, "m", { fresh: true })]], ["step[- ]?(?:child|kid)", [at(B), at(C, "", { fresh: true })]],
  ["half[- ]?sister", [at(P), at(C, "f", { fresh: true })]], ["half[- ]?brother", [at(P), at(C, "m", { fresh: true })]], ["step[- ]?sister", [at(P), at(B, "", { fresh: true }), at(C, "f", { fresh: true, alone: true })]], ["step[- ]?brother", [at(P), at(B, "", { fresh: true }), at(C, "m", { fresh: true, alone: true })]],
];
const ODD = { child: "children", grandchild: "grandchildren", wife: "wives", kid: "kids", baby: "babies", grandbaby: "grandbabies", "great[- ]?(?:grandchild|grandkid)": "great[- ]?(?:grandchildren|grandkids)", "step[- ]?(?:child|kid)": "step[- ]?(?:children|kids)" };
const plural = words => words.split(/\|(?![^(]*\))/).map(word => ODD[word] ?? (/in\[- \]law$/.test(word) ? `${word.replace("[- ]in[- ]law", "")}s[- ]in[- ]law` : `${word.replace(/s\?$/, "")}s`)).join("|");
const KINS = ROWS.map(([words, path]) => ({ path, one: new RegExp(`^(?:${words})$`, "i"), many: new RegExp(`^(?:${plural(words)})$`, "i"), words, plurals: plural(words) }));
const longest = lists => lists.flatMap(words => words.split(/\|(?![^(]*\))/)).sort((a, b) => b.length - a.length).join("|");
/** One relative, and several, as a piece of a pattern. */
export const ONE = longest(KINS.map(({ words }) => words)), SOME = longest(KINS.map(({ plurals }) => plurals));
/** The steps to a relative. @returns {{path: object[], many: boolean}|null} */
export function kinOfWord(word) { const said = String(word).trim(); for (const { one, many, path } of KINS) { if (one.test(said)) return { path, many: false }; if (many.test(said)) return { path, many: true }; } return null; }
export const LAST = { parent: ["mother", "father", "parent"], sibling: ["sister", "brother", "brother or sister"], child: ["daughter", "son", "child"], partner: ["wife", "husband", "partner"] };
export const wordFor = ({ rel, sex }) => LAST[rel][sex === "f" ? 0 : sex === "m" ? 1 : 2];

/**
 * Everybody a path leads to, before its last step: people who are there, and
 * places that are still empty. An empty place is {from, todo}: whose it is, and
 * the steps that have to be made first.
 */
export function spots(read, from, path) {
  let now = [{ id: from, todo: [], word: "" }];
  for (const step of path) now = now.flatMap(spot => {
    const open = (sex, word) => ({ id: "", from: spot.id || spot.from, todo: [...spot.todo, { ...step, sex }], word: word ?? "" });
    const fits = ids => ids.filter(id => !step.sex || !read.person(id).sex || read.person(id).sex === step.sex), known = ids => ids.map(id => ({ id, todo: [], word: "" }));
    if (!spot.id) return step.rel === P && !step.sex ? [open("f"), open("m")] : [open(step.sex)];
    if (step.rel === P) {
      const own = read.parentsOf(spot.id), sure = own.filter(id => step.sex && read.person(id).sex === step.sex); if (sure.length) return known(sure);
      if (step.sex) { const maybe = own.filter(id => !read.person(id).sex); return maybe.length ? known(maybe) : [open(step.sex)]; }
      const blank = own.filter(id => !read.person(id).sex && !nameOf(read.person(id))), sexes = own.map(id => read.person(id).sex); if (own.length > 1) return known(own);
      if (!own.length || blank.length) return [open("f"), open("m")]; return [...known(own), ...sexes.includes("f") ? [open("m")] : sexes.includes("m") ? [open("f")] : [open("")]];
    }
    const found = step.fresh ? step.rel === B ? fits(read.partnersOf(spot.id)).filter(id => !read.parentsOf(from).includes(id)) : [] : fits(step.rel === S ? read.siblingsOf(spot.id) : step.rel === C ? read.childrenOf(spot.id) : read.partnersOf(spot.id));
    return found.length ? known(found) : step.rel === B || step.fresh ? [open(step.sex)] : [];
  });
  return now;
}
/** Makes the empty places on the way. @returns the person the last step starts from, or "" */
export function reached(family, spot, make) { let id = spot.id || spot.from; for (const step of spot.todo) { id = make(id, step, {}); if (!id) return ""; } return id; }

/** How a relative of a relative is called, by the steps alone: {up, down, mate}. Null where no word fits. */
function degrees(path) {
  let up = 0, down = 0, mate = false;
  for (const { rel } of path) {
    if (mate) return null;
    if (rel === B) { if (!up && !down) return null; mate = true; } else if (rel === P) { if (!down) up++; else if (down > 1) down--; else return null; } else if (rel === S) { if (!down) { up++; down = 1; } } else if (up > 1 && !down) return null; else down++;
  }
  return { up, down, mate };
}
const WHOSE = `(?:my|your|our|a|someone's|somebody's|his|her|their)`, TO = "(?: to (?:me|you|us|him|her|them))";
const ASKED = [`(?:what|who)(?:'s| is| are| would| do| does)?(?: be)? ${WHOSE} (?<kins>(?:(?:${ONE})'?s )+(?:${ONE}|${SOME}))(?: be)?(?:${TO}| called| considered)+`, `what (?:do|would|should) (?:i|you|we) call ${WHOSE} (?<kins>(?:(?:${ONE})'?s )+(?:${ONE}|${SOME}))`, `how (?:is|am) (?:i related to )?${WHOSE} (?<kins>(?:(?:${ONE})'?s )+(?:${ONE}))(?: related(?:${TO})?)?`].map(words => new RegExp(`^${words}$`, "i"));
/** "What is my cousin's son to me": the word for it. English. @returns {string} what she says, or "" */
export function kinCalled(said) {
  const text = String(said ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim().replace(/^(?:(?:hey|ok|okay|so|and|um|athena)[, ]+)+/i, "").replace(/[.?! ]+$/, ""), hit = ASKED.map(form => form.exec(text)).find(Boolean); if (!hit) return "";
  const words = hit.groups.kins.split(new RegExp(`(?<=^|'s |s )(?=(?:${ONE}|${SOME})(?:'?s )?)`, "i")).map(word => word.trim().replace(/'s$/, "")), path = []; let last = null;
  for (const word of words.flatMap(word => word.split(/(?<=\w)'s /))) { const kin = kinOfWord(word) ?? kinOfWord(word.replace(/s$/, "")); if (!kin) return ""; path.push(...kin.path); last = kin; }
  const law = path[0]?.rel === B && path.length > 1, got = degrees(law ? path.slice(1) : path); if (!got || !last) return ""; const { up, down, mate } = got, whose = hit.groups.kins.toLowerCase().replace(/(?<=\b(?:mom|dad|mother|father|aunt|uncle|cousin|brother|sister|son|daughter|wife|husband|grandma|grandpa|niece|nephew))s (?=\w)/g, "'s "), many = last.many;
  const sex = last.path.at(-1).sex;
  if (law) return mate || up !== 1 || down > 1 ? "" : `Your ${whose} ${many ? "are" : "is"} your ${many ? "in-laws" : down ? { f: "sister-in-law", m: "brother-in-law" }[sex] ?? "brother-in-law or sister-in-law" : { f: "mother-in-law", m: "father-in-law" }[sex] ?? "parent-in-law"}.`;
  if (up + down < 2 && !mate) return "";
  if (up === 1 && down === 1 && !mate) return `Your ${whose} ${many ? "are" : "is"} ${{ f: `your sister${many ? "s" : ""}`, m: `your brother${many ? "s" : ""}` }[sex] ?? `your brother${many ? "s" : ""} or sister${many ? "s" : ""}`}, or you.`;
  if (mate) { if (down === 1 && up > 1) return `Your ${whose} is ${{ f: "an aunt", m: "an uncle" }[sex] ?? "an aunt or uncle"} by marriage.`; if (up === 1 && down === 1) return `Your ${whose} is your ${{ f: "sister-in-law", m: "brother-in-law" }[sex] ?? "brother-in-law or sister-in-law"}.`; if (!up) return down === 1 ? `Your ${whose} is your ${{ f: "daughter-in-law", m: "son-in-law" }[sex] ?? "son-in-law or daughter-in-law"}.` : ""; const word = kinWords({ kind: "blood", up, down }, ""); return `Your ${whose} is related to you by marriage: the partner of your ${word[0].toLowerCase()}${word.slice(1)}.`; }
  const word = kinWords({ kind: "blood", up, down }, sex), called = word.toLowerCase().replace(/^cousin (?=once|twice)/, "first cousin "), others = called.replace(/^(.*?)(cousin|mother|father|parent|daughter|son|aunt|uncle|niece|nephew)\b/, "$1$2s").replace(/^(.*)childs?$/, "$1children");
  const more = up === 2 && down === 3 ? " Many people say second cousin, but that is something else: second cousins share great-grandparents." : up > 1 && down > 1 && up !== down ? ` “${Math.abs(up - down) === 1 ? "Once" : Math.abs(up - down) === 2 ? "Twice" : "So many times"} removed” means ${Math.abs(up - down) === 1 ? "one generation" : `${Math.abs(up - down)} generations`} apart.` : up === 3 && down === 3 ? " Second cousins share great-grandparents." : "";
  return `Your ${whose} ${many ? "are" : "is"} your ${many ? others : called}.${more}`;
}
