//! APP-STREAM-1: live token streaming that never shows ungated text.
//!
//! The non-streaming path (`reply_text::local_reply`) only ever renders a
//! reply after the Aegis output scan has passed the WHOLE text. Streaming
//! keeps that property for every character that reaches the screen:
//!
//! * The Aegis secret scan runs on the whole accumulated reply (content
//!   AND reasoning) on every delta. A hit ends the stream with the same
//!   "withheld" error as the non-streaming path, and the UI discards
//!   everything it showed for that reply.
//! * Text is released only up to a whitespace boundary that sits at least
//!   `HOLD_BYTES` behind the newest token. Every credential shape the scan
//!   knows is detected within far fewer bytes than that once it starts,
//!   and a single unbroken token (a `ghp_...` run whose rule needs a word
//!   boundary) is never split, so no part of a secret can be released
//!   before the scan sees it complete.
//! * Reasoning never streams as the answer: a leading `<think>` block is
//!   held until it closes, split-out `reasoning_content` is never
//!   released, and the rare injected-open-tag shape (the reply starts
//!   inside the reasoning and a later `</think>` + newline ends it) emits
//!   a `Reset` so the UI drops the draft and starts again after the tag.
//! * The final answer is computed by `reply_text::local_reply` on the
//!   assembled reply, exactly like the non-streaming path, and replaces
//!   the streamed draft.
//!
//! Std + the existing scan/strip modules only, so the rules are unit
//! tested without a model or a WebView.

use serde_json::{json, Value};

/// Minimum distance (bytes) between released text and the newest token.
/// The longest minimal detectable span among the native Aegis rules is
/// well under 64 bytes from the start of a secret VALUE; 96 adds margin.
pub const HOLD_BYTES: usize = 96;

/// One instruction for the UI.
#[derive(Debug, PartialEq, Clone)]
pub enum GateEvent {
    /// The model is producing reasoning; nothing is released yet.
    Reasoning,
    /// Newly released, gate-passed answer text (append to the draft).
    Delta(String),
    /// Drop the draft: what was shown turned out to be reasoning.
    Reset,
}

#[derive(Default)]
pub struct StreamGate {
    content: String,
    reasoning: String,
    /// Bytes of the current answer view already released.
    released: usize,
    /// Byte offset in `content` where the answer view starts.
    answer_start: usize,
    reasoning_announced: bool,
    injected_close_seen: bool,
    finish_reason: Option<String>,
    /// OWN-WORDS-1: how the app's own line under the question begins, and
    /// whether the answer began to read out her instructions.
    pub hint: Option<String>,
    pub recited: bool,
    /// OWN-WORDS-2: what the owner asked, in small letters and without the
    /// app's own line under it; whether they asked for something that says
    /// one thing many times; whether the answer ended because it started over;
    /// whether a sentence about her instructions was left out; and where
    /// nothing may be shown yet.
    question: String,
    may_repeat: bool,
    pub enough: bool,
    left_out: bool,
    hold: Option<usize>,
    /// SAME-AGAIN-1: her answer before this one, while this one still reads
    /// the same, and whether it turned out to be that answer once more.
    last: Option<String>,
    pub again: bool,
    /// APP-AGENT-1: streamed tool-call fragments, by index.
    tool_calls: Vec<(String, String, String)>,
}

/// One tool call the model asked for: (id, name, JSON arguments text).
#[derive(Debug, PartialEq, Clone, serde::Serialize, serde::Deserialize)]
pub struct ToolCall {
    pub id: String,
    pub name: String,
    pub arguments: String,
}

/// How a finished stream ended.
#[derive(Debug, PartialEq)]
pub enum Finished {
    Answer(String),
    Tool(ToolCall),
}

const TOOL_OPEN: &str = "<tool_call>";
const TOOL_CLOSE: &str = "</tool_call>";

/// SAME-AGAIN-1: this many characters in a row just like the answer before are no
/// chance. A whole answer counts from `AGAIN_WHOLE` on: a short one may well be right twice.
const AGAIN: usize = 120;
const AGAIN_WHOLE: usize = 60;
/// Asks that rightly begin with the same words: to say it again, or to work on the text.
const ON_THE_TEXT: [&str; 46] = ["again", "repeat", "once more", "same", "rewrite", "reword", "rephrase", "shorter", "longer", "shorten", "add", "change", "make it", "make that",
    "fix", "correct", "replace", "remove", "without", "instead", "include", "translate", "continue", "go on", "finish", "edit", "format", "version", "list", "table",
    "nochmal", "noch mal", "noch einmal", "wiederhol", "kürzer", "länger", "otra vez", "de nuevo", "repite", "encore", "répète", "ancora", "ripeti", "de novo", "repita", "mais uma vez"];

const OPEN: [&str; 2] = ["<thinking>", "<think>"];
const CLOSE: [&str; 2] = ["</thinking>", "</think>"];

fn floor_boundary(text: &str, mut index: usize) -> usize {
    index = index.min(text.len());
    while index > 0 && !text.is_char_boundary(index) { index -= 1; }
    index
}

/// Where a list that repeats itself at the end was complete for the first
/// time: the same bullet five times, or the same few bullets four times over.
/// Only bullets count, since a song, code and a table may well repeat a line.
fn first_round(text: &str) -> Option<usize> {
    let whole = &text[..text.rfind('\n')? + 1];
    let mut at = whole.len();
    let mut bullets: Vec<(usize, &str)> = Vec::new(); // the end of each line and its words, last line first
    for line in whole.split_inclusive('\n').rev() {
        let words = line.trim();
        if !["- ", "* ", "\u{2022} "].iter().any(|dot| words.starts_with(dot)) { break; }
        bullets.push((at, words));
        at -= line.len();
    }
    (1..=8).find_map(|round| {
        let same = (0..bullets.len().saturating_sub(round)).take_while(|&i| bullets[i].1 == bullets[i + round].1).count();
        (same >= round * if round == 1 { 4 } else { 3 }).then(|| bullets[same].0)
    })
}

/// OWN-WORDS-2: where an answer begins to say again what it has just said,
/// and whether that second time is all there. A small model that has lost its
/// thread writes the same paragraphs once more, word for word, until it runs
/// out of room: seen on a real PC, two paragraphs seven times over.
///
/// Paragraphs of one line each count the second time, if they hold twelve
/// words or more. Anything with lines inside (a verse, a table) has to come
/// three times, since a song may well end on its chorus twice. `cut` says
/// that the answer ran out of room, so a second time that only began goes too.
fn said_again(answer: &str, done: bool, cut: bool) -> Option<(usize, bool)> {
    // Code may well hold the same line three times.
    if answer.contains("```") { return None; }
    let mut parts: Vec<(usize, &str)> = Vec::new();
    let mut at = 0;
    for piece in answer.split("\n\n") {
        let text = piece.trim();
        if !text.is_empty() { parts.push((at + piece.len() - piece.trim_start().len(), text)); }
        at += piece.len() + 2;
    }
    let closed = done || answer.ends_with("\n\n");
    // First the paragraphs that are finished, then the one still being written.
    let finished = if closed { None } else { again_in(&parts[..parts.len().saturating_sub(1)], true, false, false).filter(|found| found.1) };
    finished.or_else(|| again_in(&parts, closed, done, cut)).or_else(|| same_sentences(answer).map(|from| (from, true)))
}

