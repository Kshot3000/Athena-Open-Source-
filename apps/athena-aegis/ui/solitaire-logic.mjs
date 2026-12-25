/**
 * SOLITAIRE-1: the rules of solitaire (Klondike), and a search that looks for a
 * way to win from any point of a game. Plain numbers, no drawing.
 *
 * A card is 0 to 51: thirteen of a suit, ace first. Suits 1 and 3 are red.
 * A table is { deck, at, piles, homes }: the first `at` cards of the deck lie
 * open, the last of them on top; a pile has cards face down and cards face up;
 * a home counts how many of its suit are on it, ace first.
 */
export const SUITS = 4, RANKS = 13, PILES = 7;
/** Places: 0 to 6 are the columns, 7 the open cards of the pack, 8 to 11 the homes. */
export const PACK = 7, HOME = 8;
export const rankOf = card => card % RANKS, suitOf = card => Math.floor(card / RANKS), isRed = card => suitOf(card) % 2 === 1;

/** The same number deals the same cards, on every device and in every version. */
export function deal(number) {
  let seed = number >>> 0;
  const next = () => { seed = seed + 0x6d2b79f5 >>> 0; let mixed = Math.imul(seed ^ seed >>> 15, 1 | seed); mixed = mixed + Math.imul(mixed ^ mixed >>> 7, 61 | mixed) ^ mixed; return ((mixed ^ mixed >>> 14) >>> 0) / 2 ** 32; };
  const cards = Array.from({ length: 52 }, (_, card) => card);
  for (let last = 51; last > 0; last--) { const other = Math.floor(next() * (last + 1)); [cards[last], cards[other]] = [cards[other], cards[last]]; }
  const piles = Array.from({ length: PILES }, (_, at) => { const taken = cards.splice(0, at + 1); return { down: taken.slice(0, -1), up: taken.slice(-1) }; });
  return { deck: cards, at: 0, piles, homes: [0, 0, 0, 0] };
}

export const topOf = pile => pile.up.length ? pile.up[pile.up.length - 1] : -1;
const fits = (card, on) => rankOf(on) === rankOf(card) + 1 && isRed(on) !== isRed(card);
const goesHome = (table, card) => table.homes[suitOf(card)] === rankOf(card);
/** May the cards that start with this one lie on that column? */
const goesOn = (pile, card) => pile.up.length ? fits(card, topOf(pile)) : rankOf(card) === RANKS - 1;
/** The cards a move would lift, or null when they cannot be lifted together. */
export function lifted(table, from, count = 1) {
  if (from === PACK) return count === 1 && table.at > 0 ? [table.deck[table.at - 1]] : null;
  if (from >= HOME) return count === 1 && table.homes[from - HOME] > 0 ? [(from - HOME) * RANKS + table.homes[from - HOME] - 1] : null;
  const { up } = table.piles[from]; return count >= 1 && count <= up.length ? up.slice(up.length - count) : null;
}
export function allowed(table, { from, to, count = 1 }) {
  if (from === to) return false; const cards = lifted(table, from, count); if (!cards) return false;
  if (to >= HOME) return from < HOME && count === 1 && to === HOME + suitOf(cards[0]) && goesHome(table, cards[0]);
  return to < PILES && goesOn(table.piles[to], cards[0]);
}
const copy = table => ({ deck: table.deck, at: table.at, piles: [...table.piles], homes: [...table.homes] });
/** The table after a move that is allowed. The one given stays as it was. */
export function moved(table, { from, to, count = 1 }) {
  const next = copy(table), cards = lifted(table, from, count);
  if (from === PACK) { next.deck = table.deck.filter((_, at) => at !== table.at - 1); next.at--; }
  else if (from >= HOME) next.homes[from - HOME]--;
  else { let { down, up } = next.piles[from]; up = up.slice(0, up.length - count); if (!up.length && down.length) { up = down.slice(-1); down = down.slice(0, -1); } next.piles[from] = { down, up }; }
  if (to >= HOME) next.homes[to - HOME]++; else next.piles[to] = { down: next.piles[to].down, up: [...next.piles[to].up, ...cards] };
  return next;
}
/** The next one or three cards of the pack, or the whole pack turned over again. */
export const turned = (table, turn) => ({ ...copy(table), at: table.at >= table.deck.length ? 0 : Math.min(table.at + turn, table.deck.length) });
export const isWon = table => table.homes.every(count => count === RANKS);
/** Nothing is hidden and every card can be reached: the rest plays itself. */
export const playsItself = (table, turn) => !isWon(table) && table.piles.every(pile => !pile.down.length) && (turn === 1 || !table.deck.length);

/** Where a card goes when it is only pressed: home, onto another card, or a king to an empty column. */
export function bestPlace(table, from, count = 1) {
  const cards = lifted(table, from, count); if (!cards) return null;
  if (count === 1 && from < HOME && goesHome(table, cards[0])) return HOME + suitOf(cards[0]);
  const spots = table.piles.map((pile, to) => to).filter(to => allowed(table, { from, to, count }));
  // A king that already lies at the foot of a column gains nothing from another.
  if (from < PILES && !table.piles[from].down.length && count === table.piles[from].up.length) return spots.find(to => table.piles[to].up.length) ?? null;
  return spots.find(to => table.piles[to].up.length) ?? spots[0] ?? null;
}

