/**
 * LAW-1: the Law page. One box for a question, a law or a case; a check of a
 * contract; letters. What the law says comes from law-guide.mjs and the public
 * sources, and her model only puts it in plain words (law-source.mjs guards
 * what it may name). A question can be private, so only the search words shown
 * on the page go out, and nothing asked here is kept but the state.
 */
import { ghostLines } from "./ghost-lines.mjs";
import { NARROW } from "./view-frame.mjs";
import { sureOf } from "./law-talk.mjs";
import { AMENDMENTS, CASES, LAW_NAMES, STATES, TOPICS } from "./law-guide.mjs";
import { NOT_A_LAWYER, OFFICIAL, answerPrompt, caseCite, caseNamed, casePrompt, fileOf, fits, gaveUp, keepSourced, lawCite, parseCase, parseCode, parseCourts, parseLawRequest, parseOpinions, parseRule, parseRules, parseSlip, parseSupreme, placeOf, readCaseReply, searchWords, sourcesFor, stateIn, topicOf, withKnown, written } from "./law-source.mjs";
import { LETTERS, contractPrompt, contractSummary, fillGap, gapsOf, isContract, letterOf, marksOf, readContract, readContractReply, writeLetter } from "./law-papers.mjs";
import { planNow } from "./now-view.mjs";
import { screenInput } from "./aegis-screen.mjs";
import { seatForm, startPage } from "./start-page.mjs";
import { plainTrouble } from "./trouble.mjs";
import { lossWords, unreached } from "./now-reach.mjs";

export const LAW_KEY = "athena.law.v1";
const reasonOf = error => (unreached(error) ? lossWords(error) : plainTrouble(error)).replace(/^Error: /, "").slice(0, 220);
const HELP = [["Free legal aid near you", "https://www.lsc.gov/about-lsc/what-legal-aid/i-need-legal-help"], ["Legal help and forms by state", "https://www.lawhelp.org/"], ["Ask a volunteer lawyer online", "https://abafreelegalanswers.org/"]];

/** The pictures of other pages that fit a topic of the law; every one of them has one (law.test.mjs). */
export const THINGS = Object.freeze({ police: "shelves/lock-shield", sued: "near/paper", eviction: "house/lock", rent: "house/door", debt: "plan/card", credit: "shelves/letter-proof", pay: "shelves/letter-wages", fired: "plan/case", unemployment: "shelves/letter-wages", leave: "signs/body", bought: "shelves/letter-refund",
  small: "shelves/letter-demand", family: "signs/family", will: "signs/license", copyright: "signs/books", speech: "signs/voice", recording: "signs/recorder", status: "signs/world" });

