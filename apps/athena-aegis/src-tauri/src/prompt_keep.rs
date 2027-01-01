//! KEPT-PROMPT-1: what her brain has read of her own instructions is kept on
//! this device, so the next start takes it from the disk.
//!
//! On a PC without a strong graphics card she read about 2,000 tokens of
//! instructions at every start, 10 to 60 seconds, and a question asked
//! meanwhile waited for it. The engine can write down the state it has after
//! reading (about 230 MB for the 4B) and load it in a moment.
//!
//! Kept is only the part before the first thing that changes: her
//! instructions and her tools. The local time, the owner's notes and the talk
//! come after it and never go into the file. One file is kept, named after the
//! words, the model and the engine it belongs to, so another version of any of
//! them never finds it. Whatever goes wrong here only leaves the start as slow
//! as it was.
use serde_json::{json, Value};
use sha2::{Digest, Sha256};
use std::path::{Path, PathBuf};
use std::time::{Duration, Instant};

/// Reading that takes no longer than this, as with a graphics card, is not worth the place on the disk.
const WORTH_KEEPING: Duration = Duration::from_secs(4);
/// Fewer tokens than this are read at once anyway.
const FEWEST_TOKENS: usize = 300;
/// A big brain's state can take more than it is worth.
const LARGEST: u64 = 400 * 1024 * 1024;
/// So much stays free on the disk.
const SPARE: u64 = 4 * 1024 * 1024 * 1024;

/// Where the engine may write. None where a path with other letters than
/// ASCII could keep the engine from starting at all.
pub fn folder(cache: &Path) -> Option<PathBuf> {
    let dir = cache.join("read-before");
    (dir.to_str()?.is_ascii() && std::fs::create_dir_all(&dir).is_ok()).then_some(dir)
}

/// How many tokens both begin with.
fn shared(one: &[i64], other: &[i64]) -> usize {
    one.iter().zip(other).take_while(|(a, b)| a == b).count()
}

fn name_for(brain: &str, context: usize, tokens: &[i64]) -> String {
    let mut hash = Sha256::new();
    hash.update(format!("1 {brain} {context} {}", crate::expected_artifact_hash("runtime_sha256").unwrap_or_default()));
    for token in tokens { hash.update(token.to_le_bytes()); }
    format!("{}.kept", hash.finalize().iter().take(16).map(|b| format!("{b:02x}")).collect::<String>())
}

/// A day and a part of it that `moment` does not begin with.
pub fn other_moment(moment: &str) -> &'static str {
    if moment.starts_with('M') { "Friday 1 January 2021, night" } else { "Monday 1 January 2021, night" }
}

pub struct Engine<'a> { pub client: &'a reqwest::Client, pub root: &'a str, pub key: Option<&'a str> }
impl Engine<'_> {
    async fn ask(&self, path: &str, body: &Value) -> Option<Value> {
        // Her own engine on this device and nothing else.
        if !self.root.starts_with("http://127.0.0.1:") { return None; }
        let mut call = self.client.post(format!("{}{path}", self.root)).json(body);
        if let Some(key) = self.key { call = call.bearer_auth(key); }
        let answer = call.send().await.ok()?;
        if !answer.status().is_success() { return None; }
        answer.json().await.ok()
    }
    async fn tokens(&self, body: &Value) -> Option<Vec<i64>> {
        let prompt = self.ask("/apply-template", body).await?["prompt"].as_str()?.to_owned();
        let told = self.ask("/tokenize", &json!({"content": prompt, "add_special": true, "parse_special": true})).await?;
        told["tokens"].as_array()?.iter().map(Value::as_i64).collect()
    }
}

/// What is hers alone in a first message, and the file it is kept in.
pub struct Own { tokens: Vec<i64>, name: String }
/// `body` is the request of a first message, `other` the same one at another
/// time of day: what both begin with changes with nothing the owner says.
pub async fn own(engine: &Engine<'_>, brain: &str, context: usize, body: &Value, other: &Value) -> Option<Own> {
    let (one, two) = (engine.tokens(body).await?, engine.tokens(other).await?);
    let count = shared(&one, &two);
    if count < FEWEST_TOKENS || count >= one.len() { return None; }
    let tokens = one[..count].to_vec();
    Some(Own { name: name_for(brain, context, &tokens), tokens })
}
/// Take it from the disk. What does not load is thrown away.
pub async fn load(engine: &Engine<'_>, dir: &Path, own: &Own) -> bool {
    let file = dir.join(&own.name);
    if !file.is_file() { return false; }
    let back = engine.ask("/slots/1?action=restore", &json!({"filename": own.name})).await;
    let whole = back.and_then(|b| b["n_restored"].as_u64()) == Some(own.tokens.len() as u64);
    if !whole { let _ = std::fs::remove_file(&file); }
    whole
}
/// Read it now, and keep it where reading takes long.
pub async fn read_and_keep(engine: &Engine<'_>, dir: &Path, own: &Own) -> Option<()> {
    let (tokens, file) = (&own.tokens, dir.join(&own.name));
    let began = Instant::now();
    engine.ask("/completion", &json!({"prompt": tokens, "n_predict": 0, "id_slot": 1, "cache_prompt": true})).await?;
    if began.elapsed() < WORTH_KEEPING || fs4::available_space(dir).map_or(true, |free| free < SPARE) { return Some(()); }
    for old in std::fs::read_dir(dir).ok()?.flatten() {
        if old.path().extension().is_some_and(|e| e == "kept" || e == "new") { let _ = std::fs::remove_file(old.path()); }
    }
    let new = "state.new";
    let kept = engine.ask("/slots/1?action=save", &json!({"filename": new})).await.and_then(|b| b["n_saved"].as_u64()) == Some(tokens.len() as u64);
    let path = dir.join(new);
    if kept && std::fs::metadata(&path).is_ok_and(|m| m.len() <= LARGEST) { let _ = std::fs::rename(&path, &file); } else { let _ = std::fs::remove_file(&path); }
    Some(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn a_file_belongs_to_one_brain_and_one_text() {
        let name = name_for("qwen3.5-4b", 16_384, &[1, 2, 3]);
        assert_eq!(name, name_for("qwen3.5-4b", 16_384, &[1, 2, 3]));
        assert!(name.ends_with(".kept") && name.is_ascii() && !name.contains(['/', '\\']));
        for other in [name_for("qwen3.5-9b", 16_384, &[1, 2, 3]), name_for("qwen3.5-4b", 8_192, &[1, 2, 3]), name_for("qwen3.5-4b", 16_384, &[1, 2, 4])] { assert_ne!(name, other); }
        assert_eq!(shared(&[5, 6, 7, 8], &[5, 6, 9, 8]), 2);
        assert_eq!(shared(&[5, 6], &[5, 6, 9]), 2);
    }
    #[test]
    fn the_other_moment_differs_from_its_first_letter() {
        for day in ["Monday 4 January 2027, morning", "Friday 1 January 2027, night", "Sunday 3 January 2027, evening"] { assert_ne!(day.chars().next(), other_moment(day).chars().next()); }
    }
    #[test]
    fn a_folder_with_other_letters_is_not_used() {
        let dir = std::env::temp_dir().join(format!("keep-{}", std::process::id()));
        assert!(folder(&dir).is_some_and(|d| d.is_dir()));
        assert!(folder(&dir.join("Jürgen")).is_none());
        let _ = std::fs::remove_dir_all(dir);
    }
}
