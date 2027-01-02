/**
 * "What can you do?" is what most people ask first. The answer is a few things
 * to say, made from the screens this device and this person have, so it is
 * quick and never promises what is not here.
 *
 * SHORT-HELP-1: it once named all seventy at once, which nobody read and which
 * took minutes to hear. It now names seven from different corners. "What else
 * can you do?" goes on with what this chat has not heard yet, and "tell me everything you can do" is still the whole list.
 */
const ASKED = /^(?:(?:hey|hi|hello|ok|okay),? )?(?:athena,? )?(?:so,? )?(?:what (?:else )?(?:can|could) (?:you|athena) (?:do|help(?: me)? with)(?: for me)?|what are you able to do|what (?:are|is) (?:your|all your) (?:features|skills|abilities)|how can you help(?: me)?|what can i (?:ask|do with)(?: you)?|(?:show|tell) me what you can do|what are you capable of|help)$/i;
const EVERYTHING = /^(?:(?:please )?(?:tell|show) me (?:everything|all(?: the things)?) (?:that )?you can do|(?:what(?:'s| is|’s)|what are) (?:everything|all(?: the things)?) (?:that )?you can do|list (?:everything|all(?: the things)?|all (?:of )?your (?:features|skills|abilities)) ?(?:(?:that )?you can do)?|what are all (?:of )?your (?:features|skills|abilities))$/i;
export function parseHelpRequest(content) {
  const said = String(content ?? "").trim().replace(/\s+/g, " ").replace(/[.!?]+$/, "");
  if (EVERYTHING.test(said)) return { action: "help", all: true };
  if (ASKED.test(said)) return /\belse\b/i.test(said) ? { action: "help", more: true } : { action: "help" };
  return null;
}

/** [what, the screens it needs (any), what to say] */
const LINES = [
  ["Answer, write and explain", null, "help me write a short thank-you note"],
  ["Remember things and remind you", null, "remind me at 5 to call Sam"],
  ["Keep your shopping list and your to-dos", ["nav-lists"], "add milk to my shopping list"],
  ["Lead you through a workout or stretches, and show every move", ["nav-workout"], "give me a 7 minute workout"],
  ["Count your squats and push-ups through the camera", ["nav-reps"], "count my push-ups"],
  ["Keep track of spending, water, weight and a journal", ["nav-track"], "I spent 12 dollars on lunch"],
  ["Scan a letter or receipts with the camera into one clean PDF", ["nav-scan"], "scan a letter"],
  ["Combine PDFs, fill one in or sign it", ["nav-pdf"], "sign a PDF"],
  ["Cut a person, a pet or a thing out of a photo", ["nav-photos"], "remove the background from my photo"],
  ["Crop, turn, brighten or shrink a photo", ["nav-photos"], "crop my photo to a square"],
  ["Hide the faces in a photo before you share it", ["nav-photos"], "blur the faces in my photo"],
  ["Copy the text from a photo of a letter, a receipt or a sign", ["nav-photos"], "copy the text from a photo"],
  ["Open and change a Word file", ["nav-writer"], "open a Word file"],
  ["Open and change an Excel file", ["nav-sheet"], "open an Excel file"],
  ["Put your photos together in one picture", ["nav-collage"], "make a collage of my photos"],
  ["Make a poster, a flyer or a sign and print it", ["nav-poster"], "make a garage sale flyer"],
  ["Send files between your PC, your phone and other devices on your Wi-Fi", ["nav-near"], "send photos to my phone"],
  ["Make a calendar to hang on the wall, with your photos and birthdays", ["nav-wallcal"], "make me a calendar for next year"],
  ["Plan a room to scale, move the furniture and look at it in 3D", ["nav-roomplan"], "plan my living room, 12 by 14 feet"],
  ["Make a greeting card to send, or to print and fold", ["nav-cards"], "make a birthday card for my mom"],
  ["Make a QR code for your wifi, a link or a contact", ["nav-qr"], "make a QR code for my wifi"],
  ["Read a QR code or a barcode before you open it", ["nav-qr"], "scan a QR code"],
  ["Make a strong password you can remember", ["nav-password"], "make me a strong password"],
  ["Cook with you, one step at a time, hands free", ["nav-cook"], "cook pancakes with me"],
  ["Tell you what is going on in the world, on a live globe", ["nav-world"], "what's going on in the world?"],
  ["Look things up and write reports with sources", ["nav-jobs"], "research quiet fans and write me a report"],
  ["Make slides, documents and sheets", ["nav-studio"], "make slides about our garden"],
  ["Build small apps and games", ["nav-workshop"], "make me a tip calculator"],
  ["Watch a web page and tell you when it changes or the price drops", ["nav-watch"], "watch a page for me"],
  ["Use websites, and stop before anything is sent", ["nav-sites"], "compare prices for a kettle"],
  ["Find your files and tidy folders", ["nav-pc"], "find my tax files"],
  ["Answer over any other program, with one key", ["nav-anywhere"], "how do I ask you from another program?"],
  ["Correct, reword or explain text you selected in any program", ["nav-anywhere"], "how do I ask about text I selected?"],
  ["Type what you say into any program", ["nav-dictate"], "how do I dictate in Word?"],
  ["Stay ready by the clock when you close my window", ["nav-stay"], "stay ready when I close you"],
  ["Keep your calendar", ["nav-calendar"], "what's on my calendar tomorrow?"],
  ["Take meeting notes and translate between two people", ["nav-meeting"], "take meeting notes"],
  ["Record a voice note, and write down what you said", ["nav-recorder"], "record a voice note"],
  ["Take the noise out of a recording", ["nav-recorder"], "take the noise out of my last recording"],
  ["Tell you what a word means, or find a better one", ["nav-words"], "another word for happy"],
  ["Teach you something and check that it stuck", ["nav-lessons"], "teach me how the tides work"],
  ["Show you the stars, planets, molecules and graphs", ["nav-sky"], "show me the solar system"],
  ["Chart a stock or a coin, and say what it shows", ["nav-markets"], "show me a chart of bitcoin"],
  ["Explain the law, find court cases and check a contract", ["nav-law"], "can my landlord keep my deposit"],
  ["Play chess", ["nav-chess"], "let's play chess"],
  ["Hide a word for you to guess", ["nav-guess"], "play a word game"],
  ["Show who is favored in a game, and by how much", ["nav-sports"], "who is favored in the Lakers game?"],
  ["Find you a free book, and read it to you", ["nav-books"], "find me a book about the sea"],
  ["Learn with flash cards, a few a day", ["nav-flash"], "make flash cards about the planets"],
  ["Make your resume, as a PDF or for Word", ["nav-resume"], "help me make a resume"],
  ["Make an invoice, and remember who has paid", ["nav-invoice"], "make an invoice"],
  ["Keep the score on game night", ["nav-scores"], "keep score for Anna and Ben"],
  ["Give you a new crossword every day", ["nav-crossword"], "give me a crossword"],
  ["Make you a sudoku, and explain the next step", ["nav-sudoku"], "play sudoku"],
  ["Deal you a game of solitaire that can be won", ["nav-solitaire"], "play solitaire"],
  ["Grow your family tree, and tell you who is related how", ["nav-family"], "open my family tree"],
  ["Cut your own photo into a jigsaw puzzle", ["nav-jigsaw"], "make a jigsaw puzzle of my photo"],
  ["See the notes and words of a song, hear it, and print it", ["nav-songbook"], "sheet music for Amazing Grace"],
  ["Tune your guitar, ukulele or violin", ["nav-tuner"], "tune my guitar"],
  ["Let a wheel decide, for dinner or for who goes first", ["nav-wheel"], "spin the wheel: pizza or tacos"],
  ["Slow down a song without changing its key", ["nav-practice"], "slow down a song so I can learn it"],
  ["Roll your speech up the screen while you talk", ["nav-prompter"], "open the teleprompter"],
  ["Keep an eye on your bills, and tell you what is due and what they cost", ["nav-bills"], "what bills are due this week"],
  ["Keep up a habit with you, and count your days in a row", ["nav-habits"], "start a habit of reading every day"],
  ["Get free programs for painting, photos, video, sound and animation from their makers, on a Windows PC", ["nav-programs"], "get Krita"],
  ["Cut your own videos, join them, and add music or her voice, on a Windows PC", ["nav-movie"], "put music on my video"],
  ["Make a beat with drums, bass, chords and a tune, and save it as a sound file", ["nav-beats"], "make me a lo-fi beat"],
  ["Keep a steady beat while you practice", ["nav-metronome"], "metronome at 90"],
  ["Teach a child letters, numbers, shapes and drawing", ["nav-kids"], "teach my child the alphabet"],
  ["Teach a child to code with blocks", ["nav-coding"], "coding for kids"],
];
/** What is named first: one from each corner, what a newcomer can use the same minute. Then the rest, sorted so that every seven are a mix. */
const FIRST = ["Answer, write and explain", "Remember things and remind you", "Keep your shopping list and your to-dos", "Scan a letter or receipts with the camera into one clean PDF", "Cook with you, one step at a time, hands free",
  "Tell you what is going on in the world, on a live globe", "Make a greeting card to send, or to print and fold", "Show you the stars, planets, molecules and graphs", "Play chess"];
const FEW = 7, STEP = 11;
const ORDER = (() => {
  const first = FIRST.map(what => LINES.find(line => line[0] === what)), rest = LINES.filter(line => !first.includes(line));
  return [...first, ...Array.from({ length: STEP }, (_, from) => rest.filter((_, at) => at % STEP === from)).flat()];
})();

/** The picture of one of these lines: that of its tool (ui/assets/signs), or "". */
export const signOfLine = what => { const line = LINES.find(([name]) => name === what); return !line ? "" : line[1]?.[0].replace("nav-", "") ?? (/^Remember/.test(what) ? "reminders" : "write"); };

/**
 * @param told what she said in this chat so far, so "what else" never says a thing twice
 */
export function helpReply(tools, { child = false, more = false, all = false, told = "" } = {}) {
  const here = new Set(tools.map(tool => tool.target)), has = ([, needs]) => !needs || needs.some(target => here.has(target));
  const list = lines => lines.map(([what, , say]) => `- **${what}:** “${say}”`);
  if (all) return [child ? "Lots of things! You can say:" : "Quite a lot, and it stays on this device unless you ask for something online.", "", ...list(LINES.filter(has))].join("\n");
  const open = (more ? ORDER.filter(([, , say]) => !told.includes(`“${say}”`)) : ORDER).filter(has), lines = open.slice(0, FEW);
  if (!lines.length) return "That was all of it. You find everything under Explore, too.";
  const end = open.length > FEW ? "Ask “what else can you do?” and I go on." : "That was all of it.";
  return [child ? "Lots of things! You can say:" : more ? "You can also say:" : "Quite a lot, and it stays on this device unless you ask for something online. For example:", "", ...list(lines), "",
    child ? `${end} What would you like to start with?` : more ? `${end} Everything is under Explore, too.` : `${end} “Show me around” takes you through me, and everything is under Explore.`].join("\n");
}
