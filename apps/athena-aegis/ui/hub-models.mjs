// HUB-MODELS-1 (Kyle, 2026-12-23): finding another brain on Hugging Face, on a PC.
//
// The native side asks Hugging Face, leaves out what her engine cannot talk
// with and checks every file (src-tauri/src/hub.rs). This module reads its
// answers strictly, puts what suits this PC first, and draws the search on the
// Models page. A model that was added is a row of that page like any other.
import { lossWords } from "./now-reach.mjs";
import { fitOf } from "./model-catalog.mjs";
import { sizeText } from "./packs.mjs";

const count = value => Number.isSafeInteger(value) && value >= 0;
const text = value => typeof value === "string";
/** The id of a brain that was added from Hugging Face. */
export const isHubId = id => /^hub-[0-9a-f]{12}$/.test(id);
const REPO = /^[\w.-]+\/[\w.-]+$/, COMMIT = /^[0-9a-f]{40}$/;

export function readFound(raw) {
  const hits = (Array.isArray(raw?.hits) ? raw.hits : []).filter(h => h && text(h.repo) && REPO.test(h.repo) && COMMIT.test(h.revision)
    && text(h.name) && h.name && text(h.maker) && text(h.license) && count(h.downloads) && count(h.params) && typeof h.tools === "boolean" && typeof h.unguarded === "boolean");
  return { hits, leftOut: count(raw?.left_out) ? raw.left_out : 0 };
}
/** The sizes of a page, smallest first. A file far too small for `params` numbers is a helper of the model, not the model. */
export function readSizes(raw, params = 0) {
  return (Array.isArray(raw) ? raw : []).filter(s => s && text(s.quant) && s.quant && count(s.bytes) && s.bytes > params * .16 && count(s.photo_bytes))
    .map(s => ({ quant: s.quant, bytes: s.bytes + s.photo_bytes, photos: s.photo_bytes > 0, known: text(s.known) ? s.known : null }));
}
/** What a brain that was added says about itself on the Models page, or null. */
export function readHubBrain(raw) {
  return raw && text(raw.repo) && REPO.test(raw.repo) && text(raw.name) && raw.name && text(raw.quant) && text(raw.license)
    ? { repo: raw.repo, name: raw.name, maker: raw.repo.split("/")[0], quant: raw.quant, license: raw.license, tools: raw.tools === true, unguarded: raw.unguarded === true } : null;
}

/** What someone should know before they think with it. */
export function warnings({ tools, unguarded }) {
  return [
    unguarded ? "Someone took its safety training out. It may say harmful things, and it is not for children." : "",
    tools ? "" : "Not made for using tools, so looking things up or setting a reminder may fail with it.",
  ].filter(Boolean);
}

/** Four bits to a number: nearly as good as the full model at a quarter of its bytes. */
const USUAL = ["Q4_K_M", "UD-Q4_K_XL", "UD-Q4_K_M", "Q4_K_S", "UD-Q4_K_S", "Q4_0", "IQ4_XS", "UD-IQ4_XS", "MXFP4", "INT4-Q4_K"];
/** A page can hold thirty sizes that differ by a hair. One of each kind is enough to choose from. */
const LADDER = [["Q2_K", "UD-Q2_K_XL", "IQ2_M"], ["Q3_K_M", "UD-Q3_K_XL", "IQ3_M", "Q3_K_L", "Q3_K_S"], USUAL, ["Q5_K_M", "UD-Q5_K_XL", "Q5_K_S"], ["Q6_K", "UD-Q6_K_XL"], ["Q8_0", "UD-Q8_K_XL"]];
const firstOf = (names, sizes) => names.map(quant => sizes.find(s => s.quant === quant)).find(Boolean);
export function fewSizes(sizes) {
  const kept = new Set([...LADDER.map(names => firstOf(names, sizes)), ...sizes.filter(s => s.known)]), few = sizes.filter(s => kept.has(s));
  return few.length ? few : sizes;
}
export const usualSize = sizes => firstOf(USUAL, sizes) ?? sizes[Math.floor(sizes.length / 2)] ?? null;
/** The size to offer first: the usual one, or the largest that this PC can hold. */
export function firstSize(sizes, pc) {
  const usual = usualSize(sizes), holds = size => fitOf("", size.bytes, pc) !== "big";
  return !usual || holds(usual) ? usual : sizes.filter(holds).at(-1) ?? sizes[0];
}

