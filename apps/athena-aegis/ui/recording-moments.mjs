/**
 * JARVIS-WATCH-CHAT-1: what Athena read in a recording, and where.
 *
 * Asked about a call in chat, she uses the watch_recording tool: the
 * native side opens the transcript, ui/transcript-watch.mjs screens it
 * and picks the lines, and only those lines reach the model. This
 * module keeps where they were, so the answer can show them on the
 * recording's own timeline, and checks the times she gives against
 * the lines she was given. A time she did not read is called out.
 *
 * The recording stays in memory with its message. It is never written
 * to the kept conversations.
 */
import { parseTranscript, openTranscriptSlowly, findMoments, keyLines, formatTimestamp, parseTimestamp } from "./transcript-watch.mjs";

const SUMMARY = /^(?:(?:please|give|me|us|a|an|the|short|brief|quick|full|whole|entire|of|this|that|call|meeting|video|recording|transcript|summary|summari[sz]e|overview|recap|highlights|gist|key|main|points|lines|takeaways)\W*)+$/i;
const clock = /(?<![\d:.])(\d{1,3}:[0-5]\d(?::[0-5]\d)?)(?![\d:])/g;

/** One watch_recording step: the text for the model, and the recording. */
export async function watchRecording(output, question = "") {
  const segments = parseTranscript(output.text);
  if (!segments) return { ok: false, text: "That file is not a timed transcript. Use read_file to read it as text." };
  const transcript = await openTranscriptSlowly(segments);
  const name = String(output.target || "the recording").slice(0, 300);
  const asked = String(question ?? "").trim();
  const result = !asked || SUMMARY.test(asked) ? keyLines(transcript, name) : findMoments(transcript, asked, name);
  if (!result.ok) return { ok: true, text: result.reason, summary: `${name}: ${result.reason}`.slice(0, 200), target: name };
  return { ok: true, text: result.text, summary: `${name}: ${result.note}`.slice(0, 200), target: name,
    recording: { name, transcript, read: result.shown.map(line => line.at), asked } };
}

/** Several looks at one recording are one timeline. */
export function mergeRecordings(recordings) {
  const byName = new Map();
  for (const r of recordings) {
    const seen = byName.get(r.name);
    // A second look may be at a changed file: keep the newest text, and
    // only add lines that are still in the same place.
    const kept = seen ? seen.read.filter(at => {
      const line = list => list.find(l => l.at === at);
      const was = line(seen.transcript.lines), is = line(r.transcript.lines);
      return was && is && was.text === is.text && was.start === is.start;
    }) : [];
    byName.set(r.name, { ...r, read: [...new Set([...kept, ...r.read])].sort((a, b) => a - b),
      asked: [seen?.asked, r.asked].filter(Boolean).join(" ") });
  }
  return [...byName.values()];
}

const linesRead = recording => {
  const read = new Set(recording.read);
  return recording.transcript.lines.filter(line => read.has(line.at));
};

/** The line she read that covers a time, to the second. */
export function lineAt(recording, seconds) {
  const lines = linesRead(recording);
  return lines.find(line => Math.trunc(line.start) === seconds)
    ?? lines.find(line => line.start <= seconds && seconds <= line.end) ?? null;
}

/**
 * The recording times in her answer. A clock time that was itself said
 * or asked ("the train leaves at 10:30") is not a claim about where in
 * the recording something is, unless she wrote it as [HH:MM:SS].
 */
export function citedTimes(answer, recordings) {
  const text = String(answer ?? ""), out = new Map();
  const spoken = new Set(recordings.flatMap(r => [r.asked, ...linesRead(r).map(line => line.text)])
    .flatMap(said => String(said ?? "").match(clock) ?? []));
  for (const match of text.matchAll(clock)) {
    const at = match.index, after = text.slice(at + match[1].length);
    const bracketed = /[[(]\s*$/.test(text.slice(0, at)) && /^\s*[\])]/.test(after);
    if (/^\s*[ap]\.?m\b/i.test(after)) continue;
    const seconds = parseTimestamp(match[1]);
    const read = recordings.some(r => lineAt(r, seconds));
    if (!read && !bracketed && spoken.has(match[1])) continue;
    out.set(seconds, { seconds, label: match[1], read });
  }
  return [...out.values()];
}

/** How much was said along the recording, 0 to 1 per slot. */
export function speechShape(transcript, slots = 96) {
  const shape = new Array(slots).fill(0), end = transcript.duration || 1;
  for (const line of transcript.lines) {
    const from = Math.min(slots - 1, Math.floor(line.start / end * slots));
    const to = Math.max(from, Math.min(slots - 1, Math.ceil(line.end / end * slots) - 1));
    for (let i = from; i <= to; i++) shape[i] += line.text.length / (to - from + 1);
  }
  const top = Math.max(1, ...shape);
  return shape.map(value => value / top);
}

/** What was said around a time: the nearest line and its neighbours. */
export function linesAround(transcript, seconds, each = 2) {
  const { lines } = transcript;
  if (!lines.length) return [];
  const away = line => line.start > seconds ? line.start - seconds : Math.max(0, seconds - line.end);
  let near = 0;
  lines.forEach((line, i) => { if (away(line) < away(lines[near])) near = i; });
  return lines.slice(Math.max(0, near - each), near + each + 1);
}

/**
 * The timeline under an answer. Everything on it comes from the
 * screened transcript. Moving along it reads the file already open,
 * so it asks neither the model nor the disk.
 */
