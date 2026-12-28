import { deviceStorage } from "./device-storage.mjs";
import {
  deviceLine, loadForgotten, mergeNotice, mergeShared, readShareStatus, recordForgotten, saveForgotten, shareDocument, sharedLists,
} from "./memory-share.mjs";
import { listsNotice, mergeLists } from "./lists-share.mjs";
import { brainSwitches } from "./pc-brain.mjs";

// MEMORY-SHARE-1: the "Your devices" part of the Memory panel, and the
// hand-over between the app's notes and lists and the native link.
export function createMemoryShare({ root, native, invoke, listen, notes, receive, lists, screen, notify, phone = false, thinksOn = () => null, brainChanged = () => {}, storage = deviceStorage() }) {
  const $ = id => root.querySelector("#" + id);
  const list = $("share-devices"), codeBox = $("share-code"), join = $("share-join"), line = $("share-status");
  const rows = new Map();
  let forgotten = loadForgotten(storage);
  let known = notes();
  let status = { devices: [], code: null, problem: null, lendsBrain: false, brainFrom: null, brainProblem: null };
  let ready = false, busy = false, message = "", codeEnds = 0, ticking = 0, handOver = 0;

  // PC-BRAIN-1: lent on a PC, used on a phone.
  const brain = brainSwitches({ box: $("share-brain"), phone, choose: async (id, on) => {
    await run(() => phone ? invoke("memory_share_borrow_brain", { id: on ? id : "" }) : invoke("memory_share_lend_brain", { on }), "", phone && on ? "Looking for your PC…" : "");
    brainChanged();
  } });

  const connected = () => status.devices.length > 0;

  function renderCode() {
    const left = Math.max(0, Math.round((codeEnds - Date.now()) / 1000));
    if (status.code && !left) status = { ...status, code: null };
    clearTimeout(ticking);
    codeBox.hidden = !status.code;
    if (!status.code) return;
    $("share-code-value").textContent = status.code.code;
    const time = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
    $("share-code-hint").textContent = `Works once, for ${time} more.`
      + (status.code.address ? ` If the other device can’t find this one, its address is ${status.code.address}.` : "")
      + (/Windows/i.test(globalThis.navigator?.userAgent ?? "") ? " If Windows asks, allow Athena on private networks." : "");
    ticking = setTimeout(render, 1000);
  }

  function addRow({ id, name: called }) {
    const [li, text, name, when, remove] = ["li", "span", "span", "small", "button"].map(tag => document.createElement(tag));
    remove.type = "button"; remove.textContent = "Remove";
    remove.addEventListener("click", () => run(
      () => invoke("memory_share_remove", { id }),
      `Stopped sharing with ${called}. Notes and lists already on it stay there until you remove them there.`));
    text.append(name, when); li.append(text, remove); list.append(li);
    const row = { li, name, when, remove };
    rows.set(id, row);
    return row;
  }

  function render() {
    renderCode();
    list.hidden = !connected();
    // Rows stay in place while their words change, so a press or the
    // keyboard focus on Remove is never lost to a share going on.
    for (const [id, row] of rows) if (!status.devices.some(d => d.id === id)) { row.li.remove(); rows.delete(id); }
    for (const device of status.devices) {
      const row = rows.get(device.id) ?? addRow(device);
      row.name.textContent = device.name;
      row.when.textContent = deviceLine(device);
      row.remove.setAttribute("aria-label", "Stop sharing with " + device.name);
      row.remove.disabled = busy;
    }
    const usable = native();
    for (const id of ["share-show-code", "share-enter-code", "share-now", "share-connect", "share-hide-code"]) $(id).disabled = busy || !usable;
    brain.draw({ status, busy: busy || !usable, on: status.brainFrom ? thinksOn() : null });
    $("share-show-code").hidden = !!status.code;
    $("share-now").hidden = !connected();
    line.textContent = usable ? message || status.problem || "" : "Connecting devices needs the installed app.";
  }

  function take(raw) {
    const next = readShareStatus(raw);
    if (!next) return;
    status = next;
    if (next.code) codeEnds = Date.now() + next.code.secondsLeft * 1000;
    render();
  }

  // One owner action at a time, with its outcome said in words.
  async function run(action, done = "", waiting = "") {
    if (busy) return false;
    busy = true; message = waiting; render();
    try { take(await action()); message = done; return true; }
    catch (error) { message = typeof error === "string" ? error : "That did not work. Try again."; return false; }
    finally { busy = false; render(); }
  }

  // The link always holds the newest notes. Quick changes go out together.
  function send(delay = 600) {
    if (!ready) return;
    clearTimeout(handOver);
    handOver = setTimeout(async () => {
      try { take(await invoke("memory_share_set_notes", { document: shareDocument(notes(), forgotten, lists().whole()) })); }
      catch { message = "These notes could not be shared."; render(); }
    }, delay);
  }

  function received({ device, document: raw }) {
    const name = typeof device === "string" && device ? device : "your other device";
    const result = mergeShared({ notes: notes(), forgotten }, raw, { screen });
    if (!result.ok) { message = `The notes from ${name} could not be read.`; render(); return; }
    message = mergeNotice(result, name);
    const mine = mergeLists(lists().whole(), sharedLists(raw), { screen });
    if (mine && !mine.ok) message = `${message} The lists from ${name} could not be read.`.trim();
    else if (mine) {
      message = `${message} ${listsNotice(mine, name)}`.trim();
      // Its own change hands the new set back to the link.
      if (mine.changed && !lists().adopt(mine.whole)) message = "Shared lists could not be saved here. They last until the app closes.";
    }
    if (result.changed) {
      forgotten = result.forgotten;
      known = result.notes;
      const saved = saveForgotten(forgotten, storage);
      if (!receive(result.notes) || !saved) message = "Shared notes could not be saved here. They last until the app closes.";
      if (result.added || result.removed) notify(message);
      send();
    }
    render();
  }

  $("share-show-code").addEventListener("click", () => { join.hidden = true; $("share-enter-code").setAttribute("aria-expanded", "false"); run(() => invoke("memory_share_show_code")); });
  $("share-hide-code").addEventListener("click", () => run(() => invoke("memory_share_hide_code")));
  $("share-enter-code").addEventListener("click", () => {
    join.hidden = !join.hidden;
    $("share-enter-code").setAttribute("aria-expanded", String(!join.hidden));
    if (!join.hidden) $("share-code-input").focus();
  });
  $("share-now").addEventListener("click", () => run(() => invoke("memory_share_now"), "", "Sharing…"));
  join.addEventListener("submit", async event => {
    event.preventDefault();
    const ok = await run(() => invoke("memory_share_join", {
      code: $("share-code-input").value, address: $("share-address-input").value }), "Connected.", "Looking for your other device…");
    if (!ok) return;
    join.reset(); join.hidden = true;
    $("share-enter-code").setAttribute("aria-expanded", "false");
  });

  return {
    connected,
    /** Each connected device as { name, line }. */
    devices: () => status.devices.map(device => ({ name: device.name, line: deviceLine(device) })),
    /** The switches as they stand, and a fresh look after her brain changed place. */
    brain: () => status,
    async look() { if (!native()) return; try { take(await invoke("memory_share_status")); } catch { /* the switches stay as they are */ } },
    /** Call after the owner's notes changed here. */
    notesChanged() {
      const next = recordForgotten(forgotten, known, notes());
      known = notes();
      if (next !== forgotten) { forgotten = next; saveForgotten(forgotten, storage); }
      send();
    },
    /** Call after a list changed here. */
    listsChanged() { send(); },
    /** A code is only good while its owner is looking at it. */
    closed() {
      message = "";
      if (status.code) void run(() => invoke("memory_share_hide_code"));
    },
    async start() {
      render();
      if (!native()) return;
      try {
        // Listen first: a device may answer as soon as the notes are handed over.
        await listen("memory-share-status", event => take(event.payload));
        await listen("memory-share-received", event => received(event.payload ?? {}));
        take(await invoke("memory_share_status"));
        ready = true;
        send(0);
      } catch { message = "This app version cannot connect devices."; render(); }
    },
  };
}
