/**
 * JOB-TALK-1: does what was said about a long job, and answers from what the
 * job really holds. job-real.mjs reads the sentence, job-runner.mjs does the
 * work. A plan starts by a word only when the owner has had its searches before
 * their eyes; if not, they are read out first. Read with quick-answers.mjs.
 */
import { JOB_LIMITS, cameBackEmpty, gapWords, gaps, jobStatus, plansSeen, reportFileName, reportMarkdown, searchFor, stillOpen } from "./jobs.mjs";
import { CHECKER, helperName } from "./job-team.mjs";
import { jobReal, questionFrom, stemsOf } from "./job-real.mjs";
import { searchGoesTo } from "./search-service.mjs";

/* asked in English only */
const plain = text => String(text ?? "").replace(/\s*\[[\d,\s]+\]/g, "").trim(), count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`, safe = text => String(text).replace(/[*_`[\]<>]/g, "");
const joined = list => list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")} or ${list.at(-1)}`, also = list => list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")} and ${list.at(-1)}`;
const answered = job => job.parts.filter(part => part.state === "done" && part.text);
const LATER = "I tell you here when it's ready.", trouble = error => String(error?.message ?? error).replace(/^Error: /, "").replace(/([^.!?])$/, "$1.");
/** The first sentences of an answer, for what she has so far. */
const start = text => { const own = plain(text).replace(/\n[\s\S]*$/, ""), cut = /^[\s\S]{60,260}?[.!?](?=\s|$)/.exec(own)?.[0]; return cut ?? (own.length > 300 ? `${own.slice(0, 280).replace(/\s\S*$/, "")} …` : own); };
/** What she says when a plan is begun from the chat. */
export const planBegun = topic => `I'm drawing up a plan for ${topic}, with a helper for each question. Look it over in Long jobs, then press Start or say “start”. Nothing is sent until you do.`;
/** What can't be answered without knowing which job is meant. */
const needs = ["stop", "go", "delete", "progress", "doing", "found", "whole", "part", "sources", "trust", "missing", "word", "copy", "mail", "print", "view", "when", "retry", "deeper", "more", "anew", "approve", "plan", "discard", "dropq", "setq", "idle"];
/** Which states an order can be about, the likeliest first, when no name was said. */
const FITS = { stop: ["running", "planning", "paused", "plan", "stopped"], go: ["paused", "stopped", "plan", "running"], progress: ["running", "planning", "paused", "stopped", "plan", "done"], found: ["done", "running", "stopped", "paused"], whole: ["done", "running", "stopped", "paused"], delete: null, view: null };

/**
 * @param {{ answerLocally: Function, runner: any, view: any, begin: (topic: string, deep: boolean, content: string, chat: any, options: any) => any, when: (date: Date) => string,
 *   finish: (message: any, words: string) => void, phone: boolean, voice: () => boolean, aloud: (message: any) => any, copy: (text: string) => Promise<any>, word: (name: string, text: string) => Promise<any>,
 *   mail: ((text: string, title: string) => boolean) | null, print: (chat: any, title: string) => void }} app
 */
