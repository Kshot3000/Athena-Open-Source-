// @ts-check
/**
 * EVERYDAY-TROUBLE-2: what anybody asks a minute later, in the talks of home-talks-broken.mjs: what it costs, who to call, whether one can do it
 * alone, where it comes from, and "it works again". No sums of money: they differ from town to town, and a wrong one is worse than none.
 */
const LEAD = "^(?:(?:so|ok|okay|and|but|well|oh|um) )*";
const form = words => new RegExp(`${LEAD}(?:${words})(?: (?:now|then|though|again|please|anyway|for that|for (?:it|this)))*$`);
const IT = "(?:it|that|this|them|one)";

export const LATER = {
  cost: form(`(?:is|will|would) ${IT} (?:be |going to be |gonna be |get )?(?:really |very |too |so )?(?:expensive|costly|cheap)|how (?:much|expensive) (?:will|does|would|is|do|are) (?:${IT}|a repair|the repair|they|a new one)(?: (?:be|cost|run|charge))?(?: me)?|whats ${IT} (?:going to |gonna )cost(?: me)?|what (?:will|does|would) (?:${IT}|a repair|they) (?:cost|charge)(?: me)?|(?:is ${IT}|would ${IT} be) (?:even |still )?worth (?:it|fixing|repairing|the money)|(?:should|do) i (?:just |have to |need to )?(?:buy|get) a new one|i (?:really )?(?:cant|cannot|dont) (?:really )?(?:afford|have (?:the |any )?money)(?: (?:for )?(?:${IT}|a new one|a repair))?|i(?:m| am) (?:broke|short on (?:money|cash))`),
  who: form(`who (?:do|should|can|would) i (?:even )?(?:call|ask|go to|talk to)(?: about ${IT})?|who (?:fixes|repairs|does) ${IT}|(?:do|will) i need (?:a |an )?(?:pro|professional|mechanic|plumber|electrician|technician|repair ?(?:man|person)|handyman|tow(?: truck)?|specialist)|should i (?:just )?(?:call|get) (?:a |an )?(?:pro|professional|mechanic|plumber|electrician|technician|repair ?(?:man|person)|handyman|tow(?: truck)?|someone|somebody)`),
  self: form(`can i (?:just )?(?:fix|do|repair|change|replace|clean) ${IT} (?:by )?(?:myself|on my own|alone|at home)|(?:is ${IT}|would ${IT} be) (?:hard|difficult|easy)(?: to (?:fix|do|repair|change|replace|clean))?(?: (?:myself|on my own))?|how hard is ${IT}(?: to (?:fix|do))?|is ${IT} something i can (?:fix|do)(?: (?:myself|on my own|alone))?|can i do anything myself`),
  why: form(`why(?: is ${IT}(?: (?:happening|doing that))?| does ${IT} (?:happen|do that)(?: to me)?| is this happening(?: to me)?| did ${IT} happen)?|what (?:causes|caused|is causing|could cause) ${IT}|whats (?:causing|wrong with) ${IT}|what (?:could|can|might) ${IT} be|what do you think (?:it is|${IT} is)|how (?:did|does) ${IT} happen|where does ${IT} come from|how come`),
  done: form(`(?:hey |yay |yes |wow )*(?:${IT} (?:worked|works|did it|did the trick|fixed it|helped|started|(?:is|are) (?:working|running|fixed|better|gone))|its (?:working|running|fixed|better|gone|on|cold|warm|hot)|i (?:fixed|got|did|found) ${IT}(?: (?:working|running|going|to work))?|got ${IT} (?:working|running|going|to work|fixed)|i feel (?:much |a lot |a bit )?better)`),
  unsure: form("i (?:dont|do not) (?:really |even )?know(?: (?:what|which|how|where)(?: (?:it is|it does|to do|one|to (?:even )?(?:start|begin)))?)?|(?:i have )?no (?:idea|clue)(?: where to (?:start|begin))?|(?:im |i am )?not (?:really )?sure|i cant tell|hard to (?:say|tell)"),
  soon: form("(?:ill|i will|im going to|im gonna|let me|lemme|going to) (?:go )?(?:try|do|check|look|see|have a look|take a look)(?: (?:at )?(?:it|that|this|those))?(?: (?:out|later|tonight|tomorrow|today|first|right now))?|(?:just )?(?:hold on|hang on|(?:one|give me a|just a|wait a) (?:sec|second|moment|minute)|brb)|(?:good|great) idea"),
  weeks: /^(?:(?:so|and|but|well) )*(?:(?:its|this has|thats|it has) (?:been )?(?:\w+ ){0,3}?)?(?:for|since) (?:a |the |last |about |over |like )*(?:few |couple (?:of )?|two |three |four |\d+ )?(?:week|month|year|weeks|months|years|summer|winter|spring|fall|forever|ages)(?: (?:now|already))?$/,
  busy: form(`i (?:really )?(?:dont|do not) have (?:the )?(?:time|energy|strength)(?: (?:for|to do) (?:${IT}|all (?:of )?that|any of that))?|(?:${IT}|that)s (?:too much|a lot)(?: (?:work|for me))?|i(?:m| am) too (?:tired|busy|lazy)(?: for (?:${IT}|all that))?`),
};

