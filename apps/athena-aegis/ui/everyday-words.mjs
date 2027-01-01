/**
 * ASK-PAPER-1: the words people ask with, and the words papers are written in.
 * "Can I have a dog?" is under "Animals" in a lease, and "how do I quit?" under
 * "Resignation". One line: what is asked, then what stands in a lease, a manual,
 * a policy, a handbook, a bill or a letter. A * stands for any ending.
 */
const LINES = `
dog cat pet puppy kitten : animal pet
landlord owner : lessor landlord management owner
tenant renter : lessee tenant resident occupant
rent : rent rental lease
rent-out airbnb roommate sublease : sublet subletting sublease assign occupancy occupant
break leave early move-out cancel quit end stop get-out : terminat* early cancel* surrender vacate resign* withdraw*
quit : resign* notice
cancel : cancel* refund terminat*
after extend renew stay : renew* expir* month-to-month extension
end over expire until long : expir* term commence* end
late overdue miss : late delinquen* overdue penalty grace
come-in enter inside walk-in : entry enter access inspection notice
paint drill nail hang decorate shelf : alter* paint* nail* wallpaper modif*
break broke broken fix leak heat repair wrong : repair* maintenance defect emergency
party loud noise music quiet : noise quiet disturb* nuisance
guest visitor girlfriend boyfriend friend family stay : guest* visitor* occupan* occupied persons
laundry wash washer dryer : laundry wash* dryer
trash garbage : refuse trash garbage waste
water power light electric electricity gas heat internet : utilit*
deposit : security deposit refund* deduct*
address where : located premises address
landlord who company : between parties
key remote fob : key fob remote battery replac*
park car garage : parking vehicle space towed
smoke weed vape : smok* vaping tobacco
oil : oil dipstick quart* liter*
tire tyre wheel flat : tire* pressure psi jack lug wheel
size big tank : capacity gallon* liter* size inch* dimension*
outlet socket lighter plug usb : fuse socket accessory outlet power
phone bluetooth connect pair : pair* bluetooth handsfree connect*
gas fuel : fuel gasoline octane
start dead jump jumper : start battery cable* booster
tow pull trailer haul : tow* trailer hitch
seat baby child carseat : child seat* anchor* latch rear-facing
light symbol lamp blinking yellow orange red : indicator warning light lamp symbol amber
reset : reset* restore factory
clean wash : clean* wipe detergent rinse filter
loud noisy vibrates : noise vibrat* level*
setup set-up install : install* setup connect* assembl*
error code beep : error code* trouble* fault
warranty guarantee broke : warranty guarantee* defect* coverage
return refund money-back : return* refund* exchange
vacation pto time-off day-off : vacation paid-time-off accrue* pto leave holiday*
sick ill doctor : sick illness physician medical absence
doctor : physician doctor provider medical
maternity paternity baby pregnant birth : parental maternity paternity birth adopti* leave
home remote : off-site remote telework remotely home
wear clothes jeans shirt shoes dress : dress attire denim uniform casual clothing
paid-back reimburse reimbursed expense trip : reimburse* expense* receipt* mileage
mile miles drive driving : mileage mile*
401k retirement pension : retirement 401 match* contribut* vest*
insurance health covered cover : coverage insur* benefit* policy premium enrollment
raise salary pay paycheck : wage* salary compensation payday payroll pay
extra overtime : overtime additional half
died death funeral grandmother grandfather : bereavement death funeral family
jury court : jury summons court
probation trial new : probation* introductory trial
fired fire lose-job : terminat* dismiss* disciplin* misconduct at-will
boss manager : supervisor manager
owe pay cost much charge price : amount due balance total fee* charge* payable
due when deadline : due date payable deadline
phone call number contact reach : telephone phone contact call
covered cover accident crash damage stolen : cover* collision comprehensive theft loss liability
deductible out-of-pocket copay : deductible copay* coinsurance out-of-pocket
claim file : claim* notify report
not exclude except : exclu* except* limitation*
kid kids child children school : child* student* minor pupil
medicine pill pills dose take : dose* dosage tablet* milligram* mg take
side-effect bad : side adverse reaction*
eat food drink alcohol : food meal* alcohol fasting
surgery operation : surgery procedure operation anesthesia
result test high low normal : result* range reference normal elevated
sign signed : signature sign* executed
who wrote made author : author prepared by
start begin job : commence* effective begin* start
change : change* amend* modif*
allowed can rule rules : permitted prohibited allowed consent
ship deliver delivery arrive : ship* deliver* arriv* transit
pool gym : pool gym fitness amenit* recreation
soap powder suds : detergent soap dispenser softener
shake shakes wobble wobbles move moves jump jumps : vibrat* level* feet balance
stink stinks smell smells stinky odor : smell odor musty mildew vinegar
sweater wool silk blouse : wool delicate* hand-wash gentle
overnight later schedule timer : delay* timer schedul*
airbnb : lease* rental* short-term
house outside : exterior siding
rule rules broke-rule violate : violation fine* penalty enforce* warning
windshield window crack cracked : glass windshield breakage
son daughter teenager teen license wife husband roommate : driver* household member* listed spouse
loaner : rental substitute reimburse*
hurt injure injured somebody someone : injur* bodily liability
hit crash crashed wreck : collision impact accident loss
dues hoa : assessment* dues fee*
mow lawn yard weeds : grass lawn landscap* mow*
christmas halloween decoration decorations : decoration* seasonal holiday* display*
rv camper boat : recreational trailer* boat* vehicle*
swim swimming : pool swim*
kid alone : minor accompanied supervis* adult
fit load full : capacity load maximum
freeze freezing frozen cold : freez* frost temperature
hot overheat burning burns : overheat* temperature heat burn*
screen blank display : display screen brightness
slow fast speed : speed rate
charge charging charger plug : charg* charger adapter battery
wifi wi-fi internet online : wi-fi wireless network router
password login sign-in account : password account credential* log
turn-off turn-on shut switch : power button switch off
stuck jam jammed : jam* obstruct* clog* remove
filter : filter* cartridge replac*
parts part spare : part* accessor* replacement
tool tools screwdriver : tool* wrench screwdriver required
heavy weigh weight : weight pound* kilogram*
tall high wide long : height inch* feet dimension* maximum
where buy order get : purchase order* available
mail email send : mail* e-mail written address
lawyer sue court legal : arbitration dispute* attorney court legal
share sell data privacy : disclos* third-part* personal information privacy
free trial : trial complimentary charge*
subscription subscribe monthly : subscription renew* billing recurring
plane flight luggage bag suitcase : baggage carry-on flight* check-in
hotel room checkout check-in : check-in check-out reservation* room
passport visa : passport visa identification
id bring need : identification bring required document*
breakfast lunch dinner : meal* breakfast lunch dinner
school homework grade grades : grading homework assignment* grade*
absent skip miss : absen* attendance tardy excused
bus ride : transportation bus
allergy allergic peanut : allerg*
blood sugar cholesterol pressure : glucose cholesterol pressure laboratory
pain hurts sore : pain discomfort
shower bath bathe wet : shower* bath* wound dry
lift exercise gym walk : lift* activit* exercise
driving drive : driv* operate vehicle
tired sleepy dizzy : drows* dizz* fatigue
pregnant breastfeeding : pregnan* nursing
forget forgot missed-dose : missed dose
tax taxes irs refund : tax* withh* refund taxable
interest apr rate loan : interest annual percentage apr loan principal
mortgage house payment : mortgage escrow principal payment*
kicked-out evict evicted eviction : evict* default terminat* possession
mold bugs bug roach mice pest : pest* infest* mold extermin*
lightbulb bulb bulbs : bulb* lamp
elevator stairs : elevator stair*
lock locked lockout locked-out : lock* lockout
bike bicycle : bicycle* storage
storage basement : storage basement
grill barbecue bbq : grill* barbecue* balcony
tv dish antenna : antenna satellite
bonus commission : bonus* commission incentive*
training class course : training education tuition course*
harass harassed bully : harass* discriminat* complaint* retaliat*
schedule shift shifts hours : schedul* shift* hours
break lunch-break : meal rest break*
phone-number : telephone contact
`;
const stem = word => word.length > 4 ? word.replace(/(?:ies)$/, "y").replace(/(?:ing|ed|es|s)$/, "").replace(/e$/, "") : word.replace(/s$/, "");
let index = null;
function lines() {
  if (index) return index; index = new Map();
  for (const line of LINES.trim().split("\n")) {
    const [asked, written] = line.split(" : ").map(side => side.trim().split(" ")), means = written.map(word => ({ whole: !word.endsWith("*"), text: word.endsWith("*") ? word.slice(0, -1) : word.split("-").map(stem).join(" ") }));
    for (const word of asked) { const key = word.split("-").map(stem).join(" "); index.set(key, [...index.get(key) ?? [], ...means]); }
  }
  return index;
}
/**
 * @param question in the owner's words
 * @returns which words of a paper answer to it: a test for one of its words (as `documentWords` cuts them)
 */
export function paperWords(question) {
  const words = String(question).normalize("NFKC").toLowerCase().match(/[\p{L}\p{N}]+/gu)?.map(stem) ?? [], exact = new Set(), begins = new Set(), held = lines();
  words.forEach((word, at) => { for (const key of [word, `${word} ${words[at + 1]}`, `${word} ${words[at + 1]} ${words[at + 2]}`]) for (const { whole, text } of held.get(key) ?? []) for (const part of text.split(" ")) (whole ? exact : begins).add(part); });
  const starts = [...begins]; return word => exact.has(word) || starts.some(start => word.startsWith(start));
}
