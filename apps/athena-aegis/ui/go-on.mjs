// GO-ON-1: "Go on" after an answer that hit the length limit.
//
// The answer often stops in the middle of a sentence or a list item. Asked only
// to go on, the model starts with the next one and the broken one stays broken.
// So it is told which words were cut, and says that piece again in full.

export const GO_ON = "Go on from where you stopped.";

/** The unfinished piece at the end of a cut answer, or "" when it ends whole. */
export function cutEnd(text) {
  const line = String(text).trimEnd().split("\n").at(-1).trim();
  const piece = line.split(/(?<=[.!?]["”)]?)\s+(?=\S)/).at(-1);
  // "12." on its own is the start of a list item, not a sentence.
  return /[.!?:]["”)*]*$/.test(piece) && !/^\d+[.)]$/.test(piece) ? "" : line.length <= 160 ? line : piece.slice(-300);
}

/** What the model reads in place of the owner's short "Go on". */
export function withCutEnd(messages, before) {
  const last = messages.at(-1), answer = before?.at(-1);
  if (last?.role !== "user" || last.content !== GO_ON || answer?.role !== "assistant" || !answer.cut) return messages;
  const piece = cutEnd(answer.content);
  return [...messages.slice(0, -1), { ...last, content: piece
    ? `${GO_ON} Your answer broke off in the middle of this:\n${piece}\nStart by writing that piece again in full, then carry on after it. Write nothing about having been cut off, and repeat nothing else.`
    : `${GO_ON} Repeat nothing you already wrote.` }];
}
