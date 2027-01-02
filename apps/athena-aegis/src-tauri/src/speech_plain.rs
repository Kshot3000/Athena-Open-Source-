//! SAY-IT-RIGHT-1: prices, years, clock times, dates, fractions, spans and
//! sums, written as the words a person would say, before speech_lexicon.rs
//! turns words into sounds.
//!
//! Heard with her real voice on 2026-12-23, from real answers of the 4B:
//! "$47.80" was "forty seven point eight zero", "in 1809" was "one thousand
//! eight hundred and nine", "3:05 PM" was "three, five P M", "½ teaspoon"
//! lost its half, "2-3 minutes" was "two three minutes", "-63°F" lost its
//! minus, "World War II" was "World War I I", "call 911" was "nine hundred
//! and eleven", "2 tbsp" was "two T B S P".
//!
//! HELP-LINES-ALOUD-1: a number someone has to dial or type is said digit by
//! digit: 988, 1-800-222-1222, 116 123, "text HOME to 741741", a ZIP code, a
//! PIN. She said "nine hundred and eighty eight" for the crisis line.
//!
//! A number the old reading already says well stays in digits here, so that
//! its unit and its ending ("5 km", "23rd", "1,200") keep working. When a
//! rule is not sure, it leaves the text as written.
use crate::speech_lexicon::{measure, number_words, ordinal};
use regex::{Captures, Regex};
use std::sync::LazyLock;

macro_rules! rules { ($($name:ident = $source:expr;)*) => {
    $(static $name: LazyLock<Regex> = LazyLock::new(|| Regex::new(&$source).expect(stringify!($name)));)*
} }

const MONTH: &str = "Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?";
const MONTHS: [&str; 12] = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEKDAY: &str = "Mon(?:day)?|Tue(?:s(?:day)?)?|Wed(?:nesday)?|Thu(?:r(?:s(?:day)?)?)?|Fri(?:day)?|Sat(?:urday)?|Sun(?:day)?";
const WEEKDAYS: [&str; 7] = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const SHORT_WEEKDAY: &str = "Mon|Tues?|Wed|Thu(?:rs?)?|Fri|Sat|Sun";

/// Every match, with the text before and after it. `None` leaves it as written.
pub(crate) fn each(rule: &Regex, text: &str, say: impl Fn(&Captures, &str, &str) -> Option<String>) -> String {
    rule.replace_all(text, |c: &Captures| {
        let all = c.get(0).expect("the whole match");
        say(c, &text[..all.start()], &text[all.end()..]).unwrap_or_else(|| all.as_str().to_string())
    }).into_owned()
}
pub(crate) fn got<'a>(c: &'a Captures, i: usize) -> &'a str { c.get(i).map_or("", |m| m.as_str()) }
fn number(c: &Captures, i: usize) -> Option<u64> { c.get(i)?.as_str().replace(',', "").parse().ok() }
pub(crate) fn ends_in_digit(before: &str) -> bool { before.ends_with(|c: char| c.is_ascii_digit()) }
pub(crate) fn starts_with_digit(after: &str) -> bool { after.starts_with(|c: char| c.is_ascii_digit()) }
/// ",5" and ".5": the number goes on.
pub(crate) fn goes_on(after: &str) -> bool {
    let mut next = after.chars();
    matches!(next.next(), Some(',' | '.')) && next.next().is_some_and(|c| c.is_ascii_digit())
}
/// The word right before, in small letters: "in" of "born in 1809".
pub(crate) fn word_before(before: &str) -> String {
    let Some(rest) = before.strip_suffix(' ') else { return String::new() };
    let word: Vec<char> = rest.chars().rev().take_while(|c| c.is_alphabetic()).collect();
    word.into_iter().rev().collect::<String>().to_lowercase()
}
/// The word right after, as written: "calories" of "1950 calories".
const NOT_ONE_THING: [&str; 20] = ["new", "more", "other", "extra", "additional", "total", "and", "people", "men", "women", "children", "staff", "square",
    "calorie", "word", "page", "seat", "member", "piece", "point"];
pub(crate) fn word_after(after: &str) -> &str {
    let Some(rest) = after.strip_prefix(' ') else { return "" };
    &rest[..rest.find(|c: char| !c.is_alphabetic()).unwrap_or(rest.len())]
}
pub(crate) fn singly(digits: &str) -> String {
    digits.chars().filter_map(|c| c.to_digit(10)).map(|d| number_words(u64::from(d))).collect::<Vec<_>>().join(" ")
}
fn nth(day: u64) -> &'static str {
    match (day % 10, day % 100) { (_, 11..=13) => "th", (1, _) => "st", (2, _) => "nd", (3, _) => "rd", _ => "th" }
}
fn month(written: &str) -> &'static str {
    let start = written.get(..3).unwrap_or("").to_lowercase();
    MONTHS.iter().find(|name| name.to_lowercase().starts_with(&start)).copied().unwrap_or("")
}
pub(crate) fn weekday(written: &str) -> &'static str {
    let start = written.get(..3).unwrap_or("").to_lowercase();
    WEEKDAYS.iter().find(|name| name.to_lowercase().starts_with(&start)).copied().unwrap_or("")
}
/// A month or a weekday in full, whichever `written` begins.
fn in_full(written: &str) -> &'static str {
    let day = weekday(written);
    if day.is_empty() { month(written) } else { day }
}
/// "at 3 p.m. Then": the full stop of a short form that also ended the sentence.
pub(crate) fn ended(after: &str) -> bool { after.is_empty() || after.starts_with(' ') && after.trim_start().starts_with(char::is_uppercase) }

/// 1809 as "eighteen oh nine", 2024 as "twenty twenty four", 753 as "seven fifty three".
fn year_words(year: u64) -> String {
    if year % 1000 == 0 || (2000..=2009).contains(&year) || year < 100 { return number_words(year); }
    let (head, rest) = (number_words(year / 100), year % 100);
    match rest { 0 => format!("{head} hundred"), 1..=9 => format!("{head} oh {}", number_words(rest)), _ => format!("{head} {}", number_words(rest)) }
}

/// Signs that mean the same as a plainer one.
fn marks(text: &str) -> String {
    let text = text.replace('−', "-").replace('℃', "°C").replace('℉', "°F").replace('…', "...")
        .replace(['\u{a0}', '\u{202f}', '\u{2009}'], " ").replace(['’', 'ʼ', '‘', '′'], "'").replace('″', "\"");
    // H₂O and 10⁶: the small figures of a formula. 10¹², 10⁻³ and xⁿ⁺¹ are one power each; ² and ³ alone are said later.
    let (mut out, mut raised) = (String::with_capacity(text.len()), String::new());
    for c in text.chars().chain(['\0']) {
        let up = match c { '⁰' => '0', '¹' => '1', '²' => '2', '³' => '3', '⁴'..='⁹' => char::from_digit(c as u32 - '⁰' as u32, 10).unwrap_or(c), '⁺' => '+', '⁻' => '-', 'ⁿ' => 'n', _ => '\0' };
        if up != '\0' { raised.push(up); continue; }
        match std::mem::take(&mut raised).as_str() {
            "" => {} "2" => out.push('²'), "3" => out.push('³'),
            power if power.contains('n') => out.push_str(&format!(" to the power of {}", power.replace('+', " plus ").replace('-', " minus ").trim_start())),
            power => { out.push('^'); out.push_str(power); }
        }
        match c { '\0' => {} '₀'..='₉' => out.push(char::from_digit(c as u32 - '₀' as u32, 10).unwrap_or(c)), _ => out.push(c) }
    }
    out
}

