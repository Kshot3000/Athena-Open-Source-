/**
 * LAST30-APP-1: the "Last 30 days" view.
 *
 * Runs one search across the approved sources, shows what came back in
 * the tunnel (pulse-scene.mjs) and in a plain list that always works,
 * and lets Athena talk through it. Every word shown is counted from the
 * results, quoted from a screened headline, or her model's own read,
 * labelled as that. A source that fails is named with its reason.
 */
import { PULSE_SOURCES, WINDOW_DAYS, admitFeed, briefPrompt, dateText, engagementText, groundBrief, parseBrief, plainTopic, pulseSource, rankPulse, tourScript } from "./pulse-rank.mjs";
import { screenInput } from "./aegis-screen.mjs";
import { language } from "./language.mjs";
import { createPulseScene } from "./pulse-scene.mjs";
import { restWhenClosed, takeBack } from "./rest.mjs";
import { beside } from "./view-frame.mjs";
import { WITHOUT, cutOff } from "./now-reach.mjs";
import { ideaCards } from "./start-page.mjs";
import { planPulse } from "./pulse-plan.mjs";
import { plainTrouble } from "./trouble.mjs";

export { planPulse };

/** Reading time for a caption nobody is speaking. */
export const readingTime = text => Math.max(3200, text.split(/\s+/).length * 330);

/** A date or a count that a line break never cuts in two. */
const inOnePiece = text => text.replaceAll(" ", "\u00a0");

/** Collect every source at once. One that fails never hides the rest. */
export async function collectPulse(topic, { feed, onUpdate = () => {}, stale = () => false }) {
  const statuses = PULSE_SOURCES.map(source => ({ id: source.id, state: "searching", count: 0, reason: "" }));
  const items = [];
  let withheld = 0, today = "";
  await Promise.all(statuses.map(async status => {
    try {
      const found = admitFeed(status.id, await feed(status.id, topic));
      status.state = "done"; status.count = found.items.length;
      items.push(...found.items); withheld += found.withheld;
      if (found.to > today) today = found.to;
    } catch (error) {
      status.state = "failed";
      status.reason = plainTrouble(error).slice(0, 200);
    }
    if (!stale()) onUpdate({ statuses, items, withheld, today });
  }));
  // Arrival order must not change the ranking.
  const order = new Map(PULSE_SOURCES.map((source, index) => [source.id, index]));
  items.sort((a, b) => order.get(a.source) - order.get(b.source));
  return { statuses, items, withheld, today };
}

/** On-topic items shown from each source, so the counts beside the names
 * always add up to the total above them. */
export function shownBySource(stories) {
  const shown = {};
  for (const story of stories) for (const item of story.items) shown[item.source] = (shown[item.source] ?? 0) + 1;
  return shown;
}

