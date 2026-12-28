// DROP-1: drop a file anywhere on the window and ask about it. The orb lights up
// while a file is over the window, takes it in, and the file goes where the
// buttons would have put it: nothing here opens a file by itself.
//
// Windows hands drops to the page only with "dragDropEnabled": false in
// src-tauri/tauri.conf.json. The page then has to catch every one of them, or
// the window would leave Athena and show the file instead.
import { scanKind } from "./places-source.mjs";
import { isBook } from "./book-file.mjs";
import { placeCard } from "./tour.mjs";
import { sheetKind } from "./sheet-logic.mjs";

const SONG = /\.(?:mp3|m4a|aac|flac|wav|ogg|oga|opus)$/i, PHOTO = /\.(?:jpe?g|png|webp|gif|bmp|avif|heic|tiff?)$/i;
const CLOSED = /\.(?:mp4|mov|mkv|avi|webm|zip|rar|7z|gz|iso|exe|msi|dll|lnk|gguf|pptx?|odt|odp|psd)$/i;
/** What a file is, from its name and what the system calls it. */
export function kindOf({ name = "", type = "" }) {
  if (scanKind(name)) return "scan";
  if (isBook(name)) return "book";
  // Rows of a CSV are words she can read; an Excel file opens on its own page.
  if (["book", "other"].includes(sheetKind(name))) return "sheet";
  if (type.startsWith("audio/") || SONG.test(name)) return "song";
  if (type.startsWith("image/") && !/svg/.test(type) || PHOTO.test(name)) return "photo";
  return type.startsWith("video/") || CLOSED.test(name) ? "other" : "document";
}

/** Where these files go: one to ask about, songs to the player, several to the list. */
export function planDrop(files) {
  const kinds = files.map(kindOf), all = kind => kinds.every(one => one === kind);
  if (!files.length) return { to: "nowhere" };
  if (all("song")) return { to: "songs", files };
  if (files.length > 1) return kinds.every(one => ["other", "book", "sheet"].includes(one)) ? { to: "nowhere" } : { to: "list", files };
  return { to: kinds[0] === "other" ? "nowhere" : kinds[0], files };
}

/** Before the drop the system tells only the types, and not always those. */
export function dropWords(types) {
  const all = start => types.length > 0 && types.every(type => type.startsWith(start));
  if (all("audio/")) return ["Drop your music", "It starts playing right away."];
  if (types.length > 1) return ["Drop your files", "They stay on this device, and you choose what I read."];
  if (all("image/")) return ["Drop your photo", "I will look at it, and you can ask me about it."];
  return ["Drop it here", "I will read it, and you can ask me about it. It stays on your own devices."];
}

