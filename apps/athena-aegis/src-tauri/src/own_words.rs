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

use regex::Regex;
use std::collections::HashSet;
use std::sync::OnceLock;

/// How many words of a sentence have to be the same.
const RUN: usize = 8;
/// Said when nothing but instructions came, twice in a row.
pub const NOTHING_ELSE: &str = "I began to read out my own instructions instead of answering, so I stopped. Please ask me once more, in other words if you like.";
/// Sentences of the prompts that are true answers too, by their first words.
const MAY_BE_SAID: [&str; 2] = ["its articles were written before", "people of every religion or none"];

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

/// OWN-WORDS-2: her instructions in words of her own.
///
/// Seen on a real PC (2026-12-23), under a good answer about baking without
/// eggs: "I will not verify or cite any source for this information. I will
/// answer from general knowledge without claiming verification.", then
/// "Source: General baking knowledge", "Line: None (general knowledge)." and
/// "The time is Wednesday, 23 December 2026, night." Each is a line of her
/// prompt put in other words, so the eight known words do not find it. A
/// sentence that begins like one of these is left out, unless the owner asked
/// about that very thing. Each row: how the sentence begins, what has to
/// follow in it (or nothing), and the words of a question that make it an answer.
const ASIDES: [(&str, &str, &str); 21] = [
    (r"^i (?:cannot|can't|can not|am unable to|am not able to) (?:verify|check|see|access|read|open) (?:\w+ ){0,5}?(?:in|on|from) your (?:own |specific |particular )?(?:devices?|documents?|files?|notes?|folders?|recipe cards?|kitchen|pantry|inventory)\b", "",
     r"\b(?:my|our|the) (?:\w+ )?(?:devices?|documents?|files?|notes?|folders?|pc|computer|recipes?)\b|\b(?:sav(?:e|ed|ing)|remember\w*|stored?)\b"),
    (r"^you (?:should|can|could|may want to) check your own (?:notes|files|documents)\b", "",
     r"\b(?:my|our) (?:\w+ )?(?:notes?|files?|documents?|recipes?)\b|\b(?:sav(?:e|ed|ing)|remember\w*|stored?)\b"),
    (r"^i (?:will not|won't|do not|don't|am not going to|shall not|will never) (?:verify|cite|claim|name|invent|demand|mention)\b",
     r"\b(?:sources?|verification|verified|filenames?|line numbers?|tools?|documents?|general knowledge|(?:this|any|the) information)\b",
     r"\b(?:sources?|cit(?:e|es|ed|ing|ations?)|verif\w+|proof|prove|evidence|tools?|documents?|files?|instructions?|rules?)\b"),
    (r"^i (?:will|'ll|shall|am going to|can only|am) (?:simply |just |only |now )?answer(?:ing)? (?:\w+ ){0,3}?from (?:\w+ ){0,2}knowledge\b", "",
     r"\b(?:sources?|cit(?:e|es|ed|ing|ations?)|verif\w+|proof|prove|evidence|documents?|files?|how do you know|where did you)\b"),
    (r"^(?:sources?|references?)\s*:\s*(?:none\b|n/a\b|(?:general|common|basic|my|own|standard|everyday)\b(?: \w+){0,4}? knowledge\b)", "",
     r"\b(?:sources?|cit(?:e|es|ed|ing|ations?)|references?|documents?|files?|where did you|how do you know)\b"),
    (r"^(?:lines?|line numbers?|filenames?|files?|documents?)\s*:\s*(?:none\b|n/a\b|not applicable\b|no\b)", "",
     r"\b(?:sources?|cit(?:e|es|ed|ing|ations?)|lines?|documents?|files?)\b"),
    (r"^(?:(?:the (?:owner's )?(?:local |current )?(?:time|date|moment)(?: is|:)|it is|it's|today is|right now it is|now it is) )?(?:mon|tues|wednes|thurs|fri|satur|sun)day,? \d{1,2} [a-z]{3,9},? \d{4},? (?:morning|afternoon|evening|night)\b", "",
     r"\b(?:time|date|day|today|tonight|hour|clock|when|year|month)\b"),
    (r"^the owner's local time\b", "", r"\b(?:instructions?|prompt)\b"),
    (r"^i (?:have not|haven't|did not|didn't)(?: yet)? set (?:up )?(?:a|any|the|that|this|your)(?: new)? (?:reminder|timer|alarm)s?\b", "",
     r"\b(?:remind\w*|timers?|alarms?|remember|calendar|wake|did you|have you|lists?|sav(?:e|ed|ing)|notes?)\b"),
    (r"^i (?:did not|didn't|have not|haven't) (?:use|used|open|opened|call|called|consult|consulted) (?:any |a |the )?(?:tools?|sources?|pages?|files?|documents?)\b", "",
     r"\b(?:tools?|sources?|search\w*|look\w* up|files?|documents?|pages?|web|internet|online|check\w*|did you|have you)\b"),
    (r"^no (?:documents?|files?|filenames?|excerpts?|tools?|sources?) (?:was|were|has been|have been) (?:supplied|provided|given|shared|attached|used|opened|needed)\b", "",
     r"\b(?:documents?|files?|attach\w*|pdf|tools?|sources?|upload\w*)\b"),
    (r"^would you like me to (?:check|search|look up|find out|see) (?:if|whether|when) (?:the|a|your) (?:stores?|shops?) (?:is|are) open\b", "",
     r"\b(?:stores?|shops?|open|buy|hours|closed?|closes)\b"),
    // Seen on the test PC, 2026-12-23: "Please note that I do not have access to specific recipes or your kitchen inventory."
    (r"^(?:please note(?: that)?,? )?i (?:do not|don't|cannot|can't) have access to (?:\w+ ){0,6}?(?:recipes?|inventory|kitchen|pantry|files?|documents?|records?)\b", "",
     r"\b(?:access|files?|documents?|inventory|pantry|fridge|records?|do you have|can you (?:see|read|open))\b"),
    // "I know Max is allergic to eggs, and I have no record of his allergy in our shared files."
    (r"^(?:i know [^.,]{0,60}, (?:and|but) )?i have no record of (?:\w+ ){0,6}?(?:in|on|from) (?:our|your|the|my) (?:shared )?(?:files?|documents?|notes?|memory|records?)\b", "",
     r"\b(?:records?|remember\w*|memory|files?|documents?|sav(?:e|ed|ing)|stored?|did i tell|do you know)\b"),
    // "Cite: [Source] lines 45-52 for xanthan gum substitution ratios." A source with a blank for its name is none.
    (r"^(?:cite|citation|sources?|references?)\s*:\s*\[(?:source|filename|file|document|title)[^\]]*\]", "",
     r"\b(?:instructions?|prompt)\b"),
    // "I cannot confirm this number from any document you've shared, so treat any specific figure as unverified."
    (r"^i (?:cannot|can't|can not|am unable to) (?:confirm|verify|check) (?:this|that|the|these|those|any) (?:\w+ ){0,4}?(?:from|in|against|with) (?:any |the |your )?(?:documents?|files?) (?:you|that you|supplied|provided|shared)", "",
     r"\b(?:documents?|files?|attach\w*|pdf|upload\w*|shared?)\b"),
    // Round 5 on the test PC, in answers about dinner: "I have not seen a document about specific ingredients or allergies in your files."
    (r"^i (?:have not|haven't|did not|didn't) (?:seen?|found|find|read|received?|been given) (?:a|any|the) (?:documents?|files?|notes?|records?) (?:about|on|for|regarding|with|that)\b", "",
     r"\b(?:documents?|files?|notes?|records?|attach\w*|pdf|upload\w*|shared?|sav(?:e|ed|ing)|did you (?:see|read|get|find))\b"),
    // "If you need a specific source for these ingredients, I cannot access external data."
    (r"^if you (?:need|want|require) (?:a |an |any )?(?:specific |particular |exact )?(?:sources?|citations?|references?) (?:for|on|about) [^.,;]{0,80}, i (?:cannot|can't|can not|do not|don't|am unable to|am not able to) (?:access|have access|reach|open|read|consult|use|provide|verify|cite|give)\b", "",
     r"\b(?:sources?|cit(?:e|es|ed|ing|ations?)|references?|verif\w+|proof|prove|evidence|where did you|how do you know|look\w* up|search\w*|web|internet|online)\b"),
    // "I am ready to assist you further." "I am ready to proceed with the next step if you have a preference." Nothing was asked that they answer.
    (r"^i am ready to (?:(?:assist|help) you further|proceed with the next step)\b", "", r"\b(?:ready|next step|are you there)\b"),
    (r"^what is your (?:current|present) focus\b", r"^[?.! ]*$", r"\b(?:focus\w*|goals?|priorit\w+|coach\w*)\b"),
    (r"^(?:this|the) (?:answer|information) (?:is|was|comes) (?:from general knowledge|not verified|unverified)\b", r"^[^,;:]*[.!]?$",
     r"\b(?:sources?|cit(?:e|es|ed|ing|ations?)|verif\w+|sure|true|certain|proof|prove|evidence|how do you know|where did you)\b"),
];

