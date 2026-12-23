/**
 * SITE-USE-1: does a task on real websites, one visible step at a time.
 *
 * look at the page -> the model proposes one step -> site-rules.mjs settles
 * whether it may happen -> do it, or put a card in front of the owner. The
 * prompt holds the task, the details given for it and the page, and nothing
 * else about the owner, so a hostile page has nothing to ask for.
 */
import { createTurns } from "./model-turn.mjs";
import { pickPassages } from "./document-passages.mjs";
import { screenInput } from "./aegis-screen.mjs";
import { unmatchedFigures } from "./jobs.mjs";
import { allowsCookies, cookieRefusal, linkNamed, linksIn, lookedFor, onlyLooking, ownCountry, resultLines, sells, usefulControls, wayIn } from "./site-first.mjs";
import { SITE_LIMITS, comparePrompt, judgeStep, parseStep, resultsPrompt, searchField, siteAddress, siteOf, stepPrompt, stepWords, taskProblem } from "./site-rules.mjs";

const STOPPED = Symbol("stopped"), BY_OWNER = "You stopped her.";
const words = error => String(error?.message ?? error).replace(/^(?:Error: )+/, "");
/** The same question, perhaps in slightly other words. */
const alike = (a, b) => { const [x, y] = [a, b].map(text => new Set(text.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [])), both = [...x].filter(word => y.has(word)).length; return both > 0 && both >= 0.6 * Math.min(x.size, y.size); };
const CLAIMS = /\b(?:booked|ordered|bought|purchased|reserved|sent|submitted|posted|cancell?ed|registered|signed (?:you )?up|paid|scheduled)\b/i;

/**
 * @param host {ask(prompt,{level}), cancelAsk(), idle(), waiting(), wait(ms), room(), permission(), open(url), look(), act(step), show(), close(),
 *   search(words), save(tasks), changed(), needs(task), finished(task), now(), id()}
 */
