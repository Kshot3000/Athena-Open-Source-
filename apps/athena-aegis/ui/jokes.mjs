// RELIABLE-1: a small local model tells jokes that have no point to them, gets
// fun facts wrong, and guesses at how this app treats the owner's words. These
// are kept ready instead. Every fact here must be true.
import { RegExp } from "./kept-pattern.mjs";
export const JOKES = Object.freeze([
  "Why did the owl invite her friends over? She did not want to be owl by herself.",
  "What does an owl say when she is not sure? \"To who, or to whom?\"",
  "I told Icarus to read the manual. He only skimmed the part about the sun.",
  "Why did Medusa never finish her sculpture class? Every model was petrified.",
  "How do you find a lost Trojan? Look inside the horse.",
  "Zeus tried to split the bill once. It was a shocking amount.",
  "Why do sculptors make poor comedians? They take everything for granite.",
  "I would tell you a joke about the Labyrinth, but it is easy to get lost in it.",
  "Why did the scarecrow win an award? He was outstanding in his field.",
  "What do you call a fish with no eyes? A fsh.",
  "Why don't skeletons fight each other? They don't have the guts.",
  "What did the ocean say to the beach? Nothing. It just waved.",
  "Why did the bicycle fall over? It was two tired.",
  "What do you call cheese that is not yours? Nacho cheese.",
  "Why was the maths book sad? It had too many problems.",
  "I asked the librarian for a book on paranoia. She whispered, \"It is right behind you.\"",
  "Why did the coffee file a police report? It was mugged.",
  "What do you call a bear with no teeth? A gummy bear.",
  "Parallel lines have so much in common. It is a pity they will never meet.",
  "There are ten kinds of people: those who understand binary, and those who don't.",
]);
export const FACTS = Object.freeze([
  "An octopus has three hearts, and its blood is blue.",
  "Honey keeps so well that jars of it have been found still edible after thousands of years.",
  "A day on Venus lasts longer than its year.",
  "Bananas are berries, but strawberries are not.",
  "Sharks are older than trees. They have been in the sea for more than 400 million years.",
  "An owl cannot move its eyes, so it turns its head instead, by as much as 270 degrees.",
  "Light from the Sun takes a little over eight minutes to reach you.",
  "Wombats leave droppings shaped like cubes.",
  "The Eiffel Tower grows by several centimetres on a hot day, because iron expands.",
  "The heart of a blue whale weighs about as much as a small piano.",
  "Oxford was already teaching students before the Aztecs founded their capital.",
  "Cleopatra lived closer in time to the Moon landing than to the building of the Great Pyramid.",
  "There are more ways to shuffle a deck of cards than there are atoms on Earth.",
]);
/** What the app does with the owner's words, said the same way every time. */
const ABOUT_APP = [
  [/^(?:is|are) (?:my|our|this|these|the) (?:data|chats?|conversations?|messages?|information|stuff|info)(?: (?:kept|really|still))? (?:private|safe|secure|confidential)(?: (?:here|with you))?$|^(?:do|does|will|can) (?:you|athena|this app|anyone) (?:share|sell|send|see|read|upload) (?:my|our) (?:data|chats?|conversations?|messages?|information|info)(?: .{1,30})?$|^where (?:is|are) my (?:data|chats?|conversations?|messages?) (?:stored|kept|saved)$/i,
    "Your chats, notes and reminders stay on this device unless you link another one of your own, and I do my thinking here too. When I look something up online, only the words of that search or the page I open go out. A service you connect yourself gets what the job you give it needs. The Privacy page lists every site, and telling me to go offline stops it all."],
  [/^(?:do|did|will|are|can) you (?:\w+ )?(?:sav(?:e|ing)|keep(?:ing)?|stor(?:e|ing)|log(?:ging)?|remember(?:ing)?|track(?:ing)?) (?:what (?:i|we) (?:say|said|type|typed|write|wrote|tell you|told you|ask|asked)|everything(?: (?:i|we) (?:say|type|write|tell you|ask))?|(?:my|our|these|this|the) (?:chats?|conversations?|messages?|questions?|words|data|history))(?: (?:here|anywhere|somewhere|to you|too))?$/i,
    "Your chats stay on this device and go when Athena closes, unless Keep my chats is on in Settings. What you ask me to remember, your reminders and your lists stay until you delete them. The Memory and Privacy pages show what is kept."],
  [/^(?:are you|do you) (?:always )?(?:listening|listen|recording|record)(?: to)?(?: (?:me|us|this|this conversation|our conversations?|everything|everything i say))?(?: (?:all the time|always|right now|now|24\/7))?$|^can you (?:always )?hear me(?: all the time)?$/i,
    "I hear you only while listening is switched on, and the screen shows it when it is. What you say is turned into words on this device."],
  [/^(?:where am i|what(?:'s| is) my (?:current )?(?:location|address)|(?:do you )?know where i (?:am|live)|which (?:city|town|country) am i in)(?: (?:right now|now|at the moment))?$/i,
    "I don't know where you are, because I never look at your location. Tell me your town, and I can show it on the globe or give you its weather."],
  [/^(?:(?:go|turn|switch to|use|turn on|enable) (?:to )?(?:dark|light|night|day)(?: (?:mode|theme))?|(?:dark|light) (?:mode|theme)(?: (?:on|off|please))?|make (?:the (?:screen|app|background)|it|everything) (?:dark|light|darker|lighter|white|black|brighter)|(?!(?:pick|choose) (?:a )?colou?r$)(?:change|set|pick|choose|switch) (?:the |your |my |a )?(?:(?:app|chat) )?(?:background|wallpaper|theme|colou?rs?|colou?r scheme|skin|look))$/i,
    "I have one look, and it is a dark one. If the words are hard to read, say “turn on high contrast” or “make the text bigger”."],
];
export function aboutApp(text) {
  const ask = String(text ?? "").trim().replace(/[’]/g, "'").replace(/\s+/g, " ").replace(/^(?:(?:hey|ok|okay)[, ]+)?athena[,:]? +/i, "").replace(/[?.!\s]+$/, "");
  return ABOUT_APP.find(([pattern]) => pattern.test(ask))?.[1] ?? null;
}
let last = -1, lastFact = -1;
/** { joke } for "tell me a joke" and "another one, a joke"; else null. */
export function parseJokeRequest(text) {
  const ask = String(text ?? "").trim().replace(/[’]/g, "'").replace(/\s+/g, " ").replace(/[?.!\s]+$/, "");
  return /^(?:(?:hey|ok|okay)[, ]+)?(?:athena[,:]? +)?(?:(?:can|could|would|will) you )?(?:please )?(?:(?:tell|give|teach) (?:me|us) |do you (?:know|have) |got |say )?(?:a|an|any|another|one more|some)(?: (?:good|funny|quick|short|clean|silly|new|other))* jokes?(?: please| for me)?$/i.test(ask) || /^(?:make me laugh|tell me something funny)$/i.test(ask) ? { joke: true } : null;
}
/** Never the same one twice in a row, and all of them before any repeats. */
export function nextJoke(random = Math.random) {
  last = last < 0 ? Math.floor(random() * JOKES.length) : (last + 1) % JOKES.length;
  return JOKES[last];
}
export function parseFactRequest(text) {
  const ask = String(text ?? "").trim().replace(/[’]/g, "'").replace(/\s+/g, " ").replace(/[?.!\s]+$/, "");
  return /^(?:(?:hey|ok|okay)[, ]+)?(?:athena[,:]? +)?(?:(?:can|could|would|will) you )?(?:please )?(?:(?:tell|give) (?:me|us) |do you (?:know|have) )?(?:a|an|any|another|one more|some)(?: (?:good|other|new))* (?:fun|interesting|random|cool) facts?$|^(?:tell|teach) (?:me|us) something (?:interesting|new|cool|fun)$/i.test(ask) ? { fact: true } : null;
}
export function nextFact(random = Math.random) {
  whyTold = false; lastFact = lastFact < 0 ? Math.floor(random() * FACTS.length) : (lastFact + 1) % FACTS.length;
  return FACTS[lastFact];
}

// MORE-FUN-1: "wow", "another one" and "where did you learn that", after a joke or a fact. The phone's model went on
// by itself (2027-01-01): wombats are the smallest marsupials, and "sharks can hold their breath underwater for
// 20 minutes". So each fact has its why, in the order of FACTS. Read 2027-01-01: wikipedia.org (octopus, honey,
// Venus, berry, owl, wombat, Oxford), livescience.com (sharks and trees), toureiffel.paris (why the tower changes
// size), news.stanford.edu (a blue whale's heartbeat). The light, the years and the cards are sums.
export const WHY = Object.freeze([
  "Two of the hearts push the blood through the gills, and the third sends it around the body. It's blue because it carries oxygen with copper, where ours uses iron.",
  "There's hardly any water in honey, and it's a little sour, so nothing can grow in it. Keep the lid closed, though: it pulls water out of the air.",
  "Venus needs 243 of our days to turn once, and only 225 to go around the Sun. It also turns the other way, so the Sun comes up in the west.",
  "For a botanist, a berry is what one ovary of a flower turns into, seeds inside. The red part of a strawberry grows from the tip of the stem instead. Grapes and tomatoes count, and so do pumpkins.",
  "The first real trees came about 385 million years ago. Those early sharks looked different, though. The kinds you'd know came much later.",
  "An owl's eyes are long tubes, held fast in the skull. To make up for it, its neck has 14 bones, twice as many as yours.",
  "So you always see the Sun as it was eight minutes ago. From the next star after it, the light needs more than four years.",
  "The last part of their gut has stiff and stretchy places, and they press it into shape. Wombats mark their ground with the cubes, and it probably helps that they don't roll away.",
  "Warm iron takes up more room, and there's a lot of it: about 1,080 feet (330 meters) from the ground to the tip. The side in the sun grows more than the other, so the top also leans away from it a little and draws a slow circle over the day.",
  "At the surface it beats about 30 times a minute. When the whale dives, it slows down to fewer than ten, and once only two were counted.",
  "There was teaching in Oxford by 1096. The Aztecs founded Tenochtitlan around 1325.",
  "The Great Pyramid was finished around 2560 BC. Cleopatra died in 30 BC, and people walked on the Moon in 1969. That's about 2,500 years one way and 2,000 the other.",
  "It's 52 times 51 times 50, and so on down: a number with 68 digits. So a well shuffled deck has most likely never lain in that order before.",
]);
const flat = text => String(text ?? "").toLowerCase().replace(/[’']/g, "").replace(/[?.!,]+/g, " ").replace(/\s+/g, " ").trim();
const LAUGH = "(?:(?:(?:ha)+h?|(?:he)+h?|lol|lmao|wow|whoa|cool|nice|good one|great|funny|thats (?:funny|good|great|cool|interesting|crazy|a good one|hilarious)|ok|okay|no way|really|interesting|and|now|please|athena|im bored) )*";
const MORE = new RegExp(`^${LAUGH}(?:(?:tell me|give me|got|do you have|lets hear|can i (?:get|have)|i want) )?(?:another|another one|one more|more|next|next one|a different one|a new one|something else|keep going|go on|again)(?: (?:joke|fact|one))?(?: (?:please|then|for me))?$`);
const REACTS = new RegExp(`^${LAUGH.replace(/\)\*$/, ")+")}$`);
const REAL = /ha|he|lol|lmao|wow|whoa|cool|nice|good|great|funny|interesting|crazy|hilarious|no way|really/;
const ASKS_WHY = /^(?:(?:wow|haha|lol|wait|ok|but|really|no way|huh|hm+|and|cool) )*(?:why(?: is that| though)?|how(?: come| so)?|how(?: is that possible| does that work| do you know(?: that)?)|is (?:that|it) (?:really |actually )?true|are you sure|where did you (?:learn|read|hear|get) (?:that|this)|(?:tell me|say|know) more(?: about (?:that|it|them))?|what do you mean|explain(?: that| it)?|seriously|says who|source)$/;
const ENTERTAIN = /^(?:(?:ok|please|just|athena|im bored|well|so) )*(?:entertain me|amuse me|cheer me up|surprise me|make me smile|tell me something)(?: (?:please|athena|then))?$/;
let whyTold = false, turn = 0, lastKind = "", onScreen = null;
// DOUBTED-1: "that's not true, is it?" about her own true fact. Her 4B gave it up at once: "I'm not sure about that exact claim."
const DOUBTS = /^(?:(?:wow|haha|lol|wait|ok|but|really|no way|huh|hm+|and|come on|nah|no|what|hang on|hold on|um|i think) )*(?:(?:thats|that is|that|this|it|its)(?: (?:is|really))?(?: (?:not|cant(?: be)?|cannot(?: be)?|doesnt sound|isnt|sounds)) (?:true|right|real|possible|correct|wrong|fake|made up)|thats (?:a lie|fake|wrong|bs|nonsense|made up|impossible|false|ridiculous)|i (?:dont|do not|cant) believe (?:you|that|it|this)|i doubt (?:that|it)|(?:youre|you are|are you|did you|you) (?:just )?(?:lying|kidding|joking|making (?:that|this|it) up|made (?:that|it) up|make (?:that|it) up|kidding me|serious)|who (?:told you|says)(?: that)?|prove it|for real|is (?:that|it|this) (?:for real|a (?:real )?fact|real|made up|right|correct|fake)|no (?:it|they|she|he) (?:isnt|arent|doesnt|dont|wasnt|didnt|cant))(?: (?:is it|right|now|though|at all|athena|or what|is that))*$/;
/** Her last answer as it stands in the chat. A question may be read more than once before it is answered, and each
 *  reading takes the next fact: in the real app "wow" about Oxford brought the why of Cleopatra. */
export const saidLast = text => { onScreen = String(text ?? ""); };
/** "joke", "fact" or "" : what the last lines were about, when this one goes on with it. */
function funBefore(earlier) {
  for (const line of [...earlier].reverse()) {
    if (parseJokeRequest(line)) return "joke"; if (parseFactRequest(line)) return "fact"; if (ENTERTAIN.test(flat(line))) return "both";
    const said = flat(line); if (!MORE.test(said) && !REACTS.test(`${said} `) && !ASKS_WHY.test(said) && !DOUBTS.test(said)) return "";
  }
  return lastKind && earlier.length >= 4 ? lastKind : "";
}
/** The next joke or fact, or why the last fact is so, or "". `earlier`: the lines before, oldest first. */
export function moreFun(text, earlier = [], random = Math.random) {
  const said = flat(text); if (!said || said.length > 80) return "";
  if (ENTERTAIN.test(said)) { whyTold = false; return `${nextFact(random)}\n\nAnother one, or a joke?`; }
  const kind = funBefore(earlier); if (!kind) return "";
  if (MORE.test(said)) {
    const joke = /\bjoke\b/.test(said) || !/\bfact\b/.test(said) && (kind === "joke" || kind === "both" && turn++ % 2 === 0); whyTold = joke; lastKind = kind; return joke ? nextJoke(random) : nextFact(random);
  }
  // A laugh about a joke is enough by itself.
  const fact = onScreen === null ? lastFact : FACTS.findIndex(one => onScreen.includes(one)), told = onScreen === null ? whyTold : WHY.some(one => onScreen.includes(one));
  const doubts = DOUBTS.test(said);
  if (kind === "joke" && fact < 0 || fact < 0 && !told || told && !doubts && !ASKS_WHY.test(said) || !doubts && !ASKS_WHY.test(said) && !(REACTS.test(`${said} `) && REAL.test(said.replace(/\bathena\b/g, "")))) return "";
  if (told) return "Yes, that one is checked. I keep a small stock of true ones ready, so I don't have to guess.";
  whyTold = true; return `${doubts ? "It sounds made up, but it's true. " : /^(?:is (?:that|it)|are you sure|really|seriously|no way)/.test(said) ? "It's true. " : ""}${WHY[fact]}`;
}