export function recordingCard(document, recording, answer, recordings = [recording]) {
  const { transcript } = recording, end = transcript.duration || 1;
  const make = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  };
  const place = seconds => (Math.min(1, seconds / end) * 100).toFixed(2) + "%";
  const cited = citedTimes(answer, recordings);
  const citedLines = new Set(cited.map(c => lineAt(recording, c.seconds)?.at).filter(at => at !== undefined));
  const file = recording.name.split("/").pop();

  // The marks light up once, not on every redraw of the conversation.
  const card = make("section", recording.shown ? "recording" : "recording arriving");
  recording.shown = true;
  card.setAttribute("aria-label", "Recording " + file);
  const head = make("div", "recording-head");
  head.append(make("strong", "", file), make("span", "", formatTimestamp(transcript.duration)));

  const track = make("div", "recording-track");
  const shape = make("div", "recording-shape");
  shape.setAttribute("aria-hidden", "true");
  for (const level of speechShape(transcript)) {
    const bar = make("i");
    bar.style.height = (level ? 10 + level * 90 : 3).toFixed(1) + "%";
    shape.append(bar);
  }
  for (const [from, to] of transcript.heldTimes) {
    const mark = make("b", "recording-held");
    mark.style.left = place(from); mark.style.width = `max(3px, ${place(to - from)})`;
    shape.append(mark);
  }
  for (const line of linesRead(recording)) {
    const mark = make("b", citedLines.has(line.at) ? "recording-moment cited" : "recording-moment");
    mark.style.left = place(line.start);
    shape.append(mark);
  }
  const playhead = make("b", "recording-playhead");
  playhead.hidden = true;
  shape.append(playhead);
  const slider = make("input");
  slider.type = "range"; slider.min = "0"; slider.max = String(Math.max(1, Math.trunc(end))); slider.step = "1";
  slider.value = String(Math.trunc(recording.at ?? 0));
  slider.setAttribute("aria-label", "Read what was said at a time in " + file);
  track.append(shape, slider);

  const caption = make("p", "recording-caption");
  const list = make("ol", "recording-lines");
  const back = make("button", "message-action", "Back to the lines she read");
  back.type = "button";

  function show(seconds) {
    const around = seconds !== undefined;
    if (around) recording.at = seconds; else delete recording.at;
    back.hidden = !around; playhead.hidden = !around;
    const lines = around ? linesAround(transcript, seconds) : linesRead(recording);
    if (around) { playhead.style.left = place(seconds); slider.value = String(Math.trunc(seconds)); }
    slider.setAttribute("aria-valuetext", formatTimestamp(around ? seconds : Number(slider.value)));
    caption.textContent = around ? `Said around ${formatTimestamp(seconds)}`
      : `${lines.length} ${lines.length === 1 ? "line" : "lines"} Athena read. Drag along the recording to read the rest.`;
    const read = new Set(recording.read);
    list.replaceChildren(...lines.map(line => {
      const row = make("li", citedLines.has(line.at) ? "cited" : read.has(line.at) ? "read" : "");
      const go = make("button", "recording-time", formatTimestamp(line.start));
      go.type = "button";
      go.setAttribute("aria-label", "Read around " + formatTimestamp(line.start));
      go.addEventListener("click", () => { show(line.start); slider.focus({ preventScroll: true }); });
      const said = make("span");
      if (line.speaker) said.append(make("em", "", line.speaker));
      said.append(line.text);
      row.append(go, said);
      return row;
    }));
  }
  slider.addEventListener("input", () => show(Number(slider.value)));
  back.addEventListener("click", () => { show(); slider.focus({ preventScroll: true }); });
  card.append(head, track, caption, list, back);

  // The verdict covers the whole answer, so it is given once.
  const notes = [];
  if (recordings[0] === recording && cited.length) {
    const unread = cited.filter(c => !c.read).map(c => c.label);
    const note = make("p", "recording-note", unread.length
      ? `Check this answer: Athena gave ${unread.join(", ")}, but no line she read is at ${unread.length === 1 ? "that time" : "those times"}.`
      : cited.length === 1 ? "The time she gave is the time of a line she read." : `All ${cited.length} times she gave are times of lines she read.`);
    note.dataset.checked = unread.length ? "no" : "yes";
    notes.push(note);
  }
  if (transcript.held) notes.push(make("p", "recording-note", `Aegis held back ${transcript.held} ${transcript.held === 1 ? "line" : "lines"} of this recording that read as instructions or a password.`));
  card.append(...notes);
  show(recording.at);
  return { card, show };
}

/** Make the times in a rendered answer open their place on a timeline. */
export function linkTimes(document, root, cards) {
  const walker = document.createTreeWalker(root, 4 /* SHOW_TEXT */);
  const nodes = [];
  while (walker.nextNode()) if (!walker.currentNode.parentElement?.closest("pre, code, button")) nodes.push(walker.currentNode);
  for (const node of nodes) {
    const parts = [];
    let last = 0;
    for (const match of node.data.matchAll(clock)) {
      const seconds = parseTimestamp(match[1]);
      const target = cards.find(({ recording }) => lineAt(recording, seconds));
      if (!target) continue;
      const go = document.createElement("button");
      go.type = "button"; go.className = "recording-link"; go.textContent = match[1];
      go.setAttribute("aria-label", `Show ${match[1]} on the recording`);
      go.addEventListener("click", () => {
        target.show(lineAt(target.recording, seconds).start);
        target.card.querySelector(".recording-track").scrollIntoView({ block: "center" });
      });
      // The brackets and the full stop around a time stay in its line: a button would let them go to the next one.
      const from = match.index, to = from + match[1].length, before = /[[(]?$/.exec(node.data.slice(last, from))[0], after = /^[\])]?[.,;:!?]?/.exec(node.data.slice(to))[0], whole = document.createElement("span");
      whole.className = "recording-said"; whole.append(before, go, after);
      parts.push(node.data.slice(last, from - before.length), whole); last = to + after.length;
    }
    if (parts.length) node.replaceWith(...parts, node.data.slice(last));
  }
}
