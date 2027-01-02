/**
 * CARD-WORDS-1: "write a card for my moms 70th", "what do i write in a sympathy
 * card". On a real PC the small model answered that it had no details about the
 * mother, and "make it funny" got the same again. A card that says nothing
 * special about the person needs no model: the words are here, ours, ready to
 * copy. As soon as they tell her something about the person ("she loves her
 * garden") it is her model's turn, because then it can be about that.
 */
const flat = text => String(text ?? "").replace(/[’]/g, "'").replace(/\s+/g, " ").trim().replace(/[.!?\s]+$/, "");
export const WHO = {
  "mom|mum|mama|mother|mommy": "Mom", "dad|father|papa|daddy|pop": "Dad", "grandma|grandmother|nana|granny|gran|oma|abuela": "Grandma", "grandpa|grandfather|granddad|gramps|opa|abuelo": "Grandpa",
  "wife|husband|girlfriend|boyfriend|fiancee?|partner|spouse|hubby|wifey": "my love", "sister|sis": "Sis", "brother|bro": "Bro", "son": "my dear son", "daughter": "my dear daughter",
  "aunt|auntie|uncle|cousin|niece|nephew|friend|best friend|bff|neighbou?r|boss|manager|co-?worker|colleague|teacher|mother[- ]in[- ]law|father[- ]in[- ]law|sister[- ]in[- ]law|brother[- ]in[- ]law|grandson|granddaughter|godson|goddaughter|doctor|nurse|coach|babysitter|mailman|hairdresser|kid'?s? teacher|friends|parents|grandparents|neighbou?rs|teachers": "",
};
const PERSON = `(?:${Object.keys(WHO).join("|")})`;
// Each has warm ones, funny ones and short ones. {to} is "Mom, " or nothing, {n} the age.
export const CARDS = {
  round: {
    warm: ["{To}happy {n}th birthday!\n\n{n} years, and so many of the good things in my life began with you. Thank you for every meal, every phone call and every time you said it would turn out fine. It did.\n\nI hope this day is as full of love as you made ours.", "Happy {n}th, {to}with all my heart.\n\n{n} looks wonderful on you. I wish you health, long mornings with good coffee, and many people around your table who love you. I'm the first in line."],
    funny: ["{To}happy {n}th birthday!\n\nYou're not {n}. You're {k} with {r} years of experience.\n\nPlease blow out the candles quickly, the smoke alarm is new. I love you, and I'm very glad you're the original.", "Happy {n}th, {to}you made it!\n\nFrom now on you may say what you think, leave parties at eight, and blame everything on your age. So nothing changes.\n\nI love you. Save me a corner piece of the cake."],
    short: ["Happy {n}th birthday, {to}and thank you for all of it. I love you.", "{n} years of you: the world got lucky, and I got luckiest. Happy birthday{end}!"],
  },
  birthday: {
    warm: ["{To}happy birthday!\n\nI hope today brings you good company, something sweet, and at least one hour that belongs only to you. You give so much to everyone around you. Today it's your turn.\n\nI'm so glad you were born.", "Happy birthday, {to}from the bottom of my heart.\n\nMay the year ahead bring you health, a lot of laughter, and a few surprises of the good kind. Thank you for being exactly who you are."],
    funny: ["{To}happy birthday!\n\nAnother year older, and still not old enough to know better. That's what I like best about you.\n\nCake doesn't count today. I looked it up. Well, I decided it.", "Happy birthday, {to}\n\nYou're at the perfect age: old enough to have good stories, and young enough to make more of them. I'll bring the bail money.\n\nDon't count the candles. Enjoy the light."],
    short: ["Happy birthday, {to}I'm so glad you're in my life.", "One more trip around the sun, and you still shine. Happy birthday{end}!"],
  },
  // For a boss, a colleague, a neighbor: kind, and not too close.
  politebirthday: {
    warm: ["Happy birthday!\n\nThank you for your calm on the busy days, and for the good word at the right moment. It's noticed, more often than anyone says.\n\nI wish you a relaxed day, good company, and a healthy year ahead."],
    funny: ["Happy birthday!\n\nToday nobody may ask you a single question that starts with \"Do you have a minute?\"\n\nEnjoy the cake. We'll guard the last piece for you."],
    short: ["Happy birthday, and all the best for the year ahead!", "Wishing you a relaxed day and a year with good news in it. Happy birthday!"],
  },
  politechristmas: {
    warm: ["Happy holidays!\n\nThank you for this year, for your patience, your humor and your open door. It has been good to have you around.\n\nI wish you and your family some quiet days, good food, and a healthy start into the new year."],
    funny: ["Happy holidays!\n\nMay your inbox be empty, your out-of-office on, and your phone somewhere under the wrapping paper.\n\nThank you for a good year, and see you in the next one."],
    short: ["Happy holidays, and thank you for a good year together.", "Wishing you and your family calm days and a bright new year."],
  },
  christmas: {
    warm: ["{To}merry Christmas!\n\nWhat I like best about these days isn't under the tree. It's the people who sit around it, and you're one of them.\n\nI wish you calm evenings, warm feet, and a new year that is kind to you.", "Merry Christmas, {to}and thank you for this year, for the big things and the small ones nobody saw. I did.\n\nMay the lights be bright, the house be full, and the new year start gently."],
    funny: ["{To}merry Christmas!\n\nThis year I got you something you'll really use: me, at your table, eating your cookies.\n\nMay your lights untangle on the first try.", "Merry Christmas, {to}\n\nSanta checked his list twice, and we're both still on it. He must be getting old.\n\nWishing you good food, stretchy pants, and batteries for everything."],
    short: ["Merry Christmas, {to}and a gentle, happy new year.", "Warm lights, good food, and you in good health: that's my wish list. Merry Christmas{end}!"],
  },
  getwell: {
    warm: ["{To}I'm thinking of you.\n\nBeing sick is boring and hard, and you're allowed to say so. Rest as long as it takes. The dishes, the mail and the world can wait.\n\nTell me what would help: soup, a ride, or company that doesn't talk much. Get well soon."],
    funny: ["{To}get well soon!\n\nWe tried to have fun without you. It was terrible.\n\nDoctor's orders, from me: sleep, soup, bad television, and nobody may ask you where anything is."],
    short: ["Get well soon, {to}we miss you here. Rest, and let others do the work.", "Sending you soup, sleep and a big hug. Get well soon{end}!"],
  },
  sympathy: {
    warm: ["I'm so sorry for your loss.\n\nThere are no right words for this, so I won't look for them. I only want you to know that I'm thinking of you, today and in the weeks when it gets quiet.\n\nI'm here whenever you want to talk, and also when you don't.", "My heart is with you.\n\nSomeone who was loved so much leaves a big empty place, and nobody has to hurry to fill it. I remember them gladly, and I'd love to hear your stories whenever you want to tell them.\n\nI'm bringing dinner this week. Just tell me which day."],
    short: ["I'm so sorry. I'm thinking of you with love, and I'm here, also next month.", "With you in thought, and with a lot of love. I'm so sorry for your loss."],
  },
  thanks: {
    warm: ["{To}thank you, from my heart.\n\nYou didn't have to do it, and you did it anyway, and so kindly. It made a real difference to me, and I won't forget it.\n\nI hope I can do something for you one day.", "Thank you, {to}\n\nWhat you did was more than nice. It came at just the right time, and it made my day so much lighter. I'm lucky to know you."],
    funny: ["{To}thank you!\n\nYou've set the bar so high that everybody else now looks a little lazy. Me included.\n\nI owe you one. Please don't make me move a piano."],
    short: ["Thank you so much, {to}that was so kind of you.", "I noticed, I appreciate it, and I won't forget it. Thank you{end}!"],
  },
  thankteacher: {
    warm: ["Thank you for this year.\n\nYou do so much more than teach. You notice who is having a hard day, you explain it a third time, and you still smile at the end of the week. At home we hear your name a lot, and always with a good story.\n\nWe wish you a restful holiday. You've earned it."],
    funny: ["Thank you for spending every day with our child, and with twenty others at the same time. We manage one, and we have coffee.\n\nHave a quiet holiday. Very, very quiet."],
    short: ["Thank you for your patience, your ideas and your big heart. We're so glad you're the teacher.", "A good teacher is a present that lasts a lifetime. Thank you!"],
  },
  anniversary: {
    warm: ["{To}happy anniversary.\n\nIf I could go back to that day, I'd say yes again, only faster. You're my home, on the good days and on the ones with the broken dishwasher.\n\nThank you for choosing me, again and again. I love you."],
    funny: ["{To}happy anniversary!\n\nAnother year together, and we've still only lost each other in IKEA. I call that true love.\n\nI'd marry you again tomorrow. After breakfast."],
    short: ["Happy anniversary, {to}I'd choose you again every single day.", "Still you. Always you. Happy anniversary{end}!"],
  },
  couple: {
    warm: ["Happy anniversary to you both!\n\nIt's a joy to see two people who still laugh at each other's jokes after all this time. You make it look easy, and I know it isn't always.\n\nHere's to many more years, side by side."],
    funny: ["Happy anniversary!\n\nAll these years, and you still share one remote control. You should write a book.\n\nTo the two of you, with a lot of love."],
    short: ["Happy anniversary to two people who are even better together.", "To love, to patience, and to many more years. Happy anniversary!"],
  },
  wedding: {
    warm: ["Congratulations on your wedding!\n\nI wish you a marriage with a lot of laughter in the kitchen, patience on the long days, and somebody who always saves you the last bite.\n\nIt was a joy to see you two so happy. All my love."],
    funny: ["Congratulations!\n\nMay your love be modern enough to survive the times, and old-fashioned enough to last for ever. And may you agree on the thermostat.\n\nI'm so happy for you both."],
    short: ["To a lifetime of love and laughter. Congratulations!", "Two good people, one good decision. Congratulations to you both!"],
  },
  baby: {
    warm: ["Congratulations on your little one!\n\nThe nights are short now, and the feet are tiny, and one day you'll miss both. I wish the three of you health, sleep in small portions, and a lot of wonder.\n\nI'll bring dinner, hold the baby, and leave again before you're tired."],
    funny: ["Congratulations!\n\nYou've made a person. Very impressive. The first months are easy: just don't plan to sleep, eat or finish a sentence.\n\nI'm so happy for you, and I'll bring coffee."],
    short: ["Welcome to the world, little one. You chose wonderful parents.", "Ten little fingers, ten little toes, and one big love. Congratulations!"],
  },
  graduation: {
    warm: ["Congratulations, graduate!\n\nYou did it, with all the early mornings, the long nights and the days when it wasn't fun at all. I'm so proud of you, not only for the paper, but for the way you got there.\n\nGo and find out what makes you happy. I'll be cheering."],
    funny: ["Congratulations!\n\nYou now know everything. Please enjoy it, it lasts until the first day of work.\n\nI'm so proud of you."],
    short: ["You did it! I'm so proud of you.", "The hat flies, and so will you. Congratulations!"],
  },
  retirement: {
    warm: ["Happy retirement!\n\nAll those years, all those early mornings, and so many people whose day was better because you were there. Now the mornings belong to you.\n\nI wish you health, good plans, and no plans at all. You've earned both."],
    funny: ["Happy retirement!\n\nFrom now on every day is Saturday, and you're your own boss. Be strict: at least one nap a day.\n\nWe'll miss you. Mostly when the printer jams."],
    short: ["Happy retirement! The alarm clock is all yours, and so is the off button.", "Thank you for everything, and enjoy every free Monday."],
  },
};
const OCCASIONS = [
  ["sympathy", /\b(?:sympathy|condolences?|sorry for (?:your|their) loss|bereavement|funeral|(?:someone|somebody|who) (?:who )?(?:lost|died))\b/], ["getwell", /\bget[- ]?well\b|\bfeel better\b/], ["wedding", /\bwedding\b|\bgetting married\b|\bnewlyweds\b/], ["graduation", /\bgraduat\w+\b/], ["retirement", /\bretir\w+\b/],
  ["baby", /\b(?:new baby|baby shower|newborn|baby card|baby (?:boy|girl))\b/], ["anniversary", /\banniversary\b/], ["thanks", /\bthank(?:s|[- ]?you)\b/], ["christmas", /\b(?:christmas|xmas|holiday)\b/], ["birthday", /\b(?:birthday|b-?day)\b/],
];
const ROUND = /\b(?:her|his|my|the)?\s*(\d{2,3})(?:th|st|nd|rd)\b|\bturn(?:ing|s) (\d{2,3})\b/, TONE = [["funny", /\b(?:funny|funnier|humorous|joke|silly|laugh)\b/], ["short", /\b(?:short|shorter|one line|quick|brief|simple)\b/]];
// What may stand in such an ask; a word more, and the person is somebody her model should write about.
export const POLITE = /^(?:neighbou?rs?|boss|manager|co-?worker|colleague|teachers?|doctor|nurse|coach|babysitter|mailman|hairdresser)$/;
const SMALL = new RegExp(`\\b(?:write|make|create|give|help|come up with|draft|compose|what|do|should|can|could|would|will|to|i|you|we|me|us|my|our|the|a|an|his|her|their|for|in|on|inside|from|with|of|and|say|put|words?|message|text|note|cards?|birthday|b-?day|christmas|xmas|holiday|wedding|anniversary|sympathy|condolences?|get[- ]?well|thank[- ]?you|thanks|retirement|graduation|baby|new|newborn|shower|new year'?s?|please|pls|hey|ok|athena|need|want|some|something|nice|sweet|warm|lovely|heartfelt|funny|short|quick|simple|good|great|happy|turning|turns|is|whos|who's|old|years?|kid'?s|kids'?|son'?s|daughter'?s|dear|\\d{2,3}(?:th|st|nd|rd)?|someone|somebody|who|lost|parent|loved one|${Object.keys(WHO).join("|")})(?:'?s)?\\b`, "gi");
const ASK = /\bcards?\b|\b(?:write|say|put)\b.{0,30}\b(?:birthday|b-?day|\d0th)\b(?=.{0,20}\b(?:message|wish|card|text)\b)/i;

