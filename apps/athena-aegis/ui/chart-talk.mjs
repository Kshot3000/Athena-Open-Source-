/**
 * CHART-TALK-1: the next sentence about the owner's own numbers as a chart.
 * "Add phone 60", "change food to 550", "make it a line", "which is the
 * highest". Fixed rules, the same as for a sheet. No DOM, no model.
 */
import { numberFacts, readNumbers } from "./graph-numbers.mjs";
import { OTHER_TOOLS, sheetNext } from "./studio-talk.mjs";

const tidy = text => String(text ?? "").replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim().replace(/^(?:(?:ok|okay|so|now|please|and|also|then|athena)[,.! ]+)*(?:(?:can|could|would) you (?:please )?)?/i, "").replace(/(?:[,\s]+(?:please|thanks|instead|athena|for me))*[.?!\s]*$/i, "").trim();
const AS = "(?:(?:make|turn|change|switch|show|draw)(?: me)? (?:it|that|this|them|the chart|the graph)(?: as| in(?:to)?| to)? |(?:as|use|try|with) |i(?:'d| would)? (?:want|like|prefer) )?(?:a |an |the )?";
/** The numbers as the pie that stands in the chat. Names lose the signs a drawing would trip over. */
export function pieOf(typed) {
  const data = readNumbers(typed); if (data?.kind !== "list" || !data.named || data.values.some(value => value < 0) || !data.values.some(Boolean)) return "";
  return `\`\`\`mermaid\npie showData\n${data.names.map((name, at) => `  "${name.replace(/["`;#\n]/g, " ").trim()}" : ${data.values[at]}`).join("\n")}\n\`\`\``;
}
/** "Make a pie chart of rent 1200, food 500 and gas 150", with every number given, as those lines. Nothing is left for her model to copy wrong. */
export function parsePieRequest(content) {
  const body = /^\W*(?:(?:hey|ok|okay|please|athena)[, ]+)*(?:(?:can|could|would) you )?(?:please )?(?:(?:make|draw|show|give|create)(?: me)? )?(?:an? |the )?(?:simple |nice |little )?(?:pie|donut|doughnut) (?:chart|graph|diagram)?(?: (?:of|for|from|with|showing))?(?: (?:these|this|the following|my)(?: (?:numbers|values|figures|data))?)?\s*[:,-]?\s*([\s\S]+)$/i.exec(String(content ?? "").trim())?.[1]; if (!body || body.length > 2000) return null;
  const data = readNumbers(body); return data?.kind === "list" && data.named && data.names.every(name => name.split(/\s+/).length < 5 && /\p{L}/u.test(name)) && !data.names.some(name => /\b(?:recipe|serves|minutes|degrees|crust)\b/i.test(name)) ? { pie: data.names.map((name, at) => `${name}: ${data.values[at]}`).join("\n") } : null;
}
/**
 * @param typed the numbers as they stand on the page, one in each line  @param look "bars", "line" or "pie"
 * @returns {{ say: string, typed?: string, look?: "bars"|"line"|"pie" } | null}
 */
export function chartTalk(content, { typed, look }) {
  const text = tidy(content), low = text.toLowerCase(), data = readNumbers(typed); if (!data || !text || text.length > 160 || OTHER_TOOLS.test(text) || /^(?:make|draw|show|create|give)\b.*\b(?:chart|graph|plot)s?(?: (?:of|from|with|for)|:) \S+ \S/i.test(text) || /% (?:to|of|off)\b/i.test(text)) return null;
  const as = new RegExp(`^${AS}(bars?|columns?|lines?|curve|pie|donut|doughnut|circle)(?: ?(?:chart|graph|plot|diagram))?$`).exec(low)?.[1];
  if (as && /^(?:bar|column)/.test(as)) return { say: look === "bars" ? "These are bars already." : "Here they are as bars.", look: "bars" }; if (as && /^(?:line|curve)/.test(as)) return { say: look === "line" ? "It is a line already." : "Here they are as a line.", look: "line" };
  const sum = data.kind === "list" ? data.values.reduce((a, b) => a + b, 0) : 0, parts = () => data.names.map((name, at) => `${name} ${Math.round(data.values[at] / sum * 100)} %`).join(", "), whole = data.kind === "list" && data.named && data.sign !== "%" && data.values.every(value => value >= 0) && sum > 0 && data.names.length <= 12;
  if (as) return look === "pie" ? { say: "It is a pie already." } : whole ? { say: "Here they are as a pie.", look: "pie" } : { say: "A pie needs a name and a number above zero for each slice, so I left it as it is." };
  if (whole && /^(?:what(?:'s| is| are)|show|give|tell)(?: me)? (?:the |each )?(?:shares?|percent(?:age)?s?|percentage of each)(?: of each(?: one)?)?$|^(?:in|as) percent(?:ages?)?$/.test(low)) return { say: `Of the whole: ${parts()}.` };
  const facts = data.kind === "list" && data.values.length > 1 ? numberFacts(data) : []; if (/^(?:what(?:'s| is) the |the )?(?:average|mean)(?: one)?$/.test(low)) { const mean = facts.find(({ mark }) => mark === "mean"); if (mean) return { say: mean.text }; }
  const asked = /^(?:(?:which|what)(?: one)?(?:'s| is| was)?|the) (?:the )?(highest|biggest|largest|most|lowest|smallest|least)(?: (?:one|value|number|month|day))?$/.exec(low); if (asked) { const one = facts.find(({ mark }) => mark === (/^(?:low|small|least)/.test(asked[1]) ? "low" : "top")); return one ? { say: one.text } : null; }
  if (data.kind !== "list") return null;
  if (!data.named) { const more = /^(?:add|put in|include|plus) ([-−]?[\d.,]+(?:(?:,? and |, )[-−]?[\d.,]+)*)$/i.exec(text); return more ? { say: "It is in the chart now.", typed: `${typed.trim()}\n${more[1].split(/,? and |, /).join("\n")}` } : null; }
  const rows = [["Item", "Amount"], ...data.names.map((name, at) => [name, String(data.values[at])])], got = sheetNext(text, { title: "", sheet: { rows, formulas: [] } }); if (!got || got.change || got.title || got.chart !== undefined) return null;
  if (!got.sheet) return /[“”]| cell| row/.test(got.answer) ? /^There is no row for/.test(got.answer) ? { say: got.answer.replace("There is no row for", "There is nothing in it called") } : null : { say: got.answer };
  const next = got.sheet.rows.slice(1); if (got.sheet.rows[0].length !== 2 || next.some(([name, value]) => !name || value === "" || !Number.isFinite(Number(value))) || next.length < 2) return null;
  const sign = data.sign && data.sign !== "%" ? data.sign : "", after = next.length !== rows.length - 1 ? got.answer.replace(/ \d+ rows? ha(?:s|ve) no figure yet\./, "") : got.answer;
  // Names written small stay small beside each other.
  const small = data.names.every(name => name === name.toLowerCase()), fresh = next.map(([name]) => name).filter(name => small && !data.names.includes(name)), low1 = words => fresh.reduce((all, name) => all.replace(name, name.toLowerCase()), words);
  return { say: after.replace(/^Sorted by Amount\.$/, "Sorted by size."), typed: next.map(([name, value]) => `${low1(name)}: ${sign}${value}${data.sign === "%" ? "%" : ""}`).join("\n") };
}