export function createLaw(root, host) {
  const document = root.ownerDocument;
  const ui = Object.fromEntries([...root.querySelectorAll("[data-law]")].map(node => [node.dataset.law, node]));
  const make = (tag, className = "", text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (text, act, className = "") => { const node = make("button", className, text); node.type = "button"; node.addEventListener("click", act); return node; };
  const plain = node => { node.translate = false; return node; };
  const list = (items, tag = "ul") => { const node = make(tag, "law-points"); node.append(...items.map(text => make("li", "", text))); return node; };
  const card = (title, ...inside) => { const node = make("section", "law-card"); if (title) node.append(make("h3", "", title)); node.append(...inside.filter(Boolean)); return node; };
  /** What she says herself stands on a card of her own, apart from the law's and the contract's words. */
  const hers = (title, ...inside) => { const node = card(title, ...inside); node.classList.add("law-hers"); return node; };
  const marked = (node, pieces) => { node.append(...pieces.map(([text, on]) => on ? make("mark", "", text) : text)); return node; };
  const row = (...inside) => { const node = make("div", "law-row"); node.append(...inside.filter(Boolean)); return node; };
  const ASK = "Ask about the law";
  let state = load(), run = 0, back = [], here = null, pending = null, keyed = false, contract = { text: "", name: "" }, letter = { id: "", values: {} };

  function load() { try { const raw = JSON.parse(host.storage()?.getItem(LAW_KEY)); return STATES.includes(raw?.state) ? raw.state : ""; } catch { return ""; } }
  function keep() { try { state ? host.storage()?.setItem(LAW_KEY, JSON.stringify({ state })) : host.storage()?.removeItem(LAW_KEY); } catch { /* It lasts until the app closes. */ } }
  const say = (text, tone = "") => { ui.status.textContent = text; ui.status.dataset.tone = tone; };
  const native = () => host.native(), narrow = () => !!root.ownerDocument.defaultView?.matchMedia?.(NARROW).matches;
  const get = async (kind, query, parse) => parse(await host.feed(kind, query));

  /** Shows one page of the view. `draw` can be called again for "Back". */
  function go(name, title, draw, { fresh = false } = {}) {
    if (!fresh && here) back.push(here);
    // On a phone the arrow is the only way out: the first page and the last three stay on it, however much was read.
    if (back.length > 4 && narrow()) back.splice(1, back.length - 4);
    here = { name, title, draw }; show();
  }
  function show() {
    const mine = ++run; host.stopAsking(mine); host.hush(); pending = null; ui.consent.hidden = true; say("");
    root.dataset.page = here.name; ui.body.setAttribute("aria-label", here.title); ui.back.hidden = !back.length;
    ui.input.placeholder = ASK; ui.body.replaceChildren(); const page = here.name === "home" ? null : make("article", "law-page");
    if (page) ui.body.append(page); here.draw(page, () => mine === run && root.open);
    if (here.name !== "home") seatForm(ui.form, ui.bar);
    ui.title.after(ui.back); ui.body.scrollTop = 0;
  }
  const home = () => { back = []; here = null; go("home", "Law", drawHome, { fresh: true }); };

  /** Runs `task` when looking things up is allowed; asks first where the owner wants that. */
  function allowed(words, task, without) {
    const plan = planNow(words, { permission: host.permission(), native: native() });
    if (!plan.ok) { say(plan.reason, plan.aegis ? "error" : ""); without?.(); return; }
    if (!plan.ask) { void task(); return; }
    pending = task; ui.asks.textContent = `Look this up? ${words ? `“${words}” goes` : "The name of the law or case goes"} to public law sources. Your question itself stays on this device.`; ui.consent.hidden = false; ui.agree.focus();
  }

  // ---- Reading a law or a case ----
  async function loadLaw(id) {
    const law = lawCite(id); if (!law) throw new Error("That is not a law she can look up.");
    if (law.kind === "right") return { ...law, paragraphs: [law.text], source: "Constitution of the United States" };
    return get(law.kind, `${law.title}:${law.section}`, text => law.kind === "rule" ? parseRule(text, law) : parseCode(text, law));
  }
  async function loadCase(found) {
    if (found.cluster && keyed) { try { return await get("opinion", String(found.cluster), text => parseOpinions(text, found)); } catch (error) { if (!found.folder) throw error; } }
    const recent = CASES.find(one => one.cite === found.cite)?.docket; if (recent) return get("slip", recent, text => parseSlip(text, found));
    if (!found.folder) throw new Error("Only CourtListener has the words of this case.");
    const at = `${found.folder}:${found.volume}`, first = `${String(found.page).padStart(4, "0")}-01`, read = file => get("case", `${at}:${file}`, text => parseCase(text, found));
    // A page number can belong to a second case, and then the volume's own list knows the file.
    try { return await read(first); } catch (error) {
      if (unreached(error) || /did not answer|offline|busy/i.test(reasonOf(error))) throw error;
      return read(await get("volume", at, text => fileOf(text, found)));
    }
  }
  /** LAW-LOST-1: what stands where a case, a law or a list did not come: why, the way to try again, and what needs no connection. */
  function lost(error, at) {
    // The source is on the internet too: without a connection nobody is sent there.
    const cut = unreached(error), why = `${reasonOf(error)}${!cut && at ? " You can still read it at the source." : ""}`;
    const page = startPage(document, { picture: cut ? "offline" : "quiet", title: cut ? "No internet right now" : "It did not open", words: why, ask: false, ideas: [
      { title: "Know your rights", line: "Police, rent, debts, pay and more", icon: "law", act: () => { home(); ui.body.querySelector(".law-more")?.scrollIntoView(); } },
      { title: "Check a contract", line: "Find the parts that cost you", icon: "read", act: openContract }, { title: "Write a letter", line: "Deposits, debts, wages, refunds", icon: "mail", act: () => openLetter() }] });
    page.classList.add("law-lost"); page.querySelector(".start-words").setAttribute("role", "alert");
    page.querySelector(".start-ideas").before(row(button("Try again", () => show(), "law-gold"), !cut && at ? at() : null)); return page;
  }
  const sheet = (...inside) => { const node = card(...inside); node.classList.add("law-sheet"); return node; };
  const stands = one => one.now ? (() => { const node = make("p", "law-stands", one.now); return node; })() : null;
  function words(parts) { const node = plain(make("div", "law-words")); node.append(...parts.map(text => make("p", "", text))); return node; }

  function openLaw(id) {
    const law = lawCite(id); if (!law) return;
    go("read", written(law), (page, still) => {
      const wait = make("p", "law-wait", "Opening it…"); page.append(make("h2", "law-name", written(law)), wait);
      const at = () => button("Read it at the source", () => host.page(law.url, written(law)));
      const load = async () => {
        try {
          const got = await loadLaw(id); if (!still()) return;
          const told = make("div", "law-told"), explain = button("Explain it in plain words", () => void tell(got), "law-gold");
          async function tell(got) {
            explain.disabled = true; told.replaceChildren(...reading("She is reading it…"));
            const reply = await ask(`Explain this law of the United States to someone with no legal training. Use only its text. Name no other law or case.\n\n${written(got)}, ${got.heading}\n${got.paragraphs.join("\n").slice(0, 6500)}\n\nFirst say in one sentence what it does. Then give the most important rules as three to five short points, each on its own line beginning with "- ". Use everyday words.`, still);
            if (!still()) return; explain.disabled = false;
            if (reply === null) return told.replaceChildren(make("p", "law-wait", "Her brain is not loaded yet. Try again in a moment."));
            const safe = keepSourced(reply, sourcesFor(null, [got], []), got.paragraphs.join("\n"));
            explain.hidden = true; told.replaceChildren(hers("In plain words", ...inWords(safe.text), aloud(safe.text)));
          }
          page.replaceChildren(plain(make("h2", "law-name", got.heading)), plain(make("p", "law-cite", `${written(got)} · ${got.source}`)), row(explain, at()), told, sheet("The law itself", words(got.paragraphs)));
        } catch (error) { if (still()) page.replaceChildren(make("h2", "law-name", written(law)), LAW_NAMES[law.id] ? plain(make("p", "law-lead", LAW_NAMES[law.id])) : "", lost(error, at)); }
      };
      if (law.kind === "right") void load(); else allowed("", load, () => { wait.remove(); page.append(row(at())); });
    });
    return written(law);
  }

  /** What she is doing, and lines that write themselves until her words are there. */
  const reading = words => [make("p", "law-wait", words), ghostLines(document, "few")];
  function openCase(found, done) {
    go("read", "Court case", (page, still) => {
      const wait = make("p", "law-wait", "Opening it…"), name = found.name ?? found.cite, cite = `${[found.cite, found.court, found.year].filter(Boolean).join(" · ")}`;
      page.append(plain(make("h2", "law-name", name)), plain(make("p", "law-cite", cite)), found.line ? make("p", "law-lead", found.line) : "", stands(found) ?? "", wait);
      const at = () => button("Read it at the source", () => host.page(found.url ?? placeOf(found), name));
      const load = async () => {
        try {
          const got = await loadCase(found); if (!still()) return;
          const told = make("div", "law-told"), explain = button("Explain this case", () => void tell(), "law-gold");
          async function tell() {
            explain.disabled = true; told.replaceChildren(...reading("She is reading the opinion…"));
            const reply = await ask(casePrompt(got), still); if (!still()) return; explain.disabled = false;
            const parts = reply === null ? null : readCaseReply(keepSourced(reply, sourcesFor(null, [], [got]), got.parts.flatMap(part => part.paragraphs).join("\n")).text);
            if (!parts) return told.replaceChildren(make("p", "law-wait", reply === null ? "Her brain is not loaded yet. Try again in a moment." : "She could not put this one in plain words. Press the button to try once more."));
            const facts = make("dl", "law-parts"); for (const part of parts) facts.append(make("dt", "", part.label), make("dd", "", part.words));
            explain.hidden = true; told.replaceChildren(hers("In plain words", facts, aloud(parts.map(part => `${part.label}. ${part.words}`).join(" ")), make("p", "law-note", got.parts[0].kind === "summary" ? "She read the summary that the Court's reporter wrote. Her words can miss something, so the full opinion is below." : "She read the start and the end of the court's opinion. Her words can miss something, so the full opinion is below.")));
            done?.(`**${got.name}** (${got.cite}, ${got.year})${got.line ? `: ${got.line}${got.now ? ` ${got.now}` : ""}` : ""}\n\n${parts.map(part => `**${part.label}:** ${part.words}`).join("\n\n")}\n\n[Read the case](${got.url})`); done = null;
          }
          page.replaceChildren(...[plain(make("h2", "law-name", got.name)), plain(make("p", "law-cite", [got.cite, got.court, got.year].filter(Boolean).join(" · "))), got.line ? make("p", "law-lead", got.line) : null, stands(got) ?? make("p", "law-note", "Later cases can change or undo a ruling. Before you rely on it, check at the source whether it still stands."), row(explain, at()), told].filter(Boolean));
          for (const part of got.parts) { const more = make("details", "law-card law-sheet law-opinion"), head = make("summary", "", part.title); if (part.by) head.append(plain(make("small", "", part.by))); more.append(head, words(part.paragraphs)); more.open = part === got.parts[0]; page.append(more); }
          page.append(make("p", "law-note", `From ${got.source}.`)); if (done) void tell();
        } catch (error) { if (still()) wait.replaceWith(lost(error, at)); }
      };
      allowed(name, load, () => { wait.remove(); page.append(row(at())); });
    });
    return found;
  }

  // ---- Her words ----
  /** One question to her model. Null when it is not there; waits while she is busy with something else. */
  async function ask(prompt, still) {
    for (let tries = 0; still() && tries < 90; tries++) {
      if (!host.modelReady()) return null;
      let reply; try { reply = await host.ask(prompt); } catch { return null; }
      if (reply !== null) return reply; await host.wait(700);
    }
    return null;
  }
  const aloud = text => { const node = button("Read aloud", () => void host.speak(text.replace(/\[\d+\]/g, ""))); return row(node); };
  /** Paragraphs and points, with a press on a number leading to its source. */
  function inWords(text, sources = []) {
    const out = []; let points = null;
    const fill = (node, words) => { for (const piece of words.split(/(\[\d+\])/)) { const at = /^\[(\d+)\]$/.exec(piece), one = at && sources.find(item => item.number === Number(at[1])); if (one) { const mark = button(at[1], () => openSource(one), "law-mark"); mark.setAttribute("aria-label", `Source ${at[1]}: ${one.name}`); node.append(mark); } else if (!at) node.append(piece); } return node; };
    for (const part of text.split(/\n+/).map(one => one.trim()).filter(Boolean)) { const point = /^(?:[-•*]|\d+\.)\s+(.*)$/.exec(part); if (point) { if (!points) out.push(points = make("ul", "law-points")); points.append(fill(make("li"), point[1])); } else { points = null; out.push(fill(make("p"), part)); } }
    return out;
  }
  function openSource(one) { if (one.kind === "law") openLaw(one.item.kind === "right" ? `const ${one.item.number}` : one.item.id); else if (one.kind === "case") openCase(one.item); else host.page(one.url, one.title); }
  const sourceRow = one => { const node = button("", () => openSource(one), "law-source"); if (one.number) node.append(plain(make("b", "", String(one.number)))); else if (one.year) node.append(plain(make("b", "law-year", String(one.year)))); const text = make("span"); text.append(plain(make("strong", "", one.kind === "page" ? one.title : one.name)), plain(make("small", "", one.kind === "page" ? one.name : one.title))); if (one.kind === "case" && one.words) text.append(make("small", "law-line", one.words)); node.append(text); return node; };

  // ---- A question ----
  async function statePages(topic, question, about = "") {
    if (!host.search || !state && topic) return [];
    const words = `${state ? `${state} ` : ""}${about || searchWords(question, topic)} law`;
    let hits = []; try { hits = (await host.search(words)).filter(hit => OFFICIAL(hit.url)).slice(0, 3); } catch { return []; }
    return Promise.all(hits.map(async (hit, at) => { if (at) return hit; try { const got = await host.readPage(hit.url); return { ...hit, words: passage(String(got?.text ?? ""), `${searchWords(question, topic)} ${question}`) }; } catch { return hit; } }));
  }
  /** The part of a long page that has the most of the words asked about. */
  function passage(text, about) {
    const want = new Set((about.toLowerCase().match(/[a-z]{4,}/g) ?? []).map(one => one.replace(/s$/, ""))), parts = text.split(/\n+/).map(one => one.trim()).filter(one => one.length > 60);
    return parts.map((part, at) => [at, part, (part.toLowerCase().match(/[a-z]{4,}/g) ?? []).filter(one => want.has(one.replace(/s$/, ""))).length / Math.sqrt(part.length)]).sort((a, b) => b[2] - a[2]).slice(0, 3).sort((a, b) => a[0] - b[0]).map(one => one[1]).join(" ").slice(0, 1200);
  }
  /** What to know on the left and where to go from there on the right; under each other where there is no room. */
  function sides(page, title) { const main = make("div", "law-main"), side = make("div", "law-side"); page.append(make("h2", "law-name", title), main, side); return [main, side]; }
  /** LAW-TALK-1: a question after another one comes with what it was about: `topic`, the question `before`, and a `note` that stands for sure. */
  function answer(question, done, { topic: about = "", before = "", note: sure = "", state: given = "" } = {}) {
    const named = given || stateIn(question); if (named) { state = named; keep(); fillStates(); }
    const topic = TOPICS.find(one => one.id === about) ?? topicOf(question);
    go("answer", topic?.title ?? "Your question", (page, still) => {
      const told = hers("In short", ...reading("She is looking it up…")), from = card("Where it is written"), shown = make("div", "law-list"); from.append(shown); from.hidden = true;
      const [main, side] = sides(page, question); main.append(told);
      if (topic) main.append(card("What is certain", list(sure ? [sure, ...topic.sure] : topic.sure)), card("What to do now", list(topic.now, "ol")), card(state ? `This depends on ${state}` : "This depends on your state", make("p", "", topic.state), state ? null : make("p", "law-note", "Choose your state at the top, and she looks for its own rules too.")));
      side.append(from);
      if (topic?.letters.length) side.append(card("A letter for this", row(...topic.letters.map(id => button(letterOf(id).title, () => openLetter(id))))));
      side.append(helpCard());
      let sources = [];
      const finish = async note => {
        if (!still()) return; if (sources.length) { shown.replaceChildren(...sources.map(sourceRow)); from.hidden = false; }
        told.replaceChildren(make("h3", "", "In short"), ...reading("She is putting it in plain words…"));
        // With nothing to lean on, her model makes the law up. So then she says that she found nothing.
        const reply = topic || sources.length ? await ask(answerPrompt(before ? `${before} Now they ask: ${question}` : question, { topic: sure && topic ? { ...topic, sure: [sure, ...topic.sure] } : topic, state, sources }), still) : null; if (!still()) return;
        const safe = reply === null ? null : keepSourced(reply, sources), text = !topic && gaveUp(safe?.text ?? "") ? "" : safe?.text;
        const fallback = sure ? state ? `I found no more about it for ${state}.` : "" : topic ? topic.sure.join(" ") : sources.length && !gaveUp(safe?.text ?? "") ? "She could not put this in plain words. The sources below are the place to look." : state ? "I found no law or official page that answers this, so I won't guess. Try it in other words, or ask a lawyer." : "I found no law or official page that answers this, so I won't guess. Choose your state at the top and ask again, or ask a lawyer.";
        told.replaceChildren(...[make("h3", "", "In short"), ...inWords(text || fallback, sources), note ? make("p", "law-note", note) : null, safe?.dropped ? make("p", "law-note", "She left out a line that named a law or case she could not check.") : null, aloud(text || fallback)].filter(Boolean));
        const plainText = text || fallback; done?.(`${sure ? `${sure}\n\n` : ""}${plainText}${sources.length ? `\n\n${sources.map(one => `[${one.number}] [${one.kind === "page" ? one.title : one.name}](${one.url})${one.kind === "page" || !one.title ? "" : `, ${one.title}`}`).join("  \n")}` : ""}\n\n${NOT_A_LAWYER}`); done = null;
        if (host.autoSpeak()) void host.speak(plainText.replace(/\[\d+\]/g, ""));
      };
      const search = searchWords(question, topic), builtIn = () => [topic?.laws.map(lawCite).filter(law => law?.kind === "right") ?? [], topic?.cases.map(caseNamed).filter(Boolean).map(one => withKnown({ ...caseCite(one.cite), name: one.name, year: one.year, court: "U.S. Supreme Court", url: placeOf(caseCite(one.cite)) })) ?? []];
      const look = async () => {
        const [rights, cases] = builtIn();
        const [laws, rules, found, pages] = await Promise.all([
          Promise.all((topic?.laws ?? []).filter(id => lawCite(id)?.kind !== "right").map(id => loadLaw(id).catch(() => ({ ...lawCite(id), heading: "" })))),
          topic || !search ? [] : get("rules", search, text => parseRules(text, 8).filter(one => fits(search, one)).slice(0, 3)).catch(() => []),
          topic || !search ? [] : Promise.race([findCases(search), host.wait(20000).then(() => [])]).then(got => got.filter(one => fits(search, one)).slice(0, 3)).catch(() => []),
          statePages(topic, question)]);
        if (!still()) return; sources = sourcesFor(topic, [...rights, ...laws, ...rules], [...cases, ...found], pages);
        await finish(!laws.length && !rules.length && !pages.length && !cases.length && !found.length ? "None of the law sources answered, so this is only what she knows without them." : state && !pages.length ? `She found no official page about this for ${state}. Look at the website of its courts or its attorney general.` : "");
      };
      const without = () => { const [rights, cases] = builtIn(); sources = sourcesFor(topic, [...rights, ...(topic?.laws ?? []).map(lawCite).filter(law => law.kind !== "right")], cases); void finish("Nothing was looked up."); };
      allowed(`${state && search ? `${state} ` : ""}${search}`, look, without);
    });
    return topic;
  }
  const helpCard = () => card("Talk to a real lawyer", make("p", "", "For anything with a deadline, a court date, a lot of money, a child or a criminal charge, get a lawyer. Free help exists."), row(...HELP.map(([name, url]) => button(name, () => host.page(url, name)))));

  // ---- Cases ----
  async function findCases(words) { if (keyed) { try { return await get("courts", words, parseCourts); } catch (error) { if (reasonOf(error) === "NO_KEY") keyed = false; else say(reasonOf(error)); } } return get("supreme", words, parseSupreme); }
  function cases(about = "", done) {
    go("cases", "Court cases", (page, still) => {
      const shown = make("div", "law-list law-pairs"), note = make("p", "law-wait"), keys = keyCard(); ui.input.placeholder = "A subject, a name or a citation";
      page.append(make("h2", "law-name", about ? `Cases about ${about}` : "Court cases"), note, shown);
      const asRow = one => sourceRow({ kind: "case", name: one.name, year: one.year, title: [one.cite, one.court].filter(Boolean).join(" · "), words: `${one.line || one.about || ""}${one.now ? ` ${one.now}` : ""}`, item: one, url: one.url });
      if (!about) { note.textContent = "Type a subject, a name or a citation at the top, or open one that changed the country."; shown.append(...CASES.filter(one => ["Miranda v. Arizona", "Brown v. Board of Education", "Gideon v. Wainwright", "Riley v. California", "Tinker v. Des Moines", "Marbury v. Madison", "Loving v. Virginia", "New York Times v. Sullivan"].includes(one.name)).map(one => asRow(withKnown({ ...caseCite(one.cite), name: one.name, year: one.year, court: "U.S. Supreme Court", url: placeOf(caseCite(one.cite)) })))); }
      else {
        note.textContent = "She is looking. The Library of Congress can take half a minute."; const words = searchWords(about, null) || about.slice(0, 80);
        allowed(words, async () => {
          try {
            const found = await findCases(words); if (!still()) return;
            note.textContent = found.length ? keyed ? "From courts all over the United States, by CourtListener." : "From the Supreme Court, by the Library of Congress." : "No case came up. Try fewer or other words.";
            shown.replaceChildren(...found.map(asRow));
            done?.(found.length ? `${found.length === 1 ? "I found one case" : `I found ${found.length} cases`} about ${about}:\n\n${found.map(one => `- [${one.name}](${one.url}), ${one.cite}${one.year ? ` (${one.year})` : ""}${one.now ? `. ${one.now}` : ""}`).join("\n")}\n\nOpen one on the Law page and I explain it.` : `No case came up about ${about}. Try fewer or other words.`); done = null;
          } catch (error) { if (still()) { note.replaceWith(lost(error)); keys.hidden = unreached(error); } }
        }, () => { note.textContent = "Nothing was looked up."; });
      }
      page.append(keys);
    });
  }
  function keyCard() {
    const box = card("Cases from every court"), draw = (problem = "") => {
      box.replaceChildren(make("h3", "", "Cases from every court"));
      if (keyed) return box.append(make("p", "", "She searches state and federal courts through CourtListener with your token."), row(button("Remove the token", async () => { try { await host.key("unlink"); keyed = false; draw(); } catch (error) { draw(reasonOf(error)); } })));
      const form = make("form", "law-key"), input = make("input"), save = make("button", "", "Save token"); input.type = "password"; input.autocomplete = "off"; input.required = true; input.maxLength = 80; input.setAttribute("aria-label", "CourtListener token"); input.placeholder = "CourtListener token"; save.type = "submit"; form.append(input, save);
      form.addEventListener("submit", async event => { event.preventDefault(); const token = input.value; input.value = ""; save.disabled = true; try { await host.key("link", { token }); keyed = true; draw(); } catch (error) { draw(reasonOf(error)); } });
      box.append(make("p", "", "Without a token she searches the Supreme Court, and opens any case whose citation you give her. State and federal courts are in CourtListener, which is free and run by a nonprofit, but asks for an account."), row(button("Get a free token", () => host.page("https://www.courtlistener.com/profile/api-token/", "CourtListener"))), form, make("p", "law-note", "The token stays on this device. Her model and the chat never see it."));
      if (problem) { const said = make("p", "law-stands", problem); said.setAttribute("role", "alert"); box.append(said); }
    };
    draw(); return box;
  }

  // ---- A contract ----
  function openContract() {
    go("contract", "Check a contract", page => {
      const box = make("textarea", "law-paper law-sheet"), out = make("div", "law-found"); box.value = contract.text; box.maxLength = 400_000; box.placeholder = "Paste the contract here"; box.setAttribute("aria-label", "Text of the contract"); box.spellcheck = false; plain(box);
      const clear = button("Clear", () => { contract = { text: "", name: "" }; box.value = ""; box.rows = 9; out.replaceChildren(); clear.hidden = true; box.focus(); }); clear.hidden = !box.value; box.addEventListener("input", () => { clear.hidden = !box.value; });
      const check = () => { contract.text = box.value; if (!isContract(box.value)) { out.replaceChildren(make("p", "law-wait", "Paste the whole contract, or choose its file.")); return; } read(); };
      // Once it is read, what she found comes first and the text takes less room.
      const read = () => { box.rows = 4; drawFound(out); }; box.rows = 9;
      page.append(make("h2", "law-name", "Check a contract"), make("p", "law-lead", "She looks for the parts that cost people money or rights, and shows them in the contract's own words. It stays on this device."), box, row(button("Check it", check, "law-gold"), button("Choose a file", () => ui.file.click()), clear), out);
      if (isContract(contract.text)) read();
    });
  }
  function drawFound(out) {
    const got = readContract(contract.text), facts = [...got.money, ...got.dates];
    const parts = got.found.map(({ clause, quotes }) => { const node = card(clause.title, make("p", "", clause.means), ...quotes.map(text => plain(marked(make("blockquote"), marksOf(text, clause.words)))), make("p", "law-ask", `Ask: ${clause.ask}`)); node.dataset.level = clause.level; return node; });
    const group = (level, title) => { const mine = parts.filter((_, at) => got.found[at].clause.level === level), pairs = make("div", "law-pairs"); pairs.append(...mine); return mine.length ? [make("h3", "law-group", title), pairs] : []; };
    const form = make("form", "law-key"), input = make("input"), send = make("button", "", "Ask"), said = make("div", "law-told"); input.required = true; input.maxLength = 300; input.placeholder = "Can I leave early?"; input.setAttribute("aria-label", "Ask about this contract"); send.type = "submit"; form.append(input, send);
    form.addEventListener("submit", async event => {
      event.preventDefault(); const mine = run, still = () => mine === run && root.open; send.disabled = true; said.replaceChildren(...reading("She is reading it…"));
      const part = contract.text.length < 9000 ? contract.text : passageOf(contract.text, input.value), reply = await ask(contractPrompt(input.value, part), still); if (!still()) return; send.disabled = false;
      if (reply === null) return said.replaceChildren(make("p", "law-wait", "Her brain is not loaded yet. Try again in a moment."));
      const read = readContractReply(keepSourced(reply, [{ kind: "law", number: 0, words: contract.text, item: { id: "" } }]).text, contract.text);
      said.replaceChildren(...[make("p", "", read.words), read.quote ? plain(make("blockquote", "", read.quote)) : make("p", "law-note", "She named no line of the contract for this, so check it yourself.")]);
    });
    out.replaceChildren(hers("What stands out", make("p", "", contractSummary(got))), ...group(2, "Worth a question before you sign"), ...group(1, "Good to know"), ...(facts.length ? [card("Amounts and dates in it", (() => { const node = make("dl", "law-facts"); for (const one of facts) node.append(plain(make("dt", "", one.value)), plain(make("dd", "", one.words))); return node; })())] : []), card("Ask about this contract", form, said), make("p", "law-note", "This finds common clauses by their words. It can miss one, and it does not say whether a clause is valid in your state."));
  }
  /** Of a long contract, the pieces that share the most words with the question, in order. */
  function passageOf(text, question) {
    const parts = text.match(/[^]{1,1400}(?:\n|\. |$)/g) ?? [], want = new Set((question.toLowerCase().match(/[a-z]{4,}/g) ?? []));
    if (/leave|early|end|cancel|quit|move out/i.test(question)) for (const one of ["terminate", "termination", "notice", "cancel", "term"]) want.add(one);
    return parts.map((part, at) => [at, part, (part.toLowerCase().match(/[a-z]{4,}/g) ?? []).filter(one => want.has(one)).length]).sort((a, b) => b[2] - a[2]).slice(0, 6).sort((a, b) => a[0] - b[0]).map(one => one[1]).join("\n");
  }
  async function takeFile(file) {
    say(`Opening ${file.name}…`);
    try { const got = await host.read(file); contract = { text: got, name: file.name }; if (!isContract(got)) throw new Error("There is too little text in that file for a contract. Choose the whole contract."); say(""); back = back.filter(one => one.name !== "contract"); if (here?.name === "contract") show(); else openContract(); }
    catch (error) { say(reasonOf(error), "error"); }
  }

  // ---- Letters ----
  function openLetter(id = "") {
    go("letter", "Write a letter", page => {
      letter.id = id;
      if (!id) { page.append(make("h2", "law-name", "Write a letter"), make("p", "law-lead", "A clear letter settles many things before a court does. Pick one and fill in your facts."), (() => { const node = make("div", "law-picks"); node.append(...LETTERS.map(one => {
        // LETTERS-3D-1: the letter itself, small, with its gaps in gold, and the thing it is about.
        const pick = button("", () => openLetter(one.id), "law-pick"), sheet = plain(make("span", "law-mini")), thing = make("img"), text = make("span", "law-title"); sheet.setAttribute("aria-hidden", "true");
        sheet.append(...gapsOf(one, writeLetter(one, letter.values, new Intl.DateTimeFormat("en-US", { dateStyle: "long" }).format(host.now()))).map(([words, gap]) => gap ? make("mark", "", words) : words));
        thing.src = `./assets/shelves/letter-${one.id}.webp`; thing.alt = ""; thing.decoding = "async"; text.append(make("strong", "", one.title), make("small", "", one.line)); pick.append(sheet, thing, text); return pick; })); return node; })()); return; }
      const kind = letterOf(id), form = make("div", "law-fields"), paper = make("textarea", "law-letter"), under = plain(make("div", "law-under")), sheetOf = make("div", "law-sheet law-letter-sheet"); paper.spellcheck = false; under.setAttribute("aria-hidden", "true"); sheetOf.append(under, paper); paper.setAttribute("aria-label", "The letter"); plain(paper);
      const day = new Intl.DateTimeFormat("en-US", { dateStyle: "long" }).format(host.now()); let own = false;
      // A textarea cannot mark words, so the same text lies under it, line for line, with its gaps in gold. It also gives the sheet its height.
      const light = (at = "") => { under.replaceChildren(...gapsOf(kind, paper.value).map(([text, id]) => { if (!id) return text; const gap = make("mark", "", text); gap.dataset.at = id === at ? "true" : "false"; return gap; }), "\n"); };
      const fill = at => { if (!own) paper.value = writeLetter(kind, letter.values, day); light(at); };
      for (const field of kind.fields) { const label = make("label"), input = make(field.long ? "textarea" : "input"); if (field.long) input.rows = 3; input.maxLength = field.long ? 1500 : 200; input.placeholder = field.hint; input.value = letter.values[field.id] ?? ""; const tell = () => { label.dataset.done = input.value.trim() ? "true" : "false"; }; tell();
        input.addEventListener("input", () => { letter.values[field.id] = input.value; tell(); fill(field.id); }); input.addEventListener("focus", () => light(field.id)); input.addEventListener("blur", () => light());
        input.addEventListener("change", () => { if (own) { paper.value = fillGap(field, paper.value, input.value); light(); } });
        label.append(plain(make("span", "", field.label)), input); form.append(label); }
      paper.addEventListener("input", () => { own = true; light(); }); fill();
      const save = button("Save as Word", async () => { save.disabled = true; try { const name = await host.saveWord(kind.title, paper.value); say(name ? `Saved ${name}.` : "Not saved."); } catch (error) { say(`The file could not be saved. ${reasonOf(error)}`, "error"); } save.disabled = false; }, "law-gold");
      const side = make("div", "law-sides"), after = make("div", "law-after");
      after.append(row(save, button("Copy", async () => { await host.copy(paper.value); say("Copied."); })), make("p", "law-note", "Send it so that you can prove it arrived, such as by certified mail, and keep a copy. Signing is up to you: she sends nothing."),
        ...(kind.cites.length ? [card("The law behind it", row(...kind.cites.map(one => button(written(lawCite(one)), () => openLaw(one)))))] : [])); side.append(form, sheetOf, after);
      page.append(make("h2", "law-name", kind.title), make("p", "law-lead", "Fill in your facts. What is still missing is gold in the letter, and you can change any word of it."), side);
    });
  }

  /** LAW-3D-1: the 3D thing of a topic, beside its name here and over its own page. */
  const thingOf = id => { const node = make("i", "law-thing"); node.style.setProperty("--thing", `url(./assets/${THINGS[id]}.webp)`); node.setAttribute("aria-hidden", "true"); return node; };

  // ---- The first page ----
  function drawHome() {
    const topics = make("div", "law-topics"); topics.append(...TOPICS.map(one => { const node = button(one.title, () => topicPage(one)); node.prepend(thingOf(one.id)); return node; }));
    const more = make("section", "law-more"); more.append(make("h3", "", "Know your rights"), topics, make("p", "law-note", "For the law of the United States."));
    const page = startPage(document, { picture: "law", title: "Ask about the law", words: "She looks it up in the real laws and court cases, and says it in plain words.", ideas: [
      { title: "Read a court case", line: "Miranda, Roe, Brown and more", icon: "books", act: () => cases() },
      { title: "Check a contract", line: "Find the parts that cost you", icon: "read", act: openContract },
      { title: "Write a letter", line: "Deposits, debts, wages, refunds", icon: "mail", act: () => openLetter() },
    ], more: [more] });
    ui.body.append(page); seatForm(ui.form, ui.bar, page);
  }
  function topicPage(topic) {
    go("answer", topic.title, page => {
      const [main, side] = sides(page, topic.title); page.querySelector(".law-name")?.prepend(thingOf(topic.id)); main.append(card("What is certain", list(topic.sure)), card("What to do now", list(topic.now, "ol")), card(state ? `This depends on ${state}` : "This depends on your state", make("p", "", topic.state)));
      const laws = topic.laws.map(lawCite), known = topic.cases.map(caseNamed).map(one => withKnown({ ...caseCite(one.cite), name: one.name, year: one.year, court: "U.S. Supreme Court", url: placeOf(caseCite(one.cite)) }));
      const from = sourcesFor(topic, laws, known).map(one => ({ ...one, number: 0 })); if (from.length) { const shown = make("div", "law-list"); shown.append(...from.map(sourceRow)); side.append(card("Where it is written", shown)); }
      if (topic.letters.length) side.append(card("A letter for this", row(...topic.letters.map(id => button(letterOf(id).title, () => openLetter(id)))))); side.append(helpCard());
    });
  }
  function fillStates() { ui.state.value = state; }

  /** Opens for one request. Returns what the chat says at once; `done` brings the answer later. */
  function open(request = { do: "open" }, { done } = {}) {
    if (!root.open) root.showModal(); back = []; here = null; fillStates();
    if (native()) void host.key("status").then(on => { keyed = on === true; }, () => {});
    drawBase(); const start = () => { home(); };
    switch (request.do) {
      case "ask": start(); request.note ??= sureOf(request.topic ?? topicOf(request.question)?.id, request.question) || undefined; answer(request.question, done, request); return request.note ? `${request.note}\n\nI'm looking for the rule${state ? ` in ${state}` : ""} on the Law page.` : "I'm looking that up on the Law page.";
      case "case": { const found = caseCite(request.cite), known = CASES.find(one => one.cite === found?.cite); start(); if (!found) return "Which case do you mean?"; openCase(withKnown({ ...found, name: known?.name, year: known?.year, court: found.folder === "us" ? "U.S. Supreme Court" : "", url: placeOf(found) }), done); return known ? `**${known.name}** (${known.cite}, ${known.year}): ${known.line}${known.now ? ` ${known.now}` : ""}\n\nI opened it on the Law page.` : `I'm opening ${found.cite} on the Law page.`; }
      case "law": { start(); const name = openLaw(request.law), law = lawCite(request.law); return law.kind === "right" ? `**${law.heading}:** ${AMENDMENTS[law.number]}` : `I'm opening ${name} on the Law page.`; }
      case "cases": start(); cases(request.about, done); return `I'm looking for cases about ${request.about}.`;
      case "contract": start(); if (request.text) contract = { text: request.text, name: request.name ?? "" }; openContract(); return isContract(contract.text) ? `${contractSummary(readContract(contract.text))} The parts are on the Law page, in the contract's own words. ${NOT_A_LAWYER}` : "Paste the contract on the Law page, or choose its file, and I'll point out what to watch for.";
      case "letter": start(); openLetter(request.letter); return `I opened the letter “${letterOf(request.letter).title}”. Fill in your facts, and it is ready to copy or save.`;
      default: start(); return "The Law page is open. Ask a question, read a court case, check a contract or write a letter.";
    }
  }
  function drawBase() { ui.note.textContent = NOT_A_LAWYER; }

  ui.state.append(...["", ...STATES].map(name => { const node = make("option", "", name || "Your state"); node.value = name; if (name) node.translate = false; return node; })); fillStates();
  ui.state.addEventListener("change", () => { state = STATES.includes(ui.state.value) ? ui.state.value : ""; keep(); if (here?.name === "answer") show(); });
  ui.form.addEventListener("submit", event => {
    event.preventDefault(); const typed = ui.input.value.trim().slice(0, 500); if (!typed) return;
    if (screenInput(typed).length) return say("Aegis stopped those words. They look like a password or key.", "error");
    ui.input.value = ""; const request = parseLawRequest(typed);
    if (request?.do === "case") { const found = caseCite(request.cite), known = CASES.find(one => one.cite === found.cite); openCase(withKnown({ ...found, name: known?.name, year: known?.year, court: found.folder === "us" ? "U.S. Supreme Court" : "", url: placeOf(found) })); }
    else if (request?.do === "law") openLaw(request.law); else if (request?.do === "contract") openContract(); else if (request?.do === "letter") openLetter(request.letter);
    // On the page of cases a few words are a subject to look for. A whole question is still a question.
    else if (request?.do === "cases" || here?.name === "cases" && request?.do !== "ask" && !/\?$|^(?:can|could|may|must|do|does|did|is|are|what|when|how|who|why|should|will)\s/i.test(typed)) cases(request?.about ?? typed); else answer(typed);
  });
  ui.agree.addEventListener("click", () => { const task = pending; pending = null; ui.consent.hidden = true; if (task) void task(); });
  ui.back.addEventListener("click", () => { here = back.pop() ?? here; show(); });
  ui.file.addEventListener("change", () => { const file = ui.file.files[0]; ui.file.value = ""; if (file) void takeFile(file); });
  ui.close.addEventListener("click", () => root.close());
  root.addEventListener("close", () => { run++; host.stopAsking(); host.hush(); contract = { text: "", name: "" }; letter = { id: "", values: {} }; back = []; here = null; ui.input.value = ""; ui.body.replaceChildren(); });
  return Object.freeze({ open, forget() { state = ""; keyed = false; contract = { text: "", name: "" }; letter = { id: "", values: {} }; keep(); fillStates(); if (root.open) home(); }, get isOpen() { return root.open; }, get state() { return state; } });
}
