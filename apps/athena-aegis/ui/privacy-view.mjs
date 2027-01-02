/** PRIVACY-1: the Privacy page. */
import { dressSign } from "./signs.mjs";
import { KEPT, admitOnline, countKept, describeVisit } from "./privacy.mjs";
import { olympusMark } from "./olympus-entities.mjs";
import { plainTrouble } from "./trouble.mjs";
import { inLanguage, language } from "./language.mjs";

const PAGE = 40;
/** "3 crosswords". The name of the kind stands above it, so in another language that has no word for one of them it says "3 entries". */
const counted = (count, { one, many }) => { const said = `${count} ${count === 1 ? one : many}`; return language === "en" || inLanguage(said) !== said ? said : `${count} ${count === 1 ? "entry" : "entries"}`; };
const BIN = `<svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.8h12M8 5.8V4h4v1.8M5.6 5.8l.7 10.2h7.4l.7-10.2M8.6 8.8v4.4M11.4 8.8v4.4"/></svg>`;
/** PRIVACY-LOOK-1: the marks of the menu, by what a request was for. The first that fits; a page she read is the web. */
const FOR = Object.freeze([[/calendar/i, "calendar"], [/email/i, "mail"], [/book/i, "books"], [/law|court|rules/i, "law"], [/^(?:web search|looking)/i, "search"], [/weather|\bair\b|wind|clouds/i, "weather"], [/scores/i, "sports"], [/price|rates/i, "markets"],
  [/map|place|satellite pictures/i, "map"], [/news|headlines|posted/i, "pulse"], [/newer athena|download/i, "updates"], [/earthquakes|natural|disaster|fires|aircraft|satellites|camera|country/i, "world"]]);
export const markFor = why => FOR.find(([words]) => words.test(why))?.[1] ?? "web";

