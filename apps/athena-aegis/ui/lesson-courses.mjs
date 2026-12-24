/**
 * COURSES-1: the subjects and courses in Lessons. A course is a row of lesson
 * names written by a person; the lessons themselves are written by the
 * owner's own model when they are opened (lessons-teacher.mjs). Pure: no page,
 * no model, no storage.
 *
 * `kind` says what a step may hold: "sums" formulas and a worked example,
 * "code" a short program, "tongue" phrases to listen to, "" words only.
 */
import { PHRASES, PHRASE_LESSONS } from "./lesson-phrases.mjs";

export const COURSE_LIMITS = Object.freeze({ lessons: 12, name: 60, own: 20 });
/** How much the owner knows already. The words go to the model. */
export const LEVELS = Object.freeze([
  { id: "new", name: "New to me", learner: "The learner is a beginner.", voice: "explains something to a beginner: full sentences, everyday words, and why it works that way" },
  { id: "some", name: "I know the basics", learner: "The learner is an adult who knows the basics already, so do not start from zero.", voice: "explains something to an adult who knows the basics: full sentences, the proper terms, and why it works that way" },
  { id: "deep", name: "Go deep", learner: "The learner is an adult who wants the depth of a university course.", voice: "teaches a university class: precise terms, the reasoning behind each claim, and where the idea stops being true" },
].map(Object.freeze));
export const levelOf = id => LEVELS.find(level => level.id === id) ?? LEVELS[0];

