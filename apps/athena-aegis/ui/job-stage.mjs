/**
 * TEAM-STAGE-1: her helpers at work, as a picture that moves. On the left each
 * helper with a question of their own, in the middle Themis, through whose
 * hands every answer goes, on the right the report as it fills. It shows the
 * state a job is really in and is brought up to date in place, so its light
 * keeps running while answers arrive.
 */
import { CHECKER, helperName } from "./job-team.mjs";

const DOING = { waiting: "Next", searching: "Searching", reading: "Reading", ready: "Waiting to write", writing: "Writing", checking: `With ${CHECKER}`, fixing: "Rewriting", done: "Done", failed: "Not answered" };
const BUSY = ["searching", "reading", "writing", "fixing"];
const NS = "http://www.w3.org/2000/svg";

/** What runs along a helper's line: toward the checker, and on to the report. */
export function flowOf(state, checks) {
  if (state === "done") return ["lit", "lit"];
  if (state === "failed") return ["dim", "dim"];
  if (state === "checking") return ["runs", "quiet"];
  if (state === "writing" || state === "fixing") return checks ? ["runs", "quiet"] : ["runs", "runs"];
  return ["quiet", "quiet"];
}
/** A soft line from one place to another, level where it leaves and arrives. */
export const curve = (x1, y1, x2, y2) => { const half = (x2 - x1) * 0.5; return `M${x1.toFixed(1)} ${y1.toFixed(1)}C${(x1 + half).toFixed(1)} ${y1.toFixed(1)} ${(x2 - half).toFixed(1)} ${y2.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`; };

/** MUSES-3D-1: the medal of a helper or of the checker, with the thing she is known by (release/abilities/pieces.py, `MUSES`). */
export function medalOf(document, name) { const node = document.createElement("i"); node.className = "team-orb"; node.style.backgroundImage = `url("./assets/muses/${name.toLowerCase()}.webp")`; return node; }

/** @param go hears which answer to show, by its place in the plan */
export function createJobStage(document, { go }) {
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const root = make("section", "team"), lines = document.createElementNS(NS, "svg"), helpers = make("ol", "team-helpers"), judge = make("div", "team-judge"), sheet = make("div", "team-sheet"), topic = make("strong", "team-topic"), short = make("p", "team-short", "The short answer"), list = make("ol");
  root.setAttribute("aria-label", "Her team at work"); lines.setAttribute("class", "team-lines"); lines.setAttribute("aria-hidden", "true");
  judge.append(medalOf(document, CHECKER), make("strong", "", CHECKER), make("small"));
  sheet.append(topic, short, list); root.append(lines, helpers, judge, sheet);
  let rows = [], drawn = "";

  function build(job) {
    lines.replaceChildren(); rows = job.parts.map((part, i) => {
      const row = make("li"), words = make("div"), name = make("strong", "", helperName(i)), doing = make("small"), asked = make("span", "", part.question), line = make("li"), open = make("button", "", part.question); open.type = "button"; open.addEventListener("click", () => go(i));
      words.append(name, doing, asked); row.append(medalOf(document, helperName(i)), words); line.append(open, make("i"));
      const paths = [0, 1].map(() => { const path = document.createElementNS(NS, "path"); lines.append(path); return path; });
      return { row, doing, line, open, paths };
    });
    helpers.replaceChildren(...rows.map(each => each.row)); list.replaceChildren(...rows.map(each => each.line)); topic.textContent = job.topic; root.dataset.many = String(rows.length > 5);
  }
  /** The lines follow the rows, wherever the page has put them. */
  function place() {
    const box = root.getBoundingClientRect(); if (!box.width || !sheet.offsetWidth) return; lines.setAttribute("viewBox", `0 0 ${box.width.toFixed(0)} ${box.height.toFixed(0)}`);
    const at = node => { const b = node.getBoundingClientRect(); return { left: b.left - box.left, right: b.right - box.left, y: (b.top + b.bottom) / 2 - box.top }; }, middle = judge.hidden ? null : at(judge.firstChild);
    for (const { row, line, paths } of rows) {
      const from = at(row), to = at(line), end = at(sheet).left;
      if (middle) { paths[0].setAttribute("d", curve(from.right + 6, from.y, middle.left - 5, middle.y)); paths[1].setAttribute("d", curve(middle.right + 5, middle.y, end - 6, to.y)); }
      else { const half = (from.right + end) / 2, level = (from.y + to.y) / 2; paths[0].setAttribute("d", curve(from.right + 6, from.y, half, level)); paths[1].setAttribute("d", curve(half, level, end - 6, to.y)); }
    }
  }
  const watch = new ResizeObserver(place); watch.observe(root);

  return Object.freeze({
    root, place,
    update(job) {
      const key = `${job.id}|${job.topic}|${job.parts.map(part => part.question).join("|")}`; if (key !== drawn) { drawn = key; build(job); }
      const checks = job.check && job.web, checked = job.parts.findIndex(part => part.state === "checking"), ended = job.parts.every(part => ["done", "failed"].includes(part.state));
      judge.hidden = !checks; root.dataset.checks = String(checks); judge.dataset.on = String(checked >= 0); judge.title = checked >= 0 ? `Checking ${helperName(checked)}'s answer` : "Checks every answer"; judge.lastChild.textContent = checked >= 0 ? "Checking" : "";
      job.parts.forEach((part, i) => {
        const { row, doing, line, open, paths } = rows[i], flow = flowOf(part.state, checks); row.dataset.state = line.dataset.state = part.state; row.dataset.busy = String(BUSY.includes(part.state)); open.disabled = !part.text;
        const said = part.state === "reading" && part.at ? `Reading ${part.at}` : DOING[part.state]; if (doing.textContent !== said) doing.textContent = said; flow.forEach((way, k) => { if (paths[k].getAttribute("class") !== way) paths[k].setAttribute("class", way); });
      });
      short.dataset.state = job.summary ? "done" : ended && job.state === "running" ? "writing" : "waiting"; place();
    },
  });
}
