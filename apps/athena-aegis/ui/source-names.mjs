/**
 * Who answered, for the line over an answer. Answers of the app itself, such
 * as a reminder, a sum or a file on this PC, do not come from her model and
 * say so. A name on that line is never a guess: it is stored with the answer.
 * Where the thing has a screen of its own, the name opens it.
 */
const NAMES = Object.freeze({
  memory: ["Memory · on this device", "nav-memory"],
  reminder: ["Reminder · on this device", "nav-reminders"],
  routine: ["Your routine · on this device", "nav-reminders"],
  ticks: ["Your checklist · on this device"],
  sayin: ["Phrases · on this device", "nav-translate"],
  exact: ["Worked out · on this device"],
  clock: ["Stopwatch · on this device"],
  chance: ["Picked by chance · on this device"],
  task: ["Task you taught her"],
  world: ["World · public sources", "nav-world"],
  now: ["Right now · public sources", "nav-now"],
  odds: ["Sports and odds · public sources", "nav-sports"],
  law: ["Law · public law sources", "nav-law"],
  markets: ["Markets · Yahoo Finance and Google News", "nav-markets"],
  studio: ["Studio · on this device", "nav-studio"],
  mail: ["Your email", "nav-mail"],
  calendar: ["Calendar", "nav-calendar"],
  list: ["Lists · on this device", "nav-lists"],
  photos: ["Photos · on this device", "nav-photos"],
  pdf: ["PDF pages · on this device", "nav-pdf"],
  scan: ["Scan papers · on this device", "nav-scan"],
  words: ["Dictionary · on this device", "nav-words"],
  guess: ["Guess the word · on this device", "nav-guess"],
  solitaire: ["Solitaire · on this device", "nav-solitaire"],
  family: ["Family tree · on this device", "nav-family"],
  flash: ["Flash cards · on this device", "nav-flash"],
  resume: ["Resume maker · on this device", "nav-resume"],
  scores: ["Score keeper · on this device", "nav-scores"],
  crossword: ["Crossword · on this device", "nav-crossword"],
  jigsaw: ["Jigsaw · on this device", "nav-jigsaw"],
  sudoku: ["Sudoku · on this device", "nav-sudoku"],
  kids: ["Kids' corner · on this device", "nav-kids"],
  coding: ["Coding blocks · on this device", "nav-coding"],
  books: ["Library · on this device", "nav-books"],
  password: ["Strong passwords · on this device", "nav-password"],
  songbook: ["Sheet music · on this device", "nav-songbook"],
  sheet: ["Spreadsheets · on this device", "nav-sheet"],
  collage: ["Photo collage · on this device", "nav-collage"],
  cards: ["Greeting cards · on this device", "nav-cards"],
  qr: ["QR codes · on this device", "nav-qr"],
  track: ["Keep track · on this device", "nav-track"],
  workout: ["Workouts · on this device", "nav-workout"],
  reps: ["Rep counter · on this device", "nav-reps"],
  tuner: ["Tuner · on this device", "nav-tuner"],
  recorder: ["Voice recorder · on this device", "nav-recorder"],
  metronome: ["Metronome · on this device", "nav-metronome"],
  translate: ["Translator · on this device", "nav-translate"],
  meeting: ["Meeting notes · on this device", "nav-meeting"],
  lesson: ["Lessons · on this device", "nav-lessons"],
  cook: ["Cook with me", "nav-cook"],
  pc: ["On this PC", "nav-pc"],
  job: ["Long job · on this device", "nav-jobs"],
  watch: ["Page watch", "nav-watch"],
  siteread: ["Pages of a website"],
  home: ["Your home", "nav-home"],
  addon: ["Add-ons · on this device", "nav-addons"],
  skill: ["Skills · on this device", "nav-skills"],
  workshop: ["Workshop · on this device", "nav-workshop"],
  site: ["Website · with your yes", "nav-sites"],
  last30: ["Last 30 days · public sources", "nav-pulse"],
});

/** [{ words, target }] behind one answer: what it came from, and the skill it was written with. `target` is the screen's own button, or "". */
export function sourceNames({ source, connection, skill } = {}) {
  const [words = "", target = ""] = source === "connection" ? [connection ? `Connection · ${connection}` : "Connections", "nav-links"] : Object.hasOwn(NAMES, source ?? "") ? NAMES[source] : [];
  return [{ words, target }, { words: typeof skill === "string" ? skill : "", target: "nav-skills" }].filter(name => name.words);
}
