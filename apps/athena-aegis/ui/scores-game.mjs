/**
 * SCORES-1: the score of the game on the table. Who plays, every entry in the
 * order it was written, and so what everybody has. Nothing here draws.
 * One step back is always there, also after a new game was begun.
 */
export const SCORES_KEY = "athena.scores.v1", MOST = 10, LARGEST = 99_999;
const NAME = 20, MARKS = 2_000, FRESH = 12 * 3_600_000;

/** A name as it is shown: no spaces around it, and a capital in front. */
export const cleanName = name => { const text = String(name ?? "").replace(/\s+/g, " ").trim().slice(0, NAME).trim(); return text && text[0].toLocaleUpperCase() + text.slice(1); };
/** The owner, where their name is not known. */
export const isYou = player => player?.me === true && player.name === "Me";
/** No two players share a name, or nobody could say whom they mean. */
const apart = names => { const taken = new Set(); return names.map(name => { let own = name; for (let next = 2; taken.has(own.toLowerCase()); next++) own = `${name.slice(0, NAME - 3)} ${next}`; taken.add(own.toLowerCase()); return own; }); };
const whole = (number, most) => Number.isInteger(number) && Math.abs(number) <= most;

function readGame(kept) {
  if (!kept || !Array.isArray(kept.players) || kept.players.length > MOST) return null;
  const names = kept.players.map(player => cleanName(player?.name)); if (!names.length || names.some(name => !name)) return null;
  const players = apart(names).map((name, at) => ({ name, wins: whole(kept.players[at].wins, 1e6) ? Math.max(0, kept.players[at].wins) : 0, ...(kept.players[at].me === true ? { me: true } : {}) }));
  const marks = (Array.isArray(kept.marks) ? kept.marks : []).filter(mark => Array.isArray(mark) && players[mark[0]] && whole(mark[1], LARGEST) && mark[1]).slice(-MARKS).map(([who, points]) => [who, points]);
  return { players, marks, low: kept.low === true, done: kept.done === true && marks.length > 0, at: Number.isFinite(kept.at) ? kept.at : 0 };
}

/** @param storage where the game is kept  @param now() milliseconds */
export function createScores({ storage = null, now = Date.now } = {}) {
  let game = null, before = null;
  try { const kept = JSON.parse(storage?.getItem(SCORES_KEY) ?? "null"); game = readGame(kept); before = game && readGame(kept.before); } catch { /* A broken store is no game. */ }
  const keep = () => { game.at = now(); try { storage?.setItem(SCORES_KEY, JSON.stringify({ ...game, ...(before ? { before } : {}) })); } catch { /* It lasts until Athena closes. */ } };
  const total = who => game.marks.reduce((sum, [player, points]) => player === who ? sum + points : sum, 0), totals = () => game.players.map((_, who) => total(who));
  const best = () => { if (!game?.marks.length) return []; const all = totals(), top = game.low ? Math.min(...all) : Math.max(...all); return all.flatMap((sum, who) => sum === top ? [who] : []); };
  const wins = by => { for (const who of best()) game.players[who].wins = Math.max(0, game.players[who].wins + by); };
  /** A game somebody wrote points in is set aside, so one step back brings it again. */
  const next = made => { before = game?.marks.length ? game : null; game = made; keep(); };
  return {
    get players() { return game?.players ?? []; }, get marks() { return game?.marks ?? []; }, get low() { return !!game?.low; }, get done() { return !!game?.done; },
    /** The game is on the table now, not one of last month. */
    get fresh() { return !!game && now() - game.at < FRESH; },
    get canUndo() { return !!(game?.marks.length || before); },
    total, best,
    /** Places as they are read out: the winner first. */
    get order() { const all = game ? totals() : []; return all.map((_, who) => who).sort((a, b) => (game.low ? all[a] - all[b] : all[b] - all[a]) || a - b); },
    /** @param names one for each player  @param me which of them is the owner */
    begin(names, { low = false, me = -1 } = {}) {
      const all = apart(names.map(cleanName).filter(Boolean).slice(0, MOST)); if (!all.length) return false;
      next({ players: all.map((name, at) => ({ name, wins: 0, ...(at === me ? { me: true } : {}) })), marks: [], low, done: false, at: 0 }); return true;
    },
    /** Names changed, somebody came or left. @param rows {name, from}: which player it was, or -1 for a new one */
    change(rows, low = game.low) {
      const kept = rows.map(row => ({ name: cleanName(row.name), from: row.from })).filter(row => row.name).slice(0, MOST); if (!kept.length) return false;
      const names = apart(kept.map(row => row.name)), places = new Map(kept.map((row, at) => [row.from, at]).filter(([from]) => from >= 0));
      game = { ...game, low, players: kept.map(({ from }, at) => ({ ...(game.players[from] ?? { wins: 0 }), name: names[at] })), marks: game.marks.filter(([who]) => places.has(who)).map(([who, points]) => [places.get(who), points]) }; keep(); return true;
    },
    add(who, points) {
      if (!game || game.done || !game.players[who] || !points || !whole(points, LARGEST) || game.marks.length >= MARKS) return false;
      game.marks.push([who, points]); keep(); return true;
    },
    /** The last step: an ended game goes on, an entry goes, or the game before comes back. */
    undo() {
      if (!game) return null; let back = null;
      if (game.done) { wins(-1); game.done = false; back = { kind: "end" }; }
      else if (game.marks.length) { const [who, points] = game.marks.pop(); back = { kind: "points", who, points }; }
      else if (before) { game = before; before = null; back = { kind: "game" }; }
      if (back) keep(); return back;
    },
    finish() { if (!game?.marks.length || game.done) return false; wins(1); game.done = true; keep(); return true; },
    /** The same players from nothing. */
    again() { if (!game) return false; next({ ...game, players: game.players.map(player => ({ ...player })), marks: [], done: false }); return true; },
    lowest(low) { if (!game || game.done) return false; game.low = low; keep(); return true; },
    forget() { game = before = null; try { storage?.removeItem(SCORES_KEY); } catch { /* Nothing was kept. */ } },
  };
}
