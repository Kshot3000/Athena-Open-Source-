/**
 * WORKSHOP-1: the app's side of the sandbox. The frame has an origin of its
 * own (src-tauri/src/workshop.rs) and can only send messages; every one is
 * checked and clipped here, and shown as plain text.
 */
import { WORKSHOP_LIMITS, admitData, guardPage } from "./workshop.mjs";

const clip = (value, most) => String(value ?? "").slice(0, most);
export const frameAddress = agent => /Windows|Android/i.test(agent) ? "http://workshop.localhost/" : "workshop://localhost/";
const admitFiles = files => (Array.isArray(files) ? files : []).slice(0, 10).filter(file => typeof file?.name === "string" && file.bytes instanceof ArrayBuffer && file.bytes.byteLength <= 5e6).map(file => ({ name: clip(file.name.replace(/[<>:"/\\|?*\p{C}]+/gu, "-"), 100), bytes: new Uint8Array(file.bytes) }));

let runs = 0;
/** One frame inside `holder`. Closing it ends whatever runs in it. */
export function createSandbox(holder, { address = frameAddress(navigator.userAgent), on = () => {} } = {}) {
  const frame = document.createElement("iframe");
  frame.title = "What she made"; frame.setAttribute("sandbox", "allow-scripts allow-forms"); frame.setAttribute("allow", ""); frame.referrerPolicy = "no-referrer"; frame.className = "workshop-frame";
  let run = 0, up, heard = on;
  const ready = new Promise(done => { up = done; });
  const listen = event => {
    const said = event.data;
    if (event.source !== frame.contentWindow || !said || typeof said !== "object") return;
    if (said.is === "ready") return up();
    if (said.run !== run) return;
    if (said.is === "error") heard({ is: "error", text: clip(said.text, 500), line: Number.isSafeInteger(said.line) ? said.line : 0 });
    else if (said.is === "loaded") heard({ is: "loaded", bare: said.bare === true });
    else if (said.is === "poked") heard({ is: "poked", pressed: Number(said.pressed) || 0 });
    else if (said.is === "data") heard({ is: "data", data: admitData(said.data) });
    else if (said.is === "wish" && Number.isSafeInteger(said.id) && ["ask", "get"].includes(said.kind)) heard({ is: "wish", id: said.id, kind: said.kind, value: clip(said.value, 8000), run });
    else if (said.is === "file") { const [file] = admitFiles([said]); if (file) heard({ is: "file", file }); }
    else if (said.is === "started") heard({ is: "started" });
    else if (said.is === "out") heard({ is: "out", text: clip(said.text, 4001) });
    else if (said.is === "done") heard({ is: "done", ok: said.ok === true, error: clip(said.error, 1500), line: Number.isSafeInteger(said.line) ? said.line : 0, files: admitFiles(said.files) });
  };
  addEventListener("message", listen);
  frame.src = address; holder.append(frame);
  const send = message => { run = ++runs; void ready.then(() => frame.contentWindow?.postMessage({ ...message, run }, "*")); };
  return Object.freeze({
    ready, frame,
    listen: handler => { heard = handler; },
    show: (code, data = {}, helps = {}) => send({ do: "show", code: guardPage(code), data, helps }),
    answer: (wish, { ok, value }) => { if (wish.run === run) frame.contentWindow?.postMessage({ do: "answer", run, id: wish.id, ok, value: String(value) }, "*"); },
    poke: () => frame.contentWindow?.postMessage({ do: "poke" }, "*"),
    script: (kind, code, files = [], seconds = WORKSHOP_LIMITS.seconds) => send({ do: "script", kind, code, files, seconds }),
    close: () => { removeEventListener("message", listen); frame.remove(); },
  });
}

/**
 * A page while it is being written. Two frames take turns, so the next look
 * is ready before the last one goes and nothing blinks.
 * @param seen called when there is something to look at
 */
export function createPreview(holder, { address, seen = () => {}, rest = 500 } = {}) {
  const layer = () => { const node = document.createElement("div"); node.className = "workshop-layer"; holder.append(node); return { node, box: createSandbox(node, { address }) }; };
  let front = layer(), back = layer(), shown = "", wanted = "", busy = false, over = false;
  const go = () => {
    if (over || busy || wanted === shown) return;
    busy = true; shown = wanted;
    back.box.listen(event => {
      if (event.is !== "loaded" || !busy || over) return;
      busy = false;
      if (!event.bare) { [front, back] = [back, front]; front.node.dataset.front = "true"; delete back.node.dataset.front; seen(); }
      setTimeout(go, rest);
    });
    back.box.show(shown);
  };
  return Object.freeze({
    show: code => { if (code) { wanted = code; go(); } },
    close: () => { over = true; for (const { box, node } of [front, back]) { box.close(); node.remove(); } },
  });
}

/** Runs things out of sight, to find out whether they work. */
export function createTester({ address, wait = ms => new Promise(done => setTimeout(done, ms)) } = {}) {
  let open = null;
  const stage = () => { let node = document.getElementById("workshop-stage"); if (!node) { node = document.createElement("div"); node.id = "workshop-stage"; node.inert = true; node.setAttribute("aria-hidden", "true"); document.body.append(node); } return node; };
  function begin() { open?.sandbox.close(); let cancel; const stopped = new Promise(done => { cancel = done; }); open = { sandbox: createSandbox(stage(), { address }), cancel }; return { ...open, stopped }; }
  const end = own => { own.sandbox.close(); if (open?.sandbox === own.sandbox) open = null; };
  const within = (ms, event, stopped) => Promise.race([event, stopped, wait(ms).then(() => null)]);
  return Object.freeze({
    /** Open a page, press everything on it, and report. */
    async app(code) {
      const own = begin(), { sandbox } = own, seen = { errors: [], bare: false, hung: false, pressed: 0 };
      let loaded, poked;
      const whenLoaded = new Promise(done => { loaded = done; }), whenPoked = new Promise(done => { poked = done; });
      sandbox.listen(event => { if (event.is === "error") seen.errors.push(event); else if (event.is === "loaded") loaded(event); else if (event.is === "poked") poked(event); });
      try {
        if (!await within(15000, sandbox.ready.then(() => true), own.stopped)) throw new Error("The workshop could not open on this device.");
        sandbox.show(code);
        const first = await within(8000, whenLoaded, own.stopped);
        if (!first) { seen.hung = true; return seen; }
        seen.bare = first.bare === true;
        if (!seen.errors.length) { sandbox.poke(); const after = await within(8000, whenPoked, own.stopped); if (after) seen.pressed = after.pressed; else seen.hung = true; }
        return seen;
      } finally { end(own); }
    },
    async script(kind, code, files, { started = () => {}, out = () => {} } = {}) {
      const own = begin(), { sandbox } = own;
      let output = "", done;
      const over = new Promise(finish => { done = finish; });
      sandbox.listen(event => {
        if (event.is === "started") started();
        else if (event.is === "out" && output.length < WORKSHOP_LIMITS.output) { output = clip(output + event.text, WORKSHOP_LIMITS.output); out(output); }
        else if (event.is === "done") done(event);
      });
      try {
        if (!await within(15000, sandbox.ready.then(() => true), own.stopped)) throw new Error("The workshop could not open on this device.");
        sandbox.script(kind, code, files.map(({ name, bytes }) => ({ name, bytes: bytes.slice().buffer })));
        const ran = await within(100000, over, own.stopped);
        return { ok: false, error: "It never finished.", line: 0, files: [], ...(ran || {}), output };
      } finally { end(own); }
    },
    cancel: () => { open?.cancel(false); },
  });
}
