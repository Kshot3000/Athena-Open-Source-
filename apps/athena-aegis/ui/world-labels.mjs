// WORLD-LIVE-1: small labels that surface beside the turning globe, joined to
// their place by a thin line. At most three at a time, one on a phone. What to
// show is decided in world-live.mjs; this file only draws and moves them.
import { labelBox, pickLabels } from "./world-live.mjs";

// How long a label stays, how long until the next one changes, and how long
// before the same story may come back. One label changes at a time.
const LIFE = 11_000, STEP = 3_600, AGAIN = 240_000;
const RAD = Math.PI / 180;

export function createLabels(host, { spot, centre, told, color, label, around, pick }) {
  let shown = [], size = null, area = null, changed = -STEP;
  const seen = new Map(), narrow = () => host.clientWidth < 700;
  /** On screen and not about to turn behind the edge of the Earth. */
  function place(e, c) {
    const p = spot(e);
    if (!p) return null;
    return { ...p, edge: Math.sin(e.lat * RAD) * Math.sin(c.lat * RAD) + Math.cos(e.lat * RAD) * Math.cos(c.lat * RAD) * Math.cos((e.lon - c.lon) * RAD) < 0.5 };
  }
  /** The free part of the screen, and a label's size at the owner's text size. */
  function measure() {
    const px = parseFloat(getComputedStyle(host).fontSize) / 15, all = host.getBoundingClientRect();
    area = { left: 12, top: 12, right: all.width - 12, bottom: all.height - 12 };
    for (const el of around()) {
      const r = el?.getBoundingClientRect();
      if (!r?.width || !r.height) continue;
      if (r.top - all.top < all.height / 2) area.top = Math.max(area.top, r.bottom - all.top + 8); else area.bottom = Math.min(area.bottom, r.top - all.top - 8);
    }
    size = { width: 232 * px, height: 100 * px, stem: 46 * px, rise: 34 * px };
  }
  function add(e, side) {
    const make = (tag, text, name) => { const el = document.createElement(tag); el.textContent = text; if (name) el.className = name; return el; };
    const el = make("button", "", "w-label");
    el.type = "button"; el.dataset.side = side; el.style.setProperty("--c", color(e));
    // ESPN's line already names the league, so the source gives it the room.
    el.append(make("i", ""), make("small", label(e), "w-label-kind"), make("strong", e.title), make("small", e.when ?? `${e.source} · ${told(e)}`));
    el.addEventListener("click", () => pick(e.id));
    host.append(el);
    return { id: e.id, side, e, el, size, since: performance.now() };
  }
  const drop = item => { item.el.dataset.out = "true"; item.el.disabled = true; setTimeout(() => item.el.remove(), 500); };
  return {
    /** Refresh the choice. An empty list clears every label. */
    choose(list, moving) {
      const now = performance.now(), c = list.length ? centre() : null, stories = new Map(list.map(e => [e.id, e]));
      for (const [id, time] of seen) if (now - time > AGAIN) seen.delete(id);
      let picked = [];
      if (c) {
        measure();
        // A label the pointer or keyboard is on stays while it is being read.
        const turn = now - changed >= STEP, over = turn && moving && shown.find(item => now - item.since >= LIFE && !item.el.matches(":hover,:focus"));
        const stay = shown.filter(item => item !== over), most = narrow() ? 1 : 3;
        picked = pickLabels(list, { spot: e => place(e, c), area, size, max: Math.min(most, stay.length + (turn ? 1 : 0)), shown: stay, seen, middle: host.clientWidth / 2, narrow: narrow() });
      }
      for (const item of shown) if (!picked.some(p => p.id === item.id)) drop(item);
      shown = picked.map(({ id, side }) => {
        let item = shown.find(s => s.id === id);
        if (!item) { item = add(stories.get(id), side); changed = now; }
        // A one-line headline makes a shorter label; the room was kept for two.
        item.e = stories.get(id); item.size = { ...size, height: item.el.offsetHeight }; seen.set(id, now);
        return item;
      });
    },
    /** Move each label with its place. */
    follow() {
      for (const { e, el, side, size } of shown) {
        const p = spot(e);
        if (!p) continue;
        const { left, top } = labelBox(p, side, size, area);
        el.style.transform = `translate(${left.toFixed(1)}px,${top.toFixed(1)}px)`;
        if (side === "above") el.style.setProperty("--x", `${(p.x - left).toFixed(1)}px`);
      }
    },
  };
}
