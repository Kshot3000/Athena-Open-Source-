// One finished work of each kind, for the Studio's tests and captures.
const done = piece => ({ covers: "", state: "done", ...piece });
export const SLIDES = Object.freeze({ id: "s", kind: "slides", brief: "make slides about how black holes form", title: "The Birth of Black Holes", subtitle: "From massive stars to points of no return", theme: "olympus", at: 1, source: "", pieces: [
  done({ heading: "What a black hole is", layout: "points", points: ["A place where gravity is so strong that light cannot leave", "Its edge is called the event horizon", "Most known ones formed from dead stars"], notes: "Start with the idea that a black hole is a place, not an object with a surface." }),
  done({ heading: "How a star becomes one", layout: "steps", points: ["Fuel runs out: The core stops making energy", "Core falls in: Gravity wins in under a second", "Outer layers fly off: This is the supernova", "A black hole is left: If the core is heavy enough"], notes: "Walk through the four steps slowly." }),
  done({ heading: "Two families", layout: "compare", left: { name: "Stellar", points: ["Left behind by single stars", "Found across our galaxy", "Tens of Suns at most, usually"] }, right: { name: "Supermassive", points: ["Millions to billions of Suns", "Sit at the centers of galaxies", "How they began is still debated"] }, notes: "Ask the class which kind is closer to us." }),
  done({ heading: "Ways we notice them", layout: "table", rows: [["What we see", "What it tells us"], ["Stars circling nothing", "Something heavy is there"], ["Hot glowing gas", "Matter is falling in"], ["Ripples in space", "Two of them merged"]], notes: "" }),
  done({ heading: "The thought to keep", layout: "idea", line: "A black hole is what remains when nothing is left to hold a star up.", notes: "Pause here before questions." }),
] });
export const DOCUMENT = Object.freeze({ id: "d", kind: "document", brief: "write a report on electric bikes for commuters", title: "Electric Bikes for City Commuters", subtitle: "What to weigh before you switch", theme: "", at: 2, source: "", pieces: [
  done({ heading: "Why people switch", blocks: [{ type: "p", text: "An electric bike makes a hilly or windy commute easier, and it does not wait in traffic the way a car does." }, { type: "ul", text: "No fuel to buy" }, { type: "ul", text: "Less sweat than a regular bike" }] }),
  done({ heading: "What to check first", blocks: [{ type: "p", text: "Look at the whole route, not only the bike." }, { type: "ol", text: "Is there a safe place to ride?" }, { type: "ol", text: "Can you lock it indoors?" }, { type: "table", rows: [["Question", "Why it matters"], ["Battery range", "It drops in the cold"], ["Weight", "Stairs are hard with a heavy bike"]] }] }),
] });
export const SHEET = Object.freeze({ id: "x", kind: "sheet", brief: "make a spreadsheet for deck materials", title: "Deck Materials", subtitle: "", theme: "", at: 3, source: "", pieces: [
  done({ heading: "", sheet: { rows: [["Material", "Quantity", "Unit price", "Cost"], ["Boards", "40", "12.50", ""], ["Screws, box", "3", "9", ""], ["Sealant", "", "28", ""]], formulas: [{ column: 3, left: 1, op: "*", right: 2 }] } }),
] });
