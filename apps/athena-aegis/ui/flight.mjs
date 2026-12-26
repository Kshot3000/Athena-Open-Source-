// FLIGHT-1: pressing a star flies into it, closing the view flies back out.
//
// A disc of light grows from what was pressed until it fills the middle of the
// screen, and the view stands there when it thins. Opened by words, it comes
// from her orb. On the way back it falls into the same star, which flares.
//
// The view is open from the first moment under it: nothing waits, and nothing
// can catch a press. The view itself is never scaled, because views measure
// themselves while they open. Only `transform` and `opacity` move, so it stays
// smooth while a 3D view is built beside it.

/** How long the way in and the way out take, and how long a press counts as the reason, in milliseconds. */
export const IN = 560, OUT = 420, FRESH = 1500;
/** The disc is drawn this wide and grown from there. */
export const DISC = 900;
// Both legs use the same texture. Other tools keep the quiet star.
const surfaces = new Map([
  ["solar", "solar"], ["water", "water"], ["translate", "language"],
  ["recorder", "sound"], ["metronome", "sound"], ["music", "sound"],
  ["writer", "paper"], ["resume", "paper"], ["invoice", "paper"], ["flash", "paper"],
  ["family", "solar"], ["privacy", "guard"]
]);
const PLACES = ".oly-stage,.oly-pages,.sidebar";

/** How much the disc must grow to cover a box from a point in it, or beside it. */
export function growth(at, { left, top, right, bottom }) {
  const far = Math.max(...[left, right].flatMap(x => [top, bottom].map(y => Math.hypot(x - at.x, y - at.y))));
  // Its rim is soft: only two thirds of it cover.
  return far / (DISC / 2 * .66);
}

/**
 * @param may whether things may move now
 * @param orb her orb on the screen, where a view comes from that was asked for in words
 */
export function createFlight(document, { may, orb, now = () => performance.now() }) {
  let pressed = null, sky = null;
  const from = new WeakMap();
  // A star presses the hidden card of its view: that second click has no place on the screen and does not count.
  document.addEventListener("click", event => {
    const node = event.target.closest?.("button,a");
    if (node?.checkVisibility()) pressed = node.closest(PLACES) ? { node, at: now() } : null;
  }, { capture: true });

  const seen = node => node.checkVisibility({ opacityProperty: true, visibilityProperty: true });
  const heart = node => node.querySelector(".oly-star,.ability-look") ?? node;
  const middle = node => { const box = heart(node).getBoundingClientRect(); return { x: box.left + box.width / 2, y: box.top + box.height / 2 }; };
  function disc(node, box, destination) {
    sky?.remove();
    sky = document.createElement("div"); sky.className = "flight"; sky.setAttribute("aria-hidden", "true");
    const surface = surfaces.get(destination);
    if (surface) sky.className += " flight-" + surface;
    const light = document.createElement("div"), at = middle(node);
    const colour = document.defaultView.getComputedStyle(node).getPropertyValue("--star");
    if (colour) light.style.setProperty("--star", colour);
    light.style.left = at.x - box.left + "px"; light.style.top = at.y - box.top + "px";
    const night = document.createElement("i"), star = document.createElement("i");
    light.append(night, star); sky.append(light); document.body.append(sky);
    return { parts: [light, night, star], big: growth(at, box) };
  }
  const size = scale => `translate(-50%,-50%) scale(${scale.toFixed(3)})`;
  /** Its size, the dark and the star each have their own way. */
  function play(parts, ways, duration) {
    const own = sky, moves = parts.map((part, i) => part.animate(ways[i], { duration, fill: "both" }));
    void Promise.allSettled(moves.map(move => move.finished)).then(() => own.remove());
  }

  return {
    /** A view has just been opened beside the tabs. */
    into(view) {
      const node = pressed && now() - pressed.at < FRESH && pressed.node.isConnected ? pressed.node : orb();
      pressed = null;
      delete view.dataset.flight;
      if (!node) return;
      from.set(view, node);
      if (!may() || !seen(node)) return;
      // Marked before it is measured, or its usual way in has moved it already. The mark
      // stays while it is open: with another animation in its place it would come in twice.
      view.dataset.flight = "";
      const { parts, big } = disc(node, view.getBoundingClientRect(), view.id);
      play(parts, [
        [{ transform: size(.05), easing: "cubic-bezier(.55,.05,.75,.6)" }, { transform: size(big), offset: .45, easing: "ease-out" }, { transform: size(big * 1.35) }],
        [{ opacity: 0 }, { opacity: 1, offset: .36 }, { opacity: 1, offset: .5, easing: "ease-in-out" }, { opacity: 0 }],
        [{ opacity: .4 }, { opacity: 1, offset: .3 }, { opacity: .8, offset: .5, easing: "ease-out" }, { opacity: 0 }]
      ], IN);
    },
    /** It is about to close, and nothing takes its place. */
    out(view) {
      const node = from.get(view), box = view.getBoundingClientRect();
      from.delete(view);
      return () => {
        // Back on another screen its star is not there: then it only closes.
        if (!node?.isConnected || !may() || !seen(node)) return;
        const { parts, big } = disc(node, box, view.id), star = node.querySelector(".oly-star");
        // The dark thins before the disc is small: a dark ball round a star is no light.
        play(parts, [
          [{ transform: size(big), easing: "cubic-bezier(.25,.6,.35,1)" }, { transform: size(.06) }],
          [{ opacity: 1, easing: "ease-out" }, { opacity: 0, offset: .5 }, { opacity: 0 }],
          [{ opacity: .2 }, { opacity: .9, offset: .25 }, { opacity: .9, offset: .7 }, { opacity: 0 }]
        ], OUT);
        star?.animate([{ scale: 1 }, { scale: 1.7, filter: "brightness(1.6)", offset: .35 }, { scale: 1 }], { duration: 700, delay: OUT * .7, easing: "ease-out" });
      };
    }
  };
}
