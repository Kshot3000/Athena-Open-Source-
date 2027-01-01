//! SHORT-FORMS-1: short forms, and numbers that are names, as people say them.
//! The first step of speech_plain.rs.
//!
//! Read on 2026-12-31 from what she would say, word for word: "Oak Rd." was
//! "Oak odd", "closed Sun." was "closed sun", "Boeing 747" was "seven hundred
//! and forty seven", "2x4s" was "two by four seconds", "9-5" was "nine five",
//! "Main Blvd" was spelled. Every rule needs a sign in the text that it is
//! meant; one that is not sure leaves the text as written.
use crate::speech_lexicon::number_words;
use crate::speech_plain::{counted, each, ended, ends_in_digit, goes_on, got, singly, starts_with_digit, weekday, word_after, word_before};
use regex::Regex;
use std::sync::LazyLock;

macro_rules! rules { ($($name:ident = $source:expr;)*) => {
    $(static $name: LazyLock<Regex> = LazyLock::new(|| Regex::new(&$source).expect(stringify!($name)));)*
} }

const ROADS: &str = "St|Street|Ave|Avenue|Rd|Road|Blvd|Boulevard|Ln|Lane|Dr|Drive|Ct|Court|Way|Pl|Place|Pkwy|Parkway|Hwy|Highway|Ter|Terrace|Cir|Circle";
const DAYS: &str = "Mon(?:day)?|Tue(?:s(?:day)?)?|Wed(?:s|nesday)?|Thu(?:r(?:s(?:day)?)?)?|Fri(?:day)?|Sat(?:urday)?|Sun(?:day)?";
rules! {
    ROAD = r"\b([A-Z][a-z]+|\d+(?:st|nd|rd|th)) (Blvd|Rd|Ave|Ln|Pkwy|Hwy)\b\.?";
    HOUSE = format!(r"\b(\d{{3,5}})([A-Z]?)( (?:(?:N|S|E|W|NE|NW|SE|SW)\b\.? |North |South |East |West )?(?:[A-Z][a-z]+|\d{{1,3}}(?:st|nd|rd|th))(?: [A-Z][a-z]+){{0,2}} (?:{ROADS})\b)");
    BATTERY = r"\b(AA|AAA)(s\b|(?: |-)(?:batter(?:y|ies)|cells?)\b)";
    EITHER = r"(?i)\b(yes|true|he|she|him|her|his|mom|mum|dad|husband|boy|male|pass|on|am|left)/(no|false|she|he|her|him|hers|dad|mom|mum|wife|girl|female|fail|off|pm|right)\b";
    POWER = r"\b(\d{1,5}(?:\.\d)?)(-?)([VW])\b";
    FORMS = r"\b([A-Z])-(\d)s\b";
    SPOONS = r"(\d|[½¼¾⅓⅔]) (T|t)\. ?([a-z]{3})";
    A_HEAD = r"(\d) ?pp\b(\.?)";
    EXAM = r"\b(1[0-5]\d0) (on|in) ((?:the|my|his|her|their) )?(P?SATs?)\b";
    TIMES_A = r"\b(\d{1,2}) ?[xX]\s?/\s?(day|week|month|year|night|hour)\b";
    PIXELS = r"\b(\d{1,3}) ?MP\b";
    AIRLINE = r"\b(UA|DL|AA|WN|AS|NK|BA|LH|AF|AC|KL|EK|QR|JL|QF) ?(\d{3,4})\b";
    FLIES = r"(?i)\b(?:flights?|fly|flying|gate|airport|boards?|boarding|lands?|departs?|arrives?|airline|plane)\b";
    HOUSE_DRIVE = r"\b(\d+[A-Z]? (?:[A-Z][a-z]+ ){1,3})Dr\b\.?";
    ON_A_ROAD = r"\b((?i:on|off|onto|along|down|up|near|from|at|to) (?:St\. )?(?:[A-Z][a-z]+ ){1,2})(Dr|St|Pl|Ct)\b\.?";
    THE_ROAD = r"\b((?i:take|takes|took|taking|on|off|onto|get on|hit|via|to|from|and|or|than) the )([1-9]\d\d)( (?:to|toward|towards|north|south|east|west|northbound|southbound|eastbound|westbound|freeway|interchange|exit|ramp|until|past|into|if|when|at|is|was|or|and)\b|[.,!?;]|$)";
    SIDE_ROAD = format!(r"\b(N|S|E|W|NE|NW|SE|SW)\b\.? ((?:[A-Z][a-z]+|\d{{1,3}}(?:st|nd|rd|th)) (?:[A-Z][a-z]+ )?(?:{ROADS})\b)");
    SIDE_LAND = r"\b([NSEW])\. (Dakota|Carolina|Virginia|Korea|Africa|America)\b";
    SIDE_AFTER = r"((?:\d|[Ww]inds?|[Rr]oad|[Aa]venue|[Ss]treet|[Bb]oulevard|°)(?: from the)?,? ?)\b(NE|NW|SE|SW|N|S|E|W)\b";
    SIDE_ALONE = r"\b(NW|SW)\b";
    STATE_ZIP = r"\b([A-Z]{2}) (\d{5})(?:-(\d{4}))?\b";
    CITY_STATE = r"\b([A-Z][a-z]+), (AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|IL|IA|KS|KY|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY)\b";
    ROOMS = r"\b(Bldg|Dept|[Aa]pt|Ste|Fl|Rm|[Ee]xt|Hwy|Rte|Rt)\b\.?( #?)(\d|of\b|[A-Z]\b)";
    CALLED = r"\b(Boeing|Airbus|Route|Interstate|Highway|[Ff]light|[Rr]oom|[Ss]uite|[Aa]partment|[Gg]ate|RTX|GTX|RX|Ryzen \d|[Ff]orm|[Ee]xit|[Uu]nit)( #?)(\d{3,4})([A-Z]{0,2})\b";
    ROAD_NUMBER = r"\b(I|US|U\.S\.|SR|CR|FM|TX|CA|OK|FL|NY)-(\d{2,4})\b(?: (N|S|E|W)\b)?";
    FLIGHT = r"\b([Ff]light )([A-Z]{2}) ?(\d{3,4})\b";
    TAX_FORM = r"\b(1040|1098|1099)\b";
    PLAN = r"\b(529|403|457)( plans?| accounts?|\(?b\)?)";
    LUMBER = r"\b(\d{1,2}) ?[xX×] ?(\d{1,2})s\b";
    THOUSANDS = r"\b(\d{1,3}(?:\.\d)?)([kK])\b";
    VERSION = r"\b([vV])?(\d+(?:\.\d+)+)\b";
    VERSE = r"\b((?:[1-3] )?(?:Psalms?|Genesis|Exodus|Deuteronomy|Proverbs|Ecclesiastes|Isaiah|Jeremiah|Romans|Corinthians|Galatians|Ephesians|Philippians|Colossians|Hebrews|Revelation|Quran|Surah) \d{1,3}):(\d{1,3})\b";
    DAY_TO_DAY = format!(r"\b({DAYS})\b\.?\s?[-–—]\s?({DAYS})\b(\.?)");
    OPEN_HOURS = format!(r"\b((?:{DAYS})\b\.?[,:]? |(?i:open|hours|works?|working|shift)\b:? (?:(?:is|are|from) )?)(\d{{1,2}})-(\d{{1,2}})\b");
    LONE_DAY = r"\b((?i:closed|open|on|every|until|till|next|by|from|and|or|through|each|last) )(Sun|Sat|Wed)\b(\.?)";
    SAT_AT = r"\b(Sat|Wed|Sun)\. (at|and|or|to|through|night|morning|afternoon|evening|from|until)\b";
    WEDS = r"\bWeds\b\.?";
    INCH_THING = r#"\b(\d+(?:\.\d+)?)["”] ([a-z]+)"#;
    MONEY_SPAN = r"([$£€])(\d+(?:,\d{3})*(?:\.\d)?)\s?(?:[-–—]|to)\s?[$£€]?(\d+(?:,\d{3})*(?:\.\d)?)(?: (thousand|million|billion|trillion)|([kKMB]))?\b";
    NTH_SPAN = r"\b(\d+(?:st|nd|rd|th))-(\d+(?:st|nd|rd|th))\b";
    TIME_TO = r"(\d:\d\d)-(\d{1,2})\b";
    TAKEN_AWAY = r"(\d)-(\d+(?:\.\d+)?\s?=)";
    FRAMES = r"\b(\d+)(?i:fps)\b";
    GRADE = r"\b([ABCDFO])-(\s|[.,!?);:]|$)";
    COUNT_OF = r"(^|\s)# of\b";
    NO_OF = r"\bNo\. of\b";
    M_AND_M = r"\bM&Ms?\b";
    SINCE = r"\b[Ee]st\. (?:in )?(\d)";
    CARE_OF = r"\bc/o\b";
    LOOSE = r"\b(?i:(attn|tel|lbs|ozs)\b\.?)";
    SMALL_NO = r"\b((?:[Tt]he|bus|lane|gate|track|house|ranked|rated|No\. ?\d+ (?:and|or|to)) )no\. ?(\d)";
    FEET_INCHES = r"\b(\d+ (?:ft|feet|foot)\.?,? \d{1,2}) in\b\.?";
    FACE = r"(^|\s|[.,!?])[:;]-?[)(DP]+(\s|[.,!?]|$)";
    HEART = r"</?3([.!?]*)(\s*)$";
    DATE_FORM = r"(?i)\b(mm|dd)/(dd|mm)/yy(?:yy)?\b";
    ZONE = r"(?i:(\d ?[ap]\.?m\.?|o'clock|noon) )(ET|CT|MT|PT)\b";
    TITLE = r"\b(Sgt|Capt|Rev|Sen|Gov|Gen|Lt|Col|Rep|Pres|Hon)\. ([A-Z][a-z])";
    JUNIOR = r"\b([A-Z][a-z]+,? )(Jr|Sr)\b(\.?)";
    HALF_OFF = r"\b1/2 (price|off|way|full|empty|time|done|asleep)\b";
    LEAST_MOST = r"\b([Mm]ax|[Mm]in)\. (\d|of\b)";
    IN_BOOKS = r"\b(pp|p|[Cc]h|[Vv]ol|[Ff]ig|[Ss]ec|[Ee]p)\. ?(\d)";
    PACKS = r"\b(\d+|a|an|one) (pkgs?|pts?|qts?|mos?|doz|ctn|btl)\b\.?";
    SQUARE = r"\b(sq|cu)\b\.? ?(ft|in|mi|m|km|yds?|cm)\b\.?";
    LETTERED = r"\b(?:([Ee]\.g\.|[Ii]\.e\.)|(Ph\.?D|Esq|et al)\b)\.?";
    SHORT = r"\b((?i:incl|avg|approx|misc|govt|mgmt|appt|dept|ctrl|fps|thx|btw|idk|tbh|imo|pls|tmrw)|cf)\b\.?";
}