export function jobTalking(app) {
  const { answerLocally, runner, view } = app, lately = new WeakMap(), find = id => runner.jobs.find(job => job.id === id), called = job => `“${safe(job.topic)}”`;

  /**
   * JOB-BACK-1: a question to her model or a sum in between, and "start" still means the plan that waits. Only what
   * can hardly mean that other answer: "tell me more", "copy it" and "are you sure" are about what she said last.
   */
  function back(content, at, last, messages) {
    if (at.near || last?.role !== "assistant" || last.source && last.source !== "exact") return null;
    const job = find(messages.slice(-8).findLast(each => each.source === "job" && each.job)?.job); if (!job) return null; const wish = jobReal(content, { ...at, near: true, about: job.id }); if (!wish) return null;
    const plan = job.state === "plan", live = ["running", "planning"].includes(job.state);
    return ["dropq", "setq", "plan", "more"].includes(wish.do) && plan || wish.do === "approve" && /\b(?:start|send|approve)/i.test(content) || ["stop", "progress", "doing"].includes(wish.do) && live || wish.do === "go" && ["paused", "stopped"].includes(job.state)
      || ["missing", "part"].includes(wish.do) && job.state === "done" && wish.at !== -1 || wish.do === "delete" && !last.source ? wish : null;
  }
  /** The report for her model, when something is asked about it that it does not say in so many words. "" for anything else. */
  function note(asked, messages, room = 5000) {
    const job = find(messages.findLast(each => each.source === "job" && each.job)?.job), text = String(asked ?? ""); if (!job || job.state !== "done" || cameBackEmpty(job) || text.length > 300) return ""; const topic = stemsOf(job.topic);
    if (!stemsOf(text).some(word => topic.includes(word)) && !/\b(?:it|its|they|them|those|these|one|ones|report|research)\b/i.test(text) && !/^(?:why|how so|which|should i|explain|shorter|longer|simpler)\b/i.test(text)) return "";
    const all = [job.summary, ...job.parts.map(part => `${part.question}\n${part.text || "No answer was found."}`)].map(plain).filter(Boolean).join("\n\n");
    return `This is the report you wrote for me on “${job.topic}”, from ${job.sources.length ? "web pages" : "what you know"}. Answer from it, and say so when it does not tell:\n\n${all.length > room ? `${all.slice(0, room)}…` : all}`;
  }

  /** @returns true when it was answered (or a promise of it), or null */
  function hear(content, said, t, options) {
    const last = t.messages.at(-1), near = last?.role === "assistant" && last.source === "job", kept = near ? lately.get(last) ?? {} : {};
    const at = { near, jobs: runner.jobs, about: last?.job ?? "", asking: kept.asking === true, sure: kept.sure ?? null, which: kept.which ?? null };
    const wish = jobReal(content, at) ?? (said && said !== content ? jobReal(said, at) : null) ?? back(content, at, last, t.messages); if (!wish) return null;
    // Another tool was spoken of just now: "read me the report" may be about what that one made.
    if (!near && last?.role === "assistant" && last.source && (wish.loose || !wish.id && !wish.ids) && !["ask", "start", "list"].includes(wish.do) && !/\b(?:research|long jobs?|helpers)\b/i.test(content)) return null;
    return does(wish, content, t, options, kept, near);
  }
  function does(wish, content, t, options, kept, near) {
    // What was spoken of stays spoken of: "can I close you" between two sentences about one report loses nothing.
    const spoken = near ? t.messages.at(-1)?.job : "";
    const tell = (words, keep = {}) => { const id = [keep.id, spoken].find(each => each && find(each)); answerLocally(t, content, words, "job", { ...options, ...(id && { job: id }) }); lately.set(t.messages.at(-1), keep); return true; };
    /** Says what she is doing, then puts the answer in its place. */
    const later = (words, job, work) => {
      tell(words, { id: job.id }); const message = t.messages.at(-1);
      void work().catch(error => `That did not work: ${trouble(error)}`).then(said => app.finish(message, said)); return true;
    };
    if (wish.do === "ask") return tell("Gladly. What should I look into? Name it in a few words, such as “the best e-bikes for steep hills”. I draw up a plan first, and nothing is searched until you say so.", { asking: true });
    if (wish.do === "start") return app.begin(wish.topic, wish.deep === true, content, t, options);
    if (wish.do === "no") return tell("All right, everything stays as it is.", kept.sure?.id ? { id: kept.sure.id } : {});
    if (wish.do === "yes") return does(kept.sure, content, t, options, { ...kept, sure: null, yes: true }, near);
    if (wish.do === "this") return does({ ...kept.which.then, id: wish.id }, content, t, options, kept, near);

    // ── Which job ──
    let job = find(wish.id);
    if (!job && needs.includes(wish.do)) {
      const fits = FITS[wish.do], all = wish.ids ? wish.ids.map(find).filter(Boolean) : fits ? fits.flatMap(state => runner.jobs.filter(each => each.state === state)) : runner.jobs;
      if (!all.length) {
        // "Stop the job" with nothing running may mean something else entirely.
        if (!near && !/\b(?:research|long jobs?|helpers)\b/i.test(content)) return null;
        return tell(wish.do === "stop" ? "Nothing is running, so there is nothing to stop." : wish.do === "go" && runner.jobs.length ? "No research is waiting to go on. Say “research” and a topic to begin a new one." : "I have no research for you yet. Say “research” and a topic, and I draw up a plan for you to look over.");
      }
      // The newest of several with one topic is meant, except when something would be lost.
      const first = wish.ids || !fits ? all : all.filter(each => each.state === all[0].state || ["done", "delete"].includes(wish.do)), topics = new Set(first.map(each => each.topic.toLowerCase()));
      if (first.length > 1 && (wish.do === "delete" || topics.size > 1 && wish.ids)) return tell(`Which one: ${joined(first.slice(0, 6).map(each => topics.size < first.length ? `${called(each)} from ${app.when(new Date(each.created))}` : called(each)))}?`, { which: { ids: first.slice(0, 6).map(each => each.id), then: wish } });
      job = first[0];
    }
    const here = job ? { id: job.id } : {}, lacks = job ? gaps(job) : null;
    const planWords = rows => `${rows.map((row, i) => `${i + 1}. ${safe(row.question)}${row.search.trim() ? ` I search for “${safe(row.search)}”.` : " From what I know already."}`).join("\n")}`;
    const planned = () => { const own = view.edited?.(job.id); return { rows: own?.rows ?? job.parts.map(({ question, search }) => ({ question, search })), check: own?.check ?? job.check }; };
    const stillPlanning = () => tell(`I'm still writing the plan for ${called(job)}. Nothing is searched yet.`, here);
    const noPlan = () => tell(`The plan for ${called(job)} is under way already, so its questions stay. You can still say “also find out” and a question, or “stop it”.`, here);
    /** Other questions on the plan, and what it is now. */
    const change = (rows, words) => {
      const before = planned().rows, problem = runner.change(job.id, rows); if (problem) return tell(problem, here); view.redraw?.(); plansSeen.add(job.id);
      return tell(`${words} That makes ${count(job.parts.length, "question")}. Say “start” and I send my helpers out, or “what are the questions” to hear them.`, { ...here, undo: before });
    };
    const stands = () => {
      if (job.state === "planning") return `I'm still writing the plan for ${called(job)}. Nothing is searched yet.`;
      if (job.state === "plan") return `The plan for ${called(job)} is ready and waits for you. Say “start”, or “what are the questions” to hear it first.`;
      if (job.state === "done") return cameBackEmpty(job) ? `I could not answer anything about ${called(job)}. ${gapWords(lacks).replace("her searches", "my searches")} Say “try again”, or “answer it without the web”.`.replace(/ {2,}/g, " ") : lacks.missing ? `The report on ${called(job)} is not complete: ${lacks.answered} of ${count(lacks.all, "question")} ${lacks.answered === 1 ? "has" : "have"} an answer.${job.again ? ` I try the missing ones again ${app.when(new Date(job.again))}, if Athena is open then.` : " Say “try again”, or “what did you find”."}` : `It's finished: the report on ${called(job)} is ready. Say “what did you find” or “open the report”.`;
      const done = job.parts.filter(part => ["done", "failed"].includes(part.state)).length;
      if (job.state !== "running") return `${called(job)} stands still at ${done} of ${count(job.parts.length, "question")}.${job.reason ? ` ${trouble(job.reason)}` : ""} Say “go on” and I pick it up from there.`;
      if (runner.working && runner.working !== job) return `${called(job)} has its turn after the report on ${called(runner.working)}. I do one at a time.`;
      const now = jobStatus(job).replace(/^\d+ of \d+ answered(?:\. )?/, "");
      return `${done ? `${done} of ${count(job.parts.length, "question")} on ${called(job)} ${done === 1 ? "is" : "are"} done` : `No question on ${called(job)} is answered yet, out of ${job.parts.length}`}.${now ? ` ${now}.` : ""}`;
    };

    switch (wish.do) {
      // ── The plan ──
      case "plan": {
        if (job.state === "planning") return stillPlanning(); const { rows } = job.state === "plan" ? planned() : { rows: job.parts }; if (job.state === "plan") plansSeen.add(job.id);
        return tell(`${job.state === "plan" ? `For ${called(job)} I want to find out:` : `These are the questions on ${called(job)}:`}\n\n${planWords(rows)}\n\n${job.state === "plan" ? `The searches go to ${searchGoesTo()}. Say “start”, or change it: “remove number 2”, “add a question about …”.` : stands()}`, here);
      }
      case "approve": {
        if (job.state === "planning") return stillPlanning(); if (job.state !== "plan") return tell(stands(), here);
        const web = wish.web !== false, { rows, check } = planned();
        if (web && !plansSeen.has(job.id)) { plansSeen.add(job.id); return tell(`Here is what I would search for ${called(job)}, so that you have seen it first:\n\n${planWords(rows)}\n\nThe searches go to ${searchGoesTo()}. Say “start” once more and I send exactly these.`, here); }
        const problem = runner.approve(job.id, rows, { web, check, deeper: job.deeper }); if (problem) return tell(problem, here); view.redraw?.();
        const waits = runner.working && runner.working !== job ? ` They begin when the report on ${called(runner.working)} is done, because I do one at a time.` : "";
        return tell(web ? `My helpers are on their way: ${count(job.parts.length, "question")} on ${called(job)}, with just the searches from the plan.${waits} ${LATER} You can keep chatting until then.` : `I'm writing about ${called(job)} from what I know already. Nothing is searched, so check what matters.${waits} ${LATER}`, here);
      }
      case "discard": {
        if (job.state === "planning") runner.stop(job.id); else if (job.state === "plan") runner.remove(job.id); else return tell(stands(), here);
        view.redraw?.(); return tell(`All right, the plan for ${called(job)} is gone. Nothing was searched.`);
      }
      case "dropq": case "setq": {
        if (job.state === "planning") return stillPlanning(); if (job.state !== "plan") return noPlan(); const { rows } = planned(), row = rows[wish.at];
        if (!row) return tell(`I find no such question. These are in the plan:\n\n${planWords(rows)}`, here);
        if (wish.do === "setq") { const { question, about } = questionFrom(wish.text), search = searchFor(job.topic, about); return change(rows.map((each, i) => i === wish.at ? { question, search } : each), `Number ${wish.at + 1} is now “${safe(question)}”${search ? `, and I search for “${safe(search)}”` : ""}.`); }
        if (rows.length < 2) return tell("That is the only question there is. Say “never mind” to drop the whole plan, or add another one first.", here);
        return change(rows.filter((_, i) => i !== wish.at), `“${safe(row.question)}” is out.`);
      }
      case "undo": {
        if (!kept.undo || job === undefined && !find(wish.id)) return null; job = find(wish.id); if (job.state !== "plan") return tell(stands(), here);
        return change(kept.undo, "As it was before.");
      }
      case "more": {
        if (job.state === "planning") return stillPlanning(); const { question, about } = wish.question ? { question: wish.question, about: wish.question } : questionFrom(wish.text), plan = job.state === "plan", search = plan || job.web ? searchFor(job.topic, about) : "";
        if (plan) { const { rows } = planned(); if (rows.length >= JOB_LIMITS.parts) return tell(`A plan holds ${JOB_LIMITS.parts} questions. Take one out first, such as “remove number ${JOB_LIMITS.parts}”.`, here); return change([...rows, { question, search }], `Added: “${safe(question)}”${search ? ` I search for “${safe(search)}”.` : ""}`); }
        const still = job.state === "running", problem = runner.more(job.id, { question, search }); if (problem) return tell(problem, here);
        return tell(`${still ? "One more helper goes after" : "I'm sending a helper after"} “${safe(question)}”${search ? `, with the search “${safe(search)}”` : ", from what I know already"}. ${still ? LATER : "Then I write the short answer anew and tell you here."}`, here);
      }
      case "deeper": {
        if (job.state === "planning") return stillPlanning(); const before = job.state; if (before === "plan" && job.deeper) return tell("That is in the plan already. Say “start” and I send my helpers out.", here);
        const problem = runner.deepen(job.id); if (problem) return tell(problem, here);
        return tell(before === "plan" ? `All right. When the answers are in, I look for what is still missing and send up to ${JOB_LIMITS.followUps} searches of my own. The report shows each one. Say “start” when the plan is right.` : before === "running" ? `All right. After these questions I look for what is still missing and send up to ${JOB_LIMITS.followUps} more searches of my own. The report shows each one.` : before !== "done" ? "All right, I do that after the last question. Say “go on” and I pick the work up again." : `I'm reading the answers for what is still missing, and send up to ${JOB_LIMITS.followUps} more searches of my own. The report shows each one. I tell you here when I'm through.`, here);
      }

      // ── Stop, go on, delete ──
      case "stop": {
        if (job.state === "plan" || job.state === "planning") return does({ do: "discard", id: job.id }, content, t, options, kept, near); if (job.state === "done") return does({ do: "idle", id: job.id }, content, t, options, kept, near);
        if (job.state === "stopped") return tell(`${called(job)} is stopped already. Say “go on” and I pick it up again, or “delete it”.`, here);
        runner.stop(job.id); const done = answered(job).length; return tell(`I stopped working on ${called(job)}. ${done ? `${done} of ${count(job.parts.length, "question")} ${done === 1 ? "has" : "have"} an answer, and ${done === 1 ? "it stays" : "they stay"}. Say “go on” and I pick it up from there, or “what did you find”.` : "Nothing was answered yet. Say “go on” and I pick it up again."}`, here);
      }
      case "idle": return tell(`Nothing is running any more. ${stands()}`, here);
      case "go": {
        if (job.state === "plan" || job.state === "planning") return does({ do: "approve", id: job.id }, content, t, options, kept, near);
        if (["paused", "stopped"].includes(job.state)) { runner.resume(job.id); return tell(`I'm going on with ${called(job)}. ${LATER}`, here); }
        return tell(stands(), here);
      }
      case "delete": {
        if (job.state === "plan" || job.state === "planning") return does({ do: "discard", id: job.id }, content, t, options, kept, near);
        if (!kept.yes) return tell(job.state === "running" ? `Stop working on ${called(job)} and delete what I have so far? That can't be undone.` : `Delete the report on ${called(job)}? That can't be undone.`, { ...here, sure: { do: "delete", id: job.id } });
        if (job.state === "running") runner.stop(job.id); return tell(runner.remove(job.id) ? `The report on ${called(job)} is deleted.` : "That did not work. Open Long jobs and press Delete there.");
      }

      // ── How it stands ──
      case "progress": return tell(`${stands()}${job.state === "running" ? ` ${wish.long ? "I can't say how many minutes it takes: every question means a search, pages to read, an answer and a check of it, one after the other. " : ""}${LATER}` : ""}`, here);
      case "doing": {
        const busy = job.parts.map((part, i) => [part, helperName(i)]).filter(([part]) => ["searching", "reading", "writing", "checking", "fixing"].includes(part.state)); if (job.state !== "running" || !busy.length) return tell(stands(), here);
        return tell(busy.map(([part, name]) => part.state === "checking" ? `${CHECKER} is checking ${name}'s answer to “${safe(part.question)}”` : `${name} is ${part.state === "searching" ? `searching for “${safe(part.search)}”` : part.state === "reading" ? `reading${part.at ? ` ${part.at}` : ""} for “${safe(part.question)}”` : part.state === "writing" ? `writing the answer to “${safe(part.question)}”` : `rewriting the answer to “${safe(part.question)}”`}`).join(". ") + ".", here);
      }
      case "list": {
        if (!runner.jobs.length) return tell("There is none yet. Say “research” and a topic, and I draw up a plan for you to look over."); const some = runner.jobs.slice(0, 12), one = some.length === 1;
        return tell(one ? `One, on ${called(some[0])}: ${standing(some[0])}` : `${runner.jobs.length} so far:\n\n${some.map(each => `- **${safe(each.topic)}**: ${standing(each)}`).join("\n")}\n\nSay “open” or “what did you find about” with the name of one.`, one ? { id: some[0].id } : {});
      }

      // ── What she found ──
      case "found": {
        if (job.state === "plan" || job.state === "planning") return tell(stands(), here); const have = answered(job); if (!have.length) return tell(job.state === "running" ? `Nothing yet. ${stands()} ${LATER}` : stands(), here);
        const short = job.state === "done" ? plain(job.summary) : "";
        if (short) return tell(`${lacks.missing ? `This is what I have on ${called(job)}, and ${lacks.missing === 1 ? "one question has" : `${lacks.missing} questions have`} no answer. ` : ""}${short}\n\nSay “tell me more” for the whole report, or “where did you get that”.`, here);
        return tell(`${job.state === "done" ? `About ${called(job)}:` : `So far I have ${have.length} of ${count(job.parts.length, "answer")} on ${called(job)}:`}\n\n${have.map(part => `**${safe(part.question)}** ${start(part.text)}`).join("\n\n")}`, here);
      }
      case "whole": {
        const have = answered(job); if (!have.length) return tell(stands(), here); const silent = wish.aloud && !app.voice(), missing = job.parts.filter(part => part.state === "failed"), short = plain(job.summary);
        answerLocally(t, content, `${silent ? "I have no voice right now, so here it is to read.\n\n" : ""}**${safe(job.topic)}**${short ? `\n\n${short}` : ""}\n\n${have.map(part => `**${safe(part.question)}**\n\n${plain(part.text)}`).join("\n\n")}${missing.length ? `\n\nI found no answer to ${also(missing.map(part => `“${safe(part.question)}”`))}.` : ""}`, "job", { ...options, job: job.id, silent: wish.aloud && !silent });
        const message = t.messages.at(-1); lately.set(message, here); if (wish.aloud && !silent) app.aloud(message); return true;
      }
      case "part": {
        const part = job.parts[wish.at]; if (!part) return tell(`The report on ${called(job)} says nothing about ${/^(?:the|a|an|my|your)\b/i.test(wish.text) ? "" : "“"}${safe(wish.text)}${/^(?:the|a|an|my|your)\b/i.test(wish.text) ? "" : "”"}. Shall I send a helper after it?`, { ...here, sure: { do: "more", id: job.id, text: `about ${wish.text}` } });
        if (!part.text) return tell(part.state === "failed" ? `“${safe(part.question)}” has no answer. ${trouble(part.note.replace(/^Not answered\. /, "") || "Nothing came back.")} Say “try again” and I send a helper once more.` : `That one is not answered yet: “${safe(part.question)}”. ${LATER}`, here);
        return tell(`**${safe(part.question)}**\n\n${plain(part.text)}${part.unmatched.length ? `\n\nNot in the pages I read: ${part.unmatched.join(", ")}. So check ${part.unmatched.length === 1 ? "that figure" : "those figures"}.` : ""}`, here);
      }
      case "sources": {
        const read = job.sources.filter(source => source.opened), seen = job.sources.filter(source => !source.opened); if (!job.sources.length) return tell(answered(job).length ? "From what I know already. No web page was read for it, so check what matters." : stands(), here);
        const row = source => `- [${safe(source.title)}](${source.url.replace(/[()\s]/g, encodeURIComponent)})`;
        return tell(`${read.length ? `I read ${count(read.length, "page")} for ${called(job)}:\n\n${read.slice(0, 12).map(row).join("\n")}` : `No page would open for ${called(job)}.`}${read.length > 12 ? `\n\n${read.length - 12} more stand in the report.` : ""}${seen.length ? `\n\nOf ${count(seen.length, "more page", "more pages")} I know only what the search showed.` : ""}\n\nIn the report a small number behind each fact leads to its page.`, here);
      }
      case "trust": {
        if (!answered(job).length) return tell(stands(), here); const loose = [...new Set(job.parts.flatMap(part => part.unmatched))].slice(0, 6), doubts = job.parts.flatMap(part => part.doubts), web = job.sources.length > 0;
        const words = web ? `My helpers wrote it from ${count(job.sources.length, "page")}${job.check ? `, and ${CHECKER} checked each answer against the pages it came from` : ", and nobody checked it a second time"}.` : "It is from what I know already, with no page behind it.";
        return tell(`${words}${loose.length ? ` ${loose.length === 1 ? "One figure stands" : "Some figures stand"} in none of those pages: ${loose.join(", ")}.` : ""}${doubts.length ? ` For ${count(doubts.length, "sentence")} ${CHECKER} found no support. The report marks ${doubts.length === 1 ? "it" : "them"}.` : ""} I can misread a page, and a page can be wrong, so look at the source before you spend money or decide something important. “Where did you get that” lists them.`, here);
      }
      case "missing": {
        if (job.state !== "done") return tell(stands(), here); const open = stillOpen(job), failed = job.parts.filter(part => part.state === "failed");
        if (failed.length) return tell(`${failed.length === 1 ? "This question has" : "These questions have"} no answer:\n\n${failed.map(part => `- ${safe(part.question)} ${trouble(part.note.replace(/^Not answered\. /, "") || "Nothing came back.")}`).join("\n")}\n\n${lacks.refused ? "The search service wants a rest from me. Say “try later”, or “answer it without the web”." : "Shall I try again?"}`, { ...here, ...(!lacks.refused && { sure: { do: "retry", id: job.id } }) });
        return open ? tell(`Every question has an answer. What they leave open: ${safe(open)}. Shall I send a helper after that?`, { ...here, sure: { do: "more", id: job.id, question: `${open[0].toUpperCase()}${open.slice(1)}` } }) : tell("Nothing that I know of: every question has an answer. Say “dig deeper” and I look for gaps, or “also find out” with a question of yours.", here);
      }
      case "retry": {
        if (job.state !== "done") return tell(stands(), here);
        if (!lacks.missing) return tell(`Every question on ${called(job)} has an answer. Shall I draw up a new plan for it and begin again? The old report stays.`, { ...here, sure: { do: "anew", id: job.id } });
        if (wish.later) { runner.later(job.id); return tell(job.again ? `I try the missing ${lacks.missing === 1 ? "one" : "ones"} again ${app.when(new Date(job.again))}. Keep Athena open until then.` : "That did not work. Say “try again” in half an hour.", here); }
        const web = wish.web !== false; runner.retry(job.id, { web }); return tell(web ? `I'm sending my helpers out again for the ${lacks.missing === 1 ? "one question" : `${lacks.missing} questions`} without an answer. ${LATER}` : `I answer the ${lacks.missing === 1 ? "missing one" : `${lacks.missing} missing ones`} from what I know already, without the web. The report says so. ${LATER}`, here);
      }
      case "anew": return app.begin(job.topic, job.deeper, content, t, options);

      // ── What to do with it ──
      case "view": {
        if (wish.why === "delete") { view.open(); return tell(runner.jobs.length ? "Your reports are open. Choose one and press Delete. I do that one at a time, so nothing is lost by mistake." : "There is none to delete."); }
        view.open(job.id); return tell(job.state === "done" ? `The report on ${called(job)} is open.` : `${called(job)} is open in Long jobs.`, here);
      }
      case "word": case "copy": case "mail": case "print": {
        if (!answered(job).length) return tell(stands(), here); const text = reportMarkdown(job);
        if (wish.do === "copy") return later("One moment.", job, async () => { try { await app.copy(text); } catch { return "This device did not allow copying to the clipboard."; } return `The whole report on ${called(job)} is on the clipboard, with its sources.`; });
        if (wish.do === "word") return later(`I'm making a Word file of the report on ${called(job)}.`, job, async () => { const name = await app.word(reportFileName(job), text); return name ? `Saved ${safe(name)}, with its sources.` : "Nothing was saved."; });
        if (wish.do === "mail") { if (!app.mail) return null; return tell(app.mail(text, `Report: ${job.topic}`) ? "The whole report is in a letter now. Put in who it goes to. Nothing is sent until you press Send." : "Link your email once, and the report opens as a letter. Nothing is sent until you press Send.", here); }
        if (app.phone) return tell("Printing works on the PC. Here you can say “copy it” and print it from another app.", here);
        answerLocally(t, content, `**${safe(job.topic)}**\n\n${text.replace(/^# .*\n+/, "")}`, "job", { ...options, job: job.id, silent: true }); lately.set(t.messages.at(-1), here); app.print(t, job.topic); return true;
      }
      case "when": return tell(job.finished ? `I finished it ${app.when(new Date(job.finished))}. You asked for it ${app.when(new Date(job.created))}.` : stands(), here);

      // ── How long jobs work ──
      case "howlong": return tell(`I can't say it in minutes. Every question means a search, up to ${JOB_LIMITS.pagesPerPart} pages to read, an answer and a check of it, and the questions take turns. So think of a good while, not of a moment. ${LATER}`, here);
      case "tell": return tell(`Yes. ${LATER}${app.phone ? " Keep Athena open for it." : " When Athena is in the background, a notice comes up on your screen too."}`, here);
      case "closed": return tell(app.phone ? "I work on it only while Athena is open. When she is closed or the phone puts her to sleep, the work waits, and goes on from the last finished question when you open her again." : "I work on it only while Athena is running. When she is closed or the PC is off or asleep, the work waits, and goes on from the last finished question afterwards. In Settings, “Stay ready when the window closes” keeps me going by the clock on your taskbar.");
      case "chat": return tell("Yes, just go on. You come first: when you write, I stop working on it for that moment and pick it up again afterwards.");
      case "private": return tell(`The searches go to ${searchGoesTo()}, and my helpers open pages that those searches bring back. Those sites see a visit like any other. Your chats and notes are not sent, and the report stays on this device.`, here);
      default: return null;
    }
    function standing(each) { const have = gaps(each); return each.state === "done" ? cameBackEmpty(each) ? "nothing could be answered." : `${have.missing ? "not complete" : "finished"}, ${app.when(new Date(each.finished || each.created))}.` : `${jobStatus(each).replace(/^./, letter => letter.toLowerCase()).replace(/\.$/, "")}.`; }
  }
  return Object.freeze({ hear, note });
}
/* for every language */
