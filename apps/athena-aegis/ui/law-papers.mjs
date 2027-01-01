/**
 * LAW-1: contracts and letters. Pure module, and all of it works offline.
 *
 * The parts of a contract are found by their words and shown as they stand in
 * it. What each one means is written here, not guessed by a model. A letter is
 * a fixed text with the owner's own facts in it.
 */
const clause = (id, title, words, means, ask, level = 1) => Object.freeze({ id, title, words, means, ask, level });
/** level 2: worth a question before signing. */
export const CLAUSES = Object.freeze([
  clause("arbitration", "Disputes go to arbitration", /\b(?:binding arbitration|arbitrat(?:ion|or|ed)|(?:waiv|giv|surrender)\w* (?:\w+ ){0,5}(?:jury|class action)|trial by jury|class action waiver)\b/i, "You give up going to court, or joining a group case, and a private arbitrator decides instead.", "Can this part be taken out, or can I opt out? Some contracts give 30 days for that.", 2),
  clause("renews", "It renews by itself", /\b(?:automatic(?:ally)? renew\w*|auto-?renew\w*|renews? automatically|(?:shall|will) (?:be )?(?:automatically )?renew\w*|(?:renews?|continues?|extends?|is (?:renewed|extended)) (?:by itself|(?:\w+ ){0,2}for (?:another|a further|an additional|successive))|successive (?:terms|periods))\b/i, "It goes on, and costs go on, unless you cancel in time.", "What is the last day to cancel, and how do I do it?", 2),
  clause("ending", "Ending it early", /\b(?:early termination|terminat\w+ (?:fee|charge|penalt\w+)|cancell?ation (?:fee|charge)|terminate this (?:agreement|lease|contract)|(?:\d+|thirty|sixty|ninety)[- ](?:\(\d+\) )?days'? (?:prior )?(?:written )?notice)\b/i, "Who may end it, with how much notice, and what that costs.", "Can I leave for the same reasons and with the same notice as you can?", 2),
  clause("late", "Late fees and penalties", /\b(?:late (?:fee|charge|payment)|penalt(?:y|ies)|default interest|liquidated damages|interest (?:at|of) (?:a rate )?|per day (?:until|for each))\b/i, "What it costs to be late or to break a promise in the contract.", "Is there a grace period, and is there a limit?"),
  clause("deposit", "Deposit", /\b(?:security deposit|non-?refundable|not (?:be )?refund(?:able|ed)|deposit (?:of|shall|will|may|is))\b/i, "Money you pay ahead, and when you get it back. “Nonrefundable” means you do not.", "When do I get it back, and what may be taken out of it?"),
  clause("changes", "They can change the terms", /\b(?:(?:reserves? the right|may) (?:\w+ ){0,3}(?:modif(?:y|ied)|changed?|amend(?:ed)?|revised?|increased?|raised?|adjust(?:ed)?)|sole discretion|(?:prices?|fees?|rates?|rent|charges?|terms|rules|policies)\b[^.;]{0,80}\bat any time,? (?:and )?(?:without|with or without) (?:prior |any )?notice|subject to change)\b/i, "The other side can change a price or a rule without asking you.", "Will you tell me ahead, and may I leave free of charge if I do not agree?", 2),
  clause("blame", "You carry their losses", /\b(?:indemnif\w+|hold harmless|defend (?:and|,)|release\w* (?:and discharge\w* )?(?:\w+ ){0,4}from (?:any|all))\b/i, "You promise to pay if someone makes a claim against them, sometimes even when you did little wrong.", "Can it be limited to what I cause myself?", 2),
  clause("limits", "A limit on what they owe", /\b(?:limitation of liability|not be liable|in no event shall|as[- ]is|disclaims? (?:all|any)|maximum liability|no warrant(?:y|ies))\b/i, "If something goes wrong, they pay little or nothing.", "What do you pay if you cause the damage?", 2),
  clause("compete", "Limits on your next job", /\b(?:non-?compet\w*|not (?:to )?compete|non-?solicit\w*|shall not (?:\w+ ){0,4}(?:solicit|compete|engage in))\b/i, "It limits where you may work, or whom you may work with, after this ends. Some states do not enforce it.", "For how long, where, and for which work? Can it come out?", 2),
  clause("secret", "Keeping things secret", /\b(?:confidential(?:ity)?|non-?disclosure|proprietary information|trade secrets?)\b/i, "What you may not tell others, and for how long.", "What exactly is secret, and when does this end?"),
  clause("ideas", "Who owns what you make", /\b(?:work (?:made )?for hire|intellectual property|assigns? (?:to (?:the )?company|all right)|all (?:right, title|rights, title)|inventions)\b/i, "Things you make, sometimes also in your own time, belong to them.", "Can we list what I made before, and leave my own time out?", 2),
  clause("entry", "Coming into your home", /\b(?:right (?:to|of) ent(?:er|ry)|(?:enter|come into|go into|inspect) (?:the|your|tenant's|the tenant's) (?:\w+ )?(?:premises|property|unit|apartment|home|house|dwelling|residence|room)|access to the (?:premises|unit|apartment|home|house|dwelling))\b/i, "When the owner may come in.", "How much notice do I get, except in an emergency?"),
  clause("fees", "Paying their lawyer", /\b(?:attorney'?s'? fees|legal fees|costs of (?:collection|enforcement))\b/i, "If there is a dispute, you may have to pay their lawyer.", "Does it count both ways?", 2),
  clause("law", "Where a dispute is heard", /\b(?:govern(?:ed|ing) (?:by the )?law|laws of the state of|exclusive jurisdiction|venue)\b/i, "Which state's law counts, and where you would have to go to court.", "Can it be the state where I live?"),
  clause("whole", "Only the paper counts", /\b(?:entire agreement|supersedes? (?:all|any)|no oral|merger clause)\b/i, "Anything promised aloud and not written here does not count.", "Can you write what you promised me into it?"),
  clause("subject", "Who must fix and pay for what", /\b(?:(?:tenant|renter|lessee) (?:(?:shall|will|must|is|agrees to) (?:\w+ ){0,6}(?:maintain|repair|pay for)|(?:pays|covers|maintains|repairs|is liable) (?:for )?(?:\w+ ){0,3}(?:repairs?|maintenance|upkeep|damage))|all repairs|responsible for (?:all )?(?:repairs|maintenance|utilities)|utilities)\b/i, "Repairs and bills that are yours.", "Which repairs are mine, and up to what amount?"),
]);
const plain = text => String(text ?? "").replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/\r/g, "").replace(/([a-z,;])\n(?=[a-z])/g, "$1 ").replace(/-\n(?=[a-z])/g, "");
/** Sentences, or lines, as they stand. */
const pieces = text => plain(text).split(/\n+/).flatMap(part => part.replace(/\s+/g, " ").trim().match(/.{1,900}?(?:(?<!\b(?:No|Inc|Co|St|Mr|Ms|Mrs|Dr|vs?|Sec|Art|\d))[.;](?=\s|$)|$)/g) ?? []).map(part => part.trim()).filter(part => part.length > 2);
/** The words around a place in a sentence, whole words only, with … where something was left off. */
function around(text, from, to) {
  const start = from <= 60 ? 0 : text.indexOf(" ", from - 61) + 1, cut = to + 60 >= text.length ? -1 : text.lastIndexOf(" ", to + 60), end = cut < to ? text.length : cut;
  return `${start ? "… " : ""}${text.slice(start, end).trim()}${end < text.length ? " …" : ""}`;
}
/** A line of a contract in pieces, [words, whether these are the ones that matter], so that the page can mark them. */
export function marksOf(text, words) {
  const out = []; let at = 0;
  for (const hit of text.matchAll(new RegExp(words.source, "gi"))) { if (!hit[0]) continue; if (hit.index > at) out.push([text.slice(at, hit.index), false]); out.push([hit[0], true]); at = hit.index + hit[0].length; }
  if (at < text.length) out.push([text.slice(at), false]);
  return out;
}
export const isContract = text => String(text ?? "").trim().length >= 200;
/** What stands out in a contract: {found: [{clause, quotes}], money, dates, missing, blanks}. */
export function readContract(text) {
  const all = pieces(text), found = [];
  for (const one of CLAUSES) {
    // A heading alone ("12. ARBITRATION") says nothing yet.
    const quotes = all.filter(part => one.words.test(part)).sort((a, b) => (b.length > 40) - (a.length > 40)).slice(0, 3).map(part => part.length > 420 ? `${part.slice(0, part.lastIndexOf(" ", 420))} …` : part);
    if (quotes.length) found.push({ clause: one, quotes });
  }
  found.sort((a, b) => b.clause.level - a.clause.level);
  const near = pattern => { const seen = new Set(); return all.flatMap(part => [...part.matchAll(pattern)].map(hit => ({ value: hit[0].trim(), words: around(part, hit.index, hit.index + hit[0].length) }))).filter(one => !seen.has(one.value) && seen.add(one.value)).slice(0, 10); };
  const whole = plain(text);
  return { found, money: near(/(?:\$\s?\d[\d,]*(?:\.\d\d)?|\b\d[\d,]*(?:\.\d\d)? (?:US )?dollars)(?: (?:per|a|each) \w+)?/gi), dates: near(/\b(?:January|February|March|April|May|June|July|August|September|October|November|December) \d{1,2},? \d{4}\b|\b\d{1,2}\/\d{1,2}\/\d{2,4}\b/g),
    blanks: (whole.match(/_{4,}|\[(?:\s*|[A-Z][A-Za-z ]{2,30})\]/g) ?? []).length,
    missing: [["how it can be ended", /\bterminat\w*|\bcancel\w*/i], ["when it ends", /\bterm of\b|\bexpires?\b|\buntil\b|\bends? on\b|\bmonth-to-month\b/i], ["a place to sign", /\bsignatures?\b|\bsigned\b|\bsign(?:ed)? (?:here|below)\b|\bby:\s/i]].filter(([, words]) => !words.test(whole)).map(([name]) => name) };
}
export function contractSummary(read) {
  const hard = read.found.filter(one => one.clause.level === 2).length;
  return !read.found.length ? "I found none of the usual clauses that cause trouble. Read it once more yourself, because I only look for those I know."
    : `I found ${read.found.length} ${read.found.length === 1 ? "part" : "parts"} to read closely.${!hard ? "" : hard === read.found.length ? ` ${hard === 1 ? "It is" : "All of them are"} worth a question before you sign.` : ` ${hard} of them ${hard === 1 ? "is" : "are"} worth a question before you sign.`}${read.blanks ? ` ${read.blanks === 1 ? "One blank is" : `${read.blanks} blanks are`} still empty. Do not sign with empty blanks.` : ""}${read.missing.length ? ` I did not find ${read.missing.join(" or ")} in it.` : ""}`;
}
export const contractPrompt = (question, text) => `Someone with no legal training asks about a contract. Use only the text of the contract. If the text does not say it, answer that the contract does not say it. You are not a lawyer.

Contract:
${text}

Question: ${question}

Answer in at most five short everyday sentences, to the person as "you". Then, on a new line, copy the one sentence of the contract that shows it, word for word, after the label Quote:`;
/** Her answer, and the line she quotes only if it really stands in the contract. */
export function readContractReply(reply, text) {
  const [said, quote = ""] = String(reply ?? "").replace(/\*\*/g, "").split(/\n?\s*Quote:\s*/i), bare = words => plain(words).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(), short = quote.trim().replace(/^["“]|["”]$/g, "").trim();
  return { words: said.trim(), quote: bare(short).length > 12 && bare(text).includes(bare(short)) ? short : "" };
}

// ---- Letters ----
const f = (id, label, hint = "", long = false) => Object.freeze({ id, label, hint, long });
const ME = f("me", "Your name and address", "Jane Doe, 12 Elm St, Austin, TX 78701"), THEM = who => f("them", `${who}: name and address`);
const letter = (id, title, line, fields, subject, body, cites = []) => Object.freeze({ id, title, line, fields: [ME, ...fields], subject, body, cites });
export const LETTERS = Object.freeze([
  letter("deposit", "Get a deposit back", "To a landlord who kept it", [THEM("Landlord"), f("home", "Address you rented"), f("left", "Day you moved out"), f("sum", "Amount of the deposit", "$1,200")], v => `Return of my security deposit for ${v.home}`, v => [`I rented ${v.home} and moved out on ${v.left}. I paid a security deposit of ${v.sum}. I have not received it back.`, "Please send the full deposit to the address above within 14 days of this letter. If you say that anything may be kept from it, send me a written list of each item and its cost, with receipts.", "If I do not hear from you by then, I may take this to small claims court and ask for the deposit and anything else the law of this state allows."]),
  letter("repairs", "Ask for repairs", "To a landlord, about something broken", [THEM("Landlord"), f("home", "Address you rent"), f("what", "What is broken, and since when", "The heating has not worked since December 3", true)], v => `Repairs needed at ${v.home}`, v => [`I rent ${v.home}. This needs repair:`, v.what, "Please have it repaired within 14 days, or sooner if it is a danger to health or safety. Tell me beforehand when someone will come.", "I am keeping a copy of this letter, with photos."]),
  letter("proof", "Ask a collector for proof", "Send within 30 days of their notice", [THEM("Debt collector"), f("number", "Their reference number")], v => `Dispute of a debt, reference ${v.number}`, () => ["You contacted me about a debt. I dispute it, and I ask you to validate it.", "Please send me the name and address of the original creditor, the amount with every fee and interest charge listed, and proof that I owe it and that you may collect it.", "Under 15 U.S.C. § 1692g you must stop collecting this debt until you have mailed me that verification.", "This letter does not admit that I owe anything."], ["15 USC 1692g"]),
  letter("stop", "Tell a collector to stop", "They must stop calls and letters", [THEM("Debt collector"), f("number", "Their reference number")], v => `Stop contacting me, reference ${v.number}`, () => ["Stop all communication with me about this debt, by phone, mail, email, text or through other people.", "Under 15 U.S.C. § 1692c(c) you may contact me after this letter only to confirm that you are stopping, or to tell me about a specific step you are taking.", "This letter does not admit that I owe anything."], ["15 USC 1692c"]),
  letter("wages", "Ask for unpaid wages", "To an employer", [THEM("Employer"), f("when", "Days or weeks not paid", "November 3 to November 16"), f("sum", "Amount you are owed"), f("why", "How you counted it", "46 hours at $18, 6 of them overtime", true)], () => "Unpaid wages", v => [`I have not been paid for my work from ${v.when}. I am owed ${v.sum}.`, `I counted it this way: ${v.why}`, "Please pay this amount within 7 days, or tell me in writing why you disagree.", "If it is not paid, I may file a complaint with the state labor office or with the Wage and Hour Division of the U.S. Department of Labor. The law does not allow punishing a worker for asking for wages."], ["29 USC 215"]),
  letter("refund", "Ask for a refund", "To a shop or a company", [THEM("Seller"), f("what", "What you bought, and when"), f("sum", "What you paid"), f("why", "What went wrong", "", true)], () => "Request for a refund", v => [`I bought ${v.what} from you and paid ${v.sum}.`, v.why, `Please refund ${v.sum} within 14 days, the same way I paid. Copies of my receipt are included.`, "If this is not settled by then, I may dispute the charge with my card company, or complain to the attorney general of my state."]),
  letter("credit", "Fix a credit report", "To a credit bureau", [THEM("Credit bureau"), f("what", "The entry that is wrong", "XYZ Bank, account ending 4821"), f("why", "Why it is wrong", "", true)], () => "Dispute of an entry on my credit report", v => [`This entry on my report is wrong: ${v.what}`, v.why, "Please look into it, and correct it or take it out. Copies of my proof are included.", "Under 15 U.S.C. § 1681i you usually have 30 days to do this, and you must send me the result in writing."], ["15 USC 1681i"]),
  letter("demand", "Demand letter", "The first step before small claims", [THEM("Who owes you"), f("what", "What happened, with dates", "", true), f("sum", "What you want", "$640"), f("by", "Until when", "January 15")], () => "Demand for payment", v => [v.what, `Because of this you owe me ${v.sum}. Please pay it by ${v.by}.`, "I would like to settle this without a court. If I do not hear from you by that date, I may file a claim in small claims court without writing again."]),
]);
export const letterOf = id => LETTERS.find(one => one.id === id) ?? LETTERS.at(-1);
/** The letter as text. What is still empty shows as a blank to fill. */
const place = text => text.startsWith("[") ? text : text.split(/\s*(?:\n|,)\s*/).reduce((out, part, at, all) => at && /^[A-Z]{2}\b/.test(part) ? [...out.slice(0, -1), `${out.at(-1)}, ${part}`] : [...out, part], []).join("\n");
const nameIn = me => me.split(/\n|,/)[0].trim();
export function writeLetter(kind, values, day) {
  const v = Object.fromEntries(kind.fields.map(one => [one.id, String(values?.[one.id] ?? "").replace(/[ \t]+/g, " ").trim().slice(0, one.long ? 1500 : 200) || `[${one.label}]`]));
  const name = v.me.startsWith("[") ? "[Your name]" : nameIn(v.me);
  return `${place(v.me)}\n\n${day}\n\n${place(v.them)}\n\nSubject: ${kind.subject(v)}\n\nTo whom it may concern,\n\n${kind.body(v).map(part => /[.!?:\]]$/.test(part) ? part : `${part}.`).join("\n\n")}\n\nSincerely,\n\n${name}`;
}
/** The letter in pieces, [words, id of the fact that is still missing there, or ""]. */
export function gapsOf(kind, text) {
  const names = new Map([...kind.fields.map(one => [`[${one.label}]`, one.id]), ["[Your name]", "me"]]), out = []; let at = 0;
  for (const hit of text.matchAll(/\[[^\]\n]+\]/g)) { const id = names.get(hit[0]); if (!id) continue; if (hit.index > at) out.push([text.slice(at, hit.index), ""]); out.push([hit[0], id]); at = hit.index + hit[0].length; }
  if (at < text.length) out.push([text.slice(at), ""]);
  return out;
}
/** Puts a late fact into a letter its owner has already changed by hand: only where its gap still stands. */
export function fillGap(field, text, value) {
  const said = value.trim(); if (!said) return text;
  const filled = text.split(`[${field.label}]`).join(["me", "them"].includes(field.id) ? place(said) : said);
  return field.id === "me" ? filled.split("[Your name]").join(nameIn(said)) : filled;
}
