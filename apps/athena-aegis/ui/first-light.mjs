// FIRST-LIGHT-1: the first picture when she opens. The orb comes up in the
// dark, and then it lights the stars: a light runs out to each big one, from
// the top down, it flares, and its thread draws itself to its two small ones.
//
// The marks are here, the look is in olympus.css. Nothing waits for it: every
// star can be pressed from the first moment, and leaving the home screen ends
// it. It is shown once, the first time she is seen after a start.

/** How long the stars wait for an orb that is slow to come, and how long the whole takes, in milliseconds. */
export const PATIENCE = 700, LASTS = 2700;

export function createFirstLight(root, { wait = setTimeout, stop = clearTimeout } = {}) {
  let state = "new", orb = false, timer = 0;
  const next = (name, then, after) => { stop(timer); root.dataset.dawn = state = name; timer = wait(then, after); };
  const light = () => { if (state === "dark") next("light", end, LASTS); };
  function end() {
    stop(timer);
    state = "over";
    delete root.dataset.dawn;
  }
  return {
    /** She is on the screen and may move. `home`: with the home screen in the middle. */
    seen(home) {
      if (!home) { if (state !== "over") end(); return; }
      if (state !== "new") return;
      next("dark", light, PATIENCE);
      if (orb) light();
    },
    /** The orb can be drawn. */
    lit() { orb = true; light(); },
    end
  };
}
