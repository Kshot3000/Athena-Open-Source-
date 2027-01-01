/**
 * OFFLINE-1: the Wikipedia view. Search, read and ask about articles
 * kept on this device: a small Wikipedia, or on a PC all of the English one
 * (WIKI-FULL-1). It says what each takes before anything is fetched, and
 * nothing is fetched before the owner presses Download.
 */
import { createEta, packReady, percent, progressText, sizeText, timeText } from "./packs.mjs";
import { WIKI_DATE, WIKI_FULL, WIKI_FULL_ARTICLES, WIKI_FULL_DATE, WIKI_PACK, articleParts, readArticle, readHits, snippetText } from "./wiki-source.mjs";

// Each has a picture in assets/topics (release/topic_pictures.mjs draws them).
const START = [["Black hole", "black-hole"], ["Ancient Egypt", "ancient-egypt"], ["Octopus", "octopus"], ["Leonardo da Vinci", "leonardo-da-vinci"], ["Volcano", "volcano"], ["Northern lights", "northern-lights"], ["Samurai", "samurai"], ["Chocolate", "chocolate"]];
/** PAGE-3D-1: the letter that stands on the plate of a word, or nothing where a word begins with a number or a sign. */
const capitalOf = words => words.match(/^\s*[("“‘']?(\p{L})/u)?.[1].toLocaleUpperCase() ?? "";
/** A big first letter is three lines high, so only a longer opening gets one. */
const LONG_OPENING = 170;
const number = n => n.toLocaleString("en-US");

export function createWiki(root, host) {
  const document = root.ownerDocument, ui = Object.fromEntries([...root.querySelectorAll("[data-wiki]")].map(node => [node.dataset.wiki, node]));
  const make = (tag, className = "", words) => { const node = document.createElement(tag); if (className) node.className = className; if (words !== undefined) node.textContent = words; return node; };
  const button = (words, act) => { const node = make("button", "", words); node.type = "button"; node.addEventListener("click", act); return node; };
  let ready = false, articles = 0, full = false, packs = [], busy = "", looked = false, hits = [], article = null, turn = 0, talking = 0, wanted = null, past = [];
  const say = (words, tone = "") => { ui.status.textContent = words; ui.status.dataset.tone = tone; };

  function draw() {
    root.dataset.stage = !ready ? "get" : article ? "read" : "start"; ui.back.hidden = !article; ui.form.hidden = !ready;
    // With nothing found there is no list to show, and the page has the room.
    root.toggleAttribute("data-found", ready && hits.length > 0); ui.browse.hidden = !hits.length; if (!hits.length) root.removeAttribute("data-browse"); if (root.open && ready && !article) topics();
    ui.list.replaceChildren(...hits.map(hit => { const row = make("li"), pick = button("", () => void read(hit.id)); pick.className = "pulse-story"; pick.setAttribute("aria-pressed", String(hit.id === article?.id)); const letter = make("i", "wiki-letter", capitalOf(hit.title)); letter.setAttribute("aria-hidden", "true"); pick.append(letter, make("strong", "", hit.title), make("small", "", snippetText(hit.snippet))); row.append(pick); return row; }));
    ui.count.textContent = ready ? `${number(articles)} articles, on this device` : "";
    ui.size.textContent = host.native() || !looked ? "" : "Wikipedia with no internet needs the installed Athena app.";
    // One place shows the work: the page the owner is on.
    (ready ? ui.more : ui.offers).after(ui.work); ui.work.hidden = !busy; ui.pause.hidden = busy !== "download";
    const open = busy ? [] : packs.filter(p => !packReady(p) && !(full && p.id === WIKI_PACK));
    ui.offers.replaceChildren(...ready ? [] : open.map(offer)); ui.more.replaceChildren(...ready ? open.map(offer) : []);
  }
  /** The topics, drawn when the page is first open, so starting Athena loads none of it. */
  function topics() {
    if (ui.starters.childElementCount) return;
    ui.starters.replaceChildren(...START.map(([words, file]) => { const card = button("", () => void ask(words)), picture = make("img"); picture.src = `assets/topics/${file}.webp`; picture.alt = ""; picture.width = 480; picture.height = 300; picture.decoding = "async"; card.append(picture, make("span", "", words)); return card; }));
  }
  /** What one Wikipedia holds and takes, and the button that gets it. */
  function offer(pack, n) {
    const all = pack.id === WIKI_FULL, card = make("section", "wiki-offer"), get = button(pack.active ? "Downloading…" : pack.state === "partial" ? "Carry on" : "Download", () => void fetchPack(pack.id));
    get.disabled = pack.active; get.dataset.pack = pack.id; if (!ready && n === 0) get.className = "wiki-gold";
    card.append(make("h4", "", all ? "The full English Wikipedia" : "Wikipedia in Simple English"),
      make("p", "", all ? `All ${number(WIKI_FULL_ARTICLES)} articles, with their fact boxes and tables, as of ${WIKI_FULL_DATE}.` : `241,787 articles in easy words, as of ${WIKI_DATE}.`),
      make("p", "wiki-sizes", all ? `${sizeText(pack.total)} to download, once. It takes about ${sizeText(pack.total + pack.room)} of this PC's drive. Text only, no pictures.` : `${sizeText(pack.total)} to download, once. It takes about 330 MB of space. Text only, no pictures.`), get);
    return card;
  }
  const step = (words, left = "") => { ui.step.textContent = words; ui.left.textContent = left; };

  /** Look at what is here. Resolves when the shelf's state is known. */
  async function refresh() {
    if (!host.native()) { looked = true; draw(); return; }
    try { const state = await host.invoke("encyclopedia_state"), was = full; ready = state?.ready === true; full = state?.full === true; articles = Number.isSafeInteger(state?.articles) ? state.articles : 0; if (!ready || was !== full) { hits = []; past = []; if (!ready) article = null; } packs = (await host.packs.list()).filter(p => [WIKI_PACK, WIKI_FULL].includes(p.id)); if (state?.waiting && !busy) void prepare(); } catch (error) { say(String(error?.message ?? error), "error"); }
    looked = true; draw();
  }
  async function prepare() {
    busy = "prepare"; ui.meter.value = 0; draw(); step("Making Wikipedia searchable. This is needed once."); const eta = createEta();
    try { const channel = host.channel(); channel.onmessage = at => { if (at?.total > 0) { ui.meter.value = at.done / at.total; step(`Making Wikipedia searchable, once: ${percent(at.done, at.total)}%. You can go on using Athena.`, timeText(eta({ ...at, phase: "downloading" }))); } }; await host.invoke("encyclopedia_prepare", { onProgress: channel }); busy = ""; say(""); await refresh(); if (ready) { const next = wanted; wanted = null; if (next && root.open) void ask(next); } }
    catch (error) { busy = ""; const why = String(error?.message ?? error); say(why === "Stopped." ? "" : why, "error"); draw(); }
  }
  async function fetchPack(id) {
    if (busy) return; const eta = createEta(); busy = "download"; ui.meter.value = 0; say(""); draw(); step("Starting the download…");
    try { const pack = await host.packs.download(id, p => { ui.meter.value = p.done / p.total; step(progressText(p, eta(p))); }); busy = ""; if (packReady(pack)) await prepare(); else { say("Paused. What arrived is kept."); await refresh(); } }
    catch (error) { busy = ""; const why = String(error?.message ?? error); await refresh(); say(why, "error"); }
  }

  function hush() { if (talking) { talking = 0; host.hush(); ui.speak.textContent = "Read aloud"; } }
  function show(next) {
    hush(); article = next; ui.title.textContent = next.title; const parts = articleParts(next.text), heads = [];
    ui.words.replaceChildren(...parts.map(part => { const node = make(part.kind === "heading" ? "h4" : "p", part.kind === "item" ? "wiki-item" : part === parts[0] && part.text.length >= LONG_OPENING ? "wiki-opening" : "", part.text); if (part.kind === "heading") heads.push(node); return node; }));
    // The opening's first letter stands on a plate of gold and enamel. The words themselves stay whole.
    const opening = ui.words.firstElementChild, capital = opening?.classList.contains("wiki-opening") && /^\p{L}/u.test(opening.textContent) ? [...opening.textContent][0] : "";
    if (capital) opening.replaceChildren(make("span", "wiki-capital", capital), opening.textContent.slice(capital.length));
    const drawn = START.find(([words]) => words.toLowerCase() === next.title.toLowerCase());
    if (drawn) { const plate = make("img", "wiki-plate"); plate.src = `assets/topics/${drawn[1]}.webp`; plate.alt = ""; plate.width = 480; plate.height = 300; plate.decoding = "async"; ui.words.prepend(plate); }
    ui.parts.replaceChildren(...heads.slice(0, 12).map(node => button(node.textContent, () => node.scrollIntoView({ behavior: host.motion() ? "smooth" : "auto", block: "start" })))); ui.parts.hidden = heads.length < 2; ui.parts.scrollLeft = 0;
    ui.source.textContent = next.full ? `English Wikipedia, ${WIKI_FULL_DATE}. Written by its volunteers, CC BY-SA. It can be out of date or wrong.` : `Simple English Wikipedia, ${WIKI_DATE}. Written by its volunteers, CC BY-SA. It can be out of date or wrong.`; draw(); ui.paper.scrollTop = 0;
  }
  async function read(id, { keep = true } = {}) {
    const mine = ++turn; try { const next = readArticle(await host.invoke("encyclopedia_article", { id })); if (mine !== turn) return; if (!next) throw new Error("That article could not be read."); if (keep && article && article.id !== next.id) past = [...past.slice(-30), article.id]; root.removeAttribute("data-browse"); show(next); say(""); } catch (error) { if (mine === turn) say(String(error?.message ?? error), "error"); }
  }
  async function ask(words) {
    const about = words.trim(); if (!about) return; ui.field.value = about; if (!ready) { wanted = about; return; } const mine = ++turn; say("Looking…");
    try { const found = readHits(await host.invoke("encyclopedia_search", { question: about })); if (mine !== turn) return; hits = found; if (!found.length) { draw(); say(`Nothing on “${about}”. Try fewer or other words.`); return; } await read(found[0].id); } catch (error) { if (mine === turn) say(String(error?.message ?? error), "error"); }
  }
  // Short stubs make a poor surprise, so it takes a longer one of a few.
  async function surprise() { if (!ready) return; const mine = ++turn; let best = null; for (let i = 0; i < 8; i++) { const next = readArticle(await host.invoke("encyclopedia_article", { id: Math.floor(host.random() * articles) }).catch(() => null)); if (mine !== turn) return; if (next && next.text.length > (best?.text.length ?? 0)) best = next; if (best?.text.length > 2500) break; } if (best) { if (article) past.push(article.id); hits = []; show(best); say(""); } }
  async function speak() {
    if (talking) { hush(); return; } if (!article) return; const mine = talking = Math.max(1, turn + 1); turn = mine; ui.speak.textContent = "Stop reading";
    const how = await host.speak(articleParts(article.text).filter(p => p.kind === "text").map(p => p.text).join(" ").slice(0, 2400)); if (talking !== mine) return; talking = 0; ui.speak.textContent = "Read aloud"; if (how === "silent") say("Her voice is not available here.");
  }

  ui.form.addEventListener("submit", event => { event.preventDefault(); void ask(ui.field.value); }); ui.pause.addEventListener("click", () => void host.packs.pause()); ui.surprise.addEventListener("click", () => void surprise()); ui.speak.addEventListener("click", () => void speak());
  ui.back.addEventListener("click", () => { const id = past.pop(); if (id !== undefined) { void read(id, { keep: false }); return; } turn++; hush(); article = null; hits = []; ui.field.value = ""; say(""); draw(); ui.starters.firstElementChild?.focus({ preventScroll: true }); }); ui.ask.addEventListener("click", () => { if (article) { const { title } = article; root.close(); host.ask(title); } });
  ui.browse.addEventListener("click", () => ui.browse.setAttribute("aria-pressed", String(root.toggleAttribute("data-browse")))); ui.close.addEventListener("click", () => root.close()); root.addEventListener("close", () => { hush(); turn++; });

  /** Opens the view. Returns the words that stay in the conversation. */
  async function open({ action = "open", about = "" } = {}) {
    if (!root.open) root.showModal(); say(""); await refresh();
    const small = packs.find(p => p.id === WIKI_PACK), all = packs.find(p => p.id === WIKI_FULL);
    if (busy) { wanted = !ready && action === "find" ? about : null; if (!ready || action === "download") return busy === "prepare" ? "Wikipedia is here. I'm making it searchable, once. You can see how far it is on its page." : "Wikipedia is downloading. You can see how far it is on its page."; }
    if (!ready) { wanted = action === "find" ? about : null; return !small ? "Wikipedia with no internet needs the installed Athena app." : all ? `I can keep Wikipedia on this device, so I can look things up with no internet. The small one is ${sizeText(small.total)}. The full English one is ${sizeText(all.total)} and takes about ${sizeText(all.total + all.room)} of your drive. Press Download on the one you want.` : `I can keep Wikipedia on this device, so I can look things up with no internet. It is ${sizeText(small.total)}. Press Download when you want it.`; }
    if (action === "download" && !full && all && !packReady(all)) { article = null; draw(); ui.more.scrollIntoView({ block: "center" }); return `The small Wikipedia is on this device. The full English one has all ${number(WIKI_FULL_ARTICLES)} articles. It is ${sizeText(all.total)} to download and takes about ${sizeText(all.total + all.room)} of your drive. Press Download if you want it.`; }
    if (action === "find") { await ask(about); return article && hits.length ? `Here is what Wikipedia says about ${article.title}.` : `Wikipedia on this device has nothing on “${about}”.`; }
    if (action === "surprise") { await surprise(); return article ? `Here is one: ${article.title}.` : "I could not open an article."; }
    return action === "download" ? full ? "The full English Wikipedia is on this device. It works with no internet." : "Wikipedia is already on this device. It works with no internet." : "Wikipedia is open. Everything in it works with no internet.";
  }
  draw(); return Object.freeze({ open, refresh, get isReady() { return ready; } });
}
