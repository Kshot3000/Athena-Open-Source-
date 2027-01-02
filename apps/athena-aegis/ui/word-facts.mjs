/**
 * WORD-REAL-1: what the dictionary does not have and her small model gets wrong:
 * words that are no standard words, pairs people mix up, short forms, sayings,
 * the terms of grammar, and how well-known names are said. Written for Athena.
 */
const rows = (text, mark = "|") => text.trim().split("\n").map(line => line.trim().split(mark).map(each => each.trim()));
const table = text => new Map(rows(text).flatMap(([keys, ...rest]) => keys.split(",").map(key => [key.trim(), rest])));

/** "Is funner a word": said by many, and not for a letter. [what it is, what to write] */
export const LOOSE = table(`
ain't, aint | is said everywhere and is old, but it counts as casual | “isn't”, “am not” or “haven't”
irregardless | is used, and many take it for a mistake | “regardless”, which already says it
alot | is two words | “a lot”
gonna | is how “going to” sounds when it is said fast | “going to”
wanna | is how “want to” sounds when it is said fast | “want to”
gotta | is how “got to” or “have to” sounds when it is said fast | “have to”
kinda | is how “kind of” sounds when it is said fast | “kind of” or “rather”
lemme | is how “let me” sounds when it is said fast | “let me”
dunno | is how “don't know” sounds when it is said fast | “don't know”
y'all, yall | is a real word in the South, for more than one person | “all of you”
funner | is said, and not yet taken as standard | “more fun”
funnest | is said, and not yet taken as standard | “most fun”
conversate | is said, and not taken as standard | “converse” or “talk”
supposably | is not what people mean by it | “supposedly”
supposubly | is a misspelling | “supposedly”
expresso | is a common slip | “espresso”
ekspecially, expecially | is a common slip | “especially”
brang | is not standard | “brought”
brung | is not standard | “brought”
thunk | is a joke form | “thought”
goed | is not standard | “went”
eated | is not standard | “ate”
runned | is not standard | “ran”
swimmed | is not standard | “swam”
drived | is not standard | “drove”
buyed | is not standard | “bought”
teached | is not standard | “taught”
catched | is not standard | “caught”
hurted | is not standard | “hurt”
costed | is right only for working out a price | “cost”
bestest | is a playful form | “best”
worser | is not standard today | “worse”
worstest | is a playful form | “worst”
gooder | is not standard | “better”
badder | is right only for “tough” | “worse”
mines | is not standard for “mine” | “mine”
hisself | is not standard | “himself”
theirselves, themself | is used for one person, and is not taken by everyone | “themselves”
anyways | is casual | “anyway”
nother | stands only in “a whole nother”, which is casual | “another”
orientated | is fine in British English | “oriented” in American English
preventative | is right, and so is the shorter one | “preventive” is the more usual
flustrated | is a mix of two words | “frustrated” or “flustered”
libary | is a common slip | “library”
nucular | is a common slip | “nuclear”
prolly | is how “probably” is written in a chat | “probably”
cuz | is how “because” is written in a chat | “because”
tho | is how “though” is written in a chat | “though”
thru | is short for “through” on signs and in chats | “through”
ginormous | is a playful mix of “gigantic” and “enormous”, and the big dictionaries have it | “huge”
hangry | is a playful mix of “hungry” and “angry”, and the big dictionaries have it | “hungry and cross”
selfie | is a word since about 2012, and the big dictionaries have it | the same word
ok, okay | is right in both spellings | either one, and the same one all through
`);

