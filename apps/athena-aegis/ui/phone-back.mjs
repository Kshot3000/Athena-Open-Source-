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

/** One back, one thing. True when something was put away or must stay. */
export function goBack(doc, { menu, home }) {
  const dialog = topDialog(doc);
  if (dialog) {
    // The door to a locked profile cannot be put away.
    if (dialog.classList.contains("who-door")) return false;
    // The same question the Escape key asks: a view may close a part of itself.
    const Ask = doc.defaultView.Event;
    if (dialog.dispatchEvent(new Ask("cancel", { cancelable: true }))) dialog.close();
    return true;
  }
  return menu() || home();
}
