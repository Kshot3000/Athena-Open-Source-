/**
 * DIAGRAM-3D-1: every box of a diagram is a tile with a side and a lit face.
 * Mermaid's own shape keeps its place, its color and its words; under it lies
 * the same shape as its dark side, over it the same shape as light from above.
 * So it works for every kind of diagram, and a saved picture takes it along.
 */
const SVG = "http://www.w3.org/2000/svg", SHAPE = "rect,path,polygon,circle,ellipse";
const BODIES = [".node", ".actor-top", ".actor-bottom", ".mindmap-node", "[class^=note]", ".statediagram-state", ".classGroup", ".timeline-node", ".task-group"].join(",");
let serial = 0;
export function lightDiagram(svg) {
  const document = svg.ownerDocument, own = `dgl${++serial}`, make = (name, attributes, into) => { const node = document.createElementNS(SVG, name); for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value); into.append(node); return node; };
  const defs = make("defs", {}, svg), fade = (id, name, shape, stops) => { const node = make(name, { id: `${own}-${id}`, ...shape }, defs); for (const [offset, color, seen] of stops) make("stop", { offset, "stop-color": color, "stop-opacity": seen }, node); }; svg.prepend(defs);
  fade("face", "linearGradient", { x1: 0, y1: 0, x2: 0, y2: 1 }, [[0, "#ffffff", .26], [.1, "#ffffff", .13], [.5, "#ffffff", 0], [.5, "#020a1e", 0], [1, "#020a1e", .42]]);
  fade("dome", "radialGradient", { cx: .5, cy: .5, r: .5, fx: .34, fy: .26 }, [[0, "#ffffff", .5], [.32, "#ffffff", .14], [.66, "#ffffff", 0], [.66, "#020a1e", 0], [1, "#020a1e", .46]]);
  fade("gold", "linearGradient", { x1: 0, y1: 0, x2: 1, y2: 1 }, [[0, "#ffefc0", 1], [.4, "#b98a35", 1], [.65, "#f6d98a", 1], [1, "#8a5f1c", 1]]);
  const copy = (shape, name, style) => { const node = shape.cloneNode(false); for (const attribute of ["data-id", "data-ast", "style", "id"]) node.removeAttribute(attribute); node.classList.add(name); node.setAttribute("aria-hidden", "true"); node.setAttribute("style", `stroke:none;pointer-events:none;${style}`); return node; };
  for (const body of svg.querySelectorAll(BODIES)) {
    if (body.parentNode.closest(BODIES)) continue; if (body.querySelector("line,.divider") && !body.matches(".mindmap-node,.timeline-node")) body.classList.add("dg-table"); const shape = [...body.querySelectorAll(SHAPE)].find(node => node.getAttribute("fill") !== "none" && !node.closest("defs,marker")); if (!shape) continue;
    const side = copy(shape, "dg-side", "fill:#030b1f;fill-opacity:.85"), moved = shape.getAttribute("transform"); side.setAttribute("transform", `translate(0 4)${moved ? ` ${moved}` : ""}`); shape.before(side); shape.after(copy(shape, "dg-face", `fill:url(#${own}-${shape.localName === "circle" ? "dome" : "face"})`));
  }
  // A pie is a low dome in a golden ring.
  const ring = svg.querySelector(".pieOuterCircle"), last = [...svg.querySelectorAll(".pieCircle")].at(-1);
  if (ring && last) {
    const under = copy(ring, "dg-side", "fill:#030b1f;fill-opacity:.8"); under.setAttribute("r", 190); under.setAttribute("transform", "translate(0 7)"); ring.before(under); const face = copy(ring, "dg-face", `fill:url(#${own}-dome)`); face.setAttribute("r", 185); last.after(face);
    const rim = copy(ring, "dg-rim", ""); rim.setAttribute("r", 188); rim.setAttribute("style", `fill:none;pointer-events:none;stroke:url(#${own}-gold);stroke-width:5px`); face.after(rim);
  }
  return svg;
}
