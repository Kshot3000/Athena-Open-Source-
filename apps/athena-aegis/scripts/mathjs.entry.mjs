// The parts of math.js the Graphs view uses (ui/vendor/mathjs). Rebuild:
//   npm i --no-save mathjs@15.3.0 esbuild@0.28.2
//   npx esbuild scripts/mathjs.entry.mjs --bundle --minify --format=esm --legal-comments=none --outfile=ui/vendor/mathjs/mathjs.min.js
// and keep the licence banner on line 1 of the output.
import { create, absDependencies, addDependencies, cbrtDependencies, divideDependencies, equalDependencies, expDependencies, isZeroDependencies, largerDependencies, logDependencies, log10Dependencies, multiplyDependencies, numericDependencies, powDependencies, signDependencies, smallerDependencies, sqrtDependencies, subtractDependencies, unaryMinusDependencies, unaryPlusDependencies, derivativeDependencies, parseDependencies, simplifyDependencies } from "mathjs/number";
const { derivative, parse } = create({ absDependencies, addDependencies, cbrtDependencies, divideDependencies, equalDependencies, expDependencies, isZeroDependencies, largerDependencies, logDependencies, log10Dependencies, multiplyDependencies, numericDependencies, powDependencies, signDependencies, smallerDependencies, sqrtDependencies, subtractDependencies, unaryMinusDependencies, unaryPlusDependencies, derivativeDependencies, parseDependencies, simplifyDependencies });
export { derivative, parse };
