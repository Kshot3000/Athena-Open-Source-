/**
 * WALL-CAL-1: the page. The sheet in the middle is painted by the same code as
 * the file that is saved. Photos stay while the app runs and are never stored;
 * the days that were written are kept on this device.
 */
import { openPicture, pictureWords } from "./document-source.mjs";
import { pan } from "./collage-logic.mjs";
import { pdfLibrary } from "./pdf-library.mjs";
import { SEASONS, openSeason, tonesOf } from "./wallcal-art.mjs";
import { FONTS, LOOKS, PAPERS, WIDE, asPhoto, firstDay, forget, holidaysOf, isSouth, keep, knownDays, layOut, load, marksOf, monthAt, paintPage, readOwn, sizeOf, yearToBegin } from "./wallcal-logic.mjs";

/**
 * @param host.save(name, bytes) resolves to the file's name, or null when the owner changed their mind
 * @param host.known(from, to) what she knows: { events, told, people }
 * @param host.locale of the words, host.region such as "en-US", host.paper "letter" or "a4", host.phone keeps the pictures smaller
 */
export function createWallcalView(root, host) {
  const document = root.ownerDocument, view = document.defaultView, ui = Object.fromEntries([...root.querySelectorAll("[data-wc]")].map(node => [node.dataset.wc, node])), words = host.translate ?? (text => text), now = host.now ?? (() => new Date());
  const south = isSouth(host.region), hasHolidays = /-US$/i.test(host.region) || host.region === "en", side = host.phone ? 1500 : 2400, sharp = host.phone ? 1800 : 2400;
  let kept = load(host.storage), start = yearToBegin(now()), count = 12, at = 0, own = readOwn(kept.days, host.locale), known = [], plan = null, frame = 0, saying = 0, busy = false, drag = null, writing = 0;
  const photos = new Map(), arts = new Map();

  const say = (text = "", tone = "") => { clearTimeout(saying); ui.said.textContent = text; ui.said.dataset.tone = tone; if (text) saying = setTimeout(() => say(""), 9000); };
  const store = () => { keep(host.storage, kept); }, first = () => kept.first ?? firstDay(host.region);
  const pages = () => kept.look === "year" ? 1 : count, shown = () => monthAt(start, at), seasonOf = month => (month + (south ? 6 : 0)) % 12;
  const nameOf = ({ year, month }) => new Intl.DateTimeFormat(host.locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(Date.UTC(year, month, 15));
  /** Her own picture of a month, held while the page is open. Until it is there, and if it cannot be opened, its colors stand in. */
  function fetchArt(month) {
    const season = seasonOf(month); let art = arts.get(season); if (art) return art.coming; art = asPhoto(tonesOf(document, season)); arts.set(season, art);
    return art.coming = openSeason(document, season).then(image => { if (arts.get(season) !== art) return; Object.assign(art, asPhoto(image)); later(); }, () => {});
  }
  function artOf(month) { void fetchArt(month); return arts.get(seasonOf(month)); }
  const marks = (year, month) => marksOf(year, month, { holidays: hasHolidays && kept.holidays ? holidaysOf(year).map(day => ({ ...day, words: words(day.words) })) : [], own: own.days, known: kept.known ? known : [] });
  function sheet(c, width, nr) { const { year, month } = monthAt(start, nr), page = { look: kept.look, paper: host.paper, year, month, first: first() }; c.save(); c.scale(width / WIDE, width / WIDE); const made = paintPage(c, page, kept.look === "squares" ? null : photos.get(month) ?? artOf(month), { locale: host.locale, accent: SEASONS[seasonOf(month)].accent, marks }); c.restore(); return made; }

  function paint() {
    frame = 0; if (!root.open) return; const [W, H] = sizeOf(kept.look, host.paper), wide = ui.stage.clientWidth, rise = parseFloat(view.getComputedStyle(ui.stage).paddingTop) || 0, high = ui.stage.clientHeight - rise - 8; if (!wide || high <= 0) return;
    const width = Math.floor(Math.min(wide, high * W / H)), dense = Math.min(2, view.devicePixelRatio || 1); ui.sheet.style.width = `${width}px`; ui.sheet.style.height = `${Math.round(width * H / W)}px`; ui.sheet.width = Math.round(width * dense); ui.sheet.height = Math.round(width * dense * H / W);
    for (const [name, value] of [["--sheet-w", width], ["--sheet-top", rise + Math.round((high - width * H / W) / 2)]]) ui.stage.style.setProperty(name, `${value}px`); ui.stage.dataset.more = String(at < pages() - 1);
    plan = sheet(ui.sheet.getContext("2d"), ui.sheet.width, at); const listed = kept.look === "year" ? [] : [...marks(shown().year, shown().month)].sort(([a], [b]) => a - b).map(([day, there]) => `${day}: ${there.map(({ words }) => words).join(", ")}`);
    // The pages beside this one, so that a page turns to its picture and not to bare colors.
    if (kept.look === "picture") for (const nr of [at + 1, at - 1]) if (nr >= 0 && nr < pages()) void fetchArt(monthAt(start, nr).month);
    ui.sheet.setAttribute("aria-label", [kept.look === "year" ? titleOf() : nameOf(shown()), ...listed].join(". "));
  }
  const later = () => { frame ||= view.requestAnimationFrame(paint); };
  const titleOf = () => count === 1 && kept.look !== "year" ? nameOf(start) : start.month ? `${nameOf(start)} – ${nameOf(monthAt(start, 11))}` : String(start.year);
  function render({ fields = true } = {}) {
    at = Math.min(at, pages() - 1); const many = pages() > 1; ui.where.textContent = kept.look === "year" ? titleOf() : nameOf(shown()); ui.back.hidden = ui.on.hidden = !many; ui.back.disabled = at === 0; ui.on.disabled = at === pages() - 1; ui.nr.textContent = many ? `${at + 1} / ${pages()}` : "";
    for (const button of ui.looks.children) button.setAttribute("aria-pressed", String(button.dataset.look === kept.look)); ui.range.hidden = kept.look === "year"; root.dataset.look = kept.look; ui.whole.setAttribute("aria-pressed", String(count === 12)); ui.one.setAttribute("aria-pressed", String(count === 1));
    const value = `${start.year}-${start.month}`; if (![...ui.from.options].some(option => option.value === value)) fillMonths(); ui.from.value = value;
    ui.pictures.hidden = kept.look === "squares"; ui.off.hidden = !photos.has(shown().month); ui.hint.hidden = ui.off.hidden; ui.holidays.hidden = !hasHolidays; ui.holidays.setAttribute("aria-checked", String(kept.holidays)); ui.known.hidden = !known.length; ui.known.setAttribute("aria-checked", String(kept.known)); ui.monday.setAttribute("aria-checked", String(first() === 1));
    if (fields) ui.days.value = kept.days; // The line that is being written is only called odd once the owner is done with it.
    const odd = own.odd.find(line => document.activeElement !== ui.days || line !== kept.days.split("\n").at(-1).trim()); ui.odd.hidden = !odd; ui.odd.textContent = odd ? words(`I found no day in “${odd.length > 40 ? `${odd.slice(0, 39)}…` : odd}”. Write it like this: ${example()}`) : ""; ui.sheet.dataset.photo = String(photos.has(shown().month) && kept.look !== "squares"); later();
  }
  const example = () => `${new Intl.DateTimeFormat(host.locale, { month: "long", day: "numeric", timeZone: "UTC" }).format(Date.UTC(2027, 2, 3))} ${words("Mom's birthday")}`;
  /** The months to begin with: this year, the next and the one after, and whatever was asked for. */
  function fillMonths() { const from = { year: Math.min(now().getFullYear(), start.year), month: 0 }, many = Math.max(36, (start.year - from.year + 1) * 12); ui.from.replaceChildren(...Array.from({ length: Math.min(many, 1200) }, (_, nr) => { const month = monthAt(from, nr), option = document.createElement("option"); option.value = `${month.year}-${month.month}`; option.textContent = nameOf(month); return option; })); }
  function learn() { const last = monthAt(start, 12); try { known = knownDays(host.known(new Date(start.year, start.month, 1), new Date(last.year, last.month, 1)), words); } catch { known = []; } }
  function go(to) { const was = at; at = Math.max(0, Math.min(pages() - 1, to)); const before = at === was ? null : copy(); render(); if (before) { view.cancelAnimationFrame(frame); paint(); turn(before, at > was); } }
  /** WALL-3D-1: a page turns over the binding. What lies over the sheet meanwhile is a picture of it and goes again. */
  const moves = () => document.documentElement.dataset.motion === "running" && !view.matchMedia("(prefers-reduced-motion:reduce)").matches;
  function copy() { ui.stage.querySelectorAll(".wc-leaf").forEach(one => one.remove()); if (!moves() || !ui.sheet.width) return null; const leaf = document.createElement("canvas"); leaf.className = "wc-leaf"; leaf.setAttribute("aria-hidden", "true"); leaf.width = ui.sheet.width; leaf.height = ui.sheet.height; leaf.getContext("2d").drawImage(ui.sheet, 0, 0); return leaf; }
  function turn(before, ahead) {
    const after = ahead ? null : copy(), leaf = after ?? before, leaves = after ? [before, after] : [before], up = "perspective(1400px) rotateX(96deg)", flat = "perspective(1400px) rotateX(0deg)"; for (const one of leaves) { one.style.width = ui.sheet.style.width; one.style.height = ui.sheet.style.height; ui.stage.append(one); }
    const end = () => leaves.forEach(one => one.remove()); leaf.animate(ahead ? [{ transform: flat }, { transform: up }] : [{ transform: up }, { transform: flat }], { duration: 460, easing: ahead ? "cubic-bezier(.5,0,.9,.6)" : "cubic-bezier(.1,.5,.4,1)", fill: "both" }).finished.then(end, end);
  }

  for (const [id, name] of Object.entries(LOOKS)) { const button = document.createElement("button"); button.type = "button"; button.dataset.look = id; button.textContent = name; button.addEventListener("click", () => { kept.look = id; store(); render(); }); ui.looks.append(button); }
  ui.back.addEventListener("click", () => { go(at - 1); if (ui.back.disabled) ui.on.focus(); }); ui.on.addEventListener("click", () => { go(at + 1); if (ui.on.disabled) ui.back.focus(); });
  ui.from.addEventListener("change", () => { const [year, month] = ui.from.value.split("-").map(Number); start = { year, month }; at = 0; learn(); render(); });
  // One month is the one that is looked at.
  ui.whole.addEventListener("click", () => { if (count === 12) return; count = 12; at = 0; render(); }); ui.one.addEventListener("click", () => { if (count === 1) return; start = shown(); count = 1; at = 0; learn(); render(); });
  for (const name of ["holidays", "known"]) ui[name].addEventListener("click", () => { kept[name] = !kept[name]; store(); render(); });
  ui.monday.addEventListener("click", () => { kept.first = first() ? 0 : 1; store(); render(); });
  function written() { kept.days = ui.days.value; own = readOwn(kept.days, host.locale); clearTimeout(writing); writing = setTimeout(store, 300); }
  ui.days.addEventListener("input", () => { written(); render({ fields: false }); }); ui.days.addEventListener("blur", () => { store(); render({ fields: false }); });

  async function add(files) {
    const list = [...files].slice(0, 12); if (!list.length) return; let month = shown().month, came = 0, bad = 0, why = ""; root.dataset.busy = "true"; say("Opening your photos…");
    for (const file of list) {
      try { let image = await openPicture(file, view); const long = Math.max(image.width, image.height); if (long > side) { const small = await view.createImageBitmap(image, { resizeWidth: Math.max(1, Math.round(image.width * side / long)), resizeHeight: Math.max(1, Math.round(image.height * side / long)), resizeQuality: "high" }); image.close(); image = small; }
        photos.get(month)?.image.close?.(); photos.set(month, { image, width: image.width, height: image.height, turn: 0, zoom: 1, x: .5, y: .42 }); month = (month + 1) % 12; came++; } catch (error) { bad++; why = pictureWords(error); }
    }
    delete root.dataset.busy; render(); say(bad ? bad === 1 ? why : `${bad} photos could not be opened. Try a JPG or a PNG.` : came > 1 ? "Your photos are on the pages, one for each month." : "Your photo is on this month.", bad ? "error" : "");
  }
  ui.add.addEventListener("click", () => ui.files.click()); ui.files.addEventListener("change", () => { const files = [...ui.files.files ?? []]; ui.files.value = ""; void add(files); });
  ui.off.addEventListener("click", () => { const { month } = shown(); photos.get(month)?.image.close?.(); photos.delete(month); render(); ui.add.focus({ preventScroll: true }); });

  /* On the sheet: a photo is dragged, and a press on a day writes its date. */
  const spot = event => { const box = ui.sheet.getBoundingClientRect(), by = WIDE / box.width; return [(event.clientX - box.left) * by, (event.clientY - box.top) * by]; }, within = (box, [x, y]) => !!box && x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h, mine = () => kept.look === "squares" ? null : photos.get(shown().month);
  ui.sheet.addEventListener("pointerdown", event => { if (event.button || !plan) return; const here = spot(event); drag = { here, photo: mine() && within(plan.picture, here) ? mine() : null, moved: false }; if (drag.photo) ui.sheet.setPointerCapture?.(event.pointerId); });
  ui.sheet.addEventListener("pointermove", event => { if (!drag?.photo) return; const here = spot(event); if (!drag.moved && Math.hypot(here[0] - drag.here[0], here[1] - drag.here[1]) < 8) return; drag.moved = true; pan(drag.photo, here[0] - drag.here[0], here[1] - drag.here[1], plan.picture.w, plan.picture.h); drag.here = here; later(); });
  ui.sheet.addEventListener("pointerup", event => { const was = drag; drag = null; if (!was || was.moved || was.photo) return; const cell = plan?.cells.find(box => box.day && within(box, spot(event))); if (cell) writeAt(cell.day); }); ui.sheet.addEventListener("pointercancel", () => { drag = null; });
  ui.sheet.addEventListener("touchmove", event => { if (drag?.photo && event.cancelable) event.preventDefault(); }, { passive: false });
  function writeAt(day) { const { year, month } = shown(), date = new Intl.DateTimeFormat(host.locale, { month: "long", day: "numeric", timeZone: "UTC" }).format(Date.UTC(year, month, day)), before = ui.days.value.replace(/\s+$/, ""); ui.days.value = `${before ? `${before}\n` : ""}${date} `; written(); ui.days.focus(); ui.days.setSelectionRange(ui.days.value.length, ui.days.value.length); ui.days.scrollTop = ui.days.scrollHeight; }
  ui.sheet.addEventListener("keydown", event => {
    const way = { ArrowRight: [1, 0], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowUp: [0, -1] }[event.key]; if (!way || event.ctrlKey || event.metaKey || event.altKey) return; event.preventDefault();
    if (event.shiftKey) { if (mine() && plan?.picture) { pan(mine(), way[0] * 20, way[1] * 20, plan.picture.w, plan.picture.h); later(); } } else go(at + (way[0] || way[1]));
  });

  /** One sheet as the bytes of a picture, large enough for paper. */
  async function bytesOf(nr) {
    const canvas = document.createElement("canvas"), [W, H] = sizeOf(kept.look, host.paper), { month } = monthAt(start, nr); if (kept.look !== "squares" && !photos.has(month)) await fetchArt(month); canvas.width = sharp; canvas.height = Math.round(sharp * H / W); sheet(canvas.getContext("2d"), sharp, nr);
    const blob = await new Promise(done => canvas.toBlob(done, "image/jpeg", .92)); canvas.width = canvas.height = 0; if (!blob) throw Error("no picture"); return new Uint8Array(await blob.arrayBuffer());
  }
  const fileOf = name => `${words("Calendar")} ${name}`.replace(/[<>:"/\\|?*]/g, " ");
  async function save(make, done) { if (busy) return; busy = true; ui.save.disabled = ui.image.disabled = true; try { await letters; const [name, bytes] = await make(); say(await host.save(name, bytes) ? done : ""); } catch { say("That could not be saved.", "error"); } finally { busy = false; ui.save.disabled = ui.image.disabled = false; later(); } }
  ui.save.addEventListener("click", () => save(async () => {
    const { PDFDocument } = await pdfLibrary(), made = await PDFDocument.create(), [w, h] = PAPERS[host.paper], size = kept.look === "squares" ? [h, w] : [w, h], all = pages(), name = titleOf();
    for (let nr = 0; nr < all; nr++) { if (all > 1) say(`Page ${nr + 1} of ${all}`); await new Promise(next => setTimeout(next)); made.addPage(size).drawImage(await made.embedJpg(await bytesOf(nr)), { x: 0, y: 0, width: size[0], height: size[1] }); }
    made.setTitle(fileOf(name)); made.setProducer("Athena"); made.setCreator("Athena"); return [`${fileOf(name)}.pdf`, await made.save()];
  }, "Saved. Open it and print it at full size."));
  ui.image.addEventListener("click", () => save(async () => [`${fileOf(kept.look === "year" ? titleOf() : nameOf(shown()))}.jpg`, await bytesOf(at)], "Saved as a picture. You can send it or print it now."));

  const pictures = files => [...files ?? []].filter(file => /^image\/(?!svg)/.test(file.type));
  root.addEventListener("dragover", event => { if ([...event.dataTransfer?.types ?? []].includes("Files")) { event.preventDefault(); event.stopPropagation(); event.dataTransfer.dropEffect = "copy"; } });
  root.addEventListener("drop", event => { if (![...event.dataTransfer?.types ?? []].includes("Files")) return; event.preventDefault(); event.stopPropagation(); const files = pictures(event.dataTransfer.files); if (files.length) void add(files); else say("That is not a picture.", "error"); });
  ui.close.addEventListener("click", () => root.close()); root.addEventListener("close", () => { clearTimeout(writing); store(); say(""); drag = null; arts.clear(); });
  new view.ResizeObserver(() => { if (root.open) later(); }).observe(ui.stage);
  let letters = null; ui.days.placeholder = example();

  return {
    get isOpen() { return root.open; },
    /** MAKE-REAL-1: what the page shows, and what was said about it. @returns what she says */
    get stands() { return { start: { ...start }, count, look: kept.look, first: first(), photos: [...photos.keys()], known: known.length, days: kept.days }; },
    /** Something was written into the owner's calendar while this page lies open. */
    refresh() { if (!root.open) return; learn(); render(); },
    /* asked in English only */
    does(wish) {
      if (!root.open) this.open(); const turnTo = date => { const at = (date.month - start.month + 12) % 12; if (pages() > 1 && monthAt(start, at).month === date.month) go(at); };
      if (wish.start) { start = wish.start; count = 12; at = 0; learn(); render(); const last = monthAt(start, 11); return start.month ? `It runs from ${nameOf(start)} to ${nameOf(last)} now.` : `It is for ${start.year} now.`; }
      if (wish.first !== undefined) { kept.first = wish.first; store(); render(); return `The weeks start on ${wish.first ? "Monday" : "Sunday"} now.`; }
      if (wish.look) { kept.look = wish.look; if (wish.look === "year" || wish.whole) { count = 12; at = 0; } store(); learn(); render(); return wish.look === "year" ? "The whole year is on one page now." : wish.look === "squares" ? "Only the days now, as large as the page allows." : wish.whole ? "One page for each month now, with a picture above." : "With a picture above the days again."; }
      if (wish.pick) { ui.files.click(); return "Choose your photos, up to 12 at once: each goes to the next month. If nothing opens, press “Add photos”."; }
      if (wish.known) { kept.known = true; store(); learn(); render(); return known.length ? `They are on it: ${known.length === 1 ? "one day" : `${known.length} days`} I know from your calendar, your family tree and what you told me.` : "I know no birthdays yet. Tell me one, like “Mom's birthday is March 3”, and I write it on the calendar."; }
      if (wish.holidays !== undefined) { if (!hasHolidays) return "I only know the holidays of the United States. Write yours under “Your days”."; kept.holidays = wish.holidays; store(); render(); return wish.holidays ? "The holidays are on it now." : "The holidays are off it now."; }
      if (wish.clear) { kept.days = ""; own = readOwn("", host.locale); store(); render(); return "Your days are off it. The page is empty again."; }
      if (wish.write && wish.wipe) kept.days = kept.days.split("\n").filter(line => line !== wish.wipe).join("\n");
      if (wish.write) { kept.days = `${kept.days.replace(/\s+$/, "")}${kept.days.trim() ? "\n" : ""}${wish.write}`; own = readOwn(kept.days, host.locale); store(); turnTo(wish.found); render(); return `It is on this calendar now: ${wish.write}.`; }
      if (wish.wipe) { kept.days = kept.days.split("\n").filter(line => line !== wish.wipe).join("\n"); own = readOwn(kept.days, host.locale); store(); render(); return `It is off this calendar: ${wish.wipe.trim()}.`; }
      return "";
    },
    /* for every language */
    forget() { clearTimeout(writing); kept = forget(host.storage); own = readOwn("", host.locale); render(); },
    /** @param wish what parseWallcalRequest found, and the photo of the chat as `file` */
    open(wish = {}) {
      if (wish.start) { start = wish.start; count = wish.count; at = 0; if (wish.look) kept.look = wish.look; else if (kept.look === "year" && count === 1 || kept.look === "squares" && wish.photos) kept.look = "picture"; }
      learn(); if (!root.open) root.showModal(); root.scrollTop = 0; say(""); render();
      // Painted at once, and again when the letters are there.
      letters ??= Promise.race([Promise.all(FONTS.map(font => document.fonts.load(font))), new Promise(done => setTimeout(done, 2500))]).then(later, later); if (wish.file) void add([wish.file]);
    },
  };
}
