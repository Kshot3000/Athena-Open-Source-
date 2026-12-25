/**
 * PHOTO-FIX-1: the place on the Photos page where a photo is changed. The
 * photo itself is never written to; what is saved is a new picture.
 */
import { WHOLE, filterOf, fixedName, freshLook, mirroredLook, paint, pictureOf, pulled, shapeRatio, shapedBox, sides, sizeOf, turnedLook, weight } from "./photo-fix.mjs";

/** The longest side it is shown at while it is changed. */
const SHOWN = 1600, HOLD = 30;

/** @param save puts the picture into a file; its answer is empty when the owner changed their mind */
export function mountFix({ dialog, canvas, stage, save, phone = false }) {
  const $ = id => document.getElementById(id), layer = $("photo-crop"), frame = $("photo-crop-box"), line = $("photo-fix-line"), shapes = $("photo-shapes"), sizes = $("photo-fix-size"), kinds = $("photo-fix-type"), lean = $("photo-lean"), light = $("photo-light"), gray = $("photo-gray");
  const kept = new WeakMap(), most = phone ? 24e6 : 40e6, START = "Drag the corners to keep only a part.";
  let on = null, pull = null, due = 0;
  const own = sizes.querySelector("[data-own]"), extra = shapes.querySelector("[data-own]");
  const note = () => kept.set(on.file, { turn: on.turn, look: on.look });
  const real = () => sides(on.photo.width, on.photo.height, on.look.turn);

  function place() {
    if (!on) return;
    Object.assign(layer.style, { left: `${canvas.offsetLeft}px`, top: `${canvas.offsetTop}px`, width: `${canvas.offsetWidth}px`, height: `${canvas.offsetHeight}px` });
    const { x, y, w, h } = on.look.box; Object.assign(frame.style, { left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` });
  }
  const chosen = () => { const [way, number] = sizes.value.split(":"); return way === "under" ? { under: Number(number) } : way ? { size: { [way]: Number(number) } } : {}; };
  /** What is pressed, what the sliders say, and how large the picture will be. */
  function tell() {
    const { look, photo } = on, want = chosen();
    for (const button of shapes.children) button.setAttribute("aria-pressed", String(button.dataset.shape === look.shape));
    lean.value = look.lean; light.value = look.light; // Filled from the middle, where nothing is changed.
    for (const slider of [lean, light]) { const at = (slider.value - slider.min) / (slider.max - slider.min) * 100; slider.style.setProperty("--from", `${Math.min(50, at)}%`); slider.style.setProperty("--to", `${Math.max(50, at)}%`); }
    lean.setAttribute("aria-valuetext", `${look.lean}°`); light.setAttribute("aria-valuetext", `${look.light}%`);
    gray.setAttribute("aria-pressed", String(look.gray));
    // Only a JPEG can be made to fit a number of bytes.
    if (want.under) kinds.value = "jpg"; kinds.disabled = !!want.under;
    $("photo-fix-pixels").textContent = sizeOf(photo.width, photo.height, look, want.size, most).join(" × ") + " px";
    canvas.style.filter = filterOf(look); place();
  }
  function draw() {
    due = 0; if (!on) return;
    const [W, H] = sides(on.small.width, on.small.height, on.look.turn);
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    paint(canvas, on.small, on.look, WHOLE); tell();
  }
  const soon = () => { due ||= requestAnimationFrame(draw); };
  function change(look, words = START) { if (!on || on.busy) return; on.look = look; note(); line.textContent = words; draw(); }
  const shaped = (look, shape) => ({ ...look, shape, box: shapedBox(look.box, shape, ...sides(on.photo.width, on.photo.height, look.turn)) });

  function ownShape(shape) { extra.hidden = !shape; extra.dataset.shape = shape || "own"; extra.textContent = shape ? shape.replace(":", " : ") : ""; }
  /** A size that was asked for in words stands in the list beside the usual ones. */
  function askedSize({ size, under }) {
    const [way, number] = under ? ["under", under] : Object.entries(size ?? {})[0] ?? []; if (!way) return;
    const value = `${way}:${number}`, there = [...sizes.options].find(each => each !== own && each.value === value);
    if (!there) { own.hidden = own.disabled = false; own.value = value; own.textContent = way === "under" ? number < 1e6 ? `Under ${number / 1e3} KB` : `Under ${number / 1e6} MB` : way === "wide" ? `${number} px wide` : way === "high" ? `${number} px high` : `Up to ${number} px`; }
    sizes.value = value;
  }
  function start({ file, photo, turn = 0, wish = {} }) {
    end();
    const before = kept.get(file), by = Math.min(1, SHOWN / Math.max(photo.width, photo.height)), small = document.createElement("canvas");
    small.width = Math.max(1, Math.round(photo.width * by)); small.height = Math.max(1, Math.round(photo.height * by));
    const pen = small.getContext("2d"); pen.imageSmoothingQuality = "high"; pen.drawImage(photo, 0, 0, small.width, small.height);
    // Changes made a moment ago are still there, unless the photo was turned since.
    let look = before && before.turn === turn ? before.look : freshLook(turn);
    on = { file, photo, turn, small, look, busy: false };
    own.hidden = own.disabled = true; sizes.value = ""; kinds.value = wish.type ?? (file.type === "image/png" ? "png" : "jpg");
    for (let left = wish.turn ?? 0; left > 0; left--) look = turnedLook(look);
    if (wish.mirror) look = mirroredLook(look); if (wish.light) look = { ...look, light: wish.light }; if (wish.gray) look = { ...look, gray: true };
    const shape = wish.shape ?? look.shape; ownShape([...shapes.children].some(each => each !== extra && each.dataset.shape === shape) ? "" : shape); if (wish.shape) look = shaped(look, wish.shape);
    askedSize(wish);
    dialog.dataset.fix = "true"; layer.hidden = $("photo-fix").hidden = false; $("photo-foot").hidden = true; $("photo-fix").scrollTop = 0;
    change(look, startWords(wish, look)); watch.observe(canvas); watch.observe(stage);
    (wish.lean ? lean : wish.crop || !Object.keys(wish).length ? frame : $("photo-fix-save")).focus({ preventScroll: true });
  }
  function startWords(wish, look) {
    if (wish.lean) return "Move Straighten until it stands straight.";
    const { size } = wish, [way, number] = Object.entries(size ?? {})[0] ?? [];
    if (way) { const [w, h] = sizeOf(on.photo.width, on.photo.height, look, {}, most); if (number > (way === "wide" ? w : way === "high" ? h : Math.max(w, h))) return "The photo is smaller than that, so it keeps its size."; }
    return !wish.crop && Object.keys(wish).length ? "Done. Change more, or save the picture." : START;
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
  layer.addEventListener("pointerdown", event => {
    const hold = !on || on.busy || event.button ? null : holdAt(event); if (!hold) return;
    event.preventDefault(); layer.setPointerCapture(event.pointerId); pull = { id: event.pointerId, hold, x: event.clientX, y: event.clientY, box: on.look.box }; layer.dataset.pulled = "true"; frame.focus({ preventScroll: true });
  });
  layer.addEventListener("pointermove", event => {
    if (!on) return;
    if (!pull) { const hold = holdAt(event); layer.style.cursor = !hold ? "default" : !hold.x && !hold.y ? "move" : !hold.y ? "ew-resize" : !hold.x ? "ns-resize" : hold.x === hold.y ? "nwse-resize" : "nesw-resize"; return; }
    if (event.pointerId !== pull.id) return;
    const [W, H] = real(); on.look = { ...on.look, box: pulled(pull.box, pull.hold, (event.clientX - pull.x) / layer.offsetWidth, (event.clientY - pull.y) / layer.offsetHeight, shapeRatio(on.look.shape, W, H), W, H) }; note(); tell();
  });
  for (const type of ["pointerup", "pointercancel"]) layer.addEventListener(type, event => { if (pull?.id === event.pointerId) { pull = null; delete layer.dataset.pulled; if (on) line.textContent = START; } });
  frame.addEventListener("keydown", event => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key]; if (!on || !step || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault(); event.stopPropagation(); const [W, H] = real();
    change({ ...on.look, box: pulled(on.look.box, event.shiftKey ? { x: Math.abs(step[0]), y: Math.abs(step[1]) } : { x: 0, y: 0 }, step[0] * .02, step[1] * .02, shapeRatio(on.look.shape, W, H), W, H) });
  });

  shapes.addEventListener("click", event => { const shape = event.target.closest("button")?.dataset.shape; if (shape && on) change(shape === "free" ? { ...on.look, shape } : shaped(on.look, shape)); });
  $("photo-fix-turn").addEventListener("click", () => { if (on) change(turnedLook(on.look)); });
  $("photo-fix-mirror").addEventListener("click", () => { if (on) change(mirroredLook(on.look)); });
  gray.addEventListener("click", () => { if (on) change({ ...on.look, gray: !on.look.gray }); });
  lean.addEventListener("input", () => { if (on && !on.busy) { on.look = { ...on.look, lean: Number(lean.value) }; note(); soon(); } });
  light.addEventListener("input", () => { if (on && !on.busy) { on.look = { ...on.look, light: Number(light.value) }; note(); tell(); } });
  sizes.addEventListener("change", () => { if (on) { line.textContent = START; tell(); } });
  $("photo-fix-again").addEventListener("click", () => { if (on && !on.busy) { ownShape(""); change(freshLook(on.turn)); } });
  $("photo-fix-save").addEventListener("click", async () => {
    const mine = on, button = $("photo-fix-save"); if (!mine || mine.busy) return;
    mine.busy = button.disabled = true; line.textContent = "Making the picture…";
    try {
      const type = kinds.value, { bytes, width, height } = await pictureOf(mine.photo, mine.look, { ...chosen(), type, most });
      const done = on === mine && await save(fixedName(mine.file.name, type), bytes);
      if (on === mine) line.textContent = done ? `Saved: ${width} × ${height} px, ${weight(bytes.length)}. Your own photo is unchanged.` : START;
    } catch { if (on === mine) line.textContent = "That could not be saved."; }
    finally { mine.busy = button.disabled = false; }
  });
  return { start, end, get on() { return !!on; } };
}
