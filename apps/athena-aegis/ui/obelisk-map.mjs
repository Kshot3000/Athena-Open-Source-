import { orbAccessibleName } from "./orb-focus.mjs";
import { orbHitTargets, orbHitTest } from "./orb-hit.mjs";
import { orbNavTarget } from "./orb-nav.mjs";
import { orbKindStyle } from "./orb-palette.mjs";
import { createOrrery } from "./obelisk-orrery.mjs";
import { obeliskRingDepth, obeliskRingTheta } from "./obelisk-rings.mjs";
import { stageNodePoint } from "./obelisk-layout.mjs";
import { goddessPullPlan, goddessRingSeats, GODDESS_PULL_PHASES, GODDESS_RETURN_SETTLE_MS } from "./goddess-presence.mjs";
import { GODDESS_ORB_STATES } from "./goddess-orbs.mjs";

// APP-FACE-7 ring-seat wiring: the layout's visible nodes are the
// gate-admitted working orbs (denied objects never reach the
// layout), so their goddess ring seats are a pure function of that
// list. The obelisk node itself is the core the rings surround —
// it is never seated. The selected orb's seat reports placement
// "dock" (it has left its ring for the Pull, APP-FACE-6); every
// other orb stays on its ring. Returns a Map keyed by node id.
export function obeliskRingSeats(nodes) {
  if (!Array.isArray(nodes)) throw new TypeError("obelisk ring seats need the layout nodes array");
  const working = nodes.filter(node => node.kind !== "obelisk");
  const selected = working.find(node => node.selected === true);
  const seats = goddessRingSeats({
    ids: working.map(node => node.id),
    selectedId: selected ? selected.id : null,
  });
  return new Map(seats.map(seat => [seat.id, seat]));
}

// APP-FACE-6 choreography wiring: the Pull plan for the layout's
// current selection, over the same gate-admitted working orbs.
// No selection is a "none" plan; a selected orb pulls to the dock.
export function obeliskPullPlan(nodes, { origin = "owner", motionAllowed = true } = {}) {
  if (!Array.isArray(nodes)) throw new TypeError("obelisk pull plan needs the layout nodes array");
  const working = nodes.filter(node => node.kind !== "obelisk");
  const selected = working.find(node => node.selected === true);
  return goddessPullPlan({
    ids: working.map(node => node.id),
    selectedId: selected ? selected.id : null,
    origin, motionAllowed,
  });
}

// APP-FACE-6 slice 3: the DOM stamp record for the layout plan's
// goddess stage (the scene-resolved goddess-orbs pull, carried by
// obeliskLayout as plan.goddess). Returns null when the plan has
// no stage. A blocked stage is re-clamped here at the render
// boundary: it carries its KIND only and its label is forced null
// even if a malformed stage object smuggled one in — a denied
// orb's name never reaches the DOM. Malformed stages throw: a
// renderer that guesses would misstate what she is holding.
export function obeliskGoddessStage(plan) {
  if (!plan || typeof plan !== "object")
    throw new TypeError("obelisk goddess stage needs the layout plan object");
  const stage = plan.goddess ?? null;
  if (stage === null) return null;
  if (typeof stage !== "object"
    || typeof stage.orbId !== "string" || !stage.orbId
    || !GODDESS_ORB_STATES.includes(stage.state)
    || typeof stage.presence !== "string" || !stage.presence)
    throw new TypeError("obelisk goddess stage must be a scene goddess stage or null");
  if (stage.state === "blocked")
    return Object.freeze({
      orbId: stage.orbId, state: "blocked", presence: stage.presence,
      kind: stage.kind ?? null, label: null, dock: null, docked: false,
    });
  return Object.freeze({
    orbId: stage.orbId, state: stage.state, presence: stage.presence,
    kind: null, label: stage.label ?? null, dock: stage.dock ?? null,
    docked: stage.state === "docked",
  });
}

