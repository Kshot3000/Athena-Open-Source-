/**
 * FAMILY-EVENING-1: "trivia questions for the family christmas" got invented
 * answers (a yeti who guards the North Pole), and "white elephant ideas" got an
 * explanation of things nobody wants. A quiz needs true answers, and a list of
 * films true titles, so both stand here.
 *
 * Read 2026-12-23: en.wikipedia.org (songs, films and their years, the tree on
 * Trafalgar Square, Christmas in Japan), history.com (Rudolph, NORAD, Jingle
 * Bells, poinsettias), gamerules.com (white elephant).
 */
const plain = text => String(text ?? "").toLowerCase().replace(/['’]/g, "").replace(/[^\p{L}\p{N}.?! ]+/gu, " ").replace(/\s+/g, " ").trim().replace(/[?.! ]+$/, "");
const steps = (...list) => list.map((each, i) => `${i + 1}. ${each}`).join("\n");
const dots = (...list) => list.map(each => `- ${each}`).join("\n");

/** [question, answer, easy enough for a child]. Every answer was looked up. */
export const QUIZ = [
  ["What color is Rudolph's nose?", "Red", true],
  ["What does Frosty the Snowman have for a nose?", "A button", true],
  ["How many reindeer pull the sleigh, with Rudolph?", "Nine", true],
  ["Which plant do people kiss under?", "Mistletoe", true],
  ["What did the Grinch's heart do on Christmas Day?", "It grew three sizes", true],
  ["What do you get on the first day in \"The Twelve Days of Christmas\"?", "A partridge in a pear tree", true],
  ["What are the three gifts of the wise men?", "Gold, frankincense and myrrh", true],
  ["What season is it in Australia at Christmas?", "Summer", true],
  ["Which flavor does a classic candy cane have?", "Peppermint", true],
  ["In \"Home Alone\", where does the family fly without Kevin?", "To Paris", true],
  ["What is the name of Will Ferrell's character in \"Elf\"?", "Buddy", true],
  ["Which reindeer has the same name as the Roman god of love?", "Cupid", true],
  ["Who wrote \"A Christmas Carol\", and for one more point: in which year?", "Charles Dickens, 1843", false],
  ["What was the name of Scrooge's dead business partner?", "Jacob Marley", false],
  ["In which country was \"Silent Night\" written?", "Austria, in 1818", false],
  ["What was \"Jingle Bells\" called when it was new?", "\"One Horse Open Sleigh\", in 1857", false],
  ["Which country gives London the big Christmas tree on Trafalgar Square each year?", "Norway, every year since 1947", false],
  ["Rudolph was invented in 1939 as an ad. For what?", "For the store Montgomery Ward, in a free booklet", false],
  ["Who has tracked Santa's flight for children since 1955?", "NORAD, the air defense command. A wrong phone number in an ad started it", false],
  ["If you add up all twelve days of the song, how many gifts are that?", "364, one for nearly every day of the year", false],
  ["In which country do many families eat fried chicken from KFC for Christmas?", "Japan", false],
  ["Who wrote the song \"White Christmas\"?", "Irving Berlin. It is from the film \"Holiday Inn\", 1942", false],
  ["The poinsettia is named after a man called Poinsett. From which country did he bring it?", "From Mexico, in 1828", false],
  ["In which year did Mariah Carey bring out \"All I Want for Christmas Is You\"?", "1994", false],
];
const CHRISTMAS = /\b(?:christmas|xmas|holiday|x mas)\b/;
const start = { easy: 0, all: 0 };
let asked = [];
/** Ten questions, and other ones the next time. The answers wait until somebody asks, because the children read along. */
function quiz(easy) {
  const list = easy ? QUIZ.filter(([, , child]) => child) : [...QUIZ.filter(([, , child]) => !child), ...QUIZ.filter(([, , child]) => child)], key = easy ? "easy" : "all";
  // For the grown-ups, some easy ones go in between, so that the children stay.
  const mixed = easy ? list : list.slice(0, 12).flatMap((each, i) => [each, list[12 + i]]);
  const ten = Array.from({ length: 10 }, (_, i) => mixed[(start[key] + i) % mixed.length]); start[key] = (start[key] + 10) % mixed.length;
  asked = ten;
  return `**Christmas quiz, ${easy ? "for the children" : "ten questions"}**\n\n${steps(...ten.map(([ask]) => ask))}\n\nTwo teams, one point each, and the losers do the dishes. Say **"answers"** when you are done, or "answer 3" for only one.`;
}
const ANSWERS = /^(?:(?:ok(?:ay)?|now|and|so|show|give|tell|read|whats|what is|what are|can (?:i|we) (?:see|have|get)|lets (?:see|have)|me|us|were done|we are done|the|all|please|is) )*answers?(?: (?:key|now|please|to|for|of|the|question|number|quiz|trivia|christmas|all|no|10|ten|questions))*(?: (\d{1,2}))?(?: please)?$/;
/** "Answers", or "whats the answer to number 3", after a quiz. */
function solved(said) {
  const hit = asked.length ? ANSWERS.exec(said) : null; if (!hit) return null;
  const one = Number(hit[1] ?? 0); if (one > asked.length) return null;
  return one ? `**${one}.** ${asked[one - 1][1]}.` : `${steps(...asked.map(([, answer]) => answer))}\n\nSay "more Christmas trivia" for the next ten.`;
}
const FILMS = `${dots("**The Polar Express** (2004): a night train to the North Pole. Calm and pretty", "**The Grinch** (2018): bright and quick, for small ones too", "**A Charlie Brown Christmas** (1965): only 25 minutes, good before bed", "**Rudolph the Red-Nosed Reindeer** (1964): the old one with the puppets", "**Arthur Christmas** (2011): how Santa really does it all in one night. Very funny", "**Klaus** (2019): beautifully drawn, warm, better from about 7")}`;
const OLDER = `${dots("**Home Alone** (1990): some slapstick and a few rude words", "**Elf** (2003): makes the whole room laugh", "**The Santa Clause** (1994): dad has to become Santa. It says things about Santa that a small believer may ask about", "**The Muppet Christmas Carol** (1992): Dickens with songs, and one ghost that is a little scary")}`;

const TABLE = [
  // --- "more christmas trivia", "trivia for kids christmas" ---
  [/\b(?:trivia|quiz|quizzes|riddle questions)\b/, /\b(?:answer to|who won|game show|app|download|jeopardy|trivia night at|near me)\b/,
    ({ said }) => CHRISTMAS.test(said) || /\bsanta\b/.test(said) ? quiz(/\b(?:kids?|child(?:ren)?|toddlers?|easy|little ones?|grand ?kids|\d+ ?(?:year|yr)s? olds?|son|daughter)\b/.test(said)) : null],
  [/\b(?:movies?|films?)\b/, /\b(?:theat(?:er|re)|cinema|near me|tickets?|playing (?:at|near)|showtimes?|write|hallmark|horror|scary|romantic|rom ?coms?|who (?:played|was|is)|what year|when (?:was|did)|name of|remember|called|soundtrack|action|adults? only|for adults|for me and my (?:wife|husband|girlfriend|boyfriend)|just us)\b/,
    ({ said }) => CHRISTMAS.test(said) && /\b(?:kids?|child(?:ren)?|family|toddlers?|little ones?|everyone|\d+ ?(?:year|yr)s? olds?|son|daughter|grand ?kids)\b/.test(said) ? `**From about 4 or 5 years**\n\n${FILMS}\n\n**From about 8, or with you next to them**\n\n${OLDER}\n\nWhere they stream changes every December. Ask me "where can I watch The Polar Express" and I look it up.` : null],
  [/\bwhite elephant\b|\byankee swap\b|\bdirty santa\b/, /\b(?:sale|store|near me|origin|history|hemingway|hills like)\b/,
    ({ said }) => /\b(?:rules?|how (?:do|does|to)|play|work|steal\w*|what is|whats a)\b/.test(said) && !/\bideas?|gifts? for|bring|buy\b/.test(said)
      ? `Everyone brings one wrapped present, with no name on it, and draws a number.\n${steps("Number 1 picks a present and opens it, so that all can see it.", "Number 2 opens a new one **or** steals the one of number 1. And so on.", "Who was robbed opens a new one or steals from somebody else, but doesn't take the same thing right back.", "After its third steal a present is safe and stays where it is.", "At the very end number 1 may swap once, because they had no choice in the beginning.")}\n\nSay before which price is the limit, mostly 20 to 30 dollars, and if funny or useful things are wanted.`
      : `The best ones get stolen three times. Under 25 dollars:\n\n${dots("**A soft throw blanket.** Everybody laughs, and then everybody wants it", "**A tiny waffle maker**", "**Hot sauces, a set of three,** or a tin of really good popcorn", "**A phone stand or a long charging cable**", "**A card game** for the same evening", "**Lottery tickets in a coffee mug**", "**Funny:** a pillow with the boss's or grandpa's face, a toilet night light, a hat with a light in it, socks with the family dog")}\n\nNothing that needs a size, nothing with an inside joke that only two people get, and no old things, unless you all agreed on that. Shall I explain how the game goes?`],
  [/\b(?:games?|activit(?:y|ies)|something fun|things to do)\b/, /\b(?:near me|video|xbox|playstation|ps5|switch|nintendo|pc|online|football|basketball|nba|nfl|score|who (?:won|plays)|on tv|tickets?|chess|buy|gift|steam|android|iphone|app)\b/,
    ({ said }) => CHRISTMAS.test(said) && /\b(?:family|kids?|party|eve|everyone|guests?|group|grand ?kids|children|teens?|adults?|office|day)\b/.test(said) ? `None of these needs more than paper, and things from around the house:\n\n${dots("**Hum the carol.** One hums, the others guess. One point each, 30 seconds.", "**Saran wrap ball.** Little sweets and coins wrapped into a big ball of plastic wrap. Unwrap as fast as you can, until the next person rolls a double with two dice.", "**Who am I.** A sticky note on each forehead: Rudolph, the Grinch, uncle Bob. Only yes and no questions.", "**Left, right.** Someone reads a story with many \"left\" and \"right\" in it, and a present wanders around the circle each time. I can write you that story.", "**Cookie face.** A cookie on the forehead has to get into the mouth without hands.", "**Candy cane fishing.** One candy cane in the mouth, and four more hooked out of a bowl with it.")}\n\nFor something quieter, say "Christmas trivia" and I give you ten questions. Who is there, and how old is the youngest?` : null],
  [/\b(?:songs?|carols?|playlist)\b/, /\b(?:play|put on|lyrics|chords|piano|guitar|who (?:sang|sings|wrote)|spotify|write|words to|what year|sheet music|name of|sing (?:me|a|us)|download)\b/,
    ({ said }) => CHRISTMAS.test(said) && /\b(?:list|ideas?|good|best|which|what|some|popular|for (?:the|a|our|my)|playlist|need|classic)\b/.test(said) ? `**To sing together, most people know the words**\n\n${dots("Jingle Bells", "Silent Night", "Rudolph the Red-Nosed Reindeer", "We Wish You a Merry Christmas", "Deck the Halls", "Frosty the Snowman", "Joy to the World", "O Come, All Ye Faithful")}\n\n**To listen to while you cook**\n\n${dots("White Christmas, Bing Crosby", "The Christmas Song, Nat King Cole", "It's the Most Wonderful Time of the Year, Andy Williams", "Rockin' Around the Christmas Tree, Brenda Lee", "Jingle Bell Rock, Bobby Helms", "Feliz Navidad, José Feliciano", "Last Christmas, Wham!", "All I Want for Christmas Is You, Mariah Carey")}\n\nEnd with Silent Night and the lights off. That is the one people remember.` : null],
];

/** A quiz, films, games, songs or the gift swap, or null. */
export function familyEvening(text) {
  const said = plain(text); if (!said || said.length > 160 || /\b(?:essay|slides|translate|remind me|add|list called)\b/.test(said)) return null;
  const answers = solved(said); if (answers) return answers;
  for (const [sounds, not, answer] of TABLE) if (sounds.test(said) && !not.test(said)) { const words = answer({ said }); if (words) return words; }
  return null;
}
