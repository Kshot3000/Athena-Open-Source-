//! Reasoning blocks never become the answer (GROK-REASONING-STRIP-1).
//!
//! Mirrors `athena/reply_text.py`. A Qwen-family server without a
//! reasoning parser, or with a chat template that injects the opening
//! `<think>`, returns the chain of thought inline in `message.content`
//! ("<think>...</think>\n\nanswer" or "...</think>\nanswer").
//! `local_qwen_reply` returned that whole string, so the reasoning was
//! shown and spoken as Athena's answer. Only the answer is kept; a reply
//! that is only reasoning fails closed with a clear error instead of
//! showing the reasoning. Only ONE leading block is removed: a tag that
//! appears later in the answer is the answer's own text. Std only.

pub const REASONING_ONLY: &str = "The local model returned only reasoning and no answer. It likely ran out of tokens while thinking: lower the reasoning level or raise the output budget.";

/// The Aegis output-scan refusal, shared with the streaming gate.
pub const WITHHELD: &str = "Aegis withheld a credential-shaped model response. Review your prompt and remove secrets; no matched value was logged.";

const OPEN: [&str; 2] = ["<thinking>", "<think>"];
const CLOSE: [&str; 2] = ["</thinking>", "</think>"];

/// Earliest match of any tag in `lower[from..]`: (start, end) byte offsets.
fn find_tag(lower: &str, from: usize, tags: &[&str]) -> Option<(usize, usize)> {
    tags.iter()
        .filter_map(|tag| lower[from..].find(tag).map(|i| (from + i, from + i + tag.len())))
        .min_by_key(|(start, _)| *start)
}

fn starts_with_tag(lower: &str, tags: &[&str]) -> Option<usize> {
    tags.iter().find(|tag| lower.starts_with(*tag)).map(|tag| tag.len())
}

/// The answer part of one reply. `reasoning` is the server's split-out
/// `reasoning_content` / `reasoning`, when it sent one.
pub fn answer_text(content: &str, reasoning: Option<&str>) -> Result<String, String> {
    let split_reasoning = reasoning.map_or(false, |r| !r.trim().is_empty());
    let lead = content.trim_start();
    let lead_lower = lead.to_ascii_lowercase();
    let lower = content.to_ascii_lowercase();
    let mut body = content;
    let mut stripped = false;
    if let Some(open_end) = starts_with_tag(&lead_lower, &OPEN) {
        let (_, close_end) = find_tag(&lead_lower, open_end, &CLOSE)
            .ok_or_else(|| REASONING_ONLY.to_string())?;
        body = &lead[close_end..];
        stripped = true;
    } else if let Some((close_start, close_end)) = find_tag(&lower, 0, &CLOSE) {
        // Injected opening tag: the reply starts inside the reasoning.
        // Only when no opening tag precedes the close, and the close is
        // followed by a newline (a plain answer may mention the tag).
        let rest = &content[close_end..];
        let newline_follows = rest.trim_start_matches([' ', '\t']).starts_with(['\n', '\r']);
        if newline_follows && find_tag(&lower[..close_start], 0, &OPEN).is_none() {
            body = rest;
            stripped = true;
        }
    }
    if stripped {
        body = body.trim_start();
    }
    if (stripped || split_reasoning) && body.trim().is_empty() {
        return Err(REASONING_ONLY.to_string());
    }
    Ok(body.to_owned())
}

/// The answer of one local chat-completions `result` (the body of
/// `local_qwen_reply`): reasoning-only fails closed, the Aegis secret
/// screen covers the WHOLE reply (reasoning included), then only the
/// answer is returned.
pub fn local_reply(result: &serde_json::Value) -> Result<String, String> {
    let message = &result["choices"][0]["message"];
    let reasoning = message["reasoning_content"].as_str().or(message["reasoning"].as_str());
    if message["content"].as_str().map_or(true, |text| text.trim().is_empty())
        && reasoning.map_or(false, |r| !r.trim().is_empty()) {
        return Err(REASONING_ONLY.into());
    }
    let content = message["content"].as_str()
        .filter(|text| !text.trim().is_empty())
        .ok_or("The local model returned no answer")?;
    if crate::native_aegis::contains_secret_shape(content) {
        return Err(WITHHELD.into());
    }
    answer_text(content, reasoning)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ok(content: &str) -> String {
        answer_text(content, None).expect("answer")
    }

    #[test]
    fn leading_think_block_is_removed() {
        assert_eq!(ok("<think>finance? no, a bug</think>\n\ncode"), "code");
        assert_eq!(ok("  \n<THINKING>x</Thinking> ops"), "ops");
    }

    #[test]
    fn injected_open_tag_reply_is_trimmed_to_the_answer() {
        assert_eq!(ok("The user mentions an invoice...\n</think>\n\nresearch"), "research");
        assert_eq!(ok("hm</think>\r\nops"), "ops");
    }

    #[test]
    fn plain_replies_and_inline_mentions_are_unchanged() {
        for text in ["finance", "  spaced \n", "", "Close the block with </think>.",
                     "Use <think>x</think> tags", "Answer.\n<think>later</think>\nmore"] {
            assert_eq!(ok(text), text);
        }
        assert_eq!(ok("<think>a</think>\nExplain: <think>b</think>"), "Explain: <think>b</think>");
    }

    #[test]
    fn reasoning_only_replies_fail_closed() {
        for text in ["<think>the user wants fin", "<think>all thought</think>",
                     "<think>x</think>\n  \n", "thinking...\n</think>\n"] {
            assert_eq!(answer_text(text, None), Err(REASONING_ONLY.to_string()), "{text:?}");
        }
        assert_eq!(answer_text("", Some("hit the budget")), Err(REASONING_ONLY.to_string()));
        assert_eq!(answer_text("code", Some("thought")), Ok("code".to_string()));
        assert_eq!(answer_text("", Some("  ")), Ok(String::new()));
    }

    fn reply(message: serde_json::Value) -> Result<String, String> {
        local_reply(&serde_json::json!({"choices": [{"message": message}]}))
    }

    #[test]
    fn local_reply_returns_the_answer_and_keeps_old_errors() {
        use serde_json::json;
        assert_eq!(reply(json!({"content": "<think>finance?</think>\ncode"})), Ok("code".into()));
        assert_eq!(reply(json!({"content": "plain"})), Ok("plain".into()));
        assert_eq!(reply(json!({"content": "ans", "reasoning_content": "r"})), Ok("ans".into()));
        assert_eq!(reply(json!({"content": ""})), Err("The local model returned no answer".into()));
        assert_eq!(reply(json!({})), Err("The local model returned no answer".into()));
        for message in [json!({"content": null, "reasoning_content": "r"}),
                        json!({"content": "", "reasoning": "r"}),
                        json!({"content": "<think>unclosed"})] {
            assert_eq!(reply(message), Err(REASONING_ONLY.into()));
        }
    }

    #[test]
    fn secret_screen_still_covers_the_reasoning() {
        let message = serde_json::json!({
            "content": "<think>key: sk-proj-9f8e7d6c5b4a39281706f5e4d3c2b1</think>\nok"});
        assert!(reply(message).unwrap_err().starts_with("Aegis withheld"));
    }

    #[test]
    fn multibyte_text_keeps_char_boundaries() {
        assert_eq!(ok("<think>ééé</think>\nAthéna ✓"), "Athéna ✓");
        assert_eq!(ok("ünïcode\n</think>\nok ✓"), "ok ✓");
    }
}
