/**
 * FAMILY-TREE-1: the page. The tree fills it; what can be done with somebody,
 * or with the whole tree, stands beside it, or under it on a phone. Nothing
 * leaves the device unless the owner saves it.
 */
import { openPicture, pictureWords } from "./document-source.mjs";
import { dayWords, lifeYears, readDay, yearsBetween } from "./family-dates.mjs";
import { EXAMPLE } from "./family-example.mjs";
import { gedcomText } from "./family-file.mjs";
import { PAPER, PICTURE, createFamilyChart, initials, readGedcom } from "./family-chart.mjs";
import { MOST_PEOPLE, closestFirst, closestOf, createFamily, gedcomOf, kinOf, kinWords, nameOf, treeOfModel } from "./family-tree.mjs";
import { pdfLibrary } from "./pdf-library.mjs";
import { PAPERS } from "./cards-art.mjs";

const FACE = 120, MOST_FILE = 20_000_000, FOUND = 40, LISTED = 120;
const TITLES = { parent: "Add a parent of {}", partner: "Add a partner of {}", child: "Add a child of {}", sibling: "Add a brother or sister of {}" }, UNKNOWN = "Not known yet", BOXES = [["first", "first"], ["last", "last"], ["maiden", "maiden"], ["place", "place"], ["note", "noteText"]];

/**
 * @param host.save(name, bytes) resolves to the file's name, or null when the owner changed their mind
 * @param host.family the tree, `host.locale`, `host.translate(text)`, `host.paper` "letter" or "a4", `host.ownerName()`
 */