/* ---- The search ---- */
/** The cards of the pack that can come to the top, and after how many turns. */
function reached(table, turn) {
  const { deck } = table, found = [], seen = new Set(); let { at } = table;
  for (let turns = 0; !seen.has(at); turns++) { seen.add(at); if (at) found.push({ turns, at }); at = at >= deck.length ? 0 : Math.min(at + turn, deck.length); }
  return found;
}
const keyOf = table => { let key = String.fromCharCode(table.at + 1, table.deck.length + 1, ...table.homes.map(count => count + 1)); for (const card of table.deck) key += String.fromCharCode(card + 60); return key + table.piles.map(({ down, up }) => String.fromCharCode(down.length + 1, ...up.map(card => card + 60))).sort().join("|"); };
/** No card still in play could want to lie on this one: it can go home without a thought. */
const safeHome = (homes, card) => { const others = isRed(card) ? [homes[0], homes[2]] : [homes[1], homes[3]]; return rankOf(card) <= Math.min(...others) + 1; };

function choices(table, turn) {
  const { piles, homes } = table, found = [];
  for (let from = 0; from < PILES; from++) { const card = topOf(piles[from]); if (card >= 0 && goesHome(table, card)) { const move = { from, to: HOME + suitOf(card), count: 1, turns: 0 }; if (safeHome(homes, card)) return [move]; found.push(move); } }
  let emptied = false;
  const places = (card, from) => { const list = []; let empty = false; for (let to = 0; to < PILES; to++) { if (to === from || !goesOn(piles[to], card)) continue; if (!piles[to].up.length) { if (empty) continue; empty = true; } list.push(to); } return list; };
  for (let from = 0; from < PILES; from++) {
    const { down, up } = piles[from]; if (!up.length) { emptied = true; continue; }
    if (down.length || rankOf(up[0]) !== RANKS - 1) for (const to of places(up[0], from)) found.push({ from, to, count: up.length, turns: 0 });
    // Part of a column is worth moving only when the card it uncovers can go home.
    for (let count = 1; count < up.length; count++) if (goesHome(table, up[up.length - count - 1])) for (const to of places(up[up.length - count], from)) found.push({ from, to, count, turns: 0 });
  }
  for (const { turns, at } of reached(table, turn)) {
    const card = table.deck[at - 1]; if (goesHome(table, card)) found.push({ from: PACK, to: HOME + suitOf(card), count: 1, turns });
    for (const to of places(card, PACK)) found.push({ from: PACK, to, count: 1, turns });
  }
  for (let suit = 0; suit < SUITS; suit++) if (homes[suit] > 2) { const card = suit * RANKS + homes[suit] - 1; for (const to of places(card, -1)) if (!emptied || piles[to].up.length) found.push({ from: HOME + suit, to, count: 1, turns: 0 }); }
  return found;
}
/** How far along a table is; the search looks at the most promising one first. */
function promise(table) {
  let score = 0; for (const count of table.homes) score += count * 5; score -= (Math.max(...table.homes) - Math.min(...table.homes)) * 2;
  for (const { down, up } of table.piles) { score -= down.length * (9 + down.length); if (!up.length) score += 6; for (const card of down) for (const over of up) if (suitOf(over) === suitOf(card) && rankOf(over) > rankOf(card)) score -= 1; }
  return score - table.deck.length * 2;
}
/** How many tables a search looks at before it gives up. */
export const PATIENCE = 12000;
/**
 * Looks for a way to win, a little at a time so that a page can go on drawing:
 * `yield`s now and then, and returns the moves, or null when it found none.
 * It counts what it looked at and not the time, so it finds the same everywhere.
 */
export function* searching(table, turn, patience = PATIENCE) {
  if (isWon(table)) return [];
  const heap = [], seen = new Set([keyOf(table)]);
  const above = (one, other) => one.score > other.score || one.score === other.score && one.order > other.order;
  const push = node => { let at = heap.push(node) - 1; while (at) { const up = at - 1 >> 1; if (!above(heap[at], heap[up])) break; [heap[at], heap[up]] = [heap[up], heap[at]]; at = up; } };
  const pop = () => { const [first] = heap, last = heap.pop(); if (heap.length) { heap[0] = last; let at = 0; for (;;) { const left = at * 2 + 1; let best = at; for (const child of [left, left + 1]) if (child < heap.length && above(heap[child], heap[best])) best = child; if (best === at) break; [heap[at], heap[best]] = [heap[best], heap[at]]; at = best; } } return first; };
  let order = 0, looked = 0; push({ table, before: null, move: null, score: 0, order, depth: 0, turns: 0 });
  while (heap.length && looked < patience) {
    const node = pop(); if (++looked % 150 === 0) yield looked;
    for (const move of choices(node.table, turn)) {
      let { table: next } = node; for (let each = 0; each < move.turns; each++) next = turned(next, turn);
      next = moved(next, move); const key = keyOf(next); if (seen.has(key)) continue; seen.add(key);
      const depth = node.depth + 1, turns = node.turns + move.turns, child = { table: next, before: node, move, score: promise(next) - depth * .15 - turns * .3, order: ++order, depth, turns };
      if (isWon(next)) { const way = []; for (let each = child; each.move; each = each.before) { way.push(each.move); for (let count = 0; count < each.move.turns; count++) way.push("turn"); } return way.reverse(); }
      push(child);
    }
  }
  return null;
}
/** The whole search at once. */
export function findWay(table, turn, patience) { const search = searching(table, turn, patience); for (;;) { const { done, value } = search.next(); if (done) return value; } }
