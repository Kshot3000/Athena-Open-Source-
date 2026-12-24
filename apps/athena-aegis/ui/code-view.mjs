/**
 * READ-CODE-1: the reading half of the QR codes page. A photo, a picture that
 * is pasted or dropped, the screen of a PC, or the camera. The picture is drawn
 * with a line round each code, and what the code holds stands beside it. It all
 * stays on this device, nothing is kept, and nothing opens by itself.
 */
import { NAMES, meaning } from "./code-read.mjs";
import { TROUBLE } from "./room-source.mjs";

const SHOWN = 1600, FRAME = 1280, REST = 160;

/** One worker for one stay on the page. */
export function createCodeFinder(make = () => new Worker(new URL("./code-worker.mjs", import.meta.url), { type: "module" })) {
  const waiting = new Map(); let worker = null, last = 0;
  function fail(error) { for (const { reject } of waiting.values()) reject(error); waiting.clear(); worker?.terminate(); worker = null; }
  return {
    /** @param picture an ImageBitmap; it is handed over and gone afterwards */
    find(picture, quick = false) {
      if (!worker) {
        worker = make();
        worker.onmessage = ({ data }) => { const each = waiting.get(data.id); waiting.delete(data.id); if (data.failed) each?.reject(Error(data.failed)); else each?.resolve(data.codes); };
        worker.onerror = event => { event.preventDefault?.(); fail(Error("The reader could not start.")); };
      }
      const id = ++last; return new Promise((resolve, reject) => { waiting.set(id, { resolve, reject }); worker.postMessage({ id, picture, quick }, [picture]); });
    },
    end() { fail(Error("closed")); },
  };
}

/**
 * @param ui the parts of the page, by their data-qr names
 * @param host.openPage(address) asks with the whole address before anything opens; nothing where pages can't be opened
 * @param host.copy(text, button)
 * @param host.look(words) puts words to look up in the Ask bar
 * @param host.screen() resolves to a picture of the screen, or nothing where there is none
 * @param host.phone whether the camera comes first, as it does in the hand
 * @param host.claimCamera() lets go of the camera elsewhere
 */