// APP-FACE-7 slice 6: which orb (if any) renders the Return
// settle this render — the previously docked orb, no longer
// selected, still present. A vanished object returns null: it is
// cleared, never left as a ghost (design §"Return").
export function obeliskReturningId(nodes, lastDockedId, selectedId) {
  if (!Array.isArray(nodes)) throw new TypeError("obelisk returning id needs the layout nodes array");
  if (lastDockedId === null || lastDockedId === selectedId) return null;
  return nodes.some(row => row.id === lastDockedId) ? lastDockedId : null;
}

const glyphs = Object.freeze({
  document: "▤", folder: "▱", diamond: "◇", spine: "◈",
  spark: "✧", wrench: "⚒", note: "▥", chip: "⬡", spiral: "◎", orbit: "◉",
  cluster: "≋",
});
export function obeliskElement(tag, text, className) {
  const el = document.createElement(tag);
  if (text !== undefined) el.textContent = text;
  if (className) el.className = className;
  return el;
}

export function obeliskButton(text, click, className) {
  const el = obeliskElement("button", text, className);
  el.type = "button";
  el.addEventListener("click", click);
  return el;
}

export function obeliskGlyph(icon) {
  const mark = obeliskElement("span", glyphs[icon], "ob-filter-mark");
  mark.setAttribute("aria-hidden", "true");
  return mark;
}

export const obeliskClusterName = row => `${row.name} · ${row.count} items`;
const accessibleName = row => row.kind === "cluster" ? obeliskClusterName(row) : orbAccessibleName(row);

