/**
 * MEDICINE-1: "how much tylenol for a 40 lb kid" went to the small model, which
 * made up an amount. For the two common ones the amount stands in a table that
 * every children's hospital hands out, so it is read from there, never worked out.
 *
 * Sources, all read 2026-12-23. By weight, US products: St. Louis Children's and
 * Children's Hospital Colorado, whose tables agree. Rules: healthychildren.org
 * (American Academy of Pediatrics). By age, UK products: nhs.uk, "How and when to
 * give paracetamol for children". Grown-ups: tylenol.com and the label of
 * acetaminophen 325 mg and Advil at dailymed.nlm.nih.gov. Colds: fda.gov, "Should you give
 * kids medicine for coughs and colds?", and healthychildren.org, "Coughs and Colds".
 *
 * KIDS-MEDICINE-1: "how much benadryl for a 2 year old" still went to the small
 * model. For a child nothing is guessed: what is said here is the age rule or the
 * amount of the children's product as its maker or the pediatricians print it,
 * and for every other medicine the way to the box and the pharmacist.
 * Read 2026-12-23: healthychildren.org on diphenhydramine (not under 6 unless the
 * doctor says so, every 6 hours), on melatonin (updated 2026-01-22) and on Reye
 * syndrome and aspirin (updated 2025-12-17); zyrtec.com, dosage guide, and
 * claritin.com for the children's syrups; poison.org on Pepto-Bismol under 12.
 */
import { heavyBefore, numbersFor } from "./care.mjs";
import { mendDanger } from "./danger-words.mjs";

