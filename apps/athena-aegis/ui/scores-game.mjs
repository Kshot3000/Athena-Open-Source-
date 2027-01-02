/**
 * SCORES-1: the score of the game on the table. Who plays, every entry in the
 * order it was written, and so what everybody has. Nothing here draws.
 * One step back is always there, also after a new game was begun.
 */
export const SCORES_KEY = "athena.scores.v1", MOST = 10, LARGEST = 99_999;
const NAME = 28, MARKS = 2_000, FRESH = 12 * 3_600_000;

/** A name as it is shown: no spaces around it, and a capital in front. */
export const cleanName = name => { const text = String(name ?? "").replace(/\s+/g, " ").trim().slice(0, NAME).trim(); return text && text[0].toLocaleUpperCase() + text.slice(1); };
/** The owner, where their name is not known. */
export const isYou = player => player?.me === true && player.name === "Me";
/** No two players share a name, or nobody could say whom they mean. */
const apart = names => { const taken = new Set(); return names.map(name => { let own = name; for (let next = 2; taken.has(own.toLowerCase()); next++) own = `${name.slice(0, NAME - 3)} ${next}`; taken.add(own.toLowerCase()); return own; }); };
const whole = (number, most) => Number.isInteger(number) && Math.abs(number) <= most;
/** SCORE-TALK-1: the points a game goes to, or 0 for a game without an end. */
const goalOf = to => whole(to, LARGEST) && to > 0 ? to : 0;

/** PLAYER-3D-1: which of the ten animals each player has. Theirs stays theirs when somebody else leaves the table; whoever comes takes a free one. */
export const facesOf = players => { const taken = new Set(players.map(player => player.face).filter(face => face !== undefined)); return players.map(({ face }, at) => { if (face === undefined) { face = at; for (let next = 0; taken.has(face); next++) face = next; taken.add(face); } return face; }); };
export const FACES = ["lion", "owl", "dolphin", "tiger", "dragon", "penguin", "rabbit", "octopus", "butterfly", "bee"];
export const TONES = ["#ffb347", "#cf8f58", "#4db4ff", "#ff8a3c", "#3fd07a", "#a9c2f0", "#ff9ecb", "#b06bff", "#ff7a4d", "#ffd83d"];
/** The animal a player has on the page, for the score in the chat: { thing, tone }, or null for somebody who is not at the table. */
export const toyOf = (players, name) => { const at = players.findIndex(player => player.name === name), face = facesOf(players)[at]; return at < 0 ? null : { thing: `./assets/toys/${FACES[face % FACES.length]}.webp`, tone: TONES[face % TONES.length] }; };

function readGame(kept) {
  if (!kept || !Array.isArray(kept.players) || kept.players.length > MOST) return null;
  const names = kept.players.map(player => cleanName(player?.name)); if (!names.length || names.some(name => !name)) return null;
  const players = apart(names).map((name, at) => ({ name, wins: whole(kept.players[at].wins, 1e6) ? Math.max(0, kept.players[at].wins) : 0, ...(kept.players[at].me === true ? { me: true } : {}), ...(whole(kept.players[at].face, MOST - 1) && kept.players[at].face >= 0 ? { face: kept.players[at].face } : {}) }));
  const marks = (Array.isArray(kept.marks) ? kept.marks : []).filter(mark => Array.isArray(mark) && players[mark[0]] && whole(mark[1], LARGEST) && mark[1]).slice(-MARKS).map(([who, points]) => [who, points]);
  return { players, marks, low: kept.low === true, ...(goalOf(kept.to) ? { to: kept.to } : {}), done: kept.done === true && marks.length > 0, at: Number.isFinite(kept.at) ? kept.at : 0 };
}