// ── Numbers that are names: dates in figures, telephone numbers ─────────
rules! {
    ISO_DATE = r"\b(\d{4})-(\d{2})-(\d{2})\b";
    NEAR_YEAR = r"(?i)\b(pre|post|mid|circa)[- ]((?:1[1-9]|20)\d\d)\b";
    SHORT_DATE = format!(r"\b((?i:on|due|by|since|until|till|before|after|{WEEKDAY})\b\.?,?) (\d{{1,2}})/(\d{{1,2}})\b");
    LOCAL_PHONE = r"\b([2-9]\d\d)[-–](\d{4})\b";
    ABOUT_A_PHONE = r"(?i)\b(?:phone|number|cell|mobile|tel|telephone|call(?:s|ed|ing)?|text|dial|reach|fax|line)\b[^.!?\n]{0,40}$";
    PHONE = r"(\+?1[-. ])?\(?\b(\d{3})\)?[-. ](\d{3})[-. ](\d{4})\b";
    HELP_LINE = r"(?i)\b((?:call|dial|text|ring|phone)(?:s|ed|led|ing|ling)?\s)(999|112|988|311|411|211|511|811|111)\b";
    NINE_ONE_ONE = r"\b(?:911|988)\b";
    SPELLED_911 = r"\b9-1-1\b";
    FIGURE_DATE = r"\b(\d{1,2})/(\d{1,2})/(\d{4}|\d{2})\b";
    NEXT_HELP_LINE = r"\b((?:zero|one|two|three|four|five|six|seven|eight|nine),? (?:or|and) )(999|112|111|101|000|911|988|[2-8]11)\b";
    SERVICE_LINE = r"\b((?i:call|dial|text|ring|phone)[a-z]*(?:[,:]? [A-Za-z']+){0,4}[,:]? )([2-8]11)\b";
    EU_HELP_LINE = r"\b116[ -]?(\d{3})\b";
    ZERO_GROUPS = r"(?:\+\d{1,3}|\b0\d{2,4}|\b1[38]00)(?:[ -]\d{1,8}){1,5}\b";
    AFTER_CALL = r"\b((?i:call|calling|dial|dialing|dialling|ring|text|texting|phone|fax|hotline|helpline|lifeline)\b(?:[,:]? (?:us|them|me|him|her|or|and|text|the|a|an|at|on|to|number|line|free|toll|your|local|emergency|services|hotline|helpline|lifeline|police|now|is|zero|one|two|three|four|five|six|seven|eight|nine|[A-Z][A-Za-z']*)){0,7}[,:]? )(\d{2,4}(?:[ -]\d{2,4}){1,4}|\d{3,})\b";
    TYPED_CODE = r"\b((?i:zip|zip code|postcode|pin|passcode|code|order|confirmation|tracking|account|routing|reference|ticket|booking)(?: (?:number|no\.|code|is|was))*:? )#?(\d{4,})\b";
    LONG_RUN = r"\b\d{7,}\b";
    PLAN_401K = r"\b401\s?\(?[kK]\b\)?";
    SCREEN_LINES = r"\b(360|480|720|1080|1440|2160)([pi])\b";
}
/// The groups of a number to dial, with a breath between them: "one one six, one two three".
fn in_groups(written: &str) -> String {
    written.split(|c: char| !c.is_ascii_digit()).filter(|group| !group.is_empty()).map(singly).collect::<Vec<_>>().join(", ")
}
/// Nothing of a longer figure around it: not "$911", "1,911" or "911,000".
fn stands_alone(before: &str, after: &str) -> bool {
    !ends_in_digit(before) && !before.ends_with(['$', '£', '€', '#', ',', '.', '-', '/', ':']) && !goes_on(after) && !after.starts_with([':', '/', '-']) && !starts_with_digit(after)
}
/// What follows makes the figure an amount: "988 people", "128 GB", "15 %".
fn measured(after: &str) -> bool {
    let next = word_after(after);
    after.trim_start().starts_with(['%', '°']) || measure(next).is_some()
        || ["percent", "people", "dollars", "times", "minutes", "hours", "days", "calories", "miles", "pounds", "points", "steps", "words", "pages", "AD", "BC", "BCE", "CE"].contains(&next)
}
/// An amount, or things in the plural: "311 guests".
pub(crate) fn counted(after: &str) -> bool {
    let next = word_after(after);
    measured(after) || after.starts_with(char::is_alphabetic) || ["men", "women", "children", "feet", "more", "fewer", "each", "per"].contains(&next)
        || next.len() > 3 && next.ends_with('s') && !next.ends_with("ss") && !next.ends_with("us") && !next.ends_with("is") && next.chars().all(char::is_lowercase) && !NOT_COUNTED.contains(&next)
}
fn codes(text: &str) -> String {
    // "due 5/12", "Mon 5/12 at 3": a day. "cut by 1/2" is a part, and so is "on 3/4 of it".
    let text = &*each(&SHORT_DATE, text, |c, before, after| {
        let (m, d) = (number(c, 2)?, number(c, 3)?);
        let sure = got(c, 1).len() > 3 || ["on", "due"].contains(&got(c, 1).to_lowercase().as_str());
        let part = m < d && matches!(d, 2..=6 | 8 | 10 | 16);
        let goes = word_after(after);
        if !(1..=12).contains(&m) || !(1..=31).contains(&d) || !sure && part || ends_in_digit(before) || starts_with_digit(after) || after.starts_with(['/', '-', '%', '"']) || goes_on(after)
            || ["of", "cup", "cups", "inch", "inches", "mile", "miles", "teaspoon", "tsp", "tbsp", "lb", "the", "scale"].contains(&goes) { return None; }
        Some(format!("{} {} {d}{}", got(c, 1), MONTHS[m as usize - 1], nth(d)))
    });
    // "12/25/2026" is a day; the month comes first, unless that cannot be.
    let t = each(&FIGURE_DATE, text, |c, before, after| {
        let (first, second, year) = (number(c, 1)?, number(c, 2)?, number(c, 3)?);
        let (m, d) = if first <= 12 { (first, second) } else { (second, first) };
        if !(1..=12).contains(&m) || !(1..=31).contains(&d) || ends_in_digit(before) || before.ends_with(['-', '/', '.']) || after.starts_with(['-', '/']) || starts_with_digit(after) { return None; }
        let year = if got(c, 3).len() == 4 { year } else if year < 70 { 2000 + year } else { 1900 + year };
        Some(format!("{} {d}{}, {year}", MONTHS[m as usize - 1], nth(d)))
    });
    let t = each(&ISO_DATE, &t, |c, before, after| {
        let (m, d) = (number(c, 2)?, number(c, 3)?);
        if !(1..=12).contains(&m) || !(1..=31).contains(&d) || ends_in_digit(before) || before.ends_with(['-', '/']) || after.starts_with(['-', '/']) { return None; }
        Some(format!("{} {d}{}, {}", MONTHS[m as usize - 1], nth(d), got(c, 1)))
    });
    let t = each(&PHONE, &t, |c, before, after| {
        if ends_in_digit(before) || starts_with_digit(after) || after.starts_with('-') { return None; }
        let lead = if c.get(1).is_some() { "one, " } else { "" };
        Some(format!("{lead}{}, {}, {}", singly(got(c, 2)), singly(got(c, 3)), singly(got(c, 4))))
    });
    // "My number is 555-0134": read as an amount, it was "five hundred fifty five one hundred thirty four".
    // "300-1000 calories" and "527-1453" are spans.
    let t = each(&NEAR_YEAR, &t, |c, _, after| (!goes_on(after) && !after.starts_with(['-', '/', 's', '\''])).then(|| number(c, 2)).flatten().filter(|year| *year != 2000).map(|year| format!("{} {}", got(c, 1), year_words(year))));
    let t = each(&LOCAL_PHONE, &t, |c, before, after| {
        if !stands_alone(before, after) || before.ends_with(['-', '$', '£', '€', '+']) || after.starts_with(['-', '/']) || measured(after) || counted(after) { return None; }
        let last = number(c, 2)?;
        (ABOUT_A_PHONE.is_match(before) || got(c, 2).starts_with('0') || last > 2100 && last % 50 != 0).then(|| format!("{}, {}", singly(got(c, 1)), singly(got(c, 2))))
    });
    let t = each(&HELP_LINE, &t, |c, _, after| (!goes_on(after)).then(|| format!("{}{}", got(c, 1), singly(got(c, 2)))));
    // 911 and 988 are never an amount, unless something is counted: "988 people".
    let t = each(&NINE_ONE_ONE, &t, |c, before, after| (stands_alone(before, after) && !measured(after)).then(|| singly(got(c, 0))));
    let t = each(&SPELLED_911, &t, |_, before, after| stands_alone(before, after).then(|| "nine one one".to_string()));
    // "call or look at 511", and the second of "call 999 or 112".
    let t = each(&SERVICE_LINE, &t, |c, _, after| (!goes_on(after) && !after.starts_with([':', '/', '-']) && !counted(after)).then(|| format!("{}{}", got(c, 1), singly(got(c, 2)))));
    let t = each(&NEXT_HELP_LINE, &t, |c, _, after| (!goes_on(after) && !counted(after)).then(|| format!("{}{}", got(c, 1), singly(got(c, 2)))));
    // The European help lines: 116 123, 116 111, 116 117.
    let t = each(&EU_HELP_LINE, &t, |c, before, after| (stands_alone(before, after) && !counted(after)).then(|| format!("one one six, {}", singly(got(c, 1)))));
    // "0800 1110111", "07700 900123", "1800 341 900", "+44 20 7946 0958": every group, not only the first.
    let t = each(&ZERO_GROUPS, &t, |c, before, after| {
        let written = got(c, 0);
        if !stands_alone(before, after) || before.ends_with(char::is_alphabetic) || written.chars().filter(char::is_ascii_digit).count() < 7 || measured(after) { return None; }
        Some(format!("{}{}", if written.starts_with('+') { "plus " } else { "" }, in_groups(written)))
    });
    // Right after "call" or "text", with only a name or small words between: "text HOME to 741741", "call 13 11 14", "call 555-0123".
    let t = each(&AFTER_CALL, &t, |c, _, after| {
        let written = got(c, 2);
        let figures = written.chars().filter(char::is_ascii_digit).count();
        let one_run = figures == written.len();
        if goes_on(after) || after.starts_with([':', '/', '-']) || counted(after) || !one_run && figures < 6 { return None; }
        // "call me in 2027" is a year.
        if one_run && figures == 4 && (1900..=2099).contains(&written.parse::<u64>().unwrap_or(0)) { return None; }
        Some(format!("{}{}", got(c, 1), in_groups(written)))
    });
    // A ZIP code, a PIN, an order: something to type.
    let t = each(&TYPED_CODE, &t, |c, _, after| (!goes_on(after) && !counted(after)).then(|| format!("{}{}", got(c, 1), singly(got(c, 2)))));
    // Seven figures or more in a row are dialled or typed; an amount that long has its commas.
    let t = each(&LONG_RUN, &t, |c, before, after| (stands_alone(before, after) && !before.ends_with(['¥', '+', '*', '^', '=']) && !measured(after)).then(|| singly(got(c, 0))));
    // "1080p" is "ten eighty p" to everyone who owns a screen.
    let t = each(&SCREEN_LINES, &t, |c, before, _| {
        let lines = number(c, 1)?;
        (!ends_in_digit(before)).then(|| format!("{} {} {}", number_words(lines / 100 % 100), if lines % 100 == 0 { "hundred".into() } else { number_words(lines % 100) }, got(c, 2)))
    });
    PLAN_401K.replace_all(&t, "four oh one k").into_owned()
}

// ── "2-3 minutes", "10–15 seconds", "Mon–Fri", "9am-5pm" ────────────────
rules! {
    MONEY_SPAN = r"([$£€])(\d+(?:,\d{3})*(?:\.\d+)?)\s?[-–—]\s?[$£€]?(\d)";
    DASH_SPAN = r"(\d(?:st|nd|rd|th|[%°])?|\b[AaPp]\.?[Mm]\b\.?)(?:\s?–\s?|—)([$£€]?\d)";
    SIGNED_SPAN = r"(\d[%°])-(\d)";
    DAY_SPAN = format!(r"\b({WEEKDAY}|{MONTH})\b\.?\s?[-–—]\s?({WEEKDAY}|{MONTH})\b");
    TIME_SPAN = r"(\d:\d\d|\b\d{1,2})(\s?[AaPp]\.?[Mm]\b\.?)?\s?-\s?(\d{1,2}(?::\d\d\b|\s?[AaPp]\.?[Mm]\b))";
    NUMBER_SPAN = r"\b(\d{1,4}(?:\.\d+)?)-(\d{1,4}(?:\.\d+)?)\b";
    SCORED = r"(?i)\b((?:won|wins?|lost|loses?|tied|leads?|led|beat|beats|defeated|down|up|ahead|trail(?:s|ed|ing)?|score (?:was|is|of|stands at)|final|final score|scored?)(?:,|:)?(?: (?:it|them|by|the|last night|today|[A-Z][a-z]+|game|match|a score of)){0,4} )(\d{1,3})-(\d{1,3})\b";
    SPACED_HYPHEN = r"\b(\d+(?:\.\d+)?)\s-\s(\d+(?:\.\d+)?)\b";
}
fn spans(text: &str) -> String {
    let t = MONEY_SPAN.replace_all(text, "$1$2 to $1$3");
    let t = DASH_SPAN.replace_all(&t, "$1 to $2");
    let t = SIGNED_SPAN.replace_all(&t, "$1 to $2");
    let t = each(&DAY_SPAN, &t, |c, _, _| Some(format!("{} to {}", in_full(got(c, 1)), in_full(got(c, 2)))));
    let t = TIME_SPAN.replace_all(&t, "$1$2 to $3");
    let t = each(&NUMBER_SPAN, &t, |c, before, after| {
        if ends_in_digit(before) || before.ends_with(['-', '/', '.', ',', ':', '$', '£', '€']) || after.starts_with(['-', '/', ':']) || goes_on(after) { return None; }
        let (from, to) = (got(c, 1), got(c, 2));
        let (low, high) = (from.parse::<f64>().ok()?, to.parse::<f64>().ok()?);
        // 2-3 and 1939-45 are spans; a 3-2 win is not.
        let short_year = from.len() == 4 && to.len() == 2 && high > low % 100.0;
        (low < high || short_year).then(|| format!("{from} to {to}"))
    });
    // "won 112-98" has a "to" in it when it is said; "a 3-2 win" has none.
    let t = each(&SCORED, &t, |c, _, after| {
        if after.starts_with(['-', '/', ':']) || goes_on(after) || counted(after) && !after.starts_with(" win") { return None; }
        Some(format!("{}{} to {}", got(c, 1), got(c, 2), got(c, 3)))
    });
    each(&SPACED_HYPHEN, &t, |c, before, after| {
        if ends_in_digit(before) || before.ends_with(['.', ',']) { return None; }
        let (low, high) = (got(c, 1).parse::<f64>().ok()?, got(c, 2).parse::<f64>().ok()?);
        let a_sum = after.chars().take(16).any(|c| c == '=');
        Some(format!("{} {} {}", got(c, 1), if low < high && !a_sum { "to" } else { "minus" }, got(c, 2)))
    })
}

