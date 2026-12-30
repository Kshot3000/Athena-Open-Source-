/**
 * WORDS-MORE-1: the forms of English words: more than one, the past, and the
 * steps "big, bigger, biggest". The ones that keep no rule are written down;
 * the rest follow the rules of spelling. Pure words, no DOM.
 */
/** One and more. The first is the usual one, the others are right too. */
const PLURALS = Object.fromEntries(`man men|woman women|child children|person people|foot feet|tooth teeth|goose geese|mouse mice|louse lice|ox oxen|die dice|penny pennies pence|grandchild grandchildren|stepchild stepchildren|gentleman gentlemen
half halves|calf calves|leaf leaves|loaf loaves|thief thieves|wife wives|knife knives|life lives|wolf wolves|shelf shelves|self selves|elf elves|sheaf sheaves|scarf scarves scarfs|hoof hooves hoofs|wharf wharves wharfs|dwarf dwarfs dwarves|midwife midwives|housewife housewives|bookshelf bookshelves|werewolf werewolves|staff staffs|beef beef|roof roofs
potato potatoes|tomato tomatoes|hero heroes|echo echoes|veto vetoes|torpedo torpedoes|embargo embargoes|tornado tornadoes tornados|volcano volcanoes volcanos|mosquito mosquitoes mosquitos|mango mangoes mangos|cargo cargoes cargos|buffalo buffalo buffaloes|domino dominoes|motto mottoes mottos|halo halos haloes|zero zeros zeroes|mango mangoes mangos|tuxedo tuxedos|avocado avocados
octopus octopuses octopi|cactus cacti cactuses|fungus fungi|nucleus nuclei|radius radii|stimulus stimuli|alumnus alumni|bacillus bacilli|syllabus syllabuses syllabi|focus focuses foci|locus loci|hippopotamus hippopotamuses hippopotami|platypus platypuses|terminus termini|abacus abacuses|virus viruses|genius geniuses|bonus bonuses|campus campuses|census censuses|crocus crocuses|walrus walruses|genus genera|opus opuses opera|corpus corpora|papyrus papyri|colossus colossi|esophagus esophagi
analysis analyses|basis bases|crisis crises|thesis theses|hypothesis hypotheses|parenthesis parentheses|diagnosis diagnoses|oasis oases|axis axes|ellipsis ellipses|synopsis synopses|synthesis syntheses|neurosis neuroses|metamorphosis metamorphoses|prognosis prognoses|emphasis emphases|testis testes|nemesis nemeses|catharsis catharses|psychosis psychoses|iris irises
phenomenon phenomena|criterion criteria|automaton automatons automata|bacterium bacteria|medium media mediums|datum data|memorandum memorandums memoranda|curriculum curricula curriculums|stadium stadiums stadia|aquarium aquariums aquaria|referendum referendums referenda|ovum ova|erratum errata|addendum addenda|millennium millennia millenniums|symposium symposiums symposia|stratum strata|spectrum spectra spectrums|forum forums|museum museums|album albums|gymnasium gymnasiums|emporium emporiums|podium podiums|quantum quanta|sanatorium sanatoriums|honorarium honorariums honoraria
index indexes indices|appendix appendices appendixes|matrix matrices|vertex vertices|vortex vortices vortexes|apex apexes apices|codex codices|suffix suffixes|helix helices|ibex ibexes|crucifix crucifixes
formula formulas formulae|antenna antennas antennae|larva larvae|alga algae|vertebra vertebrae|nebula nebulae|alumna alumnae|persona personas|nova novas novae|supernova supernovas supernovae|amoeba amoebas|pupa pupae|minutia minutiae
bureau bureaus bureaux|plateau plateaus|chateau chateaux|gateau gateaux|beau beaus beaux|tableau tableaux|trousseau trousseaux|faux pas faux pas|cherub cherubs cherubim|seraph seraphs seraphim|kibbutz kibbutzim|graffito graffiti|paparazzo paparazzi|biscotto biscotti|virtuoso virtuosos|libretto librettos libretti|concerto concertos concerti|panino panini
quiz quizzes|bus buses|gas gases|yes yeses|plus pluses|lens lenses|canvas canvases|atlas atlases|christmas christmases|box boxes|stomach stomachs|monarch monarchs|patriarch patriarchs|epoch epochs|eunuch eunuchs|loch lochs|human humans|german germans|roman romans|shaman shamans|talisman talismans|ottoman ottomans|caiman caimans
passerby passersby|passer-by passers-by|mother-in-law mothers-in-law|father-in-law fathers-in-law|sister-in-law sisters-in-law|brother-in-law brothers-in-law|son-in-law sons-in-law|daughter-in-law daughters-in-law|attorney general attorneys general|runner-up runners-up|editor-in-chief editors-in-chief|commander-in-chief commanders-in-chief|court-martial courts-martial|man-of-war men-of-war|cul-de-sac cul-de-sacs|hanger-on hangers-on
sheep sheep|deer deer|fish fish fishes|moose moose|elk elk|bison bison|salmon salmon|trout trout|shrimp shrimp shrimps|squid squid squids|swine swine|cod cod|tuna tuna|cattle cattle|aircraft aircraft|spacecraft spacecraft|hovercraft hovercraft|series series|species species|offspring offspring|means means|crossroads crossroads|headquarters headquarters|barracks barracks|gallows gallows|corps corps|dice dice|reindeer reindeer|grouse grouse|quail quail|pike pike|carp carp|jellyfish jellyfish|starfish starfish|goldfish goldfish|sunfish sunfish|swordfish swordfish|catfish catfish|crayfish crayfish|shellfish shellfish`
  .split(/[|\n]/).map(line => {
    // "attorney general attorneys general": a name of two words has forms of two.
    const words = line.trim().split(" "), two = /^(?:attorney|faux)$/.test(words[0]); return two ? [words.slice(0, 2).join(" "), [words.slice(2, 4).join(" ")]] : [words[0], words.slice(1)];
  }));