fn again_in(parts: &[(usize, &str)], closed: bool, done: bool, cut: bool) -> Option<(usize, bool)> {
    let n = parts.len();
    let mut wait: Option<usize> = None;
    for period in 1..=4usize {
        for have in (1..=period).rev() {
            if n < period + have { continue; }
            let first = n - period - have;
            let block = &parts[first..first + period];
            if block.iter().map(|part| part.1.split_whitespace().count()).sum::<usize>() < 12 { continue; }
            if (0..have - 1).any(|j| parts[first + j].1 != parts[first + period + j].1) { continue; }
            let (last, model) = (parts[n - 1].1, parts[first + have - 1].1);
            let begun = model.starts_with(last) && (have > 1 || last.len() >= 16);
            if if closed && !cut { last != model } else { !begun } { continue; }
            let plain = block.iter().all(|part| !part.1.contains('\n'));
            let thrice = first >= period && (0..period).all(|j| parts[first - period + j].1 == parts[first + j].1);
            if !plain && !thrice { continue; }
            // The first time is where this round began, which may be further back.
            let mut began = first;
            while began > 0 && parts[began - 1].1 == parts[began - 1 + period].1 { began -= 1; }
            let from = parts[began + period].0;
            if closed && (cut || have == period && last == model) { return Some((from, true)); }
            if !done { wait = Some(wait.map_or(from, |earlier| earlier.min(from))); }
        }
    }
    wait.map(|from| (from, false))
}

/// The same sentence three times in a row, or the same two or three: the
/// answer ends after the first time. Bullets and table rows are left to
/// `first_round`, and short lines to songs.
fn same_sentences(answer: &str) -> Option<usize> {
    let mut from = answer.len().saturating_sub(2400);
    while !answer.is_char_boundary(from) { from -= 1; }
    let all: Vec<(usize, &str)> = crate::own_words::sentences(answer, from).into_iter()
        .filter(|&(_, _, finished)| finished).map(|(start, end, _)| (start, answer[start..end].trim())).collect();
    let n = all.len();
    (1..=3usize).find_map(|round| {
        if n < round * 3 { return None; }
        let block = &all[n - round * 3..n - round * 2];
        let listed = block.iter().any(|one| ["- ", "* ", "\u{2022} ", "|"].iter().any(|mark| one.1.starts_with(mark)));
        let weight = block.iter().map(|one| one.1.split_whitespace().count()).sum::<usize>();
        let long = block.iter().map(|one| one.1.len()).sum::<usize>();
        if listed || weight < 4 || long < 20 || round > 1 && block.iter().all(|one| one.1 == block[0].1) { return None; }
        (0..round * 2).all(|j| all[n - round * 3 + j].1 == all[n - round * 2 + j].1).then(|| all[n - round * 2].0)
    })
}

/// GOES-ROUND-1: where an answer stops saying anything new. Seen on a real
/// PC, 2026-12-23: asked for 300 words on how a lighthouse works, the small
/// model wrote 1,348. From the thirty-third paragraph on nearly every sentence
/// had stood there before ("The beam rotates. It creates a pattern. Ships
/// recognize this pattern."), and at the end seven paragraphs came round six
/// times. No two rounds stood next to each other the way `again_in` and
/// `same_sentences` look for, so all of it was shown and read aloud.
///
/// A sentence of three words or more, ended by a full stop, that the answer
/// has said before in the same words counts as said again. Six of them in a
/// row end the answer where the row began. A shorter row is held back while
/// it is written (`false`), from `shown` on, so nobody sees or hears a round
/// begin. A line of a list, a row of a table, a heading and a short "Yes."
/// end a row: a plan may well name the same exercise in every round.
const ROUND_SENTENCES: usize = 6;
fn goes_round(answer: &str, shown: usize) -> Option<(usize, bool)> {
    if answer.contains("```") { return None; }
    let mut seen = std::collections::HashSet::new();
    let (mut row, mut began): (usize, Vec<usize>) = (0, Vec::new());
    for (start, end, finished) in crate::own_words::sentences(answer, 0) {
        if !finished { break; }
        let piece = answer[start..end].trim();
        let listed = ["- ", "* ", "\u{2022} ", "|", "#", ">"].iter().any(|mark| piece.starts_with(mark))
            || piece.split_once(['.', ')']).is_some_and(|(number, rest)| !number.is_empty() && number.len() <= 2 && number.bytes().all(|b| b.is_ascii_digit()) && rest.starts_with(' '));
        let ended = piece.trim_end_matches(['"', '\'', '\u{201d}', '\u{2019}', ')', ']', '*', '_']).ends_with(['.', '!', '?']);
        let words: String = piece.chars().filter(|c| c.is_alphanumeric() || c.is_whitespace()).flat_map(char::to_lowercase).collect::<String>()
            .split_whitespace().collect::<Vec<_>>().join(" ");
        let again = !seen.insert(words.clone()) && !listed && ended && words.split(' ').count() >= 3;
        if again { row += 1; began.push(start); } else { row = 0; began.clear(); }
        if row >= ROUND_SENTENCES { return Some((began[0], true)); }
    }
    began.into_iter().find(|&start| start >= shown).map(|start| (start, false))
}

/// GOES-ROUND-2: where an answer got stuck on a few words. Seen on the real
/// 4B: a story that held for about 1,010 words and then wrote "the ship that
/// had been the ship that had been" until it ran out of room. No sentence
/// ends inside such a loop, so the rule above never sees it. The last words
/// of the answer, three to sixteen of them, said three times running and
/// fifteen words long, or four times running, end the answer at the last
/// full sentence before them; so do one or two words said sixteen times.
/// Said twice, they are held back while they are written (`false`), from
/// `shown` on. Figures alone never count: a table may well repeat them.
fn stuck_on_words(answer: &str, shown: usize) -> Option<(usize, bool)> {
    if answer.contains("```") { return None; }
    let words: Vec<(usize, String)> = answer.split_whitespace().filter_map(|piece| {
        let word: String = piece.chars().filter(|c| c.is_alphanumeric()).flat_map(char::to_lowercase).collect();
        (!word.is_empty()).then(|| (piece.as_ptr() as usize - answer.as_ptr() as usize, word))
    }).collect();
    let n = words.len();
    let mut wait: Option<usize> = None;
    for k in 1..=16.min(n / 2) {
        let last = &words[n - k..];
        let real = if k <= 2 { last.iter().all(|(_, word)| word.chars().all(char::is_alphabetic)) }
            else { last.iter().any(|(_, word)| word.chars().filter(|c| c.is_alphabetic()).count() >= 3) };
        if !real { continue; }
        let mut times = 1;
        while n >= (times + 1) * k && words[n - (times + 1) * k..n - times * k].iter().map(|each| &each.1).eq(last.iter().map(|each| &each.1)) { times += 1; }
        let long = times * k;
        if times < 2 || long < 6 { continue; }
        // The loop may have begun in the middle of these words: go back to its first one.
        let mut begin = n - long;
        while begin > 0 && words[begin - 1].1 == words[begin - 1 + k].1 { begin -= 1; }
        // Whole sentences and lines that come again are for the rules above, which keep the first time.
        if answer[words[begin].0..].contains(['.', '!', '?', '\n']) { continue; }
        let second = words[begin + k].0;
        if if k <= 2 { long >= 16 } else { times >= 4 || times >= 3 && long >= 15 } {
            // The sentence it got stuck in goes with it. With no sentence before it, the words stay once.
            let whole = answer[..words[begin].0].trim_end().rfind(['.', '!', '?', '\n']).map(|at| at + 1);
            return Some((whole.unwrap_or(second), true));
        }
        if second >= shown { wait = Some(wait.map_or(second, |held| held.min(second))); }
    }
    wait.map(|at| (at, false))
}

impl StreamGate {
    pub fn new() -> Self { Self::default() }

    /// What the owner asked: the last thing they wrote, as the model gets it.
    pub fn asked(&mut self, question: &str) {
        self.hint = crate::own_words::hint_of(question);
        let own = question.rfind("\n\n(").map_or(question, |at| &question[..at]).to_lowercase();
        self.may_repeat = ["times", "repeat", "again and again", "over and over", "song", "lyric", "poem", "chant", "carol", "sing", "mantra",
            "affirmation", "chorus", "rhyme", "refrain", "verse", "lullaby", "prayer", "tongue twister",
            // What is done in rounds says the same sentences in each of them.
            "breath", "meditat", "relax", "yoga", "stretch", "workout", "work out", "exercise", "drill", "warm up", "warm-up", "rounds", "reps", "countdown", "count down"].iter().any(|word| own.contains(word));
        self.question = own;
    }

