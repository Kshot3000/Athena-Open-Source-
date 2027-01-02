/**
 * LONG-JOBS-1: works through an approved plan. AGENT-TEAM-1: a helper per
 * question. They search and read side by side, a few at a time, and take
 * turns with the model; then the checker reads each answer (job-team.mjs).
 *
 * She shares one model with the conversation, so a job only thinks while
 * the model is free, and gives it back the moment the owner writes. A step
 * that was interrupted is simply done again. What leaves this device is the
 * approved searches and requests for the pages they returned, nothing else.
 * RESEARCH-DEEPER-1: with "Dig deeper" ticked, one round of up to three
 * follow-up searches of hers comes on top (followUps in jobs.mjs).
 */
import { gateToolCall } from "./tool-layer.mjs";
import { pickPassages, readyWords } from "./document-passages.mjs";
import { createTurns } from "./model-turn.mjs";
import { screenInput } from "./aegis-screen.mjs";
import { looksSecret } from "./athena-memory.mjs";
import { checkPrompt, fixPrompt, parseCheck, stillThere } from "./job-team.mjs";
import { REFUSED, fits, webSearchUrl, wikipediaHits, wikipediaSearchUrl } from "./search-service.mjs";
import { JOB_LIMITS, addQuestion, approvePlan, changePlan, digPrompt, followUps, gaps, makeJob, nameSources, notesPrompt, pageProblem, parsePlan, planPrompt, readCites, roomToDig, searchProblem, standardPlan, summaryPrompt, topicProblem, unmatchedFigures } from "./jobs.mjs";

export { fits, webSearchUrl, wikipediaHits, wikipediaSearchUrl };
const STOPPED = Symbol("stopped");
const BETWEEN = 2500;    // milliseconds between two searches
const LATER = 35 * 60_000, LOOK = 30_000; // how long the search service is left alone, and how often the clock is read
const OUT_AT_ONCE = 3;   // helpers on the web at the same time
const words = error => String(error?.message ?? error);
const safe = text => !screenInput(text).length && !looksSecret(text);

/**
 * @param host {ask(prompt,{level}), cancelAsk(), idle(), waiting(), fetchText(url), readPage(url), hits(html,url),
 *   permission(), permissions(), rests(), room(), save(jobs), changed(), finished(job,{same}), wait(ms), now(), id()}
 */
