export const BUILTIN_SKILLS = [
  {id:"document", name:"Document analysis", instructions:"Answer using the supplied excerpts when excerpts were supplied. Cite the filename and line numbers for each material claim those excerpts support; never invent a filename or line number. If no excerpt was supplied, answer from knowledge plainly. If a source does not support a conclusion, say what evidence is missing."},
  {id:"compare", name:"Decision brief", instructions:"Summarize the decision, compare the options against the stated criteria, and identify tradeoffs. Label assumptions and give a recommendation with one reason it might change."},
  {id:"plan", name:"Project planning", instructions:"Turn the goal into milestones. For each milestone, give a deliverable, its dependency, and a concrete acceptance check. Identify the first action to take."},
  {id:"review", name:"Code quality review", instructions:"Review the supplied code for correctness, usability, and maintainability. Prioritize concrete findings, cite locations, propose fixes, and list regression tests."},
  {id:"aegis", name:"Aegis risk review", instructions:"Identify the assets, trust boundaries, likely failure modes, and observable warning signs. Prioritize practical mitigations and define when to escalate to a human."},
  {id:"data", name:"Data reconciliation", instructions:"Compare the supplied records. List missing entries, discrepancies, and how totals were calculated. Keep assumptions and unresolved items separate."},
  {id:"edit", name:"Editorial pass", instructions:"Revise the supplied writing for the stated audience and tone. Keep factual claims and meaning intact, then flag any ambiguities that need the author's decision."},
  {id:"verify", name:"Evidence checklist", instructions:"List the important claims in the supplied material. For each, give supporting evidence, conflicting evidence, and a concrete check to resolve uncertainty."},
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
