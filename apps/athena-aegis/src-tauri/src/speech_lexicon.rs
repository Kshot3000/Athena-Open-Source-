//! ATHENA-VOICE-1: text -> Kokoro phonemes, with no word ever dropped.
//!
//! sherpa-onnx 2.x phonemizes Kokoro input only through its lexicon
//! files and SILENTLY SKIPS any word that is missing (measured
//! 2026-12-08: "carries", "logged", "passes" vanished from the British
//! lexicon). Arbitrary answers are full of such words, so Athena
//! phonemizes herself: lexicon lookup, then inflection rules from the
//! base word, then the word sounded out from its letters
//! (speech_letters.rs, NAMES-1). Only abbreviations such as FBI, and
//! things nobody could say, such as "zxqv", are spelled out. The result
//! is fed to the engine as phoneme codepoints, so what is spoken is
//! exactly what was shown.
use crate::speech_letters::Letters;
use std::collections::HashMap;
use unicode_normalization::{char::is_combining_mark, UnicodeNormalization};

pub struct Lexicon {
    words: HashMap<String, String>,
    /// Names and rarer words. Kept apart: in capitals they decide nothing.
    names: HashMap<String, String>,
    letters: Option<Letters>,
}

/// Capitals that are said letter by letter although they also make a word.
const SPELLED: &[&str] = &["AARP", "ACLU", "ALS", "ASPCA", "COO", "EMF", "EMS", "EST", "ETA", "LAX", "LED", "NAACP", "SEC", "UCLA", "UPS", "USAF", "USDA", "WHO"];
/// Letters also where every word is in capitals: "WE SAW IT ON TV".
const ALWAYS_LETTERS: &[&str] = &["AM", "PM", "TV", "CD", "DVD", "ATM", "USB", "URL", "ID", "PDF", "FBI", "CIA", "IRS", "DIY", "RSVP", "ETA", "AKA", "USA", "UK", "UPS", "GPS", "SUV", "BBQ", "CEO", "PC"];
/// Two capitals are an abbreviation (AI, US, IT, TV), but not these.
const SHORT_WORDS: &[&str] = &["AN", "AS", "AT", "BE", "BY", "DO", "GO", "HE", "IF", "IN", "IS", "ME", "MY", "NO", "OF", "OH", "OK", "ON", "OR", "SO", "TO", "UP", "WE"];
/// Short forms whose full stop does not end anything.
const TITLES: &[&str] = &["mr", "mrs", "ms", "dr", "prof", "sr", "jr", "st", "vs"];
/// What stands right after a number, as in "5 km" and "20mph".
const MEASURES: &[(&str, &str)] = &[("km", "kilometres"), ("m", "metres"), ("cm", "centimetres"), ("mm", "millimetres"), ("kg", "kilograms"),
    ("g", "grams"), ("mg", "milligrams"), ("lb", "pounds"), ("lbs", "pounds"), ("oz", "ounces"), ("ft", "feet"), ("mi", "miles"),
    ("mph", "miles per hour"), ("mpg", "miles per gallon"), ("kph", "kilometres per hour"), ("ml", "millilitres"), ("hr", "hours"), ("hrs", "hours"), ("min", "minutes"),
    ("mins", "minutes"), ("sec", "seconds"), ("secs", "seconds"), ("ms", "milliseconds"), ("kb", "kilobytes"), ("mb", "megabytes"),
    ("gb", "gigabytes"), ("tb", "terabytes"), ("hz", "hertz"), ("khz", "kilohertz"), ("mhz", "megahertz"), ("ghz", "gigahertz"),
    ("mbps", "megabits per second"), ("gbps", "gigabits per second"), ("kw", "kilowatts"), ("kwh", "kilowatt hours"),
    ("gal", "gallons"), ("qt", "quarts"), ("yd", "yards"), ("yds", "yards"), ("cal", "calories"), ("kcal", "kilocalories"), ("yr", "years"), ("yrs", "years"),
    ("wk", "weeks"), ("wks", "weeks"), ("mcg", "micrograms"), ("µg", "micrograms"), ("μg", "micrograms"), ("mmhg", "millimetres of mercury"),
    ("bpm", "beats per minute"), ("px", "pixels"), ("mah", "milliamp hours"), ("h", "hours")];

/// What a short form right after a number stands for: "km" is "kilometres".
/// "5 M" and "5 G" are not metres and grams; "5 MB" and "5 GHz" are what they say.
pub(crate) fn measure(written: &str) -> Option<&'static str> {
    let small = written.to_lowercase();
    let meant = written.chars().any(char::is_lowercase) || small.ends_with('b') || small.ends_with("hz");
    MEASURES.iter().find(|(short, _)| meant && *short == small).map(|(_, full)| *full)
}

const ONES: [&str; 20] = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
    "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS: [&str; 10] = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

/// "one" to "first", "twenty two" to "twenty second".
pub(crate) fn ordinal(spoken: &str) -> String {
    let (head, last) = spoken.rsplit_once(' ').map_or(("", spoken), |(head, last)| (head, last));
    let last = match last {
        "one" => "first".into(), "two" => "second".into(), "three" => "third".into(), "five" => "fifth".into(),
        "eight" => "eighth".into(), "nine" => "ninth".into(), "twelve" => "twelfth".into(),
        ty if ty.ends_with('y') => format!("{}ieth", &ty[..ty.len() - 1]),
        other => format!("{other}th"),
    };
    format!("{head} {last}").trim().to_string()
}

