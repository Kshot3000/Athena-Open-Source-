/**
 * CHESS-1: the game itself, with no drawing. chess.js (BSD-2-Clause)
 * keeps the rules. Everything Athena says about a position is read off
 * the position here, so she never claims a threat that is not there.
 */
import { Chess } from "./vendor/chess/rules.min.js";

export const PIECES = Object.freeze({ p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" });
const WORTH = Object.freeze({ p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 });
/** level and randomness go to js-chess-engine; randomness is how many
 * hundredths of a pawn she may give away for variety. */
export const STRENGTHS = Object.freeze([
  { id: "gentle", name: "Gentle", level: 1, randomness: 140 }, { id: "easy", name: "Easy", level: 2, randomness: 35 }, { id: "steady", name: "Steady", level: 3, randomness: 25 },
  { id: "strong", name: "Strong", level: 4, randomness: 12 }, { id: "full", name: "Full strength", level: 5, randomness: 5 },
]);
export const strength = id => STRENGTHS.find(s => s.id === id) ?? STRENGTHS[1];
export const STORE_KEY = "athena.chess.v1";

// Common openings by their usual names.
const OPENINGS = `King's Pawn Opening|e4
Queen's Pawn Opening|d4
English Opening|c4
Réti Opening|Nf3
Bird's Opening|f4
Larsen's Opening|b3
Open Game|e4 e5
Sicilian Defence|e4 c5
French Defence|e4 e6
Caro-Kann Defence|e4 c6
Scandinavian Defence|e4 d5
Pirc Defence|e4 d6
Modern Defence|e4 g6
Alekhine's Defence|e4 Nf6
Nimzowitsch Defence|e4 Nc6
King's Gambit|e4 e5 f4
Vienna Game|e4 e5 Nc3
Bishop's Opening|e4 e5 Bc4
Centre Game|e4 e5 d4
Petrov's Defence|e4 e5 Nf3 Nf6
Philidor Defence|e4 e5 Nf3 d6
Ruy Lopez|e4 e5 Nf3 Nc6 Bb5
Ruy Lopez, Berlin Defence|e4 e5 Nf3 Nc6 Bb5 Nf6
Ruy Lopez, Morphy Defence|e4 e5 Nf3 Nc6 Bb5 a6
Italian Game|e4 e5 Nf3 Nc6 Bc4
Giuoco Piano|e4 e5 Nf3 Nc6 Bc4 Bc5
Evans Gambit|e4 e5 Nf3 Nc6 Bc4 Bc5 b4
Two Knights Defence|e4 e5 Nf3 Nc6 Bc4 Nf6
Scotch Game|e4 e5 Nf3 Nc6 d4
Three Knights Opening|e4 e5 Nf3 Nc6 Nc3
Four Knights Game|e4 e5 Nf3 Nc6 Nc3 Nf6
Open Sicilian|e4 c5 Nf3 d6 d4
Sicilian Defence, Najdorf Variation|e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6
Sicilian Defence, Dragon Variation|e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6
Closed Sicilian|e4 c5 Nc3
Sicilian Defence, Alapin Variation|e4 c5 c3
French Defence, Advance Variation|e4 e6 d4 d5 e5
French Defence, Exchange Variation|e4 e6 d4 d5 exd5
French Defence, Tarrasch Variation|e4 e6 d4 d5 Nd2
French Defence, Winawer Variation|e4 e6 d4 d5 Nc3 Bb4
Caro-Kann Defence, Advance Variation|e4 c6 d4 d5 e5
Caro-Kann Defence, Exchange Variation|e4 c6 d4 d5 exd5
Closed Game|d4 d5
Queen's Gambit|d4 d5 c4
Queen's Gambit Declined|d4 d5 c4 e6
Queen's Gambit Accepted|d4 d5 c4 dxc4
Slav Defence|d4 d5 c4 c6
London System|d4 d5 Bf4
London System|d4 d5 Nf3 Nf6 Bf4
London System|d4 Nf6 Bf4
Indian Defence|d4 Nf6
King's Indian Defence|d4 Nf6 c4 g6 Nc3 Bg7
Grünfeld Defence|d4 Nf6 c4 g6 Nc3 d5
Nimzo-Indian Defence|d4 Nf6 c4 e6 Nc3 Bb4
Queen's Indian Defence|d4 Nf6 c4 e6 Nf3 b6
Benoni Defence|d4 Nf6 c4 c5
Benko Gambit|d4 Nf6 c4 c5 d5 b5
Budapest Gambit|d4 Nf6 c4 e5
Trompowsky Attack|d4 Nf6 Bg5
Dutch Defence|d4 f5
Englund Gambit|d4 e5
Symmetrical English|c4 c5
King's Indian Attack|Nf3 d5 g3`.split("\n").map(line => { const [name, moves] = line.split("|"); return { name, moves: moves.split(" ") }; });
export const openings = () => OPENINGS;
/** The longest named opening these moves have gone through, or null. */
export function openingName(history) { let best = null; for (const o of OPENINGS) if (o.moves.length <= history.length && (!best || o.moves.length > best.moves.length) && o.moves.every((m, i) => m === history[i])) best = o; return best?.name ?? null; }

/** A move from the named openings, while the game is still in one. */
export function bookMove(game, pick = Math.random) { const played = game.history(), next = [...new Set(OPENINGS.filter(o => o.moves.length > played.length && !/Englund|Larsen|Bird/.test(o.name) && played.every((m, i) => m === o.moves[i])).map(o => o.moves[played.length]))]; if (!next.length) return null; const san = next[Math.floor(pick() * next.length)], move = game.moves({ verbose: true }).find(m => m.san === san); return move ? { from: move.from, to: move.to } : null; }

export function newGame(moves = []) { const game = new Chess(); for (const san of moves) game.move(san); return game; }
const other = c => c === "w" ? "b" : "w";
/** Pieces of this colour that can be taken at a profit: nobody guards
 * them, or something cheaper attacks them. Worst loss first. */
export function loose(game, colour) {
  const found = []; for (const row of game.board()) for (const spot of row) { if (!spot || spot.color !== colour || spot.type === "k") continue; const by = game.attackers(spot.square, other(colour)); if (!by.length) continue; const cheapest = Math.min(...by.map(s => WORTH[game.get(s).type])), kingOnly = cheapest === 100, guarded = game.attackers(spot.square, colour).length > 0; if (!guarded || !kingOnly && cheapest < WORTH[spot.type]) found.push({ square: spot.square, type: spot.type, guarded }); }
  return found.sort((a, b) => WORTH[b.type] - WORTH[a.type]);
}
/** Points of material: white minus black. */
export function balance(game) { let sum = 0; for (const row of game.board()) for (const spot of row) if (spot && spot.type !== "k") sum += WORTH[spot.type] * (spot.color === "w" ? 1 : -1); return sum; }
export function captured(game) { const out = { w: [], b: [] }; for (const m of game.history({ verbose: true })) if (m.captured) out[other(m.color)].push(m.captured); return out; }

/** "takes the knight on f6 with the bishop", for me or you. */
export function moveWords(move, mine) {
  const who = mine ? "I" : "You", my = mine ? "my" : "your", its = mine ? "your" : "my"; let text;
  if (move.san.startsWith("O-O-O")) text = `${who} castle on the queen's side`; else if (move.san.startsWith("O-O")) text = `${who} castle on the king's side`;
  else if (move.captured) text = `${who} take ${its} ${PIECES[move.captured]} on ${move.to} with ${my} ${PIECES[move.piece]}${move.isEnPassant?.() ? ", in passing" : ""}`; else text = `${who} move ${my} ${PIECES[move.piece]} to ${move.to}`;
  return `${text}${move.promotion ? ` and it becomes a ${PIECES[move.promotion]}` : ""}.`;
}
/** How the game stands, or null while it goes on. `you` is w, b or both. */
export function ending(game, you) {
  if (you === "both" && game.isCheckmate()) return { result: "won", text: `Checkmate. ${game.turn() === "w" ? "Black" : "White"} wins.` };
  if (game.isCheckmate()) return game.turn() === you ? { result: "lost", text: "Checkmate. I win this one. Shall we play again?" } : { result: "won", text: "Checkmate. You win. Well played." };
  if (game.isStalemate()) return { result: "drawn", text: `Stalemate. ${you === "both" ? game.turn() === "w" ? "White has" : "Black has" : game.turn() === you ? "You have" : "I have"} no legal move, so it is a draw.` }; if (game.isThreefoldRepetition()) return { result: "drawn", text: "The same position has come up three times, so it is a draw." };
  if (game.isInsufficientMaterial()) return { result: "drawn", text: you === "both" ? "Neither side has enough left to checkmate, so it is a draw." : "Neither of us has enough left to checkmate, so it is a draw." }; if (game.isDrawByFiftyMoves()) return { result: "drawn", text: "Fifty moves without a capture or a pawn move, so it is a draw." }; return null;
}
/** What Athena says after her own move. */
export function afterMine(game, move, you, { newOpening = null } = {}) {
  const end = ending(game, you), parts = [moveWords(move, true)]; if (end) return `${parts[0]} ${end.text}`; if (newOpening) parts.push(`This is the ${newOpening}.`);
  if (game.isCheck()) parts.push("Check."); else { const [threat] = loose(game, you); if (threat && threat.type !== "p") parts.push(`Your ${PIECES[threat.type]} on ${threat.square} is under attack.`); } return parts.join(" ");
}
/** What a move plainly does, or "" when that needs more words than this.
 * `mine` when it is Athena's move, `was` when it is about a move not played. */
export function reasonFor(game, move, { mine = false, was = false } = {}) {
  const next = newGame(); next.load(game.fen()); const made = next.move({ from: move.from, to: move.to, promotion: move.promotion ?? "q" }), me = made.color, saved = loose(game, me).find(p => p.square === made.from && p.type !== "p"), my = mine ? "my" : "your", its = mine ? "your" : "my", say = (now, then) => was ? then : now;
  if (next.isCheckmate()) return say("It is checkmate.", "It was checkmate."); if (made.captured) return `${say("It takes", "It took")} ${its} ${PIECES[made.captured]}.`; if (next.isCheck()) return say("It gives check.", "It gave check."); if (made.san.startsWith("O-O")) return `${say("It tucks", "It tucked")} ${my} king away.`;
  if (saved) return `${mine ? "My" : "Your"} ${PIECES[saved.type]} ${say("is", "was")} under attack where it ${say("is", "was")}.`; if ("nb".includes(made.piece) && /[18]$/.test(made.from)) return say("It brings a new piece into play.", "It brought a new piece into play."); return made.piece === "p" && /[de][45]$/.test(made.to) ? say("It takes space in the centre.", "It took space in the centre.") : "";
}
export function hintWords(game, move) {
  const next = newGame(); next.load(game.fen()); const made = next.move({ from: move.from, to: move.to, promotion: move.promotion ?? "q" });
  return `${made.san.startsWith("O-O") ? `Try castling on the ${made.san.startsWith("O-O-O") ? "queen's" : "king's"} side` : `Try your ${PIECES[made.piece]} from ${made.from} to ${made.to}`}. ${reasonFor(game, move)}`.trim();
}
/** With two people at the board: "White takes the pawn on d5 with the bishop." */
export function sideWords(move) { const who = move.color === "w" ? "White" : "Black"; if (move.san.startsWith("O-O")) return `${who} castles.`; return `${who} ${move.captured ? `takes the ${PIECES[move.captured]} on ${move.to} with the ${PIECES[move.piece]}` : `moves the ${PIECES[move.piece]} to ${move.to}`}.`; }
/** What stands in danger for the side to move, and what it could win. */
export function dangerWords(game, you) {
  const both = you === "both", side = both ? game.turn() : you, own = loose(game, side).slice(0, 2), theirs = loose(game, other(side)).slice(0, 2);
  return [...own.length ? own.map(p => `${both ? "The" : "Your"} ${PIECES[p.type]} on ${p.square} is in danger.`) : ["Nothing of yours is in danger."], ...theirs.map(p => `You could take ${both ? "the" : "my"} ${PIECES[p.type]} on ${p.square}.`)].join(" ");
}
export function whoIsAhead(game, you) { const points = balance(game) * (you === "b" ? -1 : 1); if (you === "both" && points) return `${points > 0 ? "White" : "Black"} is ahead by ${Math.abs(points)} ${Math.abs(points) === 1 ? "point" : "points"}`; return points === 0 ? "Even on pieces" : `${points > 0 ? "You are" : "Athena is"} ahead by ${Math.abs(points)} ${Math.abs(points) === 1 ? "point" : "points"}`; }

// The names of the pieces in the languages her menus speak.
const CALLED = Object.entries({ n: "knight|horse|springer|pferd|caballo|cavalier|cavallo|cavalo", b: "bishop|läufer|laeufer|alfil|fou|alfiere|bispo", r: "rook|castle|turm|torre|tour", q: "queen|dame|dama|reina|regina|rainha", k: "king|könig|koenig|rey|roi|re|rei", p: "pawn|bauer|peón|peon|pion|pedone|peão|peao" }).map(([id, names]) => [id, new RegExp(`(?<!\\p{L})(?:${names})(?!\\p{L})`, "u")]);
/** "e4", "Nf3", "knight to f3", "bishop takes f7", "castle": the legal
 * move meant, { problem } when it is unclear, null when it is no move. */
export function readMove(game, words) {
  const text = String(words ?? "").trim().replace(/[?!.\s]+$/, ""); if (!text || text.length > 60) return null; const all = game.moves({ verbose: true }), plain = s => s.replace(/[+#=x-]/g, "").replace(/0/g, "O"), exact = all.filter(m => plain(m.san) === plain(text)); if (exact.length === 1) return { move: exact[0] };
  const t = text.toLowerCase().replace(/^(?:i(?:'ll| will)? )?(?:play|move|try) /, "").replace(/^(?:rochade|enroque|roque|arrocco)\b/, "castle"); let fits;
  if (/^(?:castles?|o-?o(?:-?o)?|0-0(?:-0)?)\b/.test(t)) { const long = /queen|long|o-?o-?o|0-0-0/.test(t), short = /king|short/.test(t); fits = all.filter(m => m.san.startsWith("O-O") && (!long || m.san.startsWith("O-O-O")) && (!short || !m.san.startsWith("O-O-O"))); if (!fits.length) return { problem: "You can't castle there now." }; }
  else { const squares = t.replace(/\s/g, " ").match(/[a-h][1-8]/g); if (!squares) return null; const name = CALLED.map(([id, n]) => ({ id, at: t.search(n) })).filter(n => n.at >= 0).sort((a, b) => a.at - b.at)[0]?.id, to = squares.at(-1), from = squares.length > 1 ? squares[0] : null, become = /(?:=|becomes? (?:a )?|promotes? to (?:a )?|to a )\s*(q|r|b|n|queen|rook|bishop|knight)\b/.exec(t)?.[1]; const as = become ? become === "knight" ? "n" : become[0] : null;
    const lead = t.replace(/^(?:my|the|a|meinen?|den|die|der|mi|el|la|mon|ma|le|il|lo|mio|mia|o|meu|minha) /, ""), hers = /^(?:take|capture|grab)s? /.test(t); // "take the knight on f6" names hers, "knight takes f6" his.
    if (hers) { fits = all.filter(m => m.to === to && m.captured && (!name || m.captured === name)); if (!fits.length) return { problem: `Nothing of yours can take on ${to} now.` }; const [one] = fits; return fits.every(m => m.from === one.from) ? { move: fits.find(m => !m.promotion || m.promotion === "q") } : { problem: `More than one piece can do that. Say where from, such as "${one.from} to ${one.to}".` }; }
    if (!(name && CALLED.find(([id]) => id === name)[1].exec(lead)?.index === 0) && !/^(?:[a-h][1-8][\s-]*(?:to|x|takes)?\s*(?:[a-h][1-8])?(?:\s*=?\s*[qrbn])?)$/.test(t)) return null;
    const piece = as && name === as ? "p" : name; fits = all.filter(m => m.to === to && (!from || m.from === from) && (!piece || m.piece === piece) && (!as || m.promotion === as)); if (!piece && !from) { const pawns = fits.filter(m => m.piece === "p"); if (pawns.length) fits = pawns; else fits = []; } if (!fits.length) return { problem: `${piece ? `No ${PIECES[piece]} of yours` : "Nothing of yours"} can go to ${to} now.` }; if (fits.length > 1 && fits.every(m => m.promotion && m.from === fits[0].from)) return { move: fits.find(m => m.promotion === "q") }; }
  return fits.length === 1 ? { move: fits[0] } : { problem: `More than one piece can do that. Say where from, such as "${fits[0].from} to ${fits[0].to}".` };
}

/** { side, strength, fresh } for "let's play chess", else null. */
export function parseChessRequest(content) {
  const raw = String(content ?? "").trim(); if (!raw || raw.length > 120) return null; const text = raw.toLowerCase().replace(/[’]/g, "'").replace(/[?!.\s]+$/, "").replace(/^(?:hey |ok |okay )?(?:athena,? )?/, "").replace(/^(?:(?:can|could|would|will) you |(?:do you )?(?:want|wanna) (?:to )?|please )*/, "").replace(/ please$/, "");
  if (/^(?:(?:play|set up|start) )?(?:a (?:game of )?)?(?:two[- ]players?|2[- ]players?) chess(?: game)?$|^(?:let'?s |can we |we want to )?(?:play|have) (?:a game of )?chess (?:for two|(?:with|against) (?:a|my|another) (?:friend|guest|person|son|daughter|kid|child|brother|sister|wife|husband|partner|mom|mum|mother|dad|father|grandson|granddaughter|grandpa|grandma)|(?:with )?two (?:players|people))$/.test(text.replace(/^let'?s /, ""))) return { side: "both", strength: null, fresh: false };
  const match = /^(?:\/chess|chess|(?:let'?s |let us |can we |could we |shall we |i want to |i'd like to )?(?:play|start|have|begin) (?:me at |me in |me a )?(?:some |a |another |a new |a quick )?(?:game of |round of |match of )?(?:3d )?chess(?: game| match)?|(?:a |another )?(?:new )?(?:game of chess|chess game)|(?:open|show(?: me)?|bring up|pull up|set up) (?:the |a |our |your )?chess ?(?:board|game|set)?)((?: (?:with|against) (?:me|you|athena)| (?:as|with|i'?ll be|i'm|i am) (?:the )?(?:white|black)(?: pieces)?| (?:on|at) (?:gentle|easy|steady|strong|hard|full strength)| in 3d|,)*)$/.exec(text); if (!match) return null; const rest = match[1] ?? "";
  return { side: /black/.test(rest) ? "b" : /white/.test(rest) ? "w" : null, strength: /gentle/.test(rest) ? "gentle" : /easy/.test(rest) ? "easy" : /steady/.test(rest) ? "steady" : /hard|strong/.test(rest) ? "strong" : /full/.test(rest) ? "full" : null, fresh: /\bnew\b|\banother\b|\bstart\b|\bbegin\b/.test(text) };
}
const HARDER = /^(?:(?:can you |please )*(?:make (?:it|this|her|the game|yourself)|play|be|go|get)(?: (?:a (?:bit|little)|much|even))?|(?:a (?:bit|little)|much))? ?(easier|weaker|gentler|softer|less (?:hard|strong|difficult)|harder|stronger|tougher|better|more (?:difficult|challenging))(?: (?:on|for) me)?(?: please)?$/;
/** "Make it easier": the next strength from this one, null at the end of the row, undefined for other words. */
export function otherStrength(words, id) {
  const hit = HARDER.exec(plainWords(words)); if (!hit && !/^(?:(?:this|it|that|you)(?:'s| is|'re| are) )?(?:way |much )?too (?:hard|strong|difficult|good|easy|weak)(?: for me)?$/.test(plainWords(words))) return undefined;
  const down = hit ? /^(?:easier|weaker|gentler|softer|less)/.test(hit[1]) : !/too (?:easy|weak)/.test(plainWords(words));
  return STRENGTHS[STRENGTHS.findIndex(s => s.id === strength(id).id) + (down ? -1 : 1)] ?? null;
}
const plainWords = words => String(words ?? "").trim().toLowerCase().replace(/[’]/g, "'").replace(/[?!.\s]+$/, "").replace(/^(?:hey |ok |okay )?(?:athena,? )?/, "");
const TAKE_BACK = /^(?:undo(?: (?:that|it|my (?:last )?move|the last move))?|take (?:it|that|my (?:last )?move|the last move) back|take back (?:that|my (?:last )?move|the last move))$/;
/** Words for the game that lies there, said in the conversation: { said } to
 *  hand to the board. Only right after an answer about chess. */
export function chessTalk(content, game, id) {
  const said = String(content ?? "").trim(); if (!said || said.length > 60) return null;
  return TAKE_BACK.test(plainWords(said)) || otherStrength(said, id) !== undefined || readMove(game, said) ? { said } : null;
}
/** A saved game, checked move by move; null if any of it is off. `past` is the
 *  game before it, for a look back. */
export function readSaved(text) {
  const sides = ["w", "b", "both"], played = kept => { if (!Array.isArray(kept?.moves) || kept.moves.length > 1000 || !sides.includes(kept.you)) throw new Error("not a game"); return { game: newGame(kept.moves), you: kept.you }; };
  try { const kept = JSON.parse(text), { game, you } = played(kept); let past = null; try { if (kept.past) past = played(kept.past); } catch { /* The game itself is fine. */ } return { game, you, strength: strength(kept.strength).id, past }; } catch { return null; }
}
