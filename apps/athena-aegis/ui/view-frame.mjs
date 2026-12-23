// VIEW-FRAME-1: one frame for every full-screen view.
//
// Each view brought its own × in its own corner. Now all of them have the
// same button in the same place, top left, that says where it leads: back to
// the chat. The views keep their own close button, handler and all; it is
// only drawn differently, so nothing about closing can differ between them.

const ARROW = `<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M12 4 6 10l6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

export const WORDS = "Back to chat";

/** Give one view the common frame. */
export function frameView(view) {
  const bar = view.querySelector(":scope > .pulse-bar, :scope > .w-bar"), close = bar?.querySelector(".pulse-close, .w-close");
  if (!close || close.dataset.frame) return false;
  close.dataset.frame = "back";
  close.removeAttribute("aria-label");
  close.innerHTML = `${ARROW}<span>${WORDS}</span>`;
  // First on screen is first for the keyboard. What had the focus on opening
  // keeps it, so Enter never closes a view that was just opened.
  if (!view.querySelector("[autofocus]")) {
    const first = [...bar.querySelectorAll("input,select,textarea")].find(field => !field.closest("[hidden]")) ?? bar.querySelector("h1,h2");
    if (first) { if (/^H/.test(first.tagName)) first.tabIndex = -1; first.setAttribute("autofocus", ""); }
  }
  bar.prepend(close);
  return true;
}

export function frameViews(root = document) {
  return [...root.querySelectorAll("dialog.pulse, dialog.world")].filter(frameView).length;
}
