// The file writers behind the Studio (ui/vendor/studio). Rebuild all three:
//   npm i --no-save pptxgenjs@4.0.1 docx@9.19.0 write-excel-file@4.1.23 esbuild@0.28.2
//   for f in pptx docx xlsx; do npx esbuild scripts/studio-$f.entry.mjs --bundle --minify --format=esm --platform=browser --external:https --external:fs --legal-comments=none --outfile=ui/vendor/studio/$f.min.js; done
// and keep the licence banner on line 1 of each output.
export { default } from "pptxgenjs";
