/**
 * PLAY-REAL-1: what can be worked out about music: scales, keys, the chords of a
 * key, what three notes make, strings, pitches and speeds. Worked out here because
 * a small model names a wrong note in every other key. No page, no sound.
 *
 * @returns {{ say: string, about?: object } | null} `about` is what the next short question goes on from
 */
import { chordAnswer, chordName, tuneById, TUNES } from "./instrument-source.mjs";
import { kept } from "./kept-pattern.mjs";
import { hertzOf } from "./tuner-pitch.mjs";
import { TUNINGS, letterOf } from "./tuner-source.mjs";

const LETTERS = "CDEFGAB", OF = [0, 2, 4, 5, 7, 9, 11];
const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10], HARMONIC = [0, 2, 3, 5, 7, 8, 11];
const list = names => names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
const an = name => /^[AEF](?![a-z])/.test(name) ? "an" : "a", up = text => text.charAt(0).toUpperCase() + text.slice(1);

/** "b flat", "F#", "eb" as { letter, off }, or null. */
function note(said) { const hit = /^([a-g])(?:[- ]?(sharp|flat|#|♯|b|♭))?$/i.exec(String(said ?? "").trim()); return hit && { letter: LETTERS.indexOf(hit[1].toUpperCase()), off: !hit[2] ? 0 : /sharp|#|♯/i.test(hit[2]) ? 1 : -1 }; }
const pitchOf = ({ letter, off }) => (OF[letter] + off + 12) % 12, written = ({ letter, off }) => LETTERS[letter] + (off > 0 ? "♯" : off < 0 ? "♭" : "");
const NOTE = "([a-g])((?:[- ]?(?:sharp|flat|#|♯|♭))|b(?![a-z]))?";
const said = (letter, turn) => note(`${letter}${turn ? ` ${turn.replace(/^[- ]/, "")}` : ""}`.replace(/ ([#♯♭b])$/, "$1"));
/** Seven notes on seven letters, or null when one of them would need two signs. */
function spelled(root, steps) { const base = OF[root.letter] + root.off, out = steps.map((step, i) => { const letter = (root.letter + i) % 7, off = ((base + step - OF[letter]) % 12 + 18) % 12 - 6; return Math.abs(off) > 1 ? null : { letter, off }; }); return out.includes(null) ? null : out; }
/** The same key under its plainer name: nobody plays in G sharp major. */
function keyOf(root, minor) {
  const steps = minor ? MINOR : MAJOR, own = spelled(root, steps), other = [0, 1, 2, 3, 4, 5, 6].flatMap(letter => [-1, 0, 1].map(off => ({ letter, off }))).filter(each => pitchOf(each) === pitchOf(root) && spelled(each, steps));
  const signs = each => spelled(each, steps).filter(({ off }) => off).length, best = other.sort((a, b) => signs(a) - signs(b))[0]; return own && signs(own[0]) <= signs(best) + 2 ? own : spelled(best, steps);
}
const keyName = (notes, minor) => `${written(notes[0])} ${minor ? "minor" : "major"}`;

// ---- scales and keys ----
const SORTS = [[/minor pentatonic/, "minor pentatonic", true, [0, 2, 3, 4, 6]], [/pentatonic/, "major pentatonic", false, [0, 1, 2, 4, 5]], [/blues/, "blues", true, null], [/harmonic minor/, "harmonic minor", true, [0, 1, 2, 3, 4, 5, 6]], [/\b(?:natural )?min(?:or)?\b/, "minor", true, [0, 1, 2, 3, 4, 5, 6]], [/^/, "major", false, [0, 1, 2, 3, 4, 5, 6]]];
function scale(root, kind) {
  const [, name, minor, picks] = SORTS.find(([form]) => form.test(kind)), notes = keyOf(root, minor); let out;
  if (name === "blues") { const fifth = notes[4]; out = [notes[0], notes[2], notes[3], { ...fifth, off: fifth.off - 1 }, fifth, notes[6]]; if (out[3].off < -1) out[3] = { letter: notes[3].letter, off: notes[3].off + 1 }; }
  else { const all = name === "harmonic minor" ? spelled(notes[0], HARMONIC) ?? notes : notes; out = picks.map(i => all[i]); }
  const signs = notes.filter(({ off }) => off), what = signs[0]?.off > 0 ? "sharp" : "flat", plain = name === "major" || name === "minor";
  return { say: `The **${written(notes[0])} ${name}** scale is ${list([...out, out[0]].map(written))}.${plain ? signs.length ? ` It has ${signs.length} ${what}${signs.length > 1 ? "s" : ""}: ${list(signs.map(written))}.` : " It has no sharps or flats, so on a piano it is all white keys." : ""}`, about: { scale: written(notes[0]), kind: name } };
}
function chordsOf(root, minor) {
  const notes = keyOf(root, minor), marks = minor ? ["m", "°", "", "m", "m", "", ""] : ["", "m", "m", "", "", "m", "°"], names = notes.map((each, i) => written(each) + marks[i].replace("°", " dim"));
  const four = minor ? [0, 5, 2, 6] : [0, 4, 5, 3];
  return { say: `In **${keyName(notes, minor)}** the chords are ${list(names)}. The four that most songs use: **${four.map(i => names[i]).join(", ")}**. Play them in that order, four beats each.`, about: { key: written(notes[0]), minor, chords: names } };
}

// ---- strings ----
const KINDS = [["bass", /\bbass(?: guitar)?\b/], ["ukulele", /\b(?:uk[ue]lele|uke|ukelele)\b/], ["violin", /\b(?:violin|fiddle)\b/], ["viola", /\bviola\b/], ["cello", /\bcello\b/], ["banjo", /\bbanjo\b/], ["mandolin", /\bmandolin\b/], ["guitar", /\bguitar\b/]];
const WORDS = { guitar: "Every Amateur Does Get Better Eventually", ukulele: "Good Cooks Eat A lot" };
export const instrumentIn = text => KINDS.find(([, form]) => form.test(text))?.[0] ?? "";
const TWELVE = "A 12-string guitar has six pairs, tuned like a six-string: E, A, D, G, B, E. In the four lower pairs (E, A, D, G) the thin string is one octave higher; in the two upper pairs both sound the same.";
function strings(id) {
  const kind = TUNINGS.find(each => each.id === id); if (!kind?.strings) return null; const names = kind.strings.map(pitch => letterOf(pitch, kind.flats)), from = ["ukulele", "banjo"].includes(id) ? "from the string nearest your face" : "from the thickest string to the thinnest";
  return { say: `The strings of a ${kind.name.toLowerCase()} are **${names.join(" ")}**, ${from}.${WORDS[id] ? ` To remember: ${WORDS[id]}.` : ""} Say “tune my ${kind.name.toLowerCase()}”, and I listen while you turn.`, about: { strings: id } };
}
const TUNED = [[/drop[- ]?d/, "Drop D", "D A D G B E", "Only the thickest string changes: turn it down from E until it sounds like the D string, one octave lower", "drop D"], [/half[- ](?:a )?step|e ?flat|\beb\b/, "Half a step down", "E♭ A♭ D♭ G♭ B♭ E♭", "Every string is half a step lower, which is easier to sing to", "a half step down"],
  [/open g/, "Open G", "D G D G B D", "Three strings go down by a whole step: both E strings to D, and the A string to G. Strummed with no finger down, it is a G chord"], [/open d/, "Open D", "D A D F♯ A D", "Strummed with no finger down, it is a D chord"], [/open e/, "Open E", "E B E G♯ B E", "Strummed with no finger down, it is an E chord. It pulls hard on the strings, so many people tune to open D and put a capo on the second fret"], [/dadgad/, "DADGAD", "D A D G A D", "The two E strings and the B string go down by a whole step"],
  [/^(?!.*\bopen\b)/, "Standard tuning", "E A D G B E", "That is how nearly every guitar is tuned", "standard"]];

// ---- pitches ----
function toned(letter, turn, octave) { const one = said(letter, turn), number = octave === undefined ? 4 : Number(octave); return 12 * (number + 1) + OF[one.letter] + one.off; }
const hertz = pitch => { const value = hertzOf(pitch); return value.toFixed(value < 1000 ? 2 : 1).replace(/\.?0+$/, ""); };
export const pitchNamed = text => { const hit = kept(`^(?:an? |the )?(?:(low|high|middle|open) )?${NOTE} ?([0-8])?(?: (?:note|string|440|(?:at )?440(?: ?hz)?))?$`, "i").exec(text); if (!hit) return null; const octave = hit[4] ?? (hit[1] === "high" ? 5 : hit[1] === "low" ? 3 : 4); return { pitch: toned(hit[2], hit[3], octave), name: written(said(hit[2], hit[3])), low: hit[1]?.toLowerCase() === "low", high: hit[1]?.toLowerCase() === "high" }; };

// ---- speeds ----
const PACES = [["a march", /\bmarch/, 120, "about 120, one step on each beat"], ["a waltz", /\bwaltz/, 150, "a quick one about 180, a slow one about 90, always three beats to the bar"], ["hip hop", /\bhip[- ]?hop|\brap\b/, 90, "mostly 80 to 100"], ["trap", /\btrap\b/, 140, "mostly 130 to 150"], ["house", /\bhouse\b|\bedm\b|\bdance\b|\bclub\b/, 124, "mostly 120 to 130"], ["disco", /\bdisco\b/, 118, "mostly 110 to 125"], ["rock", /\brock\b/, 120, "mostly 110 to 140"], ["pop", /\bpop\b/, 115, "mostly 100 to 130"], ["reggae", /\breggae\b(?!ton)/, 75, "mostly 60 to 90"], ["reggaeton", /\breggaeton\b/, 92, "mostly 88 to 100"], ["country", /\bcountry\b/, 110, "anything from 80 to 140"], ["a ballad", /\bballad|\bslow song/, 70, "mostly 60 to 80"], ["techno", /\btechno\b/, 130, "mostly 125 to 140"], ["drum and bass", /\bdrum (?:and|n) bass\b|\bdnb\b/, 174, "about 170 to 180"], ["lo-fi", /\blo-?fi\b/, 78, "mostly 70 to 90"], ["jogging", /\b(?:jog|run)(?:ging|ning)?\b/, 160, "about 150 to 170 steps a minute for most people"], ["walking", /\bwalk(?:ing)?\b/, 110, "about 100 to 120 steps a minute"], ["CPR", /\bcpr\b|\bchest compressions?\b/, 110, "100 to 120 pushes a minute"]];
const ITALIAN = [["largo", "40 to 60", "very slow and broad", 50], ["adagio", "66 to 76", "slow and calm", 70], ["andante", "76 to 108", "at a walking pace", 92], ["moderato", "108 to 120", "at a medium pace", 112], ["allegretto", "112 to 120", "fairly quick", 116], ["allegro", "120 to 168", "fast and lively", 138], ["vivace", "156 to 176", "lively and very quick", 166], ["presto", "168 to 200", "very fast", 180]];
const TIMES = { "4/4": ["four", "Count ONE two three four. Nearly every pop song goes like that, and sheet music often writes a C for it."], "3/4": ["three", "Count ONE two three, as in a waltz. Amazing Grace and Silent Night go like that."], "2/4": ["two", "Count ONE two, as in a march or a polka."], "6/8": ["six short", "Count ONE two three FOUR five six. It rocks, like a lullaby."], "5/4": ["five", "Count ONE two three FOUR five. Take Five is the famous one."], "7/8": ["seven short", "Most people count it as two, two and three."], "12/8": ["twelve short", "They come in four groups of three, as in a slow blues."] };

// ---- chords: what these notes make, and shapes for the ukulele ----
const UKE = { C: "0003", D: "2220", E: "4442", F: "2010", G: "0232", A: "2100", B: "4322", "B♭": "3211", "E♭": "0331", "A♭": "5343", Cm: "0333", Dm: "2210", Em: "0432", Fm: "1013", Gm: "0231", Am: "2000", Bm: "4222", "F♯m": "2120", "C♯m": "1104", C7: "0001", D7: "2223", E7: "1202", F7: "2313", G7: "0212", A7: "0100", B7: "2322" };
const EASIER = { "F major": "x x 3 2 1 1", "B major": "x x 4 4 4 2", "B minor": "x x 4 4 3 2", "C minor": "x x 5 5 4 3", "F minor": "x x 3 1 1 1", "G minor": "x x 5 3 3 3", "B♭ major": "x x 3 3 3 1", "C major": "x x 2 0 1 0", "G major": "x x 0 0 0 3" };
export const SHAPED = Object.freeze({ UKE, EASIER });
const CHORD = `${NOTE} ?(major|minor|maj|min|m)?[- ]?(7|7th|seven|seventh)?`, ON = "(?:guitar|piano|keyboard|uk[ue]lele|uke|ukelele)";
function shaped(hit, on) {
  const [, letter, turn, sort, seven] = hit, minor = /^m(?:in|inor)?$/i.test(sort ?? ""), root = said(letter, turn), name = `${written(root)}${minor ? "m" : ""}${seven ? "7" : ""}`, whole = `${written(root)} ${minor ? "minor" : "major"}${seven ? " seventh" : ""}`;
  if (/uk|uke/.test(on)) { const shape = UKE[name]; return shape ? { say: `**${name}** on a ukulele: **${[...shape].join(", ")}**, from the string nearest your face to the one nearest the floor (G C E A). A number is the fret, 0 an open string.`, about: { chord: whole, on: "ukulele" } } : null; }
  // A plain "seventh" is the dominant one; "major seventh" has its own sound.
  const answer = chordAnswer(`${written(root)} ${minor ? "minor " : seven ? sort ? "major " : "" : "major "}${seven ? "7 " : ""}chord${on ? ` on ${on === "keyboard" ? "piano" : on}` : ""}`.replace("♯", " sharp").replace("♭", " flat")); return answer ? { say: answer, about: { chord: whole, on: on || "" } } : null;
}

const LEAD = /^(?:(?:hey|hi|ok|okay|so|and|um|well|please|athena)[, ]+)*(?:(?:can|could|would|will) you (?:please )?)?(?:(?:tell|show|teach|give) me )?/;
/** @param about what the answer before was about */
export function musicFacts(content, about = null) {
  const raw = String(content ?? "").replace(/[’‘]/g, "'").replace(/\s+/g, " ").trim(); if (!raw || raw.length > 120) return null;
  const whole = raw.toLowerCase().replace(/[?.!\s]+$/, "").replace(/ (?:please|for me|again)$/, ""), text = whole.replace(LEAD, "").trim(); let m; const is = form => m = kept(`^(?:${form})$`).exec(text);
  // ---- scales and keys ----
  const SORT = "(major pentatonic|minor pentatonic|pentatonic|harmonic minor|natural minor|major|minor|maj|min|blues)";
  if (is(`(?:what(?:'s|s| is| are)?|which|how do (?:i|you) play|play|the|name|list)?(?: (?:the )?notes (?:are |is )?(?:in|of|for|on))?(?: the| an| a)? ?${NOTE} ?${SORT}? scale(?: on (?:the |a )?${ON})?(?: notes)?|(?:the )?${NOTE} ?(major pentatonic|minor pentatonic|pentatonic|harmonic minor)`) && (m[4] || m[3] || m[2] || m[1] !== "a" || /\ban? a\b|\bthe a\b/.test(text))) return scale(said(m[1] ?? m[4], m[2] ?? m[5]), m[3] ?? m[6] ?? "major");
  if (is(`(?:what|which|the) notes (?:are |is )?(?:in|of) (?:the )?key of ${NOTE}(?: (major|minor))?|(?:what|which) (?:sharps|flats|sharps (?:and|or) flats) (?:are |does )?(?:in |of )?(?:the )?(?:key of )?${NOTE}(?: (major|minor))?(?: have)?`)) return scale(said(m[1] ?? m[4], m[2] ?? m[5]), m[3] ?? m[6] ?? "major");
  if (is(`(?:what(?:'s| are)?|which)?(?: the)? ?(?:good |basic |main |common |easy )?chords (?:are |is )?(?:in|of|for) (?:the )?(?:key of )?${NOTE} ?(major|minor)?|(?:what|which) chords (?:go|sound good|fit|work)(?: well| good| nicely)? with (?:an? |the )?${NOTE} ?(major|minor|m)?(?: chord)?|(?:a |an )?(?:good |simple |easy )?chord progression in (?:the key of )?${NOTE} ?(major|minor)?`)) { const at = m[1] ? 1 : m[4] ? 4 : 7; return chordsOf(said(m[at], m[at + 1]), /^m(?:inor)?$/.test(m[at + 2] ?? "")); }
  if (about?.scale && is(`(?:what about |how about |now )?(?:the |in )?${NOTE} ?${SORT}?(?: scale| one)?`)) return scale(said(m[1], m[2]), m[3] ?? about.kind);
  if (about?.scale && is(`(?:what about |how about |and )?(?:the )?${SORT}(?: (?:scale|one))?`)) { const root = note(about.scale.replace("♯", "#").replace("♭", "b")); return scale(root, m[1]); }
  if (about?.scale && is("(?:(?:what|which)(?: (?:are|about))? )?(?:the )?chords(?: (?:go with|fit|are in) (?:it|that))?(?: in (?:it|that(?: key)?))?")) return chordsOf(note(about.scale.replace("♯", "#").replace("♭", "b")), /min|blues/.test(about.kind));
  if (about?.key && is(`(?:what about |how about )?(?:the |in |key of )*${NOTE} ?(major|minor)?`)) return chordsOf(said(m[1], m[2]), m[3] ? m[3] === "minor" : about.minor);
  // ---- three notes make a chord ----
  if (m = /^(?:what|which)(?:'s| is| does)?(?: the)? chord (?:is|has|uses|do|are|with)?(?: the)?(?: notes)? ?((?:[a-g](?: ?(?:sharp|flat|#|♯|♭)|b(?=[ ,]|$))?(?:,? and |, ?| |-|$)){3,5})(?: make| together)?$|^what (?:chord )?(?:do|does) ((?:[a-g](?: ?(?:sharp|flat|#|♯|♭))?(?:,? and |, ?| |-|$)){3,5}) ?make(?: together)?$/.exec(text)) {
    const names = [...(m[1] ?? m[2]).replace(/\band\b/g, " ").matchAll(/([a-g])((?: ?(?:sharp|flat|#|♯|♭))|b(?=[ ,-]|$))?/g)].map(hit => said(hit[1], hit[2])), pitches = []; for (const each of names) { let pitch = 48 + pitchOf(each); while (pitch <= (pitches.at(-1) ?? 0)) pitch += 12; pitches.push(pitch); }
    const found = chordName(pitches); return { say: found ? `${list(names.map(written))} together are ${an(found)} **${found}** chord.` : `${list(names.map(written))} together are no everyday chord. Open the piano and press them: it names every chord it knows while it sounds.`, ...(found && { about: { chord: found, on: "" } }) };
  }
  // ---- a chord on an instrument ----
  if (is(`(?:how (?:do|can) (?:i|you) play |how to play |what(?:'s| is) |play )?(?:an? |the )?(${ON}) ${CHORD}(?: chord)?|(?:how (?:do|can) (?:i|you) play |how to play |what(?:'s| is) |play )?(?:an? |the )?${CHORD} (${ON}) chord|(?:how (?:do|can) (?:i|you) play |how to play |what(?:'s| is| about) |and )(?:an? |the )?(?:chord (?:of )?)?${CHORD}(?: chord)? on (?:the |a |my )?(${ON})|${CHORD} chord (?:on|for) (?:the |a |my )?(${ON})|([a-g])(#|b|♯|♭)?(m(?:aj)?)(7)? on (?:the |a |my )?(${ON})`)) {
    const from = m[1] ? 2 : [6, 11, 16, 21].find(at => m[at]), one = shaped([null, ...m.slice(from, from + 4)], m[1] ?? m[from + 4]); if (one) return one;
  }
  if (about?.chord) {
    const root = /^([A-G])([♯♭]?) (major|minor)(?: seventh)?$/.exec(about.chord), again = on => shaped([null, root[1], root[2], root[3] === "minor" ? "minor" : about.chord.includes("seventh") ? "" : "major", about.chord.includes("seventh") ? "7" : ""], on);
    if (root && is(`(?:how (?:do|can|would) (?:i|you) (?:play|do) (?:it|that|this) |play (?:it|that) |what about |how about |now |and )?(?:on |for )?(?:the |a |my )?(${ON})`)) { const one = again(m[1]); if (one) return one; }
    if (root && /\b(?:easier|too hard|simpler|can't (?:do|reach|play)|hurts|without (?:the |a )?barre?)\b/.test(text) && text.length < 70) { const shape = EASIER[about.chord]; if (shape) return { say: `An easier **${about.chord}** on the guitar: **${shape.split(" ").join(", ")}**, from the thickest string to the thinnest. An x is a string you leave out. It sounds thinner and is right all the same.`, about }; if (about.on !== "piano") return { say: `That is the easiest way to play ${about.chord} that I know. Press close to the metal fret, with the tips of your fingers, and strum slowly to hear which string buzzes.`, about }; }
    if (is(`(?:what about |how about |now |and |show me )*(?:an? |the )?${CHORD}(?: chord)?`)) { const one = shaped(m, about.on); if (one) return one; }
  }
  if (!about?.chord && /\b(?:too hard|(?:can't|cannot|can not) (?:play|do|reach)|easier|easy way|simpler|hurts)\b/.test(text) && (m = kept(`\\b${CHORD}(?: chord)?\\b`).exec(text.replace(/\b(?:an?|i|is|for me|can't|there)\b/g, " ").replace(/\s+/g, " "))) && /\bchord\b/.test(text)) { const whole = `${written(said(m[1], m[2]))} ${/^m(?:in|inor)?$/.test(m[3] ?? "") ? "minor" : "major"}`, shape = EASIER[whole]; if (shape) return { say: `An easier **${whole}** on the guitar: **${shape.split(" ").join(", ")}**, from the thickest string to the thinnest. An x is a string you leave out. It sounds thinner and is right all the same.`, about: { chord: whole, on: "guitar" } }; }
  if ((m = kept(`^(?:what(?:'s| is)|play|show) (?:an? |the )?([a-g])(#|b|♯|♭)?(m(?:aj|in)?)(7)?$`).exec(text)) && (m[4] || m[2])) { const one = shaped(m, ""); if (one) return one; }
  const known = /\bchords?\b/.test(text) ? chordAnswer(raw) : null, called = known && /\*\*(.+?)\*\* chord/.exec(known)?.[1];
  if (called) return { say: known, about: { chord: called, on: /\bguitar\b/.test(text) ? "guitar" : /\b(?:piano|keyboard)\b/.test(text) ? "piano" : "" } };
  // ---- strings and tunings ----
  const kind = instrumentIn(text);
  if (/\b(?:12|twelve)[- ]?strings?\b/.test(text) && /\bguitar\b/.test(text) && /\b(?:tun|strings are|notes)/.test(text)) return { say: `${TWELVE} Say “tune my guitar”: the tuner hears each string by itself.`, about: { strings: "guitar" } };
  if (kind && is(`(?:(?:what|which)(?:'s| are| is)? |name |list )?(?:the )?(?:names of (?:the )?|notes (?:of|on|for) (?:the )?|open )?strings?(?: names| notes)? (?:(?:are )?(?:on|of|for) )?(?:an? |the |my )?.{3,20}(?: called| tuned to)?|.{0,8}(?:${kind})(?: guitar)? strings?(?: names| notes| order)?|(?:what (?:is|are) )?(?:an? |the |my )?.{0,8}(?:${kind})(?: strings?)? tuned to|what (?:is|are) (?:an? |the |my )?(?:${kind})(?: strings)? tuned (?:to|in)|(?:what(?:'s| is) )?(?:the )?(?:standard )?(?:${kind}) tuning|what notes (?:is|are) (?:an? |the |my )?(?:${kind})(?: strings)? tuned to|what (?:notes|strings) does (?:an? |the |my )?(?:${kind}) have`) && !/\b(?:buy|change|broke|broken|break|replace|new|best|brand|restring|how (?:often|long|much)|put on)\b/.test(text)) return strings(kind);
  if (about?.strings && (m = /^(?:what about |how about |and )?(?:an? |the |my )?([a-z]+(?: guitar)?)(?: strings)?$/.exec(text)) && instrumentIn(m[1])) return strings(instrumentIn(m[1]));
  if (is("(?:what(?:'s| is| are)|explain|how do (?:i|you) (?:tune (?:to|in|a guitar (?:to|in))|get (?:to|into)))? ?(?:the )?(standard(?: guitar)? tuning|drop[- ]?d(?: tuning)?|open [gde](?: tuning)?|dadgad(?: tuning)?|(?:a )?half[- ](?:a )?step down(?: tuning)?|e ?flat tuning|eb tuning)(?: (?:mean|notes|on (?:a |the )?guitar))*") && (/^(?:what|explain|how)|^open|dadgad| notes$/.test(text) || about?.strings)) {
    const [, name, notes, why, ask] = TUNED.find(([form]) => form.test(m[1])); return { say: `**${name}** is **${notes}**, from the thickest string to the thinnest. ${why}.${ask ? ` Say “tune my guitar to ${ask === "standard" ? "standard tuning" : ask}”, and I listen.` : " For the notes my guitar page doesn't have, say “what note is this”: I name the one you play."}`, about: { strings: "guitar" } };
  }
  // ---- pitches ----
  if (is(`(?:(?:what|which)(?:'s| is)?(?: the)? |the )?(?:frequency|pitch|hertz|hz)(?: (?:is|of|for))*(?: the note)? (?:(middle|concert) )?${NOTE} ?([0-8])?|how many (?:hertz|hz) (?:is|are) (?:(middle|concert) )?${NOTE} ?([0-8])?`)) { const at = m[2] ? 1 : 5, pitch = toned(m[at + 1], m[at + 2], m[at + 3]); return { say: `${m[at] === "middle" ? "Middle " : ""}${written(said(m[at + 1], m[at + 2]))}${m[at] ? "" : m[at + 3] ?? 4} is **${hertz(pitch)} Hz**${pitch === 69 ? ", the note orchestras tune to" : ", when A4 is tuned to 440"}.` }; }
  if (is("what(?:'s| is)(?: the)? (?:concert|standard) pitch(?: in music)?")) return { say: "**Concert pitch** is the agreement that the A above middle C sounds at 440 Hz, so that everybody's instruments fit together. Some orchestras tune a little higher, to 442. Say “give me an A 440” to hear it." };
  if (m = /^(?:what|which)(?:'s| is)? ?(?:the )?note (?:is|has|at|of)? ?(\d{2,5}(?:\.\d+)?) ?(?:hz|hertz)$/.exec(text)) { const value = Number(m[1]), exact = 69 + 12 * Math.log2(value / 440), near = Math.round(exact), off = Math.round((exact - near) * 100); if (near < 12 || near > 127) return null; return { say: `${m[1]} Hz is ${off ? "nearest to " : ""}**${letterOf(near)}${Math.floor(near / 12) - 1}**${near === 69 && !off ? ", the note orchestras tune to" : ""}${off ? `, ${Math.abs(off)} cents ${off > 0 ? "higher" : "lower"} (a hundred cents are one key on a piano)` : ""}.` }; }
  if (is("where(?:'s| is| do i find) (?:the )?middle c(?: on (?:the |a |my )?(?:piano|keyboard))?|how do i find middle c(?: on (?:the |a |my )?(?:piano|keyboard))?|what(?:'s| is) middle c")) return { say: "**Middle C** is the white key just left of a pair of black keys, in the middle of the piano, usually right under the maker's name. On sheet music it sits on its own short line between the two staves. Say “open the piano”, and every key you press shows its name.", about: { notes: true } };
  if (is("what(?:'s| are| is)(?: the names? of)? (?:the )?black keys?(?: (?:called|names))?(?: on (?:the |a )?(?:piano|keyboard))?(?: called)?|(?:the )?names of the black keys(?: on (?:the |a )?piano)?")) return { say: "The black keys are the **sharps and flats**, and each has two names: C♯ or D♭, D♯ or E♭, F♯ or G♭, G♯ or A♭, A♯ or B♭. Sharp is the next key to the right of a white one, flat the next to the left." };
  if (is(about ? "what(?:'s| is| does)?(?: an?| the)? (sharp|flat)(?: (?:sign|mean|note))*" : "what is an? (sharp)") || is("what(?:'s| is| does)?(?: an?| the)? (sharp|flat)(?: sign| symbol| note)?(?: (?:mean|do)(?: in music| on (?:a|the) (?:note|piano))?| in music)")) return { say: m[1] === "sharp" ? "A **sharp** (♯) makes a note half a step higher: on a piano, the very next key to the right, black or white. F♯ is the black key right of F. In front of the line, it counts for the whole song." : "A **flat** (♭) makes a note half a step lower: on a piano, the very next key to the left, black or white. B♭ is the black key left of B. In front of the line, it counts for the whole song." };
  if (is("(?:what|which)(?: notes)?(?: are| is)?(?: the)? (?:notes )?(?:on |of )?(?:the )?(?:lines|spaces|lines and spaces)(?: (?:on|of|in))? (?:the |a )?(treble|bass) (?:clef|staff)|(?:the )?(treble|bass) clef(?: notes| lines| lines and spaces)")) return { say: (m[1] ?? m[2]) === "bass" ? "**Bass clef**, from the bottom up: the lines are G B D F A (Good Boys Do Fine Always), the spaces A C E G (All Cows Eat Grass)." : "**Treble clef**, from the bottom up: the lines are E G B D F (Every Good Boy Does Fine), the spaces F A C E, which spells a word." };
  if (is("how (?:do|can) (?:i|you|we) (?:read|understand|learn (?:to read )?)(?: the)? ?(?:sheet music|music notes|musical notes|notes on a staff|music|notes)|how to read (?:sheet music|music|music notes|notes)|(?:teach me|help me|i want to learn|learn)(?: how)? to read (?:sheet )?music|to read (?:sheet )?music")) return { say: "The higher a note sits, the higher it sounds. In the treble clef the **lines** are E G B D F from the bottom up (Every Good Boy Does Fine), and the **spaces** are F A C E. A filled note with a stem lasts one beat, a hollow one with a stem two, and a hollow one without a stem four.\n\nThe quickest way is with a song you know. Say “sheet music for Ode to Joy”, then “show the note names”.", about: { notes: true } };
  // ---- time and speed ----
  if (m = /^how many beats (?:are |are there |does )?(?:in|per|to) (?:a |one |the )?(waltz|march|bar|measure|polka|tango)(?: have)?$|^how many beats does (?:a )?(waltz|march|polka|tango) have$/.exec(text)) { const what = m[1] ?? m[2]; return { say: what === "waltz" ? "A waltz has **three**: ONE two three. Say “metronome in 3/4” to hear it." : what === "march" || what === "polka" ? `A ${what} has **two**: ONE two. Say “metronome in 2/4” to hear it.` : "Mostly **four**: ONE two three four. A waltz has three, a march two. The upper number at the start of the sheet music says it: in 3/4 it is three.", about: { bpm: 100 } }; }
  if (m = /^(?:what(?:'s| is| does)|explain)(?: a| the)? (\d{1,2}\/\d)(?: time)?(?: (?:mean|time(?: signature)?))*$/.exec(text)) { const time = TIMES[m[1]]; if (time) return { say: `**${m[1]}** has ${time[0]} beats in every bar. ${time[1]} Say “metronome in ${m[1]}” to hear it.`, about: { bpm: 100 } }; }
  if (/\b(?:tempo|bpm|beats? (?:per|a) minute|how fast|speed|pace)\b/.test(text) && /^(?:what|which|how)\b/.test(text) && !/\b(?:my|this|that|it|internet|typing|wind|computer|car|drive|driving|am i|did i|do i)\b/.test(text)) {
    const word = ITALIAN.find(([name]) => text.includes(name)); if (word) return { say: `**${word[0].charAt(0).toUpperCase()}${word[0].slice(1)}** is ${word[2]}: ${word[1]} beats a minute. Say “metronome ${word[3]}” to hear it.`, about: { bpm: word[3] } };
    const pace = PACES.find(([, form]) => form.test(text)); if (pace && (/\b(?:tempo|bpm|beats?)\b/.test(text) || /^(?:what|which) (?:speed|pace).*\b(?:metronome|song|beat|march|waltz|cpr)\b|^how fast (?:is|are|should) (?:a |an |the )?(?:march|waltz|hip|rap|trap|house|disco|ballad|techno|reggae|cpr)/.test(text))) return { say: `${up(pace[0])}: **${pace[3]}**. Say “metronome ${pace[2]}” to hear it.`, about: { bpm: pace[2] } };
  }
  if (is("what(?:'s| is| does) (?:a |the )?bpm(?: mean| stand for)?")) return { say: "**BPM** means beats per minute: how fast music goes. 60 is one beat a second, and most pop songs are between 100 and 130. Say “metronome 60” to hear it.", about: { bpm: 60 } };
  if (is("(?:what(?:'s| is| does)|explain)(?: a| an| the)? (largo|adagio|andante|moderato|allegretto|allegro|vivace|presto)(?: (?:mean|in music|tempo))*")) { const word = ITALIAN.find(([name]) => name === m[1]); return { say: `**${up(word[0])}** is Italian for ${word[2]}: ${word[1]} beats a minute. Say “metronome ${word[3]}” to hear it.`, about: { bpm: word[3] } }; }
  if (m = /^(?:what|which) key (?:is|are) (.{3,40}?)(?: (?:in|played in|written in))?$/.exec(text)) { const tune = TUNES.find(each => each.words.test(m[1])); if (tune) { const last = tune.chords.trim().split(/\s+/).at(-1).replace(/^\d+/, ""); return { say: `As I play it, **${tune.name}** is in ${last.endsWith("m") ? `${last.slice(0, -1)} minor` : `${last} major`}. Any key works: pick the one that suits your voice.`, about: { tune: tune.id } }; } }
  return null;
}
export const tuneName = id => tuneById(id)?.name ?? "";