export function createSiteRunner(host, tasks = []) {
  let current = null, answerCard = null;
  const changed = () => host.changed();
  const live = task => { if (!["running", "asking"].includes(task.state)) throw STOPPED; };
  const turns = createTurns(host, { live, stopped: STOPPED, changed });
  const say = (leg, line) => { leg.log.push(line.slice(0, 400)); changed(); };

  /** Put something in front of the owner and wait for the answer. */
  async function card(task, content) {
    task.card = content; task.state = "asking"; changed(); host.needs(task);
    const answer = await new Promise(done => { answerCard = done; });
    answerCard = null; task.card = null;
    if (task.state === "asking") task.state = "running";
    live(task); changed();
    return answer;
  }
  /** The page once it has stopped moving. */
  async function settle(task) {
    let last = "", error = null;
    for (let tries = 0; tries < 24; tries++) {
      await host.wait(tries ? 500 : 350); live(task);
      try {
        const page = await host.look(); live(task);
        if (page?.ok === false || !page?.url) throw new Error(page?.reason ?? "The page could not be read.");
        const key = `${page.url} ${page.controls.length} ${page.text.length}`;
        if (page.ready && page.url !== "about:blank" && (page.controls.length || page.text.length > 40) && (key === last || tries > 10)) return page;
        last = key; error = null;
      } catch (problem) { if (problem === STOPPED || /window is closed/.test(words(problem))) throw problem; error = problem; }
    }
    throw error ?? new Error("The page stayed empty.");
  }

  async function visit(task, leg) {
    const allowed = new Set([siteOf(leg.address)]), seen = [], done = [], tried = new Map(), sent = [], told = [], refused = new Set();
    leg.state = "running"; leg.site = siteOf(leg.address); changed();
    await host.open(leg.address);
    say(leg, `Opened ${leg.site}`);
    let note = "", unclear = 0, typed = false, before = "", searched = false, settled = 0, waited = 0, lists = 0;
    const thing = lookedFor(task.task), looking = !!thing && onlyLooking(task.task);
    for (let count = 0; count < SITE_LIMITS.steps; count++) {
      const page = await settle(task), site = siteOf(page.url);
      if (page.url !== before) typed = false;
      before = page.url;
      if (page.challenge) {
        const answer = await card(task, { kind: "hand", title: "The site wants to check that you are a person", reason: "Do its check in the website window, then come back." });
        if (answer === "skip") break;
        continue;
      }
      if (!allowed.has(site)) {
        const answer = await card(task, { kind: "ask", title: `Go on to ${site}?`, reason: `${leg.site} led to a different site, ${site}. She has not used it yet.`, yes: "Go on", no: "Stop there" });
        if (answer !== "yes") { say(leg, `Stopped at ${site}`); break; }
        allowed.add(site); say(leg, `Went on to ${site}`);
      }
      if (seen.at(-1) !== page.text) seen.push(page.text);
      if (screenInput(page.title).length) page.title = "";
      const budget = host.room(), half = Math.floor(budget * .42);
      const doc = { parts: [{ page: null, heading: "", text: page.text }], unread: [], partial: false };
      const clean = page.text.split("\n").filter(line => !screenInput(line).length).join("\n");
      const text = clean.length <= half ? clean : pickPassages({ ...doc, parts: [{ page: null, heading: "", text: clean }] }, `${task.task} ${task.details}`, { budget: half }).text;
      const controls = usefulControls(page, looking).filter(control => !screenInput(`${control.label} ${control.value ?? ""}`).length);
      // What needs no thinking is done first: turn down cookies, pick the
      // owner's country, and put what they look for into the site's search.
      const finder = searchField(controls), refusal = settled < 3 && cookieRefusal({ ...page, controls }), country = settled < 3 && ownCountry({ ...page, controls }, host.language?.(), finder), shop = settled < 3 && thing && !finder && wayIn({ controls }), way = country || shop;
      if (refusal || way && (way.kind === "button" || allowed.has(siteOf(way.to)))) {
        settled++;
        const pressed = await host.act({ kind: "press", id: (refusal || way).id, text: "", mark: "" });
        if (pressed.ok) { const line = refusal ? "Turned down the optional cookies" : country ? `Chose “${country.label}”` : "Went into the shop"; done.push(line); say(leg, line); }
        continue;
      }
      // A shop's search answers with a list. It is read as one, and when the
      // products come in late it gets a moment and a look further down.
      if (searched && lists < 2) {
        if (!sells(clean) && waited < 6) { waited++; if (waited === 4) await host.act({ kind: "scroll", id: 0, text: "", mark: "" }); await host.wait(1200); live(task); continue; }
        if (sells(clean)) {
          lists++;
          const said = (await turns.think(task, resultsPrompt({ task: task.task, details: [task.details, ...task.told].filter(Boolean).join(". "), site: leg.site, thing, looking, title: page.title, text: resultLines(clean, thing, Math.floor(budget * .7)) }), "off")).trim();
          const open = /^open\b[\s:“"]+(.{2,120}?)[”".]*$/i.exec(said), missing = /\b(?:not|isn't|aren't|no) (?:\w+ ){0,2}(?:listed|shown|given|mentioned|stated|specified|provided|available|included)\b/i.test(said);
          let link = open ? linkNamed(open[1], controls) : looking && missing ? linksIn(said, controls)[0] : null;
          // Before anything is bought the owner picks which one.
          if (!looking && said && !open && !/^none\b/i.test(said)) {
            lists = 2;
            const pick = await card(task, { kind: "question", title: `${said.slice(0, 500)} Which one do you want?`, reason: "She opens it. Nothing is bought without your yes." });
            if (pick === "skip") { note = "The owner did not pick one. Finish with what you found."; continue; }
            task.told.push(`Which one? ${pick}`); told.push({ question: "Which one do you want?", answer: pick }); say(leg, "Asked you, and you answered");
            const named = linksIn(said, controls);
            link = linkNamed(pick, controls) ?? (/\bcheapest|lowest\b/i.test(pick) ? null : named[/\b(?:second|2(?:nd)?)\b/i.test(pick) ? 1 : /\b(?:third|3(?:rd)?)\b/i.test(pick) ? 2 : 0]);
            if (!link) note = `The owner picked: ${pick.slice(0, 200)}. Press the link of that product.`;
          }
          if (link && judgeStep({ step: "press", control: link }, { allowed }).decision === "go" && (await host.act({ kind: "press", id: link.id, text: "", mark: "" })).ok) { done.push(`Opened “${link.label}”`); say(leg, `Opened “${link.label}”`); lists = 2; continue; }
          if (looking && said && !open && !/^none\b/i.test(said)) { leg.answer = said.replace(/^done\b[\s:]*/i, "").slice(0, SITE_LIMITS.answer); leg.state = "done"; leg.unmatched = unmatchedFigures(leg.answer, `${task.task} ${task.details} ${task.told.join(" ")} ${seen.join("\n")}`); break; }
          if (looking && !open) note = `Nothing on the first page fit. Search with other words, or finish.`;
        }
      }
      const first = thing && finder && !searched && { step: "search", control: finder, text: thing };
      searched ||= !!first;
      const reply = first ? "" : await turns.think(task, stepPrompt({ task: task.task, details: [task.details, ...task.told].filter(Boolean).join(". "), site: leg.site, page: { ...page, controls }, text, done, note, budget,
        found: task.legs.filter(each => each !== leg && each.answer).map(each => `${each.site}: ${each.answer.slice(0, 200)}`).join(" | ") }), "off");
      const step = first || parseStep(reply, controls);
      note = "";
      if (step.step === "unclear") { note = step.why; if (++unclear === 4) { leg.reason = "She could not work out the next step."; break; } continue; }
      if (step.step !== "ask") unclear = 0;
      if (step.step === "stuck") { leg.reason = step.text || "She could not go further."; break; }
      if (step.step === "done") {
        leg.answer = step.text; leg.state = "done";
        leg.unmatched = unmatchedFigures(step.text, `${task.task} ${task.details} ${task.told.join(" ")} ${seen.join("\n")}`);
        break;
      }
      if (step.step === "ask") {
        if (!step.text) { note = "Write the question after the word ask."; continue; }
        // One answer is enough: asked again, she gets it again, not the owner.
        const known = told.find(each => alike(each.question, step.text));
        if (known) { note = `You asked that already. The owner said: ${known.answer}. Take a step with it now.`; if (++unclear === 4) { leg.reason = "She kept asking the same thing."; break; } continue; }
        const said = await card(task, { kind: "question", title: step.text.slice(0, 300), reason: `${leg.site} needs this. She only types what you tell her.` });
        told.push({ question: step.text, answer: said === "skip" ? "go on without it" : said });
        if (said === "skip") note = "The owner would rather not say. Go on without it, or finish.";
        else { task.told.push(`${step.text.slice(0, 120)} ${said}`); note = `The owner just answered: ${said.slice(0, 300)}. Take a step with it now.`; say(leg, "Asked you, and you answered"); }
        continue;
      }
      // The same step on the same page twice means it is not working.
      const key = `${page.url}|${step.step}|${step.control?.label ?? ""}|${step.control?.id ?? ""}|${step.text}|${page.at}`, times = (tried.get(key) ?? 0) + 1;
      tried.set(key, times);
      if (times === 3) { leg.reason = refused.has(key) ? `You said no to “${step.control?.label ?? "that step"}”, and she found no other way.` : "The page did not react to her."; break; }
      if (times === 2 && step.step !== "more") { note = `You already did this: ${stepWords(step)}. Try something else, or finish.`; continue; }

      const verdict = judgeStep(step, { said: [task.task, task.details, ...task.told].join(" "), allowed, typed, page });
      let mark = "";
      if (verdict.decision === "hand") {
        const answer = await card(task, { kind: "hand", title: "This part is yours", reason: verdict.reason });
        if (answer === "skip") note = "The owner skipped that. Go on without it, or finish.";
        else { done.push("the owner did a step themselves"); say(leg, "You did a step yourself"); tried.clear(); }
        continue;
      }
      if (verdict.decision === "ask") {
        const form = await host.act({ kind: "filled", id: step.control.id });
        if (!form.ok) { note = form.reason; continue; }
        const answer = await card(task, { kind: "ask", title: step.step === "type" ? `Type this into ${step.control.label}?` : allowsCookies(step.control, page) ? `Allow cookies on ${site}?` : `Press “${step.control.label}” on ${site}?`, reason: verdict.reason,
          fields: step.step === "type" ? [{ label: step.control.label, value: step.text }] : form.fields, address: page.url, yes: step.step === "type" ? "Type it" : "Yes, press it", no: "No" });
        if (answer !== "yes") { refused.add(key); note = `The owner said no to: ${stepWords(step)}. Do not try it again. Do something else or finish.`; say(leg, `You said no to “${step.control.label}”`); continue; }
        const again = await host.act({ kind: "filled", id: step.control.id });
        if (!again.ok || again.mark !== form.mark || JSON.stringify(again.fields) !== JSON.stringify(form.fields)) { note = "The page changed before the owner answered, so nothing was pressed. Look again."; say(leg, "The page changed, so nothing was pressed"); tried.clear(); continue; }
        mark = form.mark;
        if (step.step === "press" && step.control.kind === "link") allowed.add(siteOf(step.control.to));
        else if (step.step !== "type" && step.control.kind !== "tick") { sent.push(step.control.label); if (step.control.form) allowed.add(siteOf(step.control.form.action)); }
      }
      live(task);
      let result;
      if (step.step === "search") {
        result = await host.act({ kind: "type", id: step.control.id, text: step.text, mark: "" });
        // Typing can redraw the page, so the field is found again by what it is.
        if (result.ok) { const field = searchField((await settle(task)).controls); live(task); result = field ? await host.act({ kind: "enter", id: field.id, text: "", mark }) : { ok: false, reason: "The search field went away." }; }
      } else result = await host.act({ kind: step.step === "more" ? "scroll" : step.step, id: step.control?.id ?? 0, text: step.text ?? "", mark });
      if (!result.ok) { note = `That did not work: ${result.reason}`; if (mark && sent.at(-1) === step.control?.label) sent.pop(); continue; }
      if (step.step === "type" || step.step === "choose") typed = true;
      done.push(stepWords(step)); say(leg, stepWords(step) + (mark ? ", with your yes" : ""));
    }
    if (leg.state !== "done") { leg.state = "stuck"; leg.reason ||= "She ran out of steps before it was finished."; }
    leg.sent = sent;
    // What was sent comes from what was pressed, never from her words.
    if (leg.answer && CLAIMS.test(leg.answer) && !sent.length) leg.answer += "\n\nNote: she pressed nothing here that sends, books or buys.";
    changed();
  }

  async function work(task) {
    for (const leg of task.legs) {
      try { await visit(task, leg); }
      catch (error) {
        if (error === STOPPED) throw error;
        if (/window is closed/.test(words(error))) throw new Error("You closed the website window.");
        Object.assign(leg, { state: "stuck", reason: words(error).slice(0, 300) }); say(leg, leg.reason);
      }
    }
    const found = task.legs.filter(leg => leg.answer);
    task.answer = found.length > 1 ? (await turns.think(task, comparePrompt(task.task, task.legs), "low")).slice(0, SITE_LIMITS.answer) : found[0]?.answer ?? "";
    task.unmatched = [...new Set([...task.legs.flatMap(leg => leg.unmatched ?? []), ...(found.length > 1 ? unmatchedFigures(task.answer, found.map(leg => leg.answer).join("\n") + task.task) : [])])].slice(0, 6);
    Object.assign(task, { state: "done", reason: found.length ? "" : task.legs[0].reason });
  }
  function begin(task) {
    current = task;
    void work(task).catch(error => {
      if (error !== STOPPED) Object.assign(task, { state: "stopped", reason: words(error).slice(0, 300) });
    }).finally(() => {
      current = null; task.card = null; task.details = ""; task.told = [];
      for (const leg of task.legs) if (!["done", "stuck"].includes(leg.state)) leg.state = "waiting";
      host.save(tasks); changed();
      // Stopped by the owner: her window goes too, unless there is something of theirs in it.
      if (task.reason === BY_OWNER && !task.legs.some(leg => leg.sent?.length || leg.log.some(line => /^(?:Typed|Chose|Ticked|You did a step)/.test(line)))) host.close?.();
      if (task.state === "done") host.finished(task);
    });
  }

  return Object.freeze({
    tasks,
    get current() { return current; },
    /** A plan for the owner to look at. Nothing is opened yet. */
    plan(task, sites = []) {
      const made = { id: host.id(), task: String(task).trim().slice(0, SITE_LIMITS.task), details: "", told: [], created: host.now().toISOString(), state: "plan", reason: "", card: null, answer: "", unmatched: [],
        legs: sites.map(address => ({ address, site: siteOf(address), state: "waiting", answer: "", reason: "", log: [], sent: [] })) };
      const old = tasks.findIndex(each => each.state === "plan");
      if (old >= 0) tasks.splice(old, 1);
      tasks.unshift(made); tasks.length = Math.min(tasks.length, 20); changed();
      return made;
    },
    /** Shops or pages for a task that named none. One search, on request. */
    async suggest(id, search) {
      const task = tasks.find(each => each.id === id), sites = [];
      for (const hit of await host.search(search)) if (!/(?:^|\.)(?:youtube|reddit|facebook|wikipedia|pinterest|tiktok|instagram|quora)\./.test(new URL(hit.url).hostname) && siteAddress(hit.url) && !sites.some(site => siteOf(site) === siteOf(hit.url))) sites.push(hit.url);
      if (task?.state === "plan") { task.legs = sites.slice(0, 3).map(address => ({ address, site: siteOf(address), state: "waiting", answer: "", reason: "", log: [], sent: [] })); changed(); }
      return sites.length;
    },
    start(id, { task: said, details, sites }) {
      const task = tasks.find(each => each.id === id);
      if (task?.state !== "plan") return "This task is no longer waiting.";
      if (current) return "She is already working on a website. Stop that first.";
      if (host.permission() === "deny") return "Web access is set to Deny in Tool permissions. Turn it on first.";
      const addresses = sites.map(siteAddress), problem = taskProblem({ task: said, details, sites: addresses.some(site => !site) ? sites : addresses });
      if (problem) return problem;
      Object.assign(task, { task: said.trim(), details: details.trim(), state: "running",
        legs: addresses.map(address => ({ address, site: siteOf(address), state: "waiting", answer: "", reason: "", log: [], sent: [], unmatched: [] })) });
      changed(); begin(task);
      return "";
    },
    /** The owner's answer to the card: "yes", "no", "skip", "done" or words. */
    answer(id, reply) { if (current?.id === id && current.card) answerCard?.(reply); },
    stop(id) {
      const task = tasks.find(each => each.id === id);
      if (!["running", "asking"].includes(task?.state)) return;
      Object.assign(task, { state: "stopped", reason: BY_OWNER });
      if (turns.asking) host.cancelAsk();
      answerCard?.("skip"); changed();
    },
    remove(id) {
      const at = tasks.findIndex(each => each.id === id);
      if (at < 0 || tasks[at] === current) return;
      tasks.splice(at, 1); host.save(tasks); changed();
    },
  });
}

/** What she says in the conversation when it is over. */
export function siteReply(task) {
  const sent = task.legs.flatMap(leg => (leg.sent ?? []).map(label => `“${label}” on ${leg.site}`));
  const missed = task.legs.filter(leg => leg.state === "stuck");
  return [task.answer || `I could not finish this. ${task.reason}`, sent.length ? `With your yes I pressed ${sent.join(" and ")}.` : "I sent and bought nothing.",
    task.answer && missed.length ? `I got nowhere on ${missed.map(leg => leg.site).join(" and ")}.` : ""].filter(Boolean).join("\n\n");
}