// Subject: [id, name, icon, the screen that shows it, its name, courses]. Course: [id, name, kind, lessons, other names].
const SUBJECTS_TABLE = [
  ["maths", "Mathematics", "graphs", "nav-graphs", "Graphs", [
    ["arithmetic", "Numbers and fractions", "sums", "Place value|Adding and subtracting in your head|Multiplying and dividing|What a fraction is|Working with fractions|Decimals|Percentages|Negative numbers", "arithmetic|fractions|percentages|basic math|basic maths"],
    ["algebra", "Algebra", "sums", "Letters for numbers|Solving for x|Two unknowns at once|Powers and roots|Multiplying out and factoring|Quadratic equations|Functions and their graphs|Exponentials and logarithms", "algebra"],
    ["geometry", "Geometry and trigonometry", "sums", "Angles|Triangles|The Pythagorean theorem|Circles and pi|Area and volume|Sine, cosine and tangent|Similar shapes|What a proof is", "geometry|trigonometry"],
    ["calculus", "Calculus", "sums", "The idea of a limit|The derivative as a slope|Rules for derivatives|Finding the highest and lowest point|The integral as an area|The fundamental theorem|Ways to integrate|Differential equations", "calculus"],
    ["statistics", "Statistics and probability", "sums", "What chance means|Counting the possibilities|When one event changes another|Averages and spread|The bell curve|Samples and polls|Testing an idea with data|Correlation and cause", "statistics|probability"],
    ["linear", "Linear algebra", "sums", "Vectors|Lengths and dot products|Matrices|Multiplying matrices|Systems of equations|Determinants|Eigenvectors and eigenvalues|Where it is used", "linear algebra|matrices"],
  ]],
  ["physics", "Physics", "physics", "nav-physics", "Physics playground", [
    ["mechanics", "Motion and forces", "sums", "Speed and velocity|Acceleration|Newton's three laws|Gravity near the ground|Friction|Work and energy|Momentum and collisions|Things that spin", "physics|mechanics|classical mechanics|newtonian mechanics"],
    ["heat", "Heat and energy", "sums", "What temperature is|How heat travels|Gases and pressure|Energy is never lost|Engines|Entropy|Melting and boiling|Why time runs one way", "thermodynamics"],
    ["electricity", "Electricity and magnetism", "sums", "Electric charge|Voltage, current and resistance|A simple circuit|Electric fields|Magnets and magnetic fields|How motors and generators work|Alternating current|Light as an electromagnetic wave", "electricity|electromagnetism|magnetism"],
    ["waves", "Waves, sound and light", "sums", "What a wave is|Sound|Pitch and resonance|The Doppler effect|Reflection and refraction|Lenses and mirrors|Interference|Colors of light", "optics|waves|acoustics"],
    ["relativity", "Relativity", "sums", "Why the speed of light is special|Moving clocks run slow|Moving things shrink|Energy and mass|Gravity as curved spacetime|How GPS depends on it|Gravitational waves|Black holes", "relativity|special relativity|general relativity"],
  ]],
  ["quantum", "Quantum physics", "molecules", "nav-molecules", "Molecules", [
    ["quantum-ideas", "First ideas of quantum physics", "sums", "Why old physics was not enough|Light comes in packets|Matter behaves like waves|The double slit experiment|The uncertainty principle|The wave function|Superposition|What a measurement does", "quantum physics|quantum mechanics|quantum theory|quantum"],
    ["quantum-tools", "The mathematics of quantum physics", "sums", "Complex numbers|States as vectors|Probability amplitudes|Operators|The Schrodinger equation|A particle in a box|Tunneling|Spin", "quantum math|quantum maths|schrodinger equation"],
    ["quantum-atoms", "Atoms and particles", "sums", "The hydrogen atom|Orbitals|The exclusion principle|Bosons and fermions|The Standard Model|Quarks and gluons|The Higgs field|What is still unknown", "particle physics|atomic physics|standard model"],
    ["quantum-computing", "Quantum computing", "sums", "Bits and qubits|Quantum gates|Entanglement|Bell's experiment|A first quantum algorithm|Shor and Grover|Errors and noise|What these machines can and cannot do", "quantum computing|quantum computers"],
  ]],
  ["chemistry", "Chemistry", "molecules", "nav-molecules", "Molecules", [
    ["chem-basics", "Atoms and reactions", "sums", "What atoms are made of|The periodic table|How atoms bond|Reading a chemical formula|Balancing a reaction|The mole|Acids and bases|Rust, fire and batteries", "chemistry"],
    ["organic", "Organic chemistry", "", "Why carbon is special|Chains and rings|Reading a structure drawing|Alcohols and acids|Molecules and their mirror images|How reactions happen step by step|Plastics|The molecules of life", "organic chemistry"],
    ["biochem", "Biochemistry", "", "Water and life|Amino acids and proteins|How enzymes work|Sugars and starches|Fats and membranes|How a cell makes energy|DNA and RNA|Vitamins and minerals", "biochemistry"],
  ]],
  ["biology", "Biology", "water", "nav-body", "Human body", [
    ["cells", "Cells and life", "", "What makes something alive|Inside a cell|The cell membrane|How cells get energy|How cells divide|DNA|From gene to protein|From one cell to a body", "biology|cell biology|cells"],
    ["genetics", "Genetics", "", "What a gene is|Dominant and recessive|Chromosomes|Mutations|Traits with many genes|Genes and surroundings|Reading a genome|Editing genes", "genetics|dna"],
    ["evolution", "Evolution", "", "What Darwin saw|Natural selection|Where variety comes from|How new species form|Fossils and dating|The tree of life|How humans evolved|Evolution we can watch today", "evolution"],
    ["ecology", "Ecology", "", "What an ecosystem is|Food webs|The carbon and nitrogen cycles|How populations grow|Living together|Biodiversity|Invasive species|How nature recovers", "ecology|ecosystems"],
    ["plants", "Plants and animals", "", "How photosynthesis works|How plants drink|Flowers and pollination|Animals without a backbone|Fish and amphibians|Reptiles and birds|Mammals|How animals behave", "botany|zoology"],
  ]],
  ["body", "Body and medicine", "body", "nav-body", "Human body", [
    ["anatomy", "How the body works", "", "The heart and the blood|The lungs|Bones and joints|Muscles|Digestion|The kidneys|Hormones|Skin", "anatomy|physiology|human anatomy|the human body"],
    ["brain", "The brain and the nerves", "", "What a nerve cell does|Parts of the brain|How we see|How we hear|Memory|Sleep|Pain|How the brain changes", "neuroscience|the brain"],
    ["medicine", "Ideas of medicine", "", "Germs and infection|The immune system|How vaccines work|How a medicine is tested|What inflammation is|How cancer begins|Reading health news|What public health does", "medicine|immunology"],
    ["nutrition", "Food and fitness", "", "What calories are|Protein, fat and carbohydrate|Vitamins and minerals|Reading a food label|Endurance|Strength|Rest and recovery|Habits that last", "nutrition|fitness"],
  ]],
  ["space", "Space", "solar", "nav-solar", "Solar system", [
    ["solar", "The solar system", "", "How the solar system formed|The Sun|The rocky planets|The giant planets|Moons|Comets and asteroids|Eclipses and seasons|Dwarf planets", "the solar system|planets"],
    ["stars", "Stars and galaxies", "", "How stars are born|Why stars shine|The life of a star|Supernovas and neutron stars|Black holes|The Milky Way|Other galaxies|How far away things are", "astronomy|astrophysics|stars|galaxies"],
    ["cosmos", "The universe", "", "The Big Bang|The oldest light|The growing universe|Dark matter|Dark energy|Where the elements come from|Is there other life|How the universe may end", "cosmology|the universe"],
    ["rockets", "Rockets and spaceflight", "sums", "How a rocket works|Why rockets have stages|What an orbit is|Changing orbit|Coming back to Earth|Living in space|Probes and rovers|Going to Mars", "rocket science|spaceflight|orbital mechanics"],
  ]],
  ["earth", "Earth and climate", "world", "nav-world", "World", [
    ["geology", "Rocks, volcanoes and earthquakes", "", "Inside the Earth|Moving plates|Volcanoes|Earthquakes|Three kinds of rock|How mountains rise and wear down|Reading layers of rock|Fossils and deep time", "geology"],
    ["weather", "Weather", "", "What air pressure is|Why wind blows|How clouds form|Rain and snow|Warm and cold fronts|Thunderstorms|Hurricanes|How a forecast is made", "weather|meteorology"],
    ["climate", "Climate", "", "Weather and climate|The greenhouse effect|The carbon cycle|Ice ages|How past climates are measured|What is changing now|What climate models do|What can be done", "climate|climate change|climate science"],
    ["oceans", "Oceans", "", "Why the sea is salty|Tides|Currents|Waves|Life at the surface|Coral reefs|The deep sea|How oceans shape the weather", "oceanography|oceans|the ocean"],
    ["geography", "Countries and maps", "", "How to read a map|Latitude and longitude|Continents and oceans|Rivers and mountains|Why cities are where they are|Borders|Where people live|Trade routes", "geography"],
  ]],
  ["engineering", "Engineering", "workshop", "nav-physics", "Physics playground", [
    ["structures", "Buildings and bridges", "sums", "Loads and forces|Pushing and pulling inside a beam|Steel, concrete and wood|Arches|Trusses|Kinds of bridges|Tall buildings|Why structures fail", "civil engineering|structural engineering|engineering"],
    ["electronics", "Electronics", "sums", "Reading a circuit diagram|Resistors|Capacitors|Diodes|Transistors|Logic gates|Sensors|Building a first circuit safely", "electronics|electrical engineering"],
    ["machines", "Machines and engines", "sums", "Levers and pulleys|Gears|Bearings|The petrol engine|The electric motor|Pumps and hydraulics|How planes fly|Robots", "mechanical engineering|robotics|machines"],
  ]],
  ["coding", "Coding", "addons", "nav-workshop", "Workshop", [
    ["python", "Python", "code:python", "Your first program|Names and values|Making decisions|Repeating things|Lists|Functions|Dictionaries|Working with text|Reading a file|Finding mistakes", "python|coding|programming|code|program|to code|to program|how to code|how to program"],
    ["javascript", "JavaScript", "code:javascript", "Your first script|Values and names|Making decisions|Loops|Functions|Arrays|Objects|Changing a web page|Reacting to a click|Waiting for data", "javascript|js"],
    ["web", "Web pages with HTML and CSS", "code:html", "What a web page is|Headings and paragraphs|Links and pictures|Lists and tables|Colors and type|The box model|Laying out with flexbox|Pages that fit a phone", "html|css|web design|web development|html and css"],
    ["sql", "Databases with SQL", "code:sql", "What a database is|Asking for rows|Filtering|Sorting|Counting and grouping|Joining two tables|Adding and changing rows|Designing tables", "sql|databases"],
    ["algorithms", "Algorithms", "code:python", "What an algorithm is|How fast is fast|Searching|Sorting|Recursion|Stacks and queues|Trees|Graphs and shortest paths", "algorithms|data structures"],
    ["rust", "Rust", "code:rust", "Your first program|Variables|Functions|Ownership|Borrowing|Structs and enums|Handling errors|Collections", "rust"],
    ["c", "C", "code:c", "Your first program|Variables and types|Decisions and loops|Functions|Arrays and text|Pointers|Memory|Structs", "c programming|c language"],
  ]],
  ["computers", "Computers and AI", "models", "nav-workshop", "Workshop", [
    ["computing", "How computers work", "", "Ones and zeros|Logic gates|The processor|Memory and storage|What an operating system does|How the internet works|What happens when you open a page|How files are compressed", "computer science|computers"],
    ["ai", "How AI works", "", "What a model is|Learning from examples|Neural networks|How training works|How a language model writes|Why models make things up|Pictures and sound|Using AI wisely", "ai|artificial intelligence|machine learning|deep learning|neural networks"],
    ["security", "Staying safe online", "", "What attackers want|Strong passwords|Two-step sign-in|Spotting a fake message|How encryption works|Updates and backups|Privacy|What to do after a break-in", "cybersecurity|cyber security|online safety"],
  ]],
  ["languages", "Languages", "language", "nav-translate", "Translator", []],
  ["history", "History", "wiki", "nav-world", "World", [
    ["ancient", "The ancient world", "", "The first cities|Egypt|Mesopotamia|Ancient India|Ancient China|Greece|Rome|Why empires fall", "ancient history|history"],
    ["middle", "The Middle Ages", "", "After Rome|The rise of Islam|Life in a village|Knights and castles|The Silk Road|The Mongol Empire|The Black Death|Kingdoms of Africa", "medieval history|the middle ages"],
    ["modern", "The making of the modern world", "", "The Renaissance|The age of exploration|The Atlantic slave trade|The scientific revolution|The American Revolution|The French Revolution|The Industrial Revolution|Empires and independence", "modern history|world history"],
    ["century", "The twentieth century", "", "The First World War|The Russian Revolution|The Great Depression|The Second World War|The Holocaust|The Cold War|The civil rights movement|The digital age", "20th century history|the 20th century"],
    ["usa", "History of the United States", "", "The first peoples|The colonies|Independence|The Constitution|Slavery and the Civil War|Reconstruction|Becoming a world power|From the 1960s to today", "american history|us history"],
  ]],
  ["philosophy", "Philosophy", "reasoning", "nav-wiki", "Wikipedia", [
    ["thinkers", "Great questions of philosophy", "", "What philosophy is|Socrates and the examined life|What can we know|Mind and body|Free will|What makes an act right|The meaning of life|What is a just society", "philosophy"],
    ["logic", "Logic and clear thinking", "", "What an argument is|True and valid|If and then|Common mistakes in reasoning|Evidence|Thinking in probabilities|Biases|Changing your mind", "logic|critical thinking"],
    ["ethics", "Ethics", "", "Why be good|Consequences|Duties|Character|Fairness|Rights|Hard cases|Ethics of new technology", "ethics|moral philosophy"],
    ["religions", "Religions of the world", "", "What a religion is|Judaism|Christianity|Islam|Hinduism|Buddhism|Other traditions|Religion and daily life", "religion|religions|world religions"],
  ]],
  ["mind", "Mind and behavior", "memory", "nav-body", "Human body", [
    ["psychology", "Psychology", "", "What psychology studies|How we learn|How memory works|Emotions|Personality|How children develop|How groups change us|What a good study looks like", "psychology"],
    ["learning", "Learning how to learn", "", "Why cramming fails|Testing yourself|Spacing it out|Taking notes that help|Attention|Sleep and memory|Learning a skill|Staying with it", "studying|how to learn|how to study"],
    ["sociology", "People and societies", "", "What a society is|Families|Culture|Norms|Class and inequality|Cities|Migration|How societies change", "sociology|anthropology"],
  ]],
  ["money", "Money and business", "markets", "nav-markets", "Markets", [
    ["personal", "Your own money", "sums", "Where the money goes|A budget that works|Interest|Paying off debt|An emergency fund|What insurance is for|Saving for later|Avoiding scams", "personal finance|budgeting|money"],
    ["investing", "Investing", "sums", "What a share is|What a bond is|Risk and return|Spreading the risk|Funds|Compound growth|What fees cost|Why timing the market is hard", "investing|the stock market|stocks"],
    ["economics", "Economics", "sums", "Supply and demand|What prices do|Competition and monopoly|What money is|Inflation|Unemployment|Trade between countries|What a central bank does", "economics|microeconomics|macroeconomics"],
    ["business", "Starting a business", "", "Finding a real problem|Knowing your customer|A simple plan|Setting a price|Getting the first sales|Keeping the books|Hiring|When to stop or grow", "business|entrepreneurship"],
    ["accounting", "Accounting", "sums", "What accounting is for|Debits and credits|The balance sheet|The income statement|Cash flow|Assets that lose value|Reading a company report|Common warning signs", "accounting|bookkeeping"],
    ["marketing", "Marketing and selling", "", "What marketing is|Who it is for|Saying what makes you different|A clear message|Where people find you|Listening while selling|Measuring what works|Honest persuasion", "marketing|sales"],
  ]],
  ["society", "Law and society", "permissions", "nav-wiki", "Wikipedia", [
    ["law", "How law works", "", "What law is for|Where laws come from|Civil and criminal|What a contract is|Courts and judges|Evidence and proof|Rights|Law between countries", "law"],
    ["government", "Government and politics", "", "What a state is|Kinds of government|Dividing power|Elections|Parties|The press|Taxes and budgets|How a citizen can be heard", "politics|government|civics|political science"],
    ["world", "Countries and diplomacy", "", "Why countries cooperate|Why wars begin|The United Nations|Alliances|Trade agreements|Sanctions|Making peace|Problems no country solves alone", "international relations|geopolitics|diplomacy"],
  ]],
  ["art", "Art and design", "draw", "nav-draw", "Whiteboard", [
    ["drawing", "Drawing", "", "Seeing what is there|Lines|Simple shapes|Light and shadow|Perspective|Proportions of a face|Hands and figures|A habit of sketching", "drawing|how to draw|to draw"],
    ["arthistory", "Art history", "", "Cave paintings|Art of Egypt and Greece|The Renaissance|Baroque|Impressionism|Cubism and after|Art beyond Europe|How to look at a painting", "art history|art"],
    ["photo", "Photography", "", "Light|Aperture|Shutter speed|ISO|Composition|Portraits|Landscapes|Editing with care", "photography"],
    ["design", "Design", "", "What design is for|Contrast|Alignment|Color|Type|White space|Designing for everyone|Testing a design", "design|graphic design"],
  ]],
  ["music", "Music", "music", "nav-play", "Instruments", [
    ["theory", "Music theory", "", "Notes and the staff|Rhythm|Major and minor scales|Intervals|Chords|Keys|Chord progressions|Writing a melody", "music|music theory|how to read music|to read music"],
    ["piano", "First steps at the piano", "", "Finding your way on the keys|How to sit and hold your hands|A five-note tune|Reading the right hand|Reading the left hand|Both hands together|Three chords for many songs|How to practice", "piano|the piano|to play piano|to play the piano|how to play piano|how to play the piano"],
    ["guitar", "First steps on the guitar", "", "Parts of a guitar|Tuning|Holding a string down|Two easy chords|Changing chords|Strumming|Reading tabs|A first song", "guitar|the guitar|to play guitar|to play the guitar|how to play guitar|how to play the guitar"],
    ["musichistory", "A history of music", "", "The oldest instruments|Bach and the Baroque|Mozart and Haydn|Beethoven|Blues and jazz|Rock and pop|Hip-hop|Music around the world", "music history"],
  ]],
  ["words", "Writing and speaking", "write", "nav-words", "Dictionary", [
    ["writing", "Clear writing", "", "One idea to a sentence|Plain words|Paragraphs|Starting well|Cutting|Punctuation|Emails that get answers|Rewriting", "writing|how to write better|grammar"],
    ["stories", "Writing stories", "", "A character who wants something|Where it happens|Trouble|Point of view|Dialogue|Showing and telling|Endings|Finishing a draft", "creative writing|fiction writing"],
    ["speaking", "Speaking in public", "", "Nerves|Knowing your listeners|One clear message|A strong opening|Telling a story|Voice and pauses|Slides that help|Answering questions", "public speaking"],
    ["literature", "Reading great books", "", "How to read closely|Homer|Shakespeare|The novel is born|Tolstoy and Dostoevsky|Poetry|Magical realism|Science fiction", "literature"],
  ]],
  ["life", "Everyday skills", "cook", "nav-cook", "Cook with me", [
    ["cooking", "Cooking", "", "Knives and safety|Salt, fat, acid and heat|Eggs|Rice and pasta|Roasting vegetables|A simple sauce|Cooking meat safely|Baking bread", "cooking|how to cook|to cook"],
    ["garden", "Gardening", "", "Soil|Sun and water|Starting from seed|Easy vegetables|Compost|Pruning|Pests without poison|A year in the garden", "gardening"],
    ["home", "Looking after a home", "", "A basic tool kit|Fixing a dripping tap|Unblocking a drain|Filling a hole in a wall|Painting a room|What a fuse does|Saving energy|When to call a professional", "home repair|diy"],
    ["firstaid", "First aid", "", "Checking that it is safe|Calling for help|Bleeding|Burns|Choking|What CPR does|Stroke and heart attack signs|Where to take a real class", "first aid"],
    ["people", "Working with people", "", "Listening|Asking good questions|Giving feedback|Hard conversations|Negotiating|Leading a small team|Managing your time|Interviews", "leadership|communication skills|negotiation|time management"],
  ]],
];