/// "747" as "seven forty seven", "1600" as "sixteen hundred", "1204" as "twelve oh four".
fn in_pairs(figures: &str) -> Option<String> {
    let n: u64 = figures.parse().ok()?;
    if figures.starts_with('0') || figures.len() < 3 || n % 1000 == 0 { return None; }
    let (head, rest) = (n / 100, n % 100);
    let head = if head < 100 { number_words(head) } else { format!("{} {}", number_words(head / 100), match head % 100 { 0 => return None, h @ 1..=9 => format!("oh {}", number_words(h)), h => number_words(h) }) };
    Some(match rest { 0 => format!("{head} hundred"), 1..=9 => format!("{head} oh {}", number_words(rest)), _ => format!("{head} {}", number_words(rest)) })
}
fn side(written: &str) -> &'static str {
    match written { "N" => "North", "S" => "South", "E" => "East", "W" => "West", "NE" => "Northeast", "NW" => "Northwest", "SE" => "Southeast", _ => "Southwest" }
}
fn road(written: &str) -> &'static str {
    match written { "Blvd" => "Boulevard", "Rd" => "Road", "Ave" => "Avenue", "Ln" => "Lane", "Pkwy" => "Parkway", _ => "Highway" }
}
fn state(written: &str) -> Option<&'static str> {
    const STATES: &[(&str, &str)] = &[("AL", "Alabama"), ("AK", "Alaska"), ("AZ", "Arizona"), ("AR", "Arkansas"), ("CA", "California"), ("CO", "Colorado"), ("CT", "Connecticut"),
        ("DE", "Delaware"), ("DC", "DC"), ("FL", "Florida"), ("GA", "Georgia"), ("HI", "Hawaii"), ("ID", "Idaho"), ("IL", "Illinois"), ("IN", "Indiana"), ("IA", "Iowa"), ("KS", "Kansas"),
        ("KY", "Kentucky"), ("LA", "Louisiana"), ("ME", "Maine"), ("MD", "Maryland"), ("MA", "Massachusetts"), ("MI", "Michigan"), ("MN", "Minnesota"), ("MS", "Mississippi"),
        ("MO", "Missouri"), ("MT", "Montana"), ("NE", "Nebraska"), ("NV", "Nevada"), ("NH", "New Hampshire"), ("NJ", "New Jersey"), ("NM", "New Mexico"), ("NY", "New York"),
        ("NC", "North Carolina"), ("ND", "North Dakota"), ("OH", "Ohio"), ("OK", "Oklahoma"), ("OR", "Oregon"), ("PA", "Pennsylvania"), ("RI", "Rhode Island"), ("SC", "South Carolina"),
        ("SD", "South Dakota"), ("TN", "Tennessee"), ("TX", "Texas"), ("UT", "Utah"), ("VT", "Vermont"), ("VA", "Virginia"), ("WA", "Washington"), ("WV", "West Virginia"),
        ("WI", "Wisconsin"), ("WY", "Wyoming")];
    STATES.iter().find(|(short, _)| *short == written).map(|(_, full)| *full)
}
/// The full stop of a short form that also ended the sentence stays.
fn stop(written: &str, after: &str) -> &'static str { if written.ends_with('.') && ended(after) { "." } else { "" } }