/** What is not counted. "Waters" and "moneys" exist, but nobody who asks means them. */
const NO_PLURAL = new Set("information advice furniture luggage baggage equipment homework housework rice bread butter milk water air music money traffic weather knowledge news electricity happiness sadness anger courage patience progress research evidence sand sugar salt flour garbage trash jewelry clothing software hardware mathematics physics economics gymnastics measles gold silver oxygen hydrogen mud dust thunder lightning sunshine rain honesty wealth health luck laughter scenery cutlery poetry spaghetti".split(" "));
const ALWAYS_MANY = new Set("scissors pants trousers jeans shorts glasses pajamas pyjamas tweezers pliers binoculars goggles tights leggings clothes thanks cattle police people".split(" "));

/** Verbs that keep no rule: the past, and what stands after "have". Two that are both right are joined by "/". */
const VERBS = Object.fromEntries(`be was/were been|arise arose arisen|awake awoke awoken|bear bore borne|beat beat beaten|become became become|befall befell befallen|begin began begun|behold beheld beheld|bend bent bent|bet bet bet|bid bid bid|bind bound bound|bite bit bitten|bleed bled bled|blow blew blown|break broke broken|breed bred bred|bring brought brought|broadcast broadcast broadcast|build built built|burn burned/burnt burned/burnt|burst burst burst|buy bought bought
cast cast cast|catch caught caught|choose chose chosen|cling clung clung|come came come|cost cost cost|creep crept crept|cut cut cut|deal dealt dealt|dig dug dug|dive dived/dove dived|do did done|draw drew drawn|dream dreamed/dreamt dreamed/dreamt|drink drank drunk|drive drove driven|eat ate eaten|fall fell fallen|feed fed fed|feel felt felt|fight fought fought|find found found|fit fit/fitted fit/fitted|flee fled fled|fling flung flung|fly flew flown|forbid forbade forbidden|forecast forecast forecast|foresee foresaw foreseen|forget forgot forgotten|forgive forgave forgiven|forgo forwent forgone|freeze froze frozen
get got gotten/got|give gave given|go went gone|grind ground ground|grow grew grown|have had had|hear heard heard|hide hid hidden|hit hit hit|hold held held|hurt hurt hurt|keep kept kept|kneel knelt/kneeled knelt/kneeled|know knew known|lay laid laid|lead led led|lean leaned/leant leaned/leant|leap leaped/leapt leaped/leapt|learn learned/learnt learned/learnt|leave left left|lend lent lent|let let let|light lit/lighted lit/lighted|lose lost lost|make made made|mean meant meant|meet met met|mislead misled misled|mistake mistook mistaken|misunderstand misunderstood misunderstood|mow mowed mown/mowed
outdo outdid outdone|outgrow outgrew outgrown|overcome overcame overcome|overdo overdid overdone|overhear overheard overheard|oversleep overslept overslept|overtake overtook overtaken|overthrow overthrew overthrown|pay paid paid|plead pleaded/pled pleaded/pled|prove proved proven/proved|put put put|quit quit quit|read read read|rebuild rebuilt rebuilt|redo redid redone|repay repaid repaid|rewrite rewrote rewritten|rid rid rid|ride rode ridden|ring rang rung|rise rose risen|run ran run|saw sawed sawn/sawed|say said said|see saw seen|seek sought sought|sell sold sold|send sent sent|set set set|sew sewed sewn/sewed|shake shook shaken|shear sheared shorn/sheared|shed shed shed|shoot shot shot|show showed shown|shrink shrank shrunk|shut shut shut
sing sang sung|sink sank sunk|sit sat sat|slay slew slain|sleep slept slept|slide slid slid|sling slung slung|slit slit slit|smell smelled/smelt smelled/smelt|sneak sneaked/snuck sneaked/snuck|sow sowed sown/sowed|speak spoke spoken|speed sped/speeded sped/speeded|spell spelled/spelt spelled/spelt|spend spent spent|spill spilled/spilt spilled/spilt|spin spun spun|spit spat/spit spat/spit|split split split|spoil spoiled/spoilt spoiled/spoilt|spread spread spread|spring sprang sprung|stand stood stood|steal stole stolen|stick stuck stuck|sting stung stung|stink stank stunk|stride strode stridden|strike struck struck|string strung strung|strive strove striven|swear swore sworn|sweep swept swept|swell swelled swollen/swelled|swim swam swum|swing swung swung|take took taken|teach taught taught|tear tore torn|tell told told|think thought thought|throw threw thrown|thrust thrust thrust|tread trod trodden|undergo underwent undergone|understand understood understood|undertake undertook undertaken|undo undid undone|unwind unwound unwound|uphold upheld upheld|upset upset upset|wake woke woken|wear wore worn|weave wove woven|weep wept wept|wed wed/wedded wed/wedded|win won won|wind wound wound|withdraw withdrew withdrawn|withhold withheld withheld|withstand withstood withstood|wring wrung wrung|write wrote written`
  .split(/[|\n]/).map(line => { const [verb, past, done] = line.trim().split(" "); return [verb, { past: past.split("/"), done: done.split("/") }]; }));
