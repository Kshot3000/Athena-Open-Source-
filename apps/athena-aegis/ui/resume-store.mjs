/**
 * RESUME-1: what is written in the resume. One resume, kept on this device only
 * (`athena.resume.v1`). No DOM.
 */
export const RESUME_KEY = "athena.resume.v1";
/** The longest each text may be. A list is as long as `jobs` and `schools` say. */
export const LIMITS = Object.freeze({ line: 90, about: 900, did: 1600, list: 500, more: 900, jobs: 12, schools: 8 });
export const LINES = Object.freeze(["name", "title", "email", "phone", "place", "web"]);
const LONG = Object.freeze({ about: LIMITS.about, skills: LIMITS.list, languages: LIMITS.list, more: LIMITS.more });
const JOB = Object.freeze({ role: LIMITS.line, at: LIMITS.line, when: LIMITS.line, did: LIMITS.did }), SCHOOL = Object.freeze({ what: LIMITS.line, at: LIMITS.line, when: LIMITS.line });
export const LOOK_NAMES = Object.freeze(["modern", "classic", "bold"]);

const text = (value, most) => typeof value === "string" ? value.replace(/\r\n?/g, "\n").replace(/[^\P{C}\n\t]/gu, "").slice(0, most) : "";
const shaped = (shape, value) => Object.fromEntries(Object.entries(shape).map(([field, most]) => [field, text(value?.[field], most)]));
const list = (shape, most, value) => (Array.isArray(value) ? value : []).slice(0, most).map(one => shaped(shape, one));
const written = one => Object.values(one).some(value => value.trim());

export const newJob = () => shaped(JOB), newSchool = () => shaped(SCHOOL);
/** Whatever was kept, as a resume with every field in it. */
export const cleaned = value => ({
  ...Object.fromEntries(LINES.map(field => [field, text(value?.[field], LIMITS.line)])), ...shaped(LONG, value),
  jobs: list(JOB, LIMITS.jobs, value?.jobs), schools: list(SCHOOL, LIMITS.schools, value?.schools),
  look: LOOK_NAMES.includes(value?.look) ? value.look : LOOK_NAMES[0],
});
/** Nothing was written yet; a look alone is no resume. */
export const isEmpty = resume => ![...LINES, ...Object.keys(LONG)].some(field => resume[field].trim()) && !resume.jobs.some(written) && !resume.schools.some(written);

export function createResume({ storage = null } = {}) {
  let resume;
  try { resume = cleaned(JSON.parse(storage?.getItem(RESUME_KEY) ?? "null")); } catch { resume = cleaned(null); }
  return {
    get now() { return resume; },
    get begun() { return !isEmpty(resume); },
    /** False when there was no room to keep it. */
    keep(next) { resume = cleaned(next); try { if (isEmpty(resume)) storage?.removeItem(RESUME_KEY); else storage?.setItem(RESUME_KEY, JSON.stringify(resume)); return true; } catch { return false; } },
    forget() { resume = cleaned(null); try { storage?.removeItem(RESUME_KEY); } catch { /* nothing was kept */ } },
  };
}