export function createFamilyView(root, host) {
  const document = root.ownerDocument, view = document.defaultView, ui = Object.fromEntries([...root.querySelectorAll("[data-fam]")].map(node => [node.dataset.fam, node])), family = host.family, example = createFamily();
  let showing = family, picked = "", centre = "", mode = "tree", adding = null, photo = null, saying = 0, waiting = null, busy = false, back = null;
  const read = () => showing.read, person = id => read().person(id), called = one => nameOf(one) || host.translate(UNKNOWN), still = () => !!view.matchMedia?.("(prefers-reduced-motion:reduce)").matches || document.documentElement.dataset.motion !== "running";
  const say = (text, tone = "") => { clearTimeout(saying); ui.said.textContent = text; ui.said.dataset.tone = tone; if (text) saying = setTimeout(() => say(""), 9000); };
  const kin = one => kinWords(kinOf(read(), showing.me, one.id), one.sex), /** Empty places are no people. */
    named = (people = showing.tree.people) => people.filter(nameOf).length, size = () => named() === 1 ? "1 person" : `${named()} people`;
  const label = id => { const one = person(id); return one ? [called(one), host.translate(kin(one)), dayWords(one.born, host.locale)].filter(Boolean).join(", ") : ""; };
  const chart = createFamilyChart(ui.chart, { press, plant: () => { if (mode === "form" || showing !== family) return; picked = showing.me; write("parent"); }, label, still, words: () => ({ unknown: host.translate(UNKNOWN), mine: showing.me }) });

  /* The tree and what stands beside it. */
  async function draw({ glide = true } = {}) {
    if (!showing.size || !root.open) return; if (!person(centre)) centre = showing.me; if (picked && !person(picked)) picked = "";
    try { if (!await chart.draw(showing.tree, centre, { glide, words: { unknown: host.translate(UNKNOWN), parent: host.translate("Parent") } })) return; } catch { return say("The tree could not be drawn.", "error"); }
    const seen = chart.people; ui.more.textContent = seen.size < showing.size ? `${named([...seen].map(person))} of ${named()} people are shown. Put somebody else in the middle to see their side.` : ""; light();
  }
  const light = () => chart.light(mode === "start" ? "" : picked, picked ? closestOf(read(), picked) : []);
  function show(next = mode) {
    mode = !showing.size ? "start" : next === "start" ? "tree" : next; if ((mode === "person" || mode === "form" && adding === null) && !person(picked)) mode = "tree"; root.dataset.mode = mode; const shown = showing === example;
    for (const part of ["start", "tree", "person", "form", "keep", "sure"]) ui[part].hidden = part !== mode; ui.stage.hidden = mode === "start"; ui.example.hidden = !shown || mode !== "tree"; ui.mine.hidden = shown; ui.undo.disabled = !showing.canUndo;
    if (mode === "tree") { ui.size.textContent = shown ? "The family of Queen Victoria" : size(); find(); }
    if (mode === "person") describe(person(picked)); light();
  }
  function press(id) { if (mode === "form") return; if (!id) { picked = ""; show("tree"); return; } picked = id; show("person"); view.requestAnimationFrame(() => { chart.resized(); chart.near(id); }); }
  const put = (tag, text, attributes = {}) => { const node = document.createElement(tag); node.textContent = text; for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value); return node; };
  function face(node, one) { node.replaceChildren(); if (one?.photo) { const image = document.createElement("img"); image.src = one.photo; image.alt = ""; node.append(image); } else node.textContent = one && initials(one) || "?"; }
  function describe(one) {
    face(ui.face, one); ui.name.textContent = called(one); ui.kin.textContent = showing === example && one.id === showing.me ? "" : kin(one); ui.kin.hidden = !ui.kin.textContent; const lines = [], age = yearsBetween(one.born, one.died);
    if (one.maiden) lines.push(["Born as", one.maiden]); if (one.born) lines.push(["Born", dayWords(one.born, host.locale)]); if (one.place) lines.push(["Place of birth", one.place]); if (one.gone) lines.push(["Died", dayWords(one.died, host.locale) || "?"]); if (age !== null) lines.push(["Age", String(age)]);
    ui.facts.replaceChildren(...lines.flatMap(([word, told]) => [put("dt", word), put("dd", told, { translate: "no" })])); ui.note.textContent = one.note ?? ""; ui.note.hidden = !one.note;
    const own = showing !== example; ui.adds.hidden = ui.change.hidden = !own; ui.addParent.hidden = !!family.refuses("parent", one.id) && own; ui.middle.hidden = one.id === centre; ui.person.scrollTop = 0;
    const close = closestOf(read(), one.id); ui.kinBox.hidden = !close.length; ui.kinList.replaceChildren(...close.map(id => row(person(id), kinWords(kinOf(read(), one.id, id), person(id).sex)))); ui.kinList.scrollLeft = 0;
  }
  /** One of the family as a row: the face, the name, who they are, and their years. A press goes to them in the tree. */
  function row(one, who) {
    const item = document.createElement("li"), button = put("button", "", { type: "button" }), mark = put("span", "", { class: "fam-face-box", "aria-hidden": "true", translate: "no" }); face(mark, one);
    button.append(mark, put("b", called(one), { class: "fam-called", translate: "no" }), put("span", who, { class: "fam-kin-word" }), put("span", lifeYears(one), { class: "fam-kin-years", translate: "no" })); button.addEventListener("click", () => goTo(one.id)); item.append(button); return item;
  }
  function goTo(id) { const drawn = chart.people.has(id); ui.search.value = ""; if (!drawn) { centre = id; void draw(); } press(id); if (drawn) chart.middle(id); ui.name.focus({ preventScroll: true }); }
  /** Those the words fit, and without words everybody, the closest first. */
  function find() {
    const words = ui.search.value.trim(), plain = text => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase(), all = words ? [] : closestFirst(read(), showing.me);
    const found = words ? showing.tree.people.filter(one => { const own = plain(`${nameOf(one)} ${one.maiden ?? ""}`); return plain(words).split(/\s+/).every(word => own.includes(word)); }).slice(0, FOUND) : all.slice(0, LISTED).map(person);
    ui.found.replaceChildren(...found.map(one => row(one, showing === example && one.id === showing.me ? "" : kin(one)))); ui.found.dataset.all = String(!words);
    ui.none.hidden = !words || found.length > 0; ui.hint.hidden = !!words; ui.rest.hidden = all.length <= LISTED; ui.rest.textContent = ui.rest.hidden ? "" : `The ${LISTED} closest are listed. Search for anybody else.`;
  }

  /* Writing somebody down. */
  function write(relation) {
    const one = person(picked), fresh = !!relation; adding = relation; photo = null; const now = fresh ? {} : one; ui.formTitle.textContent = fresh ? TITLES[relation].replace("{}", called(one)) : nameOf(one) ? called(one) : UNKNOWN; ui.formTitle.translate = fresh || !nameOf(one);
    for (const [field, box] of BOXES) ui[box].value = now[field] ?? ""; ui.sex.value = now.sex ?? ""; for (const day of ["born", "died"]) { ui[day].value = dayWords(now[day], host.locale); ui[day].removeAttribute("aria-invalid"); } ui.gone.checked = !!now.gone;
    // A child, a brother and a sister mostly have the name of the family.
    if (fresh && one.last && (relation === "sibling" || relation === "child")) ui.last.value = one.last; ui.more2.open = !fresh && !!(now.maiden || now.place || now.note || now.gone); face(ui.formFace, now);
    pairs(relation, one); ui.away.hidden = fresh || one.id === family.me; ui.isMe.hidden = fresh || one.id === family.me; ui.photoWords.textContent = now.photo ? "Another photo" : "Photo"; ui.noPhoto.hidden = !now.photo; say(""); show("form"); ui.form.scrollTop = 0; ui.first.focus({ preventScroll: true });
  }
  /** With whom a child is, or whose other parent a partner is. Asked only where there is a choice. */
  function pairs(relation, one) {
    const couples = family.read.couplesOf(one.id), other = pair => pair.a === one.id ? pair.b : pair.a, names = ids => ids.map(id => called(person(id))).join(", "); let choices = [];
    if (relation === "child" && couples.some(other)) choices = [...couples.map(pair => [pair.id, other(pair) ? called(person(other(pair))) : UNKNOWN]), ...couples.every(other) ? [["new", "Somebody else"]] : []];
    if (relation === "partner" && couples.some(pair => !other(pair) && pair.children.length)) choices = [...couples.filter(pair => !other(pair) && pair.children.length).map(pair => [pair.id, names(pair.children)]), ["", "None of them"]];
    ui.pairWords.textContent = relation === "partner" ? "Also a parent of" : "The other parent"; ui.pair.replaceChildren(...choices.map(([id, words]) => put("option", words, { value: id }))); ui.pairRow.hidden = choices.length < 2;
  }
  function fields() {
    const out = { sex: ui.sex.value }; for (const [field, box] of BOXES) out[field] = ui[box].value.trim(); if (photo !== null) out.photo = photo;
    for (const day of ["born", "died"]) { const kept = readDay(ui[day].value, host.locale); if (kept === null) { if (day === "died") ui.more2.open = true; ui[day].setAttribute("aria-invalid", "true"); ui[day].focus(); say("Write a day like “March 12, 1932”, or only the year.", "error"); return null; } ui[day].removeAttribute("aria-invalid"); out[day] = kept; } out.gone = ui.gone.checked || !!out.died; return out;
  }
  function done(event) {
    event.preventDefault(); const now = fields(); if (!now) return; const relation = adding; if (relation && !now.first && !now.last) { ui.first.focus(); return say("Write at least a name.", "error"); }
    const id = relation ? family.add(relation, picked, now, { pair: ui.pairRow.hidden ? relation === "partner" ? "" : ui.pair.value : ui.pair.value }) : family.change(picked, now); if (!id) return say("That person could not be added.", "error");
    picked = id; adding = null; if (relation && !chart.people.has(id) && kinOf(read(), centre, id)?.kind === "marriage") centre = id; settled(); show("person"); void draw().then(() => chart.see(id)); ui.name.focus({ preventScroll: true });
  }
  const settled = () => say(family.kept ? "" : "There is no room to keep this. It is gone when you close Athena.", "error");
  function drop() { const name = called(person(picked)), out = family.remove(picked); if (!out) return; if (out === "gone") picked = ""; settled(); show(out === "gone" ? "tree" : "person"); void draw(); if (family.kept) say(out === "gone" ? `${name} is taken out of the tree. Undo brings them back.` : "Others hang from this person, so an empty place stays."); }
  /** The middle of a photo, small enough to keep hundreds of them. */
  async function takePhoto(file) {
    try {
      const found = await openPicture(file, view), side = Math.min(found.width, found.height), canvas = document.createElement("canvas"); canvas.width = canvas.height = FACE; const c = canvas.getContext("2d"); c.fillStyle = "#fff"; c.fillRect(0, 0, FACE, FACE); c.imageSmoothingQuality = "high";
      // In a photo that stands upright the face is mostly above the middle.
      c.drawImage(found, (found.width - side) / 2, (found.height - side) * .3, side, side, 0, 0, FACE, FACE); found.close?.(); photo = canvas.toDataURL("image/jpeg", .82); face(ui.formFace, { photo }); ui.photoWords.textContent = "Another photo"; ui.noPhoto.hidden = false; say("");
    } catch (error) { say(pictureWords(error), "error"); }
  }

  /* Files. */
  async function openFile(file) {
    if (file.size > MOST_FILE) return say("That file is too large.", "error"); let next = null;
    try { const text = gedcomText(new Uint8Array(await file.arrayBuffer())); if (text) next = treeOfModel(await readGedcom(text)); } catch { next = null; }
    if (!next?.people.length) return say("That is no family tree file. Save one as GEDCOM in the other program; its name ends in .ged.", "error");
    if (next.people.length > MOST_PEOPLE) return say(`That file holds ${next.people.length} people. I can hold ${MOST_PEOPLE}.`, "error");
    waiting = next; if (family.size) { sure(`This file has ${named(next.people)} people. They take the place of your own tree of ${named()}.`, "Open the file"); return; } take();
  }
  function take() { const many = family.take(waiting); waiting = null; if (!many) return; showing = family; picked = ""; centre = family.me; chart.clear(); show("tree"); void draw({ glide: false }); settled(); if (family.kept) say(`${named()} people are in your tree now.`); }
  function sure(text, yes) { back = mode === "sure" ? "tree" : mode; ui.sureWords.textContent = text; ui.yes.textContent = yes; show("sure"); ui.yes.focus({ preventScroll: true }); }
  const fileName = end => { const { last } = family.read.person(family.me) ?? {}; return `${`${host.translate("Family tree")} ${last ?? ""}`.replace(/[<>:"/\\|?*\p{C}]/gu, " ").replace(/\s+/g, " ").trim().slice(0, 60)}.${end}`; };
  /** Behind a saved tree: a clear night, and a thin gold line round it. */
  function evening(c, w, h, scale) {
    const sky = c.createRadialGradient(w / 2, h * .36, 0, w / 2, h * .36, Math.hypot(w, h) * .62); sky.addColorStop(0, "#1a4184"); sky.addColorStop(.5, "#0c2350"); sky.addColorStop(1, "#050d24"); c.fillStyle = sky; c.fillRect(0, 0, w, h); let seed = 11; const next = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let nr = Math.round(w * h / scale / scale / 2600); nr > 0; nr--) { c.fillStyle = `rgb(214 234 255/${.15 + next() ** 3 * .7})`; c.beginPath(); c.arc(next() * w, next() * h, scale * (.35 + next() ** 4 * 1.1), 0, 7); c.fill(); }
    const rim = c.createLinearGradient(0, 0, w, h); for (const [at, color] of [[0, "#ffe9b4"], [.35, "#b98a35"], [.65, "#f1cc74"], [1, "#8a5f1c"]]) rim.addColorStop(at, color); c.strokeStyle = rim; c.lineWidth = scale * 1.6; c.beginPath(); c.roundRect(scale * 9, scale * 9, w - scale * 18, h - scale * 18, scale * 14); c.stroke();
  }
  /** The tree as an image `scale` times its size, or as large as an image may be. */
  async function paint(colours, ground, wanted) {
    const { wide, high, text } = await chart.sheet(colours), scale = Math.min(wanted, 12_000 / wide, 12_000 / high, Math.sqrt(48e6 / (wide * high))), font = await letters(), canvas = document.createElement("canvas"); canvas.width = Math.round(wide * scale); canvas.height = Math.round(high * scale);
    const picture = new view.Image(); picture.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(text.replace(/(<style[^>]*>)/, `$1${font}`).replace(/width="[^"]+" height="[^"]+"/, `width="${canvas.width}" height="${canvas.height}"`))}`; await picture.decode(); const c = canvas.getContext("2d"); c.fillStyle = ground; c.fillRect(0, 0, canvas.width, canvas.height); if (colours === PICTURE) evening(c, canvas.width, canvas.height, scale); c.drawImage(picture, 0, 0, canvas.width, canvas.height); return { canvas, wide, high };
  }
  let written; /** A picture has no access to the letters of the page, so they go into it. */
  const letters = () => written ??= fetch("./assets/fonts/dm-sans-latin-wght-normal.woff2").then(answer => answer.arrayBuffer()).then(body => { let text = ""; for (const byte of new Uint8Array(body)) text += String.fromCharCode(byte); return `@font-face{font-family:"DM Sans";font-weight:100 1000;src:url(data:font/woff2;base64,${view.btoa(text)}) format("woff2")}`; }).catch(() => { written = undefined; return ""; });
  const bytes = canvas => new Promise((resolve, fail) => canvas.toBlob(blob => blob ? resolve(blob.arrayBuffer().then(body => new Uint8Array(body))) : fail(new Error("no picture")), "image/png"));
  const KEEP = {
    png: async () => bytes((await paint(PICTURE, "#081733", 2)).canvas),
    pdf: async () => { const { canvas, wide, high } = await paint(PAPER, "#ffffff", 2.5), { PDFDocument } = await pdfLibrary(), made = await PDFDocument.create(), [short, long] = PAPERS[host.paper] ?? PAPERS.a4, [w, h] = wide > high ? [long, short] : [short, long], edge = 28, by = Math.min((w - edge * 2) / wide, (h - edge * 2) / high, .9); made.addPage([w, h]).drawImage(await made.embedPng(await bytes(canvas)), { x: (w - wide * by) / 2, y: (h - high * by) / 2, width: wide * by, height: high * by }); made.setTitle(host.translate("Family tree")); made.setProducer("Athena"); made.setCreator("Athena"); return made.save(); },
    ged: async () => new TextEncoder().encode(gedcomOf(family.tree)),
  };
  async function keep(end) {
    if (busy) return; busy = true; root.setAttribute("aria-busy", "true"); say("One moment.");
    try { const saved = await host.save(fileName(end), await KEEP[end]()); say(saved ? `Saved as ${saved}.` : ""); if (saved) show("tree"); } catch (error) { say(typeof error === "string" ? error : "That could not be saved.", "error"); } finally { busy = false; root.removeAttribute("aria-busy"); }
  }

  /** What was said instead of pressed. */
  function doing(act) {
    if (act === "whole") { picked = ""; centre = family.me; show("tree"); void draw().then(() => chart.whole()); } else if (act === "in") chart.zoom(1.5, undefined, undefined, true); else if (act === "out") chart.zoom(.66, undefined, undefined, true);
    else if (act === "middle" && person(picked)) { centre = picked; void draw(); } else if (act === "form" && person(picked)) { write(null); ui.photo.focus({ preventScroll: true }); } else if (act.startsWith("keep:") && family.size) void keep(act.slice(5));
  }

  /* The buttons. */
  const on = (name, work) => ui[name].addEventListener("click", work), pick = input => { input.value = ""; input.click(); };
  ui.begin.addEventListener("submit", event => { event.preventDefault(); const first = ui.myFirst.value.trim(), last = ui.myLast.value.trim(); if (!first && !last) { ui.myFirst.focus(); return; } showing = family; chart.clear(); picked = centre = family.start({ first, last }); settled(); show("person"); void draw({ glide: false }); ui.name.focus({ preventScroll: true }); });
  on("see", () => { example.take(EXAMPLE); showing = example; centre = example.me; picked = ""; chart.clear(); show("tree"); void draw({ glide: false }); });
  const leave = () => { showing = family; picked = ""; centre = family.me; chart.clear(); show("tree"); void draw({ glide: false }); if (mode === "start") ui.myFirst.focus({ preventScroll: true }); }; on("own", leave);
  for (const name of ["open", "open2"]) on(name, () => pick(ui.file)); ui.file.addEventListener("change", () => { const [file] = ui.file.files; if (file) void openFile(file); });
  on("undo", () => { if (!family.undo()) return; settled(); show(picked && person(picked) ? "person" : "tree"); void draw(); }); on("keepOpen", () => show("keep")); on("keepBack", () => show("tree")); for (const end of ["png", "pdf", "ged"]) on(end, () => void keep(end));
  on("fresh", () => { waiting = null; sure(`Your tree of ${named()} people goes away. Save it first if you want to keep it.`, "New tree"); }); on("no", () => { waiting = null; show(back); });
  on("yes", () => { if (waiting) return take(); family.forget(); chart.clear(); picked = centre = ""; ui.myFirst.value = ui.myLast.value = ""; show("start"); });
  for (const [name, relation] of [["addParent", "parent"], ["addPartner", "partner"], ["addChild", "child"], ["addSibling", "sibling"]]) on(name, () => { if (family.refuses(relation, picked) === "full") say(`I can hold ${MOST_PEOPLE} people, and your tree has that many.`, "error"); else write(relation); });
  on("change", () => write(null)); on("middle", () => { centre = picked; show("person"); void draw(); }); on("shut", () => press("")); on("cancel", () => { adding = null; say(""); show("person"); }); ui.form.addEventListener("submit", done); on("away", drop);
  on("isMe", () => { family.iAm(picked); settled(); show("person"); void draw(); }); on("photo", () => pick(ui.photoFile)); ui.photoFile.addEventListener("change", () => { const [file] = ui.photoFile.files; if (file) void takePhoto(file); }); on("noPhoto", () => { photo = ""; face(ui.formFace, { first: ui.first.value, last: ui.last.value }); ui.photoWords.textContent = "Photo"; ui.noPhoto.hidden = true; });
  ui.died.addEventListener("input", () => { if (ui.died.value.trim()) ui.gone.checked = true; }); ui.search.addEventListener("input", find); ui.seek.addEventListener("submit", event => { event.preventDefault(); if (ui.search.value.trim()) ui.found.querySelector("button")?.click(); });
  on("larger", () => chart.zoom(1.25, undefined, undefined, true)); on("smaller", () => chart.zoom(.8, undefined, undefined, true)); on("all", () => chart.whole()); on("close", () => root.close());
  root.addEventListener("cancel", event => { if (event.target !== root || !["form", "sure", "keep", "person"].includes(mode)) return; event.preventDefault(); if (mode === "form") ui.cancel.click(); else if (mode === "sure") ui.no.click(); else press(""); });
  root.addEventListener("close", () => { chart.clear(); picked = ""; adding = null; waiting = null; say(""); }); if (view.ResizeObserver) new view.ResizeObserver(() => { if (root.open) chart.resized(); }).observe(ui.stage);
  return {
    get isOpen() { return root.open; },
    /** @param wish.person somebody to show, as the chat found or added them */
    open({ person: id = "", act = "" } = {}) {
      const was = root.open; if (!was) { root.showModal(); chart.clear(); } adding = null; if (showing === example) { showing = family; chart.clear(); } centre = family.me; picked = id && person(id) ? id : ""; if (picked && kinOf(family.read, centre, picked)?.kind === "marriage") centre = picked; ui.search.value = "";
      if (!family.size && !ui.myFirst.value) { const [first = "", ...last] = (host.ownerName?.() ?? "").split(" "); ui.myFirst.value = first; ui.myLast.value = last.join(" "); } show(picked ? "person" : "tree"); if (family.unread) say("The tree that was kept here could not be read.", "error"); void draw({ glide: was }).then(() => { if (picked) chart.see(picked); }); root.querySelector("h2").focus({ preventScroll: true });
      if (act) doing(act);
    },
    forget() { family.forget(); if (root.open) { showing = family; chart.clear(); show("start"); } },
  };
}
