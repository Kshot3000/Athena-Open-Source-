// CALM-HOME-1: everything Athena can do, sorted into a few plain groups. The
// tabs on the left, the orbs round the middle one and the pages all read this
// list. A new ability needs its button in the right page of index.html and its
// id here; tests/groups.test.mjs says so when one of them is missing.

const group = (id, name, icon, abilities) => Object.freeze({ id, name, icon, abilities: Object.freeze(abilities) });

export const GROUPS = Object.freeze([
  group("files", "Files", "files", ["nav-files", "nav-folders", "nav-photos", "nav-pc"]),
  group("world", "World", "world", ["nav-now", "nav-world", "nav-map", "nav-places", "nav-sky", "nav-solar", "nav-pulse"]),
  group("create", "Create", "studio", ["nav-studio", "nav-draw", "nav-workshop", "nav-graphs", "nav-play"]),
  group("learn", "Learn", "lessons", ["nav-lessons", "nav-wiki", "nav-translate", "nav-body", "nav-molecules", "nav-physics"]),
  group("play", "Play", "chess", ["nav-chess", "nav-music", "nav-water", "nav-room", "nav-hands"]),
  group("day", "My day", "calendar", ["nav-calendar", "nav-mail", "nav-meeting", "nav-jobs", "nav-sites", "nav-home"]),
  group("settings", "Settings", "settings", ["nav-voice", "nav-wake", "nav-language", "nav-access", "nav-profiles", "nav-memory", "nav-privacy", "nav-backup",
    "nav-model", "nav-skills", "nav-tools", "nav-links", "nav-addons", "nav-updates", "nav-diagnostics", "nav-license",
    "drawer-motion", "drawer-graphics", "drawer-sounds", "mic-motion", "float-athena"]),
]);
/** The groups that also float round the orb. */
export const ORB_GROUPS = Object.freeze(GROUPS.filter(({ id }) => id !== "settings"));

/** The small stars beside each big one: straight to what people open most. */
export const STARS = Object.freeze({ files: ["nav-photos", "nav-pc"], world: ["nav-sky", "nav-now"], create: ["nav-studio", "nav-draw"],
  learn: ["nav-wiki", "nav-body"], play: ["nav-chess", "nav-music"], day: ["nav-calendar", "nav-mail"] });

// Her tools, by the group whose orb lights up while she uses one.
const TOOLS = Object.freeze({ get_weather: "world", show_on_globe: "world", web_fetch: "world",
  list_folder: "files", read_file: "files", search_files: "files", write_file: "files", watch_recording: "files" });

/** The group of something she is using (an id from olympus-entities.mjs), or null. */
export function groupOf(entity) {
  const cut = String(entity).indexOf(":"), kind = entity.slice(0, cut), name = entity.slice(cut + 1);
  if (kind === "file" || kind === "photo") return "files";
  if (kind === "helper") return "day";
  if (kind === "memory") return "settings";
  if (kind === "tool") return TOOLS[name] ?? null;
  if (kind === "app") return name.startsWith("nav-addon-") ? "settings" : GROUPS.find(({ abilities }) => abilities.includes(name))?.id ?? null;
  return null;
}

// Something to say for each ability, in the words a person would use. The home
// screen offers one or two of them and Explore shows them on the cards.
export const TRY = Object.freeze({
  "nav-now": "How is the weather today?", "nav-world": "What's going on in the world?",
  "nav-sky": "What's in the sky tonight?", "nav-solar": "Fly to Mars", "nav-pulse": "Last 30 days of electric cars", "nav-places": "Take me to a real place",
  "nav-studio": "Make slides about the ocean", "nav-draw": "Sketch the water cycle", "nav-graphs": "Graph y = sin(x)", "nav-play": "Open the instruments",
  "nav-lessons": "Teach me about volcanoes", "nav-wiki": "Look up volcanoes on Wikipedia", "nav-body": "Show me the human heart", "nav-molecules": "Show me a water molecule",
  "nav-physics": "Open the physics playground", "nav-chess": "Let's play chess", "nav-music": "Open music", "nav-water": "Breathe with me",
  "nav-calendar": "What's on my calendar?", "nav-jobs": "Research the best telescopes", "nav-translate": "Open the translator",
});
