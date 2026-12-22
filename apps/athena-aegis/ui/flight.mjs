// FLIGHT-1: one universe. Opening a full-screen view flies into its orb and
// closing it flies back out, so nothing pops open over her (owner,
// 2026-12-22). The views themselves know nothing about this: whatever opens
// or closes them, the flight is the same.
//
// Only size and opacity move, which the graphics chip does by itself while
// the view is still loading. With motion off, views simply open.

const IN = 760, OUT = 680, EASE = "cubic-bezier(.6,.02,.25,1)";

/** The orb a view belongs to: `#solar` is opened by `#nav-solar`. */
export const orbOf = view => `app:nav-${view.id}`;

/**
 * @param stage  the sky with Athena and the orbs
 * @param around everything else on her screen, which makes way
 * @param views  the full-screen dialogs
 * @param place  (orb id) => its { x, y } on the stage, or the core's
 * @param moving () => whether motion is on
 * @param depart (closing) => called as a flight starts
 */
export function createFlight({ stage, around, views, place, moving, depart = () => {} }) {
  const flying = new Map();   // view → its running animations

  function settle(view) {
    for (const animation of flying.get(view) ?? []) animation.cancel();
    flying.delete(view);
    view.classList.remove("flying", "leaving");
  }

  function fly(view) {
    const closing = !view.open;
    settle(view);
    if (!moving()) return;
    const { x, y } = place(orbOf(view)), origin = `${x.toFixed(0)}px ${y.toFixed(0)}px`;
    depart(closing);
    view.classList.add("flying");
    // A closed view stays in sight, untouchable, until she is back.
    if (closing) view.classList.add("leaving");
    view.style.transformOrigin = stage.style.transformOrigin = origin;
    const timing = { duration: closing ? OUT : IN, easing: EASE, fill: "both", direction: closing ? "reverse" : "normal" };
    const run = [
      view.animate([{ transform: "scale(.12)", opacity: 0 }, { opacity: 0, offset: .38 }, { transform: "none", opacity: 1 }], timing),
      stage.animate([{ transform: "none", opacity: 1 }, { opacity: 1, offset: .45 }, { transform: "scale(3.4)", opacity: 0 }], timing),
      ...around.map(node => node.animate([{ opacity: 1 }, { opacity: 0, offset: .4 }, { opacity: 0 }], timing)),
    ];
    flying.set(view, run);
    run[0].finished.then(() => { if (flying.get(view) === run) settle(view); }, () => { /* A new flight took over. */ });
  }

  const watch = new MutationObserver(changes => {
    for (const view of new Set(changes.map(change => change.target))) fly(view);
  });
  for (const view of views) watch.observe(view, { attributes: true, attributeFilter: ["open"] });
  return { get active() { return flying.size > 0; } };
}