    /// SAME-AGAIN-1: seen on a real PC after a long rest: a second question got
    /// the answer to the first once more, word for word. So while an answer
    /// reads like the one before, nothing of it is shown, and after `AGAIN`
    /// characters the caller stops and asks anew.
    pub fn not_again(&mut self, messages: &[Value]) {
        let words = |m: &Value| m["content"].as_str().map(|text| text.trim().to_owned()).filter(|text| !text.is_empty());
        let Some(asked) = messages.iter().rposition(|m| m["role"] == "user") else { return };
        let Some(before) = messages[..asked].iter().rposition(|m| m["role"] == "user") else { return };
        let (Some(new), Some(old)) = (words(&messages[asked]), words(&messages[before])) else { return };
        let own = new.rfind("\n\n(").map_or(new.as_str(), |at| &new[..at]).to_lowercase();
        let old = old.rfind("\n\n(").map_or(old.as_str(), |at| &old[..at]).to_lowercase();
        let spaced = format!(" {}", own.replace(|c: char| !c.is_alphanumeric(), " "));
        if own == old || ON_THE_TEXT.iter().any(|ask| spaced.contains(&format!(" {ask}"))) { return; }
        self.last = messages[before..asked].iter().rev().filter(|m| m["role"] == "assistant").find_map(words)
            .filter(|text| text.chars().count() >= AGAIN_WHOLE);
    }

    /// Called after `tidy`, which sets `hold` anew each time.
    pub fn watch_again(&mut self, done: bool) {
        let Some(last) = self.last.as_deref() else { return };
        if self.has_tool_call() || self.released > 0 { self.last = None; return; }
        let Some(offset) = self.answer_offset().map(|at| at.min(self.content.len())) else { return };
        let answer = self.content[offset..].trim();
        let same = answer.chars().zip(last.chars()).take_while(|(a, b)| a == b).count();
        if same >= AGAIN || (done && answer == last) {
            self.again = true;
            self.hold = Some(offset);
        } else if same < answer.chars().count() {
            self.last = None;
        } else {
            self.hold = Some(offset);
        }
    }

    /// OWN-WORDS-2: sentences about her instructions go, and an answer that
    /// starts over ends, both before anyone sees or hears them. `done` says
    /// that nothing more will come, so the last sentence counts as finished.
    pub fn tidy(&mut self, done: bool) {
        self.hold = None;
        if self.recited || self.has_tool_call() { return; }
        let Some(offset) = self.answer_offset().map(|at| at.min(self.content.len())) else { return };
        // KITCHEN-TABLE-1: her prompt shows a chat, and now and then she puts her name before a line, as it does.
        if self.released == 0 && !self.question.contains("athena") {
            let lead = offset + self.content[offset..].len() - self.content[offset..].trim_start().len();
            if self.content[lead..].starts_with("Athena:") {
                let after = lead + "Athena:".len();
                let end = after + self.content[after..].len() - self.content[after..].trim_start().len();
                self.content.replace_range(offset..end, "");
            }
        }
        let shown = if done { offset } else { (offset + self.released).min(self.content.len()) };
        let (went, wait) = crate::own_words::without_asides(&mut self.content, shown, &self.question, done);
        self.left_out |= went;
        self.hold = wait;
        if self.left_out {
            // No more than one empty line where a sentence went.
            let mut run = if shown == offset { 2 } else { self.content[..shown].len() - self.content[..shown].trim_end_matches('\n').len() };
            let mut tail = String::with_capacity(self.content.len() - shown);
            for c in self.content[shown..].chars() {
                run = if c == '\n' { run + 1 } else { 0 };
                if run <= 2 { tail.push(c); }
            }
            self.content.truncate(shown);
            self.content.push_str(&tail);
            if let Some(held) = self.hold.filter(|&held| held > self.content.len()) { self.hold = Some(held.min(self.content.len())); }
            if done { self.content.truncate(self.content.trim_end().len()); }
        }
        if self.may_repeat || self.enough { return; }
        let cut = self.finish_reason.as_deref() == Some("length");
        // Whichever ends the answer earlier does; otherwise the earlier wait holds.
        let (answer, seen) = (&self.content[offset..], shown.saturating_sub(offset));
        let earlier = |a: Option<(usize, bool)>, b: Option<(usize, bool)>| match (a, b) {
            (Some(a), Some(b)) if a.1 == b.1 => Some((a.0.min(b.0), a.1)),
            (Some(a), Some(b)) => Some(if a.1 { a } else { b }),
            (a, b) => a.or(b),
        };
        let found = earlier(earlier(said_again(answer, done, cut), goes_round(answer, seen)), stuck_on_words(answer, seen));
        match found {
            Some((at, true)) => {
                let keep = self.content[..offset + at].trim_end().len();
                self.content.truncate(keep);
                self.enough = true;
                self.hold = None;
                self.finish_reason = Some("stop".into());
            }
            Some((at, false)) if offset + at >= shown => self.hold = Some(self.hold.map_or(offset + at, |held| held.min(offset + at))),
            _ => {}
        }
    }

    pub fn finish_reason(&self) -> Option<&str> { self.finish_reason.as_deref() }

    /// Whether this stream assembled a tool call (structured, or one
    /// still streaming in): a cap-cut tool call is not a silent reply.
    pub fn has_tool_call(&self) -> bool {
        self.tool_calls.iter().any(|call| !call.1.is_empty())
    }

    /// The assembled reply in the non-streaming path's shape, so
    /// local_qwen_stream judges truncation with the same predicate
    /// (thinking_reply_truncated) instead of a hand-copied rule
    /// (CHAT-SILENT-2: the hand copy never learned the default-level
    /// silent shape PR #186 added to the non-streaming path).
    pub fn as_reply(&self) -> Value {
        let reasoning = (!self.reasoning.is_empty()).then(|| self.reasoning.clone());
        let mut choice = json!({"message": {"content": self.content.clone(),
                                            "reasoning_content": reasoning}});
        if let Some(reason) = &self.finish_reason {
            choice["finish_reason"] = json!(reason);
        }
        json!({"choices": [choice]})
    }

    /// Feed one parsed SSE `data:` JSON object. Returns the events to
    /// forward, or the withheld error that must end the stream.
    pub fn push_chunk(&mut self, chunk: &Value) -> Result<Vec<GateEvent>, String> {
        let choice = &chunk["choices"][0];
        let delta = &choice["delta"];
        if let Some(text) = delta["reasoning_content"].as_str().or(delta["reasoning"].as_str()) {
            self.reasoning.push_str(text);
        }
        if let Some(text) = delta["content"].as_str().filter(|_| !self.recited && !self.enough) {
            self.content.push_str(text);
            self.stop_reciting(text.len());
            self.tidy(false);
            self.watch_again(false);
        }
        if let Some(calls) = delta["tool_calls"].as_array() {
            for call in calls {
                let index = call["index"].as_u64().unwrap_or(0).min(8) as usize;
                while self.tool_calls.len() <= index { self.tool_calls.push(Default::default()); }
                let slot = &mut self.tool_calls[index];
                if let Some(id) = call["id"].as_str() { slot.0.push_str(id); }
                if let Some(name) = call["function"]["name"].as_str() { slot.1.push_str(name); }
                if let Some(args) = call["function"]["arguments"].as_str() {
                    if slot.2.len() + args.len() > 16 * 1024 { return Err("The model's tool request was too large.".into()); }
                    slot.2.push_str(args);
                }
            }
        }
        if let Some(reason) = choice["finish_reason"].as_str() {
            self.finish_reason = Some(reason.to_owned());
        }
        self.check()?;
        Ok(self.release(false))
    }

