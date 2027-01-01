import { kept } from "./kept-pattern.mjs";
/**
 * NOW-WORDS-1: questions about prices, the way people ask them.
 *
 * "Is Tesla up today" and "what did Apple close at" want an answer first and
 * the figure after it. Pure module; `priced` in now-ask.mjs decides what a name
 * stands for, so a shop, a person or a web service is never taken for a share.
 */
const plain = text => String(text ?? "").replace(/[’‘`]/g, "'").replace(/\s+/g, " ").trim().replace(/[\s?.!]+$/, "")
  .replace(/^(?:(?:hey|hi|ok|okay|so|and)[ ,]+)*(?:athena[ ,]+)?(?:please )?(?:(?:can|could|would|will) you (?:please )?)?(?:(?:tell|show|give) me |check |do you know )?(?:if |whether )?/i, "")
  .replace(/^(what|how|where)(?:'s|s)(?= )/i, "$1 is").replace(/(?:[ ,]+(?:please|athena|for me))+$/i, "");
const WHEN = "(?: (?:right now|now|today|currently|at the moment|this morning|this afternoon|yesterday|so far))*";
const make = source => kept(`^(?:${source})${WHEN}$`, "i");
const NAME = "(?:the |my )?(.{1,40}?)(?:'s)?", STOCK = "(?: (stocks?|shares?|stock price|share price|price))?";
const UP = "(?:up|higher|in the green|rising|climbing|going up|gone up|rise|risen|go up|climb|rally|rallying)", DOWN = "(?:down|lower|in the red|falling|dropping|crashing|going down|gone down|fall|fallen|drop|dropped|go down|crash|crashed)";
const MOVES = [make(`(?:is|are|did|has|have) ${NAME}${STOCK}(?: (?:close|finish|closed|end))? (?:(${UP})|(${DOWN}))(?: or (${UP}|${DOWN}|not))?`)];
const MARKET = /^(?:stocks?|(?:stock )?markets?|(?:the )?(?:us |stock )*markets?)$/i;
const HOURS = make("(?:is|are) (?:the )?(?:us |american )?(?:stock |stocks? )?(?:market|markets|stock exchange|wall street|nyse|nasdaq) (?:still |already )?(open|closed)(?: yet| or (?:open|closed))?|(?:when|what time|how late) (?:does|do|is|will) (?:the )?(?:us |american )?(?:stock )?(?:market|markets|stock exchange|wall street|nyse|nasdaq) (?:open|close|opening|closing|closed)(?: at)?|(?:what are )?(?:the )?stock market hours");
const COUNT = "(\\d{1,7}(?:,\\d{3})*(?:\\.\\d{1,8})?|\\.\\d{1,8}|half an?|an?|one|two|three|four|five|ten|twenty|fifty|a hundred)";
const NUMBER = { "half a": .5, "half an": .5, a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, ten: 10, twenty: 20, fifty: 50, "a hundred": 100 }, count = text => NUMBER[text.toLowerCase()] ?? Number(text.replace(/,/g, ""));
const PRICES = [
  // [form, how sure the words make it, where the count stands, where the name stands]
  [make(`(?:how much|what) (?:is|are|would|does|do) (?:${COUNT} )?shares? (?:of|in) ${NAME}(?: stock)?(?: worth| cost| going for| trading at| be worth)?`), "stock", 1, 2],
  [make(`(?:the )?(?:current |latest )?(?:price|value|cost|worth) (?:of|for) (?:(?:a|one) share of |an? )?${NAME} (?:stocks?|shares?)`), "stock", 0, 1],
  [make(`(?:how much|what|how) (?:is|are|does|do) (?:one |an? )?${NAME} (?:stocks?|shares?)(?: (?:worth|cost|going for|trading at|at|selling for))?`), "stock", 0, 1],
  [make(`(?:what|how|where) did ${NAME} (?:stocks?|shares?) (?:do|close|close at|finish|finish at|end|end at|go)`), "stock", 0, 1],
  [make(`(?:what|how|where) did ${NAME} (?:close|close at|finish at|end at|open at)`), "company", 0, 1],
  [make(`what is ${NAME} (?:trading at|trading for|selling at)`), "company", 0, 1],
  [make(`(?:how much|what) (?:is|are) ${COUNT} ${NAME}(?: worth| going for)?`), "price", 1, 2],
  [make(`what is ${NAME} worth`), "price", 0, 1],
  [make(`(?:how much is |what is |the )?(?:the )?(?:price of |price for )?(?:an? )?(?:ounce of (gold|silver)|(gold|silver)(?: price)?(?: per| an) ounce)|(?:the )?price of (gold|silver)(?: per| an) ounce`), "metal", 0, [1, 2, 3]],
  // "What is bitcoin" asks for an explanation, so "what" needs "at" or a time.
  [make(`(?:how is ${NAME}(?: at| doing| trading| looking)?|(?:what|where) is (?:the |my )?(.{1,40}?) (?:at|doing|trading|looking|today|right now|now)|where is the (dow|dow jones|nasdaq|s ?& ?p(?: ?500)?))`), "price", 0, [1, 2, 3]],
  [make(`(?:the )?(?:price of |value of )?(dow jones|dow|nasdaq|s ?& ?p(?: ?500)?|silver price|price of silver|silver)`), "price", 0, 1],
];

/** One price, whether it went up, the hours of the market, or null. `priced` turns a name into a lookup. */
export function parsePriceAsk(text, priced) {
  const ask = plain(text); if (!ask || ask.length > 100) return null;
  if (HOURS.test(ask)) return { kind: "quote", symbol: "^GSPC", hours: true };
  for (const form of MOVES) {
    const hit = form.exec(ask); if (!hit) continue;
    const [, name, stock, up, down, or] = hit, moved = or ? "which" : up ? "up" : "down";
    if (MARKET.test(name) && !stock || MARKET.test(`${name} ${stock}`)) return { kind: "topic", topic: "markets", moved };
    // "Is Reddit down" asks whether it works. Only a share is asked with the word.
    const found = priced(name, stock ? "stock" : "price") ?? (/^(?:tesla|nvidia|amd|intel|palantir|broadcom|micron|boeing|gamestop|rivian|nike)$/i.test(name) ? priced(name, "company") : null);
    return found && (found.kind !== "company" || !/\s/.test(name) || /^(?:[A-Z]|the )/.test(name)) ? { ...found, moved } : null;
  }
  if (make("(?:what|how) did (?:the )?(?:stock )?(?:market|markets|stocks) (?:do|close|finish|end|close at|end up)").test(ask)) return { kind: "topic", topic: "markets", moved: "which" };
  for (const [form, how, many, at] of PRICES) {
    const hit = form.exec(ask); if (!hit) continue;
    const name = Array.isArray(at) ? at.map(i => hit[i]).find(Boolean) : hit[at], amount = many && hit[many] ? count(hit[many]) : 1;
    if (!name || /^(?:my|your|his|her|the|a|an|this|that|it)$/i.test(name) || MARKET.test(name)) continue;
    const found = priced(name.replace(/ price$|^price of /i, ""), how === "metal" ? "price" : how);
    // Nobody counts points of the Dow.
    if (found && amount !== 1 && /[=^]/.test(found.symbol ?? "")) return null;
    if (found) return { ...found, ...(amount > 0 && amount !== 1 ? { amount } : {}) };
  }
  return null;
}