/** Words that are mixed up: [[the words], [a rule for each]]. The ones that sound the same are in word-choice.mjs. */
export const PAIRS = [
  ["lay", "lie", "**lie** is what you do yourself: I lie on the bed, yesterday I lay there", "**lay** needs a thing you put down: lay the book on the table, yesterday I laid it there"],
  ["less", "fewer", "**fewer** is for what you can count: fewer cars, fewer days", "**less** is for what you can't count: less traffic, less time", "Money, time and distance take “less”: less than 10 dollars"],
  ["who", "whom", "**who** does something: who called?", "**whom** has something done to them: whom did you call?", "Try “he” or “him”. Where “him” fits, it is “whom”. In everyday talk “who” is fine for both"],
  ["i", "me", "Leave the other person out and listen: “I went to the store”, so “my wife and I went”", "“She gave it to me”, so “she gave it to my wife and me”"],
  ["a part", "apart", "**a part** is a piece of something: a part of the team", "**apart** means away from each other: we live far apart"],
  ["a lot", "alot", "It is always two words: **a lot**", "“Alot” is a misspelling. “Allot” means to hand out shares"],
  ["should have", "should of", "It is **should have**, or “should've” when it is said fast", "“Should of” only sounds like it and is never right. The same goes for could have and would have"],
  ["could have", "could of", "It is **could have**, or “could've” when it is said fast", "“Could of” only sounds like it and is never right"],
  ["would have", "would of", "It is **would have**, or “would've” when it is said fast", "“Would of” only sounds like it and is never right"],
  ["every day", "everyday", "**every day** says how often: I walk every day", "**everyday** means ordinary: everyday shoes"],
  ["all right", "alright", "**all right** is right everywhere", "**alright** is common, and looks casual in a letter"],
  ["any more", "anymore", "**anymore** means no longer: I don't smoke anymore", "**any more** asks for an amount: is there any more soup?"],
  ["into", "in to", "**into** goes inside: she walked into the room", "**in to** is two words that only meet: she came in to eat"],
  ["good", "well", "**good** tells about a thing or a person: a good book", "**well** tells how something is done: she sings well", "“I'm good” and “I'm well” are both fine when somebody asks how you are"],
  ["bring", "take", "**bring** comes here: bring it to me", "**take** goes away: take it to her"],
  ["can", "may", "**can** asks whether it is possible", "**may** asks whether it is allowed: may I come in?"],
  ["farther", "further", "**farther** is for distance: ten miles farther", "**further** is for everything else: further questions"],
  ["among", "between", "**between** is for two, or for each one by itself: between you and me", "**among** is for a group: among friends"],
  ["advice", "advise", "**advice** is the thing: good advice. It sounds like “ice”", "**advise** is what you do: I advise you to wait. It sounds like “eyes”"],
  ["breath", "breathe", "**breath** is the thing: take a deep breath", "**breathe** is what you do: breathe in"],
  ["desert", "dessert", "**desert** is dry and sandy", "**dessert** is sweet and comes after dinner. It has two S's, like “so sweet”"],
  ["principal", "principle", "**principal** is the head of a school, or the main one", "**principle** is a rule you live by"],
  ["stationary", "stationery", "**stationary** means it stays where it is", "**stationery** is paper and envelopes, with an E like “envelope”"],
  ["complement", "compliment", "**compliment** is something nice you say", "**complement** is what goes well with something and makes it whole"],
  ["capital", "capitol", "**capital** is the city, the money and the big letter", "**capitol** is only the building"],
  ["borrow", "lend", "**borrow** is to get it for a while: may I borrow your pen?", "**lend** is to give it for a while: I lend you my pen"],
  ["elicit", "illicit", "**elicit** is to draw something out: elicit an answer", "**illicit** means not allowed by law"],
  ["ensure", "insure", "**ensure** is to make certain", "**insure** is to cover with an insurance"],
  ["emigrate", "immigrate", "**emigrate** is to leave a country", "**immigrate** is to come into one"],
  ["historic", "historical", "**historic** means important in history: a historic day", "**historical** means about the past: a historical novel"],
  ["economic", "economical", "**economic** is about the economy", "**economical** means it saves money"],
  ["sympathy", "empathy", "**sympathy** is feeling sorry for somebody", "**empathy** is feeling what they feel"],
  ["jealous", "envious", "**envious** wants what somebody else has", "**jealous** fears to lose what is theirs. In everyday talk it stands for both"],
  ["ironic", "coincidence", "**ironic** is the opposite of what you would expect: a fire station burns down", "**a coincidence** is two things that happen at once by chance"],
  ["i.e.", "e.g.", "**i.e.** means “that is”: the last month, i.e. December", "**e.g.** means “for example”: fruit, e.g. apples and pears"],
  ["imply", "infer", "**imply** is to hint at something", "**infer** is to work it out from a hint"],
  ["amount", "number", "**number** is for what you can count: a number of people", "**amount** is for what you can't count: an amount of water"],
  ["sit", "set", "**sit** is what you do yourself: sit down", "**set** needs a thing: set the cup down"],
  ["gray", "grey", "Both are right. **gray** is usual in America, **grey** in Britain"],
  ["color", "colour", "Both are right. **color** is American, **colour** is British"],
  ["favorite", "favourite", "Both are right. **favorite** is American, **favourite** is British"],
  ["center", "centre", "Both are right. **center** is American, **centre** is British"],
  ["theater", "theatre", "Both are right. **theater** is American, **theatre** is British and stands in many names"],
  ["canceled", "cancelled", "Both are right. **canceled** is American, **cancelled** is British. “Cancellation” has two L's everywhere"],
  ["canceling", "cancelling", "Both are right. **canceling** is American, **cancelling** is British"],
  ["traveled", "travelled", "Both are right. **traveled** is American, **travelled** is British"],
  ["traveling", "travelling", "Both are right. **traveling** is American, **travelling** is British"],
  ["toward", "towards", "Both are right. **toward** is usual in America, **towards** in Britain"],
  ["judgment", "judgement", "Both are right. **judgment** is usual in America and in law, **judgement** in Britain"],
  ["donut", "doughnut", "Both are right. **doughnut** is the older one, **donut** the short one"],
  ["ok", "okay", "Both are right, and “OK” in capitals too. Keep to one of them in a text"],
  ["organize", "organise", "Both are right. **organize** is American, **organise** is usual in Britain"],
  ["realize", "realise", "Both are right. **realize** is American, **realise** is usual in Britain"],
  ["apologize", "apologise", "Both are right. **apologize** is American, **apologise** is usual in Britain"],
  ["check", "cheque", "In America it is **check** for both the look and the payment", "In Britain the payment is a **cheque**"],
  ["sneaked", "snuck", "Both are right. **sneaked** is the older one, and **snuck** is usual in America"],
  ["dived", "dove", "Both are right. **dove** is usual in America, **dived** everywhere"],
  ["hanged", "hung", "**hung** is for things: I hung the picture", "**hanged** is only for a person put to death that way"],
  ["worse", "worst", "**worse** compares two: worse than yesterday", "**worst** is the lowest of all: the worst day ever"],
  ["peak", "peek", "**peek** is a quick look", "**peak** is the top: a mountain peak, peak hours", "“Pique” is the one in “pique my interest”"],
  ["cite", "site", "**cite** is to name your source", "**site** is a place, or a website", "“Sight” is what you see"],
  ["lightning", "lightening", "**lightning** is the flash in the sky", "**lightening** is making something lighter"],
  ["wander", "wonder", "**wander** is to walk about", "**wonder** is to ask yourself"],
  ["quiet", "quite", "**quiet** means no noise", "**quite** means rather: quite good"],
  ["moral", "morale", "**moral** is about right and wrong", "**morale** is the mood of a group"],
  ["allude", "elude", "**allude** is to hint at something", "**elude** is to escape"],
  ["nauseous", "nauseated", "Both mean sick to the stomach. Strict writers use **nauseated** for how you feel and **nauseous** for what makes you sick"],
  ["simile", "metaphor", "**simile** says it is like something: as brave as a lion", "**metaphor** says it is something: he is a lion"],
  ["synonym", "antonym", "**synonym** means the same: big and large", "**antonym** means the opposite: big and small"],
  ["acronym", "abbreviation", "**abbreviation** is any short form: Dr., etc.", "**acronym** is one you say as a word: NASA"],
  ["adjective", "adverb", "**adjective** tells about a thing: a quick dog", "**adverb** tells how something is done: it runs quickly"],
  ["raise", "rise", "**raise** needs a thing: raise your hand", "**rise** happens by itself: the sun rises"],
];