    /// LISTS-3: a small model can write the same lines of a list again and
    /// again until it runs out of room. Then the answer ends after the first
    /// time, and the caller stops reading.
    pub fn stop_going_round(&mut self) -> bool {
        if self.answer_offset().is_none() { return false; }
        let Some(keep) = first_round(&self.content) else { return false };
        self.content.truncate(keep);
        self.finish_reason = Some("stop".into());
        true
    }

    /// OWN-WORDS-1: the answer ends right before a sentence of her prompt.
    /// It is found before it is released, so nobody sees it begin.
    fn stop_reciting(&mut self, fresh: usize) {
        let Some(at) = crate::own_words::recital(&self.content, fresh, self.hint.as_deref()) else { return };
        let keep = crate::own_words::before(&self.content, at).len();
        self.content.truncate(keep);
        self.recited = true;
        self.finish_reason = Some("stop".into());
    }

    /// Her instructions were all that came.
    pub fn recited_only(&self) -> bool {
        (self.recited || self.left_out) && !self.has_tool_call() && self.answer_offset().is_none_or(|at| self.content[at.min(self.content.len())..].trim().is_empty())
    }

    fn check(&self) -> Result<(), String> {
        if crate::native_aegis::contains_secret_shape(&self.content)
            || crate::native_aegis::contains_secret_shape(&self.reasoning)
            || self.tool_calls.iter().any(|call| crate::native_aegis::contains_secret_shape(&call.2)) {
            return Err(crate::reply_text::WITHHELD.into());
        }
        Ok(())
    }

    /// Where the answer starts in `content`, or None while it is still
    /// undecided / inside a leading reasoning block.
    fn answer_offset(&self) -> Option<usize> {
        let lead_trim = self.content.len() - self.content.trim_start().len();
        let lead_lower = self.content[lead_trim..].to_ascii_lowercase();
        // A reply that so far could still become an opening tag waits.
        if !lead_lower.is_empty() && OPEN.iter().any(|tag| tag.starts_with(lead_lower.as_str()) && tag.len() > lead_lower.len()) {
            return None;
        }
        // A tool call written as text (templates without a tool parser)
        // is never shown as the answer.
        if self.tool_calls.iter().any(|c| !c.1.is_empty()) || TOOL_OPEN.starts_with(lead_lower.as_str()) && !lead_lower.is_empty()
            || lead_lower.starts_with(TOOL_OPEN) || self.content.contains(TOOL_OPEN) {
            return None;
        }
        if let Some(open) = OPEN.iter().find(|tag| lead_lower.starts_with(*tag)) {
            let after_open = lead_trim + open.len();
            let lower = self.content.to_ascii_lowercase();
            let close = CLOSE.iter()
                .filter_map(|tag| lower[after_open..].find(tag).map(|i| after_open + i + tag.len()))
                .min()?;
            let rest = &self.content[close..];
            return Some(close + (rest.len() - rest.trim_start().len()));
        }
        Some(self.answer_start)
    }

    /// Detect the injected-open-tag shape (mirrors reply_text::answer_text):
    /// a close tag followed by a newline with no opening tag before it.
    fn injected_close(&self) -> Option<usize> {
        let lower = self.content.to_ascii_lowercase();
        let (start, end) = CLOSE.iter()
            .filter_map(|tag| lower.find(tag).map(|i| (i, i + tag.len())))
            .min_by_key(|(start, _)| *start)?;
        if OPEN.iter().any(|tag| lower[..start].contains(tag)) { return None; }
        let rest = &self.content[end..];
        let spaces = rest.len() - rest.trim_start_matches([' ', '\t']).len();
        if !rest[spaces..].starts_with(['\n', '\r']) { return None; }
        Some(end + (rest.len() - rest.trim_start().len()))
    }

    fn release(&mut self, finished: bool) -> Vec<GateEvent> {
        let mut events = Vec::new();
        if !self.injected_close_seen {
            if let Some(start) = self.injected_close() {
                self.injected_close_seen = true;
                if self.released > 0 { events.push(GateEvent::Reset); }
                self.answer_start = start;
                self.released = 0;
            }
        }
        let Some(offset) = self.answer_offset() else {
            let lead = self.content.trim_start().to_ascii_lowercase();
            if !self.reasoning_announced && OPEN.iter().any(|tag| lead.starts_with(tag)) {
                self.reasoning_announced = true;
                events.push(GateEvent::Reasoning);
            }
            return events;
        };
        if !self.reasoning_announced && !self.reasoning.trim().is_empty() && offset >= self.content.len() {
            self.reasoning_announced = true;
            events.push(GateEvent::Reasoning);
        }
        let answer = &self.content[offset.min(self.content.len())..];
        let end = if finished {
            answer.len()
        } else {
            let limit = floor_boundary(answer, answer.len().saturating_sub(HOLD_BYTES));
            // Release through the last whitespace at or before the limit.
            match answer[..limit].rfind(char::is_whitespace) {
                Some(i) => i + answer[i..].chars().next().map_or(1, char::len_utf8),
                None => 0,
            }
        };
        let end = match self.hold { Some(hold) if !finished => end.min(hold.saturating_sub(offset)), _ => end };
        if end > self.released {
            events.push(GateEvent::Delta(answer[self.released..end].to_owned()));
            self.released = end;
        }
        events
    }

    /// The stream ended: scan once more, then compute the final answer
    /// through the same function the non-streaming path uses.
    pub fn finish(&mut self) -> Result<String, String> {
        match self.finish_turn()? {
            Finished::Answer(text) => Ok(text),
            Finished::Tool(_) => Err("The local model asked for a tool where none was offered.".into()),
        }
    }

    /// The stream ended: a tool call (structured, or written as
    /// `<tool_call>{json}</tool_call>` text) or the screened answer.
    pub fn finish_turn(&mut self) -> Result<Finished, String> {
        self.check()?;
        self.tidy(true);
        if let Some((id, name, arguments)) = self.tool_calls.iter().find(|c| !c.1.is_empty()).cloned() {
            let id = if id.is_empty() { "call_0".to_owned() } else { id };
            return Ok(Finished::Tool(ToolCall { id, name, arguments }));
        }
        if let Some(start) = self.content.find(TOOL_OPEN) {
            let rest = &self.content[start + TOOL_OPEN.len()..];
            let body = rest.find(TOOL_CLOSE).map_or(rest, |end| &rest[..end]).trim();
            if let Ok(call) = serde_json::from_str::<Value>(body) {
                if let Some(name) = call["name"].as_str() {
                    let arguments = match &call["arguments"] {
                        Value::String(text) => text.clone(),
                        Value::Null => "{}".into(),
                        other => other.to_string(),
                    };
                    return Ok(Finished::Tool(ToolCall { id: "call_0".into(), name: name.into(), arguments }));
                }
            }
            return Err("The local model wrote a tool request Athena could not read.".into());
        }
        if self.recited_only() { return Ok(Finished::Answer(crate::own_words::NOTHING_ELSE.into())); }
        let reasoning = (!self.reasoning.is_empty()).then(|| self.reasoning.clone());
        let message = json!({"content": self.content, "reasoning_content": reasoning});
        crate::reply_text::local_reply(&json!({"choices": [{"message": message}]})).map(Finished::Answer)
    }
}

/// Splits a byte stream into complete SSE lines, holding partial lines
/// (and partial UTF-8 sequences) until their newline arrives.
#[derive(Default)]
pub struct SseLines {
    buffer: Vec<u8>,
}

impl SseLines {
    pub fn push(&mut self, bytes: &[u8]) -> Vec<String> {
        self.buffer.extend_from_slice(bytes);
        let mut lines = Vec::new();
        while let Some(i) = self.buffer.iter().position(|&b| b == b'\n') {
            let line: Vec<u8> = self.buffer.drain(..=i).collect();
            let text = String::from_utf8_lossy(&line[..line.len() - 1]);
            lines.push(text.trim_end_matches('\r').to_owned());
        }
        lines
    }
}

