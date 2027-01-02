/**
 * PHOTO-FIX-1: the place on the Photos page where a photo is changed. The
 * photo itself is never written to; what is saved is a new picture.
 * PHOTO-MANY-1: with several photos chosen, the same change can be saved for
 * all of them, one after another, into one folder.
 * PHOTO-COLOR-1: Improve looks at the photo and moves the sliders for its light
 * and colors; what was asked for last can be made more or less.
 * PHOTO-WORDS-1: words or the day it was taken, drawn in the frame as they
 * will be saved, and dragged to their place.
 */
import { LOCALE } from "./language.mjs";
import { TONES, WHOLE, betterLook, betterOf, betterWords, filterOf, fixedName, freshLook, halfBetter, mirroredLook, paint, paintWords, pictureOf, pulled, sameBetter, sameLook, samplesOf, trimmedBox, shapeRatio, shapedBox, shownWords, sides, sizeOf, turnedLook, unusedName, weight, wordsAfter, wordsFont } from "./photo-fix.mjs";

/** The longest side it is shown at while it is changed. */
const SHOWN = 1600, HOLD = 30;

/**
 * @param save puts the picture into a file; its answer is empty when the owner changed their mind
 * @param changed(file, {turn, look}) the photo was changed; without a file it is saved (KEEP-WORK-1)
 * @param saveMany {folder(), add(name, bytes)} for all chosen photos at once, or null
 */