pub(crate) fn number_words(n: u64) -> String {
    // "eight billion two hundred million": a big name, then what is left over.
    let big = |size: u64, name: &str| {
        let (head, rest) = (format!("{} {name}", number_words(n / size)), n % size);
        if rest == 0 { head } else { format!("{head} {}", number_words(rest)) }
    };
    match n {
        0..=19 => ONES[n as usize].to_string(),
        20..=99 => {
            let t = TENS[(n / 10) as usize];
            if n % 10 == 0 { t.to_string() } else { format!("{t} {}", ONES[(n % 10) as usize]) }
        }
        100..=999 => {
            let rest = n % 100;
            let head = format!("{} hundred", ONES[(n / 100) as usize]);
            if rest == 0 { head } else { format!("{head} and {}", number_words(rest)) }
        }
        1_000..=999_999 => {
            let rest = n % 1000;
            let head = format!("{} thousand", number_words(n / 1000));
            if rest == 0 { head } else if rest < 100 { format!("{head} and {}", number_words(rest)) } else { format!("{head} {}", number_words(rest)) }
        }
        1_000_000..=999_999_999 => big(1_000_000, "million"),
        1_000_000_000..=999_999_999_999 => big(1_000_000_000, "billion"),
        1_000_000_000_000..=999_999_999_999_999 => big(1_000_000_000_000, "trillion"),
        _ => digit_words(&n.to_string()),
    }
}

/// "5551234567" as "five five five one two …": a number that is a name.
fn digit_words(digits: &str) -> String {
    digits.chars().filter_map(|c| c.to_digit(10)).map(|d| ONES[d as usize]).collect::<Vec<_>>().join(" ")
}

const LETTERS: [&str; 26] = ["ˈA", "bˈi", "sˈi", "dˈi", "ˈi", "ˈɛf", "ʤˈi", "ˈAʧ", "ˈI", "ʤˈA", "kˈA", "ˈɛl", "ˈɛm",
    "ˈɛn", "ˈO", "pˈi", "kjˈu", "ˈɑɹ", "ˈɛs", "tˈi", "jˈu", "vˈi", "dˈʌbəlju", "ˈɛks", "wˈI", "zˈɛd"];

impl Lexicon {
    /// Earlier sources win (override file first, then the voice's
    /// own accent, then the other accent as a fallback).
    pub fn from_sources(sources: &[&str]) -> Self {
        let mut words = HashMap::new();
        for source in sources {
            for line in source.lines() {
                let mut parts = line.split_whitespace();
                let Some(word) = parts.next() else { continue };
                let phones: String = parts.collect();
                if phones.is_empty() { continue; }
                words.entry(word.to_lowercase()).or_insert(phones);
            }
        }
        Self { words, names: HashMap::new(), letters: None }
    }

    /// What to fall back on when no source has the word.
    pub fn with_names(mut self, names: &str, letters: Option<Letters>) -> Self {
        self.names = Self::from_sources(&[names]).words;
        self.letters = letters;
        self
    }

    fn get(&self, w: &str) -> Option<String> { self.words.get(w).or_else(|| self.names.get(w)).cloned() }

    /// SAY-BY-MEANING-1: the other sound of a word that is said two ways, made
    /// from words this dictionary has. None when it does not have them.
    fn other(&self, reading: &crate::speech_sense::Reading) -> Option<String> {
        if reading.from.is_empty() { return Some(reading.add.to_string()); }
        let whole = self.words.get(reading.from)?;
        if reading.drop.is_empty() { return Some(format!("{whole}{}", reading.add)); }
        let base = reading.drop.iter().find_map(|end| whole.strip_suffix(end))?;
        Some(format!("{base}{}", reading.add))
    }

    fn spell(&self, w: &str) -> String {
        w.chars().filter(|c| c.is_ascii_alphabetic())
            .map(|c| LETTERS[(c.to_ascii_lowercase() as u8 - b'a') as usize])
            .collect::<Vec<_>>().join(" ")
    }

    /// One word (letters/apostrophes only) to phonemes; never empty for
    /// Latin letters.
    pub fn word(&self, raw: &str) -> String {
        // "résumé" and "rosé" have a line of their own; "resume" and "rose" are other words.
        if !raw.is_ascii() { if let Some(p) = self.words.get(&raw.to_lowercase()) { return p.clone(); } }
        let raw = &plain_letters(raw);
        // GPU, VRAM, AI: capitals first, because "ai" and "us" are words too.
        if self.is_abbreviation(raw) { return self.spell(raw); }
        if let Some(base) = raw.strip_suffix('s') {
            if base.len() > 1 && is_capitals(base) { return format!("{}z", self.spell(base)); }
        }
        let w = raw.to_lowercase();
        if let Some(p) = self.words.get(&w) { return p.clone(); }
        if raw == "Ms" { return "mˈɪz".into(); }
        if let Some((base, end)) = raw.rsplit_once('\'') {
            // "coup d'état", "L'Oréal": the French small word is one sound. "D'Angelo" keeps its letter.
            let small = match base { "d" => "d", "l" | "L" => "l", "j" => "ʒ", _ => "" };
            if !small.is_empty() && end.len() > 2 && end.to_lowercase().starts_with(['a', 'e', 'i', 'o', 'u', 'h']) { return format!("{small}{}", self.word(end)); }
            let said = self.word(base);
            let tail = match end.to_lowercase().as_str() {
                "s" => plural(&said),
                "d" => if said.ends_with(['t', 'd']) { "ɪd" } else { "d" },
                "ll" => "əl", "re" => "ə", "ve" => "əv", "m" => "m",
                // O'Brien, D'Angelo, rock'n'roll
                _ => return format!("{said}{}", self.word(end)),
            };
            return format!("{said}{tail}");
        }
        // iPhone, OpenAI, ChatGPT, McGonagall: a capital inside starts a new part.
        if let Some(cut) = inner_capital(raw) {
            let (first, rest) = raw.split_at(cut);
            let rest = self.word(rest);
            // McConnell: one k, not two.
            if matches!(first, "Mc" | "Mac") { return format!("{}{}", self.word(first), rest.strip_prefix('k').unwrap_or(&rest)); }
            return format!("{} {rest}", self.word(first));
        }
        // "Hastings" is a name first; "verified" is a form of "verify" first.
        let named = || self.names.get(&w).cloned();
        let formed = || from_ending(&w, |base| self.words.get(base).cloned());
        let said = if raw.starts_with(|c: char| c.is_uppercase()) { named().or_else(formed) } else { formed().or_else(named) };
        said.or_else(|| from_ending(&w, |base| self.get(base)))
            .or_else(|| self.sound_out(raw))
            .unwrap_or_else(|| self.spell(raw))
    }

