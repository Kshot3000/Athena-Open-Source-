/**
 * NOW-GAMES-1: how a game is drawn, shared by Right now and Sports and odds.
 * Names, times and scores come from the source; team names are never translated.
 */
import { LEAGUES } from "./now-ask.mjs";
import { dayTitle, untilWords } from "./now-feeds.mjs";
import { badgeLook, groundOf, teamBadge } from "./now-draw.mjs";

const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
export const leagueLabel = id => LEAGUES.find(league => league.id === id)?.label ?? "";
/** The Heat and the Stars keep their names in every language. */
export const named = s => { const node = make("strong", "", s.name); node.translate = false; return node; };
export const clock = ms => new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(ms);
export const scored = (g, s) => (g.live || g.done) && s.score !== null;
const shortDay = ms => { const day = dayTitle(ms); return /,/.test(day) ? new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric" }).format(ms) : day; };
/** When a game is, or how it ended. Under a day's heading the day is not said again. */
export function gameWhen(g, dated = false) {
  if (g.live) return g.detail;
  const day = dated ? "" : shortDay(g.time), end = g.done ? g.detail || "Final" : g.off ? g.detail : g.tbd ? "time not set" : clock(g.time);
  return g.done || g.off ? [end, /^(?:To|Yes)/.test(day) ? day.toLowerCase() : day].filter(Boolean).join(", ") : [day, end].filter(Boolean).join(", ");
}
/** One game, large: both teams in their colours, and between them the score or the time. */
export function matchup(g, mixed) {
  const out = make("div", "now-match"), middle = make("div", "now-versus"), [away, home] = g.sides, until = untilWords(g), played = scored(g, away) && scored(g, home);
  out.style.setProperty("--away", badgeLook(away.color, away.trim).glow); out.style.setProperty("--home", badgeLook(home.color, home.trim).glow); if (g.live) out.dataset.live = ""; if (groundOf(g.league)) out.dataset.ground = groundOf(g.league);
  const team = s => { const side = make("div", "now-team"); if (g.done && s.won) side.dataset.won = ""; side.append(teamBadge(s, true), named(s), make("small", "", s.record)); return side; };
  const over = g.live ? "Live" : g.done ? "Last game" : g.off ? g.detail : "Next game";
  middle.append(make("small", "now-kicker", mixed ? `${over} · ${leagueLabel(g.league)}` : over));
  if (played) { const score = make("b", "now-score"); for (const s of g.sides) { const n = make("span", "", String(s.score)); if (g.done && !s.won && g.sides.some(other => other.won)) n.dataset.less = ""; score.append(n); } middle.append(score, make("span", "", g.live ? g.detail : gameWhen(g))); }
  else { const day = dayTitle(g.time).split(", "); middle.append(make("b", "now-day-name", day[0]), make("span", "", [day[1], g.tbd ? "time not set" : clock(g.time)].filter(Boolean).join(", "))); if (until) middle.append(make("em", "", until)); }
  const where = [g.venue.name, g.venue.city].filter((part, i, all) => part && all.indexOf(part) === i).join(", "), facts = make("p", "now-where");
  if (where) facts.append(make("span", "", where)); if (g.tv.length && !g.done) facts.append(make("span", "", `US TV: ${g.tv.join(", ")}`));
  out.append(team(away), middle, team(home)); if (facts.childElementCount) out.append(facts); return out;
}
