/**
 * READ-TEXT-1: reads the writing in one picture, off the main thread.
 *
 * Nothing is kept, and nothing here can reach the network: before the program
 * is loaded, every way out is limited to the app's own files.
 */
const own = url => new URL(url instanceof Request ? url.url : url, location.href).origin === location.origin;
const load = globalThis.fetch.bind(globalThis);
globalThis.fetch = async (url, options) => {
  if (!own(url)) throw new Error("Reading text has no network access.");
  return load(url, options);
};
for (const way of ["XMLHttpRequest", "WebSocket", "EventSource", "WebTransport", "BroadcastChannel"]) globalThis[way] = undefined;

const file = name => new URL(`./vendor/ocr/${name}`, import.meta.url).href;
const bytes = async name => { const got = await load(file(name)); if (!got.ok) throw new Error(`${name} is missing`); return new Uint8Array(await got.arrayBuffer()); };
let tools = null;
async function start() {
  const [sums, program, letters, engine] = await Promise.all([import("./read-text.mjs"), import("./vendor/ocr/ort.mjs"), load(file("letters.json")).then(got => got.json()), bytes("ort.wasm")]);
  const { env, InferenceSession, Tensor } = program;
  env.wasm.numThreads = 1; env.wasm.proxy = false; env.wasm.wasmBinary = engine; env.logLevel = "error";
  const open = async name => InferenceSession.create(await bytes(name), { executionProviders: ["wasm"], logSeverityLevel: 3 });
  // One after the other: the program starts up with the first.
  const finder = await open("find.onnx"), reader = await open("letters.onnx");
  const run = async (session, input, height, width) => (await session.run({ [session.inputNames[0]]: new Tensor("float32", input, [1, 3, height, width]) }))[session.outputNames[0]];
  return { ...sums, letters, find: (input, height, width) => run(finder, input, height, width), read: (input, height, width) => run(reader, input, height, width) };
}
/** The points of the picture at a size. See-through pictures are read on white, as they are shown. */
function points(picture, width, height) {
  const pen = new OffscreenCanvas(width, height).getContext("2d", { willReadFrequently: true });
  pen.fillStyle = "#fff"; pen.fillRect(0, 0, width, height); pen.imageSmoothingQuality = "high"; pen.drawImage(picture, 0, 0, width, height);
  return pen.getImageData(0, 0, width, height).data;
}
async function read(picture, told) {
  const t = await (tools ??= start()), size = t.findSize(picture.width, picture.height);
  const seen = await t.find(t.findInput(points(picture, size.width, size.height), size.width, size.height), size.height, size.width);
  let boxes = t.direct(t.findBoxes(seen.data, size.width, size.height));
  if (!boxes.length) return { text: "", lines: [] };
  const shrink = Math.min(1, t.CUT_SIDE / Math.max(picture.width, picture.height)), width = Math.max(2, Math.round(picture.width * shrink)), height = Math.max(2, Math.round(picture.height * shrink));
  const rgba = points(picture, width, height), scale = [width / size.width, height / size.height];
  const line = async box => { const cut = t.cutLine(rgba, width, height, box, scale), got = await t.read(cut.input, cut.height, cut.width); return { ...box, ...t.readLetters(got.data, got.dims[1], got.dims[2], t.letters) }; };
  // The three largest lines are read from both ends. That tells a page that lies upside down.
  const first = [], turned = [];
  for (const box of boxes.slice(0, 3)) { first.push(await line(box)); turned.push(await line(t.flipped(box))); }
  const sure = list => list.reduce((sum, each) => sum + each.sure * each.along, 0), over = sure(turned) > sure(first), lines = over ? turned : first;
  if (over) boxes = boxes.map(t.flipped);
  for (let at = lines.length; at < boxes.length; at++) { told(at + 1, boxes.length); lines.push(await line(boxes[at])); }
  const { text, lines: order } = t.layOut(lines);
  return { text, lines: order.map(each => ({ text: each.text, sure: each.sure, corners: t.cornersOf(each).map(([x, y]) => [x / size.width, y / size.height]) })) };
}

// One picture at a time, in the order they came.
let turn = Promise.resolve();
addEventListener("message", ({ data: { id, picture } }) => {
  turn = turn.then(async () => {
    try { postMessage({ id, ...await read(picture, (line, of) => postMessage({ id, line, of })) }); }
    catch (error) { tools = null; postMessage({ id, failed: String(error?.message ?? error) }); }
    finally { picture.close(); }
  });
});