const TONGUES = { es: "Spanish", fr: "French", it: "Italian", pt: "Portuguese", de: "German", nl: "Dutch", ja: "Japanese", zh: "Chinese", ko: "Korean", ru: "Russian", ar: "Arabic", hi: "Hindi" };
const freeze = course => Object.freeze({ ...course, lessons: Object.freeze(course.lessons.split("|")), also: Object.freeze([...course.also ? course.also.split("|") : [], course.name.toLowerCase()]) });
// The phrases of these are written by hand (lesson-phrases.mjs): `phrases` marks a course that needs no model.
const tongue = (id, name) => freeze({ id: `speak-${id}`, name, kind: "tongue", tongue: name, lang: id, phrases: true, lessons: PHRASE_LESSONS.join("|"), also: { zh: "mandarin|mandarin chinese", pt: "brazilian portuguese" }[id] ?? "" });

export const SUBJECTS = Object.freeze(SUBJECTS_TABLE.map(([id, name, icon, view, viewName, rows]) => {
  const courses = id === "languages" ? Object.keys(PHRASES).map(code => tongue(code, TONGUES[code]))
    : rows.map(([key, label, kind, lessons, also]) => { const [what, code = ""] = kind.split(":"); return freeze({ id: key, name: label, kind: what, code, lessons, also }); });
  return Object.freeze({ id, name, icon: `app-${icon}`, view, viewName, courses: Object.freeze(courses) });
}));
export const COURSES = Object.freeze(SUBJECTS.flatMap(subject => subject.courses));
export const courseById = (id, own = []) => COURSES.find(course => course.id === id) ?? own.find(course => course.id === id) ?? null;
export const subjectOf = id => SUBJECTS.find(subject => subject.courses.some(course => course.id === id)) ?? null;