    /// Letters with no vowel among them are not a word anyone can say, and two
    /// small letters ("qa") are an abbreviation.
    fn sound_out(&self, raw: &str) -> Option<String> {
        let w = &raw.to_lowercase();
        if w.len() < 2 || *w == raw && w.len() == 2 || !w.contains(['a', 'e', 'i', 'o', 'u', 'y']) { return None; }
        self.letters.as_ref()?.read(w)
    }

    /// Said letter by letter: FBI and AI, but not NASA, FIFA or a loud "NOT".
    fn is_abbreviation(&self, raw: &str) -> bool {
        if !is_capitals(raw) { return false; }
        if SPELLED.contains(&raw) { return true; }
        if raw.len() == 2 { return !SHORT_WORDS.contains(&raw); }
        !self.words.contains_key(&raw.to_lowercase()) && (raw.len() == 3 || !looks_sayable(raw))
    }

    /// A whole sentence to a phoneme string with Kokoro punctuation.
    pub fn phonemize(&self, text: &str) -> String {
        let mut out = String::new();
        let push_word = |out: &mut String, p: &str| {
            if !out.is_empty() && !out.ends_with(' ') { out.push(' '); }
            out.push_str(p);
        };
        // "WE MADE IT": with every word in capitals, capitals mean nothing.
        let loud = !text.chars().any(char::is_lowercase) && text.split_whitespace().filter(|w| w.chars().any(char::is_alphabetic)).count() > 2;
        // "$47.80", "in 1809", "3:05 PM" and "½" as a person says them.
        let text = crate::speech_plain::plain(text);
        let chars: Vec<char> = text.nfc().map(|c| if matches!(c, '’' | 'ʼ' | '‘') { '\'' } else { c }).collect();
        let at = |i: usize| chars.get(i).copied().unwrap_or(' ');
        // "I live here" and "live music": which sound a word has by the words around it.
        let senses = crate::speech_sense::Words::of(&chars);
        let mut i = 0;
        // The end of the last number, for "5 km" and "3rd".
        let mut number_end = None;
        // Inside brackets that hold an aside: "the level (your buying power) drops".
        let mut aside = false;
        while i < chars.len() {
            let c = chars[i];
            if c.is_ascii_digit() {
                let start = i;
                // "1,204" is one number; "1,2,3" and "in 2024,300 came" are not.
                let mut grouped = false;
                while i < chars.len() {
                    let thousands = chars[i] == ',' && (grouped || i - start <= 3) && (1..=3).all(|k| at(i + k).is_ascii_digit()) && !at(i + 4).is_ascii_digit();
                    if thousands { grouped = true; } else if !chars[i].is_ascii_digit() { break; }
                    i += 1;
                }
                let digits: String = chars[start..i].iter().filter(|c| c.is_ascii_digit()).collect();
                // Ten figures in a row are a telephone or an order number, not an amount.
                let mut spoken = match digits.parse::<u64>() { Ok(n) if grouped || digits.len() < 10 => number_words(n), _ => digit_words(&digits) };
                if i + 1 < chars.len() && chars[i] == '.' && chars[i + 1].is_ascii_digit() {
                    i += 1;
                    let s = i;
                    while i < chars.len() && chars[i].is_ascii_digit() { i += 1; }
                    let frac: Vec<String> = chars[s..i].iter().map(|c| ONES[c.to_digit(10).unwrap() as usize].to_string()).collect();
                    spoken = format!("{spoken} point {}", frac.join(" "));
                }
                let tail: String = chars[i..].iter().take_while(|c| c.is_alphabetic()).collect::<String>().to_lowercase();
                if matches!(tail.as_str(), "st" | "nd" | "rd" | "th") { spoken = ordinal(&spoken); i += 2; }
                // the 1990s, in her 20s
                else if tail == "s" {
                    // "in the 90s" and "under-18s", but "took 15s".
                    let before: String = chars[..start].iter().rev().skip_while(|c| !c.is_alphanumeric()).take_while(|c| c.is_alphabetic()).collect::<Vec<_>>().into_iter().rev().collect();
                    let years = !spoken.contains(" point ") && (digits.len() == 4 || start > 0 && chars[start - 1] == '\''
                        || ["the", "her", "his", "their", "my", "your", "early", "mid", "late", "under", "over"].contains(&before.to_lowercase().as_str()));
                    if years && digits.len() == 4 && !digits.starts_with("200") {
                        let (century, rest) = (&digits[..2], &digits[2..]);
                        spoken = format!("{} {}", number_words(century.parse().unwrap_or(0)), if rest == "00" { "hundred".into() } else { number_words(rest.parse().unwrap_or(0)) });
                    }
                    spoken = if !years { format!("{spoken} seconds") } else { match spoken.strip_suffix('y') { Some(ten) => format!("{ten}ies"), None => format!("{spoken}s") } };
                    i += 1;
                }
                for w in spoken.split(' ') { push_word(&mut out, &self.word(w)); }
                number_end = Some(i);
            } else if c.is_alphabetic() {
                let start = i;
                while i < chars.len() && (chars[i].is_alphabetic() || (chars[i] == '\'' && i + 1 < chars.len() && chars[i + 1].is_alphabetic())) { i += 1; }
                let mut w: String = chars[start..i].iter().collect();
                // U.S., e.g., a.m.: letters, without a pause at each full stop.
                if w.chars().count() == 1 && at(i) == '.' && at(i + 1).is_alphabetic() && !at(i + 2).is_alphabetic() {
                    while at(i) == '.' && at(i + 1).is_alphabetic() && !at(i + 2).is_alphabetic() { w.push(at(i + 1)); i += 2; }
                    push_word(&mut out, &self.spell(&w));
                    if at(i) == '.' && chars[i + 1..].iter().any(|c| c.is_alphanumeric()) { i += 1; }
                    continue;
                }
                let small = w.to_lowercase();
                // "5 km", "5km" and "an 8-oz glass".
                let after_number = number_end.is_some_and(|end| end == start || end + 1 == start && matches!(chars[end], ' ' | '-' | '\u{a0}' | '\u{202f}'));
                // "135 million km", "in kg", "dollars per kg": units too, with no figure right before them.
                let word_before: String = { let mut back: Vec<char> = chars[..start].iter().rev().skip(1).take_while(|c| c.is_alphabetic()).copied().collect(); back.reverse(); back.into_iter().collect() };
                let after_number = after_number || start > 0 && chars[start - 1] == ' ' && matches!(word_before.as_str(), "thousand" | "million" | "billion" | "trillion");
                let alone = matches!(w.as_str(), "kg" | "km" | "cm" | "mpg" | "mph" | "kph");
                if let Some(full) = measure(&w).filter(|_| after_number || alone) {
                    // One of them, or a describing pair: "1 km", "a 5-km run", "per kg".
                    let one = out.ends_with(&self.word("one")) || start > 0 && chars[start - 1] == '-' || !after_number && matches!(word_before.as_str(), "a" | "per" | "each" | "every");
                    for part in full.split(' ') {
                        let part = match part { "feet" if one => "foot", "hertz" => part, _ if one => part.strip_suffix('s').unwrap_or(part), _ => part };
                        push_word(&mut out, &self.word(part));
                    }
                    // "3 oz. cheese": the full stop belongs to the short form.
                    if at(i) == '.' && at(i + 1) == ' ' && at(i + 2).is_lowercase() { i += 1; }
                } else if TITLES.contains(&small.as_str()) && at(i) == '.' {
                    let name_next = at(i + 1) == ' ' && at(i + 2).is_uppercase();
                    let street = small == "st" && !name_next;
                    push_word(&mut out, &self.word(if street { "street" } else if small == "st" { "saint" } else if small == "ms" { "Ms" } else { &small }));
                    if at(i + 1) == ' ' && (name_next || at(i + 2).is_alphanumeric()) { i += 1; }
                } else if small == "a" && at(i) == ' ' && at(i + 1).is_alphanumeric() && (w == "a" || out.is_empty() || out.ends_with(['.', '?', ' '])) {
                    // "a dog", not "ay dog"; the letter in "vitamin A" stays.
                    // "A plus" and "A minus" are grades.
                    let next: String = chars[i + 1..].iter().take_while(|c| c.is_alphabetic()).collect();
                    push_word(&mut out, if w == "A" && matches!(next.as_str(), "plus" | "minus") { LETTERS[0] } else { "ɐ" });
                } else if small == "louis" && out.trim_end().ends_with("Ant") {
                    // St. Louis, the city, is said like "Lewis".
                    push_word(&mut out, "lˈuːɪs");
                } else if let Some(said) = senses.other(start).and_then(|reading| self.other(&reading)) {
                    push_word(&mut out, &said);
                } else {
                    push_word(&mut out, &self.word(if loud && !ALWAYS_LETTERS.contains(&w.as_str()) { &small } else { &w }));
                }
            } else {
                let inside = i > 0 && chars[i - 1].is_alphanumeric();
                match c {
                    // example.com, report.pdf
                    '.' if inside && (at(i + 1).is_lowercase() || at(i + 1).is_ascii_digit()) => push_word(&mut out, &self.word("dot")),
                    '°' => {
                        push_word(&mut out, &self.word("degrees"));
                        let scale = match at(i + 1) { 'C' => "celsius", 'F' => "fahrenheit", _ => "" };
                        if !scale.is_empty() && !at(i + 2).is_alphanumeric() { push_word(&mut out, &self.word(scale)); i += 1; }
                    }
                    // "on Main St., then": one pause, not two.
                    '.' if matches!(at(i + 1), ',' | ';' | ':') => {}
                    '.' | '!' | '?' | ',' | ';' | ':' => { while out.ends_with(' ') { out.pop(); } out.push(if c == '!' { '.' } else { c }); out.push(' '); }
                    '—' | '–' => { while out.ends_with(' ') { out.pop(); } out.push_str(", "); }
                    // An aside is set off by two short pauses; "item(s)" and "f(x)" are not asides.
                    '(' if !inside && !out.is_empty() && !out.trim_end().ends_with(['.', '?', ',', ';', ':']) && at(i + 1).is_alphanumeric() => {
                        while out.ends_with(' ') { out.pop(); }
                        out.push_str(", ");
                        aside = true;
                    }
                    ')' if aside => {
                        aside = false;
                        let next = chars[i + 1..].iter().find(|c| !c.is_whitespace());
                        if next.is_some_and(|c| c.is_alphanumeric()) { while out.ends_with(' ') { out.pop(); } out.push_str(", "); }
                    }
                    '-' | '/' | '_' => out.push(' '),
                    '%' => push_word(&mut out, &self.word("percent")),
                    '&' => push_word(&mut out, &self.word("and")),
                    _ => {}
                }
                i += 1;
            }
        }
        out.trim().to_string()
    }
}

