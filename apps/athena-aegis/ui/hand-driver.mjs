/**
 * HANDS-1: turns hands into the same pointer events a mouse sends, so every
 * view that can be dragged, zoomed and picked works without knowing.
 *
 * What a hand may touch is a short list: the Constellation and its orbs, the
 * drawing in an open view, and a view's own Close button. Everything else on
 * the page is out of reach, above all approvals: a wave is never consent.
 */
export const HAND_POINTER = 9001;
const SLOP = 20;            // pixels a held hand may tremble and still be picking
const LONG = 1200;           // milliseconds after which a still hold is not a pick, slow frames counted short
const BEFORE = 110;         // aim from just before the fingers closed
const FOLLOW = 38;          // milliseconds the light takes to reach the hand
const THROW = 520, COAST = 300, REST = 45;  // pixels per second, milliseconds, pixels per second
const NOTCH = .045;         // one step of zoom, as a natural logarithm

/**
 * @param {object} deps
 * @param {() => {width:number,height:number}} deps.size
 * @param {(x:number,y:number) => ({target:any, surface:any, press:boolean}|null)} deps.pick what a hand may touch there
 * @param {(kind:string, target:any, detail:object) => void} deps.send
 */
export function createHandDriver({ size, pick, send }) {
  let hands = [], press = null, coast = null, zoom = null, over = null, wait = false, last = 0;
  const lights = new Map();

  const lift = kind => { const { target, x, y } = press ?? coast; send(kind, target, { x, y, buttons: 0 }); press = coast = null; };
  function hover(next, x, y) {
    if (over?.target !== next?.target) { if (over) send("leave", over.target, { x, y }); if (next) send("enter", next.target, { x, y }); over = next; }
    else if (next) send("pointermove", next.target, { x, y, buttons: 0 });
  }
  function begin(light, now) {
    if (coast) lift("pointerup");
    const from = light.trail.find(spot => now - spot.at <= BEFORE) ?? light, found = pick(from.x, from.y);
    if (!found) { wait = true; return; }
    hover(found, from.x, from.y);
    press = { id: light.id, ...found, held: 0, from: { x: from.x, y: from.y }, x: from.x, y: from.y, base: null, vx: 0, vy: 0 };
    send("pointerdown", found.target, { x: press.x, y: press.y, buttons: 1 });
  }
  function carry(light, dt) {
    press.held += dt;
    if (!press.base) {
      const dx = light.x - press.from.x, dy = light.y - press.from.y, far = Math.hypot(dx, dy);
      if (far < SLOP) return;
      press.base = { x: press.from.x + dx / far * SLOP, y: press.from.y + dy / far * SLOP };
    }
    const x = press.from.x + light.x - press.base.x, y = press.from.y + light.y - press.base.y, share = 1 - Math.exp(-dt / 60);
    press.vx += ((x - press.x) / dt * 1000 - press.vx) * share; press.vy += ((y - press.y) / dt * 1000 - press.vy) * share;
    if (x === press.x && y === press.y) return;
    press.x = x; press.y = y;
    send("pointermove", press.target, { x, y, buttons: 1 });
  }
  function release() {
    if (press.base) {
      if (Math.hypot(press.vx, press.vy) > THROW) { coast = press; press = null; } else lift("pointerup");
    } else if (press.held > LONG) lift("pointercancel");
    else { const { target, press: pressing } = press; lift("pointerup"); if (pressing) send("click", target, {}); }
  }
  function spread([a, b]) {
    const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2, wide = Math.max(40, Math.hypot(a.x - b.x, a.y - b.y));
    if (!zoom) {
      const held = press ?? coast, found = held ?? pick(x, y);
      if (held) lift("pointercancel");
      zoom = { target: found?.surface ?? null, wide, owed: 0 };
      return;
    }
    zoom.owed += Math.log(wide / zoom.wide); zoom.wide = wide;
    for (let left = 8; left && Math.abs(zoom.owed) >= NOTCH; left--) {
      const way = Math.sign(zoom.owed); zoom.owed -= way * NOTCH;
      if (zoom.target) send("wheel", zoom.target, { x, y, deltaY: -way * 15 });
    }
  }

  return Object.freeze({
    /** The newest hands, from createHandTracker. */
    update(next) { hands = next; },
    /** One screen frame. Returns what to draw: each light, and what they are doing. */
    frame(now) {
      const gone = Math.max(1, now - (last || now - 16)), dt = Math.min(60, gone), { width, height } = size(); last = now;
      for (const id of lights.keys()) if (!hands.some(hand => hand.id === id)) lights.delete(id);
      for (const hand of hands) {
        const x = hand.x * width, y = hand.y * height, light = lights.get(hand.id) ?? { id: hand.id, x, y, trail: [] };
        const share = 1 - Math.exp(-gone / FOLLOW);
        light.x += (x - light.x) * share; light.y += (y - light.y) * share; light.hold = hand.hold; light.points = hand.points;
        light.trail.push({ x: light.x, y: light.y, at: now }); while (now - light.trail[0].at > 400) light.trail.shift();
        lights.set(hand.id, light);
      }
      const all = [...lights.values()], held = all.filter(light => light.hold);
      if (press && !lights.has(press.id)) lift("pointercancel");
      if (!held.length) wait = false;
      if (held.length === 2) { spread(held); wait = true; }
      else {
        zoom = null;
        const mine = press && lights.get(press.id);
        if (press && !mine.hold) release();
        else if (press) carry(mine, dt);
        else if (held.length && !wait) begin(held[0], now);
      }
      if (coast) {
        const slow = Math.exp(-dt / COAST); coast.x += coast.vx * dt / 1000; coast.y += coast.vy * dt / 1000; coast.vx *= slow; coast.vy *= slow;
        if (Math.hypot(coast.vx, coast.vy) < REST) lift("pointerup"); else send("pointermove", coast.target, { x: coast.x, y: coast.y, buttons: 1 });
      }
      if (!press && !coast && !zoom) { const free = all[0]; hover(free ? pick(free.x, free.y) : null, free?.x ?? 0, free?.y ?? 0); }
      return { lights: all, doing: !all.length ? "none" : zoom ? "zoom" : press?.base ? "turn" : held.length ? "hold" : over?.press ? "ready" : "aim" };
    },
    /** Let go of everything, as when the camera stops or a view closes under the hand. */
    drop() {
      if (press || coast) lift("pointercancel");
      hover(null, 0, 0); zoom = null; wait = true;
    },
    reset() { this.drop(); hands = []; lights.clear(); last = 0; wait = false; },
  });
}

