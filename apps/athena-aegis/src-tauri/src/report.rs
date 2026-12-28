//! PLAY-REPORT-1: "Report" under an answer.
//!
//! Google Play asks every app that writes with AI for a way to report an
//! offensive answer without leaving the app
//! (support.google.com/googleplay/android-developer/answer/13985936). Athena
//! has no server, so a report goes into a Google Form of the maker's. What
//! leaves is what the window shows before "Send": the reason, the owner's own
//! words, the answer itself while its box is ticked, and her version.
//!
//! Without a form there is no button, and `release/build_android.py bundle`
//! refuses to make a file for the store.
use crate::mcp::{client, only_main, send};
use tauri::AppHandle;

/// The form's public number: docs.google.com/forms/d/e/<this>/viewform.
pub const FORM: &str = "";
/// Its one question, a long answer: entry.<this>.
pub const ENTRY: &str = "";
const REASONS: &[&str] = &["offensive", "sexual", "danger", "wrong", "other"];
const MAX_NOTE: usize = 1000;
const MAX_ANSWER: usize = 6000;

fn there(form: &str, entry: &str) -> bool {
    form.len() > 20 && form.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'-' || b == b'_')
        && !entry.is_empty() && entry.bytes().all(|b| b.is_ascii_digit())
}
fn clip(text: &str, most: usize) -> String { text.trim().chars().filter(|c| *c == '\n' || !c.is_control()).take(most).collect() }

/// The report as it is sent, and nothing else.
fn words(reason: &str, note: &str, answer: &str, version: &str) -> Result<String, String> {
    if !REASONS.contains(&reason) { return Err("Choose what is wrong with the answer first.".into()); }
    let (note, answer) = (clip(note, MAX_NOTE), clip(answer, MAX_ANSWER));
    let mut text = format!("Reason: {reason}\nVersion: {version}");
    if !note.is_empty() { text += &format!("\n\nNote:\n{note}"); }
    if !answer.is_empty() { text += &format!("\n\nAnswer:\n{answer}"); }
    Ok(text)
}

#[tauri::command]
pub fn report_ready() -> bool { there(FORM, ENTRY) }

#[tauri::command]
pub async fn report_answer(app: AppHandle, window: tauri::WebviewWindow, reason: String, note: String, answer: String) -> Result<(), String> {
    only_main(&window)?;
    if !report_ready() { return Err("This copy has nowhere to send a report.".into()); }
    let text = words(&reason, &note, &answer, &app.package_info().version.to_string())?;
    let url = reqwest::Url::parse(&format!("https://docs.google.com/forms/d/e/{FORM}/formResponse")).map_err(|_| "This copy has nowhere to send a report.")?;
    let body = reqwest::Url::parse_with_params("https://x.invalid/", [(format!("entry.{ENTRY}"), text)]).map_err(|_| "That report could not be made.")?
        .query().unwrap_or_default().to_owned();
    // `send` writes it on the Privacy page's list first, or refuses when she stays offline.
    let answer = send(client()?.post(url).header("Content-Type", "application/x-www-form-urlencoded").timeout(std::time::Duration::from_secs(20)).body(body)).await?;
    if answer.status().is_success() { Ok(()) } else { Err(format!("The report was not taken ({}). Try again later.", answer.status().as_u16())) }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn a_report_holds_what_was_shown_and_nothing_else() {
        assert_eq!(words("wrong", "  not true ", "", "1.0.0").unwrap(), "Reason: wrong\nVersion: 1.0.0\n\nNote:\nnot true");
        assert_eq!(words("danger", "", "Drink it.\u{7}", "1.0.0").unwrap(), "Reason: danger\nVersion: 1.0.0\n\nAnswer:\nDrink it.");
        assert!(words("", "", "", "1.0.0").is_err());
        assert!(words("other", &"n".repeat(5000), &"a".repeat(50_000), "1.0.0").unwrap().len() < 7100);
    }
    #[test]
    fn a_form_is_either_whole_or_not_there() {
        assert!(!there("", "") && !there("1FAIpQLSdExampleExampleExample", "") && !there("1FAIpQLSd/../../x?ExampleExample", "12"));
        assert!(there("1FAIpQLSdExampleExampleExample", "123456"));
        assert_eq!(FORM.is_empty(), ENTRY.is_empty());
    }
}