/// "carries", "logged", "walking": the word an ending was added to, when
/// `known` has it, and the sound of the ending.
fn from_ending(w: &str, known: impl Fn(&str) -> Option<String>) -> Option<String> {
    if let Some(base) = w.strip_suffix("ies") { if let Some(p) = known(&format!("{base}y")) { return Some(format!("{p}z")); } }
    if let Some(base) = w.strip_suffix("es") {
        if let Some(p) = known(base) { if base.ends_with(['s', 'x', 'z']) || base.ends_with("ch") || base.ends_with("sh") { return Some(format!("{p}ᵻz")); } }
    }
    if let Some(base) = w.strip_suffix('s') {
        if let Some(p) = known(base) {
            return Some(format!("{p}{}", plural(&p)));
        }
    }
    if let Some(base) = w.strip_suffix("ied") { if let Some(p) = known(&format!("{base}y")) { return Some(format!("{p}d")); } }
    for (suffix, add_e) in [("ed", false), ("d", true)] {
        if let Some(base) = w.strip_suffix(suffix) {
            let cands = if add_e { vec![format!("{base}")] } else { vec![base.to_string(), dedouble(base)] };
            for b in cands {
                if let Some(p) = known(&b) {
                    let tail = if p.ends_with(['t', 'd']) { "ᵻd" } else if p.ends_with(['p', 'k', 'f', 's', 'ʃ', 'ʧ', 'θ']) { "t" } else { "d" };
                    return Some(format!("{p}{tail}"));
                }
            }
        }
    }
    if let Some(base) = w.strip_suffix("ing") {
        for b in [base.to_string(), format!("{base}e"), dedouble(base)] {
            if let Some(p) = known(&b) { return Some(format!("{p}ɪŋ")); }
        }
    }
    if let Some(base) = w.strip_suffix("ly") { if let Some(p) = known(base) { return Some(format!("{p}li")); } }
    None
}