export function createPrivacy(root, host) {
  const ui = Object.fromEntries([...root.querySelectorAll("[data-privacy]")].map(node => [node.dataset.privacy, node]));
  const make = (tag, className = "", text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (text, label, act, className = "") => { const node = make("button", className, text); node.type = "button"; if (label) node.setAttribute("aria-label", label); node.addEventListener("click", act); return node; };
  let online = admitOnline(null), known = false, shown = PAGE, sure = "", sureTimer = 0;
  const say = (text, tone = "") => { ui.status.textContent = text; ui.status.dataset.tone = tone; };
  const day = at => new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" }).format(at);
  const clock = at => new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" }).format(at);

  /** Two presses for anything that cannot be undone. The first one waits four seconds. */
  function confirmed(id) {
    clearTimeout(sureTimer);
    if (sure === id) { sure = ""; return true; }
    sure = id; draw();
    root.querySelector(`[data-sure="${id}"]`)?.focus();
    sureTimer = setTimeout(() => { const was = document.activeElement?.dataset.sure; sure = ""; draw(); if (was) root.querySelector(`[data-sure="${was}"]`)?.focus(); }, 4000);
    return false;
  }
  /** The app's own mark of a screen or a site, beside its name. */
  const glyph = name => dressSign(make("span", "oly-glyph"), name);
  const markOf = kind => glyph({ chats: "sessions", tasks: "skills", places: "places", visits: "now" }[kind.id] ?? olympusMark({ ref: { app: { target: kind.open } } }));
  /** Quiet until it is pressed: a bin beside each line, and words for what is asked next. */
  const bin = (id, label, act) => { const node = danger(id, "Delete", label, act); if (sure !== id) { node.classList.add("privacy-bin"); node.title = "Delete"; node.innerHTML = BIN; } return node; };
  const danger = (id, text, label, act) => { const node = button(sure === id ? "Delete for good?" : text, sure === id ? `Delete for good: ${label}` : `${text}: ${label}`, async () => { if (confirmed(id)) await act(); }, "privacy-delete"); node.dataset.sure = id; return node; };

  const figure = (node, count, words) => { node.firstElementChild.textContent = count.toLocaleString(); node.lastElementChild.textContent = words; };

  function drawSwitch() {
    root.dataset.offline = String(online.offline);
    ui.offline.setAttribute("aria-checked", String(online.offline)); ui.offline.disabled = !known;
    ui.state.textContent = !known ? "This preview has no internet access of its own, so there is nothing to switch off." : online.offline
      ? `Nothing goes to the internet until you switch this off.${host.shared() ? " Your own devices still share notes and lists over your Wi-Fi." : ""}` : "She may use the internet for lookups, downloads and updates.";
  }
  /** On a phone the two lists are two pages, or the second would start far below the first. */
  function turn(to) { root.dataset.page = to; for (const [node, name] of [[ui.keptTab, "kept"], [ui.onlineTab, "online"]]) node.setAttribute("aria-pressed", String(name === to)); }
  /** The one sort of thing the owner asked about in the chat. */
  let meant = "";
  function drawKept() {
    const empty = []; let kinds = 0;
    ui.kept.replaceChildren(...KEPT.flatMap(kind => {
      const count = countKept(kind, host.storage()); if (count) kinds++;
      if (!count && kind.id !== "chats") { empty.push(kind.label); return []; }
      const row = make("li"), words = make("div");
      words.append(make("strong", "", kind.label), make("small", "", kind.id === "chats" && !host.keepsChats() ? "Not kept. They go when Athena closes."
        : !count ? "Nothing kept" : kind.id === "visits" ? "Kept for her greeting" : ["notes", "lists"].includes(kind.id) && host.shared() ? `${counted(count, kind)}, also on your connected device. Deleting here deletes there.` : counted(count, kind)));
      const acts = make("span", "privacy-acts");
      if (count) {
        if (kind.open) acts.append(button("See", `See: ${kind.label}`, () => { root.close(); host.openScreen(kind.open); }));
        acts.append(bin(kind.id, kind.label, async () => {
          const problem = await host.forget(kind.id);
          say(problem || "Deleted from this device.", problem ? "error" : ""); draw(); ui.keptHeading.focus();
        }));
      }
      row.append(markOf(kind), words, acts); row.dataset.kind = kind.id; if (kind.id === meant) row.dataset.meant = ""; return [row];
    }));
    // PRIVACY-GLANCE-1: the answer first, as a figure. What is empty is one quiet line that opens, not a wall of names.
    figure(ui.keptSum, kinds, kinds === 1 ? "kind of thing kept" : "kinds of things kept");
    ui.keptTab.firstElementChild.textContent = kinds.toLocaleString();
    ui.empty.hidden = !empty.length; ui.emptySum.textContent = empty.length === 1 ? "Nothing kept in one other place" : `Nothing kept in ${empty.length} other places`;
    ui.emptyList.replaceChildren(...empty.map(label => make("li", "", label)));
    ui.everything.replaceChildren(danger("everything", "Delete everything she remembers", "all of the above and the list of what went online", async () => {
      const problem = await host.forgetEverything(); if (problem) say(problem, "error"); draw();
    }), make("small", "", "Your settings stay, and so do your links to other tools and your home. Take those away under Connections and Home."));
  }
  function drawOnline() {
    const lines = []; let last = "";
    for (const visit of online.visits.slice(0, shown)) {
      const line = describeVisit(visit), today = day(line.last);
      if (today !== last) { lines.push(make("li", "privacy-day", today)); last = today; }
      const row = make("li"), more = make("details"), head = make("summary"), words = make("span");
      words.append(make("strong", "", line.site), make("small", "", line.words ? `${line.why}: “${line.words}”` : line.why));
      head.append(glyph(markFor(line.why)), words, make("time", "", line.times > 1 ? `${clock(line.last)} · ${line.times} times` : clock(line.last)));
      more.append(head, make("code", "", line.address)); row.append(more); lines.push(row);
    }
    ui.online.replaceChildren(...lines);
    const sites = new Set(online.visits.map(visit => describeVisit(visit).site)).size; ui.onlineSum.hidden = !sites; ui.how.hidden = !sites; ui.onlineTab.firstElementChild.textContent = known ? sites.toLocaleString() : "";
    figure(ui.onlineSum, sites, sites === 1 ? `site contacted in the last ${online.keepDays} days` : `sites contacted in the last ${online.keepDays} days`);
    ui.none.hidden = online.visits.length > 0;
    ui.none.textContent = known ? `Nothing went online in the last ${online.keepDays} days.` : "The installed Athena app lists every request here.";
    ui.more.hidden = online.visits.length <= shown;
    ui.clear.replaceChildren(...(online.visits.length ? [danger("list", "Clear this list", "the list of what went online", async () => {
      try { online = admitOnline(await host.clearOnline()); say("The list is empty."); } catch (error) { say(plainTrouble(error), "error"); }
      draw(); ui.onlineHeading.focus();
    })] : []));
  }
  function draw() { drawSwitch(); drawKept(); drawOnline(); }

  async function refresh() {
    try { online = admitOnline(await host.online()); known = true; } catch { online = admitOnline(null); known = false; }
    host.changed(online.offline); if (root.open) draw();
    return online;
  }
  /** Returns a problem in words, or "". */
  async function setOffline(offline) {
    let problem = "";
    try { online = admitOnline(await host.stayOffline(offline)); known = true; } catch (error) { problem = plainTrouble(error); await refresh(); }
    host.changed(online.offline); if (root.open) draw();
    return problem;
  }
  ui.offline.addEventListener("click", async () => { const problem = await setOffline(!online.offline); say(problem || (online.offline ? "She is offline." : "She is back online."), problem ? "error" : ""); });
  ui.more.addEventListener("click", () => { shown += PAGE; drawOnline(); });
  ui.keptTab.addEventListener("click", () => turn("kept")); ui.onlineTab.addEventListener("click", () => turn("online"));
  ui.close.addEventListener("click", () => root.close());
  root.addEventListener("close", () => { clearTimeout(sureTimer); sure = ""; });

  return Object.freeze({
    /** @param to "kept" or "online": what a phone shows first. */
    open(to = "kept", kind = "") { meant = kind; shown = PAGE; turn(to); ui.body.scrollTop = 0; say(""); if (!root.open) root.showModal(); draw(); const seek = () => root.querySelector("[data-meant]")?.scrollIntoView({ block: "center" }); seek(); return refresh().then(done => { seek(); return done; }); },
    refresh, setOffline,
    get offline() { return online.offline; },
  });
}