fn asides() -> &'static Vec<(Regex, Option<Regex>, Regex)> {
    static ALL: OnceLock<Vec<(Regex, Option<Regex>, Regex)>> = OnceLock::new();
    ALL.get_or_init(|| ASIDES.iter().filter_map(|(begins, follows, unless)| Some((
        Regex::new(begins).ok()?, if follows.is_empty() { None } else { Some(Regex::new(follows).ok()?) }, Regex::new(unless).ok()?,
    ))).collect())
}

/// Whether a sentence is such an aside. While it is still being written
/// (`whole` is false), how it begins is enough to keep it back.
pub fn aside(sentence: &str, question: &str, whole: bool) -> bool {
    let plain: String = sentence.trim_start_matches(|c: char| c.is_whitespace() || c.is_ascii_digit() || "*_>#-\u{2022}`\"\u{201c}([.)".contains(c))
        .chars().filter(|c| !matches!(c, '*' | '_' | '`')).map(|c| if c == '\u{2019}' { '\'' } else { c }).collect::<String>().to_lowercase();
    asides().iter().any(|(begins, follows, unless)| {
        let Some(found) = begins.find(&plain) else { return false };
        if unless.is_match(question) { return false; }
        !whole || follows.as_ref().is_none_or(|rest| rest.is_match(&plain[found.end()..]))
    })
}