export function createCodeReader(root, ui, host, finder = createCodeFinder()) {
  const document = root.ownerDocument, window = document.defaultView; let turn = 0, stream = null, timer = 0;
  const say = (text, tone = "") => { ui["read-said"].textContent = text; ui["read-said"].dataset.tone = tone; };
  const show = state => { ui.reader.dataset.state = state; ui["read-none"].hidden = state !== "none"; ui.stage.hidden = !["picture", "camera"].includes(state); ui.sheet.hidden = state !== "picture"; ui.video.hidden = ui.aim.hidden = state !== "camera"; ui.camera.textContent = state === "camera" ? "Stop the camera" : "Use the camera"; };

  function stopCamera() { window.clearTimeout(timer); for (const track of stream?.getTracks() ?? []) track.stop(); stream = null; ui.video.srcObject = null; }
  function clear() { turn++; stopCamera(); ui.holds.replaceChildren(); ui.sheet.width = ui.sheet.height = 0; say(""); show("none"); }

  function draw(picture, codes) {
    const scale = Math.min(1, SHOWN / Math.max(picture.width, picture.height)), { sheet } = ui; sheet.width = Math.max(1, Math.round(picture.width * scale)); sheet.height = Math.max(1, Math.round(picture.height * scale));
    const pen = sheet.getContext("2d"), wide = Math.max(3, Math.max(sheet.width, sheet.height) / 160); pen.fillStyle = "#fff"; pen.fillRect(0, 0, sheet.width, sheet.height); pen.drawImage(picture, 0, 0, sheet.width, sheet.height);
    pen.lineJoin = "round";
    codes.forEach(({ corners }, index) => {
      const at = corners.map(([x, y]) => [x * sheet.width, y * sheet.height]);
      pen.beginPath(); at.forEach(([x, y], each) => each ? pen.lineTo(x, y) : pen.moveTo(x, y)); pen.closePath();
      pen.strokeStyle = "#06122b"; pen.lineWidth = wide * 2; pen.stroke(); pen.strokeStyle = "#7fd4ff"; pen.lineWidth = wide; pen.stroke();
      if (codes.length < 2) return;
      // With more than one, each has the number of its card.
      const size = Math.max(wide * 7, 22), [x, y] = at.reduce((best, each) => each[0] + each[1] < best[0] + best[1] ? each : best);
      const cx = Math.max(size / 2, x), cy = Math.max(size / 2, y); pen.fillStyle = "#7fd4ff"; pen.beginPath(); pen.arc(cx, cy, size / 2, 0, Math.PI * 2); pen.fill();
      pen.fillStyle = "#06122b"; pen.font = `600 ${size * .62}px sans-serif`; pen.textAlign = "center"; pen.textBaseline = "middle"; pen.fillText(String(index + 1), cx, cy + size * .03);
    });
  }
  const node = (tag, name, text) => { const made = document.createElement(tag); if (name) made.className = name; if (text !== undefined) made.textContent = text; return made; };
  const press = (label, act, gold) => { const button = node("button", gold ? "qr-gold" : "", label); button.type = "button"; button.addEventListener("click", () => act(button)); return button; };
  function card(found, index, many) {
    const item = node("li", "code-card"), acts = node("div", "code-acts"), list = node("dl"), name = node("h3");
    if (many) name.append(node("span", "code-number", String(index + 1)), " "); name.append(node("span", "", NAMES[found.kind]));
    // What a stranger wrote stays as it is written: it is not put into another language.
    const main = node("p", "code-main", found.main); main.setAttribute("translate", "no"); main.dir = "auto"; item.append(name, main);
    for (const [label, value] of found.lines) { const said = node("dd", "", value); said.setAttribute("translate", "no"); said.dir = "auto"; list.append(node("dt", "", label), said); }
    if (found.lines.length) item.append(list);
    if (found.warn) item.append(node("p", "code-warn", found.warn));
    if (found.open && host.openPage) acts.append(press("Open the page…", () => host.openPage(found.open), true));
    if (found.look) acts.append(press("Look it up", () => host.look(found.look), true));
    if (found.copy) acts.append(press(found.copies, button => host.copy(found.copy, button), !(found.open && host.openPage) && !found.look));
    if (acts.childElementCount) item.append(acts);
    return item;
  }
  /** The codes in a picture, each once, with what it holds. The picture is the caller's to close. */
  function told(picture, codes) {
    const seen = new Set(), each = codes.filter(({ text, symbology }) => { const key = `${symbology} ${text}`; return !seen.has(key) && seen.add(key); });
    return { picture, codes: each, found: each.map(code => meaning(code, host.locale)) };
  }
  /** Reads a picture without showing it yet. @throws Error with words for the owner */
  async function examine(file) {
    let picture; try { picture = await window.createImageBitmap(file, { imageOrientation: "from-image" }); } catch { throw Error("This picture could not be opened. Try a JPEG, PNG or WebP."); }
    try { return told(picture, await finder.find(await window.createImageBitmap(picture))); } catch { picture.close(); throw Error("Reading codes does not work on this device."); }
  }
  /** Shows a picture with what was found in it, and lets go of the picture. */
  function present({ picture, codes, found }) {
    clear(); draw(picture, codes); picture.close(); show("picture"); ui.holds.replaceChildren(...found.map((each, index) => card(each, index, found.length > 1)));
    say(found.length ? "" : "I found no code in this picture. Try one where the whole code is in view, sharp and close.");
    // On a narrow window what it holds is below the picture.
    (ui.holds.firstElementChild ?? ui["read-said"]).scrollIntoView({ block: "nearest" });
  }
  async function read(getting, words) {
    clear(); const mine = turn; say(words);
    try { const got = await examine(await getting()); if (mine === turn) present(got); else got.picture.close(); }
    catch (error) { if (mine === turn) say(error?.message || String(error), "error"); }
  }
  const readFile = file => void read(() => file, "Looking for a code…");
  async function camera() {
    if (stream) { clear(); return; }
    clear(); const mine = turn; ui.camera.disabled = true; say("Starting the camera…"); host.claimCamera();
    try {
      if (!window.navigator.mediaDevices?.getUserMedia) throw new window.DOMException("", "NotFoundError");
      const got = await window.navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
      if (mine !== turn) { for (const track of got.getTracks()) track.stop(); return; }
      stream = got; ui.video.srcObject = got; for (const track of got.getVideoTracks()) track.onended = () => { if (mine === turn) { clear(); say("The camera was disconnected.", "error"); } };
      await ui.video.play(); if (mine !== turn) return;
    } catch (error) { if (mine === turn) { clear(); say(TROUBLE[error?.name] ?? "The camera could not start on this device.", "error"); } return; }
    finally { ui.camera.disabled = false; }
    show("camera"); say("Hold the code in front of the camera, whole and still."); ui.stage.scrollIntoView({ block: "nearest" });
    const look = async () => {
      if (mine !== turn) return;
      try {
        const { videoWidth: width, videoHeight: height } = ui.video, scale = Math.min(1, FRAME / Math.max(width, height));
        if (width) {
          const frame = await window.createImageBitmap(ui.video, { resizeWidth: Math.round(width * scale), resizeHeight: Math.round(height * scale), resizeQuality: "medium" }), kept = await window.createImageBitmap(frame);
          const codes = await finder.find(frame, true);
          if (mine === turn && codes.length) { present(told(kept, codes)); return; }
          kept.close();
        }
      } catch { if (mine === turn) { clear(); say("Reading codes does not work on this device.", "error"); } return; }
      if (mine === turn) timer = window.setTimeout(look, REST);
    };
    void look();
  }
  if (host.phone) { ui.photo.before(ui.camera); ui.camera.classList.add("qr-gold"); ui.photo.classList.remove("qr-gold"); }
  ui.photo.addEventListener("click", () => ui.file.click());
  ui.file.addEventListener("change", () => { const [file] = ui.file.files; ui.file.value = ""; if (file) readFile(file); });
  ui.camera.addEventListener("click", () => void camera());
  ui.screen.hidden = !host.screen; ui.screen.addEventListener("click", () => void read(host.screen, "Looking at your screen…"));
  const reading = () => !ui.reader.hidden, pictures = list => [...list ?? []].filter(({ type }) => type.startsWith("image/"));
  root.addEventListener("paste", event => { const [file] = reading() ? pictures(event.clipboardData?.files) : []; if (file) { event.preventDefault(); readFile(file); } });
  root.addEventListener("dragover", event => { if (reading() && [...event.dataTransfer?.types ?? []].includes("Files")) { event.preventDefault(); event.stopPropagation(); event.dataTransfer.dropEffect = "copy"; } });
  root.addEventListener("drop", event => { if (!reading()) return; event.preventDefault(); event.stopPropagation(); const [file] = pictures(event.dataTransfer?.files); if (file) readFile(file); else say("That is not a picture.", "error"); });
  document.addEventListener("visibilitychange", () => { if (document.hidden && stream) { clear(); say("The camera stopped because the app was hidden."); } });
  clear();
  return { examine, present, clear, end() { clear(); finder.end(); } };
}
