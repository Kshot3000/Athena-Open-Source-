// RELIABLE-1: a small local model tells jokes that have no point to them, gets
// fun facts wrong, and guesses at how this app treats the owner's words. These
// are kept ready instead. Every fact here must be true.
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
    "Your chats stay on this device and go when Athena closes, unless Keep conversations is on in Settings. What you ask me to remember, your reminders and your lists stay until you delete them. The Memory and Privacy pages show what is kept."],
  [/^(?:are you|do you) (?:always )?(?:listening|listen|recording|record)(?: to)?(?: (?:me|us|this|this conversation|our conversations?|everything|everything i say))?(?: (?:all the time|always|right now|now|24\/7))?$|^can you (?:always )?hear me(?: all the time)?$/i,
    "I hear you only while listening is switched on, and the screen shows it when it is. What you say is turned into words on this device."],
  [/^(?:where am i|what(?:'s| is) my (?:current )?(?:location|address)|(?:do you )?know where i (?:am|live)|which (?:city|town|country) am i in)(?: (?:right now|now|at the moment))?$/i,
    "I don't know where you are, because I never look at your location. Tell me your town, and I can show it on the globe or give you its weather."],
  [/^(?:(?:go|turn|switch to|use|turn on|enable) (?:to )?(?:dark|light|night|day)(?: (?:mode|theme))?|(?:dark|light) (?:mode|theme)(?: (?:on|off|please))?|make (?:the (?:screen|app|background)|it|everything) (?:dark|light|darker|lighter|white|black|brighter)|(?:change|set|pick|choose|switch) (?:the |your |my |a )?(?:(?:app|chat) )?(?:background|wallpaper|theme|colou?rs?|colou?r scheme|skin|look))$/i,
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
  lastFact = lastFact < 0 ? Math.floor(random() * FACTS.length) : (lastFact + 1) % FACTS.length;
  return FACTS[lastFact];
}