// ── "$47.80", "£15.50", "$3.5 million", "50¢" ───────────────────────────
rules! {
    MONEY = r"([$£€¥])\s?(\d+(?:,\d{3})*)(?:\.(\d+))?(?:\s?(thousand|million|billion|trillion)\b|(k|K|M|m|B|bn)\b)?";
    COIN_AFTER = r"\b(\d+(?:\.\d+)?)\s?([€¢])";
}
fn money(text: &str) -> String {
    let t = each(&MONEY, text, |c, _, _| {
        let (one, many, small_one, small_many) = match got(c, 1) {
            "$" => ("dollar", "dollars", "cent", "cents"), "£" => ("pound", "pounds", "penny", "pence"),
            "€" => ("euro", "euros", "cent", "cents"), _ => ("yen", "yen", "", ""),
        };
        let (whole, part) = (got(c, 2), got(c, 3));
        let amount = number(c, 2)?;
        let size = match (got(c, 4), got(c, 5)) { ("", "k" | "K") => "thousand", ("", "M" | "m") => "million", ("", "B" | "bn") => "billion", (word, _) => word };
        if !size.is_empty() { return Some(format!("{whole}{}{part} {size} {many}", if part.is_empty() { "" } else { "." })); }
        let coins = match part.len() { 1 => part.parse::<u64>().ok()? * 10, 2 => part.parse().ok()?, _ => 0 };
        if part.len() > 2 || small_one.is_empty() && !part.is_empty() { return Some(format!("{whole}.{part} {many}")); }
        let notes = format!("{whole} {}", if amount == 1 { one } else { many });
        let change = format!("{coins} {}", if coins == 1 { small_one } else { small_many });
        Some(if coins == 0 { notes } else if amount == 0 { change } else { format!("{notes} and {change}") })
    });
    each(&COIN_AFTER, &t, |c, _, _| {
        let one = got(c, 1) == "1";
        Some(format!("{} {}", got(c, 1), match (got(c, 2), one) { ("€", true) => "euro", ("€", false) => "euros", (_, true) => "cent", _ => "cents" }))
    })
}

// ── "3:05 PM", "7:00", "9am", "16:9" ────────────────────────────────────
rules! {
    TIME = r"\b(\d{1,2}):([0-5]\d)(?::([0-5]\d))?(?:\s?(?:([AaPp])[Mm]\b|([AaPp])\.[Mm]\.))?";
    HOUR_AM = r"\b(\d{1,2})(\s?)(?:([ap])m\b|([AP])M\b)";
    RATIO = r"\b(\d{1,3}):(\d{1,3})\b";
}
fn clock(text: &str) -> String {
    let t = each(&TIME, text, |c, before, after| {
        if ends_in_digit(before) || before.ends_with([':', '.']) || starts_with_digit(after) || after.starts_with(':') { return None; }
        // "dilute 1:10" and "a ratio of 1:30" are parts, not a time of day.
        let half_given = c.get(4).is_some() || c.get(5).is_some();
        let lead: String = before.chars().rev().take(28).collect::<Vec<_>>().into_iter().rev().collect::<String>().to_lowercase();
        if !half_given && c.get(3).is_none() && ["ratio", "scale", "odds", "dilut", "mix", "proportion", "parts"].iter().any(|word| lead.contains(word) || after.trim_start().to_lowercase().starts_with(word)) { return None; }
        let (h, m, s) = (number(c, 1)?, number(c, 2)?, number(c, 3).unwrap_or(0));
        let half = format!("{}{}", got(c, 4), got(c, 5)).to_uppercase();
        let minutes = match m { 0 => String::new(), 1..=9 => format!(" oh {}", number_words(m)), _ => format!(" {}", number_words(m)) };
        let mut said = if !half.is_empty() {
            format!("{}{minutes} {half}M", number_words(h))
        } else { match (h, m) {
            (0 | 24, 0) => "midnight".to_string(),
            (0, _) => format!("twelve{minutes} AM"),
            (1..=12, 0) => format!("{} o'clock", number_words(h)),
            (13..=23, 0) => format!("{} hundred", number_words(h)),
            (_, 0) => format!("{} minutes", number_words(h)),
            _ => format!("{}{minutes}", number_words(h)),
        } };
        if s > 0 { said = format!("{said} and {s} {}", if s == 1 { "second" } else { "seconds" }); }
        Some(if c.get(5).is_some() && ended(after) { format!("{said}.") } else { said })
    });
    let t = each(&HOUR_AM, &t, |c, before, _| {
        let h = number(c, 1)?;
        let small = c.get(3).is_some();
        if ends_in_digit(before) || before.ends_with([':', '.', ',', '-', '/', '$']) || !(1..=12).contains(&h) && (small || !got(c, 2).is_empty()) { return None; }
        Some(format!("{} {}M", got(c, 1), format!("{}{}", got(c, 3), got(c, 4)).to_uppercase()))
    });
    each(&RATIO, &t, |c, before, after| {
        (!ends_in_digit(before) && !before.ends_with([':', '.', ',']) && !starts_with_digit(after) && !after.starts_with(':') && !goes_on(after))
            .then(|| format!("{} to {}", got(c, 1), got(c, 2)))
    })
}

// ── "Dec 23, 2026", "5 May", "Mon, Wed, Fri" ────────────────────────────
rules! {
    SHORT_DAY = format!(r"\b({SHORT_WEEKDAY})\b(\.?)");
    SHORT_DAY_DATE = format!(r"\b({SHORT_WEEKDAY})\b\.?(,?\s(?:(?:{MONTH})\b|\d))");
    DAY_PAIR = format!(r"\b({SHORT_WEEKDAY})\b\.?(,? (?:and|or|&) |, | & |/)({SHORT_WEEKDAY})\b\.?");
    NEXT_DAY = r"(\d(?:st|nd|rd|th) (?:or|and|to|through|until) )(\d{1,2})\b";
    MONTH_DOT = r"\b(Jan|Feb|Aug|Sept|Oct|Nov|Dec)\.";
    MONTH_DAY = format!(r"\b({MONTH})\b\.?\s(\d{{1,2}})(?:st|nd|rd|th)?\b(?:,?\s(\d{{4}})\b)?");
    MONTH_YEAR = format!(r"\b({MONTH})\b\.?,?\s(\d{{4}})\b");
    DAY_MONTH = format!(r"\b(\d{{1,2}})(?:st|nd|rd|th)?\s({MONTH})\b\.?(?:,?\s(\d{{4}})\b)?");
}
/// Words that lead to a day of a month: "on 5 May", "until 2 June".
const BEFORE_A_DAY: &[&str] = &["on", "by", "until", "till", "from", "to", "since", "before", "after", "of", "between", "and", "through", "dated", "due",
    "starting", "beginning", "ending", "is", "was", "the", "born", "died"];
fn dated_year(c: &Captures, i: usize) -> String {
    match number(c, i) { Some(year) if (1000..=2099).contains(&year) => format!(", {}", year_words(year)), Some(year) => format!(", {year}"), None => String::new() }
}
fn dates(text: &str) -> String {
    // "Mon, Wed and Fri": two short weekdays in one passage are weekdays.
    let mut seen: Vec<&str> = SHORT_DAY.find_iter(text).map(|m| weekday(m.as_str())).collect();
    seen.sort_unstable();
    seen.dedup();
    let all_days = |c: &Captures, _: &str, after: &str| Some(format!("{}{}", weekday(got(c, 1)), if !got(c, 2).is_empty() && ended(after) { "." } else { "" }));
    // "Sat", "Sun" and "Wed" are words too ("The Sun is hot. Sat down yet?"): they need a short weekday that is none, or to stand next to each other.
    let surely = seen.iter().any(|day| !matches!(*day, "Saturday" | "Sunday" | "Wednesday"));
    let t = if seen.len() > 1 && surely { each(&SHORT_DAY, text, all_days) } else {
        each(&DAY_PAIR, text, |c, _, _| Some(format!("{}{}{}", weekday(got(c, 1)), got(c, 2), weekday(got(c, 3)))))
    };
    let t = each(&SHORT_DAY_DATE, &t, |c, _, _| Some(format!("{}{}", weekday(got(c, 1)), got(c, 2))));
    let t = each(&MONTH_DOT, &t, |c, _, after| Some(format!("{}{}", month(got(c, 1)), if ended(after) { "." } else { "" })));
    let t = each(&MONTH_DAY, &t, |c, _, after| {
        let day = number(c, 2)?;
        if !(1..=31).contains(&day) || starts_with_digit(after) || after.starts_with([':', '%', '°', '/']) || goes_on(after) && c.get(3).is_none() { return None; }
        Some(format!("{} {day}{}{}", month(got(c, 1)), nth(day), dated_year(c, 3)))
    });
    // "January 5 or 6", "June 1 to 15"
    let t = each(&NEXT_DAY, &t, |c, before, after| {
        let day = number(c, 2)?;
        let dated = MONTHS.iter().any(|name| before.trim_end_matches(|c: char| c.is_ascii_digit()).trim_end().ends_with(name));
        (dated && (1..=31).contains(&day) && !goes_on(after) && !after.starts_with([':', '%', '°', '/']) && !measured(after)).then(|| format!("{}{day}{}", got(c, 1), nth(day)))
    });
    let t = each(&DAY_MONTH, &t, |c, before, _| {
        let day = number(c, 1)?;
        if !(1..=31).contains(&day) || ends_in_digit(before) || before.ends_with([':', '.', ',', '/', '-', '$', '£', '€']) { return None; }
        // "on 5 May", but not "Windows 11 May update" or "Top 10 March Madness moments".
        let led = word_before(before);
        if c.get(3).is_none() && !led.is_empty() && !BEFORE_A_DAY.contains(&led.as_str()) && weekday(&led).is_empty() { return None; }
        let the = if led == "the" { "" } else { "the " };
        Some(format!("{the}{day}{} of {}{}", nth(day), month(got(c, 2)), dated_year(c, 3).replacen(',', "", 1)))
    });
    each(&MONTH_YEAR, &t, |c, _, after| {
        let year = number(c, 2)?;
        // "Oct 2025: three years"; "2025:3" is something else.
        if !(1000..=2099).contains(&year) || after.starts_with(':') && !after.starts_with(": ") || after.starts_with(['%', '°', '/']) || goes_on(after) { return None; }
        Some(format!("{} {}", month(got(c, 1)), year_words(year)))
    })
}

