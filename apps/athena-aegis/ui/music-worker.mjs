// MUSIC-2: mixes a piece beside the page. It is handed notes and recordings, or the name of a sound, and gives back two rows of sound.
import { mix } from "./music-mixer.mjs";
import { makeSound } from "./music-sounds.mjs";

let sets = {};
onmessage = ({ data: { id, notes, fresh } }) => {
  for (const [name, list] of Object.entries(fresh)) sets[name] = new Map(list);
  try { const { left, right, rate } = notes.sound ? makeSound(notes.sound, notes.seed) : mix(notes, sets); postMessage({ id, left, right, rate }, [left.buffer, right.buffer]); } catch (error) { postMessage({ id, error: String(error?.message ?? error) }); }
};