/**
 * What answers quickly on this PC first, then what is slow, then what is too
 * big, and models without safety training last. The same model from a second
 * page comes after the first. Otherwise as Hugging Face sorts them: by how
 * often they are downloaded.
 */
export function inOrder(hits, pc) {
  const seen = new Set();
  return hits.map((hit, at) => {
    const name = hit.name.toLowerCase().replace(/[^a-z0-9.]+/g, ""), again = [...seen].some(before => name.endsWith(before));
    seen.add(name);
    // The usual size takes a little over half a byte for each number in the model.
    return { hit, at, rank: (hit.unguarded ? 8 : 0) + ({ big: 4, slow: pc?.card?.dedicated ? 2 : 0 }[fitOf("", hit.params * .6, pc)] ?? 0) + (again ? 1 : 0) };
  }).sort((a, b) => a.rank - b.rank || a.at - b.at).map(({ hit }) => hit);
}

const short = n => n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}K` : String(n);
const PAGE = 6;

/**
 * Draws the search into `box`. `host`: search(words), sizes(hit), add(hit, quant),
 * which puts a size on her list and starts its download, and pc().
 * `kit`: make and button from the Models page, row(id) for a brain on that page,
 * controls(node, does, row) for its buttons, fit(fit) in words, and busy().
 */
export function mountHub(box, { host, kit }) {
  const { make, button } = kit, doc = box.ownerDocument;
  let turn = 0, hits = [], leftOut = 0, shown = PAGE, asked = "";
  const pages = new Map(), added = new Map(), cards = new Map();
  const form = make("form", "hub-form"), input = make("input"), go = make("button", "oly-button", "Search"), said = make("p", "hub-said"), list = make("div", "hub-list");
  input.type = "search"; input.maxLength = 200; input.placeholder = "A name, a topic or a page address"; input.autocomplete = "off"; input.spellcheck = false;
  input.setAttribute("aria-label", "Search Hugging Face"); input.enterKeyHint = "search";
  go.type = "submit"; form.setAttribute("role", "search"); said.setAttribute("role", "status");
  form.append(input, go);
  form.addEventListener("submit", event => { event.preventDefault(); void search(input.value); });
  box.replaceChildren(make("h3", "", "Find another model"), make("p", "hub-about", "Search Hugging Face, where people share free models. What you type here goes there. Nobody has tried these with Athena, so some may answer oddly."), form, said, list);
  box.hidden = false;

  const say = (words, trouble = false) => { said.textContent = words; said.classList.toggle("brain-trouble", trouble); };
  /** The size that is chosen on a card, and the brain on her list that it already is. */
  function chosen(hit) {
    const page = pages.get(hit.repo), sizes = page?.sizes ?? [];
    const rowOf = size => kit.row(added.get(`${hit.repo} ${size.quant}`) ?? size.known);
    const size = sizes.find(s => s.quant === page.quant) ?? sizes.find(rowOf) ?? firstSize(sizes, host.pc());
    return { page, sizes, size, row: size ? rowOf(size) ?? null : null };
  }
  function drawCard(hit) {
    const { page, sizes, size, row } = chosen(hit), usual = usualSize(sizes), node = cards.get(hit.repo), held = node.contains(doc.activeElement) ? doc.activeElement.dataset.key : null;
    const does = make("div", "brain-does"), head = make("div", "brain-name"), name = make("h4", "", hit.name);
    name.setAttribute("translate", "no"); head.append(name);
    node.style.setProperty("--thing", `url("${kit.thing({ name: hit.name, bytes: size?.bytes })}")`);
    if (row?.active) head.append(make("span", "brain-chip brain-now", "In use"));
    node.replaceChildren(head, ...warnings(hit).map(line => make("p", "brain-note hub-warning", line)));
    node.dataset.state = page?.wrong ? "wrong" : size ? "ready" : "asking";
    const fit = size ? fitOf("", size.bytes, host.pc()) : "";
    node.dataset.fit = fit;
    if (kit.fit(fit)) node.append(make("p", "brain-fit", kit.fit(fit)));
    const facts = make("p", "brain-facts");
    facts.append(...[`from ${hit.maker}`, `${short(hit.downloads)} downloads a month`, size ? size.photos ? "Sees photos" : "No photos" : "", hit.license ? `Licence: ${hit.license}` : ""].filter(Boolean).map(line => make("span", "", line)));
    node.append(facts, does);
    if (page?.wrong) { const note = make("p", "brain-trouble", page.wrong); note.setAttribute("role", "alert"); node.append(note); }
    if (!size) { does.append(page?.wrong ? button("Try again", { id: hit.repo, name: hit.name }, () => void look(hit)) : make("small", "", "Looking at its files…")); return; }
    if (sizes.length > 1) {
      const pick = make("select");
      pick.dataset.key = `${hit.repo}:size`; pick.setAttribute("aria-label", `Size: ${hit.name}`);
      for (const s of sizes) {
        const option = make("option", "", `${s === usual ? "Usual size" : s.bytes < usual.bytes ? "Smaller" : "Finer"} · ${sizeText(s.bytes)}`);
        option.value = s.quant; pick.append(option);
      }
      pick.value = pick.title = size.quant; pick.disabled = page.adding === true;
      pick.addEventListener("change", () => { page.quant = pick.value; page.wrong = ""; drawCard(hit); });
      does.append(pick);
    }
    if (row) kit.controls(node, does, row);
    else {
      const get = button(`Download · ${sizeText(size.bytes)}`, { id: hit.repo, name: hit.name }, () => void take(hit, size));
      get.disabled = page.adding === true || kit.busy();
      if (kit.busy()) get.title = "One download at a time";
      does.append(get);
    }
    if (held) [...node.querySelectorAll("button,select")].find(part => part.dataset.key === held)?.focus({ preventScroll: true });
  }
  async function take(hit, size) {
    const page = pages.get(hit.repo);
    Object.assign(page, { quant: size.quant, adding: true, wrong: "" }); drawCard(hit);
    try { await host.add(hit, size.quant, id => { added.set(`${hit.repo} ${size.quant}`, id); page.adding = false; }); }
    catch (error) { page.wrong = lossWords(error); }
    page.adding = false;
    if (cards.has(hit.repo)) drawCard(hit);
  }
  /** Its files. A page without one she can use is counted with those left out. */
  async function look(hit) {
    const mine = turn;
    pages.set(hit.repo, {}); drawCard(hit);
    let page;
    try { page = { sizes: fewSizes(await host.sizes(hit)) }; } catch (error) { page = { wrong: lossWords(error) }; }
    if (mine !== turn) return;
    if (page.sizes && !page.sizes.length) { hits = hits.filter(h => h !== hit); leftOut += 1; cards.get(hit.repo)?.remove(); cards.delete(hit.repo); drawList(); return; }
    pages.set(hit.repo, page); drawCard(hit);
  }
  function drawList() {
    for (const hit of hits.slice(0, shown)) {
      if (cards.has(hit.repo)) continue;
      const node = make("article", "brain"); node.dataset.hub = hit.repo;
      cards.set(hit.repo, node); list.append(node); void look(hit);
    }
    list.querySelector(".hub-end")?.remove();
    const end = make("div", "hub-end");
    if (hits.length) end.append(make("p", "", "A finer size of the same model answers a little better and needs more memory."));
    if (leftOut) end.append(make("p", "", leftOut === 1 ? "1 more cannot be used here. It needs an account, does not run in her engine, or is for adults only." : `${leftOut} more cannot be used here. They need an account, do not run in her engine, or are for adults only.`));
    if (hits.length > shown) end.append(button("Show more", { id: "hub" }, () => { shown += PAGE; const next = hits[shown - PAGE].repo; drawList(); cards.get(next)?.scrollIntoView({ block: "nearest" }); }));
    if (end.childElementCount) list.append(end);
    say(hits.length ? "" : leftOut ? "She can use none of these." : `Nothing found for “${asked}”. Try a shorter name.`);
  }
  async function search(words) {
    const mine = ++turn;
    asked = words.trim(); input.value = asked;
    hits = []; leftOut = 0; shown = PAGE; pages.clear(); cards.clear(); list.replaceChildren();
    say("Asking Hugging Face…"); box.setAttribute("aria-busy", "true");
    let found, wrong = "";
    try { found = await host.search(asked); } catch (error) { wrong = lossWords(error); }
    if (mine !== turn) return;
    box.removeAttribute("aria-busy");
    if (wrong) return say(wrong, true);
    hits = inOrder(found.hits, host.pc()); leftOut = found.leftOut;
    drawList();
  }
  return Object.freeze({
    /** Something on her list changed: the cards follow it. */
    draw() { for (const hit of hits) if (cards.has(hit.repo)) drawCard(hit); },
    search, focus() { box.scrollIntoView({ block: "start" }); input.focus({ preventScroll: true }); },
  });
}