/** What kind of card they want, for whom and how, or null when there is more to it. */
function wanted(text, now) {
  const said = flat(text), low = said.toLowerCase(); if (!said || said.length > 120 || !ASK.test(said) || !/\b(?:write|make|create|draft|compose|say|put|words?|message|help|need|want|give|come up|cards? (?:for|to))\b/.test(low) || /\b(?:credit|gift|report|playing|business|id|flash|sim|sd|game|picture|image|design|print|draw)\b/.test(low)) return null;
  const round = ROUND.exec(low), age = Number(round?.[1] ?? round?.[2] ?? 0), kind = OCCASIONS.find(([, words]) => words.test(low))?.[0] ?? (age >= 10 ? "birthday" : now.getMonth() === 11 && now.getDate() < 27 ? "christmas" : ""); if (!kind || low.replace(SMALL, "").replace(/[^a-z0-9]/g, "")) return null;
  // "My son's teacher" is the teacher, and "my best friend's mom" is not my mom.
  const people = [...(/\b(?:for|to|my|our)\b.*/.exec(low)?.[0] ?? "").replace(/\bfrom\b.*/, "").matchAll(new RegExp(`\\b(${PERSON})(?:'?s)?\\b`, "gi"))].map(hit => hit[1]), who = people.at(-1) ?? "", name = people.length > 1 ? "" : Object.entries(WHO).find(([words]) => new RegExp(`^(?:${words})$`).test(who))?.[1] ?? "";
  const love = name === "my love", set = kind === "birthday" && age >= 30 && age % 10 === 0 && name && !love && !/^(?:my dear)/.test(name) ? "round" : kind === "thanks" && /teacher/.test(low) ? "thankteacher" : kind === "anniversary" && !love && who ? "couple" : /^(?:birthday|christmas)$/.test(kind) && POLITE.test(who) ? `polite${kind}` : kind;
  return { set, kind, name: kind === "sympathy" ? "" : name, age, tone: TONE.find(([, words]) => words.test(low))?.[0] ?? "warm" };
}
export const fill = (words, { name, age }) => words.replaceAll("{To}", name ? `${name[0].toUpperCase()}${name.slice(1)}, ` : "").replace(/\{to\}(\n|$)/g, (_, after) => name ? `${name}.${after}` : after).replaceAll("{to}", name ? `${name}, ` : "").replaceAll("{end}", name ? `, ${name}` : "")
  .replaceAll("{n}", String(age)).replaceAll("{k}", String(age >= 60 ? 30 : 21)).replaceAll("{r}", String(age - (age >= 60 ? 30 : 21)))
  // Without a name a sentence may now begin small, or end in a comma.
  .replace(/,\s*(\n|$)/g, ".$1").replace(/(^|\n)([a-z])/g, (_, before, letter) => before + letter.toUpperCase()).replace(/\b(\d*(?:0th|1th|2th|3th))\b/g, (all, n) => /^\d*(?:1[123]|0)th$/.test(n) ? n : n.replace(/(\d)th$/, (_, d) => d + ["th", "st", "nd", "rd"][d]));

