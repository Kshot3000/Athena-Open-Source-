/**
 * THAT-MEANS-1: the same words mean something else after the line before. "My leg is numb" got the steps for a stroke, also when the back had
 * been hurting, and "I get out of breath so fast" the ones for a clot, in a talk about beginning to run. And somebody who fainted last week got
 * the first aid for a person on the floor, or nothing.
 *
 * Read 2027-01-02, facts only, in our own words: nhs.uk "Fainting" (see a doctor after a faint, when to call), nhs.uk "Sciatica" and "Back pain"
 * (numb in both legs, between the legs, trouble peeing).
 */
import { kept } from "./kept-pattern.mjs";
import { numbersFor } from "./care.mjs";

const plain = text => String(text ?? "").toLowerCase().replace(/[’‘']/g, "").replace(/[?!.,]+(?=\s|$)/g, "").replace(/\s+/g, " ").trim();
const LEAD = "(?:(?:and|but|now|also|well|oh|then|sometimes|yes|yeah) )*";
const BACK = /\b(?:(?:my|lower|low|upper) back|sciatica|slipped disc|herniated disc|pinched nerve|back (?:pain|hurts|ache|went out))\b/, NOT_BACK = /\b(?:back (?:to|from|home|in|at|then|when)|called (?:me )?back)\b/;
const LEG = () => kept(`^${LEAD}(?:(?:my|the|one|one of my|both(?: of)?(?: my)?) )(?:(?:left|right|whole|lower|other|big) )*(legs?|foot|feet|toes?|thighs?|calf|calves|knees?) (?:(?:tingles?|falls? asleep|fell asleep)|(?:is |are |feels? |goes |go |gets? |keeps? (?:going |getting |feeling )?|has been |went )(?:\\w+ )?(?:numb|tingl(?:y|ing)|asleep|prickly|weak|weird|pins and needles))(?: (?:too|now|sometimes|a (?:bit|little)|as well|when .{2,24}|since .{2,24}|all the time|again))*$`);
const RUNS = /\b(?:start(?:ed|ing)? (?:running|jogging|to (?:run|jog))|(?:begin|began) (?:running|to run|jogging)|i (?:went|go|want to go) (?:for a )?(?:run|running|jogging)|get into running|couch to 5k|run a 5 ?k|my (?:first )?runs?|take up (?:running|jogging)|out of shape|get (?:in|into|back in) shape|start(?:ed|ing)? (?:working out|exercising|cardio))\b/;
const WINDED = () => kept(`^${LEAD}(?:i |im |i am )(?:(?:always|just|really|already|still|immediately) )*(?:get |run |getting |am )?(?:so |really |completely )?(?:out of breath|winded|breathless)(?: (?:so |very |really |too |pretty )?(?:fast|quickly|easily|quick|soon|early|right away|after .{2,24}|when i (?:run|jog|go|climb).{0,20}|every time|all the time))*$`);
const WHO = "(?:i|he|she|they|my (?:\\\\w+ ){0,2}\\\\w+|our \\\\w+)";
const ONCE = "(?:last (?:night|week|weekend|month|year|summer|winter|time|sunday|monday|tuesday|wednesday|thursday|friday|saturday)|yesterday(?: \\w+)?|this morning|earlier(?: today)?|the other (?:day|night)|(?:\\d+|an?|one|two|three|four|five|a few|a couple(?: of)?|several) (?:minutes?|hours?|days?|weeks?|months?) ago|on (?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|at (?:work|school|church|the gym|practice) (?:yesterday|today|last \\w+|this \\w+)|twice (?:this|last) (?:week|month|year))";
const FAINTED = () => kept(`^(?:(?:so|hey|hi|athena|um|ok|well|and|but) )*${WHO.replaceAll("\\\\", "\\")} (?:just |almost |nearly |actually )?(?:fainted|passed out|blacked out)(?: .{1,40}?)? ?\\b${ONCE}(?: .{1,40})?$`), ASLEEP = /\b(?:couch|sofa|in bed|asleep|drunk|drinking|drank|party|tired|exhausted|bar|weed|drugs?|laughing|from (?:laughing|boredom|shock)|test|exam|work(?:ing)? late|after dinner|early|overdos\w*|pills?|still|wont wake|isnt waking|hasnt woken)\b/;

/** "My daughter fainted last week": over, and still worth a doctor. */
export function afterFaint(text, earlier = [], tag = globalThis.navigator?.language ?? "") {
  const said = plain(text); if (said.length > 120 || earlier.slice(-3).some(line => /\b(?:needles?|shots?|blood (?:draw|test)|vaccines?)\b/i.test(line)) || !/\b(?:fainted|passed out|blacked out)\b/.test(said) || ASLEEP.test(said) || !FAINTED().test(said)) return "";
  const me = /\bi (?:\w+ )?(?:fainted|passed|blacked)/.test(said), n = numbersFor("", tag)[0];
  return `${me ? "Are you all right now? " : "Are they all right again now? "}After a faint it's worth a call to the doctor, this week, also when it seemed like nothing. Mostly it was something simple: standing too long, heat, not enough to drink, a fright, a needle.\n\n**Go today, to the emergency room,** if it came during sport or while lying down, with chest pain or a racing heart, in pregnancy, after a blow to the head, or if somebody in the family died suddenly when young. **Call ${n}** if it happens again and ${me ? "somebody can't wake you" : "they don't wake up"} within a minute, or if speech or one side of the body isn't right.\n\nWrite down for the doctor: what came just before, how long it took, and every medicine. No driving until that's cleared up.\n\nWhat was going on just before it happened?`;
}

/** What a line means after the ones before it, or "". */
export function thatMeans(text, earlier = [], tag = globalThis.navigator?.language ?? "") {
  const said = plain(text), before = earlier.slice(-4).map(plain); if (!before.length || said.length > 90) return "";
  if (/\b(?:numb|tingl|asleep|prickly|weak|weird|needles)/.test(said) && !/\b(?:suddenly|all of a sudden|just now|face|arm|speech|talk)\b/.test(said)) {
    const leg = LEG().exec(said); if (leg && before.some(line => BACK.test(line) && !NOT_BACK.test(line.replace(BACK, ""))) && !before.some(line => /\b(?:face|arm|stroke|slurr\w*|suddenly|fell|accident|crash)\b/.test(line))) {
      const n = numbersFor("", tag)[0];
      return /\bboth\b|\b(?:legs|feet)\b/.test(said) ? `**Both legs is different. Don't wait with that:** together with the back it belongs in the emergency room today, and let somebody else drive. The same if there's no feeling between your legs, if peeing is suddenly a problem, or if a leg gives way.\n\nIs one of these true right now?`
        : `With your back hurting, that's most likely the same thing: a nerve in the back is being pressed, and the leg goes numb or tingles from it. People call it sciatica.\n- **Call your doctor** today or tomorrow and say "numb," not only "back pain." It mostly passes within weeks, but they should test the strength in that leg.\n- **Until then** walk a little, often. Lying on your back with your calves up on a chair takes the pressure off.\n\n**To the emergency room now** if the leg is weak or gives way, both legs are numb, there's no feeling between your legs, or you suddenly can't pee or can't hold it. **Call ${n}** if it came all at once together with an arm, your face or your speech.\n\nIs the leg only numb, or weak too? Can you stand on your toes?`;
    }
  }
  if (/\b(?:out of breath|winded|breathless)\b/.test(said) && WINDED().test(said) && before.some(line => RUNS.test(line)) && !before.some(line => /\b(?:chest|heart|surgery|pregnant|asthma|flight|blood clot|covid|swollen)\b/.test(line)))
    return "Then you're too fast, nearly everybody is at the start. Go so slowly that you could tell me a story in whole sentences, even if walkers overtake you. Out of breath? Walk until you can talk again, then on.\n\nIn two or three weeks the same round feels shorter. If your breath stays short while you rest, or it gets tight in your chest, stop and see a doctor before the next run.\n\nHow long do you run before it happens?";
  return "";
}
