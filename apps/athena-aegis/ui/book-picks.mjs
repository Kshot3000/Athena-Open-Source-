/**
 * BOOKS-1: "what should I read next", "something lighter", "I read that one". The PC's model called The Vanishing
 * Half "a quick adventure" and The Midnight Library "a fun read", and offered one of them three times (2027-01-02).
 * So the titles, who wrote them and what they are like stand here, and no book comes twice in a talk.
 * The one-liners are ours. Ages are for reading alone from about 7 on, below that for reading aloud.
 */
import { kept, RegExp } from "./kept-pattern.mjs";

const plain = text => String(text ?? "").toLowerCase().replace(/['’]/g, "").replace(/[^\p{L}\p{N}.?! -]+/gu, " ").replace(/\s+/g, " ").trim().replace(/[?.! ]+$/, "").replace(/^(?:(?:anyway|anyways|so|ok|okay|well|oh|hm+|um+|uh+|by the way|btw|alright|and|but|athena|hey) )+(?=\w)/, "");

// [title, who wrote it, what it is, one line]. "free": old enough to lie in the Library.
const GROWN = [
  ["The Thursday Murder Club", "Richard Osman", "mystery funny light cozy", "four friends in a retirement village solve a murder"],
  ["Project Hail Mary", "Andy Weir", "space exciting funny", "a man wakes up on a spaceship and doesn't know why he's there"],
  ["A Man Called Ove", "Fredrik Backman", "cozy funny sad", "a grumpy neighbor, and the people who won't leave him alone"],
  ["Three Men in a Boat", "Jerome K. Jerome", "funny light short classic free", "a boat trip where nothing goes right, from 1889 and still funny"],
  ["The House in the Cerulean Sea", "TJ Klune", "cozy light magic", "a man who follows every rule visits a home for magical children"],
  ["The Rosie Project", "Graeme Simsion", "romantic funny light", "a professor looks for a wife with a questionnaire"],
  ["And Then There Were None", "Agatha Christie", "mystery exciting short classic", "ten people on an island, and one after another is gone"],
  ["Where'd You Go, Bernadette", "Maria Semple", "funny light", "a mother disappears, and her daughter goes through the mail to find her"],
  ["The Boys in the Boat", "Daniel James Brown", "true exciting history sports", "nine young men from Washington row at the Olympics of 1936"],
  ["The Guernsey Literary and Potato Peel Pie Society", "Mary Ann Shaffer and Annie Barrows", "cozy light history romantic", "letters from an island just after the war"],
  ["Born a Crime", "Trevor Noah", "true funny", "a boy grows up in South Africa with a mother who fears nothing"],
  ["The Adventures of Sherlock Holmes", "Arthur Conan Doyle", "mystery classic short light free", "twelve cases, one for each evening"],
  ["Beach Read", "Emily Henry", "romantic funny light", "two writers live next door for a summer and trade the kind of book they write"],
  ["Pride and Prejudice", "Jane Austen", "romantic funny classic free", "two proud people take a long time to see it"],
  ["The Book Thief", "Markus Zusak", "sad history", "a girl in Germany during the war, and Death tells the story"],
  ["All the Light We Cannot See", "Anthony Doerr", "sad history", "a blind girl in France and a German boy with a radio"],
  ["Rebecca", "Daphne du Maurier", "mystery romantic classic", "a big house, and the first wife is still everywhere in it"],
  ["Into Thin Air", "Jon Krakauer", "true exciting", "the writer was on Everest himself when the storm came"],
  ["The Hobbit", "J. R. R. Tolkien", "magic adventure classic cozy", "a small man who likes his armchair goes out to meet a dragon"],
  ["Jurassic Park", "Michael Crichton", "exciting", "faster and meaner than the film"],
  ["Gone Girl", "Gillian Flynn", "exciting mystery", "a wife is gone, and nobody tells the whole truth. It's dark"],
  ["The Old Man and the Sea", "Ernest Hemingway", "short classic sad", "one old man, one fish, one long fight"],
  ["Of Mice and Men", "John Steinbeck", "short classic sad", "two friends and a small dream"],
  ["To Kill a Mockingbird", "Harper Lee", "classic", "a girl watches her father stand up in a courtroom"],
  ["The Night Circus", "Erin Morgenstern", "magic romantic", "a circus that only opens at night, and two magicians who should be rivals"],
  ["Circe", "Madeline Miller", "magic", "the witch of the old Greek stories tells it herself"],
  ["Dune", "Frank Herbert", "space classic", "a desert planet that everybody wants. Long, and worth it"],
  ["The Hitchhiker's Guide to the Galaxy", "Douglas Adams", "space funny light short", "the Earth is gone early on, and then it gets silly"],
  ["Jane Eyre", "Charlotte Brontë", "romantic classic free", "a quiet woman who doesn't let anyone make her small"],
  ["Unbroken", "Laura Hillenbrand", "true exciting history", "a runner, a plane crash in the Pacific, and what he lived through"],
  ["The Time Traveler's Wife", "Audrey Niffenegger", "romantic sad", "he falls through time, and she waits"],
  ["The Call of the Wild", "Jack London", "animals adventure short classic free", "a dog is taken from his sunny home to the snow of the Yukon"],
  ["Hidden Figures", "Margot Lee Shetterly", "true history space", "the women who did the math for the first flights into space"],
];
// Only for who asks for it.
const SCARY = [
  ["The Haunting of Hill House", "Shirley Jackson", "scary short classic", "four people, one house, and the house is not all right"],
  ["'Salem's Lot", "Stephen King", "scary", "a small town, and somebody moves into the old house"],
  ["Dracula", "Bram Stoker", "scary classic free", "letters and diaries, and it comes closer"],
  ["The Shining", "Stephen King", "scary", "a family alone in a hotel for the winter"],
  ["The Turn of the Screw", "Henry James", "scary short classic free", "a governess, two children, and who stands at the window"],
];
const KIDS = [
  ["Goodnight Moon", "Margaret Wise Brown", 2, "calm short", "the last one before the light goes out"],
  ["The Very Hungry Caterpillar", "Eric Carle", 2, "animals short", "little fingers go through the holes"],
  ["The Gruffalo", "Julia Donaldson", 3, "animals funny", "a mouse is cleverer than everybody in the wood"],
  ["Where the Wild Things Are", "Maurice Sendak", 4, "magic short", "a boy sails to the monsters and becomes their king"],
  ["Dragons Love Tacos", "Adam Rubin", 4, "funny magic", "just no spicy salsa"],
  ["Frog and Toad Are Friends", "Arnold Lobel", 5, "animals calm", "two friends, short stories, good for learning to read"],
  ["We Are in a Book!", "Mo Willems", 5, "animals funny", "an elephant and a pig find out that somebody is reading them"],
  ["Mercy Watson to the Rescue", "Kate DiCamillo", 6, "animals funny", "a pig, a bed that cracks, and a lot of buttered toast"],
  ["Dinosaurs Before Dark", "Mary Pope Osborne", 6, "adventure magic dinosaurs", "the first Magic Tree House, and there are many more"],
  ["Dog Man", "Dav Pilkey", 7, "comics funny animals", "half dog, half policeman, for children who say they don't like reading"],
  ["The Bad Guys", "Aaron Blabey", 7, "comics funny animals", "a wolf, a shark, a snake and a piranha want to be good"],
  ["Charlotte's Web", "E. B. White", 8, "animals sad", "a pig and a spider who are friends. Have a tissue ready"],
  ["Matilda", "Roald Dahl", 8, "funny magic", "a clever girl, a terrible principal"],
  ["The Wild Robot", "Peter Brown", 8, "animals robots adventure", "a robot wakes up on an island and learns from the animals"],
  ["Diary of a Wimpy Kid", "Jeff Kinney", 8, "funny comics", "half drawings, and it reads itself"],
  ["Ramona Quimby, Age 8", "Beverly Cleary", 8, "funny", "a girl with good intentions and an egg in her hair"],
  ["Because of Winn-Dixie", "Kate DiCamillo", 8, "animals", "a girl finds a big ugly dog in the supermarket"],
  ["The One and Only Ivan", "Katherine Applegate", 8, "animals sad", "a gorilla in a mall tells his own story"],
  ["The Lion, the Witch and the Wardrobe", "C. S. Lewis", 9, "magic adventure", "four children walk through a wardrobe into the snow"],
  ["Harry Potter and the Sorcerer's Stone", "J. K. Rowling", 9, "magic adventure", "the first one, and the gentlest"],
  ["Wonder", "R. J. Palacio", 9, "school", "a boy with a different face starts fifth grade"],
  ["Holes", "Louis Sachar", 10, "adventure funny mystery", "a camp where the boys dig, and they aren't told why"],
  ["The Lightning Thief", "Rick Riordan", 10, "magic adventure funny", "the first Percy Jackson: a boy finds out who his father is"],
  ["Hatchet", "Gary Paulsen", 11, "adventure exciting", "a boy alone in the forest with one tool"],
  ["The Hobbit", "J. R. R. Tolkien", 11, "magic adventure", "a small man who likes his armchair goes out to meet a dragon"],
  ["The Giver", "Lois Lowry", 12, "space", "a town where nothing hurts, and the boy who learns why"],
  ["The Hunger Games", "Suzanne Collins", 12, "exciting adventure", "a girl takes her sister's place in a deadly game"],
];
const TAGS = [[/\banimals?\b|\bdogs?\b|\bcats?\b|\bhorses?\b/, "animals"], [/\blight(?:er)?\b|\beasy\b|\beasier\b|\bbeach\b|\bvacation\b/, "light"], [/\bfunny\b|\bfunnier\b|\bcomed(?:y|ies)\b|\blaugh\w*\b|\bhilarious\b|\bhumor\w*\b/, "funny"], [/\bspace\b|\bsci ?-?fi\b|\bscience fiction\b/, "space"], [/\bfantasy\b|\bmagic\w*\b|\bwizards?\b|\bdragons?\b/, "magic"],
  [/\bromantic\b|\bromances?\b|\blove stor(?:y|ies)\b|\brom ?-?coms?\b/, "romantic"], [/\bmyster(?:y|ies)\b|\bcrime\b|\bdetectives?\b|\bwhodunn?its?\b|\bmurder\b/, "mystery"], [/\bthrillers?\b|\bexciting\b|\bsuspense\w*\b|\baction\b|\bpage ?turners?\b/, "exciting"], [/\badventure\w*\b/, "adventure"], [/\btrue\b|\breal (?:life|stor(?:y|ies))\b|\bnon ?-?fiction\b|\bbiograph\w+\b|\bmemoirs?\b/, "true"], [/\bhistor(?:y|ical)\b/, "history"],
  [/\bcozy\b|\bfeel ?-?good\b|\bheart ?warming\b|\bcomforting\b|\bhappy\b|\bhappier\b/, "cozy"], [/\bsad\b|\bcry\b|\btear ?-?jerkers?\b/, "sad"], [/\bshort(?:er)?\b|\bquick\b/, "short"], [/\bclassics?\b/, "classic"], [/\bcomics?\b|\bgraphic novels?\b/, "comics"], [/(?<!not |not too |less |nothing |isnt )\bscary\b|\bhorror\b|\bcreepy\b|\bspooky\b|\bghosts?\b/, "scary"], [/\bcalm\b|\bbed ?time\b|\bbefore bed\b/, "calm"]];
const WORDS = ["", "", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"], KIN = "(?:\\w+ )?(?:kids?|child|children|toddlers?|sons?|daughters?|niece|nephew|grand ?(?:son|daughter|kids?|children)|boys?|girls?)";
const KID = new RegExp(`\\b${KIN}\\b|\\b(?:\\d{1,2}|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve) ?-?(?:year|yr)s? ?-?olds?\\b`);
const BOOK = "(?:books?|novels?|reads?)", KIND = "(?:(?:really|very|new|good|great|nice|fun|funny|short|light|easy|scary|sad|romantic|romance|mystery|crime|thriller|horror|fantasy|history|historical|true|classic|sci-?fi|cozy|happy|exciting|interesting|adventure|detective|nonfiction|non-fiction|feel ?-?good|summer|beach|bedtime|page-?turner) )*";
const TAIL = "(?: (?:to read|next|now|then|please|tonight|this (?:week|weekend|summer|winter|month)|on (?:vacation|the plane|the beach|my trip)|for (?:the )?(?:vacation|summer|beach|plane|trip|weekend|winter|bed ?time|adults|a change)|for (?:me|us|myself)|(?:for|to read (?:to|with)) (?:my |our |a |an |the )?[\\w -]{2,40}|i (?:can|could|should) read|before bed|you (?:can |would )?recommend))*$";
const ASK = [
  `^(?:(?:what|which book) (?:should|can|could|do|shall) (?:i|we|you think i should|you recommend (?:i|we))(?: \\w+)? read|what(?:s| is)? (?:good |something good |there |a good thing )?to read|(?:i|we) (?:dont|do not) know what to read|(?:i|we)(?: really)? (?:want|need|feel like|wanna|would like|d like)(?: to)? (?:read(?:ing)? something|something to read)|(?:give me |recommend(?: me)? |find me |suggest |tell me )?something (?:\\w+ )?to read)`,
  `^(?:(?:can|could|would|will) you |please )*(?:recommend|suggest|give me|find me|pick|tell me|name)(?: me)? (?:a |an |some |another |a few |any |two |three |me )*${KIND}${BOOK}`,
  `^(?:whats|what is|what are|are there|is there|any|do you (?:have|know)(?: of)?|have you got|got) (?:a |an |some |any |the best |the )*(?:${KIND.replace("\\*", "")})(?:${BOOK})(?: (?:recommendations?|suggestions?|ideas|tips))?`,
  `^(?:i|we)(?: really| just)? (?:need|want|am looking for|are looking for|could use|would like|d like)(?: to (?:read|find|start))? (?:a |an |some |another )*${KIND}(?:${BOOK})`, `^im (?:looking for|in the mood for|after) (?:a |an |some |another )*${KIND}${BOOK}`, `^(?:good|best|great|some good|fun) ${KIND}(?:books|novels|book(?= (?:to read|for)))`, `^(?:book|reading) (?:recommendations?|suggestions?|ideas|tips)`, `^(?:whats|what is) (?:a|an|some) ${KIND}${BOOK}`,
];
// Her Library finds and reads free books, a shop sells them, and a taste of hers is for her own words.
const NOT = /\b(?:bible|quran|torah|library|download|kindle|audio ?books?|amazon|cost|price|buy|cook ?books?|coloring|colouring|note ?books?|text ?books?|check ?books?|phone ?books?|facebook|macbook|comic book store|my book|the book|this book|that book|books? i|to me|aloud|write|writing|about|like|by|from|set in|on my list|reading list|your favou?rite|have you|did you|read minds?|meter|label|music|notes|sheet|mail|email|emails|news|calendar|palm|in (?:spanish|french|german|italian|portuguese)|for (?:school|class|work|english|the test)|self ?-?help|study)\b/;
const OPENS = "(?:(?:ok|okay|hmm+|no|nah|and|so|but|yeah|well|then|maybe|how about|what about|do you have|have you got|got|any|is there|id like|i want|i need|rather|please|give me|show me|some|a few) ?)*";
const MORE = `\\b(?:read|know|finished) (?:that|those|them|it|all|both|these|this)(?: one| ones| already| of them)*$|\\b(?:already|ive) read\\b.{0,30}$|\\bread .{2,30} already$|^${OPENS}(?:another(?: one| book)?|something else|anything else|others?|different(?: ones?)?|more(?: (?:ideas|books))?|next(?: one)?|none of (?:those|these)|not (?:that|those|these)(?: ones?)?)(?: please)?$`;
const NODS = /^(?:(?:yeah|yes|hm+|ok) )?(?:maybe|perhaps|i might|ill (?:try|read|take|get|start with) (?:that|it|one|the (?:first|second|third|last)(?: one)?)|(?:that|the (?:first|second|third|last)(?: one)?) sounds (?:good|nice|great|fun))$/;
const HUM = /^(?:hmm*|ok(?:ay)?|cool|thanks|thank you|hm|oh|lol|haha|wow|nice|(?:yeah )?(?:maybe|perhaps)|i might|ill .{2,20}|idk|i dont know)(?: \w+)?$/;
const LED = `^${OPENS}(?:(?:something|anything|one|ones|for|more|less|not|just)\\b.{0,50}|(?:shes|hes|theyre|she is|he is|they are)(?: only| just| about| almost)? (?:\\d{1,2}|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)(?: now| years old)?|(?:my|our|the) (?:\\w+ ){1,2}(?:wants?|likes?|loves?|prefers?)\\b.{0,40}|(?:(?:a|an|really|more) )?\\w+(?: (?:ones?|please|books?|story|stories))?|(?:she|he|they) (?:really )?(?:likes?|loves?)\\b.{0,40})$`;

function read(line) {
  const said = plain(line), age = kept(`\\b(\\d{1,2}|${WORDS.slice(2).join("|")}) ?-?(?:years?|yrs?)\\b|\\b(?:shes|hes|she is|he is|theyre|age|aged|for an?) (?:only |just |about |almost )?(\\d{1,2}|${WORDS.slice(2).join("|")})\\b(?! (?:minutes|hours|dollars|pages|books))`).exec(said)?.slice(1).find(Boolean);
  const years = age === undefined ? NaN : WORDS.indexOf(age) > 1 ? WORDS.indexOf(age) : Number(age), small = /\btoddlers?\b/.test(said);
  return { said, age: years > 1 && years < 18 ? years : small ? 2 : NaN, kid: KID.test(said) && !/\bgirls? night\b/.test(said), tags: TAGS.filter(([is]) => is.test(said)).map(([, tag]) => tag) };
}
const asks = said => said.length < 110 && !NOT.test(said) && ASK.some(form => kept(form + TAIL).test(said));
const goesOn = ({ said, age, kid, tags }) => said.length < 70 && (kept(MORE).test(said) || !/\b(?:movie|film|song|music|show|eat|dinner|cook|play|game|weather|watch)\b/.test(said) && kept(LED).test(said) && (!Number.isNaN(age) || kid || tags.length > 0));
function choose({ age, kid, tags }, shown) {
  const young = (kid || !Number.isNaN(age)) && !(age > 13), table = young ? KIDS : tags.includes("scary") ? SCARY : GROWN, at = young ? 3 : 2, most = Number.isNaN(age) ? 8 : age;
  const fits = table.filter(book => !shown.has(book[0]) && (!young || book[2] <= most && book[2] >= (Number.isNaN(age) ? 6 : most < 5 ? 0 : most - 3)) && tags.every(tag => book[at].split(" ").includes(tag)));
  return (young ? fits.map((book, i) => [book, i]).sort(([a, i], [b, j]) => b[2] - a[2] || i - j).map(([book]) => book) : fits).slice(0, 3);
}

/** Books that fit, three at a time, never one of them twice in a talk; or null. `earlier`: the owner's lines before, oldest first. */
export function bookPicks(text, earlier = []) {
  const line = String(text ?? ""); if (!line || line.length > 140) return null;
  const now = read(line), first = asks(now.said), nods = NODS.test(now.said); if (!first && !nods && !goesOn(now)) return null;
  const lines = earlier.slice(-8).map(read); let at = lines.length - 1; while (at >= 0 && !asks(lines[at].said) && (goesOn(lines[at]) || HUM.test(lines[at].said))) at--;
  const from = at >= 0 && asks(lines[at].said) ? lines.slice(at) : []; if (!first && !from.length) return null;
  if (nods) return lines.some(each => NODS.test(each.said)) ? null : "Read the first chapter and don't decide before. If it hasn't caught you by page fifty, put it down without a bad conscience, there are plenty of others.";
  const shown = new Set(); let wants = { age: NaN, kid: false, tags: [] }, picks = [], other = false;
  for (const said of [...from, now]) {
    if (said !== now && !asks(said.said) && !goesOn(said)) continue;
    wants = { age: Number.isNaN(said.age) ? wants.age : said.age, kid: said.kid || wants.kid, tags: said.tags.length ? said.tags : wants.tags };
    for (const [title] of [...GROWN, ...SCARY, ...KIDS]) if (said.said.includes(plain(title))) shown.add(title);
    picks = choose(wants, shown); other = false;
    if (!picks.length && wants.tags.length) { picks = choose({ ...wants, tags: wants.tags.slice(0, wants.tags.length > 1 ? 1 : 0) }, shown); other = picks.length > 0; }
    for (const pick of picks) shown.add(pick[0]);
  }
  const young = wants.kid || !Number.isNaN(wants.age), again = from.length > 0;
  if (!picks.length) return again ? "Now I'm out of books I can vouch for. Tell me one you loved, and ask the people at your library or bookstore for its neighbors. They're very good at that." : null;
  const open = other ? "No more of that kind that I'm sure about. These are good too:" : again ? kept(MORE).test(now.said) ? "Then one of these:" : "Then these:" : !Number.isNaN(wants.age) ? `For ${wants.age === 8 || wants.age === 11 ? "an" : "a"} ${wants.age}-year-old:` : young ? "These go from about 6 to 8 years:" : wants.tags.length ? "Good ones of that kind:" : "All different, so you can pick by mood:";
  const free = picks.filter(pick => !young && pick[2].split(" ").includes("free")).map(pick => pick[0]);
  const close = free.length ? `\n\n*${free[0]}* is free in my Library, just say *open the library*.` : again ? "" : young && Number.isNaN(wants.age) ? "\n\nHow old are they? Then I'll fit it better." : "\n\nRead them? Say *another one*, or what you feel like: funny, a mystery, something true, something short.";
  return `${open}\n${picks.map(pick => `- **${pick[0]}** by ${pick[1]}: ${pick.at(-1)}.`).join("\n")}${close}`;
}
