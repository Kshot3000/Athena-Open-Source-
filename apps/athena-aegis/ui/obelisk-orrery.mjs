// Athena Obelisk — the stage dial (APP-FACE-8 remodel,
// 2026-12-07; depth split APP-FACE-8-ORB-Z-1; premium redesign
// APP-FACE-8-RINGS-ORB-REDESIGN-1). The dial draws exactly the
// tracks the working orbs ride: the geometry comes from the
// layout's ring plan (obelisk-rings.mjs), in stage pixels, so a
// drawn track and an orb's orbit are the same line by
// construction. The strand-era dial (ORRERY_RINGS in a 244-unit
// viewBox, with decorative category markers duplicating the
// orbs) is retired on this surface; orb-orrery.mjs still serves
// the launcher/presence orrery untouched.
//
// The depth split (Kyle, 2026-12-07 12:43: "Make the orbs pass
// behind her"): each track is drawn as two half arcs — the far
// arc into the BACK dial (behind the goddess figure layer) and
// the near arc into the FRONT dial (in front of the pedestal and
// water, under the front orbs). The gold core ring splits the
// same way and never moves: it is the composition's stable
// reference.
//
// The premium finish (Kyle, 2026-12-07 13:14: "The rings and
// orbs need to be better"): the dash-fragment tracks are retired.
// Each track is now a CONTINUOUS luminous line drawn three deep —
// a wide soft glow underlay, a crisp core line carrying a
// horizontal light gradient (dim at the extremes, bright at the
// crown of the arc), and one travelling light pulse per ring: a
// short bright comet segment that circulates the whole ellipse
// at the ring's own period and direction (inner 120 s, middle
// 180 s counter-flowing, outer 240 s), so the ring's turning
// READS. The pulse obeys the plan's pulse contract
// (STAGE_PULSE_* in obelisk-rings.mjs): each half arc's pulse
// path carries the contract pathLength, the CSS dash pattern's
// period is exactly two path-lengths, and the front half runs
// half a period behind the back half, so the comet hands off at
// the extremes and wraps seamlessly. All pulse motion is
// stroke-dashoffset, gated on the stage's animated stamp, and
// dead under reduced motion (pulses hide in the still; the
// continuous tracks remain). A third dial beneath everything
// mirrors the track stack into the water — squashed, blurred,
// faint — so the track light reflects off the surface the
// goddess stands over.

import {
  obeliskRingArcPath, orbitTransform, STAGE_PULSE_PATH_LENGTH,
} from "./obelisk-rings.mjs";

const SVG = "http://www.w3.org/2000/svg";

function svgElement(tag, props) {
  const el = document.createElementNS(SVG, tag);
  for (const [key, value] of Object.entries(props)) el.setAttribute(key, value);
  return el;
}

function dial(host) {
  const svg = svgElement("svg", { "aria-hidden": "true", class: "ob-dial" });
  host.replaceChildren(svg);
  return svg;
}

// The track light gradient for one dial: user-space across the
// outer track's full width, dim at the extremes and bright at
// the centre, so each arc pools its light at its crown (the top
// of the far arc, the bottom of the near arc — both are the
// horizontal centre). The far dial's gradient is the cooler,
// dimmer family; the near dial's is brighter. The CSS classes
// keep a solid fallback colour under the gradient reference.
function trackGradient(id, centreX, radius, stops) {
  const gradient = svgElement("linearGradient", {
    id, gradientUnits: "userSpaceOnUse",
    x1: String(centreX - radius), y1: "0",
    x2: String(centreX + radius), y2: "0",
  });
  gradient.replaceChildren(...stops.map(([offset, color, opacity]) => svgElement("stop", {
    offset, "stop-color": color, "stop-opacity": opacity,
  })));
  const defs = svgElement("defs", {});
  defs.replaceChildren(gradient);
  return defs;
}

const BACK_GRADIENT = [
  ["0%", "#2b6ea6", "0.5"], ["50%", "#6fd2ff", "0.95"], ["100%", "#2b6ea6", "0.5"],
];
const FRONT_GRADIENT = [
  ["0%", "#46c4ea", "0.65"], ["50%", "#d8fcff", "1"], ["100%", "#46c4ea", "0.65"],
];

