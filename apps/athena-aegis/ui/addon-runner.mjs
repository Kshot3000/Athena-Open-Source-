/**
 * ADDON-1: the installed add-ons, and the two things a running one may ask
 * for: an answer from her brain, and a page from a website it named. The
 * owner agreed to both when adding it; anything else is refused here.
 */
import { createTurns } from "./model-turn.mjs";
import { screenInput } from "./aegis-screen.mjs";
import { ADDON_LIMITS, CATALOG, addonAddress, newer, readAddon, readCatalog, sha256 } from "./addons.mjs";
import { plainTrouble } from "./trouble.mjs";

const words = error => plainTrouble(error).replace(/^(?:Error: )+/, "");
const STOPPED = Symbol("stopped");

/** @param host {ask, cancelAsk, idle, waiting, wait, fetch(url) -> text, bundled(file) -> text, save(addons), changed(), reserved() -> names} */
export function createAddons(host, installed = []) {
  let addons = installed, listed = [], online = false;
  const find = id => addons.find(each => each.id === id);
  const keep = next => { const size = next.reduce((sum, each) => sum + each.file.length, 0); if (size > ADDON_LIMITS.total) throw new Error("Your add-ons are over 1.5 MB together. Remove one first."); host.save(next); addons = next; host.changed(); };
  const check = file => readAddon(file, host.reserved());

  return Object.freeze({
    get installed() { return addons; }, get catalog() { return listed; }, get online() { return online; }, find, check,
    /** The ones that came with this copy, then the public list when asked. */
    async browse(look = false) {
      if (!look) { listed = readCatalog(await host.bundled("index.json")); online = false; }
      else { const found = readCatalog(await host.fetch(`${CATALOG}index.json`)); if (!found.length) throw new Error("The public list could not be read."); listed = found; online = true; }
      host.changed(); return listed;
    },
    /** The file behind one line of the list, exactly as it was reviewed. */
    async fromList(entry) {
      // What came with this copy needs no internet.
      let file = await host.bundled(entry.file).catch(() => "");
      if (online && await sha256(file) !== entry.sha256) file = await host.fetch(`${CATALOG}${entry.file}`);
      if (await sha256(file) !== entry.sha256) throw new Error("This file is not the one that was reviewed for the list, so it was not added.");
      return { addon: check(file), file, from: "Athena's list" };
    },
    async fromAddress(text) {
      const address = addonAddress(text); if (!address) throw new Error("Paste an https address that ends in .html or .md.");
      const file = await host.fetch(address); return { addon: check(file), file, from: address };
    },
    add({ file, from }) {
      const addon = check(file), old = find(addon.id);
      if (!old && addons.length >= ADDON_LIMITS.installed) throw new Error(`You can have ${ADDON_LIMITS.installed} add-ons. Remove one first.`);
      if (addons.some(each => each.id !== addon.id && each.name.toLowerCase() === addon.name.toLowerCase())) throw new Error(`You already have an add-on called ${addon.name}.`);
      const made = { ...addon, file, from: String(from).slice(0, 300), data: old?.data ?? {} };
      keep(old ? addons.map(each => each === old ? made : each) : [...addons, made]); return made;
    },
    remove(id) { keep(addons.filter(each => each.id !== id)); },
    keepData(id, data) { const addon = find(id); if (addon) { addon.data = data; host.save(addons); } },
    updateFor(addon) { return listed.find(each => each.id === addon.id && addon.from === "Athena's list" && newer(each.version, addon.version)); },
    /** Answers for one opening of one add-on. Closing it ends them. */
    session(addon) {
      let open = true, asks = 0, gets = 0, line = Promise.resolve(), waiting = 0;
      const turns = createTurns(host, { live: () => { if (!open) throw STOPPED; }, stopped: STOPPED, changed() {} });
      async function ask(text) {
        if (!addon.uses.mind) throw new Error("This add-on did not ask to use Athena's brain.");
        const said = String(text).trim();
        if (!said || said.length > ADDON_LIMITS.ask) throw new Error("A question can be up to 4,000 characters.");
        if (screenInput(said).length) throw new Error("Aegis stopped this question.");
        if (++asks > ADDON_LIMITS.asks) throw new Error("This add-on asked a lot of questions. Open it again to go on.");
        if (waiting >= 3) throw new Error("Wait for the last answer first.");
        waiting++;
        const turn = line.then(() => turns.think({ reason: "" }, `The owner is using an add-on called "${addon.name}" (${addon.about}). It asks you the following. Do exactly that and reply with only the answer, with no greeting.\n\n${said}`, "off"));
        line = turn.catch(() => {}).finally(() => { waiting--; });
        return turn;
      }
      async function get(address) {
        let url; try { url = new URL(String(address)); } catch { throw new Error("That is not an address."); }
        if (url.protocol !== "https:" || url.port || url.username || !addon.uses.web.includes(url.hostname)) throw new Error(`This add-on may not read from ${url.hostname || "there"}.`);
        if (++gets > ADDON_LIMITS.gets) throw new Error("This add-on read a lot of pages. Open it again to go on.");
        const text = await host.fetch(url.href); if (text.length > ADDON_LIMITS.get) throw new Error("That page is over 200 KB."); return text;
      }
      return Object.freeze({
        /** Always settles to {ok, value}, never throws into the page. */
        async wish(kind, value) {
          try { const answer = kind === "ask" ? await ask(value) : kind === "get" ? await get(value) : null; if (answer === null) throw new Error("Athena does not offer that."); return open ? { ok: true, value: answer } : null; }
          catch (error) { return open && error !== STOPPED ? { ok: false, value: words(error).slice(0, 300) } : null; }
        },
        close() { if (!open) return; open = false; if (turns.asking) host.cancelAsk(); },
      });
    },
  });
}
