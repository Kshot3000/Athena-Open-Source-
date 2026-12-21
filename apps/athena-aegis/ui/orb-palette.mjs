// Athena Obelisk — constellation palette (APP-ORB-3, pure-logic layer;
// council/board.json APP-ORB-3 + council/reviews/design_orb_files.md).
// No DOM, no canvas: this module produces the ONE kind-to-colour
// decision both platforms render — so a file is sapphire on Windows
// and Android alike, and no renderer invents its own colours.
//
// Design rules pinned here (APP-ORB-3):
// - "Orb colours by kind: files sapphire, folders gold, systems
//   pearl, plus skills/tools/notes categories as the graph grows."
//   The graph model (orb-graph.mjs) admits all nine kinds below
//   (APP-ORB-3-WIRE-1 wired the GROK-ORB-1 taxonomy in): skill/tool/
//   note styles were reserved here first, and model/memory/world
//   were decided by that proposal (council/reviews/
//   orb_categories_proposal.md) before any graph kind landed — a
//   colour is never improvised at wiring time.
// - Athena gold is exactly #EEC96F (design: "Use gold #EEC96F for
//   Athena"): folders carry it, and the obelisk — Athena's own
//   medallion anchor — carries it too.
// - Aegis red (#B91C1C) is RESERVED FOR DENIALS: it is never a kind
//   colour. Denial is a state, not a category, so it arrives only as
//   an edge overlay when a node is explicitly marked denied — a
//   denied file is still a sapphire file, edged in red.
// - Colour is never the only signal (design: "Render labels and
//   interaction states using text and an icon as well as colour"):
//   every style carries an icon token and a text label alongside its
//   hex, matching the design table (file = document icon, folder =
//   folder icon, system = diamond icon, obelisk = spine).
// - Selection is the twin outline (design: "Twin gold and pale-blue
//   outline"): ORB_SELECTED_OUTLINE is the same two colours for every
//   kind, so selection never recolours the orb itself.
// - Unknown kinds and malformed nodes throw: a silently defaulted
//   colour would misstate what kind of thing an orb is.

export const ORB_ATHENA_GOLD = "#EEC96F";
export const ORB_AEGIS_RED = "#B91C1C";
export const ORB_SELECTED_OUTLINE = Object.freeze([ORB_ATHENA_GOLD, "#A9C6E8"]);

export const ORB_KIND_STYLES = Object.freeze({
  obelisk: Object.freeze({ kind: "obelisk", colorName: "gold", hex: ORB_ATHENA_GOLD, icon: "spine", label: "Obelisk" }),
  file: Object.freeze({ kind: "file", colorName: "sapphire", hex: "#0F52BA", icon: "document", label: "File" }),
  folder: Object.freeze({ kind: "folder", colorName: "gold", hex: ORB_ATHENA_GOLD, icon: "folder", label: "Folder" }),
  system: Object.freeze({ kind: "system", colorName: "pearl", hex: "#EDEAE0", icon: "diamond", label: "System" }),
  skill: Object.freeze({ kind: "skill", colorName: "amethyst", hex: "#9B7EDE", icon: "spark", label: "Skill" }),
  tool: Object.freeze({ kind: "tool", colorName: "copper", hex: "#C87F4A", icon: "wrench", label: "Tool" }),
  note: Object.freeze({ kind: "note", colorName: "teal", hex: "#2FA8A0", icon: "note", label: "Note" }),
  model: Object.freeze({ kind: "model", colorName: "jade", hex: "#3FA46A", icon: "chip", label: "Model" }),
  memory: Object.freeze({ kind: "memory", colorName: "rose", hex: "#C45B7C", icon: "spiral", label: "Memory" }),
  world: Object.freeze({ kind: "world", colorName: "steel", hex: "#8A97A5", icon: "orbit", label: "Project" }),
});

export const ORB_PALETTE_KINDS = Object.freeze(Object.keys(ORB_KIND_STYLES));

// The style for one kind. Throws on anything unknown — including
// "denied", which is a state overlay (see orbNodeStyles), not a kind.
export function orbKindStyle(kind) {
  if (typeof kind !== "string" || !Object.hasOwn(ORB_KIND_STYLES, kind))
    throw new TypeError(`orb palette has no style for kind ${String(kind)}`);
  return ORB_KIND_STYLES[kind];
}

function cleanNode(node, index) {
  if (!node || typeof node !== "object") throw new TypeError(`orb palette node ${index} is not an object`);
  if (typeof node.id !== "string" || !node.id.trim()) throw new TypeError(`orb palette node ${index} has no usable id`);
  orbKindStyle(node.kind);
  if (node.denied !== undefined && typeof node.denied !== "boolean")
    throw new TypeError(`orb palette node ${node.id}.denied must be a boolean`);
  if (node.selected !== undefined && typeof node.selected !== "boolean")
    throw new TypeError(`orb palette node ${node.id}.selected must be a boolean`);
  return node;
}

// The styles for a set of nodes, in the caller's order: each entry is
// the node's kind style plus its state overlays — edge is the Aegis
// red ONLY for a denied node (null otherwise), outline is the twin
// selected outline ONLY for a selected node (null otherwise). The
// kind's own hex never changes with state. Returns a new frozen
// array of frozen entries; the input is never mutated.
export function orbNodeStyles(nodes) {
  if (!Array.isArray(nodes)) throw new TypeError("orb palette needs an array of nodes");
  return Object.freeze(nodes.map((node, index) => {
    cleanNode(node, index);
    const style = ORB_KIND_STYLES[node.kind];
    return Object.freeze({
      id: node.id,
      kind: style.kind,
      colorName: style.colorName,
      hex: style.hex,
      icon: style.icon,
      label: style.label,
      edge: node.denied ? ORB_AEGIS_RED : null,
      outline: node.selected ? ORB_SELECTED_OUTLINE : null,
    });
  }));
}