export function mountFix({ dialog, canvas, stage, save, saveMany = null, phone = false, changed = () => {} }) {
  const $ = id => document.getElementById(id), layer = $("photo-crop"), frame = $("photo-crop-box"), line = $("photo-fix-line"), shapes = $("photo-shapes"), sizes = $("photo-fix-size"), kinds = $("photo-fix-type"), lean = $("photo-lean"), gray = $("photo-gray"), old = $("photo-old"), improve = $("photo-better"), tones = Object.keys(TONES).map(key => [key, $(`photo-${key}`)]), all = $("photo-fix-all"), one = $("photo-fix-save");
  const kept = new WeakMap(), past = new WeakMap(), most = phone ? 24e6 : 40e6, START = "Drag the corners to keep only a part.";
  const wordsOn = $("photo-words"), field = $("photo-words-text"), dated = $("photo-words-date"), how = $("photo-words-how"), large = $("photo-words-size"), inks = $("photo-words-ink");
  /** The day a photo was taken, in words, or nothing. What reads the file is loaded the first time it is needed. */
  const takenWords = async (file, kind) => { const { dateWords, takenOn } = await import("./photo-date.mjs"), taken = await takenOn(file); return taken && { stamp: dateWords(taken.date, LOCALE, kind === "time" && taken.time), from: taken.from }; };
  let on = null, pull = null, due = 0, laid = null, last = null;
  const own = sizes.querySelector("[data-own]"), extra = shapes.querySelector("[data-own]");
  const note = () => { const now = { turn: on.turn, look: on.look }; kept.set(on.file, now); changed(on.file, now); };
  const real = () => sides(on.photo.width, on.photo.height, on.look.turn);

  function place() {
    if (!on) return;
    Object.assign(layer.style, { left: `${canvas.offsetLeft}px`, top: `${canvas.offsetTop}px`, width: `${canvas.offsetWidth}px`, height: `${canvas.offsetHeight}px` });
    const { x, y, w, h } = on.look.box; Object.assign(frame.style, { left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` });
    frame.toggleAttribute("data-round", on.look.shape === "round"); drawWords();
  }
  /** The words as they will be saved, on a picture as large as the frame is here. */
  function drawWords() {
    const { words, shape } = on.look, there = !!shownWords(words); wordsOn.hidden = !there; laid = null; if (!there) return;
    const by = Math.min(3, globalThis.devicePixelRatio || 1), width = Math.max(1, Math.round(frame.clientWidth * by)), height = Math.max(1, Math.round(frame.clientHeight * by));
    wordsOn.width = width; wordsOn.height = height; const at = paintWords(wordsOn, words, shape === "round");
    if (at) laid = { x: at.x / width, y: at.y / height, w: at.w / width, h: at.h / height };
  }
  // The letters come with the app, and the first words may be there before them.
  void document.fonts?.load(wordsFont(20)).then(() => { if (on) drawWords(); }).catch(() => {});
  const chosen = () => { const [way, number] = sizes.value.split(":"); return way === "under" ? { under: Number(number) } : way ? { size: { [way]: Number(number) } } : {}; };
  /** What is pressed, what the sliders say, and how large the picture will be. */
  function tell() {
    const { look, photo } = on, want = chosen();
    for (const button of shapes.children) button.setAttribute("aria-pressed", String(button.dataset.shape === look.shape));
    lean.value = look.lean; for (const [key, slider] of tones) { slider.value = look[key]; slider.setAttribute("aria-valuetext", `${look[key]}%`); } // Filled from the middle, where nothing is changed.
    for (const slider of [lean, ...tones.map(([, each]) => each)]) { const at = (slider.value - slider.min) / (slider.max - slider.min) * 100; slider.style.setProperty("--from", `${Math.min(50, at)}%`); slider.style.setProperty("--to", `${Math.max(50, at)}%`); }
    lean.setAttribute("aria-valuetext", `${look.lean}°`); $("photo-color").disabled = $("photo-warm").disabled = look.gray; // Gray has no colors to make stronger or warmer.
    gray.setAttribute("aria-pressed", String(look.gray)); old.setAttribute("aria-pressed", String(look.old)); improve.setAttribute("aria-pressed", String(!!look.better));
    const { words } = look; if (field.value !== (words?.text ?? "")) field.value = words?.text ?? ""; dated.setAttribute("aria-pressed", String(!!words?.stamp)); how.hidden = !shownWords(words);
    if (words) { large.value = words.size * 100; large.style.setProperty("--from", "0%"); large.style.setProperty("--to", `${(large.value - large.min) / (large.max - large.min) * 100}%`); for (const button of inks.children) button.setAttribute("aria-pressed", String(button.dataset.ink === words.ink)); }
    // Only a JPEG can be made to fit a number of bytes.
    if (want.under) kinds.value = "jpg"; kinds.disabled = !!want.under;
    $("photo-fix-pixels").textContent = sizeOf(photo.width, photo.height, look, want.size, most).join(" × ") + " px";
    // Phones do without filters in windows (light.css). This one is the photo itself, so it stays.
    canvas.style.setProperty("filter", filterOf(look), "important"); place();
  }
  function draw() {
    due = 0; if (!on) return;
    const [W, H] = sides(on.small.width, on.small.height, on.look.turn);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    paint(canvas, on.small, on.look, WHOLE); tastes(); tell();
  }
  /** TASTE-1: each look is shown on the photo itself, small, before anybody presses it. */
  function tastes() {
    const { turn, mirror } = on.look, key = `${turn} ${mirror}`; if (on.tasted === key) return; on.tasted = key; const fresh = { ...freshLook(turn), mirror }, [W, H] = sides(on.small.width, on.small.height, turn), by = 240 / Math.min(W, H);
    for (const [button, look] of [[improve, betterLook(fresh, on.best ??= numbers())], [gray, { ...fresh, gray: true }], [old, { ...fresh, old: true }]]) { const taste = button.querySelector("canvas"); taste.width = Math.round(W * by); taste.height = Math.round(H * by); paint(taste, on.small, fresh, WHOLE); taste.style.setProperty("filter", filterOf(look, `${button.id}-taste`), "important"); }
  }
  const soon = () => { due ||= requestAnimationFrame(draw); };
  /** PAPER-TALK-1: the looks before this one, so "undo that" has something to go back to. */
  const mark = () => { const list = past.get(on.file) ?? [], now = JSON.stringify(on.look); if (list.at(-1) !== now) past.set(on.file, [...list.slice(-29), now]); };
  function change(look, words = START) { if (!on || on.busy) return; if (JSON.stringify(look) !== JSON.stringify(on.look)) mark(); on.look = look; note(); line.textContent = words; draw(); }
  const shaped = (look, shape) => ({ ...look, shape, box: shapedBox(look.box, shape, ...sides(on.photo.width, on.photo.height, look.turn)) });

  /** A wish about the words on it. The day it was taken is read from the file, and what it says then stands in the line. */
  function setWords(wish) {
    const mine = on, words = wordsAfter(mine.look.words, wish.today ? { ...wish, date: "" } : wish); change({ ...mine.look, words }, line.textContent);
    if (!wish.date && !wish.today) return;
    mine.reading = (async () => {
      const { dateWords } = await import("./photo-date.mjs"), taken = wish.date ? await takenWords(mine.file, wish.date).catch(() => null) : null; if (on !== mine || mine.look.words?.date !== (wish.date ?? "")) return;
      const look = { ...mine.look }, rest = mine.many && mine.batch?.files.length > 1;
      if (taken) look.words = { ...look.words, stamp: taken.stamp };
      // A made-up day would stand on the picture as if the photo had said it. Today's is said to be that, and never goes on the others.
      else look.words = { ...look.words, ...(rest && wish.date ? { stamp: "" } : { date: "", stamp: "", text: [shownWords(look.words), dateWords(new Date(), LOCALE)].filter(Boolean).join(" · ") }) };
      mine.look = look; note(); draw();
      line.textContent = taken ? taken.from === "name" ? `Its name says ${taken.stamp}. Drag the date to where you want it.` : `Taken ${taken.stamp}. Drag the date to where you want it.`
        : wish.today ? "Drag the date to where you want it." : rest ? "This photo does not say when it was taken. Each of the others gets its own date, if it has one." : "This photo does not say when it was taken, so this is today's date. Change it if it was another day.";
    })();
  }
  function ownShape(shape) { extra.hidden = !shape; extra.dataset.shape = shape || "own"; extra.textContent = shape ? shape.replace(":", " : ") : ""; }
  /** Only a PNG can have clear corners. What it was before comes back with another shape. */
  function circleKind(round) { if (round && !on.kind) { on.kind = kinds.value; kinds.value = "png"; } else if (!round && on.kind) { kinds.value = on.kind; on.kind = ""; } if (round && sizes.value.startsWith("under")) sizes.value = ""; }
  /** A size that was asked for in words stands in the list beside the usual ones. */
  function askedSize({ size, under }) {
    const [way, number] = under ? ["under", under] : Object.entries(size ?? {})[0] ?? []; if (!way) return;
    const value = `${way}:${number}`, there = [...sizes.options].find(each => each !== own && each.value === value);
    if (!there) { own.hidden = own.disabled = false; own.value = value; own.textContent = way === "under" ? number < 1e6 ? `Under ${number / 1e3} KB` : `Under ${number / 1e6} MB` : way === "wide" ? `${number} px wide` : way === "high" ? `${number} px high` : `Up to ${number} px`; }
    sizes.value = value;
  }
  /** Save all, with how many; while it works the same button stops it. */
  function tellAll(words) {
    const many = on.batch?.files.length ?? 0; all.hidden = !saveMany || many < 2; all.textContent = words ?? `Save all ${many}`;
    all.classList.toggle("photos-gold", !!on.many || !!on.all); one.classList.toggle("photos-gold", !all.classList.contains("photos-gold") || all.hidden);
  }
  function start({ file, photo, turn = 0, wish = {}, batch = null }) {
    end();
    const before = kept.get(file), by = Math.min(1, SHOWN / Math.max(photo.width, photo.height)), small = document.createElement("canvas");
    small.width = Math.max(1, Math.round(photo.width * by)); small.height = Math.max(1, Math.round(photo.height * by));
    const pen = small.getContext("2d"); pen.imageSmoothingQuality = "high"; pen.drawImage(photo, 0, 0, small.width, small.height);
    // Changes made a moment ago are still there, unless the photo was turned since.
    let look = before && before.turn === turn ? before.look : freshLook(turn);
    on = { file, photo, turn, small, look, batch, many: !!wish.many, all: null, allowed: false, busy: false }; tellAll();
    own.hidden = own.disabled = true; sizes.value = ""; kinds.value = wish.type ?? (file.type === "image/png" ? "png" : "jpg");
    for (let left = wish.turn ?? 0; left > 0; left--) look = turnedLook(look);
    if (wish.mirror) look = mirroredLook(look); look = toned(look, wish); if (asked(wish)) last = { file, wish };
    on.still = JSON.stringify(look) === JSON.stringify(on.look);
    const shape = wish.shape ?? look.shape; ownShape([...shapes.children].some(each => each !== extra && each.dataset.shape === shape) ? "" : shape); if (wish.trim) look = { ...look, shape: "free", box: trimmedBox(look.box, wish.trim, wish.half) }; if (wish.shape) look = shaped(look, wish.shape);
    if (look.shape === "round" && !wish.type) circleKind(true);
    askedSize(wish);
    dialog.dataset.fix = "true"; layer.hidden = $("photo-fix").hidden = false; $("photo-foot").hidden = true; $("photo-fix").scrollTop = 0;
    change(look, startWords(wish, look)); watch.observe(canvas); watch.observe(stage); if (wish.words) setWords(wish.words);
    if (wish.words && !shownWords(on.look.words) && !wish.words.date && !wish.words.today) { field.scrollIntoView({ block: "nearest" }); field.focus({ preventScroll: true }); return; }
    if (wish.tune) { const there = wish.tune === "look" ? improve : $(`photo-${wish.tune}`); there.scrollIntoView({ block: "nearest" }); there.focus({ preventScroll: true }); return; }
    (wish.lean ? lean : wish.crop || !asked(wish) ? frame : wish.many && !all.hidden ? all : one).focus({ preventScroll: true });
  }
  const numbers = () => betterOf(samplesOf(on.small));
  /** The look after a wish about light and colors. */
  function toned(look, wish) {
    if (wish.plain) look = betterLook({ ...look, gray: false, old: false }, null);
    if (wish.better) look = betterLook(look, numbers());
    for (const [key, most] of Object.entries(TONES)) if (wish[key]) look = { ...look, [key]: Math.max(-most, Math.min(most, look[key] + wish[key])), ...(key === "color" && wish[key] > 0 && { gray: false }) };
    if ("gray" in wish) look = { ...look, gray: !!wish.gray, old: false }; if (wish.old) look = { ...look, old: true, gray: false }; return look;
  }
  /** "A bit less", "more": about what was asked for last. Empty when that had nothing to do with light and colors. */
  function again(by) {
    if (!on || last?.file !== on.file) return ""; const { wish } = last, keys = Object.keys(TONES).filter(key => wish[key]), was = JSON.stringify(on.look);
    if (!wish.better && !keys.length) return "";
    const look = wish.better ? by > 0 ? toned(on.look, { contrast: 8, color: 12 }) : on.look.better ? halfBetter(on.look) : on.look : toned(on.look, Object.fromEntries(keys.map(key => [key, Math.round(wish[key] * by)])));
    change(look); return JSON.stringify(look) === was ? "That is as far as it goes." : by > 0 ? "A bit more now." : "A bit less now.";
  }
  /** Is something already done to the photo, or is it only opened? */
  const asked = wish => Object.keys(wish).some(key => key !== "many");
  function startWords(wish, look) {
    if (wish.words) return wish.words.date || wish.words.today ? "Looking for the date…" : wish.words.text ? "Drag the words to where you want them." : "Write your words here. Then drag them to their place on the photo.";
    if (wish.shape === "round") return "Move the circle to where you want it. As a PNG its corners stay clear.";
    if (wish.passport) return `Passport shape, ${wish.passport}. Put the face in the middle, and check what your office asks for.`;
    if (wish.clean) return "What you save here has no place, date or camera in it.";
    if (wish.lean) return "Move Straighten until it stands straight.";
    if (wish.better) return wish.many && !all.hidden ? "Done with this one. Save all looks at each of the others and improves it too." : betterWords(look.better);
    if (wish.tune) return wish.tune === "look" ? "Try Improve, Black and white or Old photo." : "Move the slider until it looks right.";
    const { size } = wish, [way, number] = Object.entries(size ?? {})[0] ?? [];
    if (way) { const [w, h] = sizeOf(on.photo.width, on.photo.height, look, {}, most); if (number > (way === "wide" ? w : way === "high" ? h : Math.max(w, h))) return "The photo is smaller than that, so it keeps its size."; }
    if (wish.many && !all.hidden && !wish.crop) return asked(wish) ? "Done with this one. Save all does the same to the rest." : START;
    return !wish.crop && asked(wish) ? "Done. Change more, or save the picture." : START;
  }
  function end() {
    if (!on) return;
    cancelAnimationFrame(due); due = 0; pull = null; watch.disconnect(); on.small.width = on.small.height = 0; on = null;
    canvas.style.filter = ""; delete dialog.dataset.fix; layer.hidden = $("photo-fix").hidden = true; $("photo-foot").hidden = false;
  }
  const watch = new ResizeObserver(place);

  // A side or a corner is held when the pointer is near it; the middle moves the whole box.
  function holdAt(event) {
    const box = frame.getBoundingClientRect(), side = (at, from, to) => { const near = Math.min(HOLD, (to - from) / 3); return at < from - HOLD || at > to + HOLD ? null : at < from + near ? -1 : at > to - near ? 1 : 0; };
    const x = side(event.clientX, box.left, box.right), y = side(event.clientY, box.top, box.bottom); return x === null || y === null ? null : { x, y };
  }
  /** Over the words, except at the very corner of the frame, which can still be pulled. */
  function onWords({ clientX, clientY }) {
    if (!laid) return false; const box = frame.getBoundingClientRect(), x = clientX - box.left, y = clientY - box.top, near = Math.min(x, box.width - x) < 10 && Math.min(y, box.height - y) < 10;
    return !near && Math.abs(x - laid.x * box.width) < laid.w * box.width / 2 + 8 && Math.abs(y - laid.y * box.height) < laid.h * box.height / 2 + 8;
  }
  const moveWords = (x, y) => { on.look = { ...on.look, words: { ...on.look.words, x: Math.min(1, Math.max(0, x)), y: Math.min(1, Math.max(0, y)) } }; note(); drawWords(); };
  wordsOn.addEventListener("keydown", event => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key]; if (!on || on.busy || !laid || !step || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault(); event.stopPropagation(); mark();
    if (event.shiftKey) { change({ ...on.look, words: wordsAfter(on.look.words, { size: on.look.words.size * (step[0] - step[1] > 0 ? 1.08 : 1 / 1.08) }) }, line.textContent); return; }
    moveWords(laid.x + step[0] * .02, laid.y + step[1] * .02);
  });
  layer.addEventListener("pointerdown", event => {
    const hold = !on || on.busy || event.button ? null : onWords(event) ? "words" : holdAt(event); if (!hold) return;
    event.preventDefault(); mark(); if (hold === "words") { layer.setPointerCapture(event.pointerId); pull = { id: event.pointerId, hold, x: event.clientX, y: event.clientY, at: laid }; layer.style.cursor = "grabbing"; wordsOn.focus({ preventScroll: true }); return; }
    layer.setPointerCapture(event.pointerId); pull = { id: event.pointerId, hold, x: event.clientX, y: event.clientY, box: on.look.box }; layer.dataset.pulled = "true"; frame.focus({ preventScroll: true });
  });
  layer.addEventListener("pointermove", event => {
    if (!on) return;
    if (pull?.hold === "words") { if (event.pointerId === pull.id) { const box = frame.getBoundingClientRect(); moveWords(pull.at.x + (event.clientX - pull.x) / box.width, pull.at.y + (event.clientY - pull.y) / box.height); } return; }
    if (!pull && onWords(event)) { layer.style.cursor = "grab"; return; }
    if (!pull) { const hold = holdAt(event); layer.style.cursor = !hold ? "default" : !hold.x && !hold.y ? "move" : !hold.y ? "ew-resize" : !hold.x ? "ns-resize" : hold.x === hold.y ? "nwse-resize" : "nesw-resize"; return; }
    if (event.pointerId !== pull.id) return;
    const [W, H] = real(); on.look = { ...on.look, box: pulled(pull.box, pull.hold, (event.clientX - pull.x) / layer.offsetWidth, (event.clientY - pull.y) / layer.offsetHeight, shapeRatio(on.look.shape, W, H), W, H) }; note(); tell();
  });
  for (const type of ["pointerup", "pointercancel"]) layer.addEventListener(type, event => { if (pull?.id === event.pointerId) { pull = null; delete layer.dataset.pulled; if (on && !on.look.words) line.textContent = START; } });
  frame.addEventListener("keydown", event => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key]; if (!on || !step || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault(); event.stopPropagation(); const [W, H] = real();
    change({ ...on.look, box: pulled(on.look.box, event.shiftKey ? { x: Math.abs(step[0]), y: Math.abs(step[1]) } : { x: 0, y: 0 }, step[0] * .02, step[1] * .02, shapeRatio(on.look.shape, W, H), W, H) });
  });

  shapes.addEventListener("click", event => { const shape = event.target.closest("button")?.dataset.shape; if (!shape || !on || on.busy) return; circleKind(shape === "round"); change(shape === "free" ? { ...on.look, shape } : shaped(on.look, shape), shape === "round" ? startWords({ shape }) : START); });
  $("photo-fix-turn").addEventListener("click", () => { if (on) change(turnedLook(on.look)); });
  $("photo-fix-mirror").addEventListener("click", () => { if (on) change(mirroredLook(on.look)); });
  gray.addEventListener("click", () => { if (on) change(toned(on.look, { gray: !on.look.gray })); });
  old.addEventListener("click", () => { if (on) change(on.look.old ? { ...on.look, old: false } : toned(on.look, { old: true })); });
  improve.addEventListener("click", () => { if (!on || on.busy) return; if (on.look.better) { change(betterLook(on.look, null)); return; } const look = toned(on.look, { better: true }); last = { file: on.file, wish: { better: true } }; change(look, betterWords(look.better)); });
  // One move of a slider is one step back.
  let sliding = false; for (const slider of [lean, ...tones.map(([, each]) => each)]) slider.addEventListener("change", () => { sliding = false; }); const slide = () => { if (!sliding) mark(); sliding = true; };
  lean.addEventListener("input", () => { if (on && !on.busy) { slide(); on.look = { ...on.look, lean: Number(lean.value) }; note(); soon(); } });
  for (const [key, slider] of tones) slider.addEventListener("input", () => { if (on && !on.busy) { slide(); on.look = { ...on.look, [key]: Number(slider.value) }; note(); tell(); } });
  // What is written in one go is one step back.
  let writing = false; field.addEventListener("focus", () => { writing = false; });
  field.addEventListener("input", () => { if (!on || on.busy) return; if (!writing) mark(); writing = true; on.look = { ...on.look, words: wordsAfter(on.look.words, { text: field.value, typed: true }) }; note(); tell(); });
  field.addEventListener("keydown", event => { if (event.key === "Enter" && !event.isComposing) { event.preventDefault(); field.blur(); } });
  dated.addEventListener("click", () => { if (!on || on.busy) return; if (on.look.words?.stamp) change({ ...on.look, words: wordsAfter(on.look.words, { off: "date" }) }); else setWords({ date: "day" }); });
  inks.addEventListener("click", event => { const ink = event.target.closest("button")?.dataset.ink; if (ink && on) change({ ...on.look, words: wordsAfter(on.look.words, { ink }) }, line.textContent); });
  large.addEventListener("change", () => { sliding = false; });
  large.addEventListener("input", () => { if (on && !on.busy) { slide(); on.look = { ...on.look, words: wordsAfter(on.look.words, { size: large.value / 100 }) }; note(); tell(); } });
  sizes.addEventListener("change", () => { if (on) { line.textContent = START; tell(); } });
  $("photo-fix-again").addEventListener("click", () => { if (on && !on.busy) { ownShape(""); circleKind(false); change(freshLook(on.turn)); } });
  /** All the chosen photos, changed like this one. One that can't be opened is left out and named. */
  async function saveAll() {
    const mine = on, { files, turn, open, asks } = mine.batch, count = files.length, here = () => on === mine;
    if (!mine.allowed && asks()) { mine.allowed = true; line.textContent = `Aegis asks first: may this page open all ${count} photos once?`; tellAll("Allow and save all"); return; }
    const run = mine.all = { stop: false }, used = new Set(), type = kinds.value, want = chosen(), first = { width: mine.photo.width, height: mine.photo.height }, { look } = mine;
    mine.busy = one.disabled = all.disabled = true; let where = null, saved = 0, before = 0, after = 0, broken = "", undated = 0; const missed = [];
    try {
      line.textContent = "Choose a folder for the new pictures."; where = await saveMany.folder(); if (!here()) return;
      if (!where) { line.textContent = START; return; }
      all.disabled = false; tellAll("Stop");
      for (const [at, file] of files.entries()) {
        if (!here() || run.stop) break;
        line.textContent = `Photo ${at + 1} of ${count}…`; let photo = null, made, undatedNow = false;
        try { photo = file === mine.file ? mine.photo : await open(file, mine.allowed); let own = sameLook(look, mine.turn, first, file === mine.file ? mine.turn : turn(file), photo); if (look.better && file !== mine.file) own = sameBetter(own, betterOf(samplesOf(photo)));
          // Each photo has its own day, and none is made up.
          if (own.words?.date) { const taken = await takenWords(file, own.words.date).catch(() => null); own.words = { ...own.words, stamp: taken?.stamp ?? "" }; undatedNow = !taken; }
          made = await pictureOf(photo, own, { ...want, type, most }); }
        catch { missed.push(file.name); continue; }
        finally { if (photo && photo !== mine.photo) photo.close(); }
        if (!here() || run.stop) break;
        try { await saveMany.add(unusedName(fixedName(file.name, type), used), made.bytes); } catch { broken = "The rest could not be saved there."; break; }
        saved++; undated += undatedNow; before += file.size; after += made.bytes.length;
      }
      if (here()) line.textContent = allWords({ saved, count, where, before, after, missed, broken, stopped: run.stop, undated });
    } catch (error) { if (here()) line.textContent = typeof error === "string" ? error : "That could not be saved."; }
    finally { mine.busy = one.disabled = all.disabled = false; mine.all = null; mine.allowed = false; if (here()) { mine.many = true; tellAll(); } }
  }
  all.addEventListener("click", () => { if (!on) return; if (on.all) { on.all.stop = true; all.disabled = true; } else if (!on.busy) void saveAll(); });
  one.addEventListener("click", async () => {
    const mine = on, button = one; if (!mine || mine.busy) return;
    mine.busy = button.disabled = true; line.textContent = "Making the picture…";
    try {
      const type = kinds.value, { bytes, width, height } = await pictureOf(mine.photo, mine.look, { ...chosen(), type, most });
      const done = on === mine && await save(fixedName(mine.file.name, type), bytes);
      if (done) changed(null);
      if (on === mine) line.textContent = done ? `Saved: ${width} × ${height} px, ${weight(bytes.length)}. Your own photo is unchanged.` : START;
    } catch { if (on === mine) line.textContent = "That could not be saved."; }
    finally { mine.busy = button.disabled = false; }
  });
  /** One step back. False when nothing was changed. */
  function undo() {
    if (!on || on.busy) return false; const list = [...past.get(on.file) ?? []], now = JSON.stringify(on.look); let look = list.pop(); while (look === now) look = list.pop(); if (!look) return false;
    past.set(on.file, list); on.look = JSON.parse(look); note(); const { shape } = on.look; circleKind(shape === "round"); ownShape([...shapes.children].some(each => each !== extra && each.dataset.shape === shape) ? "" : shape); line.textContent = START; draw(); return true;
  }
  return { start, end, undo, again,
    /** What was done to this photo before the app was closed. */
    put: (file, was) => void kept.set(file, was),
    /** What the line says, and whether the last wish changed nothing because a slider was at its end. */
    get line() { return line.textContent; }, get still() { return !!on?.still; },
    /** Whether "a bit less" can be about the light and colors of this photo. */
    toned: file => last?.file === file && (!!last.wish.better || Object.keys(TONES).some(key => last.wish[key])),
    /** What the line says once the day of the photo has been looked for. */
    async told() { await on?.reading; return on ? line.textContent : ""; },
    grayOn: file => !!(on?.file === file ? on : kept.get(file))?.look.gray,
    /** Whether there are words on this photo, also after the page was left. */
    wordsOn: file => !!shownWords((on?.file === file ? on : kept.get(file))?.look.words),
    get on() { return !!on; }, get small() { return !!on && Object.keys(chosen()).length > 0; } };
}

/** What became of a batch, with every photo that was left out, and every one that has no date. */
export function allWords({ undated = 0, ...done }) {
  const words = batchWords(done); return !undated ? words : `${words} ${undated === 1 ? "One photo does not say when it was taken, so it has no date on it." : `${undated} photos do not say when they were taken, so they have no date on them.`}`;
}
function batchWords({ saved, count, where, before = 0, after = 0, missed = [], broken = "", stopped = false }) {
  if (!saved && missed.length === count) return "None of these photos could be opened.";
  if (broken || stopped) return `${saved} of ${count} photos saved in ${where}. ${broken || "You stopped the rest."}`;
  if (missed.length) return `${saved} of ${count} photos saved in ${where}. Not opened: ${missed.slice(0, 3).join(", ")}${missed.length > 3 ? "…" : ""}`;
  return after < before * .95 ? `All ${count} photos saved in ${where}: ${weight(after)} instead of ${weight(before)}. Your own photos are unchanged.` : `All ${count} photos saved in ${where}. Your own photos are unchanged.`;
}