/** Short forms: what the letters stand for, and a word more where it helps. */
export const SHORT = table(`
asap | as soon as possible
hbu | how about you
iykyk | if you know, you know
fr | for real
rly | really
smth | something
tysm | thank you so much
ty | thank you
np | no problem
gg | good game
hmw | how might we
sos | nothing | It was picked because it is easy to send in Morse code: three short, three long, three short. “Save our souls” came later.
hoa | homeowners association | It looks after a neighborhood and collects fees.
mri | magnetic resonance imaging | It makes pictures of the inside of the body with magnets, without X-rays.
ct | computed tomography | It makes pictures of the inside of the body from many X-rays.
ekg, ecg | electrocardiogram | It draws the beat of the heart.
icu | intensive care unit
er | emergency room
cpr | cardiopulmonary resuscitation | It keeps the blood moving when a heart has stopped.
otc | over the counter | You need no prescription for it.
adhd | attention deficit hyperactivity disorder
ptsd | post-traumatic stress disorder
ocd | obsessive-compulsive disorder
hiv | human immunodeficiency virus
covid, covid-19 | coronavirus disease | The 19 is the year 2019.
dna | deoxyribonucleic acid
bmi | body mass index
ira | individual retirement account | It is for saving for when you retire.
hsa | health savings account
fsa | flexible spending account
msrp | manufacturer's suggested retail price
n/a, na | not applicable, or “not available”
w/o | without
w/ | with
b/c | because
qr, qr code | quick response
swat | special weapons and tactics
vip | very important person
ufo | unidentified flying object
iq | intelligence quotient
ai | artificial intelligence
phd | “philosophiae doctor”, Latin for “doctor of philosophy” | It is the highest degree, in any subject.
mba | master of business administration
ged | General Educational Development | It is a test that stands for a high school diploma.
sat | nothing today | It began as “Scholastic Aptitude Test”.
ba | bachelor of arts
bs | bachelor of science
cv | “curriculum vitae”, Latin for “the course of life” | It is a resume.
http | hypertext transfer protocol
jpeg, jpg | Joint Photographic Experts Group
sms | short message service
sim | subscriber identity module
pc | personal computer
tv | television
suv | sport utility vehicle
mph | miles per hour
rpm | revolutions per minute
ac, a/c | air conditioning
bbq | barbecue
blt | bacon, lettuce and tomato
bc, b.c. | before Christ | “BCE” counts the same years.
ad, a.d. | “anno Domini”, Latin for “in the year of the Lord” | “CE” counts the same years.
bce | before the common era
ce | common era
usa | United States of America
uk | United Kingdom
eu | European Union
un | United Nations
rsvp | “répondez s'il vous plaît”, French for “please reply” | Say whether you are coming.
diy | do it yourself
fyi | for your information
eta | estimated time of arrival | It is when somebody gets there.
etd | estimated time of departure
tba | to be announced
tbd | to be decided
tbc | to be confirmed
faq | frequently asked questions
ps, p.s. | postscript, “written after” | It is a line under a letter that was finished.
etc, etc. | “et cetera”, Latin for “and the rest”
ie, i.e. | “id est”, Latin for “that is” | It says the same thing in other words.
eg, e.g. | “exempli gratia”, Latin for “for example”
am, a.m. | “ante meridiem”, Latin for “before noon” | From midnight to noon.
pm, p.m. | “post meridiem”, Latin for “after noon” | From noon to midnight.
vs, vs. | “versus”, Latin for “against”
rip | rest in peace
byob | bring your own bottle | The host has no drinks for everyone.
bogo | buy one, get one
atm | automated teller machine, or “at the moment” in a chat
pin | personal identification number
ceo | chief executive officer | It is the head of a company.
cfo | chief financial officer
hr | human resources
pto | paid time off, or “please turn over” at the foot of a page
ooo | out of office
eod | end of day
eow | end of week
cob | close of business
eom | end of month, or “end of message”
cc | carbon copy | Everyone sees who else got the mail.
bcc | blind carbon copy | Nobody sees who else got the mail.
aka | also known as
nda | non-disclosure agreement | Who signs it keeps the secret.
llc | limited liability company
ssn | social security number
dob | date of birth
gpa | grade point average
gmo | genetically modified organism
spf | sun protection factor
lol | laughing out loud
lmao | laughing my (backside) off
rofl | rolling on the floor laughing
idk | I don't know
idc | I don't care
btw | by the way
tbh | to be honest
smh | shaking my head | Somebody can't believe it.
imo | in my opinion
imho | in my humble opinion
fomo | fear of missing out
omg | oh my God, or “oh my gosh”
brb | be right back
ttyl | talk to you later
nvm | never mind
hmu | hit me up | It means write to me or call me.
wyd | what are you doing
wya | where are you at
ily | I love you
jk | just kidding
ikr | I know, right? | Somebody agrees.
dm | direct message
tmi | too much information
irl | in real life
afk | away from keyboard
ngl | not gonna lie
istg | I swear to God
tldr, tl;dr | too long, didn't read | The short version follows.
goat | greatest of all time
yolo | you only live once
bff | best friends forever
rn | right now
wfh | working from home
ymca | Young Men's Christian Association
ywca | Young Women's Christian Association
nasa | National Aeronautics and Space Administration
fbi | Federal Bureau of Investigation
cia | Central Intelligence Agency
irs | Internal Revenue Service
dmv | Department of Motor Vehicles
cdc | Centers for Disease Control and Prevention
fda | Food and Drug Administration
fema | Federal Emergency Management Agency
osha | Occupational Safety and Health Administration
epa | Environmental Protection Agency
aarp | It was the American Association of Retired Persons, and now it is only the letters.
nato | North Atlantic Treaty Organization
nfl | National Football League
nba | National Basketball Association
mlb | Major League Baseball
nhl | National Hockey League
usb | Universal Serial Bus
gps | Global Positioning System
html | HyperText Markup Language
pdf | Portable Document Format
url | Uniform Resource Locator | It is the address of a web page.
cpu | central processing unit
gpu | graphics processing unit
ram | random access memory
wifi, wi-fi | nothing | It is only a name that was made up because it sounds like “hi-fi”.
vpn | virtual private network
led | light-emitting diode
scuba | self-contained underwater breathing apparatus
laser | light amplification by stimulated emission of radiation
radar | radio detection and ranging
`);

