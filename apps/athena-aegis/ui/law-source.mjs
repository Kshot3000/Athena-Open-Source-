/**
 * LAW-1: citations, the answers of the public law sources, and the guard on
 * what her model may say. Pure module.
 *
 * Small models invent cases. So she never names one from memory: every law and
 * case on the page has an address in a public source, and a sentence of hers
 * that names any other is taken out before it is shown or spoken.
 */
import { flightRights } from "./trip-sums.mjs";
import { kept, RegExp } from "./kept-pattern.mjs";
import { AMENDMENTS, CASES, LAW_NAMES, TOPICS, stateIn, topicOf } from "./law-guide.mjs";

const line = (text, most = 300) => String(text ?? "").replace(/<[^>]*>/g, " ").replace(/&nbsp;|&#160;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;|&apos;|&rsquo;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&mdash;|&#8212;/g, "—").replace(/&sect;|&#167;/g, "§").replace(/&#(\d{2,5});/g, (_, n) => String.fromCodePoint(Number(n))).replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]/g, " ").replace(/\s+/g, " ").trim().slice(0, most);
const tight = text => text.replace(/ ([,.;:)])/g, "$1").replace(/\( /g, "(");
const read = text => { try { return JSON.parse(text); } catch { throw new Error("The law source sent something Athena cannot read."); } };

// ---- Citations ----
/** How a reporter is written, and its folder in the Caselaw Access Project. */
const REPORTERS = [["U.S.", "us"], ["S. Ct.", "s-ct"], ["F. Supp. 3d", "f-supp-3d"], ["F. Supp. 2d", "f-supp-2d"], ["F. Supp.", "f-supp"], ["F.3d", "f3d"], ["F.2d", "f2d"], ["F.", "f"], ["A.3d", "a3d"], ["A.2d", "a2d"], ["P.3d", "p3d"], ["P.2d", "p2d"], ["N.E.3d", "ne3d"], ["N.E.2d", "ne2d"], ["N.W.2d", "nw2d"], ["S.E.2d", "se2d"], ["S.W.3d", "sw3d"], ["S.W.2d", "sw2d"], ["So. 3d", "so3d"], ["So. 2d", "so2d"], ["Cal. 4th", "cal-4th"], ["Cal. 3d", "cal-3d"], ["Cal. 2d", "cal-2d"], ["N.Y.2d", "ny2d"]];
const loose = name => name.replace(/[.\s]/g, "").split("").join("\\.?\\s?") + "\\.?";
const CASE = new RegExp(`\\b(\\d{1,4})\\s+(${REPORTERS.map(([name]) => loose(name)).join("|")})\\s*(?:at\\s+)?(\\d{1,5})\\b`, "i");
const bare = text => text.replace(/[.\s]/g, "").toLowerCase();
export function caseCite(text) {
  const hit = CASE.exec(String(text ?? "")); if (!hit) return null;
  const [name, folder] = REPORTERS.find(([one]) => bare(one) === bare(hit[2]));
  return { volume: Number(hit[1]), reporter: name, folder, page: Number(hit[3]), cite: `${Number(hit[1])} ${name} ${Number(hit[3])}` };
}
const USC = /\b(\d{1,2})\s*U\.?\s?S\.?\s?C\.?(?:\s?A\.?)?\s*(?:§+|sec(?:tion|\.)?)?\s*(\d{1,5}[a-z]{0,3}(?:-\d{1,3}[a-z]?)?)\b/i, CFR = /\b(\d{1,2})\s*C\.?\s?F\.?\s?R\.?\s*(?:§+|part|sec(?:tion|\.)?)?\s*(\d{1,4}\.\d{1,4}[a-z]?)\b/i;
const TH = { first: 1, second: 2, fourth: 4, fifth: 5, sixth: 6, eighth: 8 };
/** "15 U.S.C. § 1692g", "12 CFR 1006.6", "the fourth amendment", as one law with its address. */
export function lawCite(text) {
  const said = String(text ?? ""), rule = CFR.exec(said), code = USC.exec(said), right = /\b(?:const |(first|second|fourth|fifth|sixth|eighth|[124568](?:st|nd|th)) amendment)(\d)?/i.exec(said);
  if (rule) return { kind: "rule", title: Number(rule[1]), section: rule[2], id: `${Number(rule[1])} CFR ${rule[2]}`, url: `https://www.ecfr.gov/current/title-${Number(rule[1])}/section-${rule[2]}` };
  if (code && Number(code[1]) >= 1 && Number(code[1]) <= 54) return { kind: "code", title: Number(code[1]), section: code[2], id: `${Number(code[1])} USC ${code[2]}`, url: `https://www.law.cornell.edu/uscode/text/${Number(code[1])}/${code[2]}` };
  const number = right && (right[2] ? Number(right[2]) : TH[right[1]?.toLowerCase()] ?? parseInt(right[1], 10));
  return AMENDMENTS[number] ? { kind: "right", id: `Amendment ${number}`, number, heading: `${Object.keys(TH).find(word => TH[word] === number).replace(/^./, c => c.toUpperCase())} Amendment`, text: AMENDMENTS[number], url: `https://constitution.congress.gov/constitution/amendment-${number}/` } : null;
}
export const written = law => law.kind === "right" ? law.heading : law.kind === "rule" ? `${law.title} C.F.R. § ${law.section}` : `${law.title} U.S.C. § ${law.section}`;

const plainName = text => String(text ?? "").toLowerCase().replace(/&/g, " and ").replace(/\b(?:vs?\.?|versus|against)\b/g, " v ").replace(/[^a-z0-9 ]+/g, "").replace(/\b(?:the|of|et al|inc|co|corp|case)\b/g, " ").replace(/\s+/g, " ").trim();
/** A case the app knows by name: "roe v wade", "the miranda case". */
export function knownCase(text) {
  const want = plainName(text); if (want.length < 3) return null;
  return CASES.find(one => plainName(one.name) === want) ?? CASES.find(one => { const full = plainName(one.name), [first, last] = full.split(" v "); return want.includes(" v ") ? want.split(" v ").every((side, at) => side && [first, last][at]?.split(" ").some(word => word.length > 2 && side.split(" ").includes(word))) : false; }) ?? null;
}
const SHORT = { roe: "Roe v. Wade", miranda: "Miranda v. Arizona", obergefell: "Obergefell v. Hodges", dobbs: "Dobbs v. Jackson Women's Health", heller: "District of Columbia v. Heller", bostock: "Bostock v. Clayton County", gideon: "Gideon v. Wainwright", "citizens united": "Citizens United v. FEC", "dred scott": "Dred Scott v. Sandford", brown: "Brown v. Board of Education", tinker: "Tinker v. Des Moines", loving: "Loving v. Virginia", marbury: "Marbury v. Madison", kelo: "Kelo v. New London" };
export const caseNamed = name => CASES.find(one => one.name === name);

// ---- What the sources answer ----
/** One section of the United States Code, as the Legal Information Institute at Cornell shows it. */
export function parseCode(html, law) {
  const page = String(html), title = line(/<h1[^>]*id="page_title"[^>]*>([^]*?)<\/h1>/.exec(page)?.[1], 260), from = page.search(/<div class="text">/);
  if (!title.includes(law.section) || from < 0) throw new Error("That section is not in the United States Code.");
  const rest = page.slice(from), stop = rest.search(/class="sourceCredit"|class="tab-pane|<\/text>/), body = stop < 0 ? rest : rest.slice(0, rest.lastIndexOf("<", stop + 1));
  const rows = body.replace(/<(?:div|p|li|h\d|br|tr)\b[^>]*>|<\/(?:div|p|li|h\d|tr)>/g, "\n").split("\n").map(part => line(part, 6000)).filter(Boolean), paragraphs = [];
  // "(a)" stands in an element of its own, before its words.
  for (const row of rows) if (/^\(\w{1,5}\)$/.test(paragraphs.at(-1) ?? "")) paragraphs[paragraphs.length - 1] += ` ${row}`; else paragraphs.push(row);
  if (!paragraphs.length) throw new Error("That section could not be read.");
  return { ...law, heading: title.replace(/^.*?§+\s*[\w-]+\s*[-–.]?\s*/, "").replace(/\.$/, "") || written(law), paragraphs: paragraphs.map(tight).slice(0, 200), source: "United States Code, by Cornell's Legal Information Institute" };
}
/** One section of the federal rules, from the eCFR. */
export function parseRule(html, law) {
  const parts = [...String(html).matchAll(/<(h[1-6]|p)\b[^>]*>([^]*?)<\/\1>/g)].map(([, tag, inside]) => [tag, tight(line(inside, 6000))]).filter(([, text]) => text);
  const at = parts.findIndex(([tag, text]) => tag[0] === "h" && text.includes(law.section)); if (at < 0) throw new Error("That rule is not in the federal rules today.");
  const next = parts.findIndex(([tag], i) => i > at && tag[0] === "h"), paragraphs = parts.slice(at + 1, next < 0 ? undefined : next).map(([, text]) => text);
  if (!paragraphs.length) throw new Error("That rule could not be read.");
  return { ...law, heading: parts[at][1].replace(/^§+\s*[\d.]+[a-z]?\s*/, "").replace(/\.$/, "").slice(0, 200), paragraphs: paragraphs.slice(0, 200), source: "Code of Federal Regulations" };
}
/** Sections of the federal rules that match a search. Only what is in force. */
export function parseRules(text, most = 4) {
  const seen = new Set(), rows = read(text)?.results; if (!Array.isArray(rows)) throw new Error("The eCFR changed its answer, so it cannot be read.");
  return rows.flatMap(row => {
    const section = line(row?.hierarchy?.section, 20), title = Number(row?.hierarchy?.title), law = lawCite(`${title} CFR ${section}`);
    if (row?.type !== "Section" || row.ends_on || row.removed || row.reserved || !law || seen.has(law.id)) return []; seen.add(law.id);
    return [{ ...law, heading: tight(line(row.headings?.section, 160)).replace(/\.$/, "") || law.id, excerpt: tight(line(row.full_text_excerpt, 300)), about: line(row.headings?.part, 120) }];
  }).slice(0, most);
}
/** Supreme Court cases in the Library of Congress: "U.S. Reports: Miranda v. Arizona, 384 U.S. 436 (1966)." */
export function parseSupreme(text, most = 6) {
  const seen = new Set(), rows = read(text)?.results; if (!Array.isArray(rows)) throw new Error("The Library of Congress changed its answer, so it cannot be read.");
  return rows.flatMap(row => {
    const hit = /^(?:U\.?S\.? Reports:\s*)?(.{3,160}?),\s*(\d{1,3} U\.\s?S\. \d{1,4}) \((\d{4})\)/.exec(line(row?.title, 300)), cite = hit && caseCite(hit[2]);
    if (!cite || seen.has(cite.cite)) return []; seen.add(cite.cite);
    return [withKnown({ ...cite, name: hit[1], year: Number(hit[3]), court: "U.S. Supreme Court", about: (Array.isArray(row.partof) ? row.partof : []).map(one => /^u\.s\. reports: (?!volume)(.*)/i.exec(String(one))?.[1]).filter(Boolean).map(one => line(one, 60).replace(/^./, first => first.toUpperCase())).slice(0, 2).join(", "), url: placeOf(cite) })];
  }).slice(0, most);
}
/** A known case brings its short words, and whether it still stands. */
export function withKnown(found) { const one = CASES.find(item => item.cite === found.cite); return one ? { ...found, name: one.name, year: one.year, line: one.line, now: one.now } : found; }
/** Where a person can read a case. */
export const placeOf = cite => cite.folder === "us" ? `https://supreme.justia.com/cases/federal/us/${cite.volume}/${cite.page}/` : `https://www.courtlistener.com/?q=${encodeURIComponent(`"${cite.cite}"`)}`;
/** Cases of every court, from CourtListener, with the owner's own key. */
export function parseCourts(text, most = 8) {
  const rows = read(text)?.results; if (!Array.isArray(rows)) throw new Error("CourtListener changed its answer, so it cannot be read.");
  return rows.flatMap(row => {
    const name = line(row?.caseName, 160), id = Number(row?.cluster_id), path = String(row?.absolute_url ?? ""), year = Number(String(row?.dateFiled ?? "").slice(0, 4));
    if (!name || !Number.isSafeInteger(id) || id <= 0 || !/^\/opinion\/\d+\/[\w-]*\/?$/.test(path) || !year) return [];
    const cites = (Array.isArray(row.citation) ? row.citation : []).map(one => line(one, 40)), cite = cites.map(caseCite).find(one => one?.folder === "us") ?? cites.map(caseCite).find(Boolean);
    return [withKnown({ ...(cite ?? { cite: line(row.docketNumber, 40) || cites[0] || "" }), cluster: id, name, year, court: line(row.court, 80), about: line(row.opinions?.[0]?.snippet, 260), url: `https://www.courtlistener.com${path}` })];
  }).slice(0, most);
}
const PART = { majority: "The court's opinion", "lead-opinion": "The court's opinion", plurality: "The leading opinion", "per curiam": "The court's opinion", concurrence: "An opinion that agrees, for reasons of its own", dissent: "An opinion that disagrees", "concurring-in-part-and-dissenting-in-part": "An opinion that agrees in part" };
const PLAIN_WORDS = new Set("united states state city county board department commissioner company bank new and".split(" "));
/** Whether two ways of writing a case's name can mean the same case. More than one can start on a page. */
function sameCase(want, got) {
  const words = plainName(want).split(" ").filter(word => word.length > 2 && !PLAIN_WORDS.has(word)), have = new Set(plainName(got).split(" "));
  return !words.length || words.some(word => have.has(word));
}
const nameFor = cite => cite.name ?? CASES.find(one => one.cite === cite.cite)?.name ?? "";
const paragraphsOf = text => String(text ?? "").replace(/\r/g, "").split(/\n+/).map(part => line(part, 8000)).filter(Boolean);
/** The words of a case, from Harvard's Caselaw Access Project. */
export function parseCase(text, cite) {
  const raw = read(text), body = raw?.casebody?.data ?? raw?.casebody, own = (raw?.citations ?? []).map(one => caseCite(one?.cite)?.cite);
  if (!own.includes(cite.cite)) throw new Error("Another case starts on that page.");
  if (!sameCase(nameFor(cite), `${raw.name_abbreviation ?? ""} ${raw.name ?? ""}`)) throw new Error("Another case starts on that page.");
  const parts = (body?.opinions ?? []).map(one => ({ title: PART[String(one?.type ?? "").toLowerCase()] ?? "Opinion", kind: /dissent/.test(one?.type) ? "against" : /concur/.test(one?.type) ? "beside" : "court", by: line(one?.author, 90).replace(/[:.]+$/, ""), paragraphs: paragraphsOf(one?.text) })).filter(one => one.paragraphs.length);
  if (!parts.length) throw new Error("The words of that case are not in this source.");
  return withKnown({ ...cite, name: line(raw.name_abbreviation || raw.name, 160), year: Number(String(raw.decision_date).slice(0, 4)), court: line(raw.court?.name, 90), head: paragraphsOf(body.head_matter).slice(0, 30), parts, url: placeOf(cite), source: "Caselaw Access Project, Harvard" });
}
/** Which file of a volume holds the case that starts on a page. */
export function fileOf(text, cite) {
  const row = read(text)?.find?.(one => (one?.citations ?? []).some(own => caseCite(own?.cite)?.cite === cite.cite) && sameCase(nameFor(cite), `${one.name_abbreviation ?? ""} ${one.name ?? ""}`)), name = String(row?.file_name ?? "");
  if (!/^\d{4}-\d{2}$/.test(name)) throw new Error(`${cite.cite} is not in the open collection of cases.`); return name;
}
/** A newer Supreme Court case, as Cornell shows it: the reporter's summary, then each opinion. */
export function parseSlip(html, found) {
  const page = String(html), name = line(/<h1[^>]*id="page_title"[^>]*>([^]*?)<\/h1>/.exec(page)?.[1], 160), start = page.search(/id="writing-ZS"/);
  if (start < 0 || !sameCase(nameFor(found), name)) throw new Error("The words of that case are not in this source.");
  const cut = page.slice(start).split('class="tab-pane')[0], marks = [...cut.matchAll(/id="writing-[\d-]+_([A-Z]+)(?:_\d+)?"/g)], parts = marks.flatMap((mark, at) => {
    const words = cut.slice(mark.index, marks[at + 1]?.index).replace(/^[^>]*>/, ""), kind = mark[1], rows = [...words.matchAll(/<p\b([^>]*)>([^]*?)<\/p>/g)].filter(([, given]) => !/notice|scusnameplate|\brule\b|casenumber|vide|"v /.test(given)).map(([, , text]) => tight(line(text.replace(/<\/?(?:em|strong|i|b|span|a|sup|small)\b[^>]*>/g, ""), 8000))).filter(text => text && !/^(?:Syllabus|\W*)$/.test(text));
    const by = /^(?:Chief )?Justice [A-Z][\w']+|^Per Curiam/i.exec(rows.find(text => /^(?:(?:Chief )?Justice |Per Curiam)/i.test(text)) ?? "")?.[0] ?? "";
    return rows.length ? [{ title: kind === "SYLLABUS" ? "The Court's own summary, written by its reporter" : /DISSENT/.test(kind) ? PART.dissent : /CONCUR/.test(kind) ? PART.concurrence : PART.majority, kind: kind === "SYLLABUS" ? "summary" : /DISSENT/.test(kind) ? "against" : /CONCUR/.test(kind) ? "beside" : "court", by, paragraphs: rows }] : [];
  });
  if (!parts.some(part => part.kind === "court")) throw new Error("The words of that case are not in this source.");
  return withKnown({ ...found, name, court: "U.S. Supreme Court", head: [], parts, source: "Cornell's Legal Information Institute" });
}
/** The words of a case, from CourtListener. */
export function parseOpinions(text, found) {
  const rows = read(text)?.results ?? [], parts = rows.map(row => { const kind = String(row?.type ?? ""), html = row?.html_with_citations || row?.html || ""; return { title: /dissent/.test(kind) ? PART.dissent : /concur/.test(kind) ? PART.concurrence : PART.majority, kind: /dissent/.test(kind) ? "against" : /concur/.test(kind) ? "beside" : "court", by: line(row?.author_str, 80), paragraphs: html ? paragraphsOf(html.replace(/<\/(?:p|div|h\d|blockquote|li)>|<br\s*\/?>/g, "\n").replace(/\n(?=[a-z])/g, " ")) : paragraphsOf(String(row?.plain_text ?? "").replace(/([^\n])\n(?!\n)/g, "$1 ")) }; }).filter(one => one.paragraphs.length);
  if (!parts.length) throw new Error("The words of that case are not in this source.");
  return { ...found, parts, head: [], source: "CourtListener" };
}

// ---- What she is asked ----
const SMALL = new Set("a an and are as at be been by can could do does did for from get got had has have he her him his how i if im in is it its just like me my no not of on or our she should so some that the their them they this to us was we what when where which who why will with would you your legal law laws lawyer attorney illegal allowed rights right please athena case cases court courts about say says tell want need know really very because after before said into out there".split(" "));
/** The few words that go out. Never the whole story, for it can be private. */
export function searchWords(question, topic = topicOf(question)) {
  if (topic) return { rent: "landlord security deposit repairs tenant", eviction: "eviction notice tenant", debt: "debt collector communication", pay: "overtime minimum wage", fired: "employment discrimination termination", unemployment: "unemployment insurance benefits", bought: "consumer refund cancel sale", small: "small claims court limit", sued: "answer summons deadline", credit: "credit report dispute", leave: "family medical leave", family: "divorce child custody", will: "will witnesses probate", copyright: "copyright fair use", speech: "freedom of speech", recording: "recording phone calls consent", status: "removal proceedings counsel", police: "search arrest right to counsel" }[topic.id];
  return [...new Set((String(question).toLowerCase().match(/[a-z][a-z'-]{2,}/g) ?? []).filter(word => !SMALL.has(word)))].slice(0, 6).join(" ");
}
/** Whether a found law or case is about the question. A search for "knife plane" brings rules about asbestos. */
export function fits(words, one) {
  const root = word => word.replace(/(?:ing|ed|es|s)$/, ""), want = [...new Set((words.toLowerCase().match(/[a-z]{3,}/g) ?? []).map(root))], have = new Set((`${one.name ?? ""} ${one.heading ?? ""} ${one.about ?? ""} ${one.line ?? ""}`.toLowerCase().match(/[a-z]{3,}/g) ?? []).map(root));
  return want.length > 0 && want.filter(word => have.has(word)).length >= Math.min(2, want.length);
}
/** She answered and also said that her sources are about something else. Then there is no answer. */
export const gaveUp = text => /\bwon['’]t guess\b|\bsources? (?:\w+ ){0,3}(?:do(?:es)? not|don['’]t|only) (?:\w+ ){0,2}(?:mention|discuss|answer|say|cover|address|talk)/i.test(text);
/** Pages that a state, a court, a law school or a legal aid group stands behind. */
export const OFFICIAL = url => { try { const host = new URL(url).hostname; return /\.gov$|\.state\.[a-z]{2}\.us$|(?:^|\.)law\.(?:cornell|justia)\.(?:edu|com)$|(?:^|\.)(?:lawhelp|americanbar|lsc)\.(?:org|gov)$|\.uscourts\.gov$|(?:^|\.)[a-z]*lawhelp[a-z]*\.org$/.test(host); } catch { return false; } };

const short = (text, most) => text.length <= most ? text : `${text.slice(0, text.lastIndexOf(" ", most))} …`;
/** Everything she may lean on, numbered as on the page. */
export function sourcesFor(topic, laws, cases, pages = []) {
  const out = [];
  for (const law of laws) out.push({ kind: "law", name: written(law), title: LAW_NAMES[law.id] ?? law.heading ?? "", url: law.url, words: short((law.paragraphs ?? [law.text ?? law.excerpt ?? ""]).join(" "), 900), item: law });
  for (const page of pages) out.push({ kind: "page", name: new URL(page.url).hostname.replace(/^www\./, ""), title: page.title, url: page.url, words: short(page.words || page.snippet || "", 1200), item: page });
  for (const one of cases) out.push({ kind: "case", name: one.name, title: `${one.cite}${one.year ? ` (${one.year})` : ""}`, url: one.url, words: `${one.line || one.about || ""}${one.now ? ` ${one.now}` : ""}`, item: one });
  return out.slice(0, 9).map((one, at) => ({ ...one, number: at + 1 }));
}
export function answerPrompt(question, { topic, state, sources }) {
  return `You explain United States law to someone with no legal training. You are not a lawyer.
Use only the notes and sources below. Name no other law, case, number of days or amount.${topic ? " If they do not answer the question, say so plainly." : ' If they are about something else, write only: "I found no law that answers this, so I won\'t guess. A lawyer or your state\'s own website can tell you."'}
${topic ? `\nNotes about ${topic.title}:\n${topic.sure.map(one => `- ${one}`).join("\n")}\n- This differs from state to state: ${topic.state}\n` : ""}
Sources:
${sources.map(one => `[${one.number}] ${one.name}${one.title ? `, ${one.title}` : ""}: ${one.words}`).join("\n") || "none"}

State: ${state || "not given"}
Question: ${question}

Write to the person as "you", in short everyday sentences. First answer the question in one or two full sentences that say the rule itself, such as "Your landlord may not …". Do not begin with yes or no. Then explain why in at most four sentences. Then say in one sentence what depends on the facts or on the state. Put the number of a source in brackets, such as [1], behind a sentence that uses it, and none behind what depends on the state. No headings, no list, no greeting, under 170 words.`;
}
export function casePrompt(one) {
  const court = one.parts.find(part => part.kind === "summary") ?? one.parts.find(part => part.kind === "court") ?? one.parts[0], text = court.paragraphs.join("\n"), against = one.parts.find(part => part.kind === "against");
  // The start tells what happened and the end what was decided. The footnotes stand after the end.
  const ends = [...text.matchAll(/It is so ordered|\b(?:is|are|be|must be|therefore) (?:\w+ )?(?:affirmed|reversed|vacated)\b|\bremanded\b|^(?:Affirmed|Reversed|Vacated)/gim)].at(-1), end = ends && ends.index > text.length * .3 ? ends.index + ends[0].length + 1 : text.length;
  const whole = text.slice(0, end), words = whole.length < 7600 ? whole : `${short(whole, 4600)}\n[…]\n${whole.slice(whole.indexOf(" ", Math.max(4600, end - 2800)))}`;
  return `Explain this court case to someone with no legal training. Use only the text below. Name no other case.

${one.name}, ${one.court}, ${one.year}
${one.line ? `What it is known for: ${one.line}\n` : ""}
${words}
${against ? `\nFrom an opinion that disagrees: ${short(against.paragraphs.join(" "), 700)}\n` : ""}
Answer with exactly these five labels, each on its own line, followed by one to three short sentences:
What happened:
The question:
The decision:
Why:
What it means:`;
}
const LABELS = ["What happened", "The question", "The decision", "Why", "What it means"];
export function readCaseReply(reply) {
  const text = String(reply ?? "").replace(/\*\*|^#+\s*/gm, ""), at = LABELS.map(label => { const hit = new RegExp(`(?:^|\\n)\\s*(?:\\d\\.\\s*|- )?${label}\\s*:`, "i").exec(text); return hit && { from: hit.index, to: hit.index + hit[0].length }; });
  const out = LABELS.flatMap((label, i) => { if (!at[i]) return []; const next = Math.min(text.length, ...at.filter(one => one && one.from > at[i].from).map(one => one.from)), words = line(text.slice(at[i].to, next), 900); return words ? [{ label, words }] : []; });
  return out.length >= 3 ? out : null;
}

// ---- The guard ----
const NAMED = /\b((?:[A-Z][\w.'’&-]*|of|the|and|ex rel\.)(?:\s+(?:[A-Z][\w.'’&-]*|of|the|and|for|&))*)\s+(?:v\.?|vs\.?|versus)\s+((?:[A-Z][\w.'’&-]*)(?:\s+(?:[A-Z][\w.'’&-]*|of|the|&))*)/g;
const ABBREVIATED = /(?:\b(?:v|vs|No|Inc|Co|Corp|St|Mr|Mrs|Ms|Dr|Supp|Ct|Sec|Art|Cal|So|e\.g|i\.e|et al|[A-Z]))\.$/;
/** Whole sentences with the numbers behind them. "42 U.S.C. § 3604" and "Roe v. Wade" stay in one piece. */
function sentences(text) {
  const out = []; let held = "";
  for (const piece of String(text).split(/((?:(?<=[.!?])["”)]*(?:\s*\[\d+\])*[.]?\s+)|\n+)/)) {
    if (/^\n+$/.test(piece)) { if (held) out.push(held); out.push(piece); held = ""; }
    else if (/^["”)\s[\]\d.]*\s$/.test(piece) && held) { held += piece; if (!ABBREVIATED.test(held.trim())) { out.push(held); held = ""; } }
    else held += piece;
  }
  return held ? [...out, held] : out;
}
/** "Yes, your boss cannot fire you" came back from the 4B: the word and the rule can disagree, so the rule stands alone. */
const noYes = text => text.replace(/^\s*(?:yes|no)\b[,.:!]?\s+(?=\S+ \S+ \S+)/i, "").replace(/^\p{Ll}/u, first => first.toUpperCase());
/** A federal law is no source for what a state decides. */
const placed = (sentence, sources) => /\b(?:your|each|every|some|most|other|which|the) states?\b|\bstate (?:law|rules?)\b|\bdepends? on\b/i.test(sentence) ? sentence.replace(/\s*\[(\d+)\]/g, (whole, n) => sources.find(one => one.number === Number(n))?.kind === "page" ? whole : "") : sentence;
/** Her words without a sentence that names a law or a case the page does not have. `text`: the law or opinion she explains; what it names, she may name. */
export function keepSourced(reply, sources, read = "") {
  const names = sources.filter(one => one.kind === "case").map(one => plainName(one.name)), laws = new Set(sources.filter(one => one.kind === "law").map(one => one.item.id)), cites = new Set(sources.filter(one => one.kind === "case").map(one => one.item.cite)), known = `${sources.map(one => one.words).join(" ")} ${read}`, inside = read ? ` ${plainName(read)} ` : "";
  let dropped = 0;
  const good = sentence => {
    for (const [, first, last] of sentence.matchAll(NAMED)) { const said = plainName(`${first} v ${last}`).split(" v "); if (inside.includes(` ${said[0].split(" ").at(-1)} v ${said[1].split(" ")[0]} `)) continue; if (!names.some(name => { const [a, b = ""] = name.split(" v "); return said[0].split(" ").some(word => word.length > 2 && a.split(" ").includes(word)) && said[1].split(" ").some(word => word.length > 1 && b.split(" ").includes(word)); })) return false; }
    const cite = caseCite(sentence), law = lawCite(sentence);
    if (cite && !cites.has(cite.cite) && !known.includes(cite.cite)) return false;
    if (law && !laws.has(law.id) && !(law.kind !== "right" && known.includes(law.section))) return false;
    return !/§/.test(sentence) || !!law || [...laws].some(id => sentence.includes(id.split(" ").at(-1)));
  };
  const text = sentences(String(reply ?? "").replace(/\*\*|^#+\s*/gm, "").replace(/\[(\d+)\]/g, (whole, n) => sources.some(one => one.number === Number(n)) ? whole : "")).filter(one => /^\n+$/.test(one) || good(one) || (dropped++, false)).map(one => placed(one, sources)).join("").replace(/[ \t]+/g, " ").replace(/ ([.,])/g, "$1").replace(/\n{3,}/g, "\n\n").trim();
  return { text: noYes(text), dropped };
}

// ---- How it is asked for ----
const tidy = text => String(text ?? "").trim().replace(/[’‘]/g, "'").replace(/\s+/g, " ").replace(/[\s?.!]+$/, "");
const LEAD = "(?:(?:hey |hi |ok |okay )?athena[, ]+)?(?:please )?(?:(?:can|could|would|will) you |i (?:want|need|would like|'d like) (?:you )?to |help me )?(?:please )?";
const make = source => kept(`^${LEAD}${source}$`, "i");
const SHOW = "(?:show(?: me)?|find(?: me)?|look up|look for|search(?: for)?|get(?: me)?|read(?: me)?|open|pull up|bring up|explain|what is|what's|what was|what does|tell me about|summari[sz]e)";
const LEGAL = /\b(?:legal(?:ly)?|illegal|lawful|unlawful|lawsuit|sue|sued|lawyer|attorney|my rights|have a right|against the law|the law|a crime|court|liable|allowed to|have to by law|statute)\b/i;
const MAY = /^(?:can|could|may|is|are|do|does|did|what|when|how|must|should|am|if|my|i)\b/i;
const NOT = /\b(?:order|movie|film|show|book|song|game|homework essay|poem|story|joke|spell|translate|law school|law and order|jude law|murphy'?s law|laws? of (?:physics|motion|thermodynamics|gravity|nature|attraction|cosines|sines)|newton|ohm'?s|moore'?s|in-?laws?|(?:mother|father|sister|brother|son|daughter)-in-law)\b/i;
const LETTERS = [["deposit", /\b(?:deposit)\b/i], ["repairs", /\b(?:repairs?|fix|heat(?:ing|er)?|leak\w*|mold|broken)\b/i], ["proof", /\b(?:debt|collector|collection)\b(?!.*\bstop\b)/i], ["stop", /\b(?:stop (?:calling|contacting)|cease and desist)\b/i], ["wages", /\b(?:wages?|paycheck|overtime|employer|boss)\b/i], ["credit", /\bcredit (?:report|bureau)\b/i], ["refund", /\b(?:refund|money back|return)\b/i]];

/** {do: "open"|"ask"|"case"|"law"|"cases"|"contract"|"letter", ...} or null. */
export function parseLawRequest(text, { document = false } = {}) {
  if (/\n\s*\n/.test(String(text ?? "").trim())) return null;
  const ask = tidy(text); if (!ask || ask.length > 600) return null;
  if (/^\/(?:law|legal)$/i.test(ask) || make("(?:open|show(?: me)?|go to|start|pull up|use) (?:the |my )?(?:law|legal|law page|legal (?:assistant|expert|help|page|tool)|lawyer|law(?:yer)? tool|law expert)").test(ask) || make("(?:i need |get me |find me )?(?:a )?(?:legal (?:assistant|help|advice)|lawyer)").test(ask)) return { do: "open" };
  if (NOT.test(ask)) { if (!caseCite(ask) && !knownCase(ask.replace(new RegExp(`^${LEAD}${SHOW} (?:the )?`, "i"), ""))) return null; }
  if (make(`(?:check|review|read|look (?:over|at|through)|go (?:over|through)|explain|analy[sz]e|scan)(?: through)? (?:(?:this|my|the|our|a|an) )?(?:\\w+ ){0,2}(?:contract|lease|rental agreement|nda|non-?disclosure(?: agreement)?|agreement|terms(?: of service| and conditions)?|offer letter)(?: for me| for (?:traps|problems|red flags|bad clauses))?(?: before i sign(?: it)?)?`).test(ask) || make("what (?:should i|do i|to) (?:look|watch) out for in (?:this|my|the) (?:contract|lease|agreement)").test(ask)) return { do: "contract", attached: document };
  const letter = make("(?:write|draft|make|send|prepare|create)(?: me| up)? (?:an? |the |my )?(?:(?:legal|formal|demand|dispute|debt validation|validation|cease and desist) )+letter(?: .{0,200})?").exec(ask);
  if (letter) return { do: "letter", letter: LETTERS.find(([, words]) => words.test(ask))?.[0] ?? "demand" };
  const about = ask.replace(kept(`^${LEAD}${SHOW} (?:up )?`, "i"), "").replace(/^(?:the |a )?(?:(?:supreme )?court )?(?:case|ruling|decision|law|statute|section)(?: of| called| about)? (?=\S)/i, "").replace(/ (?:say|mean|about|decide|case|ruling|decision)$/i, "").replace(/^the /i, "");
  const cite = caseCite(ask), law = lawCite(ask);
  if (cite && ask.length < 140) return { do: "case", cite: cite.cite };
  if (law && ask.length < 90 && (law.kind !== "right" || about.length < 24)) return { do: "law", law: law.kind === "right" ? `const ${law.number}` : law.id };
  const named = knownCase(about) ?? (/\bcase\b|\bruling\b|\bdecision\b|\bv\.? /i.test(ask) ? CASES.find(one => one.name === SHORT[about.toLowerCase().replace(/ (?:case|ruling|decision)$/, "")]) : null);
  if (named) return { do: "case", cite: named.cite };
  const list = make(`(?:${SHOW} |are there |any )?(?:some |any |me |the |all )*(?:(?:supreme )?court |legal |similar )*(?:cases|case law|court (?:rulings|decisions)|precedents?) (?:about|on|for|involving|where|with|regarding|related to) (.{3,160})`).exec(ask) ?? make(`(?:${SHOW} )?(?:some |any )?(.{3,60}?) (?:court cases|case law|precedents?)`).exec(ask);
  if (list) return { do: "cases", about: list[1].replace(/^(?:the|a|an) /i, "") };
  const any = make(`(?:${SHOW} )?(?:the case )?([A-Z][\\w.'&-]*(?: [\\w.'&-]+){0,5} (?:v|vs|versus)\\.? [A-Z][\\w.'&-]*(?: [\\w.'&-]+){0,5})(?: case)?`).exec(ask);
  if (any && /\b(?:v\.?|versus) /.test(any[1]) && /\bcase\b|\bv\. /.test(ask)) return { do: "cases", about: any[1] };
  const open = make("(?:i have |i've got )?(?:a )?legal question[:,]? ?(.*)").exec(ask); if (open) return open[1] ? { do: "ask", question: open[1] } : { do: "open" };
  if (/\b(?:write|draft|make|text|email|remind|poem|recipe)\b/i.test(ask.slice(0, 24))) return null;
  // What is owed for a cancelled flight has its answer already (trip-sums.mjs); the statutes say nothing about it.
  if (flightRights(ask)) return null;
  // A question that names an everyday legal matter, or asks what the law allows.
  const topic = topicOf(ask), legal = LEGAL.test(ask);
  if (legal && (topic || /\b(?:is it (?:il)?legal|against the law|what(?:'s| is| are) (?:the law|my rights)|legally|my (?:legal )?rights|statute)\b/i.test(ask)) && MAY.test(ask) && ask.split(" ").length > 3) return { do: "ask", question: ask };
  if (topic && !["small", "will"].includes(topic.id) && /^(?:can|could|may|is) (?:(?:my|an?|the|our) (?:\w+ )?(?:landlord|land ?lady|employer|boss|company|store|school|officer|collector|manager)|they|he|she|i|we|police|cops|debt collectors?|landlords?|employers?)\b/i.test(ask) && /\b(?:keep|evict|raise|enter|fire|make me|force|search|arrest|refuse|record|call|charge|sue|withhold|lock|take|stop|garnish|come|walk|go|kick|throw|shut|turn|tow|cut|change|show|sell|ask|tell|read)\w*\b/i.test(ask)) return { do: "ask", question: ask };
  return null;
}
export { TOPICS, stateIn, topicOf };
export const NOT_A_LAWYER = "Athena explains the law. She is not a lawyer, and this is not legal advice for your case.";