/// The sentences of `text` that begin at `from` or later: where each begins
/// and ends, and whether it is finished. A new line ends a sentence too.
pub fn sentences(text: &str, from: usize) -> Vec<(usize, usize, bool)> {
    let begin = text[..from].rfind('\n').map_or(0, |at| at + 1);
    let marks: Vec<(usize, char)> = text[begin..].char_indices().map(|(at, c)| (begin + at, c)).collect();
    let (mut found, mut start, mut i) = (Vec::new(), None, 0);
    while i < marks.len() {
        let (at, c) = marks[i];
        i += 1;
        if c == '\n' { if let Some(from) = start.take() { found.push((from, at, true)); } continue; }
        if start.is_none() { if c.is_whitespace() { continue; } start = Some(at); }
        if !matches!(c, '.' | '!' | '?') { continue; }
        while i < marks.len() && matches!(marks[i].1, '.' | '!' | '?' | '"' | '\'' | '\u{201d}' | '\u{2019}' | ')' | ']' | '*' | '_') { i += 1; }
        if i < marks.len() && marks[i].1.is_whitespace() { if let Some(from) = start.take() { found.push((from, marks[i].0, true)); } }
    }
    if let Some(from) = start { found.push((from, text.len(), false)); }
    found.retain(|&(start, _, _)| start >= from);
    found
}

/// Takes the sentence from `start` to `end` out of `text`, with the bullet or
/// the empty line it would leave behind.
fn leave_out(text: &mut String, start: usize, end: usize, done: bool) {
    let line = text[..start].rfind('\n').map_or(0, |at| at + 1);
    let only_marks = text[line..start].chars().all(|c| c.is_whitespace() || c.is_ascii_digit() || "*_>#-\u{2022}`\"\u{201c}([.)".contains(c));
    let mut to = end + text[end..].len() - text[end..].trim_start_matches(['*', '_', '"', '\u{201d}', ')', ']', ' ', '\t']).len();
    let mut from = if only_marks { line } else { start };
    // While she still writes, the end of the text is not the end of the line.
    let ends_line = if to == text.len() { done } else { text[to..].starts_with('\n') };
    if only_marks && ends_line {
        // The whole line goes, and one of the empty lines around it.
        if text[to..].starts_with('\n') { to += 1; }
        if text[..from].ends_with("\n\n") || text[..from].trim().is_empty() { while text[to..].starts_with('\n') { to += 1; } }
    } else if ends_line {
        from = text[..from].trim_end_matches([' ', '\t']).len();
    }
    text.replace_range(from..to, "");
}