/** Sayings that are not in the dictionary, or stand there stiffly. */
export const SAYINGS = table(`
break a leg | Good luck, said to somebody before they go on stage.
bite the bullet | To do something unpleasant at last, because it has to be done.
once in a blue moon | Very rarely.
it's raining cats and dogs, raining cats and dogs | It is raining very hard.
costs an arm and a leg, cost an arm and a leg, an arm and a leg | It is very expensive.
the ball is in your court | It is your turn to decide or to do something.
beat around the bush, beating around the bush | To talk without getting to the point.
when pigs fly | Never.
kill two birds with one stone | To get two things done with one effort.
the last straw, the straw that broke the camel's back | One small thing more, after many, that is too much.
cut corners, cutting corners | To do something cheaply or fast, and not well.
speak of the devil | The person you were talking about has just come in.
barking up the wrong tree | To look for the answer, or the one to blame, in the wrong place.
hit the nail on the head | To say exactly the right thing.
let sleeping dogs lie | To leave an old trouble alone.
burn bridges, burning bridges, burn your bridges | To leave in a way that you can't go back.
jump on the bandwagon | To do something because everyone does it.
a blessing in disguise, blessing in disguise | Something that looked bad and turned out well.
don't count your chickens before they hatch | Don't rely on something before it has happened.
actions speak louder than words | What you do matters more than what you say.
the elephant in the room, elephant in the room | What everyone knows and nobody talks about.
throw in the towel | To give up.
call it a day | To stop working for today.
pull yourself together | To calm down and act sensibly again.
get out of hand, got out of hand | To get out of control.
back to the drawing board | To start again from the beginning, because it did not work.
better late than never | It is good that it happens at all, even late.
bite off more than you can chew | To take on more than you can manage.
by the skin of your teeth | Only just.
cry over spilled milk, don't cry over spilled milk | To be upset about what can't be changed any more.
every cloud has a silver lining | There is something good in every bad thing.
the best of both worlds | Two good things at once that usually don't go together.
on thin ice, skating on thin ice | To risk getting into trouble.
it takes two to tango | Both had a part in it.
a penny for your thoughts | Tell me what you are thinking.
the grass is always greener, the grass is always greener on the other side | What others have always looks better than your own.
add insult to injury | To make something bad even worse.
blow off steam, let off steam | To let your anger or your energy out.
give the benefit of the doubt, the benefit of the doubt | To believe somebody although you are not sure.
in the same boat | With the same trouble as somebody else.
miss the boat | To be too late for a chance.
no pain no gain, no pain, no gain | You have to work hard to get something.
play it by ear | To decide as it comes, without a plan.
pull someone's leg, pulling my leg, pull my leg | To tell somebody something untrue for fun.
read between the lines | To see what is meant and not said.
see eye to eye | To agree.
sit on the fence | Not to take a side.
steal someone's thunder, steal my thunder | To take the attention somebody else should have had.
take it with a grain of salt, with a grain of salt | Not to believe all of it.
the tip of the iceberg, tip of the iceberg | The small part of a trouble that can be seen.
through thick and thin | In good times and in bad.
time flies | Time goes by quickly.
up in the air | Not decided yet.
wrap your head around, wrap your head around something | To understand something difficult.
you can't judge a book by its cover, don't judge a book by its cover | What something looks like does not tell you what it is.
go down the rabbit hole, down the rabbit hole, rabbit hole | To get deeper and deeper into something and lose track of time.
drop the ball | To make a mistake with something you were to take care of.
touch base | To talk shortly and see how things are.
circle back | To talk about it again later.
low hanging fruit, low-hanging fruit | What is easy to get or to do first.
move the needle | To make a real difference.
carpe diem | “Seize the day”, in Latin: make the most of today.
c'est la vie | “That's life”, in French: it is so, and there is nothing to be done.
je ne sais quoi | “I don't know what”, in French: something special that is hard to name.
que sera sera | What will be, will be.
hakuna matata | “No worries”, in Swahili.
quid pro quo | “Something for something”, in Latin: a favor for a favor.
break the ice | To say or do something that makes strangers relax with each other.
let the cat out of the bag | To tell a secret, often by mistake.
spill the beans | To tell a secret.
a dime a dozen | Very common, and so not worth much.
burn the midnight oil | To work late into the night.
on the fence | Not decided yet.
bless your heart | In the South: kind when somebody is hurt or helpful, and sometimes a polite way of saying “you poor fool”.
you can't have your cake and eat it too, have your cake and eat it too | You can't have both of two things that rule each other out.
touch grass | Get off the internet and go outside.
netflix and chill | Come over, and not for the film: it usually means sex.
getting ghosted, ghosted | Left without any answer by somebody you were in touch with.
ghosting, ghost someone, ghost somebody | To stop answering somebody without a word.
gaslighted, gaslit, gaslighted by someone | Made to doubt your own memory or mind by somebody who wants to control you.
gaslighting, gaslight someone | To make somebody doubt their own memory or mind, so that they are easier to control.
red flag, a red flag | A sign that something is wrong.
green flag | A sign that somebody or something is good for you.
love bombing | To flood somebody with attention and gifts, so that they are easier to control.
doomscrolling | To keep reading bad news on a phone and not be able to stop.
catfishing, catfish someone | To pretend to be somebody else online.
under the radar | Without being noticed.
out of the blue | With no warning.
hit the road | To leave.
get cold feet, cold feet | To become afraid just before something big.
butterflies in my stomach, butterflies in your stomach | The nervous feeling before something exciting.
cold turkey | To stop a habit all at once.
face the music | To take what comes after something you did.
kick the bucket | To die. It is a joking way to say it.
let bygones be bygones | To forgive what is past and not speak of it again.
long story short | To tell only the main thing.
off the hook | Free of a duty or of blame.
on the same page | Of one mind about something.
once in a lifetime | So rare that it may come only one time.
the whole nine yards | Everything there is.
think outside the box | To look for an answer that is not the usual one.
to each his own, to each their own | Everybody may like what they like.
up to par | As good as it should be.
water under the bridge | Something past that no longer matters.
wear your heart on your sleeve | To show openly what you feel.
your guess is as good as mine | I don't know either.
raining on my parade, rain on my parade | To spoil something somebody was happy about.
go the extra mile | To do more than is asked.
get the ball rolling | To start something.
hang in there | Don't give up.
keep your chin up | Stay cheerful though it is hard.
last but not least | The last one named, and just as important.
make ends meet | To have just enough money to live on.
get your ducks in a row, ducks in a row | To get everything in order first.
rome wasn't built in a day | Good things take time.
the early bird catches the worm, the early bird gets the worm | Who comes first has the best chance.
when it rains it pours | Troubles come all at once.
curiosity killed the cat | Asking too much can bring trouble.
practice what you preach | Do yourself what you tell others to do.
easier said than done | It sounds simple and is hard to do.
so far so good | Until now all is well.
sick as a dog | Very ill.
piece of cake | Something very easy.
a slap on the wrist | A very light punishment.
pardon my french | Excuse me for swearing.
close but no cigar | Nearly right, and still not.
bon appetit | “Enjoy your meal”, in French.
caveat emptor | “Let the buyer beware”, in Latin: look closely before you buy.
mea culpa | “My fault”, in Latin.
et al, et al. | “And others”, in Latin: after the first names of those who wrote something.
ad hoc | “For this”, in Latin: made for one occasion.
per se | “By itself”, in Latin.
status quo | How things are now.
no cap | No lie, it is true. Young people say it.
spill the tea | To tell the gossip.
throw shade, throwing shade | To say something mean in a hidden way.
it is what it is | It can't be changed, so there is no use being upset.
`);

