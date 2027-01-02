/**
 * WORD-REAL-1: other words for the words people ask about most. The big dictionary
 * sorts by every meaning a word can have, so "boat" gave gravy boats and "said" gave
 * "aforesaid". Written for Athena, plain ones first. In English.
 * A line: word | words / another meaning: words
 */
const LINES = `
said | stated, told, replied, answered, explained, mentioned, remarked, added, claimed, admitted, whispered, shouted
say | state, tell, speak, mention, express, remark, declare, claim, announce
says | states, tells, mentions, explains, claims, remarks, adds, declares
asked | questioned, inquired, requested, wondered, begged, demanded
ask | question, inquire, request, invite, beg, demand
told | informed, notified, advised, let know, explained to, warned
tell | inform, let know, notify, explain, describe, reveal, advise
talk | speak, chat, converse, discuss, gossip, babble / a talk: conversation, discussion, speech, lecture
good | great, fine, excellent, nice, solid, pleasant, positive, superb, first-rate / a good person: kind, honest, decent, caring, moral / good at it: skilled, capable, able
great | excellent, wonderful, fantastic, superb, terrific, outstanding, amazing, remarkable / big: large, huge, vast
nice | kind, friendly, pleasant, lovely, warm, polite, sweet, agreeable, charming
bad | poor, awful, terrible, horrible, dreadful, lousy, unpleasant, harmful, atrocious / a bad person: wicked, mean, cruel, evil / food: rotten, spoiled
better | improved, finer, superior, greater, stronger, preferable / after an illness: recovered, well, healthier
best | finest, top, greatest, leading, ideal, first-rate, unrivaled
worst | poorest, lowest, least good, most awful
big | large, huge, giant, enormous, massive, great, vast, immense, sizable, gigantic, colossal / a big day: important, major, significant
large | big, huge, sizable, substantial, massive, vast, spacious, extensive
huge | enormous, giant, massive, immense, gigantic, vast, colossal, tremendous
small | little, tiny, mini, compact, slight, petite, minute, miniature / a small problem: minor, petty, trivial
little | small, tiny, slight, short, petite, minor
tiny | small, minute, miniature, microscopic, wee, teeny, minuscule
important | key, major, vital, main, essential, serious, crucial, critical, significant, notable
very | really, extremely, highly, truly, so, especially, deeply, terribly, exceedingly
really | truly, very, actually, honestly, genuinely, indeed, seriously
pretty | beautiful, lovely, cute, attractive, charming, good-looking, handsome / pretty good: quite, rather, fairly
beautiful | lovely, pretty, gorgeous, stunning, attractive, striking, graceful, elegant, exquisite, radiant
ugly | unattractive, unsightly, plain, hideous, unpleasant, grotesque
cute | sweet, adorable, lovable, charming, pretty, endearing
handsome | good-looking, attractive, striking, dashing, elegant
amazing | incredible, wonderful, astonishing, stunning, fantastic, remarkable, astounding, marvelous
awesome | amazing, incredible, fantastic, impressive, wonderful, breathtaking, awe-inspiring
wonderful | great, marvelous, lovely, delightful, fantastic, amazing, superb
perfect | flawless, ideal, faultless, spotless, impeccable, exact
happy | glad, cheerful, pleased, content, merry, joyful, delighted, thrilled, elated, overjoyed
sad | unhappy, down, blue, upset, gloomy, heartbroken, miserable, sorrowful, melancholy, dejected
angry | mad, upset, annoyed, cross, irate, furious, outraged, indignant, enraged, livid
mad | angry, furious, upset, irate, livid / out of one's mind: crazy, insane
tired | exhausted, weary, sleepy, worn out, drained, beat, fatigued / tired of it: fed up, bored
sleepy | drowsy, tired, dozy, half asleep, lethargic, somnolent
scared | afraid, frightened, terrified, fearful, spooked, anxious, petrified
scary | frightening, creepy, spooky, terrifying, alarming, chilling, eerie
nervous | anxious, worried, tense, uneasy, jittery, on edge, apprehensive
worried | anxious, concerned, uneasy, troubled, nervous, fretful, apprehensive
excited | thrilled, eager, enthusiastic, pumped, delighted, animated, exhilarated
exciting | thrilling, gripping, electrifying, stirring, exhilarating, rousing
confused | puzzled, lost, baffled, mixed up, bewildered, perplexed, muddled
confusing | unclear, puzzling, baffling, perplexing, bewildering, muddled
annoyed | irritated, bothered, cross, fed up, exasperated, vexed, peeved
annoying | irritating, bothersome, tiresome, maddening, aggravating, exasperating
upset | sad, hurt, troubled, angry, shaken, distressed, distraught
frustrated | annoyed, discouraged, fed up, exasperated, irritated, thwarted
surprised | amazed, shocked, astonished, startled, stunned, taken aback
lonely | alone, lonesome, isolated, friendless, forlorn, solitary
proud | pleased, satisfied, honored, gratified / too proud: arrogant, vain, conceited, haughty
jealous | envious, resentful, covetous, green-eyed, possessive
grateful | thankful, appreciative, obliged, indebted, touched
calm | peaceful, relaxed, quiet, composed, cool, serene, tranquil, placid
brave | courageous, fearless, bold, daring, heroic, valiant, gallant, intrepid
kind | caring, nice, gentle, thoughtful, warm, generous, considerate, compassionate, benevolent / a kind of: sort, type, variety
mean | unkind, cruel, nasty, hurtful, spiteful, malicious / to mean: intend, signify, suggest
rude | impolite, disrespectful, bad-mannered, insulting, blunt, discourteous, insolent
polite | courteous, respectful, well-mannered, civil, gracious, considerate
honest | truthful, sincere, open, frank, straightforward, trustworthy, candid
funny | hilarious, amusing, comical, humorous, witty, entertaining, laughable / odd: strange, weird, peculiar
fun | enjoyable, entertaining, amusing, lively / a good time: enjoyment, amusement, pleasure, merriment
boring | dull, tedious, dreary, uninteresting, tiresome, monotonous, humdrum
interesting | fascinating, engaging, intriguing, absorbing, gripping, compelling, thought-provoking
smart | clever, bright, intelligent, sharp, quick, brainy, wise, brilliant, astute / well dressed: stylish, elegant, neat
intelligent | smart, clever, bright, brilliant, sharp, brainy, knowledgeable, astute
clever | smart, bright, quick, sharp, ingenious, resourceful, shrewd
stupid | foolish, silly, dumb, senseless, unwise, idiotic, mindless
crazy | mad, insane, wild, nuts, absurd, ridiculous, outrageous, preposterous
weird | strange, odd, unusual, bizarre, peculiar, curious, eccentric
strange | odd, weird, unusual, peculiar, curious, bizarre, unfamiliar
different | unlike, other, unalike, distinct, diverse, varied, dissimilar
same | identical, equal, alike, matching, equivalent, unchanged
similar | alike, close, comparable, related, akin, analogous
easy | simple, effortless, painless, straightforward, a breeze, undemanding, uncomplicated
simple | easy, plain, basic, clear, straightforward, uncomplicated
hard | difficult, tough, challenging, demanding, tricky, strenuous, arduous / to the touch: solid, firm, stiff, rigid
difficult | hard, tough, challenging, tricky, demanding, complicated, arduous
fast | quick, rapid, speedy, swift, brisk, hasty, prompt, fleet
quick | fast, rapid, speedy, swift, brief, prompt, brisk
quickly | fast, rapidly, swiftly, speedily, promptly, briskly, in no time
slow | unhurried, sluggish, gradual, leisurely, plodding, lagging
slowly | gradually, bit by bit, unhurriedly, leisurely, steadily
rich | wealthy, well-off, prosperous, affluent, loaded, moneyed / food: creamy, heavy, filling
poor | needy, broke, penniless, hard up, disadvantaged, impoverished, destitute / of low quality: bad, weak, inferior
old | aged, elderly, ancient, senior / no longer new: worn, used, vintage, antique, outdated
young | youthful, juvenile, little, immature, junior, fresh
new | fresh, recent, modern, latest, brand-new, current, novel, original
strong | powerful, tough, sturdy, mighty, solid, robust, muscular, durable
weak | feeble, frail, delicate, faint, powerless, fragile, flimsy
healthy | fit, well, strong, sound, in good shape, robust / good for you: nutritious, wholesome
sick | ill, unwell, ailing, under the weather, poorly, nauseous
hungry | starving, famished, ravenous, peckish, empty
thirsty | dry, parched, dehydrated
full | packed, filled, crowded, loaded, crammed / after a meal: satisfied, stuffed
empty | bare, vacant, blank, hollow, unoccupied, void
busy | occupied, engaged, swamped, tied up, active, hectic, bustling
lazy | idle, inactive, unmotivated, slack, lethargic, indolent
hot | warm, boiling, burning, scorching, sizzling, sweltering, blistering / food: spicy, peppery, fiery
cold | chilly, cool, freezing, icy, frosty, frigid, bitter / a cold person: distant, unfriendly, aloof
cool | chilly, fresh, crisp / great: awesome, neat, stylish, hip
warm | mild, heated, toasty, lukewarm, balmy / a warm person: friendly, kind, caring
wet | damp, soaked, moist, soggy, drenched, dripping, sodden
dirty | filthy, grimy, messy, muddy, soiled, stained, unclean, grubby
clean | spotless, washed, tidy, fresh, pure, immaculate, pristine
messy | untidy, cluttered, dirty, disorganized, sloppy, chaotic, disheveled
loud | noisy, booming, deafening, thunderous, blaring, earsplitting
quiet | silent, hushed, still, peaceful, soft, soundless, muted / a quiet person: shy, reserved
bright | shining, brilliant, vivid, glowing, dazzling, radiant / a bright child: smart, clever
dark | dim, black, gloomy, shadowy, unlit, murky
delicious | tasty, yummy, mouthwatering, scrumptious, flavorful, delectable, savory
tasty | delicious, yummy, flavorful, appetizing, savory, palatable
cheap | inexpensive, low-cost, affordable, reasonable, a bargain / of poor make: shoddy, tacky
expensive | costly, pricey, high-priced, dear, overpriced, lavish
special | unique, exceptional, rare, particular, remarkable, extraordinary, distinctive
unique | one of a kind, special, unusual, rare, singular, matchless, distinctive
famous | well-known, celebrated, renowned, popular, legendary, acclaimed
popular | well-liked, favorite, in demand, trendy, widespread
normal | usual, ordinary, regular, typical, common, standard, everyday
common | usual, everyday, frequent, widespread, ordinary, familiar
safe | secure, protected, sheltered, harmless, out of danger, sound
dangerous | risky, unsafe, hazardous, harmful, threatening, perilous, treacherous
sure | certain, positive, confident, convinced, definite
right | correct, true, accurate, proper, fair, just
wrong | incorrect, mistaken, false, inaccurate, off, unfair, erroneous
true | real, correct, factual, accurate, genuine, valid
fake | false, phony, imitation, counterfeit, bogus, artificial, sham
real | genuine, actual, true, authentic, legitimate
many | a lot of, lots of, plenty of, several, numerous, countless, loads of
much | a lot, plenty, a great deal, loads
a lot, alot, lots | many, much, plenty, loads, tons, a great deal, a large number
some | a few, several, a number of, a bit of, various
enough | plenty, sufficient, ample, adequate
always | forever, constantly, every time, at all times, continually, invariably
often | frequently, regularly, many times, a lot, repeatedly
sometimes | at times, now and then, once in a while, occasionally, from time to time
never | not ever, at no time, not once, under no circumstances
usually | normally, mostly, generally, as a rule, typically, ordinarily
now | right away, currently, at the moment, at present, today, immediately
soon | shortly, before long, in a little while, any minute, presently
because | since, as, due to, owing to, for the reason that, thanks to
but | however, yet, though, still, although, on the other hand, nevertheless
however | but, yet, still, though, even so, on the other hand, nevertheless, nonetheless
also | too, as well, besides, in addition, plus, moreover, furthermore
and | plus, as well as, along with, together with, in addition to
so | therefore, thus, as a result, that's why, hence, consequently
therefore | so, thus, as a result, hence, consequently, for that reason
maybe | perhaps, possibly, could be, it may be, conceivably
like | enjoy, love, be fond of, care for, appreciate, adore / the same as: similar to, such as, as if
love | adore, cherish, treasure, be fond of, be crazy about / the feeling: affection, devotion, tenderness, passion
hate | dislike, can't stand, despise, loathe, detest, resent, abhor
want | wish for, would like, desire, crave, long for, need, yearn for
need | require, must have, want, depend on, call for / a need: requirement, necessity
think | believe, feel, suppose, guess, consider, reckon, reflect, ponder
know | understand, realize, be aware of, be sure of, recognize, be familiar with
understand | get, see, grasp, follow, realize, comprehend, figure out
remember | recall, recollect, think back to, keep in mind, retain, reminisce
forget | overlook, miss, neglect, lose track of, leave behind
see | notice, spot, watch, look at, observe, view, witness, glimpse
look | glance, gaze, stare, peek, watch, observe, glimpse / to seem: appear, seem / the looks: appearance, style
watch | look at, observe, view, follow, keep an eye on, monitor
hear | listen to, catch, pick up, overhear, learn
go | leave, travel, move, head, proceed, set out, depart
went | left, traveled, moved, headed, walked, drove, set out, departed
come | arrive, approach, show up, get here, appear, turn up
leave | go, depart, set off, head out, exit, take off, abandon
walk | stroll, wander, march, stride, hike, step, saunter, amble
run | sprint, jog, dash, race, rush, hurry, bolt / to run a shop: manage, operate, lead
get | receive, obtain, gain, pick up, fetch, earn, acquire
got | received, obtained, gained, picked up, earned, acquired
give | hand, offer, provide, donate, present, grant, contribute
take | grab, pick up, seize, accept, carry, remove
make | create, build, produce, prepare, form, craft, construct
made | created, built, produced, prepared, formed, crafted, constructed
do | carry out, perform, complete, handle, finish, accomplish
use | employ, apply, make use of, operate, work with, utilize
show | display, present, reveal, demonstrate, point out, exhibit / a show: program, performance, series
find | discover, locate, come across, track down, spot, detect
try | attempt, test, have a go, strive, aim, endeavor
help | assist, aid, support, lend a hand, back up, serve / the help: assistance, relief
helped | assisted, aided, supported, guided, backed up, contributed to
start | begin, open, launch, get going, set off, kick off, commence, initiate
end | finish, stop, close, conclude, wrap up, terminate / the end: ending, finale, conclusion
finish | complete, end, wrap up, conclude, finalize
stop | quit, end, halt, pause, cease, discontinue
change | alter, adjust, modify, switch, vary, transform / a change: shift, adjustment, difference
fix | repair, mend, correct, patch up, restore, resolve
break | smash, crack, shatter, snap, split, fracture / a break: pause, rest, recess
eat | have, dine, snack, munch, devour, consume
cry | weep, sob, tear up, bawl, whimper, wail
laugh | giggle, chuckle, crack up, snicker, cackle, guffaw
smile | grin, beam, smirk
hit | strike, punch, slap, bang, knock, whack / a hit: success, smash
fight | battle, argue, struggle, brawl, clash, quarrel
argue | quarrel, disagree, bicker, debate, fight, dispute
work | labor, toil, slave away, do a job / the work: job, task, duty, employment / to work well: function, run, operate
worked | labored, toiled, served, was employed, operated
buy | purchase, get, pick up, shop for, acquire
sell | trade, offer, market, deal in, vend
job | position, work, occupation, profession, career, role, post / a task: duty, chore, assignment
career | profession, occupation, line of work, vocation, calling
boss | manager, supervisor, chief, head, leader, superior
team | group, crew, squad, unit, staff, side
managed | ran, led, directed, oversaw, supervised, handled, coordinated, administered
led | guided, directed, headed, ran, steered, spearheaded, oversaw
responsible for | in charge of, accountable for, handling, overseeing, managing
created | made, built, designed, developed, produced, launched, established
improved | raised, boosted, strengthened, upgraded, enhanced, refined, streamlined
experienced | skilled, seasoned, practiced, trained, veteran, expert, accomplished
hardworking, hard working, hard-working | diligent, dedicated, industrious, committed, tireless, conscientious
problem | trouble, issue, difficulty, challenge, snag, complication, dilemma
idea | thought, plan, suggestion, concept, notion, insight
answer | reply, response, solution, explanation
question | query, inquiry, issue
mistake | error, slip, blunder, oversight, mix-up, fault
chance | opportunity, possibility, shot, odds, likelihood
goal | aim, target, objective, purpose, ambition
thing | object, item, article, matter, something
things | objects, items, belongings, stuff, matters
stuff | things, items, belongings, gear, material
people | persons, folks, humans, individuals, the public
person | human, individual, somebody, human being, character
man | guy, fellow, gentleman, male, gent
woman | lady, female, gal
child | kid, youngster, little one, boy, girl, youth
kid, kids | child, youngster, little one, youth
baby | infant, newborn, little one, tot
friend | buddy, pal, mate, companion, chum, confidant
mom, mother | mama, mommy, mum, parent
dad, father | papa, daddy, pop, parent
husband | spouse, partner, hubby
wife | spouse, partner, better half
family | relatives, relations, folks, kin, household, loved ones
house | home, place, residence, dwelling, abode
home | house, place, residence, dwelling, household, abode
car | vehicle, automobile, auto, ride, wheels
boat | ship, vessel, craft, yacht, canoe, ferry, sailboat
dog | pup, puppy, hound, pooch, mutt, canine
cat | kitty, kitten, feline, tomcat
food | meal, something to eat, groceries, grub, nourishment, cuisine
money | cash, funds, bucks, dough, currency, wealth
party | celebration, get-together, bash, gathering, festivity
trip | journey, outing, tour, voyage, vacation, getaway, excursion
story | tale, account, narrative, yarn, anecdote
place | spot, location, site, area, position
way | method, manner, path, route, means, approach
part | piece, section, portion, bit, segment, component
group | bunch, team, crowd, set, cluster, band
beginning | start, opening, outset, origin, dawn
thanks, thank you | many thanks, much obliged, I appreciate it, I'm grateful, cheers
sorry | I apologize, my apologies, forgive me, pardon me / the feeling: regretful, ashamed, remorseful
hello | hi, hey, good morning, greetings, howdy
goodbye | bye, farewell, see you, so long, take care
yes | yeah, yep, sure, of course, certainly, absolutely
no | nope, not at all, no way, by no means
okay, ok | all right, fine, sure, acceptable
passionate | enthusiastic, devoted, eager, intense, fervent, ardent
creative | imaginative, inventive, original, artistic, innovative
reliable | dependable, trustworthy, steady, consistent, faithful
dedicated | committed, devoted, loyal, hardworking, steadfast
motivated | driven, eager, determined, ambitious, inspired
organized | orderly, tidy, neat, structured, methodical, systematic
confident | sure of oneself, self-assured, bold, positive, assertive
stubborn | headstrong, hardheaded, unbending, obstinate, pigheaded, tenacious
shy | timid, quiet, bashful, reserved, withdrawn, introverted
loyal | faithful, true, devoted, steadfast, dedicated
selfish | self-centered, greedy, thoughtless, egotistical
fat | overweight, heavy, large, chubby, plump, stout, obese
skinny, thin | slim, slender, lean, slight, bony, lanky
tall | high, towering, lofty, lanky
short | small, little, low, petite / not long: brief, quick, concise
long | lengthy, extended, drawn-out, prolonged
comfortable | cozy, relaxed, snug, at ease, pleasant
effective | successful, useful, powerful, productive, efficient
useful | helpful, handy, practical, worthwhile, valuable
impact | effect, influence, mark, impression, consequence
increase | raise, grow, boost, expand, rise, climb, heighten
decrease | lower, reduce, drop, shrink, lessen, cut, diminish
explain | describe, make clear, spell out, clarify, lay out, elaborate on
discuss | talk about, go over, debate, consider, deliberate
provide | give, supply, offer, deliver, furnish
ensure | make sure, guarantee, secure, see to it
successful | thriving, winning, flourishing, prosperous, fruitful, accomplished
`;
/** word to its groups: [{about, words}], the first without `about` */
export const OTHERS = new Map(LINES.trim().split("\n").flatMap(line => {
  const [keys, rest] = line.split(" | "), groups = rest.split(" / ").map(group => { const [, about = "", words] = /^(?:([^:,]+): )?(.+)$/.exec(group); return { about, words: words.split(", ") }; });
  return keys.split(", ").map(key => [key, groups]);
}));
