// @ts-check
/**
 * OPENER-1: somebody wants to talk and has no subject, or names one. On the real 4B (2027-01-02) "I'm bored, talk to me" got five tasks ("stack plates in the sink until
 * they wobble"), "I like space" got "It's a big place to look at", "let's talk about dinosaurs" a made-up friendship between Triceratops. So she opens the talk herself:
 * something true, and one question that is easy to answer. What is said after it goes to her model, with a note that keeps the talk going.
 */
const plain = (/** @type {string} */ text) => String(text ?? "").toLowerCase().replace(/[‘’]/g, "'").replace(/'/g, "").replace(/[^\p{L}\p{N} ]+/gu, " ").replace(/\s+/g, " ").trim()
  .replace(/^(?:(?:hey|hi|hello|ok|okay|so|well|um|uh|athena|please|honestly|you know|hm+|good (?:morning|evening|afternoon)) )+/, "").replace(/(?: (?:please|athena|then|now|for a (?:bit|while|minute|moment)|a (?:bit|little)|with me|ok|okay|lol|haha))+$/, "");

// Questions anyone can answer at once, none of them about worries, money or faith.
const ASKS = ["What's the best thing you've eaten this week?", "If you had a whole day off tomorrow and nobody needed you, what would you do with it?", "What's a small thing that made you smile lately?",
  "Which song can you still sing from start to finish?", "What's something you're good at that hardly anybody knows about?", "If you could be anywhere in the world for one hour right now, where would it be?",
  "What did you want to be when you were ten?", "Which movie could you watch again tonight, even though you know how it ends?", "What's the best trip you ever took, near or far?",
  "Which smell takes you straight back to when you were a kid?", "If you could learn one thing overnight, what would you pick?", "What's the best present you ever gave somebody?",
  "Early bird or night owl, and were you always like that?", "What's something you own that you'd never give away?", "Who taught you the most useful thing you know?", "What's a food everybody loves and you just don't get?",
  "Which year of your life would you live again exactly as it was?", "What's the strangest job you've had, or heard of?", "If your house could talk, what would it say about you?", "What are you looking forward to?"];
/** What people like, the true thing she brings along, and her question. @type {[RegExp, string, string][]} */
const LIKES = [
  [/^(?:(?:outer )?space|astronomy|the (?:stars|planets|universe|night sky|moon)|stars|planets|stargazing)$/, "On Venus a day lasts longer than a year, and the sun comes up in the west.", "What gets you more, the planets, the stars, or the idea of going there?"],
  [/^(?:dinosaurs?|fossils|paleontology)$/, "T. rex lived closer to our time than to the time of the Stegosaurus. And the birds at the window are what's left of them.", "Which one was yours as a kid?"],
  [/^(?:cars?|classic cars|old cars|muscle cars|racing|formula (?:1|one)|f1|nascar)$/, "Around 1900, more cars in the United States ran on steam or electricity than on gas.", "What was your first one, or which one would you love to drive?"],
  [/^(?:motorcycles?|motorbikes?|riding motorcycles)$/, "A motorcycle turns by steering the wrong way for a moment: push the right grip and it leans right.", "Do you ride, or do you dream of it?"],
  [/^(?:trains?|model trains|railroads?)$/, "The time zones in America exist because of trains: until 1883 nearly every town had its own noon.", "Real ones, model ones, or both?"],
  [/^(?:planes|airplanes|aviation|flying)$/, "The first flight of the Wright brothers was shorter than the wings of a jumbo jet are wide.", "Do you like to fly, or to watch them?"],
  [/^(?:cooking|to cook|food|cooking and baking)$/, "Onions make you cry as a defense, and a cold, sharp knife takes most of it away.", "What's the one dish people ask you for?"],
  [/^(?:baking|to bake|bread|baking bread)$/, "A cup of flour can hold a third more or less, depending on how you fill it. That's why bakers weigh it.", "What's your best one, and who gets the first piece?"],
  [/^(?:garden(?:ing|s)?|plants|flowers|growing (?:things|vegetables|my own food)|my garden)$/, "Sunflowers turn with the sun only while they're young. Grown up, they face east and wait for the bees.", "What's growing at your place, or what would you love to grow?"],
  [/^(?:to read|reading|books|a good book|novels|mystery novels|mysteries|fantasy(?: books)?)$/, "Agatha Christie once disappeared for eleven days, and half of England was looking for her.", "What was the last book you didn't want to end?"],
  [/^(?:history|ancient history|american history|world history|the middle ages|ancient (?:rome|egypt|greece)|rome|egypt)$/, "Cleopatra lived closer in time to the Moon landing than to the building of the Great Pyramid.", "If you could stand in one moment of the past for an hour, which one?"],
  [/^(?:music|listening to music|songs)$/, "When people sing together in a choir, their heartbeats begin to speed up and slow down together.", "What's the last song you turned up loud?"],
  [/^(?:movies|films|cinema|watching movies|old movies|tv|tv shows|shows)$/, "The roar of the T. rex in Jurassic Park is partly a baby elephant.", "Which one could you quote from start to end?"],
  [/^(?:animals|wildlife|nature|the outdoors|being outside|being outdoors)$/, "Sea otters sometimes hold hands while they sleep, so that they don't drift apart.", "Which animal would you like to meet up close, if it promised to be nice?"],
  [/^(?:dogs?|my dog|puppies)$/, "A dog's nose print is as much its own as your fingerprint.", "Do you have one, and what's the silliest thing it does?"],
  [/^(?:cats?|my cat|kittens)$/, "Grown cats hardly ever meow at each other. They do it for us.", "Do you have one, and who's the boss at your place?"],
  [/^(?:birds|bird ?watching|birding)$/, "A hummingbird weighs about as much as a penny and can fly across the Gulf of Mexico without a stop.", "Which one do you always stop and look at?"],
  [/^(?:fishing|to fish|going fishing)$/, "Fish feel your steps on the bank through the water. Quiet feet can matter more than a new lure.", "What's the best one you ever caught, or the one that got away?"],
  [/^(?:hiking|to hike|camping|the mountains|mountains|backpacking|walking|going for walks)$/, "People come up with more ideas while they walk than while they sit, a Stanford study found, and it lasts a while after.", "Where's the place you'd take somebody who's never been out there?"],
  [/^(?:the (?:ocean|sea|beach)|ocean|the beach|swimming|surfing|diving|scuba diving|sailing)$/, "An octopus has three hearts, and the main one stops while it swims. That's why it would rather crawl.", "Are you one for in the water, on it, or beside it with a book?"],
  [/^(?:travel(?:ing|ling)?|to travel|road trips|seeing new places)$/, "You can stand in four states at once, at the one spot where Utah, Colorado, Arizona and New Mexico meet.", "What's the next place on your list?"],
  [/^(?:football|the nfl|nfl|college football|watching football)$/, "In a three-hour football game the ball is in play for only about 11 minutes.", "Who's your team, and how are they treating you this year?"],
  [/^(?:baseball|the mlb|mlb|watching baseball)$/, "A baseball has 108 stitches, all sewn by hand. And in the big leagues it lasts only a few pitches.", "Who's your team, and who was your first favorite player?"],
  [/^(?:basketball|the nba|nba|hoops)$/, "The first baskets really were peach baskets with a bottom, and somebody had to climb up for the ball.", "Do you play, or do you watch, and who's your team?"],
  [/^(?:soccer|hockey|tennis|golf|sports|watching sports|boxing|wrestling|running|working out|the gym|lifting(?: weights)?|yoga|biking|cycling)$/, "", "What got you into it?"],
  [/^(?:art|painting|to paint|drawing|to draw|sketching|museums)$/, "When the Mona Lisa was stolen in 1911, people lined up to look at the empty wall.", "Do you make some yourself, or do you look at it?"],
  [/^(?:photography|taking (?:pictures|photos)|photos)$/, "For the first photo with a person in it, in Paris around 1838, a man stood still long enough only because his boots were being shined.", "What do you like to have in front of the lens?"],
  [/^(?:(?:video ?)?games|gaming|playing (?:video )?games|board games|minecraft|chess)$/, "There are more possible games of chess than atoms in the universe that we can see.", "What are you playing right now?"],
  [/^(?:science|physics|chemistry|biology|math|technology|tech|computers|robots)$/, "A teaspoon of good soil can hold more living things than there are people on Earth.", "What did you last read that made you say: no way?"],
  [/^(?:woodworking|building things|working with (?:my hands|wood)|diy|fixing things|legos?|crafts|crafting|knitting|crochet(?:ing)?|sewing|quilting)$/, "", "What are you making at the moment, or what's the piece you're proudest of?"],
  [/^(?:coffee|tea|wine|beer|chocolate|pizza|tacos|ice cream|cheese)$/, "", "How do you like it best, and who makes the best one around you?"],
];
const LIKE = /^(?:(?:i (?:really |just |also |kind of |absolutely |actually )*(?:like|love|enjoy|adore)|im (?:really |very |a bit |so |pretty )*(?:into|interested in|a (?:big |huge )?fan of|crazy about|obsessed with)|(?:lets|can we|could we|i (?:want|wanna|would like|d like|feel like)(?: to)?|id like to|how about we) (?:just )?(?:talk|chat|talking)(?: some)? about|(?:do you )?know (?:anything|something) about) )(.{2,32})$|^im (?:a|an) (?:(?:big|huge|real|total) )?(.{2,20}) (?:fan|lover|person|guy|girl|nerd|nut|buff)$/;
const NO_SUBJECT = /^(?:what (?:should|shall|can|could|do|would) (?:we|you) (?:want to |like to |wanna )?(?:talk|chat) about|what do you (?:want to|wanna|like to) (?:talk|chat) about|(?:lets|could we|i feel like|how about we) (?:just )?(?:talk|talking|chat|chatting|have a (?:chat|conversation|talk))(?: about (?:something|anything|whatever))?|(?:just )?(?:talk|chat) (?:to|with) me(?: about (?:something|anything|whatever))?|im (?:so )?bored (?:so )?(?:talk to me|lets talk)|ask me (?:something|anything|a question|questions|stuff)|keep me company|(?:i|we) (?:dont have|have) (?:anything|nothing) to talk about|(?:you )?(?:pick|choose) (?:a|the) (?:topic|subject)|(?:give me|got) (?:a|any) (?:topic|topics|subject)s?(?: to talk about)?|start a conversation|say something)$/;
const ON_THE_WAY = /^(?:im (?:just )?(?:driving|on the road|in the car|stuck in traffic|cooking|folding laundry|doing (?:the )?(?:dishes|laundry)|walking|waiting|in the waiting room|at the doctors|on (?:the|a) (?:bus|train))(?: .{2,20})? )(?:so )?(?:talk to me|keep me company|lets talk|tell me something|entertain me)$/;

// These have something on their mind already.
const HAS_ONE = /^(?:(?:can|could) (?:we|i) (?:just )?talk(?: to you)?(?: about something)?|i (?:just )?(?:want|wanna|need|would like|have)(?: to)? (?:just )?talk(?: to (?:you|someone|somebody))?(?: about something)?|(?:can|could|may) i (?:tell|ask) you something|i (?:have|need|want|got) to (?:tell|ask) you something|(?:do )?you have (?:a )?(?:minute|moment|second))$/;
const NEWS = /^(?:guess (?:what|who)(?: (?:happened|i (?:saw|met|did|got|found)))?(?: today)?|(?:you|u) (?:wont|will not|would not|wouldnt|will never|ll never|youll never) (?:believe|guess) (?:what|who|this).{0,30}|youll never (?:believe|guess) (?:what|who|this).{0,30}|i (?:have|got|ve got) (?:some |big |good |great |exciting )*news|(?:big|good|great) news)$/;
const HEAVY = /\b(?:died|dead|death|dying|passed away|funeral|cancer|hospital|divorc\w*|cheat\w*|broke up|break ?up|breakup|lonely|alone|sad|cry\w*|cried|depress\w*|anxi\w*|scared|afraid|panic|worthless|hopeless|hate (?:myself|my life)|kill|suicid\w*|fired|laid off|hurt\w*|miss (?:him|her|them)|hits? me|pain)\b/;

/** What was asked already, so that it isn't asked twice; the same line read twice gets the same answer. */
const asked = new Set(); let lately = { key: "", answer: "" };
/**
 * She opens the talk, or "".
 * @param {string} text @param {string[]} [before] the owner's lines before, oldest first @param {() => number} [random]
 */
export function openTalk(text, before = [], random = Math.random) {
  const line = plain(text); if (!line || line.length > 90) return "";
  if (HAS_ONE.test(line)) return "Of course. I'm listening. What's on your mind?";
  if (NEWS.test(line)) return "Tell me, I'm curious.";
  // After something sad nobody wants to hear about sunflowers or a day off.
  if (before.slice(-8).some(said => HEAVY.test(plain(said)))) return "";
  const going = ON_THE_WAY.test(line);
  if (going || NO_SUBJECT.test(line)) {
    const key = `${before.length} ${line}`; if (lately.key === key) return lately.answer;
    if (asked.size >= ASKS.length) asked.clear();
    const left = ASKS.filter(ask => !asked.has(ask)), ask = left[Math.floor(random() * left.length)] ?? left[0]; asked.add(ask);
    lately = { key, answer: `${going ? "Gladly, I'll keep you company." : /^ask me/.test(line) ? "Alright." : "Gladly. Let's start easy."} ${ask}` }; return lately.answer;
  }
  const found = LIKE.exec(line), about = found?.[1] ?? found?.[2] ?? "", wants = /\babout\b/.test(line); if (!about) return "";
  // "I like tea" in the middle of a talk answers something, it opens nothing.
  if (!wants && before.length) return "";
  const like = LIKES.find(([what]) => what.test(about.replace(/^(?:some|a|all|all kinds of) /, ""))); return like ? `${wants ? "Gladly." : "I can see why."} ${like[1]}${like[1] && " "}${like[2]}` : "";
}

const OPENED = [...ASKS, ...LIKES.map(([, , ask]) => ask)];
const GOES_ON = "They answer what you asked them, just to talk. Say one warm or funny thing of your own about exactly what they said, then ask one easy question that goes deeper into it. Two or three short sentences, no list, no facts you aren't sure of, and assume nothing they didn't say (not that somebody has died, either).";
const LIKES_IT = "They tell you something they like, to talk about it. Show that you're curious: one warm sentence about it, then one easy question about their own time with it. Two or three short sentences, no list, no facts you aren't sure of, and assume nothing they didn't say (not that somebody has died, either).";
const IT_IS_NEWS = "This is the news they wanted to tell you. React first to exactly what happened, glad, surprised or sorry, as it fits. Then one question about it that makes sense: mind what has happened already and what is still to come. Two short sentences, and assume nothing they didn't say.";
/** One line for her model, while such a talk goes on. @template {{ role: string, content: any }} M @param {M[]} messages @param {string} text @returns {M[]} */
export function withOpenNote(messages, text) {
  const last = messages.at(-1), hers = messages.slice(0, -1).filter(({ role }) => role === "assistant").slice(-3); if (last?.role !== "user" || typeof last.content !== "string" || /\?|\n/.test(text) || text.length > 200 || HEAVY.test(plain(text))) return messages;
  const note = hers.some(({ content }) => OPENED.some(ask => String(content).includes(ask))) ? GOES_ON : hers.length && /^(?:Tell me, I'm curious\.|Of course\. I'm listening\.)/.test(String(hers.at(-1)?.content)) ? IT_IS_NEWS : LIKE.test(plain(text)) ? LIKES_IT : "";
  return note ? [...messages.slice(0, -1), { ...last, content: `${last.content}\n\n(${note})` }] : messages;
}