// ── "in 1809", "since 2024", "753 BC" ───────────────────────────────────
rules! {
    OLD_YEAR = r"\b(\d{3,4})(\s?)(BCE?|CE|AD)\b";
    AD_YEAR = r"\b(AD)\s(\d{3,4})\b";
    YEAR = r"\b\d{4}\b";
    SEASON_OF = format!(r"(?i)\b(?:{MONTH}|summer|winter|spring|autumn|fall|class|end|start|beginning|christmas|easter)\sof\s$");
}
/// Words that are followed by a year more often than by a count.
const BEFORE_A_YEAR: &[&str] = &["in", "since", "by", "from", "until", "till", "before", "after", "during", "around", "circa", "year", "early", "late",
    "mid", "between", "born", "died", "founded", "built", "established", "published", "released", "invented", "discovered", "the", "summer", "winter", "spring", "autumn"];
/// After a year these are not things that were counted.
const NOT_COUNTED: &[&str] = &["was", "is", "has", "as", "this", "its", "his", "does", "plus", "versus", "across", "unless", "perhaps", "towards", "always", "sometimes"];
fn years(text: &str) -> String {
    let t = each(&OLD_YEAR, text, |c, before, _| {
        if ends_in_digit(before) || before.ends_with([',', '.', '$']) { return None; }
        Some(format!("{} {}", year_words(number(c, 1)?), got(c, 3)))
    });
    let t = each(&AD_YEAR, &t, |c, _, after| if goes_on(after) { None } else { Some(format!("AD {}", year_words(number(c, 2)?))) });
    let (mut out, mut done, mut last_year) = (String::new(), 0, None::<usize>);
    for found in YEAR.find_iter(&t) {
        let (before, after) = (&t[..found.start()], &t[found.end()..]);
        let year: u64 = found.as_str().parse().unwrap_or(0);
        let said = (|| {
            if !(1000..=2099).contains(&year) || year % 1000 == 0 || (2000..=2009).contains(&year) { return None; }
            if ends_in_digit(before) || before.ends_with(['$', '£', '€', '¥', '#', '/', ':', '.', ',', '\'', '-', '+', '*', '^']) { return None; }
            if after.starts_with([':', '/', '%', '°', '^']) || goes_on(after) || measure(word_after(after)).is_some() { return None; }
            if (1900..=2099).contains(&year) { return Some(year_words(year)); }
            // An older year needs a reason: "in 1809", "1809 to 1865", "(1809)".
            let to_a_year = |rest: &str| rest.strip_prefix(" to ").is_some_and(|next| next.len() >= 4 && next.chars().take(4).all(|c| c.is_ascii_digit()));
            let joined = last_year.is_some_and(|end| matches!(&t[end..found.start()], " to " | " and " | ", " | " or " | ", and " | " through " | " until "));
            let called = BEFORE_A_YEAR.contains(&word_before(before).as_str()) || SEASON_OF.is_match(before) || before.ends_with("c. ") || before.ends_with("ca. ")
                || joined || to_a_year(after) || before.ends_with('(') && after.starts_with(')')
                // "Cochrane's 1828 lighthouse", "Darwin's 1859 book": a name's, and one thing after it.
                || OF_A_NAME.is_match(before) && word_after(after).len() > 2 && !NOT_ONE_THING.contains(&word_after(after));
            // "in 1250 words", "1200 to 1500 calories": things that were counted.
            let rest = if to_a_year(after) { &after[8..] } else { after };
            let next = word_after(rest);
            let counted = next.len() > 3 && next.ends_with('s') && next.chars().all(char::is_lowercase) && !NOT_COUNTED.contains(&next);
            (called && !counted).then(|| year_words(year))
        })();
        out.push_str(&t[done..found.start()]);
        match said { Some(words) => { out.push_str(&words); last_year = Some(found.end()); } None => out.push_str(found.as_str()) }
        done = found.end();
    }
    out.push_str(&t[done..]);
    out
}

// ── "2 tbsp", "60 km/h", "350 F", 5'10" ─────────────────────────────────
rules! {
    SPOON = r"\b(tbsp|Tbsp|TBSP|tbs|Tbs|tsp|Tsp|TSP)s?\b\.?";
    LITRE = r"\b(\d+(?:\.\d+)?)\s?L\b";
    BODY_HEAT = r"\b((?:9\d|10\d|3[5-9]|4[0-2])\.\d)\s?([FC])\b";
    PER = r"(\d\s?[a-zA-Zµ]{1,12}|\b(?:dollars?|euros?|pounds?|cents?|pence|yen))\s?/\s?(hours?|hr|h|seconds?|sec|s|minutes?|min|days?|weeks?|wk|months?|mo|years?|yr|kg|lb|l|L|litres?|liters?|gallons?|gal|miles?|mi|km|person|pp|night|serving|unit|dose|each|ea|dL|dl)\b";
    DEGREE_GAP = r"(\d)\s?°\s([CF])\b";
    LETTER_DEGREE = r"\b(\d{2,3})\s?([CF])\b";
    TALL = r#"\b(\d)'\s?(\d{1,2})\b(?:"|”|'')?"#;
    INCHES = r#"\b(\d+(?:\.\d+)?)\s?["”]"#;
    ABOUT = r"\bapprox\b\.?";
    FLUID = r"(\d\s?)fl\.?\s?oz\b(\.?)";
    CUP = r"((?:\d/\d{1,2}|[½¼¾⅓⅔⅛⅜⅝⅞]|\b[1-9])\s)[cC]\b(\.?)";
    MOUNT = r"\b(Mt|Ft)\.\s([A-Z])";
    VERSUS = r"\bvs\b\.?";
    OF_A_NAME = r"\b[A-Z][A-Za-z.\-]+'s $";
    HOURS_MINUTES = r"\b(\d+)\s?h(?:rs?)?\s?(\d+)\s?m(?:ins?)?\b";
    MILLIONS = r"\b(\d+(?:\.\d+)?)M\b";
    QUANTITY = r"(?:(\d+)\s)?(\d+/\d+|\d*[½¼¾⅓⅔⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞]|\d+(?:\.\d+)?|one|a|an)\s$";
    QUANTITY_BEFORE_PART = r"\d\s?$";
}
fn units(text: &str) -> String {
    let t = each(&SPOON, text, |c, before, after| {
        // "1 tsp", "1/2 tsp" and "a tsp" are one spoon; "2 tsp" and "1 1/2 tsp" are several.
        let several = QUANTITY.captures(before).is_some_and(|q| {
            let amount = got(&q, 2);
            let part = amount.contains('/') || amount.ends_with(|c: char| !c.is_ascii_alphanumeric());
            if part { q.get(1).is_some() || amount.chars().next().is_some_and(|c| c.is_ascii_digit()) && !amount.contains('/') } else { !matches!(amount, "1" | "one" | "a" | "an") }
        });
        let spoon = if got(c, 1).to_lowercase().starts_with("tb") { "tablespoon" } else { "teaspoon" };
        let stop = got(c, 0).ends_with('.') && ended(after);
        Some(format!("{spoon}{}{}", if several { "s" } else { "" }, if stop { "." } else { "" }))
    });
    // "2h 30m" is time, not two H and thirty metres.
    let t = each(&HOURS_MINUTES, &t, |c, before, _| {
        (!ends_in_digit(before) && !before.ends_with(['.', ':'])).then(|| format!("{} {} {} {}", got(c, 1), if got(c, 1) == "1" { "hour" } else { "hours" }, got(c, 2), if got(c, 2) == "1" { "minute" } else { "minutes" }))
    });
    let t = each(&MILLIONS, &t, |c, before, after| {
        (!ends_in_digit(before) && !before.ends_with(|c: char| c.is_alphabetic() || matches!(c, '.' | ',' | '-' | '#')) && !after.starts_with(['-', '/', '\''])).then(|| format!("{} million", got(c, 1)))
    });
    let t = each(&LITRE, &t, |c, before, _| (!ends_in_digit(before) && !before.ends_with('.')).then(|| format!("{} {}", got(c, 1), if got(c, 1) == "1" { "litre" } else { "litres" })));
    let t = each(&PER, &t, |c, _, _| {
        let each_one = match got(c, 2) {
            "ea" | "each" => return Some(format!("{} each", got(c, 1))),
            "h" | "hr" => "hour", "s" | "sec" => "second", "min" => "minute", "mo" => "month", "yr" => "year", "wk" => "week", "kg" => "kilogram",
            "lb" => "pound", "l" | "L" | "liter" | "liters" | "litres" => "litre", "gal" => "gallon", "mi" => "mile", "km" => "kilometre", "pp" => "person", "dL" | "dl" => "decilitre",
            other => other.strip_suffix('s').unwrap_or(other),
        };
        Some(format!("{} per {each_one}", got(c, 1)))
    });
    let t = DEGREE_GAP.replace_all(&t, "$1°$2");
    let t = BODY_HEAT.replace_all(&t, "$1°$2");
    let t = each(&LETTER_DEGREE, &t, |c, before, after| {
        // "350 F" and "20 C", but not "the F-150", "C++" or "B12 C".
        let a_name = after.starts_with(['\'', '+', '#', '-', '/']) || after.starts_with('.') && after[1..].starts_with(char::is_alphanumeric);
        (!a_name && !ends_in_digit(before) && !before.ends_with(|c: char| c.is_alphabetic() || matches!(c, '.' | ',' | '$' | '#'))).then(|| format!("{}°{}", got(c, 1), got(c, 2)))
    });
    let t = each(&TALL, &t, |c, before, after| {
        (!before.ends_with(|c: char| c.is_alphanumeric()) && !starts_with_digit(after)).then(|| format!("{} foot {}", got(c, 1), got(c, 2)))
    });
    let t = each(&INCHES, &t, |c, before, _| {
        // Inside a quotation the mark closes it: He said "I have 5".
        let open = before.matches('"').count() % 2 == 1 || before.matches('“').count() > before.matches('”').count();
        // "a 65" screen" and "a 3/8" wrench" say what kind: one inch, as in "a 65 inch screen".
        let kind = before.ends_with('/') || ["a", "an", "the", "this", "that", "my", "your", "our", "new", "old"].contains(&word_before(before).as_str());
        (!open && !ends_in_digit(before) && !before.ends_with('.')).then(|| format!("{} {}", got(c, 1), if got(c, 1) == "1" || kind { "inch" } else { "inches" }))
    });
    let t = each(&FLUID, &t, |c, _, after| Some(format!("{}fluid {}{}", got(c, 1), if got(c, 1).trim() == "1" { "ounce" } else { "ounces" }, if got(c, 2) == "." && ended(after) { "." } else { "" })));
    // "3/4 c. milk" and "2 c flour" in a recipe; "350 C" is a temperature and was read above.
    let t = each(&CUP, &t, |c, before, after| {
        let part = !got(c, 1).starts_with(|ch: char| ch.is_ascii_digit()) || got(c, 1).contains('/');
        let one = got(c, 1).trim() == "1" || part && !QUANTITY_BEFORE_PART.is_match(before);
        let recipe = after.starts_with(' ') && after[1..].starts_with(char::is_lowercase) && !after.starts_with(" or ") && !after.starts_with(" and ");
        (recipe && (part || !ends_in_digit(before) && !before.ends_with(['.', ',', '/', ':', '$']))).then(|| format!("{}{}", got(c, 1), if one { "cup" } else { "cups" }))
    });
    let t = each(&MOUNT, &t, |c, _, _| Some(format!("{} {}", if got(c, 1) == "Mt" { "Mount" } else { "Fort" }, got(c, 2))));
    // "cats vs. dogs" was "cats V's dogs" on the test PC.
    let t = each(&VERSUS, &t, |c, before, after| (before.ends_with(' ') && after.starts_with(' ')).then(|| "versus".to_string()).filter(|_| got(c, 0).len() < 4));
    each(&ABOUT, &t, |c, _, after| Some(format!("approximately{}", if got(c, 0).ends_with('.') && ended(after) { "." } else { "" })))
}