/** Terms of grammar and of writing: what it is, and an example. */
export const TERMS = table(`
noun | a word for a person, a place, a thing or an idea | teacher, Chicago, table, love
proper noun | the name of one person, place or thing, with a capital letter | Anna, Texas, Monday
common noun | a word for any person, place or thing of a kind | girl, city, day
verb | a word for what somebody does, or what is | run, think, is
helping verb, auxiliary verb | a small verb that stands before the main one | **is** running, **has** eaten, **will** go
adjective | a word that tells what something is like | a **red** car, a **quiet** room
adverb | a word that tells how, when or where something is done | she sings **well**, he left **yesterday**
pronoun | a word that stands in for a noun | he, she, it, they, mine
preposition | a small word that tells where or when | **in** the box, **under** the bed, **after** lunch
conjunction | a word that joins words or sentences | and, but, or, because
interjection | a short cry that stands by itself | oh, wow, ouch
article | one of the three small words before a noun | a, an, the
subject | who or what does something in a sentence | **The dog** ate my shoe
predicate | what is said about the subject | The dog **ate my shoe**
direct object | who or what something is done to | The dog ate **my shoe**
clause | a group of words with its own subject and verb | because it was late
idiom | a saying that means something else than its words | “break a leg” means good luck
simile | it says that one thing is like another, with “like” or “as” | brave as a lion
metaphor | it says that one thing is another, to show what it is like | time is money
hyperbole | a great exaggeration that nobody takes at its word | I've told you a million times
personification | a thing that is told of as if it were a person | the wind whispered
onomatopoeia | a word that sounds like what it means | buzz, splash, meow
alliteration | words in a row that begin with the same sound | Peter Piper picked a peck
oxymoron | two words side by side that are each other's opposite | a deafening silence, an open secret
irony | the opposite of what you would expect, or saying the opposite of what you mean | a fire station that burns down
pun | a joke with a word that has two meanings | I used to be a banker, but I lost interest
palindrome | a word that reads the same backward | level, racecar, noon
anagram | a word made from the letters of another one | listen and silent
synonym | a word that means the same as another one | big and large
antonym | a word that means the opposite of another one | hot and cold
homophone | a word that sounds like another one and is written differently | sea and see
homonym | a word that is written or said like another one and means something else | a bat in a cave, a baseball bat
homograph | a word that is written like another one and means something else | to lead a team, a pipe of lead
acronym | a word made from first letters and said as a word | NASA, scuba
contraction | two words made into one with an apostrophe (in a birth it is the womb that tightens) | don't, it's, we'll
compound word | a word made of two words | sunflower, toothbrush
prefix | what is put before a word to change its meaning | **un**happy, **re**do
suffix | what is put behind a word to change its meaning | care**less**, teach**er**
syllable | a part of a word that is said in one beat | ba-na-na has three
vowel, vowels | the letters A, E, I, O, U and sometimes Y | **a**pple, **e**gg
consonant, consonants | every letter that is not a vowel | B, C, D, F
rhyme | words that end in the same sound | cat and hat
haiku | a short Japanese poem of three lines with 5, 7 and 5 syllables | “An old silent pond”
limerick | a funny poem of five lines, where the first, second and last rhyme | “There was an Old Man with a beard”
stanza | a group of lines in a poem, like a paragraph | four lines that belong together
double negative | two words for “no” in one sentence, so that it says the opposite | I don't know nothing
run-on sentence | two sentences put together without a stop or a joining word | I love dogs they are loyal
passive voice | the one it is done to comes first | the ball **was thrown** by Tom
active voice | the one who does it comes first | Tom **threw** the ball
semicolon | the mark ; between two sentences that belong together | It was late; we went home
colon | the mark : before a list or an explanation | I need three things: milk, eggs and bread
oxford comma | the comma before “and” in a list | red, white**,** and blue
apostrophe | the mark ' for what belongs to somebody or for letters left out | Anna's coat, don't
`);

