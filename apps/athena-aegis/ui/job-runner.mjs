/**
 * LONG-JOBS-1: works through an approved plan. AGENT-TEAM-1: a helper per
 * question. They search and read side by side, a few at a time, and take
 * turns with the model; then the checker reads each answer (job-team.mjs).
 *
 * She shares one model with the conversation, so a job only thinks while
 * the model is free, and gives it back the moment the owner writes. A step
 * that was interrupted is simply done again. What leaves this device is the
 * approved searches and requests for the pages they returned, nothing else.
 */
import { gateToolCall } from "./tool-layer.mjs";
import { pickPassages } from "./document-passages.mjs";
import { createTurns } from "./model-turn.mjs";
import { screenInput } from "./aegis-screen.mjs";
import { looksSecret } from "./athena-memory.mjs";
import { checkPrompt, fixPrompt, parseCheck, stillThere } from "./job-team.mjs";
import { JOB_LIMITS, approvePlan, makeJob, nameSources, notesPrompt, parsePlan, planPrompt, readCites, searchProblem, standardPlan, summaryPrompt, topicProblem, unmatchedFigures } from "./jobs.mjs";

const STOPPED = Symbol("stopped");
const BETWEEN = 1500;    // milliseconds between two searches
const OUT_AT_ONCE = 3;   // helpers on the web at the same time
const words = error => String(error?.message ?? error);
const safe = text => !screenInput(text).length && !looksSecret(text);

export const webSearchUrl = search => `https://html.duckduckgo.com/html/?q=${encodeURIComponent(search)}`;
export const wikipediaSearchUrl = search => `https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=4&srsearch=${encodeURIComponent(search)}`;
const SMALL = new Set("the and for with from what which how does are is of in on to a an best good top review reviews comparison compared price prices cost test tests problems new near under over".split(" "));
const stems = text => new Set((String(text).toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? []).filter(word => !SMALL.has(word) && !/^\d+$/.test(word)).map(word => word.replace(/(?:e?s)$/, "")));
// An encyclopedia has no prices and no tests of this year's products.
const SHOPPING = /\b(?:best|top|cheap\w*|afford\w*|prices?|costs?|buy|deals?|reviews?|\w+est (?=\w+ \d{4}))\b/i;
/** Does Wikipedia's answer fit the search? "quiet fans" also finds Quiet Riot,
 * so most of the words have to be there, and nothing to shop for is asked. */
export function fits(search, { title, snippet }) {
  if (SHOPPING.test(search)) return false;
  const want = [...stems(search)], there = stems(`${title} ${snippet}`);
  return !want.length || want.filter(word => there.has(word)).length >= Math.max(1, Math.ceil(want.length * 0.6));
}
/** Results of Wikipedia's own search, in the shape of the web results. */
export function wikipediaHits(raw) {
  try {
    return JSON.parse(raw).query.search.slice(0, 4).map(({ title, snippet }) => ({
      url: `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/ /g, "_"))}`, title: `${title}, Wikipedia`.slice(0, 200),
      snippet: String(snippet).replace(/<[^>]*>/g, "").replace(/&quot;/g, '"').replace(/&amp;/g, "&").slice(0, 300),
    }));
  } catch { return []; }
}

/**
 * @param host {ask(prompt,{level}), cancelAsk(), idle(), waiting(), fetchText(url), readPage(url), hits(html,url),
 *   permission(), permissions(), room(), save(jobs), changed(), finished(job), wait(ms), now(), id()}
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
      if (address === web[0] && again) await host.wait(BETWEEN * 2);
      again = true;
      if (!allowed(address)) throw new Error("Web access was turned off in Tool permissions.");
      try {
        const hits = read(await host.fetchText(address), address).filter(hit => safe(`${hit.title}\n${hit.snippet}`));
        if (hits.length) return hits;
        reason ||= "Nothing came back for this search.";
      } catch (error) { reason = words(error); }
    }
    throw new Error(/fetch failed|could not resolve/i.test(reason) ? "I could not reach the internet." : reason);
  }

  /** One helper's trip: search, open pages, and bring back what bears on the question. */
  async function gather(job, part, run) {
    live(job, run);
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
    const found = [];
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

  async function work(job, run) {
    // Helpers go out side by side; whoever is back first, in plan order, writes.
    const open = job.parts.filter(part => part.state !== "done" && part.state !== "failed");
    const waiting = open.filter(part => part.search), back = new Map();
    let ring = () => {};
    for (const part of open) if (!part.search) back.set(part, { found: [] });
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
      else await answer(job, part, found);
      live(job, run); changed();
    }
    if (!job.summary && job.parts.some(part => part.state === "done")) {
      const written = await think(job, summaryPrompt(job, host.room()), "low").catch(error => { if (error === STOPPED || !/Aegis/.test(words(error))) throw error; return ""; });
      job.summary = readCites(nameSources(written, job.sources).slice(0, JOB_LIMITS.text), new Set(job.sources.map(s => s.n))).text;
    }
    Object.assign(job, { state: "done", reason: "", finished: host.now().toISOString() });
    changed(); host.finished(job);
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

  const find_ = id => jobs.find(job => job.id === id);
  return Object.freeze({
    jobs,
    /** Draw up a plan. Nothing is searched until the owner approves it. */
    plan(topic, { quick = false } = {}) {
      const problem = topicProblem(topic) || (jobs.length >= JOB_LIMITS.jobs ? `There is room for ${JOB_LIMITS.jobs} jobs. Delete one you no longer need first.` : "");
      if (problem) return { ok: false, reason: problem };
      const job = makeJob(topic, { id: host.id(), now: host.now() });
      jobs.unshift(job);
      const use = parts => { job.parts = parts.map(part => ({ ...part, state: "waiting", text: "", cites: [], note: "", unmatched: [], sent: [], doubts: [], at: "" })); job.state = "plan"; job.reason = ""; changed(); };
      if (quick) use(standardPlan(job.topic, host.now().getFullYear()));
      else {
        changed(false);
        const draw = () => think(job, planPrompt(job.topic, host.now().getFullYear()), "off").then(parsePlan);
        // Now and then she answers that she cannot search. Asked again, she plans.
        void draw().then(parts => parts.length >= 2 ? parts : draw()).then(parts => {
          use(parts.length >= 2 ? parts : standardPlan(job.topic, host.now().getFullYear()));
        }).catch(error => { if (error !== STOPPED) use(standardPlan(job.topic, host.now().getFullYear())); });
      }
      return { ok: true, job };
    },
    approve(id, rows, { web = true, check = true } = {}) {
      const job = find_(id);
      if (job?.state !== "plan") return "This plan is no longer waiting.";
      if (web && rows.some(row => row.search?.trim()) && host.permission() === "deny") return "Web access is set to Deny in Tool permissions. Turn it on, or choose to work without the web.";
      const problem = approvePlan(job, rows, { web, check });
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
    retry(id, { web = true } = {}) {
      const job = find_(id);
      if (job?.state !== "done" || !job.parts.some(part => part.state === "failed")) return;
      for (const part of job.parts) if (part.state === "failed") Object.assign(part, { state: "waiting", note: "" }, web ? {} : { search: "" });
      Object.assign(job, { state: "running", summary: "", finished: "", web: job.parts.some(part => part.search) });
      changed(); turn();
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
    wake: turn,
    get working() { return working?.job ?? null; },
  });
}
