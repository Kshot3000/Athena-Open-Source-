// Short answers in the shape the public law sources send (looked at live on 2026-12-24).
// The words of the statutes, rules and opinions are public domain and cut short.
const code = (id, heading, body) => `<html><body><h1 class="title" id="page_title"> ${id} - ${heading} </h1><div class="tab-pane active"><div class="text"><div class="section">${body}</div><div class="sourceCredit">(Pub. L. 90–321)</div></div></div><div class="tab-pane" id="tab_default_2">Notes</div></body></html>`;
export const CODE = {
  "15:1692g": code("15 U.S. Code § 1692g", "Validation of debts", `<div class="subsection"><span class="num">(a)</span><p>Notice of debt; contents</p><p>Within five days after the initial communication with a consumer in connection with the collection of any debt, a debt collector shall, unless the following information is contained in the initial communication or the consumer has paid the debt, send the consumer a written notice.</p></div><div class="subsection"><span class="num">(b)</span><p>If the consumer notifies the debt collector in writing within the thirty-day period that the debt is disputed, the debt collector shall cease collection of the debt.</p></div>`),
  "42:3604": code("42 U.S. Code § 3604", "Discrimination in the sale or rental of housing and other prohibited practices", `<p>It shall be unlawful to refuse to sell or rent a dwelling to any person because of race, color, religion, sex, familial status, or national origin.</p>`),
  "42:2000e-2": code("42 U.S. Code § 2000e–2", "Unlawful employment practices", `<p>It shall be an unlawful employment practice for an employer to discharge any individual because of race, color, religion, sex, or national origin.</p>`),
};
export const RULE = `<div class="section" id="1006.6"><h4>§ 1006.6 Communications in connection with debt collection.</h4><p class="indent-1">(a) <em>Definition.</em> For purposes of this section, the term consumer includes the consumer's spouse.</p><p>(b) A debt collector must not communicate before 8:00 a.m. and after 9:00 p.m. local time.</p></div>`;
export const RULES = JSON.stringify({ results: [
  { type: "Section", ends_on: null, hierarchy: { title: "16", section: "429.1" }, headings: { section: "The Rule.", part: "Rule Concerning <strong>Cooling</strong>-Off Period" }, full_text_excerpt: "the buyer may <strong>cancel</strong> this transaction ." },
  { type: "Section", ends_on: "2020-01-01", hierarchy: { title: "16", section: "1.1" }, headings: { section: "Old" }, full_text_excerpt: "gone" },
  { type: "Part", ends_on: null, hierarchy: { title: "16" }, headings: {} }] });
export const SUPREME = JSON.stringify({ results: [
  { title: "U.S. Reports: Safford Unified School Dist. #1 v. Redding, 557 U.S. 364 (2009).", partof: ["u.s. reports: volume 557", "u.s. reports: criminal law and procedure"] },
  { title: "U.S. Reports: Tinker v. Des Moines School Dist., 393 U.S. 503 (1969).", partof: ["u.s. reports: constitutional law"] },
  { title: "U.S. Reports: Tinker v. Des Moines School Dist., 393 U.S. 503 (1969)." }, { title: "A photograph of the Court" }] });
const file = (cite, name, year, opinions) => JSON.stringify({ name, name_abbreviation: name, decision_date: `${year}-06-13`, citations: [{ type: "official", cite }], court: { name: "Supreme Court of the United States" }, casebody: { head_matter: `${name}\nArgued and decided.`, opinions } });
export const MIRANDA = file("384 U.S. 436", "Miranda v. Arizona", 1966, [
  { type: "majority", author: "Mr. Chief Justice Warren", text: "The cases before us raise questions which go to the roots of our concepts of American criminal jurisprudence.\nErnesto Miranda was arrested at his home and questioned for two hours by the police.\nPrior to any questioning, the person must be warned that he has a right to remain silent, and that he has a right to an attorney.\nThe judgment is reversed.\nIt is so ordered.\nA footnote that names Escobedo v. Illinois." },
  { type: "dissent", author: "Mr. Justice Harlan", text: "I believe the decision of the Court represents poor constitutional law." }]);