/** How names and a few words are said that no dictionary of sounds has right. In plain letters, the capitals are the strongest. */
export const NAMES = table(`
siobhan | shih-VAWN
saoirse | SUR-shuh or SEER-shuh
niamh | NEEV
aoife | EE-fuh
caoimhe | KEE-vuh or KWEE-vuh
sinead | shih-NAYD
sean, shaun | SHAWN
maeve | MAYV
ciara | KEER-uh in Irish, see-AIR-uh in America
eoin | OH-in
cillian | KIL-ee-uhn
nguyen | close to “WIN”, or “NWIN” in one beat
hermione | hur-MY-uh-nee
joaquin | wah-KEEN
xavier | ZAY-vyur or ek-ZAY-vyur
jorge | HOR-hay
guillermo | gee-YAIR-moh, with a hard G
javier | hah-vee-AIR
ximena | hee-MEH-nah
yvonne | ih-VON
yvette | ih-VET
isla | EYE-luh
phoebe | FEE-bee
chloe | KLOH-ee
zoe | ZOH-ee
penelope | puh-NEL-uh-pee
persephone | pur-SEF-uh-nee
calliope | kuh-LY-uh-pee
aphrodite | af-ruh-DY-tee
thoreau | thuh-ROH
goethe | close to GUR-tuh
nietzsche | NEE-chuh
van gogh | van GOH in America
hozier | HOH-zee-ur
versace | vur-SAH-chee
givenchy | zhee-VON-shee
hermes | air-MEZ for the brand, HUR-meez for the god
louis vuitton | LOO-ee vwee-TON
yves saint laurent | EEV sahn loh-RAHN
balenciaga | buh-len-see-AH-guh
gucci | GOO-chee
porsche | POR-shuh
hyundai | HUN-day in America
nike | NY-kee
adidas | ah-dee-DAHS in Europe, uh-DEE-duhs in America
ikea | eye-KEE-uh in America
huawei | HWAH-way
xiaomi | SHOW-mee, with “show” as in “shower”
worcestershire | WUUS-tuh-shur
nevada | nuh-VAD-uh
kyiv, kiev | KEEV
lowe's, lowes | LOHZ
missouri | mih-ZUUR-ee
oregon | OR-uh-guhn
illinois | il-uh-NOY
michigan | MISH-ih-guhn
albuquerque | AL-buh-kur-kee
spokane | spoh-KAN
appalachia | ap-uh-LACH-uh in the South
iran | ih-RAHN
iraq | ih-RAHK
chanel | shuh-NEL
dior | dee-OR
sephora | suh-FOR-uh
ulta | UHL-tuh
audi | OW-dee
volkswagen | FOHLKS-vah-guhn in Germany, VOHKS-wag-uhn in America
mazda | MAHZ-duh
peugeot | puh-ZHOH
lacoste | luh-KOST
moschino | moh-SKEE-noh
fage | FAH-yeh
stella artois | STEL-uh ar-TWAH
gyro | YEER-oh
pokemon | POH-kay-mahn
anime | AN-ih-may
worcester | WUUS-tur
leicester | LES-tur
gloucester | GLOS-tur
thames | TEMZ
edinburgh | ED-in-buh-ruh
louisville | LOO-uh-vuhl
new orleans | noo OR-linz
des moines | duh MOYN
la jolla | luh HOY-uh
tucson | TOO-sahn
boise | BOY-see
yosemite | yoh-SEM-ih-tee
arkansas | AR-kuhn-saw
qatar | KAH-tar or kuh-TAR
reykjavik | RAYK-yuh-vik
phuket | poo-KET
oaxaca | wah-HAH-kah
pho | FUH
gnocchi | NYOH-kee
bruschetta | broo-SKET-uh
charcuterie | shar-KOO-tuh-ree
acai | ah-sah-EE
tzatziki | tsaht-SEE-kee
croissant | kruh-SAHNT, or krwah-SAHN in French
hors d'oeuvres, hors d'oeuvre | or DURV
la croix | luh KROY
pinot noir | PEE-noh NWAHR
cabernet sauvignon | kab-er-NAY soh-vin-YOHN
sauvignon blanc | soh-vin-YOHN BLAHN
moet | moh-ET
chipotle | chih-POHT-lay
quesadilla | kay-suh-DEE-uh
jalapeno, jalapeño | hah-luh-PAYN-yoh
paella | pah-AY-yah
ceviche | suh-VEE-chay
bouillabaisse | boo-yuh-BAYS
macaron | mah-kah-ROHN
coup | KOO
colonel | KUR-nuhl
segue | SEG-way
epitome | ih-PIT-uh-mee
faux pas | foh PAH
cache | KASH
niche | NEESH or NICH
`);