/** @param storage where the game is kept  @param now() milliseconds */
export function createScores({ storage = null, now = Date.now } = {}) {
  let game = null, before = null, mended = null, step = { count: 0, set: false }, reached = [];
  try { const kept = JSON.parse(storage?.getItem(SCORES_KEY) ?? "null"); game = readGame(kept); before = game && readGame(kept.before); } catch { /* A broken store is no game. */ }
  const keep = () => { mended = null; step = { count: 0, set: false }; reached = []; game.at = now(); try { storage?.setItem(SCORES_KEY, JSON.stringify({ ...game, ...(before ? { before } : {}) })); } catch { /* It lasts until Athena closes. */ } };
  const total = who => game.marks.reduce((sum, [player, points]) => player === who ? sum + points : sum, 0), totals = () => game.players.map((_, who) => total(who));
  const best = () => { if (!game?.marks.length) return []; const all = totals(), top = game.low ? Math.min(...all) : Math.max(...all); return all.flatMap((sum, who) => sum === top ? [who] : []); };
  const wins = by => { for (const who of best()) game.players[who].wins = Math.max(0, game.players[who].wins + by); };
  /** Writes entries in one go, or none of them. What they came to is known until the next step. */
  const write = (entries, set = false) => {
    if (!game || game.done || !entries.length || game.marks.length + entries.length > MARKS || !entries.every(([who, points]) => game.players[who] && points && whole(points, LARGEST))) return false;
    const old = totals(); game.marks.push(...entries.map(([who, points]) => [who, points])); keep(); step = { count: entries.length, set };
    reached = game.to ? totals().flatMap((sum, who) => sum >= game.to && old[who] < game.to ? [who] : []) : []; return true;
  };
  /** A game somebody wrote points in is set aside, so one step back brings it again. */
  const next = made => { before = game?.marks.length ? game : null; game = made; keep(); };
  return {
    get players() { return game?.players ?? []; }, get marks() { return game?.marks ?? []; }, get low() { return !!game?.low; }, get done() { return !!game?.done; },
    /** The points the game goes to, or 0. */
    get to() { return game?.to ?? 0; },
    /** Who came to those points with the last entry. */
    get reached() { return reached; },
    /** How many entries were said in one go, for "undo that". */
    get step() { return Math.max(1, step.count); },
    /** The game is on the table now, not one of last month. */
    get fresh() { return !!game && now() - game.at < FRESH; },
    /** "Continue our game", the day after: it is on the table again. */
    goOn() { if (!game || game.done) return false; keep(); return true; },
    get canUndo() { return !!(game?.marks.length || before || mended); },
    total, best,
    /** Places as they are read out: the winner first. */
    get order() { const all = game ? totals() : []; return all.map((_, who) => who).sort((a, b) => (game.low ? all[a] - all[b] : all[b] - all[a]) || a - b); },
    /** @param names one for each player  @param me which of them is the owner */
    begin(names, { low = false, me = -1, to = 0 } = {}) {
      const all = apart(names.map(cleanName).filter(Boolean).slice(0, MOST)); if (!all.length) return false;
      next({ players: all.map((name, at) => ({ name, wins: 0, ...(at === me ? { me: true } : {}) })), marks: [], low, ...(goalOf(to) ? { to } : {}), done: false, at: 0 }); return true;
    },
    /** Names changed, somebody came or left. @param rows {name, from, me}: which player it was, or -1 for a new one; me where it is the owner */
    change(rows, low = game.low) {
      const kept = rows.map(row => ({ name: cleanName(row.name), from: row.from, me: row.me })).filter(row => row.name).slice(0, MOST); if (!kept.length) return false;
      const names = apart(kept.map(row => row.name)), places = new Map(kept.map((row, at) => [row.from, at]).filter(([from]) => from >= 0));
      const old = game; game = { ...game, low, players: kept.map(({ from, me }, at) => ({ ...(game.players[from] ?? { wins: 0 }), ...(me ? { me: true } : {}), name: names[at] })), marks: game.marks.filter(([who]) => places.has(who)).map(([who, points]) => [places.get(who), points]) };
      const had = facesOf(old.players), faces = facesOf(kept.map(({ from }) => old.players[from] ? { face: had[from] } : {})), moved = faces.some((face, at) => face !== at);
      for (const [at, player] of game.players.entries()) { delete player.face; if (moved) player.face = faces[at]; } keep();
      // Somebody taken out by mistake comes back with their points.
      if (JSON.stringify([old.players, old.marks, old.low]) !== JSON.stringify([game.players, game.marks, game.low])) mended = old; return true;
    },
    add: (who, points) => write([[who, points]]), addAll: entries => write(entries),
    /** Somebody's score as it should stand, written as the points that are missing. */
    set: (who, sum) => whole(sum, LARGEST) && !!game?.players[who] && write([[who, sum - total(who)]], true),
    /**
     * The last thing said was wrong: other points, another player, or both.
     * @param was the player it was written for, where that was said  @returns {{changed}}, or null when it is not clear which entry is meant
     */
    fix({ who, points, was }) {
      if (!game?.marks.length || game.done) return null; const { set } = step, first = game.marks.length - Math.max(1, step.count), last = game.marks.slice(first), of = player => last.findLastIndex(([one]) => one === player);
      let at = was !== undefined ? of(was) : points !== undefined && who !== undefined && of(who) >= 0 ? of(who) : last.length === 1 ? 0 : -1; if (at < 0) return points === undefined && of(who) >= 0 ? { changed: false } : null;
      const [old, had] = last[at], to = who ?? old, value = points === undefined ? had : set ? points - (total(old) - had) : had < 0 && points > 0 ? -points : points; if (!value || !whole(value, LARGEST)) return null; if (to === old && value === had) return { changed: false };
      const marks = game.marks, before = totals(); game = { ...game, marks: marks.map((mark, one) => one === first + at ? [to, value] : mark) }; keep(); step = { count: last.length, set: set && to === old };
      reached = game.to ? totals().flatMap((sum, one) => sum >= game.to && before[one] < game.to ? [one] : []) : []; return { changed: true };
    },
    /** @param to the points the game goes to, 0 for no end */
    goal(to) { if (!game || game.done) return false; if (goalOf(to)) game.to = to; else delete game.to; keep(); return true; },
    /** The last step: players as they were, an ended game goes on, an entry goes, or the game before comes back. */
    undo() {
      if (!game) return null; let back = null;
      if (mended) { game = mended; back = { kind: "players" }; }
      else if (game.done) { wins(-1); game.done = false; back = { kind: "end" }; }
      else if (game.marks.length) { const [who, points] = game.marks.pop(); back = { kind: "points", who, points }; }
      else if (before) { game = before; before = null; back = { kind: "game" }; }
      if (back) keep(); return back;
    },
    finish() { if (!game?.marks.length || game.done) return false; wins(1); game.done = true; keep(); return true; },
    /** The same players from nothing. */
    again() { if (!game) return false; next({ ...game, players: game.players.map(player => ({ ...player })), marks: [], done: false }); return true; },
    lowest(low) { if (!game || game.done) return false; game.low = low; keep(); return true; },
    forget() { game = before = mended = null; reached = []; try { storage?.removeItem(SCORES_KEY); } catch { /* Nothing was kept. */ } },
  };
}
