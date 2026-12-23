// ANSWER-LOOK-1: formulas set like in a book and code in colour.
//
// Both engines are open source and come with the app (KaTeX and
// highlight.js in ui/vendor). They load the first time an answer needs
// one. Until then, and whenever an engine cannot read something, the
// plain words stand there, so an answer never waits for its looks.
//
// Model text is never read as HTML. KaTeX builds its own nodes and may
// not follow links or load anything (trust: false). highlight.js only
// names the pieces; the nodes are made here with textContent.

const LIMIT = Object.freeze({ tex: 4000, code: 40_000, kept: 300 });
const engine = { math: null, code: null }, asked = { math: false, code: false };
const waiting = { math: new Set(), code: new Set() }, kept = new Map();

const loaders = {
  async math(doc) {
    const sheet = doc.createElement("link");
    sheet.rel = "stylesheet"; sheet.href = new URL("./vendor/katex/katex.min.css", import.meta.url).href;
    const styled = new Promise((done, fail) => { sheet.onload = done; sheet.onerror = fail; });
    doc.head.append(sheet);
    const [{ render }] = await Promise.all([import("./vendor/katex/katex.min.js"), styled]);
    return render;
  },
  code: async () => (await import("./vendor/highlight/highlight.min.js")).default,
};

function later(kind, node, draw) {
  // Tests build answers without a page; there the plain words are the answer.
  if (typeof document === "undefined" || node.ownerDocument !== document) return;
  waiting[kind].add([node, draw]);
  if (asked[kind]) return;
  asked[kind] = true;
  loaders[kind](document).then(loaded => { engine[kind] = loaded; for (const [, redraw] of waiting[kind]) redraw(); }, () => {})
    .finally(() => waiting[kind].clear());
}

// A streaming answer is built anew for every few words, so a formula
// or a finished block that was drawn once is copied from then on.
function remember(key, make) {
  let made = kept.get(key);
  if (!made) {
    made = make();
    if (kept.size >= LIMIT.kept) kept.delete(kept.keys().next().value);
    kept.set(key, made);
  }
  return made.cloneNode(true);
}

/** Set one formula into `node`, which already shows it as plain words. */
export function setFormula(node, tex, display) {
  if (tex.length > LIMIT.tex) return;
  const draw = () => {
    try {
      node.replaceChildren(...remember(`${display ? "$$" : "$"}${tex}`, () => {
        const box = node.ownerDocument.createElement("span");
        engine.math(tex, box, { displayMode: display, throwOnError: true, strict: "ignore", trust: false, maxSize: 20, maxExpand: 300 });
        return box;
      }).childNodes);
      node.classList.add("md-set");
    } catch { /* not a formula KaTeX can read: the plain words stay */ }
  };
  if (engine.math) draw(); else later("math", node, draw);
}

// The pieces highlight.js names, as nodes made here.
function coloured(doc, text, lang) {
  const build = (parent, piece) => {
    for (const child of piece.children) {
      if (typeof child === "string") { parent.append(doc.createTextNode(child)); continue; }
      const span = doc.createElement("span");
      if (child.scope) span.className = "hl-" + child.scope.split(".")[0].replace(/[^\w-]/g, "");
      build(span, child); parent.append(span);
    }
    return parent;
  };
  const box = doc.createElement("span");
  try { return build(box, engine.code.highlight(text, { language: lang, ignoreIllegals: true })._emitter.rootNode); }
  catch { box.textContent = text; return box; }
}

/** Colour the code in `node` and give `label` the language's full name. */
export function colourCode(node, text, lang, label) {
  if (!lang || text.length > LIMIT.code) return;
  const draw = () => {
    const known = engine.code.getLanguage(lang);
    if (!known) return;
    label.textContent = known.name.split(",")[0];
    node.replaceChildren(...remember(`${lang}\n${text}`, () => coloured(node.ownerDocument, text, lang)).childNodes);
  };
  if (engine.code) draw(); else later("code", node, draw);
}

/** Colour one long program that is still being written. Nothing is kept. */
export function paintCode(node, text, lang) {
  if (node.dataset) node.dataset.code = String(text.length);
  if (text.length > LIMIT.code) return;
  // Only the newest text is drawn once the engine is there.
  const draw = () => { if (node.dataset?.code === String(text.length)) node.replaceChildren(...coloured(node.ownerDocument, text, lang).childNodes); };
  if (engine.code) draw(); else later("code", node, draw);
}
