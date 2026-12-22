/**
 * OFFLINE-1: the Wikipedia view. Search, read and ask about 241,787 articles
 * kept on this device. The first time, it offers the download and says its
 * size; nothing is fetched before the owner presses Download.
 */
import { createEta, packReady, progressText, sizeText } from "./packs.mjs";
import { WIKI_DATE, WIKI_PACK, articleParts, readArticle, readHits } from "./wiki-source.mjs";

const START = ["Black hole", "Ancient Egypt", "Octopus", "Leonardo da Vinci", "Volcano", "Northern lights", "Samurai", "Chocolate"];
const number = n => n.toLocaleString("en-US");

export function createWiki(root, host) {
  const document = root.ownerDocument, ui = Object.fromEntries([...root.querySelectorAll("[data-wiki]")].map(node => [node.dataset.wiki, node]));
  const make = (tag, className = "", words) => { const node = document.createElement(tag); if (className) node.className = className; if (words !== undefined) node.textContent = words; return node; };
  const button = (words, act) => { const node = make("button", "", words); node.type = "button"; node.addEventListener("click", act); return node; };
  let ready = false, articles = 0, pack = null, busy = "", hits = [], article = null, turn = 0, talking = 0, wanted = null, past = [];
  const say = (words, tone = "") => { ui.status.textContent = words; ui.status.dataset.tone = tone; };

  function draw() {
    root.dataset.stage = !ready ? "get" : article ? "read" : "start"; ui.back.hidden = !past.length; ui.form.hidden = !ready;
    ui.none.textContent = ready ? hits.length ? "" : "What you search for shows here." : "";
    ui.list.replaceChildren(...hits.map(hit => { const row = make("li"), pick = button("", () => void read(hit.id)); pick.className = "pulse-story"; pick.setAttribute("aria-pressed", String(hit.id === article?.id)); pick.append(make("strong", "", hit.title), make("small", "", hit.snippet)); row.append(pick); return row; }));
    if (ready) { ui.count.textContent = `${number(articles)} articles, on this device`; return; }
    ui.get.textContent = busy === "download" ? "Pause" : pack?.state === "partial" ? "Carry on" : "Download"; ui.get.hidden = busy === "prepare" || !pack || packReady(pack);
    ui.size.textContent = pack ? `${sizeText(pack.total)} to download once, and about 175 MB more for the search. Text only, no pictures. The articles are from ${WIKI_DATE}.` : "Wikipedia with no internet needs the installed Athena app.";
    ui.meter.hidden = !busy;
  }

  /** Look at what is here. Resolves when the shelf's state is known. */
  async function refresh() {
    if (!host.native()) { draw(); return; }
    try { const state = await host.invoke("encyclopedia_state"); ready = state?.ready === true; articles = Number.isSafeInteger(state?.articles) ? state.articles : 0; if (!ready) { hits = []; article = null; pack = (await host.packs.list()).find(p => p.id === WIKI_PACK) ?? null; if (state?.downloaded && !busy) void prepare(); } } catch (error) { say(String(error?.message ?? error), "error"); }
    draw();
  }
  async function prepare() {
    busy = "prepare"; draw(); say("Making Wikipedia searchable. This is needed once.");
    try { const channel = host.channel(); channel.onmessage = step => { if (step?.total > 0) { ui.meter.value = step.done / step.total; say(`Making Wikipedia searchable. ${number(step.done)} of ${number(step.total)} articles.`); } }; await host.invoke("encyclopedia_prepare", { onProgress: channel }); busy = ""; say(""); await refresh(); if (ready) { const next = wanted; wanted = null; if (next && root.open) void ask(next); } }
    catch (error) { busy = ""; say(String(error?.message ?? error), "error"); draw(); }
  }
  async function get() {
    if (busy === "download") { await host.packs.pause(); return; } const eta = createEta(); busy = "download"; ui.meter.value = 0; draw(); say("Starting the download…");
    try { pack = await host.packs.download(WIKI_PACK, p => { ui.meter.value = p.done / p.total; say(progressText(p, eta(p))); }); busy = ""; if (packReady(pack)) await prepare(); else { say("Paused. What arrived is kept."); draw(); } }
    catch (error) { busy = ""; say(String(error?.message ?? error), "error"); await refresh(); }
  }

  function hush() { if (talking) { talking = 0; host.hush(); ui.speak.textContent = "Read aloud"; } }
  function show(next) {
    hush(); article = next; ui.title.textContent = next.title; const parts = articleParts(next.text), heads = [];
    ui.words.replaceChildren(...parts.map(part => { const node = make(part.kind === "heading" ? "h4" : "p", part.kind === "item" ? "wiki-item" : "", part.text); if (part.kind === "heading") heads.push(node); return node; }));
    ui.parts.replaceChildren(...heads.slice(0, 12).map(node => button(node.textContent, () => node.scrollIntoView({ behavior: host.motion() ? "smooth" : "auto", block: "start" })))); ui.parts.hidden = heads.length < 2;
    ui.source.textContent = `Simple English Wikipedia, ${WIKI_DATE}. Written by its volunteers, CC BY-SA. It can be out of date or wrong.`; draw(); ui.paper.scrollTop = 0;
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

  ui.form.addEventListener("submit", event => { event.preventDefault(); void ask(ui.field.value); }); ui.get.addEventListener("click", () => void get()); ui.surprise.addEventListener("click", () => void surprise()); ui.speak.addEventListener("click", () => void speak());
  ui.back.addEventListener("click", () => { const id = past.pop(); if (id !== undefined) void read(id, { keep: false }); }); ui.ask.addEventListener("click", () => { if (article) { const { title } = article; root.close(); host.ask(title); } });
  ui.browse.addEventListener("click", () => ui.browse.setAttribute("aria-pressed", String(root.toggleAttribute("data-browse")))); ui.close.addEventListener("click", () => root.close()); root.addEventListener("close", () => { hush(); turn++; });
  ui.starters.replaceChildren(...START.map(words => button(words, () => void ask(words))));

  /** Opens the view. Returns the words that stay in the conversation. */
  async function open({ action = "open", about = "" } = {}) {
    if (!root.open) root.showModal(); say(""); await refresh();
    if (!ready) { wanted = action === "find" ? about : null; return !pack ? "Wikipedia with no internet needs the installed Athena app." : packReady(pack) ? "Wikipedia is here. I'm making it searchable, which takes about a minute the first time." : `I can keep Wikipedia on this device, so I can look things up with no internet. It is ${sizeText(pack.total)}. Press Download when you want it.`; }
    if (action === "find") { await ask(about); return article && hits.length ? `Here is what Wikipedia says about ${article.title}.` : `Wikipedia on this device has nothing on “${about}”.`; }
    if (action === "surprise") { await surprise(); return article ? `Here is one: ${article.title}.` : "I could not open an article."; }
    return action === "download" ? "Wikipedia is already on this device. It works with no internet." : "Wikipedia is open. Everything in it works with no internet.";
  }
  draw(); return Object.freeze({ open, refresh, get isReady() { return ready; } });
}
