import { portraitStars } from "./portrait-stars.mjs";
import { mountSphere } from "./athena-sphere.mjs";

function signal(stage) {
  const state = stage.dataset.presence || "idle";
  const energy = state === "speaking" && document.getElementById("hero").dataset.voiceDriven === "true"
    ? Number(document.body.style.getPropertyValue("--athena-voice")) : 0;
  return { state, energy };
}

// The home always opens close, including installs with a legacy saved view.
// Only the object map uses a separate layout.
export function setupPortrait(hero,startPortrait) {
  const route = id => () => {
    const target = document.getElementById(id);
    if (!target || target.disabled || target.getAttribute("aria-disabled") === "true") return false;
    target.click();
  };
  hero.dataset.visual="portrait";
  hero.dataset.framing="close";
  portraitStars(hero,[
    ["Tools",route("nav-tools")],
    ["Sessions",route("find-conversations")],
    ["Files",route("nav-files")],
    ["Photos",route("nav-photos")],
    ["Memory",route("nav-memory")],
    ["Skills",route("nav-skills")]
  ]).hidden=false;
  return startPortrait();
}

export function mapUniverse(field, root, currentPlan, viewport, held) {
  const canvas = field.querySelector(".universe-map");
  if (!canvas) return null;
  return mountSphere(canvas, () => {
    const plan = currentPlan();
    if (!plan?.universe || field.hidden || !root.open) return null;
    return {
      ...signal(field), x:plan.centre.x + viewport().tx, y:plan.centre.y + viewport().ty, radius:plan.radius,
      orbits:plan.orbits,
      map:true, live:root.dataset.rotating === "true" && !held(),
    };
  });
}
