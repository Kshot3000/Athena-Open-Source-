/**
 * GAMES-REAL-1: how the games go, from fixed text. A small model mixes up
 * castling and check, and somebody in the middle of a game believes it.
 * Each answer is a rule of the game or a plain word about what the app has.
 */
import { kept } from "./kept-pattern.mjs";

const PIECE = { king: "king", kings: "king", queen: "queen", queens: "queen", rook: "rook", rooks: "rook", castle: "rook", castles: "rook", tower: "rook", bishop: "bishop", bishops: "bishop", knight: "knight", knights: "knight", horse: "knight", horses: "knight", pawn: "pawn", pawns: "pawn" };
const MOVES = {
  king: "The king moves one square in any direction. It may never step onto a square where it could be taken.",
  queen: "The queen moves as far as she likes in a straight line: forward, back, sideways or diagonally. She can't jump over other pieces.",
  rook: "The rook moves as far as it likes, forward, back or sideways. It can't move diagonally, and it can't jump over other pieces, except when you castle.",
  bishop: "The bishop moves as far as it likes, but only diagonally, so it stays on one color the whole game. It can't jump over other pieces.",
  knight: "The knight moves in an L: two squares in one direction, then one to the side. It is the only piece that jumps over others.",
  pawn: "A pawn moves one square straight ahead. From its first square it may go two. It takes diagonally, one square ahead, and it never goes back.",
};
const WORTH = { queen: "nine points", rook: "five points", bishop: "three points", knight: "three points", pawn: "one point", king: "the whole game, so it has no points" };
const CASTLING = "Castling is the one move with two pieces. The king goes two squares toward a rook, and the rook lands on the other side of him.\n\nYou can castle when:\n\n- neither of the two has moved yet\n- nothing stands between them\n- the king is not in check, and crosses no square where he would be";
const PASSING = "En passant is a special move for a pawn. When a pawn goes two squares from its start and lands right beside yours, you may take it as if it had gone only one. You have to do it at once, on your very next move.";
const PROMOTION = "A pawn that reaches the far side becomes a queen, a rook, a bishop or a knight, whichever you like. Nearly everybody takes the queen, even if theirs is still on the board.";
const STALEMATE = "Stalemate is a draw. The player whose turn it is has no legal move, but the king is not in check. So with a big lead, always leave the other king a square to go to.";
const MATE = "**Check** means the king is under attack and has to get out of it right away: move him, block the line, or take the attacker. **Checkmate** means there is no way out, and the game is over.";
const WIN = "You win with checkmate: the other king is under attack and can't get away. Taking pieces helps, but it does not win by itself.";
const SETUP = "Turn the board so that each of you has a light square in the right-hand corner.\n\n- Back row, from the outside in: rook, knight, bishop on both sides\n- The queen goes on her own color, the white one on a light square\n- The king stands beside her\n- The pawns fill the row in front\n\nWhite moves first.";
const FIRST = "Move the pawn in front of your king or your queen two squares: **e4** or **d4**. That takes the middle and lets your pieces out.";
const TIPS = "Four things carry a beginner a long way:\n\n- Put a pawn in the middle first\n- Bring out knights and bishops before the queen\n- Castle early, so your king is safe\n- Before every move, look at what the other side could take";
const DRAWS = "A game of chess is a draw when:\n\n- the player to move has no legal move and is not in check, which is stalemate\n- the same position comes up three times\n- fifty moves go by with no piece taken and no pawn moved\n- neither side has enough pieces left for checkmate\n- you both agree to it";
const WORDS = { fork: "A fork is one piece attacking two at once. You can only save one of them. Knights are the best at it.", pin: "A pin is an attack on a piece that can't move away, because something more valuable stands right behind it.", skewer: "A skewer is an attack on a valuable piece with another one behind it. When the first moves away, the second is taken.", gambit: "A gambit gives up a pawn or a piece early in the game to get your other pieces out faster." };

