// CALM-HOME-1: everything Athena can do, sorted into a few plain groups. The
// tabs on the left, the orbs round the middle one and the pages all read this
// list. A new ability needs its button in the right page of index.html and its
// id here; tests/groups.test.mjs says so when one of them is missing.

const group = (id, name, icon, abilities) => Object.freeze({ id, name, icon, abilities: Object.freeze(abilities) });

export const GROUPS = Object.freeze([
  group("files", "Files", "files", ["nav-files", "nav-scan", "nav-pdf", "nav-writer", "nav-sheet", "nav-near", "nav-folders", "nav-photos", "nav-pc", "nav-anywhere", "nav-dictate"]),
  group("world", "World", "world", ["nav-world", "nav-now", "nav-sports", "nav-markets", "nav-map", "nav-places", "nav-sky", "nav-solar", "nav-pulse"]),
  group("create", "Create", "studio", ["nav-studio", "nav-resume", "nav-invoice", "nav-draw", "nav-workshop", "nav-graphs", "nav-play", "nav-beats", "nav-movie", "nav-programs", "nav-collage", "nav-poster", "nav-wallcal", "nav-roomplan", "nav-cards", "nav-family", "nav-qr", "nav-password"]),
  group("learn", "Learn", "lessons", ["nav-lessons", "nav-flash", "nav-kids", "nav-coding", "nav-books", "nav-law", "nav-wiki", "nav-words", "nav-translate", "nav-body", "nav-molecules", "nav-physics"]),
  group("play", "Play", "chess", ["nav-chess", "nav-guess", "nav-crossword", "nav-sudoku", "nav-solitaire", "nav-jigsaw", "nav-scores", "nav-wheel", "nav-songbook", "nav-tuner", "nav-practice", "nav-metronome", "nav-music", "nav-water", "nav-room", "nav-hands"]),
  group("day", "My day", "calendar", ["nav-calendar", "nav-reminders", "nav-lists", "nav-track", "nav-bills", "nav-habits", "nav-workout", "nav-reps", "nav-cook", "nav-mail", "nav-meeting", "nav-recorder", "nav-prompter", "nav-jobs", "nav-watch", "nav-sites", "nav-home"]),
  group("settings", "Settings", "settings", ["nav-voice", "voice-pace", "nav-voices", "nav-wake", "nav-language", "nav-access", "nav-profiles", "nav-memory", "chats-kept", "nav-privacy", "nav-permissions", "nav-backup",
    "nav-model", "nav-skills", "nav-links", "nav-addons", "nav-stay", "nav-updates", "nav-diagnostics", "nav-about", "nav-license",
    "drawer-motion", "drawer-graphics", "nav-skies", "drawer-sounds", "mic-motion", "float-athena"]),
]);
/** The groups that also float round the orb. */
export const ORB_GROUPS = Object.freeze(GROUPS.filter(({ id }) => id !== "settings"));

/** The small stars beside each big one: straight to what people open most. */
export const STARS = Object.freeze({ files: ["nav-photos", "nav-pc"], world: ["nav-sky", "nav-now"], create: ["nav-studio", "nav-draw"],
  learn: ["nav-wiki", "nav-body"], play: ["nav-chess", "nav-music"], day: ["nav-calendar", "nav-mail"] });

// Her tools, by the group whose orb lights up while she uses one.
const TOOLS = Object.freeze({ get_weather: "world", show_on_globe: "world", web_fetch: "world",
  list_folder: "files", read_file: "files", search_files: "files", write_file: "files", watch_recording: "files" });

/** The group of something she is using (an id from olympus-entities.mjs), or null. */
export function groupOf(entity) {
  const cut = String(entity).indexOf(":"), kind = entity.slice(0, cut), name = entity.slice(cut + 1);
  if (kind === "file" || kind === "photo") return "files";
  if (kind === "helper") return "day";
  if (kind === "memory") return "settings";
  if (kind === "tool") return TOOLS[name] ?? null;
  if (kind === "app") return name.startsWith("nav-addon-") ? "settings" : GROUPS.find(({ abilities }) => abilities.includes(name))?.id ?? null;
  return null;
}