fn places(text: &str) -> String {
    let t = each(&STATE_ZIP, text, |c, _, after| {
        if goes_on(after) || starts_with_digit(after) { return None; }
        let more = c.get(3).map_or(String::new(), |m| format!(", {}", singly(m.as_str())));
        Some(format!("{}, {}{more}", state(got(c, 1))?, singly(got(c, 2))))
    });
    // "in Tulsa, CO" or at the end; "Yes, VA benefits" is something else.
    let t = each(&CITY_STATE, &t, |c, before, after| {
        let led = ["in", "from", "to", "near", "of", "at", "for", "outside"].contains(&word_before(before).as_str());
        (led || after.is_empty() || after.starts_with(['.', ',', ';', ')', '?', '!', '\n'])).then_some(())?;
        Some(format!("{}, {}", got(c, 1), state(got(c, 2))?))
    });
    let t = each(&HOUSE_DRIVE, &t, |c, _, after| Some(format!("{}Drive{}", got(c, 1), stop(got(c, 0), after))));
    // "on Oak Dr. in town"; "to Anna Dr. Lee said" and "on Mount St. Helens" have a name after it.
    let t = each(&ON_A_ROAD, &t, |c, _, after| (!after.starts_with(|n: char| n.is_alphanumeric()) && !after.trim_start_matches(' ').starts_with(char::is_uppercase) || after.starts_with('\n'))
        .then(|| format!("{}{}{}", got(c, 1), match got(c, 2) { "Dr" => "Drive", "Pl" => "Place", "Ct" => "Court", _ => "Street" }, stop(got(c, 0), after))));
    // "Take the 101 to Ventura": a road by its number. "the 200 or so people" and "on the 500" are none.
    let t = each(&THE_ROAD, &t, |c, before, _| (!got(c, 2).ends_with("00") && !(got(c, 2).ends_with('0') && got(c, 3).starts_with([' ']) && ["and", "or"].contains(&got(c, 3).trim())) && !before.ends_with('$'))
        .then(|| format!("{}{}{}", got(c, 1), in_pairs(got(c, 2)).unwrap_or_default(), got(c, 3))));
    let t = each(&HOUSE, &t, |c, before, _| {
        if ends_in_digit(before) || before.ends_with(['.', ',', '$', '#', '-', '/']) { return None; }
        Some(format!("{}{}{}{}", in_pairs(got(c, 1))?, if got(c, 2).is_empty() { "" } else { " " }, got(c, 2), got(c, 3)))
    });
    let t = each(&SIDE_ROAD, &t, |c, _, _| Some(format!("{} {}", side(got(c, 1)), got(c, 2))));
    let t = each(&ROAD, &t, |c, _, after| (!after.starts_with(" Maria")).then(|| format!("{} {}{}", got(c, 1), road(got(c, 2)), stop(got(c, 0), after))));
    let t = SIDE_LAND.replace_all(&t, |c: &regex::Captures| format!("{} {}", side(&c[1]), &c[2])).into_owned();
    let t = each(&ROOMS, &t, |c, _, _| {
        let full = match got(c, 1) { "Bldg" => "Building", "Dept" => "Department", "Apt" => "Apartment", "apt" => "apartment", "Ste" => "Suite", "Fl" => "Floor", "Rm" => "Room",
            "Hwy" => "Highway", "Rte" | "Rt" => "Route", _ => "extension" };
        // "apt of" and "an apt B" are the word "apt".
        if got(c, 1) != "Dept" && got(c, 3) == "of" || got(c, 1) == "apt" && !got(c, 0).contains('.') && !starts_with_digit(got(c, 3)) { return None; }
        Some(format!("{full} {}", got(c, 3)))
    });
    let t = each(&FLIGHT, &t, |c, _, _| Some(format!("{}{} {}", got(c, 1), got(c, 2), in_pairs(got(c, 3))?)));
    let t = each(&CALLED, &t, |c, _, after| {
        if goes_on(after) || after.starts_with(['%', '-', '/', ':']) || counted(after) { return None; }
        Some(format!("{} {}{}{}", got(c, 1), in_pairs(got(c, 3))?, if got(c, 4).is_empty() { "" } else { " " }, got(c, 4)))
    });
    let t = each(&ROAD_NUMBER, &t, |c, _, after| {
        if goes_on(after) || counted(after) { return None; }
        Some(format!("{} {}{}{}", got(c, 1), in_pairs(got(c, 2)).unwrap_or_else(|| got(c, 2).to_string()), if c.get(3).is_some() { " " } else { "" }, c.get(3).map_or("", |m| side(m.as_str()))))
    });
    // "I 35 N" and "winds NW", and 35° N; a lone N is only a side after a road or a degree.
    let t = each(&SIDE_AFTER, &t, |c, before, after| {
        let (lead, letters) = (got(c, 1), got(c, 2));
        if after.starts_with(['.', '-', '\'']) && after[1..].starts_with(char::is_alphanumeric) { return None; }
        let digit = lead.starts_with(|c: char| c.is_ascii_digit());
        let line = before.trim_end_matches(|c: char| c.is_ascii_digit());
        let on_a_road = [" I ", " US ", "Route ", "Highway ", "Interstate "].iter().any(|road| format!(" {line}").ends_with(road)) || line == "I " || line == "US ";
        (!digit || on_a_road).then(|| format!("{lead}{}{}", if lead.ends_with('°') { " " } else { "" }, side(letters)))
    });
    SIDE_ALONE.replace_all(&t, |c: &regex::Captures| side(&c[1])).into_owned()
}

