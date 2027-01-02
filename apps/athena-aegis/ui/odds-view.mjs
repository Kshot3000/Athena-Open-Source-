/**
 * SPORTS-ODDS-1: the "Sports and odds" page. Games of a league at the left; the
 * chosen one large, with who is favored by the bookmaker, by Polymarket and by
 * ESPN's forecast, how the lines moved, and what a bet would pay. It shows
 * prices and never places a bet: no account, no link to a bookmaker.
 */
import { ghostLines } from "./ghost-lines.mjs";
import { createGlow } from "./pace.mjs";
import { LEAGUES } from "./now-ask.mjs";
import { byDay, comingFirst, stamp } from "./now-feeds.mjs";
import { gameWhen, leagueLabel, matchup, named, scored } from "./now-match.mjs";
import { badgeLook, groundOf, lineChart, nowThing, teamBadge } from "./now-draw.mjs";
import { planNow } from "./now-view.mjs";
import { plainReason, reachOf, reachWords } from "./now-reach.mjs";
import { frameReach, reachPage } from "./reach-page.mjs";
import { ago } from "./world-feeds.mjs";
import { FORMATS, breakEven, decimal, finePercent, oddsText, payout, percent, signed, spokenOdds } from "./odds-math.mjs";
import { TABLES, TITLES, agreeWords, oddsWords, picksOf, sameTeam, settledWords, titleWords, viewsOf } from "./odds-feeds.mjs";
import { MAIN, createOddsLookups } from "./odds-lookups.mjs";
import { parseOddsQuery } from "./odds-ask.mjs";

export const SPORTS_KEY = "athena.sports.v1";
const REFRESH = 60_000, TABS = [["games", "Games"], ["title", "Who wins it all"], ["table", "Standings"], ["news", "News"]];
const HELP = "Prices, not advice. Athena never places a bet. If betting stops being fun, free help is there day and night: 1-800-MY-RESET in the US.";
/** As it came: now-reach.mjs puts it in plain words, and tells a lost connection by it. */
const reasonOf = error => String(error?.message ?? error).slice(0, 220);
/** Two chances rounded together, so that they never read 74% and 27%. */
const pairOf = view => ({ away: percent(view.away), home: percent(view.draw === undefined && Math.abs(view.away + view.home - 1) < 0.02 ? 1 - Math.round(view.away * 100) / 100 || view.home : view.home) });
const money = value => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(value);
const compact = value => `$${new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 }).format(value)}`;

/** What is kept on this device, checked again on load. */
export function admitSports(raw) {
  const teams = (Array.isArray(raw?.teams) ? raw.teams : []).filter(t => LEAGUES.some(l => l.id === t?.league) && /^\d{1,10}$/.test(t.id) && typeof t.name === "string" && t.name.length <= 60).slice(0, 40).map(({ league, id, name }) => ({ league, id, name }));
  return { teams, format: FORMATS.some(([id]) => id === raw?.format) ? raw.format : "american", stake: raw?.stake > 0 && raw.stake <= 1_000_000 ? raw.stake : 10 };
}

