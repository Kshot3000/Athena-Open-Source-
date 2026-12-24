// READ-TEXT-1: copy the two models that read writing in pictures, and the program that runs them, into ui/vendor/ocr and pin every byte.
//
//   npm pack onnxruntime-web@1.31.1      (integrity below, from the npm registry), unpacked into <package folder>
//   curl -L -o <dir>/find.onnx     https://huggingface.co/PaddlePaddle/PP-OCRv6_tiny_det_onnx/resolve/main/inference.onnx
//   curl -L -o <dir>/letters.onnx  https://huggingface.co/PaddlePaddle/latin_PP-OCRv5_mobile_rec_onnx/resolve/main/inference.onnx
//   curl -L -o <dir>/letters.yml   https://huggingface.co/PaddlePaddle/latin_PP-OCRv5_mobile_rec_onnx/resolve/main/inference.yml
//   curl -o <dir>/LICENSE-paddleocr    https://raw.githubusercontent.com/PaddlePaddle/PaddleOCR/main/LICENSE
//   curl -o <dir>/LICENSE-onnxruntime  https://raw.githubusercontent.com/microsoft/onnxruntime/v1.31.1/LICENSE
//   node scripts/vendor-ocr.mjs <onnxruntime-web-1.31.1.tgz> <package folder> <dir>
//
// The newest reading models cover 50 languages at once and mix Chinese signs
// into European text. This one knows the Latin alphabet alone, which is every
// language the app has, and made fewer mistakes there.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const [pack, program, from] = process.argv.slice(2), out = join(dirname(fileURLToPath(import.meta.url)), "..", "ui", "vendor", "ocr");
if (!from) { console.error("usage: node scripts/vendor-ocr.mjs <tgz> <package folder> <dir>"); process.exit(2); }
const INTEGRITY = "5GeH+bWQ+HxM10z7erGlsWqryrwMbSvm/1tkIsKTT48g0fI19VXVVC435t4t7VsPdSQeS7NmuZPXrQ73k82URw==";
if (createHash("sha512").update(readFileSync(pack)).digest("base64") !== INTEGRITY) throw new Error("this is not onnxruntime-web 1.31.1 as npm serves it");
const hash = body => createHash("sha256").update(body).digest("hex");
const PINNED = { "find.onnx": "193bab7a04fca699a6c82e6abb5b81bdb28177f0abd4062552b04908dafb19f8", "letters.onnx": "7888113072263cb471b93f66dd5e2ad70548dc526fa1ace760d0d973dd121498", "letters.yml": "0bbe984570f597af3638e50bdf2e8276f3ab26a61966096538b3b0d1849f5c84" };
for (const [name, sum] of Object.entries(PINNED)) if (hash(readFileSync(join(from, name))) !== sum) throw new Error(`${name} is not the pinned file`);
/** The letters the reading model knows, in its own order, from the plain list in its settings. */
const list = readFileSync(join(from, "letters.yml"), "utf8").split("character_dict:\n")[1].split("\n").filter(line => line.startsWith("  - ")).map(line => line.slice(4));
const letters = list.map(sign => /^'.*'$/.test(sign) ? sign.slice(1, -1).replaceAll("''", "'") : /^".*"$/.test(sign) ? JSON.parse(sign) : sign);
if (letters.length !== 836 || letters.some(sign => [...sign].length > 2)) throw new Error("the list of letters looks different");
const bodies = {
  "ort.mjs": Buffer.from(readFileSync(join(program, "dist", "ort.wasm.bundle.min.mjs"), "utf8").replace(/\n?\/\/# sourceMappingURL=.*\s*$/, "\n")),
  "ort.wasm": readFileSync(join(program, "dist", "ort-wasm-simd-threaded.wasm")),
  "find.onnx": readFileSync(join(from, "find.onnx")), "letters.onnx": readFileSync(join(from, "letters.onnx")), "letters.json": Buffer.from(JSON.stringify(letters) + "\n"),
  "LICENSE-paddleocr": readFileSync(join(from, "LICENSE-paddleocr")), "LICENSE-onnxruntime": readFileSync(join(from, "LICENSE-onnxruntime")),
};
mkdirSync(out, { recursive: true });
for (const [name, body] of Object.entries(bodies)) writeFileSync(join(out, name), body);
writeFileSync(join(out, "manifest.json"), JSON.stringify({ models: "PP-OCRv6_tiny_det, latin_PP-OCRv5_mobile_rec", program: "onnxruntime-web 1.31.1", files: Object.fromEntries(Object.entries(bodies).map(([name, body]) => [name, hash(body)])) }, null, 1) + "\n");
