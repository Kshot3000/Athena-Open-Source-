// FOOD-3D-1: which picture stands beside which words is a long list of words
// (planned-things.mjs, food-things.mjs). The home screen does not wait for it:
// it is read right behind, and what was drawn before gets its pictures then.
let things = null; const waiting = [];
/** Calls `use` with what planned-things.mjs gives: at once, or as soon as it is here. */
export const withThings = use => { if (things) use(things); else waiting.push(use); };
import("./planned-things.mjs").then(read => { things = read; for (const use of waiting.splice(0)) use(read); }, () => {});