// Something to say for each ability, in the words a person would use. The home
// screen offers one or two of them and Explore shows them on the cards.
export const TRY = Object.freeze({
  "nav-photos": "Open my photos", "nav-pc": "Find my resume", "nav-pdf": "Sign a PDF", "nav-writer": "Open a Word file", "nav-sheet": "Open an Excel file", "nav-scan": "Scan a letter", "nav-anywhere": "How do I ask you from another program?", "nav-dictate": "How do I dictate in Word?", "nav-now": "What's the weather?", "nav-sports": "Who is favored in the Lakers game?", "nav-markets": "Show me a chart of Bitcoin", "nav-world": "Brief me on the world",
  "nav-sky": "Show me the night sky", "nav-solar": "Fly to Mars", "nav-pulse": "Last 30 days of AI", "nav-places": "Take me to a real place", "nav-map": "Show me a street map of Boston",
  "nav-studio": "Make slides about Rome", "nav-draw": "Sketch the water cycle", "nav-workshop": "Make me a tip calculator", "nav-graphs": "Fly into the Mandelbrot set", "nav-play": "Open the instruments", "nav-beats": "Make me a lo-fi beat", "nav-movie": "Put music on my video", "nav-programs": "Get Krita", "nav-collage": "Make a collage of my photos", "nav-poster": "Make a garage sale flyer", "nav-wallcal": "Make me a calendar for next year", "nav-roomplan": "Plan my living room", "nav-near": "Send photos to my phone", "nav-resume": "Help me make a resume", "nav-invoice": "Make an invoice", "nav-cards": "Make a birthday card for Mom", "nav-family": "Start my family tree", "nav-qr": "Make a QR code for my wifi", "nav-password": "Make me a strong password",
  "nav-lessons": "Teach me quantum physics", "nav-flash": "Make flash cards about the planets", "nav-kids": "Teach my child the alphabet", "nav-coding": "Coding for kids", "nav-wiki": "Look up Mars on Wikipedia", "nav-words": "Another word for happy", "nav-body": "Show me the human heart", "nav-molecules": "Show me a water molecule",
  "nav-physics": "Knock down a temple", "nav-chess": "Let's play chess", "nav-guess": "Play a word game", "nav-crossword": "Give me a crossword", "nav-scores": "Keep score for Anna and Ben", "nav-wheel": "Spin the wheel: pizza or tacos", "nav-sudoku": "Play sudoku", "nav-solitaire": "Play solitaire", "nav-jigsaw": "Make a jigsaw puzzle of my photo", "nav-songbook": "Sheet music for Amazing Grace", "nav-tuner": "Tune my guitar", "nav-practice": "Slow down a song so I can learn it", "nav-metronome": "Metronome at 90", "nav-books": "Find me a mystery novel", "nav-law": "What are my rights if I get arrested?", "nav-music": "Play something calm", "nav-water": "Breathe with me", "nav-room": "Stand in my room", "nav-hands": "Open hand control",
  "nav-calendar": "What's on my calendar?", "nav-reminders": "What are my reminders?", "nav-lists": "Add milk to my list", "nav-track": "I spent $12 on lunch", "nav-bills": "What bills are due this week?", "nav-habits": "Start a habit of reading every day", "nav-workout": "Give me a 7 minute workout", "nav-reps": "Count my push-ups", "nav-cook": "Cook pancakes with me", "nav-mail": "Do I have new mail?", "nav-recorder": "Record a voice note", "nav-prompter": "Open the teleprompter", "nav-jobs": "Research telescopes", "nav-watch": "Watch a page for me", "nav-translate": "Open the translator",
});

/** What Explore shows large at the top, a new one each time it opens: assets/abilities/wide/<name>.webp. */
export const FIRST = Object.freeze(["nav-world", "nav-solar", "nav-body", "nav-sky", "nav-physics"]);