fn numbers(text: &str) -> String {
    let t = BATTERY.replace_all(text, |c: &regex::Captures| format!("{} A{}", if &c[1] == "AA" { "double" } else { "triple" }, &c[2]));
    let t = each(&EITHER, &t, |c, before, after| (!before.ends_with('/') && !after.starts_with('/')).then(|| format!("{} or {}", got(c, 1), got(c, 2))));
    // "W-2s" were "two seconds", and "1 T. oil" had no spoon in it.
    let t = FORMS.replace_all(&t, |c: &regex::Captures| { let last = number_words(c[2].parse().unwrap_or(0)); format!("{}-{last}{}", &c[1], if last.ends_with('x') { "es" } else { "s" }) });
    let t = SPOONS.replace_all(&t, |c: &regex::Captures| format!("{} {} {}", &c[1], if &c[2] == "T" { "tbsp." } else { "tsp." }, &c[3]));
    let t = each(&A_HEAD, &t, |c, before, after| before.trim_end_matches(|d: char| d.is_ascii_digit() || d == '.' || d == ',').ends_with(['$', '£', '€']).then(|| format!("{} per person{}", got(c, 1), stop(got(c, 0), after))));
    let t = each(&EXAM, &t, |c, _, _| Some(format!("{} {} {}{}", in_pairs(got(c, 1))?, got(c, 2), got(c, 3), got(c, 4))));
    let t = TIMES_A.replace_all(&t, "$1 times a $2");
    // "a 12V battery" and "a 60-W bulb" name a kind: one volt, one watt.
    let t = each(&POWER, &t, |c, before, after| {
        if ends_in_digit(before) || before.ends_with(['.', ',', '-', '/', '°', '$']) || after.starts_with(['/', '-', '\'']) { return None; }
        let next = word_after(after);
        let kind = !got(c, 2).is_empty() || got(c, 1) == "1" || next.len() > 2 && next.chars().all(char::is_lowercase) && !["and", "for", "from", "with", "per", "each", "but", "max", "maximum", "total", "when", "while", "are", "into", "the", "than"].contains(&next);
        Some(format!("{} {}{}", got(c, 1), if got(c, 3) == "V" { "volt" } else { "watt" }, if kind { "" } else { "s" }))
    });
    let t = PIXELS.replace_all(&t, "$1 megapixel");
    let t = if FLIES.is_match(&t) { each(&AIRLINE, &t, |c, _, _| Some(format!("{} {}", got(c, 1), in_pairs(got(c, 2))?))) } else { t.into_owned() };
    let t = each(&TAX_FORM, &t, |c, before, after| {
        if ends_in_digit(before) || before.ends_with(['$', '.', ',', '/', '-', '#']) || goes_on(after) || starts_with_digit(after) || after.starts_with(['/', '%', '°', ':']) || counted(after) && !after.starts_with(" forms") { return None; }
        in_pairs(got(c, 1))
    });
    let t = each(&PLAN, &t, |c, _, _| Some(format!("{}{}", in_pairs(got(c, 1))?, got(c, 2).replace(['(', ')'], "").replacen('b', " b", usize::from(!got(c, 2).starts_with(' '))))));
    // "2x4s" are boards, not seconds.
    let t = each(&LUMBER, &t, |c, _, _| {
        let last = number_words(got(c, 2).parse().ok()?);
        let many = if last.ends_with('x') { format!("{last}es") } else if let Some(ten) = last.strip_suffix('y') { format!("{ten}ies") } else { format!("{last}s") };
        Some(format!("{} by {many}", got(c, 1)))
    });
    // "10k steps", not a 10k run, 14k gold or a 4K TV.
    let t = each(&THOUSANDS, &t, |c, before, after| {
        let next = word_after(after);
        let named = ["run", "race", "gold", "tv", "video", "videos", "resolution", "screen", "monitor", "display", "training", "plan", "plans", "ring", "necklace", "white", "yellow", "rose"].contains(&next.to_lowercase().as_str());
        let some = next.len() > 2 && next.chars().all(char::is_lowercase) && !named && !["and", "or", "is", "was", "the", "for", "with", "in", "on", "at", "this", "next"].contains(&next);
        if ends_in_digit(before) || before.ends_with(['$', '£', '€', '.', ',', '-', '/']) || ["401", "403", "457", "529"].contains(&got(c, 1)) || got(c, 2) == "K" && got(c, 1).parse::<f64>().ok()? < 25.0 { return None; }
        (some || !named && got(c, 1).len() == 3 && !got(c, 1).contains('.') || !named && ["about", "around", "over", "under", "nearly", "almost"].contains(&word_before(before).as_str())).then(|| format!("{} thousand", got(c, 1)))
    });
    // "v2.0.1" and "192.168.1.1"; 31.12.2026 is a day.
    let t = each(&VERSION, &t, |c, before, after| {
        let parts: Vec<&str> = got(c, 2).split('.').collect();
        if c.get(1).is_none() && parts.len() < 3 || parts.last().is_some_and(|last| last.len() == 4) || before.ends_with(['$', '.', ',', '/', '-']) || ends_in_digit(before) || starts_with_digit(after) { return None; }
        Some(format!("{}{}", if c.get(1).is_some() { "version " } else { "" }, parts.join(if parts.len() == 4 { " dot " } else { " point " })))
    });
    // "$10-15" is "ten to fifteen dollars", "$1.5-2 million" says its million once.
    let t = each(&MONEY_SPAN, &t, |c, before, after| {
        if ends_in_digit(before) || goes_on(after) || starts_with_digit(after) || after.starts_with('-') { return None; }
        let size = match (got(c, 4), got(c, 5)) { ("", "k" | "K") => "thousand", ("", "M") => "million", ("", "B") => "billion", (word, _) => word };
        // "$1.5-2" without a size is a price with cents, "$5 to $1 million" are two amounts.
        if size.is_empty() && (got(c, 2).contains('.') || got(c, 3).contains('.')) || !size.is_empty() && got(c, 0).matches(['$', '£', '€']).count() > 1 { return None; }
        let coin = match got(c, 1) { "$" => "dollars", "£" => "pounds", _ => "euros" };
        Some(format!("{} to {}{}{size} {coin}", got(c, 2), got(c, 3), if size.is_empty() { "" } else { " " }))
    });
    let t = NTH_SPAN.replace_all(&t, "$1 to $2");
    let t = each(&TIME_TO, &t, |c, before, after| (!ends_in_digit(before) && !after.starts_with([':', '-', '/']) || before.ends_with('1')).then(|| format!("{} to {}", got(c, 1), got(c, 2))));
    let t = VERSE.replace_all(&t, "$1, verse $2");
    TAKEN_AWAY.replace_all(&t, "$1 minus $2").into_owned()
}