fn is_capitals(raw: &str) -> bool {
    (2..=5).contains(&raw.len()) && raw.chars().all(|c| c.is_ascii_uppercase())
}

/// EONET can be said as a word; HTML, USGS and NCAA cannot.
fn looks_sayable(raw: &str) -> bool {
    let is_vowel = |c: char| "AEIOU".contains(c);
    let runs: Vec<String> = raw.chars().fold(Vec::<String>::new(), |mut runs, c| {
        match runs.last_mut() {
            Some(run) if run.chars().all(is_vowel) == is_vowel(c) => run.push(c),
            _ => runs.push(c.to_string()),
        }
        runs
    });
    let edge = |run: &String, known: &[&str]| run.len() == 1 || is_vowel(run.chars().next().unwrap_or(' ')) || known.contains(&run.as_str());
    runs.len() > 2 && runs.iter().all(|run| run.len() < 3)
        && edge(&runs[0], &["BL", "BR", "CH", "CL", "CR", "DR", "FL", "FR", "GL", "GR", "PL", "PR", "SC", "SH", "SK", "SL", "SM", "SN", "SP", "ST", "SW", "TH", "TR", "TW", "WH"])
        && edge(&runs[runs.len() - 1], &["CH", "CK", "CT", "FT", "LD", "LL", "LT", "MP", "ND", "NG", "NK", "NT", "PS", "PT", "RD", "RK", "RM", "RN", "RT", "SH", "SK", "SS", "ST", "TH", "TS"])
}

/// Where a second part begins: after a small letter (iPhone), or at the last
/// of several capitals (GPTBot).
fn inner_capital(raw: &str) -> Option<usize> {
    let c: Vec<char> = raw.chars().collect();
    if !raw.is_ascii() || !c.iter().any(|c| c.is_ascii_lowercase()) { return None; }
    (1..c.len()).find(|&i| c[i].is_ascii_uppercase() && (c[i - 1].is_ascii_lowercase() || c.get(i + 1).is_some_and(|n| n.is_ascii_lowercase())))
}

/// Beyoncé, Łódź and Ōarai in the 26 letters the dictionaries use.
fn plain_letters(raw: &str) -> String {
    if raw.is_ascii() { return raw.to_string(); }
    raw.nfkd().filter(|c| !is_combining_mark(*c)).flat_map(|c| {
        let plain = match c {
            'ø' => "o", 'Ø' => "O", 'ł' => "l", 'Ł' => "L", 'đ' | 'ð' => "d", 'Đ' | 'Ð' => "D", 'ß' => "ss", 'æ' => "ae", 'Æ' => "Ae",
            'œ' => "oe", 'Œ' => "Oe", 'þ' => "th", 'Þ' => "Th", 'ı' => "i", 'ħ' => "h", 'Ħ' => "H", _ => return vec![c],
        };
        plain.chars().collect()
    }).collect()
}

/// The s of "cats", "dogs" and "buses".
fn plural(said: &str) -> &'static str {
    if said.ends_with(['s', 'z', 'ʃ', 'ʒ', 'ʧ', 'ʤ']) { "ɪz" } else if said.ends_with(['p', 't', 'k', 'f', 'θ']) { "s" } else { "z" }
}

