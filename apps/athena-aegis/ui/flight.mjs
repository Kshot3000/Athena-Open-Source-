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
//
// CARD-FLIGHT-1: a card has a picture, so there the picture itself is the way
// in. It grows out of its card until it fills the screen and thins over the
// view, and on the way back it falls into its place on the card. That is one
// picture and no light, so a phone and a narrow window have it too.

/** How long the way in and the way out take, and how long a press counts as the reason, in milliseconds. */
export const IN = 560, OUT = 420, FRESH = 1500;
/** The same for a card's picture, which has less far to go. */
export const GROW = 480, FALL = 360;
/** The disc is drawn this wide and grown from there. */
export const DISC = 900;
// Both legs use the same texture. Other tools keep the quiet star.
const surfaces = new Map([
  ["solar", "solar"], ["water", "water"],
  ["recorder", "sound"], ["metronome", "sound"], ["beats", "sound"], ["music", "sound"],
  ["writer", "paper"], ["resume", "paper"], ["invoice", "paper"], ["flash", "paper"],
  ["family", "solar"]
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
 * @param pictures whether a card's picture may move: also where the light is too much
 * @param orb her orb on the screen, where a view comes from that was asked for in words
 */
export function createFlight(document, { may, pictures = may, orb, now = () => performance.now() }) {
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
  /** The picture of the card that was pressed, or of the one large thing on top of Explore. */
  const look = node => { const image = node.querySelector(".ability-look img") ?? node.closest(".oly-first")?.querySelector?.("img"); return image?.naturalWidth ? image : null; };
  function picture(image, box, over) {
    sky?.remove();
    sky = document.createElement("div"); sky.className = "flight flight-picture"; sky.setAttribute("aria-hidden", "true");
    const { left, top, width, height } = image.getBoundingClientRect(), night = document.createElement("i"), frame = document.createElement("div"), shown = document.createElement("img");
    shown.src = image.currentSrc || image.src; shown.alt = "";
    Object.assign(frame.style, { left: left - box.left + "px", top: top - box.top + "px", width: width + "px", height: height + "px" });
    frame.append(shown); sky.append(night, frame); document.body.append(sky);
    // A view that covers the window lies over everything else, so its picture has to be lifted there too.
    if (over) { sky.style.left = "0"; sky.popover = "manual"; sky.showPopover(); }
    // An upright screen would show only a blurred corner of it: there it stays a wide band that ends softly in the dark.
    const wide = (box.right - box.left) / width, tall = (box.bottom - box.top) / height, full = Math.min(Math.max(wide, tall), wide * 1.9);
    if (full < tall) sky.className += " flight-band";
    const to = { x: (box.left + box.right) / 2 - left - width / 2, y: (box.top + box.bottom) / 2 - top - height / 2 };
    return { parts: [night, frame], way: (share, more = 1) => `translate(${(to.x * share).toFixed(1)}px,${(to.y * share).toFixed(1)}px) scale(${((1 + (full - 1) * share) * more).toFixed(3)})` };
  }
  function grow(view, image, over) {
    view.dataset.flight = "";
    const { parts, way } = picture(image, view.getBoundingClientRect(), over);
    play(parts, [
      [{ opacity: 0 }, { opacity: .92, offset: .36 }, { opacity: .92, offset: .5, easing: "ease-in-out" }, { opacity: 0 }],
      [{ transform: way(0), opacity: 1, easing: "cubic-bezier(.35,0,.2,1)" }, { transform: way(1), opacity: 1, offset: .52, easing: "ease-out" }, { transform: way(1, 1.06), opacity: 0 }]
    ], GROW);
  }
  function fall(image, box, over) {
    const { parts, way } = picture(image, box, over);
    play(parts, [
      [{ opacity: .6, easing: "ease-out" }, { opacity: 0, offset: .6 }, { opacity: 0 }],
      [{ transform: way(.62), opacity: 0, easing: "cubic-bezier(.3,.3,.2,1)" }, { opacity: 1, offset: .3 }, { transform: way(0), opacity: 1 }]
    ], FALL);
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
      const image = look(node); if (image && pictures() && seen(node)) return grow(view, image, false);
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
    /** A view has just been opened over the whole window: only a card's picture leads into that one. */
    over(view) {
      const node = pressed && now() - pressed.at < FRESH && pressed.node.isConnected ? pressed.node : null, image = node && look(node);
      pressed = null; from.delete(view); delete view.dataset.flight;
      if (!image || !pictures() || !seen(node) || !document.body.showPopover) return;
      from.set(view, node); grow(view, image, true);
    },
    /** It is about to close, and nothing takes its place. `over`: it covered the whole window. */
    out(view, over = false) {
      const node = from.get(view), box = view.getBoundingClientRect();
      from.delete(view);
      return () => {
        // Back on another screen its star is not there: then it only closes.
        if (!node?.isConnected || !seen(node)) return;
        const image = look(node); if (image && pictures()) return fall(image, box, over);
        if (over || !may()) return;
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