fn days(text: &str) -> String {
    let full = |written: &str| weekday(written);
    let t = WEDS.replace_all(text, "Wednesday");
    let t = each(&DAY_TO_DAY, &t, |c, _, after| Some(format!("{} to {}{}", full(got(c, 1)), full(got(c, 2)), if got(c, 3) == "." && ended(after) { "." } else { "" })));
    // "Mon to Fri 9-5" and "open 8-6" are hours; "Sunday 21-17" and "a 3-2 win" are scores.
    let t = each(&OPEN_HOURS, &t, |c, before, after| {
        let (from, to) = (got(c, 2).parse::<u32>().ok()?, got(c, 3).parse::<u32>().ok()?);
        if from > 12 || to > 12 || after.starts_with(['-', '/', ':']) || goes_on(after) || before.to_lowercase().ends_with("won ") || ["win", "loss", "defeat", "victory", "lead", "draw", "tie", "against", "over", "to"].contains(&word_after(after)) { return None; }
        Some(format!("{}{from} to {to}", got(c, 1)))
    });
    let t = SAT_AT.replace_all(&t, |c: &regex::Captures| format!("{} {}", full(&c[1]), &c[2])).into_owned();
    each(&LONE_DAY, &t, |c, _, after| {
        // "the wind and Sun" keeps its sun; "closed Sun." and "next Sat" do not.
        let lead = got(c, 1).trim().to_lowercase();
        let sure = got(c, 3) == "." && lead != "and" && lead != "or" || got(c, 2) != "Sun" && ["on", "every", "next", "last", "until", "each"].contains(&lead.as_str()) || lead == "closed";
        sure.then(|| format!("{}{}{}", got(c, 1), full(got(c, 2)), if got(c, 3) == "." && (ended(after) || after.starts_with('\n')) { "." } else { "" }))
    })
}