const WHAT = "(?:what(?:'s| is| are| does)|explain|tell me about|what does it mean(?: when)?|how (?:does|do|can|would) (?:you|i|we|it|one)?)", CHESS = "(?: (?:in|at|for|of)(?: a game of)? chess| mean| work| again| rule| rules| do)*", ONE = "(king|queen|rook|castle|tower|bishop|knight|horse|pawn)";
/** Rules of chess. `near` when chess is what is being talked about; words that mean other things too count only then. */
export function chessFacts(text, near) {
  // "Where can my knight go" over a game is about that very knight.
  let m; const named = near || /\bchess\b/.test(text); if (near === "game" && /^(?:show me )?(?:where|what) (?:can|could|may|does) (?:my|this|that) /.test(text)) return null;
  if (m = kept(`^(?:how|where|which way) (?:does|do|can|would|is|are|should) (?:the |a |my |your )?${ONE}s?(?: (?:piece|pieces))?(?: (?:allowed to|able to|supposed to))? (?:move|go|work|take|capture)(?: pieces)?(?: (?:in|at) chess| again)*$`).exec(text) ?? kept(`^(?:how|where) (?:can|do|does) (?:i|you) (?:move|use|play) (?:the |a |my )?${ONE}s?(?: (?:in|at) chess)?$`).exec(text) ?? kept(`^what (?:can|does|do) (?:the |a )?${ONE}s? do(?: (?:in|at) chess)?$`).exec(text)) {
    return named || !/^(?:king|queen|castle|tower|horse)$/.test(m[1]) ? MOVES[PIECE[m[1]]] : null;
  }
  if (kept("^(?:can|do|may) (?:a |the |my )?pawns? (?:move|go|take|capture) (?:back|backwards?|sideways)(?: in chess)?$").test(text)) return "No. A pawn only ever goes forward, which is why it pays to think before you push one.";
  if (m = kept(`^(?:can|may|does|do) (?:a |the |my |your )?${ONE}s? (?:jump|hop)(?: over)?(?: (?:other )?(?:pieces?|pawns?|people))?(?: in chess)?$`).exec(text)) return !named && m[1] === "horse" ? null : PIECE[m[1]] === "knight" ? "Yes. The knight is the only piece that jumps over others." : "No. Only the knight jumps over other pieces.";
  if (named && kept("^(?:can|may) (?:a |the |my |your )?king (?:take|capture|eat)(?: (?:a |another |other |the |my |your )?(?:pieces?|queen|pawn|rook|knight|bishop))?(?: in chess)?$").test(text)) return "Yes, when nothing protects the piece. The king may never step onto a square where he could be taken. And kings never take each other.";
  if (kept(`^(?:${WHAT} )?(?:a |the )?castling${CHESS}$`).test(text) || kept("^(?:how|when) (?:do|can|does|should) (?:you|i|we|one) castle(?: (?:in|at) chess)?$").test(text)) return CASTLING;
  if (/\b(?:en|on|in|un) (?:passant|passent|pasant|passan)\b/.test(text) && text.length < 60) return PASSING;
  if (kept("\\bpawns? (?:reach(?:es)?|gets?|got|makes? it|arrives?|goes|is)(?: all the way)? (?:to |at )?(?:the )?(?:other|far|opposite|last|end|eighth)(?: (?:side|end|row|rank|of the board))*").test(text) || named && kept("^(?:what(?:'s| is)|how does) (?:pawn )?promotion(?: work)?|^can i (?:get|have) (?:a second|two|another) queens?").test(text)) return PROMOTION;
  if (/\bstale ?mate\b/.test(text) && kept(`^(?:${WHAT} |is )?(?:a |it )?(?:a )?stale ?mate(?: (?:a )?(?:draw|tie|win|loss))?${CHESS}$`).test(text)) return STALEMATE;
  if (/\bcheck(?:mate)?\b/.test(text) && /\bcheck ?mate\b/.test(text) && kept(`^(?:${WHAT} |what's the difference (?:between|of) |difference between )?(?:a )?check(?: ?mate)?(?: (?:and|vs|or) check ?mate)?${CHESS}$`).test(text) || near && /^what(?:'s| is| does) (?:a )?check(?: mean)?$/.test(text)) return MATE;
  if (!named) return null;
  if (kept("^(?:how (?:do|can|does) (?:i|you|we|one|somebody) win(?: (?:at|in|a game of)? ?(?:chess|this|the game))?|(?:how|when) (?:does|do|is) (?:a|the|it|a chess|this)?(?: game)?(?: of chess)? ?(?:end|over|finish|won)|(?:what(?:'s| is) )?the (?:goal|point|aim|object)(?: of (?:chess|the game|this))?|what am i (?:trying|supposed) to do)$").test(text)) return WIN;
  if (kept("^(?:(?:how (?:do|does|can) (?:i|you|we|one|a) )(?:set ?up|(?:chess )?board (?:get )?set up)(?: (?:the|a) (?:chess )?(?:board|pieces|game))?(?: (?:for|of|in) chess)?|(?:how|where) (?:do|does|should) (?:the|all the|my)? ?(?:pieces|queen|king) (?:go|stand|start|set up|get set up|belong)(?: (?:at the (?:start|beginning)|on the board))?|how (?:is|do you set up) (?:a |the )?chess ?board(?: set up)?)$").test(text)) return SETUP;
  if (kept("(?:good|best|strongest|safe) (?:first|opening|starting) move|^how (?:do|should) i (?:start|open|begin)(?: (?:a game|the game|the game of chess|chess|a chess game))?$|^what should (?:i|my first move) (?:open with|start with|be)$|^what(?:'s| is) a good opening(?: for beginners)?(?: in chess)?$").test(text)) return FIRST;
  if (kept("^(?:any |give me (?:some |a )?|what are (?:some )?(?:good )?)?(?:chess )?(?:tips?|advice|strateg(?:y|ies))(?: (?:for|on|about) (?:chess|beginners?|a beginner|me|winning|getting better))*$|^how (?:do|can) i (?:get better|improve|play better)(?: (?:at|in) (?:chess|this))?$").test(text)) return TIPS;
  if (kept("^(?:how (?:do|does|can) (?:a game|you|we|chess|it) (?:end in a draw|draw|tie|be a draw)|when is (?:it|a game)(?: of chess)? a draw|what(?:'s| is) a draw)(?: in chess)?$").test(text)) return DRAWS;
  if (m = kept(`^(?:how (?:much|many points) (?:is|are|does) (?:the |a |my )?${ONE}s?(?: (?:worth|have|count))?|what(?:'s| is| are) (?:the |a |my )?${ONE}s? worth)(?: in chess)?$`).exec(text)) { const piece = PIECE[m[1] ?? m[2]]; return `A ${piece} is worth ${WORTH[piece]}.`; }
  if (kept("^(?:what are (?:the |all the )?|how much are (?:the |all the )?|which )?(?:chess )?(?:pieces|piece) (?:worth|values?|points)(?: in chess)?$|^(?:which|what)(?: (?:chess )?pieces?)? (?:is|are)(?: the)?(?: worth)?(?: the)? (?:best|most valuable|strongest|worth(?: the)? most|most)(?: (?:piece|points))?$").test(text)) return "A pawn counts one point, a knight three, a bishop three, a rook five and the queen nine. The king has no number: lose him and the game is over.";
  if (kept("^(?:who (?:goes|moves|starts|plays|begins)(?: first)?|does white (?:always )?(?:go|move|start)(?: first)?|which color (?:goes|starts|moves)(?: first)?)(?: in chess)?$").test(text) && (!near || !/^who (?:goes|moves|plays)$/.test(text))) return "White always moves first.";
  if (/^how many (?:pieces|squares|pawns)\b/.test(text) && /\b(?:chess|board|start|side|there|have|each)\b/.test(text)) return "Each side has 16 pieces: a king, a queen, two rooks, two bishops, two knights and eight pawns. The board has 64 squares.";
  if (m = kept("^(?:what(?:'s| is| does)|explain) (?:a |an |the )?(fork|pin|skewer|gambit)(?: mean)?(?: in chess)?$").exec(text)) return WORDS[m[1]];
  return null;
}

const RULES = {
  sudoku: "Fill every empty square with a number from 1 to 9. Each row, each column and each box of nine may hold every number only once.\n\nStart where much is filled in already. Say “hint” and I show you where to look, and why.",
  solitaire: "Bring all the cards home, suit by suit, from the ace up to the king.\n\n- In the columns, cards go down in turn, red on black and black on red\n- Press the pack for a new card\n- Only a king may start an empty column\n\nPress a card and it goes where it fits. Say “hint” when you are stuck.",
  crossword: "Press a clue or a square and type the word. Words that cross share a letter, so each one you find helps with the next. Say “3 down” and I read you that clue, or “give me a letter” when you are stuck.",
  guess: "I have a word in mind, and you have six tries. Say or type any word of that length. A gold letter is in the right place, a blue one is in the word but somewhere else, and a dark one is not in it.",
  jigsaw: "Drag a piece to where it belongs, and it clicks when it fits. Start with the edges: say “only the edges”. Say “hint” and I mark a piece and its place.",
  chess: "You and I take turns. Each piece moves in its own way, and you win when my king is under attack and can't get away.\n\n- Press a piece and I light up where it may go\n- Or say the move: “knight to f3”\n- Say “hint” when you are stuck\n\nAsk me “how does the knight move” for any piece, or say “teach me chess” for a lesson.",
  wheel: "Say what goes on it, such as “add pizza, tacos and sushi”, then “spin”.",
};
const HOW = "(?:how (?:do|does|can|would) (?:i|you|we|one|this|it)(?: (?:play|work|go|do))?(?: (?:this|it|the game|that))?|how (?:this|it) works|what are the rules|the rules|rules|explain (?:the rules|it|the game|this)(?: to me)?|what do i (?:have to |need to )?do(?: here)?|what am i supposed to do|(?:what(?:'s| is| are) )?(?:the )?rules?(?: again)|how does it work again|i(?:'ve| have)? (?:never played|don't (?:know|understand) how(?: to play| this works)?|don't understand (?:it|this|the rules))(?: (?:this|it|before))*)", NAMED = { sudoku: "sudoku", solitaire: "solitaire", klondike: "solitaire", crossword: "crossword", crosswords: "crossword", "a crossword": "crossword", jigsaw: "jigsaw" };
const ON = "(?:put|place|lay|move|go|play)", CARDWAYS = [
  ["(?:what(?:'s| is| are)|what do i do with|what can (?:i|go)(?: put)? (?:in|on|into)) (?:an? |the )?(?:empty|free|open) (?:columns?|spaces?|spots?|piles?)(?: for)?|who can go (?:in|into|on) (?:an?|the) empty (?:column|space|spot)|(?:can|may) (?:i|only kings?|any card) (?:put |move |go )?(?:any(?:thing| card)?|a king|only a king)? ?(?:go )?(?:in|into|on|to) (?:an?|the) (?:empty|free|open) (?:column|space|spot|pile)", "Only a king may go into an empty column, alone or with the cards that lie on him. So empty one when a king is waiting for it."],
  [`(?:can|may) (?:i|you) ${ON} (?:a )?(?:red|black|two reds?|same colors?|the same color)(?: (?:card|cards|one))? (?:on|onto|on top of) (?:a |another |the )?(?:red|black|same color|same|each other)(?: (?:card|cards|one))?`, "No. In the columns the colors take turns: a red card goes on a black one, and a black one on a red one. Only at home do all cards of one suit lie together."],
];
/** Small questions about the cards, in the middle of a game. */
export const cardFacts = text => { const m = kept("^(?:can|may) (?:i|you) (?:put|place|lay|move|play) (?:a )?(red|black)(?: (?:card|one))? on(?:to)? (?:a )?(red|black)(?: (?:card|one))?$").exec(text); return m && m[1] !== m[2] ? "Yes, when it is one lower. So a red 6 goes on a black 7." : CARDWAYS.find(([form]) => kept(`^(?:${form})$`).test(text))?.[1] ?? null; };
/** How the game goes that is open, or that is named. */
export function rulesOf(text, on) {
  if (RULES[on] && kept(`^${HOW}$`).test(text)) return { on, say: RULES[on] };
  const m = kept("^(?:how (?:do|does|can) (?:i|you|we|one) (?:play|do|solve|win(?: at)?)|what are the rules (?:of|for|to|in)|(?:the )?rules (?:of|for|to)|explain(?: the rules of)?|how does|teach me(?: how)? to play) (?:a |the )?(sudokus?|solitaire|klondike|crosswords?|jigsaws?)(?: (?:work|puzzles?|to me|go))?$").exec(text), name = m && (NAMED[m[1]] ?? NAMED[m[1].replace(/s$/, "")]);
  return name ? { on: name, say: RULES[name] } : null;
}

/** Games people ask for that are not here. Some are on the table at home, and for those the score can be kept. */
export const MISSING = "tic[- ]?tac[- ]?toe|noughts and crosses|checkers|draughts|connect (?:four|4)|battleships?|backgammon|poker|texas hold'?em|blackjack|monopoly|mah-?jong|tetris|snake|pac-?man|minesweeper|2048|pong|pinball|go fish|free ?cell|spider solitaire|spider|pyramid solitaire|crazy eights|old maid|word ?searche?s?|word find|bingo|candy crush|flappy bird|space invaders|asteroids|bubble shooter|brick breaker|concentration|memory (?:game|match)|reversi|othello|gomoku|risk|clue|simon says", SCORED = "uno|scrabble|yahtzee|gin rummy|rummy|cribbage|dominoe?s|canasta|farkle|rummikub", CARDS = "war|hearts|spades|bridge|euchre|solitaire for two";
export function missingGame(text, near) {
  const m = kept(`^(?:(?:do|can|could|would|will) (?:you|we|i) (?:have|know|play|do|want to play|know how to play|like)|(?:what|how) about|is there|are there|(?:let's|i want to|i wanna|wanna|i'd like to) (?:play|try|do)|(?:play|start|open|try|show me|give me|make(?: me)?|do)|i want|got)(?: (?:any|a|an|some|the|me|us))*(?: games? of)? (${MISSING}|${SCORED}${near ? `|${CARDS}` : ""})(?: (?:puzzles?|games?|too|instead|as well|with (?:me|you|us)|then|now))*$`).exec(text) ?? kept(`^(?:a |some )?(${MISSING})(?: (?:puzzles?|games?|too|instead|as well|please))*$`).exec(text); if (!m) return null;
  const name = m[1]; if (/^(?:clue|risk|spider|snake|concentration|bridge)$/.test(name) && !near && !/\b(?:play|game)\b/.test(text)) return null;
  if (/word ?(?:search|find)/.test(name)) return "I don't make word searches. I can make you a crossword from your own words, or about anything you like: say “a crossword about dogs”.";
  if (/free|spider|pyramid/.test(name)) return "I have one kind of solitaire, the classic one. You can draw one card at a time or three: say “draw three”.";
  if (kept(`^(?:${SCORED}|${CARDS})$`).test(name)) return "I don't have that game, but I can keep the score while you play it. Say who is playing: “keep score for Anna, Ben and me”.";
  return "I don't have that game. I can play chess, solitaire, sudoku, a crossword, a jigsaw puzzle or a word game with you. Just say which one.";
}

const KIDS = "These go well with children:\n\n- **A jigsaw** with 12 big pieces, from a photo of theirs if you like\n- **Chess for two**, with the two of you at one board\n- **A quiz** from me: say “quiz us about animals”\n- **Kids' corner** in Explore, made for them alone\n\nJust say which one.", TWO = "For two people:\n\n- **Chess for two** at one board: say “chess for two”\n- **A quiz** from me: say “quiz us about music”\n- Your own card or board game, and I **keep the score**\n- **The wheel**, when you can't agree who starts\n\nJust say which one.";
export const BORED = "Then let's play something:\n\n- **Chess** against me, as easy or as hard as you like\n- **The word game**: six tries to find my word\n- **Solitaire**, **sudoku** or a **crossword**\n- **A quiz** from me: say “quiz me about movies”\n\nJust say which one.";
const TABLE = "**Solitaire** I can play with you right here: say “play solitaire”. For Uno, rummy, hearts, spades, canasta or cribbage you need your own cards, and I **keep the score**: say “keep score for Anna, Ben and me”.";
const CAR = "In the car I can do this by voice alone:\n\n- **20 questions**: one of us thinks of something, the other asks\n- **A quiz** about anything you like\n- **Riddles**, one after another\n\nJust say which one. If you are driving, let somebody else press the buttons.", QUICK = "The quickest one is the word game: six tries, and you are done in a few minutes. Shall I open it?";
/** "What games do you have", "what can I play with my kids". */
export function gamesAsked(text, listed = false) {
  if (kept("^(?:(?:do you (?:have|know)|are there|got|have you got|what|which|know)(?: any| some| other)? |any |some )?(?:card games?|games with cards|playing cards)(?: (?:do you (?:have|know)|can we play|are there|for (?:two|me|us)|here))*$").test(text)) return { say: TABLE, listed: true };
  const for_ = /\b(?:kids?|child(?:ren)?|son|daughter|grandkids?|grandson|granddaughter|toddler|little ones?|nephew|niece)\b/.test(text) ? KIDS : /\b(?:car|road ?trip|drive|driving)\b/.test(text) ? CAR : /\b(?:two|2|couple|both of us|wife|husband|girlfriend|boyfriend|friends?|partner|together|brother|sister)\b/.test(text) ? TWO : "", WHO = "(?: (?:with|for|in|on|that|i can|we can|you can|play|my|our|the|a|us|me|two|2|people|players|kids?|children|child|son|daughter|grandkids|grandson|granddaughter|wife|husband|girlfriend|boyfriend|friends?|partner|brother|sister|car|road ?trip|long|drive|here|together|right now|tonight|today|both|of))*";
  if (kept(`^(?:(?:what|which)(?: (?:kind|kinds|type|types|sort) of)?(?: other| fun| good)? games? (?:do you|have you|can (?:we|i|you)|are|is|could (?:we|i)|should (?:we|i))(?: (?:have|got|know|play|there|do|offer|fun))*|(?:do you|have you) (?:have|got|know)(?: any| some)? games?|(?:are there|any|got any) games?|what (?:can|could|should|do) (?:we|i|you) play|(?:show me|list|give me)(?: (?:the|your|all|all the|all your|some))* games?|(?:a|some) (?:fun |good )?games?|(?:what's|what is) (?:a )?(?:fun|good)(?: games?)?|games)${WHO}$`).test(text) && (for_ || !/^(?:what's|what is) (?:a )?(?:fun|good)$/.test(text)) && !/^(?:a|some) (?:fun |good )?games?$/.test(text)) return for_ ? { say: for_, listed: true } : null;
  if (kept(`^(?:(?:can|could|shall|should) (?:we|you|i) |let's |lets |i want to |i wanna |wanna |do you want to |want to |i feel like )?(?:play(?:ing)?|try) (?:a |some |any )?(?:fun |quick |little |new )?(?:games?|something)${WHO}$`).test(text)) return for_ ? { say: for_, listed: true } : null;
  if (listed && /^(?:something|anything|one)? ?(?:quick|short|fast|easy|small|that doesn't take long)(?: one| game)?$|^(?:the )?(?:quickest|shortest|easiest)(?: one)?$/.test(text)) return { say: QUICK, offer: "guess the word" };
  return null;
}