export function createOrrery(backHost, frontHost, reflectHost) {
  const backSvg = dial(backHost);
  const frontSvg = dial(frontHost);
  const reflectSvg = reflectHost ? dial(reflectHost) : null;
  let drawnKey = "";

  // Draw the plan's tracks, split by depth. Called on every
  // render; the geometry key makes redraws idempotent across
  // selection-only renders.
  function populate(plan) {
    const rings = plan?.rings ?? null;
    if (!rings) {
      if (drawnKey) {
        backSvg.replaceChildren();
        frontSvg.replaceChildren();
        if (reflectSvg) reflectSvg.replaceChildren();
        drawnKey = "";
      }
      return;
    }
    const key = [rings.width, rings.height, rings.centre.x, rings.centre.y, rings.radius].join("|");
    if (key === drawnKey) return;
    drawnKey = key;
    for (const svg of [backSvg, frontSvg, reflectSvg]) {
      if (svg) svg.setAttribute("viewBox", `0 0 ${rings.width} ${rings.height}`);
    }
    const { centre } = rings;
    // One track half, drawn three deep: glow underlay, gradient
    // core line, travelling pulse. The pulse carries the plan's
    // contract pathLength; the CSS dash pattern and keyframes do
    // the circulating. APP-UI-OVERALL-2 (Kyle, 2026-12-07 14:19):
    // two faint ECHO lines ride just outside and inside each
    // track (±5.5% of its radii, the same ellipse family), so the
    // three tracks read as the still's broad luminous multi-line
    // bands across the water instead of three lone wires. The
    // echoes are pure decoration — no orb rides them, the plan's
    // geometry is untouched — and they paint after the pulse so
    // the three-deep contract above stays the track's own stack.
    const track = (ring, half) => {
      const d = obeliskRingArcPath(rings, ring, half);
      const depth = `ob-arc-${half}`;
      const echo = (factor) => svgElement("path", {
        d: obeliskRingArcPath(rings, ring, half, ring.radius * factor, ring.ry * factor),
        class: `ob-track-echo ob-track-${ring.index} ${depth}`,
      });
      const group = svgElement("g", { transform: orbitTransform(ring) });
      group.replaceChildren(
        svgElement("path", { d, class: `ob-track-glow ob-track-${ring.index} ${depth}` }),
        svgElement("path", {
          d, class: `ob-track ob-track-${ring.index} ${depth}`,
          stroke: `url(#ob-grad-${half})`,
        }),
        svgElement("path", {
          d, pathLength: String(STAGE_PULSE_PATH_LENGTH),
          class: `ob-pulse ob-pulse-${ring.index} ob-pulse-${half} ${depth}`,
        }),
        echo(1.055),
        echo(0.945),
      );
      return group;
    };
    const core = { radius: rings.coreRadius, ry: rings.coreRy };
    const coreArc = (half) => svgElement("path", {
      d: obeliskRingArcPath(rings, core, half),
      class: `ob-core-ring ob-arc-${half}`,
    });
    backSvg.replaceChildren(
      trackGradient("ob-grad-back", centre.x, rings.radius, BACK_GRADIENT),
      coreArc("back"),
      ...rings.rings.flatMap(ring => track(ring, "back")),
    );
    frontSvg.replaceChildren(
      trackGradient("ob-grad-front", centre.x, rings.radius, FRONT_GRADIENT),
      coreArc("front"),
      ...rings.rings.flatMap(ring => track(ring, "front")),
    );
    if (reflectSvg) {
      // The water mirror: the whole track stack flipped under
      // its own base line (the outer track's lowest reach) and
      // squashed to 0.62 — a still, faint reflection; the CSS
      // blurs and dims this dial, and every other stage layer
      // paints over it.
      const outer = rings.rings[rings.rings.length - 1];
      const baseLine = outer.plane.axis + Math.hypot(outer.plane.depth, outer.plane.bank);
      const squash = 0.62;
      const mirror = svgElement("g", {
        transform: `translate(0 ${(baseLine * (1 + squash)).toFixed(2)}) scale(1 ${-squash})`,
      });
      mirror.replaceChildren(...rings.rings.map(ring => svgElement("ellipse", {
        cx: centre.x, cy: centre.y, rx: ring.radius, ry: ring.ry, transform: orbitTransform(ring),
        class: `ob-reflect-track ob-reflect-track-${ring.index}`,
      })));
      reflectSvg.replaceChildren(mirror);
    }
  }
  return { populate };
}
