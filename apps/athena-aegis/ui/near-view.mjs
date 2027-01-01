/**
 * NEAR-SHARE-1: the page. What is on the Wi-Fi, what comes and what goes is
 * decided in src-tauri/src/near_share.rs with LocalSend's own code; this page
 * shows it. The page never learns where a file is on this device, and closing
 * it closes everything that was open.
 */
import { qrCode, qrPath } from "./qr-code.mjs";
import { plainTrouble } from "./trouble.mjs";

/** Bytes in one piece handed over; divisible by three, so the pieces of base64 have no padding inside. */
export const PIECE = 3 * 256 * 1024;
export function sizeWords(bytes) { let nr = 0; while (bytes >= 1000 && nr < 3) { bytes /= 1000; nr++; } return `${nr && bytes < 10 ? bytes.toFixed(1) : Math.round(bytes)} ${["B", "KB", "MB", "GB"][nr]}`; }
/** Where the devices stand around the orb, in parts of the stage. More than six are a list. */
export function places(count) {
  if (count > 6) return null; const from = { 1: -38, 2: -142, 3: -150, 4: -142 }[count] ?? -90, step = { 1: 0, 2: 104, 3: 120, 4: 0 }[count] ?? 360 / count;
  return Array.from({ length: count }, (_, nr) => { const turn = (count === 4 ? [-142, -38, 38, 142][nr] : from + nr * step) * Math.PI / 180; return [.5 + Math.cos(turn) * .37, .5 + Math.sin(turn) * .37]; });
}
/** How a sending ended: what is said, and whether the files stay for another try. */
export const ENDS = Object.freeze({
  sent: "{} has everything.", part: "{} took some of the files.", no: "{} said no.", busy: "{} is busy with something else. Try again in a moment.", lost: "{} can no longer be reached. Is Send files still open there?",
  stopped: "Stopped.", tries: "Too many wrong numbers. Try again later.",
});
/** The words of the page a browser opens; the native side fills them in. */
const PAGE = { from: "Files for you from", press: "Press a file to save it on this device.", to: "Send to", choose: "Choose photos or files", wifi: "They go straight there over your Wi-Fi.", enter: "Type the code shown under the picture on the other screen", on: "Continue",
  wrong: "That code did not match. Look at the other screen.", tries: "Too many wrong codes. Make a new code on the other device.", busy: "The other device is busy with something else. Try again in a moment.", no: "The other device did not take it. It may be short of space.", lost: "The other device can no longer be reached. Look there if the code is still shown.", done: "It has arrived." };
/** What a file is, by the end of its name: only for the small sign beside it. */
export function fileKind(name) {
  const end = /\.([a-z0-9]{1,5})$/i.exec(name)?.[1].toLowerCase() ?? "";
  return /^(?:jpe?g|png|gif|webp|heic|heif|avif|bmp|tiff?|svg|raw|dng)$/.test(end) ? "picture" : /^(?:mp4|mov|mkv|avi|webm|m4v|3gp)$/.test(end) ? "film" : /^(?:mp3|wav|m4a|flac|ogg|opus|aac)$/.test(end) ? "sound" : /^(?:zip|7z|rar|tar|gz)$/.test(end) ? "box" : end === "pdf" ? "pdf" : "paper";
}
/** PARCEL-3D-1: the things in assets/near (release/abilities/pieces.py, `near_*`). */
const DEVICES = new Set(["phone", "pc"]);
/** NEAR-PICTURES-1: pictures a window can draw, and the longer side they are kept at while the page is open. */
const DRAWS = /\.(?:jpe?g|png|gif|webp|avif|bmp)$/i, LOOK = 560, LOOKED = 12;

/**
 * @param host.invoke(command, args) of the native app, or null in a preview
 * @param host.listen(name, then), host.phone whether this is the phone, host.copy(text)
 */
