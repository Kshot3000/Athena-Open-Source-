//! ATHENA-VOICE-1: text -> Kokoro phonemes, with no word ever dropped.
//!
//! sherpa-onnx 2.x phonemizes Kokoro input only through its lexicon
//! files and SILENTLY SKIPS any word that is missing (measured
//! 2026-12-08: "carries", "logged", "passes" vanished from the British
//! lexicon). Arbitrary answers are full of such words, so Athena
//! phonemizes herself: lexicon lookup, then inflection rules from the
//! base word, then numbers and acronyms spelled out, then letter by
//! letter as the last resort. The result is fed to the engine as
//! phoneme codepoints, so what is spoken is exactly what was shown.
use std::collections::HashMap;

pub struct Lexicon {
    words: HashMap<String, String>,
}

const ONES: [&str; 20] = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
    "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"];
const TENS: [&str; 10] = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

fn number_words(n: u64) -> String {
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
        1_000_000..=999_999_999 => {
            let rest = n % 1_000_000;
            let head = format!("{} million", number_words(n / 1_000_000));
            if rest == 0 { head } else { format!("{head} {}", number_words(rest)) }
        }
        _ => n.to_string().chars().map(|c| ONES[c.to_digit(10).unwrap_or(0) as usize]).collect::<Vec<_>>().join(" "),
    }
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
        Self { words }
    }

    fn get(&self, w: &str) -> Option<String> { self.words.get(w).cloned() }

    fn spell(&self, w: &str) -> String {
        w.chars().filter(|c| c.is_ascii_alphabetic())
            .map(|c| LETTERS[(c.to_ascii_lowercase() as u8 - b'a') as usize])
            .collect::<Vec<_>>().join(" ")
    }

    /// One word (letters/apostrophes only) to phonemes; never empty.
    pub fn word(&self, raw: &str) -> String {
        let w = raw.to_lowercase();
        if let Some(p) = self.get(&w) { return p; }
        // Short all-caps tokens are acronyms: GPU, VRAM, PR.
        if is_acronym(raw) { return self.spell(raw); }
        if let Some(base) = raw.strip_suffix("'s") {
            if is_acronym(base) { return format!("{}z", self.spell(base)); }
            if let Some(p) = self.get(&base.to_lowercase()) { return format!("{p}z"); }
        }
        if let Some(base) = w.strip_suffix("ies") { if let Some(p) = self.get(&format!("{base}y")) { return format!("{p}z"); } }
        if let Some(base) = w.strip_suffix("es") {
            if let Some(p) = self.get(base) { if base.ends_with(['s', 'x', 'z']) || base.ends_with("ch") || base.ends_with("sh") { return format!("{p}ᵻz"); } }
        }
        if let Some(base) = w.strip_suffix('s') {
            if let Some(p) = self.get(base) {
                let voiceless = p.ends_with(['p', 't', 'k', 'f', 'θ']);
                return format!("{p}{}", if voiceless { "s" } else { "z" });
            }
        }
        if let Some(base) = w.strip_suffix("ied") { if let Some(p) = self.get(&format!("{base}y")) { return format!("{p}d"); } }
        for (suffix, add_e) in [("ed", false), ("d", true)] {
            if let Some(base) = w.strip_suffix(suffix) {
                let cands = if add_e { vec![format!("{base}")] } else { vec![base.to_string(), dedouble(base)] };
                for b in cands {
                    if let Some(p) = self.get(&b) {
                        let tail = if p.ends_with(['t', 'd']) { "ᵻd" } else if p.ends_with(['p', 'k', 'f', 's', 'ʃ', 'ʧ', 'θ']) { "t" } else { "d" };
                        return format!("{p}{tail}");
                    }
                }
            }
        }
        if let Some(base) = w.strip_suffix("ing") {
            for b in [base.to_string(), format!("{base}e"), dedouble(base)] {
                if let Some(p) = self.get(&b) { return format!("{p}ɪŋ"); }
            }
        }
        if let Some(base) = w.strip_suffix("ly") { if let Some(p) = self.get(base) { return format!("{p}li"); } }
        self.spell(raw)
    }

    /// A whole sentence to a phoneme string with Kokoro punctuation.
    pub fn phonemize(&self, text: &str) -> String {
        let mut out = String::new();
        let push_word = |out: &mut String, p: &str| {
            if !out.is_empty() && !out.ends_with(' ') { out.push(' '); }
            out.push_str(p);
        };
        let chars: Vec<char> = text.chars().collect();
        let mut i = 0;
        while i < chars.len() {
            let c = chars[i];
            if c.is_ascii_digit() {
                let start = i;
                while i < chars.len() && (chars[i].is_ascii_digit() || (chars[i] == ',' && i + 1 < chars.len() && chars[i + 1].is_ascii_digit())) { i += 1; }
                let digits: String = chars[start..i].iter().filter(|c| c.is_ascii_digit()).collect();
                let mut spoken = number_words(digits.parse().unwrap_or(0));
                if i + 1 < chars.len() && chars[i] == '.' && chars[i + 1].is_ascii_digit() {
                    i += 1;
                    let s = i;
                    while i < chars.len() && chars[i].is_ascii_digit() { i += 1; }
                    let frac: Vec<String> = chars[s..i].iter().map(|c| ONES[c.to_digit(10).unwrap() as usize].to_string()).collect();
                    spoken = format!("{spoken} point {}", frac.join(" "));
                }
                for w in spoken.split(' ') { push_word(&mut out, &self.word(w)); }
            } else if c.is_alphabetic() {
                let start = i;
                while i < chars.len() && (chars[i].is_alphabetic() || (chars[i] == '\'' && i + 1 < chars.len() && chars[i + 1].is_alphabetic())) { i += 1; }
                let w: String = chars[start..i].iter().collect();
                push_word(&mut out, &self.word(&w));
            } else {
                match c {
                    '.' | '!' | '?' | ',' | ';' | ':' => { while out.ends_with(' ') { out.pop(); } out.push(if c == '!' { '.' } else { c }); out.push(' '); }
                    '—' | '–' => { while out.ends_with(' ') { out.pop(); } out.push_str(", "); }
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

fn is_acronym(raw: &str) -> bool {
    (2..=5).contains(&raw.len()) && raw.chars().all(|c| c.is_ascii_uppercase())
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
        assert!(!l.word("zxqv").is_empty());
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
}
