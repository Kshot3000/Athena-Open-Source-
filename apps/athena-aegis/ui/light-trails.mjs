// ATHENA-LIGHT-1: light travels from Athena to each thing she is really
// using, flows while it works, and comes back with the answer. A step that
// failed sends nothing back. A new memory gets one gift of light.
//
// Pure logic: the caller says what is working and brings the clock (in
// milliseconds). Nothing here can start a trail by itself.

const OUT = 420, BACK = 620, FADE = 380, GIVE = 1100;
const ease = share => 1 - (1 - share) ** 3;

export function createTrails() {
  const trails = new Map();
  return {
    /** The orbs she is using now. Whatever left the list has finished; `ok` says how. */
    work(ids, now, ok = false) {
      for (const id of ids) {
        const trail = trails.get(id);
        if (trail?.phase !== "work") trails.set(id, { phase: "work", at: now });
      }
      for (const [id, trail] of trails)
        if (trail.phase === "work" && !ids.includes(id)) trails.set(id, { phase: ok ? "back" : "lost", at: now });
    },
    /** One pulse of light to something she has just made. */
    give(id, now) { if (!trails.has(id)) trails.set(id, { phase: "give", at: now }); },
    /**
     * Every trail at this moment. `from` and `to` are the lit part of the way
     * from her (0) to the orb (1), `head` the bright point on it or null, and
     * `flow` whether light is running both ways. `arrived` counts answers that
     * reached her since the last look.
     */
    look(now) {
      const seen = [];
      let arrived = 0;
      for (const [id, { phase, at }] of trails) {
        const age = now - at;
        if (phase === "work") {
          const to = ease(Math.min(1, age / OUT));
          seen.push({ id, from: 0, to, head: to < 1 ? to : null, light: 1, flow: to === 1 });
        } else if (phase === "back") {
          const left = 1 - ease(Math.min(1, age / BACK));
          if (left > 0) seen.push({ id, from: 0, to: left, head: left, light: 1, flow: false });
          else { trails.delete(id); arrived++; }
        } else if (phase === "lost") {
          if (age < FADE) seen.push({ id, from: 0, to: 1, head: null, light: 1 - age / FADE, flow: false });
          else trails.delete(id);
        } else if (age < GIVE) {
          const share = age / GIVE, to = ease(Math.min(1, share * 1.8));
          seen.push({ id, from: ease(Math.max(0, share * 1.8 - .8)), to, head: to, light: 1 - share ** 4, flow: false });
        } else trails.delete(id);
      }
      return { trails: seen, arrived };
    },
    /** Held still: only what is working, drawn whole. */
    still() {
      for (const [id, { phase }] of trails) if (phase !== "work") trails.delete(id);
      return [...trails.keys()].map(id => ({ id, from: 0, to: 1, head: null, light: 1, flow: false }));
    },
  };
}

/**
 * The orbs one real tool call touches: the tool itself, the shared folder it
 * reads, the screen it opens and the taught task it belongs to. Orbs that are
 * not there are left out by the view.
 */
export function orbsOf(call, { folders = [], apps = [], views = {}, task = null } = {}) {
  if (!call?.name) return [];
  const ids = [`tool:${call.name}`], args = call.args ?? {};
  if (task) ids.push(`tool:task:${task}`);
  if (/^(?:list_folder|read_file|search_files)$/.test(call.name)) {
    const first = String(args.path ?? "").split(/[\\/]/)[0];
    const folder = folders.length === 1 ? folders[0] : folders.find(item => item.name === first);
    if (folder) ids.push(`file:shared/${folder.path}`);
  }
  const screen = call.name === "show_on_globe" ? "World" : call.name === "show_view" ? views[args.view] : null;
  const app = screen && apps.find(item => item.name === screen);
  if (app) ids.push(`app:${app.target}`);
  return ids;
}
