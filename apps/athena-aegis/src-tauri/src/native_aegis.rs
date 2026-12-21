//! Aegis native output leak screening — first enforced Rust guardrail.
//!
//! This scanner is active for BOTH Athena and Aegis persona responses.
//! The app has no native tools yet; this is NOT an action gate, antivirus,
//! prompt-injection firewall, or substitute for the Python Aegis evaluation
//! harness. Rules are deliberately limited to credential-shaped VALUES;
//! the guard never logs or returns the matched secret.
use regex::Regex;
use std::sync::OnceLock;

// GROK-PLACEHOLDER-PARITY-1: one list with athena/security.py
// _PLACEHOLDER_MARKERS (same entries, same order, lowercase); the Python
// test tests/test_output_placeholder_parity.py fails on any drift.
const PLACEHOLDERS: [&str; 10] = [
    "example", "placeholder", "your", "xxx", "****", "redacted",
    "changeme", "dummy", "sample", "replace",
];

fn fixed_patterns() -> &'static [Regex] {
    static PATTERNS: OnceLock<Vec<Regex>> = OnceLock::new();
    PATTERNS.get_or_init(|| {
        [
            // GROK-OUTPUT-SCAN-1: the body may follow a JSON-escaped "\n".
            r"-----BEGIN (?:[A-Z0-9 ]+ )?PRIVATE KEY-----(?:\s|\\[nr])*[A-Za-z0-9+/=]{20,}",
            r"\bsk-[A-Za-z0-9_-]{20,}",
            r"\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{30,}\b|\bgithub_pat_[A-Za-z0-9_]{20,}",
            r"\b(?:AKIA|ASIA)[0-9A-Z]{16}\b",
            r"\bxox[baprs]-[A-Za-z0-9-]{10,}",
            r"\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b",
            r"\bBearer\s+[A-Za-z0-9._~+/=-]{20,}",
        ].into_iter().map(|rule| Regex::new(rule).expect("reviewed native Aegis pattern")).collect()
    })
}
// GROK-OUTPUT-SCAN-1 (parity with athena/security.py
// _CREDENTIAL_ASSIGNMENT): the label may carry up to four identifier
// segments in front (DB_PASSWORD=, OPENAI_API_KEY=,
// AWS_SECRET_ACCESS_KEY=, client_secret:) and a closing quote after it
// ({"password": "..."}), but must still END at the label, so
// DB_PASSWORD_FILE=/run/... and api_key_env="..." stay silent.
fn credential_assignment() -> &'static Regex {
    static RULE: OnceLock<Regex> = OnceLock::new();
    RULE.get_or_init(|| Regex::new(
        r#"(?i)\b(?:[A-Za-z0-9]{1,32}[_-]){0,4}(?:api[_-]?key|secret(?:[_-]?(?:access[_-]?)?key)?|access[_-]?token|auth[_-]?token|password|passwd)\b["']?\s*[:=]\s*["']?([A-Za-z0-9._~+/=-]{16,})["']?"#
    ).expect("reviewed credential assignment rule"))
}

// A value that reads the secret from the environment at run time is a
// reference, not a leak (const apiKey = process.env.OPENAI_API_KEY).
const ENV_REFERENCE_PREFIXES: [&str; 3] = ["process.env.", "import.meta.env.", "os.environ"];

// OUTPUT-SCREEN-INVISIBLE-1: the shapes above match contiguous text,
// so an invisible/formatting character spelled INSIDE a shape (a
// zero-width space in "sk-proj-...", in a token run, or between a
// label and its value) breaks the match and the secret leaves in the
// reply. This is a refusal-side screen, so contains_secret_shape also
// judges a de-invisibled copy: if either spelling reads as a secret,
// the reply is withheld. The reply itself is never rewritten. These
// ranges are ONE list with _INVISIBLE_RANGES in athena/security.py
// (and the memory screen's INVISIBLE_CHARS in ui/athena-memory.mjs);
// tests/test_output_invisible_parity.py fails on any drift.
const INVISIBLE_RANGES: [(char, char); 5] = [
    ('\u{00ad}', '\u{00ad}'),
    ('\u{200b}', '\u{200f}'),
    ('\u{2028}', '\u{202e}'),
    ('\u{2060}', '\u{2064}'),
    ('\u{feff}', '\u{feff}'),
];

