/**
 * LONG-JOBS-1: works through an approved plan, one question at a time.
 *
 * She shares one model with the conversation, so a job only thinks while
 * the model is free, and gives it back the moment the owner writes. A step
 * that was interrupted is simply done again. What leaves this device is the
 * approved searches and requests for the pages they returned, nothing else.
 */
import { gateToolCall } from "./tool-layer.mjs";
import { pickPassages } from "./document-passages.mjs";
import { screenInput } from "./aegis-screen.mjs";
import { looksSecret } from "./athena-memory.mjs";
import { JOB_LIMITS, approvePlan, makeJob, notesPrompt, parsePlan, planPrompt, readCites, searchProblem, standardPlan, summaryPrompt, topicProblem, unmatchedFigures } from "./jobs.mjs";

const STOPPED = Symbol("stopped");
const words = error => String(error?.message ?? error);
const safe = text => !screenInput(text).length && !looksSecret(text);

export const webSearchUrl = search => `https://html.duckduckgo.com/html/?q=${encodeURIComponent(search)}`;
export const wikipediaSearchUrl = search => `https://en.wikipedia.org/w/api.php?action=query&list=search&format=json&srlimit=4&srsearch=${encodeURIComponent(search)}`;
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
  let working = null, thinking = false;
  const changed = (save = true) => { if (save) host.save(jobs); host.changed(); };
  const live = job => { if (job.state !== "running" && job.state !== "planning") throw STOPPED; };

  /** One turn of the shared model. Waits for it, and yields to the owner. */
  async function think(job, prompt, level) {
    for (let failures = 0;;) {
      while (!host.idle()) {
        const why = host.waiting();
        if (job.reason !== why) { job.reason = why; changed(false); }
        await host.wait(600); live(job);
      }
      if (job.reason) { job.reason = ""; changed(false); }
      try {
        thinking = true;
        const answer = await host.ask(prompt, { level });
        live(job);
        return answer;
      } catch (error) {
        if (error === STOPPED) throw error;
        live(job);
        if (/cancelled|current generation first/i.test(words(error))) { await host.wait(400); live(job); continue; }
        if (/^(?:Error: )?Aegis/i.test(words(error)) || ++failures === 3) throw error;
        await host.wait(3000 * failures); live(job);
      } finally { thinking = false; }
    }
  }
  const allowed = url => gateToolCall("web-fetch", { url }, host.permissions()).decision !== "deny";

  async function find(search) {
    // The plan was checked when it was approved; check again as it leaves.
    if (searchProblem(search)) throw new Error("Aegis stopped this search.");
    let reason = "";
    for (const [address, read] of [[webSearchUrl(search), host.hits], [wikipediaSearchUrl(search), wikipediaHits]]) {
      if (!allowed(address)) throw new Error("Web access was turned off in Tool permissions.");
      try {
        const hits = read(await host.fetchText(address), address).filter(hit => safe(`${hit.title}\n${hit.snippet}`));
        if (hits.length) return hits;
        reason ||= "Nothing came back for this search.";
      } catch (error) { reason = words(error); }
    }
    throw new Error(reason);
  }

  async function gather(job, part) {
    part.state = "searching"; changed(false);
    const hits = await find(part.search); live(job);
    part.state = "reading"; changed(false);
    // One page each from different sites tells more than three from one.
    const hosts = new Set(), first = [], rest = [];
    for (const hit of hits) { const site = new URL(hit.url).hostname; (hosts.has(site) ? rest : first).push(hit); hosts.add(site); }
    const chosen = [...first, ...rest].slice(0, JOB_LIMITS.pagesPerPart + 1);
    const pages = await Promise.all(chosen.map(async hit => {
      if (!allowed(hit.url)) return null;
      try { return await host.readPage(hit.url); } catch { return null; }
    }));
    live(job);
    const opened = chosen.map((hit, i) => ({ hit, page: pages[i] })).filter(each => each.page?.text).slice(0, JOB_LIMITS.pagesPerPart);
    const budget = Math.floor(host.room() / Math.max(1, opened.length + 1));
    const found = [];
    const add = (hit, passage, wasOpened, title) => {
      let source = job.sources.find(s => s.url === hit.url);
      if (!source) job.sources.push(source = { n: job.sources.length + 1, title: (safe(title ?? "") && title || hit.title).slice(0, 200), url: hit.url, opened: false });
      source.opened ||= wasOpened;
      found.push({ ...source, passage });
    };
    for (const { hit, page } of opened) {
      const doc = { parts: [{ page: null, heading: "", text: page.text }], unread: [], partial: false };
      const { text } = pickPassages(doc, `${part.question} ${part.search}`, { budget });
      if (text) add(hit, text, true, page.title);
    }
    // Pages that would not open still leave the preview the search gave.
    let room = budget;
    for (const hit of hits) {
      if (found.some(s => s.url === hit.url) || !hit.snippet || (room -= hit.snippet.length + 80) < 0) continue;
      add(hit, `Search preview only: ${hit.snippet}`, false);
    }
    return found;
  }

  async function answer(job, part) {
    let sources = [];
    part.note = "";
    if (part.search) {
      const before = job.sources.length;
      try { sources = await gather(job, part); }
      catch (error) {
        if (error === STOPPED) { job.sources.length = before; throw error; }
        part.state = "failed"; part.note = `Not answered. ${words(error)}`.slice(0, 400);
        return;
      }
      if (!sources.length) { part.state = "failed"; part.note = "Not answered. Nothing readable came back."; return; }
    }
    part.state = "writing"; changed(false);
    let written;
    for (;;) {
      try { written = await think(job, notesPrompt(job.topic, part.question, sources), "off"); break; }
      catch (error) {
        // Each source passed on its own; together they may not. Drop the last and try again.
        if (error === STOPPED || !/Aegis/.test(words(error)) || sources.length < 2) throw error;
        sources.pop();
      }
    }
    const read = readCites(written.slice(0, JOB_LIMITS.text), new Set(sources.map(s => s.n)));
    Object.assign(part, { state: "done", text: read.text, cites: read.cites,
      unmatched: sources.length ? unmatchedFigures(read.text, `${part.question} ${sources.map(s => `${s.title} ${s.passage}`).join("\n")}`) : [],
      note: !sources.length ? "From what the model already knows. No web page was read for this part."
        : !read.cites.length ? "She named no source for this part, so check it."
        : sources.some(s => read.cites.includes(s.n) && s.passage.startsWith("Search preview")) ? "Some of this rests on search previews, because the page would not open." : "" });
  }

  async function work(job) {
    for (const part of job.parts) {
      if (part.state === "done" || part.state === "failed") continue;
      await answer(job, part); live(job); changed();
    }
    if (!job.summary && job.parts.some(part => part.state === "done")) {
      const written = await think(job, summaryPrompt(job, host.room()), "low").catch(error => { if (error === STOPPED || !/Aegis/.test(words(error))) throw error; return ""; });
      job.summary = readCites(written.slice(0, JOB_LIMITS.text), new Set(job.sources.map(s => s.n))).text;
    }
    Object.assign(job, { state: "done", reason: "", finished: host.now().toISOString() });
    changed(); host.finished(job);
  }

  /** Take the oldest approved job. One at a time: they share the model. */
  function turn() {
    if (working) return;
    const job = jobs.findLast(each => each.state === "running");
    if (!job) return;
    working = job;
    void work(job).catch(error => {
      for (const part of job.parts) if (!["done", "failed"].includes(part.state)) part.state = "waiting";
      if (error !== STOPPED) Object.assign(job, { state: "paused", reason: words(error).replace(/^Error: /, "").slice(0, 300) });
      changed();
    }).finally(() => { working = null; turn(); });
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
      const use = parts => { job.parts = parts.map(part => ({ ...part, state: "waiting", text: "", cites: [], note: "", unmatched: [] })); job.state = "plan"; job.reason = ""; changed(); };
      if (quick) use(standardPlan(job.topic, host.now().getFullYear()));
      else {
        changed(false);
        void think(job, planPrompt(job.topic), "off").then(answer => {
          const parts = parsePlan(answer);
          use(parts.length >= 2 ? parts : standardPlan(job.topic, host.now().getFullYear()));
        }).catch(error => { if (error !== STOPPED) use(standardPlan(job.topic, host.now().getFullYear())); });
      }
      return { ok: true, job };
    },
    approve(id, rows, { web = true } = {}) {
      const job = find_(id);
      if (job?.state !== "plan") return "This plan is no longer waiting.";
      if (web && rows.some(row => row.search?.trim()) && host.permission() === "deny") return "Web access is set to Deny in Tool permissions. Turn it on, or choose to work without the web.";
      const problem = approvePlan(job, rows, { web });
      if (!problem) { changed(); turn(); }
      return problem;
    },
    stop(id) {
      const job = find_(id);
      if (!["running", "planning", "paused"].includes(job?.state)) return;
      const planning = job.state === "planning";
      Object.assign(job, { state: "stopped", reason: "" });
      if (thinking && (working === job || planning)) host.cancelAsk();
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
    retry(id) {
      const job = find_(id);
      if (job?.state !== "done" || !job.parts.some(part => part.state === "failed")) return;
      for (const part of job.parts) if (part.state === "failed") Object.assign(part, { state: "waiting", note: "" });
      Object.assign(job, { state: "running", summary: "", finished: "" });
      changed(); turn();
    },
    remove(id) {
      const job = find_(id);
      if (!job || job.state === "running" || job.state === "planning") return false;
      jobs.splice(jobs.indexOf(job), 1); changed();
      return true;
    },
    /** Go on with what was approved before the app closed. */
    wake: turn,
    get working() { return working; },
  });
}
