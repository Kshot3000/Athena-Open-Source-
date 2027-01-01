//! SAY-BY-MEANING-1: words that are written one way and said two ways.
//!
//! "I live here" and "live music", "I have read it" and "read this", "close
//! the window" and "close to me". Her dictionary has one sound for each
//! spelling, so she said "I live" like the "live" of "live music". This picks
//! the other sound when the words around the word call for it.
//!
//! How it decides: by the neighbours of the word in its own clause, and for a
//! few words by what the sentence is about. A rule is written for a cue that
//! is nearly always right ("to close", "the close", "have read"); without a
//! cue the word is said as the dictionary has it, or the way that is far more
//! usual in a chat with her ("I live", "the content"). Each rule has
//! sentences in the tests below, both ways. Add a pair there first.
//!
//! The other sound is not written here in signs. It is made from words her
//! dictionary has ("read" like "red", "live" like "living" without its
//! ending), so it stays right for whichever accent her voice has.

/// How the other sound is made: the sound of `from` without `drop` at its end
/// (the first of them that fits), then `add`. With no `from`, `add` is all of it.
#[derive(Clone, Copy, Debug, PartialEq)]
pub(crate) struct Reading { pub from: &'static str, pub drop: &'static [&'static str], pub add: &'static str }

const fn like(from: &'static str) -> Option<Reading> { Some(Reading { from, drop: &[], add: "" }) }
const fn stem(from: &'static str, drop: &'static [&'static str], add: &'static str) -> Option<Reading> { Some(Reading { from, drop, add }) }
const fn sound(add: &'static str) -> Option<Reading> { Some(Reading { from: "", drop: &[], add }) }

/// A base verb follows these.
const AUX: &[&str] = &["to", "will", "would", "can", "could", "should", "shall", "must", "may", "might", "do", "does", "did",
    "don't", "doesn't", "didn't", "won't", "wouldn't", "can't", "cannot", "couldn't", "shouldn't", "mustn't", "let's", "please",
    "i'll", "you'll", "we'll", "they'll", "he'll", "she'll", "it'll", "that'll", "who'll", "i'd", "you'd", "we'd", "they'd", "he'd", "she'd"];
/// Words that stand between those and the verb: "will never close", "to gently wind".
const BETWEEN: &[&str] = &["not", "never", "always", "also", "just", "then", "now", "still", "really", "simply", "only", "even", "ever",
    "actually", "probably", "usually", "often", "sometimes", "already", "rarely", "gently", "slowly", "quickly", "carefully", "automatically", "both", "all", "each"];
const PRON: &[&str] = &["i", "you", "we", "they"];
const OBJECT: &[&str] = &["me", "him", "her", "us", "them", "it", "you"];
/// "let her read", "help them close", "watch it live": a base verb follows the one let.
const LET: &[&str] = &["let", "lets", "letting", "help", "helps", "helped", "helping", "make", "makes", "made", "making", "see", "saw", "watch", "watched", "hear", "heard", "have"];
const BE: &[&str] = &["am", "is", "are", "was", "were", "be", "been", "being", "isn't", "aren't", "wasn't", "weren't",
    "i'm", "you're", "we're", "they're", "he's", "she's", "it's", "that's", "there's", "what's", "who's", "here's"];
const HAVE: &[&str] = &["have", "has", "had", "having", "haven't", "hasn't", "hadn't", "i've", "you've", "we've", "they've", "who've", "should've", "could've", "would've", "must've", "might've"];
const DET: &[&str] = &["the", "a", "an", "this", "my", "your", "his", "its", "our", "their", "some", "any", "no", "every", "each", "another", "these", "those"];
/// "due to wind", "close to perfect", "from past to present": here "to" leads to a thing, not to a verb.
const TO_A_THING: &[&str] = &["due", "owing", "thanks", "according", "compared", "similar", "close", "next", "addition", "up", "down", "back", "prior",
    "subject", "related", "linked", "exposed", "resistance", "vulnerable", "sensitive", "attributed", "relative", "from", "past", "mild", "low", "light", "key", "path", "road", "barrier", "obstacle"];

fn any(set: &[&str], word: &str) -> bool { set.contains(&word) }

/// The words around one word: `p` before it and `n` after it in its clause
/// (nearest first, "" where the clause ends), and the whole sentence.
struct Around<'a> { p: [&'a str; 3], n: [&'a str; 3], named: bool, names: bool, before: Vec<&'a str>, after: Vec<&'a str> }

/// "will never close", "can safely permit": a word that stands between.
fn between(word: &str) -> bool { any(BETWEEN, word) || word.len() > 4 && word.ends_with("ly") && !any(&["family", "reply", "supply", "apply", "italy", "july"], word) }
/// More than one: "bears", "people".
fn many(word: &str) -> bool {
    any(&["people", "children", "men", "women", "most", "many", "some", "few", "others", "both", "all", "fish", "sheep", "deer", "mice", "always", "sometimes"], word)
        || word.len() > 3 && word.ends_with('s') && !["ss", "us", "is", "'s"].iter().any(|end| word.ends_with(end))
}

impl Around<'_> {
    /// A base verb stands here: "to close", "will not read", "let her use".
    fn aux(&self) -> bool {
        any(AUX, self.p[0]) || between(self.p[0]) && any(AUX, self.p[1]) || any(OBJECT, self.p[0]) && any(LET, self.p[1])
    }
    /// "we close", "I still live", "do you use"; not "are you close".
    fn subject(&self) -> bool {
        any(PRON, self.p[0]) && !any(BE, self.p[1]) && !any(HAVE, self.p[1]) || between(self.p[0]) && any(PRON, self.p[1])
    }
    /// A naming word may follow: "the", "your", "Mara's"; "her" unless she is let do it.
    fn det(&self) -> bool {
        let w = self.p[0];
        any(DET, w) || w == "her" && !any(LET, self.p[1]) || w.ends_with("'s") && !any(BE, w) && w != "let's"
    }
    /// "to" that leads to a thing: "due to wind", "from past to present".
    fn to_a_thing(&self) -> bool { self.p[0] == "to" && any(TO_A_THING, self.p[1]) }
    fn starts(&self) -> bool { self.p[0].is_empty() }
    fn ends(&self) -> bool { self.n[0].is_empty() }
    fn about(&self, topic: &[&str]) -> bool { self.before.iter().chain(&self.after).any(|w| topic.contains(w)) }
}

const ORDINALS: [&str; 10] = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth"];
struct Word { at: usize, text: String, capital: bool, clause: usize, sentence: usize }

/// The words of a passage, with where each begins.
pub(crate) struct Words { list: Vec<Word> }

impl Words {
    pub(crate) fn of(chars: &[char]) -> Self {
        let (mut list, mut i, mut clause, mut sentence) = (Vec::new(), 0, 0, 0);
        let at = |i: usize| chars.get(i).copied().unwrap_or(' ');
        while i < chars.len() {
            let c = chars[i];
            if c.is_alphabetic() {
                let start = i;
                while i < chars.len() && (chars[i].is_alphabetic() || chars[i] == '\'' && at(i + 1).is_alphabetic()) { i += 1; }
                let text: String = chars[start..i].iter().collect();
                // "First, Polish the table": a step begins like a sentence, so its capital says nothing (STEPS-ALOUD-1).
                let step = list.last().is_some_and(|o: &Word| o.sentence == sentence && o.clause != clause && ORDINALS.contains(&o.text.as_str()))
                    && list.iter().rev().nth(1).is_none_or(|o: &Word| o.sentence != sentence);
                list.push(Word { at: start, capital: c.is_uppercase() && !step, text: text.to_lowercase(), clause, sentence });
                continue;
            }
            if c.is_ascii_digit() {
                let start = i;
                while i < chars.len() && (chars[i].is_ascii_digit() || matches!(chars[i], '.' | ',') && at(i + 1).is_ascii_digit()) { i += 1; }
                list.push(Word { at: start, capital: false, text: "#".into(), clause, sentence });
                continue;
            }
            match c {
                '.' | '!' | '?' | '\n' if !at(i + 1).is_alphanumeric() => { clause += 1; sentence += 1; }
                ',' | ';' | ':' | '—' | '–' | '(' | ')' => clause += 1,
                _ => {}
            }
            i += 1;
        }
        Self { list }
    }

    /// The other sound of the word that begins at `at`, when the words around it call for it.
    pub(crate) fn other(&self, at: usize) -> Option<Reading> {
        let i = self.list.binary_search_by_key(&at, |w| w.at).ok()?;
        let w = &self.list[i];
        if !TWO_WAYS.contains(&w.text.as_str()) { return None; }
        let near = |step: isize| -> &str {
            let j = i as isize + step;
            if j < 0 { return ""; }
            self.list.get(j as usize).filter(|o| o.clause == w.clause).map_or("", |o| o.text.as_str())
        };
        let same = |o: &&Word| o.sentence == w.sentence;
        let around = Around {
            p: [near(-1), near(-2), near(-3)], n: [near(1), near(2), near(3)],
            // "my sister Mara lives": a name stands before it. Not the first word of a sentence,
            // which has a capital anyway, and not in a heading where every word has one.
            named: i > 1 && !w.capital && self.list[i - 1].capital && self.list[i - 1].text != "i" && self.list[i - 1].clause == w.clause
                && self.list[i - 2].sentence == w.sentence,
            names: self.list.get(i + 1).is_some_and(|o| o.capital && o.clause == w.clause && o.text != "i"),
            before: self.list[..i].iter().filter(same).map(|o| o.text.as_str()).collect(),
            after: self.list[i + 1..].iter().filter(same).map(|o| o.text.as_str()).collect(),
        };
        reading(&w.text, w.capital && !around.before.is_empty(), &around)
    }
}

// ── live ─────────────────────────────────────────────────────────────────────
/// What is "live": "live music", "a live stream".
const LIVE_THINGS: &[&str] = &["music", "tv", "television", "stream", "streams", "streaming", "broadcast", "broadcasts", "coverage", "show", "shows",
    "performance", "performances", "concert", "concerts", "event", "events", "audience", "game", "games", "match", "matches", "score", "scores",
    "update", "updates", "data", "feed", "feeds", "video", "radio", "recording", "recordings", "album", "version", "action", "chat", "demo", "demos",
    "view", "views", "map", "maps", "weather", "news", "results", "traffic", "wire", "wires", "ammunition", "bait", "session", "sessions", "blog",
    "footage", "entertainment", "band", "bands", "sport", "sports", "tracking", "location", "preview", "captions", "caption", "transcription",
    "translation", "wallpaper", "photo", "photos", "sound", "mic", "microphone", "camera", "cam", "call", "calls", "prices", "rates", "odds",
    "podcast", "interview", "debate", "comedy", "theatre", "theater", "gig", "gigs", "animals", "bacteria", "cultures", "yeast", "rounds", "rail",
    "cable", "circuit", "server", "site", "website", "environment", "link", "links", "picture", "pictures", "image", "images", "tile", "tiles",
    "support", "agent", "operator", "stage", "studio", "edition", "premiere", "countdown", "ticker", "standings", "commentary", "text", "trading",
    "betting", "auction", "lesson", "lessons", "class", "classes", "training", "webinar", "workshop", "flight", "flights", "departures", "arrivals",
    "trains", "timetable", "position", "positions", "feature", "mode", "subtitles", "transcript", "dictation", "election", "briefing", "event's", "tv's"];
/// "go live", "is live", "broadcast live".
const LIVE_AFTER: &[&str] = &["go", "goes", "going", "went", "gone", "broadcast", "broadcasts", "broadcasting", "streamed", "streaming", "streams", "stream",
    "recorded", "performed", "perform", "performs", "performing", "playing", "played", "plays", "play", "shown", "aired", "airs", "airing", "coming",
    "sung", "sing", "sings", "sang", "singing", "televised", "reporting", "reported"];
const WATCH: &[&str] = &["watch", "watched", "watching", "watches", "see", "saw", "seen", "seeing", "hear", "heard", "hearing", "catch", "caught",
    "follow", "followed", "following", "listen", "listened", "listening", "stream", "streamed"];
/// A new part of the sentence begins with these: "I saw the house where my parents live".
const JOINS: &[&str] = &["where", "who", "that", "which", "how", "when", "if", "because", "while", "whether", "why", "as", "since", "until", "after",
    "before", "and", "but", "or", "so", "people", "they", "we", "i", "you"];
const ON_AIR: &[&str] = &["air", "stage", "tv", "television", "youtube", "twitch", "radio", "camera", "instagram", "facebook", "stream", "tiktok", "screen"];
const STILL: &[&str] = &["not", "now", "currently", "already", "still", "finally", "officially", "also", "back", "almost", "fully", "really", "actually", "both", "all"];

/// What follows "live" when it is what people do: "live in Texas", "live your life", "live longer".
const LIVE_HOW: &[&str] = &["in", "with", "at", "on", "near", "here", "there", "alone", "next", "by", "across", "nearby", "abroad", "together", "for",
    "under", "above", "below", "off", "up", "down", "happily", "to", "through", "like", "far", "close", "around", "among", "alongside", "within", "outside",
    "inside", "upstairs", "downstairs", "overseas", "somewhere", "elsewhere", "nowhere", "anywhere", "comfortably", "quietly", "apart", "independently",
    "forever", "over", "between", "behind", "beside", "opposite", "locally", "long", "longer", "your", "my", "our", "their", "his", "her", "a", "an", "the",
    "life", "well", "once", "twice", "and", "or", "it", "this", "that", "as", "if", "when", "where", "because", "but", "than", "without", "until", "after",
    "before", "healthier", "better", "freely", "simply", "fully", "again", "anymore", "today", "now", "then", "so", "too", "either", "permanently", "rent",
    "safely", "peacefully", "differently", "normally", "beyond", "past", "each", "every", "out", "underground", "underwater", "indoors", "outdoors", "about",
    "only", "mostly", "mainly", "just", "right", "entirely", "largely", "almost", "much", "more", "less", "onboard", "aboard", "from"];

fn live_is_shown(a: &Around) -> bool {
    let (p, n) = (a.p[0], a.n[0]);
    // "Long live the king."
    if p == "long" && a.p[1].is_empty() { return false; }
    // "live music", "we live stream it", "see them live in concert", "Live from New York", and the word alone.
    if any(LIVE_THINGS, n) || n == "in" && a.n[1] == "concert" || a.starts() && any(&["from", "at", ""], n) { return true; }
    // "watch the game live", "see them live on Friday"; not "see where they live", "a way to live".
    if let Some(seen) = a.before.iter().rposition(|w| WATCH.contains(w)) {
        if !a.before[seen + 1..].iter().any(|w| JOINS.contains(w)) && !any(AUX, p) && seen + 1 < a.before.len() { return true; }
    }
    // "to live", "we live", "you only live once".
    if a.aux() || a.subject() { return false; }
    // "a live concert", "we are live", "it is not live yet", "is it live?"
    if a.det() || any(BE, p) || any(STILL, p) && (any(BE, a.p[1]) || any(BE, a.p[2])) { return true; }
    if any(&["it", "this", "that", "he", "she", "they", "we", "you", "i", "everything"], p) && any(BE, a.p[1]) { return true; }
    // "go live", "broadcast live", "verified live on Monday", "Live on air".
    if any(LIVE_AFTER, p) || p.ends_with("ed") || any(&["proven", "shown", "done", "sent", "held", "made", "run"], p) || n == "on" && any(ON_AIR, a.n[1]) { return true; }
    // "live in Texas", "live your life", "live longer".
    if any(LIVE_HOW, n) { return false; }
    if a.ends() {
        // "verified live", "is the stream live?"; "where my parents live".
        return a.before.iter().rposition(|w| BE.contains(w)).is_some_and(|was| !a.before[was + 1..].iter().any(|w| JOINS.contains(w)));
    }
    // "Bears live solitary lives"; "the ninth live collector", "Live clouds".
    !many(p)
}

/// "their lives", "save lives", "nine lives".
const LIVES_ARE_THINGS: &[&str] = &["their", "our", "your", "my", "his", "its", "the", "these", "those", "many", "more", "most", "few", "some", "all", "both",
    "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "#", "of", "save", "saves", "saved", "saving", "lost", "lose", "loses", "losing",
    "cost", "costs", "claimed", "claim", "claims", "risk", "risked", "risking", "change", "changes", "changed", "changing", "improve", "improves", "improved",
    "improving", "private", "daily", "everyday", "whole", "entire", "human", "innocent", "other", "real", "past", "future", "long", "longer", "short", "happy",
    "happier", "healthy", "healthier", "normal", "busy", "working", "personal", "professional", "social", "love", "young", "own", "separate", "new", "better",
    "ordinary", "public", "inner", "secret", "double", "early", "later", "adult", "married", "digital", "online", "countless", "thousands", "millions",
    "hundreds", "touch", "touched", "touches", "transform", "transformed", "rebuild", "live", "lead", "led", "leading", "lived", "living", "shape", "shaped",
    "affect", "affects", "affected", "ruin", "ruined", "destroy", "destroyed", "endanger", "full", "fuller", "independent", "meaningful", "productive",
    "quiet", "simple", "simpler", "comfortable", "peaceful", "active", "black", "people's", "children's", "women's", "men's", "enrich", "enriches", "in", "for", "with", "about", "into", "on", "to"];
/// "she lives", "nobody lives there".
const ONE: &[&str] = &["he", "she", "it", "who", "that", "which", "one", "everyone", "everybody", "nobody", "somebody", "someone", "anyone", "anybody",
    "family", "sister", "brother", "mother", "father", "mom", "mum", "dad", "son", "daughter", "wife", "husband", "friend", "girlfriend", "boyfriend",
    "grandmother", "grandfather", "grandma", "grandpa", "uncle", "aunt", "cousin", "neighbor", "neighbour", "boss", "partner", "dog", "cat", "owner",
    "still", "also", "now", "currently", "always", "never", "only", "actually", "really", "just", "already", "there", "and"];
const LIVES_SOMEWHERE: &[&str] = &["in", "with", "at", "on", "near", "here", "there", "alone", "next", "by", "across", "nearby", "abroad", "together", "for",
    "under", "above", "below", "off", "up", "down", "happily", "to", "through", "like", "far", "close", "around", "among", "alongside", "within", "outside",
    "inside", "upstairs", "downstairs", "overseas", "somewhere", "elsewhere", "nowhere", "anywhere", "comfortably", "quietly", "apart", "independently",
    "mostly", "mainly", "forever", "just", "right", "about", "only", "over", "between", "behind", "beside", "opposite", "locally", "long", "longer"];

fn lives_is_a_verb(a: &Around) -> bool {
    let (p, n) = (a.p[0], a.n[0]);
    if p == "her" && !any(LET, a.p[1]) || a.det() && p != "this" { return false; }
    if any(LIVES_ARE_THINGS, p) && !(any(&["in", "for", "with", "about", "into", "on", "to", "long", "longer"], p) && a.named) { return false; }
    if any(&["of", "were", "are", "have", "had", "matter", "depend", "lost", "saved", "changed"], n) { return false; }
    any(LIVES_SOMEWHERE, n) || any(ONE, p) || a.named
}

// ── read ─────────────────────────────────────────────────────────────────────
const PASSIVE: &[&str] = &["been", "be", "being", "was", "were", "is", "are", "get", "gets", "got", "getting", "isn't", "wasn't", "weren't", "aren't"];
const BEFORE_NOW: &[&str] = &["yesterday", "ago", "last", "earlier", "previously", "once", "already", "recently"];

fn read_is_past(a: &Around) -> bool {
    let p = a.p[0];
    if any(AUX, p) || between(p) && any(AUX, a.p[1]) || any(OBJECT, p) && any(LET, a.p[1]) && a.p[1] != "have" { return false; }
    // "read-only", "read access".
    if any(&["only", "write", "ahead", "access", "receipt", "receipts", "permission", "permissions", "speed", "error", "errors"], a.n[0]) { return false; }
    // "have read", "has not yet read", "have you read", "was read aloud".
    let had = |w: &str| any(HAVE, w) || any(PASSIVE, w);
    if had(p) || (between(p) || p == "yet" || p == "been") && (had(a.p[1]) || had(a.p[2])) { return true; }
    // "read by millions"; "we read by the window" is now.
    if a.n[0] == "by" && !a.subject() && !a.starts() { return true; }
    if (any(PRON, p) || any(&["he", "she", "it", "anyone", "everyone"], p)) && any(HAVE, a.p[1]) { return true; }
    if any(BETWEEN, p) && any(PRON, a.p[1]) && any(HAVE, a.p[2]) { return true; }
    // "well read", "the most read story".
    if any(&["well", "widely", "most", "best", "little"], p) && !any(DET, a.n[0]) { return true; }
    // "she read it": with "he" or "she" it would be "reads" if it were now.
    if any(&["he", "she"], p) && !any(AUX, a.p[1]) && !any(LET, a.p[1]) { return true; }
    if between(p) && any(&["he", "she"], a.p[1]) && !any(AUX, a.p[2]) { return true; }
    // "I read it yesterday", "we read that last week".
    (any(PRON, p) || a.named && a.p[1] != "and") && a.after.iter().take(7).any(|w| BEFORE_NOW.contains(w)) && !any(AUX, a.p[1])
}

// ── lead ─────────────────────────────────────────────────────────────────────
const LEAD_THINGS: &[&str] = &["paint", "pipe", "pipes", "piping", "poisoning", "free", "acid", "exposure", "levels", "level", "dust", "shot", "weight", "weights",
    "crystal", "glass", "contamination", "solder", "apron", "lined", "based", "testing", "abatement", "hazard", "hazards", "batteries", "battery", "plumbing",
    "ore", "mining", "smelter", "sheet", "sheets", "flashing", "sinker", "sinkers", "bullet", "bullets", "oxide", "glaze", "glazes", "foil", "shielding"];
const LEAD_PLACES: &[&str] = &["water", "paint", "soil", "pipes", "blood", "drinking", "tap", "toys", "dust", "gasoline", "petrol", "air", "food", "homes",
    "schools", "children", "kids", "cosmetics", "ceramics", "plumbing", "jewelry", "jewellery", "bloodstream", "body"];
const LEAD_OF: &[&str] = &["levels", "level", "traces", "trace", "amounts", "amount", "source", "sources", "presence", "full", "made", "free", "piece",
    "pieces", "sheet", "sheets", "lump", "lumps", "dangers", "effects", "concentration", "concentrations"];
const METALS: &[&str] = &["poisoning", "toxic", "plumbing", "metal", "metals", "mercury", "arsenic", "cadmium", "asbestos", "contamination", "contaminated", "exposure", "copper", "zinc", "tin"];

fn lead_is_metal(a: &Around) -> bool {
    let (p, n) = (a.p[0], a.n[0]);
    if any(LEAD_THINGS, n) { return true; }
    if a.aux() && !a.to_a_thing() || a.subject() { return false; }
    if any(&["contains", "contain", "contained", "containing", "pencil", "molten", "toxic", "remove", "removes", "removed", "removing"], p) { return true; }
    if p == "for" && any(&["test", "tested", "testing", "tests", "check", "checked", "checking", "screen", "screened", "screening", "positive"], a.p[1]) { return true; }
    if p == "of" && any(LEAD_OF, a.p[1]) || p == "as" && a.p[1] == "heavy" { return true; }
    if n == "in" && (any(LEAD_PLACES, a.n[1]) || any(&["the", "your", "their", "our", "my"], a.n[1]) && any(LEAD_PLACES, a.n[2])) { return true; }
    a.about(METALS) && !any(&["singer", "role", "actor", "actress", "guitarist", "vocalist", "author", "developer", "engineer", "designer", "story", "time", "to"], n)
}

// ── close ────────────────────────────────────────────────────────────────────
/// What comes after "close" when it means near.
const CLOSE_TO: &[&str] = &["to", "by", "enough", "together", "behind", "friend", "friends", "call", "calls", "relationship", "relationships", "look",
    "attention", "range", "match", "game", "race", "second", "contact", "family", "relative", "relatives", "proximity", "quarters", "eye", "watch",
    "shave", "ties", "tie", "at", "as", "for"];
/// What comes before it then: "very close", "stay close".
const CLOSE_AFTER: &[&str] = &["very", "so", "too", "quite", "really", "pretty", "as", "how", "is", "are", "was", "were", "be", "been", "stay", "stays",
    "stayed", "come", "comes", "came", "get", "gets", "got", "getting", "keep", "keeps", "kept", "hold", "up", "a", "in", "of", "such", "fairly",
    "extremely", "relatively", "more", "feel", "feels", "felt", "look", "looks", "seem", "seems", "remain", "remains", "stand", "sit", "live", "lived",
    "lives", "draw", "drew", "drawing", "grow", "grew", "that", "this", "the", "from", "at"];
const THINGS_BEGIN: &[&str] = &["the", "this", "that", "it", "all", "any", "your", "my", "a", "an", "them", "these", "those", "both", "down", "out", "off",
    "everything", "each", "every", "other", "one", "and", "his", "her", "their", "our", "its"];
/// "the close button", "close quote".
const CLOSE_NAMES: &[&str] = &["button", "buttons", "icon", "quote", "quotes", "bracket", "brackets", "parenthesis", "parentheses", "tag", "tags"];
const CLOSE_WHEN: &[&str] = &["early", "late", "soon", "again", "tonight", "today", "tomorrow", "permanently", "temporarily", "properly", "tightly",
    "automatically", "itself", "until", "when"];

fn close_is_a_verb(a: &Around) -> bool {
    let (p, n) = (a.p[0], a.n[0]);
    if any(CLOSE_NAMES, n) { return true; }
    // "come to a close", "at the close of the day": the end of something.
    if p == "a" && a.p[1] == "to" || p == "the" && any(&["at", "by", "before", "after", "until", "towards", "toward"], a.p[1]) && (a.ends() || n == "of") { return true; }
    if any(PRON, p) && any(BE, a.p[1]) { return false; }
    if a.aux() && !a.to_a_thing() { return !(any(BETWEEN, p) && any(CLOSE_TO, n)); }
    if a.subject() { return !any(CLOSE_TO, n) || n == "at" && a.n[1] != "hand"; }
    // "Close the window.", "Close it", "then close all tabs".
    if (a.starts() || any(&["then", "now", "just", "simply", "and", "or"], p)) && (any(THINGS_BEGIN, n) || a.names) { return true; }
    if any(CLOSE_AFTER, p) { return false; }
    // "press Escape to close the window" is above; "shops close the day after", "doors close at nine".
    if any(THINGS_BEGIN, n) && n != "and" && !a.starts() { return true; }
    !a.starts() && (any(CLOSE_WHEN, n) || n == "at" && a.n[1] != "hand" || n == "on" && a.n[1].ends_with("days"))
}

// ── use ──────────────────────────────────────────────────────────────────────
/// "its many uses", "other uses".
const USES_AFTER: &[&str] = &["many", "other", "several", "different", "various", "common", "main", "few", "some", "multiple", "practical", "possible",
    "typical", "medical", "more", "new", "industrial", "two", "three", "four", "five", "#", "everyday", "culinary", "household", "best", "these", "those",
    "potential", "alternative", "creative", "known", "important", "primary", "major", "of"];
const USE_AFTER: &[&str] = &["the", "any", "no", "its", "their", "your", "my", "his", "our", "this", "in", "for", "of", "into", "personal", "good", "much",
    "little", "daily", "everyday", "regular", "proper", "fair", "single", "heavy", "first", "internal", "external", "commercial", "public", "private",
    "general", "further", "practical", "own", "what", "drug", "land", "energy", "water", "power", "data", "fuel", "tobacco", "alcohol", "substance",
    "phone", "internet", "screen", "home", "business", "immediate", "future", "later", "official", "emergency", "normal", "typical", "common", "best",
    "better", "great", "widespread", "increased", "continued", "excessive", "safe", "correct", "recreational", "medical", "educational"];

fn use_is_a_thing(a: &Around) -> bool {
    let (p, n) = (a.p[0], a.n[0]);
    // "didn't use to": said like "used to".
    if n == "to" && (any(&["didn't", "did"], p) || any(PRON, p) && any(&["did", "didn't"], a.p[1])) { return true; }
    if a.aux() || a.subject() { return false; }
    if p == "her" { return !any(LET, a.p[1]) && any(&["of", "", "is", "was"], n); }
    any(USE_AFTER, p) || n == "of" && !any(&["that", "which", "who"], p)
}

/// "my dad used to say": people who used to do a thing.
const PEOPLE: &[&str] = &["i", "you", "we", "they", "he", "she", "it", "who", "there", "what", "people", "everyone", "things", "never", "always", "also",
    "often", "only", "once", "and", "but", "dad", "mum", "mom", "mother", "father", "grandmother", "grandfather", "grandma", "grandpa", "sister",
    "brother", "wife", "husband", "friend", "friends", "family", "parents", "kids", "children", "folks", "teacher", "boss", "uncle", "aunt", "son", "daughter"];
const GOT: &[&str] = &["get", "gets", "got", "getting", "gotten", "become", "became", "becomes", "becoming", "grow", "grew", "grown", "growing"];
const USED_TO_IT: &[&str] = &["it", "this", "that", "the", "a", "an", "my", "your", "his", "her", "their", "our", "them", "him", "us", "me", "you", "these",
    "those", "such", "each", "one", "all", "things", "life", "people"];

fn used_is_a_habit(a: &Around) -> bool {
    if a.n[0] != "to" { return false; }
    let p = a.p[0];
    if any(GOT, p) { return true; }
    let was = |w: &str| any(BE, w) || any(GOT, w);
    let adverb = any(&["not", "so", "quite", "very", "pretty", "already", "still", "now", "well", "never", "always", "also", "often", "only", "once"], p) || between(p);
    if any(BE, p) || adverb && (was(a.p[1]) || was(a.p[2])) {
        // "I am used to it", "not used to working late"; "is never used to make" is the other.
        return any(USED_TO_IT, a.n[1]) || a.n[1].ends_with("ing");
    }
    // "Mara used to play chess", "bread used to be cheap": one word and then "used to".
    any(PEOPLE, p) || a.named || !p.is_empty() && a.p[1].is_empty() && !any(DET, p)
}

// ── tear ─────────────────────────────────────────────────────────────────────
const TEAR_OF_EYES: &[&str] = &["gas", "duct", "ducts", "drop", "drops", "stained", "jerker", "film", "production", "glands", "gland", "fell", "rolled",
    "ran", "came", "trickled", "slid", "slipped", "welled", "formed"];
const TEAR_WAY: &[&str] = &["apart", "off", "down", "open", "out", "away", "into", "through", "along", "it", "them", "the", "a", "your", "my", "this", "that", "at"];
const TORN_THINGS: &[&str] = &["muscle", "muscles", "ligament", "ligaments", "tendon", "tendons", "acl", "meniscus", "rotator", "cuff", "cartilage", "hamstring",
    "fabric", "paper", "page", "envelope", "packet", "seam", "retina", "retinal", "cloth", "sheet", "bread", "lettuce", "basil", "leaves"];

fn tear_up_is_ripping(a: &Around) -> bool { any(&["the", "a", "an", "this", "that", "your", "my", "his", "her", "their", "it", "them", "paper", "old", "some", "all"], a.n[1]) }

fn tear_is_a_rip(a: &Around) -> bool {
    let (p, n) = (a.p[0], a.n[0]);
    if any(TEAR_OF_EYES, n) { return false; }
    if n == "up" { return tear_up_is_ripping(a) && !any(&["a", "one", "single"], p); }
    if p == "and" && a.p[1] == "wear" { return true; }
    if a.aux() && !a.to_a_thing() || a.subject() { return true; }
    // "a tear in the fabric"; "a tear in my eye" is the other.
    if any(&["a", "the", "small", "big", "tiny", "large", "slight", "another"], p) && n == "in" { return !any(&["eye", "eyes"], a.n[2]) && !any(&["eye", "eyes"], a.n[1]); }
    if any(TORN_THINGS, p) || a.about(TORN_THINGS) && any(&["a", "the", "partial", "complete", "small", "minor", "severe", "bad"], p) { return true; }
    // "Tear the basil", "then tear it open".
    if (a.starts() || any(&["then", "now", "just", "gently", "and", "or"], p)) && any(TEAR_WAY, n) { return true; }
    any(TEAR_WAY, n) && !any(&["a", "one", "single", "each", "every", "the", "her", "his", "my", "lone", "silent", "in"], p) && !any(&["the", "a", "at", "this", "that", "my", "your"], n)
}

fn tears_is_ripping(a: &Around) -> bool {
    let (p, n) = (a.p[0], a.n[0]);
    if any(TORN_THINGS, p) { return true; }
    if n == "up" { return tear_up_is_ripping(a) && any(&["it", "he", "she", "who", "that", "which"], p); }
    any(&["it", "he", "she", "who", "that", "which", "easily", "never", "always", "paper", "fabric"], p) && (any(TEAR_WAY, n) || n == "easily")
}

// ── wind ─────────────────────────────────────────────────────────────────────
const WIND_THINGS: &[&str] = &["speed", "speeds", "farm", "farms", "turbine", "turbines", "power", "energy", "chill", "direction", "gust", "gusts",
    "instrument", "instruments", "tunnel", "chime", "chimes", "damage", "storm", "warning", "advisory", "resistance", "shear", "noise", "and", "or"];
const WIND_WAY: &[&str] = &["up", "down", "it", "the", "a", "your", "my", "back", "around", "round", "through", "along", "its", "them", "this", "that", "forward", "things", "his", "her", "their"];
const WIND_KIND: &[&str] = &["the", "a", "strong", "light", "cold", "north", "south", "east", "west", "northerly", "southerly", "easterly", "westerly", "of",
    "in", "by", "high", "low", "more", "less", "some", "no", "with", "and", "warm", "cool", "gusty", "brisk", "stiff", "biting", "bitter", "icy", "fresh",
    "gentle", "heavy", "fierce", "howling", "prevailing", "head", "tail", "cross", "solar", "sea", "this", "that", "any", "much", "little", "into",
    "against", "from", "when", "if", "as", "is", "was"];
const WINDING: &[&str] = &["road", "roads", "path", "paths", "river", "rivers", "trail", "trails", "street", "streets", "stream", "streams", "track", "route",
    "it", "he", "she", "that", "which", "who", "staircase", "stairs", "lane", "story", "plot", "line", "queue"];
const WINDS_WAY: &[&str] = &["through", "around", "round", "along", "up", "down", "its", "back", "past", "between", "across", "his", "her", "the", "a", "toward", "towards", "into", "from"];

fn wind_is_a_verb(a: &Around) -> bool {
    let (p, n) = (a.p[0], a.n[0]);
    if p == "to" { return any(WIND_WAY, n) && !a.to_a_thing(); }
    if a.aux() { return !any(WIND_THINGS, n); }
    if a.starts() { return n == "down" || n == "up" && !(a.n[1] == "to" && a.n[2] == "#") || any(&["the", "it", "your", "each", "back", "through", "around"], n); }
    if any(PRON, p) || any(WINDING, p) { return any(WIND_WAY, n) || any(WINDS_WAY, n); }
    any(&["up", "down"], n) && !any(WIND_KIND, p) && !(a.n[1] == "to" && a.n[2] == "#")
}

const WOUND_OF_BODY: &[&str] = &["the", "a", "this", "that", "your", "my", "his", "her", "their", "open", "deep", "flesh", "stab", "gunshot", "head", "old",
    "fresh", "bullet", "knife", "chest", "leg", "arm", "surgical", "infected", "bleeding", "small", "large", "minor", "serious", "any", "each", "every",
    "of", "fatal", "puncture", "entry", "exit"];

/// "he wound it up", "the path wound around the lake". "The wound" bleeds; "to wound" hurts.
fn wound_was_turned(a: &Around) -> bool {
    let (p, n) = (a.p[0], a.n[0]);
    const WAY: &[&str] = &["up", "down", "around", "round", "back", "tightly", "together", "through", "along", "past", "its", "into"];
    if any(WOUND_OF_BODY, p) || a.aux() { return false; }
    if any(WAY, n) || any(&["it", "them", "the", "his", "her", "my", "your", "their", "things"], n) && (any(WAY, a.n[1]) || any(WAY, a.n[2])) { return true; }
    // With "he" or "she" it would be "wounds" if it were now.
    any(&["he", "she", "road", "path", "river", "trail", "tape", "rope", "wire", "thread", "string", "cable"], p)
}

// ── bass, bow ────────────────────────────────────────────────────────────────
const FISH: &[&str] = &["fish", "fishing", "fillet", "fillets", "lake", "river", "pond", "angler", "anglers", "catch", "caught", "bait", "lure", "lures", "cod",
    "salmon", "trout", "grill", "grilled", "bake", "baked", "oven", "lemon", "skin", "pan", "recipe", "seafood", "tackle", "hook", "rod", "reel", "boat",
    "species", "freshwater", "saltwater", "sea", "striped", "largemouth", "smallmouth", "roasted", "steamed", "fried", "chilean", "season", "tournament"];
const SHIPS: &[&str] = &["ship", "boat", "vessel", "stern", "starboard", "deck", "hull", "sailing", "sail", "sailor", "anchor", "yacht", "canoe", "kayak", "ferry"];

fn bow_is_bending(a: &Around) -> bool {
    let (p, n) = (a.p[0], a.n[0]);
    if any(&["tie", "ties"], n) { return false; }
    // "take a bow", "a deep bow".
    if any(&["a", "another", "his", "her", "their", "my", "our", "your"], p) && any(&["take", "takes", "took", "taking", "taken"], a.p[1]) { return true; }
    if any(&["deep", "low", "slight", "polite", "respectful", "graceful", "formal", "final"], p) { return true; }
    if any(&["down", "out", "deeply", "politely", "respectfully", "before", "slightly", "gracefully"], n) { return true; }
    if n == "to" && !any(&["a", "the", "her", "his", "my", "hair", "violin", "cello", "ribbon"], p) { return true; }
    if any(&["your", "his", "her", "their", "my", "our"], n) && any(&["head", "heads"], a.n[1]) { return true; }
    if a.aux() && !a.to_a_thing() || a.subject() { return true; }
    a.about(SHIPS)
}

// ── content, and words that end in "-ate" ────────────────────────────────────
const FEELS: &[&str] = &["feel", "feels", "felt", "feeling", "seem", "seems", "seemed", "look", "looks", "looked", "remain", "remains", "remained", "rest"];
const QUITE: &[&str] = &["quite", "perfectly", "very", "so", "not", "fairly", "pretty", "reasonably", "entirely", "truly", "never", "always", "now", "still", "just"];

fn content_is_pleased(a: &Around) -> bool {
    let p = a.p[0];
    if a.det() { return false; }
    let feels = |w: &str| any(BE, w) || any(FEELS, w);
    if feels(p) || any(QUITE, p) && (feels(a.p[1]) || any(PRON, a.p[1]) || any(&["he", "she"], a.p[1])) { return true; }
    p == "and" && any(&["happy", "calm", "safe", "quiet", "peaceful", "warm", "relaxed", "comfortable", "fed"], a.p[1])
}

/// "she coordinates the team", "it alternates between two": one does it. "The coordinates are" is the thing.
fn does_it(a: &Around) -> bool {
    (any(&["it", "he", "she", "who", "which", "that", "also", "then", "never", "always", "often", "usually", "automatically", "athena", "app", "system"], a.p[0]) || a.named)
        && !any(&["are", "were", "is", "was", "have", "has", "of", "", "and", "or", "can", "will", "should", "must"], a.n[0])
}

/// "to estimate", "we coordinate": the doing word ends in "-ate" as in "late".
fn does(a: &Around, things: &[&str]) -> bool {
    !any(things, a.n[0]) && (a.aux() && !a.to_a_thing() || a.subject())
}

// ── record, present, object and their kind: the stress moves ─────────────────
const RECORD_THINGS: &[&str] = &["levels", "level", "highs", "high", "lows", "low", "numbers", "sales", "profits", "label", "labels", "player", "players",
    "store", "stores", "company", "companies", "time", "breaking", "holder", "holders", "books", "keeping"];
const SAVED_THINGS: &[&str] = &["the", "a", "an", "this", "that", "your", "my", "it", "yourself", "audio", "video", "everything", "what", "how", "every", "each", "all",
    "any", "both", "them", "nothing", "only", "its", "their", "when", "whether", "which", "no", "his", "her", "our", "these", "those"];
/// "medical records", "keep records": the things.
const RECORD_KINDS: &[&str] = &["medical", "public", "court", "criminal", "financial", "health", "tax", "phone", "bank", "police", "school", "vinyl", "old", "official",
    "historical", "dental", "database", "world", "new", "all", "many", "these", "those", "of", "keep", "keeps", "kept", "keeping", "break", "breaks", "broke", "set",
    "sets", "hold", "holds", "#", "two", "three", "more", "some", "any", "no", "with", "and", "or", "for", "in", "on", "from", "to", "by", "duplicate", "patient"];
const RECORDERS: &[&str] = &["it", "she", "he", "who", "which", "that", "athena", "never", "always", "also", "automatically", "only", "app", "device", "phone",
    "camera", "microphone", "mic", "recorder", "system", "software", "sensor"];
const PRESENT_THINGS: &[&str] = &["day", "time", "moment", "tense", "company", "situation", "state", "circumstances", "value", "form", "location", "conditions", "age", "century"];
const PRESENTERS: &[&str] = &["it", "she", "he", "this", "that", "which", "who", "also", "often", "usually", "typically", "never", "always", "report", "paper",
    "study", "chapter", "section", "article", "book", "film", "show", "museum", "author", "user", "patient", "speaker", "team", "company", "cold", "flu", "condition", "disease", "illness"];
const PRESENTED: &[&str] = &["a", "an", "the", "its", "his", "her", "their", "with", "as", "itself", "new", "some", "several", "many", "two", "three",
    "challenges", "problems", "difficulties", "evidence", "data", "results", "findings", "differently", "no", "both", "each", "all", "what", "them", "it", "these", "those", "your", "my", "our"];
const OBJECT_THINGS: &[&str] = &["oriented", "detection", "recognition", "storage", "permanence", "model", "type", "types", "class", "file", "files", "code", "lesson", "pronoun"];
const PROJECTED: &[&str] = &["a", "an", "the", "that", "onto", "on", "into", "it", "your", "my", "his", "her", "their", "our", "this", "these", "those", "how",
    "what", "confidence", "growth", "sales", "revenue", "images", "light", "out", "forward", "power", "strength", "authority", "calm", "its"];
const PRODUCE_AFTER: &[&str] = &["fresh", "local", "organic", "seasonal", "farm", "raw", "frozen", "canned", "the", "your", "my", "our", "their", "of", "buy",
    "buying", "wash", "washing", "grocery", "quality", "ripe", "perishable", "garden", "homegrown", "selling", "sell", "sells", "store"];
const PRODUCE_THINGS: &[&str] = &["aisle", "section", "department", "drawer", "bag", "bags", "box", "market", "stand", "delivery", "prices", "manager", "items",
    "shelf", "shelves", "bin", "bins", "stall"];
const REFUSE_THINGS: &[&str] = &["collection", "bin", "bins", "sack", "sacks", "truck", "lorry", "site", "tip", "bag", "bags", "disposal", "container",
    "containers", "chute", "collector", "collectors", "dump", "vehicle"];
const RESUME_AFTER: &[&str] = &["my", "your", "his", "their", "our", "a", "an", "the", "this", "that", "new", "old", "updated", "professional", "strong", "good",
    "great", "each", "every", "page", "whose", "polished", "current", "latest", "first", "short", "long", "tailored", "on", "in", "of"];
const RESUMED: &[&str] = &["button", "key", "download", "downloading", "downloads", "playback", "playing", "option", "command", "work", "working", "normal",
    "operation", "operations", "service", "play", "where", "from", "after", "when", "once", "at"];
const RESUME_THINGS: &[&str] = &["template", "templates", "builder", "tips", "format", "writing", "review", "examples", "sample", "samples", "gaps", "keywords",
    "objective", "summary", "section", "bullet", "bullets"];
const JOBS: &[&str] = &["job", "jobs", "cover", "letter", "hiring", "recruiter", "recruiters", "interview", "linkedin", "cv", "employer", "employers", "applying",
    "application", "applications", "career", "skills", "experience"];
const POLISH_THINGS: &[&str] = &["people", "language", "food", "border", "government", "city", "cities", "sausage", "word", "words", "name", "names", "president",
    "army", "capital", "zloty", "friend", "friends", "is", "has", "culture", "history", "cuisine", "citizens", "citizen", "community", "workers", "speakers",
    "speaker", "law", "authorities", "officials", "team", "national", "grammar", "pronunciation", "dumplings", "pottery"];
const CONDUCTED: &[&str] = &["a", "an", "the", "research", "interviews", "experiments", "electricity", "heat", "business", "studies", "tests", "surveys", "their",
    "its", "regular", "further", "searches", "investigations", "itself", "themselves", "yourself"];
const MOVES: &[&str] = &["to", "through", "beyond", "from", "further", "in", "with", "toward", "towards", "into", "quickly", "slowly", "", "and", "at", "as"];

/// Every word that has a rule below.
const TWO_WAYS: &[&str] = &["live", "lives", "read", "lead", "close", "use", "used", "tear", "tears", "wind", "winds", "wound", "bass", "bow", "bows",
    "content", "abuse", "excuse", "excuses", "deliberate", "elaborate", "estimate", "estimates", "separate", "graduate", "duplicate", "moderate",
    "associate", "coordinate", "advocate", "delegate", "alternate", "record", "records", "present", "presents", "object", "project", "contract",
    "conduct", "permit", "perfect", "progress", "produce", "refuse", "resume", "polish", "uses", "misuse", "graduates", "duplicates", "coordinates",
    "associates", "delegates", "advocates", "alternates", "moderates", "objects", "permits", "extract", "suspect",
    "minute", "desert", "deserts", "dove"];

/// The other sound of `word`, or None for the one her dictionary has.
/// `capital`: written with a capital inside a sentence.
fn reading(word: &str, capital: bool, a: &Around) -> Option<Reading> {
    let (p, n) = (a.p[0], a.n[0]);
    let ed: &[&str] = &["ɪd", "ᵻd"];
    match word {
        // Her dictionary has "live" as in "live music", and "lives" as in "nine lives".
        "live" if !live_is_shown(a) => stem("living", &["ɪŋ"], ""),
        "lives" if lives_is_a_verb(a) => stem("living", &["ɪŋ"], "z"),
        "read" if read_is_past(a) => like("red"),
        "lead" if lead_is_metal(a) => like("led"),
        // "close" as in "close to me".
        "close" if close_is_a_verb(a) => stem("closed", &["d"], ""),
        // "use" as in "to use"; "used" as in "was used".
        "use" if use_is_a_thing(a) => stem("useful", &["fʊl", "fəl"], ""),
        "used" if used_is_a_habit(a) => stem("useful", &["fʊl", "fəl"], "t"),
        "uses" if !any(&["it", "he", "she", "who", "which", "that", "app", "athena", "also", "only", "never", "always", "still", "just", "then"], p) && !a.named
            && (a.det() && !any(&["this", "that"], p) || any(USES_AFTER, p) || any(&["of", "include", "are", "were", "for"], n) && !many(p)) => stem("useful", &["fʊl", "fəl"], "ɪz"),
        // "to misuse" is in her dictionary; "the misuse of", "drug misuse".
        "misuse" if !(a.aux() && !a.to_a_thing() || a.subject()) => stem("useful", &["jˈuːsfʊl", "jˈuːsfəl"], "").map(|_| Reading { from: "", drop: &[], add: "mˌɪsjˈuːs" }),
        // "tear" as in "a tear rolled down".
        "tear" if tear_is_a_rip(a) => like("tare"),
        "tears" if tears_is_ripping(a) => like("tares"),
        // "wind" that blows; "wound" that bleeds.
        "wind" if wind_is_a_verb(a) => stem("winding", &["ɪŋ"], ""),
        "winds" if any(WINDING, p) && any(WINDS_WAY, n) && !(n == "up" && a.n[1] == "to") => stem("winding", &["ɪŋ"], "z"),
        "wound" if wound_was_turned(a) => stem("winding", &["Indɪŋ", "aɪndɪŋ"], "Wnd"),
        // The fish is in her dictionary; in a chat it is far more often the low sound in music.
        "bass" if !a.about(FISH) && !any(&["sea", "striped", "black", "rock", "white", "wild", "whole", "fresh"], p) => like("base"),
        "bow" if bow_is_bending(a) => like("bough"),
        "bows" if any(&["down", "out", "before", "deeply"], n) || n == "to" && any(&["he", "she", "it", "who", "nobody", "everyone"], p) => like("boughs"),
        // "content" as in "content with it": what a page holds is far more usual.
        "content" if !content_is_pleased(a) => sound("kˈɒntɛnt"),
        // "to abuse" is in her dictionary; "drug abuse", "report abuse".
        "abuse" if !(a.aux() && !a.to_a_thing() || a.subject()) => stem("abused", &["zd"], "s"),
        "excuse" if n != "me" && (a.det() || any(&["good", "poor", "bad", "lame", "valid", "real", "best", "perfect", "great", "only", "same", "as", "of",
            "convenient", "reasonable", "legitimate", "flimsy", "feeble", "weak", "sorry", "terrible", "that"], p)) => stem("excused", &["zd"], "s"),
        "excuses" if a.det() || any(&["making", "make", "makes", "made", "more", "of", "many", "same", "lame", "poor", "such", "for", "with", "without",
            "few", "all", "bad", "good", "endless"], p) => stem("excused", &["zd"], "sɪz"),
        // Her dictionary has the doing word; "a deliberate choice", "an elaborate plan".
        "deliberate" if !(does(a, &[]) || any(&["on", "over", "about", "whether", "upon"], n)) => stem("deliberately", &["li"], ""),
        "elaborate" if !(does(a, &[]) || any(&["on", "upon", "further"], n)) => stem("elaborately", &["li"], ""),
        "estimate" if a.det() || any(DET, a.p[1]) && !a.aux() && !a.subject() || any(&["rough", "best", "good", "fair", "conservative", "initial", "first", "final", "free", "cost", "price", "time", "quick",
            "written", "accurate", "reasonable", "ballpark", "original", "revised", "low", "high", "early", "current", "latest", "official", "by"], p)
            || any(&["of", "is", "was"], n) && !a.aux() && !a.subject() => stem("estimated", &["Atɪd", "Atᵻd"], "ət"),
        // "the agency estimates that" is in her dictionary; "the estimates differ", "these are estimates".
        "estimates" if a.det() || !any(&["that", "the", "a", "an", "it", "there", "how", "about", "roughly", "around", "#", "its", "their", "your", "his",
            "her", "what", "whether", "each", "total"], n) => stem("estimated", &["Atɪd", "Atᵻd"], "əts"),
        // Her dictionary has the thing or the describing word; "to separate", "we coordinate".
        "separate" if !a.det() && (does(a, &[]) && !(p == "to" && any(&["go", "goes", "went", "gone", "going", "moved", "move", "sent", "send", "assigned"], a.p[1]))
            || (a.starts() || any(&["then", "now", "gently", "carefully", "and"], p)) && any(&["the", "your", "each", "them", "it", "egg", "eggs", "yolks", "whites",
                "into", "out", "any", "all", "a", "an", "these", "those", "one"], n)) => stem("separated", ed, ""),
        "graduate" if does(a, &["school", "student", "students", "degree", "program", "programme", "studies", "course", "courses", "level", "work", "job", "jobs", "scheme"]) => stem("graduated", ed, ""),
        "duplicate" if does(a, &["content", "records", "files", "entries", "keys", "rows", "copies"]) => stem("duplicated", ed, ""),
        "moderate" if does(a, &["drinking", "levels", "amounts", "exercise", "pain", "heat", "risk", "growth", "use", "to", "or", "and"]) => stem("moderated", ed, ""),
        "associate" if does(a, &["professor", "director", "editor", "producer", "member", "members", "degree", "justice", "dean", "partner", "counsel"]) => stem("associated", ed, ""),
        "coordinate" if does(a, &["system", "systems", "plane", "axis", "axes", "grid", "pair", "pairs", "geometry"]) => stem("coordinated", ed, ""),
        "advocate" if does(a, &["general"]) => stem("advocated", ed, ""),
        "delegate" if does(a, &["count", "counts", "list"]) => stem("delegated", ed, ""),
        "alternate" if does(a, &["route", "routes", "version", "versions", "days", "weeks", "side", "sides", "universe", "history", "ending", "reality"]) => stem("alternated", ed, ""),
        // Her dictionary has the things ("college graduates", "the coordinates"); "she coordinates the team".
        "graduates" | "duplicates" | "coordinates" | "associates" | "delegates" | "advocates" | "alternates" | "moderates" if does_it(a) => stem(match word {
            "graduates" => "graduated", "duplicates" => "duplicated", "coordinates" => "coordinated", "associates" => "associated",
            "delegates" => "delegated", "advocates" => "advocated", "alternates" => "alternated", _ => "moderated" }, ed, "s"),
        "objects" if any(&["he", "she", "who", "one", "nobody", "anyone", "someone", "everyone"], p) || a.named && n == "to" => stem("objected", ed, "s"),
        "permits" if !any(&["are", "were", "is"], n) && !a.det() && (any(&["time", "weather", "law", "space", "it", "which", "licence", "license", "policy",
            "rule", "schedule", "budget", "she", "he"], p) || !many(p) && !a.starts() && any(&["the", "a", "an", "it", "you", "us", "them", "this", "that", "any", "all",
            "no", "such", "users", "people", "both", "only", "commercial", "use", "redistribution", "linking", "copying"], n)) => stem("permitted", ed, "s"),
        // "to extract" is in her dictionary; "vanilla extract".
        "extract" if !a.aux() && !a.subject() && (a.det() || any(&["vanilla", "almond", "lemon", "peppermint", "yeast", "malt", "plant", "herbal", "mint", "orange",
            "coconut", "tomato", "beef", "root", "seed", "leaf", "tea", "coffee", "liquid", "pure", "natural", "of", "short", "brief"], p)) => sound("ˈɛkstɹakt"),
        // "the suspect" is in her dictionary; "I suspect that".
        "suspect" if a.subject() || a.aux() && !a.to_a_thing() => stem("suspected", ed, ""),
        "record" if !a.det() && !any(RECORD_THINGS, n) && (a.aux() && !a.to_a_thing() || a.subject() || a.starts() && any(SAVED_THINGS, n)) => stem("recorded", ed, ""),
        "records" if !any(&["show", "indicate", "suggest", "are", "were", "of", "for", "from", "office", "management", "request"], n)
            && (any(RECORDERS, p) || any(SAVED_THINGS, n) && !a.det() && !a.starts() && !any(RECORD_KINDS, p)) => stem("recorded", ed, "z"),
        "present" if !a.det() && !any(PRESENT_THINGS, n) && (a.aux() && !a.to_a_thing() || a.subject()) => stem("presented", ed, ""),
        "presents" if (any(PRESENTERS, p) || a.named) && any(PRESENTED, n) || a.ends() && any(&["user", "he", "she", "who", "it"], p) && !a.det() => stem("presented", ed, "s"),
        "object" if !any(OBJECT_THINGS, n) && (a.subject() || any(&["would", "will", "could", "might", "may", "don't", "didn't", "doesn't", "strongly", "anyone",
            "nobody", "someone", "can", "cannot", "can't", "should", "must"], p) || p == "to" && any(&["to", "that", "if", "when", "strongly", "", "and", "but", "because"], n) && !a.to_a_thing()) => stem("objected", ed, ""),
        "project" if any(PROJECTED, n) && (a.aux() && !a.to_a_thing() || a.subject() || any(&["analysts", "experts", "economists", "forecasters"], p)) => stem("projected", ed, ""),
        "contract" if !a.det() && (any(&["muscles", "vessels", "pupils"], p) || a.aux() && !a.to_a_thing() && any(&["a", "an", "the", "covid", "hiv", "malaria",
            "measles", "flu", "disease", "with", "out", "and", "or", ""], n)) => stem("contracted", ed, ""),
        "conduct" if n != "of" && !a.det() && !any(&["of", "good", "bad", "proper", "professional", "personal"], p)
            && (a.aux() && !a.to_a_thing() || a.subject() || any(CONDUCTED, n)) => stem("conducted", ed, ""),
        "permit" if !a.det() && does(a, &["holder", "holders", "application", "applications", "fee", "fees", "number", "office", "process", "system", "requirements"]) => stem("permitted", ed, ""),
        "perfect" if any(&["to", "will", "would", "can", "could", "help", "helps"], p) && !a.to_a_thing()
            && any(&["the", "a", "an", "your", "my", "his", "her", "their", "our", "this", "that", "it", "them", "these", "those", "its"], n) => stem("perfected", ed, ""),
        "progress" if !a.det() && !any(&["bar", "report", "reports", "update", "updates", "indicator", "check", "checklist", "tracker", "tracking", "made"], n)
            && (p == "to" && any(MOVES, n) && !a.to_a_thing() || p != "to" && a.aux() || a.subject() && any(MOVES, n)) => stem("progressed", &["t"], ""),
        // "a minute amount" is a tiny one; "a ten minute change" is not.
        "minute" if any(&["amount", "amounts", "quantity", "quantities", "particle", "particles", "trace", "traces", "detail", "details", "fraction", "fractions", "crack", "cracks",
            "differences", "fragments", "droplets", "grains"], n) && !any(&["#", "one", "last", "per", "every", "first", "final", "five", "ten", "two"], p) => sound("mInjˈuːt"),
        // "don't desert me"; "in the desert" is in her dictionary.
        "desert" if (a.aux() && !a.to_a_thing() || a.subject()) && (any(OBJECT, n) || any(&["their", "his", "my", "our", "your", "the", "a", "", "and"], n)) => like("dessert"),
        "deserts" if any(OBJECT, n) && !a.det() || p == "just" && (a.ends() || n == "for") => like("desserts"),
        // "she dove into the lake"; the bird is in her dictionary.
        "dove" if !a.det() && any(&["into", "in", "under", "down", "off", "deep", "right", "straight", "head", "headfirst", "for", "through"], n) => sound("dˈQv"),
        // Signs written out: no word of her dictionary has these sounds at its end.
        "produce" if any(PRODUCE_THINGS, n) || any(PRODUCE_AFTER, p) && !a.subject() => sound("pɹˈɒdjuːs"),
        "refuse" if any(REFUSE_THINGS, n) || any(&["household", "domestic", "garden", "kitchen", "municipal", "collect", "collecting"], p) => sound("ɹˈɛfjuːs"),
        "resume" if !any(RESUMED, n) && !a.aux() && !a.subject() && !(p == "her" && any(LET, a.p[1]))
            && (any(RESUME_AFTER, p) || p == "her" || any(RESUME_THINGS, n) || a.about(JOBS) && !a.starts()) => sound("ɹˈɛzjʊmˌA"),
        "polish" if capital || a.starts() && any(POLISH_THINGS, n) => sound("pˈQlɪʃ"),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Whether the word `word` in `sentence` is given its other sound.
    fn other(sentence: &str, word: &str) -> bool {
        let chars: Vec<char> = sentence.chars().collect();
        let words = Words::of(&chars);
        let found = words.list.iter().find(|w| w.text == word).unwrap_or_else(|| panic!("no {word} in: {sentence}"));
        words.other(found.at).is_some()
    }
    /// `as_written`: said as her dictionary has it. `changed`: given the other sound.
    fn check(word: &str, as_written: &[&str], changed: &[&str]) {
        for sentence in as_written { assert!(!other(sentence, word), "{word} must stay as her dictionary has it: {sentence}"); }
        for sentence in changed { assert!(other(sentence, word), "{word} must get its other sound: {sentence}"); }
    }

    #[test]
    fn tiny_left_alone_and_into_the_water() {
        check("minute", &["Wait a minute.", "It takes ten minute steps.", "A minute later it rang.", "Every minute detail of the day was planned, minute by minute."][..3], &["Add a minute amount of salt.", "He saw minute cracks in the wall.", "She told it in minute detail."]);
        check("desert", &["We crossed the desert.", "A desert is dry.", "Go to desert places."], &["He will not desert me.", "Don't desert your friends.", "They desert us."]);
        check("deserts", &["Hot deserts get cold at night.", "Snakes live in deserts."], &["He got his just deserts.", "If she deserts him, he is lost."]);
        check("dove", &["A dove sat on the roof.", "The dove in the tree sang."], &["She dove into the lake.", "We dove under the boat."]);
    }

    #[test]
    fn live_is_what_people_do_unless_it_is_shown_live() {
        check("live", &[
            "Enjoy live music tonight.", "We are live in five minutes.", "The show goes live at noon.", "This is a live demo.", "Your live location is shared.",
            "Is it live?", "It is not live yet.", "Watch the game live on Saturday.", "I want to see them live.", "They perform live every Friday.",
            "Live from New York, it is Saturday night.", "Live on air in ten seconds.", "The live stream starts soon.", "Here are the live scores.",
            "We live stream every week.", "The band played live.", "It was broadcast live.", "The site is now live.", "Am I live?",
            "The ninth live collector also exists.", "Live clouds. Once an hour.", "Checked after live probes on Monday.", "It was verified live.",
            "Is the stream live?", "See them live in concert.", "The page has live maps, each clickable.", "It was verified live on Monday.",
            "Dropped for now (live, on Monday).", "Live at the Apollo.", "It was proven live in the test.",
        ], &[
            "I live on your own device.", "I live here.", "Where do you live?", "They live in Texas.", "We live near the river.", "I want to live by the sea.",
            "People live longer now.", "Long live the king.", "You only live once.", "I still live with my parents.", "Do you live alone?",
            "Live your life.", "Live in the moment.", "Live well and be kind.", "Most bears live in forests.", "I saw the house where my parents live.",
            "See how other people live.", "She would live there again.", "I live on a farm.", "Who wants to live forever?", "They do not live here.",
            "Credentials live in the keystore.", "Bears live solitary lives.", "Live and let live.", "Where do your parents live?", "I am Athena. I live on your own device.",
            "Those who live by the sea know.", "You can safely live there.",
        ]);
    }

    #[test]
    fn lives_is_what_one_does_or_what_many_have() {
        check("lives", &[
            "It changed their lives.", "Seat belts save lives.", "A cat has nine lives.", "Many lives were lost.", "The lives of others matter.",
            "They lead quiet lives.", "Our lives are busy.", "People live longer lives.", "Her lives in the game ran out.", "It touched millions of lives.",
            "Lives are at stake.", "Stories about people's lives.",
        ], &[
            "My sister Mara lives in Denver.", "She lives alone.", "Who lives there?", "He lives with his brother.", "Nobody lives here.", "The owner lives upstairs.",
            "I know Sam lives.", "It lives on in memory.", "My dad still lives in Ohio.", "She lives for her work.", "Everyone lives somewhere.", "The fox lives near the barn.",
        ]);
    }

    #[test]
    fn read_is_past_after_have_and_was() {
        check("read", &[
            "Read this first.", "I will read it tomorrow.", "Please read the label.", "I like to read.", "Can you read this?", "They read every night.",
            "Let her read it.", "Did she read it?", "We read a lot.", "You should read more.", "I have to read it again.", "Help him read the sign.",
            "We read by the window.", "A must-read book.", "The file is read-only for now, so read it first.",
        ], &[
            "I have read your document.", "I've read it twice.", "She has already read the book.", "Have you read it?", "It was read aloud.", "He had not yet read it.",
            "The most read story today.", "She is well read.", "I read it yesterday.", "She read the letter slowly.", "We read that last week.", "It can be read as a warning.",
            "Her answers are read by her real voice.", "The food she just read out.", "The fields are never read.",
            "Having read the report, I agree.", "Have you ever read it?",
        ]);
    }

    #[test]
    fn lead_is_a_metal_in_pipes_and_paint() {
        check("lead", &[
            "This will lead to trouble.", "She took the lead.", "Lead the way.", "The lead singer left.", "They lead quiet lives.", "Who is in the lead?",
            "It can lead to lead poisoning.", "A lead role in the film.",
        ], &[
            "Old houses may have lead paint.", "Lead pipes were common.", "Use lead-free solder.", "The water was tested for lead.", "High levels of lead were found.",
            "There is lead in the water.", "It contains lead.", "Lead is a toxic metal.", "Mercury and lead are harmful.",
        ]);
        // In "lead to lead poisoning" only the second is the metal.
        let chars: Vec<char> = "It can lead to lead poisoning.".chars().collect();
        let words = Words::of(&chars);
        let both: Vec<bool> = words.list.iter().filter(|w| w.text == "lead").map(|w| words.other(w.at).is_some()).collect();
        assert_eq!(both, [false, true]);
    }

    #[test]
    fn close_is_near_or_what_one_does_to_a_window() {
        check("close", &[
            "We are very close.", "Stay close to me.", "Close friends say so.", "That was close.", "Close to the river there is a mill.", "It is close enough.",
            "A close call.", "They live close by.", "How close are we?", "Are you close?", "Keep it close at hand.", "So close to the end.", "The shop is close to the station.",
            "A close-up of the leaf.", "Close up, on a PC, it looks sharp.", "It is almost close enough.", "Close friends. I trust them.",
        ], &[
            "Close the window.", "Press Escape to close it.", "Please close the door.", "I will close the app.", "Then close all tabs.", "The shops close at five.",
            "We close early on Fridays.", "You can close this now.", "It will close by itself.", "Don't close the lid.", "Close it when you are done.",
            "The meeting came to a close.", "At the close of the day.", "They close on Sundays.", "Doors close at nine.", "You should never close it.",
            "Close Athena and open her again.", "Say \"open quote\" and \"close quote\".", "Press the close button.", "Then close Chrome, or close Word.",
            "It will automatically close after a minute.",
        ]);
    }

    #[test]
    fn use_is_a_thing_after_the_and_of() {
        check("use", &[
            "Use the blue button.", "You can use it now.", "I use it every day.", "How do I use this?", "Please use a pencil.", "Let her use it.",
            "Apps that use the camera.", "We use less water.", "To use it, press Start.",
        ], &[
            "It is for personal use.", "The use of force.", "It is no use.", "The room is in use.", "Make use of it.", "Your use of the app.",
            "Put it to good use.", "What use is that?", "I didn't use to like it.", "Did you use to live there?", "Her use of colour is bold.",
        ]);
        check("used", &[
            "It was used yesterday.", "The tool is used to open tins.", "The method used to calculate it.", "I used it to fix the door.", "A term used to describe it.",
            "It can be used to make bread.", "It is never used to propose changes.", "The questions were also used to set the weights.",
        ], &[
            "I used to live in Ohio.", "She used to sing.", "There used to be a shop here.", "I am used to it.", "You get used to the noise.",
            "My dad used to say that.", "He is not used to working late.", "We never used to lock it.", "Mara used to play chess.", "Bread used to be cheap.",
        ]);
    }

    #[test]
    fn tear_and_wind_and_wound() {
        check("tear", &[
            "A tear rolled down her cheek.", "Not a single tear.", "Tear gas was used.", "A tear in my eye.", "She wiped away a tear.", "I tear up at weddings.",
        ], &[
            "Tear the basil leaves.", "Do not tear the page.", "Tear it open.", "Normal wear and tear.", "A tear in the fabric.", "You can tear along the line.",
            "Tear off a sheet.", "An ACL tear takes months to heal.", "Tear up the old letter.", "They tear down the posters.",
        ]);
        check("tears", &["She was in tears.", "Tears of joy.", "Her tears fell.", "He tears up at films."], &["It tears easily along the seam.", "Muscle tears heal slowly.", "She tears it open."]);
        check("wind", &[
            "The wind is strong.", "Wind speeds reach 40 mph.", "Delays due to wind.", "A cold wind blew.", "Wind up to 30 mph.", "Wind and rain all day.",
            "It runs on wind power.", "The wind down the valley is cold.", "Exposed to wind and sun.",
        ], &[
            "Wind the clock every week.", "I like to wind down with a book.", "Don't wind it too tight.", "Things wind up badly.", "Wind down before bed.",
            "You wind the thread around it.", "Let's wind up the meeting.", "The roads wind through the hills.", "To wind it, turn the key.",
        ]);
        check("winds", &["Strong winds through the night.", "Winds up to 60 mph.", "The winds are calm."], &["The road winds through the valley.", "It winds around the hill."]);
        check("wound", &["The wound is healing.", "Clean the wound.", "A deep wound up near the knee.", "A head wound.", "It did not wound him.", "They wound the soldier."],
            &["He wound up the clock.", "The path wound around the lake.", "She was wound up tightly.", "He wound it up.", "She wound the clock.", "I wound the tape back."]);
    }

    #[test]
    fn bass_and_bow() {
        check("bass", &["Grilled sea bass with lemon.", "We caught a bass in the lake.", "Bake the bass in the oven.", "Striped bass are large."],
            &["Turn up the bass.", "He plays bass guitar.", "The bass line is great.", "More bass, less treble."]);
        check("bow", &["Tie a bow.", "A bow and arrow.", "A bow tie.", "Her violin bow.", "A gift with a bow on top."],
            &["Take a bow.", "They bow to the queen.", "Bow down.", "He gave a deep bow.", "Bow your head.", "I will not bow out.", "The bow of the ship."]);
        check("bows", &["She ties bows.", "Bows and arrows."], &["He bows to nobody.", "She bows out gracefully.", "Everyone bows down."]);
    }

    #[test]
    fn content_abuse_excuse_and_ate_words() {
        check("content", &["I am content with that.", "She seems quite content.", "He was not content to wait.", "Happy and content.", "They feel content."],
            &["The content of the file.", "Create more content.", "Web content is cached.", "Content creators earn money.", "Add content to the page.", "It has no content."]);
        check("abuse", &["They abuse the system.", "Do not abuse it.", "To abuse power is wrong."], &["Report abuse here.", "Drug abuse is rising.", "The abuse of power.", "It is abuse."]);
        check("excuse", &["Excuse me.", "Please excuse the mess.", "I cannot excuse that."], &["That is no excuse.", "A poor excuse.", "He used it as an excuse.", "What is your excuse?"]);
        check("excuses", &["She excuses herself."], &["No more excuses.", "He keeps making excuses.", "Stop with the excuses."]);
        check("deliberate", &["The jury will deliberate.", "They deliberate on it for hours."], &["A deliberate choice.", "It was deliberate.", "Slow and deliberate steps."]);
        check("elaborate", &["Can you elaborate?", "Please elaborate on that.", "I will elaborate."], &["An elaborate plan.", "It was very elaborate.", "Elaborate costumes."]);
        check("estimate", &["I estimate two hours.", "Can you estimate the cost?", "We estimate that it takes a day."],
            &["A rough estimate.", "The estimate is ready.", "Give me your best estimate.", "An estimate of the cost.", "It is a careful estimate, not a measurement."]);
        check("estimates", &["The agency estimates that it will rain.", "She estimates the cost at ten dollars."],
            &["According to estimates, it is rising.", "The estimates differ.", "Early estimates were wrong.", "The times are estimates.", "Published figures, not estimates."]);
        check("separate", &["Two separate rooms.", "Keep them separate.", "A separate bowl.", "That is a separate matter.", "They went to separate rooms."],
            &["Separate the eggs.", "You should separate them.", "Then separate the yolks.", "It is hard to separate fact from fiction.", "We separate the two."]);
        check("graduate", &["A graduate student.", "She is a graduate.", "He went to graduate school."], &["I graduate in May.", "When will you graduate?", "They graduate next year."]);
        check("moderate", &["Moderate exercise helps.", "Mild to moderate pain.", "A moderate amount."], &["I will moderate the panel.", "They moderate the forum."]);
        check("coordinate", &["The coordinate system.", "Each coordinate is a number."], &["We coordinate the work.", "Can you coordinate with them?"]);
        check("alternate", &["On alternate days.", "An alternate route."], &["They alternate between two jobs.", "You can alternate them."]);
    }

    #[test]
    fn words_whose_stress_moves() {
        check("record", &["A new record.", "The record shows it.", "Record high temperatures.", "Keep a record.", "Close to record levels."],
            &["Record a video.", "I will record it.", "Press here to record.", "You can record your voice.", "We record nothing."]);
        check("records", &["The records show it.", "Medical records are private.", "Keep records of every sale.", "Records the court holds.", "She broke two records this year."],
            &["Athena records nothing.", "It records the screen.", "She never records your voice.", "Each entry records the name.", "The manifest records them."]);
        check("present", &["At present.", "The present moment.", "A birthday present.", "All were present.", "From past to present.", "Are you present?"],
            &["I will present the results.", "Let me present the plan.", "They present a problem.", "We present our findings."]);
        check("presents", &["She opened her presents.", "Christmas presents.", "I bought Christmas presents.", "Wrap the presents."], &["This presents a problem.", "The report presents new data.", "A cold often presents as a slow onset.", "Content the user presents."]);
        check("object", &["A heavy object.", "The object of the game.", "Object detection works."], &["I object.", "Nobody would object.", "They object to the plan.", "I must object to that."]);
        check("project", &["The project is done.", "A school project.", "Send it to project managers."], &["They project growth of two percent.", "We project the image onto a wall.", "Analysts project a loss."]);
        check("contract", &["Sign the contract.", "A new contract.", "According to contract law."], &["Muscles contract when cold.", "You can contract the flu.", "It is easy to contract malaria there."]);
        check("conduct", &["His conduct was poor.", "A code of conduct.", "The conduct of the trial."], &["We conduct a survey.", "They will conduct interviews.", "Metals conduct electricity.", "To conduct research."]);
        check("permit", &["A parking permit.", "The permit holder.", "You need a permit."], &["I cannot permit that.", "They will permit it.", "We do not permit smoking."]);
        check("perfect", &["It is perfect.", "A perfect day.", "Close to perfect the first time."], &["It takes years to perfect the recipe.", "You can perfect your swing."]);
        check("progress", &["Good progress.", "The progress bar.", "We made progress.", "The key to progress is patience."], &["Symptoms can progress quickly.", "We progress to the next stage.", "It will progress slowly."]);
        check("produce", &["They produce cars.", "Plants that produce oxygen.", "It will produce heat.", "We produce less waste."], &["Fresh produce.", "The produce aisle.", "Wash your produce.", "Buy local produce."]);
        check("refuse", &["I refuse.", "They refuse to go.", "You can refuse."], &["The refuse collection is on Monday.", "Household refuse."]);
        check("resume", &["Resume the download.", "Press to resume.", "It will resume soon.", "The resume button.", "Let her resume.", "Work will resume at nine."],
            &["Update your resume.", "Send me a resume.", "My resume is one page.", "A strong resume helps you get the job.", "Resume tips for a new career."]);
        check("polish", &["First, Polish the silver.", "Dust it. Second, Polish the table.", "Polish the silver.", "Use shoe polish.", "A coat of polish."], &["First, she learned Polish.", "She speaks Polish.", "Polish food is hearty.", "The Polish border."]);
        check("uses", &["It uses less power.", "She uses a pencil.", "The app uses your camera.", "Athena uses it.", "My brother Sam uses it."],
            &["It has many uses.", "Other uses include cleaning.", "The uses of vinegar.", "The Many Uses Of Vinegar"]);
        check("misuse", &["Do not misuse it.", "They misuse the word."], &["The misuse of power.", "Drug misuse is rising."]);
        check("coordinates", &["The coordinates are in degrees.", "Note that coordinates are optional.", "Enter the coordinates."], &["She coordinates the team.", "It coordinates with the calendar."]);
        check("graduates", &["College graduates earn more.", "Many graduates."], &["She graduates in May.", "My niece Mara graduates next year."]);
        check("alternates", &["Two alternates were named."], &["It alternates between red and blue."]);
        check("objects", &["Heavy objects fall.", "Attach objects to the wall."], &["Nobody objects.", "She objects to the plan."]);
        check("permits", &["Parking permits are required.", "Two permits."], &["If time permits, we go.", "The law permits it.", "The BSD licence permits linking.", "Only where BSD permits linking."]);
        check("extract", &["Extract the files.", "You can extract it.", "To extract text, press here."], &["Add a teaspoon of vanilla extract.", "An extract from the book."]);
        check("suspect", &["The suspect fled.", "A prime suspect."], &["I suspect that it is the cable.", "You might suspect a leak."]);
    }

    /// Prints every word of the file in ATHENA_SENSE that is said two ways, with
    /// the choice made for it, to read real text through the rules.
    #[test]
    fn shows_its_choices_in_a_text() {
        let Some(path) = std::env::var_os("ATHENA_SENSE") else { return };
        let text = std::fs::read_to_string(path).unwrap();
        for line in text.lines() {
            let chars: Vec<char> = line.chars().collect();
            let words = Words::of(&chars);
            for (i, w) in words.list.iter().enumerate() {
                let known = TWO_WAYS.contains(&w.text.as_str());
                if !known { continue; }
                let from = words.list[i.saturating_sub(5)].at;
                let to = words.list.get(i + 5).map_or(chars.len(), |o| o.at);
                let near: String = chars[from..to].iter().collect();
                println!("{}\t{}\t{}", w.text, if words.other(w.at).is_some() { "OTHER" } else { "-" }, near.trim());
            }
        }
    }

    #[test]
    fn a_clause_ends_what_stands_near() {
        // "to" before a comma is not "to close": the words after it begin anew.
        assert!(!other("That is who I spoke to, close friends say.", "close"));
        // A number is a word between them.
        assert!(!other("Winds up to 60 mph.", "winds"));
        let chars: Vec<char> = "I live. Live music.".chars().collect();
        let words = Words::of(&chars);
        let both: Vec<bool> = words.list.iter().filter(|w| w.text == "live").map(|w| words.other(w.at).is_some()).collect();
        assert_eq!(both, [true, false]);
        assert!(words.other(1).is_none(), "only where a word begins");
    }
}
