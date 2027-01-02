/**
 * PAGE-WATCH-1: looks at the watched pages when their time comes. One page at
 * a time, only the addresses the owner gave, and nothing while web access is
 * set to Deny. It needs neither her model nor the owner's attention.
 */
import { gateToolCall } from "./tool-layer.mjs";
import { WATCH_LIMITS, dueWatch, look, makeWatch, missed, watchProblem } from "./watch-source.mjs";

const NO_WEB = "Web access is set to Deny in Tool permissions. Turn it on first.";
const plain = error => String(error?.message ?? error).replace(/^Error: /, "");

/** @param host {readPage(url), permissions(), now(), id(), save(watches), changed(), news(watch, news)} */
export function createWatchRunner(host, watches = []) {
  let looking = "";
  const allowed = url => gateToolCall("web-fetch", { url }, host.permissions()).decision !== "deny";
  const changed = (save = true) => { if (save) host.save(watches); host.changed(); };
  const find = id => watches.find(watch => watch.id === id);

  async function visit(watch, quiet = false) {
    looking = watch.id; changed(false);
    let news = null;
    try {
      const page = await host.readPage(watch.address);
      if (watches.includes(watch)) news = look(watch, page, host.now());
    } catch (error) {
      // Being offline is no fault of the page: it is looked at again at its next time.
      const why = plain(error);
      if (watches.includes(watch)) { const before = watch.failed; missed(watch, why, host.now()); if (/offline|could not resolve/i.test(why)) Object.assign(watch, { failed: before, state: "on" }); }
    }
    looking = ""; changed();
    if (news && !quiet) host.news(watch, news);
    return news;
  }
  return Object.freeze({
    watches,
    get looking() { return looking; },
    /** Why no page is looked at just now, or "". */
    off(watch) { return allowed(watch.address) ? "" : NO_WEB; },
    /** The page as it is now, to choose from. Nothing is kept yet. */
    async see(address) {
      if (!allowed(address)) throw new Error(NO_WEB);
      return host.readPage(address);
    },
    /** Returns {watch} or {problem}. */
    add(page, choice) {
      if (watches.length >= WATCH_LIMITS.watches) return { problem: `She watches ${WATCH_LIMITS.watches} pages at most. Take one away first.` };
      const watch = makeWatch(page, choice, { id: host.id(), now: host.now() }), problem = watchProblem(watch);
      if (problem) return { problem };
      watches.unshift(watch); changed();
      return { watch };
    },
    /** Called now and then while the app runs. */
    tick() {
      if (looking) return null;
      const watch = dueWatch(watches, host.now());
      return watch && allowed(watch.address) ? visit(watch) : null;
    },
    /** `quiet`: whoever asked tells the news. */
    lookNow(id, { quiet = false } = {}) { const watch = find(id); return watch && !looking && allowed(watch.address) ? visit(watch, quiet) : null; },
    /** WATCH-TALK-1: how often, or the price to wait for. What she read of it stays. */
    set(id, change) { const watch = find(id); if (watch) { Object.assign(watch, change); for (const key of ["above", "move"]) if (!watch[key]) delete watch[key]; changed(); } },
    /** The same page waited for in another way: it begins anew with what stands there now. Returns {watch} or {problem}. */
    swap(id, page, choice) {
      const old = find(id), watch = makeWatch(page, { called: old?.called, ...choice }, { id, now: host.now() }), problem = watchProblem(watch);
      if (problem || !old) return { problem: problem || "That page is not watched any more." };
      watches.splice(watches.indexOf(old), 1, watch); changed(); return { watch };
    },
    /** One that was taken away, back where it was. */
    putBack(watch, at = 0) { if (watches.length >= WATCH_LIMITS.watches || find(watch.id)) return false; watches.splice(at, 0, watch); changed(); return true; },
    pause(id, on) { const watch = find(id); if (watch) { Object.assign(watch, { state: on ? "paused" : "on" }, on ? {} : { failed: 0, reason: "" }); changed(); } },
    read(id) { const watch = find(id); if (watch?.unread) { watch.unread = false; changed(); } },
    remove(id) { const watch = find(id); if (watch) { watches.splice(watches.indexOf(watch), 1); changed(); } },
    forget() { watches.length = 0; changed(); },
  });
}
