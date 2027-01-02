/**
 * PROGRAMS-1: the page Creative programs. programs.rs knows what is on this PC,
 * has Windows install one, and opens it.
 */
import { PROGRAMS } from "./programs-source.mjs";
import { sizeText } from "./packs.mjs";
import { plainTrouble } from "./trouble.mjs";

/** @param host.call(command, args, seen)  @param host.offline() whether she may not go online */
export function createProgramsView(root, host) {
  const document = root.ownerDocument, ui = Object.fromEntries([...root.querySelectorAll("[data-prg]")].map(node => [node.dataset.prg, node])), words = host.translate ?? (text => text);
  let here = new Map(), shop = false, read = false, busy = null, chosen = "", asking = 0;
  const say = (text = "", tone = "") => { ui.said.textContent = text; ui.said.dataset.tone = tone; }, why = error => plainTrouble(error);
  const make = (tag, name = "", text = "") => { const node = document.createElement(tag); if (name) node.className = name; if (text) node.textContent = text; if (tag === "button") node.type = "button"; return node; };
  const button = (text, name, run, key) => { const node = make("button", name, text); node.dataset.do = key; node.addEventListener("click", run); return node; };

  function render() {
    const at = document.activeElement, focus = root.contains(at) && at.closest("[data-program]") ? [at.closest("[data-program]").dataset.program, at.dataset.do] : null;
    ui.list.replaceChildren(...PROGRAMS.map(one => {
      const row = make("li", "prg-one"), art = Object.assign(make("img", "prg-art"), { alt: "", decoding: "sync", width: 640, height: 400, src: `./assets/programs/${one.id}.webp` }), name = make("h3", "", one.name), found = here.get(one.id), working = busy?.id === one.id, acts = make("div", "prg-acts");
      row.dataset.program = one.id; row.classList.toggle("prg-chosen", one.id === chosen); name.translate = false;
      const note = make("p", "prg-note", !read ? "Looking on this PC…" : found?.here ? "On this PC" : "Free to use"); if (found?.here) note.dataset.here = "";
      if (working) {
        const bar = make("progress"); bar.max = 1; if (busy.share !== null) bar.value = busy.share; bar.setAttribute("aria-label", `${one.name}: ${words(busy.text)}`); note.textContent = busy.text; delete note.dataset.here; row.append(art, name, make("p", "", one.does), note, bar);
        if (!busy.last) acts.append(button("Stop", "", () => void host.call("program_stop").catch(() => {}), "stop"));
      } else {
        row.append(art, name, make("p", "", one.does), note);
        if (found?.here) { acts.append(button("Open", "prg-gold", () => void open(one, false), "open")); if (found.file) acts.append(button("Open a file", "", () => void open(one, true), "file")); }
        else if (read) { if (shop) acts.append(button("Get it", "prg-gold", () => void get(one), "get")); acts.append(button("Its page", "", () => void page(one), "page")); }
        for (const node of acts.children) { node.disabled = !!busy; node.setAttribute("aria-label", `${words(node.textContent)}: ${one.name}`); }
      }
      row.append(acts); return row;
    }));
    if (focus) ui.list.querySelector(`[data-program=${focus[0]}] [data-do=${focus[1]}]`)?.focus({ preventScroll: true });
  }
  async function look() {
    const mine = ++asking;
    try { const shelf = await host.call("program_list"); if (mine !== asking) return; here = new Map(shelf.programs.map(p => [p.id, p])); shop = shelf.shop === true; } catch (error) { if (mine === asking) say(why(error), "error"); }
    if (mine === asking) { read = true; render(); }
  }
  async function get(one) {
    if (busy) return; if (host.offline()) return say("Athena is set to stay offline. Turn that off in Privacy to use the internet.", "error");
    busy = { id: one.id, text: "Asking Windows for it…", share: null, last: false }; chosen = one.id; say("Windows may ask for your permission."); render(); let trouble = "";
    try {
      await host.call("program_get", { id: one.id }, event => {
        if (busy?.id !== one.id) return; const was = busy.last;
        if (event.phase === "downloading") Object.assign(busy, { text: `${sizeText(event.done)} of ${sizeText(event.total)}`, share: event.done / event.total });
        if (event.phase === "installing") Object.assign(busy, { text: "Installing…", share: null, last: true });
        if (was !== busy.last || !ui.list.querySelector("progress")) return render();
        const bar = ui.list.querySelector("progress"); if (busy.share === null) bar.removeAttribute("value"); else bar.value = busy.share; bar.closest("li").querySelector(".prg-note").textContent = busy.text;
      });
    } catch (error) { trouble = why(error); }
    busy = null; await look();
    say(trouble === "cancelled" ? "Stopped. Nothing was installed." : trouble || (here.get(one.id)?.here ? `${one.name} ${words("is on this PC now.")}` : "Windows says it is installed. Look for it in the Start menu."), trouble && trouble !== "cancelled" ? "error" : "");
  }
  async function open(one, withFile) {
    if (busy) return; say(withFile ? "" : `${words("Opening…")} ${one.name}`);
    try { const file = await host.call("program_open", { id: one.id, withFile }); if (withFile) say(file ? `${one.name}: ${file}` : ""); } catch (error) { say(why(error), "error"); }
  }
  async function page(one) { try { await host.call("page_open", { address: one.page }); say(""); } catch (error) { say(why(error), "error"); } }

  ui.close.addEventListener("click", () => root.close());
  return {
    get isOpen() { return root.open; },
    /** @param wish from parseProgramsRequest */
    open(wish = {}) {
      if (!root.open) root.showModal(); if (!busy) { chosen = wish.id ?? ""; say(""); } render(); root.querySelector("h2")?.focus({ preventScroll: true });
      if (!busy) void look().then(() => { const row = chosen && ui.list.querySelector(`[data-program=${chosen}]`); if (!row || !root.open) return; row.scrollIntoView({ block: "nearest" }); (row.querySelector(wish.file ? "[data-do=file]" : ".prg-gold") ?? row.querySelector("button"))?.focus({ preventScroll: true }); });
    },
  };
}