/** What stays in the conversation, so she can be asked about it later. */
export function pulseSummary(topic, stories, statuses) {
  const failed = statuses.filter(status => status.state === "failed").map(status => pulseSource(status.id).label);
  const missing = failed.length ? ` No answer from ${failed.join(", ")}.` : "";
  if (!stories.length)
    return failed.length === statuses.length
      ? `I could not search the last 30 days on ${topic}. None of the ${statuses.length} sources answered. Check the internet connection and try again.`
      : `I found nothing public about ${topic} in the last 30 days.${missing}`;
  const safe = text => text.replace(/([\\`*_[\]<>|~])/g, "\\$1");
  const lines = stories.slice(0, 8).map((story, index) => {
    const lead = story.items[0];
    const facts = [pulseSource(lead.source).label, lead.maker && safe(lead.maker), lead.live ? "live market" : dateText(lead.date), engagementText(lead)].filter(Boolean).join(", ");
    return `${index + 1}. ${safe(lead.title)} (${facts})`;
  });
  const total = stories.reduce((n, story) => n + story.items.length, 0);
  return `The last 30 days on ${topic}: ${total} public ${total === 1 ? "item" : "items"} in ${stories.length} ${stories.length === 1 ? "story" : "stories"}, strongest first. These are unverified headlines.\n\n${lines.join("\n")}${missing ? `\n\n${missing.trim()}` : ""}`;
}

export function createPulse(root, host) {
  const $ = name => root.querySelector(`[data-pulse="${name}"]`);
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const ui = Object.fromEntries(["canvas", "labels", "form", "topic", "go", "disclosure", "status", "sources", "list", "detail", "read", "days", "caption", "line", "tour", "whole", "hint", "start", "without", "without-list", "close", "count"].map(name => [name, $(name)]));
  let run = 0, tour = 0, scene = null, scenePending = null, stories = [], today = "", selected = null, topic = "", here = 0, searching = false, touring = false, statuses = [], read = null, reading = false, only = null, onlyDay = null, gap = "", again = 0, tell = () => {};
  if (host.phone) root.dataset.touch = "";

  // On a narrow screen her read heads the list instead of floating, and so do the topics to begin with.
  const narrow = matchMedia("(max-width: 760px)");
  const placeRead = () => { if (narrow.matches) ui.list.before(ui.start, ui.without, ui.read); else { ui.detail.before(ui.read); ui.hint.before(ui.start, ui.without); } };
  narrow.addEventListener("change", placeRead); placeRead();

  const names = PULSE_SOURCES.map(source => source.label);
  ui.disclosure.textContent = `Your topic is sent to ${names.slice(0, -1).join(", ")} and ${names.at(-1)}. No account, no key, nothing else about you.`;

  function openScene() {
    scenePending ??= takeBack(ui.canvas).then(() => createPulseScene(ui.canvas, {
      labels: ui.labels, phone: host.phone,
      onPick: entry => select(entry ? entry.story.id : null, { byOwner: true }),
      onDay: paintDay, onWhole: paintWhole,
    })).then(made => { scene = made; panels(); scene.setWindow(today || new Date().toISOString().slice(0, 10)); /* the empty month has its days marked too */ scene.setStories(stories); if (selected) scene.focus(selected, { instant: true }); paintWhole(); wake(); return made; })
      .catch(() => { root.dataset.scene = "off"; });
  }
  function wake() { if (scene && root.open) scene.start({ motion: host.motion, voice: host.voiceLevel }); }
  /** LAST30-STAGE-2: the tunnel lies in the part of the screen the lists leave free. */
  const side = root.querySelector(".pulse-side"), bar = root.querySelector(".pulse-bar"), foot = root.querySelector(".pulse-foot");
  function panels() {
    const wide = !narrow.matches, info = [ui.detail, ui.read].find(node => !node.hidden);
    const left = wide ? side.offsetLeft + side.offsetWidth : 0, right = wide && beside(root, info) ? root.clientWidth - info.offsetLeft : 0;
    // Her words stand in the free part too, and the tunnel keeps clear of them.
    root.style.setProperty("--free-left", `${left + 18}px`); root.style.setProperty("--free-right", `${right + 18}px`);
    const low = ui.caption.hidden ? foot : ui.caption;
    // On an open folding phone a story lies under the picture, not beside it.
    if (wide && host.phone && info && beside(root, info)) { root.style.setProperty("--free-right", "18px"); scene?.setPanels({ left, right: 0, top: bar.offsetTop + bar.offsetHeight, bottom: root.clientHeight - Math.min(info.offsetTop, low.offsetTop) }); return; }
    scene?.setPanels(wide ? { left, right, top: bar.offsetTop + bar.offsetHeight, bottom: root.clientHeight - low.offsetTop } : { left: 0, right: 0, top: 0, bottom: 0 });
  }
  new ResizeObserver(panels).observe(root); addEventListener("resize", panels);
  /** "Whole month" is offered wherever the whole month is not what is seen. */
  function paintWhole() {
    ui.whole.hidden = selected === null && onlyDay === null && (scene?.whole ?? true) || selected !== null && (host.phone || narrow.matches);  // "All stories" stands on the story there
    paintHint(); paintDay(here);
  }
  /** One quiet line says how to move, and what the bars are. */
  function paintHint() {
    ui.hint.hidden = !stories.length || !scene || searching || touring;
    ui.hint.textContent = host.phone ? "" : ui.whole.hidden ? "Each bar is a day. Click one or turn the wheel to fly in. Drag to walk around the month."
      : "Turn the wheel to travel through the days. Drag to look around.";
  }

  /** OFFLINE-2: with no connection eight sources that did not answer are one reason, and what works without it stands in place of the topics. */
  function paintGap(next) {
    clearTimeout(again); gap = next; root.toggleAttribute("data-gap", !!gap); ui.without.hidden = !gap;
    if (gap && !ui["without-list"].children.length) ui["without-list"].append(...ideaCards(document, WITHOUT.map(({ id, ...idea }) => ({ ...idea, act: () => { close(); host.elsewhere(id); } }))));
    if (gap === "none" && root.open) again = setTimeout(retry, 60_000);
    panels();
  }
  /** The same topic once more, without a word until something answers. */
  async function retry() {
    if (gap !== "none" || searching || !root.open || host.permission() === "deny") return;
    const mine = run, found = await collectPulse(topic, { feed: host.feed, stale: () => mine !== run });
    if (mine !== run || !root.open) return;
    if (found.statuses.every(status => status.state === "failed")) { paintGap(gap); return; }
    settle(found); tell(pulseSummary(topic, stories, statuses));
  }
  globalThis.addEventListener?.("online", () => setTimeout(retry, 1500));

  function renderSources() {
    const shown = shownBySource(stories);
    // Where nothing was found the words above say so: only a source that did not answer is still worth a line, unless none did.
    const over = !searching && statuses.length > 0 && !stories.length, silent = statuses.filter(s => s.state === "failed"), worth = over ? silent.length === statuses.length ? [] : silent.map(s => s.id) : PULSE_SOURCES.map(s => s.id);
    ui.sources.replaceChildren(...PULSE_SOURCES.filter(source => worth.includes(source.id)).map(source => {
      const status = statuses.find(s => s.id === source.id), chip = make("li", "pulse-source"), count = shown[source.id] ?? 0, press = !searching && count > 0, inner = press ? make("button") : chip;
      chip.style.setProperty("--source", source.color);
      chip.dataset.state = status?.state ?? "idle";
      const note = !status ? "" : status.state === "searching" ? "…" : status.state === "failed" ? "no answer" : String(count);
      // A source with something in it is a switch: only its stories, or all again.
      if (press) { inner.type = "button"; inner.setAttribute("aria-pressed", String(only === source.id)); inner.addEventListener("click", () => { only = only === source.id ? null : source.id; if (narrow.matches && selected !== null) select(null, { byOwner: true }); renderSources(); renderList(); }); chip.append(inner); }
      inner.append(make("span", "", source.label), make("small", "", note));
      if (status?.reason) { chip.title = status.reason; chip.append(make("span", "sr-only", status.reason)); }
      return chip;
    }));
  }
  /** The stories the owner asked to see: of one source, of one day, or all. */
  const listed = () => stories.filter(story => story.items.some(item => (only === null || item.source === only) && (onlyDay === null || !item.live && Math.min(WINDOW_DAYS - 1, item.age) === onlyDay)));
  function renderList() {
    side.scrollTop = 0; ui.list.scrollTop = 0; ui.list.dataset.none = listed().length || !stories.length ? "" : "true";
    ui.count.textContent = stories.length ? `${stories.length} ${stories.length === 1 ? "story" : "stories"}` : "";
    ui.list.replaceChildren(...listed().map(story => {
      const lead = story.items[0], row = make("li"), button = make("button", "pulse-story");
      button.type = "button"; button.dataset.story = String(story.id);
      button.setAttribute("aria-pressed", String(selected === story.id));
      button.style.setProperty("--source", pulseSource(lead.source).color);
      const facts = [pulseSource(lead.source).label, lead.maker, lead.live ? "Live" : inOnePiece(dateText(lead.date)), inOnePiece(engagementText(lead))];
      if (story.items.length > 1) facts.push(`${story.items.length} posts`);
      button.append(make("strong", "", lead.title), make("small", "", facts.filter(Boolean).join(" · ")));
      button.addEventListener("click", () => select(story.id, { byOwner: true }));
      row.append(button);
      return row;
    }));
  }
  function renderDays() {
    const perDay = new Array(WINDOW_DAYS).fill(0);
    for (const story of stories) for (const item of story.items) if (!item.live) perDay[Math.min(WINDOW_DAYS - 1, item.age)]++;
    const most = Math.max(1, ...perDay);
    ui.days.replaceChildren(...(today ? perDay.map((n, age) => {
      const day = new Date(Date.parse(`${today}T00:00:00Z`) - age * 86400000).toISOString().slice(0, 10);
      const bar = make("button", "pulse-day"); bar.type = "button"; bar.dataset.age = String(age);
      bar.style.setProperty("--n", (n / most).toFixed(3));
      bar.setAttribute("aria-label", `${dateText(day, true)}, ${n} ${n === 1 ? "item" : "items"}`);
      // Shown at once above the bar, where a tooltip would take a second.
      bar.dataset.tip = `${dateText(day)} · ${n}`;
      bar.addEventListener("click", () => { endTour(); const again = onlyDay === age; select(null); if (!again && n) { onlyDay = age; scene?.goToDay(age); } else if (!n) scene?.goToDay(age); renderList(); paintWhole(); });
      return bar;
    }).reverse() : []));
    paintDay(here);
  }
  /** The day the eye is at, while it is inside the tunnel: seen from outside it is at none. With a story open it is that story's own day: the eye stands a day or two in front of it. */
  function paintDay(age) {
    here = age;
    const inside = selected !== null || onlyDay !== null || !(scene?.whole ?? true), lead = stories.find(story => story.id === selected)?.items[0], at = !lead && onlyDay !== null ? onlyDay : lead ? lead.live ? 0 : Math.min(WINDOW_DAYS - 1, Math.max(0, lead.age)) : age;
    for (const bar of ui.days.children) bar.toggleAttribute("data-here", inside && Number(bar.dataset.age) === at);
  }
  function renderDetail() {
    const story = stories.find(s => s.id === selected);
    ui.detail.hidden = !story;
    ui.read.hidden = !!story || !(read || reading);
    paintWhole(); panels();
    if (!story) return;
    const lead = story.items[0], actions = make("div", "pulse-actions");
    const page = make("button", "", "Open the page"), ask = make("button", "", "Ask Athena about this");
    page.type = ask.type = "button";
    page.addEventListener("click", () => host.page(lead.url));
    ask.addEventListener("click", () => { close(); host.draft(`About "${lead.title}" (${pulseSource(lead.source).label}, ${lead.live ? "live market" : dateText(lead.date)}): `); });
    actions.append(ask, page);
    const posts = make("ul", "pulse-posts");
    for (const item of story.items) {
      const row = make("li"); row.style.setProperty("--source", pulseSource(item.source).color);
      row.append(make("small", "", [pulseSource(item.source).label, item.maker, item.live ? "Live now" : inOnePiece(dateText(item.date)), inOnePiece(engagementText(item))].filter(Boolean).join(" · ")));
      if (item !== lead) row.append(make("p", "", item.title));
      const text = item.text?.replace(/\s*Learn more about your ad choices\.?(?:\s*Visit\s+\S+)?/gi, "").trim();
      if (text) row.append(make("p", "pulse-text", text));
      row.append(make("code", "", new URL(item.url).host));
      posts.append(row);
    }
    const project = lead.source === "github", note = make("p", "pulse-note", project
      ? "A new project that nobody has checked. Look at who made it before you download anything." : "Public post, not verified.");
    // Before a project's page is opened, the warning is what comes first.
    ui.detail.replaceChildren(walk(story), make("h3", "", story.title), posts, ...project ? [note, actions] : [actions, note]);
  }
  /** On a phone the open story covers the list, so the way back and the next one stand on it. */
  function walk(story) {
    const row = make("div", "pulse-walk"), all = listed(), at = all.findIndex(each => each.id === story.id);
    const button = (words, label, press, off) => { const node = make("button", "", words); node.type = "button"; if (label) node.setAttribute("aria-label", label); node.disabled = off; node.addEventListener("click", press); return node; };
    row.append(button("All stories", "", () => select(null, { byOwner: true }), false), make("span", "", at < 0 ? "" : `${at + 1} / ${all.length}`), button("‹", "Previous story", () => step(-1), at <= 0), button("›", "Next story", () => step(1), at < 0 || at === all.length - 1));
    return row;
  }
  function step(by) {
    const all = listed(), next = all[all.findIndex(each => each.id === selected) + by]; if (!next) return;
    select(next.id, { byOwner: true }); ui.detail.scrollTop = 0;
  }
  // A finger drawn across an open story turns to the next one, or back.
  let from = null;
  ui.detail.addEventListener("touchstart", event => { from = event.touches.length === 1 ? { x: event.touches[0].clientX, y: event.touches[0].clientY } : null; }, { passive: true });
  ui.detail.addEventListener("touchend", event => {
    if (!from) return; const { clientX, clientY } = event.changedTouches[0], x = clientX - from.x, y = clientY - from.y; from = null;
    if (Math.abs(x) > 60 && Math.abs(x) > 2 * Math.abs(y)) step(x < 0 ? 1 : -1);
  }, { passive: true });
  // While the list is read on a narrow screen it has the whole height, and the picture rests.
  side.addEventListener("scroll", () => {
    if (!narrow.matches) return; const on = "reading" in root.dataset;
    if (!on && side.scrollTop > 24 && side.scrollHeight - side.clientHeight > root.clientHeight * 0.45) { root.dataset.reading = ""; scene?.stop(); }
    else if (on && side.scrollTop <= 0) rise();
  }, { passive: true });
  function rise() { if (!("reading" in root.dataset)) return; delete root.dataset.reading; wake(); }

  function renderRead() {
    ui.read.replaceChildren(make("h3", "", "Athena's read"));
    if (reading && !read) ui.read.append(make("p", "pulse-note", "Reading the strongest posts on this device…"));
    if (read) {
      const body = make("p", "pulse-lines");
      for (const part of read.parts) {
        if (part.text) { body.append(part.text); continue; }
        const cite = make("button", "pulse-cite", String(part.cite)); cite.type = "button";
        cite.setAttribute("aria-label", `Go to story ${part.cite}`);
        cite.addEventListener("click", () => select(part.cite, { byOwner: true }));
        body.append(cite);
      }
      ui.read.append(body, make("p", "pulse-note", `Written by the model on this device from unverified posts.${read.dropped ? " Sentences the posts do not back up were left out." : ""}`));
    }
    ui.read.hidden = selected !== null || !(read || reading);
    panels();
  }
  function renderBar() {
    ui.go.disabled = searching;
    ui.go.textContent = searching ? "Searching…" : "Search";
    ui.tour.hidden = !stories.length || searching;
    ui.tour.textContent = touring ? "Stop" : "Talk me through it";
    paintHint();
    root.toggleAttribute("data-touring", touring);
    const state = searching ? "searching" : stories.length ? "ready" : "empty";
    // The topics to begin with stand under the month only while it is empty, and the month is seated above them.
    if (root.dataset.state !== state) { root.dataset.state = state; panels(); }
  }
  const say = (text, tone = "") => { ui.status.textContent = text; ui.status.dataset.tone = tone; };
  const caption = text => { ui.caption.hidden = !text; ui.line.textContent = text; panels(); };

  function select(id, { byOwner = false } = {}) {
    if (byOwner) endTour();
    selected = id;
    if (id === null && onlyDay !== null) { onlyDay = null; renderList(); }
    if (id !== null) rise();
    for (const button of ui.list.querySelectorAll("button")) {
      const on = Number(button.dataset.story) === id;
      button.setAttribute("aria-pressed", String(on));
      if (on && !narrow.matches) button.scrollIntoView({ block: "nearest" });
    }
    scene?.focus(id, { instant: !host.motion() });
    renderDetail(); paintDay(here);
  }

  function endTour() {
    if (!touring) return;
    tour++; touring = false;
    host.hush(); caption(""); renderBar();
  }
  /** She flies to each story and says what it is. Without her voice the
   * same words are captions, held long enough to read. */
  async function startTour({ aloud }) {
    endTour();
    const mine = ++tour, script = tourScript(topic, stories, statuses);
    if (!script.length) return;
    touring = true; renderBar();
    let speaking = aloud;
    for (const stop of script) {
      if (mine !== tour) return;
      select(stop.story);
      caption(stop.text);
      const spoken = speaking ? await host.speak(stop.text) : "silent";
      if (mine !== tour) return;
      if (spoken === "stopped") break;
      if (spoken === "silent") { speaking = false; await host.wait(readingTime(stop.text)); }
    }
    if (mine !== tour) return;
    touring = false; caption(""); select(null); renderBar();
  }

  async function writeRead(mine) {
    if (!host.modelReady()) return;
    reading = true; read = null; renderRead();
    const answer = await host.ask(briefPrompt(topic, stories)).catch(() => null);
    if (mine !== run) return;
    reading = false;
    if (answer) {
      const checked = groundBrief(answer, topic, stories, { sameLanguage: language === "en" });
      if (checked.text) read = { ...parseBrief(checked.text, stories), dropped: checked.dropped };
    }
    renderRead();
  }

  async function search(raw, { aloud = host.autoSpeak(), done = () => {} } = {}) {
    const plan = planPulse(raw, { permission: host.permission(), native: host.native() });
    if (!plan.ok) { say(plan.reason, plan.aegis ? "aegis" : "error"); return; }
    endTour(); host.stopAsking();
    const mine = ++run;
    topic = plan.topic; ui.topic.value = topic;
    searching = true; stories = []; selected = null; read = null; reading = false; only = onlyDay = null; rise();
    if (host.phone) ui.topic.blur();
    statuses = PULSE_SOURCES.map(source => ({ id: source.id, state: "searching", count: 0, reason: "" }));
    paintGap(""); tell = done;
    paint({ statuses, items: [], today });
    scene?.focus(null);
    say(`Searching 8 public sources for ${topic}…`);
    const found = await collectPulse(topic, { feed: host.feed, stale: () => mine !== run, onUpdate: paint });
    if (mine !== run) return;
    searching = false; settle(found);
    done(gap === "none" ? `I can't reach the internet right now, so I could not search the last 30 days on ${topic}.` : pulseSummary(topic, stories, statuses));
    if (!stories.length || !root.open) return;
    // On a phone the stories come first: she talks through them only where she talks aloud, or when asked to.
    if (host.phone) { if (aloud) await startTour({ aloud }); if (mine === run && root.open) void writeRead(mine); }
    else { void writeRead(mine); void startTour({ aloud }); }
  }
  /** Shows what has come so far. */
  function paint(found) {
    statuses = found.statuses;
    if (found.today && found.today !== today) { today = found.today; scene?.setWindow(today); }
    stories = today ? rankPulse(topic, found.items, today) : [];
    scene?.setStories(stories);
    renderSources(); renderList(); renderDays(); renderDetail(); renderRead(); renderBar();
  }
  /** Everything has answered or failed: show it, and say in one line what came of it. */
  function settle(found) {
    paint(found);
    const failed = statuses.filter(s => s.state === "failed").length;
    paintGap(failed === statuses.length ? cutOff(statuses.map(s => s.reason), globalThis.navigator?.onLine !== false) : "");
    if (!stories.length) {
      say(gap === "none" ? `No internet right now. I search for ${topic} again every minute while this page is open.` : gap === "stay" ? "I'm staying offline, because you asked me to in Privacy. Nothing was searched."
        : failed === statuses.length ? "None of the sources answered. Check the internet connection, then search again." : `Nothing public matched ${topic} in the last 30 days. Try fewer or broader words.`, "error");
      return;
    }
    const total = stories.reduce((n, story) => n + story.items.length, 0);
    say([`${total} ${total === 1 ? "item" : "items"} about ${topic}, strongest first.`,
      failed ? `${failed} of ${statuses.length} sources did not answer.` : "",
      found.withheld ? `Aegis withheld ${found.withheld}.` : ""].filter(Boolean).join(" "));
  }

  function open(raw = "", options = {}) {
    if (!root.open) root.showModal();
    openScene(); wake(); renderSources(); renderBar(); if (gap) void retry();
    if (!raw) { if (host.phone) { const title = bar.querySelector("h2"); title.tabIndex = -1; title.focus({ preventScroll: true }); } else ui.topic.focus();  /* there the keyboard would cover the topics */ if (!stories.length && !gap) say("What should Athena look up?"); return "open"; }
    ui.topic.value = raw;
    const plan = planPulse(raw, { permission: host.permission(), native: host.native() });
    if (plan.ok && plan.ask && !options.approved) {
      pendingDone = options.done;
      say(`Press Search to look up ${plan.topic} on 8 public sources.`); ui.go.focus();
      return "asked";
    }
    void search(raw, options);
    return plan.ok ? "searching" : "refused";
  }
  let pendingDone;
  function close() { if (root.open) root.close(); }

  ui.form.addEventListener("submit", event => {
    event.preventDefault();
    // Pressing Search beside the disclosure is the owner's approval.
    const done = pendingDone; pendingDone = undefined;
    void search(ui.topic.value, { done });
  });
  // A topic to begin with is a press on Search with that topic: it stands beside the words on where it is sent. It is
  // looked up in English in every language, because that is what the sources are mostly written in.
  for (const node of root.querySelectorAll("[data-topic]")) node.addEventListener("click", () => { ui.topic.value = node.dataset.topic; ui.form.requestSubmit(); });
  ui.tour.addEventListener("click", () => touring ? endTour() : void startTour({ aloud: true }));
  ui.whole.addEventListener("click", () => select(null, { byOwner: true }));
  ui.close.addEventListener("click", close);
  root.addEventListener("cancel", event => { if (selected !== null || touring || !(scene?.whole ?? true)) { event.preventDefault(); select(null, { byOwner: true }); } });
  root.addEventListener("close", () => {
    clearTimeout(again); endTour(); host.stopAsking(); scene?.stop(); pendingDone = undefined;
    // The search itself finishes, so the conversation still gets its answer.
  });
  restWhenClosed(root, ui.canvas, () => { if (!scene) return false; scene.dispose(); scene = scenePending = null; return true; });
  return Object.freeze({ open, close, get isOpen() { return root.open; }, get stories() { return stories; }, get scene() { return scene; },
    /** PULSE-TALK-1: what is on the page, for what is said about it in the chat. `read` is her own summary, already checked against the posts. */
    get state() { return { topic, stories, statuses, at: selected, today, searching, read: read ? read.parts.map(part => part.text ?? "").join("").replace(/ +([.,])/g, "$1").trim() : "" }; },
    show(id) { if (root.open) select(id, { byOwner: true }); else selected = id; }, whole() { only = null; select(null, { byOwner: true }); renderSources(); renderList(); },
    only(id) { only = id; select(null, { byOwner: true }); renderSources(); renderList(); }, tour() { if (!root.open) open(); void startTour({ aloud: true }); }, hush: endTour });
}