export function createJobRunner(host, jobs = []) {
  let working = null;
  const changed = (save = true) => { if (save) host.save(jobs); host.changed(); };
  // `run` is one spell of work: helpers still out from an earlier one give up.
  const live = (job, run) => { if ((job.state !== "running" && job.state !== "planning") || (run && run !== working)) throw STOPPED; };

  const turns = createTurns(host, { live, stopped: STOPPED, changed: () => changed(false) }), { think } = turns;
  const allowed = url => gateToolCall("web-fetch", { url }, host.permissions()).decision !== "deny";

  // A search engine turns away whoever asks several things at once, so the
  // helpers take turns there and pause in between. Reading goes side by side.
  let line = Promise.resolve();
  function inLine(work) { const mine = line.then(work); line = mine.catch(() => {}).then(() => host.wait(BETWEEN)); return mine; }
  const find = search => inLine(() => look(search));
  async function look(search) {
    // The plan was checked when it was approved; check again as it leaves.
    if (searchProblem(search)) throw new Error("Aegis stopped this search.");
    let reason = "", again = false;
    const web = [webSearchUrl(search), host.hits], wiki = [wikipediaSearchUrl(search), raw => wikipediaHits(raw).filter(hit => fits(search, hit))];
    for (const [address, read] of [web, web, wiki]) {
      // A refusal is an answer: she does not ask that service again.
      if (address === web[0] && reason === REFUSED) continue;
      if (address === web[0] && again) await host.wait(BETWEEN * 2);
      again = true;
      if (!allowed(address)) throw new Error("Web access was turned off in Tool permissions.");
      try {
        const hits = read(await host.fetchText(address), address).filter(hit => safe(`${hit.title}\n${hit.snippet}`));
        if (hits.length) return hits;
        reason ||= "Nothing came back for this search.";
      } catch (error) { if (reason !== REFUSED) reason = words(error); }
    }
    throw new Error(/fetch failed|could not resolve/i.test(reason) ? "I could not reach the internet." : reason);
  }

  /** One helper's trip: search, open pages, and bring back what bears on the question. */
  async function gather(job, part, run) {
    live(job, run);
    if (part.page) return given(job, part, run);
    part.state = "searching"; changed(false);
    const hits = await find(part.search); live(job, run);
    // One page each from different sites tells more than three from one.
    const hosts = new Set(), first = [], rest = [];
    for (const hit of hits) { const site = new URL(hit.url).hostname; (hosts.has(site) ? rest : first).push(hit); hosts.add(site); }
    const chosen = [...first, ...rest].slice(0, JOB_LIMITS.pagesPerPart + 1);
    part.state = "reading"; part.at = [...new Set(chosen.map(hit => new URL(hit.url).hostname.replace(/^www\./, "")))].join(", ").slice(0, 200); changed(false);
    const pages = await Promise.all(chosen.map(async hit => {
      if (!allowed(hit.url)) return null;
      try { return await host.readPage(hit.url); } catch { return null; }
    }));
    live(job, run);
    const opened = chosen.map((hit, i) => ({ hit, page: pages[i] })).filter(each => each.page?.text).slice(0, JOB_LIMITS.pagesPerPart);
    const budget = Math.floor(host.room() / Math.max(1, opened.length + 1));
    const found = []; await readyWords();
    for (const { hit, page } of opened) {
      const doc = { parts: [{ page: null, heading: "", text: page.text }], unread: [], partial: false };
      const { text } = pickPassages(doc, `${part.question} ${part.search}`, { budget });
      if (text) found.push({ url: hit.url, passage: text, opened: true, title: page.title && safe(page.title) ? page.title : hit.title });
    }
    // Pages that would not open still leave the preview the search gave.
    let room = budget;
    for (const hit of hits) {
      if (found.some(s => s.url === hit.url) || !hit.snippet || (room -= hit.snippet.length + 80) < 0) continue;
      found.push({ url: hit.url, passage: `Search preview only: ${hit.snippet}`, opened: false, title: hit.title });
    }
    if (!found.length) throw new Error("Nothing readable came back.");
    return found;
  }

  /** A page the owner found and named: only that one is opened. */
  async function given(job, part, run) {
    part.state = "reading"; part.at = new URL(part.page).hostname.replace(/^www\./, ""); changed(false);
    if (!allowed(part.page)) throw new Error("Web access was turned off in Tool permissions.");
    let page; try { page = await host.readPage(part.page); } catch { page = null; }
    live(job, run);
    const { text } = page?.text ? pickPassages({ parts: [{ page: null, heading: "", text: page.text }], unread: [], partial: false }, `${part.question} ${part.search}`, { budget: Math.floor(host.room() / 2) }) : { text: "" };
    if (!text) throw new Error(`I could not read the page on ${part.at}.`);
    return [{ url: part.page, passage: text, opened: true, title: page.title && safe(page.title) ? page.title : part.at }];
  }

  /** Give what a helper brought back its numbers in the report. */
  const number = (job, found) => found.map(({ url, passage, opened, title }) => {
    let source = job.sources.find(s => s.url === url);
    if (!source) job.sources.push(source = { n: job.sources.length + 1, title: title.slice(0, 200), url, opened: false });
    source.opened ||= opened;
    return { ...source, passage };
  });

  async function answer(job, part, found) {
    const before = job.sources.length;
    let sources = number(job, found);
    try {
      part.state = "writing"; part.note = part.at = ""; changed(false);
      let written;
      for (;;) {
        try { written = await think(job, notesPrompt(job.topic, part.question, sources), "off"); break; }
        catch (error) {
          // Each source passed on its own; together they may not. Drop the last and try again.
          if (error === STOPPED || !/Aegis/.test(words(error)) || sources.length < 2) throw error;
          sources = sources.slice(0, -1);
        }
      }
      const known = new Set(sources.map(s => s.n)), clean = text => readCites(nameSources(text, sources).slice(0, JOB_LIMITS.text), known);
      let read = clean(written);
      Object.assign(part, { sent: [], doubts: [] });
      if (sources.length && job.check && read.text) {
        part.state = "checking"; part.text = read.text; changed(false);
        const problems = parseCheck(await second(job, checkPrompt(part.question, read.text, sources, host.room())), read.text);
        if (problems.length) {
          part.state = "fixing"; part.sent = problems; changed(false);
          const again = clean(await second(job, fixPrompt(job.topic, part.question, read.text, problems, sources, host.room())));
          // A rewrite that lost its sources is worse than the answer it replaces.
          if (again.text && (again.cites.length || !read.cites.length)) read = again;
          part.doubts = stillThere(problems, read.text);
        }
      }
      Object.assign(part, { state: "done", text: read.text, cites: read.cites,
        unmatched: sources.length ? unmatchedFigures(read.text, `${part.question} ${sources.map(s => `${s.title} ${s.passage}`).join("\n")}`) : [],
        note: !sources.length ? "From what the model already knows. No web page was read for this part."
          : !read.cites.length ? "She named no source for this part, so check it."
          : sources.some(s => read.cites.includes(s.n) && s.passage.startsWith("Search preview")) ? "Some of this rests on search previews, because the page would not open." : "" });
    } catch (error) {
      // The answer was not finished, so nothing in the report points at these yet.
      job.sources.length = before; part.text = "";
      throw error;
    }
  }
  /** The checker's turn. A check that Aegis will not send is skipped, not failed. */
  const second = (job, prompt) => think(job, prompt, "off").catch(error => { if (error === STOPPED || !/Aegis/.test(words(error))) throw error; return ""; });

  /** Questions asked while the others were under way. */
  const asked = job => job.parts.some(part => part.state === "waiting");
  async function work(job, run, had = job.parts.every(part => ["done", "failed"].includes(part.state)) ? job.summary : "") {
    // Helpers go out side by side; whoever is back first, in plan order, writes.
    const open = job.parts.filter(part => part.state !== "done" && part.state !== "failed");
    const waiting = open.filter(part => part.search || part.page), back = new Map();
    let ring = () => {};
    for (const part of open) if (!part.search && !part.page) back.set(part, { found: [] });
    const trip = async () => {
      for (let part; (part = waiting.shift());) {
        try { const found = await gather(job, part, run); part.state = "ready"; back.set(part, { found }); changed(false); }
        catch (error) { back.set(part, { error }); if (error === STOPPED) waiting.length = 0; }
        ring();
      }
    };
    for (let i = 0; i < OUT_AT_ONCE; i++) void trip();
    for (let left = open.length; left; left--) {
      while (!back.size) await new Promise(done => { ring = done; });
      const part = open.find(each => back.has(each)), { found, error } = back.get(part);
      back.delete(part);
      if (error === STOPPED) throw error;
      if (error) Object.assign(part, { state: "failed", at: "", note: `Not answered. ${words(error)}`.slice(0, 400) });
      // Something new to say: the short answer is written again at the end.
      else { await answer(job, part, found); job.summary = ""; }
      live(job, run); changed();
    }
    if (asked(job)) return work(job, run, had);
    if (roomToDig(job)) {
      job.digging = true; changed(false);
      let more = [];
      try { more = followUps(job, await second(job, digPrompt(job, host.room(), host.now().getFullYear()))); } finally { job.digging = false; }
      live(job, run);
      job.dug = true; job.parts.push(...more); changed();
      if (more.length || asked(job)) return work(job, run, had);
    }
    if (!job.summary && job.parts.some(part => part.state === "done")) {
      const written = await think(job, summaryPrompt(job, host.room()), "low").catch(error => { if (error === STOPPED || !/Aegis/.test(words(error))) throw error; return ""; });
      job.summary = readCites(nameSources(written, job.sources).slice(0, JOB_LIMITS.text), new Set(job.sources.map(s => s.n))).text;
      if (asked(job)) { job.summary = ""; return work(job, run, had); }
    }
    Object.assign(job, { state: "done", reason: "", finished: host.now().toISOString() });
    changed(); host.finished(job, { same: !!had && had === job.summary });
  }

  /** Take the oldest approved job. One at a time: they share the model. */
  function turn() {
    if (working) return;
    const job = jobs.findLast(each => each.state === "running");
    if (!job) return;
    const run = working = { job };
    void work(job, run).catch(error => {
      for (const part of job.parts) if (!["done", "failed"].includes(part.state)) Object.assign(part, { state: "waiting", at: "" });
      if (error !== STOPPED) Object.assign(job, { state: "paused", reason: words(error).replace(/^Error: /, "").slice(0, 300) });
      changed();
    }).finally(() => { working = null; changed(false); turn(); });
  }

  // "Try the missing ones later": the clock is read now and then while the
  // app is open, so a PC that slept is only late.
  let armed = false;
  function clock() {
    const next = Math.min(...jobs.filter(job => job.again).map(job => Date.parse(job.again)));
    if (armed || !Number.isFinite(next)) return;
    armed = true;
    void host.wait(Math.max(0, Math.min(LOOK, next - host.now().getTime()))).then(() => {
      armed = false;
      for (const job of jobs.filter(each => each.again && Date.parse(each.again) <= host.now().getTime())) if (!again(job)) job.again = "";
      clock();
    });
  }
  /** Send the questions with no answer out again. What is there stays until something new comes. */
  function again(job, change = {}) {
    const missing = job?.state === "done" ? job.parts.filter(part => part.state === "failed") : [];
    if (!missing.length) return false;
    for (const part of missing) Object.assign(part, { state: "waiting", note: "" }, change);
    Object.assign(job, { state: "running", again: "", finished: "", web: job.parts.some(part => part.search || part.page) });
    changed(); turn();
    return true;
  }

  const find_ = id => jobs.find(job => job.id === id);
  return Object.freeze({
    jobs,
    /** Draw up a plan. Nothing is searched until the owner approves it. */
    plan(topic, { quick = false, deeper = false } = {}) {
      const problem = topicProblem(topic) || (jobs.length >= JOB_LIMITS.jobs ? `There is room for ${JOB_LIMITS.jobs} jobs. Delete one you no longer need first.` : "");
      if (problem) return { ok: false, reason: problem };
      const job = makeJob(topic, { id: host.id(), now: host.now() });
      job.deeper = deeper; jobs.unshift(job);
      const use = parts => { job.parts = parts.map(part => ({ ...part, page: "", state: "waiting", text: "", cites: [], note: "", unmatched: [], sent: [], doubts: [], at: "" })); job.state = "plan"; job.reason = ""; changed(); };
      if (quick) use(standardPlan(job.topic, host.now().getFullYear()));
      else {
        changed(false);
        // Now and then she writes a single question, or says she cannot search. Asked again, she plans; both count.
        const draw = async () => {
          const parts = [];
          for (let round = 0; round < 3 && parts.length < 2; round++) for (const part of parsePlan(await think(job, planPrompt(job.topic, host.now().getFullYear()), "off")))
            if (parts.length < 5 && !parts.some(each => each.question === part.question || each.search === part.search)) parts.push(part);
          return parts;
        };
        void draw().then(parts => {
          use(parts.length >= 2 ? parts : standardPlan(job.topic, host.now().getFullYear()));
        }).catch(error => { if (error !== STOPPED) use(standardPlan(job.topic, host.now().getFullYear())); });
      }
      return { ok: true, job };
    },
    approve(id, rows, { web = true, check = true, deeper = false } = {}) {
      const job = find_(id);
      if (job?.state !== "plan") return "This plan is no longer waiting.";
      if (web && rows.some(row => row.search?.trim()) && host.permission() === "deny") return "Web access is set to Deny in Tool permissions. Turn it on, or choose to work without the web.";
      const problem = approvePlan(job, rows, { web, check, deeper });
      if (!problem) { changed(); turn(); }
      return problem;
    },
    stop(id) {
      const job = find_(id);
      if (!["running", "planning", "paused"].includes(job?.state)) return;
      const planning = job.state === "planning";
      Object.assign(job, { state: "stopped", reason: "" });
      if (turns.asking && (working?.job === job || planning)) host.cancelAsk();
      if (planning) jobs.splice(jobs.indexOf(job), 1);
      changed();
    },
    resume(id) {
      const job = find_(id);
      if (!["paused", "stopped"].includes(job?.state) || !job.parts.length) return;
      Object.assign(job, { state: "running", reason: "" });
      changed(); turn();
    },
    /** Try the questions that failed again, then write the short answer anew. */
    retry(id, { web = true } = {}) { again(find_(id), web ? {} : { search: "", page: "" }); },
    /** The same, once the search service has been left alone for a while. */
    later(id, wanted = true) {
      const job = find_(id);
      if (job?.state !== "done" || !gaps(job).missing) return;
      job.again = wanted ? new Date(Math.max(host.rests?.() ?? 0, host.now().getTime()) + (host.rests?.() ? 60_000 : LATER)).toISOString() : "";
      changed(); clock();
    },
    /** One question with no answer, from a page the owner found. Returns what is wrong, or "". */
    read(id, at, address) {
      const job = find_(id), part = job?.parts[at];
      if (job?.state !== "done" || part?.state !== "failed") return "This question is not waiting for a page.";
      const problem = pageProblem(address) || (host.permission() === "deny" ? "Web access is set to Deny in Tool permissions. Turn it on first." : "");
      if (problem) return problem;
      Object.assign(part, { state: "waiting", note: "", page: new URL(address.trim()).href });
      Object.assign(job, { state: "running", finished: "", web: true });
      changed(); turn();
      return "";
    },
    /** Another set of questions for a plan that waits for its yes. Returns what is wrong, or "". */
    change(id, rows) {
      const job = find_(id);
      if (job?.state !== "plan") return "This plan is no longer waiting.";
      const problem = changePlan(job, rows);
      if (!problem) changed();
      return problem;
    },
    /** One round of her own searches, asked for before, during or after the work. Returns what is wrong, or "". */
    deepen(id) {
      const job = find_(id);
      if (job?.state !== "plan") {
        if (!job?.web) return "This report is written without the web, so there is nothing to search for.";
        if (host.permission() === "deny") return "Web access is set to Deny in Tool permissions. Turn it on first.";
        if (job.parts.length >= JOB_LIMITS.parts) return `A report holds ${JOB_LIMITS.parts} questions, and this one is full.`;
        if (job.state === "done" && gaps(job).answered === 0) return "Nothing is answered yet, so there is nothing to go deeper into.";
      }
      Object.assign(job, { deeper: true, dug: false });
      if (job.state === "done") Object.assign(job, { state: "running", reason: "", finished: "", again: "" });
      changed(); turn();
      return "";
    },
    /** Send one more helper out. One under way, or one that stands still, takes the question with it. Returns what is wrong, or "". */
    more(id, row) {
      const job = find_(id);
      if (!job || ["planning", "plan"].includes(job.state)) return "This report is not finished yet.";
      if (row.search?.trim() && host.permission() === "deny") return "Web access is set to Deny in Tool permissions. Turn it on, or leave the search empty.";
      const problem = addQuestion(job, row);
      if (!problem) { changed(); turn(); }
      return problem;
    },
    remove(id) {
      const job = find_(id);
      if (!job || job.state === "running" || job.state === "planning") return false;
      jobs.splice(jobs.indexOf(job), 1); changed();
      return true;
    },
    /** One search, for work outside a job (SITE-USE-1). */
    find,
    /** Go on with what was approved before the app closed. */
    wake() { turn(); clock(); },
    get working() { return working?.job ?? null; },
  });
}
