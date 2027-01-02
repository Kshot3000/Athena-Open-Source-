/**
 * SHOP-TALK-1: does what was said about the last thing from the Workshop and
 * the last website task. The sentences are read in shop-talk.mjs, without a
 * model. Read by views-does.mjs when one of them was spoken of, or an order
 * needs a website.
 */
import { stillOn } from "./near-talk.mjs";
import { askSite, siteNamed, siteTalk, siteless, sitesSaid, workshopTalk } from "./shop-talk.mjs";

/** @param {object} app what the app lends, as in views-does.mjs */
export function makeThings(app) {
  const { answerLocally, workshop, workshopView, siteRunner, sitesView, phone } = app, asking = new WeakMap();
  const put = (t, content, words, source, options) => { answerLocally(t, content, words, source, options); return true; };
  const newest = () => workshop.find(workshopView.shown) ?? workshop.current ?? workshop.projects[0];
  const STEP = { queued: "It waits for the one before it", writing: "I'm writing it", testing: "I'm trying it out", fixing: "I found a fault and I'm fixing it" };

  function onShop(content, t, near, options) {
    const { now } = near;
    const project = newest(); if (!project) return null;
    // With an answer of her model in between, it must name the thing, or the talk must still have been on it. "Make it shorter" is then about that answer.
    if (!now && (/\b(?:shorter|simpler|longer|bullets?)\b/i.test(content) || !stillOn(t, near.message)) && !/\b(?:app|game|script|program|workshop|buttons?|calculator|code)\b/i.test(content)) return null;
    const got = workshopTalk(content, { kind: project.kind, busy: workshop.busy(project), state: project.state, versions: project.versions.length, name: project.name, step: STEP[project.state], code: Boolean(project.code) }); if (!got) return null;
    const tell = words => put(t, content, words, "workshop", options);
    if (got.change || got.do === "retry") {
      if (!app.ready()) return tell("My brain has to be loaded before I can change it. Open Models under Downloads, or wait until it is awake."); const refused = got.change ? workshop.change(project.id, got.change) : workshop.retry(project.id); if (refused) return tell(refused);
      workshopView.open(project.id); return tell(got.say || `I'm changing **${project.name}** now, and I try it out again. I tell you when it is done. If you like it less, say “undo that”.`);
    }
    if (got.do === "undo") { workshop.undo(project.id); workshopView.open(project.id); } else if (got.do === "stop") workshop.stop(project.id); else if (got.do === "run") { workshopView.open(project.id); void workshop.run(project.id); } else if (got.do) workshopView.does(got.do, project);
    return tell(got.say);
  }

  async function onSite(content, t, now, options) {
    const task = siteRunner.current ?? siteRunner.tasks[0]; if (!task || !now && !/\b(?:website|site|window|cheaper|price)\b/i.test(content)) return null; const sites = sitesSaid(task.legs.map(leg => leg.address));
    const got = siteTalk(content, { state: task.state, sites, card: Boolean(task.card), reason: task.reason, last: task.legs.flatMap(leg => leg.log).at(-1) ?? "" }); if (!got) return null; let words = got.say;
    if (got.sites) { const all = [...new Set([...task.legs.map(leg => leg.address), ...got.sites])], made = siteRunner.plan(task.task, all.slice(0, 3)); sitesView.open(made.id); words = `Now it is ${sitesSaid(made.legs.map(leg => leg.address)).join(", ")}. Say “start” when it is right.`; }
    if (got.do === "start") words = await sitesView.start(task) || words; if (got.do === "stop") siteRunner.stop(task.id); if (got.do === "show") sitesView.open(task.id); return put(t, content, words, "site", options);
  }

  return Object.freeze({
    /** What follows on the last answer: `near` is from near-talk.mjs. */
    async more(content, t, near, options) {
      const wanted = near.now && asking.get(near.message);
      if (wanted) {
        const got = siteNamed(content); if (got?.off) return put(t, content, "All right, I ordered nothing.", "site", options);
        if (got?.unsure) { put(t, content, `I need its address, such as ${got.unsure.toLowerCase().replace(/[^a-z0-9]/g, "") || "example"}.com if that is theirs. Or say “you pick”.`, "site", options); asking.set(t.messages.at(-1), wanted); return true; }
        if (got?.sites) return app.handleSiteRequest({ action: "start", task: wanted.task, sites: got.sites }, content, t, options) || null;
        if (got?.none) { sitesView.begin(wanted.task, []); return put(t, content, "I set it up in Websites. Press “Find websites for me” there, and I look for some. That sends the task as a search. Then check them and press Start.", "site", options); }
      }
      return near.message.source === "workshop" ? onShop(content, t, near, options) : onSite(content, t, near.now, options);
    },
    /** An order that needs a website and names none. */
    begin(content, t, options) {
      const wish = siteless(content); if (!wish) return null; put(t, content, askSite(wish, phone), "site", options); if (!phone && !wish.vague) asking.set(t.messages.at(-1), wish); return true;
    },
  });
}