export function createNearView(root, host) {
  const document = root.ownerDocument, view = document.defaultView, ui = Object.fromEntries([...root.querySelectorAll("[data-ns]")].map(node => [node.dataset.ns, node])), words = host.translate ?? (text => text);
  let files = [], devices = [], stage = "near", to = null, asked = null, waiting = null, alone = 0, visit = 0, reading = 0, heard = false, sending = false;
  const say = (text = "", tone = "") => { ui.said.textContent = text; ui.said.dataset.tone = tone; }, failed = error => say(words(plainTrouble(error)), "error");
  const fill = (text, name) => words(text.replace("{}", name)), many = (count, one, more) => words(count === 1 ? one : more.replace("{}", count));
  const make = (tag, set = {}, ...inside) => { const node = Object.assign(document.createElement(tag), set); node.append(...inside); return node; };

  const drawn = name => `<img src="./assets/near/${name}.webp" alt="" draggable="false">`;
  /* A photo is shown as itself. Each is read once, one after another, and kept small; what cannot be drawn keeps its sign. */
  const looks = new Map(); let turn = Promise.resolve();
  async function lookAt({ id, name }, mine) {
    if (visit !== mine) return null;
    try {
      const whole = await view.createImageBitmap(new Blob([new Uint8Array(await host.invoke("near_look", { id }))], { type: `image/${/[^.]+$/.exec(name)[0].toLowerCase().replace("jpg", "jpeg")}` })), part = Math.min(1, LOOK / Math.max(whole.width, whole.height));
      const small = make("canvas", { width: Math.max(1, Math.round(whole.width * part)), height: Math.max(1, Math.round(whole.height * part)) }), pen = small.getContext("2d"); pen.imageSmoothingQuality = "high"; pen.drawImage(whole, 0, 0, small.width, small.height); whole.close();
      return small;
    } catch { return null; }
  }
  /** @returns a promise of the small picture, or null for a file that is none */
  function look(file) {
    if (!file.id || !host.invoke || !DRAWS.test(file.name)) return Promise.resolve(null);
    if (!looks.has(file.id)) { const mine = visit, kept = { small: null }; kept.coming = turn = turn.then(() => lookAt(file, mine)).then(small => kept.small = small); looks.set(file.id, kept); }
    return looks.get(file.id).coming;
  }
  const copyOf = small => { const copy = make("canvas", { width: small.width, height: small.height }); copy.getContext("2d").drawImage(small, 0, 0); return copy; };
  /* Hundreds of photos can be chosen; the first dozen are shown as photos. */
  function signOf(file, nr = 0) {
    const sign = make("i", { innerHTML: drawn(fileKind(file.name)) }), put = small => { if (small) { sign.replaceChildren(copyOf(small)); sign.className = "ns-photo"; } };
    const had = looks.get(file.id)?.small; if (had) put(had); else if (nr < LOOKED) void look(file).then(put); return sign;
  }
  const fileLine = (file, sign, ...more) => { const name = make("b", { textContent: file.name }), size = make("span", { textContent: sizeWords(file.size) }); name.translate = size.translate = false; return make("li", {}, sign, name, size, ...more); };
  const signed = file => make("i", { innerHTML: drawn(fileKind(file.name)) });

  /* Which of the stage's faces is shown. */
  function show(next) { stage = next; for (const node of ui.stage.children) node.hidden = node.dataset.face !== next; root.dataset.stage = next; ui.side.inert = next !== "near"; }
  const total = list => list.reduce((sum, { size }) => sum + size, 0);
  function drawFiles() {
    ui.files.replaceChildren(...files.map((file, nr) => { const off = make("button", { type: "button", textContent: "×" }); off.setAttribute("aria-label", fill("Take {} off the list", file.name)); off.dataset.off = file.id; return fileLine(file, signOf(file, nr), off); }));
    ui.none.hidden = files.length > 0 || reading > 0; ui.count.textContent = files.length ? `${many(files.length, "1 file", "{} files")} · ${sizeWords(total(files))}` : ""; ui.give.disabled = ui.choose.disabled = reading > 0;
    // With files chosen the devices are what to press next, so the gold goes from the button to them.
    const some = files.length > 0; root.dataset.files = String(some); ui.choose.classList.toggle("ns-gold", !some); ui.choose.textContent = some ? "Add more files" : "Choose files"; ui.give.textContent = some ? "Let it get these files" : "Let it get files from here";
  }
  function drawDevices() {
    const at = places(devices.length); ui.ring.dataset.many = String(!at); root.dataset.devices = String(devices.length > 0);
    // The one a finger is on must stay under it: what is there already is kept.
    const there = new Map([...ui.ring.children].map(node => [node.dataset.id, node]));
    ui.ring.replaceChildren(...devices.map(({ id, name, kind }, nr) => {
      const node = there.get(id) ?? make("button", { type: "button", className: "ns-device", innerHTML: `<i aria-hidden="true">${drawn(DEVICES.has(kind) ? kind : "pc")}</i>` }, make("b")); node.dataset.id = id; node.lastChild.textContent = name; node.lastChild.translate = false; node.setAttribute("aria-label", fill("Send to {}", name));
      if (at) { node.style.setProperty("--x", at[nr][0]); node.style.setProperty("--y", at[nr][1]); } return node;
    }));
    if (devices.length) { clearTimeout(alone); ui.hint.textContent = files.length ? "Press the device they go to." : "Press a device to send it something."; } else ui.hint.textContent = root.dataset.alone ? "Nobody else yet. Open Send files on the other device, or the free LocalSend app. Or let it scan a code." : "Looking for your other devices…";
  }
  const render = () => { drawFiles(); drawDevices(); };
  function lookAround() { delete root.dataset.alone; clearTimeout(alone); alone = setTimeout(() => { root.dataset.alone = "true"; drawDevices(); }, 7000); drawDevices(); }

  /* What the native side tells. */
  const told = {
    devices({ devices: now }) { devices = now; if (to && !now.some(({ id }) => id === to.id) && !sending) to = null; drawDevices(); },
    ask({ session, name, files: list, count, total: size }) {
      asked = session; ui.asks.textContent = many(count, `${name} wants to send you a file.`, `${name} wants to send you {} files.`); ui.offered.replaceChildren(...list.slice(0, 8).map(file => { const line = fileLine(file, signed(file)); if (file.program) line.dataset.program = "true"; return line; }));
      ui.rest.textContent = `${count > ui.offered.children.length ? `${words(`and ${count - ui.offered.children.length} more`)} · ` : ""}${count > 1 ? sizeWords(size) : ""}`; ui.program.hidden = !list.some(file => file.program); show("ask"); ui.yes.focus({ preventScroll: true });
    },
    gone({ session }) { if (asked === session) { asked = null; show("near"); say("The other device took it back."); } },
    message({ name, text }) { ui.from.textContent = fill("{} sent you this.", name); ui.text.textContent = text; show("message"); },
    coming({ name, done, total: all }) { busy(name ? fill("Coming from {}", name) : words("Coming in"), done, all, "in", name); },
    came({ files: list, failed: lost, stopped, link }) {
      const where = words(host.phone ? "In this phone's Downloads." : "In your Downloads folder."), good = list.length;
      result(good ? many(good, "1 file is here.", "{} files are here.") : words(stopped ? "Stopped." : "Nothing arrived."), good ? [where, lost ? many(lost, "1 did not arrive.", "{} did not arrive.") : "", stopped ? words("The rest was stopped.") : ""].filter(Boolean).join(" ") : "", list, link, good > 0);
    },
    going({ done, total: all }) { busy(fill("Going to {}", to?.name ?? ""), done, all); },
    fetched({ file }) { ui.fetched.textContent = fill("The other device is saving {}.", file); },
    full({ name }) { say(name ? fill("{} wanted to send something, but this device has no room for it.", name) : words("There is no room on this device for those files."), "error"); },
    stopped() { say("This device stopped listening. Close this page and open it again.", "error"); },
  };
  /* The two devices, and the way between them that fills as the files go. */
  function between(way, kind) { ui.way.dataset.way = way; ui.far.innerHTML = drawn(DEVICES.has(kind) ? kind : "tablet"); }
  function busy(title, done, all, way = "out", name = "") { between(way, way === "in" ? devices.find(each => each.name === name)?.kind : to?.kind); ui.moving.textContent = title; ui.bar.max = Math.max(1, all); ui.bar.value = done; ui.way.style.setProperty("--done", done / ui.bar.max); ui.much.textContent = all ? `${sizeWords(done)} / ${sizeWords(all)}` : ""; if (stage !== "busy") show("busy"); }
  /* Up to three of the photos lie on the sheet like prints; with none of them to draw it is the parcel. */
  let ending = 0;
  async function prints(list) {
    const mine = ++ending, parcel = () => { delete ui.sign.dataset.prints; ui.sign.innerHTML = drawn("good"); }, photos = list.filter(({ id, name }) => id && DRAWS.test(name)).slice(0, 3);
    if (!photos.length || !host.invoke) return parcel();
    ui.sign.dataset.prints = photos.length; ui.sign.replaceChildren(); const late = setTimeout(() => { if (mine === ending) parcel(); }, 1500), found = (await Promise.all(photos.map(look))).filter(Boolean); clearTimeout(late);
    if (mine !== ending) return; if (!found.length) return parcel();
    ui.sign.dataset.prints = found.length; ui.sign.replaceChildren(...found.map(small => Object.assign(copyOf(small), { className: "ns-print" })), make("span", { className: "ns-seal" }));
  }
  function result(title, line, list = [], link = false, good = false) {
    if (good) void prints(list); else { ending++; delete ui.sign.dataset.prints; ui.sign.innerHTML = drawn("none"); } ui.sign.dataset.good = String(good); ui.ended.textContent = title; ui.where.textContent = line;
    ui.names.replaceChildren(...list.slice(0, 4).map(file => fileLine(file, signOf(file)))); ui.more.textContent = list.length > 4 ? words(`and ${list.length - 4} more`) : "";
    root.dataset.link = String(link); show("done"); ui.face.scrollTop = 0; ui.ok.focus({ preventScroll: true });
  }

  /* Choosing. */
  async function add(list) {
    const mine = visit; let bad = ""; say(""); reading++; drawFiles();
    try {
      for (const file of [...list]) {
        try {
          let id = null, from = 0; if (!file.size) throw Error(fill("The file {} is empty.", file.name));
          do { const bytes = new Uint8Array(await file.slice(from, from + PIECE).arrayBuffer()); if (visit !== mine) return; from += bytes.length; let text = ""; for (let at = 0; at < bytes.length; at += 32768) text += String.fromCharCode(...bytes.subarray(at, at + 32768));
            id = await host.invoke("near_add", { id, name: file.name, data: view.btoa(text), last: from >= file.size || !bytes.length }); if (file.size > PIECE * 8) say(`${words("Getting it ready…")} ${Math.round(from / file.size * 100)}%`); } while (from < file.size);
          say("");
        } catch (error) { bad = words(plainTrouble(error)); }
        if (visit !== mine) return; files = await host.invoke("near_files"); render();
      }
    } finally { reading--; if (visit === mine) render(); }
    if (bad) say(bad, "error"); else if (waiting) goOn();
  }
  /* What was pressed before there were files. */
  function goOn() { const next = waiting; waiting = null; void (next === "code" ? link(true) : send(next)); }
  async function choose() {
    if (host.phone || !host.invoke) return ui.input.click();
    try { files = await host.invoke("near_pick"); render(); if (waiting && files.length) goOn(); } catch (error) { failed(error); files = await host.invoke("near_files").catch(() => files); render(); } finally { waiting = null; }
  }
  ui.choose.addEventListener("click", () => { waiting = null; void choose(); }); ui.input.addEventListener("change", () => { const list = [...ui.input.files ?? []]; ui.input.value = ""; if (list.length) void add(list); }); ui.input.addEventListener("cancel", () => { waiting = null; });
  ui.files.addEventListener("click", async event => { const id = event.target.closest?.("[data-off]")?.dataset.off; if (!id) return; try { files = await host.invoke("near_remove", { id }); } catch (error) { failed(error); } render(); ui.choose.focus({ preventScroll: true }); });

  /* Sending. */
  async function send(device, pin) {
    if (sending) return; say(""); to = device; if (!files.length) { waiting = device; return choose(); }
    const mine = visit; sending = true; between("out", device.kind); ui.moving.textContent = fill("Waiting for {} to say yes", device.name); ui.bar.removeAttribute("value"); ui.way.style.setProperty("--done", 0); ui.much.textContent = ""; show("busy");
    try {
      const end = await host.invoke("near_send", { device: device.id, pin: pin ?? null }); if (visit !== mine) return;
      if (end === "pin") { show("pin"); ui.pinfor.textContent = fill("{} asks for its number.", device.name); ui.pin.value = ""; ui.pin.focus(); if (pin) say("That number was wrong.", "error"); return; }
      if (end === "sent") { const gone = files, count = gone.length; for (const { id } of gone) files = await host.invoke("near_remove", { id }); if (visit !== mine) return; render(); result(fill(ENDS.sent, device.name), many(count, "1 file was sent.", "{} files were sent."), gone, false, true); }
      else result(end === "stopped" ? words(ENDS.stopped) : fill(ENDS[end] ?? ENDS.lost, device.name), "");
    } catch (error) { if (visit === mine) { show("near"); failed(error); } } finally { sending = false; }
  }
  ui.ring.addEventListener("click", event => { const id = event.target.closest?.(".ns-device")?.dataset.id, device = devices.find(each => each.id === id); if (device) void send(device); });
  ui.pinform.addEventListener("submit", event => { event.preventDefault(); const pin = ui.pin.value.trim(); if (pin && to) void send(to, pin); }); ui.pinoff.addEventListener("click", () => { say(""); show("near"); });
  ui.stop.addEventListener("click", () => void host.invoke("near_stop").catch(failed));
  async function answer(yes) { const session = asked; asked = null; if (!session) return; say(""); if (yes) { busy(words("Coming in"), 0, 0, "in"); ui.bar.removeAttribute("value"); ui.way.style.setProperty("--done", 0); } else show("near"); try { if (!await host.invoke("near_answer", { session, yes }) && yes) { show("near"); say("The other device took it back."); } } catch (error) { show("near"); failed(error); } }
  ui.yes.addEventListener("click", () => answer(true)); ui.nope.addEventListener("click", () => answer(false));
  ui.ok.addEventListener("click", () => { say(""); if (root.dataset.link === "true") show("link"); else show("near"); }); ui.read.addEventListener("click", () => show("near")); ui.copy.addEventListener("click", async () => { try { await host.copy(ui.text.textContent); say("Copied."); } catch { say("That could not be copied.", "error"); } });

  /* A code for a device that has neither. */
  async function link(give) {
    const mine = visit; say(""); try {
      const { address, code } = await host.invoke("near_link", { give, words: Object.fromEntries(Object.entries(PAGE).map(([key, text]) => [key, words(text)])) }); if (visit !== mine) return;
      const picture = qrCode(`${address}#${code}`), side = picture.size + 8; ui.qr.innerHTML = `<svg viewBox="0 0 ${side} ${side}" shape-rendering="crispEdges" aria-hidden="true"><path fill="#fff" d="M0 0h${side}v${side}H0z"/><path d="${qrPath(picture)}"/></svg>`; ui.qr.dataset.content = `${address}#${code}`;
      ui.what.textContent = words(give ? "Scan this with the other device's camera to get the files" : "Scan this with the other device's camera to send files here"); ui.address.textContent = address.replace(/\/$/, ""); ui.code.textContent = code; ui.fetched.textContent = ""; root.dataset.link = "true"; show("link"); ui.what.focus({ preventScroll: true });
    } catch (error) { failed(error); }
  }
  ui.give.addEventListener("click", () => { if (files.length) return void link(true); waiting = "code"; void choose(); }); ui.take.addEventListener("click", () => link(false));
  ui.linkoff.addEventListener("click", () => { root.dataset.link = "false"; show("near"); void host.invoke("near_link_close").catch(() => {}); });
  ui.again.addEventListener("click", () => { say(""); lookAround(); void host.invoke("near_find").catch(failed); });

  root.addEventListener("dragover", event => { if ([...event.dataTransfer?.types ?? []].includes("Files")) { event.preventDefault(); event.stopPropagation(); event.dataTransfer.dropEffect = "copy"; if (stage === "near") root.dataset.over = "true"; } });
  root.addEventListener("dragleave", event => { if (!root.contains(event.relatedTarget)) delete root.dataset.over; });
  root.addEventListener("drop", event => { delete root.dataset.over; if (![...event.dataTransfer?.types ?? []].includes("Files")) return; event.preventDefault(); event.stopPropagation(); if (reading || stage !== "near") return; if (event.dataTransfer.files.length) void add(event.dataTransfer.files); });
  ui.close.addEventListener("click", () => root.close());
  root.addEventListener("close", () => { visit++; clearTimeout(alone); files = []; devices = []; asked = waiting = to = null; ending++; looks.clear(); ui.sign.replaceChildren(); ui.names.replaceChildren(); ui.qr.replaceChildren(); ui.text.textContent = ""; if (host.invoke) void host.invoke("near_close").catch(() => {}); });

  return {
    get isOpen() { return root.open; },
    /** @param wish what parseNearRequest found, and the photo of the chat as `file` */
    async open(wish = {}) {
      const fresh = !root.open; if (fresh) root.showModal(); root.scrollTop = 0; say("");
      if (fresh) { visit++; files = []; devices = []; root.dataset.link = "false"; show("near"); render(); lookAround(); }
      if (!host.invoke) { clearTimeout(alone); ui.hint.textContent = "This works in the installed app."; for (const name of ["choose", "give", "take", "again"]) ui[name].disabled = true; return; }
      const mine = visit;
      if (!heard) { heard = true; await host.listen("near-share", ({ payload }) => { if (root.open) told[payload?.kind]?.(payload); }); }
      try { const now = await host.invoke("near_open"); if (visit !== mine) return; ui.me.textContent = now.name; devices = now.devices; files = now.files; render(); if (!now.on_wifi) say("This device is not on a Wi-Fi or home network right now.", "error"); } catch (error) { if (visit === mine) failed(error); return; }
      if (wish.file) void add([wish.file]);
    },
  };
}
