// Builds ui/vendor/butterchurn/butterchurn.min.js. In an empty folder:
//   npm i butterchurn@2.6.7 esbuild@0.28.2
//   node <repo>/apps/athena-aegis/scripts/build-visualizer.mjs .
// Two changes to the published file: scenes may not arrive as text to be
// compiled (the app forbids eval), and its maths helpers stay out of `window`.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";

const from = resolve(process.argv[2] ?? "."), { transformSync } = createRequire(join(from, "x.js"))("esbuild");
let code = readFileSync(join(from, "node_modules/butterchurn/lib/butterchurn.js"), "utf8");
const swap = (find, put) => { const next = code.replace(find, put); if (next === code) throw new Error(`not found: ${find}`); code = next; };
swap(/if \(typeof preset\.init_eqs !== 'function'\) \{[\s\S]*?\/\* eslint-enable no-param-reassign, no-new-func \*\/\s*\}/, "if (typeof preset.init_eqs !== 'function') { throw new TypeError('Scenes must be functions'); }");
swap(/window\.(\w+) = function \w+\(/g, "var $1 = function $1(");
swap(/^\(function webpackUniversalModuleDefinition[\s\S]*?\}\)\(window, function\(\) \{\nreturn /, "const library = ");
swap(/\}\);\s*\}\);\s*\/\/# sourceMappingURL=.*\s*$/, "});\nexport default library.default ?? library;\n");
if (/new Function|\beval\(/.test(code)) throw new Error("eval is still there");
const out = transformSync(code, { minify: true, format: "esm", legalComments: "none", target: "es2020" }).code;
const vendor = new URL("../ui/vendor/butterchurn/", import.meta.url);
writeFileSync(new URL("butterchurn.min.js", vendor), `/*! butterchurn 2.6.7 (eval removed) | MIT License | Copyright (c) 2013-2018 Jordan Berg | see LICENSE */\n${out}`);
writeFileSync(new URL("LICENSE", vendor), readFileSync(join(from, "node_modules/butterchurn/LICENSE")));
