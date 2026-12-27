/**
 * HIDE-FACES-1: the place on the Photos page where faces, and whatever else the
 * owner points at, are hidden. The photo itself is never written to; what is
 * saved is a new picture, with nothing of the hidden part in it.
 */
import { createFinder } from "./cut-out.mjs";
import { boxBetween, drawHidden, hiddenName, placeAt, spotAt, tell } from "./face-hide.mjs";

const DRAW = "Draw a box over what you want to hide. A tap hides a round spot.", NONE = "She can't look for faces on this device. Tap each one to hide it, or draw a box over it.";
/** A finger moves a little in every tap; only more than this draws a box. */
const MOVED = 9, FINGER = 14;

/** @param save puts the picture into a file; its answer is empty when the owner changed their mind */
export function mountFaces({ dialog, canvas, stage, save, phone = false, finder = () => createFinder(() => new Worker(new URL("./face-worker.mjs", import.meta.url), { type: "module" })) }) {
  const $ = id => document.getElementById(id), foot = $("photo-hide"), line = $("photo-hide-line"), ways = [...$("photo-hide-how").children], all = $("photo-hide-all"), keep = $("photo-hide-save"), mark = $("photo-mark");
  const most = phone ? 24e6 : 40e6;
  let on = null, pull = null, due = 0;

  function draw() {
    due = 0; if (!on) return;
    drawHidden(canvas, on.small, on.places, on.how, { marks: true, drawn: pull?.box });
    const some = on.places.some(place => place.hidden);
    for (const button of ways) button.setAttribute("aria-pressed", String(button.dataset.how === on.how));
    all.hidden = !on.places.length; all.textContent = some ? "Show all" : "Hide all"; keep.hidden = !some || on.looking; // Nothing is saved before every face has been looked for.
  }
  const soon = () => { due ||= requestAnimationFrame(draw); };
  function change(places) { on.places = places; if (!on.looking) line.textContent = places.length ? tell(places) : on.draw || on.failed ? on.failed ? NONE : DRAW : tell(places); draw(); }

  function start({ file, photo, small, turn = 0, wish = {} }) {
    end();
    const mine = on = { file, photo, small, turn, how: wish.how ?? "blur", draw: !!wish.draw, places: [], spot: [.5, .5], looking: !wish.draw, busy: false, failed: false, finder: null };
    dialog.dataset.hide = "true"; foot.hidden = false; $("photo-foot").hidden = true; draw(); stage.focus({ preventScroll: true });
    if (!mine.looking) { line.textContent = DRAW; return; }
    line.textContent = "Looking for faces…"; mine.finder = finder();
    createImageBitmap(small).then(copy => mine.finder.look(copy)).then(({ faces }) => {
      // What was tapped meanwhile stays.
      if (on === mine) { mine.looking = false; change([...faces, ...mine.places]); }
    }).catch(() => { if (on === mine) { mine.looking = false; mine.failed = true; change(mine.places); if (!mine.places.length) line.textContent = NONE; } }).finally(() => { mine.finder.end(); });
  }
  function end() {
    if (!on) return;
    cancelAnimationFrame(due); due = 0; pull = null; on.finder?.end(); on.small.width = on.small.height = 0; on = null;
    delete dialog.dataset.hide; mark.hidden = foot.hidden = true; $("photo-foot").hidden = false;
  }

  /** A tap turns what is there over; on nothing it hides a spot. */
  function tapAt(x, y, air) {
    const at = placeAt(on.places, x, y, air), place = on.places[at];
    if (!place) change([...on.places, spotAt(on.places, x, y, on.small.width, on.small.height)]);
    else if (place.own) change(on.places.filter(each => each !== place));
    else change(on.places.map(each => each === place ? { ...each, hidden: !each.hidden } : each));
  }
  const shareOf = event => { const at = canvas.getBoundingClientRect(); return [(event.clientX - at.left) / at.width, (event.clientY - at.top) / at.height, at]; };
  canvas.addEventListener("pointerdown", event => {
    if (!on || on.busy || pull || event.button) return;
    const [x, y] = shareOf(event); event.preventDefault(); canvas.setPointerCapture(event.pointerId); mark.hidden = true;
    pull = { id: event.pointerId, x, y, fromX: event.clientX, fromY: event.clientY, box: null, moved: false }; stage.focus({ preventScroll: true });
  });
  canvas.addEventListener("pointermove", event => {
    if (!on || pull?.id !== event.pointerId) return;
    pull.moved ||= Math.hypot(event.clientX - pull.fromX, event.clientY - pull.fromY) > MOVED; if (!pull.moved) return;
    const [x, y] = shareOf(event); pull.box = boxBetween(pull.x, pull.y, x, y, on.small.width, on.small.height); soon();
  });
  canvas.addEventListener("pointerup", event => {
    if (!on || pull?.id !== event.pointerId) return;
    const { x, y, box, moved } = pull, [, , at] = shareOf(event); pull = null;
    if (box) change([...on.places, box]); else if (moved) draw(); else tapAt(x, y, event.pointerType === "touch" ? [FINGER / at.width, FINGER / at.height] : [0, 0]);
  });
  canvas.addEventListener("pointercancel", event => { if (pull?.id === event.pointerId) { pull = null; if (on) draw(); } });
  stage.addEventListener("keydown", event => {
    if (!on || on.busy || event.target !== stage || event.altKey || event.ctrlKey || event.metaKey) return;
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (step) {
      event.preventDefault(); on.spot = on.spot.map((at, i) => Math.min(1, Math.max(0, at + step[i] * .03)));
      mark.style.left = `${canvas.offsetLeft + canvas.offsetWidth * on.spot[0]}px`; mark.style.top = `${canvas.offsetTop + canvas.offsetHeight * on.spot[1]}px`; mark.hidden = false;
    } else if (event.key === "Enter" || event.key === " ") { event.preventDefault(); tapAt(...on.spot); }
  });

  for (const button of ways) button.addEventListener("click", () => { if (on && !on.busy) { on.how = button.dataset.how; draw(); } });
  all.addEventListener("click", () => { if (!on || on.busy) return; const hidden = !on.places.some(place => place.hidden); change(on.places.map(place => ({ ...place, hidden }))); });
  /** The whole photo with all of its pixels, covered anew at that size. */
  async function picture({ photo, turn, places, how }, type) {
    const by = Math.min(1, Math.sqrt(most / (photo.width * photo.height))), wide = Math.max(1, Math.round(photo.width * by)), high = Math.max(1, Math.round(photo.height * by)), sheets = [0, 1].map(() => document.createElement("canvas"));
    try {
      const [whole, out] = sheets; for (const sheet of sheets) { sheet.width = turn % 2 ? high : wide; sheet.height = turn % 2 ? wide : high; }
      const pen = whole.getContext("2d"); if (type === "jpg") { pen.fillStyle = "#fff"; pen.fillRect(0, 0, whole.width, whole.height); }
      pen.imageSmoothingQuality = "high"; pen.translate(whole.width / 2, whole.height / 2); pen.rotate(turn * Math.PI / 2); pen.drawImage(photo, -wide / 2, -high / 2, wide, high);
      drawHidden(out, whole, places, how);
      const mime = type === "png" ? "image/png" : "image/jpeg", blob = await new Promise(done => out.toBlob(done, mime, .92)); if (blob?.type !== mime) throw Error("no picture");
      return new Uint8Array(await blob.arrayBuffer());
    } finally { for (const sheet of sheets) sheet.width = sheet.height = 0; }
  }
  keep.addEventListener("click", async () => {
    const mine = on; if (!mine || mine.busy) return;
    mine.busy = keep.disabled = true; line.textContent = "Making the picture…";
    try {
      const type = mine.file.type === "image/png" ? "png" : "jpg", bytes = await picture(mine, type), done = on === mine && await save(hiddenName(mine.file.name, type), bytes);
      if (on === mine) line.textContent = done ? "Saved as a new picture, without the photo's place and date. Your own photo is unchanged." : tell(mine.places);
    } catch { if (on === mine) line.textContent = "That could not be saved."; }
    finally { mine.busy = keep.disabled = false; }
  });
  return { start, end, get on() { return !!on; } };
}
