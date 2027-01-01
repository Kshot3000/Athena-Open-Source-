/**
 * FIRST-WORDS-1: the first line of a talk on the phone. Most talks begin with telling, not with asking, and the
 * small model often took the wrong end of it: "my grandma wants to give me her house" got "Congratulations! When do
 * you get the keys?", "my neighbor plays loud music every night" got "Did you try turning it down?" (2B, 2027-01-01).
 * So one or two right sentences stand here, with the question that the talk goes on with. Only for the small model:
 * the PC's reads such a line well. Nobody's own loss, and nothing about a body in danger, gets a line from here.
 */
import { longAgo } from "./long-ago.mjs";
const plain = text => String(text ?? "").toLowerCase().replace(/[’‘']/g, "").replace(/[!.]+$/, "").replace(/\s+/g, " ").trim();
const HE = ["he", "him", "his"], SHE = ["she", "her", "her"], THEY = ["they", "them", "their"];
const GIRLS = /\b(?:wife|girlfriend|daughter|granddaughter|mom|mum|mother|sister|niece|grandma|grandmother|nana|aunt|mother in law)$/, BOYS = /\b(?:husband|boyfriend|son|grandson|dad|father|brother|nephew|grandpa|grandfather|uncle|father in law)$/;
const KID = "(?:\\w+ )?(?:son|daughter|kid|child|teenager|teen|toddler|grandson|granddaughter|\\d+ (?:year|yr) old)", FRIEND = "(?:\\w+ )?(?:friend|cousin|sister|brother|coworker|niece|nephew)", LOVE = "(?:husband|wife|boyfriend|girlfriend|partner)", OLD = "(?:mom|mum|dad|mother|father|grandma|grandmother|grandpa|grandfather|nana|aunt|uncle|parents|grandparents)";
const TAIL = "(?: (?:again|now|lately|today|yesterday|tomorrow|tonight|already|this (?:week|month|morning|year|weekend)|next (?:week|month|year)|all the time|right now|so much|too|lol|ugh|every (?:day|night)))*$";
const tells = source => new RegExp(`^(?:(?:so|well|hey|ok|oh|ugh|athena|today) )*(?:${source})${TAIL}`);

// [what was told, what she says: m = the match, s o h = he him his, n = the word for the person]
const TABLE = [
  // --- Home and family ---
  [tells(`my (${OLD}) (?:wants? to|is going to|offered to) (?:give|gift|leave|sign over) (?:me|us) (?:\\w+ )(?:house|home|condo)(?: to (?:me|us))?`), ({ s, v }) => `Oh, that's generous. Before anybody signs something, there are a few traps in it. ${v ? "Does" : "Do"} ${s} still live there?`],
  [tells(`my (${OLD}) keeps? falling(?: down)?`), ({ s, o }) => `That's worrying, and there's nearly always something you can do about it. Did ${s} hurt ${o === "him" ? "himself" : o === "her" ? "herself" : "themselves"}, or hit ${o === "him" ? "his" : o === "her" ? "her" : "their"} head?`],
  [tells(`my (${OLD}) keeps? giving me (?:\\w+ )?advice(?: i (?:didnt|never|dont) (?:ask for|want))?`), ({ s }) => `Oh, that kind of love. Is it about one thing, or does ${s === "they" ? "everything you do" : "everything"} get a comment?`],
  [tells(`my (${OLD}) keeps? giving my (?:kids?|son|daughter) (?:candy|sugar|sweets|soda|junk food)`), ({ s }) => `The sweetest way to ignore you. Have you told ${s === "she" ? "her" : s === "he" ? "him" : "them"} that it bothers you, or are you biting your tongue?`],
  [tells("my mother in law is (?:coming|staying|visiting)(?: (?:for|over|with us).{0,25})?"), () => "Okay, deep breath. How do the two of you get along, honestly?"],
  [tells(`my (${OLD}) (?:is|are) \\d+ and (?:still drives|wont stop driving|still driving)`), ({ s }) => `That's a hard one, because it's about more than a car. Has something happened, or do you have a bad feeling when ${s} drive${s === "they" ? "" : "s"}?`],
  [tells(`my (${KID}) wont (?:go to (?:bed|sleep)|stay in bed|sleep)`), () => "And you're the one who's tired. What happens when you turn off the light: crying, coming out again, or ten more questions?"],
  [tells(`my (${KID}) is (?:scared|afraid|terrified) of the dark`), () => "Poor little one. Since when, and did something start it?"],
  [tells(`my (${KID}) is (?:scared|afraid|terrified) of the (?:dentist|doctor)`), () => "Poor thing, and poor you. Is there an appointment coming up?"],
  [tells(`my (${KID}) (?:is being|is getting|gets|keeps getting) (?:bullied|picked on)(?: at school)?`), ({ s, h }) => `That hurts to hear. What did ${s} say happened, in ${h} own words?`],
  [tells(`my (${KID}) (?:hits|bites|pushes|kicks) (?:other kids|other children|kids|his sister|his brother|her sister|her brother|everyone)`), ({ all }) => `Exhausting${/toddler|\b[1-4] (?:year|yr)/.test(all) ? ", and very common at that age" : ", and good that you don't look away"}. When does it happen: when a toy is taken, or when it gets too loud?`],
  [tells(`my (${KID}) (?:got|was|has been) (?:suspended|kicked out|expelled)(?: from school)?`), ({ s, v }) => `Oh no. That's a bad phone call to get. What ${v ? "does" : "do"} ${s} say happened?`],
  [tells(`my (${KID}) (?:got a bad grade|got an f|failed a test|is failing|is failing \\w+)(?: and (?:lied about it|didnt tell me|hid it))?`), ({ s, v, all }) => /lied|hid|didnt tell/.test(all) ? `The grade is the small part, isn't it? How did you find out?` : `That stings, and it can be turned around. ${v ? "Does" : "Do"} ${s} not get it, or not do it?`],
  [tells(`my (${KID}) wants? to (?:quit|stop|give up) (?:the )?(piano|violin|guitar|soccer|football|baseball|swimming|ballet|dance|karate|band)(?: lessons)?`), ({ s, m }) => `Ah, the day comes in nearly every family. Is it the ${m[2]}, the teacher, or that friends are outside when ${s} ha${s === "they" ? "ve" : "s"} to practice?`],
  [tells(`my (${KID}) wants? (?:to get )?a (tattoo|phone|piercing|dog|motorcycle)`), ({ m, s, h, v }) => m[2] === "phone" ? `And everybody else has one already, right? How old ${v ? "is" : "are"} ${s}?` : `And how do you feel about it, before we get to ${h} arguments? How old ${v ? "is" : "are"} ${s}?`],
  [tells(`my (${KID}) (?:has|got) a (?:boyfriend|girlfriend)`), () => "So it begins. Do you like the other one, or is it more that it's all going so fast?"],
  [tells(`my (${KID}) wants to (?:quit|drop out of|leave) (?:college|school|university)`), ({ s }) => `That knocks the wind out of you for a moment. Did ${s} say why, or only that ${s} ${s === "they" ? "want" : "wants"} out?`],
  [tells(`my (${KID}) is (?:going (?:off )?to college|moving out|leaving for college).{0,20}`), ({ s, v }) => `Proud and sad in the same breath, I'd guess. When ${v ? "does" : "do"} ${s} leave?`],
  [tells(`my (${KID}) wont (?:get off|put down|stop playing (?:with|on)) (?:his|her|their|the) (?:phone|tablet|ipad|computer|xbox|games?)`), ({ h }) => `You and nearly every parent right now. What have you tried, and what's on ${h} screen most of the time?`],
  [tells(`my (${KID}) (?:wants to|is going to|is thinking about|decided to) (?:join(?:ing)?|enlist(?:ing)?(?: in)?|go(?:ing)? into) the (?:army|navy|marines|air force|military|coast guard|national guard)`), ({ s, v }) => `Proud and scared at the same time, I'd guess. How old ${v ? "is" : "are"} ${s}, and what ${v ? "does" : "do"} ${s} hope to find there?`],
  [tells(`my (${LOVE}) wants (?:to have )?(?:a (?:second|third|fourth)|another) (?:kid|baby|child)(?: (?:but|and) i (?:dont|do not|am not sure|im not sure))?`), ({ all }) => / i (?:dont|do not|am|im)/.test(all) ? "That's one of the big ones, because there's no half a child. Have you two talked about it, or does it end in a fight each time?" : "That's a big wish. And you, honestly?"],
  [tells("we (?:just |finally )*(?:bought|closed on|got the keys to) (?:our|a) (?:first |new )*(?:house|home|place|condo)"), () => "Congratulations, that's huge! Do you have the keys already, and is it in good shape or does it need love?"],
  [tells("(?:we|i) (?:might|may|have to|are going to|need to) (?:be )?mov(?:e|ing) to (?:another|a different|a new) (?:state|city|town|country)(?: for (?:work|a job|my job|his job|her job))?"), () => "That's a lot of life in boxes. How does everybody at home feel about it?"],
  // --- Love ---
  [tells(`my (${LOVE}) forgot (?:our anniversary|my birthday)`), ({ s }) => `Ouch. Did ${s} notice by now, or are you still waiting to see when it clicks?`],
  [tells(`my (${LOVE}) (?:lost (?:his|her|their) job|got (?:laid off|fired))`), ({ s, v }) => `That hits both of you. How ${v ? "is" : "are"} ${s} taking it, and how are you?`],
  [tells(`my (${LOVE}) says i (?:dont|never) listen`), ({ s }) => `Good that you're bringing it up, that's already listening. What was it about, the last time ${s} said it?`],
  [tells(`my (${LOVE}) and i (?:never|cant|dont|always) (?:agree|fight|argue|see eye to eye) (?:on|about|over) (money|the kids|everything|chores)`), ({ m }) => `That one wears a couple down, because it comes back every week. What was the last one about ${m[2]}, exactly?`],
  [tells("i (?:think|feel like) my (boyfriend|girlfriend|husband|wife|partner) is (?:cheating|having an affair|seeing (?:someone|somebody))(?: on me)?"), () => "Oh no. Did you see something, or is it a feeling?"],
  [tells(`i said something (?:mean|stupid|awful|terrible|hurtful) to my (${LOVE}|${OLD}|${FRIEND}|son|daughter)`), ({ s }) => `It happens, and it can be mended. Did ${s} say something back, or go quiet?`],
  [tells("i want to propose(?: to my (?:girlfriend|boyfriend|partner))?"), () => "Oh, how lovely! Do you have an idea already, or only the butterflies?"],
  [tells("i have a (?:blind |first )?date"), () => "Ooh. Nervous, or looking forward to it? And where are you two going?"],
  [tells("(?:im|were|we are|i am) getting married(?: in .{3,20})?"), () => "Congratulations! How far along are you: still dreaming, or already arguing about the guest list?"],
  [tells("i(?:m| am) pregnant"), () => "Oh! That's big news. How do you feel about it?"],
  [tells("my wife is pregnant|(?:were|we are) (?:pregnant|having a baby)"), () => "Oh, how wonderful! How far along, and how is everybody feeling?"],
  // --- Friends and people around ---
  [tells(`my (${FRIEND}) (?:didnt|did not|never|hasnt) invited? me to (?:his|her|their) (?:\\w+ )?(wedding|party|birthday|shower)`), ({ s }) => `Ouch, above all if you thought you were close. Did you hear it from ${s === "they" ? "them" : s === "she" ? "her" : "him"}, or from somebody else?`],
  [tells(`my (${FRIEND}) (?:keeps|is always) (?:cancell?ing|canceling|bailing|flaking)(?: on me)?`), ({ s, v }) => `That gets old fast. ${v ? "Does" : "Do"} ${s} come up with a new day, or just cancel?`],
  [tells(`my (${FRIEND}) (?:hasnt (?:texted|called|answered|written)(?: me)?(?: back)?|stopped (?:talking|texting|writing)(?: to)? ?(?:me)?|isnt talking to me)(?: in .{3,15}| for .{3,15})?`), () => "Not knowing why is the worst part. Was there anything between you before it went quiet?"],
  [tells(`my (${FRIEND}) (?:owes me|borrowed) (?:\\$?\\d[\\d,]*(?: dollars| bucks)?|money)(?: and (?:wont|never|hasnt) (?:pay|paid) (?:me )?back)?`), ({ s }) => `Money between people you like, always awkward. Have you asked ${s === "she" ? "her" : s === "he" ? "him" : "them"} for it yet, in plain words?`],
  [tells(`i lent (?:my (${FRIEND}) my (?:credit card|car)|my (?:credit card|car) to my (?:${FRIEND}))(?: and .{5,40})?`), ({ all }) => /car\b(?! card)/.test(all) && !/credit/.test(all) ? "That was kind of you. What happened?" : "Hm. That was kind, and a little risky. Do you have it back?"],
  [tells(`my (${FRIEND}) (?:is )?(?:copied|copying|stole|stealing|copies|steals) my .{3,30}`), () => "That makes your stomach turn, and from somebody close even more. Did you say anything yet?"],
  [tells(`my (${FRIEND}) is getting (?:divorced|a divorce)`), ({ s, v }) => `Oh, that's sad. ${v ? "Was" : "Were"} ${s} the one who wanted it, or the one it happened to?`],
  [tells(`my (${FRIEND}) is getting married and i cant afford (?:the trip|the flight|it|to go)`), () => "That's a knot in the stomach: happy for them, and doing sums at night. Do they know yet?"],
  [tells("i havent (?:talked|spoken) to my (\\w+) in (?:\\d+|\\w+|a few|several) (?:years|months)"), ({ s }) => `That's a long silence. Was there a fight, or did it just drift? And do you miss ${s === "she" ? "her" : s === "he" ? "him" : "them"}?`],
  [tells("i met (?:someone|somebody|a (?:guy|girl|man|woman)) online"), () => "Exciting! Have you seen each other on video yet, or only written so far?"],
  [tells("my (?:\\w+ )?neighbou?rs? (?:plays?|keeps? playing|is playing|are playing|is so loud|are so loud|is always loud)(?: (?:loud )?music(?: (?:so )?loud)?)?(?: all night| every night| at night| late)*"), () => "That would drive me up the wall. Do they know how loud it is on your side?"],
  [tells("my neighbou?rs? dogs? (?:barks?|keeps? barking|wont stop barking)(?: all (?:night|day)| at night| nonstop)*"), () => "Oh no, the worst alarm clock there is. Have you talked to them, or is it still at the gritting-your-teeth stage?"],
  [tells("my roommate (?:never|doesnt|wont) (?:do|does|wash|clean|take)s? .{3,30}"), () => "The classic. Have you said something, or are you silently stacking plates?"],
  [tells("my (?:coworker|roommate|boss) (?:really )?(?:smells|stinks)(?: bad| really bad| awful)?"), () => "Oh dear. Nobody wants to be the one to say it. Do you know each other well?"],
  // --- Work and money ---
  [tells("my (?:boss|manager|supervisor) (?:texts|calls|emails|messages) me (?:at (?:\\d{1,2} ?(?:pm|at night)?|night)|late(?: at night)?|on (?:weekends|sundays|my day off)|after (?:work|hours)).{0,12}"), () => "That's your evening, not the office. Do you answer when it comes?"],
  [tells("i have to (?:fire|lay off|let go(?: of)?) (?:someone|somebody|an? \\w+|one of my \\w+)"), () => "That's one of the hardest things a boss has to do, and it speaks for you that it weighs on you. Have you done it before?"],
  [tells("i (?:think|feel like) (?:im|i am) (?:being |getting )?underpaid"), () => "You may well be right, it happens a lot. What makes you think so: a colleague, a job ad, or just the feeling?"],
  [tells("i think i want to quit my job|i want to quit my job|i hate my job"), () => "Is it one bad week, or has it been growing for a while? What was the moment you thought: that's it?"],
  [tells("i got a (?:bad|terrible|awful) (?:review|evaluation)(?: at work)?"), () => "Ouch. That sits in the stomach all day. Which sentence hurt most, and is there something true in it?"],
  [tells("im \\d+ and got laid off|i (?:got|was|just got) (?:laid off|fired)|i lost my job"), () => "I'm so sorry. That pulls the floor away, no matter how good you are. Did it come out of the blue?"],
  [tells("i (?:got|just got) (?:a )?promot(?:ed|ion)(?: and .{5,50})?"), ({ all }) => / and /.test(all) ? "Look at you, well done! And then the strange part: yesterday you complained together, today you write the schedule. Has it been awkward yet?" : "Congratulations! You earned that. What changes for you now?"],
  [tells("i (?:think )?my (?:coworker|colleague|boss) is (?:stealing|taking credit for) my (?:ideas|work)|i think my (?:coworker|colleague|boss) is (?:stealing|taking credit for) my (?:ideas|work)"), () => "That makes anybody boil. What happened last time, and did somebody else notice?"],
  [tells("i have to (?:give|make) a (?:speech|presentation|toast)(?: at .{3,15}| on .{3,12})?|i hate public speaking|i have to present(?: (?:at|on) .{3,15})?"), () => "Nearly everybody's knees shake there, also those who look calm. When is it, and who's in the room?"],
  [tells("i have a job interview"), () => "Good luck! What's the job, and which question are you most afraid of?"],
  [tells("i (?:have|got) two job offers.{0,45}|i cant decide between two jobs"), () => "A nice problem, and still a real one. What does each one have that the other doesn't?"],
  [tells("i want to save money(?: but .{5,40})?"), () => "Then let's make it easy instead of brave. Where does it slip away: food, shopping, or things that renew by themselves?"],
  [tells("i said yes to (?:too many things|everything|too much)"), () => "And now the week is full and you're empty. What's on the list, and which one made you sigh just now?"],
  // --- Oneself ---
  [tells("i gained (?:\\d+|some|a lot of|so much) ?(?:pounds|lbs|weight)? since i (?:quit|stopped) (?:smoking|vaping)"), () => "First of all: you quit. That's huge, and worth far more than the scale says. How long has it been?"],
  [tells("i (?:keep|always|cant stop) interrupt(?:ing)?(?: people| everyone| everybody| her| him)?"), () => "Good for you for noticing, most don't. Is it when you're excited, or when you're afraid to forget what you wanted to say?"],
  [tells("i cant stop (?:checking|looking at|scrolling on|using) my phone"), () => "It's built to do that to you, so it's not just weak will. When is it worst: in bed, at work, or whenever it's quiet?"],
  [tells("i want to (?:start running|start jogging|run a 5k|get in shape|start working out)"), () => "Good idea! Starting slowly is the whole trick. Have you done anything like it lately, or is it from zero?"],
  [tells("i want to (?:go|become|turn) (vegan|vegetarian)"), ({ m }) => `Nice. Is it for the animals, your health, or are you just curious? And what do you eat most days now?`],
  [tells("i (?:want|would like) to (?:learn|play|learn to play) (?:the )?(guitar|piano|ukulele|violin|drums)"), ({ m }) => `Lovely! Is there a song in your head already, and do you have ${m[1] === "drums" ? "drums" : m[1] === "ukulele" ? "a ukulele" : "a " + m[1]} at home?`],
  [tells("(?:ive been|i have been|im|i am|i feel) (?:feeling |so |always |just )*(?:tired|exhausted)(?: (?:all|most of) the time| every day| constantly)"), () => "That wears you down. Since when, and how do you sleep?"],
  [tells("i (?:cant|cannot) stop (?:buying|ordering|shopping)(?: (?:stuff|things|clothes|shoes))?(?: online)?"), () => "Those shops are built for exactly that, so it isn't just you. When does it happen mostly: at night, when you're bored, or after a bad day?"],
  [tells(`my (${FRIEND}) (?:is|are) moving (?:away|(?:to|out of) .{3,20})`), ({ s }) => `Oh, that one hurts. How often do you two see each other now, and when does ${s} leave?`.replace("does they", "do they")],
  [tells(`my (${FRIEND}) wants (?:me )?to (?:start|open) a (?:business|company|shop|store|restaurant) (?:with me|together)`), () => "Flattering, and a big thing too. What's the idea, and what does your stomach say?"],
  [tells("i want to write a (book|novel)"), () => "I like that. Is there already a story that follows you around, or is it the wish so far?"],
  [tells("i want to start a garden"), () => "Lovely! Do you have a yard, a balcony or a windowsill, and how much sun does it get?"],
  [tells("i want to lose (?:weight|\\d+ pounds|some weight)"), () => "Okay, without torture. What would you change first if you're honest: what's on the plate, the snacks at night, or moving more?"],
  [tells("im turning \\d0(?: .{3,12})?"), () => "A round one! Does it feel more like a party, or more like a little panic?"],
  [tells("im \\d\\d and i dont know what to do with my life"), () => "Most people at your age don't, they only hide it better. What did you enjoy lately so much that you forgot the time?"],
  [tells("im moving to a new city(?: alone)?"), () => "Brave, and exciting. Where to, and when do you go?"],
  [tells("i just retired"), () => "Congratulations! Is it freedom so far, or does Monday morning feel strange?"],
  [tells("i (?:keep having|have|had) (?:the same |a )(?:nightmare|bad dream)"), () => "Those cling to you the whole next day. Is it always the same scene? You can tell me."],
  [tells("im (?:thinking (?:of|about)|gonna|going to) (?:dye|dyeing|dying|color|coloring|bleach|bleaching)(?:ing)? my hair(?: at home)?"), () => "Fun! Which color do you have now, and where do you want to go?"],
  [tells("my house is (?:always )?(?:a|such a) mess"), () => "Welcome to the club, it's a big one. Who lives there with you, and which room bothers you most?"],
  [tells("(?:were|we are|im|i am) (?:getting|thinking (?:of|about) getting) a (puppy|dog|cat|kitten)"), ({ m }) => `Oh, how sweet! Have you had a ${/dog|pupp/.test(m[1]) ? "dog" : "cat"} before, or is it the first one?`],
  [tells("we want to get a (dog|cat|puppy|kitten) but .{5,40}"), () => "Good that you think about that first, many don't. How long would it be alone on a normal day?"],
  [tells("i (?:won|found) \\$?\\d+(?: dollars| bucks)? (?:on|in) (?:a |the |my )?.{4,20}"), () => "Ha, lucky you! Treat, savings, or a bit of both?"],
];

/** The right first sentence to something that was only told, or null. `earlier`: the owner's lines before. */
export function firstWords(text, earlier = []) {
  const said = plain(text); if (!said || said.length > 110 || /\?\s*$/.test(String(text)) || /^(?:what|how|should|can|could|is|are|do|does|did|why|when|where|who|which|write|tell|give|help|plan|make)\b/.test(said)) return null;
  // "Can you save any of it", about the rice of last night.
  if (longAgo(text)) return null;
  // In the middle of a talk it would sound as if she hadn't listened.
  if (earlier.slice(-2).some(line => plain(line) === said)) return null;
  for (const [fits, answer] of TABLE) {
    const m = fits.exec(said); if (!m) continue;
    const who = (m[1] ?? "").replace(/^(?:best|old|good|little|older|younger|big|oldest|youngest) /, ""), at = said.slice(m.index + m[0].length), [s, o, h] = GIRLS.test(who) ? SHE : BOYS.test(who) ? HE : /\b(?:he|his|him)\b/.test(said) ? HE : /\b(?:she|her)\b/.test(said) ? SHE : THEY;
    return answer({ m, s, o, h, v: s !== "they", all: said, at });
  }
  return null;
}

/**
 * SECOND-WORDS-1: the owner answered the question of firstWords ("she is 84"), and the small model lost the thread
 * ("That's a lovely age"). Where the app has its own advice for that talk, it comes now, without being asked for.
 * `advise`: carriedAnswer, so that no list of talks is kept twice.
 */
const ASKED = ["what do i do", "what should i say"], GLAD = /\b(?:pregnant|having a baby)\b/;
const NO_ADVICE = /\b(?:just (?:venting|saying|kidding|telling)|dont (?:want|need) (?:any )?(?:advice|help)|never ?mind|forget it|change the (?:topic|subject)|thanks|thank you|bye|goodnight|died|dead|dying|passed away|kill\w*|suicid\w*|hit|hits|hurts? me|abus\w*|rap(?:e|ed)|afraid of (?:him|her)|cancer|gun|police|bleed\w*|emergency)\b/;
// The first words of an advice were an answer to a question ("how do I tell her", "should I"). Nobody asked here.
const OPENS = [
  [/^(?:(?:Yes|No|Maybe|Not yet)(?:\.|,)(?: (?:but|and not first\.))? ?|Nobody is\. )/, ""],
  [/^(With the good part|In the first minute|Early, by phone|Alone, not|Short, true|Not in the car)/, (_, way) => `When you say it: ${way[0].toLowerCase()}${way.slice(1)}`],
  [/^Not with willpower\./, "Don't count on willpower."], [/^Not with new recipes/, "I'd begin like this: not with new recipes"], [/^By giving one/, "How do you get out of it? By giving one"], [/^By letting/, "How can you help? By letting"],
  [/^That you're scared/, "When you two talk, say that you're scared"], [/^With (more walking|a song you love)/, "Start with $1"], [/^With a fixed day/, "You stay close with a fixed day"], [/^Congratulations! Before/, "Before"],
  [/^(Quite a lot|More than you think)/, (_, much) => `You can do ${much.toLowerCase()}`], [/^Something small/, "I'd write something small"], [/^one person, alone/i, "Somebody should say it: one person, alone"],
];
export function secondWords(text, earlier, advise) {
  const said = plain(text), line = earlier.at(-1) ?? ""; if (!said || said.length > 120 || /\?\s*$/.test(String(text)) || /^(?:what|how|should|can|could|is|are|do|does|did|why|when|where|who|which|write|tell me|give|help|plan|make|open|play|show|set|remind)\b/.test(said)) return null;
  if (NO_ADVICE.test(said) || GLAD.test(plain(line)) || !firstWords(line, earlier.slice(0, -1)) || firstWords(text)) return null;
  for (const ask of ASKED) {
    const advice = advise(ask, [...earlier, text]); if (!advice) continue;
    const from = OPENS.reduce((words, [start, to]) => words.replace(start, to), advice); return from[0].toUpperCase() + from.slice(1);
  }
  return null;
}