fn words(text: &str) -> String {
    let t = FACE.replace_all(text, "$1$2");
    // "<3" at the end is a heart, "<3 minutes" is an amount.
    let t = HEART.replace_all(&t, "$1$2");
    let t = each(&LETTERED, &t, |c, _, after| {
        let written = got(c, 0);
        Some(match (got(c, 1), got(c, 2)) {
            ("e.g.", _) => "for example".to_string(), ("E.g.", _) => "For example".to_string(), ("i.e.", _) => "that is".to_string(), ("I.e.", _) => "That is".to_string(),
            (_, "Esq") => format!("Esquire{}", stop(written, after)), (_, "et al") => format!("and others{}", stop(written, after)),
            _ => format!("P H D{}", stop(written, after)),
        })
    });
    let t = TITLE.replace_all(&t, |c: &regex::Captures| format!("{} {}", match &c[1] { "Sgt" => "Sergeant", "Capt" => "Captain", "Rev" => "Reverend", "Sen" => "Senator", "Gov" => "Governor",
        "Gen" => "General", "Lt" => "Lieutenant", "Col" => "Colonel", "Rep" => "Representative", "Pres" => "President", _ => "Honorable" }, &c[2]));
    // "Jr." was spelled out, "jay ar".
    let t = each(&JUNIOR, &t, |c, _, after| (!after.starts_with(['-', '\''])).then(|| format!("{}{}{}", got(c, 1), if got(c, 2) == "Jr" { "Junior" } else { "Senior" }, if ["Blvd", "Dr", "Ave", "St", "Hwy", "Way", "Pkwy", "Rd"].contains(&word_after(after)) { "" } else { stop(got(c, 0), after) })));
    let t = each(&HALF_OFF, &t, |c, before, _| (!ends_in_digit(before.trim_end()) && !before.ends_with(['/', '.'])).then(|| format!("half {}", got(c, 1))));
    // "Rest 10 min. 2 more sets" keeps its minutes: no number may stand before the word.
    let t = each(&LEAST_MOST, &t, |c, before, _| (!before.trim_end().ends_with(|d: char| d.is_ascii_digit()))
        .then(|| format!("{} {}", match got(c, 1) { "Max" => "Maximum", "max" => "maximum", "Min" => "Minimum", _ => "minimum" }, got(c, 2))));
    let t = each(&IN_BOOKS, &t, |c, before, _| {
        if ends_in_digit(before.trim_end()) { return None; }
        Some(format!("{} {}", match got(c, 1).to_lowercase().as_str() { "pp" => "pages", "p" => "page", "ch" => "chapter", "vol" => "volume", "fig" => "figure", "ep" => "episode", _ => "section" }, got(c, 2)))
    });
    let t = each(&PACKS, &t, |c, before, after| {
        let one = matches!(got(c, 1), "1" | "a" | "an" | "one") && !ends_in_digit(before) && !before.ends_with('.');
        let short = got(c, 2);
        // "won by 28 pts" are points, "a 12 pt font" is a size; a pint is followed by what is in it.
        let thing = word_after(after);
        let points = short.starts_with("pt") && (thing.is_empty() || ["font", "type", "lead", "game", "size", "text", "ahead", "behind", "each", "per", "from", "and", "in", "for", "more", "to", "on"].contains(&thing));
        let name = match short { _ if points => "point", "pkg" | "pkgs" => "package", "pt" | "pts" => "pint", "qt" | "qts" => "quart", "mo" | "mos" => "month",
            "ctn" => "carton", "btl" => "bottle", _ => return Some(format!("{} dozen", got(c, 1))) };
        let one = one || points && short == "pt";
        Some(format!("{} {name}{}{}", got(c, 1), if one { "" } else { "s" }, stop(got(c, 0), after)))
    });
    let t = each(&SQUARE, &t, |c, before, after| {
        if !before.trim_end().ends_with(|c: char| c.is_ascii_digit()) && !["per", "a", "each"].contains(&word_before(before).as_str()) { return None; }
        let (one, many) = match got(c, 2) { "ft" => ("foot", "feet"), "in" => ("inch", "inches"), "mi" => ("mile", "miles"), "m" => ("metre", "metres"),
            "km" => ("kilometre", "kilometres"), "cm" => ("centimetre", "centimetres"), _ => ("yard", "yards") };
        // "1,800 square feet", but "an 1,800 square foot home".
        let thing = word_after(after);
        let kind = thing.len() > 2 && thing.chars().all(char::is_lowercase) && !["and", "for", "per", "with", "are", "from", "each", "total", "more", "less", "that", "which", "left", "but", "was"].contains(&thing);
        let several = !kind && before.trim_end().ends_with(|c: char| c.is_ascii_digit());
        Some(format!("{} {}{}", if got(c, 1) == "sq" { "square" } else { "cubic" }, if several { many } else { one }, stop(got(c, 0), after)))
    });
    let t = each(&SHORT, &t, |c, _, after| {
        let written = got(c, 0);
        let full = match got(c, 1).to_lowercase().as_str() { "incl" => "including", "avg" => "average", "approx" => "approximately", "cf" => "compare", "misc" => "miscellaneous", "govt" => "government", "mgmt" => "management",
            "appt" => "appointment", "dept" => "department", "ctrl" => "control", "fps" => "frames per second", "thx" => "thanks", "btw" => "by the way", "idk" => "I don't know", "tbh" => "to be honest",
            "imo" => "in my opinion", "pls" => "please", "tmrw" => "tomorrow", _ => return None };
        let full = if written.starts_with(char::is_uppercase) { full[..1].to_uppercase() + &full[1..] } else { full.to_string() };
        Some(format!("{full}{}", stop(written, after)))
    });
    let t = FRAMES.replace_all(&t, "$1 frames per second");
    let t = each(&INCH_THING, &t, |c, before, _| {
        // Marks after a figure are inches too, so they open no quotation.
        let marks = before.char_indices().filter(|(at, c)| *c == '"' && !ends_in_digit(&before[..*at])).count();
        let open = marks % 2 == 1 || before.matches('“').count() > before.matches('”').count();
        let thing = got(c, 2);
        let plain = ["wide", "tall", "long", "deep", "thick", "high", "from", "of", "by", "or", "and", "in", "to", "at", "is", "below", "above", "apart", "away", "between", "across", "x", "each", "on", "off", "for", "with"].contains(&thing);
        (!open && !plain && !before.trim_end().ends_with(|c: char| c.is_ascii_digit()) && !before.ends_with(['.', '/', '\''])).then(|| format!("{} inch {thing}", got(c, 1)))
    });
    let t = each(&FEET_INCHES, &t, |c, _, after| Some(format!("{} inches{}", got(c, 1), stop(got(c, 0), after))));
    let t = GRADE.replace_all(&t, "$1 minus$2");
    let t = COUNT_OF.replace_all(&t, "${1}number of");
    let t = NO_OF.replace_all(&t, "Number of");
    let t = M_AND_M.replace_all(&t, "M and M's");
    // "Est. 1998" was founded, "est. 20 minutes" is a guess.
    let t = each(&SINCE, &t, |c, _, after| Some(format!("{} {}", if matches!(got(c, 1), "1" | "2") && after.len() >= 3 && after.as_bytes()[..3].iter().all(u8::is_ascii_digit) { "established" } else { "estimated" }, got(c, 1))));
    let t = CARE_OF.replace_all(&t, "care of");
    let t = each(&LOOSE, &t, |c, before, after| {
        let small = got(c, 1).to_lowercase();
        if matches!(small.as_str(), "lbs" | "ozs") && before.trim_end().ends_with(|d: char| d.is_ascii_digit() || !d.is_ascii()) || small == "tel" && !got(c, 0).ends_with('.') && !starts_with_digit(after.trim_start()) { return None; }
        Some(format!("{}{}", match small.as_str() { "attn" => "attention", "tel" => "telephone", "lbs" => "pounds", _ => "ounces" }, stop(got(c, 0), after)))
    });
    let t = SMALL_NO.replace_all(&t, "${1}number $2");
    let t = DATE_FORM.replace_all(&t, |c: &regex::Captures| if c[1].eq_ignore_ascii_case("mm") { "month, day, year" } else { "day, month, year" });
    ZONE.replace_all(&t, |c: &regex::Captures| format!("{} {}", &c[1], match &c[2] { "ET" => "Eastern", "CT" => "Central", "MT" => "Mountain", _ => "Pacific" })).into_owned()
}

