/**
 * PROMPTER-1: what stands on the teleprompter and how long it takes to say.
 * Pure: no page and no clock. Words in [square brackets] are notes for the
 * speaker: they are shown, and not counted as spoken.
 */
import { onlyTheText } from "./answer-document.mjs";
import { plain } from "./studio-source.mjs";

export const PROMPTER_KEY = "athena.prompter.v1", MOST_LETTERS = 60_000;
/** Words a minute. Most people read a speech aloud at 110 to 150. */
export const PACE = Object.freeze({ least: 60, most: 260, step: 10, usual: 130 });
/** How large the letters are, as a part of what fits the window well. */
export const SIZES = Object.freeze([.6, .8, 1, 1.25, 1.55, 1.9]);

const within = (value, least, most, usual) => Number.isFinite(value) ? Math.min(most, Math.max(least, Math.round(value))) : usual;
export const heldPace = value => within(value, PACE.least, PACE.most, PACE.usual);
export const heldSize = value => within(value, 0, SIZES.length - 1, 2);
/** Line ends of every kind, no invisible signs, never more than one empty line, and an end. */
export const tidyScript = text => String(text ?? "").replace(/\r\n?|[\u2028\u2029]/g, "\n").replace(/[\u200b\ufeff\u00ad]/g, "").replace(/[ \t\u00a0]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, MOST_LETTERS);

const CUE = /\[[^[\]\n]{1,200}\]/g;
let cutter = null;
/** How many words are spoken. Languages without spaces are counted as well. */
export function wordsIn(text) {
  cutter ??= new Intl.Segmenter(undefined, { granularity: "word" }); let many = 0;
  for (const piece of cutter.segment(String(text ?? "").replace(CUE, " "))) if (piece.isWordLike) many++;
  return many;
}
export const secondsFor = (words, pace) => words / pace * 60;
/** 75 is "1:15". */
export const clockText = seconds => { const all = Math.max(0, Math.round(seconds)); return `${Math.floor(all / 60)}:${String(all % 60).padStart(2, "0")}`; };

/** The lines to show, each cut into what is spoken and what is only a note. An empty line is a longer breath. */
export function linesOf(script) {
  let breath = false; const lines = [];
  for (const line of tidyScript(script).split("\n")) {
    if (!line) { breath = true; continue; }
    const parts = []; let from = 0;
    for (const { 0: cue, index } of line.matchAll(CUE)) { if (line.slice(from, index).trim()) parts.push({ text: line.slice(from, index) }); parts.push({ text: cue.slice(1, -1).trim() || cue, cue: true }); from = index + cue.length; }
    if (line.slice(from).trim()) parts.push({ text: line.slice(from) });
    lines.push({ parts, breath: breath && lines.length > 0 }); breath = false;
  }
  return lines;
}

/** What she wrote, without the signs that only shape it, and without "Here is your speech:". */
export const scriptFrom = answer => tidyScript(onlyTheText(answer).split("\n").filter(line => !/^\s*(?:[-*_]\s*){3,}$|^\s*```/.test(line)).map(line => plain(line.replace(/^\s*(?:[-*+•]\s+|>\s?)/, "").replace(/\[([^\]]+)\]\(https?:[^)]*\)/g, "$1"))).join("\n"));

/** The script and how it is shown, kept on this device. What was there before a new one came can be brought back. */
export function createPrompter({ storage = null } = {}) {
  let kept = {}; try { kept = JSON.parse(storage?.getItem(PROMPTER_KEY) ?? "{}") ?? {}; } catch { /* Begin with an empty one. */ }
  const text = value => typeof value === "string" ? value.slice(0, MOST_LETTERS) : "";
  const state = { text: text(kept.text), before: text(kept.before), pace: heldPace(kept.pace), size: heldSize(kept.size), mirror: kept.mirror === true };
  const save = () => { try { storage?.setItem(PROMPTER_KEY, JSON.stringify({ v: 1, ...state })); return true; } catch { return false; } };
  return {
    get text() { return state.text; }, get before() { return state.before; }, get pace() { return state.pace; }, get size() { return state.size; }, get mirror() { return state.mirror; },
    write(value) { state.text = text(value); return save(); },
    /** Another script in its place. */
    put(value) { const next = tidyScript(value); if (!next) return false; if (state.text.trim() && state.text.trim() !== next) state.before = state.text; state.text = next; save(); return true; },
    clear() { if (state.text.trim()) state.before = state.text; state.text = ""; save(); },
    /** The two change places, so this can be pressed again. */
    bringBack() { if (!state.before) return false; [state.text, state.before] = [state.before, state.text.trim() ? state.text : ""]; save(); return true; },
    set({ pace = state.pace, size = state.size, mirror = state.mirror }) { Object.assign(state, { pace: heldPace(pace), size: heldSize(size), mirror: mirror === true }); save(); },
    forget() { Object.assign(state, { text: "", before: "", pace: PACE.usual, size: 2, mirror: false }); try { storage?.removeItem(PROMPTER_KEY); } catch { /* Nothing was kept. */ } },
  };
}