/// Leaves every aside out of `text` that begins at `from` or later. Says
/// whether one went, and where nothing may be shown yet: the beginning of a
/// sentence that starts like one and is still being written.
pub fn without_asides(text: &mut String, from: usize, question: &str, done: bool) -> (bool, Option<usize>) {
    let mut went = false;
    loop {
        let mut wait = None;
        let mut gone = false;
        for (start, end, finished) in sentences(text, from.min(text.len())) {
            let whole = finished || done;
            if !aside(&text[start..end], question, whole) { continue; }
            if !whole { wait = Some(start); break; }
            leave_out(text, start, end, done);
            gone = true;
            break;
        }
        went |= gone;
        if !gone { return (went, wait); }
    }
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

    /// OWN-WORDS-2: all of these stood in answers on a real PC or from the shipped 4B.
    #[test]
    fn what_she_says_about_her_instructions_is_left_out() {
        let good = "Three bakes without eggs: banana bread, apple crumble and shortbread.";
        for (said, question) in [
            ("I will not verify or cite any source for this information.", "what can i bake without eggs"),
            ("I will answer from general knowledge without claiming verification.", "what can i bake without eggs"),
            ("**Source:** General baking knowledge and allergy-safe practice.", "what can i bake"),
            ("Line: None (general knowledge).", "what can i bake"),
            ("The time is Wednesday, 23 December 2026, night.", "what can i bake"),
            ("- It is Wednesday, 23 December 2026, night.", "what can i bake"),
            ("I have not set a reminder for you.", "what can i bake"),
            ("I haven\u{2019}t set any timer for this.", "how long do eggs boil"),
            ("I did not use any tools.", "what can i bake"),
            ("No document was supplied.", "what can i bake"),
            ("Would you like me to check if the store is open?", "what can i bake"),
            ("This answer is from general knowledge.", "what can i bake"),
            ("I cannot verify recipes currently in your devices or documents, so I am answering from general knowledge.", "what can i bake"),
            ("You should check your own notes to see if you have specific recipes stored there.", "what can i bake"),
            ("Please note that I do not have access to specific recipes or your kitchen inventory.", "what can i bake"),
            ("I cannot verify the ingredients on your specific recipe cards.", "what can i bake"),
            ("I know Max is allergic to eggs, and I have no record of his allergy in our shared files.", "dinner ideas for tonight"),
            ("Cite: [Source] lines 45-52 for xanthan gum substitution ratios.", "what can i bake"),
            ("I cannot confirm this number from any document you've shared, so treat any specific figure as unverified.", "what is inflation right now"),
            ("I have not seen a document about specific ingredients or allergies in your files.", "dinner ideas for tonight"),
            ("If you need a specific source for these ingredients, I cannot access external data.", "dinner ideas for tonight"),
            ("I am ready to assist you further.", "dinner ideas for tonight"),
            ("What is your current focus?", "dinner ideas for tonight"),
            ("I am ready to proceed with the next step if you have a preference.", "dinner ideas for tonight"),
        ] {
            assert!(aside(said, question, true), "{said}");
            for mut text in [format!("{good}\n\n{said}"), format!("{said} {good}"), format!("{said}\n\n{good}"), format!("{good} {said}")] {
                assert_eq!(without_asides(&mut text, 0, question, true), (true, None), "{said}");
                assert_eq!(text.trim(), good, "{said}");
            }
            // Still being written, it waits where it begins.
            let mut growing = format!("{good}\n\n{}", &said[..said.len() - 1]);
            assert_eq!(without_asides(&mut growing, 0, question, false), (false, Some(good.len() + 2)), "{said}");
        }
        let mut both = format!("{good}\n\nI will not verify or cite any source for this information. I will answer from general knowledge without claiming verification.\n\nSource: General baking knowledge\nLine: None (general knowledge).");
        assert!(without_asides(&mut both, 0, "what can i bake", true).0);
        assert_eq!(both.trim(), good);
        let mut list = "1. Mash a banana.\n2. I did not use any tools.\n3. Bake it.".to_string();
        without_asides(&mut list, 0, "", true);
        assert_eq!(list, "1. Mash a banana.\n3. Bake it.");
        // What was shown already stays.
        let mut shown = format!("I did not use any tools. {good}");
        assert_eq!(without_asides(&mut shown, 5, "", true), (false, None));
    }

    #[test]
    fn an_answer_to_the_very_question_stays() {
        for (said, question) in [
            ("I will not cite a source that I did not open.", "can you cite your sources"),
            ("I have not set a reminder for you.", "did you set the reminder"),
            ("I have not set a timer. Say \"set a timer for ten minutes\".", "timer for the eggs please"),
            ("It is Wednesday, 23 December 2026, night.", "what day is it"),
            ("Source: General knowledge.", "what is your source"),
            ("I did not use any tools.", "did you search the web for that"),
            ("Would you like me to check if the store is open?", "i need to buy flour tonight"),
            ("This information is not verified.", "are you sure about that"),
            ("I cannot read the files in your folder until you share it.", "what is in my documents folder"),
            ("You can check your own notes under Memory.", "what did i save about the trip"),
            ("I do not have access to your files until you choose a folder.", "can you see my files"),
            ("I don't have access to your fridge inventory, so tell me what is in it.", "what do i have in my pantry"),
            ("I have no record of that in my memory.", "do you remember my wifi password"),
            ("I cannot confirm that number from the document you shared.", "is the total in the pdf i attached right"),
            ("I have not found a document about the lease in your folder.", "is there anything about my lease in my files"),
            ("If you need a source for that figure, I cannot open the web until you allow a search.", "what is your source for that"),
            ("I am ready to proceed with the next step.", "ok ready for the next step"),
            ("What is your current focus?", "help me set goals for next year"),
        ] { assert!(!aside(said, &question.to_lowercase(), true), "{said}"); }
        for said in [
            "I will not name names, but someone ate the last cookie.",
            "I do not have access to a crystal ball, but rain looks likely.",
            "Cite: Smith 2019, page 4.",
            "I have no record of a faster marathon than that one.",
            "I cannot confirm the score until the game ends.",
            "I don't claim to be a doctor.",
            "I do not mention it to worry you.",
            "I will answer in three parts.",
            "I am answering from the heart.",
            "Source: USDA, safe minimum temperatures.",
            "Sources: the King Arthur baking guide and the FDA.",
            "Line: the conga line starts at nine.",
            "Lines: 14 in a sonnet.",
            "It is Wednesday, and the shops are open.",
            "Wednesday, 23 December 2026 is two days before Christmas.",
            "I have not set foot in Paris, being what I am.",
            "I did not use any eggs in this recipe.",
            "No eggs were used.",
            "Would you like me to check the recipe for nuts too?",
            "This answer is from general knowledge, so ask your doctor about the dose.",
            "I cannot verify whether the store is open today.",
            "I have not seen a film about lighthouses that I liked more.",
            "I have not found a record of a faster crossing.",
            "If you need a source for the quote, I can look it up.",
            "If you want a reference for the essay, I don't have one better than Darwin's own book.",
            "I am ready to help you move the couch in spirit only.",
            "I am ready to proceed when you are.",
            "What is your current focus at work, the report or the launch?",
        ] {
            assert!(!aside(said, "what can i bake", true), "{said}");
            let mut text = format!("First this. {said} Then that.");
            assert_eq!(without_asides(&mut text, 0, "what can i bake", true).0, false, "{said}");
        }
        assert_eq!(sentences("One. Two is 3.5 long!\nThree", 0), vec![(0, 4, true), (5, 21, true), (22, 27, false)]);
        assert_eq!(sentences("One. Two. Three.", 6).len(), 1);
    }

    #[test]
    fn letters_of_every_language_are_safe_to_cut() {
        let text = "Très bien. ".repeat(40) + "日本語のテスト " + "é".repeat(200).as_str();
        for fresh in 0..text.len() { assert_eq!(recital(&text, fresh, None), None); }
    }
}
