// The rules of chess for the Chess view (ui/vendor/chess). Rebuild both files:
//   npm i --no-save chess.js@1.4.0 js-chess-engine@2.4.6 esbuild@0.28.2
//   npx esbuild scripts/chess-rules.entry.mjs --bundle --minify --format=esm --legal-comments=none --outfile=ui/vendor/chess/rules.min.js
//   npx esbuild scripts/chess-engine.entry.mjs --bundle --minify --format=esm --legal-comments=none --outfile=ui/vendor/chess/engine.min.js
// and keep the licence banner on line 1 of each output.
export { Chess } from "chess.js";