export const plain = text => mendDanger(text).toLowerCase().replace(/['’]/g, "").replace(/½/g, ".5").replace(/[^\p{L}\p{N}.?! ]+/gu, " ").replace(/\s+/g, " ").trim().replace(/[?.! ]+$/, "");
export const ACET = /\b(?:tylenol|tylenal|tylonol|acetaminophen|acetominophen|paracetamol|calpol|panadol)\b/, IBU = /\b(?:ibuprofen|ibuprofin|advil|motrin|nurofen)\b/;
const ASKS = /\bhow (?:much|many|often|long between)\b|\b(?:dose|doses|dosage|dosing)\b|\b(?:can|should|may|could|do) (?:i|we|he|she|they|my \w+) (?:\w+ )?(?:give|take|have|get|use)\b|\bis (?:it|\w+) (?:ok|okay|safe|alright)\b|\bmost\b.{0,20}\b(?:take|give)\b/;
const NOT = /\b(?:dogs?|cats?|puppy|kitten|pet|horse|rabbit|pregnant|breast ?feeding|nursing|alcohol|drink(?:ing)?|wine|beer|with (?!water|food)|together|before surgery|liver|kidneys?|warfarin|blood thinners?|cost|price|buy|store|expired?|molecule|formula|invented|work(?:s|ing)?|difference|vs|versus|better|instead)\b/;
const CHILD = /\b(?:kids?|child(?:ren)?|babys?|baby|infant|newborn|toddler|son|daughter|boy|girl|grandson|granddaughter|grandkid|niece|nephew|little one)\b/, YOU = /\b(?:i|me|myself|adults?|grown ?up|my (?:husband|wife|mom|mum|dad|mother|father|grandma|grandpa|boyfriend|girlfriend))\b/;
const GROWN_KIN = /\bmy (?:husband|wife|mom|mum|mother|dad|father|grand(?:ma|pa|mother|father)|nana|boyfriend|girlfriend|partner|fiance|sister|brother|friend|roommate|uncle|aunt|boss|neighbor|coworker)\b/, us0 = tag => /-US\b/i.test(tag);
const COUNT = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };

/** The age in months, or null. */
export function ageOf(said) {
  const m = /\b(\d{1,2}(?:\.5)?|an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve) ?(years?|yrs?|yr|yo|y o|months?|mos?|weeks?|wks?|days?)\b(?: ?olds?)?/.exec(said.replace(/\b(?:every|for|in|after|per|times a|once a|twice a) (?:\d+ |a )?(?:days?|weeks?|months?)\b(?! ?olds?\b)/g, " ")) ?? /\b(?:is|hes|shes|turned|just turned) ()(\d{1,2})\b(?! ?(?:lbs?|pounds?|kg|kilos?))/.exec(said);
  if (!m) return null; if (m[1] === "") return Number(m[2]) * 12;
  const n = COUNT[m[1]] ?? Number(m[1]); return /^y/.test(m[2]) ? n * 12 : /^m/.test(m[2]) ? n : /^w/.test(m[2]) ? n / 4.35 : n / 30;
}
/** The weight in pounds, or null. */
export function weightOf(said) { const m = /\b(\d{1,3}(?:\.\d)?) ?(lbs?|pounds?|pounder|kgs?|kilos?)\b/.exec(said); return m ? Number(m[1]) * (/^k/.test(m[2]) ? 2.20462 : 1) : null; }

// [from this many pounds, acetaminophen 160 mg in 5 mL, ibuprofen 100 mg in 5 mL], in mL. 0: not without a doctor.
const ROWS = [[6, 1.25, 0], [12, 2.5, 2.5], [18, 3.75, 3.75], [24, 5, 5], [36, 7.5, 7.5], [48, 10, 10], [60, 12.5, 12.5], [72, 15, 15], [96, 20, 20]];
const span = i => i === ROWS.length - 1 ? `${ROWS[i][0]} and up` : `${ROWS[i][0]} to ${ROWS[i + 1][0] - 1}`, kilo = i => i === ROWS.length - 1 ? "44 and up" : `${Math.round(ROWS[i][0] / 2.20462)} to ${Math.round(ROWS[i + 1][0] / 2.20462)}`;
const chews = ml => { const n = ml / 5; return n < 1 ? "" : `${Math.floor(n)}${n % 1 ? "½" : ""} chewable tablet${n > 1 ? "s" : ""}`; };
export const DRUG = {
  acet: { name: "children's Tylenol (acetaminophen)", at: 1, label: "160 mg in 5 mL", chew: "160 mg", often: "every 4 to 6 hours if it is needed, never more than 5 times in 24 hours", young: 2.8, tooYoung: "Under 12 weeks, give none before a doctor has said so, and call them now if there is a fever of 100.4 °F (38 °C) or more: that is always looked at the same day." },
  ibu: { name: "children's ibuprofen (Motrin, Advil)", at: 2, label: "100 mg in 5 mL", chew: "100 mg", often: "every 6 to 8 hours if it is needed, never more than 4 times in 24 hours", young: 6, tooYoung: "Under 6 months, give no ibuprofen unless their doctor says so. Acetaminophen (Tylenol) is the usual one then, from 12 weeks on, and the doctor or pharmacist tells you how much." },
};
/** The two sentences that name an amount for a child, by the row of the table. help-answer.mjs knows them again in the chat and lays them out. */
export const amountSaid = (kind, i) => { const drug = DRUG[kind], ml = ROWS[i][drug.at], tablets = chews(ml); return ml ? `**${ml} mL** of ${drug.name}, the liquid with ${drug.label}, ${drug.often}.${tablets ? ` Or ${tablets} of ${drug.chew}.` : ""} That is the amount for ${span(i)} pounds.` : ""; };
export const ageSaid = (kind, i) => { const drug = DRUG[kind], ml = ROWS[i][drug.at]; return ml ? `**${ml} mL** is what the label says at that age if you can't weigh them: the liquid with ${drug.label}, ${drug.often}. Better is the weight. ` : ""; };
/** Every sentence of this kind, for whoever wants to know one again. */
export const allAmounts = () => ["acet", "ibu"].flatMap(kind => ROWS.flatMap((_, i) => [amountSaid(kind, i), ageSaid(kind, i)])).filter(Boolean);
const MEASURE = "Use the syringe or cup that came with it, never a kitchen spoon.", OTHER = "Look if a cold or flu medicine you also give has the same thing in it. It must not come twice.", help = us => us ? "Gave too much? Call Poison Help, 1-800-222-1222, day and night, before anything shows." : "Gave too much? Call your poison line or a doctor before anything shows.";

function forChild(kind, said, us, next = false) {
  const drug = DRUG[kind], age = ageOf(said), pounds = weightOf(said);
  if (age !== null && age < drug.young || /\bnewborn\b/.test(said)) return drug.tooYoung;
  const notes = [`Check the label first: it has to say **${drug.label}**. Another strength is another amount.`, MEASURE, ...(kind === "ibu" ? ["Give it with some food or milk, and not when they throw up a lot or hardly drink."] : []), OTHER, help(us)];
  const list = next ? `\n\n${notes[0]}` : `\n\n${notes.map(each => `- ${each}`).join("\n")}`;
  if (pounds !== null) {
    if (pounds < (kind === "ibu" ? 12 : 6)) return `At that weight, only as their doctor says. Call them; they tell you the amount on the phone.`;
    const i = ROWS.findLastIndex(([from]) => pounds >= from);
    // A baby this light may be too young for any, and nobody has said the age.
    const ask = age !== null && age >= 24 || age === null && pounds >= 24 ? "" : kind !== "acet" ? "Under 2 years the label says to ask the doctor first. The hospitals' table says for this weight:\n\n" : `${age === null && pounds < 14 ? `How old? ${drug.tooYoung}\n\n` : ""}Under 2 years, call the doctor or a pharmacist before the first dose. The hospitals' table says for this weight:\n\n`;
    return `${ask}${amountSaid(kind, i)}${list}`;
  }
  // BY-AGE-1: both labels (drugs.com for Children's Tylenol, dailymed for Children's Motrin): "use weight to dose; otherwise use age".
  const years = age === null ? 0 : age / 12, j = years < 2 || years >= 12 ? -1 : years < 4 ? 3 : years < 6 ? 4 : years < 9 ? 5 : years < 11 ? 6 : 7;
  const byAge = j < 0 ? "" : ageSaid(kind, j);
  if (next) return byAge ? `${byAge}What do they weigh?` : `${kind === "acet" ? "Under 2 years, call the doctor or a pharmacist before the first dose. " : ""}It goes by weight. How many pounds? Then I tell you what the hospitals' table says.`;
  const table = `| Weight in pounds | in kg | Liquid, ${drug.label} |\n| --- | --- | --- |\n${ROWS.map((row, i) => row[drug.at] ? `| ${span(i)} | ${kilo(i)} | ${row[drug.at]} mL |` : "").filter(Boolean).join("\n")}`;
  // BABY-FIRST-1: who must ask before any amount stands above the amounts, not under them.
  const baby = age === null && /\b(?:babys?|infant|little one)\b/.test(said), first = `${baby ? `How old? ${drug.tooYoung}\n\n` : ""}${kind === "acet" && (age === null || age < 24) ? "Under 2 years, call the doctor or a pharmacist before the first dose.\n\n" : ""}`;
  return `${first}${byAge ? `${byAge}By weight:` : `It goes by weight, not by age. For ${drug.name}, ${drug.often}:`}\n\n${table}${list}`;
}
// nhs.uk: infant 120 mg in 5 ml, six plus 250 mg in 5 ml.
const UK = [[3, 6, "2.5 ml"], [6, 24, "5 ml"], [24, 48, "7.5 ml"], [48, 72, "10 ml"], [72, 96, "5 ml"], [96, 120, "7.5 ml"], [120, 144, "10 ml"]];
function forBritishChild(said) {
  const age = ageOf(said); if (age !== null && age < 3) return "Under 3 months, ask a pharmacist or a doctor first, or call 111. A temperature of 38 °C or more at that age needs a doctor today.";
  const rules = `\n\n- Up to 4 times in 24 hours, with at least 4 hours in between, and not longer than 3 days without asking a pharmacist or doctor.\n- ${MEASURE}\n- ${OTHER}\n- Gave too much? Call 111 before anything shows.`, name = from => from < 72 ? "infant paracetamol (120 mg in 5 ml)" : "six plus paracetamol (250 mg in 5 ml)";
  const row = age !== null && UK.find(([from, to]) => age >= from && age < to); if (row) return `**${row[2]}** of ${name(row[0])}. Check that your bottle says exactly that strength.${rules}`;
  return `By age, and only with the strength that is named here:\n\n| Age | Paracetamol |\n| --- | --- |\n${["3 to 5 months", "6 to 23 months", "2 to 3 years", "4 to 5 years", "6 to 7 years", "8 to 9 years", "10 to 11 years"].map((years, i) => `| ${years} | ${UK[i][2]} of ${name(UK[i][0])} |`).join("\n")}${rules}`;
}
export const GROWN = {
  acet: `For a healthy grown-up, as the labels say:\n- Regular Strength, 325 mg: 2 tablets every 4 to 6 hours, no more than 10 in 24 hours.\n- Extra Strength, 500 mg: 2 every 6 hours, no more than 6 in 24 hours.\n\nMore than that can harm the liver badly, and it shows only days later. Many cold, flu and sleep medicines have acetaminophen in them too: count it. With three or more drinks a day, a sick liver or blood thinners, ask a doctor or pharmacist first, and don't take it for more than 10 days on your own.`,
  ibu: `For a healthy grown-up, as the label says: 1 tablet of 200 mg every 4 to 6 hours. If that doesn't help, 2 at a time. No more than **6 in 24 hours** (1,200 mg) without a doctor.\n\nTake it with food, for as short a time as you can. Ask a doctor or pharmacist first if you are over 60, pregnant, have had stomach ulcers, have trouble with your heart, kidneys or blood pressure, or take blood thinners or aspirin. Black stools or bad stomach pain: stop and see a doctor.`,
};
/** DOSE-NEXT-1: the amount once the weight or the age has been said (dose-next.mjs). `said`: "18 pounds 2 years old". */
export const amountFor = (kind, said, tag) => us0(tag) ? forChild(kind, plain(said), true, true) : null;
/** "How much tylenol for a 40 lb kid", "how often can i take advil". `earlier`: what was asked before; after a heavy talk no amounts are given here. */
export function doseAnswer(text, earlier = [], tag = globalThis.navigator?.language ?? "") {
  const said = plain(text), acet = ACET.test(said), ibu = IBU.test(said);
  if (said.length > 180 || acet === ibu || !ASKS.test(said) || NOT.test(said) || heavyBefore([...earlier, text])) return null;
  // "Can I give her tylenol": the one who asks takes none of it, and nobody has said how old she is.
  const open = /\b(?:give|giving) (?:him|her|them|it)\b/.test(said) && !CHILD.test(said) && !GROWN_KIN.test(said) && ageOf(said) === null && weightOf(said) === null;
  if (open && (us0(tag) || /\b(?:tylenol|motrin)\b/.test(said))) return `Who is it for?\n\n- **A grown-up:** as the label on the box says.\n- **A pet:** none of it. Call the vet.\n- **A child:** never the grown-ups' tablets by guess.\n\n${forChild(acet ? "acet" : "ibu", said, us0(tag))}`;
  const kind = acet ? "acet" : "ibu", us = /-US\b/i.test(tag), age = ageOf(said), pounds = weightOf(said), child = age !== null ? age < 144 : CHILD.test(said) || pounds !== null && pounds < 96 || /\b(?:him|her|he|she)\b/.test(said) && !YOU.test(said);
  if (child) return us || /\b(?:tylenol|motrin|lbs?|pounds?)\b/.test(said) ? forChild(kind, said, us) : /-GB\b/i.test(tag) && acet ? forBritishChild(said) : `It goes by weight, and the strength differs from country to country, so go by the leaflet in the box or ask a pharmacist: they answer that on the phone.\n\n- ${MEASURE}\n- ${OTHER}\n- ${help(false)} In an emergency: ${numbersFor("urgent", tag)[0]}.`;
  return us || /\b(?:tylenol|advil|motrin)\b/.test(said) ? GROWN[kind] : null;
}
// "What can i give my 2 year old for a cough".
const COLD = /\b(?:cough\w*|cold|congest\w*|stuffy|runny nose|stuffed up)\b/, GIVE = /\b(?:what (?:can|should|do) i give|can i give|anything i can give|what (?:helps|medicine)|is there (?:any|some)thing|cough (?:syrup|medicine|drops)|cold medicine|robitussin|dayquil|nyquil|mucinex|honey)\b/;
export function coldAnswer(text) {
  const said = plain(text), age = ageOf(said); if (said.length > 180 || !COLD.test(said) || !GIVE.test(said) || age === null || age >= 144 || /\b(?:dog|cat|puppy|blue|cant breathe|blood|blanket|weather|cold (?:food|milk|water|bath|drinks?))\b/.test(said)) return null;
  const small = age < 48, baby = age < 12;
  return `${small ? "**No cough or cold medicine.** The labels say not under 4 years, because it can do harm and hardly helps." : age < 72 ? "**No cough or cold medicine unless their doctor says so.** Mostly it needs none." : "Mostly it needs no medicine. A cough medicine for children is all right at this age if you go by the package, but never a grown-up's."} What helps:\n${[...(baby ? ["No honey under 1 year, it can be dangerous. Offer the breast or bottle more often"] : ["Honey, half a teaspoon to 1 teaspoon (2 to 5 mL), when the cough is bad"]), "Salt water drops in the nose, and for a baby a bulb to suck it out", "A cool mist humidifier in the room, or sit with them in the steam of the shower", "Something to drink, often and a little at a time"].map((each, i) => `${i + 1}. ${each}`).join("\n")}\n\nCall the doctor today for a fever of 102 °F (39 °C) or more${age < 3 ? ", for a baby this young from 100.4 °F (38 °C)" : ""}, ear pain, hardly drinking, or a cough that gets worse. Get help at once if they breathe hard or fast, make a whistling sound, or their lips look blue.`;
}

// KIDS-MEDICINE-1. [what it is called, its words, what is said for this age in months (null: not said)]
const ask = "ask their doctor or a pharmacist first";
const KIDS = [
  ["Benadryl (diphenhydramine)", /\b(?:benadryl|benedryl|benadril|diphenhydramine)\b/, (age, said, young) => {
    const sleep = /\b(?:sleep\w*|plane|flight|fly(?:ing)?|car ride|road trip|drive|knock (?:him|her|them) out|calm\w*|bedtime|nap)\b/.test(said) ? " It is no sleep aid either: some children get wound up from it instead of sleepy." : "";
    const from6 = "From 6 years on, go by the box of the children's product: the amount is by weight or age, every 6 hours at most, only as long as it is needed.";
    return age !== null && age < 72 || age === null && young ? `**Not under 6 years unless their doctor says so.** That is what US pediatricians say about Benadryl (diphenhydramine).${sleep} Call the doctor or a pharmacist: they tell you on the phone whether it is right for your child and how much.` : age !== null ? `${from6}${sleep}` : `**Under 6 years, not unless their doctor says so.** ${from6}${sleep}`;
  }],
  ["Zyrtec (cetirizine)", /\b(?:zyrtec|zertec|cetirizine)\b/, age => syrup("Children's Zyrtec syrup", age, "**2.5 mL** once a day. If that is not enough, up to 5 mL in 24 hours, at once or as 2.5 mL every 12 hours, and not more", "**5 mL or 10 mL** once a day, by how bad it is, and not more than 10 mL in 24 hours")],
  ["Claritin (loratadine)", /\b(?:claritin|clariten|loratadine)\b/, age => syrup("Children's Claritin syrup", age, "**5 mL** once a day, and not more in 24 hours", "**10 mL** once a day, and not more in 24 hours")],
  ["Pepto-Bismol", /\b(?:pepto\w*(?: bismol)?|bismuth|kaopectate)\b/, age => age !== null && age >= 144 ? null : "**Not under 12 years** unless a doctor says so. Pepto-Bismol has a salicylate in it, a relative of aspirin, and that is linked to Reye's syndrome, a rare and serious illness, in children who have or just had the flu or chickenpox.\n\n\"Pepto Kids\" is a different medicine, an antacid: read the label. With a stomach bug, small sips to drink matter most."],
  ["aspirin", /\b(?:aspirin|asprin|bayer)\b/, () => `**No aspirin for children or teenagers** with a fever, the flu, chickenpox or any other virus, because of Reye's syndrome, a rare and serious illness. "Baby aspirin" is only the name of the small dose: it is not for babies.\n\nFor fever or pain, children's acetaminophen (Tylenol) or, from 6 months, ibuprofen (Motrin, Advil), by weight. If a doctor has prescribed aspirin for your child, that stands: ask them.`],
  ["melatonin", /\b(?:melatonin|melatonine)\b/, () => "Only after talking with their pediatrician: that is what US pediatricians ask for. What they say about it:\n- Start with the lowest dose. Many children respond to 0.5 or 1 mg, taken 30 to 90 minutes before bedtime\n- Most children it helps need no more than 3 to 6 mg\n- It is for a short time. Little is known about using it for long\n- It is sold as a supplement and not checked like a medicine: some bottles hold more than the label says\n- Keep it where children can't reach it, like every medicine\n\nFirst try the same bedtime routine every night, and no screens for an hour before bed."],
  ["that one", /\b(?:miralax|dramamine|imodium|loperamide|tums|dulcolax|ex ?lax|senna|allegra|fexofenadine|sudafed|pseudoephedrine|gas ?x|mylicon|simethicone|gripe water|unisom|zzzquil|aleve|naproxen|excedrin|midol|zofran|ondansetron|tamiflu|amoxicillin|antibiotics?|prednisone|prednisolone|albuterol|cough drops?|orajel|teething (?:gel|tablets)|laxatives?|antihistamines?|allergy (?:medicine|meds|pills?)|sleep(?:ing)? (?:pills?|aids?|medicine))\b/, () => `For that one I have no table to read from, and I won't guess a child's dose.\n- The amount is on the box of the children's product, by age or weight. A prescription has it on the pharmacy's label\n- If your child is younger than the box covers, or you are not sure, a pharmacist tells you on the phone\n- Never a grown-up's medicine cut down by guess`],
];
function syrup(name, age, small, big) {
  const under = `Under 2 years, ${ask}.`, end = `That is the maker's direction for ${name}. Other kinds (chewables, tablets) have their own amounts on the box.`;
  if (age !== null && age < 24) return `**${under}** ${name} is labeled from 2 years.`;
  if (age !== null) return `${age < 72 ? small : big}. ${MEASURE} ${end}`;
  return `By age, for ${name}:\n- Under 2 years: ${ask}\n- 2 to 5 years: ${small}\n- 6 years and older: ${big}\n\n${MEASURE} ${end}`;
}
/** "How much benadryl for a 2 year old", "can kids take aspirin", "how much melatonin for a 6 year old". */
export function kidsMedicine(text, earlier = [], tag = globalThis.navigator?.language ?? "") {
  const said = plain(text); if (said.length > 180 || ACET.test(said) || IBU.test(said) || !ASKS.test(said) && !/\b(?:can|should|may|could) (?:kids|children|toddlers|babies|a (?:kid|child|toddler|baby)|my \w+) (?:\w+ )?(?:take|have|get|use)\b|\b(?:safe|ok|okay) for (?:kids|children|toddlers|babies|a (?:kid|child|toddler|baby)|my)\b/.test(said)) return null;
  if (NOT.test(said) || /\b(?:took|swallowed|ate|got into|overdos\w*|too much|too many|twice|double|allergic|reaction|rash|hives|swelling|swollen|cant breathe|trouble breathing|while pregnant|iron (?:man|pan|skillet))\b/.test(said) || heavyBefore([...earlier, text])) return null;
  const age = ageOf(said), child = age !== null ? age < 216 : CHILD.test(said) || /\b(?:him|her|he|she)\b/.test(said) && !YOU.test(said) || /\bteen(?:ager)?s?\b/.test(said);
  if (!child) return null;
  const kind = KIDS.find(([, words]) => words.test(said)); if (!kind) return null;
  const us = /-US\b/i.test(tag);
  // The same name is another medicine in another country, and the amounts differ.
  if (!us && kind[0] !== "aspirin") return `Children's medicines differ from country to country, in what is in them and in how much to give. Go by the leaflet in the box, or ask a pharmacist: they answer that on the phone.\n\n${help(false)} In an emergency: ${numbersFor("urgent", tag)[0]}.`;
  const answer = kind[2](age, said, /\b(?:toddlers?|bab(?:y|ies)|babys|infants?|newborns?|preschoolers?)\b/.test(said)); if (!answer) return null;
  return `${answer}\n\n${help(us)}`;
}
