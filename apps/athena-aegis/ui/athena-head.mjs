// What her face feels as she works and speaks. Pure logic. Two other heads were
// drawn from this and taken out again; her face is the one the owner chose on
// 2026-12-22, her own painting in one blue light, and statue.mjs draws it.

/** What her face can do, each from 0 to 1. */
export const EXPRESSIONS = Object.freeze(["lids", "open", "wide", "round", "smile", "lift", "frown", "care"]);

const keep = value => Math.max(0, Math.min(1, value));

/**
 * What her face does. Her lips follow the real loudness of her voice and rest
 * when it is silent; `tone` is what she is saying (toneOf), -1 sorry to 1 glad.
 */
export function expressionOf({ seconds = 0, voice = 0, state = "standby", tone = 0, lids = 0 }) {
  const loud = keep(voice), slow = Math.sin(seconds * 5.3) * .5 + Math.sin(seconds * 8.1 + 1) * .5, speaking = loud > .02;
  const thinking = state === "thinking" || state === "tool", listening = state === "listening";
  const glad = keep(tone), sorry = state === "error" ? .8 : keep(-tone);
  return {
    lids: keep(lids),
    open: keep(loud ** .75 * (.34 + .14 * slow)),
    wide: keep(loud * .55 * Math.max(0, slow)),
    round: keep(loud * .75 * Math.max(0, -slow)),
    smile: keep((sorry || state === "aegis" ? 0 : .34) + .5 * glad + (listening ? .12 : 0)),
    lift: keep((listening ? .38 : 0) + (speaking ? .30 * loud * (.5 + .5 * Math.sin(seconds * 1.7)) : 0) + .22 * glad),
    frown: keep((thinking ? .26 : 0) + (state === "aegis" ? .62 : 0)),
    care: keep(sorry * .85 + (thinking ? .16 : 0)),
  };
}

const GLAD = /\b(congratulations|great news|wonderful|well done|happy|glad|love|excellent|beautiful|perfect|enjoy|welcome|good (?:morning|afternoon|evening)|fun)\b/gi;
const SORRY = /\b(sorry|unfortunately|sad|sadly|afraid|died|death|passed away|loss|failed|could not|couldn't|cannot|can't|killed|injured|danger|warning)\b/gi;
/** How the words she is saying feel, from -1 sorry to 1 glad. */
export function toneOf(words) {
  const text = String(words ?? "").slice(-600), glad = (text.match(GLAD) ?? []).length, sorry = (text.match(SORRY) ?? []).length;
  return glad + sorry ? (glad - sorry) / (glad + sorry) : 0;
}
