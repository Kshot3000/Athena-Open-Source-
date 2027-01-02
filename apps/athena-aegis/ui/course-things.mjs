// COURSE-3D-1: every course in Lessons has its own small thing
// (release/abilities/courses.py, and pieces the app has already). Pure, no DOM.
// A course she planned for the owner has none: it keeps its subject's sign.
const NEW = ["algebra", "geometry", "calculus", "statistics", "linear", "mechanics", "electricity", "waves", "relativity", "quantum-tools", "quantum-atoms", "quantum-computing", "organic", "biochem", "cells", "evolution", "plants", "brain", "stars", "cosmos", "rockets", "geology", "machines", "python", "javascript", "sql", "algorithms", "rust", "c", "ai", "ethics", "investing", "economics", "marketing", "drawing", "arthistory", "photo", "design", "guitar", "firstaid"];
const HAD = {
  arithmetic: "exact/abacus", heat: "plan/flame", "quantum-ideas": "signs/atom", "chem-basics": "deck/flask", genetics: "deck/dna", ecology: "toys/butterfly", anatomy: "deck/bone", medicine: "plan/care", nutrition: "toys/apple",
  solar: "deck/saturn", weather: "weather/storm", climate: "house/temperature", oceans: "music/wave", geography: "deck/globe", structures: "tunes/bridge", electronics: "food/battery", web: "toys/laptop", computing: "toys/computer", security: "house/lock",
  ancient: "deck/temple", middle: "tunes/castle", modern: "toys/train", century: "toys/airplane", usa: "tunes/flag", thinkers: "deck/omega", logic: "signs/addons", religions: "food/candle", psychology: "deck/mind", learning: "plan/cap", sociology: "toys/skyscraper",
  personal: "track/money", business: "plan/case", accounting: "signs/bills", law: "deck/gavel", government: "deck/capitol", world: "worlds/earth", theory: "signs/sounds", piano: "music/piano", musichistory: "toys/violin",
  writing: "track/journal", stories: "toys/dragon", speaking: "signs/wake", literature: "deck/book", cooking: "signs/cook", garden: "toys/flower", home: "plan/wrench", people: "signs/profiles",
};

/** The file of a course's thing under ui/assets, such as "courses/algebra", or "" when it has none. */
export function courseThing(id = "") {
  const tongue = /^speak-([a-z]{2})$/.exec(id)?.[1];
  return tongue ? `courses/${tongue}` : NEW.includes(id) ? `courses/${id.replace("-", "_")}` : Object.hasOwn(HAD, id) ? HAD[id] : "";
}