/** Both with a rule and without, by what is meant. */
const BY_MEANING = Object.freeze({
  lie: { past: "**lay** when it is about lying down (“I lay on the sofa”), and **lied** when it is about not telling the truth", done: "**lain** when it is about lying down, and **lied** when it is about not telling the truth" },
  hang: { past: "**hung** (“I hung the picture”). About a hanging it is **hanged**", done: "**hung** (“I have hung the picture”). About a hanging it is **hanged**" },
  shine: { past: "**shone** when something gives light, and **shined** when you polish it", done: "**shone** when something gives light, and **shined** when you polish it" },
});
const STEPS = Object.fromEntries("good better best|well better best|bad worse worst|badly worse worst|far farther farthest|little less least|much more most|many more most|fun more_fun most_fun".split("|").map(line => { const [word, more, most] = line.replaceAll("_", "+").split(" ").map(each => each.replace("+", " ")); return [word, [more, most]]; }));
const NO_VERB = new Set("can could may might must shall should will would ought".split(" "));

const vowel = letter => /[aeiou]/.test(letter ?? "");
/** Whether the last letter is written twice: "stopped", "permitted", but "visited". `heavy` is true when the word has its weight at the end. */
const twice = (word, heavy) => /[^aeiou][aeiouy][bcdfgklmnprtvz]$|^[aeiou][bdgmnprt]$|qu[aei][tzp]$/.test(word) && !/[^aeiou]y.$/.test(word) && heavy;
const oneBeat = word => (word.replace(/e$/, "").match(/[aeiouy]+/g) ?? []).length === 1;

