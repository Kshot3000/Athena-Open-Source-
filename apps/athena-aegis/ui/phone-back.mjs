// PHONE-BACK-1: Android's back gesture. MainActivity.kt asks the page first;
// only when nothing here is left to put away does Athena go to the background.

/** The window on top: the one holding the focus, else the one in the middle. */
export function topDialog(doc) {
  const open = [...doc.querySelectorAll("dialog[open]")];
  if (open.length < 2) return open[0] ?? null;
  const view = doc.defaultView;
  return [doc.activeElement, doc.elementFromPoint?.(view.innerWidth / 2, view.innerHeight / 2)]
    .map(node => node?.closest?.("dialog[open]")).find(Boolean) ?? open.at(-1);
}

/** BACK-STEP-1: the button that leads out of what is open inside a window: "All books", "All sets", "Cancel" in a form.
 *  Such a button carries the class "view-up" or the attribute data-up. With data-up="on" it opens a list and closes it
 *  again, so it counts only while the list is there, and then it comes first. Null on the window's first page. */
export function wayOut(dialog) {
  const shown = [...dialog.querySelectorAll(".view-up,[data-up]")].filter(node => !node.disabled && node.getClientRects().length), lists = node => node.dataset.up === "on";
  return shown.find(node => lists(node) && (node.ariaPressed ?? node.ariaExpanded) === "true") ?? shown.find(node => !lists(node)) ?? null;
}

/** One back, one thing. True when something was put away or must stay. */
export function goBack(doc, { menu, home }) {
  const dialog = topDialog(doc);
  if (dialog) {
    // The door to a locked profile cannot be put away.
    if (dialog.classList.contains("who-door")) return false;
    // Nor the agreement, as long as it waits for an answer.
    if (dialog.id === "agreement" && dialog.querySelector("[data-agree=close]").hidden) return false;
    // The same question the Escape key asks: a view may close a part of itself.
    const Ask = doc.defaultView.Event;
    if (dialog.dispatchEvent(new Ask("cancel", { cancelable: true }))) { const out = wayOut(dialog); if (out) out.click(); else dialog.close(); }
    return true;
  }
  return menu() || home();
}