// ── What was asked for ────────────────────────────────────────
const bare = text => String(text ?? "").toLowerCase().replace(/[’']/g, "'").replace(/[^\p{L}\p{N}+#' ]+/gu, " ").replace(/\s+/g, " ").trim();
const AROUND = /^(?:(?:the )?(?:basics|fundamentals|foundations|essentials) of |(?:basic|beginner'?s?|introductory|intro to|introduction to|everything about|all about|some|a little) )+/;
const TONGUE_ASK = /^(?:(?:how )?to )?(?:speak|read|write|understand)(?: (?:in|and \w+))? /;
/** The course whose name or other name is exactly what was asked for, or null. "Black holes" is one lesson, "quantum physics" is a course. */
export function matchCourse(brief, own = []) {
  const said = bare(brief).replace(/ (?:for (?:beginners|adults|dummies)|from (?:scratch|zero|the (?:beginning|start|ground up))|course|class|lessons?|language)$/, "").replace(AROUND, "");
  if (!said) return null;
  const spoken = said.replace(TONGUE_ASK, "");
  return own.find(course => bare(course.name) === said || bare(course.brief) === said) ?? COURSES.find(course => course.also.includes(said))
    ?? (spoken !== said ? COURSES.find(course => course.kind === "tongue" && course.also.includes(spoken)) : null) ?? null;
}

const SUBJECT_ALSO = { math: "maths", maths: "maths", languages: "languages", "a language": "languages", "a new language": "languages", "foreign languages": "languages", business: "money", finance: "money", "money": "money", health: "body", "the body": "body", engineering: "engineering", writing: "words" };
/** The subject that was named, when it is wider than one course: "mathematics". */
export function matchSubject(brief) {
  const said = bare(brief).replace(AROUND, "");
  return SUBJECTS.find(subject => subject.name.toLowerCase() === said) ?? SUBJECTS.find(subject => subject.id === (Object.hasOwn(SUBJECT_ALSO, said) ? SUBJECT_ALSO[said] : "")) ?? null;
}

const CODES = [["python", "python"], ["javascript|typescript|node|react", "javascript"], ["html|css", "html"], ["sql|postgres|mysql", "sql"], ["rust", "rust"], ["java", "java"], ["go|golang", "go"], ["swift", "swift"], ["kotlin", "kotlin"], ["c\\+\\+", "cpp"], ["c#", "csharp"], ["php", "php"], ["ruby", "ruby"], ["bash|shell scripting", "bash"], ["coding|programming|scripting|software", "python"]];
const SUMS = /\b(?:maths?|mathematics|algebra|geometry|calculus|equations?|statistics|probability|physics|mechanics|dynamics|chemistry|engineering|finance|numbers?|trigonometry|topology|theorems?)\b/;
/** What a step of a course the owner named may hold. */
export function kindFor(name) {
  const said = bare(name), spoken = /^(?:(?:how )?to )?speak (\p{L}+)$/u.exec(said) ?? /^(\p{L}+) (?:language|phrases|vocabulary)$/u.exec(said);
  if (spoken) return { kind: "tongue", tongue: spoken[1].replace(/^./, c => c.toUpperCase()), lang: "" };
  const code = CODES.find(([words]) => new RegExp(`(?:^| )(?:${words})(?= |$)`).test(said));
  return code ? { kind: "code", code: code[1] } : SUMS.test(said) ? { kind: "sums" } : { kind: "" };
}

// ── A course on anything else: its lessons are named by the model ─
export const OWN_LESSONS = 8;
export const outlinePrompt = (brief, level) => `Plan a course of ${OWN_LESSONS} lessons for someone who wants to learn: "${String(brief).replace(/"/g, "'")}".
${levelOf(level).learner} The first lesson needs nothing before it, and each later one builds on the ones before. Every lesson is about a different part of the subject.
Reply with only the plan, in exactly this layout:
Title: the plain name of the subject, under 6 words
1. lesson name, under 7 words
2. lesson name, under 7 words`;
const clean = text => String(text).replace(/\*\*|__|`/g, "").replace(/^["'“]|["'”]$/g, "").replace(/\s+/g, " ").trim();
/** {name, lessons} or null. */
export function readOutline(text) {
  const rows = String(text ?? "").split("\n").map(line => line.trim()), lessons = [];
  for (const row of rows) {
    const found = /^(?:\*\*)?(?:lesson )?(\d{1,2})[.):]\s*(.+)$/i.exec(row); if (!found) continue;
    const name = clean(found[2].split("|")[0]).replace(/^lesson \d+[:.]?\s*/i, "").replace(/[.:]$/, "").slice(0, 80);
    if (name && !lessons.some(had => had.toLowerCase() === name.toLowerCase())) lessons.push(name);
  }
  const title = rows.map(row => /^[*_#\s]*title[*_]*\s*:[*_]*\s*(.+)$/i.exec(row)?.[1]).find(Boolean);
  return title && lessons.length >= 3 ? { name: clean(title).replace(/^./, c => c.toUpperCase()).slice(0, COURSE_LIMITS.name), lessons: lessons.slice(0, COURSE_LIMITS.lessons) } : null;
}

// ── What is added to the prompts for one lesson of a course ────
const phraseShape = name => `Write one short paragraph that says when these words are used. Then write four lines, each with one short everyday phrase in ${name} that people there really say. Each line has three parts with an upright bar between them: the phrase, how to say it, and what it means. For Spanish such a line would be:
Hola | OH-lah | Hello
Write yours in ${name}.`;
/** The place of a lesson in its course, for the plan and for every step. */
export const placeInCourse = course => course ? `This is lesson ${course.at + 1} of ${course.of} in a course called "${course.name}".${course.before?.length ? ` Earlier lessons were: ${course.before.join("; ")}. Do not teach those again.` : ""}${course.after?.length ? ` Later lessons will be: ${course.after.join("; ")}. Leave those for later.` : ""}` : "";
/** How a step of this kind is written, or "" for plain words. */
export function stepShape(course) {
  if (course?.kind === "tongue") return phraseShape(course.tongue);
  if (course?.kind === "code") return `Write one short paragraph that explains the idea. Then show it in one fenced code block that starts with \`\`\`${course.code}, at most 12 lines, complete and correct. Then write one line that starts with "Example:" and says in words what that code does or prints.`;
  if (course?.kind === "sums") return `Write two short paragraphs. When a formula helps, write it between dollar signs, such as $E = mc^2$, and say in words what every letter stands for. Then write one line that starts with "Example:" and works one example through with small numbers, checking each step.`;
  return "";
}
export const phraseOf = text => { const parts = String(text).split("|").map(part => clean(part)).filter(Boolean); return parts.length === 3 && !text.startsWith("```") ? { words: parts[0], sound: parts[1], means: parts[2] } : null; };

// ── What is kept ──────────────────────────────────────────────
/** {[course id]: {level, done: [lesson numbers], own?}}. The words of a lesson are kept with the lessons. */
export function admitCourses(raw) {
  const kept = {}; let own = 0;
  for (const [id, each] of Object.entries(raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {})) {
    if (!each || typeof each !== "object" || !/^[\w-]{1,60}$/.test(id) || id === "__proto__") continue;
    const known = COURSES.find(course => course.id === id), mine = known ? null : admitOwn(id, each.own);
    if (!known && (!mine || ++own > COURSE_LIMITS.own)) continue;
    const count = (known ?? mine).lessons.length;
    kept[id] = { level: levelOf(each.level).id, done: [...new Set((Array.isArray(each.done) ? each.done : []).filter(n => Number.isInteger(n) && n >= 0 && n < count))].sort((a, b) => a - b), last: typeof each.last === "string" && !Number.isNaN(Date.parse(each.last)) ? each.last : "", ...(mine && { own: mine }) };
  }
  return kept;
}
function admitOwn(id, raw) {
  const lessons = (Array.isArray(raw?.lessons) ? raw.lessons : []).filter(name => typeof name === "string" && name.trim()).map(name => name.slice(0, 80)).slice(0, COURSE_LIMITS.lessons);
  if (typeof raw?.name !== "string" || !raw.name.trim() || lessons.length < 3) return null;
  const text = (value, limit) => typeof value === "string" ? value.slice(0, limit) : "";
  return { id, name: raw.name.slice(0, COURSE_LIMITS.name), brief: text(raw.brief, 300), kind: ["sums", "code", "tongue"].includes(raw.kind) ? raw.kind : "", code: text(raw.code, 20), tongue: text(raw.tongue, 40), lang: "", lessons };
}
/** The first lesson not done yet, or -1 when all are. */
export const nextIn = (course, kept) => course.lessons.findIndex((_, i) => !kept?.done.includes(i));