/** Good words about a person, for "positive words that start with b". */
/** Places people ask the spelling of: the dictionary has words and no names. */
export const PLACES = Object.freeze("Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming|Albuquerque|Anchorage|Atlanta|Austin|Baltimore|Baton Rouge|Birmingham|Boise|Boston|Buffalo|Charlotte|Chattanooga|Chicago|Cincinnati|Cleveland|Colorado Springs|Columbus|Dallas|Denver|Des Moines|Detroit|El Paso|Fayetteville|Fort Lauderdale|Fort Worth|Fresno|Honolulu|Houston|Indianapolis|Jacksonville|Kalamazoo|Las Vegas|Los Angeles|Louisville|Memphis|Miami|Milwaukee|Minneapolis|Montgomery|Murfreesboro|Nashville|New Orleans|Oakland|Omaha|Orlando|Philadelphia|Phoenix|Pittsburgh|Poughkeepsie|Raleigh|Sacramento|Salt Lake City|San Antonio|San Diego|San Francisco|San Jose|Savannah|Schenectady|Scottsdale|Seattle|Shreveport|Spokane|Tallahassee|Tampa|Tucson|Tulsa|Tuscaloosa|Wichita|Worcester|Afghanistan|Argentina|Australia|Azerbaijan|Bahamas|Bangladesh|Belgium|Brazil|Cambodia|Cameroon|Canada|Caribbean|Chile|China|Colombia|Croatia|Cuba|Czech Republic|Denmark|Dominican Republic|Ecuador|Egypt|Ethiopia|Finland|France|Germany|Greece|Guatemala|Haiti|Honduras|Hungary|Iceland|India|Indonesia|Ireland|Israel|Italy|Jamaica|Japan|Kazakhstan|Kenya|Kyrgyzstan|Lebanon|Liechtenstein|Lithuania|Luxembourg|Malaysia|Mediterranean|Mexico|Morocco|Mozambique|Netherlands|New Zealand|Nicaragua|Nigeria|Norway|Pakistan|Philippines|Poland|Portugal|Puerto Rico|Romania|Russia|Saudi Arabia|Singapore|Slovakia|Spain|Sweden|Switzerland|Thailand|Tunisia|Turkey|Ukraine|United Kingdom|Uruguay|Uzbekistan|Venezuela|Vietnam|Zimbabwe|Amsterdam|Athens|Barcelona|Beijing|Berlin|Brussels|Budapest|Copenhagen|Dublin|Edinburgh|Istanbul|Jerusalem|Kyiv|Lisbon|London|Madrid|Marrakesh|Melbourne|Montreal|Moscow|Munich|Ottawa|Paris|Prague|Reykjavik|Rome|Stockholm|Sydney|Tokyo|Toronto|Vancouver|Venice|Vienna|Warsaw|Zurich".split("|"));
export const GOOD = Object.freeze("admirable adventurous affectionate amazing ambitious amusing appreciative articulate artistic assertive attentive authentic awesome balanced beautiful beloved blessed bold brainy brave bright brilliant bubbly calm candid capable caring charismatic charming cheerful classy clever compassionate confident considerate cool cooperative courageous courteous creative curious daring dazzling dedicated dependable determined devoted dignified diligent diplomatic dynamic eager earnest easygoing ebullient efficient elegant eloquent empathetic encouraging energetic enthusiastic exceptional extraordinary fabulous fair faithful fantastic fearless flexible focused forgiving friendly fun funny generous gentle genuine gifted giving glorious good-natured graceful gracious grateful grounded happy hard-working harmonious helpful honest honorable hopeful hospitable humble humorous idealistic imaginative incredible independent industrious ingenious insightful inspiring intelligent intuitive inventive jolly jovial joyful joyous jubilant judicious just keen kind kind-hearted knowledgeable laid-back likable lively logical lovable lovely loving loyal lucky magnificent marvelous mature merry meticulous mindful modest motivated musical natural neat nice nimble noble nurturing observant open-hearted open-minded optimistic organized original outgoing outstanding passionate patient peaceful perceptive persistent playful pleasant polite positive practical precious proactive proud prudent punctual quaint quick quick-witted quiet quirky radiant rational realistic reasonable reliable remarkable resilient resourceful respectful responsible romantic selfless sensible sensitive sincere skillful smart sociable spirited spontaneous steadfast strong sunny supportive sweet sympathetic tactful talented tender thankful thorough thoughtful tidy tireless tolerant trustworthy truthful unbeatable understanding unique unselfish upbeat uplifting valiant valued versatile vibrant vigorous vivacious warm warm-hearted welcoming well-mannered whimsical wise witty wonderful youthful zany zealous zen zestful".split(" "));
