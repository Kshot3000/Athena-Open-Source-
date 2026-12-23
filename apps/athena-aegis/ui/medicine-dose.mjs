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
 */
import { heavyBefore, numbersFor } from "./care.mjs";
import { mendDanger } from "./danger-words.mjs";

const plain = text => mendDanger(text).toLowerCase().replace(/['’]/g, "").replace(/½/g, ".5").replace(/[^\p{L}\p{N}.?! ]+/gu, " ").replace(/\s+/g, " ").trim().replace(/[?.! ]+$/, "");
const ACET = /\b(?:tylenol|tylenal|tylonol|acetaminophen|acetominophen|paracetamol|calpol|panadol)\b/, IBU = /\b(?:ibuprofen|ibuprofin|advil|motrin|nurofen)\b/;
const ASKS = /\bhow (?:much|many|often|long between)\b|\b(?:dose|doses|dosage|dosing)\b|\b(?:can|should|may|could|do) (?:i|we|he|she|they|my \w+) (?:\w+ )?(?:give|take|have|get|use)\b|\bis (?:it|\w+) (?:ok|okay|safe|alright)\b|\bmost\b.{0,20}\b(?:take|give)\b/;
const NOT = /\b(?:dogs?|cats?|puppy|kitten|pet|horse|rabbit|pregnant|breast ?feeding|nursing|alcohol|drink(?:ing)?|wine|beer|with (?!water|food)|together|before surgery|liver|kidneys?|warfarin|blood thinners?|cost|price|buy|store|expired?|molecule|formula|invented|work(?:s|ing)?|difference|vs|versus|better|instead)\b/;
const CHILD = /\b(?:kids?|child(?:ren)?|babys?|baby|infant|newborn|toddler|son|daughter|boy|girl|grandson|granddaughter|grandkid|niece|nephew|little one)\b/, YOU = /\b(?:i|me|myself|adults?|grown ?up|my (?:husband|wife|mom|mum|dad|mother|father|grandma|grandpa|boyfriend|girlfriend))\b/;
const COUNT = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12 };

/** The age in months, or null. */
function ageOf(said) {
  const m = /\b(\d{1,2}(?:\.5)?|an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve) ?(years?|yrs?|yr|yo|y o|months?|mos?|weeks?|wks?|days?)\b(?: ?olds?)?/.exec(said.replace(/\b(?:every|for|in|after|per|times a|once a|twice a) (?:\d+ |a )?(?:days?|weeks?|months?)\b(?! ?olds?\b)/g, " ")) ?? /\b(?:is|hes|shes|turned|just turned) ()(\d{1,2})\b(?! ?(?:lbs?|pounds?|kg|kilos?))/.exec(said);
  if (!m) return null; if (m[1] === "") return Number(m[2]) * 12;
  const n = COUNT[m[1]] ?? Number(m[1]); return /^y/.test(m[2]) ? n * 12 : /^m/.test(m[2]) ? n : /^w/.test(m[2]) ? n / 4.35 : n / 30;
}
/** The weight in pounds, or null. */
function weightOf(said) { const m = /\b(\d{1,3}(?:\.\d)?) ?(lbs?|pounds?|pounder|kgs?|kilos?)\b/.exec(said); return m ? Number(m[1]) * (/^k/.test(m[2]) ? 2.20462 : 1) : null; }

// [from this many pounds, acetaminophen 160 mg in 5 mL, ibuprofen 100 mg in 5 mL], in mL. 0: not without a doctor.
const ROWS = [[6, 1.25, 0], [12, 2.5, 2.5], [18, 3.75, 3.75], [24, 5, 5], [36, 7.5, 7.5], [48, 10, 10], [60, 12.5, 12.5], [72, 15, 15], [96, 20, 20]];
const span = i => i === ROWS.length - 1 ? `${ROWS[i][0]} and up` : `${ROWS[i][0]} to ${ROWS[i + 1][0] - 1}`, kilo = i => i === ROWS.length - 1 ? "44 and up" : `${Math.round(ROWS[i][0] / 2.20462)} to ${Math.round(ROWS[i + 1][0] / 2.20462)}`;
const chews = ml => { const n = ml / 5; return n < 1 ? "" : `${Math.floor(n)}${n % 1 ? "½" : ""} chewable tablet${n > 1 ? "s" : ""}`; };
const DRUG = {
  acet: { name: "children's Tylenol (acetaminophen)", at: 1, label: "160 mg in 5 mL", chew: "160 mg", often: "every 4 to 6 hours if it is needed, never more than 5 times in 24 hours", young: 2.8, tooYoung: "Under 12 weeks, give none before a doctor has said so, and call them now if there is a fever of 100.4 °F (38 °C) or more: that is always looked at the same day." },
  ibu: { name: "children's ibuprofen (Motrin, Advil)", at: 2, label: "100 mg in 5 mL", chew: "100 mg", often: "every 6 to 8 hours if it is needed, never more than 4 times in 24 hours", young: 6, tooYoung: "Under 6 months, give no ibuprofen unless their doctor says so. Acetaminophen (Tylenol) is the usual one then, from 12 weeks on, and the doctor or pharmacist tells you how much." },
};
const MEASURE = "Use the syringe or cup that came with it, never a kitchen spoon.", OTHER = "Look if a cold or flu medicine you also give has the same thing in it. It must not come twice.", help = us => us ? "Gave too much? Call Poison Help, 1-800-222-1222, day and night, before anything shows." : "Gave too much? Call your poison line or a doctor before anything shows.";

function forChild(kind, said, us) {
  const drug = DRUG[kind], age = ageOf(said), pounds = weightOf(said);
  if (age !== null && age < drug.young || /\bnewborn\b/.test(said)) return drug.tooYoung;
  const notes = [`Check the label first: it has to say **${drug.label}**. Another strength is another amount.`, MEASURE, ...(kind === "acet" && pounds === null && (age === null || age < 24) ? ["Under 2 years, call the doctor or a pharmacist before the first dose."] : []), ...(kind === "ibu" ? ["Give it with some food or milk, and not when they throw up a lot or hardly drink."] : []), OTHER, help(us)];
  const list = `\n\n${notes.map(each => `- ${each}`).join("\n")}`;
  if (pounds !== null) {
    if (pounds < (kind === "ibu" ? 12 : 6)) return `At that weight, only as their doctor says. Call them; they tell you the amount on the phone.`;
    const i = ROWS.findLastIndex(([from]) => pounds >= from), ml = ROWS[i][drug.at], tablets = chews(ml);
    // A baby this light may be too young for any, and nobody has said the age.
    const ask = kind !== "acet" || age !== null && age >= 24 || age === null && pounds >= 24 ? "" : `${age === null && pounds < 14 ? `How old? ${drug.tooYoung}\n\n` : ""}Under 2 years, call the doctor or a pharmacist before the first dose. The hospitals' table says for this weight:\n\n`;
    return `${ask}**${ml} mL** of ${drug.name}, the liquid with ${drug.label}, ${drug.often}.${tablets ? ` Or ${tablets} of ${drug.chew}.` : ""} That is the amount for ${span(i)} pounds.${list}`;
  }
  const table = `| Weight in pounds | in kg | Liquid, ${drug.label} |\n| --- | --- | --- |\n${ROWS.map((row, i) => row[drug.at] ? `| ${span(i)} | ${kilo(i)} | ${row[drug.at]} mL |` : "").filter(Boolean).join("\n")}`;
  return `It goes by weight, not by age. For ${drug.name}, ${drug.often}:\n\n${table}${list}`;
}
// nhs.uk: infant 120 mg in 5 ml, six plus 250 mg in 5 ml.
const UK = [[3, 6, "2.5 ml"], [6, 24, "5 ml"], [24, 48, "7.5 ml"], [48, 72, "10 ml"], [72, 96, "5 ml"], [96, 120, "7.5 ml"], [120, 144, "10 ml"]];
function forBritishChild(said) {
  const age = ageOf(said); if (age !== null && age < 3) return "Under 3 months, ask a pharmacist or a doctor first, or call 111. A temperature of 38 °C or more at that age needs a doctor today.";
  const rules = `\n\n- Up to 4 times in 24 hours, with at least 4 hours in between, and not longer than 3 days without asking a pharmacist or doctor.\n- ${MEASURE}\n- ${OTHER}\n- Gave too much? Call 111 before anything shows.`, name = from => from < 72 ? "infant paracetamol (120 mg in 5 ml)" : "six plus paracetamol (250 mg in 5 ml)";
  const row = age !== null && UK.find(([from, to]) => age >= from && age < to); if (row) return `**${row[2]}** of ${name(row[0])}. Check that your bottle says exactly that strength.${rules}`;
  return `By age, and only with the strength that is named here:\n\n| Age | Paracetamol |\n| --- | --- |\n${["3 to 5 months", "6 to 23 months", "2 to 3 years", "4 to 5 years", "6 to 7 years", "8 to 9 years", "10 to 11 years"].map((years, i) => `| ${years} | ${UK[i][2]} of ${name(UK[i][0])} |`).join("\n")}${rules}`;
}
const GROWN = {
  acet: `For a healthy grown-up, as the labels say:\n- Regular Strength, 325 mg: 2 tablets every 4 to 6 hours, no more than 10 in 24 hours.\n- Extra Strength, 500 mg: 2 every 6 hours, no more than 6 in 24 hours.\n\nMore than that can harm the liver badly, and it shows only days later. Many cold, flu and sleep medicines have acetaminophen in them too: count it. With three or more drinks a day, a sick liver or blood thinners, ask a doctor or pharmacist first, and don't take it for more than 10 days on your own.`,
  ibu: `For a healthy grown-up, as the label says: 1 tablet of 200 mg every 4 to 6 hours. If that doesn't help, 2 at a time. No more than **6 in 24 hours** (1,200 mg) without a doctor.\n\nTake it with food, for as short a time as you can. Ask a doctor or pharmacist first if you are over 60, pregnant, have had stomach ulcers, have trouble with your heart, kidneys or blood pressure, or take blood thinners or aspirin. Black stools or bad stomach pain: stop and see a doctor.`,
};
/** "How much tylenol for a 40 lb kid", "how often can i take advil". `earlier`: what was asked before; after a heavy talk no amounts are given here. */
export function doseAnswer(text, earlier = [], tag = globalThis.navigator?.language ?? "") {
  const said = plain(text), acet = ACET.test(said), ibu = IBU.test(said);
  if (said.length > 180 || acet === ibu || !ASKS.test(said) || NOT.test(said) || heavyBefore([...earlier, text])) return null;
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
