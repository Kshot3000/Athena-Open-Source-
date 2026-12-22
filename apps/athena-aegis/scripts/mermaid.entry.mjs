// The Mermaid diagram types Athena draws. Rebuild ui/vendor/mermaid:
//   npm i --no-save mermaid@13.0.0 esbuild@0.28.2
//   npx esbuild scripts/mermaid.entry.mjs --bundle --minify --format=esm --legal-comments=none --outfile=ui/vendor/mermaid/mermaid.min.js
// and keep the licence banner on line 1 of the output.
import mermaid from "@mermaid-js/mermaid-base";
import { classDiagram } from "@mermaid-js/diagram-class";
import { er } from "@mermaid-js/diagram-er";
import { flowchart } from "@mermaid-js/diagram-flowchart";
import { mindmap } from "@mermaid-js/diagram-mindmap";
import { pie } from "@mermaid-js/diagram-pie";
import { sequence } from "@mermaid-js/diagram-sequence";
import { state } from "@mermaid-js/diagram-state";
import { timeline } from "@mermaid-js/diagram-timeline";

export const ready = mermaid.registerPlugins([flowchart, sequence, mindmap, timeline, state, classDiagram, er, pie]);
export default mermaid;
