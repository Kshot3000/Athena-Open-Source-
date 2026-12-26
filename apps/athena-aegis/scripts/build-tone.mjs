// BEAT-MAKER-1: what makes the sounds on the Beat maker page (ui/vendor/tone). Rebuild from an empty folder:
//   npm i --ignore-scripts tone@15.1.22 standardized-audio-context@25.3.77 automation-events@7.1.19 tslib@2.9.1 @babel/runtime@7.29.20 esbuild@0.28.1
//   npm pack tone@15.1.22                   (integrity below, from the npm registry)
//   node <repo>/apps/athena-aegis/scripts/build-tone.mjs <that folder>
// Only the parts in use are taken, unchanged. The whole program opens a sound
// card of its own while it loads and starts a worker the app's policy refuses;
// these parts do neither until they are asked.
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const from = resolve(process.argv[2] ?? "."), out = fileURLToPath(new URL("../ui/vendor/tone/", import.meta.url)), { build } = createRequire(join(from, "x.js"))("esbuild");
const INTEGRITY = "TCScAGD4sLsama5DjvTUXlLDXSqPealhL64nsdV1hhr6frPWve0DeSo63AKnSJwgfg55fhvxj0iPPRwPN5o0ag==";
if (createHash("sha512").update(readFileSync(join(from, "tone-15.1.22.tgz"))).digest("base64") !== INTEGRITY) throw new Error("this is not tone 15.1.22 as npm serves it");
const PARTS = { "core/Global": ["setContext"], "core/context/Context": ["Context"], "core/context/OfflineContext": ["OfflineContext"], "core/context/Destination": ["DestinationClass"], "core/clock/Transport": ["TransportClass"], "core/context/Gain": ["Gain"], "component/filter/Filter": ["Filter"], "component/dynamics/Limiter": ["Limiter"], "component/analysis/Waveform": ["Waveform"], "effect/Reverb": ["Reverb"], "source/buffer/ToneBufferSource": ["ToneBufferSource"], "instrument/PolySynth": ["PolySynth"], "instrument/Synth": ["Synth"], "instrument/FMSynth": ["FMSynth"], "instrument/MonoSynth": ["MonoSynth"], "instrument/MembraneSynth": ["MembraneSynth"], "instrument/MetalSynth": ["MetalSynth"], "instrument/NoiseSynth": ["NoiseSynth"] };
mkdirSync(out, { recursive: true });
await build({ stdin: { contents: `${Object.entries(PARTS).map(([file, names]) => `export { ${names.join(", ")} } from "tone/build/esm/${file}.js";`).join("\n")}`, resolveDir: from }, bundle: true, minify: true, format: "esm", target: "es2022", legalComments: "none", banner: { js: "/*! Tone.js 15.1.22 | MIT | Yotam Mann, https://github.com/Tonejs/Tone.js | with standardized-audio-context and automation-events, MIT, Christoph Guttandin | see LICENSE */" }, outfile: join(out, "tone.min.mjs"), logLevel: "warning" });
const licence = (name, file) => `${name}\n\n${readFileSync(join(from, "node_modules", ...name.split(" ")[0].split("/"), file), "utf8").trim()}\n`;
writeFileSync(join(out, "LICENSE"), [licence("tone 15.1.22", "LICENSE.md"), licence("standardized-audio-context 25.3.77", "LICENSE"), licence("automation-events 7.1.19", "LICENSE"), licence("tslib 2.9.1", "LICENSE.txt"), licence("@babel/runtime 7.29.20", "LICENSE")].join("\n----\n\n"));
const hash = name => createHash("sha256").update(readFileSync(join(out, name))).digest("hex");
writeFileSync(join(out, "manifest.json"), JSON.stringify({ project: "tone 15.1.22, bundled by scripts/build-tone.mjs", files: Object.fromEntries(["tone.min.mjs", "LICENSE"].map(name => [name, hash(name)])) }, null, 1) + "\n");
