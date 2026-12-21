// APP-CHAT-EDIT-1: edit your newest message and ask again.
//
// Only the owner's newest message can be edited, and only while it
// is the last message or is followed by exactly one answer. Sending
// the edit replaces that message and its answer; nothing earlier in
// the conversation changes. The old pair stays in the transcript
// until the new answer lands (see sendMessage replaceTail), so a
// failed or interrupted edit never loses it.
//
// An edit never starts or replaces a local memory/reminder command:
// running one from an edit would execute a store change the owner may
// not have meant as a command, and replacing one would pretend its
// store effect was undone when only the transcript changed. app.js
// refuses those edits plainly (see submitPrompt); this decides, given
// the app's own command recogniser as `isCommand`.
export function editInvolvesCommand(edit, content, isCommand) {
  if (!edit || typeof isCommand !== "function") return false;
  return Boolean(isCommand(edit.original) || isCommand(content));
}

// True only when the thread title was auto-derived from the edited
// message itself (it is the first message and the title is exactly
// what `deriveTitle` makes of its original text). A title from any
// other source is the owner's and an edit never rewrites it.
export function editRetitlesTitle(edit, thread, deriveTitle) {
  if (!edit || !thread || edit.index !== 0 || typeof deriveTitle !== "function") return false;
  return thread.title === deriveTitle(edit.original);
}

// Pure functions only: app.js owns the DOM and the send path.

export const EDIT_LABELS = Object.freeze({
  edit: "Edit",
  editAria: "Edit this message and ask again",
  cancel: "Cancel edit",
  cancelAria: "Keep the message as it was",
  editing: "Editing",
  promptHint: "Edit your message, then press Ask. Esc cancels.",
  started: "Editing your last message. Press Ask to replace it and its answer, or Esc to cancel.",
  cancelled: "Edit cancelled. Your message and its answer are unchanged.",
  replaced: "Your edited message replaced the earlier one and its answer.",
});

// Index of the owner's message that may be edited, or -1.
export function editableUserIndex(messages) {
  if (!Array.isArray(messages) || messages.length === 0) return -1;
  const last = messages.length - 1;
  if (messages[last]?.role === "user") return last;
  if (last >= 1 && messages[last - 1]?.role === "user" && messages[last]?.role !== "user") {
    // A memory reply is the app's own answer to that message's store
    // command — a record of a store change, not a model answer — so
    // the pair is not an editable question and answer. A reminder
    // source stays editable: it may be a delivery that landed after
    // an unanswered message (planEditSend keeps deliveries), and a
    // reminder command reply is refused at Ask by the command check.
    if (messages[last]?.source === "memory") return -1;
    return last - 1;
  }
  return -1;
}

// Start an edit: remembers which message, its text, and whatever the
// owner had typed in the composer so cancel can restore it.
export function beginEdit(thread, composerDraft = "") {
  const index = editableUserIndex(thread?.messages);
  if (index < 0) return null;
  const message = thread.messages[index];
  return Object.freeze({
    threadId: thread.id,
    index,
    message,
    original: String(message.content ?? ""),
    stash: String(composerDraft ?? ""),
  });
}

// An edit stays valid only while the same message is still the
// editable one in the same thread (a new reply, a reminder delivery or
// a chat switch ends it).
export function editStillValid(edit, thread) {
  if (!edit || !thread || thread.id !== edit.threadId) return false;
  const index = editableUserIndex(thread.messages);
  return index === edit.index && thread.messages[index] === edit.message;
}

// What sending the edit does to the transcript: everything from the
// edited message on is removed (and kept for restore on failure).
export function planEditSend(edit, thread, text) {
  const content = String(text ?? "").trim();
  if (!content) return { ok: false, reason: "empty" };
  if (!editStillValid(edit, thread)) return { ok: false, reason: "stale" };
  // The removed tail is the edited message plus its own answer. A
  // reminder delivery that landed after a still-unanswered message is
  // not that message's answer: it stays in the transcript, in front of
  // the edited pair, rather than being swept away by the replacement.
  let removed = thread.messages.slice(edit.index);
  if (removed.length > 1 && removed[1]?.source === "reminder") removed = removed.slice(0, 1);
  return {
    ok: true,
    keep: thread.messages.slice(0, edit.index),
    removed,
    content,
  };
}
