/**
 * QR-CODE-1: the page that makes a QR code. What it should do on the left, the
 * code on the right, drawn again with every letter. Nothing typed here is
 * stored or sent, and all of it is gone when the page closes.
 */
import { qrCode, qrPath } from "./qr-code.mjs";
import { KINDS, qrContent } from "./qr-source.mjs";
import { createCodeReader } from "./code-view.mjs";

const SVG = "http://www.w3.org/2000/svg", EDGE = 4, PICTURE = 1200;
export const FILE_NAMES = Object.freeze({ wifi: "QR code for the wifi", link: "QR code for a link", phone: "QR code for a phone number", contact: "QR code for a contact", text: "QR code" });

/**
 * @param host.save(name, bytes) resolves to the file's name, or null when the owner changed their mind
 * @param host.print(title, node), or nothing where printing does not work
 * @param host.reads what the reading half needs (code-view.mjs), or nothing where codes are only made
 */
export function createQrView(root, host) {
  const document = root.ownerDocument, ui = Object.fromEntries([...root.querySelectorAll("[data-qr]")].map(node => [node.dataset.qr, node]));
  const tabs = [...root.querySelectorAll("[data-qr-kind]")], groups = [...root.querySelectorAll("[data-qr-for]")], fields = [...root.querySelectorAll("[data-qr-field]")];
  let kind = "wifi", made = null, saying = 0;
  const ways = [...root.querySelectorAll("[data-qr-way]")], reader = host.reads ? createCodeReader(root, ui, host.reads) : null;
  /** Making a code or reading one: the page shows one of the two. */
  function turnTo(way) {
    const read = way === "read" && !!reader; if (!read) reader?.clear();
    ui.form.hidden = ui.show.hidden = read; ui.reader.hidden = !read;
    for (const each of ways) each.setAttribute("aria-pressed", String(each.dataset.qrWay === (read ? "read" : "make")));
  }

  function say(text, tone = "") { clearTimeout(saying); ui.said.textContent = text; ui.said.dataset.tone = tone; if (text) saying = setTimeout(() => say(""), 7000); }
  const values = () => Object.fromEntries(fields.filter(field => field.closest("[data-qr-for]").dataset.qrFor === kind).map(field => [field.dataset.qrField, field.type === "checkbox" ? field.checked : field.value]));
  function picture(code) {
    const svg = document.createElementNS(SVG, "svg"), path = document.createElementNS(SVG, "path"), side = code.size + EDGE * 2;
    svg.setAttribute("viewBox", `0 0 ${side} ${side}`); svg.setAttribute("shape-rendering", "crispEdges"); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", "Your QR code");
    path.setAttribute("d", qrPath(code, EDGE)); path.setAttribute("fill", "#000"); svg.append(path); return svg;
  }
  function render() {
    for (const tab of tabs) tab.setAttribute("aria-pressed", String(tab.dataset.qrKind === kind));
    for (const group of groups) group.hidden = group.dataset.qrFor !== kind;
    const now = values(), content = qrContent(kind, now), code = content.payload ? qrCode(content.payload) : null;
    ui.locked.hidden = kind === "wifi" && now.open; made = code && { code, content };
    ui.paper.replaceChildren(...(code ? [picture(code)] : [])); ui.paper.hidden = ui.acts.hidden = !code; ui.none.hidden = !!code;
    ui.problem.textContent = content.problem ?? ""; ui.problem.hidden = !content.problem; ui.hint.hidden = !!content.problem;
    ui.does.textContent = code ? content.does.replace("{}", () => content.name.length > 80 ? `${content.name.slice(0, 79)}…` : content.name) : "";
  }
  function choose(next) { kind = KINDS.includes(next) ? next : "wifi"; say(""); render(); }
  const firstEmpty = () => fields.find(field => field.type !== "checkbox" && !field.value && !field.closest("[hidden]"));
  function wipe() { for (const field of fields) { if (field.type === "checkbox") field.checked = false; else field.value = ""; } made = null; say(""); render(); }

  async function png() {
    const side = made.code.size + EDGE * 2, step = Math.max(4, Math.round(PICTURE / side)), canvas = document.createElement("canvas"); canvas.width = canvas.height = side * step;
    const pen = canvas.getContext("2d"); pen.fillStyle = "#fff"; pen.fillRect(0, 0, canvas.width, canvas.height); pen.fillStyle = "#000";
    made.code.dark.forEach((row, y) => row.forEach((on, x) => { if (on) pen.fillRect((x + EDGE) * step, (y + EDGE) * step, step, step); }));
    const blob = await new Promise(done => canvas.toBlob(done, "image/png")); if (!blob) throw Error("no picture"); return new Uint8Array(await blob.arrayBuffer());
  }
  ui.save.addEventListener("click", async () => {
    if (!made) return; const name = `${FILE_NAMES[kind]}.png`; ui.save.disabled = true;
    try { if (await host.save(name, await png())) say("Saved as a picture."); } catch { say("That could not be saved.", "error"); } finally { ui.save.disabled = false; }
  });
  ui.print.hidden = !host.print;
  ui.print.addEventListener("click", () => {
    if (!made) return; const sheet = document.createElement("div"), line = document.createElement("p"); sheet.className = "qr-sheet"; line.textContent = ui.does.textContent;
    sheet.append(picture(made.code), line); host.print("", sheet);
  });
  for (const tab of tabs) tab.addEventListener("click", () => choose(tab.dataset.qrKind));
  for (const field of fields) field.addEventListener("input", () => { say(""); render(); });
  // On a narrow window the code is below the fields: Enter puts the keyboard away and shows it.
  const seeCode = () => ui.paper.scrollIntoView({ block: "center" });
  ui.form.addEventListener("submit", event => { event.preventDefault(); if (!made) { firstEmpty()?.focus(); return; } document.activeElement?.blur(); seeCode(); });
  ui.close.addEventListener("click", () => root.close());
  root.addEventListener("close", () => { wipe(); reader?.end(); });
  ui.ways.hidden = !reader; for (const way of ways) way.addEventListener("click", () => turnTo(way.dataset.qrWay));

  return {
    render, get isOpen() { return root.open; },
    /** MAKE-REAL-1: what the page shows. The wifi password is never among it. */
    get stands() { const { password: _, ...rest } = values(); return { kind, fields: rest, made: !!made }; },
    /** The code as a picture, for a poster. */
    async picture() { return made ? new File([await png()], `${FILE_NAMES[kind]}.png`, { type: "image/png" }) : null; },
    /** @param request {kind, fields} from parseQrRequest; an open page keeps what it does not name */
    open(request = {}) {
      turnTo("make");
      if (request.kind) kind = request.kind;
      for (const field of fields) if (field.closest("[data-qr-for]").dataset.qrFor === kind && Object.hasOwn(request.fields ?? {}, field.dataset.qrField)) { const value = request.fields[field.dataset.qrField]; if (field.type === "checkbox") field.checked = !!value; else field.value = value; }
      render(); if (!root.open) root.showModal();
      if (made) { seeCode(); return; }
      // On a phone the keyboard would cover the page, so it waits for a tap.
      if (request.kind && !document.defaultView.matchMedia("(pointer:coarse)").matches) firstEmpty()?.focus({ preventScroll: true });
    },
    /** READ-CODE-1: what the codes in a picture hold, before the page opens. @returns {{found}} for read() */
    examine: file => reader.examine(file),
    /** Opens the reading half, with a picture that was examined or with nothing yet. */
    read(examined = null) { turnTo("read"); if (!root.open) root.showModal(); if (examined) reader.present(examined); },
  };
}
