/**
 * TYPE-AT-ONCE-1: whoever starts to type while no field has the keyboard means
 * the Ask bar. Right after the start, and after "Back to chat", the letters
 * went nowhere until the bar was pressed. The bar takes the keyboard while the
 * key goes down, so the first letter stands in it too. The space bar and Enter
 * press the button that is marked, and stay with it.
 */
const FIELDS = "input,textarea,select,[contenteditable]:not([contenteditable=false]),[role=textbox],[role=listbox],[role=menu],[role=application],audio,video,iframe";

/** Is this key the first letter of something, or something pasted? */
export function beginsText(event) {
  if (event.defaultPrevented || event.isComposing || event.repeat) return false;
  // AltGr is Ctrl and Alt together on Windows, and writes @ and €.
  const writes = event.getModifierState?.("AltGraph");
  if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "v") return true;
  if (!writes && (event.ctrlKey || event.metaKey || event.altKey)) return false;
  return event.key === "Dead" || event.key !== " " && [...event.key].length === 1;
}

/** `free()`: nothing stands over the main screen. */
export function typeAtOnce(field, { free = () => true } = {}) {
  const page = field.ownerDocument;
  // After a click on plain words in a page, leaving it gives the field the keyboard but leaves the caret among those
  // words: the field looked ready and every letter was lost (seen in Chromium). Saying the place again moves the caret.
  field.addEventListener("focus", () => field.setSelectionRange(field.selectionStart, field.selectionEnd, field.selectionDirection));
  page.addEventListener("keydown", event => {
    if (!beginsText(event) || event.target.closest?.(FIELDS) || field.disabled || field.readOnly || !field.checkVisibility() || page.querySelector("dialog[open],[popover=auto]:popover-open,#tour:popover-open") || !free()) return;
    field.focus({ preventScroll: true });
    field.setSelectionRange(field.value.length, field.value.length);
  });
}
