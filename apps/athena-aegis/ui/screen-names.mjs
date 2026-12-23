/**
 * "Open the Studio", "is there an update", "change your voice": a screen the
 * owner names in plain words opens without the model, which cannot open most
 * of them. Whole sentences only, so a question about something else goes on.
 */
const LEAD = /^(?:(?:hey|ok|okay),? )?(?:athena,? )?(?:(?:can|could|would|will) you )?(?:please )?/i;
/** Other everyday ways to say it, by the menu button they open. */
const ALSO = [
  ["nav-updates", /^(?:is there|are there|do you have)(?: any| an| a)?(?: new)? (?:updates?|versions?)(?: (?:of|for) (?:you|yourself|athena|this app))?$|^(?:check|look) for(?: any| an)? updates?$|^update (?:yourself|athena|this app)$/i],
  ["nav-voice", /^(?:change|pick|choose|set) (?:your|her|the) (?:voice|speaking speed)$|^(?:talk|speak) (?:a (?:bit|little) )?(?:slower|faster|more slowly)$/i],
  ["nav-model", /^(?:change|switch|pick|choose) (?:your |the )?(?:brains?|(?:ai )?models?)$|^use (?:a|the|your) (?:big(?:ger)?|small(?:er)?|other|different) (?:brain|model)$/i],
  ["nav-links", /^connect (?:yourself )?(?:to|with) (?:notion|github|my (?:other )?(?:tools|apps))$/i],
  ["nav-addons", /^(?:add|get|install|make|share) (?:an?|the|my) add-?ons?$/i],
  ["nav-profiles", /^(?:switch|change) to (?:(?:my|the) )?[\p{L}\p{N}' -]{1,40} profile$/iu],
  ["nav-memory", /^(?:open|show(?: me)?) (?:my |the )?(?:memory|notes)$/i],
  ["nav-reminders", /^(?:open|show(?: me)?) (?:my |the )?(?:reminders|routines)$/i],
];
/** @param tools {name, target} of the screens there are here. Returns one, or null. */
export function parseScreenName(content, tools) {
  const text = String(content ?? "").trim().replace(/[’]/g, "'").replace(/\s+/g, " ").replace(/[.!?]+$/, "").replace(/ please$/i, "").replace(LEAD, "");
  if (!text || text.length > 80) return null;
  const at = target => tools.find(tool => tool.target === target) ?? null;
  for (const [target, said] of ALSO) if (said.test(text)) return at(target);
  const name = /^(?:open|show me|go to|take me to|bring up|launch)(?: up)? (?:the |my |your )?(.+?)(?: (?:page|screen|view|panel|settings))?$/i.exec(text)?.[1].toLowerCase();
  return name ? tools.find(tool => /^(?:nav-|find-)/.test(tool.target ?? "") && tool.name.toLowerCase().replace(/^(?:the|my|your) /, "") === name) ?? null : null;
}
