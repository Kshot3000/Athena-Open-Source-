/**
 * FAMILY-TALK-1: the family tree asked out of the blue. "How old is my
 * grandmother", "when was my dad born", in any chat: answered when the tree
 * holds who was meant, and what was asked. What is told and asked while the
 * tree is spoken of is read in family-real.mjs.
 *
 * Pure logic, no DOM and no model.
 */
import { RegExp } from "./kept-pattern.mjs";
import { dayWords, yearOf } from "./family-dates.mjs";
import { GROUP, KIN_WORDS, START, groupOf } from "./family-source.mjs";
import { nameOf } from "./family-tree.mjs";

const flat = text => String(text ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim();
const LEAD = /^(?:(?:actually|sorry|oh|also|then|now|yes|yeah|no|wait|her name is|his name is)[, ]+)*/i, END = /(?:,? (?:please|thanks|thank you|too|as well|also))*[.!?\s]*$/i;
const listed = names => names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
const form = (source, flags = "iu") => new RegExp(`^${source}$`, flags);
/** Words that are no name: "my mom is very sick". */
export const NO_NAME = /^(?:an?|the|my|our|your|his|her|their|very|really|so|too|not|no|never|always|still|also|here|there|at|in|on|of|for|from|to|with|over|out|off|up|down|sick|ill|old|older|young|younger|dead|gone|alive|well|fine|ok|okay|great|nice|good|bad|happy|sad|tired|mad|angry|busy|home|away|late|single|married|divorced|both|all|twins|who|what|when|where|why|how|that|this|it|i|we|he|she|they|you|is|are|was|were|be|been|will|would|can|could|has|have|had|do|does|did|if|but|because|as|like|than|now|today|tomorrow|tonight|monday|tuesday|wednesday|thursday|friday|saturday|sunday|enough|again|birthday|\p{Ll}+ing)$/iu;
export const LINKS = /^(?:de|del|della|di|da|dos|von|van|der|den|la|le|bin|al|ten|ter|jr\.?|sr\.?|ii|iii)$/i;
function relatives(family, id, word) {
  const { read } = family, at = { read, me: id, tree: family.tree }; if (!/^(?:wife|husband|partner|spouse)$/i.test(word)) return groupOf(at, word);
  const sex = /^wife$/i.test(word) ? "f" : /^husband$/i.test(word) ? "m" : ""; return read.partnersOf(id).map(read.person).filter(one => nameOf(one) && (!sex || !one.sex || one.sex === sex));
}

/** "In 1950", "on March 3, 1948". */
const on = (kept, locale) => `${/-\d\d-\d\d$/.test(kept) ? "on" : kept.startsWith("~") ? "about" : "in"} ${dayWords(kept.replace("~", ""), locale)}`;
/** How old somebody is or was, as a sentence. */
export function ageOf(person, me, locale, now) {
  const name = person.id === me ? "You" : nameOf(person), born = yearOf(person.born), died = yearOf(person.died), was = person.id === me ? "were" : "was"; if (!born) return `The tree does not say when ${name === "You" ? "you were" : `${name} was`} born. Tell me, for example “${name === "You" ? "I was" : `${person.first ?? name} was`} born in 1950”.`;
  const [, y, mo, d] = /(\d{4})-(\d\d)-(\d\d)$/.exec(person.born) ?? [], today = person.died ? /(\d{4})-(\d\d)-(\d\d)$/.exec(person.died)?.slice(1).map(Number) : [now.getFullYear(), now.getMonth() + 1, now.getDate()];
  const exact = d && today && !person.born.startsWith("~") ? today[0] - y - (today[1] < +mo || today[1] === +mo && today[2] < +d ? 1 : 0) : null, end = died ?? now.getFullYear();
  if (person.gone) return died ? `${name} ${was} born ${on(person.born, locale)} and died ${on(person.died, locale)}, at ${exact ?? `about ${end - born}`}.` : `${name} ${was} born ${on(person.born, locale)}. The tree does not say when ${name} died.`;
  return exact !== null ? `${name} ${person.id === me ? "are" : "is"} ${exact}, born ${on(person.born, locale)}.` : `${name} ${was} born ${on(person.born, locale)}, so ${end - born ? `${end - born - 1} or ${end - born}` : "not one yet"}. With the whole birthday I can say it exactly.`;
}

/** The oldest or the youngest the tree knows a birthday of, or null when it knows too few. */
export function extreme(family, which, locale = "en-US") {
  const people = family.tree.people.filter(one => nameOf(one)), dated = people.filter(one => yearOf(one.born)).sort((a, b) => a.born.replace("~", "").localeCompare(b.born.replace("~", ""))), without = people.length - dated.length; if (dated.length < 2) return null;
  const one = which === "oldest" ? dated[0] : dated.at(-1); return { person: one.id, text: `${one.id === family.me ? "You" : nameOf(one)}, born ${on(one.born, locale)}.${without ? ` For ${without === 1 ? "one" : without} of the others there is no birthday in the tree.` : ""}` };
}
/* "How old is my grandmother", asked out of the blue: answered when the tree holds who was meant, and what was asked. */
const KIN_ASKED = `(?<chain>(?:(?:${KIN_WORDS})'s )*)(?<kin>${GROUP}|wife|husband|partner|spouse)`, FIRST_BORN = /^(?:who (?:in|from|of) (?:my|our) (?:whole |entire )?family (?:was born first|is (?:the )?oldest)|who(?:'s| is| was) the (oldest|youngest)(?: (?:person|one|member|relative))? (?:in|of) (?:my|our) (?:whole |entire )?family)$/i;
const AGES = form(`how old (?:is|are|was|were) (?:my|our) ${KIN_ASKED}(?: now)?`, "iu"), MANY_OF = form(`how many (?<what>${GROUP}) (?:does|do|did|has|have) (?:my|our) ${KIN_ASKED}(?: have| had| got)?`, "iu"), THE_DAY = form(`(?:when (?:was|were) (?:my|our) ${KIN_ASKED} born|when did (?:my|our) ${KIN_ASKED.replace("<chain>", "<chain2>").replace("<kin>", "<kin2>")} (?:die|pass away))`, "iu");
const THEIR_NAME = form(`what(?:'s| is| was| are| were) (?:(?:the names? of (?:my|our) ${KIN_ASKED})|(?:(?:my|our) ${KIN_ASKED.replace("<chain>", "<chain2>").replace("<kin>", "<kin2>")}'s? names?))`, "iu"), THE_PLACE = form(`where (?:was|were|is|are) (?:my|our) ${KIN_ASKED} (?:born|from)`, "iu");
export function askFamily(content, family, { locale = "en-US", now = new Date() } = {}) {
  if (!family?.size) return null; const text = flat(content).replace(START, "").replace(LEAD, "").replace(END, ""), { read, me } = family, told = (answer, person = "") => ({ text: answer, person }); let m;
  if ((m = FIRST_BORN.exec(text))) return extreme(family, (m[1] ?? "oldest").toLowerCase(), locale);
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
