// VIEW-FRAME-1: one frame for every full-screen view.
//
// A view opens beside the tabs on a PC, so they stay in sight and can be
// pressed; on a small window it covers everything. Every view has the same
// button in the same place, top left, that says where it leads: back to the
// chat. The views know nothing about this: they still call showModal() and
// listen for "cancel" and "close", whatever opens or closes them.
import { wayOut } from "./phone-back.mjs";
import { GROUPS } from "./groups.mjs";
import { titleSign } from "./signs.mjs";

const ARROW = `<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><path d="M12 4 6 10l6 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
export const WORDS = "Back to chat";
/** From this width on there is room for the tabs and a view. Also in view-frame.css. */
export const BESIDE = "(min-width: 1100px)";
export const VIEWS = "dialog.pulse, dialog.world";
/** FULL-VIEW-1: the views that are a picture with panels beside it. They have a button that clears the panels. */
export const PICTURES = new Set(["graphs", "molecules", "body-view", "solar", "sky", "places", "chess", "physics", "pulse"]);
const CORNERS = `<svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path class="view-out" d="M7.5 3H3v4.5M12.5 3H17v4.5M7.5 17H3v-4.5M12.5 17H17v-4.5"/><path class="view-in" d="M3 7.5h4.5V3M17 7.5h-4.5V3M3 12.5h4.5V17M17 12.5h-4.5V17"/></svg>`;
/** SAID-1: the width her words take from the picture where they stand at its right, in a low, wide window; 0 where they are under it. */
export const wordsAside = (view, words) => words.offsetHeight && words.offsetLeft > view.clientWidth / 2 ? words.offsetWidth : 0;
/** The width a panel takes from the picture beside it: none in the full view, where only the name of what is seen is left. */
export const beside = (view, panel) => !panel || "full" in view.dataset && !("quiz" in view.dataset) ? 0 : panel.offsetWidth;

/** One press leaves the picture, a second one or Escape brings the panels back. Closing the view does too. */
function fullView(view, bar) {
  const document = view.ownerDocument, window = document.defaultView, button = document.createElement("button");
  const set = on => {
    if (on) view.dataset.full = ""; else delete view.dataset.full;
    button.setAttribute("aria-pressed", String(on)); button.title = on ? "Show the panels again" : "Show only the picture";
    // The views measure their panels when the window changes its size. This is the same question.
    window.dispatchEvent(new window.Event("resize"));
  };
  button.type = "button"; button.className = "view-full"; button.innerHTML = `${CORNERS}<span>Full view</span>`; button.title = "Show only the picture"; button.setAttribute("aria-pressed", "false");
  button.addEventListener("click", () => set(!("full" in view.dataset)));
  view.addEventListener("cancel", event => { if (!("full" in view.dataset)) return; event.preventDefault(); event.stopImmediatePropagation(); set(false); }, { capture: true });
  view.addEventListener("close", () => { if ("full" in view.dataset) set(false); });
  bar.append(button);
}

/** VIEW-ROOM-1: on a phone the card of a picture view ends where the buttons begin. How many rows they take depends on
 *  the view, the language and the size of the type, so it is measured. view-frame.css reads --foot-room. */
function footRoom(view) {
  const foot = view.querySelector(":scope > .pulse-foot") ?? view.querySelector(":scope > .w-time"), { ResizeObserver } = view.ownerDocument.defaultView;
  if (foot && ResizeObserver) new ResizeObserver(() => { if (foot.offsetHeight) view.style.setProperty("--foot-room", `${view.clientHeight - foot.offsetTop}px`); }).observe(foot);
}

/** WAY-UP-1: a view that opens one thing inside itself marks its button for the way out of it with "view-up". On a
 *  phone two arrows stood side by side. There the one arrow leads a step up, and to the chat from the view's first page. */
/** SIDEWAYS-1: where the tabs are a drawer. The same words stand in design.css, app.css and olympus.css. */
export const DRAWER = "(max-width:820px),(max-width:1000px) and (max-height:520px) and (pointer:coarse)";
export const NARROW = "(max-width: 760px)";
/** UPRIGHT-1: a tablet held upright, or a tall window of that width. There the cards of Chess, Graphs and Molecules stand side by side under the picture. */
export const UPRIGHT = "(min-width:761px) and (max-width:1100px) and (max-aspect-ratio:4/5)";
/** How much of the view's foot those cards and her words take from the picture: 0 where they stand beside it, and in the full view. */
export function beneath(view, ...parts) {
  if ("full" in view.dataset || !view.ownerDocument.defaultView?.matchMedia?.(UPRIGHT).matches) return 0;
  const tops = parts.filter(part => part?.offsetHeight).map(part => part.offsetTop); return tops.length ? view.clientHeight - Math.min(...tops) + 12 : 0;
}
function wayUp(view, bar, back) {
  const up = bar.querySelector(".view-up");
  if (up) {
    up.insertAdjacentHTML("afterbegin", ARROW); bar.prepend(up);
    const shown = () => up.getClientRects().length > 0;
    // Heard on the bar, so after the view itself has taken the step.
    bar.addEventListener("click", event => { if (up.contains(event.target) && !shown() && back.getClientRects().length) back.focus({ preventScroll: true }); });
  }
  // Escape takes the same step as the arrow, and so does Android's back gesture (phone-back.mjs). A view that puts
  // away a smaller part first has said so. Its code may have been read later, so this listens anew each time, last.
  const step = event => { if (event.target !== view || event.defaultPrevented || !view.ownerDocument.defaultView.matchMedia(NARROW).matches) return; const out = wayOut(view); if (!out) return; event.preventDefault(); out.click(); };
  view.addEventListener("cancel", () => { view.removeEventListener("cancel", step); view.addEventListener("cancel", step); }, { capture: true });
}

/** FOCUS-STAYS-1: a button that goes dark when it is pressed ("Undo", at the last step) or is drawn anew takes the
 *  keyboard with it: the arrows and Enter reached nothing any more, and a screen reader lost the place. Then the button
 *  that stands there now gets it back. Is there none, the group it was in holds the place: nothing there can be pressed
 *  by mistake, and Tab goes on from it. */
function keepPlace(view, document) {
  const window = document.defaultView; let last = 0;
  const usable = node => node.isConnected && !node.disabled && node.checkVisibility();
  function hold(node) {
    if (!node.hasAttribute("tabindex")) { node.tabIndex = -1; node.addEventListener("blur", () => node.removeAttribute("tabindex"), { once: true }); }
    node.dataset.holds = ""; node.addEventListener("blur", () => delete node.dataset.holds, { once: true }); node.focus({ preventScroll: true });
  }
  view.addEventListener("click", event => {
    const pressed = event.target.closest?.("button,summary"); if (!pressed || document.activeElement !== pressed) return;
    const all = () => [...view.querySelectorAll("button,summary")], were = all(), place = were.indexOf(pressed), mine = ++last, words = pressed.textContent, kind = pressed.className, around = []; for (let node = pressed.parentElement; node && node !== view; node = node.parentElement) around.push(node);
    const look = () => {
      const at = document.activeElement, lost = !at || at === document.body || "holds" in at.dataset;
      if (mine !== last || !view.open || !lost || [...document.querySelectorAll("dialog[open]")].at(-1) !== view) return;
      const now = all(), alike = node => node && node.className === kind && usable(node), again = usable(pressed) ? pressed : pressed.isConnected ? null : now.find(node => node.textContent === words && alike(node)) ?? (now.length === were.length && alike(now[place]) ? now[place] : null);
      if (again) again.focus({ preventScroll: true }); else if (!at || at === document.body) hold(around.find(node => node.isConnected && node.checkVisibility()) ?? view);
    };
    // Once the page is drawn, and again for what comes a moment later.
    window.requestAnimationFrame(() => window.setTimeout(look)); for (const soon of [150, 450, 1200]) window.setTimeout(look, soon);
  }, { capture: true });
}

/** FIELD-SEEN-1: a phone's keyboard takes nearly half the screen. The field it opened for comes into sight above it, and so
 *  does the next one, also where a page has buttons along its bottom edge. Nothing moves when the field is in sight. */
const FIELDS = "input:not([type=checkbox],[type=radio],[type=range],[type=file],[type=color],[type=button],[type=submit]),textarea";
function keepField(document) {
  const window = document.defaultView; let high = window.innerHeight;
  const sight = () => {
    const field = document.activeElement; if (!field?.matches?.(FIELDS) || !field.closest("dialog[open]")) return;
    const mine = at => at === field || !!at?.matches("label") && at.contains(field);
    const seen = () => { const box = field.getBoundingClientRect(), top = Math.max(box.top, 0), end = Math.min(box.bottom, window.innerHeight);
      return end - top >= Math.min(box.height * .95, window.innerHeight * .4) && [.1, .5, .9].every(part => mine(document.elementFromPoint(box.left + box.width / 2, top + (end - top) * part))); };
    for (const block of ["nearest", "center"]) if (!seen()) field.scrollIntoView({ block, behavior: "instant" });
  };
  const soon = () => window.requestAnimationFrame(() => window.requestAnimationFrame(sight));
  window.addEventListener("resize", () => { const less = window.innerHeight < high - 20; high = window.innerHeight; if (less && window.innerWidth < 600) soon(); });
  document.addEventListener("focusin", () => { if (window.innerWidth < 600 && window.innerHeight < 560) soon(); });
}

/** HALLS-3D-1: the hall of Olympus a view stands in: that of the tab its card is in, "" for a picture that fills the view
 *  by itself. view-frame.css shows it (ui/assets/halls). */
export function hallOf(view) {
  if (PICTURES.has(view.id)) return "";
  const card = view.ownerDocument.querySelector(`.ability[aria-controls="${view.id}"]`)?.id, group = GROUPS.find(({ abilities }) => abilities.includes(card));
  return group?.id ?? "";
}

/** TITLE-3D-1: the 3D thing of a page or a window stands before its name; view-frame.css shows it. */
export function signTitle(dialog) { const sign = titleSign(dialog.id); if (sign) { dialog.dataset.sign = ""; dialog.style.setProperty("--title-sign", sign); } }

/** Give one view the common frame. */
export function frameView(view) {
  const bar = view.querySelector(":scope > .pulse-bar, :scope > .w-bar"), close = bar?.querySelector(".pulse-close, [data-w=close]");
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
  const hall = hallOf(view); if (hall) view.dataset.hall = hall;
  wayUp(view, bar, close);
  if (PICTURES.has(view.id)) { fullView(view, bar); footRoom(view); }
  if (view.id === "world" || view.id === "studio") footRoom(view);
  return true;
}

/** Which view Escape is meant for: the last one opened, unless a dialog that
 *  blocks the page is on top of it. */
export const topView = (opened, blocked) => blocked ? null : opened.filter(view => view.open).at(-1) ?? null;

/** @param toChat shows the chat, whichever tab is under the view
 *  @param toView hears which view stands beside the tabs, and null when it is gone
 *  @param stays the words for the way back when it leads to where the view was opened, such as
 *    "Back to Settings", or "" when it leads to the chat. Asked each time a view opens.
 *  @param flight draws the way into a view beside the tabs, and back out (flight.mjs) */
export function frameViews(document = globalThis.document, toChat = () => {}, toView = () => {}, stays = () => "", flight = null) {
  const window = document.defaultView, wide = window.matchMedia(BESIDE), views = [...document.querySelectorAll(VIEWS)].filter(frameView);
  let opened = []; keepField(document);
  for (const dialog of document.querySelectorAll("dialog")) { keepPlace(dialog, document); signTitle(dialog); }
  // The browser tells about a closing late. When somebody asks for a page that is open, it is closed and
  // opened again at once, and the late word then stopped what the page had just begun: a metronome
  // that said "Here is your beat" and stood still. No page hears of a closing that is over.
  document.addEventListener("close", event => { if (event.target.open && views.includes(event.target)) event.stopImmediatePropagation(); }, { capture: true });
  for (const view of views) {
    const cover = view.showModal.bind(view), shut = view.close.bind(view);
    const back = view.querySelector("[data-frame=back]"), words = back.querySelector("span");
    view.showModal = () => {
      // One view at a time: the way back leads to the chat, or to Settings for a page opened there.
      for (const other of opened) if (other !== view && other.open) other.close.plain();
      opened = [view];
      // The button says where it leads. A page of Settings said "Back to chat" and went there.
      const home = stays(view); words.textContent = home || WORDS; if (home) back.dataset.stays = ""; else delete back.dataset.stays;
      if (!wide.matches) { cover(); flight?.over(view); return; }
      view.dataset.beside = "";
      view.show();
      toView(view);
      flight?.into(view);
    };
    view.close = value => {
      const beside = "beside" in view.dataset, land = flight && view.open && wide.matches === beside ? flight.out(view, !beside) : null;
      shut(value); land?.();
    };
    // Another view takes its place at once: no way back in between.
    view.close.plain = shut;
    // Escape leaves her where the view was opened; the button says "chat" and means it.
    back.addEventListener("click", () => { if ("beside" in view.dataset && !("stays" in back.dataset)) toChat(); }, { capture: true });
    // "close" arrives late: a view that was opened again meanwhile stays.
    view.addEventListener("close", () => { if (view.open) return; opened = opened.filter(other => other !== view); if ("beside" in view.dataset && !opened.length) toView(null); delete view.dataset.beside; });
  }
  // The window grew while a view covered it: now there is room for the tabs, so it goes beside them and keeps what it shows.
  // The other way round view-frame.css lets it cover the window. Before, the tabs lay over the view and its way back.
  wide.addEventListener?.("change", () => {
    const view = opened.find(one => one.open); if (!wide.matches || !view || "beside" in view.dataset) return;
    const held = view.contains(document.activeElement) ? document.activeElement : null, rolled = [view, ...view.querySelectorAll("*")].filter(node => node.scrollTop).map(node => [node, node.scrollTop]);
    view.close.plain(); view.dataset.beside = ""; view.show(); toView(view);
    held?.focus({ preventScroll: true }); for (const [node, top] of rolled) node.scrollTop = top;
  });
  // BY-HAND-1: Ctrl+Z presses the page's own Undo, unless words are being written. A page with its own rule comes first.
  document.addEventListener("keydown", event => {
    if (event.key?.toLowerCase() !== "z" || !(event.ctrlKey || event.metaKey) || event.shiftKey || event.altKey || event.defaultPrevented) return;
    const at = document.activeElement, view = [...document.querySelectorAll("dialog[open]")].at(-1); if (!view || at?.isContentEditable || at?.matches?.("input:not([type=checkbox],[type=range]),textarea") && at.value) return;
    const undo = [...view.querySelectorAll("button")].find(each => !each.disabled && Object.entries(each.dataset).some(([page, part]) => part === "undo" || part === "back" && /^(?:iv|rs|fl)$/.test(page)) && each.checkVisibility?.({ visibilityProperty: true }));
    if (undo) { event.preventDefault(); undo.click(); }
  });
  // A blocking dialog hears Escape from the browser; one beside the tabs does not.
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || event.defaultPrevented || event.isComposing) return;
    const view = topView(opened.filter(one => "beside" in one.dataset), document.querySelector("dialog:modal"));
    if (!view) return;
    event.preventDefault();
    if (view.dispatchEvent(new window.Event("cancel", { cancelable: true }))) view.close();
  });
  return views.length;
}