// ── "3/4 cup", "1 1/2 cups", "½", "120/80" ──────────────────────────────
rules! {
    PRESSURE = r"\b(\d{2,3})/(\d{2,3})\b";
    MARK = r"\b(\d{1,3}(?:\.\d)?)/(5|10|100)\b";
    MIXED_SIGN = r"(\d+)\s?([½¼¾⅓⅔⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])(?:(\s)([a-zA-Z]+)\b)?";
    PART_SIGN = r"([½¼¾⅓⅔⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])(?:(\s)([a-zA-Z]+)\b)?";
    PART = r"\b(?:(\d{1,2})\s)?(\d{1,3})/(\d{1,3})\b(?:(\s)([a-zA-Z]+)\b)?";
    QUANTITY_BEFORE = r"(?:^|[^\d.,/:])\d{1,2}\s$";
    REST_PART = r"\b(\d{1,3})/(\d{1,3})\b";
    SUM_WORDS = r"(?i)fraction|numerator|denominator|bottom number|\d/\d+ (?:is|plus|minus|times|equals) (?:\d|(?:an? |one |two |three |four |five |six |seven )?(?:half|halves|third|quarter|fifth|sixth|eighth))|(?:halves?|thirds?|quarters?|fifths?|sixths?|eighths?) (?:is|plus|minus|times|equals) \d+/\d";
}
/// What a part is said of in one piece: "half a cup", "a quarter of an inch".
const WHOLE_THINGS: &[&str] = &["cup", "teaspoon", "tablespoon", "pound", "ounce", "inch", "mile", "hour", "gallon", "quart", "pint", "liter", "litre",
    "stick", "kilo", "kilogram", "gram", "meter", "metre", "kilometre", "kilometer", "foot", "yard", "acre", "minute", "second", "dozen", "bottle", "glass",
    "can", "bag", "block", "bunch", "clove", "head", "slice", "turn", "tank", "day", "week", "month", "year", "century", "onion", "lemon", "lime", "avocado",
    "apple", "banana", "pinch", "pack", "packet", "package", "jar", "tin", "loaf", "bar", "bulb", "sheet", "batch", "tablet", "pill", "dose", "scoop",
    "serving", "portion", "shot"];
fn sign_parts(sign: &str) -> Option<(u64, u64)> {
    Some(match sign { "½" => (1, 2), "¼" => (1, 4), "¾" => (3, 4), "⅓" => (1, 3), "⅔" => (2, 3), "⅕" => (1, 5), "⅖" => (2, 5), "⅗" => (3, 5), "⅘" => (4, 5),
        "⅙" => (1, 6), "⅚" => (5, 6), "⅛" => (1, 8), "⅜" => (3, 8), "⅝" => (5, 8), "⅞" => (7, 8), _ => return None })
}
fn part_name(under: u64, several: bool) -> Option<String> {
    let name = match under { 2 => return Some(if several { "halves" } else { "half" }.into()), 3 => "third", 4 => "quarter", 5 => "fifth", 6 => "sixth", 8 => "eighth",
        16 => "sixteenth", 32 => "thirty second", 64 => "sixty fourth", _ => return None };
    Some(format!("{name}{}", if several { "s" } else { "" }))
}
/// `whole` is "2" of "2 3/4"; `next` is the word after, which may be the thing measured.
fn part_words(whole: &str, over: u64, under: u64, gap: &str, next: &str, after: &str) -> Option<String> {
    let (one, name) = (over == 1, part_name(under, over > 1)?);
    let a = if under == 8 { "an" } else { "a" };
    // "lb" and "oz" stand right after a number; after words they are written out.
    let thing = match measure(next).filter(|full| !full.contains(' ')) {
        Some("feet") if whole.is_empty() => "foot".to_string(),
        Some(full) if whole.is_empty() => full.strip_suffix('s').unwrap_or(full).to_string(),
        Some(full) => full.to_string(),
        None => next.to_string(),
    };
    let tail = format!("{gap}{thing}");
    if !whole.is_empty() {
        return Some(if one { format!("{whole} and {a} {name}{tail}") } else { format!("{whole} and {} {name}{tail}", number_words(over)) });
    }
    let an = if thing.starts_with(['a', 'e', 'i', 'o']) || thing == "hour" { "an" } else { "a" };
    Some(if WHOLE_THINGS.contains(&thing.as_str()) {
        match (one, under) { (true, 2) => format!("half {an}{tail}"), (true, _) => format!("{a} {name} of {an}{tail}"), _ => format!("{} {name} of {an}{tail}", number_words(over)) }
    } else if next == "of" {
        match (one, under) { (true, 2) => format!("half{tail}"), (true, _) => format!("{a} {name}{tail}"), _ => format!("{} {name}{tail}", number_words(over)) }
    } else if next.is_empty() && after.starts_with('-') {
        // "a 3/4-inch board"
        if one { name } else { format!("{} {}", number_words(over), name.trim_end_matches('s')) }
    } else {
        format!("{} {name}{tail}", number_words(over))
    })
}
fn fractions(text: &str) -> String {
    let t = each(&PRESSURE, text, |c, before, after| {
        let (over, under) = (number(c, 1)?, number(c, 2)?);
        (over >= 90 && (40..=130).contains(&under) && over > under && !ends_in_digit(before) && !before.ends_with(['/', '.']) && !after.starts_with('/') && !starts_with_digit(after))
            .then(|| format!("{over} over {under}"))
    });
    // "4.5/5 stars", "10/10": a mark out of five, ten or a hundred.
    let t = each(&MARK, &t, |c, before, after| {
        let (mark, most) = (got(c, 1).parse::<f64>().ok()?, got(c, 2).parse::<f64>().ok()?);
        let whole_part = !got(c, 1).contains('.') && mark < most && QUANTITY_BEFORE.is_match(before);
        (mark <= most && !whole_part && !ends_in_digit(before) && !before.ends_with(['/', '.', ',', ':', '-', '$', '£', '€']) && !after.starts_with('/') && !starts_with_digit(after) && !goes_on(after))
            .then(|| format!("{} out of {}", got(c, 1), got(c, 2)))
    });
    let t = each(&MIXED_SIGN, &t, |c, before, after| {
        if before.ends_with(['.', ',', '/']) { return None; }
        let (over, under) = sign_parts(got(c, 2))?;
        part_words(got(c, 1), over, under, got(c, 3), got(c, 4), after)
    });
    let t = each(&PART_SIGN, &t, |c, _, after| {
        let (over, under) = sign_parts(got(c, 1))?;
        part_words("", over, under, got(c, 2), got(c, 3), after)
    });
    let t = each(&PART, &t, |c, before, after| {
        let (over, under) = (number(c, 2)?, number(c, 3)?);
        if over == 0 || over >= under || ends_in_digit(before) || before.ends_with(['/', '.', ',', ':', '-', '$', '£', '€']) { return None; }
        if c.get(4).is_none() && (after.starts_with('/') || starts_with_digit(after) || goes_on(after)) { return None; }
        let whole = got(c, 1);
        part_words(whole, over, under, got(c, 4), got(c, 5), after)
    });
    // In a sum, what is left is a part too: "18/24 is three quarters". "24/7" and "9/11" never are.
    if !(t.contains('=') || t.contains(" + ") || SUM_WORDS.is_match(&t)) { return t; }
    each(&REST_PART, &t, |c, before, after| {
        let (over, under) = (number(c, 1)?, number(c, 2)?);
        if over == 0 || under < 2 || matches!((over, under), (24, 7) | (9, 11)) || ends_in_digit(before) || before.ends_with(['/', '.', ',', ':', '-', '$', '£', '€']) { return None; }
        (!after.starts_with('/') && !starts_with_digit(after) && !goes_on(after)).then(|| format!("{over} over {under}"))
    })
}