fn dedouble(base: &str) -> String {
    let b: Vec<char> = base.chars().collect();
    if b.len() >= 2 && b[b.len() - 1] == b[b.len() - 2] { b[..b.len() - 1].iter().collect() } else { base.to_string() }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn lex() -> Lexicon {
        Lexicon::from_sources(&[
            "athena ə θ ˈ i ː n ə\nqwen kwˈɛn",
            "the ð ə\ncarry k ˈ a ɹ i\nlog l ˈ ɒ ɡ\npass p ˈ ɑ ː s\nfile f ˈ I l\nrender ɹ ˈ ɛ n d ə\nsecond s ˈ ɛ k ə n d\nwalk w ˈ ɔ k\nathena WRONG",
            "four f ˈ ɔ ɹ\ntwo t ˈ u\nfive f ˈ I v\npoint p ˈ Y n t\nand ˈ a n d\npercent p ə s ˈ ɛ n t",
        ])
    }
    #[test]
    fn earlier_sources_win() {
        assert_eq!(lex().word("Athena"), "əθˈiːnə");
    }
    #[test]
    fn inflections_come_from_the_base_word_instead_of_vanishing() {
        let l = lex();
        assert_eq!(l.word("carries"), "kˈaɹiz");
        assert_eq!(l.word("logged"), "lˈɒɡd");
        assert_eq!(l.word("passes"), "pˈɑːsᵻz");
        assert_eq!(l.word("files"), "fˈIlz");
        assert_eq!(l.word("rendered"), "ɹˈɛndəd");
        assert_eq!(l.word("walked"), "wˈɔkt");
        assert_eq!(l.word("walking"), "wˈɔkɪŋ");
    }
    #[test]
    fn acronyms_and_unknown_words_are_spelled_never_dropped() {
        let l = lex();
        assert_eq!(l.word("GPU"), "ʤˈi pˈi jˈu");
        assert_eq!(l.word("GPU's"), "ʤˈi pˈi jˈuz");
        assert_eq!(l.word("GPUs"), l.word("GPU's"));
        assert_eq!(l.word("zxqv"), "zˈɛd ˈɛks kjˈu vˈi", "nobody can say this");
    }
    #[test]
    fn numbers_and_punctuation_are_spoken() {
        let l = lex();
        assert_eq!(l.phonemize("2.5%"), "tˈu pˈYnt fˈIv pəsˈɛnt");
        assert_eq!(l.phonemize("Qwen, 4 files!"), "kwˈɛn, fˈɔɹ fˈIlz.");
        assert_eq!(number_words(1_204), "one thousand two hundred and four");
        assert_eq!(number_words(42), "forty two");
    }
    #[test]
    fn every_word_of_the_text_reaches_the_phonemes() {
        let l = lex();
        let text = "The file logged two seconds";
        assert_eq!(l.phonemize(text).split(' ').count(), text.split(' ').count());
    }

    // ── SAY-BY-MEANING-1: one spelling, two sounds ───────────────
    #[test]
    fn a_word_said_two_ways_takes_its_sound_from_the_words_around_it() {
        let l = Lexicon::from_sources(&["i ˈI\nlive lˈIv\nliving lˈɪvɪŋ\nhere hˈɪə\nmusic mjˈuːzɪk\nhave hˈav\nread ɹˈiːd\nred ɹˈɛd\nit ɪt\nclose klˈQs\nclosed klˈQzd\nthe ðə\nwindow wˈɪndQ\nto tə\nme mˈiː\nresume ɹɪzjˈuːm\nmy mI"]);
        assert_eq!(l.phonemize("I live here"), "ˈI lˈɪv hˈɪə");
        assert_eq!(l.phonemize("live music"), "lˈIv mjˈuːzɪk");
        assert_eq!(l.phonemize("I have read it"), "ˈI hˈav ɹˈɛd ɪt");
        assert_eq!(l.phonemize("Read it"), "ɹˈiːd ɪt");
        assert_eq!(l.phonemize("Close the window"), "klˈQz ðə wˈɪndQ");
        assert_eq!(l.phonemize("close to me"), "klˈQs tə mˈiː");
        // A sound that no word here can lend is written out.
        assert_eq!(l.phonemize("my resume"), "mI ɹˈɛzjʊmˌA");
        // Without the word it is made from, she keeps the sound she has.
        let bare = Lexicon::from_sources(&["i ˈI\nlive lˈIv\nhere hˈɪə"]);
        assert_eq!(bare.phonemize("I live here"), "ˈI lˈIv hˈɪə");
    }

    /// With her real dictionary (ATHENA_VOICE_DIR, the British one): the sound each of these gets.
    #[cfg(feature = "neural-voice")]
    #[test]
    fn her_real_dictionary_lends_the_other_sound() {
        let Some(dir) = std::env::var_os("ATHENA_VOICE_DIR") else { return };
        let l = crate::speech_out::lexicon(std::path::Path::new(&dir)).unwrap();
        for (text, said) in [
            ("I live on your own device.", "lˈɪv"), ("She lives in Denver.", "lˈɪvz"), ("I lived there.", "lˈɪvd"), ("Enjoy live music.", "lˈIv"),
            ("A cat has nine lives.", "lˈIvz"), ("I have read it.", "ɹˈɛd"), ("Read this first.", "ɹˈiːd"), ("Old lead pipes.", "lˈɛd"),
            ("Close the window.", "klˈQz"), ("Stay close to me.", "klˈQs"), ("The use of force.", "jˈuːs"), ("I used to sing.", "jˈuːst"),
            ("It has many uses.", "jˈuːsɪz"), ("Tear it open.", "tˈɛː"), ("Wind the clock.", "wˈInd"), ("He wound up the clock.", "wˈWnd"),
            ("Turn up the bass.", "bˈAs"), ("Take a bow.", "bˈW"), ("He bowed.", "bˈWd"), ("The content of the file.", "kˈɒntɛnt"),
            ("The contents of the file.", "kˈɒntɛnts"), ("Report abuse here.", "əbjˈuːs"), ("That is no excuse.", "ɪkskjˈuːs"),
            ("A deliberate choice.", "dɪlˈɪbəɹət"), ("A rough estimate.", "ˈɛstɪmət"), ("Separate the eggs.", "sˈɛpəɹAt"), ("I will record it.", "ɹɪkˈɔːd"),
            ("I will present it.", "pɹɪzˈɛnt"), ("I object.", "əbʤˈɛkt"), ("We conduct a survey.", "kəndˈʌkt"), ("I suspect that.", "səspˈɛkt"),
            ("Symptoms can progress quickly.", "pɹQɡɹˈɛs"), ("They project growth of two percent.", "pɹəʤˈɛkt"), ("I cannot permit that.", "pəmˈɪt"),
            ("She coordinates the team.", "kQˈɔːdɪnAts"), ("Fresh produce.", "pɹˈɒdjuːs"), ("Update your resume.", "ɹˈɛzjʊmˌA"),
        ] {
            let got = l.phonemize(text);
            assert!(got.split(' ').any(|w| w.trim_matches(|c: char| ".,!?".contains(c)) == said), "{text}: wanted {said} in {got}");
        }
    }

    // ── NAMES-1, with the files the app ships ────────────────────
    fn shipped() -> Lexicon {
        use crate::speech_letters::{unpack, Letters};
        let names = String::from_utf8(unpack(include_bytes!("../voice/names.txt.gz"))).unwrap();
        Lexicon::from_sources(&[include_str!("../voice/athena-lexicon.txt"),
            "ai ˈɑːi\nus ˌʌs\nit ɪt\nthe ðə\nnot nˈɒt\nwho hˌuː\nnasa nˈasə\nopen ˈQpᵊn\nchat ʧˈat\none wˈʌn\ntwo tˈuː\nthree θɹˈiː\nfive fˈIv\ntwenty twˈɛnti\nthird θˈɜːd\nfirst fˈɜːst\nkilometres kˈɪləmˌiːtəz\ndot dˈɒt\ndoctor dˈɒktə\ndr dˈɒktə\nstreet stɹˈiːt\nmain mˈAn\nwe wiː\nmade mˈAd\nplan plˈan\na A\ndog dˈɒɡ\nvitamin vˈɪtəmɪn\ndegrees dɪɡɹˈiːz\ncelsius sˈɛlsɪəs\ncom kˈɒm\nkilometre kˈɪləmˌiːtə\nthe ðə\nnineteen nˌIntˈiːn\nnineties nˈIntiz\ntwenties twˈɛntiz\npoint pˈYnt\nseconds sˈɛkᵊndz\nverify vˈɛɹɪfI"])
            .with_names(&names, Letters::load(&unpack(include_bytes!("../voice/letters.bin.gz"))))
    }
    fn is_spelled(l: &Lexicon, word: &str) -> bool { l.word(word) == l.spell(word) }

    #[test]
    fn names_and_new_words_are_said_not_spelled() {
        let l = shipped();
        // Known names, then words no dictionary here has ever seen.
        for name in ["Olivia", "Jayden", "Netanyahu", "Yoshikawa", "Saitama", "Jazeera", "Schwarzenegger",
            "Tarkhanyan", "Velociprint", "Zarnovia", "Kwabenaki", "blorptastic", "Zarya", "Oaxacatown"] {
            assert!(!is_spelled(&l, name) && !l.word(name).contains(' '), "{name}: {}", l.word(name));
        }
        assert_eq!(l.word("Brayden"), "bɹˈAdᵊn", "read from its letters");
        assert_eq!(l.word("Huawei's"), "wˈɑːwAz");
        assert_eq!(l.phonemize("Huawei’s"), "wˈɑːwAz", "a curly apostrophe does not split it");
        assert_eq!(l.word("verified"), "vˈɛɹɪfId", "a form of a word she knows, before the names");
        assert_eq!(l.phonemize("Ms. Hastings"), "mˈɪz hˈAstɪŋz");
        assert_eq!(l.word("Beyoncé"), l.word("Beyonce"));
        assert!(!l.phonemize("Ōarai").contains(' '));
        assert_eq!(l.phonemize("Beyonce\u{301}"), l.word("Beyonce"));
    }
    /// SAID-RIGHT-1: her letters had read these wrong, medicines most of all ("ben-AH-dril", "vi-SEE-nee", "nye-keel").
    #[test]
    fn medicines_food_and_places_are_said_as_people_say_them() {
        let l = shipped();
        for (written, said) in [("Benadryl", "bˈɛnədɹɪl"), ("NyQuil", "nˈIkwɪl"), ("Visine", "vIzˈiːn"), ("CeraVe", "sˈɛɹəvˌiː"), ("lisinopril", "lIsˈɪnəpɹɪl"),
            ("Julio", "hˈuːliQ"), ("Isla", "ˈIlə"), ("Maeve", "mˈAv"), ("Tahoe", "tˈɑːhQ"), ("hummus", "hˈʊməs"), ("Pokémon", "pˈQkimˌɒn"), ("CPAP", "sˈiːpˌap"),
            // The French small words are one sound, and what carries an accent is a word of its own.
            ("d'état", "dAtˈA"), ("L'Oréal", "lˌɔːɹiˈal"), ("d'Alene", "dəlˈAn"), ("résumé", "ɹˈɛzjʊmˌA"), ("rosé", "ɹQzˈA"), ("c'est", "sˈA"), ("McConnell", "məkˈɒnᵊl")] {
            assert_eq!(l.phonemize(written), said, "{written}");
        }
        assert!(l.phonemize("to St. Louis").ends_with("lˈuːɪs") && !l.phonemize("Louis Armstrong").contains("lˈuːɪs"), "the city and the name");
        assert!(l.word("D'Angelo").starts_with(LETTERS[3]) && l.word("O'Brien").starts_with('ˈ'), "a name keeps its letter");
        // One line a word: the first one counts, and a second would be forgotten.
        let mut seen = std::collections::HashSet::new();
        for line in include_str!("../voice/athena-lexicon.txt").lines() {
            let word = line.split(' ').next().unwrap_or_default();
            assert!(seen.insert(word.to_string()) && word == word.to_lowercase() && line.contains(' '), "{line}");
        }
    }
    #[test]
    fn abbreviations_are_still_spelled() {
        let l = shipped();
        for short in ["FBI", "AI", "US", "IT", "WHO", "HTML", "USGS", "ESPN", "NCAA", "PC"] { assert!(is_spelled(&l, short), "{short}"); }
        // Heard on the owner's PC: "ASPCA" came out as one word. These make a word by their letters and are never said as one.
        for short in ["ASPCA", "USDA", "UCLA", "ACLU", "USAF", "UPS"] { assert!(is_spelled(&l, short), "{short}"); }
        assert!(!is_spelled(&l, "ups"), "the small word stays a word");
        for said in ["NASA", "NOT", "GDACS", "EONET", "NOAA"] { assert!(!is_spelled(&l, said), "{said}"); }
        assert_eq!(l.phonemize("WE MADE IT"), "wiː mˈAd ɪt");
        assert_eq!(l.phonemize("U.S. dog"), format!("{} dˈɒɡ", l.spell("US")));
        assert_eq!(l.word("ChatGPT"), format!("ʧˈat {}", l.spell("GPT")));
    }
    #[test]
    fn endings_after_numbers_and_short_forms_are_words() {
        let l = shipped();
        assert_eq!(l.phonemize("1st"), "fˈɜːst");
        assert_eq!(l.phonemize("the 23rd"), "ðə twˈɛnti θˈɜːd");
        assert_eq!(l.phonemize("5 km"), "fˈIv kˈɪləmˌiːtəz");
        assert_eq!(l.phonemize("1km"), "wˈʌn kˈɪləmˌiːtə");
        // UNITS-ALONE-1: "K M" and "M P G" were said as letters.
        assert_eq!(l.phonemize("2 million km"), "tˈuː mˈɪljən kˈɪləmˌiːtəz");
        assert_eq!(l.phonemize("kg"), "kˈɪləɡɹamz");
        assert_eq!(l.phonemize("per kg"), "pˈɜː kˈɪləɡɹam");
        assert_eq!(l.phonemize("2 mpg"), "tˈuː mˈIlz pˈɜː ɡˈalən");
        assert_eq!(l.phonemize("mm, LIHEAP"), format!("{}, lˈIhiːp", l.word("mm")));
        assert_eq!(l.phonemize("the 1990s"), "ðə nˌIntˈiːn nˈIntiz");
        assert_eq!(l.phonemize("the 20s"), "ðə twˈɛntiz");
        assert_eq!(l.phonemize("2.5s"), "tˈuː pˈYnt fˈIv sˈɛkᵊndz");
        assert_eq!(l.phonemize("2°C"), "tˈuː dɪɡɹˈiːz sˈɛlsɪəs");
        assert_eq!(l.phonemize("Dr. Olivia, Main St."), "dˈɒktə Qlˈɪviə, mˈAn stɹˈiːt.");
        assert_eq!(l.phonemize("wikipedia.com"), "wˌɪkɪpˈiːdɪə dˈɒt kˈɒm");
        assert_eq!(l.phonemize("a dog. A dog, vitamin A plan"), "ɐ dˈɒɡ. ɐ dˈɒɡ, vˈɪtəmɪn A plˈan");
    }
    /// SAY-IT-RIGHT-1: what speech_plain.rs writes out reaches her voice.
    #[test]
    fn figures_and_signs_are_said_as_a_person_says_them() {
        let l = shipped();
        for (written, said) in [("The tip on $47.80 is $7.17.", "The tip on forty seven dollars and eighty cents is seven dollars and seventeen cents."),
            ("born in 1809", "born in eighteen oh nine"), ("at 3:05 PM", "at three oh five PM"), ("at 7:00", "at seven o'clock"),
            ("½ teaspoon of salt", "half a teaspoon of salt"), ("for 2-3 minutes", "for two to three minutes"), ("about -63°F", "about minus sixty three degrees fahrenheit"),
            ("World War II", "World War two"), ("call 911", "call nine one one"), ("2 + 2 = 4", "two plus two equals four"),
            ("8,200,000,000 people", "eight billion two hundred million people"), ("steps 1,2,3", "steps one, two, three"),
            ("order 5551234567", "order five five five one two three four five six seven"),
            ("an 8-oz glass and a 5-km run", "an eight ounce glass and a five kilometre run"), ("8 oz and 5 km", "eight ounces and five kilometres"),
            ("the level (your buying power) drops", "the level, your buying power, drops"), ("see item(s) and f(x)", "see item s and f x"),
            ("2 cups (480 ml) water", "two cups, four hundred and eighty millilitres, water"), ("That is all (for now).", "That is all, for now.")] {
            assert_eq!(l.phonemize(written), l.phonemize(said), "{written}");
        }
        assert_eq!(l.phonemize("MEET AT 9 AM TODAY OK"), l.phonemize("meet at nine AM today ok"), "in capitals, AM is still two letters");
        // Odd writing is still said, and nothing stops her.
        for odd in ["$", "$.", "1,", ",1", "1,2,", "3:", ":30", "5-", "-", "½½", "1/0", "0/0", "²", "(", ")", "((1)", "8-", "-oz", "12345678901234567890123", "1.2.3.", "'", "5'", "…"] {
            let _ = l.phonemize(odd);
        }
        assert_eq!(number_words(999_999_999_999_999), "nine hundred and ninety nine trillion nine hundred and ninety nine billion nine hundred and ninety nine million nine hundred and ninety nine thousand nine hundred and ninety nine");
    }
    #[test]
    fn every_sound_is_one_her_voice_knows() {
        let l = shipped();
        // The signs of kokoro-multi-lang-v1_0's tokens.txt that English uses.
        let known = "AIOQWYabdefhijklmnpstuvwzæðŋɐɑɒɔəɛɜɡɪɹɾʃʊʌʒʤʧˈˌːθᵊᵻ ,.";
        for (word, said) in l.words.iter().chain(&l.names) { assert!(said.chars().all(|c| known.contains(c)), "{word}: {said}"); }
        for word in ["Zaphquist", "Mxolisi", "Ddumba", "Llanfairpwll", "Xochiquetzal", "aeiou", "yy"] {
            let said = l.word(word);
            assert!(!said.is_empty() && said.chars().all(|c| known.contains(c)), "{word}: {said}");
        }
    }
    /// Prints how the text in ATHENA_SAY sounds, with her real dictionaries.
    #[cfg(feature = "neural-voice")]
    #[test]
    fn real_dictionaries_leave_no_name_spelled() {
        let Some(dir) = std::env::var_os("ATHENA_VOICE_DIR") else { return };
        let started = std::time::Instant::now();
        let l = crate::speech_out::lexicon(std::path::Path::new(&dir)).unwrap();
        println!("loaded in {:?}", started.elapsed());
        if let Some(text) = std::env::var_os("ATHENA_SAY") {
            for line in text.to_string_lossy().lines() { println!("{line}\n    {}\n    {}", crate::speech_plain::plain(line), l.phonemize(line)); }
        }
        for name in ["Olivia", "Gaza", "Zelensky", "Huawei", "Kyiv", "Tokyo", "Zarya", "Brayden", "Kwabenaki"] { assert!(!is_spelled(&l, name), "{name}"); }
        for short in ["FBI", "AI", "US", "CEO", "HTML", "GPU"] { assert!(is_spelled(&l, short), "{short}"); }
    }
}
