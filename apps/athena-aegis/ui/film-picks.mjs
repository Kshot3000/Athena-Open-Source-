/**
 * FILMS-1: "what's a good movie for my 6 year old", "she already saw that one",
 * "something with animals". The PC's model offered a six-year-old The Horse Whisperer,
 * a drama rated PG-13, and then Paddington twice (2027-01-01). So the titles,
 * their years and the ages stand here, and the talk about them goes on without
 * naming a film twice.
 *
 * Read 2027-01-01: the ages (from), ratings and years of the films for children in the lists
 * of commonsensemedia.org (best animal, family, tween and horse movies, movie night,
 * "movies to watch with tweens"); the grown-ups' comedies and their years in Parade's list
 * of feel-good movies. The one-liners are ours.
 */
import { RegExp } from "./kept-pattern.mjs";
const plain = text => String(text ?? "").toLowerCase().replace(/['’]/g, "").replace(/[^\p{L}\p{N}.?! -]+/gu, " ").replace(/\s+/g, " ").trim().replace(/[?.! ]+$/, "");

// [title, year, rating, from this age, what it has, one line]
const KIDS = [
  ["Winnie the Pooh", 2011, "G", 3, "animals calm", "short, gentle, nothing scary"],
  ["The Tigger Movie", 2000, "G", 3, "animals songs", "Tigger looks for his family"],
  ["Horton Hears a Who!", 2008, "G", 4, "animals funny", "an elephant and a very small town"],
  ["The Aristocats", 1970, "G", 4, "animals songs", "cats in Paris, with jazz"],
  ["PAW Patrol: The Movie", 2021, "G", 4, "animals adventure", "the dogs save the big city"],
  ["Finding Nemo", 2003, "G", 5, "animals funny adventure", "a clownfish crosses the ocean for his son. The very beginning is sad"],
  ["My Neighbor Totoro", 1988, "G", 5, "calm magic", "two sisters and a big friendly forest spirit"],
  ["Toy Story", 1995, "G", 5, "funny adventure", "what toys do when nobody looks"],
  ["Mary Poppins", 1964, "G", 5, "songs magic", "the nanny with the umbrella"],
  ["101 Dalmatians", 1961, "G", 5, "animals", "a lot of puppies and one villain"],
  ["Frozen", 2013, "PG", 5, "songs magic", "two sisters, a snowman and much ice"],
  ["A Bug's Life", 1998, "G", 5, "animals funny", "an ant stands up to the grasshoppers"],
  ["Charlotte's Web", 1973, "G", 5, "animals songs", "a pig and a spider who are friends. Have a tissue ready"],
  ["Air Bud", 1997, "PG", 5, "animals sports", "a dog who plays basketball"],
  ["A Shaun the Sheep Movie: Farmageddon", 2020, "G", 5, "animals funny space", "the sheep meet an alien, and nobody says a word"],
  ["How to Train Your Dragon", 2010, "PG", 6, "animals adventure magic", "a boy and the dragon he should have fought"],
  ["Encanto", 2021, "PG", 6, "songs magic", "a family with gifts, and the girl without one"],
  ["Migration", 2023, "PG", 6, "animals funny", "a duck family flies south for the first time"],
  ["Homeward Bound: The Incredible Journey", 1993, "G", 6, "animals adventure", "two dogs and a cat walk home"],
  ["Inside Out", 2015, "PG", 6, "funny", "the feelings in a girl's head, good to talk about afterwards"],
  ["Beauty and the Beast", 1991, "G", 6, "songs magic", "the animated one"],
  ["Luca", 2021, "PG", 6, "calm adventure", "a summer in Italy, and a secret from the sea"],
  ["March of the Penguins", 2005, "G", 6, "animals true", "real penguins, real cold"],
  ["The Iron Giant", 1999, "PG", 6, "adventure space", "a boy and a robot as big as a house"],
  ["Spirit: Stallion of the Cimarron", 2002, "G", 7, "animals horses adventure", "a wild horse who stays free"],
  ["Racing Stripes", 2005, "PG", 7, "animals horses funny sports", "a zebra who thinks he's a racehorse"],
  ["Black Beauty", 1994, "G", 7, "animals horses", "a horse tells his own life"],
  ["E.T. the Extra-Terrestrial", 1982, "PG", 7, "space adventure", "a boy hides a small visitor from far away"],
  ["Harry Potter and the Sorcerer's Stone", 2001, "PG", 7, "magic adventure", "the first one, and the gentlest"],
  ["The Princess Bride", 1987, "PG", 8, "funny adventure magic", "sword fights and jokes for every age"],
  ["Akeelah and the Bee", 2006, "PG", 8, "true-to-life", "a girl, a spelling bee, a whole neighborhood behind her"],
  ["Secretariat", 2010, "PG", 8, "animals horses true sports", "the racehorse nobody could catch"],
  ["Fly Away Home", 1996, "PG", 8, "animals adventure", "a girl teaches orphaned geese to fly south"],
  ["Hugo", 2011, "PG", 8, "adventure", "a boy who lives behind the clocks of a train station"],
  ["Holes", 2003, "PG", 10, "adventure funny", "a camp where the boys dig, and a good mystery"],
  ["Back to the Future", 1985, "PG", 10, "funny adventure space", "a boy, a car, and his parents as teenagers"],
  ["Raiders of the Lost Ark", 1981, "PG", 11, "adventure exciting", "Indiana Jones, the first one. One scene near the end is not for small ones"],
  ["The Martian", 2015, "PG-13", 12, "space exciting", "one man, one planet, a lot of potatoes"],
  ["Black Panther", 2018, "PG-13", 12, "exciting adventure", "a king, a suit and a hidden country"],
];
const GROWN = [
  ["Groundhog Day", 1993, "PG", 0, "funny cozy", "the same day, over and over"],
  ["The Martian", 2015, "PG-13", 0, "exciting space", "one man, one planet, a lot of potatoes"],
  ["Julie & Julia", 2009, "PG-13", 0, "cozy true", "cook dinner first, you'll get hungry"],
  ["My Big Fat Greek Wedding", 2002, "PG", 0, "funny romantic", "she falls in love, and he gets the whole family"],
  ["The Fugitive", 1993, "PG-13", 0, "exciting", "a doctor runs, and has to find out who did it"],
  ["Forrest Gump", 1994, "PG-13", 0, "sad cozy", "one good heart through thirty years"],
  ["Mrs. Doubtfire", 1993, "PG-13", 0, "funny", "a father dresses up as the nanny to see his kids"],
  ["Ocean's Eleven", 2001, "PG-13", 0, "exciting funny", "eleven thieves, three casinos, one night"],
  ["You've Got Mail", 1998, "PG", 0, "romantic cozy", "they can't stand each other, except in their emails"],
  ["Sister Act", 1992, "PG", 0, "funny songs", "a singer hides in a convent, and the choir gets good"],
  ["Knives Out", 2019, "PG-13", 0, "exciting funny", "a dead writer, a greedy family, and you guess along"],
  ["The Pursuit of Happyness", 2006, "PG-13", 0, "sad true", "a father and his little boy start from nothing"],
  ["When Harry Met Sally", 1989, "R", 0, "romantic funny", "can they just be friends? It takes twelve years"],
  ["Apollo 13", 1995, "PG", 0, "exciting true space", "you know how it ends, and hold your breath anyway"],
  ["Mamma Mia!", 2008, "PG-13", 0, "songs cozy romantic", "a wedding, a Greek island, all of ABBA"],
  ["Chef", 2014, "R", 0, "cozy funny", "a cook, his son and a food truck"],
  ["Jurassic Park", 1993, "PG-13", 0, "exciting", "the first one is still the best"],
  ["The Proposal", 2009, "PG-13", 0, "romantic funny", "the boss needs a husband by the weekend"],
  ["The Greatest Showman", 2017, "PG", 0, "songs", "turn it up"],
  ["Little Miss Sunshine", 2006, "R", 0, "funny cozy", "a family that is a mess, in a van that is worse"],
];
// Only for who asks for it.
const SCARY = [
  ["Jaws", 1975, "PG", 0, "scary", "you don't see the shark for a long time, and that's the worst part"],
  ["The Sixth Sense", 1999, "PG-13", 0, "scary", "a boy, a secret, and an ending nobody may tell you"],
  ["A Quiet Place", 2018, "PG-13", 0, "scary", "a family that must not make a sound"],
  ["The Others", 2001, "PG-13", 0, "scary", "an old house in the fog, no blood at all"],
  ["Poltergeist", 1982, "PG", 0, "scary", "stronger than its rating. The television is on"],
];
const TAGS = [[/\bhorses?\b|\bpon(?:y|ies)\b/, "horses"], [/\banimals?\b|\bdogs?\b|\bpupp(?:y|ies)\b|\bcats?\b/, "animals"], [/\bfunny\b|\bcomed(?:y|ies)\b|\blaugh\w*\b|\bhilarious\b|\blight\b/, "funny"], [/\bsing\w*\b|\bsongs?\b|\bmusicals?\b|\bmusic\b/, "songs"], [/\bspace\b|\baliens?\b|\bsci ?-?fi\b|\brobots?\b/, "space"], [/\bmagic\w*\b|\bprincess\w*\b|\bfair(?:y|ies)\b|\bwizards?\b|\bdragons?\b|\bfantasy\b/, "magic"],
  [/\bromantic\b|\bromance\b|\brom ?-?coms?\b|\blove story\b|\bdate night\b/, "romantic"], [/\baction\b|\bexciting\b|\bthrillers?\b|\bsuspense\w*\b|\bmyster(?:y|ies)\b/, "exciting"], [/\badventure\w*\b/, "adventure"], [/\btrue stor(?:y|ies)\b|\breal (?:life|stor(?:y|ies))\b|\bdocumentar\w+\b/, "true"], [/\bcalm\w*\b|\bquiet\b|\bgentle\b|\bbefore bed\b|\bnot (?:too )?scary\b|\bisnt (?:too )?scary\b/, "calm"], [/\bcozy\b|\bfeel ?-?good\b|\brelax\w*\b/, "cozy"], [/\bsad\b|\bcry\b|\btear ?-?jerker\b/, "sad"], [/\bsports?\b|\bbasketball\b/, "sports"], [/(?<!not |not too |isnt |too |less |nothing |never |not so )\bscary\b|\bhorror\b|\bcreepy\b|\bspooky\b/, "scary"]];
const KID = /\b(?:kids?|child|children|toddlers?|little ones?|sons?|daughters?|daughter|niece|nephew|grand ?(?:son|daughter|kids?|children)|boys?|girls?|(?:\d{1,2}|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve) ?-?(?:year|yr)s?(?: ?-?olds?)?)\b/, WORDS = ["", "", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const TOPIC = /\b(?:movies?|films?)\b/;
const ASK = /\b(?:recommend\w*|pick|choose|find me|suggest\w*|suggestions?|ideas?|good|great|best|nice|fun|what|which|any|some|should (?:we|i)|can (?:we|i)|to watch|watch (?:a|tonight)|need|want|looking for|for (?:a|my|our|the|kids?|toddlers?|\d))\b/;
// Where a film runs, who is in it or what it was called, is for a search, and a taste of hers for her own words.
const NOT = /\b(?:theat(?:er|re)s?|cinema|near me|tickets?|showtimes?|playing|out yet|come out|coming out|new(?:est)?|latest|netflix|hulu|disney ?(?:plus)?|prime|max|stream\w*|youtube|download|who (?:played|was|is|plays|directed)|what year|when (?:was|did|is)|name of|whats the name|remember|called|soundtrack|christmas|xmas|hallmark|halloween|scariest|youve (?:ever )?seen|you (?:ever )?(?:seen|watched|like|love)|your favou?rite|did you|do you (?:like|know)|review|ending|plot|make a|making|edit|record|write|maker|trailer|rated|rating|budget|oscar\w*|popcorn|cost|price|buy|lists?|add|remind\w*|translate|about the (?:movie|film)|the movie was|calendar|cancel|schedule|snacks?|drinks?|food|dinner|is a name|on tonight|on tv|time for a|(?:in|for after|for)$|in (?:korean|spanish|french|german|italian|japanese|chinese|hindi)|i (?:just )?(?:saw|watched))\b/;
// "Movies about the civil war", "like Inception", "with Tom Hanks": only what stands in the table is picked here.
const NARROW = /\b(?:about|like|by|from|starring|based on|set in|with(?! (?:my|our|the|a|kids?|children|friends|family|him|her|them|everyone)\b))\b/;
const OPENS = "(?:(?:ok|okay|hmm+|no|nah|and|so|but|yeah|well|then|maybe|how about|what about|do you have|have you got|got|any|is there|id like|i want|we want|lets have|rather|please|give me|show me|some|a few) ?)*";
// The whole line, because "I need more milk" and "what's next week" hold the same words.
const MORE = new RegExp(`\\b(?:saw|seen|watched) (?:that|those|them|it|all|both|these|this)\\b|\\b(?:already|have|has|weve|ive|shes|hes|theyve|have all) (?:seen|watched)\\b(?! you| my| a )|\\b(?:saw|seen|watched) .{2,30} already$|^(?:seen|watched) (?:it|them)|^${OPENS}(?:another(?: one)?|something else|anything else|others?|different(?: ones?)?|(?:\\w+ )?more(?: (?:ideas|movies|films|of (?:them|those)))?|next(?: one)?|none of (?:those|these)|not (?:that|those|these)(?: ones?)?)(?: please)?$|^(?:no|nah|nope|boring)$`);
const HUM = /^(?:hmm*|ok(?:ay)?|cool|thanks|thank you|hm|oh|lol|haha|wow|nice|maybe|idk|i dont know)(?: \w+)?$/;
// "Something funny", "for my son", "she's 7", "my wife wants something romantic"; never "my daughter has a game tomorrow".
const LED = new RegExp(`^${OPENS}(?:(?:its |it should be |were watching |ill be watching )?with (?:the|my|our) (?:kids?|children|family|wife|husband|girlfriend|boyfriend|partner|son|daughter)|(?:something|anything|one|ones|for|more|less|not|just)\\b.{0,50}|(?:shes|hes|theyre|she is|he is|they are)(?: only| just| about| almost)? (?:\\d{1,2}|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)(?: and .{1,12}| now| years old)?|(?:my|our|the) (?:\\w+ ){1,2}(?:wants?|likes?|loves?|prefers?|needs?|would like|hates?)\\b.{0,40}|(?:(?:a|an|the|very|really|more) )?\\w+(?: (?:ones?|please|movies?|films?|stuff))?)$`);

function read(line) {
  // "Anyway, what should I watch tonight": the answer came, and "something funny" after it found no question about films.
  const said = plain(line).replace(/^(?:(?:anyway|anyways|well|oh|hm+|um+|uh+|by the way|btw|alright|all right) )+(?=\w)/, ""), age = /\b(\d{1,2}) ?-?(?:year|yr|yo|y o)/.exec(said)?.[1] ?? /\b(?:shes|hes|she is|he is|theyre|age|aged|is|turning|for an?|my) (?:only |just |about |almost )?(\d{1,2})\b(?! ?(?:dollars|minutes|hours|pm|am|people|of us))/.exec(said)?.[1] ?? /\b(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve) ?-?year/.exec(said)?.[1];
  const years = age === undefined ? NaN : WORDS.indexOf(age) > 1 ? WORDS.indexOf(age) : Number(age), tags = TAGS.filter(([is]) => is.test(said)).map(([, tag]) => tag);
  return { said, age: years > 0 && years < 18 ? years : /\btoddlers?\b/.test(said) ? 3 : NaN, small: /\btoddlers?\b/.test(said), kid: KID.test(said) && !/\b(?:without|no) (?:the )?(?:kids|children)\b/.test(said), family: /\b(?:family|everyone|everybody|all of us|all ages)\b/.test(said), tags: tags.includes("horses") ? ["horses"] : tags, grown: /\b(?:adults?|grown ?-?ups?|without (?:the )?(?:kids|children)|just us|date night|kids are (?:asleep|in bed)|my (?:wife|husband|girlfriend|boyfriend|partner))\b/.test(said) };
}
const many = said => { const hit = /\b([2-8]|two|three|four|five|six)\b (?:\w+ ){0,2}(?:movies?|films?)\b/.exec(said)?.[1]; return hit ? WORDS.indexOf(hit) > 1 ? WORDS.indexOf(hit) : Number(hit) : 3; };
// "What should I watch tonight" names no film. Her model said it had no access to movies (WATCH-TONIGHT-1, 2027-01-01).
const WATCH = /^(?:(?:hey|hi|ok|okay|so|and|athena|im bored|were bored|im so bored|were so bored|any idea|any ideas|help me decide|do you know|tell me) )*(?:(?:what|which one) (?:should|can|could|do|shall) (?:i|we|you think (?:i|we) should|you recommend (?:i|we)) watch|what(?:s| is)? (?:good |there |something good |a good thing )?to watch|(?:what should|what can) (?:me and|my) .{2,30} watch|(?:i|we)(?: really)? (?:want|need|feel like|wanna|would like|d like)(?: to)? (?:watch(?:ing)? something|something to watch)|(?:give me |recommend(?: me)? |find me |i need |suggest )?(?:something|anything)(?: \w+)? (?:good )?(?:to|i can|we can) watch)(?! (?:out|for|over|my weight|next (?:week|month)))\b(?! out\b)/;
const watches = said => WATCH.test(said) && !/\b(?:shows?|series|tv|game|news|football|birds?|episodes?|youtube)\b/.test(said), opens = said => TOPIC.test(said) || watches(said);
const asksFilm = said => opens(said) && (watches(said) || ASK.test(said)) && !NOT.test(said) && (!NARROW.test(said) || TAGS.some(([is]) => is.test(said)));
const goesOn = ({ said, age, kid, tags, family, grown }) => said.length < 70 && !NOT.test(said.replace(/\b(?:i|we) (?:just |already )?(?:saw|watched) (?:that|those|them|it)\b/, "")) && (MORE.test(said) || LED.test(said) && (!Number.isNaN(age) || kid || family || grown || tags.length > 0));

/** Films that fit, three at a time, never one of them twice in a talk; or null. `earlier`: the owner's lines before, oldest first. */
export function filmPicks(text, earlier = []) {
  const now = read(text); if (!now.said || now.said.length > 140 || /\b(?:pick|choose)\b[^:]*: .+(?:,| or )/i.test(text)) return null;
  const lines = earlier.slice(-8).map(read), first = asksFilm(now.said); if (!first && (!goesOn(now) || !since(lines).length)) return null;
  const talk = first && !now.tags.length && !MORE.test(now.said) ? [now] : [...since(lines), now], shown = new Set(); let wants = { age: NaN, kid: false, family: false, grown: false, tags: [] }, picks = [], older = false, other = false;
  for (const line of talk) {
    wants = { age: Number.isNaN(line.age) ? wants.age : line.age, kid: !line.grown && (line.kid || wants.kid || !Number.isNaN(line.age)), family: line.family || wants.family, grown: line.grown || wants.grown && !line.kid, tags: line.tags.length ? line.tags : wants.tags, count: line === now ? many(now.said) : 3 };
    for (const [title] of KIDS.concat(GROWN, SCARY)) if (line.said.includes(plain(title))) shown.add(title);
    if (line !== now && !asksFilm(line.said) && !goesOn(line)) continue;
    picks = choose(wants, shown);
    // Left without one, the PC's model named "Horse Girl" for a six-year-old. So: a little older, and it says so; then another kind; then the truth.
    older = false; other = false;
    if (!picks.length && wants.kid && wants.tags.length) { const top = Number.isNaN(wants.age) ? 6 : wants.age; picks = choose({ ...wants, age: top + 2, count: 99 }, shown).sort((a, b) => a[3] - b[3]).slice(0, 3); older = picks.length > 0; }
    if (!picks.length && wants.tags.length) { picks = choose({ ...wants, tags: [] }, shown); other = picks.length > 0; }
    for (const pick of picks) shown.add(pick[0]);
  }
  if (!picks.length) return talk.length > 1 ? "Now I'm out of films I can vouch for. Tell me one you all loved, and say *look up movies like it*, then I'll search." : null;
  const young = wants.kid || wants.family, said = picks.map(([title, year, rating, , , words]) => `- **${title}** (${year}, ${rating}): ${words}.`).join("\n"), again = talk.length > 1;
  const open = older ? `These are made for children from about ${Math.min(...picks.map(film => film[3]))} on, so sit down with them:` : other ? "No more of that kind that I'm sure about. These are good too:" : again ? (MORE.test(now.said) ? "Then one of these:" : "Then these:") : now.small ? "For the little ones, short and gentle:" : !Number.isNaN(wants.age) ? `For ${wants.age === 8 || wants.age === 11 ? "an" : "a"} ${wants.age}-year-old:` : wants.kid ? "These go from about 5 or 6 years on:" : wants.family ? "Something the whole family gets through:" : wants.tags.length ? "Good ones of that kind:" : "All different, so you can pick by mood:";
  const close = again ? "" : wants.kid && Number.isNaN(wants.age) ? "\n\nHow old are they? Then I'll fit it better." : wants.tags.length ? "\n\nSeen them? Say *another one*." : young ? "\n\nSeen them? Say *another one*, or what it should have: animals, songs, something funny." : "\n\nSeen them? Say *another one*, or what you feel like: funny, romantic, exciting.";
  return `${open}\n${said}${close}`;
}
/** The lines from the last question about films on, if nothing else came in between. */
function since(lines) {
  let at = lines.length - 1; while (at >= 0 && !opens(lines[at].said) && (goesOn(lines[at]) || HUM.test(lines[at].said))) at--;
  return at >= 0 && opens(lines[at].said) ? lines.slice(at) : [];
}
function choose({ age, kid, family, grown, tags, count = 3 }, shown) {
  const old = !Number.isNaN(age) && age > 12, table = (kid || family) && !grown && !old ? KIDS : tags.includes("scary") && !kid && !old ? SCARY : GROWN, most = Number.isNaN(age) ? family && !kid ? 8 : 6 : age, least = Number.isNaN(age) ? family && !kid ? 5 : 4 : Math.min(age - 3, 8);
  const fits = table.filter(film => !shown.has(film[0]) && (table !== KIDS ? film[2] !== "R" || !old && !kid : film[3] <= most && (film[3] >= least || age < 4)) && tags.every(tag => film[4].split(" ").includes(tag)));
  // For a seven-year-old the films from 7 on first, then those for 6 and 5.
  return (table === KIDS && !Number.isNaN(age) ? fits.map((film, at) => [film, at]).sort(([a, i], [b, j]) => b[3] - a[3] || i - j).map(([film]) => film) : fits).slice(0, count);
}
