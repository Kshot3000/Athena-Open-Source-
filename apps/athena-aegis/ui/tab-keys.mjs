// TAB-KEYS-1: the tabs at the left by keyboard, as in a browser: Ctrl+1 is the
// first one, Ctrl+8 the last, and Ctrl+comma is Settings, as in most programs.

/**
 * The tab a key press with Ctrl held stands for, or null.
 * The place of the key counts (`code`), not what it writes: a French keyboard
 * writes "&" with the key of the 1.
 * @param {{ key: string, code?: string }} event
 * @param {Iterable<HTMLElement>} tabs in the order of the menu
 */
export function tabForKey({ key, code = "" }, tabs) {
  const all = [...tabs], number = Number(/^(?:Digit|Numpad)([1-8])$/.exec(code)?.[1] ?? 0);
  const tab = key === "," ? all.find(one => one.dataset.group === "settings") : number ? all.filter(one => one.dataset.group !== "settings")[number - 1] : null;
  // A tab that a child's profile does not have is not opened by its number either.
  return tab && !tab.hidden && !tab.disabled ? tab : null;
}