// ── "-5", "2 + 2 = 4", "3 × 5", "x^2", "5 @ $2" ────────────────────────
rules! {
    MINUS = r"(^|[\s(=:,\[])[-–](\.?\d)";
    PLUS = r"\s*\+\s*";
    SIZE = r"\b(\d{3,4})\s?[xX×]\s?(\d{3,4})\b";
    TIMES = r"(\d)\s?[×✕✖*]\s?(\d)";
    BY = r"(\d)\s?[xX]\s?(\d)";
    FOLD = r"\b(\d+(?:\.\d+)?)[xX]\b";
    LONE_TIMES = r"\s?[×✕✖]\s?";
    OVER = r"(\d)\s/\s(\d)";
    POWER = r"\^\(?(-)?(\d+)\)?";
    NEAR = r"(^|[\s(])~\s?(\d)";
    AT_MOST = r"\s?(?:≤|<=)\s?";
    AT_LEAST = r"\s?(?:≥|>=)\s?";
    LESS = r"(\d)\s?<\s?(\d)";
    MORE = r"(\d)\s?>\s?(\d)";
    UNDER = r"(^|[\s(])<\s?(\d)";
    ABOVE = r"(^|[\s(])>\s?(\d)";
    ARROW_SPAN = r"(\d)\s?(?:→|->)\s?(\d)";
    THEN = r"\s(?:→|->|➜|➔|›|»|⇒|=>|>)\s";
    EQUALS = r"([\w)%°])\s*=\s*([\w($£€.])";
    AT = r"(\w)@(\w)";
    AT_ALONE = r"(^|\s)@\s?";
    HASH = r"#(\d)";
    NUMBER_SHORT = r"\bNo(s?)\.\s?(\d)";
    WITHOUT = r"\bw/o\b";
    WITH = r"\bw/\s?";
    MEASURED = r#"^\d*(?:\.\d+)?\s?(?:cm|mm|m|in|inch|inches|ft|feet|foot|px|pixels|metres|meters|km|yards?|yd)\b"#;
}
fn sums(text: &str) -> String {
    let a_sum = |after: &str| after.chars().take(16).any(|c| c == '=');
    let t = MINUS.replace_all(text, "${1}minus $2");
    let t = PLUS.replace_all(&t, " plus ");
    // A screen of 1920x1080 is "nineteen twenty by ten eighty".
    let t = each(&SIZE, &t, |c, before, after| {
        if a_sum(after) || ends_in_digit(before) || before.ends_with(['.', ',', '$']) || goes_on(after) { return None; }
        Some(format!("{} by {}", year_words(number(c, 1)?), year_words(number(c, 2)?)))
    });
    let t = each(&TIMES, &t, |c, _, after| Some(format!("{} {} {}", got(c, 1), if MEASURED.is_match(after) && !a_sum(after) { "by" } else { "times" }, got(c, 2))));
    // "1920x1080" and "3 x 5 = 15", but not the 0x1F of a programmer.
    let t = each(&BY, &t, |c, before, after| {
        (got(c, 1) != "0" || ends_in_digit(before)).then(|| format!("{} {} {}", got(c, 1), if a_sum(after) { "times" } else { "by" }, got(c, 2)))
    });
    // "5 m × 4 m": the sign between two measures.
    let t = each(&LONE_TIMES, &t, |_, _, after| Some((if MEASURED.is_match(after) && !a_sum(after) { " by " } else { " times " }).to_string()));
    let t = FOLD.replace_all(&t, "$1 times");
    let t = t.replace('÷', " divided by ");
    let t = OVER.replace_all(&t, "$1 divided by $2");
    let t = each(&POWER, &t, |c, _, _| Some(match (got(c, 1), got(c, 2)) {
        ("", "2") => " squared".to_string(), ("", "3") => " cubed".to_string(),
        (sign, power) => format!(" to the power of {}{power}", if sign.is_empty() { "" } else { "minus " }),
    }));
    // The one formula everybody quotes; "mc" alone is the start of a Scottish name.
    let t = t.replace("mc²", "m c squared").replace("mc squared", "m c squared");
    let t = t.replace('²', " squared").replace('³', " cubed").replace('√', " the square root of ").replace('π', " pi ").replace('∞', " infinity ")
        .replace('≈', " approximately ").replace('≠', " does not equal ").replace('±', " plus or minus ");
    let t = NEAR.replace_all(&t, "${1}about $2");
    let t = AT_MOST.replace_all(&t, " less than or equal to ");
    let t = AT_LEAST.replace_all(&t, " greater than or equal to ");
    let t = LESS.replace_all(&t, "$1 is less than $2");
    let t = MORE.replace_all(&t, "$1 is greater than $2");
    let t = UNDER.replace_all(&t, "${1}less than $2");
    let t = ABOVE.replace_all(&t, "${1}more than $2");
    let t = ARROW_SPAN.replace_all(&t, "$1 to $2");
    // "Settings > Display > Night light": one step, then the next.
    let t = THEN.replace_all(&t, ", then ");
    let t = EQUALS.replace_all(&t, "$1 equals $2");
    let t = AT.replace_all(&t, "$1 at $2");
    let t = AT_ALONE.replace_all(&t, "${1}at ");
    let t = HASH.replace_all(&t, "number $1");
    let t = each(&NUMBER_SHORT, &t, |c, _, _| Some(format!("number{} {}", got(c, 1), got(c, 2))));
    let t = WITHOUT.replace_all(&t, "without");
    WITH.replace_all(&t, "with ").into_owned()
}

// ── "World War II", "Henry VIII", "Super Bowl LVIII" ────────────────────
rules! {
    ROMAN = r"\b([A-Z][a-z]+)\s([IVXL]{1,7})\b";
    ROMAN_FORM = r"^(L?X{0,3})(IX|IV|V?I{0,3})$";
    WORLD_WAR = r"\bWW ?(II|I|2|1)\b";
}
/// After these, a Roman number counts: "World War two", "Chapter four".
const NUMBERED: &[&str] = &["War", "Wars", "Chapter", "Part", "Volume", "Vol", "Book", "Act", "Scene", "Phase", "Type", "Class", "Section", "Appendix", "Article",
    "Title", "Level", "Stage", "Grade", "Tier", "Episode", "Season", "Round", "Bowl", "Category", "Schedule", "Group", "Division",
    "Figure", "Table", "Unit", "Module", "Amendment", "Canto", "Psalm", "Symphony", "Sonata", "Concerto", "Apollo", "Saturn",
    "Rocky", "Rambo", "Fantasy", "Civilization", "Diablo", "Quest", "Creed", "Auto", "Scrolls", "Warfare"];
/// "Part I" is a number; after any other word "I" is the speaker.
const NUMBERED_ONE: &[&str] = &["War", "Chapter", "Part", "Volume", "Act", "Phase", "Type", "Class", "Section", "Appendix", "Article", "Title", "Level",
    "Stage", "Grade", "Tier", "Episode", "Season", "Category", "Schedule", "Symphony"];
/// After these, it is the place in a line of rulers: "Henry the eighth".
const RULERS: &[&str] = &["Henry", "Elizabeth", "Charles", "George", "Edward", "William", "James", "Louis", "Richard", "John", "Paul", "Pius", "Benedict",
    "Francis", "Napoleon", "Nicholas", "Alexander", "Peter", "Catherine", "Philip", "Frederick", "Mary", "Leo", "Gregory", "Innocent", "Clement", "Urban",
    "Ivan", "Wilhelm", "Friedrich", "Ludwig", "Carlos", "Felipe", "Juan", "Alfonso", "Ferdinand", "Leopold", "Albert", "Harald", "Olav", "Haakon", "Gustav",
    "Christian", "Margrethe", "Mehmed", "Suleiman", "Selim", "Ptolemy", "Cleopatra", "Thutmose", "Amenhotep", "Ramesses", "Ramses", "Darius", "Xerxes",
    "Constantine", "Theodosius", "Otto", "Rudolf", "Franz", "Stephen", "Harold", "Robert", "David", "Michael", "Basil", "Justinian", "Abdullah", "Hussein",
    "Hassan", "Rainier", "Umberto", "Victor", "Emmanuel", "Baudouin", "Willem", "Isabella", "Anne", "Edmund", "Sixtus", "Julius", "Adrian", "Boniface",
    "Celestine", "Martin", "Eugene"];
/// A sentence may begin with these before "IV" or "XI" that is no number.
const PLAIN_WORDS: &[&str] = &["The", "A", "An", "In", "On", "At", "Of", "And", "Or", "But", "If", "To", "For", "With", "By", "From", "As", "Is", "Are", "Was",
    "Were", "Be", "It", "This", "That", "These", "Those", "My", "Your", "His", "Her", "Our", "Their", "Its", "Not", "No", "So", "Then", "Than", "When",
    "Where", "While", "What", "Which", "Who", "How", "Why", "Use", "See", "Get", "Take", "Give", "Via", "Size"];
/// Also short forms and marks: an IV drip, size XL, XX, Malcolm X.
const NOT_ALWAYS_NUMBERS: &[&str] = &["I", "V", "X", "L", "IV", "VI", "XL", "XX", "XXX", "LI", "LV", "LX"];
fn roman_value(written: &str) -> Option<u64> {
    let form = ROMAN_FORM.captures(written)?;
    let tens = got(&form, 1).chars().map(|c| if c == 'L' { 50 } else { 10 }).sum::<u64>();
    let ones = match got(&form, 2) { "IX" => 9, "IV" => 4, other => other.chars().map(|c| if c == 'V' { 5 } else { 1 }).sum() };
    (tens + ones > 0).then_some(tens + ones)
}
fn roman(text: &str) -> String {
    let text = &each(&WORLD_WAR, text, |c, _, _| Some(format!("World War {}", if matches!(got(c, 1), "II" | "2") { "two" } else { "one" })));
    // In a passage that is all capitals, capitals mean nothing.
    if !text.chars().any(char::is_lowercase) { return text.to_string(); }
    each(&ROMAN, text, |c, _, after| {
        let (word, written) = (got(c, 1), got(c, 2));
        let value = roman_value(written)?;
        let (numbered, ruler) = (NUMBERED.contains(&word), RULERS.contains(&word));
        if written.contains('L') && word != "Bowl" { return None; }
        let sure = if written == "I" {
            // "Charles I of England", but "Thanks John I will".
            NUMBERED_ONE.contains(&word) || ruler && (after.is_empty() || after.starts_with([',', '.', ';', ':', ')', '\'']) || after.starts_with(" of ") || after.starts_with(" and "))
        } else {
            numbered || ruler || !NOT_ALWAYS_NUMBERS.contains(&written) && !PLAIN_WORDS.contains(&word)
        };
        if !sure { return None; }
        let words = number_words(value);
        Some(if ruler { format!("{word} the {}", ordinal(&words)) } else { format!("{word} {words}") })
    })
}