const MOST = 400, DEEP = 6;
/** The files of a drop, with those inside dropped folders. Ask for it at once: the system forgets them after the event. */
export function filesOf(transfer) {
  const entries = [...transfer?.items ?? []].filter(item => item.kind === "file").map(item => item.webkitGetAsEntry?.() ?? null);
  const loose = [...transfer?.files ?? []];
  if (!entries.some(entry => entry?.isDirectory)) return Promise.resolve(loose);
  const found = [];
  const walk = async (entry, depth) => {
    if (found.length >= MOST || depth > DEEP) return;
    if (entry.isFile) {
      const file = await new Promise(done => entry.file(done, () => done(null)));
      // The list tells files of the same name apart by the folder they are in.
      if (file) found.push(Object.defineProperty(file, "webkitRelativePath", { value: entry.fullPath.replace(/^\//, "") }));
      return;
    }
    const reader = entry.createReader();
    for (let some; (some = await new Promise(done => reader.readEntries(done, () => done([])))).length;) for (const one of some) await walk(one, depth + 1);
  };
  return (async () => { for (const entry of entries) if (entry) await walk(entry, 0); return found; })();
}

/**
 * @param root          the layer that shows where the file goes (index.html, #drop-here)
 * @param host.open     whether files may be added now
 * @param host.orb      where the orb stands
 * @param host.expect   lights the orb while something is held over the window
 * @param host.arrived  one beat of the orb when the file reaches it
 * @param host.take     does what planDrop says
 */
export function createDrop(root, host) {
  const $ = name => root.querySelector(`[data-drop=${name}]`), doc = root.ownerDocument, win = doc.defaultView;
  const light = $("light"), card = $("card");
  let shown = false, own = false, timer = 0;
  const holdsFiles = event => !own && [...event.dataTransfer?.types ?? []].includes("Files");

  function show(types) {
    clearTimeout(timer);
    // The system sends word many times a second while something is held here.
    timer = setTimeout(hide, 700);
    if (shown) return;
    shown = true;
    const [title, text] = dropWords(types);
    $("title").textContent = title; $("text").textContent = text;
    root.dataset.on = ""; root.showPopover(); host.expect(true); place();
  }
  function place() {
    const orb = host.orb(), room = { width: root.clientWidth, height: root.clientHeight }, spread = orb.width * .06;
    const spot = { x: orb.x - spread, y: orb.y - spread, width: orb.width + spread * 2, height: orb.height + spread * 2 };
    Object.assign(light.style, { left: `${spot.x}px`, top: `${spot.y}px`, width: `${spot.width}px`, height: `${spot.height}px` });
    const to = placeCard(spot, { width: card.offsetWidth, height: card.offsetHeight }, room, ["below", "left", "above"]);
    Object.assign(card.style, { left: `${to.x}px`, top: `${to.y}px` });
  }
  function hide() {
    clearTimeout(timer);
    if (!shown) return;
    shown = false; host.expect(false); delete root.dataset.on;
    if (!root.querySelector(".drop-flies")) root.hidePopover();
  }
  /** The file goes into the orb from where it was let go. */
  async function fly(from, plan) {
    if (!host.motion()) return;
    const paper = doc.createElement("div"), orb = host.orb();
    paper.className = "drop-flies"; paper.dataset.kind = plan.to;
    root.append(paper);
    if (!root.matches(":popover-open")) root.showPopover();
    const to = { x: orb.x + orb.width / 2, y: orb.y + orb.height / 2 }, lift = Math.min(from.y, to.y) - 60;
    const at = (x, y, size, turn) => `translate(${x}px,${y}px) translate(-50%,-50%) scale(${size}) rotate(${turn}deg)`;
    await paper.animate([
      { transform: at(from.x, from.y, 1, -4), opacity: 1, easing: "cubic-bezier(.3,0,.6,1)" },
      { transform: at((from.x + to.x) / 2, (from.y + to.y) / 2 * .6 + lift * .4, .8, 5), opacity: 1, offset: .5, easing: "cubic-bezier(.4,0,.7,1)" },
      { transform: at(to.x, to.y, .12, 0), opacity: .2 },
    ], { duration: 720, fill: "forwards" }).finished.catch(() => {});
    paper.remove();
    if (!shown && !root.querySelector(".drop-flies")) root.hidePopover();
    host.arrived();
  }

  // Pictures of the app itself can be dragged too; those are not files.
  doc.addEventListener("dragstart", () => { own = true; }, { capture: true });
  for (const name of ["dragend", "drop"]) doc.addEventListener(name, () => { setTimeout(() => { own = false; }); }, { capture: true });
  win.addEventListener("dragover", event => {
    // A view with its own place for files, or a file box, has taken it.
    if (event.defaultPrevented || event.target.matches?.("input[type=file]")) { hide(); return; }
    const files = holdsFiles(event);
    if (!files && event.target.closest?.("input,textarea,[contenteditable=true]")) return;
    event.preventDefault();
    const welcome = files && host.open();
    event.dataTransfer.dropEffect = welcome ? "copy" : "none";
    if (welcome) show([...event.dataTransfer.items].filter(item => item.kind === "file").map(item => item.type)); else hide();
  });
  win.addEventListener("dragleave", event => { if (!event.relatedTarget) hide(); });
  win.addEventListener("drop", event => {
    const taken = event.defaultPrevented || event.target.matches?.("input[type=file]"), files = holdsFiles(event);
    hide();
    if (taken || !files && event.target.closest?.("input,textarea,[contenteditable=true]")) return;
    event.preventDefault();
    if (!files || !host.open()) return;
    const from = { x: event.clientX, y: event.clientY };
    void filesOf(event.dataTransfer).then(found => take(found, from));
  });
  win.addEventListener("resize", () => { if (shown) place(); });
  /** Files from a drop, or pasted: the same way for both. */
  function take(files, from) {
    const plan = planDrop(files);
    if (from && plan.to !== "nowhere") void fly(from, plan);
    host.take(plan);
    return plan;
  }
  return Object.freeze({ take });
}