/** One line that opens the talk, and what comes after it. @type {[string, Record<string, string>][]} */
export const AFTER = [
  ["my car wont start", {
    cost: "It depends on which one it is, and the most likely one is the cheapest. A jump costs nothing, a battery is the small bill, a starter or an alternator the middle one. A fuel pump is the big one.\n\nSo test before you pay: a parts store checks the battery and the alternator for free. And for everything else ask for the price in writing before anyone starts, from two shops if it's more than a battery.",
    who: "First the free help: your car insurance or credit card, the number is on the back of the card, and AAA if you're a member. They come out, jump it, and tow it if that isn't enough.\n\nIs it at home? Then a mechanic who comes to you is mostly cheaper than tow plus shop. Tell them what it does when you turn the key.",
    self: "A jump and the clamps, yes. Also a new battery in most cars: two clamps and one bracket. Black off first, red off next, and the other way around when you put the new one in. Glasses on, no metal tool across both poles.\n\nStarter, alternator and fuel pump are for a shop, unless you've done that before.",
    why: "Mostly the battery: it gets weak after four or five years, and the first cold night shows it. Or something stayed on, a light, a charger, a door that wasn't quite shut. Short trips do it too, it never gets full.\n\nA clean battery that dies over and over is either not being charged, or something in the car drinks from it at night. A shop can measure which.",
    done: "There it goes, good. Now don't turn it off right away: drive half an hour, so the battery fills up. And get it tested this week, for free at a parts store. Once it has let you down, it mostly does it again, and never at a good time.",
    unsure: "Then let's find out, it takes a minute. Sit in it, foot on the brake, turn the key, and only listen.\n\nA row of quick clicks: the battery. One single clunk: the starter. It goes round and round without catching: fuel or spark. Nothing at all: look at the clamps on the battery. Which one do you hear?",
    busy: "Then hand it over. Call the number on your insurance card, say \"it won't start\" and where it stands. They come, and you can do something else meanwhile. How do you get where you need to be today?" }],
  ["my fridge isnt cold", {
    cost: "A seal, a fan or a start relay are small repairs. The compressor is the big one, and there the rule helps: more than half of a new fridge, or over ten years old, then put the money into a new one.\n\nMoney is tight? Look for refurbished ones with a guarantee, and ask your power company, some give money back for a new one that uses less.",
    who: "An appliance repair person, not a plumber. Under warranty the maker first, the number is on the sticker inside. Renting? Then only the landlord.\n\nAsk three things on the phone: what does the visit cost, does it count toward the repair, and when can you come?",
    self: "Three things, yes: dust off the coils, thaw the ice, and a new door seal, those only press or screw in. Plug out for all of them.\n\nAnything with the compressor or the cooling pipes isn't yours to open, there's gas in there under pressure.",
    why: "Most often because air or heat can't move: dust on the coils, a door that doesn't close, food in front of the vent, or ice behind the wall. After that come the small parts, the fan and the relay. Only last the compressor.\n\nIt's also just slower for a day after a big shopping trip, or in a hot kitchen.",
    done: "Good. Put a thermometer in a glass of water inside and look tomorrow: 37 to 40 degrees is right. And go through the food once more, what was warm for over two hours still has to go, even if it's cold again now.",
    unsure: "Then look at two things: open it, does the light come on? And put your hand into the freezer, is the ice still hard?\n\nNo light: plug and breaker. Ice hard but the fridge warm: ice or the fan in between. Everything warm with light: coils, or the compressor. What do you find?",
    busy: "Then only the food today: into a cooler with ice from the store, door of the fridge closed. That buys you a day. And one call to a repair person while you do something else." }],
  ["my washer wont drain", {
    cost: "Most of the time nothing, it's the filter. A pump or a lid switch is a small to middle repair. The control board is the expensive one, and then a new machine is mostly smarter.\n\nAlways ask whether the visit counts toward the repair. And over ten years old with a big bill: no.",
    who: "An appliance repair person. A plumber only if the water backs up in the sink or the tub too, then it's the pipe and not the machine. Under warranty the maker, renting the landlord.",
    self: "Filter, hose and the seal around the door, yes, with the plug out and a pan under it. A lid switch too, if you like screwdrivers: it's two screws and one plug.\n\nThe pump is possible but wet. Leave it to somebody if you'd have to lay the machine on its side alone.",
    why: "Small things wander: coins, hairpins, a baby sock, a label from a jar. They sit in the filter or in front of the pump. Too much soap does it too, the foam keeps it from pumping.\n\nSo pockets empty, small socks in a net bag, and half the soap you've used so far.",
    done: "Good, that saved you a repair visit. Run it once empty and hot to flush the rest out. And put the filter on your calendar, every two or three months. It's two minutes then, and not a flood.",
    unsure: "Then start only *Drain* and put your ear to it. It hums and no water goes: something's stuck in front of the pump. Quiet: the door switch, or the pump itself. Water goes, but slowly: the hose or the pipe in the wall. Which one is it?",
    busy: "Then only get the wet things out, so they don't smell, and close the door. The water can stand until tomorrow, it doesn't hurt anything." }],
  ["my dryer isnt heating", {
    cost: "Lint costs nothing, and that's it most of the time. The little fuse and the heating element are small repairs, dryers are simple machines. So fixing one is mostly worth it, also at ten years and more.",
    who: "An appliance repair person. With a gas dryer it has to be one who does gas. And for lint deep in the wall pipe there are people who clean only dryer vents, that's worth it for a long pipe or one over the roof.",
    self: "Lint, hose, flap, breaker: yes. On an electric one the fuse at the back too, if you have a meter: plug out, back panel off. Take a photo before you pull any cable.\n\nGas dryer: everything but the lint is for somebody who's trained.",
    why: "Heat that can't get out. Lint closes the hose, it gets too hot inside, and a small fuse goes to protect your house. That's why a new fuse alone doesn't last, the lint has to go first.",
    done: "Good. Now keep it that way: the screen after every load, and the hose and the flap outside twice a year. That saves power, and it's the best thing you can do against a dryer fire.",
    unsure: "Then run it empty for five minutes on hot and open the door. Cold inside: the breakers, then the fuse. Warm: then it's the air, go outside and look whether the flap blows open. What do you feel?",
    busy: "Then hang it up for today, shirts on hangers, a fan on it. And only pull the plug and the lint screen. The hose can wait for the weekend, but don't run it until then if it smelled hot." }],
  ["my heat isnt working", {
    cost: "Batteries, filter and breaker cost next to nothing, so those first. An igniter or a sensor is a normal repair, a board or a fan motor a larger one. A visit at night or on a Sunday costs a good deal more, so ask for both prices.\n\nMoney tight? Call **211**, they know who helps with heating where you live. There's also a federal program for it, LIHEAP.",
    who: "A heating company, the kind that does heating and air. Say right away if there's a baby, somebody old or somebody sick in the house, then you move up. Renting? The landlord, today and in writing, no heat in winter counts as urgent nearly everywhere.\n\nSmell gas? Then out of the house first, and call the gas company or 911 from there.",
    self: "Batteries, filter, breaker, the switch at the furnace and the little door on it: yes. The flame sensor some people clean themselves. Everything with the gas itself, no, and never bridge a switch that keeps turning it off. It does that for a reason.",
    why: "Most often a filter full of dust: it gets too hot inside and turns itself off. Then empty batteries in the thermostat, a breaker, and after that the igniter, which just wears out after some winters.",
    done: "Good, warm again. Change the filter now if you didn't, and put a reminder on it for every three months. And a working carbon monoxide alarm belongs near the bedrooms, press its button today.",
    unsure: "Then turn the thermostat up five degrees and go to the furnace. Listen for five minutes. Nothing at all: power, the switch or the breaker. A hum and clicking without a flame: the igniter. It starts and goes off again after a minute: the filter or the sensor. What does it do?",
    busy: "Then only two things: filter out, and one call to a heating company. Do that one now, they fill up quickly in the cold. Everybody into one room tonight, door closed." }],
  ["my ac isnt cooling", {
    cost: "Filter and a rinse for the outside box cost next to nothing. A capacitor is a small repair. A leak or the compressor is a big one, and with a unit over ten or twelve years old get a price for a new one next to it.\n\nSomebody only wants to refill the coolant? It doesn't get used up, so ask where the leak is.",
    who: "A heating and air company with a license, coolant is only for those. Renting? The landlord, in writing. Get two prices if it's more than a small part, and don't sign a new system on the first hot evening.",
    self: "Filter, breaker, leaves and dirt off the outside box, and the little drain hose: yes, power off first. The capacitor looks easy and can still shock you hard after it's off, so leave that one. Coolant is never for yourself.",
    why: "It has to breathe. A full filter inside or dirt and grass outside, and it can't get rid of the heat, or it ices up. After that come the capacitor, which dies on the hottest days, and a slow leak.",
    done: "Good. Set it to 78 when you're home, that's easier on it and on the bill. And the filter every month as long as it's hot.",
    unsure: "Then hold your hand to the vent inside, and then look at the box outside. Cool air but not much: the filter. Warm air and the fan outside stands still: the capacitor. Everything runs and it's still warm: dirt, or the coolant. What do you find?",
    busy: "Then only the filter, two minutes. Curtains closed on the sunny side, fan on you, cold water. And one call to a company, early in the morning." }],
  ["my printer wont print", {
    cost: "Repairing one is hardly ever worth it, a new simple one costs less than the visit. The ink is the expensive part. You print little? Then a black-and-white laser is the better buy: its toner doesn't dry up.\n\nFor now a library or a copy shop prints a page for small change.",
    who: "Nobody from an ad. Searching for \"printer support\" finds a lot of people who want into your computer. The real number is only on the maker's own page, or in the booklet.",
    self: "Yes, nearly all of it. Restart, clear the queue, clean the heads from its own menu, pull out stuck paper slowly in the direction it runs. Plug out before you reach inside, and with a laser wait, it gets hot.",
    why: "Mostly it has a new address in the WiFi, after a new router or a power cut, and the computer still looks for it at the old one. After that come dried ink, and one broken job that blocks the whole queue.",
    done: "Ha, you beat it. Print what you need right now, while it's in a good mood. If it forgets you again next week, a cable ends that for good.",
    unsure: "Then look at two things: is there a message on its display, and what does the computer say, *Offline* or an error? Read me both, word for word, and we have it.",
    busy: "Then don't. Send it to yourself as a PDF and have it printed at a library, a copy shop or a drugstore, many take it straight from your phone." }],
  ["my laptop is so slow", {
    cost: "Cleaning up costs nothing. A new battery for a phone or an SSD for a computer is a small fraction of a new device, and it feels like one. More memory too, if yours can be opened.\n\nOlder than about seven years, or no more updates? Then I'd save the money for a new one.",
    who: "A small repair shop with good reviews, or the maker's own. Save your files first and sign out of nothing you can't get back into. And never somebody who calls or pops up on the screen and says your computer is slow. That's a scam, always.",
    self: "Yes: restart, free space, fewer programs at start, updates. An SSD too, if yours opens with screws, there are videos for nearly every model. A phone battery I'd leave to a shop, they're glued in and can catch fire if you bend them.",
    why: "Too many programs that start along with it and never stop, and a disk that's nearly full. An old hard disk that still turns is the third one. On phones it's the battery: when it gets weak, the phone slows itself down so it doesn't die on you.",
    done: "Good, that was worth ten minutes. Restart it once a week, and keep a fifth of the space free. Then it stays like this.",
    unsure: "Then look with me. Windows: press Ctrl, Shift and Escape, and click on top of the columns. Which one is near 100 percent: processor, memory or disk? On a phone open *Settings, Storage.* How much is free? Tell me that number.",
    busy: "Then only restart it, really off and on, and go get something to drink. That's one minute, and it does half of it." }],
  ["im tired all the time", {
    cost: "The appointment is mostly covered as a yearly checkup, ask for the blood test in the same visit. No insurance? A community health center goes by what you earn, findahealthcenter.hrsa.gov shows the nearest one.",
    why: "Mostly too little sleep or bad sleep, and nobody believes that of themselves. Then too little iron, the thyroid, low B12, sugar, snoring with pauses, a low mood, or a medicine, above all for allergies, blood pressure and sleep.\n\nDid it start with something? A new pill, a new job, an illness?",
    done: "I'm glad. Hold on to what did it, and give it two more weeks before you change the next thing. Was it the sleep?",
    unsure: "Then write it down for three days, just three words each: when asleep, when up, and when the worst hour was. It mostly shows by itself. Worst in the morning points to the sleep, worst after lunch to food and coffee, always the same is for the blood test.",
    busy: "I know, and that's the trap. So only one thing: tonight to bed 30 minutes earlier, phone in another room. That takes no strength, it's less than what you do now." }],
  ["my roommate never cleans", {
    cost: "A cleaner split by two, every other week, costs each of you about as much as one evening out, and it saves the friendship. Too much? Then separate shelves and dishes, that's free.",
    why: "Mostly not out of spite. They truly don't see it, they have a different line for \"dirty,\" or they grew up with somebody who did it. And it always got done, by you. So as long as nobody says it, for them everything is fine.",
    done: "That's good to hear. Say so to them too, one sentence: \"The kitchen looks great, thanks.\" It works better than any plan on the fridge.",
    unsure: "Then begin with the one thing that annoys you the most. Is it the dishes, the bathroom, or the trash? One thing can be asked for, \"be cleaner\" can't.",
    busy: "Then don't do theirs either. Wash only what's yours, put the rest in a box by their door, without a note. And have the talk when you've slept." }],
  ["my husband wont help around the house", {
    cost: "Somebody who cleans twice a month costs less than a year of arguing. Not possible? Then make the work smaller: groceries to the door, paper plates on the worst day, ironing nothing.",
    why: "Mostly because it has always gotten done, and nobody sees the work that isn't left lying around. Many also think they do half: they count what they do, and don't know what you do. That's why the list together helps more than an argument, it's suddenly on paper.\n\nDid it always use to be like this, or did it start with a child or a new job?",
    done: "I'm really glad. Say thank you once, and then let it be normal. And don't correct how it's done, that's how it stays.",
    unsure: "Then take the thing that made you angry this week, just that one. What was it? We'll make one sentence out of it that isn't an attack.",
    busy: "Exactly, and that's the sentence to say: \"I can't do all of this any more. I'm at my end.\" Not the list, not the dishes, only that, and then wait for what comes back." }],
  ["i have a presentation tomorrow", {
    why: "Because your body takes many eyes on you for danger. Heart, hands, dry mouth, that's all strength for running away, and it means nothing about how good you are. It drops by itself after about two minutes, if you go on.",
    done: "See? I knew it. Remember that feeling, it's the best thing against the next one. How was it, did somebody say something afterwards?",
    unsure: "Then tell me only this: who's sitting there, and what should they do or know afterwards? That's enough for the one sentence, and the rest hangs on it.",
    busy: "Then the short way, twenty minutes: one sentence that should stay. Three points on a card. The first two sentences said aloud three times. That's enough, and it beats two hours of slides." }],
  ["i have bad breath", {
    cost: "A tongue scraper and floss cost next to nothing. A cleaning at the dentist is mostly covered by dental insurance, twice a year. Without insurance, dental schools do it for a fraction.",
    self: "Yes, in most cases: tongue, floss, water. Only the hard yellow stuff at the gums comes off at the dentist, and that's where it often sits.",
    why: "Bacteria at the back of the tongue and between the teeth, they live on what's left there and make sulfur. At night the mouth dries out, that's why everybody has it in the morning. After that come coffee, garlic, smoking, gums, and medicines that make the mouth dry.",
    done: "Good! Keep the tongue in it every evening, it takes ten seconds, and it's what does most.",
    unsure: "You can test it: lick the inside of your wrist, wait ten seconds, smell it. Or pull floss between the back teeth and smell that. Nothing? Then others don't notice anything either." }],
  ["i cant focus", {
    why: "Mostly because the thing is too big or too dull, and the phone is nearer. Then come too little sleep, worry, hunger, and too much at once. None of that is weakness.\n\nHas it been like this since school, in everything? Then it's worth having somebody look for ADHD, grown-ups have that too.",
    done: "Good! Stop while it's going well and write down the very next step. Then the start is easy tomorrow.",
    unsure: "Then take the thing that has been sitting in your stomach the longest. What's the smallest piece of it, one you could do in two minutes? Just that one, and then look again.",
    busy: "Then rest for real, twenty minutes lying down, without the phone. Tired and staring at it gets you nothing. After that one small piece." }],
  ["my house is a mess", {
    cost: "One big cleaning by somebody else is mostly paid by the hour, and three hours do a lot. Free: a friend, music, and the same thing at their place next week.",
    who: "For once: a cleaning service, ask for a one-time deep clean. For too much stuff, a professional organizer, or the friend who likes throwing things out. And for a full basement a junk removal company.",
    why: "Because life was louder than the dishes. Work, kids, being ill, a bad month. And things without a place of their own wander. A mess says where your strength went, not who you are.",
    done: "Look at it for a moment before you go on. That was you. And now sit down for ten minutes, that's part of it.",
    unsure: "Then the kitchen sink. Empty it, wash it, done. Everything else looks better from there. Shall I keep the time? Say *set a timer for 20 minutes.*",
    busy: "Then five minutes, no more: one trash bag, only trash. After that you're allowed to stop, and that's meant seriously." }],
  ["my shoes stink", {
    cost: "Baking soda, soap, and new insoles, all of it small change. Good shoes you can also have cleaned, and that's worth it before you throw out a pair you love.",
    why: "Feet have more sweat glands than nearly any other place, and in a closed shoe bacteria live off that. The smell sits in the insole and not in the leather. So one pair every day never gets dry, and that's all it takes.",
    done: "Good. And from now on never the same pair two days in a row, then it stays that way.",
    unsure: "Smell it in the morning, before you put them on: do the shoes smell, or only the feet in the evening? Shoes: new insoles and baking soda. Feet: soap between the toes, and dry them." }],
  ["my plants keep dying", {
    cost: "Hardly anything: water less, and a pot with a hole. A bag of fresh soil is enough for three plants. And cuttings are free, ask a friend for a piece of theirs.",
    why: "Nine times out of ten too much water. Roots need air, and in wet soil they rot, and then the leaves hang as if it were thirsty, so it gets even more. After that comes too little light, two steps away from the window is already half as bright.",
    done: "Good! The new leaf is the sign that counts. Now change nothing, plants love being bored.",
    unsure: "Then your finger goes into the soil, an inch deep. Wet, damp or dry? And how far is it from the window? With those two I can say a lot." }],
  ["my hair is falling out", {
    cost: "Waiting costs nothing, and after stress or a baby that's all it needs. Minoxidil without a brand name is a small monthly amount. The blood test goes with a normal checkup. Stay away from expensive shampoos and vitamins that promise hair, they mostly do nothing.",
    self: "You can be gentle with it, eat enough protein, and use minoxidil from the drugstore, not in pregnancy. Iron only after a blood test, too much of it does harm.",
    why: "Two big reasons. Either it runs in the family, then it gets thinner in certain places, slowly. Or the body had a shock two or three months ago, a fever, a birth, an operation, a strict diet, a hard time, then it falls everywhere and comes back. After that iron and the thyroid.\n\nWhat was two or three months ago?",
    done: "I'm glad. It'll look a bit wild at first, short new hairs at the hairline are exactly what you want.",
    unsure: "Then look in the mirror with light from above: is it thinner in one place, or everywhere? And take about 60 hairs between two fingers and pull gently. More than six in your hand, it's shedding, and that mostly stops by itself." }],
  ["i have a pimple", {
    cost: "Benzoyl peroxide and patches are cheap, and the store brand does the same. Expensive creams aren't better. If you need a skin doctor, ask for the medicine without the brand name.",
    self: "A deep one never, it gets worse and leaves a mark. One with a clear white head, if it really has to be: after a warm shower, clean hands, two cotton swabs, very gently. Nothing comes? Stop.",
    why: "A pore closes with fat and old skin, and bacteria live in it. Hormones turn it up, so before a period, in your teens, under stress. Not from dirt, and mostly not from chocolate. What does do it: thick creams, oil in the hair, and touching it.",
    done: "Good. The red mark that's left needs some weeks, that's normal. Sunscreen on it, or it gets dark.",
    unsure: "Is there a white head on it, or is it deep and hurts? White head: patch on it overnight. Deep: warm cloth, three times a day, and hands off." }],
  ["this chicken smells weird", {
    cost: "Throwing it out is cheaper than three days in bed. Take the receipt or a photo back to the store, most give the money back without a question.",
    tried: "Then out with it, and don't smell it again. Washed, cooked or spiced it doesn't get any better, what makes you sick stays in there.",
    why: "Bacteria, they make the smell and the slime. Mostly it got warm once, in the store, in the car or in a fridge that isn't cold enough. 40 degrees or less is right, have a look at yours.",
    done: "Good. Then wash your hands, and wipe the shelf where it was.",
    unsure: "Then you have your answer. If you have to think about it, it goes out. With meat, fish and chicken nobody has ever regretted that." }],
  ["my eyes are so dry", {
    cost: "Simple drops from the drugstore are enough, the store brand too. The warm cloth and the breaks cost nothing. New glasses or the doctor only if that doesn't help.",
    self: "Yes, mostly: breaks, drops, a warm cloth on the lids in the evening. No drops that promise to make red eyes white, those make it worse after some days.",
    why: "In front of a screen you blink only half as often, and then the tears dry up. Add heating, air conditioning, a fan, contact lenses, allergy pills, and getting older. Often three of those at the same time.",
    done: "Good. Keep the breaks anyway: every 20 minutes look 20 feet away for 20 seconds.",
    unsure: "Then watch when it comes. In the evening after the screen: blinking and breaks. In the morning: the lids, warm cloth. Only at work: the air there, a fan or a vent in your face." }],
  ["something is eating my tomatoes", {
    cost: "Hose, gloves and a flashlight are enough for most of it. A net against birds and squirrels and a piece of wire against rabbits are the next step. Sprays come last, not first.",
    who: "Your county's extension office, free and by people who know your area. Send a photo of the leaf, top and underside, and one of what you found.",
    why: "Young, soft, well-fed leaves taste best, and a garden is a set table. Too much fertilizer makes it worse, aphids love that. Plants that are thirsty get it first.",
    done: "Good, you won. Look under the leaves once a week, then the next ones don't get far.",
    unsure: "Then the damage tells it. Little holes: beetles. Whole leaves gone and dark crumbs: a caterpillar. Slime: snails. A clean cut at the bottom: cutworm or rabbit. A bite out of the tomato itself: squirrel or bird, they're thirsty. Which one fits?" }],
];

/** When the talk has nothing better. */
export const ANY = {
  soon: ["Good. I'm here, tell me what you find.", "Do that, take your time. I'm curious what comes out.", "Good. Come back and tell me how it went."],
  done: ["Good! That was you, not me.", "I'm glad. One thing less today."],
};