// ── "007", ".5" ─────────────────────────────────────────────────────────
rules! {
    LEADING_ZERO = r"\b0\d+\b";
    BARE_POINT = r"(^|\s)\.(\d)";
}
fn last(text: &str) -> String {
    let t = each(&LEADING_ZERO, text, |c, before, after| {
        (!ends_in_digit(before) && !before.ends_with(['.', ',', ':', '/', '-', '$', '£', '€']) && !goes_on(after) && !after.starts_with([':', '/', '-'])).then(|| singly(got(c, 0)))
    });
    BARE_POINT.replace_all(&t, "${1}0.$2").into_owned()
}

rules! {
    SPACES = r" {2,}";
    SPACE_BEFORE_A_STOP = r" +([.,;:!?)])";
}
/// The passage with its figures and signs as a person would say them.
pub fn plain(text: &str) -> String {
    let said = [crate::speech_short::short_forms, codes, spans, money, clock, dates, years, units, fractions, sums, roman, last].iter().fold(marks(text), |t, pass| pass(&t));
    if said == text { return said; }
    let said = SPACES.replace_all(said.trim(), " ");
    SPACE_BEFORE_A_STOP.replace_all(&said, "$1").into_owned()
}

#[cfg(test)]
mod tests {
    use super::plain;
    fn check(pairs: &[(&str, &str)]) { for (written, said) in pairs { assert_eq!(plain(written), *said, "{written}"); } }

    // ── HELP-LINES-ALOUD-1 ───────────────────────────────────────
    #[test]
    fn a_number_to_dial_or_type_is_said_digit_by_digit() {
        check(&[("talk to people who listen, free of charge: 988 (call or text).", "talk to people who listen, free of charge: nine eight eight (call or text)."),
            ("Call 9-1-1.", "Call nine one one."), ("911 dispatchers stay on the line", "nine one one dispatchers stay on the line"),
            ("call 999 or 112", "call nine nine nine or one one two"), ("call or look at 511", "call or look at five one one"),
            ("Samaritans, 116 123", "Samaritans, one one six, one two three"), ("call 0800 1110111", "call zero eight zero zero, one one one zero one one one"),
            ("My phone number is 07700 900123.", "My phone number is zero seven seven zero zero, nine zero zero one two three."),
            ("text HOME to 741741", "text HOME to seven four one seven four one"), ("Text SHOUT to 85258", "Text SHOUT to eight five two five eight"),
            ("Forward the text to 7726, then delete it.", "Forward the text to seven seven two six, then delete it."),
            ("Call 13 11 14 any time", "Call one three, one one, one four any time"), ("1800 341 900", "one eight zero zero, three four one, nine zero zero"),
            ("1-800-799-7233 (or text START to 88788)", "one, eight zero zero, seven nine nine, seven two three three (or text START to eight eight seven eight eight)"),
            ("call 3919", "call three nine one nine"), ("0808 2000 247", "zero eight zero eight, two zero zero zero, two four seven"), ("call 555-0123", "call five five five, zero one two three"),
            ("The number is 555-0134, extension 12.", "The number is five five five, zero one three four, extension 12."), ("My cell: 867-5309.", "My cell: eight six seven, five three zero nine."),
            ("It's 867-5309", "It's eight six seven, five three zero nine"),
            ("ZIP 60601", "ZIP six zero six zero one"), ("PIN 1234", "PIN one two three four"), ("Order #48213.", "Order four eight two one three."),
            ("Parcel 4827193650 is on its way", "Parcel four eight two seven one nine three six five zero is on its way")]);
        // Amounts and plain numbers stay what they were.
        for same in ["988 people came", "It was 988,000", "call back in 15 minutes", "call 2 friends", "the phone has 128 GB", "text me 100 times",
            "about 300 guests", "311 guests", "Call a doctor at 103 °F", "call at 101 °F (38.3 °C) or more", "Call the doctor today for a fever of 102 °F",
            "100 to 125 is called prediabetes, 126 or more needs a proper test", "it stays at 300 or more", "45 + 67 is 112.", "200 + 111 is 311.",
            "8,336,817 people", "room 12", "order 5000 units"] {
            assert_eq!(plain(same).replace(" plus ", " + ").replace("°F", " °F").replace("°C", " °C").replace("  ", " "), same, "{same}");
        }
        assert_eq!(plain("call 911 if it stays at 300 or more"), "call nine one one if it stays at 300 or more");
        assert_eq!(plain("a Porsche for $911"), "a Porsche for 911 dollars");
        assert_eq!(plain("In 811 AD"), "In eight eleven AD");
    }
    #[test]
    fn slips_of_the_first_reading() {
        check(&[("The Sun is hot. I Sat down.", "The Sun is hot. I Sat down."), ("Sat and Sun we rest", "Saturday and Sunday we rest"), ("Mon, Wed, Fri", "Monday, Wednesday, Friday"),
            ("Dilute 1:10 with water.", "Dilute 1 to 10 with water."), ("a ratio of 1:30", "a ratio of 1 to 30"), ("at 1:10 we leave", "at one ten we leave"),
            ("The rent is due 5/12.", "The rent is due May 12th."), ("Mon 5/12 at 3", "Monday May 12th at 3"), ("on 1/15", "on January 15th"), ("by 3/31", "by March 31st"), ("cut it by 1/2", "cut it by one half"),
            ("pre-2020 cars", "pre twenty twenty cars"), ("mid-1990s", "mid-1990s"),
            ("95 mg/dL", "95 mg per decilitre"), ("a fever of 101.5 F", "a fever of 101.5°F"), ("98.6F", "98.6°F"),
            ("12/25/2026", "December 25th, twenty twenty six"), ("on 1/2/27", "on January 2nd, twenty twenty seven"), ("January 5 or 6", "January 5th or 6th"),
            ("a 65\" TV", "a 65 inch TV"), ("a 3/8\" wrench", "a three eighths of an inch wrench"), ("It is 65\" wide", "It is 65 inches wide"),
            ("3/4 c. milk", "three quarters of a cup milk"), ("2 c flour", "2 cups flour"), ("350 C for an hour", "350°C for an hour"), ("8 fl oz", "8 fluid ounces"),
            ("Mt. Everest and Ft. Worth", "Mount Everest and Fort Worth"), ("cats vs. dogs", "cats versus dogs"), ("Ali vs Frazier", "Ali versus Frazier"),
            ("Cochrane's 1828 lighthouse", "Cochrane's eighteen twenty eight lighthouse"), ("the team's 1500 fans", "the team's 1500 fans"), ("Walmart's 1500 new stores", "Walmart's 1500 new stores"),
            ("Darwin's 1859 book", "Darwin's eighteen fifty nine book"), ("the town's 1850 people", "the town's 1850 people"), ("Ohio's 1850 people", "Ohio's 1850 people"), ("WWII and WWI", "World War two and World War one"),
            ("Area = 5 m × 4 m = 20 m²", "Area equals 5 m times 4 m equals 20 m squared"), ("18/24 is 3/4.", "18 over 24 is three quarters."),
            ("open 24/7, so 1 + 1 = 2", "open 24/7, so 1 plus 1 equals 2")]);
    }

