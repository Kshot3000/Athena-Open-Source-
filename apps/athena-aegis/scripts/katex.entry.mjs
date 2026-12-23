// The formulas in her answers (ui/vendor/katex): KaTeX with its chemistry part. Rebuild:
//   npm i --no-save katex@0.19.1 esbuild@0.28.2
//   npx esbuild scripts/katex.entry.mjs --bundle --minify --format=esm --legal-comments=none --outfile=ui/vendor/katex/katex.min.js
// then copy node_modules/katex/LICENSE, dist/fonts/*.woff2, and dist/katex.min.css without its .woff and .ttf addresses.
import katex from "katex";
import "katex/contrib/mhchem";
export const render = katex.render;
