// MOLECULES-2: works out ribbons and skins beside the page, so it never stops.
import { ribbons, skinOf } from "./protein-shape.mjs";

self.onmessage = ({ data: { id, meta, protein, atoms, options } }) => {
  try {
    const made = atoms ? skinOf(atoms, options) : ribbons(meta, protein, options), out = Object.fromEntries(Object.entries(made).map(([name, list]) => [name, list.slice()]));
    self.postMessage({ id, made: out }, Object.values(out).map(list => list.buffer));
  } catch (error) { self.postMessage({ id, problem: String(error?.message ?? error) }); }
};