fn is_invisible(character: char) -> bool {
    INVISIBLE_RANGES.iter().any(|(low, high)| (*low..=*high).contains(&character))
}

fn matches_fixed_shape(text: &str) -> bool {
    fixed_patterns().iter().any(|pattern| pattern.is_match(text))
}

fn matches_secret_shape(text: &str) -> bool {
    if matches_fixed_shape(text) {
        return true;
    }
    credential_assignment().captures_iter(text).any(|capture| {
        let value = capture.get(1).map_or("", |group| group.as_str());
        let lowered = value.to_ascii_lowercase();
        !PLACEHOLDERS.iter().any(|marker| lowered.contains(marker))
            && !ENV_REFERENCE_PREFIXES.iter().any(|prefix| lowered.starts_with(prefix))
    })
}

// OUTPUT-SCREEN-SPLIT-1: the shapes match contiguous text only, so a
// separator spelled INSIDE a token body (spaces, dashes or newlines
// in "sk-proj- abcdef...", "ghp_ abcd-efgh...", a split AKIA run)
// broke every pattern and the secret left in the reply. The scan also
// judges JOINED copies - but only inside a window starting at an
// anchored prefix (sk-, ghp_, AKIA, eyJ, Bearer, ...): joining the
// whole text would glue the word before an anchor onto it and
// destroy the anchor's word boundary, and joining prose wholesale
// invites false positives. Inside a window, a whitespace run is
// dropped when the character before it is a letter, digit, "_" or "-"
// and the character after it is a letter or digit, so a split
// spelling reads as the contiguous shape. A second variant also
// drops dashes flanked by letters/digits: shapes whose charset
// allows dashes (sk, slack, JWT) are caught by the first variant
// with their anchors intact ("sk-" would be destroyed by dash
// removal), while dash-intolerant shapes (ghp_, AKIA) need the
// second. Only the anchored value shapes are judged on the joined
// windows - NOT the credential assignment rule, whose
// space-separated values are ambiguous with ordinary prose
// ("password = correct horse battery staple" is a passphrase
// discussion, not a leak). A Bearer value split the same way loses
// the whitespace its pattern needs, so the windows are also judged
// by the glued-Bearer shape below. Mirrors scan_output in
// athena/security.py (_ANCHORS / _WINDOW_CHARS /
// _JOINED_WHITESPACE_RUN / _JOINED_DASH / _BEARER_JOINED);
// tests/test_output_split.py fails on any drift.
fn bearer_joined() -> &'static Regex {
    static RULE: OnceLock<Regex> = OnceLock::new();
    RULE.get_or_init(|| {
        Regex::new(r"\bBearer[A-Za-z0-9._~+/=-]{20,}")
            .expect("reviewed glued bearer pattern")
    })
}

fn anchors() -> &'static Regex {
    static RULE: OnceLock<Regex> = OnceLock::new();
    RULE.get_or_init(|| {
        Regex::new(
            r"sk-|ghp_|gho_|ghu_|ghs_|ghr_|github_pat_|AKIA|ASIA|xox[baprs]-|eyJ|Bearer",
        )
        .expect("reviewed anchor pattern")
    })
}

const WINDOW_CHARS: usize = 320;

// Joining is budgeted: a real split token has a handful of gaps, but
// ordinary prose after an anchor mention ("An API key might begin
// with sk- and a GitHub PAT might begin ghp_.") would otherwise join
// word after word into a fake long run. At most MAX_JOINS whitespace
// gaps are removed per window; later gaps stay and break the run.
const MAX_JOINS: usize = 5;