/** "Babysat", "reread", "overpaid": a verb with something before it keeps the verb's own past. */
function compound(low) {
  const [, before, verb] = /^(re|un|over|out|mis|under|baby|house|fore|pre|proof|hand|inter)(\w{3,})$/.exec(low) ?? []; if (!verb || !Object.hasOwn(VERBS, verb) || /^(?:relay|unlearn|overshadow|remean)$/.test(low)) return null;
  const all = words => words.map(each => before + each); return { past: all(VERBS[verb].past), done: all(VERBS[verb].done) };
}
/** @returns {{none?: boolean, many?: boolean, same?: boolean, words: string[]}} */
export function pluralOf(word) {
  const low = word.toLowerCase(), like = each => (word[0] !== low[0] ? each[0].toUpperCase() + each.slice(1) : each);
  if (Object.hasOwn(PLURALS, low)) { const words = PLURALS[low].map(like); return { words, same: words[0].toLowerCase() === low }; }
  if (NO_PLURAL.has(low)) return { none: true, words: [] };
  if (ALWAYS_MANY.has(low)) return { many: true, words: [word] };
  const known = /(?:^|[a-z])(woman|man|child|foot|tooth|mouse|goose|wife|knife|shelf|leaf|loaf|wolf)$/.exec(low);
  if (known && !/(?:mongoose|human|german|roman|shaman|caiman|talisman|ottoman|bigfoot)$/.test(low)) return { words: [word.slice(0, -known[1].length) + PLURALS[known[1]][0]] };
  if (/(?:s|x|z|ch|sh)$/.test(low)) return { words: [`${word}es`] };
  if (/[^aeiou]y$/.test(low)) return { words: [`${word.slice(0, -1)}ies`] };
  return { words: [`${word}s`] };
}
/** @param heavy whether the weight is at the end, as the sounds say; without them only short words count */
export function verbOf(word, heavy = oneBeat(word)) {
  const low = word.toLowerCase(); if (NO_VERB.has(low)) return null;
  const ends = /[^aeiou]y$/.test(low), s = low === "quiz" ? "quizzes" : low === "be" ? "is" : low === "have" ? "has" : /(?:s|x|z|ch|sh|[^aeiou]o|^go|^do)$/.test(low) ? `${low}es` : ends ? `${low.slice(0, -1)}ies` : `${low}s`;
  const double = twice(low, heavy), base = double ? low + low.at(-1) : low;
  const ing = /[^aeiou]ie$|^(?:die|lie|tie|vie)$/.test(low) ? `${low.slice(0, -2)}ying` : /[^eoy]e$/.test(low) && low !== "be" && !/^(?:singe|tinge|binge)$/.test(low) ? `${low.slice(0, -1)}ing` : /[aeiou]c$/.test(low) ? `${low}king` : `${base}ing`;
  const rule = /e$/.test(low) ? `${low}d` : ends ? `${low.slice(0, -1)}ied` : /[aeiou]c$/.test(low) ? `${low}ked` : `${base}ed`;
  const own = Object.hasOwn(VERBS, low) ? VERBS[low] : compound(low), special = Object.hasOwn(BY_MEANING, low) ? BY_MEANING[low] : null;
  return { s, ing, past: own?.past ?? [rule], done: own?.done ?? [rule], ...(special ? { special } : {}), odd: !!(own || special) };
}
/** "Big, bigger, biggest", or "more" and "most" with a long word. `beats` is how many syllables it has. */
export function stepsOf(word, beats = oneBeat(word) ? 1 : 2, heavy = beats === 1) {
  const low = word.toLowerCase(); if (Object.hasOwn(STEPS, low)) return STEPS[low];
  if (beats > 2 && !/^un\w+y$/.test(low) || beats === 2 && !/(?:[^aeiou]y|[^aeiou]le|ow)$/.test(low) && !/^(?:quiet|clever|simple|narrow|gentle|stupid)$/.test(low) || /(?:ed|ing|ly)$/.test(low) && !/^(?:red|ugly|silly|jolly|holy|early|lonely|lovely|friendly|lively|curly|hilly|chilly|smelly)$/.test(low) || /^(?:real|right|wrong|just|like)$/.test(low)) return [`more ${low}`, `most ${low}`];
  if (/[^aeiou]y$/.test(low) && !/^(?:shy|sly|wry)$/.test(low)) return [`${low.slice(0, -1)}ier`, `${low.slice(0, -1)}iest`];
  if (/e$/.test(low)) return [`${low}r`, `${low}st`];
  const base = twice(low, heavy) ? low + low.at(-1) : low; return [`${base}er`, `${base}est`];
}
const BACK = new Map(Object.entries(PLURALS).flatMap(([one, all]) => all.filter(each => each !== one).map(each => [each, one])));
/** The one of many, for those that keep no rule: "mice" gives "mouse". */
export const singleOf = word => BACK.get(word.toLowerCase()) ?? null;