export function createSports(root, host) {
  const $ = name => root.querySelector(`[data-sports="${name}"]`);
  const make = (tag, className, text) => { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; };
  const button = (text, act, className = "") => { const node = make("button", className, text); node.type = "button"; node.addEventListener("click", act); return node; };
  const own = (tag, className, text) => { const node = make(tag, className, text); node.translate = false; return node; };
  const ui = Object.fromEntries(["form", "input", "leagues", "tabs", "views", "format", "stage", "gap", "list", "detail", "consent", "agree", "line", "status", "refresh", "again", "brief", "close"].map(name => [name, $(name)]));
  const look = createOddsLookups({ feed: host.feed });
  let kept = load(), league = "", tab = "games", board = null, chosen = "", run = 0, seen = 0, turn = 0, timer = 0, talking = false, pending = null, pick = "", page = null, runner = "", span = "1w", spoken = "", every = false, gap = null, request = { kind: "open" };
  const courses = new Map();

  function load() { try { return admitSports(JSON.parse(host.storage()?.getItem(SPORTS_KEY))); } catch { return admitSports(null); } }
  function keep() { try { host.storage()?.setItem(SPORTS_KEY, JSON.stringify(kept)); } catch { /* It lasts until the app closes. */ } }
  const say = (text, tone = "") => { ui.line.textContent = text; ui.line.dataset.tone = tone; };
  const tell = (text, tone = "") => { say(text, tone); ui.status.textContent = text; spoken = tone ? "" : text; };
  const mine = side => game => kept.teams.some(t => t.league === game.league && t.id === side.team);
  const follows = game => game.sides.some(side => mine(side)(game));
  const wide = () => matchMedia("(min-width:1001px)").matches;
  const odds = value => oddsText(value, kept.format);
  const current = () => board?.items.find(g => g.id === chosen) ?? null;
  // NONE-3D-1: the ground of the league over "no games", the quiet cloud over anything that did not come.
  /** Nothing came back: one page says why, as in Right now, and she looks again every minute. Gives what she says about it. */
  function showGap(reason) {
    const found = reason ? reachOf([{ raw: reason }], navigator.onLine !== false) ?? { kind: "same", reason: plainReason(reason) } : null, same = JSON.stringify(found) === JSON.stringify(gap);
    gap = found; frameReach(root, ui, gap); ui.gap.hidden = !gap; if (!gap) { ui.gap.replaceChildren(); return ""; }
    if (!same) { ui.gap.replaceChildren(reachPage(document, gap, id => { close(); host.elsewhere(id); })); ui.gap.scrollTop = 0; }
    ui.list.replaceChildren(); ui.detail.replaceChildren(); return reachWords(gap).line;
  }
  const failed = (text, ground = "") => { const box = make("div", "odds-none"); if (ground) { box.dataset.ground = ""; box.style.setProperty("--thing", `url("./assets/arena/${ground}.webp")`); } box.append(make("p", "", text)); return box; };

  // --- The list of games
  function pickRow(g, large = false) {
    const row = make("li"), node = button("", () => choose(g.id, true), "odds-game"), head = make("p"), views = viewsOf(g), chance = views[0];
    node.dataset.game = g.id; if (g.live) node.dataset.live = ""; node.setAttribute("aria-pressed", String(g.id === chosen));
    head.append(make("span", "", g.live ? `Live · ${g.detail}` : gameWhen(g, true))); if (!league) head.append(make("span", "", leagueLabel(g.league))); node.append(head);
    const looks = glowsOf(g); node.style.setProperty("--away", looks[0]); node.style.setProperty("--home", looks[1]);
    if (large) { node.dataset.large = ""; node.append(matchup(g, !league)); head.remove(); } else g.sides.forEach((s, i) => {
      const side = make("span", "odds-side"), key = i ? "home" : "away", win = g.lines?.win?.[key];
      if (g.done && s.won) side.dataset.won = "";
      side.append(teamBadge(s), named(s)); if (mine(s)(g)) side.append(Object.assign(make("i", "odds-star", "★"), { title: "You follow this team" }));
      side.append(scored(g, s) ? make("b", "", String(s.score)) : win ? own("b", "odds-price", odds(win.odds)) : chance ? own("b", "odds-price", percent(chance[key])) : make("small", "", s.record));
      node.append(side);
    });
    if (chance && !g.done) {
      const row = make("span", "odds-share"), shares = pairOf(chance), end = key => own("small", "", [shares[key], large && g.lines?.win?.[key] ? odds(g.lines.win[key].odds) : ""].filter(Boolean).join(" · ")); row.append(end("away"), shareBar(g, chance, true), end("home")); node.append(row);
    }
    row.append(node); return row;
  }
  /** Each side's colour; two teams in the same one: the second takes its other colour. */
  function glowsOf(g) {
    const [away, home] = g.sides.map(s => badgeLook(s.color, s.trim)), same = home.glow.toLowerCase() === away.glow.toLowerCase();
    return [away.glow, same ? home.edge === home.glow ? "#dce8f0" : home.edge : home.glow];
  }
  /** Two or three parts of one bar, in the teams' own colours. */
  function shareBar(g, view, thin = false) {
    const bar = make("span", thin ? "odds-bar odds-thin" : "odds-bar"), glow = glowsOf(g); bar.setAttribute("aria-hidden", "true");
    const part = (key, share, color) => { const node = make("i"); node.dataset.part = key; node.style.flexGrow = String(Math.max(0.01, share)); if (color) node.style.setProperty("--team", color); bar.append(node); };
    part("away", view.away, glow[0]); if (view.draw !== undefined) part("draw", view.draw, ""); part("home", view.home, glow[1]);
    return bar;
  }
  function drawList() {
    const held = ui.list.scrollTop, focus = document.activeElement?.dataset?.game;
    if (!board) return;
    const parts = [], games = board.items, followed = games.filter(follows), rest = games.filter(g => !followed.includes(g));
    // Where the list stands alone, the game that is on or comes next leads it, large.
    const lead = [...followed, ...rest], first = wide() ? null : lead.find(g => g.live) ?? lead.filter(g => !g.done && !g.off).sort((a, b) => a.time - b.time)[0];
    const group = (title, items, dated = false) => { if (!items.length) return; const part = make("section", "now-day"), list = make("ul", "odds-games"); list.append(...items.map(g => pickRow(g, g === first))); part.append(make("h3", "", title), list); parts.push(part); };
    group("Your teams", followed);
    for (const day of byDay(comingFirst(rest))) group(day.title, day.items, true);
    if (!games.length) parts.push(failed(league ? "No games in the days around today. Another league may be playing." : "No games close to today in the main leagues.", groundOf(league) || "soccer"));
    if (board.missing?.length) parts.push(make("p", "now-note", `No answer for ${new Intl.ListFormat("en").format(board.missing)}.`));
    if (board.stale) parts.push(make("p", "now-note", `ESPN did not answer just now. This is from ${stamp(board.at)}.`));
    ui.list.replaceChildren(...parts); ui.list.scrollTop = held;
    if (focus) ui.list.querySelector(`[data-game="${CSS.escape(focus)}"]`)?.focus({ preventScroll: true });
  }

  // --- One game
  const card = (title, note, ...inside) => { const node = make("section", "odds-card"), head = make("header"); head.append(make("h3", "", title)); if (note) head.append(typeof note === "string" ? make("small", "", note) : note); node.append(head, ...inside); return node; };
  function chanceCard(g) {
    const views = viewsOf(g); if (!views.length) return null;
    const box = make("div", "odds-views"), WHAT = { book: "bookmaker's odds, without its cut", market: "what people pay on the prediction market", forecast: "its computer's forecast" };
    for (const view of views) {
      const row = make("div", "odds-view"), who = make("p"), ends = make("p", "odds-ends"), shares = pairOf(view); who.append(own("strong", "", view.name), make("small", "", WHAT[view.id]));
      const end = key => { const s = g.sides[key === "home" ? 1 : 0], node = make("span"); node.append(own("b", "", shares[key]), own("span", "", s.short || s.name)); return node; };
      ends.append(end("away")); if (view.draw !== undefined) { const node = make("span"); node.append(own("b", "", percent(view.draw)), make("span", "", "A draw")); ends.append(node); } ends.append(end("home"));
      row.append(who, ends, shareBar(g, view)); box.append(row);
    }
    const parts = [box], agree = g.done ? "" : agreeWords(g, views); if (agree) parts.push(make("p", "odds-agree", agree));
    if (g.market && !g.done) parts.push(make("small", "now-note", `${compact(g.market.volume)} traded on Polymarket${Math.round(g.market.change * 100) ? `, ${g.sides[1].name} ${signed(Math.round(g.market.change * 100))} ${Math.abs(Math.round(g.market.change * 100)) === 1 ? "point" : "points"} in a day` : ""}`));
    return card(g.done ? "What was expected" : "Who wins?", "", ...parts);
  }
  function linesCard(g) {
    const lines = g.lines; if (!lines) return null;
    const table = make("div", "odds-lines"), picks = picksOf(g), cell = (id, at, line) => {
      const p = picks.find(each => each.id === id); if (!p) return make("span");
      const label = line === undefined ? odds(at.odds) : `${line}`, moved = line === undefined ? at.openOdds !== null && at.openOdds !== at.odds ? odds(at.openOdds) : "" : at.openLine !== null && at.openLine !== at.line ? id.startsWith("total") ? String(at.openLine) : signed(at.openLine) : "";
      const node = button("", () => { pick = id; drawDetail(); ui.detail.querySelector(".odds-slip")?.scrollIntoView({ block: "nearest", behavior: host.motion() ? "smooth" : "auto" }); }, "odds-cell");
      node.append(own("b", "", label)); if (line !== undefined) node.append(own("small", "", odds(at.odds)));
      if (moved && moved !== label) { const was = make("em"); was.append(make("span", "", "was"), " ", own("span", "", moved)); node.append(was); }
      node.setAttribute("aria-pressed", String(pick === id)); node.title = p.label; node.disabled = g.done || g.off; return node;
    };
    const head = make("p", "odds-row odds-head"); head.append(make("span"), make("span", "", "To win"), ...(lines.spread ? [make("span", "", "Spread")] : []), ...(lines.total ? [make("span", "", "Total")] : []));
    const rows = [["away", "over"], ["home", "under"]].map(([key, sum], i) => { const row = make("div", "odds-row"), s = g.sides[i], who = make("span", "odds-who"); who.append(teamBadge(s), named(s)); row.append(who, lines.win ? cell(`win-${key}`, lines.win[key]) : make("span"), ...(lines.spread ? [cell(`spread-${key}`, lines.spread[key], signed(lines.spread[key].line))] : []), ...(lines.total ? [cell(`total-${sum}`, lines.total[sum], `${i ? "U" : "O"} ${lines.total[sum].line}`)] : [])); return row; });
    if (lines.win?.draw) { const row = make("div", "odds-row"); row.append(make("span", "odds-who", "A draw"), cell("win-draw", lines.win.draw)); rows.push(row); }
    table.append(head, ...rows); table.dataset.columns = String(1 + !!lines.spread + !!lines.total);
    const after = g.done ? settledWords(g).map(text => make("p", "odds-agree", text)) : [make("small", "now-note", "Press a price to see what it would pay. “Was” is where the line opened. O and U: more or fewer points than that, both teams together.")];
    return card(g.done ? "The last lines" : "The lines", own("small", "", lines.book), table, ...after);
  }
  /** What a bet would pay, and what it costs on average. Nothing is sent anywhere. */
  function slipCard(g) {
    if (g.done || g.off) return null;
    const picks = [...picksOf(g), ...(g.market ? [["away", 0], ["home", 1]].map(([key, i]) => ({ id: `market-${key}`, label: `${g.sides[i].name} on Polymarket`, odds: null, times: 1 / g.market[key], fair: null })) : [])].filter(p => p.odds !== null || Number.isFinite(p.times)); if (!picks.length) return null;
    const best = viewsOf(g)[0]; if (!picks.some(p => p.id === pick)) pick = best && picks.find(p => p.id === `win-${best.away > best.home ? "away" : "home"}`)?.id || picks[0].id;
    const form = make("div", "odds-form"), choice = make("select"), stake = make("input"), out = make("div", "odds-pays");
    choice.setAttribute("aria-label", "The bet"); for (const p of picks) { const option = own("option", "", `${p.label}, ${p.odds === null ? `${Math.round(100 / p.times)}¢` : odds(p.odds)}`); option.value = p.id; option.selected = p.id === pick; choice.append(option); }
    stake.type = "text"; stake.inputMode = "decimal"; stake.maxLength = 9; stake.autocomplete = "off"; stake.value = String(kept.stake); stake.setAttribute("aria-label", "Stake in dollars");
    const work = () => {
      const p = picks.find(each => each.id === pick), amount = Number(stake.value.replace(/[$,\s]/g, "")), times = p.odds === null ? p.times : decimal(p.odds);
      if (!(amount > 0 && amount <= 1_000_000)) { out.replaceChildren(make("p", "", "Type an amount above zero, such as 10.")); return; }
      kept.stake = amount; keep(); const { back, profit } = payout(amount, times), facts = make("dl", "now-facts"), add = (name, value) => { const pair = make("div"); pair.append(make("dt", "", name), own("dd", "", value)); facts.append(pair); };
      add("If it wins", money(back)); add("Profit", money(profit)); add("Must win to break even", percent(1 / times));
      out.replaceChildren(facts);
      if (p.fair !== null) { const loss = amount * (1 - p.fair * times); if (loss > 0.004) out.append(make("p", "odds-cost", `The odds themselves give it ${percent(p.fair)}. At that chance, this bet loses ${money(loss)} on average: the bookmaker's cut.`)); }
      else out.append(make("p", "odds-cost", "Before Polymarket's fees."));
    };
    choice.addEventListener("change", () => { pick = choice.value; work(); for (const node of ui.detail.querySelectorAll(".odds-cell")) node.setAttribute("aria-pressed", String(node.title === picks.find(p => p.id === pick).label)); });
    stake.addEventListener("input", work); form.append(choice, stake); work();
    const node = card("What would it pay?", "", form, out, make("small", "now-note", HELP)); node.classList.add("odds-slip"); return node;
  }
  function courseCard(g) {
    const points = g.more?.course ?? []; if (points.length < 3) return null;
    const [away, home] = g.sides, words = v => v >= 0.5 ? `${home.short || home.name} ${percent(v)}` : `${away.short || away.name} ${percent(1 - v)}`;
    const chart = lineChart(points.map(p => p.home), { name: `Chance to win during the game, ${home.name} above, ${away.name} below`, base: null, middle: 0.5, low: 0, high: 1, format: words, label: i => [points[i].score?.join("–"), points[i].when].filter(Boolean).join(" · ") });
    const ends = make("p", "odds-up"); ends.append(make("span", "", `Up: ${home.name}`), make("span", "", `Down: ${away.name}`)); chart.classList.add("odds-chart");
    return card(g.live ? "How it is going" : "How it went", "ESPN", chart, ends);
  }
  const SPANS = [["1d", "Day"], ["1w", "Week"], ["1m", "Month"], ["max", "All"]];
  /** Polymarket's price over time, with its own choice of span. */
  function historyCard(title, token, flip = false) {
    if (!token) return null;
    const chanceAt = p => flip ? 1 - p.chance : p.chance, body = make("div", "odds-history"), rail = make("div", "odds-spans"), key = () => `${token}:${span}`; rail.setAttribute("role", "group"); rail.setAttribute("aria-label", "Time span");
    const draw = () => {
      for (const node of rail.children) node.setAttribute("aria-pressed", String(node.dataset.span === span));
      const got = courses.get(key());
      if (!got) { body.replaceChildren(make("p", "now-empty", "Checking…")); return; }
      if (got.error || got.points.length < 2) { body.replaceChildren(make("p", "now-empty", got.error || "No trades in this time.")); return; }
      const points = got.points, step = Math.ceil(points.length / 240), few = points.filter((_, i) => i % step === 0 || i === points.length - 1);
      const chart = lineChart(few.map(chanceAt), { name: title, base: null, format: finePercent, label: i => stamp(few[i].time) }), moved = chanceAt(few.at(-1)) - chanceAt(few[0]), ends = make("p", "odds-up"); chart.classList.add("odds-chart");
      ends.append(make("span", "", stamp(few[0].time)), make("span", "", `${signed(Math.round(moved * 1000) / 10)} ${Math.abs(Math.round(moved * 1000)) === 10 ? "point" : "points"}`), make("span", "", stamp(few.at(-1).time))); body.replaceChildren(chart, ends);
    };
    const fetchIt = async () => { draw(); const at = key(); if (courses.get(at) && !courses.get(at).error) return; courses.delete(at); draw(); try { courses.set(at, { points: await look.history(...at.split(":")) }); } catch (error) { courses.set(at, { points: [], error: plainReason(reasonOf(error)) }); } if (body.isConnected && at === key()) draw(); };
    rail.append(...SPANS.map(([id, label]) => { const node = button(label, () => { span = id; void fetchIt(); }); node.dataset.span = id; return node; }));
    const node = card(title, "Polymarket", rail, body); void fetchIt(); return node;
  }
  function formCard(g) {
    if (!g.more) return null;
    const columns = g.sides.map(s => {
      const form = g.more.form.get(s.team) ?? [], hurt = g.more.hurt.get(s.team) ?? [], node = make("div", "odds-form-side"), top = make("p", "odds-who"); top.append(teamBadge(s), named(s)); node.append(top);
      if (form.length) { const list = make("ol", "odds-last"); list.setAttribute("aria-label", "Last five games"); for (const f of form) { const item = make("li", "", { W: "W", L: "L", D: "D" }[f.result]), words = `${{ W: "Won", L: "Lost", D: "Drew" }[f.result]} ${f.score} ${f.away ? "at" : "against"} ${f.against}`; item.dataset.result = f.result; item.title = words; item.append(make("span", "sr-only", `: ${words}`)); list.append(item); } node.append(list); }
      if (hurt.length) { const list = make("ul", "odds-hurt"); for (const h of hurt.slice(0, 5)) { const item = make("li"); item.append(own("span", "", [h.name, h.place].filter(Boolean).join(", ")), own("small", "", h.status)); list.append(item); } node.append(list); if (hurt.length > 5) node.append(make("small", "now-note", `and ${hurt.length - 5} more`)); }
      return form.length || hurt.length ? node : null;
    });
    if (!columns.some(Boolean)) return null;
    const both = make("div", "odds-pair"); both.append(...columns.filter(Boolean)); return card("Form and injuries", "ESPN", both);
  }
  function drawDetail() {
    const g = current(); root.toggleAttribute("data-chosen", Boolean(g)); if (!g || wide()) ui.views.append(ui.format); if (!g) { ui.detail.replaceChildren(); return; }
    const held = ui.detail.scrollTop, focus = document.activeElement, back = button("All games", () => { chosen = ""; seen++; drawList(); drawDetail(); }, "odds-back"), acts = make("div", "odds-acts");
    for (const s of g.sides) if (s.team) { const on = mine(s)(g), node = button(`${on ? "★" : "☆"} ${s.name}`, () => { kept.teams = on ? kept.teams.filter(t => t.league !== g.league || t.id !== s.team) : [...kept.teams, { league: g.league, id: s.team, name: s.name }]; keep(); drawList(); drawDetail(); say(on ? `You no longer follow ${s.name}.` : `Games of ${s.name} now stand first.`); }); node.translate = false; node.setAttribute("aria-pressed", String(on)); node.setAttribute("aria-label", `Follow ${s.name}`); acts.append(node); }
    acts.append(button("Ask Athena about this", () => { close(); host.draft(`About ${g.sides[0].full} at ${g.sides[1].full}. ${oddsWords(g)} `); })); if (g.url) acts.append(button("Open at ESPN", () => host.page(g.url, "ESPN")));
    // The market keeps the home side's price; with two ways to end, the other side is the rest.
    const ahead = Boolean(g.market) && g.market.draw === undefined && g.market.away > g.market.home;
    const busy = g.more || g.failed ? null : make("p", "now-empty", "Checking the odds…"), none = !busy && !g.lines && !g.market && !g.more?.forecast ? make("p", "now-empty", g.done ? "No odds were kept for this game." : "No odds are listed for this game yet.") : null;
    const cards = [chanceCard(g), linesCard(g), courseCard(g), slipCard(g), g.done || !g.market ? null : historyCard(`${g.sides[ahead ? 0 : 1].name} to win, over time`, g.market.token, ahead), formCard(g)].filter(Boolean), grid = make("div", "odds-cards"); grid.append(...cards);
    // On a phone the way prices are written stands with the prices.
    if (!wide()) grid.querySelector(".odds-lines")?.before(ui.format);
    ui.detail.replaceChildren(back, matchup(g, !league), acts, ...[busy, none].filter(Boolean), grid); ui.detail.scrollTop = held;
    if (focus && !focus.isConnected && focus.classList?.contains("odds-cell")) ui.detail.querySelector(".odds-cell[aria-pressed=true]")?.focus({ preventScroll: true });
  }
  async function choose(id, byHand = false) {
    const mineRun = run, at = ++seen; if (byHand) { stopTalking(); ui.detail.scrollTop = 0; } chosen = id; drawList(); drawDetail(); const g = current(); if (!g) return;
    if (byHand && !wide()) ui.detail.querySelector(".odds-back")?.focus({ preventScroll: true });
    try { g.more = await look.game(g); g.lines = g.done || !g.lines ? g.more.lines ?? g.lines : g.lines; g.failed = ""; } catch (error) { g.failed = plainReason(reasonOf(error)); }
    if (mineRun !== run || at !== seen) return;
    drawDetail(); tell(g.failed && !g.lines && !g.market ? g.failed : oddsWords(g));
  }

  // --- Who wins it all, standings, news
  function drawTitle({ value: title }) {
    const all = title.items, most = all[0]?.chance || 1, list = make("ol", "odds-race"), shown = every ? all : all.slice(0, 10); if (!all.length) return failed("There is no open market on this right now.");
    if (!all.some(item => item.name === runner)) runner = all[0].name;
    for (const item of shown) {
      const row = make("li"), node = button("", () => { runner = item.name; paintPage(); }, "odds-runner"), bar = make("span", "odds-reach"), fill = make("i"), week = item.week ? Math.round(item.week * 1000) / 10 : 0, look = badgeLook(item.color, item.trim);
      fill.style.width = `${Math.max(0.6, item.chance / most * 100)}%`; if (item.color) fill.style.setProperty("--team", look.glow); bar.setAttribute("aria-hidden", "true"); bar.append(fill); node.setAttribute("aria-pressed", String(item.name === runner));
      const change = own("small", "now-delta", week ? signed(week) : "0"); change.dataset.way = week > 0 ? "up" : week < 0 ? "down" : "flat"; change.title = "Points in a week";
      const who = own("strong", "", item.name), crest = make("i", "odds-crest"); crest.setAttribute("aria-hidden", "true"); crest.style.setProperty("--fill", look.fill); crest.style.setProperty("--edge", look.edge); who.prepend(crest);
      node.append(who, bar, own("b", "", finePercent(item.chance).replace("under ", "< ")), change); row.append(node); list.append(row);
    }
    const out = make("div", "odds-page"), race = card(`Who wins ${TITLES[league]}?`, "Polymarket", ...(title.early ? [make("p", "odds-cost", "Hardly anyone has traded here yet, so these prices say little so far.")] : []), list, ...(all.length > 10 ? [button(every ? "Show fewer" : `Show all ${all.length}`, () => { every = !every; paintPage(); }, "now-more")] : []), make("small", "now-note", `What people pay for a share that is worth $1 if the team wins. ${compact(title.volume)} traded. The arrow is the change in a week, in points.`));
    race.querySelector("header").classList.add("odds-cup");
    const history = historyCard(`${runner}, over time`, all.find(item => item.name === runner)?.token); out.append(race, ...(history ? [history] : [])); return out;
  }
  function drawTable({ value }) {
    const out = make("div", "odds-page odds-tables");
    for (const group of value.groups) {
      const table = make("table", "odds-table"), head = make("tr"), body = make("tbody"), top = make("thead"); head.append(make("th", "", "Team"), ...value.columns.map(name => make("th", "", name))); top.append(head);
      group.rows.forEach((row, i) => { const line = make("tr"), who = make("th"), name = make("span", "odds-who"); who.scope = "row"; if (league !== "ncaaf") { const place = make("small", "", String(i + 1)); if (i < 3) place.dataset.place = String(i + 1); name.append(place); } name.append(teamBadge(row), named(row)); who.append(name); if (row.note) who.title = row.note; if (kept.teams.some(t => t.league === league && t.id === row.team)) line.dataset.mine = ""; line.append(who, ...row.cells.map(cell => own("td", "", cell))); body.append(line); });
      table.append(top, body); const box = make("div", "odds-scroll"); box.append(table); out.append(card(group.name, "ESPN", box));
    }
    return out;
  }
  function drawNews({ value }) {
    if (!value.length) return failed("No sports news came back.");
    const out = make("div", "odds-page"), list = make("ol", "odds-news");
    for (const story of value) { const row = make("li"), node = button("", () => host.page(story.url, "ESPN"), "now-story"), title = own("strong", "", story.title); node.append(title, ...(story.detail && story.detail !== story.title ? [own("p", "", story.detail)] : []), make("small", "", ago(story.time))); row.append(node); list.append(row); }
    out.append(card("Sports news", "ESPN", list)); return out;
  }
  function paintPage() { if (!page) return; const held = ui.detail.scrollTop; ui.detail.replaceChildren(page.draw(page.data)); ui.detail.scrollTop = held; }

  // --- Lookups
  function rails() {
    for (const node of ui.leagues.children) { const on = node.dataset.league === league; node.setAttribute("aria-pressed", String(on)); if (on) node.scrollIntoView({ block: "nearest", inline: "center" }); }
    for (const node of ui.tabs.children) { const id = node.dataset.tab; node.hidden = id === "title" && !look.hasTitle(league) || id === "table" && !TABLES.includes(league); node.setAttribute("aria-pressed", String(id === tab)); }
    for (const node of ui.format.children) node.setAttribute("aria-pressed", String(node.dataset.format === kept.format)); ui.format.hidden = tab !== "games"; root.dataset.tab = tab;
  }
  async function markets(games, mineRun) {
    const ids = [...new Set(games.filter(g => !g.done && !g.off).map(g => g.league))];
    await Promise.allSettled(ids.map(id => look.markets(id, games))); if (mineRun !== run || tab !== "games") return; drawList(); drawDetail();
  }
  /** Finds the asked team in the games loaded, the next one before the last. */
  const findGame = ({ team, city = "", against = "", name }, games) => {
    const is = (text, side) => sameTeam(text, side) && (!city || side.full.toLowerCase().startsWith(city)), want = team ?? name, hits = games.filter(g => g.sides.some(s => is(want, s)) && (!against || g.sides.some(s => sameTeam(against, s))));
    return hits.find(g => g.live) ?? hits.filter(g => !g.done && !g.off).sort((a, b) => a.time - b.time)[0] ?? hits[0] ?? null;
  };
  async function show(next, { done = () => {}, aloud = null, again = false } = {}) {
    stopTalking(); const mineRun = ++run; seen++; clearInterval(timer); ui.consent.hidden = true; board = null; page = null; chosen = ""; pick = ""; every = false; runner = ""; request = next;
    // Looking again, the page that says why stays until there is something to show.
    const still = again && gap !== null; if (!still) showGap("");
    const finish = (text, tone = "") => { if (mineRun !== run) return done("I moved on to another lookup before this one finished."); tell(text, tone); done(`${text}${tone ? "" : " These are prices, not advice."}`); if (root.open && !tone && (aloud ?? host.autoSpeak())) void host.speak(spokenOdds(text)); };
    timer = setInterval(() => { if (root.open && !document.hidden) void refresh(true); }, REFRESH);
    root.toggleAttribute("data-chosen", false); if (!still) { ui.list.replaceChildren(make("p", "now-empty", "Checking…"), ghostLines(document, "games", 9)); ui.detail.replaceChildren(ghostLines(document, "rows", 6)); say("Checking the live sources…"); ui.status.textContent = "Looking it up."; }
    if (next.kind === "title" || next.kind === "table" || next.tab === "news") {
      league = next.league ?? league; tab = next.kind === "open" ? "news" : next.kind; rails(); if (!still) ui.detail.replaceChildren(make("p", "now-empty", "Checking…"), ghostLines(document, "rows", 5));
      const load = { title: () => look.title(league), table: () => look.table(league), news: () => look.news(league ? [league] : MAIN) }[tab], draw = { title: drawTitle, table: drawTable, news: drawNews }[tab]; page = { load, draw, data: null };
      try { const data = await load(); if (mineRun !== run) return finish(""); page.data = data; showGap(""); const asked = next.team ? data.value.items.find(item => sameTeam(next.team, { full: item.name, name: item.name, nick: "" }) || item.name.toLowerCase().endsWith(next.team.toLowerCase())) : null; if (asked) { runner = asked.name; every = data.value.items.indexOf(asked) > 9; }
        paintPage(); finish(tab === "title" ? titleWords(league, data.value, asked) : tab === "table" ? tableWords(data.value) : data.value.length ? `The latest from ESPN: ${data.value.slice(0, 3).map(s => /[.!?]$/.test(s.title) ? s.title : `${s.title}.`).join(" ")}` : "No sports news came back."); }
      catch (error) { if (mineRun !== run) return finish(""); page = null; finish(showGap(reasonOf(error)), "error"); }
      return;
    }
    tab = "games"; const wanted = next.kind === "team" ? next.leagues : next.kind === "find" ? league ? [league] : [...MAIN, "ncaaf", "ncaam"] : null;
    league = next.kind === "games" ? next.league : wanted?.length === 1 ? wanted[0] : wanted ? "" : next.league ?? league; rails();
    try { const got = wanted ? wanted.length > 1 ? await look.boards(wanted) : await look.board(wanted[0]) : league ? await look.board(league) : await look.boards(MAIN); if (mineRun !== run) return finish(""); board = got; showGap(""); }
    catch (error) { if (mineRun !== run) return finish(""); return finish(showGap(reasonOf(error)), "error"); }
    drawList(); const priced = markets(board.items, mineRun), asked = wanted ? findGame(next, board.items) : null;
    if (wanted && !asked) { await priced; return finish(`I found no ${next.team ?? next.name} game in the days around today.`, "none"); }
    // On a wide window the first game stands open; on a phone the list comes first.
    const first = asked ?? (wide() ? board.items.find(g => follows(g) && !g.done) ?? board.items.find(g => !g.done && !g.off) ?? board.items[0] : null);
    if (first) await Promise.all([choose(first.id), priced]); else await priced;
    if (mineRun !== run) return finish("");
    if (asked) { if (!wide()) drawDetail(); return finish(oddsWords(asked)); }
    finish(boardWords(board.items));
  }
  function tableWords(table) { const names = table.groups.slice(0, 2).map(g => `${g.name}: ${g.rows[0].name}`); return league === "ncaaf" ? "Here are the college football conferences." : table.groups.length === 1 ? `${table.groups[0].rows[0].name} lead the ${leagueLabel(league)}, ahead of ${table.groups[0].rows[1]?.name ?? "the rest"}.` : `At the top now. ${names.join(". ")}.`; }
  function boardWords(games) {
    const live = games.filter(g => g.live).length, ahead = games.filter(g => !g.live && !g.done && !g.off), next = ahead[0], name = league ? leagueLabel(league) : "The main leagues";
    if (!games.length) return `${name}: no games close to today.`;
    return [`${name}: ${live ? `${live} ${live === 1 ? "game is" : "games are"} on now` : "nothing is on right now"}${ahead.length ? `, and ${ahead.length} ${ahead.length === 1 ? "is" : "are"} coming up` : ""}.`, next ? `First: ${oddsWords(next)}` : ""].filter(Boolean).join(" ");
  }
  async function refresh(quiet = false) {
    if (!ui.consent.hidden) return; const mineRun = run; if (!quiet) say("Checking again…");
    if (page) { try { const data = await page.load(); if (mineRun !== run || !page) return; page.data = data; if (!quiet || !ui.detail.querySelector("[data-reading]")) paintPage(); } catch (error) { if (!quiet && mineRun === run) say(plainReason(reasonOf(error)), "error"); return; } }
    else if (board) {
      try { const old = board, leagues = [...new Set(old.items.map(g => g.league))], got = league ? await look.board(league) : await look.boards(leagues.length ? leagues : MAIN); if (mineRun !== run) return;
        for (const g of got.items) { const before = old.items.find(o => o.id === g.id); if (before) { g.more = before.more; g.market = before.market; g.lines ??= before.lines; } } board = got; if (chosen && !current()) chosen = "";
        await markets(got.items, mineRun); const g = current(); if (g && (g.live || !g.more)) { try { g.more = await look.game(g); if (g.done) g.lines = g.more.lines ?? g.lines; } catch { /* What was there stays. */ } }
        if (mineRun !== run) return; drawList(); if (!busyThere()) drawDetail(); } catch (error) { if (!quiet) return say(plainReason(reasonOf(error)), "error"); return; }
    } else return void show(request, { again: true, aloud: false });
    if (!quiet && mineRun === run) say(`Checked at ${stamp(Date.now())}.`);
  }
  /** A refresh never takes a chart or a box away from the owner. */
  const busyThere = () => ui.detail.contains(document.activeElement) && document.activeElement.matches("input,select") || !!ui.detail.querySelector("[data-reading]");

  // --- Athena
  function stopTalking() { turn++; if (talking) { talking = false; host.hush(); } ui.brief.textContent = "Read it to me"; }
  async function brief() { if (talking) return stopTalking(); const text = spoken || ui.line.textContent; if (!text) return; const at = ++turn; talking = true; ui.brief.textContent = "Stop"; await host.speak(spokenOdds(text)); if (at === turn) stopTalking(); }
  const glow = createGlow(root, { motion: host.motion, voice: host.voiceLevel });
  const wordsOf = next => next.name ?? [next.team, next.against].filter(Boolean).join(" ");
  function ask(next, options = {}) {
    const gate = planNow(wordsOf(next), { permission: host.permission(), native: host.native() });
    if (!gate.ok || gate.ask && !options.approved) { stopTalking(); run++; clearInterval(timer); board = null; page = null; chosen = ""; league = next.league ?? league; rails(); root.toggleAttribute("data-chosen", false); showGap(""); ui.list.replaceChildren(); ui.detail.replaceChildren(); }
    if (!gate.ok) { ui.consent.hidden = true; tell(gate.reason, gate.aegis ? "aegis" : "error"); return "refused"; }
    if (gate.ask && !options.approved) { pending = { next, options }; ui.consent.hidden = false; say("Shall I look this up?"); ui.agree.focus(); return "asked"; }
    void show(next, options); return "searching";
  }
  function open(next = { kind: "open" }, options = {}) { if (!root.open) root.showModal(); glow(); return ask(next, options); }
  function close() { if (root.open) root.close(); }

  ui.leagues.replaceChildren(...[{ id: "", label: "Main leagues" }, ...LEAGUES].map(({ id, label }) => { const node = button(label, () => { const same = tab === "title" && look.hasTitle(id) || tab === "table" && TABLES.includes(id) ? { kind: tab } : tab === "news" ? { kind: "open", tab: "news" } : { kind: "open" }; league = id; ask({ ...same, league: id }); }); node.dataset.league = id; if (id) node.prepend(nowThing(id)); return node; }));
  ui.tabs.replaceChildren(...TABS.map(([id, label]) => { const node = button(label, () => ask({ kind: id === "news" || id === "games" ? "open" : id, league, ...(id === "news" ? { tab: "news" } : {}) })); node.dataset.tab = id; return node; }));
  ui.format.replaceChildren(...FORMATS.map(([id, label]) => { const node = button(label, () => { kept.format = id; keep(); rails(); drawList(); drawDetail(); }); node.dataset.format = id; return node; }));
  ui.form.addEventListener("submit", event => { event.preventDefault(); const next = parseOddsQuery(ui.input.value); if (next) { ui.input.blur(); ask(next); } });
  ui.agree.addEventListener("click", () => { const held = pending; pending = null; if (held) void show(held.next, held.options); });
  ui.brief.addEventListener("click", () => void brief()); for (const node of [ui.refresh, ui.again]) node.addEventListener("click", () => void refresh()); ui.close.addEventListener("click", close);
  // The connection is back: look at once, not at the next minute.
  globalThis.addEventListener("online", () => { if (root.open && gap) void refresh(true); });
  root.addEventListener("cancel", event => { if (talking) { event.preventDefault(); stopTalking(); } else if (chosen && !wide() && tab === "games") { event.preventDefault(); chosen = ""; seen++; drawList(); drawDetail(); } });
  root.addEventListener("close", () => { stopTalking(); host.hush(); run++; clearInterval(timer); pending = null; });
  return Object.freeze({ open, close, forget() { kept = admitSports(null); }, get isOpen() { return root.open; } });
}