/** Two cases start on one page: the first file is not Dred Scott. */
export const STURGIS = file("60 U.S. 393", "Sturgis v. Honold", 1856, [{ type: "majority", text: "This case is dismissed." }]);
export const DRED = file("60 U.S. 393", "Scott v. Sandford", 1856, [{ type: "majority", author: "Mr. Chief Justice TANEY", text: "The question is whether he was a citizen.\nIt is so ordered." }]);
export const VOLUME = JSON.stringify([{ name_abbreviation: "Sturgis v. Honold", file_name: "0393-01", citations: [{ cite: "60 U.S. 393" }] }, { name_abbreviation: "Scott v. Sandford", file_name: "0393-02", citations: [{ cite: "60 U.S. 393" }] }]);
export const RILEY = `<h1 class="title" id="page_title"> RILEY v. CALIFORNIA </h1><div class="tab-pane active"><h2 id="writing-ZS">Syllabus</h2><p class="toccaption">RILEY v. CALIFORNIA</p>
<div class="bodytext" id="writing-13-132_SYLLABUS"><p class="notice jy-both">NOTE: Where it is feasible</p><p class="normal">Syllabus</p><p>Petitioner Riley was stopped for a traffic violation. An officer <em>searched</em> the phone in his pocket.</p><p>Held: The police generally may not, without a warrant, search digital information on a cell phone.</p></div>
<hr/><a href="#writing-ZS" id="writing-13-132_OPINION_3"><strong>TOP</strong></a><h2>Opinion</h2><div class="bodytext"><p class="scusnameplate jy-center">SUPREME COURT OF THE UNITED STATES</p><p>Chief Justice Roberts delivered the opinion of the Court.</p><p>Get a warrant.</p><p>It is so ordered.</p></div>
<hr/><a href="#writing-ZS" id="writing-13-132_CONCUR_4"><strong>TOP</strong></a><h2>Concurrence</h2><div class="bodytext"><p>Justice Alito, concurring in part.</p></div></div><div class="tab-pane">Other</div>`;
export const COURTS = JSON.stringify({ results: [{ caseName: "Doe v. <mark>Landlord</mark>", cluster_id: 77, absolute_url: "/opinion/77/doe-v-landlord/", dateFiled: "2003-02-01", court: "Court of Appeals of Texas", citation: ["99 S.W.3d 12"], opinions: [{ snippet: "The deposit was kept in bad faith." }] }, { caseName: "Bad", cluster_id: 5, absolute_url: "https://evil.example/", dateFiled: "2001-01-01" }] });
export const OPINION = JSON.stringify({ results: [{ type: "020lead", author_str: "Smith", html_with_citations: "<p>The tenant moved out.</p><p>The landlord must return the deposit.</p>" }] });

export const LEASE = `RESIDENTIAL LEASE AGREEMENT
This Agreement is made on January 5, 2027 between Sample Homes LLC and the Tenant. The rent is $1,450.00 per month, due on the first day of each month.
This Agreement shall automatically renew for successive one-year terms unless Tenant gives written notice at least 90 days before the end of the term.
Any dispute arising out of this Agreement shall be resolved by binding arbitration, and Tenant waives the right to a jury trial and to take part in a class action.
Landlord may enter the premises at any time without notice.
If Tenant ends the lease early, Tenant shall pay an early termination fee of $2,900.00 as liquidated damages.
Tenant shall indemnify and hold harmless Landlord from any and all claims.`;

/** What the native reader would send for one lookup. */
export function answer(kind, query) {
  const got = { code: CODE[query], rule: RULE, rules: RULES, supreme: SUPREME, slip: query === "13-132" ? RILEY : undefined, volume: VOLUME, courts: COURTS, opinion: OPINION,
    case: { "us:384:0436-01": MIRANDA, "us:60:0393-01": STURGIS, "us:60:0393-02": DRED }[query] }[kind];
  if (got === undefined) throw new Error(kind === "code" ? "Cornell's law library does not have that one." : "Harvard's case collection does not have that one.");
  return got;
}