const ORB_REACH = 58, NEAR_CLOSE = 26;
/** What a hand may touch at a point of the page. */
export function pickOnPage(document, x, y) {
  const window = document.defaultView, px = Math.min(window.innerWidth - 1, Math.max(0, x)), py = Math.min(window.innerHeight - 1, Math.max(0, y));
  const under = document.elementFromPoint(px, py), view = under?.closest("dialog");
  if (view) {
    if (!view.matches(".pulse,.world")) return null;
    const close = view.querySelector(".pulse-close,[data-w=close]"), box = close?.getBoundingClientRect();
    if (box?.width && px > box.left - NEAR_CLOSE && px < box.right + NEAR_CLOSE && py > box.top - NEAR_CLOSE && py < box.bottom + NEAR_CLOSE)
      return { target: close, surface: close, press: true };
    return under.matches("canvas") ? { target: under, surface: under, press: false } : null;
  }
  const stage = under?.closest("#oly-stage"); if (!stage) return null;
  // Orbs are small and always moving, so the nearest one comes to the hand.
  let best = null;
  for (const orb of stage.querySelectorAll("#oly-nodes [data-entity]")) {
    const box = orb.getBoundingClientRect(), far = Math.hypot(box.left + box.width / 2 - px, box.top + box.height / 2 - py);
    if (far < ORB_REACH && (!best || far < best.far)) best = { orb, far };
  }
  return best ? { target: best.orb, surface: stage, press: true } : { target: stage, surface: stage, press: false };
}

/** Sends one event to the page as the hand's own pointer. */
export function sendToPage(document, kind, target, { x = 0, y = 0, buttons = 0, deltaY = 0 }) {
  const window = document.defaultView;
  if (!target?.isConnected) return;
  if (kind === "click") { target.click(); return; }
  if (kind === "wheel") { target.dispatchEvent(new window.WheelEvent("wheel", { bubbles: true, cancelable: true, clientX: x, clientY: y, deltaY })); return; }
  const event = (type, bubbles = true) => new window.PointerEvent(type, { bubbles, cancelable: bubbles, composed: true, clientX: x, clientY: y, buttons,
    pointerId: HAND_POINTER, pointerType: "mouse", isPrimary: true, button: type === "pointermove" ? -1 : 0 });
  const stage = target.closest("#oly-stage");
  if (kind === "enter") { stage?.toggleAttribute("data-hand", target !== stage); target.dispatchEvent(event("pointerover")); return; }
  if (kind === "leave") {
    stage?.removeAttribute("data-hand");
    target.dispatchEvent(event("pointerleave", false)); target.parentElement?.dispatchEvent(event("pointerleave", false));
    return;
  }
  // The browser only captures pointers it made itself. The driver already
  // sends every move to the element that was pressed, so capture is a no-op.
  if (kind === "pointerdown") for (const node of new Set([target, stage].filter(Boolean))) for (const name of ["setPointerCapture", "releasePointerCapture"])
    if (!Object.hasOwn(node, name)) node[name] = id => { if (id !== HAND_POINTER) window.Element.prototype[name].call(node, id); };
  target.dispatchEvent(event(kind));
}
