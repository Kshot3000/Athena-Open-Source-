/**
 * FIRST-AID-1: what to do with your hands until help comes. "My son is choking"
 * was answered with a number to call and nothing else, "how do i do cpr" went to
 * a small model, and a smoke alarm that chirps got the same advice as one that
 * screams. These steps are short, in the order they are done, and fixed.
 *
 * Sources, read 2026-12-23. Choking and CPR: American Heart Association
 * (2025 guidelines, heart.org) and American Red Cross. Fainting, electric shock,
 * bleeding: Mayo Clinic. Seizures: CDC. Burns: NHS. Alarms: NFPA's "Learn the
 * sounds of fire safety". Storms: National Weather Service.
 */
import { numbersFor } from "./care.mjs";

const plain = text => String(text ?? "").toLowerCase().replace(/['’]/g, "").replace(/[^\p{L}\p{N}.?! ]+/gu, " ").replace(/\s+/g, " ").trim().replace(/[?.! ]+$/, "");
const BABY = /\b(?:baby|babies|infant|newborn|\d{1,2} ?(?:month|week|mo)s?(?: old)?)\b/, PUMP = "Push hard and fast in the middle of the chest, about two pushes a second, the beat of \"Stayin' Alive\"";
const CPR = "1. Lay them on their back on the floor.\n2. Put the heel of one hand on the middle of the chest, the other hand on top, arms straight.\n3. " + PUMP + ", at least 2 inches (5 cm) deep. Let the chest come all the way up each time.\n4. Don't stop until they move, help takes over, or someone brings an AED. Switch it on and do what it says.\n\nFor a child use one or two hands, about 2 inches deep. If you have learned it, give 2 breaths after every 30 pushes.";
const CPR_BABY = "1. Lay the baby on its back on something firm.\n2. Put both thumbs side by side on the middle of the chest, just below the nipples, with your fingers around the back. The heel of one hand works too.\n3. Push about 1½ inches (4 cm) deep, two pushes a second. Let the chest come up each time.\n4. After 30 pushes give 2 small breaths over mouth and nose, just until the chest rises. Go on, 30 and 2, until the baby breathes or help takes over.";
const CHOKING = "If they can cough or speak, let them cough. If not:\n1. Bend them forward and hit 5 times, firmly, between the shoulder blades with the heel of your hand.\n2. Stand behind them. Make a fist just above the belly button, hold it with your other hand and pull sharply in and up, 5 times.\n3. Go on, 5 and 5, until it comes out.\n4. If they go limp, lay them down and push hard and fast in the middle of the chest.\n\nDon't feel around in the mouth. If they are pregnant or too large to reach around, press on the breastbone instead.";
const CHOKING_BABY = "1. Lay the baby face down along your forearm, head lower than the chest, and hold the head.\n2. Hit 5 times between the shoulder blades with the heel of your hand.\n3. Turn the baby over and press 5 times on the middle of the chest with the heel of one hand.\n4. Go on, 5 and 5, until it comes out or the baby cries.\n5. If the baby goes limp, start CPR: push the middle of the chest 1½ inches deep, two pushes a second.\n\nNever press on a baby's belly, and don't feel around in the mouth.";
const SEIZURE = "1. Look at the clock.\n2. Move hard things away and put something soft under the head. Take the glasses off.\n3. Turn them on their side, mouth toward the floor.\n4. Don't hold them down and put nothing in the mouth.\n5. Stay until they are fully awake.";
const FAINT = "1. Lay them on their back and see if they breathe.\n2. If they do, raise the legs about a foot (30 cm) and loosen the collar and belt.\n3. Keep them lying down for a while after they wake, then let them sit up slowly.";
const BLEED = "1. Press a clean cloth on it, firmly, with your whole hand. Don't lift it to look.\n2. If blood comes through, put more on top and press on.\n3. Lay them down, raise the hurt arm or leg, and keep them warm.\n4. If something is stuck in the wound, leave it in and press around it.";
const SHOCK = "1. Don't touch them while they touch the current. Switch off the breaker or pull the plug.\n2. If you can't, push the wire away with something dry that is not metal, such as wood or plastic.\n3. If they don't breathe, push hard and fast in the middle of the chest.\n\nFor a fallen power line stay at least 20 feet (6 m) away.";
const BURN = "1. Hold it under cool running water for 20 minutes. No ice, no butter, no cream.\n2. Take off rings and clothes near it, but nothing that sticks to the skin.\n3. Lay cling film or a clean cloth loosely over it.";

const DYING = /\b(?:(?:isnt|is not|not|stopped|wont|cant|quit) breath(?:e|ing)|no pulse|turning blue|turned blue|went limp|collapsed|drown\w*|heart stopped)\b/;
const CHOKES = /\b(?:chok(?:e|es|ing|ed)|heimlich|something (?:is )?stuck in (?:his|her|their|my|the) throat)\b(?! (?:me|up|hold|him|her)\b|.{0,12}\b(?:words?|lines|exam|golf|speech|interview)\b)/;
const FITS = /\b(?:seizures?|convuls\w+|epileptic fit|having a fit)\b/, FAINTED = /\b(?:faint(?:ed|s|ing)?|passed out|blacked out)\b/;
const BLEEDS = /\b(?:(?:wont|cant|doesnt|will not) (?:\w+ )?stop (?:the )?bleed\w*|bleeding (?:a lot|badly|heavily|so much|everywhere)|(?:stop|stopping) (?:the |heavy |severe )?bleeding|(?:deep|bad) (?:cut|wound|gash)|cut (?:\w+ ){0,3}(?:to the bone|really (?:deep|bad)))\b/;
const SHOCKED = /\b(?:(?:got|was|been|getting) (?:electrocuted|shocked|zapped)|electrocuted|electric(?:al)? shock|(?:down(?:ed)?|fallen) power ?lines?|touched a live wire)\b/;
const BURNED = /\b(?:burn(?:ed|t|s)?|scald(?:ed|s)?)\b/, SKIN = /\b(?:burn(?:ed|t)? (?:my|his|her|their|our) (?:\w+ )?(?:hand|hands|arm|finger|fingers|leg|foot|face|mouth|skin|wrist|palm|thumb|knee|chest)|(?:hot (?:water|oil|coffee|tea|soup|grease|pan|stove)) (?:\w+ ){0,3}(?:on|all over) (?:my|his|her|myself|himself|herself)|(?:treat|do for|help|heal) (?:a |an |my |the )?(?:\w+ )?burn|scalded|first aid for (?:a )?(?:\w+ )?burns?)\b/;

/** The steps that go with "call for help", or "". */
export function firstAidSteps(text) {
  const said = plain(text), baby = BABY.test(said);
  if (CHOKES.test(said)) return baby ? CHOKING_BABY : CHOKING;
  if (FITS.test(said)) return SEIZURE;
  if (SHOCKED.test(said)) return SHOCK;
  if (BLEEDS.test(said)) return BLEED;
  if (DYING.test(said)) return `If they don't wake up and don't breathe normally (gasping is not breathing):\n${baby ? CPR_BABY : CPR}`;
  return FAINTED.test(said) ? FAINT : "";
}

const HOWTO = /^(?:(?:hey|ok|so|athena|please|quick|help)[, ]+)*(?:how (?:do|can|should|would) (?:i|you|we)|how to|what (?:do|should|can) (?:i|you|we) do|what to do|show me|teach me|tell me|explain|steps (?:for|to)|first aid|whats? (?:the )?(?:first aid|heimlich|cpr)|the heimlich|cpr|can you (?:show|teach|tell) me)\b/;
const FICTION = /\b(?:movie|film|story|song|lyrics|essay|poem|game|minecraft|history|who invented|write|dream\w*|definition|define)\b/;
const OTHER = /\b(?:course|class|classes|certificat\w*|certified|laptop|phone|car|app|program|tax\w*|calories|fat|cd|dvd|rubber|bridges?|money|candle|bread|toast|cookies|food|pizza|turkey|chicken|rice)\b/;
const DOWN_NOW = /\b(?:he|she|they|baby|mom|mum|dad|mother|father|wife|husband|son|daughter|kid|child|friend|brother|sister|grand\w+|nana|papa|roommate|boyfriend|girlfriend|partner|neighbou?r|someone|somebody|a (?:man|woman|guy|lady)) (?:just |has |have |almost )*(?:fainted|passed out|blacked out)\b/;
const ZAPPED = /\b(?:i|ive|im|he|she|my (?:son|daughter|kid|husband|wife|mom|dad))\b.{0,16}\b(?:got|was|been|just) (?:\w+ )?(?:shocked|zapped|electrocuted)\b.{0,30}\b(?:outlet|socket|plug|wire|cord|cable|lights?|switch|lamp|toaster|power|electric\w*|breaker|fence)\b/;
const call = tag => numbersFor("urgent", tag)[0];

const ALARM = /\b(?:smoke|fire|co|carbon monoxide) ?(?:alarm|detector)s?\b/, SOUNDS = /\b(?:beep\w*|chirp\w*|going off|goes off|went off|sounding|ringing|stop|noise|make it stop|stop it|shut (?:it )?(?:up|off)|turn (?:it )?off)\b/;
const TWISTER = /\b(?:tornado|twister)\b/, NEAR = /\b(?:coming|warning|siren\w*|sirens|heading|right now|near(?:by| me)?|what (?:do|should) (?:i|we) do|where (?:do|should) (?:i|we) (?:go|hide)|on the ground|outside)\b/;
const STUCK_CAR = /\b(?:stuck|stranded|trapped|snowed in|slid off)\b.{0,60}\b(?:car|truck|highway|road|interstate|vehicle|van)\b.{0,60}\b(?:snow\w*|blizzard|ice|cold|freezing|storm)\b|\b(?:snow\w*|blizzard|ice storm)\b.{0,60}\b(?:stuck|stranded|trapped)\b.{0,40}\b(?:car|truck|highway|road|interstate|vehicle|van)\b|\b(?:stuck|stranded|trapped) in (?:the |a )?(?:snow\w*|blizzard)\b.{0,40}\b(?:car|truck|highway|road|vehicle|van)\b/;
const COLD_HOUSE = /\b(?:(?:power|electric\w*|heat|heating|heater|furnace)(?: is| has| just)? (?:out|off|went out|stopped|died|broke|not working|isnt working|quit)|no (?:heat|power|heating|electricity))\b.{0,80}\b(?:freez\w*|cold|snow\w*|blizzard|ice|(?:\d{1,2}|zero|below) (?:degrees|zero)|degrees outside|stay warm|keep warm)\b|\b(?:stay|keep) (?:us |the (?:house|kids|baby) |my (?:house|kids|family) )?warm (?:without|with no) (?:power|heat|electricity|heating)\b/;

/** An answer for the question itself, or null. `tag`: the country decides the number. */
export function safetyAnswer(text, tag = globalThis.navigator?.language ?? "") {
  const said = plain(text); if (!said || said.length > 220) return null;
  if (FICTION.test(said)) return null;
  if (ALARM.test(said) && SOUNDS.test(said) && !/\b(?:buy|install|where should|how many|how high|best|code|school|app)\b/.test(said)) {
    if (/\bchirp\w*|every (?:\d+|few|other|minute|half)|low battery\b/.test(said)) return "One short chirp every 30 to 60 seconds means the battery is low.\n1. Put in a new battery, close the cover and hold the test button until it sounds.\n2. If it still chirps, the alarm itself is worn out. Smoke alarms last ten years; the date is on the back. Replace it, and don't leave the room without one.\n\nLoud beeps in a row are something else: three mean smoke, four mean carbon monoxide. Then everyone goes outside first.";
    return `Loud beeps in a row, three or four at a time? Take it as real: get everyone outside, then call ${call(tag)}. Three beeps mean smoke or fire, four mean carbon monoxide, which you can't see or smell.\n\nIf it was only steam or burnt toast and you can see that nothing burns, open a window and fan the air away from the alarm.\n\nOne short chirp every 30 to 60 seconds is only the battery. Put in a new one, and if it still chirps, the alarm is worn out after about ten years.`;
  }
  if (TWISTER.test(said) && NEAR.test(said) && !/\b(?:how (?:do|are|does) (?:a )?tornado\w*|what is a tornado|last year|years ago|yesterday)\b|^(?:is|are|was) there\b(?!.*\bwhat (?:do|should)\b)/.test(said)) return `Go now, and take your phone and shoes.\n1. At home: the basement, or a small room in the middle of the lowest floor, such as a bathroom or closet. Stay away from windows, get under something sturdy and cover your head.\n2. In a mobile home: leave for a solid building.\n3. In a car: drive to the nearest solid building. If you can't reach one, get down below the windows and cover your head, or lie in a ditch away from the car.\n\nCome out when the warning for your place has ended. If anyone is hurt, call ${call(tag)}.`;
  if (STUCK_CAR.test(said)) return `Stay in the car. People get lost in blowing snow within a few steps.\n1. Call ${call(tag)} and say where you are: the road, the last exit or the blue dot on your map.\n2. Clear the snow from the exhaust pipe, and look at it again before each start. A blocked pipe fills the car with carbon monoxide.\n3. Run the engine for 10 minutes each hour, with a window open a crack.\n4. Put on every layer, sit close together and move your arms and legs.\n5. Turn the light inside on while the engine runs, and tie something bright to the antenna or a door.`;
  if (COLD_HOUSE.test(said)) return `First keep everyone warm, then look at the heating.\n1. All in one room, a small one, doors closed. Towels along the doors, curtains shut.\n2. Several loose layers, a hat, blankets. Eat something and drink warm things.\n3. Never heat with the oven, a gas stove, a grill or a camp stove indoors, and run a generator only outside, far from windows. They make carbon monoxide.\n4. If the power is on: is the thermostat on *Heat*, with good batteries? Then the breaker and the switch at the furnace, and a clean filter. A smell of gas: go outside and call from there.\n5. Let the taps drip so that the pipes don't freeze.\n\nIf someone is very young, old or sick, or it gets below about 60 °F (16 °C) inside, go to a neighbor, family or a warming center. Is it only the heating, or is the power out too?`;
  if (DOWN_NOW.test(said) && !/\b(?:couch|sofa|in bed|asleep|early|yesterday|last (?:night|week|year)|ago|laughing|exam|test)\b/.test(said)) return `Speak loudly and tap the shoulder. If they don't wake up, or don't breathe normally, call ${call(tag)} now.\n${FAINT}\n\nCall too if it came with chest pain, a hard fall, a seizure or in pregnancy. Are they awake now?`;
  if (ZAPPED.test(said) && !/\b(?:years? ago|price|bill|by the news|how much)\b/.test(said)) return `Go to an emergency room, or call ${call(tag)}, if you passed out, or if you now have chest pain, an odd heartbeat, trouble breathing, weakness, confusion or a burn. Everyone who was hurt by electricity should see a doctor, even without pain.\n\nLeave that outlet or device alone: switch its breaker off, and have an electrician look at it. How do you feel right now?`;
  if (!HOWTO.test(said) && !/\bfirst aid\b/.test(said)) return null;
  const number = call(tag), help = `Call ${number} first, or have someone call while you begin.`;
  if (/\bcpr\b/.test(said) && !/\b(?:stand for|mean|invented|history|class|classes|course|certif\w*|near me)\b/.test(said)) return `${help}\n\nCPR is for someone who does not wake up and does not breathe normally. Gasping is not breathing.\n${BABY.test(said) ? CPR_BABY : CPR}`;
  if (OTHER.test(said)) return null;
  if (CHOKES.test(said)) return `${help}\n\n${BABY.test(said) ? CHOKING_BABY : CHOKING}`;
  if (FITS.test(said)) return `${SEIZURE}\n\nCall ${number} if it lasts longer than 5 minutes or comes again, if it is the first one ever, if they are hurt, pregnant, diabetic or in water, or if they don't wake up or breathe well afterwards.`;
  if (FAINTED.test(said)) return `${FAINT}\n\nCall ${number} if they don't wake up within a minute, don't breathe normally, or were hurt in the fall. If you feel faint yourself, lie down, or sit with your head between your knees.`;
  if (SHOCKED.test(said)) return `${SHOCK}\n\nCall ${number} if they passed out, are confused, have burns or trouble breathing. Everyone who was hurt by electricity should see a doctor, even if they feel fine.`;
  if (BLEEDS.test(said)) return `${BLEED}\n\nCall ${number} if it is deep, spurts, or does not stop.`;
  if (SKIN.test(said) || BURNED.test(said) && /\bfirst aid\b/.test(said)) return burn(number);
  return null;
}
const burn = number => `${BURN}\n\nCall ${number} or go to a hospital if it is large or deep, on the face, hands or private parts, or from a chemical or electricity. A small child's burn should be seen by a doctor.`;
/** "I burned my hand", said as it happens. */
export function burnAnswer(text, tag = globalThis.navigator?.language ?? "") {
  const said = plain(text);
  return said.length < 200 && SKIN.test(said) && !FICTION.test(said) && /\b(?:i|my|he|she|his|her|we|son|daughter|kid|baby|husband|wife|mom|dad)\b/.test(said) && !/\b(?:\w+ (?:years?|months?|weeks?) ago|bridge|calories|yesterday)\b/.test(said) ? burn(call(tag)) : null;
}