// Other words people use for the same thing, so Explore finds the card.
export const WORDS = Object.freeze({
  "nav-law": "legal lawyer attorney rights court case contract lease landlord tenant sue lawsuit statute constitution letter police arrest divorce will debt evict eviction evicted fired wages ticket complaint",
  "nav-markets": "stock stocks share shares crypto cryptocurrency bitcoin ethereum coin price chart candles trading technical analysis rsi macd watchlist invest nasdaq dow finance",
  "nav-pdf": "pdf redact redaction black out blackout censor hide private convert word compress smaller shrink reduce size combine merge join sign signature fill form contract lease split rotate reorder pages picture image jpg jpeg png watermark draft stamp scan document",
  "nav-writer": "word processor docx doc document documents letter letters write writing text editor edit page pages microsoft office google docs type essay report cover resign resignation complaint story poem",
  "nav-sheet": "spreadsheet spreadsheets excel xlsx csv sheet table workbook cells rows columns formula formulas sum average budget numbers google sheets calc accounting timesheet",
  "nav-scan": "scan scanner scanning paper papers document documents letter receipt form bill invoice homework photo camera straighten crop flatten shadow pdf copy digitize",
  "nav-files": "pdf word document upload attach read text", "nav-folders": "directory project many files", "nav-photos": "picture image camera gallery crop rotate cut out cutout background remove remover transparent sticker blur face faces hide censor pixelate anonymize license plate copy text words writing read ocr extract scan receipt letter sign resize smaller bigger selfie portrait editor edit",
  "nav-dictate": "dictation speech voice typing speak write talk type microphone hotkey words email text", "nav-anywhere": "selected highlighted text rewrite correct translate hotkey shortcut key keyboard quick bar overlay anywhere program window", "nav-pc": "computer desktop windows launch program application organize clean search disk", "nav-now": "forecast rain temperature headlines score game football stocks bitcoin crypto price today",
  "nav-world": "globe gods eye god's map satellite earthquake plane flight aircraft storm wind war country hurricane tornado typhoon cyclone volcano wildfire flights planes tracker ship", "nav-map": "directions address road city navigate route gps town nearby",
  "nav-places": "scan visit travel walk tour room", "nav-sky": "constellation astronomy star moon space telescope eclipse phase full", "nav-solar": "solar system space planet mars moon sun saturn orbit astronomy stars galaxy milky way black hole andromeda nebula",
  "nav-pulse": "research trend reddit news topic opinions internet month recent", "nav-studio": "powerpoint presentation word excel spreadsheet image photo draw art generate write create letter pdf 3d model scene blender",
  "nav-collage": "collage collages photo photos picture pictures combine together join merge grid frame layout montage side by side before after instagram story print border",
  "nav-poster": "poster posters flyer flyers flier leaflet handbill sign signs notice placard garage sale yard sale lost cat lost dog missing pet party event for sale tear off phone number print caption meme words text on photo design canva",
  "nav-near": "send files share transfer move copy phone pc computer tablet laptop wifi wi-fi wireless nearby airdrop quick share localsend photo photos video videos document cable usb bluetooth receive get download scan code qr handy teléfono téléphone telefono celular dateien archivos fichiers sync",
  "nav-wallcal": "calendar calendars wall printable print paper year month january february march april may june july august september october november december 2027 2028 photo photos birthdays holidays planner planning family fridge kitchen kalender calendario calendrier",
  "nav-roomplan": "room rooms floor plan floorplan layout planner furniture arrange rearrange move sofa couch bed table desk fit fits size measure scale interior design home house apartment living bedroom kitchen bathroom office 3d",
  "nav-practice": "practice practise song songs slow slower slowdown down speed tempo pitch key transpose transposer half step semitone loop looper repeat part solo riff learn by ear transcribe guitar piano bass drums violin sax singing karaoke backing track mp3 lied üben langsamer tonart canción practicar lenta tono chanson répéter ralentir tonalité canzone esercitarsi rallentare tonalità praticar devagar tom",
  "nav-prompter": "teleprompter autocue prompter cue cards script speech speak talk toast vows sermon eulogy presentation present read aloud video camera film recording youtube tiktok reel vlog scroll scrolling lines words notes public speaking mirror glass rede vortrag ablesen discurso guion discours discorso gobbo roteiro",
  "nav-bills": "bill bills subscription subscriptions rent mortgage loan insurance electricity power water gas internet phone utilities netflix spotify membership recurring monthly yearly due date late payment payments budget money costs expenses cancel tracker rechnungen fixkosten abos miete facturas recibos suscripciones alquiler factures abonnements loyer bollette abbonamenti affitto contas assinaturas aluguel",
  "nav-habits": "habit habits tracker streak streaks routine daily goal goals chain days in a row keep up resolution resolutions self improvement discipline motivation gewohnheit gewohnheiten hábito hábitos habitude habitudes abitudine abitudini",
  "nav-programs": "krita gimp inkscape kdenlive audacity opentoonz photoshop illustrator premiere paint painting draw drawing photo image vector logo cartoon audio sound video editor install get download program programs software app free open source programme programas logiciels programmi zeichnen malen dibujar dessiner disegnare",
  "nav-movie": "video videos movie film clip clips edit editing editor cut trim shorten join merge combine crop music soundtrack voice over voiceover narration mp4 mp3 mov mkv convert extract audio sound phone tiktok reel shorts youtube ffmpeg rotate turn sideways upside slow motion slower faster speed timelapse compress smaller shrink size email bearbeiten schneiden zusammenfügen editar cortar unir modifier couper assembler modificare tagliare unire",
  "nav-beats": "beat beats beatmaker maker drum drums machine loop loops music song rhythm producer producing instrumental backing track bass chords hip hop hiphop rap trap lofi lo-fi house techno disco rock reggaeton funk sequencer 808 garageband groove tempo bpm",
  "nav-resume": "resume resumé résumé cv curriculum vitae job work application apply career hire hiring profile experience skills lebenslauf bewerbung pdf word",
  "nav-invoice": "invoice invoices invoicing bill billing estimate quote quotation offer receipt customer client paid unpaid owe owed money business freelance self-employed tax vat pdf rechnung factura facture fattura fatura",
  "nav-flash": "flash cards flashcards study cards index cards vocabulary memorize memorise remember exam test quiz learn revise school anki quizlet spaced repetition times tables multiplication capitals karteikarten vokabeln",
  "nav-cards": "card cards greeting birthday christmas valentine wedding anniversary thank you get well sympathy baby congratulations invitation print fold postcard send photo wishes party invite invites invitations",
  "nav-family": "family tree genealogy ancestors ancestry gedcom myheritage grandparents grandmother grandfather parents relatives cousins relations roots heritage generations stammbaum",
  "nav-password": "password passphrase pin code generator secure random safe login security",
  "nav-words": "dictionary thesaurus word words synonym antonym opposite meaning define definition spelling vocabulary english rhyme rhymes rhyming syllable syllables pronounce",
  "nav-qr": "qr code scan scanner read reader decode barcode product isbn wifi password guests link contact business card share",
  "nav-sports": "sport odds betting bet gambling spread moneyline prediction market polymarket football basketball baseball hockey soccer nfl nba mlb nhl score standings table league super bowl",
  "nav-draw": "sketch diagram drawing paint plan flowchart board mind map timeline org chart brainstorm", "nav-workshop": "code website program build tool game make software", "nav-graphs": "math maths plot function equation calculator algebra chart savings loan interest fractal mandelbrot julia butterfly chaos knot",
  "nav-play": "piano harp drums music keyboard synth song learn", "nav-lessons": "teach study school university college course subject quiz homework tutor teacher learn education math mathematics algebra calculus statistics physics quantum chemistry biology genetics history philosophy psychology economics law coding programming python language spanish", "nav-coding": "code coding program programming blocks blockly scratch computer science children child kids school loop puzzle puzzles turtle graphics draw logic game", "nav-kids": "children child toddler preschool kindergarten abc alphabet letters numbers counting shapes colors colours draw drawing write writing handwriting trace tracing name learn coloring colouring", "nav-wiki": "encyclopedia facts search article offline",
  "nav-translate": "language spanish french speak interpreter foreign travel translate translation", "nav-body": "anatomy heart brain bones organ muscle skeleton health", "nav-molecules": "chemistry atom protein science drug",
  "nav-physics": "gravity simulation science experiment blocks temple orbit chaos pendulum silk cloth feather domino", "nav-guess": "word game puzzle letters wordle hangman daily brain spelling", "nav-books": "library free books fiction nonfiction novels textbooks gutenberg find download ebook epub kindle mobi azw3 reader reading novel story audiobook read aloud classics library christmas carol alice sherlock holmes wizard of oz", "nav-scores": "score scores scoreboard scorekeeper points counter count tally game night board game card game dice darts cards yahtzee uno rummy scrabble players winner who leads round family poker", "nav-wheel": "wheel spin spinner spinning decide decision decisions choose choice random name names picker raffle draw winner prize giveaway classroom teacher students yes no dinner who first turn lottery luck fortune", "nav-crossword": "crossword cross word puzzle clues across down daily newspaper letters game brain", "nav-sudoku": "number numbers puzzle game logic brain daily grid newspaper", "nav-solitaire": "cards card game patience klondike deck game relax", "nav-jigsaw": "jigsaw puzzle puzzles pieces photo picture game relax family kids", "nav-chess": "board opponent strategy puzzle checkmate tactics review two players", "nav-music": "song player visualizer sound mp3 audio listen piano compose relax sleep focus rain ocean waves white noise sounds nature ambient lullaby meditate asleep",
  "nav-water": "relax meditation calm breathing stress sleep meditate breathe breath anxiety", "nav-room": "ar augmented reality camera hologram", "nav-hands": "gesture camera wave touchless",
  "nav-calendar": "appointment schedule event meeting date agenda planner plan", "nav-reminders": "alarm timer remind alert routine repeat daily notify notification notifications alerts pill pills medicine", "nav-lists": "shopping list groceries grocery to-do todo tasks chores checklist packing buy", "nav-track": "spending expenses money budget water weight blood pressure sugar medicine pills sleep exercise steps journal diary health habit log pill vitamins", "nav-cook": "recipe kitchen food dinner bake baking meal timer ingredients chef oven step", "nav-mail": "email inbox message gmail outlook send reply", "nav-meeting": "record transcript minutes summary call",
  "nav-recorder": "record recorder recording voice audio sound memo memos note notes message microphone dictaphone transcribe transcript transcription text whatsapp mp3 m4a wav cut trim interview lecture background noise remove clean clear denoise hiss hum wind speech",
  "nav-songbook": "sheet music score notes song songs songbook hymn hymns hymnal carol carols christmas church lyrics words sing choir chords guitar tab tabs piano transpose key print",
  "nav-tuner": "tune tuning guitar bass ukulele violin viola cello banjo mandolin string strings pitch note out of tune microphone instrument",
  "nav-metronome": "beat beats tempo speed bpm click track rhythm time practice tap waltz drum music instrument",
  "nav-workout": "workout exercise fitness gym training stretch stretching move sport squats push-ups plank abs core legs arms back cardio leg day yoga chair desk seniors health timer interval hiit",
  "nav-reps": "rep reps repetitions counter count counting push-ups pushups squats sit-ups situps lunges jumping jacks plank exercise fitness gym camera pose trainer coach form chair physical therapy",
  "nav-jobs": "research agent background task report team helpers automate", "nav-watch": "watch page website price drop alert monitor track change notify stock sale deal shop",
  "nav-sites": "browser web form shop buy booking internet", "nav-home": "smart house light thermostat door assistant lights lamp plug lock heating",
  "nav-voice": "speak talk sound kokoro mute text speech", "voice-pace": "slow slower fast faster rate tempo voice", "nav-voices": "accent british american change other sound isabella emma heart bella sarah aoede kore nicole speaker", "nav-wake": "hey listen microphone wake word hands free", "nav-language": "spanish french german italian portuguese translate menu deutsch español français italiano português",
  "nav-access": "font size captions blind vision contrast keyboard zoom reader subtitles blindness", "nav-profiles": "kids child family user account parental parents controls guest name switch", "nav-memory": "remember forget notes name about facts",
  "nav-privacy": "data delete internet network security online private incognito clear reset wipe everything", "nav-permissions": "allow ask deny rights safe web files tools", "nav-backup": "export restore save move transfer", "nav-model": "qwen glimmer gemma gpt openai google meta ai llm gguf download faster smarter brain bigger better intelligence chatgpt",
  "nav-skills": "teach instructions prompt custom", "nav-links": "mcp server github integration connector",
  "nav-addons": "plugin extension community install", "nav-stay": "tray background close quit exit startup start boot login autostart taskbar minimize running windows", "nav-updates": "upgrade release download", "nav-diagnostics": "problem error check help broken health slow crash stuck graphics card ram lag laggy",
  "nav-about": "who information version number made by aegis", "nav-license": "key legal terms", "drawer-motion": "animation stop still battery", "nav-skies": "background backdrop wallpaper theme scenery aurora northern lights milky way sunset sunrise dawn night stars dark light mode look appearance color colors colour", "drawer-graphics": "quality fps performance slow gpu ultra card video",
  "chats-kept": "history save conversations erase forget delete clear incognito private", "drawer-sounds": "quiet volume silent tones notification notifications", "mic-motion": "microphone", "float-athena": "widget overlay launcher window floating mini",
});
const SMALL = new Set("a an the i my me to do how can is of for on in with and you she her athena please want".split(" "));
/** The words of a search that say something: "how do I make a picture" is about "make picture". */
export function wordsOf(search) {
  const words = search.toLowerCase().split(/[^\p{L}\p{N}']+/u).filter(Boolean), telling = words.filter(word => !SMALL.has(word));
  return telling.length ? telling : words;
}
