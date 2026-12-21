// Athena Obelisk — deterministic graph model (APP-ORB-1, step 1 of
// council/reviews/design_orb_files.md). Pure data in, pure data out: no DOM,
// no randomness, no clock. The Map and List views are two projections of
// this one model, so a node can never exist in one view but not the other.
//
// Only ADMITTED items may become nodes: callers pass items that already
// passed scope checks (the Files planner / Aegis gate decide admission).
// Protected names and contents never enter this model.

export const OBELISK_ID = "obelisk";
// Canonical kind order (GROK-ORB-1 taxonomy, wired by APP-ORB-3-WIRE-1):
// the original three keep their positions and the accepted kinds
// append, so no existing filter chip or session filter ever moves.
// Containment stays single and provable: folder is the ONLY legal
// parent. A world (project root) is an anchor-linked root, never a
// second legal parent, and every other non-file/folder kind is a
// leaf — parented by nothing, anchored to the obelisk.
export const ORB_KINDS = Object.freeze(["file", "folder", "system", "skill", "tool", "note", "model", "memory", "world"]);

const byIdThenName = (a, b) =>
  a.name < b.name ? -1 : a.name > b.name ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0;

function cleanItem(raw, index) {
  if (!raw || typeof raw !== "object") throw new TypeError(`orb item ${index} is not an object`);
  const { id, kind, name } = raw;
  if (typeof id !== "string" || !id.trim()) throw new TypeError(`orb item ${index} has no usable id`);
  if (id === OBELISK_ID) throw new TypeError(`orb item id "${OBELISK_ID}" is reserved`);
  if (!ORB_KINDS.includes(kind)) throw new TypeError(`orb item ${id} has unknown kind ${String(kind)}`);
  if (typeof name !== "string" || !name.trim()) throw new TypeError(`orb item ${id} has no usable name`);
  const parentId = raw.parentId ?? null;
  if (parentId !== null && (typeof parentId !== "string" || !parentId.trim()))
    throw new TypeError(`orb item ${id} has an unusable parentId`);
  const status = raw.status ?? null;
  if (status !== null && typeof status !== "string") throw new TypeError(`orb item ${id} has an unusable status`);
  return Object.freeze({ id, kind, name, parentId, status });
}

// items: [{id, kind: <any ORB_KINDS kind>, name, parentId?, status?}]
// parentId is legal only on file/folder items (see ORB_KINDS note).
// relations: [[fromId, toId], ...] — system links the app actually knows
// (e.g. a runtime serving a model). File/folder links come only from real
// folder membership (parentId); a strand to the obelisk anchors every
// top-level scope or surface.
export function buildOrbGraph(items, relations = []) {
  if (!Array.isArray(items)) throw new TypeError("orb items must be an array");
  const nodes = new Map();
  nodes.set(OBELISK_ID, Object.freeze({ id: OBELISK_ID, kind: "obelisk", name: "Obelisk", parentId: null, status: null }));
  items.forEach((raw, index) => {
    const item = cleanItem(raw, index);
    if (nodes.has(item.id)) throw new TypeError(`duplicate orb item id ${item.id}`);
    nodes.set(item.id, item);
  });
  for (const node of nodes.values()) {
    if (node.parentId === null) continue;
    if (node.kind !== "file" && node.kind !== "folder")
      throw new TypeError(`orb item ${node.id} is a ${node.kind} leaf and cannot be parented`);
    const parent = nodes.get(node.parentId);
    if (!parent) throw new TypeError(`orb item ${node.id} names unknown parent ${node.parentId}`);
    if (parent.kind !== "folder") throw new TypeError(`orb item ${node.id} parent ${node.parentId} is not a folder`);
  }
  const linkKeys = new Set();
  const links = [];
  const addLink = (from, to, kind) => {
    const key = `${from}${to}`;
    if (linkKeys.has(key)) return;
    linkKeys.add(key);
    links.push(Object.freeze({ from, to, kind }));
  };
  for (const node of [...nodes.values()].sort(byIdThenName)) {
    if (node.id === OBELISK_ID) continue;
    if (node.parentId) addLink(node.parentId, node.id, "membership");
    else addLink(OBELISK_ID, node.id, "anchor");
  }
  for (const relation of relations) {
    if (!Array.isArray(relation) || relation.length !== 2) throw new TypeError("orb relation must be a [fromId, toId] pair");
    const [from, to] = relation;
    if (!nodes.has(from) || !nodes.has(to)) throw new TypeError(`orb relation names an unknown node: ${String(from)} -> ${String(to)}`);
    if (from === to) throw new TypeError(`orb relation is a self-link: ${from}`);
    addLink(from, to, "system");
  }
  return Object.freeze({ nodes: Object.freeze([...nodes.values()]), links: Object.freeze(links) });
}

export function orbNode(graph, id) {
  return graph.nodes.find(node => node.id === id) ?? null;
}

function ancestorsOf(graph, node) {
  const chain = [];
  let current = node;
  while (current.parentId) {
    current = orbNode(graph, current.parentId);
    chain.push(current);
  }
  if (node.id !== OBELISK_ID) chain.push(orbNode(graph, OBELISK_ID));
  return chain;
}