    #[test]
    fn a_price_is_said_in_dollars_and_cents() {
        check(&[("The tip on $47.80 is $7.17.", "The tip on 47 dollars and 80 cents is 7 dollars and 17 cents."),
            ("$5", "5 dollars"), ("$1", "1 dollar"), ("$1.00", "1 dollar"), ("$0.99", "99 cents"), ("$0.01", "1 cent"), ("$7.05", "7 dollars and 5 cents"),
            ("$1,200", "1,200 dollars"), ("$10.5", "10 dollars and 50 cents"), ("$54, then", "54 dollars, then"),
            ("about $3.5 million", "about 3.5 million dollars"), ("$5k", "5 thousand dollars"), ("$2M", "2 million dollars"), ("$1 billion", "1 billion dollars"),
            ("€20 or £15.50", "20 euros or 15 pounds and 50 pence"), ("¥500", "500 yen"), ("20 €", "20 euros"), ("50¢", "50 cents"),
            ("$10–15", "10 to 15 dollars"), ("$10-$15", "10 to 15 dollars"), ("-$5", "minus 5 dollars"),
            ("$15/hour", "15 dollars per hour"), ("$3 each", "3 dollars each"), ("$9.99/mo", "9 dollars and 99 cents per month")]);
    }
    #[test]
    fn a_year_is_said_as_a_year() {
        check(&[("born in 1809 and died in 1865", "born in eighteen oh nine and died in eighteen sixty five"),
            ("in 1990, and again in 2024", "in nineteen ninety, and again in twenty twenty four"),
            ("in 1900", "in nineteen hundred"), ("in 2010", "in twenty ten"), ("since 1066", "since ten sixty six"),
            ("(1809–1865)", "(eighteen oh nine to eighteen sixty five)"), ("1939-45", "nineteen thirty nine to 45"),
            ("the 2024 election", "the twenty twenty four election"), ("2024 was a leap year", "twenty twenty four was a leap year"),
            ("the summer of 1969", "the summer of nineteen sixty nine"), ("in 753 BC", "in seven fifty three BC"), ("500 BC", "five hundred BC"), ("AD 476", "AD four seventy six"),
            ("1950 calories", "nineteen fifty calories")]);
        // Counts, amounts and the years that are already said well stay figures.
        check(&[("in 2000", "in 2000"), ("in 2005", "in 2005"), ("1,984 people", "1,984 people"), ("1024 bytes", "1024 bytes"), ("in 1250 words", "in 1250 words"),
            ("1200 to 1500 calories", "1200 to 1500 calories"), ("2000 km", "2000 km"), ("1950 km", "1950 km"), ("the 1990s", "the 1990s"),
            ("1500 people", "1500 people"), ("3.1415", "3.1415"), ("44 BC", "44 BC")]);
    }
    #[test]
    fn a_time_is_said_as_a_time() {
        check(&[("at 3:05 PM", "at three oh five PM"), ("at 7:00 AM", "at seven AM"), ("between 7:30 PM and 8:00 PM", "between seven thirty PM and eight PM"),
            ("at 7:00", "at seven o'clock"), ("at 12:30", "at twelve thirty"), ("at 15:45", "at fifteen forty five"), ("until 22:00", "until twenty two hundred"),
            ("at 00:30", "at twelve thirty AM"), ("at 00:00", "at midnight"), ("at 3:00 p.m. Then", "at three PM. Then"), ("at 3:00 p.m. on Monday", "at three PM on Monday"),
            ("9am to 5pm", "9 AM to 5 PM"), ("at 9 am", "at 9 AM"), ("9am-5pm", "9 AM to 5 PM"), ("9:00-17:00", "nine o'clock to seventeen hundred"),
            ("9 AM–5 PM", "9 AM to 5 PM"), ("in 1:30:15", "in one thirty and 15 seconds"),
            ("a ratio of 3:1", "a ratio of 3 to 1"), ("a 16:9 screen", "a 16 to 9 screen")]);
        check(&[("I am 9", "I am 9"), ("15 am", "15 am")]);
    }
    #[test]
    fn a_date_is_said_as_a_date() {
        check(&[("On Dec 23, 2026", "On December 23rd, twenty twenty six"), ("on December 23.", "on December 23rd."), ("November 29, 1808", "November 29th, eighteen oh eight"),
            ("July 4th, 1776", "July 4th, seventeen seventy six"), ("in March 2024", "in March twenty twenty four"), ("on 5 May 2024", "on the 5th of May twenty twenty four"), ("born 12 February 1809", "born the 12th of February eighteen oh nine"),
            ("the 2nd Jan", "the 2nd of January"), ("2026-12-23", "December 23rd, twenty twenty six"), ("due Dec. 1", "due December 1st"),
            ("Mon–Fri", "Monday to Friday"), ("Monday-Friday", "Monday to Friday"), ("Mon, Wed and Fri", "Monday, Wednesday and Friday"),
            ("Tue, Dec 23", "Tuesday, December 23rd"), ("Fri., Dec. 25 and Sat 9am", "Friday, December 25th and Saturday 9 AM"), ("March–May", "March to May"), ("in Sept.", "in September.")]);
        check(&[("May I have 5", "May I have 5"), ("March 5,000 steps", "March 5,000 steps"), ("the Sun is hot", "the Sun is hot"), ("Mark 5", "Mark 5")]);
    }
    #[test]
    fn a_part_is_said_as_a_part() {
        check(&[("Add 3/4 cup of sugar", "Add three quarters of a cup of sugar"), ("1 1/2 cups of flour", "1 and a half cups of flour"),
            ("½ teaspoon of salt", "half a teaspoon of salt"), ("1½ cups of milk", "1 and a half cups of milk"), ("2 ¾ cups", "2 and three quarters cups"),
            ("1/2 tsp salt", "half a teaspoon salt"), ("1 1/2 tsp salt", "1 and a half teaspoons salt"), ("2 tbsp butter", "2 tablespoons butter"),
            ("1 tbsp oil", "1 tablespoon oil"), ("1/4 inch", "a quarter of an inch"), ("1/8 inch", "an eighth of an inch"), ("1/3 cup", "a third of a cup"),
            ("2/3 cup", "two thirds of a cup"), ("1/2 of the onions", "half of the onions"), ("3/4 of them", "three quarters of them"),
            ("a 3/4-inch board", "a three quarter-inch board"), ("is 1/2.", "is one half."), ("1/2 lb beef", "half a pound beef"), ("1 1/2 lb beef", "1 and a half pounds beef"),
            ("7/10", "7 out of 10"), ("4/5 stars", "4 out of 5 stars"), ("4.5/5", "4.5 out of 5"), ("10/10", "10 out of 10"), ("2 4/5 miles", "2 and four fifths miles"),
            ("120/80 is normal", "120 over 80 is normal")]);
        check(&[("24/7", "24/7"), ("9/11", "9/11"), ("50/50", "50/50"), ("and/or", "and/or"),
            ("12/25/2024", "December 25th, twenty twenty four"), ("1/2/2024", "January 2nd, twenty twenty four")]);
    }
    #[test]
    fn a_span_is_said_with_to_and_a_sum_with_its_signs() {
        check(&[("Boil for 2-3 minutes", "Boil for 2 to 3 minutes"), ("rest for 10–15 seconds", "rest for 10 to 15 seconds"), ("5-10%", "5 to 10%"),
            ("0.5-1 cm", "0.5 to 1 cm"), ("won 27–24", "won 27 to 24"), ("pages 100-120", "pages 100 to 120"),
            ("about -63°F (-52°C)", "about minus 63°F (minus 52°C)"), ("2 + 2 = 4", "2 plus 2 equals 4"), ("3 × 5 = 15", "3 times 5 equals 15"),
            ("3 x 5 = 15", "3 times 5 equals 15"), ("1920x1080", "nineteen twenty by ten eighty"), ("1280 × 720", "twelve eighty by seven twenty"), ("300 x 250 = 75,000", "300 times 250 equals 75,000"), ("a 4x4", "a 4 by 4"), ("2x faster", "2 times faster"), ("10 ÷ 2", "10 divided by 2"),
            ("5 - 3 = 2", "5 minus 3 equals 2"), ("x^2", "x squared"), ("10^6", "10 to the power of 6"), ("5 m²", "5 m squared"), ("~5 minutes", "about 5 minutes"),
            ("C++ and A+", "C plus plus and A plus"), ("E = mc²", "E equals m c squared"), ("E = mc^2", "E equals m c squared"), ("name@home", "name at home"), ("5 @ $2", "5 at 2 dollars"), ("#1", "number 1"), ("No. 5", "number 5"),
            ("<5 minutes", "less than 5 minutes"), ("Settings > Display > Night light", "Settings, then Display, then Night light"),
            ("60 km/h", "60 km per hour"), ("3 times/week", "3 times per week"), ("350 F", "350°F"), ("20 C", "20°C"), ("She is 5'10\" tall", "She is 5 foot 10 tall"),
            ("a 15\" screen", "a 15 inch screen"), ("2 L of water", "2 litres of water"), ("approx. 5", "approximately 5"), ("w/ cheese", "with cheese"), ("5%-10%", "5% to 10%"), ("60°–70°F", "60° to 70°F"), ("1st–3rd", "1st to 3rd"),
            ("2h 30m", "2 hours 30 minutes"), ("1 hr 5 min", "1 hour 5 minutes"), ("5M users", "5 million users"), ("H₂O and 10⁶", "H2O and 10 to the power of 6"), ("10¹²", "10 to the power of 12"), ("10⁻³", "10 to the power of minus 3"), ("xⁿ⁺¹ and x³", "x to the power of n plus 1 and x cubed"), ("10²³", "10 to the power of 23"), ("A = π r²", "A equals pi r squared")]);
        check(&[("a 3-2 win", "a 3-2 win"), ("COVID-19", "COVID-19"), ("a 10-year-old", "a 10-year-old"), ("3-4-5", "3-4-5"), ("He said \"I have 5\"", "He said \"I have 5\""),
            ("well-known", "well-known"), ("1 C flour", "1 cup flour"), ("the F-150", "the F-150"), ("- 5 eggs", "- 5 eggs")]);
    }
    #[test]
    fn numbers_that_are_names_are_said_digit_by_digit() {
        check(&[("call 911", "call nine one one"), ("Dial 112.", "Dial one one two."), ("A 401(k) is a plan", "A four oh one k is a plan"),
            ("(012) 345-6789", "zero one two, three four five, six seven eight nine"), ("1-012-345-6789", "one, zero one two, three four five, six seven eight nine"),
            ("agent 007", "agent zero zero seven"), ("add .5", "add 0.5"), ("in 1080p", "in ten eighty p"), ("a 720p video", "a seven twenty p video")]);
        check(&[("999 pieces", "999 pieces"), ("0.5", "0.5"), ("1,911", "1,911")]);
    }
    #[test]
    fn roman_numbers_are_numbers() {
        check(&[("World War II ended", "World War two ended"), ("Henry VIII had six wives", "Henry the eighth had six wives"), ("Elizabeth II", "Elizabeth the second"),
            ("Chapter IV", "Chapter four"), ("Type I diabetes", "Type one diabetes"), ("Super Bowl LVIII", "Super Bowl fifty eight"), ("Rocky III", "Rocky three"),
            ("Final Fantasy VII", "Final Fantasy seven"), ("World War II's end", "World War two's end"), ("John Paul II", "John Paul the second")]);
        check(&[("The IV drip", "The IV drip"), ("an IV drip", "an IV drip"), ("Malcolm X", "Malcolm X"), ("Size XL", "Size XL"), ("I think I can", "I think I can"),
            ("Vitamin D", "Vitamin D"), ("WORLD WAR II", "WORLD WAR II"), ("Plan X", "Plan X"), ("Thanks John I will", "Thanks John I will"),
            ("Windows 11 May update", "Windows 11 May update"), ("Top 10 March Madness moments", "Top 10 March Madness moments")]);
        check(&[("Charles I of England", "Charles the first of England"), ("World War I began", "World War one began"), ("Pope Pius X", "Pope Pius the tenth")]);
    }
    /// Whatever is typed, however odd, comes back as text. Pieces of everything
    /// the rules look for are strung together at random, 4,000 times.
    #[test]
    fn odd_writing_never_stops_her() {
        let pieces = ["1", "23", "2024", "1809", "0", "007", "$", "£", "€", "¢", ".", ",", ":", "/", "-", "–", "—", " ", " ", " ", "(", ")", "'", "\"", "”", "“", "%", "°", "°F", "C",
            "½", "¾", "⅛", "+", "=", "×", "x", "^", "²", "₂", "⁶", "@", "#", "~", "<", ">", "→", "am", "PM", "p.m.", "Mon", "Fri", "Dec", "May", "March", "II", "IV", "X", "Henry",
            "War", "tbsp", "tsp", "L", "km", "h", "m", "lb", "call", "BC", "AD", "No.", "w/", "approx.", "é", "ñ", "日本", "🎉", "…", "\u{a0}", "to", "of", "the", "in", "k", "M", "st", "th"];
        let mut seed = 0x2545_f491_4f6c_dd1d_u64;
        let mut next = || { seed ^= seed << 13; seed ^= seed >> 7; seed ^= seed << 17; seed };
        for _ in 0..4000 {
            let text: String = (0..next() % 14 + 1).map(|_| pieces[(next() % pieces.len() as u64) as usize]).collect();
            let said = plain(&text);
            assert!(said.len() <= text.len() * 12 + 80, "{text} grew to {said}");
        }
    }
    #[test]
    fn plain_writing_is_left_alone() {
        for same in ["Start the water just before the egg hits the pan.", "It is 5 km away, about 3 miles.", "The 23rd of the month", "Qwen, 4 files!",
            "2.5% of 1,204", "U.S. and this", "wikipedia.com", "Dr. Olivia, Main St.", "a dog. A dog, vitamin A plan", "I am here", "May I?", ""] {
            assert_eq!(plain(same), same);
        }
    }

}