const CHANGE = /^(?:(?:ok|and|now|please|nice|great|thanks|good|but|a bit|can you|could you|make|it|that|one|give|me|do|another|something|a|more|little|bit|too|is|its|it's|the|write|version|sound)[, ]+)*(funny|funnier|short|shorter|sweet|sweeter|warm|warmer|serious|less funny|silly|sillier|nicer|heartfelt|emotional|another|another one|different|one more|again|more)(?: (?:one|version|please|instead|card|and \w+))*$/i;
let last = null;
/**
 * The words for a card, or null when her model should write it.
 * @param {string} before the last thing asked, for "make it funny"
 * @param {boolean} sent false while the owner is still typing
 * @param {Date} now a card without an occasion is a holiday card in December
 */
export function cardWords(text, before = "", sent = true, now = new Date()) {
  let ask = wanted(text, now), turn = 0;
  if (!ask) {
    const change = last && before && flat(before) === last.asked ? CHANGE.exec(flat(text).toLowerCase())?.[1] : ""; if (!change) return null;
    const tone = /funn|sill/.test(change) ? "funny" : /short/.test(change) ? "short" : /sweet|warm|serious|less|nic|heart|emot/.test(change) ? "warm" : last.ask.tone;
    ask = { ...last.ask, tone }; turn = tone === last.ask.tone ? last.turn + 1 : 0;
  }
  const all = CARDS[ask.set][ask.tone] ?? CARDS[ask.set].warm, own = fill(all[turn % all.length], ask);
  if (sent) last = { asked: flat(text), ask, turn };
  const guess = /\b(?:christmas|xmas|holiday)\b/i.test(text) || ask.kind !== "christmas" || !wanted(text, now) ? "" : " I took it for a holiday card. Is it for a birthday? Then say *birthday card*, and who it is for.";
  const others = ["funny", "short", "warm"].filter(tone => tone !== ask.tone && CARDS[ask.set][tone]).map(tone => `*make it ${{ funny: "funny", short: "shorter", warm: "warmer" }[tone]}*`);
  return `${own.split("\n").map(line => line ? `> ${line}` : ">").join("\n")}\n\nSay ${others.join(", ")} or *another one*. ${ask.kind === "sympathy" ? "Did you know them? One small memory of your own is worth more than anything I can write." : "Or tell me one thing about the person, a hobby, a story you share, and I'll write it around that."}${guess}`;
}
