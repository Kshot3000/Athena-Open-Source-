/**
 * FAMILY-TREE-1: what is said about the family tree. "Open my family tree",
 * "Add my grandmother Rose Miller to my family tree, born 1932", "Who are my
 * cousins?", "How is Zoe related to me?". She answers out of the tree and only
 * where it knows; everything else goes to her model as before. A family tree of
 * somebody famous is a diagram, not this.
 */
import { RegExp } from "./kept-pattern.mjs";
import { properName } from "./proper.mjs";
import { dayWords, lifeYears, readDay } from "./family-dates.mjs";
import { kinOf, kinWords, nameOf } from "./family-tree.mjs";

export const START = /^(?:(?:hey|hi|ok|okay|so|um|uh|well|now|please|and|athena)[,.! ]+)*/i, END = /(?:[,\s]+(?:please|thanks|thank you|athena|for me|for us|with me|together|today|now|again))*[.?!\s]*$/i;
const WISH = /^(?:(?:can|could|would|will|shall|may) (?:you|we|i) (?:please )?(?:help me )?|(?:i|we)(?:'d like| would like| want| wanna| need|'d love)(?: you)?(?: to)? |help me (?:to )?|let's |let us |let me |please )+/i;
const MINE = "(?:(?:my|our)(?: own| whole| entire)? )", TREE = "family ?trees?", OF_US = "(?: (?:of|for|about) (?:my|our)(?: own| whole)? family)?";
const OPENS = [`(?:${MINE}|the )?${TREE}(?: page| tool| maker| builder)?`, `(?:open|show|see|view|look at|bring up|pull up|go to|edit|change|work on|continue|fill in|update|explore|draw|create|make|start|build|begin|do|save|print|share|export)(?: up| out| me| us)* ${MINE}${TREE}(?: page)?`,
  `(?:open|show|see|bring up|pull up|go to)(?: up| me| us)* the ${TREE}(?: page| tool| maker| builder)?`, `(?:create|make|start|build|begin|do)(?: up| me| us)* (?:a|the|an own|a new)(?: new)? ${TREE}${OF_US}`, `(?:open|import|load|read) (?:a|my|the|this) (?:gedcom|ged)(?: file)?`].map(words => new RegExp(`^${words}$`, "i"));
const TONGUES = /^(?:(?:abre|abrir|muestra|muéstrame|haz|hazme|hacer|crea|crear|empieza|empezar) (?:mi|nuestro|un|el) árbol (?:genealógico|familiar)|(?:ouvre|ouvrir|montre|montre-moi|fais|faire|crée|créer|commence) (?:mon|notre|un|l') ?arbre (?:généalogique|de famille)|(?:öffne|zeig|zeige|zeig mir|mach|mache|erstelle|erstell) (?:meinen|unseren|einen|den) (?:familien)?stammbaum|(?:apri|mostra|mostrami|fai|crea|creare|inizia) (?:il mio|il nostro|un|il|l') ?albero (?:genealogico|di famiglia)|(?:abra|abrir|abre|mostre|mostra|faça|fazer|crie|criar|comece) (?:minha|nossa|uma|a) árvore (?:genealógica|da família))$/iu;

/* How people name a relative: the steps to them from whoever is spoken of. A "?" step may be left or right. */
const UP = { relation: "parent" }, ACROSS = { relation: "sibling" }, DOWN = { relation: "child" }, BESIDE = { relation: "partner" }, step = (kind, sex) => ({ ...kind, sex });
const WORDS = {
  "mother|mom|mum|mommy|mama": [step(UP, "f")], "father|dad|daddy|papa": [step(UP, "m")], "parent": [UP], "sister": [step(ACROSS, "f")], "brother": [step(ACROSS, "m")], "sibling": [ACROSS], "daughter": [step(DOWN, "f")], "son": [step(DOWN, "m")], "child|kid|baby": [DOWN], "wife": [step(BESIDE, "f")], "husband": [step(BESIDE, "m")], "partner|spouse": [BESIDE],
  "grandmother|grandma|granny|grandmom|nana|nan|grammy|oma": [UP, step(UP, "f")], "grandfather|grandpa|granddad|grandad|gramps|opa": [UP, step(UP, "m")], "grandparent": [UP, UP], "granddaughter": [DOWN, step(DOWN, "f")], "grandson": [DOWN, step(DOWN, "m")], "grandchild|grandkid": [DOWN, DOWN], "aunt|auntie|aunty": [UP, step(ACROSS, "f")], "uncle": [UP, step(ACROSS, "m")], "niece": [ACROSS, step(DOWN, "f")], "nephew": [ACROSS, step(DOWN, "m")],
};
export const STEPS = new Map(Object.entries(WORDS).flatMap(([names, steps]) => names.split("|").map(name => [name, steps]))), KIN = [...STEPS.keys()].sort((a, b) => b.length - a.length).join("|");
export const KIN_WORDS = KIN;
const NAME = "[\\p{Lu}][\\p{L}'.-]*(?: (?:(?:de|del|della|di|da|dos|von|van|der|den|la|le|of|bin|al|ten|ter) )*[\\p{Lu}][\\p{L}'.-]*){0,4}", WHEN = "[\\p{L}\\d][\\p{L}\\d ,./-]{2,30}?";
const FACTS = `(?:[,.;]? *(?:(?:and |who |(?:s?he|they) )*(?:was |were )?born (?:in |on )?(?<born>${WHEN})))?(?:[,.;]? *(?:(?:and |who |(?:s?he|they) )*(?:died|passed away) (?:in |on )?(?<died>${WHEN})))?`;
const TO = `(?:to|in|into|on) (?:(?:my|our) |the )?${TREE}`, WHO = `(?:(?:my |our )(?<chain>(?:(?:${KIN})'s )*)(?<kin>${KIN})|(?<of>${NAME})'s (?<kin2>${KIN})),?(?: (?:named|called))? (?<name>${NAME})`, WHO2 = `(?<name>${NAME})(?:,| as) (?:my |our )(?<chain>(?:(?:${KIN})'s )*)(?<kin>${KIN}),?`;
// A name begins with a capital, so these look at the letters as they were typed.
const ADDS = [WHO, WHO2].flatMap(who => [`(?:[Aa]dd|[Pp]ut|[Ee]nter|[Ii]nclude|[Ww]rite) ${who}${FACTS} ${TO}`, `(?:[Aa]dd|[Pp]ut|[Ee]nter|[Ii]nclude|[Ww]rite) ${who} ${TO}${FACTS}`]).map(words => new RegExp(`^${words}$`, "u"));

const GROUPS = [["parents?", 1, 0], ["mothers?|moms?|mums?", 1, 0, "f"], ["fathers?|dads?", 1, 0, "m"], ["grandparents", 2, 0], ["grandmothers?|grandmas?", 2, 0, "f"], ["grandfathers?|grandpas?|granddads?", 2, 0, "m"], ["great[- ]grandparents", 3, 0], ["great[- ]grandmothers?|great[- ]grandmas?", 3, 0, "f"], ["great[- ]grandfathers?|great[- ]grandpas?", 3, 0, "m"], ["children|kids", 0, 1], ["daughters?", 0, 1, "f"], ["sons?", 0, 1, "m"], ["grandchildren|grandkids", 0, 2], ["granddaughters?", 0, 2, "f"], ["grandsons?", 0, 2, "m"],
  ["siblings|brothers (?:and|or) sisters|brothers and sisters", 1, 1], ["sisters?", 1, 1, "f"], ["brothers?", 1, 1, "m"], ["aunts and uncles|uncles and aunts", 2, 1], ["aunts?", 2, 1, "f"], ["uncles?", 2, 1, "m"], ["nieces and nephews|nephews and nieces", 1, 2], ["nieces?", 1, 2, "f"], ["nephews?", 1, 2, "m"], ["cousins?|first cousins?", 2, 2], ["second cousins?", 3, 3]].map(([words, up, down, sex]) => ({ words, up, down, sex }));
export const GROUP = GROUPS.map(({ words }) => words).join("|"), IN_TREE = `(?: (?:in|on|from|according to) (?:my |our |the )?${TREE})?`;
const listed = names => names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`, small = word => word[0].toLowerCase() + word.slice(1);

// "My grandmother Rose, my mom's mother", "my uncle Bill on my mom's side": the closer word says where they belong.
const PUTS = "(?:[Aa]dd|[Pp]ut in|[Pp]ut|[Ii]nclude|[Ee]nter)", CLOSER = new RegExp(`^(${PUTS} )(?:my|our) (?:${KIN}|cousin) (\\p{Lu}[\\p{L}'. -]{0,40}?),? (?:(?:who|she|he)(?:'s| is| was) |that's )?((?:(?:my|our) \\p{L}+|\\p{Lu}[\\p{L}-]*)'s (?:older |younger |big |little )?(?:${KIN}))(?:,?( ${TO}))?$`, "u");
const ON_SIDE = new RegExp(`^(${PUTS} )(?:my|our) (?:(grandmother|grandma|granny|nana)|(grandfather|grandpa|granddad)|(aunt|auntie)|(uncle)) (\\p{Lu}[\\p{L}'. -]{0,40}?),? (?:on|from) (?:my |our |the )?(mom|mother|mum|dad|father)(?:'s)? side( ${TO})?$`, "u");
const MARRIED = new RegExp(`^(?:(I)|((?:my|our) (?:${KIN})|[Ss]he|[Hh]e|\\p{Lu}[\\p{L}'. -]{0,40}?))(?: is| am| was|'s|'m)? married (?:to )?(\\p{Lu}[\\p{L}'. -]{0,40})$`, "u");
export const closer = text => text.replace(ON_SIDE, (_, add, gran, grand, aunt, uncle, name, side, to = "") => `${add}my ${side}'s ${gran ? "mother" : grand ? "father" : aunt ? "sister" : "brother"} ${name}${to}`)
  .replace(CLOSER, (_, add, name, kin, to = "") => `${add}${kin} ${name}${to}`).replace(MARRIED, (_, me, who, name) => `${me ? "my" : /^she$/i.test(who) ? "her" : /^he$/i.test(who) ? "his" : `${who}'s`} partner is ${name}`);

/** "Add my mom anna to my family tree": with the tree named, a name needs no capital. */
const SMALL_NAME = new RegExp(`(?<=\\b)(${KIN}) (?!named |called |and |to |in |on |into )(\\p{Ll}[\\p{L}' .-]{1,40}?)(?= (?:to|in|on|into) (?:my |our |the )?${TREE}$)`, "u");
/** @param family from createFamily(), or null where there is no tree to read
 *  @returns {{do: "open" | "add" | "tell"} | null} */
export function parseFamilyRequest(content, family = null) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 260 || /\n/.test(raw)) return null; const text = raw.replace(/[‘’]/g, "'").replace(/\s+/g, " ").replace(START, "").replace(END, ""), plain = closer(text.replace(WISH, "")).replace(SMALL_NAME, (_, kin, name) => `${kin} ${properName(name)}`);
  if (OPENS.some(form => form.test(plain)) || TONGUES.test(plain)) return { do: "open" };
  // FAMILY-BEGIN-1: "Start my family tree, I'm Maria Baker, born 1981": opened, and the rest is said to it.
  const begun = family?.size ? null : /^(.{8,60}?)(?:[,.:;!]| and| with me[,.]?)+ ((?:i'm|i am|my name(?:'s| is)) .{2,80})$/i.exec(plain); if (begun && OPENS.some(form => form.test(begun[1]))) return { do: "open", rest: begun[2] };
  for (const form of ADDS) { const hit = form.exec(plain); if (!hit) continue; const { chain = "", kin, kin2, of = "", name, born = "", died = "" } = hit.groups; return { do: "add", of, chain: chain.match(new RegExp(KIN, "g")) ?? [], kin: kin ?? kin2, name, born: born.replace(/[,.; ]+$/, ""), died: died.replace(/[,.; ]+$/, "") }; }
  if (family && EVERYBODY.test(plain)) return { do: "tell", ...everybody(family) };
  if (family?.size && HOW_MANY.test(plain)) return { do: "tell", text: family.size === 1 ? "There is one person in your family tree." : `There are ${family.size} people in your family tree.`, person: "" };
  if (!family?.size) return null; const asked = tell(plain, family); return asked ? { do: "tell", ...asked } : null;
}
const EVERYBODY = new RegExp(`^(?:who(?:'s| is| are)?(?: all| everyone| everybody)?(?: the people)?(?: do i have)?|(?:what|which) (?:people|names|relatives|family members) (?:are|do i have)|(?:list|read|read out|tell me|name) (?:me )?(?:everyone|everybody|all the people|the people|the names|all the names)(?: who(?:'s| is| are))?)(?: there)? (?:in|on|from) (?:my |our |the )?${TREE}(?: (?:so far|now|right now|already))?$`, "i");
const HOW_MANY = new RegExp(`^how (?:many (?:people|persons|names|relatives|family members)(?: are(?: there)?| do i have)?|big is) ?(?:in |on )?(?:my |our |the )?${TREE}(?: (?:so far|now|right now|already|have|has|hold|got))?$`, "i");
/** More than one person with that name: who they are, so the right one can be said. */
export function sameName(read, words) {
  const found = read.named(words), each = found.map(person => [nameOf(person), lifeYears(person) && `(${lifeYears(person)})`].filter(Boolean).join(" "));
  if (new Set(found.map(nameOf)).size > 1 || found.length < 2) return "There is more than one person with that name in your family tree. Say the whole name.";
  return found.length > 8 || new Set(each).size < each.length ? `${found.length} people in your family tree have that name. Press the right one in the tree to see more.` : `${found.length} people in your family tree have that name: ${listed(each)}. Press the right one in the tree to see more.`;
}
/** Everybody she has, by name and by what they are to the owner. */
function everybody(family) {
  const { read, me } = family, all = (family.tree?.people ?? []).filter(one => nameOf(one)); if (!family.size || !all.length) return { text: "Your family tree is still empty. Start with yourself here, then I can add the others.", person: "", open: true };
  const words = all.sort((a, b) => (b.id === me) - (a.id === me)).map(one => { if (one.id === me) return "you"; const kin = kinOf(read, me, one.id); return `${nameOf(one)}${kin && kin.kind !== "marriage" ? ` (${small(kinWords(kin, one.sex))})` : ""}`; });
  return { text: `In your family tree: ${words.length > 20 ? `${words.slice(0, 20).join(", ")} …` : listed(words)}.`, person: "", open: words.length > 20 };
}
function tell(text, family) {
  const { read, me } = family, inTree = new RegExp(`${TREE}`, "i").test(text); let hit;
  const one = words => { if (/^(?:me|i|myself)$/i.test(words)) return me; const kin = new RegExp(`^(?:my|our) (${GROUP})$`, "i").exec(words); const found = kin ? groupOf(family, kin[1]) : read.named(words.replace(/^my (?=\p{Lu})/u, "")); return found.length === 1 ? found[0].id : found.length ? null : undefined; };
  if (hit = new RegExp(`^(?:how (?:is|are|am) (.{1,60}?) (?:related|connected) (?:to|with) (.{1,60}?)|how (?:is|are) (.{1,60}?) and (.{1,60}?) related|what (?:is|relation is|relative is) (.{1,60}?) to (me)|who is (.{1,60}?) to (me))${IN_TREE}$`, "i").exec(text)) {
    const said = hit.slice(1).filter(Boolean), [a, b] = said.map(one); if (a === undefined || b === undefined) return null; if (a === null || b === null) return { text: sameName(read, said[a === null ? 0 : 1].replace(/^my (?=\p{Lu})/u, "")), person: "" };
    // Told from the owner's side: "Zoe is your cousin", whichever way round it was asked.
    const [from, to] = a === me ? [a, b] : [b, a]; if (from === to) return { text: "That is one and the same person in your family tree.", person: to }; const kin = kinOf(read, from, to), name = nameOf(read.person(to)); if (!kin) return { text: "Your family tree does not say how they are related.", person: to };
    if (from === me) return { text: kin.kind === "marriage" ? `In your family tree, ${name} is related to you by marriage.` : `In your family tree, ${name} is your ${small(kinWords(kin, read.person(to).sex))}.`, person: to };
    return { text: kin.kind === "marriage" ? `In your family tree, ${name} is related to ${nameOf(read.person(from))} by marriage.` : `In your family tree, ${name} is this to ${nameOf(read.person(from))}: ${small(kinWords(kin, read.person(to).sex))}.`, person: to };
  }
  if (hit = new RegExp(`^(?:who (?:is|are|was|were) (?:all )?my (${GROUP})|(?:how many) (${GROUP}) do i have|what (?:is|are|was|were) (?:the names of )?my (${GROUP})(?:'s?)?(?: names?| called)?)${IN_TREE}$`, "i").exec(text)) {
    const found = groupOf(family, hit.slice(1).find(Boolean)); if (!found.length) return inTree ? { text: "Your family tree does not say. Press somebody in it to add their family.", person: "" } : null; const names = found.map(person => [nameOf(person), lifeYears(person) && `(${lifeYears(person)})`].filter(Boolean).join(" "));
    return { text: /^how many/i.test(text) ? `Your family tree knows ${names.length}: ${listed(names)}.` : `In your family tree: ${listed(names)}.`, person: found.length === 1 ? found[0].id : "" };
  }
  if (hit = new RegExp(`^(?:when (?:was|were) (.{1,60}?) (born)|when did (.{1,60}?) (die|pass away)|what (?:is|was) (.{1,60}?)'s (birthday|birth ?date|date of birth))${IN_TREE}$`, "i").exec(text)) {
    const [who, what] = hit.slice(1).filter(Boolean); if (!inTree && !/ /.test(who)) return null; const id = one(who); if (!id) return null; const person = read.person(id), day = /die|pass/i.test(what) ? person.died : person.born; if (!day) return inTree ? { text: "Your family tree does not say. Press somebody in it to add their family.", person: id } : null; return { day, name: nameOf(person), died: /die|pass/i.test(what), person: id };
  }
  return null;
}
export function groupOf({ read, me, tree }, word) {
  const group = GROUPS.find(({ words }) => new RegExp(`^(?:${words})$`, "i").test(word)); if (!group) return []; return tree.people.filter(person => { if (person.id === me || !nameOf(person) || group.sex && person.sex !== group.sex) return false; const kin = kinOf(read, me, person.id); return kin?.kind === "blood" && kin.up === group.up && kin.down === group.down; });
}

/** Does what was asked. @returns {{text, person, open}} what she says, whom to show, and whether the page opens */
export function answerFamily(wish, family, { locale = "en-US" } = {}) {
  if (wish.do === "open") return { open: true, person: "", ...(family.size ? {} : { lately: { person: "", pending: { rows: [] } } }), text: family.size > 1 ? "Here is your family tree." : family.size ? "Here is your family tree. Press yourself to add your parents, a partner or children." : "Here is where your family tree grows. Start with yourself, then add your parents and the others. It stays on this device." };
  if (wish.do === "tell") return { open: !!wish.open, person: wish.person, text: wish.day ? `${wish.name} ${wish.died ? "died" : "was born"} ${/-\d\d-\d\d$/.test(wish.day) ? "on" : "in"} ${dayWords(wish.day, locale)}.` : wish.text };
  if (!family.size) return { open: true, person: "", text: "Your family tree is still empty. Start with yourself here, then I can add the others." };
  const { read, me } = family, no = (text, person = "", more = {}) => ({ open: true, person, text, ...more }); let at = me;
  if (wish.of) { const found = read.named(wish.of); if (found.length !== 1) return no(found.length ? "There is more than one person with that name in your family tree. Say the whole name." : `I found nobody called ${wish.of} in your family tree.`); at = found[0].id; }
  const steps = [...wish.chain, wish.kin].flatMap(word => STEPS.get(word)), last = steps.pop(), went = (ids, { relation }) => [...new Set(ids.flatMap(id => ({ parent: read.parentsOf, sibling: read.siblingsOf, child: read.childrenOf, partner: read.partnersOf })[relation](id)))];
  // "My dad" may be the one parent of whom the tree does not know a man or a woman.
  const walk = (ids, step) => { const all = went(ids, step); if (!step.sex) return all; const sure = all.filter(id => read.person(id).sex === step.sex), open = all.filter(id => !read.person(id).sex && nameOf(read.person(id))); return sure.length || open.length !== 1 ? sure : open; };
  let ids = steps.reduce(walk, [at]); if (!ids.length) return no("Somebody between you is missing in your family tree. Add them first.", "", { missing: true });
  // A grandmother goes to the parent who has no mother yet.
  if (last.relation === "parent") { const room = ids.filter(id => !family.refuses("parent", id) && !read.parentsOf(id).some(parent => last.sex && read.person(parent).sex === last.sex && nameOf(read.person(parent)))); if (!room.length) return no("Both parents are in your family tree already.", ids[0]); ids = room; }
  if (wish.side && ids.includes(wish.side)) ids = [wish.side];
  if (ids.length > 1) { const [a, b] = ids.map(id => nameOf(read.person(id))); return no(`Do you mean the side of ${a} or of ${b}? Say which one, or press one of them and add ${wish.name} there.`, ids[0], { sides: { ids, relation: last } }); }
  const days = {}; for (const day of ["born", "died"]) { const kept = readDay(wish[day], locale) ?? readDay(wish[day], "en-US"); if (kept === null) return no("Write a day like “March 12, 1932”, or only the year.", ids[0]); days[day] = kept; }
  const words = wish.name.split(" "), own = read.person(ids[0]), blood = last.relation === "child" || last.relation === "sibling", cut = words.findIndex((word, index) => index && /^\p{Ll}/u.test(word)), split = cut > 0 ? cut : Math.max(1, words.length - 1), first = words.slice(0, split).join(" "), surname = words.slice(split).join(" ") || (!blood ? "" : own.last || last.relation === "child" && read.partnersOf(ids[0]).map(id => read.person(id).last).find(Boolean) || "");
  const twice = read.named(`${first} ${surname}`.trim()).find(person => nameOf(person) === `${first} ${surname}`.trim()); if (twice && walk(ids, last).includes(twice.id)) return no(`${nameOf(twice)} is in your family tree already.`, twice.id);
  // "They had three kids: Linda, ..." where Linda is there, by whatever last name.
  const there = words.length === 1 && walk(ids, last).map(read.person).find(person => person.first?.toLowerCase() === first.toLowerCase()); if (there) return no(`${nameOf(there)} is in your family tree already.`, there.id);
  const mates = last.relation === "partner" ? read.couplesOf(ids[0]).filter(({ a, b }) => !a || !b) : [], id = family.add(last.relation, ids[0], { first, last: surname, sex: last.sex, ...days }, { pair: mates.length === 1 ? mates[0].id : "" }); if (!id) return no("That person could not be added.", ids[0]);
  if (!family.kept) return no("There is no room to keep this. It is gone when you close Athena.", id); return { open: true, person: id, added: id, text: `${nameOf(family.read.person(id))} is in your family tree now. Undo takes it back.` };
}
