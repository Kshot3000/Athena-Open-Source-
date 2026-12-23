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

impl StreamGate {
    pub fn new() -> Self { Self::default() }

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
        if let Some(text) = delta["content"].as_str().filter(|_| !self.recited) {
            self.content.push_str(text);
            self.stop_reciting(text.len());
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
        self.recited && !self.has_tool_call() && self.answer_offset().is_none_or(|at| self.content[at.min(self.content.len())..].trim().is_empty())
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
        let mut gate = StreamGate::new();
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
        let (mut gate, shown, _, _) = stream("Do not demand facts or verification for a draft, a common question, a greeting.", 3);
        assert!(gate.recited_only() && shown.is_empty());
        assert_eq!(gate.finish().unwrap(), crate::own_words::NOTHING_ELSE);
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
