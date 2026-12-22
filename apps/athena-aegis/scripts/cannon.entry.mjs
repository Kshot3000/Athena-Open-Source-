// The parts of cannon-es the Physics playground uses (ui/vendor/cannon). Rebuild:
//   npm i --no-save cannon-es@0.20.0 esbuild@0.28.2
//   npx esbuild scripts/cannon.entry.mjs --bundle --minify --format=esm --legal-comments=none --outfile=ui/vendor/cannon/cannon-es.min.js
// and keep the licence banner on line 1 of the output.
export { Body, Box, ContactMaterial, GSSolver, Material, Plane, NaiveBroadphase, Sphere, Vec3, World } from "cannon-es";
