// `line` is for people, `instructions` for the model. `formerly` is the name up to 0.1.3:
// old chats carry it, and people may still ask for it.
export const BUILTIN_SKILLS = [
  {id:"document", name:"Document reader", formerly:"Document analysis", sign:"app-read", line:"Answers from your document and shows the lines", instructions:"Answer using the supplied excerpts when excerpts were supplied. Cite the filename and line numbers for each material claim those excerpts support; never invent a filename or line number. If no excerpt was supplied, answer from knowledge plainly. If a source does not support a conclusion, say what evidence is missing."},
  {id:"compare", name:"Decision helper", formerly:"Decision brief", sign:"app-law", line:"Weighs the options and recommends one", instructions:"Summarize the decision, compare the options against the stated criteria, and identify tradeoffs. Label assumptions and give a recommendation with one reason it might change."},
  {id:"plan", name:"Step-by-step plan", formerly:"Project planning", sign:"app-list", line:"Turns a goal into steps and names the first one", instructions:"Turn the goal into milestones. For each milestone, give a deliverable, its dependency, and a concrete acceptance check. Identify the first action to take."},
  {id:"edit", name:"Writing editor", formerly:"Editorial pass", sign:"app-write", line:"Improves your writing and keeps its meaning", instructions:"Revise the supplied writing for the stated audience and tone. Keep factual claims and meaning intact, then flag any ambiguities that need the author's decision."},
  {id:"verify", name:"Claim check", formerly:"Evidence checklist", sign:"app-search", line:"Checks which claims have evidence behind them", instructions:"List the important claims in the supplied material. For each, give supporting evidence, conflicting evidence, and a concrete check to resolve uncertainty."},
  {id:"data", name:"List checker", formerly:"Data reconciliation", sign:"app-lists", line:"Compares two lists and shows what doesn't match", instructions:"Compare the supplied records. List missing entries, discrepancies, and how totals were calculated. Keep assumptions and unresolved items separate."},
  {id:"aegis", name:"Risk check", formerly:"Aegis risk review", sign:"app-privacy", line:"Looks for what could go wrong and how to prevent it", instructions:"Identify the assets, trust boundaries, likely failure modes, and observable warning signs. Prioritize practical mitigations and define when to escalate to a human."},
  {id:"review", name:"Code check", formerly:"Code quality review", sign:"app-workshop", line:"Finds mistakes in code and says how to fix them", instructions:"Review the supplied code for correctness, usability, and maintainability. Prioritize concrete findings, cite locations, propose fixes, and list regression tests."},
];
const encoder = new TextEncoder();
export const MAX_SKILL_BYTES = 6_000;
export const MAX_CUSTOM_SKILLS = 30;
const nonText = /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u;

export function normalizeSkill(name, instructions) {
  const label = name.trim();
  const body = instructions.trim();
  if (!label || label.length > 80 || /[\r\n]/.test(label) || nonText.test(label)) {
    throw new Error("Enter a skill name of up to 80 characters.");
  }
  if (!body || encoder.encode(body).length > MAX_SKILL_BYTES || nonText.test(body)) {
    throw new Error("Enter plain-text instructions up to 6,000 UTF-8 bytes.");
  }
  return {name:label, instructions:body};
}

export function importSkill(markdown, filename) {
  const text = markdown.replace(/^\ufeff/, "").replace(/\r\n?/g, "\n").trim();
  const frontMatter = text.match(/^---\n([\s\S]*?)\n---(?:\n|$)/);
  const declaredName = frontMatter?.[1].match(/^name:[ \t]*(.+)$/m)?.[1].trim().replace(/^(['"])(.*)\1$/, "$2");
  const heading = (frontMatter ? text.slice(frontMatter[0].length) : text).match(/^#\s+(.+)$/m)?.[1];
  return normalizeSkill(declaredName || heading || filename.replace(/\.md$/i, ""), frontMatter ? text.slice(frontMatter[0].length) : text);
}

export function readCustomSkills(raw) {
  try {
    const values = JSON.parse(raw || "[]");
    if (!Array.isArray(values)) return [];
    const skills = new Map();
    for (const value of values.slice(0, MAX_CUSTOM_SKILLS)) {
      if (typeof value?.id !== "string" || !/^custom-[\w-]+$/.test(value.id)) continue;
      if (typeof value.name !== "string" || typeof value.instructions !== "string") continue;
      try {
        skills.set(value.id, {id:value.id, ...normalizeSkill(value.name, value.instructions)});
      } catch {
        // A bad item does not prevent valid local skills from loading.
      }
    }
    return [...skills.values()];
  } catch {
    return [];
  }
}

/** What the model is told on every question while a skill is on. */
export const skillForModel = ({ name, instructions }) => `The owner chose the skill "${name}" for this chat. Work this way:\n${instructions}`;

/** The skill the open chat has on, or null. app.js holds it and says so here, for the Skills window. */
export const skillNow = { read: () => null };
/** Whether `skill` is the one a chat has on. */
export const sameSkill = (skill, on) => !!on && skill.instructions === on.instructions && [skill.name, skill.formerly].includes(on.name);

const plain = text => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const USE = /^(?:(?:please|can you|could you|athena) )*(?:use|start|turn on|switch on|switch to|apply) (?:the |my |your )?(.+?) skill(?: (?:please|now|here|for this|for this chat|in this chat))?$/u;
const STOP = /^(?:(?:please|can you|could you|athena) )*(?:stop using|stop|turn off|switch off|drop|remove|end) (?:the |my |your |this |that )?(?:(.+?) )?skill(?: (?:please|now))?$/u;
/**
 * "Use the decision helper skill", "stop using the skill".
 * @returns {{do:"use",skill:object}|{do:"stop"}|null} null when no skill goes by that name
 */
export function parseSkillRequest(text, skills = BUILTIN_SKILLS) {
  const said = plain(text), use = USE.exec(said), names = ({ name, formerly }) => [name, formerly].filter(Boolean).map(plain);
  if (use) {
    const skill = skills.find(skill => names(skill).includes(use[1])) ?? skills.find(skill => names(skill).some(name => name.startsWith(use[1] + " ")));
    return skill ? { do: "use", skill } : null;
  }
  const stop = STOP.exec(said);
  return stop && (!stop[1] || skills.some(skill => names(skill).includes(stop[1]))) ? { do: "stop" } : null;
}