pub(crate) fn short_forms(text: &str) -> String { [words, days, places, numbers].iter().fold(text.to_string(), |t, pass| pass(&t)) }

#[cfg(test)]
mod tests {
    use super::short_forms;
    fn check(pairs: &[(&str, &str)]) { for (written, said) in pairs { assert_eq!(short_forms(written), *said, "{written}"); } }
    fn same(texts: &[&str]) { for text in texts { assert_eq!(short_forms(text), *text, "{text}"); } }

    #[test]
    fn an_address_is_said_as_people_say_it() {
        check(&[("1600 Pennsylvania Ave NW, Washington, DC 20500", "sixteen hundred Pennsylvania Avenue Northwest, Washington, DC, two zero five zero zero"),
            ("Turn onto Oak Rd. and stop at Elm Ln.", "Turn onto Oak Road and stop at Elm Lane."), ("5th Ave and Main Blvd", "5th Avenue and Main Boulevard"),
            ("221B Baker St.", "two twenty one B Baker St."), ("405 Oak Dr.", "four oh five Oak Drive."), ("12345 N. Main St.", "one twenty three forty five North Main St."),
            ("Apt. 12, Ste. 400, Bldg. 7", "Apartment 12, Suite four hundred, Building 7"), ("apt. 3C", "apartment 3C"), ("Dept. of Health", "Department of Health"),
            ("Take I-35 N to exit 238B", "Take I 35 North to exit two thirty eight B"), ("US-183", "US one eighty three"), ("ext. 12", "extension 12"),
            ("We live in Tulsa, OH", "We live in Tulsa, Ohio"), ("Norman, OK 73071", "Norman, Oklahoma, seven three zero seven one"), ("35.4° N, 97.5° W", "35.4° North, 97.5° West"),
            ("He lives on Oak Dr. in town", "He lives on Oak Drive in town"), ("It is on Main St.", "It is on Main Street."), ("I live on St. Marks Pl.", "I live on St. Marks Place."), ("Take I-95 to the 101.", "Take I 95 to the one oh one."), ("get on the 405 north", "get on the four oh five north"),
            ("S. Dakota", "South Dakota"), ("winds NW at 10 mph", "winds Northwest at 10 mph")]);
        same(&["You are apt to slip.", "on Mount St. Helens", "We went to see Dr. Lee", "from the 200 or so", "to the 120 guests", "to St. Louis", "the 300", "on the 15", "Sing Ave Maria", "Hello, OK", "Yes, VA benefits", "Sorry, LA is far", "Ask Dr. Smith", "I ran 5 N", "E. coli", "S. Truman", "It costs $1600", "In 1809, Main came", "Plan B is fine", "I am 35"]);
    }
    #[test]
    fn a_number_that_is_a_name_is_said_in_pairs() {
        check(&[("Boeing 747", "Boeing seven forty seven"), ("Highway 101", "Highway one oh one"), ("Room 1204", "Room twelve oh four"), ("the RTX 4090", "the RTX forty ninety"),
            ("Flight AA1234", "Flight AA twelve thirty four"), ("a 1099 and a 1040", "a ten ninety nine and a ten forty"), ("a 529 plan", "a five twenty nine plan"), ("403(b)", "four oh three b"),
            ("two AA batteries and AAAs", "two double A batteries and triple As"), ("yes/no and he/she", "yes or no and he or she"), ("2x/day", "2 times a day"),
            ("a 12V battery at 110V.", "a 12 volt battery at 110 volts."), ("a 60W bulb", "a 60 watt bulb"), ("a 48MP camera", "a 48 megapixel camera"), ("My flight is UA 1234.", "My flight is UA twelve thirty four."),
            ("my W-2s and a 401k", "my W-twos and a 401k"), ("$12.50 pp.", "$12.50 per person."), ("a 1480 on the SAT", "a fourteen eighty on the SAT"), ("2 T. oil", "2 tbsp. oil"),
            ("2x4s and 2x6s", "2 by fours and 2 by sixes"), ("10k steps", "10 thousand steps"), ("100K miles", "100 thousand miles"), ("It pays 200k.", "It pays 200 thousand."), ("about 10k", "about 10 thousand"),
            ("v2.0.1 fixes it", "version 2 point 0 point 1 fixes it"), ("192.168.1.1", "192 dot 168 dot 1 dot 1"), ("Psalm 23:1", "Psalm 23, verse 1"), ("7-3=4", "7 minus 3=4"), ("$10-15 each", "10 to 15 dollars each"), ("$1.5-2 million", "1.5 to 2 million dollars"), ("$10-15k", "10 to 15 thousand dollars"), ("3rd-5th grade", "3rd to 5th grade"), ("6:30-7", "6:30 to 7"), ("I-405 S", "I four oh five South")]);
        same(&["Room 12", "He is in AA.", "and/or", "N/A", "either/or", "BA 250", "win/loss", "a 5K run", "a 10k race", "14k gold", "a 4K TV", "form 1000", "flight 100 miles long", "1,040 people", "1040 people", "Mark 10:30", "John 3:16", "3.14", "2x4", "a 3-2 win", "room for 200 people", "Unit 5", "$1.50-2", "a $5-off coupon", "$5"]);
    }
    #[test]
    fn days_and_hours() {
        check(&[("Mon-Fri 9-5, closed Sun.", "Monday to Friday 9 to 5, closed Sunday."), ("Open Mon.-Fri., 8-6; Sat 10-2.", "Open Monday to Friday, 8 to 6; Sat 10 to 2."), ("open 8-6", "open 8 to 6"),
            ("Weds. off", "Wednesday off"), ("there Sat. at 5", "there Saturday at 5"), ("read it by Sun.", "read it by Sunday."), ("every Sat we go", "every Saturday we go"), ("at 8 PM ET", "at 8 PM Eastern")]);
        same(&["won Sunday 21-17", "a Sunday 3-2 win", "won Sunday 3-2", "the wind and Sun", "I Sat down.", "on Sun Street", "between 9-5"]);
    }
    #[test]
    fn short_words_are_said_in_full() {
        check(&[("e.g., a pan", "for example, a pan"), ("i.e. now", "that is now"), ("approx. 5 min. incl. tax", "approximately 5 min. including tax"), ("max. 10, min. 2, avg. 6", "maximum 10, minimum 2, average 6"),
            ("pp. 5 and ch. 3", "pages 5 and chapter 3"), ("Sgt. Lee and Gen. Smith", "Sergeant Lee and General Smith"), ("She has a Ph.D.", "She has a P H D."), ("a PhD in art", "a P H D in art"),
            ("1 pt. cream, 2 qts. stock, 1 pkg. yeast", "1 pint cream, 2 quarts stock, 1 package yeast"), ("6 mo. old", "6 months old"), ("won by 3 pts", "won by 3 points"), ("a 12 pt font", "a 12 point font"),
            ("10 sq ft", "10 square feet"), ("$5 per sq. ft.", "$5 per square foot."), ("3 cu. ft. of soil", "3 cubic feet of soil"), ("6 ft 2 in", "6 ft 2 inches"), ("a B- and a C-.", "a B minus and a C minus."),
            ("Sammy Davis Jr. sang", "Sammy Davis Junior sang"), ("Martin Luther King Jr. Blvd.", "Martin Luther King Junior Boulevard."), ("1/2 price", "half price"), ("No. 1 and no. 2", "No. 1 and number 2"),
            ("# of people", "number of people"), ("the no. 7 bus", "the number 7 bus"), ("I love you! :) <3", "I love you!  "), ("a 12\" pizza", "a 12 inch pizza"), ("Btw, it works", "By the way, it works"), ("est. 1998", "established 1998"), ("est. 20 min", "estimated 20 min"), ("M&Ms", "M and M's"), ("No. of guests", "Number of guests"), ("an 1,800 sq ft home", "an 1,800 square foot home"), ("in lbs", "in pounds"), ("5 lbs", "5 lbs"), ("60fps", "60 frames per second")]);
        same(&["I said no. 7 came.", "Rest 10 min. 2 more sets.", "Gen Z", "a med student", "less than <3 minutes", "\"I have 5\" he said", "It is 12\" wide", "a CF card", "blood type B", "vitamin D-rich", "I am the max.", ""]);
    }
}