// The visible set shared by Map and List: kind filter first, then a
// case-insensitive name search that keeps each match's ancestors for
// context (design: "includes their ancestors for context").
export function visibleOrbIds(graph, { kinds = null, query = "" } = {}) {
  const wanted = kinds === null ? null : new Set(kinds);
  const needle = String(query ?? "").trim().toLowerCase();
  const visible = new Set();
  for (const node of graph.nodes) {
    if (wanted && node.kind !== "obelisk" && !wanted.has(node.kind)) continue;
    if (needle && !node.name.toLowerCase().includes(needle)) continue;
    visible.add(node.id);
    if (needle) for (const ancestor of ancestorsOf(graph, node)) visible.add(ancestor.id);
  }
  if (needle || wanted) visible.add(OBELISK_ID);
  return visible;
}

// List projection: depth-first from the obelisk, siblings sorted by
// (name, id) — the exact order a keyboard/screen-reader user walks.
export function listOrbRows(graph, filter = {}) {
  const visible = visibleOrbIds(graph, filter);
  const children = new Map();
  for (const link of graph.links) {
    if (link.kind === "system") continue;
    if (!children.has(link.from)) children.set(link.from, []);
    children.get(link.from).push(orbNode(graph, link.to));
  }
  for (const siblings of children.values()) siblings.sort(byIdThenName);
  const rows = [];
  // Traverse through filtered-out nodes: a kind/search filter must never
  // orphan a visible descendant (Map/List parity), so depth counts only
  // visible ancestors.
  const walk = (node, depth) => {
    const shown = visible.has(node.id);
    if (shown) rows.push(Object.freeze({ id: node.id, kind: node.kind, name: node.name, status: node.status, depth }));
    for (const child of children.get(node.id) ?? []) walk(child, shown ? depth + 1 : depth);
  };
  walk(orbNode(graph, OBELISK_ID), 0);
  return Object.freeze(rows);
}

// Selection is by item ID and survives Map/List switches and reloads of
// the same scope: links touching the selection are the ones shown at
// full brightness; every other link is returned dimmed, never dropped.
export function selectOrb(graph, id) {
  const node = orbNode(graph, id);
  if (!node) return Object.freeze({ selected: null, litLinks: Object.freeze([]), dimLinks: Object.freeze([...graph.links]) });
  const litLinks = graph.links.filter(link => link.from === id || link.to === id);
  const lit = new Set(litLinks);
  return Object.freeze({ selected: node, litLinks: Object.freeze(litLinks), dimLinks: Object.freeze(graph.links.filter(link => !lit.has(link))) });
}

// Deterministic layout: depth rings around the obelisk, siblings spread
// evenly in (name, id) order. Same graph in -> same positions out, on
// every platform, so tests and screenshots are stable.
export function layoutOrbGraph(graph, { radiusStep = 120 } = {}) {
  const rows = listOrbRows(graph);
  const byDepth = new Map();
  for (const row of rows) {
    if (!byDepth.has(row.depth)) byDepth.set(row.depth, []);
    byDepth.get(row.depth).push(row);
  }
  const positions = new Map();
  for (const [depth, siblings] of byDepth) {
    siblings.forEach((row, index) => {
      if (depth === 0) { positions.set(row.id, Object.freeze({ x: 0, y: 0 })); return; }
      const angle = (index / siblings.length) * Math.PI * 2 - Math.PI / 2;
      const radius = depth * radiusStep;
      positions.set(row.id, Object.freeze({ x: Math.round(Math.cos(angle) * radius * 100) / 100, y: Math.round(Math.sin(angle) * radius * 100) / 100 }));
    });
  }
  return positions;
}

// Viewport math for pan/zoom/fit: fit frames every positioned node with
// padding; zoom clamps to the range where orbs stay legible targets.
export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 3;
export const clampZoom = zoom => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Number.isFinite(zoom) ? zoom : 1));

export function fitViewport(positions, width, height, padding = 24) {
  const points = [...positions.values()];
  if (!points.length || !(width > 0) || !(height > 0)) return Object.freeze({ scale: 1, tx: 0, ty: 0 });
  const xs = points.map(p => p.x), ys = points.map(p => p.y);
  const spanX = Math.max(...xs) - Math.min(...xs), spanY = Math.max(...ys) - Math.min(...ys);
  const scaleX = spanX > 0 ? (width - padding * 2) / spanX : 1;
  const scaleY = spanY > 0 ? (height - padding * 2) / spanY : 1;
  const scale = clampZoom(Math.min(scaleX, scaleY, 1));
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2, cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  return Object.freeze({ scale, tx: Math.round((width / 2 - cx * scale) * 100) / 100, ty: Math.round((height / 2 - cy * scale) * 100) / 100 });
}

export const applyViewport = (point, viewport) =>
  Object.freeze({ x: point.x * viewport.scale + viewport.tx, y: point.y * viewport.scale + viewport.ty });
