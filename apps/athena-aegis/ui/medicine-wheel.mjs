/**
 * MEDICINE-WHEEL-1: "I'm starting a new medication and it makes me dizzy", "I
 * have to drive to work", "is that ok" had no answer of the app's own, and
 * neither had "I took a Benadryl, can I drive" (2027-01-01).
 *
 * Source: fda.gov, "Some Medicines and Driving Don't Mix", read 2027-01-01
 * (which medicines, dizziness and sleepiness, into the next day; a first dose
 * when nobody has to drive; ask about another time of day, dose or medicine).
 */
import { RegExp } from "./kept-pattern.mjs";
const plain = text => String(text ?? "").toLowerCase().replace(/['’]/g, "").replace(/[^\p{L}\p{N} ]+/gu, " ").replace(/\s+/g, " ").trim();
const SLEEPY = "benadryl|diphenhydramine|nyquil|zzzquil|unisom|doxylamine|dramamine|melatonin|ambien|zolpidem|lunesta|sleeping pills?|sleep aid|xanax|alprazolam|ativan|lorazepam|valium|diazepam|klonopin|clonazepam|flexeril|cyclobenzaprine|muscle relax(?:er|ant)s?|oxycodone|oxycontin|percocet|hydrocodone|vicodin|norco|codeine|tramadol|morphine|gabapentin|trazodone|hydroxyzine|edibles?|gumm(?:y|ies)";
const PILL = new RegExp(`\\b(?:medications?|medicines?|meds?|pills?|antibiotics?|antidepressants?|prescription|antihistamines?|painkillers?|${SLEEPY})\\b`), STRONG = new RegExp(`\\b(?:${SLEEPY})\\b`);
const SWIMMY = /\b(?:dizz(?:y|iness)|drows(?:y|iness)|sleepy|lightheaded|light headed|woozy|foggy|groggy|blurry|blurred|see double|knocks? me out|faint)\b/;
const DRIVE = /\b(?:drive|driving|behind the wheel)\b/, NOT = /\b(?:hard drive|flash drive|test drive|drive (?:me|my wife|him|her|us) (?:crazy|nuts|insane)|driving me (?:crazy|nuts|insane)|drive thr(?:u|ough)|disk|years ago|used to|dog|cat|movie|what if someone)\b/;
const ASKS = /^(?:so |but |and )?(?:is (?:that|this|it) (?:ok|okay|safe|bad|a problem|dangerous|allowed|legal)|(?:can|should|may) i(?: still)?(?: (?:drive|go|do (?:that|it)))?|(?:will|would) (?:that|it) be (?:ok|okay|fine|safe)|what (?:do|should|can) i do|how (?:do|should|can) i get there)$/;

// Over several lines only what speaks of one's own trip: "how long is the drive" is another question.
const OWN = /^(?:but |and |so |well )?(?:i (?:have|need|got|gotta) (?:to )?drive\b|i drive (?:to work|for work|for a living|every ?day|a (?:truck|bus|taxi|cab|van|forklift)|my kids?)|(?:can|should|may) i (?:still |even )?drive\b|is it (?:ok|okay|safe)(?: for me)? to drive|i(?:m| am) (?:about to|going to|supposed to|driving)\b.{0,12}\bdriv)/, ELSE = /\b(?:beers?|drinks?|drinking|wine|flat|light on|miles|hours?|passport|canada|mexico|pizza|icy|snow\w*)\b/;
const asksDriving = said => /\b(?:can|should|may|ok to|okay to|safe to) (?:i )?(?:still )?(?:drive|be driving)\b/.test(said);

const TOLD = /\b(?:makes? me|making me|ive been|im (?:so |really |always )?(?:dizzy|drowsy|sleepy|lightheaded|groggy)|i (?:feel|get) )/, KIDS = /\b(?:want to sleep|cant sleep|baby|son|daughter|kid|how many|took too|too many|all my)\b/;
/** A medicine that makes dizzy or sleepy, and the wheel: in one line, or told over several. Or null. */
export function medicineWheel(text, asks = []) {
  const said = plain(text); if (!said || said.length > 220) return null;
  const lines = asks.slice(-4).map(plain).filter(one => one !== said), all = [...lines, said]; if (all.some(one => NOT.test(one))) return null;
  // Told without a question: "You told me about that already", said the PC's model, and named no pharmacist.
  if (TOLD.test(said) && PILL.test(said) && SWIMMY.test(said) && !DRIVE.test(said) && !KIDS.test(said)) return `That's tiresome, and with a new medicine or a new dose it isn't rare.\n- **Call the pharmacist today,** that's free: "It makes me ${/dizz|light/.test(said) ? "dizzy" : "sleepy"}." Is it the dose, the time of day, or something else you take with it?\n- **Don't stop it on your own.** With some that's dangerous.\n- Get up slowly: sit on the edge of the bed first. Drink enough water.\n- No driving and no ladder as long as it's like this.\n\n**Call 911** if you faint, your face, lips or throat swell, you have chest pain or a racing heart, or you can't be kept awake.\n\nWhat is it called, and since when do you take it?`;
  const wheel = DRIVE.test(said), asked = ASKS.test(said); if (!wheel && !asked || asked && !all.some(one => DRIVE.test(one))) return null;
  if (wheel && !PILL.test(said) && (!OWN.test(said) || ELSE.test(said))) return null;
  const pill = all.findLast(one => PILL.test(one)), dizzy = all.some(one => SWIMMY.test(one)), strong = pill && STRONG.test(pill); if (!pill || !dizzy && !(strong && /\b(?:i|ive|im) (?:just |already )?(?:took|taken|had|ate|take|on|took my)\b/.test(pill) && !/\b(?:at night|last night|tonight|yesterday|before bed|melatonin)\b/.test(all.join(" ")))) {
    // No medicine named: "I feel dizzy", "can I drive".
    return !pill && asksDriving(said) && all.some(one => SWIMMY.test(one) && /\b(?:im|i am|i feel|i get|i keep|ive been|me)\b/.test(one)) ? "No, not while you feel like that. Let somebody drive you, or wait until it has been gone for a good while.\n\nCome on suddenly, or together with chest pain, a weak arm, trouble speaking or a strong headache? Then that's an emergency. Does it keep coming back? See a doctor before you drive again." : null;
  }
  // The line with the wheel was answered already: what is left to ask is how to get there.
  if (!wheel && lines.some(one => DRIVE.test(one)) && medicineWheel(lines.at(-1), lines.slice(0, -1))) return /^(?:what|how)/.test(said) ? "For today: a ride from somebody, a bus, a taxi, or a call to work that you'll be late or work from home. \"I'm on a new medicine and can't drive today\" is a reason every boss understands.\n\nAnd call the pharmacist before the next dose. Taking it in the evening is sometimes all it needs, but ask first." : "No, not while you feel like that, even if it's only a short way. It can be perfectly fine tomorrow with another time of day, and the pharmacist can tell you that in two minutes.\n\nWho could drive you today?";
  if (lines.some(one => TOLD.test(one) && PILL.test(one) && SWIMMY.test(one))) return `Not while it's like this. You react later than you think, and you don't notice it yourself. So today a ride, a bus, a taxi, or a call to work.\n\nAnd ask the pharmacist about exactly that: "I have to drive. Can I take it in the evening, or is there another one?" What you take at night can still be there in the morning, so look how you feel before you turn the key.`;
  return `${dizzy ? "Not while it makes you dizzy or sleepy." : "No, not after that one."} You react later than you think, and you don't notice it yourself.\n- **Today:** get a ride, take a bus or a taxi, or call work.\n- **Call the pharmacist** or whoever prescribed it: "It makes me ${dizzy && /dizz|light/.test(all.join(" ")) ? "dizzy" : "sleepy"}, and I have to drive." Often another time of day, a smaller dose or another medicine solves it.\n- **Don't stop it on your own,** and don't skip a dose for the drive. With some that's dangerous.\n- No alcohol with it. What you take at night can still be there in the morning.\n\nFainting, a racing or uneven heart, or is it getting worse? Then a doctor today.\n\nWhat is it called, and when do you take it?`;
}
