// CARRIED-1: facts that belong to a question only because of what was said a few lines before it.
//
// On the real 4B (2027-01-01): "I think I have the flu", then "should I still go to my mom's birthday", got
// "if no to fever and yes to movement, go". "I want to start running" got "run a few miles, then walk".
// Each question alone is harmless, so nothing stood beside it. Sources, read 2027-01-01:
//   cdc.gov/respiratory-viruses/prevention/precautions-when-sick.html, cdc.gov/norovirus/prevention,
//   cdc.gov/groupastrep/diseases-hcp/strep-throat.html, and the NHS plan for a first run
//   (nhs.uk/better-health/get-active/get-running-with-couch-to-5k) with its page on knee pain.

const plain = text => String(text ?? "").toLowerCase().normalize("NFKC").replace(/[’‘']/g, "").replace(/\s+/g, " ").trim();

const ME = String.raw`\b(?:i|im|ive|we|weve|my (?:son|daughter|kid|kids|child|baby|husband|wife|partner|toddler|boy|girl)|he|she|hes|shes)\b`;
const GUT = /\b(?:stomach (?:bug|flu|virus)|norovirus|food poisoning|throw(?:ing|n)? up|threw up|vomit\w*|diarrh?o?ea)\b/;
const STREP = /\bstrep\b/;
const AIRWAY = /\b(?:the flu|flu|covid|corona|a (?:bad |nasty |terrible |head )?cold(?! (?:beer|drink|one|shower|bath|day|night|morning|front|room|house|water|coffee|heart|pizza|plate|case|snap|spell|call))|rsv|a fever|sore throat|coughing)\b/;
// A shot, a fear of it or somebody cured is no illness in the house today.
const NOT_SICK = /\b(?:flu shot|vaccin\w*|booster|last (?:week|month|year|winter)|had (?:the flu|covid) (?:in|last|before)|dont have|do not have|difference between|whats|what is|what are|afraid|worried about (?:getting|catching))\b/;
const sick = line => new RegExp(ME).test(line) && !NOT_SICK.test(line) && (GUT.test(line) ? "gut" : STREP.test(line) ? "strep" : AIRWAY.test(line) ? "airway" : "");
const WELL_AGAIN = /\b(?:(?:im|i am|i feel|hes|shes|is|feels?|feeling) (?:all |much |totally |completely |fully )?(?:better|fine|well|healthy|recovered)(?: again| now)?|(?:test|tested|came back) (?:was )?negative|it was just)\b/;
const AMONG = /\b(?:(?:should|can|could|may|do) (?:i|we|he|she|they)(?: still| even| just)? (?:go|visit|come|see|send|have|host|meet|fly|travel|attend|take (?:him|her|them)|work|cook)|(?:ok(?:ay)?|safe|all ?right|fine) (?:for me |for us )?(?:to|if i) (?:still )?(?:go|visit|see|send|come|have|cook|hug|hold)|(?:should|can) i (?:stay home|skip|cancel|call (?:in|out) sick)|go(?:ing)? back to (?:work|school|daycare|the office|the gym)|contagious|spread it|give it to (?:him|her|them|my|the)|stay away)\b/;
const ASIDE = /\b(?:doctor|er\b|emergency|hospital|urgent care|pharmacy|clinic|bed|sleep|shower|bath)\b/;
const REST = {
  airway: "What they have spreads. Health advice is to stay home until they have felt better for a whole day, with no fever for 24 hours without medicine for it, and for five days after that to keep some distance or wear a mask. Flu and COVID can be dangerous for somebody older, a baby or a pregnant woman.",
  gut: "A stomach bug spreads very easily. Health advice is to stay home, and to cook for nobody, until two whole days after the last time they threw up or had diarrhea.",
  strep: "Strep spreads. Health advice is to stay home until the fever is gone and they have taken the antibiotic for 12 to 24 hours.",
};

const STARTS_RUNNING = /\b(?:(?:start|begin|take up|taking up|starting|get into|getting into|try|got into|getting back into) (?:running|jogging|to run|to jog)|couch to 5 ?k|new to running|never (?:run|ran|jogged) (?:before|in my life)|beginner runner)\b/;
const NO_RUN = /\b(?:business|script|server|program|app|errands|for (?:office|mayor|president)|campaign|water|late|weather|rain|forecast|movie|dinner|remind|timer|calendar)\b/;
// Told the whole plan beside every line, she gave the whole plan three times over. So each line gets its own part.
const WALK_RUN = "walk briskly for five minutes, then run one minute and walk a minute and a half, over and over for about twenty minutes, then walk five minutes to cool down";
const RUNS = [
  [/\b(?:shoes?|sneakers|trainers|wear)\b/, "Any running shoe that fits well is fine, best tried on in a running shop, and a beginner needs no expensive one."],
  [/\b(?:knees?|shins?|ankles?|hips?|hurts?|sore|pain)\b/, "Nobody should run on a knee or ankle that hurts: walk that day instead, and have a pain that stays looked at first. Short runs with walking in between are the gentle way in."],
  [/\b(?:how often|how many (?:times|days)|every ?day|days? a week|times a week|rest days?)\b/, "Three times a week, with a day of rest after each run, because the rest is what makes the legs stronger."],
  [/\b(?:out of shape|overweight|unfit|im \d\d|i am \d\d|years old|too old|never (?:run|ran))\b/, "The beginner's plan is made for just that: only one minute of running at a time, slow enough to talk. Whoever has a heart problem or worries about their health asks a doctor first."],
  [/\b(?:tomorrow|today|tonight|this week|monday|first (?:run|time|day))\b/, `The first time: ${WALK_RUN}. The day after is for rest.`],
  [/\b(?:how (?:far|long|fast|slow|do i|should i|to)|pace|breath\w*|plan|tips|miles?|5 ?k|where do i (?:start|begin))\b/, `The first weeks: ${WALK_RUN}. Slow enough to talk. Minutes count, not miles.`],
];
const START = `A good beginning is short and easy. Three times a week: ${WALK_RUN}. Miles come months later.`;
/** What is known about the one thing this line says of running, or "". */
const runFact = said => RUNS.find(([words]) => words.test(said))?.[1] ?? (STARTS_RUNNING.test(said) ? START : "");

/** What the earlier lines make of this question: "airway", "gut", "strep", "running" or "". */
export function carried(messages, question) {
  const said = plain(question); if (!said || said.length > 240) return "";
  const before = messages.slice(-11, -1).filter(m => m.role === "user" && typeof m.content === "string" && m.content.length <= 400).map(m => plain(m.content));
  if (AMONG.test(said) && !ASIDE.test(said) && !WELL_AGAIN.test(said)) {
    const last = [...before, said].findLast(line => WELL_AGAIN.test(line) || sick(line)), what = last && !WELL_AGAIN.test(last) && sick(last);
    if (what) return what;
  }
  const near = [...before.slice(-4), said];
  return near.some(line => STARTS_RUNNING.test(line) && !NO_RUN.test(line)) && runFact(said) && !NO_RUN.test(said) ? "running" : "";
}

export function withCarried(messages, question) {
  const last = messages.at(-1), kind = last?.role === "user" && typeof last.content === "string" ? carried(messages, question) : "";
  if (!kind) return messages;
  const hint = kind === "running" ? `What is known: ${runFact(plain(question))} Answer this line alone, in two or three plain sentences, the way a friend who runs would.`
    : `${REST[kind]} Begin with a clear and kind yes or no to what they ask. Then, in two or three warm sentences, why, and what they could do instead, like a call today and a visit next week.`;
  return [...messages.slice(0, -1), { ...last, content: `${last.content}\n\n(${hint})` }];
}
