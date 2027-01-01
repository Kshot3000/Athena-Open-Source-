// WELCOME-1: the first minute with her. On a new PC or phone only the sleeping
// orb, the world and Athena are on the screen, and the words of the set-up
// window stand right under the orb, without a box. The tabs, the stars and the
// Ask bar come when the window goes.
//
// The window is first-run.mjs and knows nothing of this; the look is in
// first-run.css. Opened from Settings, over a chat, or where there is no room
// under the orb, it is the plain window it always was.

/** So much height the words need, in pixels. */
export const ROOM = 290;

/** Where the words go, or null where there is no place for them. `orb` is its box on the screen. */
export function placeUnder(orb, { width, height }, unit = 16) {
  if (!orb || orb.width < 40 || orb.height < 40) return null;
  const top = Math.round(orb.bottom + unit * 1.1);
  return height - top < ROOM ? null : { x: Math.round(Math.min(Math.max(orb.left + orb.width / 2, width * .3), width * .7)), top };
}

export function createFirstScene(dialog, root, orb) {
  const page = dialog.ownerDocument, win = page.defaultView;
  // Whoever asked for more contrast gets the plain window: words on a plain ground.
  const alone = () => page.documentElement.dataset.contrast !== "more" && root.dataset.view === "home" && ![...page.querySelectorAll("dialog[open]")].some(other => other !== dialog);
  let at = "";
  function draw() {
    const open = dialog.open, place = open && alone() ? placeUnder(orb.getBoundingClientRect(), { width: win.innerWidth, height: win.innerHeight }, parseFloat(win.getComputedStyle(root).getPropertyValue("font-size")) || 16) : null;
    if (place) {
      const now = `${place.x} ${place.top}`;
      if (now === at && page.documentElement.dataset.welcome === "on") return;
      at = now;
      dialog.style.setProperty("--first-x", `${place.x}px`);
      dialog.style.setProperty("--first-top", `${place.top}px`);
      dialog.dataset.scene = page.documentElement.dataset.welcome = "on";
    } else {
      delete page.documentElement.dataset.welcome;
      if (open) delete dialog.dataset.scene;
    }
  }
  // The orb finds its place a little after the window opens, and a new one when the window or the words change.
  // A move alone is seen by no observer, so its place is looked up a few times a second while the words stand there.
  let timer = 0;
  const follow = () => { draw(); win.clearInterval(timer); timer = dialog.open ? win.setInterval(draw, 200) : 0; };
  new win.MutationObserver(follow).observe(dialog, { attributes: true, attributeFilter: ["open"] });
  return Object.freeze({ draw });
}
