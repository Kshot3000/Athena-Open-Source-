//! OWN-WORDS-1: Athena's own instructions never become part of an answer.
//!
//! Seen on a real PC (2026-12-23): three good ideas for a birthday party, and
//! then, word for word, "Cite the supplied filename and line numbers when
//! using them. Never invent a filename ...". A small model can slide from its
//! answer into the text it was given. No instruction in a prompt stops that
//! for certain, so the app looks: the first eight words of every sentence of
//! her fixed prompts are known here, and an answer that begins one of them
//! ends right before it. Nobody would ever write those eight words by chance.
//!
//! Only the fixed text counts. What the owner told her to remember is theirs,
//! and she may repeat it.

use std::collections::HashSet;
use std::sync::OnceLock;

/// How many words of a sentence have to be the same.
const RUN: usize = 8;
/// Said when nothing but instructions came, twice in a row.
pub const NOTHING_ELSE: &str = "I began to read out my own instructions instead of answering, so I stopped. Please ask me once more, in other words if you like.";
/// Sentences of the prompts that are true answers too, by their first words.
const MAY_BE_SAID: [&str; 1] = ["its articles were written before"];

/// The words of a text with the byte offset where each begins.
fn words(text: &str) -> Vec<(usize, String)> {
    let mut out: Vec<(usize, String)> = Vec::new();
    let mut open = false;
    for (at, c) in text.char_indices() {
        if c.is_alphanumeric() || matches!(c, '_') {
            if !open { out.push((at, String::new())); open = true; }
            if let Some(last) = out.last_mut() { last.1.extend(c.to_lowercase()); }
        } else if !matches!(c, '\'' | '\u{2019}') { open = false; }
    }
    out
}

fn first_words(sentence: &str) -> Option<String> {
    let found = words(sentence);
    (found.len() >= RUN).then(|| found[..RUN].iter().map(|w| w.1.as_str()).collect::<Vec<_>>().join(" "))
        .filter(|start| !MAY_BE_SAID.iter().any(|free| start.starts_with(free)))
}

/// The beginnings of all sentences in `text`.
fn beginnings(text: &str) -> HashSet<String> {
    let mut found = HashSet::new();
    let mut from = 0;
    for (at, _) in text.match_indices(['.', '?', '!', '\n']) {
        let next = at + 1;
        if text[next..].starts_with(char::is_whitespace) || text[next..].is_empty() || text[at..].starts_with('\n') {
            found.extend(first_words(&text[from..next]));
            from = next;
        }
    }
    found.extend(first_words(&text[from..]));
    found
}

fn known() -> &'static HashSet<String> {
    static KNOWN: OnceLock<HashSet<String>> = OnceLock::new();
    KNOWN.get_or_init(|| crate::fixed_prompts().iter().flat_map(|text| beginnings(text)).collect())
}

/// The first words of the hint the app adds in brackets under a question.
pub fn hint_of(question: &str) -> Option<String> {
    first_words(&question[question.rfind("\n\n(")?..])
}

/// Where in `text` her instructions begin, looking only at its end: `fresh`
/// bytes came in since the last look.
pub fn recital(text: &str, fresh: usize, hint: Option<&str>) -> Option<usize> {
    // Eight words and the marks between them fit well into 160 bytes.
    let mut from = text.len().saturating_sub(fresh + 160);
    while !text.is_char_boundary(from) { from -= 1; }
    let found = words(&text[from..]);
    found.windows(RUN).find_map(|run| {
        let said = run.iter().map(|w| w.1.as_str()).collect::<Vec<_>>().join(" ");
        (known().contains(&said) || hint == Some(said.as_str())).then_some(from + run[0].0)
    })
}

/// The answer up to there, without the mark or bracket that led into it.
pub fn before(text: &str, at: usize) -> &str {
    text[..at].trim_end_matches(|c: char| c.is_whitespace() || matches!(c, '-' | '*' | '_' | '#' | '>' | '(' | '[' | '"' | '\u{201c}' | '\u{2022}' | '`'))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_leak_that_was_seen_is_found_where_it_begins() {
        let good = "Three bakes without eggs:\n\n- Banana bread\n- Apple crumble\n- Shortbread";
        let leaked = format!("{good}\n\nCite the supplied filename and line numbers when using them. Never invent a filename or line number");
        let at = recital(&leaked, leaked.len(), None).unwrap();
        assert_eq!(before(&leaked, at), good);
        // The same when it comes one letter at a time, before 96 bytes of it are there.
        let mut soonest = None;
        for end in good.len()..leaked.len() {
            if recital(&leaked[..end], 1, None).is_some() { soonest = Some(end - good.len()); break; }
        }
        assert!(soonest.unwrap() < crate::stream_gate::HOLD_BYTES, "{soonest:?}");
    }

    #[test]
    fn every_sentence_of_every_prompt_is_found_before_it_is_shown() {
        for text in crate::fixed_prompts() {
            for start in beginnings(&text) {
                assert!(start.len() + RUN < crate::stream_gate::HOLD_BYTES, "too long to hold back: {start}");
                assert!(recital(&format!("An answer. {start} and more"), 400, None).is_some(), "{start}");
            }
        }
        assert!(known().len() > 40, "{}", known().len());
    }

    #[test]
    fn ordinary_answers_are_left_alone() {
        for text in [
            "I can show the world on a live globe, the night sky, planets and the human body, and teach a subject.",
            "I can show you the world on a live globe, the night sky, planets and the human body, teach a subject, make pictures, slides and small apps, look things up, check scores and weather, set reminders and remember what you tell me.",
            "I have not set it. Write \"remind me to\", then what and when, and the app sets it.",
            "Nothing is saved about it yet. Writing \"remember that\" and the fact saves it.",
            "I have no access to tools, private files or the internet in this chat.",
            "Its articles were written before December 2023 and know nothing later.",
            "Cite the source of every figure in your essay, and add the page numbers.",
            "I am Athena, your local assistant, running on your own device.",
            "Never invent a password yourself; let the password manager do it.",
        ] { assert_eq!(recital(text, text.len(), None), None, "{text}"); }
    }

    #[test]
    fn the_line_the_app_adds_under_a_question_is_known_too() {
        let hint = hint_of("kids are fighting\n\n(Help now, the way a wise friend does who has been through it. First one warm sentence.)").unwrap();
        assert!(recital("(Help now, the way a wise friend does who has been", 60, Some(&hint)).is_some());
        assert!(recital("Help them now, the way a friend does.", 60, Some(&hint)).is_none());
        assert_eq!(hint_of("just a question (with a bracket)"), None);
    }

    #[test]
    fn letters_of_every_language_are_safe_to_cut() {
        let text = "Très bien. ".repeat(40) + "日本語のテスト " + "é".repeat(200).as_str();
        for fresh in 0..text.len() { assert_eq!(recital(&text, fresh, None), None); }
    }
}
