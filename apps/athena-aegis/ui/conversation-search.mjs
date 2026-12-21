const RESULT_LIMIT = 40;
const compact = text => text.replace(/\s+/gu, " ").trim();

function preview(text, match) {
  const start = Math.max(0, match.index - 36);
  const end = Math.min(text.length, match.index + match[0].length + 64);
  return (start ? "…" : "") + text.slice(start, end) + (end < text.length ? "…" : "");
}

export function findConversationMatches(threads, query) {
  const results = [];
  const words = compact(query);
  if (!words) return { results, truncated: false };

  // Treat punctuation literally and keep match offsets in the displayed text.
  const pattern = new RegExp(words.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&"), "iu");
  for (const thread of threads) {
    const countBefore = results.length;
    for (let index = thread.messages.length - 1; index >= 0; index--) {
      const content = compact(thread.messages[index].content);
      const match = pattern.exec(content);
      if (!match) continue;
      if (results.length === RESULT_LIMIT) return { results, truncated: true };
      results.push({ thread, messageIndex: index, preview: preview(content, match) });
    }
    if (results.length === countBefore && pattern.test(thread.title)) {
      if (results.length === RESULT_LIMIT) return { results, truncated: true };
      results.push({ thread, messageIndex: null, preview: "" });
    }
  }
  return { results, truncated: false };
}