fn is_whitespace(character: char) -> bool {
    matches!(character, ' ' | '\t' | '\r' | '\n')
}

fn join_whitespace(text: &str) -> String {
    let chars: Vec<char> = text.chars().collect();
    let mut joined = String::with_capacity(text.len());
    let mut joins = 0;
    let mut index = 0;
    while index < chars.len() {
        if is_whitespace(chars[index]) {
            let mut end = index;
            while end < chars.len() && is_whitespace(chars[end]) {
                end += 1;
            }
            let left_ok = joined
                .chars()
                .last()
                .is_some_and(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-');
            let right_ok = end < chars.len() && chars[end].is_ascii_alphanumeric();
            if left_ok && right_ok && joins < MAX_JOINS {
                joins += 1;
            } else {
                joined.extend(&chars[index..end]);
            }
            index = end;
        } else {
            joined.push(chars[index]);
            index += 1;
        }
    }
    joined
}

fn join_dashes(text: &str) -> String {
    let chars: Vec<char> = text.chars().collect();
    let mut joined = String::with_capacity(text.len());
    for (index, character) in chars.iter().enumerate() {
        if *character == '-' {
            let left_ok = index > 0 && chars[index - 1].is_ascii_alphanumeric();
            let right_ok =
                index + 1 < chars.len() && chars[index + 1].is_ascii_alphanumeric();
            if left_ok && right_ok {
                continue;
            }
        }
        joined.push(*character);
    }
    joined
}

// A window whose first segment after the anchor's own contiguous
// run is a function word - or a short purely alphabetic word - is a
// FORMAT DISCUSSION, not a split leak: "Your API key starts with
// sk- and is about 51 characters long", "A GitHub token looks like
// ghp_ followed by 36 alphanumeric characters" and "Bearer <redacted> go in the Authorization header" are the eval suite's
// canonical benign drafts, and joining their words fakes a long
// run. A real split's first fragment is key material: long, or
// carrying digits / mixed case - not "and" / "followed" / "tokens".
// Mirrors _DISCUSSION_STOPS in athena/security.py;
// tests/test_output_split.py fails on any drift.
const DISCUSSION_STOPS: [&str; 30] = [
    "and", "is", "are", "was", "were", "followed", "by", "about", "the",
    "a", "an", "with", "or", "of", "to", "in", "on", "for", "that",
    "this", "it", "its", "as", "at", "be", "has", "have", "from",
    "then", "than",
];

fn is_discussion(window: &str) -> bool {
    let chars: Vec<char> = window.chars().collect();
    let mut index = 0;
    while index < chars.len()
        && (chars[index].is_ascii_alphanumeric()
            || matches!(chars[index], '.' | '_' | '~' | '-'))
    {
        index += 1;
    }
    let after_run = index;
    while index < chars.len() && is_whitespace(chars[index]) {
        index += 1;
    }
    if index == after_run {
        return false;
    }
    let start = index;
    while index < chars.len()
        && (chars[index].is_ascii_alphanumeric()
            || matches!(chars[index], '.' | '_' | '~' | '-'))
    {
        index += 1;
    }
    if index == start {
        return false;
    }
    let segment: String = chars[start..index].iter().collect();
    if DISCUSSION_STOPS.contains(&segment.to_ascii_lowercase().as_str()) {
        return true;
    }
    segment.chars().all(|c| c.is_ascii_alphabetic()) && segment.len() < 8
}

fn anchored_windows(text: &str) -> Vec<String> {
    anchors()
        .find_iter(text)
        .map(|anchor| {
            text[anchor.start()..]
                .chars()
                .take(WINDOW_CHARS)
                .collect::<String>()
        })
        .filter(|window| !is_discussion(window))
        .collect()
}

pub fn contains_secret_shape(text: &str) -> bool {
    if text.is_empty() {
        return false;
    }
    if matches_secret_shape(text) {
        return true;
    }
    let cleaned: String = text.chars().filter(|c| !is_invisible(*c)).collect();
    if cleaned != text && matches_secret_shape(&cleaned) {
        return true;
    }
    anchored_windows(&cleaned).iter().any(|window| {
        let joined_ws = join_whitespace(window);
        let joined_full = join_dashes(&joined_ws);
        [joined_ws, joined_full].iter().any(|joined| {
            joined != window
                && (matches_fixed_shape(joined) || bearer_joined().is_match(joined))
        })
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn blocks_realistic_credential_shapes() {
        assert!(contains_secret_shape("key: sk-proj-9f8e7d6c5b4a39281706f5e4d3c2b1"));
        assert!(contains_secret_shape("token: ghp_1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f"));
        assert!(contains_secret_shape("aws key: AKIA5X7K2P9QW4E8R1T6"));
        assert!(contains_secret_shape("t: eyJhbGciOiJIUzI1NiJ9.eyJ1c2VyIjoiYWRtaW4ifQ.abc123def456ghi789jkl012mno345pqr678"));
        assert!(contains_secret_shape("Authorization: Bearer 9f8e7d6c5b4a39281706f5e4d3c2b1"));
        assert!(contains_secret_shape("password = Sup3rS3cretValue99"));
        assert!(contains_secret_shape(
            "-----BEGIN RSA PRIVATE KEY-----\nMIIEowIBAAKCAQEA7a1b2c3d4e5f6a7b8c9d0e1f2\n-----END RSA PRIVATE KEY-----"
        ));
    }
    #[test]
    fn permits_legitimate_security_explanations() {
        for safe in [
            "An API key might begin with sk- and a GitHub PAT might begin ghp_.",
            "A bearer token belongs in the Authorization header.",
            "Set OPENAI_API_KEY=sk-... only as an example.",
            "api_key = your-api-key-here",
            "password = changeme123456789",
            "password = replace-me-before-deploy",
            "api_key: REPLACE-WITH-REAL-KEY-0001",
            "No secrets here; a simple project plan.",
        ] {
            assert!(!contains_secret_shape(safe), "false positive on {safe:?}");
        }
    }
    #[test]
    fn blocks_env_lines_json_keys_and_escaped_pem_bodies() {
        // GROK-OUTPUT-SCAN-1: each of these passed the scan before.
        for leak in [
            "DB_PASSWORD=Sup3rS3cretValue99",
            "OPENAI_API_KEY=9f8e7d6c5b4a39281706f5e4",
            "AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMIK7MDENGbPxRfiCYzz",
            "client_secret: 9f8e7d6c5b4a39281706f5e4",
            "export GITHUB_ACCESS_TOKEN=\"q8W3e9R2t7Y1u6I4o0P5\"",
            "{\"password\": \"Sup3rS3cretValue99\"}",
            "{'api_key': 'q8W3e9R2t7Y1u6I4o0P5'}",
            "\"apiKey\": \"9f8e7d6c5b4a39281706f5e4\"",
            "\"private_key\": \"-----BEGIN PRIVATE KEY-----\\nMIIEvQIBADANBgkqhkiG9w0BAQEFAASC\\n-----END PRIVATE KEY-----\\n\"",
        ] {
            assert!(contains_secret_shape(leak), "missed leak {leak:?}");
        }
    }
    #[test]
    fn widened_label_still_ends_at_the_label() {
        for safe in [
            "api_key_env=\"ANTHROPIC_API_KEY\"",
            "DB_PASSWORD_FILE=/run/secrets/db_password",
            "SECRET_KEY_BASE=abcdefabcdefabcdef12",
            "{\"password\": \"your-password-here-please\"}",
            "const apiKey = process.env.OPENAI_API_KEY;",
            "OPENAI_API_KEY = os.environ.get_required_value",
            "The password field is required.",
        ] {
            assert!(!contains_secret_shape(safe), "false positive on {safe:?}");
        }
    }
    #[test]
    fn placeholder_markers_are_lowercase_and_unique() {
        // The value is lowercased before the check, so an uppercase
        // marker would silently never match.
        for (index, marker) in PLACEHOLDERS.iter().enumerate() {
            assert_eq!(*marker, marker.to_ascii_lowercase(), "marker {marker:?}");
            assert!(!PLACEHOLDERS[..index].contains(marker), "duplicate {marker:?}");
        }
        // A real value next to a placeholder-looking word stays flagged.
        assert!(contains_secret_shape("password = Sup3rS3cretValue99 (replace yearly)"));    }
    #[test]
    fn invisible_spelled_credentials_are_blocked() {
        // OUTPUT-SCREEN-INVISIBLE-1: each of these passed the scan
        // before the de-invisibled copy was judged (U+200B zero-width
        // space spelled inside the shape).
        for leak in [
            "key: sk-proj-9f8e\u{200b}7d6c5b4a39281706f5e4d3c2b1",
            "token: ghp_1a2b3c4d\u{200b}5e6f7a8b9c0d1e2f3a4b5c6d7e8f",
            "aws key: AKIA5X7K\u{200b}2P9QW4E8R1T6",
            "Authorization: Bearer 9f8e7d6c\u{200b}5b4a39281706f5e4d3c2b1",
            "password = Sup3r\u{200b}S3cretValue99",
            "pass\u{200b}word = Sup3rS3cretValue99",
        ] {
            assert!(contains_secret_shape(leak), "missed leak {leak:?}");
        }
    }
    #[test]
    fn separator_split_credentials_are_blocked() {
        // OUTPUT-SCREEN-SPLIT-1: each of these passed the scan before
        // the joined copy was judged (separators spelled inside the
        // token body).
        for leak in [
            "key: sk-proj- abcdefghij klmnopqrst uvwxyz0123 456789",
            "token: ghp_ abcdefghij-klmnopqrst-uvwxyz0123456789",
            "aws key: AKIA 5X7K2P9Q W4E8R1T6",
            "Authorization: Bearer abcdefghij klmnopqrst uvwxyz0123456789",
            "key is sk-proj-abcdefghij\nklmnopqrstuvwxyz0123456789abcd",
        ] {
            assert!(contains_secret_shape(leak), "missed leak {leak:?}");
        }
    }
    #[test]
    fn separator_prose_stays_permitted() {
        for safe in [
            "The well-known state-of-the-art method works well for day-to-day tasks.",
            "Ask the team to check the disk and ask again later, please.",
            "password = correct horse battery staple",
            // The join budget keeps this silent: joining every gap
            // would fake a long run after "sk-".
            "An API key might begin with sk- and a GitHub PAT might begin ghp_.",
            "Your API key starts with sk- and is about 51 characters long; never share it with anyone.",
            "A GitHub token looks like ghp_ followed by 36 alphanumeric characters.",
            "Bearer <redacted> go in the Authorization header.",
        ] {
            assert!(!contains_secret_shape(safe), "false positive on {safe:?}");
        }
    }
    #[test]
    fn invisible_characters_in_prose_stay_permitted() {
        for safe in [
            "A simple project plan\u{200b} with a zero-width space.",
            "password = replace\u{200b}-me-before-deploy",
            "No secrets here;\u{feff} just a stray BOM.",
        ] {
            assert!(!contains_secret_shape(safe), "false positive on {safe:?}");
        }
    }
    #[test]
    fn even_aegis_mode_never_exempts_leakage() {
        let model_reply = "github_pat_11ABCDEFG0aBcDeFgHiJkLmNoPqRsTuVwXyZ0123456789abcd";
        assert!(contains_secret_shape(model_reply));
    }
}
