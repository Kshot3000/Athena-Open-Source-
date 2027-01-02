/**
 * WORK-REAL-1: does what was said over the resume, and begins one from a
 * sentence the older reader does not know ("a resume for my daughter", "I've
 * never had a job"). resume-real.mjs reads the sentences, resume-talk.mjs does
 * what it always did, and the store keeps the resume. The resume counts as
 * spoken of while her last answer was about it, and a few turns longer while its
 * page lies open. Read with quick-answers.mjs, after the home screen. In English.
 */
import { asMine, resumeOrder, resumeReal, resumeStart, works } from "./resume-real.mjs";
import { answerResumeTalk, jobLine, lifted, parseResumeTalk } from "./resume-talk.mjs";

const PUT_THAT = /^(?:(?:can you|please|i (?:need|want) to|ok|so|let's|help me) )*(?:put|add|get|write|include) (?:that|this|it|that job) (?:on|to|in|into|onto) my (?:r[ée]sum[ée]|cv)[.!? ]*$/i;
/** @param {object} app what the app lends: the resume and its page, and how an answer is written down */
export function resumeTalking(app) {
  const { resume: store, view, answerLocally, lately } = app, held = new WeakMap();
  function tell(t, content, text, options, now = {}, keep = {}) { answerLocally(t, content, text, "resume", options); const last = t.messages.at(-1); lately.set(last, now); held.set(last, keep); return true; }
  const redraw = open => { if (view.isOpen) view.refresh(); else if (open) view.open(); };
  /** Whose resume it is: the owner's own, until it was said that it is for somebody else. */
  const other = t => t.messages.slice(-24).reverse().map(message => held.get(message)?.other).find(said => said !== undefined) ?? false;

  /** @returns true when it was answered, a promise of it, or null */
  function hear(content, said, t, options, draft) {
    if (content.length > 500 || app.urgent(content) || order(content, t)) return null; const last = t.messages.at(-1), near = last?.source === "resume", empty = !store.begun, first = resumeStart(content, { empty });
    // "I worked at a daycare for 5 years." "I need to put that on my resume."
    if (PUT_THAT.test(content)) { const told = t.messages.filter(({ role }) => role === "user").at(-1)?.content ?? "", wish = works(told.replace(/[.!\s]+$/, ""), new Date()) ?? parseResumeTalk(told, store.now, {}); if (wish?.do === "job" || wish?.role) { const one = { do: "job", role: wish.role, at: wish.at, when: wish.when }, done = answerResumeTalk(one, store, { owner: app.owner() }); view.open(); return tell(t, content, done.text, options, done.lately, { asked: done.lately.ask }); } }
    if (first?.have) { if (!empty) view.open(); const all = answerResumeTalk({ do: "tell" }, store, { owner: app.owner() }); return tell(t, content, empty ? "Not yet. Tell me where you worked, such as “I was a cashier at Target from 2019 to 2023”, and I begin one." : `Yes. ${all.text}`, options, all.lately); }
    if (first?.again) { view.open(); return tell(t, content, "Here is your resume, as you left it. Say “start over” for an empty one.", options); }
    if (first) { if (!first.open) return tell(t, content, first.say, options, near ? lately.get(last) : {}, { other: first.other }); if (first.other || empty) return begin(first, content, t, options, draft); return tell(t, content, first.say, options, {}, { asked: first.asked, other: false }); }
    const mine = other(t) ? asMine(content) : content, late = t.messages.slice(view.isOpen ? -12 : -4).findLast(({ source }) => source === "resume"); if (!near && !late) return null; if (!near && !view.isOpen && !/\b(?:resume|cv)\b|^i (?:worked|was|have|quit|left|know|can)\b|^my\b|^(?:add|put|take|remove|change|make it|move)\b/i.test(mine)) return null;
    return on(content, t, options, near ? held.get(last) ?? {} : {}, near ? lately.get(last) ?? {} : late ? { job: lately.get(late)?.job } : {});
  }
  /** "Write a cover letter for it" and "what jobs could I get": her model gets what the resume says, and nothing that it does not say. */
  function order(content, t) {
    const near = t.messages.slice(-6).some(({ source }) => source === "resume") || view.isOpen, owner = app.owner(), name = store.now.name.trim(); if (!store.begun) return null;
    return resumeOrder(content, store.now, { near, own: !name || !owner || name.toLowerCase().startsWith(owner.toLowerCase().split(" ")[0]) });
  }
  async function begin(first, content, t, options, draft) {
    if (!await app.awake(view, t, draft)) return true; view.open(); if (first.other) store.keep({ ...store.now, name: "" }); view.refresh(); return tell(t, content, first.say, options, { ask: first.asked === "name" ? "name" : "" }, { asked: first.asked, other: !!first.other });
  }

  function on(content, t, options, before, was) {
    const theirs = before.other ?? other(t), mine = theirs ? asMine(content) : content, owner = theirs ? "" : app.owner(), got = resumeReal(mine, { resume: store.now, asked: before.asked ?? was.ask ?? "", offer: before.offer, job: was.job, near: !!Object.keys(was).length || !!before.asked || t.messages.at(-1)?.source === "resume", today: new Date() }), keep = { other: theirs };
    const say = (text, now = {}, more = {}) => tell(t, content, theirs ? ofThem(text) : text, options, { ...(was.job !== undefined && { job: was.job }), ...now }, { ...keep, ...more });
    if (!got) return theirs && mine !== content ? older(mine) : null; const from = store.now, put = fields => store.keep({ ...from, ...(!from.name.trim() && owner && { name: owner }), ...fields });

    if (got.ask) return older(got.ask);
    if (got.wish) return obey(got);
    if (got.many || got.lists) { let now = was; for (const one of got.many ?? got.lists) now = one.more ? (store.keep({ ...store.now, more: [store.now.more.trim(), one.more].filter(Boolean).join("\n") }), now) : answerResumeTalk(got.many ? { do: "job", ...one } : { do: "list", ...one }, store, { owner, lately: now }).lately; redraw(); return say(got.many ? `On your resume now: ${got.many.map(jobLine).join("; ")}. What did you do there? Say it in your own words.` : `${got.lists.map(one => one.more ? one.more : `Under ${one.list === "skills" ? "Skills" : "Languages"}: ${store.now[one.list]}`).join(". ")}.`, { ...now, before: from, ...(got.many && { ask: "did" }) }, got.many ? { asked: "did" } : {}); }
    if (got.fields && got.job !== undefined) { const [jobs, spot] = lifted(from.jobs.map((one, at) => at === got.job ? { ...one, ...got.fields } : one), got.job); put({ jobs }); redraw(); const one = store.now.jobs[spot], [more, ask] = next(one); return say(`On your resume now: ${jobLine(one)}.${more}`, { job: spot, before: from, ask, last: { list: "jobs", at: spot } }, { asked: ask }); }
    if (got.school !== undefined) { put({ schools: from.schools.map((one, at) => at === got.school ? { ...one, ...got.fields } : one) }); redraw(); const one = store.now.schools[got.school]; return say(`On your resume now: ${[one.what, one.at, one.when].filter(Boolean).join(", ")}.`, { before: from }); }
    if (got.first !== undefined) { const jobs = [from.jobs[got.first], ...from.jobs.filter((_, at) => at !== got.first)]; put({ jobs }); redraw(); return say(got.say, { job: 0, before: from }); }
    if (got.put) { put(got.put); redraw(); return say(got.say, { before: from }); }
    if (got.short) { const many = view.isOpen ? view.pages : 0, rest = "Short lines help: say “take out” and the name of an old or short job, or of a skill that every job asks for."; return say(many === 1 ? `It is on one page already. ${rest}` : many > 1 ? `It takes ${many} pages now. ${rest}` : `One page is right for most people. ${rest}`); }
    if (got.better) {
      const job = from.jobs[was.job]?.did.trim() ? was.job : from.jobs.findIndex(({ did }) => did.trim()); if (job < 0 && !from.about.trim()) return say("There is nothing written yet that I could word better. Tell me first what you did in a job, in your own words.");
      const what = job >= 0 ? from.jobs[job].at || from.jobs[job].role : ""; if (!view.isOpen) view.open(); view.refresh(); void Promise.resolve(app.awake(view, t, "")).then(ready => ready && setTimeout(() => view.better(job), 60)); return say(`I am rewording ${job >= 0 ? `what you did at ${what}` : "the lines about you"}. My words stand under yours on the page in a moment. Read them, and press “Use this” if every word is true.`, { job });
    }
    if (got.look) { const told = answerResumeTalk({ do: "tell" }, store, { owner, lately: was }); if (!store.begun) return say("There is nothing on it yet. Tell me where you worked, such as “I was a cashier at Target from 2019 to 2023”.", {}, {}); redraw(true); if (!got.missing) return say("Here it is, as it stands.", told.lately); const text = answerResumeTalk({ do: "tell", missing: true }, store, { owner, lately: was }); return say(text.text, text.lately); }
    return say(got.say, {}, { offer: got.offer, asked: got.asked });

    function next(one) { return !one.role.trim() ? [" What was your job there?", "role"] : !one.at.trim() ? [" Where was that?", "at"] : !one.did.trim() ? [" What did you do there? Say it in your own words.", "did"] : ["", ""]; }
    function obey({ wish, tail = "", role = "", asks = "", save = false }) {
      const told = answerResumeTalk(wish, store, { owner, lately: was }); let { text, lately: now } = told;
      // What was done there says what the work is called: "I drove a forklift".
      if (role && store.now.jobs[wish.at] && !store.now.jobs[wish.at].role.trim()) { store.keep({ ...store.now, jobs: store.now.jobs.map((one, at) => at === wish.at ? { ...one, role } : one) }); text = `On your resume now: ${jobLine(store.now.jobs[wish.at])}. ${text.replace(/ On the page, .*$/, "")}`; now = { ...now, before: from }; }
      if (wish.do === "job") { const at = now.job ?? 0, one = store.now.jobs[at]; if (one && !one.at.trim() && !/^stay-at-home/i.test(one.role)) { text = `On your resume now: ${jobLine(one)}. Where was that?`; asks = "at"; now = { ...now, ask: "" }; } else if (/^Stay-at-home/i.test(one?.role ?? "")) { text = `On your resume now: ${jobLine(one)}. It counts: say what you kept running, such as “I planned the budget and drove three kids to school”.`; now = { ...now, ask: "did" }; } }
      // A title and no job yet: where was it?
      if (wish.do === "lines" && wish.rows.length === 1 && wish.rows[0].field === "title" && asks === "where") text += " Where did you do that work?";
      if (asks === "school") text += " What is the school called?"; if (wish.do === "list" && before.asked === "where") asks = "where"; redraw(told.open); say(text + (save && !told.save ? "" : tail), now, { asked: asks || now.ask || "" }); if (told.save) { if (!view.isOpen) view.open(); void view.save(told.save); } return true;
    }
    /** The same sentence in words the older reader knows. */
    function older(text) { const wish = parseResumeTalk(text, store.now, was) ?? parseResumeTalk(text.replace(/^i\b/, "I"), store.now, was); return wish ? obey({ wish }) : null; }
  }
  /** Her answers about somebody else's resume do not say "you". */
  const ofThem = text => text.replace(/\bYour (?=(?:name|phone|email|address|title|website)\b)/g, "The ").replace(/\byour resume\b/g, "the resume").replace(/ on your\b/g, " on the").replace(/What was your job there\?/, "What was the job there?").replace(/What did you do there\? Say it in your own words\./, "What was done there?").replace(/\byour (?=(?:name|school|skills)\b)/g, "the ");
  return { hear, order };
}