export function createObeliskMap(root, { select, pan, zoom, state }) {
  const field = root.querySelector("#ob-map");
  const canvas = field.querySelector("svg");
  const nodes = field.querySelector(".ob-nodes");
  // APP-FACE-8-ORB-Z-1: the back node layer sits behind the
  // goddess figure (before her in the stage's DOM order); the
  // front layer stays in the projection above the pedestal. An
  // orb's button moves between the two as its orbit crosses the
  // track extremes — one element, re-layered, never duplicated.
  const nodesBack = field.querySelector(".ob-nodes-back");
  const list = root.querySelector("#ob-list");
  const orrery = createOrrery(
    field.querySelector(".ob-orrery"),
    field.querySelector(".ob-orrery-front"),
    field.querySelector(".ob-orrery-reflect"),
  );
  let layout, camera, angle = 0, drag = null;
  let nodeButtons = [];
  // The orb docked by the previous render (APP-FACE-7 slice 6):
  // when it stops being selected it returns to its ring seat over
  // the plan's 180 ms settle instead of snapping back.
  let lastDockedId = null;
  const pointers = new Map();
  let hovered = null, preview = null, hitTargets = null;
  let positions = [];

  // Resolve the nearest actual painted centre, including bob and pan.
  // Build targets on demand and reuse them while the orbit is held.
  function hit(point) {
    if (!layout || field.hidden || !camera) return null;
    hitTargets ??= orbHitTargets({ mapNodes: positions });
    return orbHitTest(hitTargets, point.x - camera.tx, point.y - camera.ty);
  }

  function aim(id) {
    const next = id && nodeButtons.find(b => b.dataset.node === id &&
      b.dataset.kind !== "obelisk" && b.dataset.goddessStage !== "blocked") || null;
    if (next === preview) return;
    if (preview) delete preview.dataset.aim;
    preview = next;
    if (preview) preview.dataset.aim = "true";
    // Reproject once, even with Rotation off. A far-side target is
    // raised above the gown while being examined, then returns.
    if (camera) transform(camera);
  }

  function focusId() {
    const active = document.activeElement;
    return field.contains(active) && active.matches(".ob-node:focus-visible") ? active.dataset.node : null;
  }

  function hover(id) {
    hovered = id;
    aim(id ?? focusId());
  }
  field.addEventListener("focusin", event => {
    if (event.target.matches(".ob-node:focus-visible")) {
      hovered = null;
      aim(event.target.dataset.node);
    }
  });
  field.addEventListener("focusout", () => {
    // Reparenting can transiently clear focus. Resolve after the move.
    queueMicrotask(() => aim(hovered ?? focusId()));
  });
  field.addEventListener("pointerleave", () => { if (!pointers.size) hover(null); });

  function transform(viewport, nextAngle = angle) {
    camera = viewport;
    angle = nextAngle;
    field.style.setProperty("--ob-angle", angle + "rad");
    field.style.setProperty("--ob-x", camera.tx + "px");
    field.style.setProperty("--ob-y", camera.ty + "px");
    if (!layout || field.hidden) return;
    hitTargets = null;
    positions = layout.nodes.map(node => stageNodePoint(layout, node, angle));
    let side = 0;
    positions.forEach((position, index) => {
      const button = nodeButtons[index];
      if (!button) return;
      // The life layer (APP-FACE-8-RINGS-ORB-REDESIGN-1, Kyle
      // 2026-12-07 13:16): a seated orb FLOATS on its track — a
      // gentle bob/sway of a couple of pixels riding the orbit,
      // phased by the seat's own eased travelling angle so no
      // two orbs sway together — and it RECEDES smoothly as it
      // rounds the far arc: --orb-recede is the sine of the same
      // angle (0 at the extremes, 1 at the far crown), and the
      // CSS turns it into a continuous dim + slight scale-down
      // instead of the old binary back-layer flip. The orb being
      // read (pressed/docked) never bobs or recedes. The offsets
      // stay inside the glow and feed the same tap and keyboard plan.
      let bobX = 0, bobY = 0, recede = 0;
      if (position.ringSeat && layout.rings && button.getAttribute("aria-pressed") !== "true") {
        const theta = obeliskRingTheta(layout.rings, position.ringSeat, angle);
        bobX = Math.sin(theta * 2 + position.ringSeat.phase) * 1.4;
        bobY = Math.cos(theta * 2 + position.ringSeat.phase * 1.7) * 2.2;
        recede = Math.max(0, -Math.sin(theta));
      }
      const recedeKey = String(Math.round(recede * 50) / 50);
      if (button.dataset.recede !== recedeKey) {
        button.dataset.recede = recedeKey;
        button.style.setProperty("--orb-recede", recedeKey);
      }
      position.x += bobX;
      position.y += bobY;
      button.style.transform = `translate3d(${position.x - 24}px,${position.y - 24}px,0)`;
      // Sunlight follows the same projected coordinates as the hit target.
      // Quantize the highlight so a slow orbit rarely invalidates paint.
      if (layout.rings?.universe && position.ringSeat) {
        const dx = layout.rings.centre.x - position.x;
        const dy = layout.rings.centre.y - position.y;
        const scale = 15 / Math.max(1, Math.hypot(dx,dy));
        const sun = (50 + Math.round(dx*scale)*2) + "% " + (50 + Math.round(dy*scale)*2) + "%";
        if (button.dataset.sun !== sun) {
          button.dataset.sun = sun;
          button.style.setProperty("--sun", sun);
        }
      }
      const examined = button === preview || position.selected === true;
      if (button === preview && position.ringSeat) {
        side = Math.max(-1, Math.min(1, (position.x - layout.rings.centre.x) / (position.ringSeat.radius * .7)));
      }
      if (examined || button.dataset.label === "chip" || position.kind === "cluster") {
        const x = position.x + camera.tx, y = position.y + camera.ty;
        const margin = Math.min(112, layout.rings.width / 2);
        button.style.setProperty("--chip-offset", (Math.max(margin, Math.min(layout.rings.width - margin, x)) - x) + "px");
        button.dataset.chipBelow = String(y < 108);
        button.dataset.chipAbove = String(y > layout.rings.height - 128);
      }
      // APP-FACE-8-ORB-Z-1 depth split: a seated orb renders in
      // the back layer while its orbit is on the track's far
      // half (passing behind her) and in the front layer on the
      // near half. The depth derives from the same ring plan as
      // the position, so the layer flips exactly at the track
      // extremes. The hub carries no seat: it stays in front,
      // where its invisible hit area has always lived.
      const depth = !examined && position.ringSeat && layout.rings
        ? obeliskRingDepth(layout.rings, position.ringSeat, angle) : "front";
      if (button.dataset.depth !== depth) {
        button.dataset.depth = depth;
        // Reparenting a focused button can blur it in native WebViews.
        const heldFocus = document.activeElement === button;
        (depth === "back" ? nodesBack : nodes).appendChild(button);
        if (heldFocus) button.focus({ preventScroll: true });
      }
    });
    if (field.dataset.orbSide !== String(side)) field.dataset.orbSide = String(side);
    if (field.dataset.aiming !== String(!!preview)) field.dataset.aiming = String(!!preview);
  }

  function mapButton(row, label, seat = null, pull = null, returning = false, stage = null) {
    const observer = obeliskButton(undefined, event => {
      // Pointer activation already ran through the hit plan. Keyboard
      // and assistive-technology click events use the focused identity.
      if (!event.detail) select(row.id);
    }, "ob-node");
    observer.dataset.node = row.id;
    observer.dataset.kind = row.kind;
    observer.dataset.label = label?.mode || "none";
    if (seat) {
      // The orb's goddess ring seat (APP-FACE-7): which base ring
      // carries it, and whether it is seated or docked (selected).
      observer.dataset.goddessRing = String(seat.ring);
      observer.dataset.goddessPlacement = seat.placement;
      observer.style.setProperty("--orb-orbit-period", seat.periodMs + "ms");
    }
    if (pull && pull.selectedId === row.id) {
      // The Pull choreography for this orb (APP-FACE-6): data only —
      // the renderer consumes the phase timeline; opening never
      // waits for it.
      observer.dataset.goddessPull = pull.action;
      observer.dataset.goddessPullMs = String(pull.totalMs);
      observer.style.setProperty("--orb-pull-scale", String(pull.orbScale ?? 1));
      observer.style.setProperty("--orb-pull-ms", pull.totalMs + "ms");
    } else if (returning && pull) {
      // The Return (design §"Return"): this orb was docked by the
      // previous render and is no longer selected — it settles back
      // to its ring seat over the plan's return settle (180 ms),
      // starting from the dock scale. Data only, like the Pull.
      observer.dataset.goddessPull = "return";
      observer.dataset.goddessPullMs = String(pull.returnSettleMs ?? GODDESS_RETURN_SETTLE_MS);
      observer.style.setProperty("--orb-pull-scale",
        String(GODDESS_PULL_PHASES[GODDESS_PULL_PHASES.length - 1].orbScale));
      observer.style.setProperty("--orb-return-ms", (pull.returnSettleMs ?? GODDESS_RETURN_SETTLE_MS) + "ms");
    }
    if (stage && stage.orbId === row.id) {
      // The goddess stage for this orb (APP-FACE-6 slice 3): the
      // scene-resolved pull state, data only — the presence layer
      // and CSS consume it; a blocked orb is stamped by state
      // alone, its kind lives on the field stamp, never a label.
      observer.dataset.goddessStage = stage.state;
    }
    observer.tabIndex = -1;

    observer.setAttribute("aria-label", accessibleName(row));
    observer.setAttribute("aria-pressed", String(row.selected === true));
    const style = orbKindStyle(row.kind === "cluster" ? "folder" : row.kind);
    observer.style.setProperty("--orb-color", style.hex);
    const orb = obeliskElement("span", glyphs[row.kind === "cluster" ? "cluster" : style.icon], "ob-orb");
    orb.setAttribute("aria-hidden", "true");
    // APP-FACE-8-A-REMOVE-1 (Kyle, 2026-12-07): the hub renders
    // NOTHING on the stage — the cosmic A medallion sat in front
    // of her legs. The A lives on the pedestal now (carved into
    // the pedestal asset itself); the hub button stays as an invisible
    // hit area at the track centre, and its name survives only in
    // the aria-label and the List view.
    if (row.kind === "obelisk") orb.textContent = "";
    const count = layout.strands.filter(strand => strand.from === row.id).length;
    // Light-point scale (APP-UI-OVERALL-2, Kyle 2026-12-07
    // 14:19): in the gold-standard still the orbs ride the broad
    // tracks as small bright LIGHT-POINTS, not jewel buttons —
    // the jewel paint (specular dome, kind colour, glow) stays,
    // at point size. The kind glyph reads when the point is in
    // hand: hover, focus, pressed and docked grow the point via
    // the --orb-size overrides in obelisk.css. This supersedes
    // the RINGS-ORB redesign's jewel scale at Kyle's verdict.
    const diameter = row.kind === "file" ? 16 : row.kind === "folder" ? 18 + Math.min(8, count * 2) :
      row.kind === "cluster" ? 26 : 19;
    observer.style.setProperty("--orb-size", diameter + "px");
    // Each orb breathes on its own offset (same redesign): a
    // deterministic hash of the id staggers the 4.8 s glow cycle
    // so the field never pulses in sync.
    let breathHash = 0;
    for (const ch of row.id) breathHash = (breathHash * 31 + ch.charCodeAt(0)) >>> 0;
    observer.style.setProperty("--orb-breath-delay", `${-(breathHash % 4800)}ms`);
    const chip = row.kind === "cluster" ? obeliskClusterName(row) : label?.text || row.name;
    // The hub's "Obelisk" chip comes off the map stage with the
    // disc (the A-REMOVE-1 rules in obelisk.css hide the orb
    // itself); Fit-scope, focus and the List view are unchanged,
    // and the presence-plate emblem is untouched.
    if (row.kind === "obelisk") {
      observer.append(orb);
    } else {
      observer.append(orb, obeliskElement("span", chip, "ob-chip"));
    }
    return observer;
  }

  function render(plan, view) {
    hovered = preview = hitTargets = null;
    positions = [];
    field.dataset.orbSide = "0";
    field.dataset.aiming = "false";
    layout = plan;
    // The goddess stage stamps (APP-FACE-6 slice 3) live on the
    // field, which persists across renders: stamp the current
    // stage, or clear every stamp when this plan has none — a
    // stale stage must never outlive the plan that produced it.
    const goddessStage = obeliskGoddessStage(plan);
    if (goddessStage) {
      field.dataset.goddessStage = goddessStage.state;
      field.dataset.goddessPresence = goddessStage.presence;
      if (goddessStage.state === "blocked" && goddessStage.kind)
        field.dataset.goddessKind = goddessStage.kind;
      else delete field.dataset.goddessKind;
    } else {
      delete field.dataset.goddessStage;
      delete field.dataset.goddessPresence;
      delete field.dataset.goddessKind;
    }
    orrery.populate(plan.rings?.universe ? null : plan);
    const prior = document.activeElement?.dataset.node;
    field.hidden = view !== "map";
    list.hidden = view !== "list";
    if (view === "list") {
      canvas.replaceChildren();
      nodes.replaceChildren();
      nodesBack.replaceChildren();
      nodeButtons = [];
      lastDockedId = null;
      list.replaceChildren(...plan.rows.map(row => {
        const style = orbKindStyle(row.kind === "cluster" ? "folder" : row.kind);
        const text = row.kind === "cluster" ? obeliskClusterName(row) :
          row.kind === "obelisk" ? "Obelisk · Fit scope" : `${row.name} · ${style.label}`;
        const action = obeliskButton(undefined, () => select(row.id));
        action.dataset.node = row.id;
        action.style.paddingInlineStart = 12 + Math.min(5, row.depth) * 12 + "px";
        action.setAttribute("aria-label", accessibleName(row));
        action.setAttribute("aria-pressed", String(row.selected === true));
        action.append(obeliskGlyph(row.kind === "cluster" ? "cluster" : style.icon), text);
        return action;
      }));
    } else {
      list.replaceChildren();
      // APP-FACE-8 remodel (Kyle, 2026-12-07): no strands on the
      // stage. The orbs ride the rings around her; nothing is
      // drawn on lines sticking out from her. The strand data
      // stays in the layout (the List view and counts use the
      // same plan) — it is simply never painted here.
      canvas.replaceChildren();
      nodesBack.replaceChildren();
      const labels = new Map(plan.labels.map(label => [label.id, label]));
      const seats = obeliskRingSeats(plan.nodes);
      const pull = obeliskPullPlan(plan.nodes);
      // A previously docked orb that is no longer selected (and
      // still exists — a vanished object is cleared, never a ghost)
      // renders one Return settle; then the memory clears.
      const returningId = obeliskReturningId(plan.nodes, lastDockedId, pull.selectedId);
      lastDockedId = pull.selectedId;
      const buttons = plan.nodes.map(row => mapButton(row, labels.get(row.id), seats.get(row.id) ?? null, pull, row.id === returningId, goddessStage));
      const active = buttons.find(button => button.dataset.node === prior) ||
        buttons.find(button => button.getAttribute("aria-pressed") === "true") || buttons[0];
      if (active) active.tabIndex = 0;
      nodes.replaceChildren(...buttons);
      nodeButtons = buttons;
    }
    if (prior) focusNode(prior);
  }

  function focusNode(id) {
    // A map orb may sit in either depth layer (APP-FACE-8-ORB-Z-1);
    // both are searched, and the roving tabindex clears across both.
    const scopes = field.hidden ? [list] : [nodes, nodesBack];
    const button = scopes.flatMap(scope => [...scope.querySelectorAll("[data-node]")])
      .find(el => el.dataset.node === id);
    if (!button) return false;
    if (!field.hidden) {
      const previous = scopes.map(scope => scope.querySelector('[tabindex="0"]')).find(Boolean);
      if (previous) previous.tabIndex = -1;
      button.tabIndex = 0;
    }
    button.focus({ preventScroll: !field.hidden });
    return true;
  }

  function localPoint(event) {
    const bounds = field.getBoundingClientRect();
    return { x: event.clientX - bounds.left, y: event.clientY - bounds.top };
  }

  field.addEventListener("pointerdown", event => {
    if (event.button !== 0) return;
    const point = localPoint(event);
    field.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, point);
    if (pointers.size === 1) {
      const id = hit(point);
      drag = { point, origin: state().viewport, moved: false, id, layout };
      hover(id);
    } else if (pointers.size === 2) {
      hover(null);
      const [a,b] = pointers.values();
      drag = { distance: Math.hypot(a.x-b.x, a.y-b.y) || 1, scale: state().viewport.scale, moved: true };
    }
  });
  field.addEventListener("pointermove", event => {
    if (!drag || !pointers.has(event.pointerId)) {
      if (!pointers.size && event.pointerType === "mouse") hover(hit(localPoint(event)));
      return;
    }
    const point = localPoint(event);
    pointers.set(event.pointerId, point);
    if (drag.distance !== undefined && pointers.size === 2) {
      const [a,b] = pointers.values();
      zoom(drag.scale * Math.hypot(a.x-b.x, a.y-b.y) / drag.distance);
    } else if (drag.point) {
      const dx = point.x-drag.point.x, dy = point.y-drag.point.y;
      if (drag.moved || Math.hypot(dx,dy) > 5) {
        drag.moved = true;
        hover(null);
        pan(drag.origin.tx+dx, drag.origin.ty+dy);
      }
    }
  });
  function pointerEnd(event) {
    if (!pointers.delete(event.pointerId)) return;
    // Never switch to a neighbouring object under a drifting finger.
    // A pinch, cancellation, lost capture or layout change cancels the tap.
    const tap = drag && !drag.moved && drag.layout === layout && event.type === "pointerup";
    const id = tap ? drag.id : null;
    if (!pointers.size) drag = null;
    hover(null);
    if (id && hit(localPoint(event)) === id) select(id);
  }
  field.addEventListener("lostpointercapture", pointerEnd);
  field.addEventListener("pointerup", pointerEnd);
  field.addEventListener("pointercancel", pointerEnd);
  field.addEventListener("wheel", event => {
    event.preventDefault();
    zoom(state().viewport.scale * (event.deltaY < 0 ? 1.12 : .9));
  }, { passive: false });
  field.addEventListener("keydown", event => {
    const directions = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" };
    const direction = directions[event.key];
    if (!direction || !layout) return;
    const current = event.target.closest("[data-node]")?.dataset.node;
    if (!current) return;
    event.preventDefault();
    const byId = new Map(positions.map(row => [row.id, row]));
    const target = orbNavTarget(byId, new Set(byId.keys()), current, direction);
    if (target.moved) focusNode(target.to);
  });

  return { field, list, render, transform, focusNode, get interacting() {
    // Hold while targeting an orb with mouse, touch or keyboard.
    return pointers.size > 0 || !!preview || !!focusId();
  } };
}