/// One SSE line's payload: Some(Ok(json)) for data, Some(Err(())) for
/// the [DONE] sentinel, None for comments/blank/other fields.
pub fn sse_data(line: &str) -> Option<Result<Value, ()>> {
    let data = line.strip_prefix("data:")?.trim_start();
    if data == "[DONE]" { return Some(Err(())); }
    serde_json::from_str(data).ok().map(Ok)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn chunk(content: &str) -> Value { json!({"choices":[{"delta":{"content":content}}]}) }

    /// Stream `text` token by token (a few bytes at a time) and collect
    /// everything released before finish.
    fn stream(text: &str, step: usize) -> (StreamGate, String, Vec<GateEvent>, Result<(), String>) {
        // The older tests fill their answers with one sentence said many times.
        stream_into(StreamGate { may_repeat: true, ..Default::default() }, text, step)
    }

    fn stream_into(mut gate: StreamGate, text: &str, step: usize) -> (StreamGate, String, Vec<GateEvent>, Result<(), String>) {
        let mut shown = String::new();
        let mut all = Vec::new();
        let chars: Vec<char> = text.chars().collect();
        for piece in chars.chunks(step) {
            let s: String = piece.iter().collect();
            match gate.push_chunk(&chunk(&s)) {
                Ok(events) => for e in events {
                    match &e { GateEvent::Delta(d) => shown.push_str(d), GateEvent::Reset => shown.clear(), _ => {} }
                    all.push(e);
                },
                Err(error) => return (gate, shown, all, Err(error)),
            }
        }
        (gate, shown, all, Ok(()))
    }

    // Both seen from the shipped 4B, asked for a week of dinners and a packing list.
    #[test]
    fn a_list_that_goes_round_ends_after_its_first_time() {
        let round = "- 1 lb ground beef\n- 1 lb chicken breast\n- 1 lb beef steak\n";
        let mut gate = StreamGate::new();
        let start = "Here are seven dinners.\n\n**Shopping list**\n- 2 lbs rice\n";
        gate.push_chunk(&chunk(start)).unwrap();
        for at in 0..4 {
            assert!(!gate.stop_going_round(), "round {at}");
            gate.push_chunk(&chunk(round)).unwrap();
        }
        assert!(gate.stop_going_round());
        assert_eq!(gate.finish_reason(), Some("stop"));
        assert_eq!(gate.finish().unwrap().trim(), format!("{start}{round}").trim());

        let socks = |many: usize| format!("Pack:\n- Shoes\n{}", "- 2 socks\n".repeat(many));
        assert_eq!(first_round(&socks(4)), None);
        assert_eq!(first_round(&socks(5)), Some(socks(1).len()));
        assert_eq!(first_round(&format!("{}- 2 so", socks(9))), Some(socks(1).len()), "an unfinished line is not looked at");
        for kept in ["La la la\n".repeat(9), "}\n".repeat(9), "| - | - |\n".repeat(9), "- run\n- rest\n".repeat(3), "- a\n- b\n- c\n".into(), "no line yet".into(), String::new()] {
            assert_eq!(first_round(&kept), None, "{kept}");
        }
    }

    #[test]
    fn plain_answer_streams_and_finishes_whole() {
        let text = "Athena plans in stages. ".repeat(20);
        let (mut gate, shown, _, result) = stream(&text, 3);
        assert!(result.is_ok());
        assert!(!shown.is_empty(), "text must stream before the end");
        assert!(text.starts_with(&shown));
        assert!(text.len() - shown.len() >= HOLD_BYTES);
        assert_eq!(gate.finish().unwrap(), text);
    }

    #[test]
    fn her_name_before_a_line_is_left_out() {
        for step in [1, 3, 200] {
            let long = "That stings. What was the hardest part of it, and is there anybody there who saw what happened and can say so tomorrow morning?";
            for (text, kept) in [(format!("Athena: {long}"), long), (format!(" Athena:\n{long}"), long), ("Athena: Ouch.".into(), "Ouch."), ("Ask Athena: she knows.".into(), "Ask Athena: she knows.")] {
                let (mut gate, shown, _, _) = stream(&text, step);
                assert!(!shown.starts_with("Athena:") && !shown.starts_with(" Athena:"), "{shown}");
                assert_eq!(gate.finish().unwrap().trim(), kept);
            }
        }
        let mut gate = StreamGate::new();
        gate.asked("who is Athena");
        let (mut gate, _, _, _) = stream_into(gate, "Athena: the Greek goddess of wisdom.", 4);
        assert_eq!(gate.finish().unwrap(), "Athena: the Greek goddess of wisdom.");
    }

    #[test]
    fn no_part_of_any_secret_is_ever_released() {
        let filler = "Here is the configuration you asked about, explained step by step. ".repeat(3);
        let long_run = format!("ghp_{}", "a1B2c3D4".repeat(20));
        for secret in [
            "sk-proj-9f8e7d6c5b4a39281706f5e4d3c2b1",
            "ghp_1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f",
            long_run.as_str(),
            "AKIA5X7K2P9QW4E8R1T6",
            "eyJhbGciOiJIUzI1NiJ9.eyJ1c2VyIjoiYWRtaW4ifQ.abc123def456ghi789jkl012",
            "Authorization: Bearer 9f8e7d6c5b4a39281706f5e4d3c2b1",
            "password = Sup3rS3cretValue99",
            "{\"password\": \"Sup3rS3cretValue99\"}",
            "AWS_SECRET_ACCESS_KEY=wJalrXUtnFEMIK7MDENGbPxRfiCYzz",
            "-----BEGIN RSA PRIVATE KEY-----\nMIIEowIBAAKCAQEA7a1b2c3d4e5f6a7b8c9d0e1f2\n-----END RSA PRIVATE KEY-----",
        ] {
            for step in [1, 2, 5, 17] {
                let text = format!("{filler}{secret} and then a long tail of ordinary words follows here. {filler}");
                let (_, shown, _, result) = stream(&text, step);
                assert_eq!(result, Err(crate::reply_text::WITHHELD.to_string()), "{secret:?} step {step}");
                // The longest suffix of `shown` that starts the secret value.
                let value_start = secret.find(|c: char| c.is_ascii_digit() || c == '9').unwrap_or(0);
                let tail = &secret[value_start..value_start + 6.min(secret.len() - value_start)];
                assert!(!shown.contains(tail), "leaked {tail:?} of {secret:?} at step {step}: {shown:?}");
                assert!(shown.len() <= filler.len() + 40, "released past the secret start");
            }
        }
    }

    #[test]
    fn leading_think_block_is_never_released() {
        let text = format!("<think>{}</think>\n\n{}", "secret plan reasoning ".repeat(10), "The answer is ready. ".repeat(10));
        let (mut gate, shown, events, result) = stream(&text, 4);
        assert!(result.is_ok());
        assert!(events.contains(&GateEvent::Reasoning));
        assert!(!shown.contains("reasoning"));
        assert!(shown.starts_with("The answer"));
        assert_eq!(gate.finish().unwrap(), "The answer is ready. ".repeat(10));
    }

    #[test]
    fn partial_open_tag_waits() {
        let mut gate = StreamGate::new();
        assert_eq!(gate.push_chunk(&chunk("<thi")).unwrap(), vec![]);
    }

    #[test]
    fn split_reasoning_is_never_released() {
        let mut gate = StreamGate::new();
        let events = gate.push_chunk(&json!({"choices":[{"delta":{"reasoning_content":"thinking about it"}}]})).unwrap();
        assert_eq!(events, vec![GateEvent::Reasoning]);
        let body = "Answer words. ".repeat(20);
        let events = gate.push_chunk(&chunk(&body)).unwrap();
        assert!(matches!(&events[..], [GateEvent::Delta(d)] if body.starts_with(d.as_str())));
        assert_eq!(gate.finish().unwrap(), body);
    }

    #[test]
    fn secret_in_reasoning_withholds_the_reply() {
        let mut gate = StreamGate::new();
        let r = gate.push_chunk(&json!({"choices":[{"delta":{"reasoning_content":"key: sk-proj-9f8e7d6c5b4a39281706f5e4d3c2b1"}}]}));
        assert_eq!(r, Err(crate::reply_text::WITHHELD.to_string()));
    }

    #[test]
    fn injected_open_tag_resets_the_draft() {
        let text = format!("{}\n</think>\n\n{}", "the user wants a plan, ".repeat(12), "Final answer text. ".repeat(12));
        let (mut gate, shown, events, result) = stream(&text, 5);
        assert!(result.is_ok());
        assert!(events.contains(&GateEvent::Reset));
        assert!(!shown.contains("user wants"));
        assert_eq!(gate.finish().unwrap(), "Final answer text. ".repeat(12));
    }

    #[test]
    fn as_reply_mirrors_the_non_streaming_shape() {
        // CHAT-SILENT-2: the assembled reply carries the same fields
        // thinking_reply_truncated reads on the non-streaming path.
        let mut gate = StreamGate::new();
        gate.push_chunk(&json!({"choices":[{"delta":{"reasoning_content":"thought","content":""}}]})).unwrap();
        gate.push_chunk(&json!({"choices":[{"delta":{},"finish_reason":"length"}]})).unwrap();
        let reply = gate.as_reply();
        assert_eq!(reply["choices"][0]["finish_reason"], json!("length"));
        assert_eq!(reply["choices"][0]["message"]["content"], json!(""));
        assert_eq!(reply["choices"][0]["message"]["reasoning_content"], json!("thought"));
        let mut gate = StreamGate::new();
        gate.push_chunk(&json!({"choices":[{"delta":{"content":"hi"}}]})).unwrap();
        let reply = gate.as_reply();
        assert!(reply["choices"][0]["finish_reason"].is_null(),
            "no finish_reason stays absent, like a foreign server shape");
        assert!(reply["choices"][0]["message"]["reasoning_content"].is_null());
    }

    #[test]
    fn reasoning_only_fails_closed_and_finish_reason_is_kept() {
        let mut gate = StreamGate::new();
        gate.push_chunk(&json!({"choices":[{"delta":{"content":"<think>all thought"},"finish_reason":"length"}]})).unwrap();
        assert_eq!(gate.finish_reason(), Some("length"));
        assert_eq!(gate.finish(), Err(crate::reply_text::REASONING_ONLY.to_string()));
    }

    #[test]
    fn multibyte_text_keeps_char_boundaries() {
        let text = "Athéna ✓ σοφία ".repeat(30);
        let (mut gate, shown, _, result) = stream(&text, 1);
        assert!(result.is_ok());
        assert!(text.starts_with(&shown));
        assert_eq!(gate.finish().unwrap(), text);
    }

    #[test]
    fn structured_tool_calls_assemble_and_are_scanned() {
        let mut gate = StreamGate::new();
        gate.push_chunk(&json!({"choices":[{"delta":{"tool_calls":[{"index":0,"id":"c1","function":{"name":"read_file","arguments":"{\"pa"}}]}}]})).unwrap();
        gate.push_chunk(&json!({"choices":[{"delta":{"tool_calls":[{"index":0,"function":{"arguments":"th\":\"notes/plan.md\"}"}}]},"finish_reason":"tool_calls"}]})).unwrap();
        assert_eq!(gate.finish_turn().unwrap(), Finished::Tool(ToolCall {
            id: "c1".into(), name: "read_file".into(), arguments: "{\"path\":\"notes/plan.md\"}".into() }));
        let mut leaky = StreamGate::new();
        let r = leaky.push_chunk(&json!({"choices":[{"delta":{"tool_calls":[{"index":0,"function":{"name":"search_files","arguments":"{\"query\":\"sk-proj-9f8e7d6c5b4a39281706f5e4d3c2b1\"}"}}]}}]}));
        assert_eq!(r, Err(crate::reply_text::WITHHELD.to_string()));
    }

    #[test]
    fn text_tool_calls_are_parsed_and_never_released() {
        let text = "<tool_call>\n{\"name\": \"list_folder\", \"arguments\": {\"path\": \".\"}}\n</tool_call>";
        let (mut gate, shown, _, result) = stream(text, 3);
        assert!(result.is_ok());
        assert!(shown.is_empty());
        assert_eq!(gate.finish_turn().unwrap(), Finished::Tool(ToolCall {
            id: "call_0".into(), name: "list_folder".into(), arguments: "{\"path\":\".\"}".into() }));
        assert!(gate.finish().is_err());
    }

    /// OWN-WORDS-1: what the owner saw once on a real PC.
    #[test]
    fn her_instructions_never_reach_the_screen() {
        let good = "Three bakes without eggs:\n\n- Banana bread\n- Apple crumble\n- Shortbread";
        let leaked = format!("{good}\n\nCite the supplied filename and line numbers when using them. Never invent a filename or line number; when no document was supplied, answer from knowledge plainly.");
        for size in [1, 3, 7, 40, 400] {
            let (mut gate, shown, _, result) = stream(&leaked, size);
            assert!(result.is_ok());
            assert!(gate.recited && !gate.recited_only());
            assert!(!shown.contains("Cite") && good.starts_with(shown.trim_end()), "{size}: {shown}");
            assert_eq!(gate.finish().unwrap(), good);
        }
        let (mut gate, shown, _, _) = stream("Give every step of a how-to, and two or three real ideas when they want ideas.", 3);
        assert!(gate.recited_only() && shown.is_empty());
        assert_eq!(gate.finish().unwrap(), crate::own_words::NOTHING_ELSE);
    }

    /// OWN-WORDS-2: seen on a real PC, two paragraphs seven times over.
    #[test]
    fn an_answer_that_starts_over_ends_after_its_first_time() {
        let good = "Three bakes without eggs: banana bread, apple crumble and shortbread.";
        let a = "For each egg, use a quarter cup of mashed banana or of unsweetened applesauce in the batter.";
        let b = "Bake the cake at 350 degrees for about thirty minutes and let it cool before you frost it.";
        let once = format!("{good}\n\n{a}\n\n{b}");
        for (round, times) in [(format!("\n\n{a}\n\n{b}"), 7), (format!("\n\n{a}"), 2), (format!("\n\n{a}"), 9)] {
            let text = format!("{good}{}", round.repeat(times));
            for size in [1, 3, 7, 40, 400] {
                let (mut gate, shown, _, result) = stream_into(StreamGate::new(), &text, size);
                assert!(result.is_ok() && (gate.enough || times == 2), "{size}");
                assert!(shown.matches("For each egg").count() <= 1 && shown.matches("Bake the cake").count() <= 1, "{size}: {shown}");
                assert_eq!(gate.finish().unwrap(), if round.contains(b) { once.clone() } else { format!("{good}\n\n{a}") }, "{size}");
            }
        }
        // One sentence again and again, with no new line between.
        let (mut gate, _, _, _) = stream_into(StreamGate::new(), &format!("{good} {}", "I am here to help you today. ".repeat(6)), 5);
        assert!(gate.enough);
        assert_eq!(gate.finish_reason(), Some("stop"));
        assert_eq!(gate.finish().unwrap(), format!("{good} I am here to help you today."));
        // Out of room in the middle of the second time.
        let mut gate = StreamGate::new();
        gate.push_chunk(&chunk(&format!("{once}\n\n{a}\n\nBake the cake at 350 degrees for"))).unwrap();
        gate.push_chunk(&json!({"choices":[{"delta":{},"finish_reason":"length"}]})).unwrap();
        assert_eq!(gate.finish().unwrap(), once);
    }

    /// GOES-ROUND-1: the answer as it stood on a real PC, asked for 300 words on how a lighthouse works.
    #[test]
    fn an_answer_that_goes_round_ends_where_it_stops_saying_anything_new() {
        let seen = include_str!("../tests/answer-that-went-round.txt");
        for between in ["\n\n", "\n"] {
            let text = seen.lines().collect::<Vec<_>>().join(between);
            let kept = format!("Ships recognize this pattern.{between}Lighthouses are important for maritime safety.");
            for size in [1, 3, 7, 40, 400, 9000] {
                let mut asked = StreamGate::new();
                asked.asked("explain how a lighthouse works in about 300 words");
                let (mut gate, shown, _, result) = stream_into(asked, &text, size);
                assert!(result.is_ok() && gate.enough, "{size}");
                assert_eq!(gate.finish_reason(), Some("stop"));
                let answer = gate.finish().unwrap();
                assert!(answer.ends_with(&kept) && answer.split_whitespace().count() < 620, "{size}: {}", &answer[answer.len() - 120..]);
                // Nothing of the round was shown before it was found, whatever the size of the pieces.
                assert!(answer.starts_with(shown.trim_end()), "{size}: {}", &shown[shown.len().saturating_sub(160)..]);
            }
        }
        // Six sentences in a row that all stood there before, and not one fewer.
        let first = "The lamp sits at the top of the tower. A lens gathers its light into one beam. The beam turns once every ten seconds. Ships know the light by its rhythm. Fog can hide it from them. Then a horn sounds instead.";
        let (mut gate, shown, _, _) = stream_into(StreamGate::new(), &format!("{first} It has done so for two hundred years. {first} And so it goes on."), 4);
        assert!(gate.enough && !shown.contains("two hundred years. The lamp"));
        assert_eq!(gate.finish().unwrap(), format!("{first} It has done so for two hundred years."));
        let five = first.rsplit_once(" Then").unwrap().0;
        let whole = format!("{first} It has done so for two hundred years. {five} That is all of it.");
        let (mut gate, _, _, _) = stream_into(StreamGate::new(), &whole, 4);
        assert!(!gate.enough);
        assert_eq!(gate.finish().unwrap(), whole);
    }

    /// A plan may well say the same thing in every round, and a list the same line.
    #[test]
    fn a_plan_with_rounds_is_not_an_answer_that_goes_round() {
        let round = "Do ten squats with your arms out. Do ten push-ups from your knees. Do twenty jumping jacks. Hold a plank for thirty seconds. Rest for one minute.";
        let bullets = "- Ten squats with your arms out.\n- Ten push-ups from your knees.\n- Twenty jumping jacks.\n- A plank for thirty seconds.\n- Rest for one minute.\n- Drink some water now.";
        let numbered = "1. Ten squats with your arms out.\n2. Ten push-ups from your knees.\n3. Twenty jumping jacks.\n4. A plank for thirty seconds.\n5. Rest for one minute.\n6. Drink some water now.";
        for text in [
            format!("Four rounds, about twenty minutes.\n\nRound 1. {round}\n\nRound 2. {round}\n\nRound 3. {round}\n\nRound 4. {round}\n\nStretch when you are done."),
            format!("Round 1:\n{bullets}\n\nRound 2:\n{bullets}\n\nRound 3:\n{bullets}"),
            format!("**Monday**\n{numbered}\n\n**Wednesday**\n{numbered}\n\n**Friday**\n{numbered}"),
            "Is the stove off? Yes, it is off. Is the door locked? Yes, it is locked. Is the stove off? Yes, it is off. Is the door locked? Yes, it is locked. Go to sleep now.".to_owned(),
        ] {
            for size in [1, 5, 60, 4000] {
                let (mut gate, _, _, result) = stream_into(StreamGate::new(), &text, size);
                assert!(result.is_ok() && !gate.enough, "{text}");
                assert_eq!(gate.finish().unwrap(), text, "{size}");
            }
        }
        // Asked for, the same three sentences may come round as often as they like.
        let breath = "Breathe in slowly through your nose. Hold it for four seconds. Breathe out slowly through your mouth.";
        let text = format!("Sit down and close your eyes. {breath} {breath} {breath} {breath} Open your eyes when you are ready.");
        for (question, whole) in [("a breathing exercise to calm down before bed", true), ("walk me through a short meditation", true), ("how do i fall asleep", false)] {
            let mut asked = StreamGate::new();
            asked.asked(question);
            let (mut gate, _, _, _) = stream_into(asked, &text, 6);
            assert_eq!(gate.enough, !whole, "{question}");
            assert_eq!(gate.finish().unwrap() == text, whole, "{question}");
        }
    }

    /// GOES-ROUND-2: the real 4B wrote a story and then "the ship that had been the ship that had been" to the end of its room.
    #[test]
    fn an_answer_stuck_on_a_few_words_ends_at_its_last_whole_sentence() {
        let story = "The keeper climbed the stairs every evening and lit the lamp. He watched the water until the fog came in.";
        for (stuck, times) in [("the ship that had been ", 40), ("and then the light went out and then ", 30), ("of the sea ", 60), ("very ", 80), ("had been ", 70)] {
            let text = format!("{story} Far out he saw {}", stuck.repeat(times));
            for size in [1, 3, 7, 50, 4000] {
                let (mut gate, shown, _, result) = stream_into(StreamGate::new(), &text, size);
                assert!(result.is_ok() && gate.enough, "{stuck} {size}");
                assert_eq!(gate.finish().unwrap(), story, "{stuck} {size}");
                // Nobody saw or heard the loop: at most its words once.
                assert!(shown.matches(stuck.trim()).count() <= 1, "{stuck} {size}: {shown}");
            }
        }
        // With no sentence before it, the words stay once.
        let (mut gate, _, _, _) = stream_into(StreamGate::new(), &"the ship that had been ".repeat(30), 5);
        assert_eq!(gate.finish().unwrap(), "the ship that had been");
        // What people really write, some of it twice or three times running, stays whole.
        for text in [
            "She said no, no, no, and then she laughed: ha ha ha ha. I think I can, I think I can, said the little engine, and it could.",
            "Row, row, row your boat. Never, never, never give up. It was the best of times, it was the worst of times, it was the age of wisdom, it was the age of foolishness.",
            "| Day | Low | High |\n|---|---|---|\n| Mon | 30 | 40 |\n| Tue | 30 | 40 |\n| Wed | 30 | 40 |\n| Thu | 30 | 40 |\n| Fri | 30 | 40 |",
            "The matrix is 1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 and its trace is 4. In binary that is 0000 0000 0000 0000 0000 0000 0000 0100.",
            "Left foot, right foot, left foot, right foot, left foot, right foot, and you are walking. Step by step by step you get there.",
            "- 1 cup of flour\n- 1 cup of sugar\n- 1 cup of milk\n- 1 cup of water\n- 1 cup of oil\n- 1 cup of oats",
        ] {
            for size in [1, 5, 60, 4000] {
                let (mut gate, _, _, result) = stream_into(StreamGate::new(), text, size);
                assert!(result.is_ok() && !gate.enough, "{text}");
                assert_eq!(gate.finish().unwrap(), text, "{size}");
            }
        }
        // Asked for, a chant may go on.
        let mut asked = StreamGate::new();
        asked.asked("write me a chant for the team");
        let chant = format!("Here it is: {}", "we are the lions hear us roar ".repeat(8));
        let (mut gate, _, _, _) = stream_into(asked, &chant, 9);
        assert_eq!(gate.finish().unwrap().trim_end(), chant.trim_end());
    }

    #[test]
    fn what_may_come_twice_stays() {
        let chorus = "Oh the snow is falling down tonight,\nand the fire is warm and bright,\nsing it once more with all your might.";
        let verse = "We walked to the hill with a sled and a light,\nand the dog ran ahead out of sight.";
        let lines = "I will be kind to my sister and my brother every single day.\n\n".repeat(5);
        let code = format!("Here it is:\n\n```html\n{}```", "<div class=\"column wide\">one more column of the page</div>\n\n".repeat(4));
        let near = "If you want it sweeter, add one more tablespoon of sugar to the batter before baking.\n\nIf you want it sweeter, add one more tablespoon of honey to the glaze after baking.";
        let frame = "Dear Sam, thank you for the wonderful evening and for the cake you made for us.\n\nIt was the best night of the year.\n\nDear Sam, thank you for the wonderful evening and for the cake you made for us.";
        for (question, text) in [
            ("a song about snow", format!("{verse}\n\n{chorus}\n\n{verse}\n\n{chorus}\n\n{chorus}")),
            ("something for the fire", format!("{verse}\n\n{chorus}\n\n{chorus}")),
            ("write i will be kind to my sister and my brother every single day five times", lines.trim().to_owned()),
            ("a page with four columns", code),
            ("how do i make it sweeter", near.to_owned()),
            ("a toast for sam", frame.to_owned()),
            ("yes or no", "Yes.\n\nYes.\n\nYes, it is safe.".to_owned()),
            ("count", "One, two, three. One, two, three. One, two, three. One, two, three.".to_owned()),
        ] {
            for size in [1, 5, 60, 4000] {
                let mut gate = StreamGate::new();
                gate.asked(question);
                let chars: Vec<char> = text.chars().collect();
                for piece in chars.chunks(size) { gate.push_chunk(&chunk(&piece.iter().collect::<String>())).unwrap(); }
                assert!(!gate.enough, "{question}");
                assert_eq!(gate.finish().unwrap(), text, "{question} {size}");
            }
        }
    }

    /// OWN-WORDS-2: nobody sees or hears a sentence about her instructions.
    #[test]
    fn sentences_about_her_instructions_never_reach_the_screen() {
        let good = "Three bakes without eggs: banana bread, apple crumble and shortbread. Each of them keeps for two days in a tin.";
        let more = "For a party, the banana bread is the one that travels best, and children like it most.";
        let stray = "I will not verify or cite any source for this information. I will answer from general knowledge without claiming verification.\n\nSource: General baking knowledge\nLine: None (general knowledge).\n\nThe time is Wednesday, 23 December 2026, night.";
        for (text, want) in [
            (format!("{good}\n\n{stray}"), good.to_owned()),
            (format!("{good}\n\n{stray}\n\n{more}"), format!("{good}\n\n{more}")),
            (format!("{good} I have not set a reminder for you. Would you like me to check if the store is open?"), good.to_owned()),
            (format!("{good}\n\nI cannot verify recipes currently in your devices or documents, so I am answering from general knowledge.\n\n{more}"), format!("{good}\n\n{more}")),
        ] {
            for size in [1, 3, 7, 40, 400] {
                let mut gate = StreamGate::new();
                gate.asked("my son max is allergic to eggs, what can i bake for his party?\n\n(Every single dish is without eggs. Name no source.)");
                let mut shown = String::new();
                let chars: Vec<char> = text.chars().collect();
                for piece in chars.chunks(size) {
                    for event in gate.push_chunk(&chunk(&piece.iter().collect::<String>())).unwrap() { if let GateEvent::Delta(said) = event { shown.push_str(&said); } }
                }
                for word in ["verify", "Source", "Line:", "time is", "general knowledge", "reminder", "store is open", "your devices"] { assert!(!shown.contains(word), "{size}: {word} in {shown}"); }
                assert!(want.starts_with(shown.trim_end()) || shown.trim_end().starts_with(good), "{size}: {shown}");
                assert!(!gate.recited_only());
                assert_eq!(gate.finish().unwrap(), want, "{size}");
            }
        }
        // Nothing else came: she is asked once more, and then says so.
        let (mut gate, shown, _, _) = stream_into(StreamGate::new(), "I will not verify or cite any source for this information. I will answer from general knowledge.", 3);
        gate.tidy(true);
        assert!(gate.recited_only() && shown.is_empty(), "{shown}");
        assert_eq!(gate.finish().unwrap(), crate::own_words::NOTHING_ELSE);
        // The owner asked about that very thing.
        let mut gate = StreamGate::new();
        gate.asked("can you cite your sources for that");
        gate.push_chunk(&chunk("I will not cite a source that I did not open. Source: General knowledge.")).unwrap();
        assert_eq!(gate.finish().unwrap(), "I will not cite a source that I did not open. Source: General knowledge.");
    }

    const BASIL: &str = "Basil likes a bright window and soil that stays a little damp. Pinch the tips every week, so that it grows bushy, and turn the pot now and then. Water it in the morning.";

    fn after(first: &str, answer: &str, second: &str) -> StreamGate {
        let mut gate = StreamGate::new();
        gate.not_again(&[json!({"role":"system","content":"You are Athena."}), json!({"role":"user","content":first}),
            json!({"role":"assistant","content":answer}), json!({"role":"user","content":second})]);
        gate
    }

    #[test]
    fn the_answer_before_is_not_given_once_more() {
        for step in [1, 4, 30] {
            // Word for word the old one: nothing of it is shown, and the caller is told early.
            let mut gate = after("How do I keep basil alive?", BASIL, "And how often do I repot it?");
            let (mut shown, mut read) = (String::new(), 0);
            let all: Vec<char> = BASIL.chars().collect();
            for piece in all.chunks(step) {
                read += piece.len();
                for event in gate.push_chunk(&chunk(&piece.iter().collect::<String>())).unwrap() { if let GateEvent::Delta(text) = event { shown += &text; } }
                if gate.again { break; }
            }
            assert!(gate.again && shown.is_empty() && read < AGAIN + 30, "{step}: {read} {shown}");
            // An answer that only begins alike comes whole.
            let other = "Basil likes a bright window, but a new pot only once a year, in spring, when the roots show at the bottom of the old one. Take one size larger.";
            let (gate, shown, _, done) = stream_into(after("How do I keep basil alive?", BASIL, "And how often do I repot it?"), other, step);
            assert!(!gate.again && done.is_ok() && !shown.is_empty() && other.starts_with(&shown), "{shown}");
        }
        // A whole answer of middling length is known at its end; a short one may be right twice.
        for (answer, again) in [("The shop on the corner opens at nine and closes at six, every day.", true), ("Yes, that is fine.", false)] {
            let mut gate = after("When does it open?", answer, "And when does it close?");
            gate.push_chunk(&chunk(answer)).unwrap();
            gate.tidy(true);
            gate.watch_again(true);
            assert_eq!(gate.again, again, "{answer}");
        }
    }

    #[test]
    fn who_asks_for_it_again_gets_it_again() {
        for (first, second) in [("How do I keep basil alive?", "Say that again please"), ("How do I keep basil alive?", "how do I keep basil alive?"),
            ("Write a note about basil", "Make it shorter"), ("Write a note about basil", "Add a line about the sun"), ("Wie halte ich Basilikum?", "Noch einmal bitte")] {
            let (gate, shown, _, done) = stream_into(after(first, BASIL, second), BASIL, 4);
            assert!(!gate.again && done.is_ok() && BASIL.starts_with(&shown) && !shown.is_empty(), "{second}: {shown}");
        }
    }

    #[test]
    fn sse_lines_split_across_chunks() {
        let mut lines = SseLines::default();
        assert!(lines.push(b"data: {\"a\":").is_empty());
        let out = lines.push(b"1}\r\n\ndata: [DONE]\n");
        assert_eq!(out, vec!["data: {\"a\":1}".to_string(), String::new(), "data: [DONE]".to_string()]);
        assert_eq!(sse_data(&out[0]), Some(Ok(json!({"a":1}))));
        assert_eq!(sse_data(&out[1]), None);
        assert_eq!(sse_data(&out[2]), Some(Err(())));
        // A multi-byte character split between network chunks survives.
        let bytes = "data: \"é\"\n".as_bytes();
        assert!(lines.push(&bytes[..7]).is_empty());
        assert_eq!(lines.push(&bytes[7..]), vec!["data: \"é\"".to_string()]);
    }
}
