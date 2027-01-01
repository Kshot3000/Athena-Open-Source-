/**
 * READ-TEXT-1: hands pictures to ui/text-worker.mjs and brings the text back.
 * The worker starts with the first picture; `end` lets go of it and the models.
 */
export function createTextReader(make = () => new Worker(new URL("./text-worker.mjs", import.meta.url), { type: "module" })) {
  const waiting = new Map(); let worker = null, last = 0;
  function fail(error) { for (const { reject } of waiting.values()) reject(error); waiting.clear(); worker?.terminate(); worker = null; }
  return {
    /** @param picture an ImageBitmap, given away  @param told (line, of) while it reads  @returns {Promise<{text:string, lines:{text:string, sure:number, corners:number[][]}[]}>} */
    read(picture, told = () => {}) {
      if (!worker) {
        worker = make();
        worker.onmessage = ({ data }) => {
          const each = waiting.get(data.id);
          if (data.line) { each?.told(data.line, data.of); return; }
          waiting.delete(data.id);
          if (data.failed) each?.reject(Error(data.failed)); else each?.resolve({ text: data.text, lines: data.lines });
        };
        worker.onerror = event => { event.preventDefault?.(); fail(Error("The text reader could not start.")); };
      }
      const id = ++last;
      return new Promise((resolve, reject) => { waiting.set(id, { resolve, reject, told }); worker.postMessage({ id, picture }, [picture]); });
    },
    end() { fail(Error("closed")); },
  };
}

/** How much of a photo's size the reader is given: 3200 points on the long side, and a long, narrow one 1600 across its short side. */
export const readScale = (width, height) => Math.min(1, Math.max(3200 / Math.max(width, height), Math.min(1600 / Math.min(width, height), 16000 / Math.max(width, height), Math.sqrt(3e7 / (width * height)))));

/** Where each line stands in the text, so that a line pressed on the photo can be marked there. */
export function placesIn(text, lines) {
  let from = 0;
  return lines.map(line => { const at = text.indexOf(line.text, from); if (at < 0) return null; from = at + line.text.length; return [at, from]; });
}
/** The line under a point of the picture, both given as shares of its sides; -1 without one. */
export function lineAt(lines, x, y) {
  return lines.findIndex(({ corners }) => {
    const side = corners.map(([ax, ay], i) => { const [bx, by] = corners[(i + 1) % 4]; return (bx - ax) * (y - ay) - (by - ay) * (x - ax); });
    return side.every(s => s >= 0) || side.every(s => s <= 0);
  });
}
/** Whether a good part was hard to read. */
export const doubtful = lines => lines.length > 0 && lines.reduce((sum, { sure, text }) => sum + (sure < .85 ? text.length : 0), 0) > .2 * lines.reduce((sum, { text }) => sum + text.length, 0);

/** The photo with its writing lit and the rest darker. */
export function showWriting(canvas, photo, lines, picked = -1) {
  const { width, height } = photo, pen = canvas.getContext("2d");
  const path = list => { pen.beginPath(); for (const { corners } of list) { corners.forEach(([x, y], i) => pen[i ? "lineTo" : "moveTo"](x * width, y * height)); pen.closePath(); } };
  pen.save(); pen.setTransform(1, 0, 0, 1, 0, 0); pen.clearRect(0, 0, width, height); pen.drawImage(photo, 0, 0);
  pen.fillStyle = "rgb(4 10 28 / .5)"; pen.fillRect(0, 0, width, height);
  pen.save(); path(lines); pen.clip(); pen.drawImage(photo, 0, 0); pen.restore();
  if (lines[picked]) { path([lines[picked]]); pen.lineWidth = Math.max(2, Math.max(width, height) / 400); pen.strokeStyle = "#ffd98a"; pen.stroke(); }
  pen.restore();
}
